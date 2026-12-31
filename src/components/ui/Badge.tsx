import { type HTMLAttributes, type ReactNode } from 'react';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'success' | 'warning' | 'error' | 'info' | 'primary' | 'accent';
  size?: 'xs' | 'sm' | 'md';
  dot?: boolean;
}

const baseStyles = 'inline-flex items-center gap-1.5 font-medium rounded-full';

const variantStyles = {
  default: 'bg-[var(--mf-status-neutral-bg)] text-[var(--mf-status-neutral-text)]',
  success: 'bg-[var(--mf-status-success-bg)] text-[var(--mf-status-success-text)]',
  warning: 'bg-[var(--mf-status-warning-bg)] text-[var(--mf-status-warning-text)]',
  error: 'bg-[var(--mf-status-error-bg)] text-[var(--mf-status-error-text)]',
  info: 'bg-[var(--mf-status-info-bg)] text-[var(--mf-status-info-text)]',
  primary: 'bg-[var(--mf-color-brand-primary-light)] text-[var(--mf-color-brand-primary)]',
  accent: 'bg-[var(--mf-color-brand-accent-light)] text-[var(--mf-color-brand-accent)]',
};

const sizeStyles = {
  xs: 'px-2 py-0.5 text-[10px]',
  sm: 'px-2.5 py-0.5 text-[11px]',
  md: 'px-3 py-1 text-[12px]',
};

const dotColors = {
  default: 'bg-[var(--mf-text-tertiary)]',
  success: 'bg-[var(--mf-color-success)]',
  warning: 'bg-[var(--mf-color-warning)]',
  error: 'bg-[var(--mf-color-error)]',
  info: 'bg-[var(--mf-color-info)]',
  primary: 'bg-[var(--mf-color-brand-primary)]',
  accent: 'bg-[var(--mf-color-brand-accent)]',
};

export function Badge({
  variant = 'default',
  size = 'sm',
  dot = false,
  children,
  className = '',
  ...props
}: BadgeProps) {
  return (
    <span
      className={`
        ${baseStyles}
        ${variantStyles[variant]}
        ${sizeStyles[size]}
        ${className}
      `}
      {...props}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full ${dotColors[variant]}`} aria-hidden="true" />}
      {children}
    </span>
  );
}