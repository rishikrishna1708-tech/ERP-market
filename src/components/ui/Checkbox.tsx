import { type InputHTMLAttributes, type ReactNode, forwardRef } from 'react';
import { Check } from 'lucide-react';

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'size'> {
  label?: ReactNode;
  description?: ReactNode;
  indeterminate?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  labelClassName?: string;
}

const sizeStyles = {
  sm: 'w-3.5 h-3.5',
  md: 'w-4 h-4',
  lg: 'w-5 h-5',
};

const iconSizeStyles = {
  sm: 'w-2.5 h-2.5',
  md: 'w-3 h-3',
  lg: 'w-3.5 h-3.5',
};

const labelSizeStyles = {
  sm: 'text-sm',
  md: 'text-sm',
  lg: 'text-base',
};

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  (
    {
      label,
      description,
      indeterminate = false,
      size = 'md',
      className = '',
      labelClassName = '',
      id,
      disabled = false,
      required = false,
      ...props
    },
    ref
  ) => {
    const checkboxId = id || `checkbox-${Math.random().toString(36).slice(2, 9)}`;

    return (
      <div className="flex items-start gap-2">
        <div className="relative flex-shrink-0">
          <input
            ref={ref}
            type="checkbox"
            id={checkboxId}
            disabled={disabled}
            required={required}
            aria-describedby={description ? `${checkboxId}-description` : undefined}
            className={`
              appearance-none
              ${sizeStyles[size]}
              rounded
              border-2
              transition-all duration-150
              cursor-pointer
              ${disabled
                ? 'bg-[var(--mf-bg-muted)] border-[var(--mf-border-subtle)] cursor-not-allowed opacity-50'
                : 'border-[var(--mf-border-default)] bg-[var(--mf-bg-surface)] hover:border-[var(--mf-color-brand-primary)]'}
              focus:outline-none focus:ring-2 focus:ring-[var(--mf-color-brand-primary)] focus:ring-offset-2
              ${indeterminate
                ? 'bg-[var(--mf-color-brand-primary)] border-[var(--mf-color-brand-primary)]'
                : ''}
              ${className}
            `}
            {...props}
          />
          {(indeterminate || props.checked) && (
            <Check
              className={`
                absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2
                text-white pointer-events-none
                ${iconSizeStyles[size]}
              `}
              aria-hidden="true"
            />
          )}
        </div>
        {(label || description) && (
          <div className="flex flex-col gap-0.5">
            {label && (
              <label
                htmlFor={checkboxId}
                className={`
                  font-medium text-[var(--mf-text-primary)]
                  ${labelSizeStyles[size]}
                  cursor-pointer
                  ${disabled ? 'text-[var(--mf-text-tertiary)] cursor-not-allowed' : ''}
                  ${labelClassName}
                `}
              >
                {label}
              </label>
            )}
            {description && (
              <p
                id={`${checkboxId}-description`}
                className={`text-[var(--mf-text-tertiary)] ${labelSizeStyles[size]}`}
              >
                {description}
              </p>
            )}
          </div>
        )}
      </div>
    );
  }
);

Checkbox.displayName = 'Checkbox';