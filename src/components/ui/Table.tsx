import { type HTMLAttributes, type ReactNode, type TableHTMLAttributes } from 'react';

export interface Column<T> {
  key: string;
  header: string;
  render?: (value: unknown, row: T, index: number) => ReactNode;
  width?: string;
  align?: 'left' | 'center' | 'right';
  sortable?: boolean;
  className?: string;
}

export interface TableProps<T> extends Omit<TableHTMLAttributes<HTMLTableElement>, 'children'> {
  columns: Column<T>[];
  data: T[];
  keyExtractor: (row: T) => string;
  rowClassName?: (row: T, index: number) => string;
  onRowClick?: (row: T) => void;
  loading?: boolean;
  emptyMessage?: string;
  emptyIcon?: ReactNode;
  striped?: boolean;
  hoverable?: boolean;
  bordered?: boolean;
  compact?: boolean;
  stickyHeader?: boolean;
  className?: string;
  'aria-label'?: string;
}

export function Table<T>({
  columns,
  data,
  keyExtractor,
  rowClassName,
  onRowClick,
  loading = false,
  emptyMessage = 'No data available',
  emptyIcon,
  striped = true,
  hoverable = true,
  bordered = false,
  compact = false,
  stickyHeader = false,
  className = '',
  'aria-label': ariaLabel,
  ...props
}: TableProps<T>) {
  if (loading) {
    return (
      <div className="relative" {...props}>
        <table className={`
          w-full border-collapse
          ${className}
        `}>
          <thead className={stickyHeader ? 'sticky top-0 z-10' : ''}>
            <tr className="bg-[var(--mf-bg-muted)] border-b border-[var(--mf-border-subtle)]">
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  style={{ width: col.width }}
                  className={`
                    px-4 py-3 text-left text-xs font-semibold
                    text-[var(--mf-text-tertiary)] uppercase tracking-wider
                    ${col.className || ''}
                  `}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[...Array(5)].map((_, i) => (
              <tr key={i} className="border-b border-[var(--mf-border-subtle)]">
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={`
                      px-4 py-3 text-sm text-[var(--mf-text-secondary)]
                      ${col.align === 'center' ? 'text-center' : col.align === 'right' ? 'text-right' : ''}
                    `}
                  >
                    <div className="h-4 w-full bg-[var(--mf-color-slate-200)] rounded animate-pulse" />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div
        className={`
          py-12 px-4 text-center
          ${className}
        `}
        role="status"
        aria-live="polite"
        {...props}
      >
        {emptyIcon && (
          <div className="mx-auto mb-3 text-[var(--mf-text-tertiary)]">
            {emptyIcon}
          </div>
        )}
        <p className="text-[var(--mf-text-tertiary)] text-sm">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto" {...props}>
      <table
        className={`
          w-full border-collapse
          ${bordered ? 'border border-[var(--mf-border-subtle)]' : ''}
          ${className}
        `}
        role="grid"
        aria-label={ariaLabel}
      >
        <thead className={`
          ${stickyHeader ? 'sticky top-0 z-10' : ''}
          bg-[var(--mf-bg-muted)] border-b border-[var(--mf-border-subtle)]
        `}>
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                style={{ width: col.width }}
                className={`
                  px-4 py-3 text-left text-xs font-semibold
                  text-[var(--mf-text-tertiary)] uppercase tracking-wider
                  ${col.sortable ? 'cursor-pointer select-none hover:text-[var(--mf-text-primary)]' : ''}
                  ${col.className || ''}
                `}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--mf-border-subtle)]">
          {data.map((row, rowIndex) => (
            <tr
              key={keyExtractor(row)}
              className={`
                transition-colors duration-100
                ${striped && rowIndex % 2 === 1 ? 'bg-[var(--mf-bg-muted)]' : ''}
                ${hoverable && onRowClick ? 'hover:bg-[var(--mf-bg-hover)] cursor-pointer' : ''}
                ${rowClassName ? rowClassName(row, rowIndex) : ''}
              `}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              tabIndex={onRowClick ? 0 : undefined}
              onKeyDown={onRowClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') onRowClick(row); } : undefined}
              role="row"
            >
              {columns.map((col) => {
                const value = (row as Record<string, unknown>)[col.key];
                return (
                  <td
                    key={col.key}
                    className={`
                      px-4 py-3 text-sm text-[var(--mf-text-secondary)]
                      ${col.align === 'center' ? 'text-center' : col.align === 'right' ? 'text-right' : ''}
                      ${compact ? 'py-2' : ''}
                      ${col.className || ''}
                    `}
                    role="gridcell"
                  >
                    {col.render ? col.render(value, row, rowIndex) : String(value ?? '')}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export interface PaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  itemsPerPage: number;
  onPageChange: (page: number) => void;
  onItemsPerPageChange?: (itemsPerPage: number) => void;
  itemsPerPageOptions?: number[];
  showItemsPerPage?: boolean;
  className?: string;
}

export function Pagination({
  currentPage,
  totalPages,
  totalItems,
  itemsPerPage,
  onPageChange,
  onItemsPerPageChange,
  itemsPerPageOptions = [10, 25, 50, 100],
  showItemsPerPage = true,
  className = '',
}: PaginationProps) {
  const startItem = (currentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min(currentPage * itemsPerPage, totalItems);

  const pages = [];
  const maxVisiblePages = 5;
  let startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
  let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);

  if (endPage - startPage + 1 < maxVisiblePages) {
    startPage = Math.max(1, endPage - maxVisiblePages + 1);
  }

  for (let i = startPage; i <= endPage; i++) {
    pages.push(i);
  }

  return (
    <div className={`
      flex flex-col sm:flex-row items-center justify-between gap-3
      px-4 py-3 border-t border-[var(--mf-border-subtle)]
      ${className}
    `}>
      <div className="text-sm text-[var(--mf-text-tertiary)]">
        Showing <span className="font-medium text-[var(--mf-text-primary)]">{startItem}</span> to{' '}
        <span className="font-medium text-[var(--mf-text-primary)]">{endItem}</span>{' '}
        of <span className="font-medium text-[var(--mf-text-primary)]">{totalItems}</span> results
      </div>

      <div className="flex items-center gap-2">
        {showItemsPerPage && onItemsPerPageChange && (
          <select
            value={itemsPerPage}
            onChange={(e) => onItemsPerPageChange(Number(e.target.value))}
            className={`
              px-3 py-1.5 text-sm border border-[var(--mf-border-default)]
              rounded-lg bg-[var(--mf-bg-surface)] text-[var(--mf-text-primary)]
              focus:outline-none focus:ring-2 focus:ring-[var(--mf-color-brand-primary)]
              focus:border-transparent
            `}
          >
            {itemsPerPageOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt} per page
              </option>
            ))}
          </select>
        )}

        <nav className="flex items-center gap-1" aria-label="Pagination">
          <button
            onClick={() => onPageChange(1)}
            disabled={currentPage === 1}
            className={`
              p-1.5 rounded-lg text-[var(--mf-text-tertiary)]
              hover:bg-[var(--mf-bg-hover)] disabled:opacity-50 disabled:cursor-not-allowed
              transition-colors
            `}
            aria-label="First page"
            aria-disabled={currentPage === 1}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
            </svg>
          </button>
          <button
            onClick={() => onPageChange(currentPage - 1)}
            disabled={currentPage === 1}
            className={`
              p-1.5 rounded-lg text-[var(--mf-text-tertiary)]
              hover:bg-[var(--mf-bg-hover)] disabled:opacity-50 disabled:cursor-not-allowed
              transition-colors
            `}
            aria-label="Previous page"
            aria-disabled={currentPage === 1}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>

          {startPage > 1 && (
            <>
              <button
                onClick={() => onPageChange(1)}
                className="px-3 py-1.5 text-sm font-medium rounded-lg text-[var(--mf-text-secondary)] hover:bg-[var(--mf-bg-hover)] transition-colors"
              >
                1
              </button>
              {startPage > 2 && (
                <span className="px-2 text-[var(--mf-text-tertiary)]">…</span>
              )}
            </>
          )}

          {pages.map((page) => (
            <button
              key={page}
              onClick={() => onPageChange(page)}
              className={`
                px-3 py-1.5 text-sm font-medium rounded-lg transition-colors
                ${page === currentPage
                  ? 'bg-[var(--mf-color-brand-primary)] text-white'
                  : 'text-[var(--mf-text-secondary)] hover:bg-[var(--mf-bg-hover)]'}
              `}
              aria-label={`Page ${page}`}
              aria-current={page === currentPage ? 'page' : undefined}
            >
              {page}
            </button>
          ))}

          {endPage < totalPages && (
            <>
              {endPage < totalPages - 1 && (
                <span className="px-2 text-[var(--mf-text-tertiary)]">…</span>
              )}
              <button
                onClick={() => onPageChange(totalPages)}
                className="px-3 py-1.5 text-sm font-medium rounded-lg text-[var(--mf-text-secondary)] hover:bg-[var(--mf-bg-hover)] transition-colors"
              >
                {totalPages}
              </button>
            </>
          )}

          <button
            onClick={() => onPageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
            className={`
              p-1.5 rounded-lg text-[var(--mf-text-tertiary)]
              hover:bg-[var(--mf-bg-hover)] disabled:opacity-50 disabled:cursor-not-allowed
              transition-colors
            `}
            aria-label="Next page"
            aria-disabled={currentPage === totalPages}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
          <button
            onClick={() => onPageChange(totalPages)}
            disabled={currentPage === totalPages}
            className={`
              p-1.5 rounded-lg text-[var(--mf-text-tertiary)]
              hover:bg-[var(--mf-bg-hover)] disabled:opacity-50 disabled:cursor-not-allowed
              transition-colors
            `}
            aria-label="Last page"
            aria-disabled={currentPage === totalPages}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7m-8-14l7 7-7 7" />
            </svg>
          </button>
        </nav>
      </div>
    </div>
  );
}