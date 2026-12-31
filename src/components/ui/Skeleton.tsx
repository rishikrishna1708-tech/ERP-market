import { type HTMLAttributes } from 'react';

export interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  variant?: 'text' | 'circular' | 'rectangular' | 'card' | 'table-row' | 'stat-tile';
  width?: string | number;
  height?: string | number;
  lines?: number;
  className?: string;
}

export function Skeleton({
  variant = 'text',
  width,
  height,
  lines = 1,
  className = '',
  style,
  ...props
}: SkeletonProps) {
  const baseStyle = {
    background: 'linear-gradient(90deg, var(--mf-color-slate-200) 25%, var(--mf-color-slate-100) 50%, var(--mf-color-slate-200) 75%)',
    backgroundSize: '200% 100%',
    animation: 'mf-skeleton-pulse 1.5s ease-in-out infinite',
    borderRadius: 'var(--mf-radius-md)',
    ...style,
  };

  const variantStyles: Record<string, React.CSSProperties> = {
    text: {
      height: height || '1rem',
      width: width || '100%',
      borderRadius: 'var(--mf-radius-sm)',
    },
    circular: {
      width: width || '2.5rem',
      height: height || '2.5rem',
      borderRadius: '50%',
    },
    rectangular: {
      width: width || '100%',
      height: height || '4rem',
      borderRadius: 'var(--mf-radius-lg)',
    },
    card: {
      width: width || '100%',
      height: height || '12rem',
      borderRadius: 'var(--mf-radius-xl)',
    },
    'table-row': {
      width: '100%',
      height: height || '3rem',
      borderRadius: 0,
    },
    'stat-tile': {
      width: '100%',
      height: height || '6rem',
      borderRadius: 'var(--mf-radius-xl)',
    },
  };

  if (variant === 'text' && lines > 1) {
    return (
      <div className={className} {...props}>
        {[...Array(lines)].map((_, i) => (
          <div
            key={i}
            style={{
              ...baseStyle,
              ...variantStyles.text,
              marginBottom: i < lines - 1 ? '0.5rem' : 0,
              width: i === lines - 1 ? '60%' : '100%',
            }}
          />
        ))}
      </div>
    );
  }

  return (
    <div
      className={className}
      style={{
        ...baseStyle,
        ...variantStyles[variant],
        width: variant === 'circular' ? variantStyles[variant].width : width || variantStyles[variant].width,
        height: variant === 'circular' ? variantStyles[variant].height : height || variantStyles[variant].height,
      }}
      {...props}
    />
  );
}

export interface SkeletonCardProps {
  className?: string;
  showHeader?: boolean;
  showContent?: boolean;
  showFooter?: boolean;
  contentLines?: number;
}

export function SkeletonCard({
  className = '',
  showHeader = true,
  showContent = true,
  showFooter = true,
  contentLines = 3,
}: SkeletonCardProps) {
  return (
    <div
      className={`
        bg-[var(--mf-bg-surface)] border border-[var(--mf-border-subtle)]
        rounded-xl p-4 animate-in fade-in-200
        ${className}
      `}
      aria-busy="true"
    >
      {showHeader && (
        <div className="flex items-center gap-4 mb-4">
          <Skeleton variant="circular" width={48} height={48} />
          <div className="flex-1 space-y-2">
            <Skeleton variant="text" width="40%" />
            <Skeleton variant="text" width="30%" />
          </div>
        </div>
      )}
      {showContent && (
        <div className="space-y-3">
          {[...Array(contentLines)].map((_, i) => (
            <Skeleton key={i} variant="text" width={i === contentLines - 1 ? '70%' : '100%' } />
          ))}
        </div>
      )}
      {showFooter && (
        <div className="mt-4 flex items-center justify-end gap-2">
          <Skeleton variant="rectangular" width={80} height={36} />
          <Skeleton variant="rectangular" width={100} height={36} />
        </div>
      )}
    </div>
  );
}

export interface SkeletonTableProps {
  rows?: number;
  columns?: number;
  showHeader?: boolean;
  className?: string;
}

export function SkeletonTable({
  rows = 5,
  columns = 4,
  showHeader = true,
  className = '',
}: SkeletonTableProps) {
  return (
    <div className={className} aria-busy="true">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          {showHeader && (
            <thead>
              <tr className="bg-[var(--mf-bg-muted)] border-b border-[var(--mf-border-subtle)]">
                {[...Array(columns)].map((_, i) => (
                  <th key={i} className="px-4 py-3 text-left">
                    <Skeleton variant="text" width="80%" height={20} />
                  </th>
                ))}
              </tr>
            </thead>
          )}
          <tbody className="divide-y divide-[var(--mf-border-subtle)]">
            {[...Array(rows)].map((_, rowIndex) => (
              <tr key={rowIndex} className={rowIndex % 2 === 1 ? 'bg-[var(--mf-bg-muted)]' : ''}>
                {[...Array(columns)].map((_, colIndex) => (
                  <td key={colIndex} className="px-4 py-3">
                    <Skeleton variant="text" width="90%" />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export interface SkeletonStatGridProps {
  columns?: 1 | 2 | 3 | 4;
  count?: number;
  className?: string;
}

export function SkeletonStatGrid({
  columns = 4,
  count = 4,
  className = '',
}: SkeletonStatGridProps) {
  const columnClasses = {
    1: 'grid-cols-1',
    2: 'grid-cols-1 sm:grid-cols-2',
    3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
    4: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4',
  };

  return (
    <div
      className={`
        grid ${columnClasses[columns]} gap-4
        ${className}
      `}
      aria-busy="true"
      role="list"
      aria-label="Key metrics loading"
    >
      {[...Array(count)].map((_, i) => (
        <Skeleton key={i} variant="stat-tile" />
      ))}
    </div>
  );
}