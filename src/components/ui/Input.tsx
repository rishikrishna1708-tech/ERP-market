import { forwardRef, type InputHTMLAttributes, type TextareaHTMLAttributes, type ReactNode, type ChangeEvent } from 'react';

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: string;
  hint?: string;
  error?: string;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  leftElement?: ReactNode;
  rightElement?: ReactNode;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

const baseStyles = `
  w-full
  bg-[var(--mf-bg-surface)]
  text-[var(--mf-text-primary)]
  placeholder:text-[var(--mf-text-tertiary)]
  border rounded-lg
  transition-all duration-150 ease-out
  focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-0
  disabled:bg-[var(--mf-bg-surface-hover)] disabled:cursor-not-allowed
  selection:bg-[var(--mf-color-brand-primary)] selection:text-white
`;

const sizeStyles: Record<'xs' | 'sm' | 'md' | 'lg', string> = {
  xs: 'h-7 px-3 text-xs',
  sm: 'h-8 px-3 text-sm',
  md: 'h-9 px-3.5 text-base',
  lg: 'h-10 px-4 text-lg',
};

const stateStyles = {
  default: `
    border-[var(--mf-border-default)]
    hover:border-[var(--mf-border-strong)]
    focus-visible:border-[var(--mf-border-focus)] focus-visible:ring-[var(--mf-focus-ring)]
  `,
  error: `
    border-[var(--mf-color-error)]
    hover:border-[var(--mf-color-error)]
    focus-visible:border-[var(--mf-color-error)] focus-visible:ring-[var(--mf-focus-ring-error)]
  `,
  success: `
    border-[var(--mf-color-success)]
    hover:border-[var(--mf-color-success)]
    focus-visible:border-[var(--mf-color-success)] focus-visible:ring-[var(--mf-focus-ring-success)]
  `,
};

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      hint,
      error,
      leftIcon,
      rightIcon,
      leftElement,
      rightElement,
      size = 'md',
      className = '',
      id,
      ...props
    },
    ref
  ) => {
    const inputId = id || `input-${Math.random().toString(36).slice(2, 9)}`;
    const hintId = hint ? `${inputId}-hint` : undefined;
    const errorId = error ? `${inputId}-error` : undefined;
    const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

    const hasError = !!error;
    const hasSuccess = !hasError && props.value !== '' && props.value !== undefined && !props.disabled;

    const getSizeStyle = (s: string | number) => sizeStyles[s as 'xs' | 'sm' | 'md' | 'lg'];

    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-sm font-medium text-[var(--mf-text-primary)] mb-1.5"
          >
            {label}
          </label>
        )}
        <div className="relative">
          {(leftIcon || leftElement) && (
            <div
              className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-[var(--mf-text-tertiary)]"
              aria-hidden="true"
            >
              {leftElement || leftIcon}
            </div>
          )}
          <input
            ref={ref}
            id={inputId}
            className={`
              ${baseStyles}
              ${getSizeStyle(size)}
              ${stateStyles[hasError ? 'error' : hasSuccess ? 'success' : 'default']}
              ${(leftIcon || leftElement) ? 'pl-10' : ''}
              ${(rightIcon || rightElement) ? 'pr-10' : ''}
              ${className}
            `}
            aria-describedby={describedBy}
            aria-invalid={hasError}
            {...props}
          />
          {(rightIcon || rightElement) && (
            <div
              className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-[var(--mf-text-tertiary)]"
              aria-hidden="true"
            >
              {rightElement || rightIcon}
            </div>
          )}
        </div>
        {error && (
          <p id={errorId} className="mt-1.5 text-sm text-[var(--mf-color-error)] flex items-center gap-1" role="alert">
            <svg className="h-3.5 w-3.5 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z" />
            </svg>
            {error}
          </p>
        )}
        {hint && !error && (
          <p id={hintId} className="mt-1.5 text-sm text-[var(--mf-text-tertiary)]">
            {hint}
          </p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';

export interface TextareaProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange'> {
  label?: string;
  hint?: string;
  error?: string;
  rows?: number;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
  id?: string;
  onChange?: (e: ChangeEvent<HTMLTextAreaElement>) => void;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    {
      label,
      hint,
      error,
      rows = 3,
      size = 'md',
      className = '',
      id,
      onChange,
      ...props
    },
    ref
  ) => {
    const textareaId = id || `textarea-${Math.random().toString(36).slice(2, 9)}`;
    const hintId = hint ? `${textareaId}-hint` : undefined;
    const errorId = error ? `${textareaId}-error` : undefined;
    const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

    const hasError = !!error;

    const getSizeStyle = (s: string | number) => sizeStyles[s as 'xs' | 'sm' | 'md' | 'lg'];

    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={textareaId}
            className="block text-sm font-medium text-[var(--mf-text-primary)] mb-1.5"
          >
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={textareaId}
          rows={rows}
          className={`
            ${baseStyles}
            ${getSizeStyle(size)}
            ${stateStyles[hasError ? 'error' : 'default']}
            resize-y min-h-[80px]
            ${className}
          `}
          aria-describedby={describedBy}
          aria-invalid={hasError}
          onChange={onChange}
          {...props}
        />
        {error && (
          <p id={errorId} className="mt-1.5 text-sm text-[var(--mf-color-error)] flex items-center gap-1" role="alert">
            <svg className="h-3.5 w-3.5 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z" />
            </svg>
            {error}
          </p>
        )}
        {hint && !error && (
          <p id={hintId} className="mt-1.5 text-sm text-[var(--mf-text-tertiary)]">
            {hint}
          </p>
        )}
      </div>
    );
  }
);

Textarea.displayName = 'Textarea';