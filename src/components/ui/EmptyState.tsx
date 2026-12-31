import React, { type ReactNode, type ReactElement } from 'react';
import { Plus, Search, Filter, RefreshCw, Box, Users, Package, ShoppingCart, CreditCard, BarChart2, Settings, HelpCircle, type LucideIcon } from 'lucide-react';
import { Button } from './Button';

type IconType = LucideIcon | ReactElement<any, any>;

export interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: IconType;
  action?: {
    label: string;
    onClick: () => void;
    variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
    icon?: IconType;
  };
  secondaryAction?: {
    label: string;
    onClick: () => void;
    variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  };
  illustration?: ReactNode;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

const sizeStyles = {
  sm: 'py-6 px-4',
  md: 'py-12 px-6',
  lg: 'py-16 px-8',
};

const iconSizeStyles = {
  sm: 'w-12 h-12',
  md: 'w-16 h-16',
  lg: 'w-20 h-20',
};

const titleSizeStyles = {
  sm: 'text-lg',
  md: 'text-xl',
  lg: 'text-2xl',
};

const descriptionSizeStyles = {
  sm: 'text-sm',
  md: 'text-base',
  lg: 'text-lg',
};

export function EmptyState({
  title,
  description,
  icon,
  action,
  secondaryAction,
  illustration,
  className = '',
  size = 'md',
}: EmptyStateProps) {
  return (
    <div
      className={`
        flex flex-col items-center justify-center text-center
        bg-[var(--mf-bg-surface)] border border-[var(--mf-border-subtle)]
        rounded-xl ${sizeStyles[size]} ${className}
      `}
      role="status"
      aria-live="polite"
    >
      {illustration ? (
        <div className="mb-6" aria-hidden="true">{illustration}</div>
      ) : icon ? (
        <div
          className={`
            mb-6 flex items-center justify-center ${iconSizeStyles[size]}
            text-[var(--mf-text-tertiary)]
            bg-[var(--mf-bg-muted)] rounded-full
          `}
          aria-hidden="true"
        >
          {typeof icon === 'function' || (icon && typeof icon === 'object' && 'render' in icon)
            ? React.createElement(icon as LucideIcon, { className: iconSizeStyles[size] })
            : icon}
        </div>
      ) : null}

      <h3 className={`
        font-semibold text-[var(--mf-text-primary)] ${titleSizeStyles[size]}
        mb-2
      `}>
        {title}
      </h3>

      {description && (
        <p className={`
          text-[var(--mf-text-secondary)] ${descriptionSizeStyles[size]}
          max-w-sm mx-auto mb-6 leading-relaxed
        `}>
          {description}
        </p>
      )}

      {(action || secondaryAction) && (
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full max-w-sm">
          {action && (
            <Button
              onClick={action.onClick}
              variant={action.variant || 'primary'}
              size={size === 'sm' ? 'sm' : size === 'lg' ? 'lg' : 'md'}
              leftIcon={action.icon
                ? (typeof action.icon === 'function' || (typeof action.icon === 'object' && 'render' in action.icon)
                    ? React.createElement(action.icon as LucideIcon, { className: 'w-4 h-4' })
                    : action.icon)
                : undefined}
              className="w-full sm:w-auto"
            >
              {action.label}
            </Button>
          )}
          {secondaryAction && (
            <Button
              onClick={secondaryAction.onClick}
              variant={secondaryAction.variant || 'outline'}
              size={size === 'sm' ? 'sm' : size === 'lg' ? 'lg' : 'md'}
              className="w-full sm:w-auto"
            >
              {secondaryAction.label}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

export const EmptyStatePresets = {
  noProducts: ({
    onAddProduct,
    onImport,
  }: {
    onAddProduct?: () => void;
    onImport?: () => void;
  }) => (
    <EmptyState
      title="No products yet"
      description="Start building your catalog by adding your first product or importing from a spreadsheet."
      icon={React.createElement(Package, { className: 'w-16 h-16' })}
      action={onAddProduct ? { label: 'Add Product', onClick: onAddProduct, icon: React.createElement(Plus, { className: 'w-4 h-4' }) } : undefined}
      secondaryAction={onImport ? { label: 'Import CSV', onClick: onImport, variant: 'outline' } : undefined}
    />
  ),

  noCustomers: ({
    onAddCustomer,
    onImport,
  }: {
    onAddCustomer?: () => void;
    onImport?: () => void;
  }) => (
    <EmptyState
      title="No customers yet"
      description="Add your first customer to start building relationships and tracking loyalty."
      icon={React.createElement(Users, { className: 'w-16 h-16' })}
      action={onAddCustomer ? { label: 'Add Customer', onClick: onAddCustomer, icon: React.createElement(Plus, { className: 'w-4 h-4' }) } : undefined}
      secondaryAction={onImport ? { label: 'Import CSV', onClick: onImport, variant: 'outline' } : undefined}
    />
  ),

  noSales: ({
    onOpenPos,
  }: {
    onOpenPos?: () => void;
  }) => (
    <EmptyState
      title="No sales recorded"
      description="Start your first sale at the Point of Sale or create an invoice."
      icon={React.createElement(ShoppingCart, { className: 'w-16 h-16' })}
      action={onOpenPos ? { label: 'Open POS', onClick: onOpenPos, icon: React.createElement(Plus, { className: 'w-4 h-4' }) } : undefined}
    />
  ),

  noPurchases: ({
    onAddPurchase,
  }: {
    onAddPurchase?: () => void;
  }) => (
    <EmptyState
      title="No purchase orders"
      description="Create a purchase order to restock inventory from your suppliers."
      icon={React.createElement(Package, { className: 'w-16 h-16' })}
      action={onAddPurchase ? { label: 'Create Purchase Order', onClick: onAddPurchase, icon: React.createElement(Plus, { className: 'w-4 h-4' }) } : undefined}
    />
  ),

  noExpenses: ({
    onAddExpense,
  }: {
    onAddExpense?: () => void;
  }) => (
    <EmptyState
      title="No expenses recorded"
      description="Track your business expenses to maintain accurate financial records."
      icon={React.createElement(CreditCard, { className: 'w-16 h-16' })}
      action={onAddExpense ? { label: 'Add Expense', onClick: onAddExpense, icon: React.createElement(Plus, { className: 'w-4 h-4' }) } : undefined}
    />
  ),

  noReports: ({
    onGenerateReport,
  }: {
    onGenerateReport?: () => void;
  }) => (
    <EmptyState
      title="No reports generated"
      description="Generate reports to gain insights into your business performance."
      icon={React.createElement(BarChart2, { className: 'w-16 h-16' })}
      action={onGenerateReport ? { label: 'Generate Report', onClick: onGenerateReport, icon: React.createElement(Plus, { className: 'w-4 h-4' }) } : undefined}
    />
  ),

  noResults: ({
    onClearFilters,
    onSearch,
  }: {
    onClearFilters?: () => void;
    onSearch?: () => void;
  }) => (
    <EmptyState
      title="No results found"
      description="Try adjusting your search or filters to find what you're looking for."
      icon={React.createElement(Search, { className: 'w-16 h-16' })}
      action={onClearFilters ? { label: 'Clear Filters', onClick: onClearFilters, icon: React.createElement(Filter, { className: 'w-4 h-4' }), variant: 'outline' } : undefined}
      secondaryAction={onSearch ? { label: 'New Search', onClick: onSearch, variant: 'ghost' } : undefined}
    />
  ),

  noData: ({
    onRefresh,
  }: {
    onRefresh?: () => void;
  }) => (
    <EmptyState
      title="No data available"
      description="There's no data to display for the selected period or criteria."
      icon={React.createElement(Box, { className: 'w-16 h-16' })}
      action={onRefresh ? { label: 'Refresh', onClick: onRefresh, icon: React.createElement(RefreshCw, { className: 'w-4 h-4' }), variant: 'outline' } : undefined}
    />
  ),

  offline: ({
    onRetry,
  }: {
    onRetry?: () => void;
  }) => (
    <EmptyState
      title="You're offline"
      description="Check your internet connection and try again. Some features may be limited."
      icon={React.createElement(RefreshCw, { className: 'w-16 h-16' })}
      action={onRetry ? { label: 'Try Again', onClick: onRetry, icon: React.createElement(RefreshCw, { className: 'w-4 h-4' }) } : undefined}
    />
  ),

  error: ({
    message = 'Something went wrong',
    onRetry,
  }: {
    message?: string;
    onRetry?: () => void;
  }) => (
    <EmptyState
      title="Error"
      description={message}
      icon={React.createElement(RefreshCw, { className: 'w-16 h-16' })}
      action={onRetry ? { label: 'Retry', onClick: onRetry, icon: React.createElement(RefreshCw, { className: 'w-4 h-4' }) } : undefined}
    />
  ),
};