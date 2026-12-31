import { type HTMLAttributes, type ReactNode, useState, useRef, useEffect, useCallback } from 'react';

export interface TabItem {
  key: string;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
  badge?: string | number;
  count?: number;
  children?: ReactNode;
}

export interface TabsProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'children'> {
  tabs: TabItem[];
  defaultTab?: string;
  value?: string;
  onChange?: (key: string) => void;
  variant?: 'line' | 'enclosed' | 'soft' | 'pills';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  className?: string;
  tabClassName?: string;
  panelClassName?: string;
  'aria-label'?: string;
}

export interface TabPanelProps extends HTMLAttributes<HTMLDivElement> {
  tabKey: string;
  children: ReactNode;
  className?: string;
}

const variantStyles = {
  line: 'border-b border-[var(--mf-border-subtle)]',
  enclosed: 'bg-[var(--mf-bg-muted)] rounded-lg p-1',
  soft: '',
  pills: '',
};

const tabVariantStyles = {
  line: 'border-b-2 -mb-px',
  enclosed: '',
  soft: '',
  pills: '',
};

const activeTabStyles = {
  line: 'border-[var(--mf-color-brand-primary)] text-[var(--mf-color-brand-primary)]',
  enclosed: 'bg-[var(--mf-bg-surface)] text-[var(--mf-text-primary)] shadow-[var(--mf-shadow-sm)]',
  soft: 'bg-[var(--mf-color-brand-primary-light)] text-[var(--mf-color-brand-primary)]',
  pills: 'bg-[var(--mf-color-brand-primary)] text-white',
};

const inactiveTabStyles = {
  line: 'text-[var(--mf-text-tertiary)] hover:text-[var(--mf-text-secondary)] hover:border-[var(--mf-border-subtle)]',
  enclosed: 'text-[var(--mf-text-tertiary)] hover:text-[var(--mf-text-secondary)]',
  soft: 'text-[var(--mf-text-tertiary)] hover:text-[var(--mf-text-secondary)] hover:bg-[var(--mf-bg-hover)]',
  pills: 'text-[var(--mf-text-tertiary)] hover:text-[var(--mf-text-secondary)] hover:bg-[var(--mf-bg-hover)]',
};

const sizeStyles = {
  sm: 'px-3 py-1.5 text-xs gap-1.5',
  md: 'px-4 py-2 text-sm gap-2',
  lg: 'px-5 py-2.5 text-base gap-2',
};

const iconSizeStyles = {
  sm: 'w-3.5 h-3.5',
  md: 'w-4 h-4',
  lg: 'w-5 h-5',
};

export function Tabs({
  tabs,
  defaultTab,
  value,
  onChange,
  variant = 'line',
  size = 'md',
  fullWidth = false,
  className = '',
  tabClassName = '',
  panelClassName = '',
  'aria-label': ariaLabel,
  ...props
}: TabsProps) {
  const [activeTab, setActiveTab] = useState(value || defaultTab || tabs[0]?.key || '');
  const tabsRef = useRef<HTMLDivElement>(null);
  const isControlled = value !== undefined;

  const handleTabClick = (tabKey: string) => {
    const tab = tabs.find((t) => t.key === tabKey);
    if (tab?.disabled) return;

    if (!isControlled) {
      setActiveTab(tabKey);
    }
    onChange?.(tabKey);
  };

  const handleKeyDown = (e: React.KeyboardEvent, tabKey: string) => {
    const tabIndex = tabs.findIndex((t) => t.key === tabKey);
    let newIndex = tabIndex;

    switch (e.key) {
      case 'ArrowRight':
        e.preventDefault();
        newIndex = (tabIndex + 1) % tabs.length;
        break;
      case 'ArrowLeft':
        e.preventDefault();
        newIndex = (tabIndex - 1 + tabs.length) % tabs.length;
        break;
      case 'Home':
        e.preventDefault();
        newIndex = 0;
        break;
      case 'End':
        e.preventDefault();
        newIndex = tabs.length - 1;
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        handleTabClick(tabKey);
        return;
      default:
        return;
    }

    const nextTab = tabs[newIndex];
    if (!nextTab.disabled) {
      const nextButton = tabsRef.current?.querySelector(`[data-tab-key="${nextTab.key}"]`) as HTMLElement;
      nextButton?.focus();
      if (!isControlled) {
        setActiveTab(nextTab.key);
      }
      onChange?.(nextTab.key);
    }
  };

  return (
    <div className={className} {...props}>
      <div
        ref={tabsRef}
        role="tablist"
        aria-label={ariaLabel}
        className={`
          flex ${fullWidth ? 'w-full' : ''} ${variantStyles[variant]}
          ${variant === 'enclosed' ? 'gap-1' : variant === 'pills' ? 'gap-1' : ''}
        `}
      >
        {tabs.map((tab) => (
          <button
            key={tab.key}
            role="tab"
            id={`tab-${tab.key}`}
            aria-selected={activeTab === tab.key}
            aria-controls={`panel-${tab.key}`}
            aria-disabled={tab.disabled}
            tabIndex={activeTab === tab.key ? 0 : -1}
            data-tab-key={tab.key}
            disabled={tab.disabled}
            onClick={() => handleTabClick(tab.key)}
            onKeyDown={(e) => handleKeyDown(e, tab.key)}
            className={`
              relative inline-flex items-center justify-center gap-2
              font-medium rounded-lg transition-all duration-150
              ${sizeStyles[size]}
              ${tabClassName}
              ${activeTab === tab.key ? activeTabStyles[variant] : inactiveTabStyles[variant]}
              ${tabVariantStyles[variant]}
              ${tab.disabled ? 'opacity-50 cursor-not-allowed' : ''}
              ${fullWidth ? 'flex-1' : ''}
              focus:outline-none focus:ring-2 focus:ring-[var(--mf-color-brand-primary)] focus:ring-offset-2
            `}
          >
            {tab.icon && <span className={iconSizeStyles[size]} aria-hidden="true">{tab.icon}</span>}
            {tab.label}
            {(tab.badge !== undefined || tab.count !== undefined) && (
              <span className={`
                px-1.5 py-0.5 text-xs font-semibold rounded-full
                ${activeTab === tab.key
                  ? variant === 'pills'
                    ? 'bg-white/20 text-white'
                    : 'bg-[var(--mf-color-brand-primary)] text-white'
                  : 'bg-[var(--mf-bg-muted)] text-[var(--mf-text-tertiary)]'}
              `}>
                {tab.badge ?? tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      <div role="presentation" className="mt-4">
        {tabs.map((tab) => (
          <TabPanel
            key={tab.key}
            tabKey={tab.key}
            activeTab={activeTab}
            className={panelClassName}
          >
            {tab.children}
          </TabPanel>
        ))}
      </div>
    </div>
  );
}

interface TabPanelPropsInternal extends HTMLAttributes<HTMLDivElement> {
  tabKey: string;
  activeTab: string;
  children: ReactNode;
}

function TabPanel({
  tabKey,
  activeTab,
  children,
  className = '',
  ...props
}: TabPanelPropsInternal) {
  if (activeTab !== tabKey) return null;

  return (
    <div
      role="tabpanel"
      id={`panel-${tabKey}`}
      aria-labelledby={`tab-${tabKey}`}
      tabIndex={0}
      className={`
        animate-in fade-in-150
        ${className}
      `}
      {...props}
    >
      {children}
    </div>
  );
}

export interface TabListProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  'aria-label'?: string;
}

export function TabList({ children, 'aria-label': ariaLabel, ...props }: TabListProps) {
  return (
    <div role="tablist" aria-label={ariaLabel} className="flex gap-1" {...props}>
      {children}
    </div>
  );
}

export interface TabTriggerProps extends HTMLAttributes<HTMLButtonElement> {
  tabKey: string;
  activeTab: string;
  onActivate: (key: string) => void;
  disabled?: boolean;
  children: ReactNode;
}

export function TabTrigger({
  tabKey,
  activeTab,
  onActivate,
  disabled = false,
  children,
  className = '',
  ...props
}: TabTriggerProps) {
  const isActive = activeTab === tabKey;

  return (
    <button
      role="tab"
      id={`tab-${tabKey}`}
      aria-selected={isActive}
      aria-controls={`panel-${tabKey}`}
      aria-disabled={disabled}
      tabIndex={isActive ? 0 : -1}
      disabled={disabled}
      onClick={() => !disabled && onActivate(tabKey)}
      className={`
        inline-flex items-center justify-center gap-2 px-4 py-2
        text-sm font-medium rounded-lg transition-all duration-150
        ${isActive
          ? 'bg-[var(--mf-color-brand-primary)] text-white shadow-[var(--mf-shadow-sm)]'
          : 'text-[var(--mf-text-tertiary)] hover:text-[var(--mf-text-secondary)] hover:bg-[var(--mf-bg-hover)]'}
        ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
        focus:outline-none focus:ring-2 focus:ring-[var(--mf-color-brand-primary)] focus:ring-offset-2
        ${className}
      `}
      {...props}
    >
      {children}
    </button>
  );
}

export interface TabContentProps extends HTMLAttributes<HTMLDivElement> {
  tabKey: string;
  activeTab: string;
  children: ReactNode;
}

export function TabContent({ tabKey, activeTab, children, className = '', ...props }: TabContentProps) {
  if (activeTab !== tabKey) return null;

  return (
    <div
      role="tabpanel"
      id={`panel-${tabKey}`}
      aria-labelledby={`tab-${tabKey}`}
      tabIndex={0}
      className={`
        mt-4 animate-in fade-in-150
        ${className}
      `}
      {...props}
    >
      {children}
    </div>
  );
}