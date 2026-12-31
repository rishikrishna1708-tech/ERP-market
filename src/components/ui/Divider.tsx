import { type HTMLAttributes } from 'react';

export interface DividerProps extends HTMLAttributes<HTMLHRElement> {
  orientation?: 'horizontal' | 'vertical';
  variant?: 'solid' | 'dashed' | 'dotted';
  label?: string;
  labelPosition?: 'left' | 'center' | 'right';
  className?: string;
}

export function Divider({
  orientation = 'horizontal',
  variant = 'solid',
  label,
  labelPosition = 'center',
  className = '',
  ...props
}: DividerProps) {
  const borderStyles = {
    solid: 'border-[var(--mf-border-default)]',
    dashed: 'border-[var(--mf-border-default)] border-dashed',
    dotted: 'border-[var(--mf-border-default)] border-dotted',
  };

  if (orientation === 'vertical') {
    return (
      <hr
        className={`
          w-px h-full
          ${borderStyles[variant]}
          ${className}
        `}
        aria-orientation="vertical"
        {...props}
      />
    );
  }

  if (!label) {
    return (
      <hr
        className={`
          w-full border-t
          ${borderStyles[variant]}
          ${className}
        `}
        aria-orientation="horizontal"
        {...props}
      />
    );
  }

  return (
    <div className={`flex items-center gap-3 ${className}`} role="separator" aria-orientation="horizontal">
      {labelPosition !== 'right' && (
        <hr className={`flex-1 border-t ${borderStyles[variant]}`} aria-hidden="true" />
      )}
      <span className="text-xs font-medium text-[var(--mf-text-tertiary)] whitespace-nowrap flex-shrink-0">
        {label}
      </span>
      {labelPosition !== 'left' && (
        <hr className={`flex-1 border-t ${borderStyles[variant]}`} aria-hidden="true" />
      )}
    </div>
  );
}