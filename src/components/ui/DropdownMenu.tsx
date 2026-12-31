import { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check } from 'lucide-react';
import * as React from 'react';

export interface DropdownMenuProps {
  children: React.ReactNode;
}

interface DropdownMenuContextValue {
  isOpen: boolean;
  close: () => void;
  toggle: () => void;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  contentRef: React.RefObject<HTMLDivElement | null>;
}

const DropdownMenuContext = React.createContext<DropdownMenuContextValue | null>(null);

function useDropdownMenuContext() {
  const context = React.useContext(DropdownMenuContext);
  if (!context) {
    throw new Error('DropdownMenu components must be used within a DropdownMenu');
  }
  return context;
}

export function DropdownMenu({ children }: DropdownMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setIsOpen(false), []);
  const toggle = useCallback(() => setIsOpen((open) => !open), []);

  return (
    <DropdownMenuContext.Provider value={{ isOpen, close, toggle, triggerRef, contentRef }}>
      {children}
    </DropdownMenuContext.Provider>
  );
}

export interface DropdownMenuTriggerProps {
  children: React.ReactNode;
  asChild?: boolean;
}

export function DropdownMenuTrigger({ children, asChild = false }: DropdownMenuTriggerProps) {
  const { isOpen, toggle, triggerRef } = useDropdownMenuContext();
  const child = React.Children.only(children) as React.ReactElement<React.ComponentPropsWithRef<'button'>>;

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    child.props.onClick?.(event);
    if (!event.defaultPrevented) toggle();
  };

  if (asChild) {
    return React.cloneElement(child, {
      ...(child.props as Record<string, unknown>),
      ref: triggerRef,
      type: child.props.type ?? 'button',
      onClick: handleClick,
      'aria-haspopup': 'menu',
      'aria-expanded': isOpen,
      'data-dropdown-trigger': true,
    } as React.ComponentPropsWithRef<'button'> & { 'data-dropdown-trigger': boolean });
  }
  return (
    <button
      ref={triggerRef}
      type="button"
      aria-haspopup="menu"
      aria-expanded={isOpen}
      data-dropdown-trigger
      onClick={handleClick}
    >
      {children}
    </button>
  );
}

export interface DropdownMenuContentProps {
  children: React.ReactNode;
  align?: 'start' | 'end' | 'center';
  sideOffset?: number;
  className?: string;
  onClose?: () => void;
}

export function DropdownMenuContent({
  children,
  align = 'end',
  sideOffset = 4,
  className = '',
  onClose,
}: DropdownMenuContentProps) {
  const { isOpen, close, triggerRef, contentRef } = useDropdownMenuContext();
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const wasOpen = useRef(false);

  useLayoutEffect(() => {
    if (!isOpen) return;

    const updatePosition = () => {
      const trigger = triggerRef.current;
      const content = contentRef.current;
      if (!trigger || !content) return;

      const triggerRect = trigger.getBoundingClientRect();
      const contentRect = content.getBoundingClientRect();
      const width = contentRect.width || 192;
      const height = contentRect.height;
      const rawLeft = align === 'start'
        ? triggerRect.left
        : align === 'center'
          ? triggerRect.left + (triggerRect.width - width) / 2
          : triggerRect.right - width;
      const left = Math.min(Math.max(8, rawLeft), Math.max(8, window.innerWidth - width - 8));
      const below = triggerRect.bottom + sideOffset;
      const top = below + height <= window.innerHeight - 8
        ? below
        : Math.max(8, triggerRect.top - height - sideOffset);

      setPosition({ top, left });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [align, contentRef, isOpen, sideOffset, triggerRef]);

  useEffect(() => {
    if (wasOpen.current && !isOpen) onClose?.();
    wasOpen.current = isOpen;
  }, [isOpen, onClose]);

  // Handle click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (contentRef.current && !contentRef.current.contains(event.target as Node)) {
        if (triggerRef.current && !triggerRef.current.contains(event.target as Node)) {
          close();
        }
      }
    }

    if (isOpen) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, close, contentRef, triggerRef]);

  // Handle Escape key
  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        close();
      }
    }
    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
    }
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen, close]);

  // Focus management
  useEffect(() => {
    if (isOpen && contentRef.current) {
      const focusableElements = contentRef.current.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      if (focusableElements.length > 0) {
        focusableElements[0].focus();
      }
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const dropdownContent = (
    <div
      ref={contentRef}
      className={`
        fixed z-[var(--mf-z-dropdown)] min-w-[12rem] max-h-[var(--mf-dropdown-max-height, 20rem)]
        overflow-y-auto rounded-lg border border-[var(--mf-border-default)]
        bg-[var(--mf-bg-surface)] p-1 shadow-[var(--mf-shadow-lg)]
        animate-[dropdown-enter_150ms_ease-out]
        ${className}
      `}
      style={{
        top: position.top,
        left: position.left,
        '--mf-dropdown-max-height': '20rem',
      } as React.CSSProperties}
      role="menu"
      aria-orientation="vertical"
    >
      <div className="flex flex-col gap-0.5" data-dropdown-content>
        {children}
      </div>
    </div>
  );

  return createPortal(dropdownContent, document.body);
}

export interface DropdownMenuItemProps {
  children: React.ReactNode;
  onSelect?: () => void;
  disabled?: boolean;
  className?: string;
  icon?: React.ReactNode;
  shortcut?: string;
  checked?: boolean;
}

export function DropdownMenuItem({
  children,
  onSelect,
  disabled = false,
  className = '',
  icon,
  shortcut,
  checked = false,
}: DropdownMenuItemProps) {
  const { close } = useDropdownMenuContext();

  const handleClick = () => {
    if (disabled) return;
    onSelect?.();
    close();
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled}
      className={`
        w-full px-3 py-2 text-sm flex items-center gap-2
        text-[var(--mf-text-secondary)] hover:bg-[var(--mf-bg-hover)]
        rounded-md transition-colors focus:outline-none focus-visible:ring-2
        focus-visible:ring-[var(--mf-color-brand-primary)]
        disabled:opacity-50 disabled:cursor-not-allowed
        ${className}
      `}
      role="menuitem"
      aria-disabled={disabled}
      aria-checked={checked}
    >
      {icon && <span className="w-4 h-4 flex-shrink-0">{icon}</span>}
      {checked && <Check className="w-4 h-4 text-[var(--mf-color-brand-primary)] flex-shrink-0" />}
      <span className="flex-1 truncate">{children}</span>
      {shortcut && (
        <kbd className="px-1.5 py-0.5 text-xs text-[var(--mf-text-tertiary)] bg-[var(--mf-bg-muted)] rounded font-mono">
          {shortcut}
        </kbd>
      )}
    </button>
  );
}

export interface DropdownMenuSeparatorProps {
  className?: string;
}

export function DropdownMenuSeparator({ className = '' }: DropdownMenuSeparatorProps) {
  return <hr className={`my-1 border-[var(--mf-border-subtle)] ${className}`} role="separator" />;
}

export interface DropdownMenuLabelProps {
  children: React.ReactNode;
  className?: string;
}

export function DropdownMenuLabel({ children, className = '' }: DropdownMenuLabelProps) {
  return (
    <div className={`px-3 py-2 text-xs font-medium text-[var(--mf-text-tertiary)] uppercase tracking-wide ${className}`}>
      {children}
    </div>
  );
}

export interface DropdownMenuGroupProps {
  children: React.ReactNode;
  className?: string;
}

export function DropdownMenuGroup({ children, className = '' }: DropdownMenuGroupProps) {
  return <div className={`${className}`}>{children}</div>;
}

// Also export a DropdownMenuRoot for more explicit usage
export interface DropdownMenuRootProps {
  children: React.ReactNode;
}

export function DropdownMenuRoot({ children }: DropdownMenuRootProps) {
  return <DropdownMenu>{children}</DropdownMenu>;
}

export interface DropdownMenuPortalProps {
  children: React.ReactNode;
}

export function DropdownMenuPortal({ children }: DropdownMenuPortalProps) {
  return children;
}
