import { type SVGAttributes } from 'react';

export interface TrendIconProps extends SVGAttributes<SVGSVGElement> {
  trend: 'up' | 'down' | 'neutral';
  size?: 'sm' | 'md' | 'lg';
}

export function TrendIcon({ trend, size = 'md', className = '', ...props }: TrendIconProps) {
  const sizeStyles = {
    sm: 'w-3 h-3',
    md: 'w-4 h-4',
    lg: 'w-5 h-5',
  };

  if (trend === 'neutral') {
    return (
      <svg
        className={`${sizeStyles[size]} ${className}`}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        {...props}
      >
        <path d="M5 12h14" />
      </svg>
    );
  }

  return (
    <svg
      className={`${sizeStyles[size]} ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {trend === 'up' ? (
        <>
          <path d="M18 15l-6-6-6 6" />
          <path d="M12 19V9" />
        </>
      ) : (
        <>
          <path d="M6 9l6 6 6-6" />
          <path d="M12 5v10" />
        </>
      )}
    </svg>
  );
}