import { useEffect, useState } from 'react';
import { AlertCircle, BarChart3, Calendar, Clock, Shield, UserMinus, Users } from 'lucide-react';
import { listAuditLogs, type AuditLogEntry, type BackendUser } from '../../services/backendApi';

interface RiskFraudAnalysisPageProps {
  user: BackendUser;
}

interface RiskMetric {
  label: string;
  value: number | string;
  change?: string;
  changePositive?: boolean;
  icon: React.ReactNode;
}

export function RiskFraudAnalysisPage({ user }: RiskFraudAnalysisPageProps) {
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'login_anomalies' | 'returns' | 'profile_changes'>('overview');

  // Risk metrics
  const [riskMetrics, setRiskMetrics] = useState<RiskMetric[]>([]);

  const formatDateTime = (iso: string | null) => {
    if (!iso) return 'Never';
    return new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  };

  useEffect(() => {
    loadAnalyticsData();
  }, []);

  const loadAnalyticsData = async () => {
    setLoading(true);
    setError(null);
    try {
      // Load last 30 days of audit logs for analysis
      const response = await listAuditLogs({
        page: 0,
        size: 200,
      });
      setAuditLogs(response.content);

      // Analyze for risk patterns
      const metrics = analyzeRiskMetrics(response.content);
      setRiskMetrics(metrics);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load risk analytics.');
    } finally {
      setLoading(false);
    }
  };

  const analyzeRiskMetrics = (logs: AuditLogEntry[]): RiskMetric[] => {
    const now = Date.now();
    const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
    const thirtyDaysAgo = now - 30 * 24 * 60 * 60 * 1000;

    const recentLogs = logs.filter(l => {
      const ts = new Date(l.createdAt).getTime();
      return ts > thirtyDaysAgo;
    });

    const loginCount7d = logs.filter(l =>
      l.action === 'USER_LOGIN' && new Date(l.createdAt).getTime() > sevenDaysAgo
    ).length;

    const loginCount30d = logs.filter(l =>
      l.action === 'USER_LOGIN' && new Date(l.createdAt).getTime() > thirtyDaysAgo
    ).length;

    const roleChanges = logs.filter(l => l.action === 'STAFF_ROLE_CHANGED');
    const profileEdits = logs.filter(l => l.action === 'STAFF_PROFILE_UPDATED');
    const inactiveAccounts = logs.filter(l =>
      l.newValues?.includes('"active":false') || l.newValues?.includes('"actives":false')
    );

    return [
      {
        label: 'Active Logins',
        value: loginCount30d,
        change: loginCount7d > 0 ? `-${Math.round((loginCount7d / loginCount30d - 1) * 100)}%` : 'New activity',
        changePositive: loginCount7d > 0,
        icon: <Users size={14} />,
      },
      {
        label: 'Role Changes',
        value: roleChanges.length,
        change: 'monitor closely',
        changePositive: roleChanges.length === 0,
        icon: <Shield size={14} />,
      },
      {
        label: 'Profile Edits',
        value: profileEdits.length,
        change: 'review required',
        changePositive: profileEdits.length === 0,
        icon: <AlertCircle size={14} />,
      },
      {
        label: 'Inactive Accounts',
        value: inactiveAccounts.length,
        change: 'deactivated',
        changePositive: false,
        icon: <UserMinus size={14} />,
      },
    ];
  };

  const getSeverityColor = (severity: 'low' | 'medium' | 'high') => {
    switch (severity) {
      case 'high': return '#dc2626';
      case 'medium': return '#d97706';
      case 'low': return '#2563eb';
      default: return '#6b7280';
    }
  };

  const getStatusColor = (severity: 'low' | 'medium' | 'high') => {
    switch (severity) {
      case 'high': return '#fef2f2';
      case 'medium': return '#fffbeb';
      case 'low': return '#eff6ff';
      default: return '#f1f5f9';
    }
  };

  if (loading) {
    return (
      <div className="dashboard-page">
        <div className="page-heading">
          <h1>Risk &amp; Fraud Analysis</h1>
        </div>
        <div className="panel" style={{ padding: 40, textAlign: 'center' }}>
          <Clock size={32} style={{ color: '#94a3b8', animation: 'spin 2s linear infinite' }} />
          <p style={{ marginTop: 12, color: '#647481' }}>Analyzing security patterns...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">SECURITY MONITORING & RISK ASSESSMENT</div>
          <h1>Risk &amp; Fraud Analysis</h1>
          <p className="page-subtitle">
            Monitor employee behavior, detect anomalies, and review security events.
          </p>
        </div>
      </div>

      {error && <div className="error-banner">{error}</div>}

      {/* Risk Metrics Grid */}
      <section className="kpi-grid" aria-label="Risk metrics">
        {riskMetrics.map((metric, idx) => (
          <article key={idx} className="kpi-card" style={{
            borderLeft: metric.changePositive ? '4px solid #10b981' : '4px solid #f59e0b'
          }}>
            <div className="kpi-topline">
              <span className="kpi-label">{metric.label}</span>
              <span className="kpi-icon">{metric.icon}</span>
            </div>
            <strong className="kpi-value">{metric.value}</strong>
            {metric.change && (
              <div className="kpi-meta">
                <span className={metric.changePositive ? "kpi-change kpi-change--up" : "kpi-change kpi-change--down"}>
                  {metric.change}
                </span>
              </div>
            )}
          </article>
        ))}
      </section>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 8, marginTop: 24, marginBottom: 16, flexWrap: 'wrap' }}>
        <button
          className={`button ${activeTab === 'overview' ? 'button--primary' : 'button--secondary'}`}
          onClick={() => setActiveTab('overview')}
        >
          <BarChart3 size={15} /> Overview
        </button>
        <button
          className={`button ${activeTab === 'login_anomalies' ? 'button--primary' : 'button--secondary'}`}
          onClick={() => setActiveTab('login_anomalies')}
        >
          <Calendar size={15} /> Login Activity
        </button>
        <button
          className={`button ${activeTab === 'returns' ? 'button--primary' : 'button--secondary'}`}
          onClick={() => setActiveTab('returns')}
        >
          <AlertCircle size={15} /> Returns Review
        </button>
        <button
          className={`button ${activeTab === 'profile_changes' ? 'button--primary' : 'button--secondary'}`}
          onClick={() => setActiveTab('profile_changes')}
        >
          <Shield size={15} /> Profile Changes
        </button>
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <section className="panel" style={{ padding: 20 }}>
          <h2 style={{ margin: '0 0 16px', fontSize: 18, fontWeight: 600 }}>Recent Security Activity</h2>

          {auditLogs.length === 0 ? (
            <p style={{ color: '#647481', textAlign: 'center', padding: 40 }}>
              No recent activity to display.
            </p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid #e2e8f0', textAlign: 'left', color: '#647482' }}>
                    <th style={{ padding: '12px 8px' }}>Timestamp</th>
                    <th style={{ padding: '12px 8px' }}>Actor</th>
                    <th style={{ padding: '12px 8px' }}>Action</th>
                    <th style={{ padding: '12px 8px' }}>Details</th>
                    <th style={{ padding: '12px 8px' }}>IP Address</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.slice(0, 20).map((log) => (
                    <tr key={log.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '12px 8px', fontSize: 12, color: '#647482' }}>
                        {formatDateTime(log.createdAt)}
                      </td>
                      <td style={{ padding: '12px 8px' }}>
                        <strong style={{ color: '#1e293b' }}>{log.actorName || 'System'}</strong>
                        {log.actorRole && (
                          <div style={{ fontSize: 11, color: '#647482' }}>{log.actorRole}</div>
                        )}
                      </td>
                      <td style={{ padding: '12px 8px' }}>
                        <span style={{
                          padding: '2px 8px',
                          borderRadius: 999,
                          background: '#eff6ff',
                          color: '#0c4a6e',
                          fontSize: 11,
                          fontWeight: 600
                        }}>
                          {log.action}
                        </span>
                      </td>
                      <td style={{ padding: '12px 8px', maxWidth: 300, wordBreak: 'break-word', color: '#334155' }}>
                        {log.newValues || log.oldValues || '—'}
                      </td>
                      <td style={{ padding: '12px 8px', fontSize: 12, color: '#647482' }}>
                        {log.ipAddress || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Login Activity Tab */}
      {activeTab === 'login_anomalies' && (
        <section className="panel" style={{ padding: 20 }}>
          <h2 style={{ margin: '0 0 16px', fontSize: 18, fontWeight: 600 }}>Employee Login Activity</h2>

          <div style={{ marginBottom: 16, color: '#647482', fontSize: 13 }}>
            <p>Showing the most recent login events from the audit log. Use the Users page for detailed employee status and last login times.</p>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #e2e8f0', textAlign: 'left', color: '#647482' }}>
                  <th style={{ padding: '12px 8px' }}>Timestamp</th>
                  <th style={{ padding: '12px 8px' }}>Employee</th>
                  <th style={{ padding: '12px 8px' }}>Role</th>
                  <th style={{ padding: '12px 8px' }}>Activity</th>
                  <th style={{ padding: '12px 8px' }}>IP Address</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.filter(log => log.action === 'USER_LOGIN').slice(0, 30).length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ padding: 20, textAlign: 'center', color: '#647482' }}>
                      No login events recorded in recent activity.
                    </td>
                  </tr>
                ) : (
                  auditLogs.filter(log => log.action === 'USER_LOGIN').slice(0, 30).map((log) => (
                    <tr key={log.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '12px 8px', fontSize: 12, color: '#647482' }}>
                        {formatDateTime(log.createdAt)}
                      </td>
                      <td style={{ padding: '12px 8px' }}>
                        <strong style={{ color: '#1e293b' }}>{log.actorName || log.actorEmail || 'Unknown'}</strong>
                      </td>
                      <td style={{ padding: '12px 8px' }}>
                        <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 6, background: '#f3f4f6', color: '#374151' }}>
                          {log.actorRole || '—'}
                        </span>
                      </td>
                      <td style={{ padding: '12px 8px' }}>
                        User authenticated via Firebase
                      </td>
                      <td style={{ padding: '12px 8px', fontSize: 12, color: '#647482' }}>
                        {log.ipAddress || '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Returns Review Tab */}
      {activeTab === 'returns' && (
        <section className="panel" style={{ padding: 20 }}>
          <h2 style={{ margin: '0 0 16px', fontSize: 18, fontWeight: 600 }}>Returns and Refund Monitoring</h2>

          <div style={{ marginBottom: 16, padding: 12, background: '#f0f7f3', borderRadius: 8, border: '1px solid #d5e9dc' }}>
            <p style={{ margin: 0, color: '#315b46', fontSize: 13 }}>
              <strong>Tip:</strong> High-value returns, multiple returns by the same customer, or returns just before closing
              may indicate fraud potential. Review refund transactions carefully.
            </p>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #e2e8f0', textAlign: 'left', color: '#647482' }}>
                  <th style={{ padding: '12px 8px' }}>Event</th>
                  <th style={{ padding: '12px 8px' }}>Employee</th>
                  <th style={{ padding: '12px 8px' }}>Timestamp</th>
                  <th style={{ padding: '12px 8px' }}>Details</th>
                  <th style={{ padding: '12px 8px' }}>Risk Flag</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.filter(log =>
                  log.action.includes('RETURN') || log.action.includes('REFUND')
                ).slice(0, 20).length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ padding: 20, textAlign: 'center', color: '#647482' }}>
                      No return or refund events in recent activity.
                    </td>
                  </tr>
                ) : (
                  auditLogs.filter(log =>
                    log.action.includes('RETURN') || log.action.includes('REFUND')
                  ).slice(0, 20).map((log) => (
                    <tr key={log.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '12px 8px' }}>
                        <span style={{
                          padding: '2px 8px',
                          borderRadius: 6,
                          background: '#fef3c7',
                          color: '#92400e',
                          fontSize: 11,
                          fontWeight: 600
                        }}>
                          {log.action}
                        </span>
                      </td>
                      <td style={{ padding: '12px 8px' }}>
                        <strong style={{ color: '#1e293b' }}>{log.actorName || 'System'}</strong>
                      </td>
                      <td style={{ padding: '12px 8px', fontSize: 12, color: '#647482' }}>
                        {formatDateTime(log.createdAt)}
                      </td>
                      <td style={{ padding: '12px 8px', maxWidth: 250, wordBreak: 'break-word', color: '#334155' }}>
                        {log.newValues || '—'}
                      </td>
                      <td style={{ padding: '12px 8px' }}>
                        <span style={{
                          padding: '2px 8px',
                          borderRadius: 6,
                          background: '#fef2f2',
                          color: '#b91c1c',
                          fontSize: 11
                        }}>
                          Requires review
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Profile Changes Tab */}
      {activeTab === 'profile_changes' && (
        <section className="panel" style={{ padding: 20 }}>
          <h2 style={{ margin: '0 0 16px', fontSize: 18, fontWeight: 600 }}>Profile Changes & Role Modifications</h2>

          <div style={{ marginBottom: 16, color: '#647482', fontSize: 13 }}>
            <p>All profile edits, role changes, and account status modifications are logged here for security review.</p>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #e2e8f0', textAlign: 'left', color: '#647482' }}>
                  <th style={{ padding: '12px 8px' }}>Timestamp</th>
                  <th style={{ padding: '12px 8px' }}>Editor</th>
                  <th style={{ padding: '12px 8px' }}>Action</th>
                  <th style={{ padding: '12px 8px' }}>Changes</th>
                  <th style={{ padding: '12px 8px' }}>IP Address</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.filter(log => [
                  'STAFF_ROLE_CHANGED',
                  'STAFF_PROFILE_UPDATED',
                  'STAFF_STATUS_CHANGED',
                  'STAFF_CREATED',
                  'STAFF_PASSWORD_RESET'
                ].includes(log.action)).slice(0, 30).length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ padding: 20, textAlign: 'center', color: '#647482' }}>
                      No profile modifications in recent history.
                    </td>
                  </tr>
                ) : (
                  auditLogs.filter(log => [
                    'STAFF_ROLE_CHANGED',
                    'STAFF_PROFILE_UPDATED',
                    'STAFF_STATUS_CHANGED',
                    'STAFF_CREATED',
                    'STAFF_PASSWORD_RESET'
                  ].includes(log.action)).slice(0, 30).map((log) => (
                    <tr key={log.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '12px 8px', fontSize: 12, color: '#647482' }}>
                        {formatDateTime(log.createdAt)}
                      </td>
                      <td style={{ padding: '12px 8px' }}>
                        <strong style={{ color: '#1e293b' }}>{log.actorName || 'System'}</strong>
                        {log.actorRole && (
                          <div style={{ fontSize: 11, color: '#647482' }}>via {log.actorRole}</div>
                        )}
                      </td>
                      <td style={{ padding: '12px 8px' }}>
                        <span style={{
                          padding: '2px 8px',
                          borderRadius: 6,
                          background: '#f1f5f9',
                          color: '#334155',
                          fontSize: 11,
                          fontWeight: 600
                        }}>
                          {log.action}
                        </span>
                      </td>
                      <td style={{ padding: '12px 8px', maxWidth: 250, wordBreak: 'break-word', color: '#334155' }}>
                        {log.oldValues && log.newValues ? (
                          <div>
                            <div><em>from:</em> {log.oldValues}</div>
                            <div><em>to:</em> {log.newValues}</div>
                          </div>
                        ) : (
                          log.newValues || '—'
                        )}
                      </td>
                      <td style={{ padding: '12px 8px', fontSize: 12, color: '#647482' }}>
                        {log.ipAddress || '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}