import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { changeCurrentUserPassword, reauthenticateCurrentUser, requestPasswordReset, signInUser, signOutUser } from '../../lib/firebase';
import { BackendApiError, completePasswordChange, endBackendSession, validateWorkspace, type AppRole } from '../../services/backendApi';

interface SignInPageProps {
  firebaseReady: boolean;
  forcePasswordChange: boolean;
}

const PORTALS: { role: AppRole; label: string }[] = [
  { role: 'ADMIN', label: 'Administrator' },
  { role: 'MANAGER', label: 'Manager' },
  { role: 'CASHIER', label: 'Cashier' },
  { role: 'INVENTORY_STAFF', label: 'Inventory Staff' },
  { role: 'ACCOUNTS', label: 'Accounts' },
];

function readableAuthError(error: unknown): string {
  if (error instanceof BackendApiError) {
    if (error.status === 0) {
      return 'Firebase sign-in succeeded, but the MarketFlow API could not be reached. Check that the backend is running on localhost:8080.';
    }
    if (error.status === 401) {
      return `Firebase sign-in succeeded, but the backend rejected the session${error.code ? ` (${error.code})` : ''}. Sign in again to refresh your session.`;
    }
    if (error.code === 'USER_NOT_PROVISIONED') {
      return 'Firebase sign-in succeeded, but this Firebase account is not linked to an existing MarketFlow user. Contact the administrator.';
    }
    if (error.code === 'USER_DISABLED') {
      return 'Firebase sign-in succeeded, but this MarketFlow account is disabled. Contact the administrator.';
    }
    return `Firebase sign-in succeeded, but the MarketFlow API returned HTTP ${error.status}${error.code ? ` (${error.code})` : ''}.`;
  }

  const code = typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string'
    ? error.code
    : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'That email and password combination does not match. Check both and try again.';
    case 'auth/invalid-email':
      return 'Enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact your store administrator.';
    case 'auth/too-many-requests':
      return 'There have been too many attempts. Wait a little and try again.';
    case 'auth/weak-password':
    case 'auth/password-does-not-meet-requirements':
      return 'The new password does not meet Firebase password requirements. Choose a stronger password and try again.';
    case 'auth/requires-recent-login':
      return 'Firebase needs a recent sign-in before it can update this password. Re-enter your current password below and try again.';
    case 'auth/network-request-failed':
      return 'We could not reach Firebase. Check your internet connection and try again.';
    case 'auth/operation-not-allowed':
      return 'Email and password sign-in is not enabled in Firebase Authentication.';
    case 'auth/invalid-api-key':
      return 'The Firebase API key is not valid. Check your Firebase configuration.';
    case 'auth/unauthorized-domain':
      return 'Firebase blocked sign-in from this address. Add localhost to the Firebase Authentication authorized domains.';
    default:
      if (error instanceof Error && error.message.includes('Firebase is not configured')) return error.message;
      if (code.startsWith('auth/')) return `Firebase sign-in failed (${code}). Check the Firebase Authentication configuration and try again.`;
      return 'We could not sign you in just now. Please try again.';
  }
}

export function SignInPage({ firebaseReady, forcePasswordChange }: SignInPageProps) {
  const [expectedRole, setExpectedRole] = useState<AppRole>('ADMIN');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [busy, setBusy] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState(() => {
    const notice = window.sessionStorage.getItem('marketflow.portalMismatchNotice');
    window.sessionStorage.removeItem('marketflow.portalMismatchNotice');
    const idleTimeout = window.sessionStorage.getItem('marketflow.idleTimeoutNotice') === 'true';
    window.sessionStorage.removeItem('marketflow.idleTimeoutNotice');
    return idleTimeout ? 'Your session expired due to inactivity. Please sign in again.' : notice ?? '';
  });
  const [notice, setNotice] = useState(forcePasswordChange ? 'Set a unique password before entering the ERP.' : '');
  const [passwordChangeRequired, setPasswordChangeRequired] = useState(forcePasswordChange);
  const [reauthenticationRequired, setReauthenticationRequired] = useState(false);
  const [currentPasswordForReauth, setCurrentPasswordForReauth] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    setPasswordChangeRequired(forcePasswordChange);
    if (forcePasswordChange) {
      setPassword('');
      setNotice('Set a unique password before entering the ERP.');
    }
  }, [forcePasswordChange]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage('');
    setNotice('');

    if (!firebaseReady) {
      setErrorMessage('Firebase is not configured. Add the project settings to .env.local and restart the development server.');
      return;
    }

    setBusy(true);
    try {
      if (passwordChangeRequired) {
        if (newPassword.length < 8) {
          setErrorMessage('Your new password must contain at least 8 characters.');
          return;
        }
        if (newPassword !== confirmPassword) {
          setErrorMessage('The two new password values do not match.');
          return;
        }
        if (reauthenticationRequired) {
          if (!currentPasswordForReauth) {
            setErrorMessage('Enter your current temporary password to confirm this change.');
            return;
          }
          const currentPassword = currentPasswordForReauth;
          setCurrentPasswordForReauth('');
          await reauthenticateCurrentUser(currentPassword);
          setReauthenticationRequired(false);
        }
        await changeCurrentUserPassword(newPassword);
        await completePasswordChange();
        setNotice('Password updated. Sign in again with your new password to enter MarketFlow.');
        setPassword('');
        setPasswordChangeRequired(false);
        setNewPassword('');
        setConfirmPassword('');
        await signOutUser();
        return;
      }

      const firebaseUser = await signInUser(email.trim(), password, keepSignedIn);
      const tokenResult = await firebaseUser.getIdTokenResult(true);
      if (tokenResult.claims.passwordChangeRequired === true) {
        setPasswordChangeRequired(true);
        setPassword('');
        setNotice('Password change required. Create a unique password before entering the ERP.');
        return;
      }
      try {
        await validateWorkspace(expectedRole);
      } catch (validationError) {
        if (validationError instanceof BackendApiError && validationError.code === 'WORKSPACE_ROLE_MISMATCH') {
          window.sessionStorage.setItem(
            'marketflow.portalMismatchNotice',
            `This account cannot access the ${PORTALS.find((portal) => portal.role === expectedRole)?.label ?? 'selected'} portal. Choose your assigned workspace or contact an Administrator.`,
          );
          void endBackendSession().catch((logoutError: unknown) => {
            console.warn('Backend logout after portal rejection failed; continuing with local Firebase sign-out.', logoutError);
          });
          await signOutUser();
          return;
        }
        throw validationError;
      }
    } catch (error) {
      const code = typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string'
        ? error.code
        : '';
      if (passwordChangeRequired && code === 'auth/requires-recent-login') {
        setReauthenticationRequired(true);
        setErrorMessage('For security, re-enter your current temporary password below, then submit again.');
      } else if (reauthenticationRequired
        && ['auth/invalid-credential', 'auth/invalid-login-credentials', 'auth/wrong-password'].includes(code)) {
        setErrorMessage('Firebase could not verify the current password. Check it and try again.');
      } else {
        setErrorMessage(readableAuthError(error));
      }
    } finally {
      setBusy(false);
    }
  }

  async function handlePasswordReset() {
    setErrorMessage('');
    setNotice('');
    if (!email.trim()) {
      setErrorMessage('Enter your work email first, then choose "Forgot password?".');
      return;
    }
    if (!firebaseReady) {
      setErrorMessage('Firebase is not configured yet. Check your .env.local file.');
      return;
    }

    setResetBusy(true);
    try {
      await requestPasswordReset(email.trim());
      setNotice('If an account exists for this email, Firebase will send a password reset link. Check your inbox.');
    } catch (error) {
      setErrorMessage(readableAuthError(error));
    } finally {
      setResetBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-story" aria-label="About MarketFlow">
        <div className="auth-story-inner">
          <a className="auth-brand" href="/" aria-label="MarketFlow home">
            <span className="auth-brand-mark"><Store size={21} strokeWidth={2.2} /></span>
            <span><strong>MarketFlow</strong><small>SUPERMARKET ERP</small></span>
          </a>

          <div className="auth-story-copy">
            <span className="auth-eyebrow"><i /> BUILT FOR THE DAILY RHYTHM OF RETAIL</span>
            <h1>Good storekeeping<br />starts with a <em>clear view.</em></h1>
            <p>One place to keep products, stock, billing and the people behind your store moving in the same direction.</p>
          </div>

          <div className="auth-workflow-card" aria-label="Store workflow illustration">
            <div className="auth-workflow-head">
              <div><span className="auth-mini-label">A CONNECTED STORE</span><strong>From receiving to checkout</strong></div>
              <span className="auth-live-dot"><i /> WORKFLOW</span>
            </div>
            <div className="auth-workflow-steps">
              <div className="auth-workflow-step">
                <span className="auth-step-icon auth-step-icon--sage"><Store size={16} /></span>
                <span><strong>Goods received</strong><small>Purchase & supplier records</small></span>
                <CheckCircle2 size={16} className="auth-step-check" />
              </div>
              <div className="auth-workflow-connector" />
              <div className="auth-workflow-step">
                <span className="auth-step-icon auth-step-icon--sand"><span className="auth-box-glyph">▦</span></span>
                <span><strong>Stock updated</strong><small>Batch and expiry visibility</small></span>
                <CheckCircle2 size={16} className="auth-step-check" />
              </div>
              <div className="auth-workflow-connector" />
              <div className="auth-workflow-step">
                <span className="auth-step-icon auth-step-icon--mint"><span className="auth-receipt-glyph">≡</span></span>
                <span><strong>Sale completed</strong><small>Billing and payment recorded</small></span>
                <ArrowRight size={16} className="auth-step-arrow" />
              </div>
            </div>
            <div className="auth-workflow-foot"><span>PRODUCTS</span><b>·</b><span>INVENTORY</span><b>·</b><span>ACCOUNTS</span></div>
          </div>

          <div className="auth-story-footer"><span>MADE FOR THE PEOPLE WHO KEEP A STORE RUNNING.</span><span>01 / 03</span></div>
        </div>
        <div className="auth-story-grain" aria-hidden="true" />
      </section>

      <section className="auth-panel">
        <div className="auth-panel-top"><span>STORE MANAGEMENT</span><span className="auth-secure-note"><ShieldCheck size={14} /> SECURE ACCESS</span></div>

        <div className="auth-form-wrap">
          <div className="auth-form-heading">
            <span className="auth-form-kicker">WELCOME BACK</span>
            <h2>{passwordChangeRequired ? 'Set a new password' : 'Sign in to your store'}</h2>
            <p>{passwordChangeRequired
              ? 'Your administrator issued temporary access. Create a unique password to continue.'
              : 'Use the account provided by your store administrator.'}</p>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            {passwordChangeRequired ? (
              <>
                {reauthenticationRequired && (
                  <>
                    <label className="auth-field-label" htmlFor="current-temporary-password">Current temporary password</label>
                    <div className="auth-input-wrap">
                      <LockKeyhole size={17} aria-hidden="true" />
                      <input
                        id="current-temporary-password"
                        type="password"
                        autoComplete="current-password"
                        value={currentPasswordForReauth}
                        onChange={(event) => setCurrentPasswordForReauth(event.target.value)}
                        required
                        disabled={busy}
                      />
                    </div>
                  </>
                )}
                <label className="auth-field-label" htmlFor="new-password">Create a new password</label>
                <div className="auth-input-wrap">
                  <LockKeyhole size={17} aria-hidden="true" />
                  <input
                    id="new-password"
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    placeholder="At least 8 characters"
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    required
                    disabled={busy}
                  />
                </div>
                <label className="auth-field-label" htmlFor="confirm-password">Confirm new password</label>
                <div className="auth-input-wrap">
                  <LockKeyhole size={17} aria-hidden="true" />
                  <input
                    id="confirm-password"
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    placeholder="Enter the new password again"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    required
                    disabled={busy}
                  />
                </div>
                {errorMessage && <div className="auth-message auth-message--error" role="alert">{errorMessage}</div>}
                {notice && <div className="auth-message auth-message--success" role="status">{notice}</div>}
                <button className="auth-submit" type="submit" disabled={busy || !firebaseReady}>
                  <span>{busy ? 'Updating password…' : 'Change password and continue'}</span>
                  {busy ? <span className="auth-spinner" /> : <ArrowRight size={18} />}
                </button>
              </>
            ) : (
            <>
            <div className="auth-portal-selector">
              <span id="workspace-selector-label" className="auth-portal-selector-label">Choose workspace</span>
              <div className="auth-portal-options" role="group" aria-labelledby="workspace-selector-label">
                {PORTALS.map(({ role, label }) => (
                  <button
                    key={role}
                    type="button"
                    className={`auth-portal-button ${expectedRole === role ? 'auth-portal-button--selected' : ''}`}
                    onClick={() => setExpectedRole(role)}
                    disabled={busy}
                    aria-pressed={expectedRole === role}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <label className="auth-field-label" htmlFor="signin-email">Work email</label>
            <div className="auth-input-wrap">
              <Mail size={17} aria-hidden="true" />
              <input
                id="signin-email"
                type="email"
                autoComplete="username"
                inputMode="email"
                placeholder="you@yourstore.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                disabled={busy}
              />
            </div>

            <div className="auth-password-label-row">
              <label className="auth-field-label" htmlFor="signin-password">Password</label>
              <button className="auth-text-button" type="button" onClick={handlePasswordReset} disabled={resetBusy || busy}>
                {resetBusy ? 'Sending link…' : 'Forgot password?'}
              </button>
            </div>
            <div className="auth-input-wrap">
              <LockKeyhole size={17} aria-hidden="true" />
              <input
                id="signin-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                disabled={busy}
              />
              <button className="auth-show-password" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((current) => !current)}>
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>

            <label className="auth-remember-row">
              <input type="checkbox" checked={keepSignedIn} onChange={(event) => setKeepSignedIn(event.target.checked)} />
              <span>Keep me signed in on this device</span>
            </label>

            {errorMessage && <div className="auth-message auth-message--error" role="alert">{errorMessage}</div>}
            {notice && <div className="auth-message auth-message--success" role="status">{notice}</div>}

            {!firebaseReady && (
              <div className="auth-message auth-message--warning" role="status">
                Firebase settings are missing. Configure the VITE_FIREBASE variables in <code>.env.local</code> to enable sign-in.
              </div>
            )}

            <button className="auth-submit" type="submit" disabled={busy || !firebaseReady}>
              <span>{busy ? 'Signing in…' : 'Sign in to MarketFlow'}</span>
              {busy ? <span className="auth-spinner" /> : <ArrowRight size={18} />}
            </button>
            </>
            )}
          </form>

          <div className="auth-no-account">
            <span className="auth-no-account-icon"><ShieldCheck size={16} /></span>
            <p><strong>Access is managed by your store.</strong><br />New team members need an account created by an administrator. Self-registration is not available here.</p>
          </div>

        </div>

        <div className="auth-panel-footer"><span>© {new Date().getFullYear()} MarketFlow</span><span>SUPERMARKET OPERATIONS, IN ONE PLACE</span></div>
      </section>
    </main>
  );
}
