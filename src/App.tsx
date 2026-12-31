import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Bell, ChevronDown, Database, LogOut, Menu, Moon, Search, ShieldCheck, Sun, UserCheck, X } from 'lucide-react';
import { Sidebar, type PageKey } from './components/Sidebar';
import { SignInPage } from './features/auth/SignInPage';
import { auth, firebaseConfigured, getUserLabel, signOutUser } from './lib/firebase';
import { canAccessPage, ROLE_LABELS } from './lib/rbac';
import { filterModuleSuggestions } from './lib/moduleSearch';
import { BackendApiError, getBackendUser, getMainStore, endBackendSession, listPortalSecurityNotifications, recordUserActivity, type BackendUser, type PortalSecurityNotification, type StoreSummary } from './services/backendApi';
import { BackendGate } from './features/backend/BackendGate';

const RoleDashboard = lazy(() => import('./features/dashboard/RoleDashboard').then((module) => ({ default: module.RoleDashboard })));
const AccessDeniedPage = lazy(() => import('./features/auth/AccessDeniedPage').then((module) => ({ default: module.AccessDeniedPage })));
const OperationsWorkspacePage = lazy(() => import('./features/operations/OperationsWorkspacePage').then((module) => ({ default: module.OperationsWorkspacePage })));
const LiveProductsPage = lazy(() => import('./features/products/LiveProductsPage').then((module) => ({ default: module.LiveProductsPage })));
const LiveCustomersPage = lazy(() => import('./features/customers/LiveCustomersPage').then((module) => ({ default: module.LiveCustomersPage })));
const StaffManagementPage = lazy(() => import('./features/staff/StaffManagementPage').then((module) => ({ default: module.StaffManagementPage })));
const StaffOperationsPage = lazy(() => import('./features/staff/StaffOperationsPage').then((module) => ({ default: module.StaffOperationsPage })));
const CustomerAccountsPanel = lazy(() => import('./features/customers/CustomerAccountsPanel').then((module) => ({ default: module.CustomerAccountsPanel })));
const RiskFraudAnalysisPage = lazy(() => import('./features/risk/RiskFraudAnalysisPage').then((module) => ({ default: module.RiskFraudAnalysisPage })));
const EmployeeLoginActivityPage = lazy(() => import('./features/activity/EmployeeLoginActivityPage').then((module) => ({ default: module.EmployeeLoginActivityPage })));
const HelpSupportPage = lazy(() => import('./features/help/HelpSupportPage').then((module) => ({ default: module.HelpSupportPage })));

const pageNames: Record<PageKey, string> = {
  dashboard: 'Dashboard', pos: 'POS & Billing', sales: 'Sales & Returns', products: 'Product Management',
  inventory: 'Inventory Management', purchases: 'Purchase Management', suppliers: 'Supplier Management',
  customers: 'Customer Management', staff: 'User Management', expenses: 'Expense Management',
  accounts: 'Payments & Accounts', reports: 'Reports & Analytics', settings: 'Settings & Security',
  risk: 'Risk & Fraud Analysis', activity: 'Employee Login Activity',
  help: 'Help & Support',
};

const pageDescriptions: Record<PageKey, string> = {
  dashboard: 'Store performance at a glance.', pos: 'Fast checkout, barcode scanning and customer billing.',
  sales: 'Review completed sales, returns and refunds.', products: 'Manage product details, categories, barcodes and pricing.',
  inventory: 'Track stock levels, batches, expiry dates and adjustments.', purchases: 'Create purchase orders and confirm goods received.',
  suppliers: 'Manage suppliers, purchase bills, payments and outstanding balances.',
  customers: 'Manage customer profiles, loyalty and credit balances.', staff: 'Create individual employee accounts, assign roles, manage access and review activity.',
  expenses: 'Record and review supermarket operating expenses.',
  accounts: 'Track cash, UPI, card, bank and supplier/customer balances.',
  reports: 'Review sales, stock, GST, expenses and profitability.', settings: 'Configure your store, security, invoice and backup settings',
  risk: 'Analyze suspicious activity and fraud indicators separately from routine login history.',
  activity: 'Review verified employee sign-ins, active sessions and server-observed authentication failures.',
  help: 'Browse workflow guides and practical answers for MarketFlow modules.',
};

function App() {
  const [activePage, setActivePage] = useState<PageKey>('dashboard');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => window.localStorage.getItem('marketflow.theme') === 'dark' ? 'dark' : 'light');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [globalSearchIndex, setGlobalSearchIndex] = useState(0);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [backendUser, setBackendUser] = useState<BackendUser | null>(null);
  const [backendState, setBackendState] = useState<'checking' | 'ready' | 'unavailable' | 'database-unavailable' | 'backend-error' | 'password-change-required' | 'unprovisioned' | 'disabled' | 'session-expired'>('checking');
  const [backendFailure, setBackendFailure] = useState<{ status?: number; code?: string } | null>(null);
  const [backendRetry, setBackendRetry] = useState(0);
  const [store, setStore] = useState<StoreSummary | null>(null);
  const [storeLoading, setStoreLoading] = useState(false);
  const [storeError, setStoreError] = useState<string | null>(null);
  const [storeRefresh, setStoreRefresh] = useState(0);
  const [securityNotificationsOpen, setSecurityNotificationsOpen] = useState(false);
  const [securityNotifications, setSecurityNotifications] = useState<PortalSecurityNotification[]>([]);
  const [securityNotificationsLoading, setSecurityNotificationsLoading] = useState(false);
  const [securityNotificationsError, setSecurityNotificationsError] = useState<string | null>(null);
  const [sessionRemaining, setSessionRemaining] = useState<number | null>(null);
  const lastActivityRef = useRef(Date.now());
  const sessionEndingRef = useRef(false);


  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (themeColor) themeColor.content = theme === 'dark' ? '#171b26' : '#202536';
    window.localStorage.setItem('marketflow.theme', theme);
  }, [theme]);

  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }

    return onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
    }, () => {
      setAuthUser(null);
      setAuthReady(true);
    });
  }, []);

  useEffect(() => {
    const refreshStore = () => setStoreRefresh((value) => value + 1);
    window.addEventListener('marketflow:store-configured', refreshStore);
    return () => window.removeEventListener('marketflow:store-configured', refreshStore);
  }, []);

  useEffect(() => {
    if (!authUser) {
      setBackendUser(null);
      setBackendState('checking');
      setBackendFailure(null);
      setActivePage('dashboard');
      return;
    }

    let active = true;
    const refreshAccess = async (showChecking = false) => {
      if (showChecking) setBackendState('checking');
      try {
        const tokenResult = await authUser.getIdTokenResult();
        if (tokenResult.claims.passwordChangeRequired === true) {
          if (!active) return;
          setBackendUser(null);
          setBackendFailure({ status: 403, code: 'PASSWORD_CHANGE_REQUIRED' });
          setBackendState('password-change-required');
          return;
        }

        const profile = await getBackendUser();
        if (!active) return;
        setBackendUser(profile);
        setBackendState('ready');
        setBackendFailure(null);
        setActivePage((current) => canAccessPage(profile, current) ? current : 'dashboard');
      } catch (error: unknown) {
        if (!active) return;
        setBackendUser(null);
        setBackendFailure(error instanceof BackendApiError
          ? { status: error.status, code: error.code }
          : null);
        if (error instanceof BackendApiError && error.status === 401) {
          setBackendState('session-expired');
          if (error.code === 'SESSION_EXPIRED') void finishSession('IDLE_TIMEOUT');
        } else if (error instanceof BackendApiError && error.status === 403 && error.code === 'USER_DISABLED') {
          setBackendState('disabled');
        } else if (error instanceof BackendApiError && error.status === 403 && error.code === 'USER_NOT_PROVISIONED') {
          setBackendState('unprovisioned');
        } else if (error instanceof BackendApiError
          && error.status === 403
          && error.code === 'PASSWORD_CHANGE_REQUIRED') {
          setBackendState('password-change-required');
        } else if (error instanceof BackendApiError
          && (error.code === 'AUTH_DATABASE_UNAVAILABLE'
            || error.code === 'AUTH_DATABASE_FAILURE'
            || error.code === 'AUTH_SESSION_PERSISTENCE_FAILED')) {
          setBackendState('database-unavailable');
        } else if (error instanceof BackendApiError && error.status === 0) {
          setBackendState('unavailable');
        } else {
          setBackendState('backend-error');
        }
      }
    };

    void refreshAccess(true);
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') void refreshAccess();
    };
    window.addEventListener('focus', refreshWhenVisible);
    document.addEventListener('visibilitychange', refreshWhenVisible);

    return () => {
      active = false;
      window.removeEventListener('focus', refreshWhenVisible);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [authUser, backendRetry]);

  useEffect(() => {
    if (backendState !== 'ready' || !backendUser) {
      setSessionRemaining(null);
      return;
    }
    const sharedAt = Number(window.localStorage.getItem('marketflow.lastHumanActivityAt'));
    if (Number.isFinite(sharedAt) && sharedAt > 0) {
      lastActivityRef.current = sharedAt;
    } else {
      lastActivityRef.current = Date.now();
      recordUserActivity();
    }
    let priorActivityWrite = 0;
    const markActivity = () => {
      const now = Date.now();
      if (now - priorActivityWrite < 1000) return;
      priorActivityWrite = now;
      lastActivityRef.current = now;
      recordUserActivity();
    };
    const syncOtherTab = (event: StorageEvent) => {
      if (event.key !== 'marketflow.lastHumanActivityAt' || !event.newValue) return;
      const timestamp = Number(event.newValue);
      if (Number.isFinite(timestamp) && timestamp > lastActivityRef.current) lastActivityRef.current = timestamp;
    };
    const activityEvents: (keyof WindowEventMap)[] = ['pointerdown', 'pointermove', 'keydown', 'input', 'touchstart', 'wheel'];
    activityEvents.forEach((name) => window.addEventListener(name, markActivity, { passive: true }));
    window.addEventListener('storage', syncOtherTab);
    const timer = window.setInterval(() => {
      const elapsed = Math.max(0, Math.floor((Date.now() - lastActivityRef.current) / 1000));
      const remaining = 30 * 60 - elapsed;
      setSessionRemaining(remaining <= 120 ? Math.max(0, remaining) : null);
      if (remaining <= 0) void finishSession('IDLE_TIMEOUT');
    }, 1000);
    return () => {
      window.clearInterval(timer);
      activityEvents.forEach((name) => window.removeEventListener(name, markActivity));
      window.removeEventListener('storage', syncOtherTab);
    };
  }, [backendState, backendUser?.id]);

  async function finishSession(reason: 'MANUAL_LOGOUT' | 'IDLE_TIMEOUT' = 'MANUAL_LOGOUT') {
    if (sessionEndingRef.current) return;
    sessionEndingRef.current = true;
    try {
      await endBackendSession(reason);
    } catch {
      // Local Firebase sign-out must still complete if the API is offline.
    } finally {
      try { await signOutUser(); } finally {
        window.localStorage.removeItem('marketflow.lastHumanActivityAt');
        window.sessionStorage.removeItem('marketflow.lastHumanActivityAt');
        if (reason === 'IDLE_TIMEOUT') window.sessionStorage.setItem('marketflow.idleTimeoutNotice', 'true');
        setBackendUser(null);
        setBackendState('checking');
        setBackendFailure(null);
        setAccountMenuOpen(false);
        setProfileOpen(false);
        setActivePage('dashboard');
        sessionEndingRef.current = false;
      }
    }
  }

  async function handleSignOut() { await finishSession('MANUAL_LOGOUT'); }

  async function staySignedIn() {
    try {
      recordUserActivity();
      await getBackendUser();
      lastActivityRef.current = Date.now();
      setSessionRemaining(null);
    } catch {
      await finishSession('IDLE_TIMEOUT');
    }
  }

  useEffect(() => {
    if (backendState !== 'ready' || !backendUser) {
      setStore(null);
      return;
    }
    let active = true;
    setStoreLoading(true);
    setStoreError(null);
    void getMainStore().then((value) => {
      if (!active) return;
      setStore(value);
      if (value) {
        const storedId = window.localStorage.getItem('marketflow.activeStoreId');
        if (storedId !== String(value.id)) window.localStorage.setItem('marketflow.activeStoreId', String(value.id));
      }
    }).catch((error: unknown) => {
      if (!active) return;
      setStore(null);
      setStoreError(error instanceof BackendApiError && error.status === 404
        ? 'The shop_settings table has no configured store row yet.'
        : error instanceof Error ? error.message : 'Store configuration could not be loaded.');
    }).finally(() => { if (active) setStoreLoading(false); });
    return () => { active = false; };
  }, [backendState, backendUser?.id, backendRetry, storeRefresh]);

  useEffect(() => {
    if (!securityNotificationsOpen || !backendUser?.permissions.includes('AUDIT_LOG_VIEW')) return;
    let active = true;
    setSecurityNotificationsLoading(true);
    setSecurityNotificationsError(null);
    void listPortalSecurityNotifications().then((items) => {
      if (active) setSecurityNotifications(items);
    }).catch((error: unknown) => {
      if (active) setSecurityNotificationsError(error instanceof Error ? error.message : 'Security events could not be loaded.');
    }).finally(() => {
      if (active) setSecurityNotificationsLoading(false);
    });
    return () => { active = false; };
  }, [securityNotificationsOpen, backendUser?.id, backendUser?.permissions]);

  const globalSearchMatches = useMemo(() => {
    if (!backendUser) return [];
    const allowedModules = (Object.entries(pageNames) as [PageKey, string][])
      .filter(([key]) => canAccessPage(backendUser, key))
      .map(([key, label]) => ({ key, label }));
    return filterModuleSuggestions(allowedModules, globalSearch);
  }, [backendUser, globalSearch]);

  if (!authReady) {
    return <main className="auth-loading-screen"><div className="auth-loading-mark">M</div><span>Opening your store workspace…</span></main>;
  }

  // One common login screen. The backend determines the employee's role after Firebase sign-in.
  if (!authUser) {
    return <SignInPage firebaseReady={firebaseConfigured} forcePasswordChange={false} />;
  }

  if (backendState === 'checking' || backendState === 'password-change-required') {
    return <SignInPage
      firebaseReady={firebaseConfigured}
      forcePasswordChange={backendState === 'password-change-required'}
    />;
  }

  if (backendState !== 'ready' || !backendUser) {
    return <BackendGate
      state={backendState === 'ready' ? 'checking' : backendState}
      email={authUser.email ?? ''}
      failureStatus={backendFailure?.status}
      failureCode={backendFailure?.code}
      onRetry={() => setBackendRetry((value) => value + 1)}
      onSignOut={handleSignOut}
    />;
  }

  const userLabel = backendUser.displayName || getUserLabel(authUser);
  const userInitials = userLabel.split(/[\s._-]+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('') || 'MF';
  // UI access must satisfy both the server-issued permission and the role's workspace.
  const pageAllowed = canAccessPage(backendUser, activePage);

  return (
    <div className="app-shell">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
        userLabel={userLabel}
        userEmail={authUser.email ?? ''}
        userInitials={userInitials}
        backendUser={backendUser}
        store={store}
        storeLoading={storeLoading}
        storeError={storeError}
      />
      <main className="main-area">
        <header className="topbar">
          <button className="icon-button mobile-menu-button" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Menu size={20} /></button>
          <div className="breadcrumb"><span>MarketFlow</span><i>/</i><strong>{pageNames[activePage]}</strong></div>
          <div className="topbar-actions">
            <div className="global-search-wrap">
              <label className="global-search">
                <Search size={16} />
                <input
                  aria-label="Search modules"
                  aria-autocomplete="list"
                  aria-controls="global-module-suggestions"
                  aria-expanded={globalSearchOpen}
                  value={globalSearch}
                  onFocus={() => setGlobalSearchOpen(true)}
                  onBlur={() => window.setTimeout(() => setGlobalSearchOpen(false), 100)}
                  onChange={(event) => {
                    setGlobalSearch(event.target.value);
                    setGlobalSearchIndex(0);
                    setGlobalSearchOpen(true);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'ArrowDown') {
                      event.preventDefault();
                      setGlobalSearchOpen(true);
                      setGlobalSearchIndex((index) => globalSearchMatches.length ? (index + 1) % globalSearchMatches.length : 0);
                    } else if (event.key === 'ArrowUp') {
                      event.preventDefault();
                      setGlobalSearchOpen(true);
                      setGlobalSearchIndex((index) => globalSearchMatches.length ? (index - 1 + globalSearchMatches.length) % globalSearchMatches.length : 0);
                    } else if (event.key === 'Enter') {
                      event.preventDefault();
                      const match = globalSearchMatches[globalSearchIndex] ?? globalSearchMatches[0];
                      if (match) {
                        setActivePage(match.key as PageKey);
                        setGlobalSearchOpen(false);
                        setGlobalSearch(match.label);
                      }
                    } else if (event.key === 'Escape') {
                      setGlobalSearchOpen(false);
                    }
                  }}
                  placeholder="Search allowed modules..."
                />
                <kbd>Enter</kbd>
              </label>
              {globalSearchOpen && globalSearchMatches.length > 0 && (
                <div className="global-search-suggestions" id="global-module-suggestions" role="listbox" aria-label="Module suggestions">
                  {globalSearchMatches.map((match, index) => (
                    <button
                      type="button"
                      role="option"
                      aria-selected={index === globalSearchIndex}
                      className={index === globalSearchIndex ? 'global-search-suggestion global-search-suggestion--active' : 'global-search-suggestion'}
                      key={match.key}
                      onMouseDown={(event) => event.preventDefault()}
                      onMouseEnter={() => setGlobalSearchIndex(index)}
                      onClick={() => {
                        setActivePage(match.key as PageKey);
                        setGlobalSearch(match.label);
                        setGlobalSearchOpen(false);
                      }}
                    >
                      <Search size={14} />
                      <span>{match.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button
              className="topbar-icon theme-toggle"
              type="button"
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              onClick={() => setTheme((current) => current === 'light' ? 'dark' : 'light')}
            >
              {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
            </button>
            {backendUser.permissions.includes('AUDIT_LOG_VIEW') && (
              <div className="security-notification-wrap">
                <button
                  className="topbar-icon"
                  aria-label="Security notifications"
                  aria-expanded={securityNotificationsOpen}
                  onClick={() => setSecurityNotificationsOpen((open) => !open)}
                >
                  <Bell size={18} />
                  {securityNotifications.length > 0 && <span />}
                </button>
                {securityNotificationsOpen && (
                  <section className="security-notifications" aria-label="Recent security notifications">
                    <div className="security-notifications-heading">
                      <div><strong>Portal access blocks</strong><small>Recent verified role mismatches</small></div>
                      <button className="icon-button" aria-label="Close security notifications" onClick={() => setSecurityNotificationsOpen(false)}><X size={15} /></button>
                    </div>
                    {securityNotificationsLoading ? (
                      <p className="security-notifications-state">Loading security events…</p>
                    ) : securityNotificationsError ? (
                      <p className="security-notifications-state security-notifications-error">{securityNotificationsError}</p>
                    ) : securityNotifications.length === 0 ? (
                      <p className="security-notifications-state">No portal access blocks have been recorded in the last 30 days.</p>
                    ) : (
                      <ul className="security-notifications-list">
                        {securityNotifications.map((event) => (
                          <li key={event.eventId}>
                            <strong>{event.employeeName || event.email || 'Unknown employee'}</strong>
                            <span>{event.employeeCode ? `${event.employeeCode} · ` : ''}{event.verifiedRole || 'Unknown role'} attempted the {event.requestedPortal || 'selected'} portal.</span>
                            <small>
                              {event.occurredAt ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(event.occurredAt)) : 'Time unavailable'}
                              {event.attemptsInFiveMinutes > 1 ? ` · ${event.attemptsInFiveMinutes} attempts in 5 minutes` : ''}
                            </small>
                            {event.userAgent && <small className="security-notification-agent">{event.userAgent}</small>}
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                )}
              </div>
            )}
            <div className="account-menu-wrap">
              <button className="topbar-profile" aria-expanded={accountMenuOpen} aria-haspopup="menu" onClick={() => setAccountMenuOpen((open) => !open)}>
                <span className="profile-avatar">{userInitials}</span>
                <span className="profile-copy">
                  <strong>{userLabel}</strong>
                  <small>{ROLE_LABELS[backendUser.role]}{backendUser.employeeCode ? ` · ${backendUser.employeeCode}` : ''}</small>
                </span>
                <ChevronDown size={15} />
              </button>
              {accountMenuOpen && (
                <div className="account-menu" role="menu">
                  <div className="account-menu-identity">
                    <ShieldCheck size={16} />
                    <span>
                      <strong>{ROLE_LABELS[backendUser.role]}</strong>
                      <small>{backendUser.email}</small>
                    </span>
                  </div>
                  <button role="menuitem" onClick={() => { setProfileOpen(true); setAccountMenuOpen(false); }}>
                    <UserCheck size={15} /> My Profile & Permissions
                  </button>
                  <button role="menuitem" onClick={handleSignOut}>
                    <LogOut size={15} /> Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="backend-integration-notice">
          <Database size={15} />
          <span>
            <strong>Live database connected.</strong> Signed in as <strong>{ROLE_LABELS[backendUser.role]}</strong> ({backendUser.permissions.length} permissions active).
          </span>
        </div>

        <Suspense fallback={<section className="module-placeholder"><span className="module-kicker">LOADING MODULE</span><h1>{pageNames[activePage]}</h1><p>Preparing this workspace…</p></section>}>
        {!pageAllowed ? (
          <AccessDeniedPage
            role={backendUser.role}
            attemptedPageLabel={pageNames[activePage]}
            onReturnToDashboard={() => setActivePage('dashboard')}
          />
        ) : activePage === 'dashboard' ? (
          <RoleDashboard user={backendUser} onNavigate={setActivePage} />
        ) : activePage === 'products' ? (
          <LiveProductsPage role={backendUser.role} />
        ) : activePage === 'customers' ? (
          <>
            <LiveCustomersPage role={backendUser.role} />
            <CustomerAccountsPanel canCollect={backendUser.permissions.includes('ACCOUNTS_MANAGE')} />
          </>
        ) : activePage === 'staff' ? (
          (backendUser.role === 'ADMIN' || backendUser.role === 'MANAGER')
            ? <><StaffManagementPage currentUser={backendUser} /><StaffOperationsPage permissions={backendUser.permissions} /></>
            : <StaffOperationsPage permissions={backendUser.permissions} />
        ) : activePage === 'risk' ? (
          <RiskFraudAnalysisPage user={backendUser} />
        ) : activePage === 'activity' ? (
          <EmployeeLoginActivityPage role={backendUser.role} />
        ) : activePage === 'help' ? (
          <HelpSupportPage onNavigate={setActivePage} />
        ) : ['pos', 'sales', 'inventory', 'purchases', 'suppliers', 'expenses', 'accounts', 'reports', 'settings'].includes(activePage) ? (
          <OperationsWorkspacePage page={activePage} user={backendUser} onNavigate={setActivePage} />
        ) : (
          <section className="module-placeholder">
            <span className="module-kicker">MODULE WORKSPACE</span>
            <h1>{pageNames[activePage]}</h1>
            <p>{pageDescriptions[activePage]}</p>
            <div className="coming-card">
              <div className="coming-icon">{pageNames[activePage].slice(0, 1)}</div>
              <div><strong>This module is still being connected.</strong><span>Existing features are preserved while the remaining workflows are completed.</span></div>
            </div>
            <button className="back-dashboard" onClick={() => setActivePage('dashboard')}>Back to dashboard</button>
          </section>
        )}
        </Suspense>
        <footer className="app-footer"><span>MarketFlow Supermarket ERP</span><span>Multi-role access control · Neon PostgreSQL connected</span></footer>
      </main>
      {sessionRemaining !== null && (
        <div className="modal-backdrop session-expiry-backdrop" role="presentation">
          <section className="erp-modal session-expiry-modal" role="dialog" aria-modal="true" aria-labelledby="session-expiry-title">
            <div className="session-expiry-icon"><ShieldCheck size={22} /></div>
            <span className="eyebrow">ACCOUNT SECURITY</span>
            <h2 id="session-expiry-title">Are you still using MarketFlow?</h2>
            <p>For your account security, you will be automatically signed out due to inactivity.</p>
            <div className="session-expiry-countdown" aria-live="polite">Your session will expire in <strong>{`${String(Math.floor(sessionRemaining / 60)).padStart(2, '0')}:${String(sessionRemaining % 60).padStart(2, '0')}`}</strong>.</div>
            <div className="session-expiry-actions">
              <button className="secondary-button" disabled={sessionEndingRef.current} onClick={() => void finishSession('MANUAL_LOGOUT')}>Log Out Now</button>
              <button className="primary-button" disabled={sessionEndingRef.current} onClick={() => void staySignedIn()}>Stay Signed In</button>
            </div>
          </section>
        </div>
      )}

      {profileOpen && (
        <div className="catalog-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setProfileOpen(false); }}>
          <section className="catalog-history-modal" role="dialog" aria-modal="true" style={{ maxWidth: 520 }}>
            <div className="catalog-modal-head">
              <div>
                <span className="catalog-eyebrow">EMPLOYEE PROFILE</span>
                <h2>{userLabel}</h2>
                <p>{backendUser.email} · {ROLE_LABELS[backendUser.role]}</p>
              </div>
              <button className="catalog-icon-button" onClick={() => setProfileOpen(false)} aria-label="Close"><X size={18} /></button>
            </div>
            <div style={{ padding: 20, display: 'grid', gap: 14, fontSize: 13 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, padding: 12, borderRadius: 10, background: '#f7f9f7', border: '1px solid #e8eeea' }}>
                <div><small style={{ color: '#7b8982', display: 'block' }}>Employee ID</small><strong>{backendUser.employeeCode || 'Not assigned'}</strong></div>
                <div><small style={{ color: '#7b8982', display: 'block' }}>Designation</small><strong>{backendUser.designation || ROLE_LABELS[backendUser.role]}</strong></div>
                <div><small style={{ color: '#7b8982', display: 'block' }}>Phone</small><strong>{backendUser.phone || 'Not set'}</strong></div>
                <div><small style={{ color: '#7b8982', display: 'block' }}>Role</small><strong>{backendUser.role}</strong></div>
              </div>
              <div>
                <strong style={{ display: 'block', marginBottom: 8 }}>Granted Permissions ({backendUser.permissions.length})</strong>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, maxHeight: 180, overflowY: 'auto' }}>
                  {backendUser.permissions.map((perm) => (
                    <span key={perm} style={{ padding: '3px 8px', borderRadius: 6, background: '#e6f1eb', color: '#174d3d', fontSize: 11, fontWeight: 600 }}>
                      {perm}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export default App;
