import { type HTMLAttributes, type ReactNode, useRef, useEffect, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check, Search, X } from 'lucide-react';

export interface SelectOption<T = string> {
  value: T;
  label: string;
  disabled?: boolean;
  icon?: ReactNode;
  description?: string;
}

export interface SelectProps<T extends string | number = string> extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'value' | 'children'> {
  label?: string;
  hint?: string;
  error?: string;
  placeholder?: string;
  options: SelectOption<T>[];
  value?: T | T[];
  onChange?: (value: T | T[] | undefined) => void;
  multiple?: boolean;
  searchable?: boolean;
  clearable?: boolean;
  disabled?: boolean;
  required?: boolean;
  size?: 'sm' | 'md' | 'lg';
  maxHeight?: number;
  className?: string;
  menuClassName?: string;
  optionClassName?: string;
  renderValue?: (option: SelectOption<T>) => ReactNode;
  'aria-label'?: string;
  'aria-describedby'?: string;
}

const sizeStyles: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'px-3 py-1.5 text-sm gap-2',
  md: 'px-3 py-2 text-sm gap-2',
  lg: 'px-4 py-2.5 text-base gap-2.5',
};

const iconSizeStyles: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-4 h-4',
  md: 'w-5 h-5',
  lg: 'w-5 h-5',
};

function getValueString<T extends string | number>(value: T): string {
  return String(value);
}

export function Select<T extends string | number = string>({
  label,
  hint,
  error,
  placeholder = 'Select an option',
  options,
  value,
  onChange,
  multiple = false,
  searchable = false,
  clearable = false,
  disabled = false,
  required = false,
  size = 'md',
  maxHeight = 280,
  className = '',
  menuClassName = '',
  optionClassName = '',
  renderValue,
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
  ...props
}: SelectProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const selectRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const optionsRef = useRef<HTMLDivElement>(null);

  const filteredOptions = options.filter((opt) =>
    opt.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
    getValueString(opt.value).toLowerCase().includes(searchQuery.toLowerCase())
  );

  const isSelected = (opt: SelectOption<T>) => {
    if (multiple && Array.isArray(value)) {
      return value.includes(opt.value);
    }
    return value === opt.value;
  };

  const handleSelect = (opt: SelectOption<T>) => {
    if (opt.disabled) return;

    if (multiple) {
      const currentValues = (value as T[]) || [];
      const newValues = currentValues.includes(opt.value)
        ? currentValues.filter((v) => v !== opt.value)
        : [...currentValues, opt.value];
      onChange?.(newValues);
    } else {
      onChange?.(opt.value);
      setIsOpen(false);
    }
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange?.(multiple ? [] : undefined);
    setSearchQuery('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen) {
      if (['Enter', ' ', 'ArrowDown'].includes(e.key)) {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }

    switch (e.key) {
      case 'Escape':
        e.preventDefault();
        setIsOpen(false);
        selectRef.current?.focus();
        break;
      case 'ArrowDown':
        e.preventDefault();
        setHighlightedIndex((prev) => Math.min(prev + 1, filteredOptions.length - 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setHighlightedIndex((prev) => Math.max(prev - 1, -1));
        break;
      case 'Enter':
      case ' ':
        if (highlightedIndex >= 0 && highlightedIndex < filteredOptions.length) {
          e.preventDefault();
          handleSelect(filteredOptions[highlightedIndex]);
        }
        break;
      case 'Tab':
        setIsOpen(false);
        break;
    }
  };

  const handleOutsideClick = useCallback((e: MouseEvent) => {
    if (selectRef.current && !selectRef.current.contains(e.target as Node)) {
      setIsOpen(false);
    }
  }, []);

  useEffect(() => {
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [handleOutsideClick]);

  useEffect(() => {
    if (isOpen) {
      setHighlightedIndex(-1);
      setSearchQuery('');
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [isOpen]);

  useEffect(() => {
    if (highlightedIndex >= 0 && optionsRef.current) {
      const optionElement = optionsRef.current.children[highlightedIndex] as HTMLElement;
      optionElement?.scrollIntoView({ block: 'nearest' });
    }
  }, [highlightedIndex]);

  const selectedOptions = multiple && Array.isArray(value)
    ? value.map((v) => options.find((o) => o.value === v)).filter((o): o is SelectOption<T> => o !== undefined)
    : value !== undefined
    ? [options.find((o) => o.value === value)].filter((o): o is SelectOption<T> => o !== undefined)
    : [];

  const displayValue = multiple
    ? selectedOptions.map((o) => renderValue ? renderValue(o) : o.label).join(', ')
    : selectedOptions[0]
    ? renderValue
      ? renderValue(selectedOptions[0])
      : selectedOptions[0].label
    : '';

  const describedBy = [
    hint && `${props.id}-hint`,
    error && `${props.id}-error`,
    ariaDescribedBy,
  ].filter(Boolean).join(' ') || undefined;

  return (
    <div ref={selectRef} className={className} {...props}>
      {label && (
        <label
          htmlFor={props.id}
          className="block text-sm font-medium text-[var(--mf-text-primary)] mb-1.5"
        >
          {label} {required && <span className="text-[var(--mf-color-error)]" aria-hidden="true">*</span>}
        </label>
      )}
      <div
        className={`
          relative flex items-center ${sizeStyles[size]}
          bg-[var(--mf-bg-surface)] border rounded-lg
          transition-colors duration-150
          ${disabled
            ? 'bg-[var(--mf-bg-muted)] border-[var(--mf-border-subtle)] text-[var(--mf-text-tertiary)] cursor-not-allowed'
            : error
            ? 'border-[var(--mf-color-error)] focus:border-[var(--mf-color-error)] focus:ring-[var(--mf-color-error)]'
            : 'border-[var(--mf-border-default)] hover:border-[var(--mf-border-hover)]'
          }
          focus-within:ring-2 focus-within:ring-[var(--mf-color-brand-primary)] focus-within:border-transparent
        `}
        tabIndex={disabled ? -1 : 0}
        onKeyDown={handleKeyDown}
        onClick={() => !disabled && setIsOpen(!isOpen)}
        role={multiple ? 'listbox' : 'combobox'}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-multiselectable={multiple}
        aria-label={ariaLabel}
        aria-describedby={describedBy}
        aria-disabled={disabled}
        aria-required={required}
      >
        <div className="flex-1 min-w-0 flex items-center gap-2 overflow-hidden">
          {multiple ? (
            <>
              {selectedOptions.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 flex-1 min-w-0">
                  {selectedOptions.map((opt) => (
                    <span
                      key={getValueString(opt.value)}
                      className={`
                        inline-flex items-center gap-1 px-2 py-0.5 rounded-full
                        bg-[var(--mf-color-brand-primary-light)] text-[var(--mf-color-brand-primary)]
                        text-xs font-medium
                      `}
                    >
                      {opt.label}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelect(opt);
                        }}
                        className="p-0.5 rounded hover:bg-[var(--mf-color-brand-primary)]/20"
                        aria-label={`Remove ${opt.label}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              ) : (
                <span className="text-[var(--mf-text-tertiary)] truncate">{placeholder}</span>
              )}
            </>
          ) : (
            <span className={`
              truncate flex-1
              ${displayValue ? 'text-[var(--mf-text-primary)]' : 'text-[var(--mf-text-tertiary)]'}
            `}>
              {displayValue || placeholder}
            </span>
          )}
          {clearable && displayValue && !disabled && (
            <button
              type="button"
              onClick={handleClear}
              className="p-1 rounded hover:bg-[var(--mf-bg-hover)] text-[var(--mf-text-tertiary)] transition-colors"
              aria-label="Clear selection"
            >
              <X className={iconSizeStyles[size]} />
            </button>
          )}
        </div>
        <ChevronDown
          className={`
            ${iconSizeStyles[size]} text-[var(--mf-text-tertiary)]
            transition-transform duration-150
            ${isOpen ? 'rotate-180' : ''}
            flex-shrink-0
          `}
          aria-hidden="true"
        />
      </div>

      {hint && !error && (
        <p id={`${props.id}-hint`} className="mt-1.5 text-xs text-[var(--mf-text-tertiary)]">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${props.id}-error`} className="mt-1.5 text-xs text-[var(--mf-color-error)]" role="alert">
          {error}
        </p>
      )}

      {isOpen && (
        <Portal>
          <div
            ref={menuRef}
            className={`
              fixed z-50 mt-1.5 w-full max-h-[${maxHeight}px] overflow-auto
              bg-[var(--mf-bg-surface)] border border-[var(--mf-border-default)]
              rounded-lg shadow-[var(--mf-shadow-dropdown)]
              animate-in fade-in-100 zoom-in-95
              ${menuClassName}
            `}
            role="listbox"
            aria-multiselectable={multiple}
          >
            {searchable && (
              <div className="p-2 border-b border-[var(--mf-border-subtle)] sticky top-0 bg-[var(--mf-bg-surface)] z-10">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--mf-text-tertiary)]" />
                  <input
                    ref={inputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search options..."
                    className="w-full pl-9 pr-3 py-2 text-sm border border-[var(--mf-border-default)] rounded-lg bg-[var(--mf-bg-surface)] text-[var(--mf-text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--mf-color-brand-primary)] focus:border-transparent"
                  />
                </div>
              </div>
            )}
            <div
              ref={optionsRef}
              className="py-1"
              role="presentation"
            >
              {filteredOptions.length === 0 ? (
                <div className="px-3 py-4 text-center text-sm text-[var(--mf-text-tertiary)]">
                  {searchQuery ? 'No matching options' : 'No options available'}
                </div>
              ) : (
                filteredOptions.map((opt, index) => (
                  <div
                    key={getValueString(opt.value)}
                    role="option"
                    aria-selected={isSelected(opt)}
                    aria-disabled={opt.disabled}
                    className={`
                      ${sizeStyles[size]} px-3
                      ${isSelected(opt)
                        ? 'bg-[var(--mf-color-brand-primary-light)] text-[var(--mf-color-brand-primary)]'
                        : 'text-[var(--mf-text-secondary)] hover:bg-[var(--mf-bg-hover)]'}
                      ${opt.disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
                      ${optionClassName}
                    `}
                    onClick={() => handleSelect(opt)}
                    onMouseEnter={() => setHighlightedIndex(index)}
                  >
                    <div className="flex items-center gap-2">
                      {opt.icon && <span className="flex-shrink-0">{opt.icon}</span>}
                      <div className="flex-1 min-w-0">
                        <span className="truncate block font-medium">{opt.label}</span>
                        {opt.description && (
                          <span className="text-xs text-[var(--mf-text-tertiary)] truncate block">
                            {opt.description}
                          </span>
                        )}
                      </div>
                      {isSelected(opt) && (
                        <Check className="w-4 h-4 flex-shrink-0 text-[var(--mf-color-brand-primary)]" />
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </Portal>
      )}
    </div>
  );
}

function Portal({ children }: { children: ReactNode }) {
  if (typeof window === 'undefined') return null;
  return createPortal(children, document.body);
}