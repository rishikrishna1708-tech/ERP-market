import { useCallback, useEffect, useState } from 'react';
import {
  Activity, AlertTriangle, CheckCircle2, Clock3, Download,
  LogOut, RefreshCw, Search, ShieldAlert, ShieldCheck, Users,
} from 'lucide-react';
import {
  BackendApiError,
  exportEmployeeLoginActivityCsv,
  getEmployeeSessionSummary,
  listEmployeeLoginActivity,
  revokeEmployeeSession,
  type ActivityFilterParams,
  type AppRole,
  type EmployeeLoginActivityEvent,
  type EmployeeSessionSummary,
} from '../../services/backendApi';

function formatIst(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        dateStyle: 'medium',
        timeStyle: 'short',
      });
}

function browserLabel(value: string | null): string {
  if (!value) return 'Unknown device';
  if (/Edg\//i.test(value)) return 'Microsoft Edge';
  if (/Chrome\//i.test(value)) return 'Chrome';
  if (/Firefox\//i.test(value)) return 'Firefox';
  if (/Safari\//i.test(value)) return 'Safari';
  return 'Other browser';
}

function reasonLabel(reason: string | null): string {
  if (!reason) return '—';
  switch (reason) {
    case 'MANUAL_LOGOUT': return 'Manual logout';
    case 'IDLE_TIMEOUT': return 'Idle timeout (30 min)';
    case 'ADMIN_FORCE_LOGOUT': return 'Administrator force logout';
    case 'SESSION_REVOKED': return 'Session revoked';
    case 'ACCOUNT_DISABLED': return 'Account deactivated';
    case 'SESSION_EXPIRED': return 'Session expiration';
    default: return reason.replaceAll('_', ' ');
  }
}

export function EmployeeLoginActivityPage({ role }: { role: AppRole }) {
  const managerView = role === 'MANAGER';
  const [events, setEvents] = useState<EmployeeLoginActivityEvent[]>([]);
  const [summary, setSummary] = useState<EmployeeSessionSummary | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [preset, setPreset] = useState<ActivityFilterParams['preset']>('30d');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [reasonFilter, setReasonFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<EmployeeLoginActivityEvent | null>(null);
  const [revoking, setRevoking] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: ActivityFilterParams = {
        page,
        size: 30,
        preset,
        from: preset === 'custom' && from ? from : undefined,
        to: preset === 'custom' && to ? to : undefined,
        role: roleFilter !== 'ALL' ? roleFilter : undefined,
        status: statusFilter !== 'ALL' ? statusFilter : undefined,
        logoutReason: reasonFilter !== 'ALL' ? reasonFilter : undefined,
        search: search.trim() || undefined,
      };
      const [activityResult, summaryResult] = await Promise.all([
        listEmployeeLoginActivity(params),
        getEmployeeSessionSummary(),
      ]);
      setEvents(activityResult.content);
      setTotal(activityResult.totalElements);
      setSummary(summaryResult);
    } catch (caught: unknown) {
      setError(caught instanceof BackendApiError ? caught.message : 'Could not load employee login activity.');
    } finally {
      setLoading(false);
    }
  }, [page, preset, from, to, roleFilter, statusFilter, reasonFilter, search]);

  useEffect(() => { void load(); }, [load]);

  const handleExport = async () => {
    setExporting(true);
    setError(null);
    try {
      const blob = await exportEmployeeLoginActivityCsv({
        preset,
        from: preset === 'custom' && from ? from : undefined,
        to: preset === 'custom' && to ? to : undefined,
        role: roleFilter !== 'ALL' ? roleFilter : undefined,
        status: statusFilter !== 'ALL' ? statusFilter : undefined,
        logoutReason: reasonFilter !== 'ALL' ? reasonFilter : undefined,
        search: search.trim() || undefined,
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = managerView
        ? 'marketflow-team-session-activity.csv'
        : 'marketflow-employee-session-activity.csv';
      link.click();
      URL.revokeObjectURL(url);
      setNotice('Activity report exported as CSV.');
    } catch (caught: unknown) {
      setError(caught instanceof BackendApiError ? caught.message : 'Failed to export CSV report.');
    } finally {
      setExporting(false);
    }
  };

  const confirmRevoke = async () => {
    if (!revokeTarget) return;
    setRevoking(true);
    setError(null);
    setNotice(null);
    try {
      const result = await revokeEmployeeSession(
        revokeTarget.eventId,
        managerView ? 'SESSION_REVOKED' : 'ADMIN_FORCE_LOGOUT',
      );
      if (result.revoked) {
        setNotice(`Session for ${revokeTarget.displayName || revokeTarget.email || 'employee'} has been revoked.`);
      } else {
        setNotice('Session was already ended or expired.');
      }
      setRevokeTarget(null);
      await load();
    } catch (caught: unknown) {
      setError(caught instanceof BackendApiError ? caught.message : 'Could not revoke session.');
    } finally {
      setRevoking(false);
    }
  };

  const availableRoles = managerView
    ? ['ALL', 'MANAGER', 'CASHIER', 'INVENTORY_STAFF', 'ACCOUNTS']
    : ['ALL', 'ADMIN', 'MANAGER', 'CASHIER', 'INVENTORY_STAFF', 'ACCOUNTS'];

  return (
    <section className="module-connection-page">
      <div className="module-connection-heading" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <span className="module-connection-kicker">
            {managerView ? 'TEAM ACTIVITY · NON-ADMINISTRATOR SESSIONS' : 'ADMIN SECURITY · AUTHENTICATION'}
          </span>
          <h1>{managerView ? 'Team Login & Session Activity' : 'Employee Login & Session Activity'}</h1>
          <p>
            Verified Firebase sessions, authenticated session durations and backend-observed auth failures (Asia/Kolkata).
            {managerView
              ? ' Administrator login and session records are strictly excluded from this view.'
              : ' Separate from Risk & Fraud Analysis.'}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="secondary-button" onClick={() => void handleExport()} disabled={exporting || loading}>
            <Download size={14} /> {exporting ? 'Exporting…' : 'Export CSV'}
          </button>
          <button className="secondary-button" onClick={() => void load()} disabled={loading}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      {notice && (
        <div style={{ padding: '10px 14px', marginBottom: 14, borderRadius: 10, background: '#e6f1eb', color: '#174d3d', fontSize: 13, fontWeight: 600 }}>
          {notice}
        </div>
      )}
      {error && <div className="error-banner" style={{ marginBottom: 14 }}><AlertTriangle size={16} /> {error}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 12, marginBottom: 18 }}>
        <article className="panel" style={{ padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#5c6b64', fontSize: 12, fontWeight: 600 }}>
            <span>Active Employees</span><Users size={15} />
          </div>
          <strong style={{ display: 'block', fontSize: 22, marginTop: 8 }}>{summary?.activeEmployees ?? '—'}</strong>
        </article>
        <article className="panel" style={{ padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#5c6b64', fontSize: 12, fontWeight: 600 }}>
            <span>Active Sessions</span><ShieldCheck size={15} />
          </div>
          <strong style={{ display: 'block', fontSize: 22, marginTop: 8 }}>{summary?.activeSessions ?? '—'}</strong>
        </article>
        <article className="panel" style={{ padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#5c6b64', fontSize: 12, fontWeight: 600 }}>
            <span>Today&apos;s Logins</span><CheckCircle2 size={15} />
          </div>
          <strong style={{ display: 'block', fontSize: 22, marginTop: 8 }}>{summary?.todayLogins ?? '—'}</strong>
        </article>
        <article className="panel" style={{ padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#5c6b64', fontSize: 12, fontWeight: 600 }}>
            <span>Today&apos;s Logouts</span><LogOut size={15} />
          </div>
          <strong style={{ display: 'block', fontSize: 22, marginTop: 8 }}>{summary?.todayLogouts ?? '—'}</strong>
        </article>
        <article className="panel" style={{ padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#5c6b64', fontSize: 12, fontWeight: 600 }}>
            <span>Time Signed In</span><Clock3 size={15} />
          </div>
          <strong style={{ display: 'block', fontSize: 16, marginTop: 10 }}>{summary?.totalDurationLabel ?? '—'}</strong>
          <small style={{ color: '#7b8982', fontSize: 11 }}>Authenticated Session Duration</small>
        </article>
        <article className="panel" style={{ padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#5c6b64', fontSize: 12, fontWeight: 600 }}>
            <span>Idle-Timeout Sessions</span><Activity size={15} />
          </div>
          <strong style={{ display: 'block', fontSize: 22, marginTop: 8 }}>{summary?.idleTimeoutSessions ?? '—'}</strong>
        </article>
        <article className="panel" style={{ padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#5c6b64', fontSize: 12, fontWeight: 600 }}>
            <span>Revoked Sessions</span><ShieldAlert size={15} />
          </div>
          <strong style={{ display: 'block', fontSize: 22, marginTop: 8 }}>{summary?.revokedSessions ?? '—'}</strong>
        </article>
      </div>

      <section className="panel" style={{ marginBottom: 18, padding: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <label className="table-search" style={{ minWidth: 210 }}>
            <Search size={14} />
            <input
              value={search}
              onChange={(e) => { setPage(0); setSearch(e.target.value); }}
              placeholder="Search ID, name, email, IP"
            />
          </label>
          <select
            value={preset}
            onChange={(e) => { setPage(0); setPreset(e.target.value as ActivityFilterParams['preset']); }}
            className="erp-select"
            aria-label="Date range preset"
          >
            <option value="today">Today</option>
            <option value="yesterday">Yesterday</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="month">This month</option>
            <option value="custom">Custom range</option>
          </select>
          {preset === 'custom' && (
            <>
              <input type="date" value={from} onChange={(e) => { setPage(0); setFrom(e.target.value); }} aria-label="From date" />
              <input type="date" value={to} onChange={(e) => { setPage(0); setTo(e.target.value); }} aria-label="To date" />
            </>
          )}
          <select value={roleFilter} onChange={(e) => { setPage(0); setRoleFilter(e.target.value); }} className="erp-select" aria-label="Filter by role">
            {availableRoles.map((r) => (
              <option key={r} value={r}>{r === 'ALL' ? 'All allowed roles' : r}</option>
            ))}
          </select>
          <select value={statusFilter} onChange={(e) => { setPage(0); setStatusFilter(e.target.value); }} className="erp-select" aria-label="Filter by status">
            <option value="ALL">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="ENDED">Ended</option>
            <option value="EXPIRED">Expired</option>
            <option value="REVOKED">Revoked</option>
            <option value="FAILED">Failed</option>
          </select>
          <select value={reasonFilter} onChange={(e) => { setPage(0); setReasonFilter(e.target.value); }} className="erp-select" aria-label="Filter by logout reason">
            <option value="ALL">All logout reasons</option>
            <option value="MANUAL_LOGOUT">Manual logout</option>
            <option value="IDLE_TIMEOUT">Idle timeout</option>
            <option value="ADMIN_FORCE_LOGOUT">Admin force logout</option>
            <option value="SESSION_REVOKED">Session revoked</option>
            <option value="ACCOUNT_DISABLED">Account deactivated</option>
            <option value="SESSION_EXPIRED">Session expiration</option>
          </select>
        </div>
      </section>

      <section className="panel">
        <div className="panel-heading panel-heading--table">
          <div>
            <h2>Session &amp; Authentication Timeline</h2>
            <p>{total} recorded events · newest first · Asia/Kolkata</p>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>EMPLOYEE ID</th>
                <th>EMPLOYEE</th>
                <th>ROLE</th>
                <th>LOGIN TIME</th>
                <th>LAST ACTIVITY</th>
                <th>LOGOUT TIME</th>
                <th>AUTHENTICATED SESSION DURATION</th>
                <th>STATUS</th>
                <th>LOGOUT REASON</th>
                <th>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={10}>Loading authentication activity…</td></tr>
              ) : events.length === 0 ? (
                <tr><td colSpan={10}>No verified login activity matches your current filters.</td></tr>
              ) : (
                events.map((event) => {
                  const isActiveSession = event.eventType === 'SUCCESSFUL_LOGIN' && event.sessionStatus === 'ACTIVE';
                  return (
                    <tr key={`${event.eventType}-${event.eventId}`}>
                      <td><strong>{event.employeeCode || '—'}</strong></td>
                      <td>
                        <span className="table-primary">{event.displayName || 'Unknown account'}</span>
                        <small className="table-secondary">
                          {event.email || 'Email unavailable'} · {browserLabel(event.userAgent)}
                        </small>
                      </td>
                      <td>{event.role || '—'}</td>
                      <td>{formatIst(event.startedAt || event.occurredAt)}</td>
                      <td>{formatIst(event.lastSeenAt)}</td>
                      <td>{formatIst(event.endedAt)}</td>
                      <td>{event.eventType === 'SUCCESSFUL_LOGIN' ? event.durationLabel : '—'}</td>
                      <td>
                        <span className={`status-pill status-pill--${event.sessionStatus.toLowerCase()}`}>
                          {event.sessionStatus}
                        </span>
                      </td>
                      <td>
                        {event.eventType === 'FAILED_AUTH_REQUEST'
                          ? (event.failureCode || 'INVALID_TOKEN')
                          : reasonLabel(event.logoutReason)}
                      </td>
                      <td>
                        {isActiveSession ? (
                          <button
                            className="pagination-button"
                            onClick={() => setRevokeTarget(event)}
                          >
                            Revoke
                          </button>
                        ) : '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="panel-bottom-note">
          <span>
            Authenticated Session Duration (Time Signed In) is not verified employee working time or payroll attendance.
          </span>
          <span>
            <button className="pagination-button" disabled={page === 0 || loading} onClick={() => setPage((value) => Math.max(0, value - 1))}>Previous</button>
            <button className="pagination-button" disabled={(page + 1) * 30 >= total || loading} onClick={() => setPage((value) => value + 1)}>Next</button>
          </span>
        </div>
      </section>

      {revokeTarget && (
        <div className="modal-backdrop" role="presentation">
          <section className="erp-modal" role="dialog" aria-modal="true" aria-labelledby="revoke-session-title">
            <h2 id="revoke-session-title">Revoke Active Session?</h2>
            <p>
              This will immediately end the active session for{' '}
              <strong>{revokeTarget.displayName || revokeTarget.email || 'this employee'}</strong>
              {revokeTarget.employeeCode ? ` (${revokeTarget.employeeCode})` : ''}.
              They will need to sign in again.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
              <button className="secondary-button" disabled={revoking} onClick={() => setRevokeTarget(null)}>Cancel</button>
              <button className="primary-button" disabled={revoking} onClick={() => void confirmRevoke()}>
                {revoking ? 'Revoking…' : 'Revoke Session'}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
