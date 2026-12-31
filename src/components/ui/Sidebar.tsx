import React, { type ReactNode, useState, useRef, useEffect, useCallback, isValidElement } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Menu,
  X,
  Home,
  ShoppingCart,
  Package,
  Users,
  CreditCard,
  BarChart2,
  Settings,
  HelpCircle,
  Bell,
  Search,
  Command,
  type LucideIcon,
} from 'lucide-react';
import { Tooltip } from './Tooltip';
import { Badge } from './Badge';
import { Avatar } from './Avatar';

export interface NavItem {
  key: string;
  label: string;
  icon: LucideIcon | ReactNode;
  href?: string;
  onClick?: () => void;
  badge?: string | number;
  badgeVariant?: 'default' | 'success' | 'warning' | 'error' | 'info';
  children?: NavItem[];
  disabled?: boolean;
  permissions?: string[];
}

const renderIcon = (icon: LucideIcon | ReactNode, size: 'sm' | 'md' | 'lg' = 'md') => {
  const iconSizeStyles = {
    sm: 'w-4 h-4',
    md: 'w-5 h-5',
    lg: 'w-5 h-5',
  };
  if (isValidElement(icon)) {
    return React.cloneElement(icon as React.ReactElement, { className: iconSizeStyles[size] } as React.SVGAttributes<SVGSVGElement>);
  }
  if (typeof icon === 'function' || (icon && typeof icon === 'object' && 'render' in icon)) {
    return React.createElement(icon as LucideIcon, { className: iconSizeStyles[size] });
  }
  return null;
};

export interface NavSection {
  title?: string;
  items: NavItem[];
}

export interface SidebarProps {
  sections: NavSection[];
  collapsed?: boolean;
  onCollapseChange?: (collapsed: boolean) => void;
  selectedKey?: string;
  onSelect?: (key: string) => void;
  user?: {
    name: string;
    email: string;
    role: string;
    avatar?: string;
  };
  brand?: {
    logo?: ReactNode;
    name: string;
    tagline?: string;
  };
  className?: string;
  'aria-label'?: string;
}

const DEFAULT_SECTIONS: NavSection[] = [
  {
    title: 'Main',
    items: [
      { key: 'dashboard', label: 'Dashboard', icon: Home, href: '/dashboard' },
      { key: 'pos', label: 'POS', icon: ShoppingCart, href: '/pos' },
    ],
  },
  {
    title: 'Operations',
    items: [
      { key: 'inventory', label: 'Inventory', icon: Package, href: '/inventory' },
      { key: 'purchases', label: 'Purchases', icon: ShoppingCart, href: '/purchases' },
      { key: 'sales', label: 'Sales', icon: BarChart2, href: '/sales' },
      { key: 'expenses', label: 'Expenses', icon: CreditCard, href: '/expenses' },
    ],
  },
  {
    title: 'Management',
    items: [
      { key: 'products', label: 'Products', icon: Package, href: '/products' },
      { key: 'customers', label: 'Customers', icon: Users, href: '/customers' },
      { key: 'suppliers', label: 'Suppliers', icon: Users, href: '/suppliers' },
      { key: 'staff', label: 'Staff', icon: Users, href: '/staff' },
    ],
  },
  {
    title: 'Analytics',
    items: [
      { key: 'reports', label: 'Reports', icon: BarChart2, href: '/reports' },
      { key: 'analytics', label: 'Analytics', icon: BarChart2, href: '/analytics' },
    ],
  },
  {
    title: 'Settings',
    items: [
      { key: 'settings', label: 'Settings', icon: Settings, href: '/settings' },
      { key: 'help', label: 'Help', icon: HelpCircle, href: '/help' },
    ],
  },
];

export function Sidebar({
  sections = DEFAULT_SECTIONS,
  collapsed = false,
  onCollapseChange,
  selectedKey,
  onSelect,
  user,
  brand,
  className = '',
  'aria-label': ariaLabel = 'Main navigation',
}: SidebarProps) {
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());
  const [mobileOpen, setMobileOpen] = useState(false);
  const sidebarRef = useRef<HTMLDivElement>(null);

  const handleItemClick = (item: NavItem) => {
    if (item.disabled) return;

    if (item.children && item.children.length > 0) {
      setExpandedItems((prev) => {
        const next = new Set(prev);
        if (next.has(item.key)) {
          next.delete(item.key);
        } else {
          next.add(item.key);
        }
        return next;
      });
    } else {
      onSelect?.(item.key);
      if (window.innerWidth < 1024) {
        setMobileOpen(false);
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent, item: NavItem) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleItemClick(item);
    } else if (e.key === 'ArrowRight' && item.children?.length) {
      e.preventDefault();
      setExpandedItems((prev) => new Set(prev).add(item.key));
    } else if (e.key === 'ArrowLeft' && item.children?.length) {
      e.preventDefault();
      setExpandedItems((prev) => {
        const next = new Set(prev);
        next.delete(item.key);
        return next;
      });
    }
  };

  const renderNavItem = (item: NavItem, depth = 0, parentKey = '') => {
    const isExpanded = expandedItems.has(item.key);
    const isSelected = selectedKey === item.key;
    const hasChildren = item.children && item.children.length > 0;
    const fullKey = parentKey ? `${parentKey}.${item.key}` : item.key;

    return (
      <div key={fullKey}>
        <button
          onClick={() => handleItemClick(item)}
          onKeyDown={(e) => handleKeyDown(e, item)}
          disabled={item.disabled}
          className={`
            w-full flex items-center gap-3 px-3 py-2.5 rounded-lg
            transition-all duration-150
            ${isSelected
              ? 'bg-[var(--mf-color-brand-primary-light)] text-[var(--mf-color-brand-primary)]'
              : 'text-[var(--mf-text-secondary)] hover:bg-[var(--mf-bg-hover)] hover:text-[var(--mf-text-primary)]'}
            ${item.disabled ? 'opacity-50 cursor-not-allowed' : ''}
            ${depth > 0 ? 'pl-8' : ''}
            ${collapsed && depth === 0 && !hasChildren ? 'justify-center' : ''}
          `}
          aria-expanded={hasChildren ? isExpanded : undefined}
          aria-selected={isSelected && !hasChildren}
          aria-disabled={item.disabled}
          role={hasChildren ? 'button' : 'menuitem'}
          tabIndex={collapsed && depth === 0 ? -1 : 0}
        >
          <span className="w-5 h-5 flex-shrink-0 flex items-center justify-center" aria-hidden="true">
            {renderIcon(item.icon)}
          </span>
          {!collapsed && depth === 0 && (
            <>
              <span className="flex-1 text-sm font-medium truncate">{item.label}</span>
              {hasChildren && (
                <ChevronDown
                  className={`
                    w-4 h-4 flex-shrink-0 text-[var(--mf-text-tertiary)]
                    transition-transform duration-150
                    ${isExpanded ? 'rotate-180' : ''}
                  `}
                  aria-hidden="true"
                />
              )}
              {item.badge !== undefined && (
                <Badge variant={item.badgeVariant || 'default'} size="sm">
                  {item.badge}
                </Badge>
              )}
            </>
          )}
        </button>

        {!collapsed && hasChildren && isExpanded && (
          <div className="mt-1 space-y-1" role="menu" aria-label={item.label}>
            {item.children!.map((child) => renderNavItem(child, depth + 1, fullKey))}
          </div>
        )}

        {collapsed && depth === 0 && (
          <Tooltip content={item.label} position="right">
            <button
              onClick={() => handleItemClick(item)}
              disabled={item.disabled}
              className={`
                relative p-2 rounded-lg
                ${isSelected
                  ? 'bg-[var(--mf-color-brand-primary-light)] text-[var(--mf-color-brand-primary)]'
                  : 'text-[var(--mf-text-tertiary)] hover:bg-[var(--mf-bg-hover)] hover:text-[var(--mf-text-primary)]'}
                ${item.disabled ? 'opacity-50 cursor-not-allowed' : ''}
                transition-colors
              `}
              aria-label={item.label}
              aria-expanded={hasChildren ? isExpanded : undefined}
            >
              <span className="w-5 h-5 flex items-center justify-center" aria-hidden="true">
                {renderIcon(item.icon)}
              </span>
              {item.badge !== undefined && (
                <span className="absolute -top-1 -right-1 w-5 h-5 flex items-center justify-center">
                  <Badge variant={item.badgeVariant || 'default'} size="xs">
                    {item.badge}
                  </Badge>
                </span>
              )}
            </button>
          </Tooltip>
        )}
      </div>
    );
  };

  const renderSection = (section: NavSection, index: number) => {
    return (
      <div key={index} className="space-y-1">
        {section.title && !collapsed && (
          <div className="px-3 py-2 text-xs font-semibold text-[var(--mf-text-tertiary)] uppercase tracking-wider">
            {section.title}
          </div>
        )}
        <nav className="space-y-1" aria-label={section.title || `Navigation section ${index + 1}`}>
          {section.items.map((item) => renderNavItem(item))}
        </nav>
      </div>
    );
  };

  const sidebarContent = (
    <div
      ref={sidebarRef}
      className={`
        fixed inset-y-0 left-0 z-40 flex flex-col
        bg-[var(--mf-bg-surface)] border-r border-[var(--mf-border-subtle)]
        transition-all duration-300 ease-in-out
        ${collapsed ? 'w-16' : 'w-64'}
        ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        ${className}
      `}
      role="navigation"
      aria-label={ariaLabel}
    >
      <div className="flex h-16 items-center justify-between px-4 border-b border-[var(--mf-border-subtle)]">
        {!collapsed && brand && (
          <div className="flex items-center gap-3 min-w-0 flex-1">
            {brand.logo && (
              <div className="w-8 h-8 flex-shrink-0 flex items-center justify-center rounded-lg bg-[var(--mf-color-brand-primary)] text-white">
                {brand.logo}
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-lg font-bold text-[var(--mf-text-primary)] truncate">
                {brand.name}
              </h1>
              {brand.tagline && (
                <p className="text-xs text-[var(--mf-text-tertiary)] truncate">
                  {brand.tagline}
                </p>
              )}
            </div>
          </div>
        )}
        <button
          onClick={() => onCollapseChange?.(!collapsed)}
          className={`
            p-2 rounded-lg text-[var(--mf-text-tertiary)]
            hover:bg-[var(--mf-bg-hover)] hover:text-[var(--mf-text-primary)]
            transition-colors flex-shrink-0
            ${collapsed ? 'mx-auto' : ''}
          `}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
        >
          {collapsed ? (
            <ChevronRight className="w-5 h-5" />
          ) : (
            <ChevronLeft className="w-5 h-5" />
          )}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-6">
        {sections.map(renderSection)}
      </div>

      {user && !collapsed && (
        <div className="p-3 border-t border-[var(--mf-border-subtle)]">
          <div className="flex items-center gap-3">
            <Avatar
              alt={user.name}
              src={user.avatar}
              size="md"
              shape="circle"
            />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-[var(--mf-text-primary)] truncate">
                {user.name}
              </p>
              <p className="text-xs text-[var(--mf-text-tertiary)] truncate">
                {user.email}
              </p>
              <Badge variant="info" size="xs" className="mt-1">
                {user.role}
              </Badge>
            </div>
          </div>
        </div>
      )}

      {collapsed && user && (
        <div className="absolute bottom-0 left-0 right-0 p-3 border-t border-[var(--mf-border-subtle)]">
          <Tooltip content={`${user.name} (${user.role})`} position="right">
            <Avatar
              alt={user.name}
              src={user.avatar}
              size="sm"
              shape="circle"
              className="mx-auto"
            />
          </Tooltip>
        </div>
      )}
    </div>
  );

  const overlay = mobileOpen && window.innerWidth < 1024 ? (
    <div
      className="fixed inset-0 z-30 bg-black/50 lg:hidden"
      onClick={() => setMobileOpen(false)}
      aria-hidden="true"
    />
  ) : null;

  return (
    <>
      {overlay}
      {typeof window !== 'undefined' ? createPortal(sidebarContent, document.body) : sidebarContent}
      <button
        className="lg:hidden fixed top-4 left-4 z-50 p-2 rounded-lg bg-[var(--mf-bg-surface)] border border-[var(--mf-border-default)] shadow-[var(--mf-shadow-elevated)]"
        onClick={() => setMobileOpen(true)}
        aria-label="Open navigation menu"
      >
        <Menu className="w-6 h-6 text-[var(--mf-text-primary)]" />
      </button>
    </>
  );
}

export interface SidebarTriggerProps {
  onClick: () => void;
  className?: string;
}

export function SidebarTrigger({ onClick, className = '' }: SidebarTriggerProps) {
  return (
    <button
      onClick={onClick}
      className={`
        p-2 rounded-lg text-[var(--mf-text-tertiary)]
        hover:bg-[var(--mf-bg-hover)] hover:text-[var(--mf-text-primary)]
        transition-colors
        ${className}
      `}
      aria-label="Toggle navigation menu"
    >
      <Menu className="w-5 h-5" />
    </button>
  );
}