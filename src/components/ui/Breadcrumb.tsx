import { isValidElement, type ReactNode, type HTMLAttributes } from 'react';
import { ChevronRight, Home, type LucideIcon } from 'lucide-react';

function renderBreadcrumbIcon(icon: LucideIcon | ReactNode): ReactNode {
  if (!icon) return null;
  if (isValidElement(icon)) return icon;
  if (typeof icon === 'function' || (typeof icon === 'object' && 'render' in icon)) {
    const Icon = icon as LucideIcon;
    return <Icon className="w-4 h-4" />;
  }
  return icon as ReactNode;
}

export interface BreadcrumbItem {
  label: string;
  href?: string;
  onClick?: () => void;
  icon?: LucideIcon | ReactNode;
  current?: boolean;
}

export interface BreadcrumbProps extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
  items: BreadcrumbItem[];
  separator?: ReactNode;
  maxItems?: number;
  className?: string;
  'aria-label'?: string;
}

export function Breadcrumb({
  items,
  separator = <ChevronRight className="w-4 h-4 flex-shrink-0" />,
  maxItems = 5,
  className = '',
  'aria-label': ariaLabel = 'Breadcrumb',
  ...props
}: BreadcrumbProps) {
  const truncatedItems = items.length > maxItems
    ? [
        items[0],
        { label: '...', href: undefined, current: false } as BreadcrumbItem,
        ...items.slice(-(maxItems - 2)),
      ]
    : items;

  return (
    <nav
      aria-label={ariaLabel}
      className={`
        flex items-center gap-1.5 text-sm
        ${className}
      `}
      {...props}
    >
      <ol className="flex items-center gap-1.5 flex-wrap" role="list">
        {truncatedItems.map((item, index) => {
          const isLast = index === truncatedItems.length - 1;

          return (
            <li key={index} className="flex items-center gap-1.5">
              {index > 0 && <span className="flex-shrink-0 text-[var(--color-slate-400)]" aria-hidden="true">{separator}</span>}
              {item.href ? (
                <a
                  href={item.href}
                  className={`
                    flex items-center gap-1.5
                    text-[var(--color-slate-600)]
                    hover:text-[var(--color-primary-600)]
                    transition-colors
                    ${isLast ? 'font-medium text-[var(--color-slate-900)]' : ''}
                  `}
                  aria-current={isLast ? 'page' : undefined}
                >
                  {item.icon && <span className="flex-shrink-0">{renderBreadcrumbIcon(item.icon)}</span>}
                  {item.label}
                </a>
              ) : item.onClick ? (
                <button
                  type="button"
                  onClick={item.onClick}
                  className={`
                    flex items-center gap-1.5
                    text-[var(--color-slate-600)]
                    hover:text-[var(--color-primary-600)]
                    transition-colors
                    ${isLast ? 'font-medium text-[var(--color-slate-900)]' : ''}
                  `}
                  aria-current={isLast ? 'page' : undefined}
                >
                  {item.icon && <span className="flex-shrink-0">{renderBreadcrumbIcon(item.icon)}</span>}
                  {item.label}
                </button>
              ) : (
                <span
                  className={`
                    flex items-center gap-1.5
                    font-medium
                    text-[var(--color-slate-900)]
                    ${isLast ? '' : 'text-[var(--color-slate-500)]'}
                  `}
                  aria-current={isLast ? 'page' : undefined}
                >
                  {item.icon && <span className="flex-shrink-0">{renderBreadcrumbIcon(item.icon)}</span>}
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export interface BreadcrumbAutoProps extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
  routes: Array<{ path: string; label: string; icon?: LucideIcon | ReactNode }>;
  separator?: ReactNode;
  className?: string;
  'aria-label'?: string;
}

export function BreadcrumbAuto({
  routes,
  separator = <ChevronRight className="w-4 h-4 flex-shrink-0" />,
  className = '',
  'aria-label': ariaLabel = 'Breadcrumb',
  ...props
}: BreadcrumbAutoProps) {
  // Simple version without react-router - just use window.location
  const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';

  const pathSegments = pathname.split('/').filter(Boolean);
  const matchedRoutes = routes.filter((route) => {
    const routeSegments = route.path.split('/').filter(Boolean);
    return routeSegments.every((seg, i) => seg === pathSegments[i]);
  });

  const items: BreadcrumbItem[] = [
    { label: 'Home', href: '/', icon: Home },
    ...matchedRoutes.map((route, index) => ({
      label: route.label,
      href: route.path,
      icon: route.icon,
      current: index === matchedRoutes.length - 1,
    })),
  ];

  return (
    <Breadcrumb
      items={items}
      separator={separator}
      className={className}
      aria-label={ariaLabel}
      {...props}
    />
  );
}