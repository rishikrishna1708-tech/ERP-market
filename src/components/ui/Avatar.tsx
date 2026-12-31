import React, { type HTMLAttributes, type ReactNode } from 'react';

export interface AvatarProps extends HTMLAttributes<HTMLDivElement> {
  src?: string;
  alt?: string;
  fallback?: ReactNode;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  shape?: 'circle' | 'square';
  status?: 'online' | 'offline' | 'busy' | 'away';
  statusPosition?: 'bottom-right' | 'top-right' | 'bottom-left' | 'top-left';
}

const sizeStyles = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-[11px]',
  md: 'w-10 h-10 text-[13px]',
  lg: 'w-12 h-12 text-[15px]',
  xl: 'w-16 h-16 text-[18px]',
  '2xl': 'w-20 h-20 text-[22px]',
};

const shapeStyles = {
  circle: 'rounded-full',
  square: 'rounded-xl',
};

const statusStyles = {
  online: 'bg-[var(--mf-color-success)]',
  offline: 'bg-[var(--mf-text-tertiary)]',
  busy: 'bg-[var(--mf-color-error)]',
  away: 'bg-[var(--mf-color-warning)]',
};

const statusPositionStyles = {
  'bottom-right': 'bottom-0 right-0',
  'top-right': 'top-0 right-0',
  'bottom-left': 'bottom-0 left-0',
  'top-left': 'top-0 left-0',
};

const statusSize = {
  xs: 'w-1.5 h-1.5',
  sm: 'w-2 h-2',
  md: 'w-2.5 h-2.5',
  lg: 'w-3 h-3',
  xl: 'w-3.5 h-3.5',
  '2xl': 'w-4 h-4',
};

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

function getColorFromName(name: string): string {
  const colors = [
    'bg-[var(--mf-color-brand-primary)]',
    'bg-[var(--mf-color-brand-accent)]',
    'bg-[var(--mf-color-success)]',
    'bg-[var(--mf-color-warning)]',
    'bg-[var(--mf-color-error)]',
    'bg-[var(--mf-color-info)]',
    'bg-[#7C3AED]',
    'bg-[#DB2777]',
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
}

export function Avatar({
  src,
  alt,
  fallback,
  size = 'md',
  shape = 'circle',
  status,
  statusPosition = 'bottom-right',
  className = '',
  ...props
}: AvatarProps) {
  const sizeClass = sizeStyles[size];
  const shapeClass = shapeStyles[shape];
  const statusClass = statusStyles[status || 'offline'];
  const positionClass = statusPositionStyles[statusPosition];
  const statusSizeClass = statusSize[size];

  const hasImage = !!src;
  const showFallback = !hasImage || (fallback && !src);

  return (
    <div
      className={`relative inline-flex shrink-0 ${sizeClass} ${className}`}
      {...props}
    >
      <div
        className={`
          ${sizeClass}
          ${shapeClass}
          overflow-hidden
          bg-[var(--mf-bg-surface-hover)]
          text-white
          flex items-center justify-center
          font-medium select-none
        `}
      >
        {hasImage ? (
          <img
            src={src}
            alt={alt || ''}
            className="w-full h-full object-cover"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
        ) : fallback ? (
          fallback
        ) : (
          <span className={getColorFromName(alt || 'User')}>
            {alt ? getInitials(alt) : '?'}
          </span>
        )}
      </div>
      {status && (
        <span
          className={`
            absolute ${positionClass} ${statusSizeClass}
            ${statusClass}
            border-2 border-[var(--mf-bg-surface)]
            ${shape === 'circle' ? 'rounded-full' : 'rounded'}
          `}
          aria-label={`Status: ${status}`}
        />
      )}
    </div>
  );
}

export interface AvatarGroupProps extends HTMLAttributes<HTMLDivElement> {
  max?: number;
  size?: AvatarProps['size'];
  children: ReactNode;
}

export function AvatarGroup({ max = 5, size = 'md', children, className = '', ...props }: AvatarGroupProps) {
  const childArray = Array.isArray(children) ? children : [children];
  const visibleChildren = childArray.slice(0, max);
  const remainingCount = childArray.length - max;

  return (
    <div className={`flex -space-x-2 ${className}`} {...props}>
      {visibleChildren.map((child, index) => (
        <div key={index} className="relative z-[auto]">
          {React.isValidElement(child) ? React.cloneElement(child as React.ReactElement<any>, { size }) : child}
        </div>
      ))}
      {remainingCount > 0 && (
        <div
          className={`
            ${sizeStyles[size]}
            ${shapeStyles.circle}
            bg-[var(--mf-bg-surface-hover)]
            border-2 border-[var(--mf-bg-surface)]
            flex items-center justify-center
            text-[var(--mf-text-secondary)]
            font-medium
          `}
          aria-label={`${remainingCount} more people`}
        >
          +{remainingCount}
        </div>
      )}
    </div>
  );
}