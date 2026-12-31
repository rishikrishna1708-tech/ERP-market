import { AlertTriangle, ArrowRight, Ban, Database, RefreshCw, ShieldCheck, WifiOff } from 'lucide-react';

interface BackendGateProps {
  state: 'checking' | 'unavailable' | 'database-unavailable' | 'backend-error' | 'unprovisioned' | 'disabled' | 'session-expired';
  email: string;
  failureStatus?: number;
  failureCode?: string;
  onRetry: () => void;
  onSignOut: () => void;
}

export function BackendGate({ state, email, failureStatus, failureCode, onRetry, onSignOut }: BackendGateProps) {
  if (state === 'checking') {
    return (
      <main className="backend-gate backend-gate--checking">
        <div className="auth-loading-mark">M</div>
        <strong>Verifying your store access</strong>
        <span>Checking Firebase identity and your MarketFlow role…</span>
      </main>
    );
  }

  const unprovisioned = state === 'unprovisioned';
  const disabled = state === 'disabled';
  const sessionExpired = state === 'session-expired';
  const databaseUnavailable = state === 'database-unavailable';
  const backendError = state === 'backend-error';

  return (
    <main className="backend-gate">
      <div className={`backend-gate-icon ${unprovisioned || disabled ? 'backend-gate-icon--role' : ''}`}>
        {disabled
          ? <Ban size={25} />
          : unprovisioned
            ? <ShieldCheck size={25} />
            : databaseUnavailable
              ? <Database size={25} />
              : backendError
                ? <AlertTriangle size={25} />
                : <WifiOff size={25} />}
      </div>
      <span className="backend-gate-kicker">MARKETFLOW · SECURE WORKSPACE</span>
      <h1>
        {disabled
          ? 'Your account is deactivated'
          : unprovisioned
            ? 'Your account needs approval'
            : sessionExpired
              ? 'Sign in again to continue'
              : databaseUnavailable
                ? 'Database connection unavailable'
                : backendError
                  ? 'Account verification failed'
                  : 'Backend API unavailable'}
      </h1>
      <p className="backend-gate-intro">
        {disabled
          ? `Your employee account (${email}) has been deactivated by the store administrator. API access is blocked.`
          : unprovisioned
            ? `Firebase signed you in as ${email}, but this account does not have a MarketFlow role yet.`
            : sessionExpired
              ? 'The API rejected your Firebase session. Sign out and sign in again to establish a fresh session.'
              : databaseUnavailable
                ? 'Firebase verified your identity, but the backend could not connect to Neon while loading your account. The ERP workspace stays locked until the database responds.'
                : backendError
                  ? `The Spring Boot API${failureStatus ? ` returned HTTP ${failureStatus}` : ''}${failureCode ? ` (${failureCode})` : ''} but could not verify your account.`
                  : 'The sign-in succeeded, but the browser could not reach the Spring Boot API. The ERP workspace stays locked until the API is available.'}
      </p>
      <section className="backend-gate-detail">
        <div className="backend-gate-detail-icon">
          {unprovisioned || disabled ? <AlertTriangle size={17} /> : <Database size={17} />}
        </div>
        <div>
          <strong>
            {disabled
              ? 'Contact your store administrator'
              : unprovisioned
                ? 'Administrator setup required'
                : sessionExpired
                  ? 'Refresh your sign-in session'
                  : databaseUnavailable
                    ? 'Neon endpoint did not become active in time'
                    : backendError
                      ? 'Review the safe API error and backend logs'
                      : 'Check that Spring Boot is running'}
          </strong>
          <p>
            {disabled
              ? 'Only an active administrator can reactivate your account in Staff Management. Sign out or switch to another authorized account.'
              : unprovisioned
                ? 'An administrator must provision your employee record in Staff Management, or set MARKETFLOW_BOOTSTRAP_ADMIN_UID for the first administrator.'
                : sessionExpired
                  ? 'Refreshing the token cannot renew an expired server session. Sign out, then use your Firebase account to sign in again.'
                  : databaseUnavailable
                    ? 'The Neon endpoint took longer to activate than the configured connection wait. Retry now; repeated failures require checking Neon endpoint availability.'
                    : backendError
                      ? 'Access remains restricted. Check the backend logs for the request failure; this screen never displays tokens, SQL, or credentials.'
                      : 'Check that the API is listening on localhost:8080 and that Vite is using the correct backend URL.'}
          </p>
        </div>
      </section>
      <div className="backend-gate-actions">
        {!disabled && !sessionExpired && (
          <button className="button button--primary" onClick={onRetry}>
            <RefreshCw size={15} /> Retry connection
          </button>
        )}
        <button className="backend-gate-signout" onClick={onSignOut}>
          {sessionExpired ? 'Sign out and sign in again' : 'Sign out'} <ArrowRight size={14} />
        </button>
      </div>
      <small className="backend-gate-footnote">No business data is exposed while access is restricted.</small>
    </main>
  );
}
