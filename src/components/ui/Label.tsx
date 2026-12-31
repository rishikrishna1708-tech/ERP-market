import { type LabelHTMLAttributes } from 'react';

export interface LabelProps extends LabelHTMLAttributes<HTMLLabelElement> {
  required?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const sizeStyles = {
  sm: 'text-xs',
  md: 'text-sm',
  lg: 'text-base',
};

export function Label({
  children,
  required = false,
  size = 'md',
  className = '',
  htmlFor,
  ...props
}: LabelProps) {
  return (
    <label
      htmlFor={htmlFor}
      className={`
        block font-medium text-[var(--mf-text-primary)]
        ${sizeStyles[size]}
        ${className}
      `}
      {...props}
    >
      {children}
      {required && (
        <span className="text-[var(--mf-color-error)] ml-0.5" aria-hidden="true">*</span>
      )}
    </label>
  );
}