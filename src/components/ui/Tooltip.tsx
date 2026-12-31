import { type HTMLAttributes, type ReactNode, useState, useRef, useEffect, useCallback, isValidElement, cloneElement, type ReactElement } from 'react';
import { createPortal } from 'react-dom';

export interface TooltipProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'onMouseEnter' | 'onMouseLeave' | 'onFocus' | 'onBlur' | 'onKeyDown' | 'content'> {
  content: ReactNode;
  children: ReactNode;
  position?: 'top' | 'bottom' | 'left' | 'right';
  delay?: number;
  skipDelayDuration?: number;
  className?: string;
  contentClassName?: string;
  arrow?: boolean;
  offset?: number;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

const positionStyles = {
  top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
  bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
  left: 'right-full top-1/2 -translate-y-1/2 mr-2',
  right: 'left-full top-1/2 -translate-y-1/2 ml-2',
};

const arrowStyles = {
  top: 'top-full left-1/2 -translate-x-1/2 border-t-[var(--mf-bg-tooltip)]',
  bottom: 'bottom-full left-1/2 -translate-x-1/2 border-b-[var(--mf-bg-tooltip)]',
  left: 'left-full top-1/2 -translate-y-1/2 border-l-[var(--mf-bg-tooltip)]',
  right: 'right-full top-1/2 -translate-y-1/2 border-r-[var(--mf-bg-tooltip)]',
};

const arrowPositionStyles = {
  top: 'translate-x-[-50%] rotate-45',
  bottom: 'translate-x-[-50%] rotate-45',
  left: 'translate-y-[-50%] rotate-45',
  right: 'translate-y-[-50%] rotate-45',
};

export function Tooltip({
  content,
  children,
  position = 'top',
  delay = 200,
  skipDelayDuration = 300,
  className = '',
  contentClassName = '',
  arrow = true,
  offset = 8,
  open: controlledOpen,
  onOpenChange,
  ...props
}: TooltipProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [tooltipRect, setTooltipRect] = useState<DOMRect | null>(null);
  const timeoutRef = useRef<number | null>(null);
  const skipTimeoutRef = useRef<number | null>(null);
  const childRef = useRef<HTMLDivElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const isControlled = controlledOpen !== undefined;

  const open = isControlled ? controlledOpen : isOpen;

  const showTooltip = useCallback(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = window.setTimeout(() => {
      if (!isControlled) setIsOpen(true);
      onOpenChange?.(true);
    }, delay);
  }, [delay, isControlled, onOpenChange]);

  const hideTooltip = useCallback(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    if (skipTimeoutRef.current) clearTimeout(skipTimeoutRef.current);
    if (!isControlled) setIsOpen(false);
    onOpenChange?.(false);
  }, [isControlled, onOpenChange]);

  const handleMouseEnter = useCallback(() => {
    if (skipTimeoutRef.current) clearTimeout(skipTimeoutRef.current);
    showTooltip();
  }, [showTooltip]);

  const handleMouseLeave = useCallback(() => {
    hideTooltip();
  }, [hideTooltip]);

  const handleFocus = useCallback(() => {
    showTooltip();
  }, [showTooltip]);

  const handleBlur = useCallback(() => {
    hideTooltip();
  }, [hideTooltip]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      hideTooltip();
    }
  }, [hideTooltip]);

  useEffect(() => {
    if (open && tooltipRef.current) {
      const rect = tooltipRef.current.getBoundingClientRect();
      setTooltipRect(rect);
    }
  }, [open]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      if (skipTimeoutRef.current) clearTimeout(skipTimeoutRef.current);
    };
  }, []);

  const childProps = {
    onMouseEnter: handleMouseEnter,
    onMouseLeave: handleMouseLeave,
    onFocus: handleFocus,
    onBlur: handleBlur,
    onKeyDown: handleKeyDown,
    'aria-describedby': open ? 'tooltip-content' : undefined,
    ...props,
  };

  if (!open) {
    return (
      <div ref={childRef} {...childProps} className={className}>
        {children}
      </div>
    );
  }

  // When open, we render the child with event handlers and the tooltip content via portal
  const childWithHandlers = (
    <div ref={childRef} {...childProps} className={className}>
      {children}
    </div>
  );

  const tooltipContent = (
    <div
      ref={tooltipRef}
      id="tooltip-content"
      role="tooltip"
      className={`
        fixed z-50 px-3 py-1.5 text-xs font-medium
        bg-[var(--mf-bg-tooltip)] text-[var(--mf-text-on-tooltip)]
        rounded-lg shadow-[var(--mf-shadow-dropdown)]
        whitespace-nowrap animate-in fade-in-100 zoom-in-95
        pointer-events-none
        ${positionStyles[position]}
        ${contentClassName}
      `}
      style={{
        transformOrigin: position === 'top' ? 'center bottom' : position === 'bottom' ? 'center top' : position === 'left' ? 'right center' : 'left center',
      }}
    >
      {content}
      {arrow && (
        <div
          className={`
            absolute w-2 h-2 bg-[var(--mf-bg-tooltip)]
            rotate-45 pointer-events-none
            ${arrowStyles[position]}
          `}
          style={{
            transform: arrowPositionStyles[position],
          }}
        />
      )}
    </div>
  );

  return (
    <>
      {childWithHandlers}
      {typeof window !== 'undefined' && createPortal(tooltipContent, document.body)}
    </>
  );
}

export interface TooltipTriggerProps extends HTMLAttributes<HTMLButtonElement> {
  'aria-label'?: string;
}

export function TooltipTrigger({ children, 'aria-label': ariaLabel, ...props }: TooltipTriggerProps) {
  return (
    <button
      type="button"
      className="inline-flex items-center justify-center p-1.5 rounded-lg text-[var(--mf-text-tertiary)] hover:text-[var(--mf-text-primary)] hover:bg-[var(--mf-bg-hover)] transition-colors"
      aria-label={ariaLabel}
      {...props}
    >
      {children}
    </button>
  );
}