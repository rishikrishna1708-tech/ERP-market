import { ArrowLeft, LockKeyhole, ShieldAlert } from 'lucide-react';
import { ROLE_LABELS } from '../../lib/rbac';
import type { AppRole } from '../../services/backendApi';

interface AccessDeniedPageProps {
  role: AppRole;
  attemptedPageLabel: string;
  onReturnToDashboard: () => void;
}

export function AccessDeniedPage({ role, attemptedPageLabel, onReturnToDashboard }: AccessDeniedPageProps) {
  return (
    <section className="module-placeholder" role="alert">
      <span className="module-kicker">ACCESS CONTROL</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
        <span
          style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            display: 'grid',
            placeItems: 'center',
            background: '#fef2f2',
            color: '#b91c1c',
            border: '1px solid #fecaca',
          }}
        >
          <ShieldAlert size={22} />
        </span>
        <div>
          <h1 style={{ margin: 0 }}>Access Denied</h1>
          <p style={{ margin: '4px 0 0', color: '#6b7b73', fontSize: 13 }}>
            Your current role (<strong>{ROLE_LABELS[role]}</strong>) does not have permission to open{' '}
            <strong>{attemptedPageLabel}</strong>.
          </p>
        </div>
      </div>

      <div className="coming-card" style={{ marginTop: 18 }}>
        <div className="coming-icon" style={{ background: '#fef2f2', color: '#b91c1c' }}>
          <LockKeyhole size={18} />
        </div>
        <div>
          <strong>Server-enforced role protection</strong>
          <span>
            Module access and API endpoints are restricted by your assigned MarketFlow role. Contact your store
            administrator if you need additional permissions.
          </span>
        </div>
        <span className="coming-status" style={{ background: '#fef2f2', color: '#b91c1c' }}>
          403 RESTRICTED
        </span>
      </div>

      <button className="back-dashboard" onClick={onReturnToDashboard} style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
        <ArrowLeft size={15} /> Return to my dashboard
      </button>
    </section>
  );
}
