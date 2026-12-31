import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success';
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  loading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  fullWidth?: boolean;
}

const baseStyles = `
  inline-flex items-center justify-center gap-2
  font-medium transition-all duration-150 ease-out
  focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2
  disabled:opacity-50 disabled:cursor-not-allowed
  whitespace-nowrap
`;

const variantStyles = {
  primary: `
    bg-[var(--mf-color-brand-primary)] text-white
    hover:bg-[var(--mf-color-brand-primary-hover)]
    active:bg-[var(--mf-color-brand-primary-active)]
    focus-visible:ring-[var(--mf-color-brand-primary)]
    shadow-sm
  `,
  secondary: `
    bg-[var(--mf-bg-surface)] text-[var(--mf-text-primary)]
    border border-[var(--mf-border-default)]
    hover:bg-[var(--mf-bg-surface-hover)]
    active:bg-[var(--mf-bg-surface-active)]
    focus-visible:ring-[var(--mf-color-brand-primary)]
  `,
  outline: `
    bg-transparent text-[var(--mf-color-brand-primary)]
    border border-[var(--mf-color-brand-primary)]
    hover:bg-[var(--mf-color-brand-primary-light)]
    active:bg-[var(--mf-color-brand-primary-light)]
    focus-visible:ring-[var(--mf-color-brand-primary)]
  `,
  ghost: `
    bg-transparent text-[var(--mf-text-secondary)]
    hover:bg-[var(--mf-bg-surface-hover)]
    active:bg-[var(--mf-bg-surface-active)]
    focus-visible:ring-[var(--mf-color-brand-primary)]
  `,
  danger: `
    bg-[var(--mf-color-error)] text-white
    hover:bg-[var(--mf-color-error-hover)]
    active:bg-[var(--mf-color-error-active)]
    focus-visible:ring-[var(--mf-color-error)]
    shadow-sm
  `,
  success: `
    bg-[var(--mf-color-success)] text-white
    hover:bg-[var(--mf-color-success-hover)]
    active:bg-[var(--mf-color-success)]
    focus-visible:ring-[var(--mf-color-success)]
    shadow-sm
  `,
};

const sizeStyles = {
  xs: 'h-7 px-2 text-[11px] gap-1.5',
  sm: 'h-8 px-3 text-[12px] gap-1.5',
  md: 'h-9 px-4 text-[13px] gap-2',
  lg: 'h-10 px-5 text-[14px] gap-2',
  xl: 'h-11 px-6 text-[15px] gap-2.5',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      loading = false,
      leftIcon,
      rightIcon,
      fullWidth = false,
      children,
      className = '',
      disabled,
      ...props
    },
    ref
  ) => {
    const isDisabled = disabled || loading;

    return (
      <button
        ref={ref}
        className={`
          ${baseStyles}
          ${variantStyles[variant]}
          ${sizeStyles[size]}
          ${fullWidth ? 'w-full' : ''}
          ${className}
        `}
        disabled={isDisabled}
        aria-busy={loading}
        {...props}
      >
        {loading ? (
          <svg
            className="animate-spin h-4 w-4"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="3"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
        ) : leftIcon ? (
          <span className="flex-shrink-0" aria-hidden="true">{leftIcon}</span>
        ) : null}
        {children}
        {!loading && rightIcon && <span className="flex-shrink-0" aria-hidden="true">{rightIcon}</span>}
      </button>
    );
  }
);

Button.displayName = 'Button';