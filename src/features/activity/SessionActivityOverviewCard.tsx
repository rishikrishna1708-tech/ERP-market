import { useEffect, useState } from 'react';
import { ArrowRight, Clock3, ShieldAlert, ShieldCheck, Users } from 'lucide-react';
import {
  getEmployeeSessionSummary,
  type AppRole,
  type EmployeeSessionSummary,
} from '../../services/backendApi';

interface SessionActivityOverviewCardProps {
  role: AppRole;
  onOpenActivity: () => void;
}

export function SessionActivityOverviewCard({ role, onOpenActivity }: SessionActivityOverviewCardProps) {
  const managerView = role === 'MANAGER';
  const [summary, setSummary] = useState<EmployeeSessionSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getEmployeeSessionSummary()
      .then((res) => { if (active) setSummary(res); })
      .catch(() => { if (active) setError('Session summary could not be loaded.'); });
    return () => { active = false; };
  }, [role]);

  return (
    <section className="panel" style={{ marginTop: 20, padding: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#1b2d24' }}>
            {managerView ? 'Team Login & Session Activity' : 'Employee Login & Session Activity'}
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: 12, color: '#7b8982' }}>
            {managerView
              ? 'Active team sessions and authenticated time signed in (Administrator activity excluded).'
              : 'Live employee login, logout, idle-timeout and revoked session summary.'}
          </p>
        </div>
        <button className="button button--secondary button--compact" onClick={onOpenActivity}>
          View full activity <ArrowRight size={14} />
        </button>
      </div>

      {error ? (
        <p style={{ margin: 0, fontSize: 12.5, color: '#b45309' }}>{error}</p>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))', gap: 12 }}>
          <div style={{ padding: 12, borderRadius: 10, border: '1px solid #e8eeea', background: '#fafcfb' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: '#7b8982', fontWeight: 600 }}>
              <Users size={13} /> Active Employees
            </span>
            <strong style={{ display: 'block', fontSize: 20, marginTop: 6 }}>{summary?.activeEmployees ?? '—'}</strong>
          </div>
          <div style={{ padding: 12, borderRadius: 10, border: '1px solid #e8eeea', background: '#fafcfb' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: '#7b8982', fontWeight: 600 }}>
              <ShieldCheck size={13} /> Active Sessions
            </span>
            <strong style={{ display: 'block', fontSize: 20, marginTop: 6 }}>{summary?.activeSessions ?? '—'}</strong>
          </div>
          <div style={{ padding: 12, borderRadius: 10, border: '1px solid #e8eeea', background: '#fafcfb' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: '#7b8982', fontWeight: 600 }}>
              <Clock3 size={13} /> Today&apos;s Logins / Out
            </span>
            <strong style={{ display: 'block', fontSize: 20, marginTop: 6 }}>
              {summary ? `${summary.todayLogins} / ${summary.todayLogouts}` : '—'}
            </strong>
          </div>
          <div style={{ padding: 12, borderRadius: 10, border: '1px solid #e8eeea', background: '#fafcfb' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: '#7b8982', fontWeight: 600 }}>
              <ShieldAlert size={13} /> Timeout / Revoked
            </span>
            <strong style={{ display: 'block', fontSize: 20, marginTop: 6 }}>
              {summary ? `${summary.idleTimeoutSessions} / ${summary.revokedSessions}` : '—'}
            </strong>
          </div>
        </div>
      )}
    </section>
  );
}
