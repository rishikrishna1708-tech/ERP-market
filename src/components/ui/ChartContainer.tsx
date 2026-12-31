import { type ReactNode, type HTMLAttributes, useRef, useEffect, useState } from 'react';
import { ResponsiveContainer as RechartsResponsiveContainer } from 'recharts';
import { Skeleton } from './Skeleton';

export interface ChartContainerProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  children: ReactNode;
  title?: string;
  description?: string;
  action?: ReactNode;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  height?: number | string;
  className?: string;
  noPadding?: boolean;
  responsive?: boolean;
}

const getHeightValue = (height: number | string): number => {
  return typeof height === 'number' ? height : parseInt(height, 10) || 300;
};

export function ChartContainer({
  children,
  title,
  description,
  action,
  loading = false,
  error,
  onRetry,
  height = 300,
  className = '',
  noPadding = false,
  responsive = true,
  ...props
}: ChartContainerProps) {
  const [isMounted, setIsMounted] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const heightValue = getHeightValue(height);

  useEffect(() => {
    setIsMounted(true);
    return () => setIsMounted(false);
  }, []);

  if (loading) {
    const skeletonHeight = heightValue - (noPadding ? 0 : title ? 80 : 40);
    return (
      <div
        ref={containerRef}
        className={`
          bg-[var(--mf-bg-surface)] border border-[var(--mf-border-subtle)]
          rounded-xl ${noPadding ? '' : 'p-4'} ${className}
        `}
        style={{ height: typeof height === 'number' ? `${height}px` : height }}
        {...props}
      >
        {!noPadding && title && (
          <div className="mb-4 flex items-center justify-between">
            <div>
              <Skeleton variant="text" width="40%" height={24} />
              {description && <Skeleton variant="text" width="60%" height={16} className="mt-1" />}
            </div>
            {action && <Skeleton variant="rectangular" width={100} height={36} />}
          </div>
        )}
        <Skeleton variant="rectangular" width="100%" height={Math.max(skeletonHeight, 100)} />
      </div>
    );
  }

  if (error) {
    return (
      <div
        ref={containerRef}
        className={`
          bg-[var(--mf-bg-surface)] border border-[var(--mf-border-subtle)]
          rounded-xl ${noPadding ? '' : 'p-4'} ${className}
        `}
        style={{ height: typeof height === 'number' ? `${height}px` : height }}
        {...props}
      >
        <div className="flex flex-col items-center justify-center h-full text-center p-4">
          <div className="w-12 h-12 rounded-full bg-[var(--mf-color-error-light)] flex items-center justify-center mb-4 text-[var(--mf-color-error)]">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-[var(--mf-text-primary)] mb-1">Failed to load chart</h3>
          <p className="text-sm text-[var(--mf-text-tertiary)] mb-4 max-w-sm">{error}</p>
          {onRetry && (
            <button
              onClick={onRetry}
              className="px-4 py-2 text-sm font-medium text-[var(--mf-color-brand-primary)] hover:text-[var(--mf-color-brand-primary)]/80"
            >
              Try again
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`
        bg-[var(--mf-bg-surface)] border border-[var(--mf-border-subtle)]
        rounded-xl ${noPadding ? '' : 'p-4'} ${className}
      `}
      style={{ height: typeof height === 'number' ? `${height}px` : height, minHeight: '200px' }}
      {...props}
    >
      {!noPadding && (title || action) && (
        <div className="mb-4 flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            {title && (
              <h3 className="text-lg font-semibold text-[var(--mf-text-primary)] truncate">
                {title}
              </h3>
            )}
            {description && (
              <p className="mt-1 text-sm text-[var(--mf-text-tertiary)]">
                {description}
              </p>
            )}
          </div>
          {action && (
            <div className="flex-shrink-0 mt-1">{action}</div>
          )}
        </div>
      )}
      <div className="w-full h-full" style={{ minHeight: '150px' }}>
        {responsive ? (
          <RechartsResponsiveContainer width="100%" height="100%">
            {children}
          </RechartsResponsiveContainer>
        ) : children}
      </div>
    </div>
  );
}

export interface SparklineContainerProps {
  children: ReactNode;
  value: string | number;
  change?: number;
  trend?: 'up' | 'down' | 'neutral';
  label?: string;
  loading?: boolean;
  className?: string;
}

export function SparklineContainer({
  children,
  value,
  change,
  trend = 'neutral',
  label,
  loading = false,
  className = '',
}: SparklineContainerProps) {
  if (loading) {
    return (
      <div className={className}>
        <Skeleton variant="text" width="60%" height={28} />
        <Skeleton variant="text" width="40%" height={12} className="mt-1" />
        <Skeleton variant="rectangular" width="100%" height={60} className="mt-2" />
      </div>
    );
  }

  return (
    <div className={className}>
      {label && (
        <p className="text-xs font-medium text-[var(--mf-text-tertiary)] uppercase tracking-wider mb-1">
          {label}
        </p>
      )}
      <div className="flex items-baseline gap-2">
        <span className="text-2xl font-bold text-[var(--mf-text-primary)] tracking-tight">
          {value}
        </span>
        {change !== undefined && (
          <span className={`
            text-sm font-semibold
            ${trend === 'up' ? 'text-[var(--mf-color-success)]' : trend === 'down' ? 'text-[var(--mf-color-error)]' : 'text-[var(--mf-text-tertiary)]'}
          `}>
            {trend === 'up' ? '+' : ''}{change}%
          </span>
        )}
      </div>
      <div className="mt-2" style={{ height: '60px' }}>
        {children}
      </div>
    </div>
  );
}
