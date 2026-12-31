import { type ReactNode, useState, useEffect, useCallback, createContext, useContext, ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { X, CheckCircle, AlertCircle, AlertTriangle, Info } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'warning' | 'info' | 'default';

export interface Toast {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
  action?: ReactNode;
  duration?: number;
  dismissible?: boolean;
  onDismiss?: () => void;
}

export interface ToastContextValue {
  toasts: Toast[];
  addToast: (toast: Omit<Toast, 'id'>) => string;
  dismissToast: (id: string) => void;
  dismissAll: () => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}

const typeIcons = {
  success: CheckCircle,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
  default: Info,
};

const typeStyles = {
  success: 'border-l-[var(--mf-color-success)] bg-[var(--mf-color-success-light)]/20',
  error: 'border-l-[var(--mf-color-error)] bg-[var(--mf-color-error-light)]/20',
  warning: 'border-l-[var(--mf-color-warning)] bg-[var(--mf-color-warning-light)]/20',
  info: 'border-l-[var(--mf-color-info)] bg-[var(--mf-color-info-light)]/20',
  default: 'border-l-[var(--mf-border-default)] bg-[var(--mf-bg-muted)]',
};

const iconStyles = {
  success: 'text-[var(--mf-color-success)]',
  error: 'text-[var(--mf-color-error)]',
  warning: 'text-[var(--mf-color-warning)]',
  info: 'text-[var(--mf-color-info)]',
  default: 'text-[var(--mf-text-tertiary)]',
};

interface ToastItemProps {
  toast: Toast;
  onDismiss: (id: string) => void;
}

function ToastItem({ toast, onDismiss }: ToastItemProps) {
  const [isExiting, setIsExiting] = useState(false);
  const Icon = typeIcons[toast.type];

  const handleDismiss = () => {
    setIsExiting(true);
    setTimeout(() => onDismiss(toast.id), 150);
  };

  useEffect(() => {
    if (toast.duration !== 0 && toast.duration !== Infinity) {
      const timer = setTimeout(() => handleDismiss(), toast.duration ?? 5000);
      return () => clearTimeout(timer);
    }
  }, [toast.duration, handleDismiss]);

  return (
    <div
      className={`
        flex items-start gap-3 p-4 rounded-lg border-l-4 shadow-[var(--mf-shadow-elevated)]
        animate-in slide-in-from-right-full duration-300 ease-out
        ${isExiting ? 'animate-out slide-out-to-right-full duration-150 ease-in' : ''}
        ${typeStyles[toast.type]}
      `}
      role="alert"
      aria-live={toast.type === 'error' ? 'assertive' : 'polite'}
    >
      <div className="flex-shrink-0 mt-0.5">
        <Icon className={`w-5 h-5 ${iconStyles[toast.type]}`} aria-hidden="true" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-[var(--mf-text-primary)]">{toast.title}</p>
        {toast.description && (
          <p className="mt-1 text-sm text-[var(--mf-text-secondary)]">{toast.description}</p>
        )}
        {toast.action && (
          <div className="mt-3">{toast.action}</div>
        )}
      </div>
      {toast.dismissible !== false && (
        <button
          onClick={handleDismiss}
          className="flex-shrink-0 p-1 rounded text-[var(--mf-text-tertiary)] hover:text-[var(--mf-text-primary)] hover:bg-[var(--mf-bg-hover)] transition-colors"
          aria-label="Dismiss notification"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

export interface ToastProviderProps {
  children: ReactNode;
  position?: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left' | 'top-center' | 'bottom-center';
  maxToasts?: number;
  gap?: number;
  className?: string;
}

const positionStyles = {
  'top-right': 'top-4 right-4',
  'top-left': 'top-4 left-4',
  'bottom-right': 'bottom-4 right-4',
  'bottom-left': 'bottom-4 left-4',
  'top-center': 'top-4 left-1/2 -translate-x-1/2',
  'bottom-center': 'bottom-4 left-1/2 -translate-x-1/2',
};

export function ToastProvider({
  children,
  position = 'top-right',
  maxToasts = 5,
  gap = 8,
  className = '',
}: ToastProviderProps) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const addToast = useCallback((toast: Omit<Toast, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const newToast = { ...toast, id };
    setToasts((prev) => {
      const updated = [...prev, newToast];
      return updated.slice(-maxToasts);
    });
    return id;
  }, [maxToasts]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const dismissAll = useCallback(() => {
    setToasts([]);
  }, []);

  const contextValue: ToastContextValue = {
    toasts,
    addToast,
    dismissToast,
    dismissAll,
  };

  const visibleToasts = toasts.slice(-maxToasts);

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      {visibleToasts.length > 0 && typeof window !== 'undefined' && (
        createPortal(
          <div
            className={`
              fixed z-[100] flex flex-col gap-2 p-2 pointer-events-none
              ${positionStyles[position]}
              ${className}
            `}
            style={{ width: '100%', maxWidth: '420px' }}
            role="region"
            aria-label="Notifications"
            aria-live="polite"
          >
            {visibleToasts.map((toast) => (
              <div key={toast.id} className="pointer-events-auto w-full">
                <ToastItem toast={toast} onDismiss={dismissToast} />
              </div>
            ))}
          </div>,
          document.body
        )
      )}
    </ToastContext.Provider>
  );
}

export function toast(type: ToastType) {
  return (title: string, options?: Partial<Omit<Toast, 'id' | 'type' | 'title'>>) => {
    // This is a placeholder - actual implementation would use the context
    console.warn('toast() helper must be used within a component with useToast()');
  };
}

export const toastHelpers = {
  success: (title: string, options?: Partial<Omit<Toast, 'id' | 'type' | 'title'>>) => ({ type: 'success' as ToastType, title, ...options }),
  error: (title: string, options?: Partial<Omit<Toast, 'id' | 'type' | 'title'>>) => ({ type: 'error' as ToastType, title, ...options }),
  warning: (title: string, options?: Partial<Omit<Toast, 'id' | 'type' | 'title'>>) => ({ type: 'warning' as ToastType, title, ...options }),
  info: (title: string, options?: Partial<Omit<Toast, 'id' | 'type' | 'title'>>) => ({ type: 'info' as ToastType, title, ...options }),
  default: (title: string, options?: Partial<Omit<Toast, 'id' | 'type' | 'title'>>) => ({ type: 'default' as ToastType, title, ...options }),
};