import { type HTMLAttributes, type ReactNode } from 'react';
import { TrendIcon } from './TrendIcon';

export interface StatTileProps extends HTMLAttributes<HTMLDivElement> {
  label: string;
  value: string | number;
  change?: number;
  changeLabel?: string;
  trend?: 'up' | 'down' | 'neutral';
  icon?: ReactNode;
  iconBg?: 'primary' | 'success' | 'warning' | 'error' | 'info' | 'accent';
  helperText?: string;
  loading?: boolean;
  size?: 'sm' | 'md' | 'lg';
  clickable?: boolean;
  onClick?: () => void;
}

const trendClass = {
  up: 'text-[var(--mf-color-success)]',
  down: 'text-[var(--mf-color-error)]',
  neutral: 'text-[var(--mf-text-tertiary)]',
};

const iconBgStyles = {
  primary: 'bg-[var(--mf-color-brand-primary-light)] text-[var(--mf-color-brand-primary)]',
  success: 'bg-[var(--mf-color-success-light)] text-[var(--mf-color-success)]',
  warning: 'bg-[var(--mf-color-warning-light)] text-[var(--mf-color-warning)]',
  error: 'bg-[var(--mf-color-error-light)] text-[var(--mf-color-error)]',
  info: 'bg-[var(--mf-color-info-light)] text-[var(--mf-color-info)]',
  accent: 'bg-[var(--mf-color-brand-accent-light)] text-[var(--mf-color-brand-accent)]',
};

const sizeStyles = {
  sm: 'p-3 gap-3',
  md: 'p-4 gap-4',
  lg: 'p-5 gap-4',
};

const iconSizeStyles = {
  sm: 'w-8 h-8 text-base',
  md: 'w-10 h-10 text-lg',
  lg: 'w-12 h-12 text-xl',
};

const valueSizeStyles = {
  sm: 'text-xl',
  md: 'text-2xl',
  lg: 'text-3xl',
};

export function StatTile({
  label,
  value,
  change,
  changeLabel,
  trend = 'neutral',
  icon,
  iconBg = 'primary',
  helperText,
  loading = false,
  size = 'md',
  clickable = false,
  onClick,
  className = '',
  ...props
}: StatTileProps) {
  const TrendComponent = trend !== 'neutral' ? TrendIcon : null;

  if (loading) {
    return (
      <div
        className={`
          bg-[var(--mf-bg-surface)] border border-[var(--mf-border-subtle)]
          rounded-xl ${sizeStyles[size]} ${className}
        `}
        aria-busy="true"
        {...props}
      >
        <div className="flex items-center justify-between">
          <div className="h-3 w-24 bg-[var(--mf-color-slate-200)] rounded animate-pulse" />
          <div className={`${iconSizeStyles[size]} rounded-lg bg-[var(--mf-color-slate-200)] animate-pulse`} />
        </div>
        <div className="mt-3 h-8 w-32 bg-[var(--mf-color-slate-200)] rounded animate-pulse" />
        {change !== undefined && (
          <div className="mt-2 h-4 w-28 bg-[var(--mf-color-slate-200)] rounded animate-pulse" />
        )}
      </div>
    );
  }

  return (
    <div
      className={`
        bg-[var(--mf-bg-surface)] border border-[var(--mf-border-subtle)]
        rounded-xl ${sizeStyles[size]}
        ${clickable ? 'cursor-pointer transition-all duration-150 hover:border-[var(--mf-border-default)] hover:shadow-[var(--mf-shadow-elevated)]' : ''}
        ${className}
      `}
      onClick={onClick}
      role={clickable ? 'button' : undefined}
      tabIndex={clickable ? 0 : undefined}
      onKeyDown={clickable ? (e) => { if ((e.key === 'Enter' || e.key === ' ') && onClick) onClick(); } : undefined}
      {...props}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-[var(--mf-text-tertiary)] tracking-wider uppercase">
            {label}
          </p>
          <p className={`
            ${valueSizeStyles[size]}
            font-bold text-[var(--mf-text-primary)]
            tracking-tight
            mt-1
            truncate
          `}>
            {value}
          </p>
          {helperText && (
            <p className="mt-1.5 text-xs text-[var(--mf-text-tertiary)]">
              {helperText}
            </p>
          )}
        </div>
        {icon && (
          <div
            className={`
              flex-shrink-0 ${iconSizeStyles[size]}
              rounded-lg ${iconBgStyles[iconBg]}
              flex items-center justify-center
            `}
            aria-hidden="true"
          >
            {icon}
          </div>
        )}
      </div>
      {change !== undefined && (
        <div className="mt-3 flex items-center gap-1.5">
          {trend !== 'neutral' && (
            <TrendIcon
              trend={trend}
              size="sm"
              className={trendClass[trend]}
            />
          )}
          <span className={`
            text-sm font-semibold
            ${trendClass[trend]}
          `}>
            {trend === 'up' ? '+' : trend === 'down' ? '' : ''}
            {change >= 0 && trend !== 'neutral' ? '+' : ''}
            {change}{changeLabel || '%'}
          </span>
          {changeLabel && (
            <span className="text-xs text-[var(--mf-text-tertiary)]">
              {changeLabel}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export interface StatTileGridProps {
  tiles: StatTileProps[];
  columns?: 1 | 2 | 3 | 4;
  gap?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function StatTileGrid({
  tiles,
  columns = 4,
  gap = 'md',
  className = '',
}: StatTileGridProps) {
  const columnClasses = {
    1: 'grid-cols-1',
    2: 'grid-cols-1 sm:grid-cols-2',
    3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
    4: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4',
  };

  const gapClasses = {
    sm: 'gap-3',
    md: 'gap-4',
    lg: 'gap-5',
  };

  return (
    <div
      className={`
        grid ${columnClasses[columns]} ${gapClasses[gap]}
        ${className}
      `}
      role="list"
      aria-label="Key metrics"
    >
      {tiles.map((tile, index) => (
        <StatTile key={index} {...tile} />
      ))}
    </div>
  );
}