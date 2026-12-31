import { type HTMLAttributes, type ReactNode, forwardRef } from 'react';
import { X, CheckCircle, AlertCircle, AlertTriangle, Info } from 'lucide-react';

export type AlertVariant = 'success' | 'error' | 'warning' | 'info' | 'default';

export interface AlertProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  variant?: AlertVariant;
  title?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  dismissible?: boolean;
  onDismiss?: () => void;
  icon?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const variantStyles = {
  success: 'border-l-[var(--mf-color-success)] bg-[var(--mf-color-success-light)]/20 text-[var(--mf-color-success-dark)]',
  error: 'border-l-[var(--mf-color-error)] bg-[var(--mf-color-error-light)]/20 text-[var(--mf-color-error-dark)]',
  warning: 'border-l-[var(--mf-color-warning)] bg-[var(--mf-color-warning-light)]/20 text-[var(--mf-color-warning-dark)]',
  info: 'border-l-[var(--mf-color-info)] bg-[var(--mf-color-info-light)]/20 text-[var(--mf-color-info-dark)]',
  default: 'border-l-[var(--mf-border-default)] bg-[var(--mf-bg-muted)] text-[var(--mf-text-secondary)]',
};

const iconComponents = {
  success: CheckCircle,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
  default: Info,
};

const iconStyles = {
  success: 'text-[var(--mf-color-success)]',
  error: 'text-[var(--mf-color-error)]',
  warning: 'text-[var(--mf-color-warning)]',
  info: 'text-[var(--mf-color-info)]',
  default: 'text-[var(--mf-text-tertiary)]',
};

const sizeStyles = {
  sm: 'p-3 gap-2.5',
  md: 'p-4 gap-3',
  lg: 'p-5 gap-3.5',
};

const iconSizeStyles = {
  sm: 'w-4 h-4',
  md: 'w-5 h-5',
  lg: 'w-6 h-6',
};

const textSizeStyles = {
  sm: 'text-sm',
  md: 'text-sm',
  lg: 'text-base',
};

export const Alert = forwardRef<HTMLDivElement, AlertProps>(
  (
    {
      variant = 'default',
      title,
      description,
      action,
      dismissible = false,
      onDismiss,
      icon,
      size = 'md',
      className = '',
      role = 'alert',
      ...props
    },
    ref
  ) => {
    const Icon = iconComponents[variant];
    const alertId = `alert-${Math.random().toString(36).slice(2, 9)}`;

    return (
      <div
        ref={ref}
        role={role}
        id={alertId}
        className={`
          flex gap-3 rounded-lg border-l-4
          ${variantStyles[variant]}
          ${sizeStyles[size]}
          ${className}
        `}
        {...props}
      >
        {icon || Icon ? (
          <div className="flex-shrink-0 mt-0.5" aria-hidden="true">
            {icon ? (
              <span className={iconStyles[variant]}>{icon}</span>
            ) : (
              <Icon className={`${iconSizeStyles[size]} ${iconStyles[variant]}`} />
            )}
          </div>
        ) : null}
        <div className="flex-1 min-w-0">
          {title && (
            <div
              id={`${alertId}-title`}
              className={`
                font-semibold
                ${textSizeStyles[size]}
              `}
            >
              {title}
            </div>
          )}
          {description && (
            <div
              id={`${alertId}-description`}
              className={`
                mt-1
                ${textSizeStyles[size]}
                text-[var(--mf-text-secondary)]
              `}
            >
              {description}
            </div>
          )}
          {action && (
            <div className="mt-3">{action}</div>
          )}
        </div>
        {dismissible && (
          <button
            onClick={onDismiss}
            className="flex-shrink-0 p-1 rounded text-current/50 hover:text-current hover:bg-current/10 transition-colors"
            aria-label="Dismiss alert"
          >
            <X className={iconSizeStyles[size]} />
          </button>
        )}
      </div>
    );
  }
);

Alert.displayName = 'Alert';

export interface AlertTitleProps extends HTMLAttributes<HTMLDivElement> {
  className?: string;
}

export function AlertTitle({
  children,
  className = '',
  ...props
}: AlertTitleProps) {
  return (
    <div className={`font-semibold ${className}`} {...props}>
      {children}
    </div>
  );
}

export interface AlertDescriptionProps extends HTMLAttributes<HTMLDivElement> {
  className?: string;
}

export function AlertDescription({
  children,
  className = '',
  ...props
}: AlertDescriptionProps) {
  return (
    <div className={`mt-1 text-[var(--mf-text-secondary)] ${className}`} {...props}>
      {children}
    </div>
  );
}