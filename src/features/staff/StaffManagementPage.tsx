import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Check, CheckCircle2, Copy, Edit3, History, KeyRound, Plus, RefreshCw,
  Search, Shield, ShieldCheck, UserCheck, UserMinus, UserPlus, Users, X,
} from 'lucide-react';
import { ROLE_LABELS } from '../../lib/rbac';
import {
  backendRequest,
  changeStaffRole,
  createStaffMember,
  getPermissionsMatrix,
  listAuditLogs,
  listStaff,
  resetStaffInvite,
  setStaffActive,
  updateStaffMember,
  type AppRole,
  type AuditLogEntry,
  type BackendUser,
  type CreateStaffPayload,
  type PermissionsMatrixResponse,
  type StaffMember,
  type UpdateStaffPayload,
} from '../../services/backendApi';

interface StaffManagementPageProps {
  currentUser: BackendUser;
}

type TabKey = 'employees' | 'salary' | 'audit' | 'matrix';

const ALL_ROLES: AppRole[] = ['ADMIN', 'MANAGER', 'CASHIER', 'INVENTORY_STAFF', 'ACCOUNTS'];
const ASSIGNABLE_ROLES: AppRole[] = ['MANAGER', 'CASHIER', 'INVENTORY_STAFF', 'ACCOUNTS'];

const ROLE_BADGE_STYLES: Record<AppRole, { bg: string; color: string }> = {
  ADMIN: { bg: '#ecfdf5', color: '#065f46' },
  MANAGER: { bg: '#eff6ff', color: '#1d4ed8' },
  CASHIER: { bg: '#fef3c7', color: '#92400e' },
  INVENTORY_STAFF: { bg: '#f3e8ff', color: '#6b21a8' },
  ACCOUNTS: { bg: '#f1f5f9', color: '#334155' },
};

const formatDateTime = (iso: string | null) => {
  if (!iso) return 'Never';
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso));
};

export function StaffManagementPage({ currentUser }: StaffManagementPageProps) {
  const isAdmin = currentUser.role === 'ADMIN';
  const [tab, setTab] = useState<TabKey>(() => isAdmin ? 'employees' : 'salary');
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<AppRole | ''>('');
  const [activeFilter, setActiveFilter] = useState<string>('');

  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<StaffMember | null>(null);
  const [roleTarget, setRoleTarget] = useState<StaffMember | null>(null);
  const [newRoleValue, setNewRoleValue] = useState<AppRole>('CASHIER');
  const [inviteModal, setInviteModal] = useState<{
    email: string;
    employeeCode: string;
    role: AppRole;
    link: string | null;
    temporaryPassword: string | null;
    message: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const salaryAllowed = currentUser.role === 'ADMIN' || currentUser.role === 'MANAGER';

  async function saveSalary(member: StaffMember) {
    if (!member.profileId || !salaryAllowed) return;
    const entered = window.prompt(`Monthly base salary for ${member.fullName}`, String(member.baseSalary ?? 25000));
    if (entered === null) return;
    const salary = Number(entered);
    if (!Number.isFinite(salary) || salary < 0) {
      setError('Enter a valid monthly salary amount.');
      return;
    }
    setBusy(true); setError(null); setNotice(null);
    try {
      await backendRequest(`/api/v1/staff/${encodeURIComponent(member.profileId)}/salary`, {
        method: 'PATCH',
        body: JSON.stringify({ baseSalary: salary }),
      });
      setNotice(`Monthly salary for ${member.fullName} was saved.`);
      await loadStaffList();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not update this salary.');
    } finally {
      setBusy(false);
    }
  }

  // Audit logs state
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditUserId, setAuditUserId] = useState<string>('');
  const [auditActionFilter, setAuditActionFilter] = useState<string>('');
  const [auditPage, setAuditPage] = useState(0);
  const [auditTotalPages, setAuditTotalPages] = useState(0);

  // Permissions matrix state
  const [matrix, setMatrix] = useState<PermissionsMatrixResponse | null>(null);
  const [matrixLoading, setMatrixLoading] = useState(false);

  const loadStaffList = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await listStaff({
        search: search.trim() || undefined,
        role: roleFilter || undefined,
        active: activeFilter || undefined,
      });
      setStaff(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load staff directory.');
    } finally {
      setLoading(false);
    }
  };

  const loadAudit = async (page = auditPage, userIdOverride = auditUserId) => {
    setAuditLoading(true);
    try {
      const res = await listAuditLogs({
        userId: userIdOverride || undefined,
        action: auditActionFilter.trim() || undefined,
        page,
        size: 25,
      });
      setAuditLogs(res.content);
      setAuditTotalPages(res.totalPages);
      setAuditPage(res.number);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load audit logs.');
    } finally {
      setAuditLoading(false);
    }
  };

  const loadMatrix = async () => {
    if (matrix) return;
    setMatrixLoading(true);
    try {
      const res = await getPermissionsMatrix();
      setMatrix(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load permissions matrix.');
    } finally {
      setMatrixLoading(false);
    }
  };

  useEffect(() => {
    void loadStaffList();
  }, [roleFilter, activeFilter]);

  useEffect(() => {
    if (tab === 'audit') {
      void loadAudit(0, auditUserId);
    } else if (tab === 'matrix') {
      void loadMatrix();
    }
  }, [tab]);

  const counts = useMemo(() => {
    const loginAccounts = staff.filter((s) => Boolean(s.userId) && s.role !== 'ADMIN').length;
    const active = staff.filter((s) => s.active).length;
    const inactive = staff.length - active;
    const admins = staff.filter((s) => s.role === 'ADMIN').length;
    return { total: staff.length, loginAccounts, active, inactive, admins };
  }, [staff]);

  async function handleToggleActive(member: StaffMember) {
    if (!member.userId) return;
    if (member.userId === currentUser.id) {
      setError('You cannot deactivate your own administrator account.');
      return;
    }
    const nextActive = !member.active;
    const verb = nextActive ? 'activate' : 'deactivate';
    if (!window.confirm(`Are you sure you want to ${verb} ${member.fullName} (${member.email || member.employeeCode})?`)) {
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await setStaffActive(member.userId, nextActive);
      setNotice(`${member.fullName} has been ${nextActive ? 'activated' : 'deactivated'}.`);
      await loadStaffList();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Could not ${verb} employee.`);
    } finally {
      setBusy(false);
    }
  }

  async function handleRoleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!roleTarget || !roleTarget.userId) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await changeStaffRole(roleTarget.userId, newRoleValue);
      setNotice(`Updated ${roleTarget.fullName}'s role to ${ROLE_LABELS[newRoleValue]}.`);
      setRoleTarget(null);
      await loadStaffList();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update role.');
    } finally {
      setBusy(false);
    }
  }

  async function handleResetInvite(member: StaffMember) {
    if (!member.userId || !member.role) return;
    setBusy(true);
    setError(null);
    try {
      const res = await resetStaffInvite(member.userId);
      setInviteModal({
        email: res.email,
        employeeCode: member.employeeCode ?? 'Generated',
        role: member.role,
        link: res.resetLink,
        temporaryPassword: null,
        message: res.message,
      });
      setCopied(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate invite/reset link.');
    } finally {
      setBusy(false);
    }
  }

  function handleCopyLink(link: string) {
    void navigator.clipboard.writeText(link).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  }

  function handleCopyCredentials() {
    if (!inviteModal) return;
    const credentials = [
      `Employee ID: ${inviteModal.employeeCode}`,
      `Login email: ${inviteModal.email}`,
      inviteModal.temporaryPassword ? `Temporary password: ${inviteModal.temporaryPassword}` : null,
      `Role: ${ROLE_LABELS[inviteModal.role]}`,
    ].filter(Boolean).join('\n');
    void navigator.clipboard.writeText(credentials).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  }

  return (
    <div className="dashboard-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">ADMINISTRATION & SECURITY</div>
          <h1>{isAdmin ? 'User Management' : 'Staff Salary Management'}</h1>
          <p className="page-subtitle">
            {isAdmin
              ? 'Create individual employee logins, assign workspace access, manage account status and review security activity.'
              : 'View and update monthly staff salaries. Salary information is restricted to Admin and Manager roles.'}
          </p>
        </div>
        <div className="heading-actions">
          <button className="button button--secondary" onClick={() => void loadStaffList()} disabled={loading}>
            <RefreshCw size={15} /> Refresh
          </button>
          {isAdmin && <button className="button button--primary" onClick={() => setCreateOpen(true)}>
            <UserPlus size={16} /> Add Employee
          </button>}
        </div>
      </div>

      {isAdmin && <section className="kpi-grid" aria-label="Staff summary">
        <article className="kpi-card">
          <div className="kpi-topline"><span className="kpi-label">Total Staff</span><span className="kpi-icon"><Users size={16} /></span></div>
          <strong className="kpi-value">{counts.total}</strong>
          <div className="kpi-meta"><span>Provisioned employee accounts</span></div>
        </article>
        <article className="kpi-card">
          <div className="kpi-topline"><span className="kpi-label">Active Accounts</span><span className="kpi-icon"><UserCheck size={16} /></span></div>
          <strong className="kpi-value">{counts.active}</strong>
          <div className="kpi-meta"><span className="kpi-change kpi-change--up">Authorized</span><span>Can sign in & access API</span></div>
        </article>
        <article className="kpi-card">
          <div className="kpi-topline"><span className="kpi-label">Deactivated</span><span className="kpi-icon"><UserMinus size={16} /></span></div>
          <strong className="kpi-value">{counts.inactive}</strong>
          <div className="kpi-meta"><span>Blocked from Firebase & API</span></div>
        </article>
        <article className="kpi-card">
          <div className="kpi-topline"><span className="kpi-label">Administrators</span><span className="kpi-icon"><ShieldCheck size={16} /></span></div>
          <strong className="kpi-value">{counts.admins}</strong>
          <div className="kpi-meta"><span>Existing administrator accounts</span></div>
        </article>
      </section>}

      {error && <div className="error-banner" style={{ marginTop: 16 }}>{error}</div>}
      {notice && (
        <div
          style={{
            marginTop: 16, padding: '12px 16px', borderRadius: 10, background: '#ecfdf5',
            border: '1px solid #a7f3d0', color: '#065f46', fontSize: 13, display: 'flex', alignItems: 'center', gap: 8,
          }}
        >
          <CheckCircle2 size={16} /> <span>{notice}</span>
        </div>
      )}

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 8, marginTop: 20, marginBottom: 16, flexWrap: 'wrap' }}>
        {isAdmin && <button
          className={`button ${tab === 'employees' ? 'button--primary' : 'button--secondary'}`}
          onClick={() => setTab('employees')}
        >
          <Users size={15} /> Employees
        </button>}
        {salaryAllowed && <button
          className={`button ${tab === 'salary' ? 'button--primary' : 'button--secondary'}`}
          onClick={() => setTab('salary')}
        >
          <span aria-hidden="true">₹</span> Salary Management
        </button>}
        {isAdmin && <button
          className={`button ${tab === 'audit' ? 'button--primary' : 'button--secondary'}`}
          onClick={() => setTab('audit')}
        >
          <History size={15} /> Activity & Audit History
        </button>}
        {isAdmin && <button
          className={`button ${tab === 'matrix' ? 'button--primary' : 'button--secondary'}`}
          onClick={() => setTab('matrix')}
        >
          <Shield size={15} /> Permissions Matrix
        </button>}
      </div>

      {isAdmin && tab === 'employees' && (
        <section className="panel" style={{ padding: 20 }}>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16, alignItems: 'center' }}>
            <label className="global-search" style={{ flex: '1 1 240px', maxWidth: 360 }}>
              <Search size={15} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') void loadStaffList(); }}
                placeholder="Search name, email, Employee ID..."
              />
            </label>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as AppRole | '')}
              style={{ height: 36, borderRadius: 8, border: '1px solid #e8eeea', padding: '0 10px', fontSize: 12, background: '#fff' }}
            >
              <option value="">All roles</option>
              {ALL_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
            </select>
            <select
              value={activeFilter}
              onChange={(e) => setActiveFilter(e.target.value)}
              style={{ height: 36, borderRadius: 8, border: '1px solid #e8eeea', padding: '0 10px', fontSize: 12, background: '#fff' }}
            >
              <option value="">All statuses</option>
              <option value="true">Active only</option>
              <option value="false">Deactivated only</option>
            </select>
            <button className="button button--secondary" onClick={() => void loadStaffList()}>
              Apply
            </button>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #e8eeea', textAlign: 'left', color: '#7b8982', fontSize: 11, textTransform: 'uppercase' }}>
                  <th style={{ padding: '10px 8px' }}>Employee ID</th>
                  <th style={{ padding: '10px 8px' }}>Employee</th>
                  <th style={{ padding: '10px 8px' }}>Designation & Phone</th>
                  <th style={{ padding: '10px 8px' }}>Role</th>
                  <th style={{ padding: '10px 8px' }}>Status</th>
                  <th style={{ padding: '10px 8px' }}>Last Login</th>
                  <th style={{ padding: '10px 8px', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={7} style={{ padding: 24, textAlign: 'center', color: '#7b8982' }}>Loading staff directory…</td></tr>
                ) : staff.length === 0 ? (
                  <tr><td colSpan={7} style={{ padding: 24, textAlign: 'center', color: '#7b8982' }}>No employees match your filter.</td></tr>
                ) : staff.map((member) => {
                  const hasLogin = Boolean(member.userId && member.role);
                  const badge = member.role ? ROLE_BADGE_STYLES[member.role] : { bg: '#f1f5f9', color: '#475569' };
                  const isSelf = member.userId === currentUser.id;
                  const rowKey = member.userId ?? member.profileId ?? member.employeeCode ?? member.fullName;
                  return (
                    <tr key={rowKey} style={{ borderBottom: '1px solid #f1f5f2' }}>
                      <td style={{ padding: '12px 8px', fontWeight: 700, color: '#17251f' }}>
                        {member.employeeCode || '—'}
                      </td>
                      <td style={{ padding: '12px 8px' }}>
                        <div style={{ fontWeight: 650, color: '#17251f' }}>
                          {member.fullName} {isSelf && <span style={{ fontSize: 10, color: '#19765d', marginLeft: 4 }}>(You)</span>}
                        </div>
                        <div style={{ fontSize: 11.5, color: '#7b8982' }}>{member.email || 'No login email (profile only)'}</div>
                      </td>
                      <td style={{ padding: '12px 8px' }}>
                        <div style={{ color: '#26382f' }}>{member.designation || '—'}</div>
                        <div style={{ fontSize: 11.5, color: '#7b8982' }}>{member.phone || 'No phone'}</div>
                      </td>
                      <td style={{ padding: '12px 8px' }}>
                        <span style={{
                          display: 'inline-block', padding: '3px 9px', borderRadius: 999,
                          fontSize: 11, fontWeight: 700, background: badge.bg, color: badge.color,
                        }}>
                          {member.role ? ROLE_LABELS[member.role] : 'No Login'}
                        </span>
                      </td>
                      <td style={{ padding: '12px 8px' }}>
                        <span style={{
                          display: 'inline-block', padding: '3px 9px', borderRadius: 999,
                          fontSize: 11, fontWeight: 700,
                          background: member.active ? '#ecfdf5' : '#fef2f2',
                          color: member.active ? '#065f46' : '#b91c1c',
                        }}>
                          {member.active ? (hasLogin ? 'Active' : 'Active (Profile)') : 'Deactivated'}
                        </span>
                      </td>
                      <td style={{ padding: '12px 8px', fontSize: 12, color: '#6b7b73' }}>
                        {hasLogin ? formatDateTime(member.lastLoginAt) : '—'}
                      </td>
                      <td style={{ padding: '12px 8px', textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                          {hasLogin && member.userId ? (
                            <>
                              <button
                                className="button button--secondary"
                                style={{ padding: '5px 9px', fontSize: 11.5 }}
                                onClick={() => setEditTarget(member)}
                                title="Edit employee info"
                              >
                                <Edit3 size={13} /> Edit
                              </button>
                              <button
                                className="button button--secondary"
                                style={{ padding: '5px 9px', fontSize: 11.5 }}
                                disabled={isSelf || member.role === 'ADMIN'}
                                onClick={() => { setRoleTarget(member); setNewRoleValue(!member.role || member.role === 'ADMIN' ? 'MANAGER' : member.role); }}
                                title={isSelf ? 'You cannot change your own role' : member.role === 'ADMIN' ? 'Administrator roles are managed through the secure bootstrap process' : 'Change role'}
                              >
                                <Shield size={13} /> Role
                              </button>
                              <button
                                className="button button--secondary"
                                style={{ padding: '5px 9px', fontSize: 11.5 }}
                                disabled={busy}
                                onClick={() => void handleResetInvite(member)}
                                title="Generate password setup / reset link"
                              >
                                <KeyRound size={13} /> Invite/Reset
                              </button>
                              <button
                                className="button button--secondary"
                                style={{
                                  padding: '5px 9px', fontSize: 11.5,
                                  color: member.active ? '#b91c1c' : '#065f46',
                                }}
                                disabled={isSelf || busy}
                                onClick={() => void handleToggleActive(member)}
                              >
                                {member.active ? 'Deactivate' : 'Activate'}
                              </button>
                              <button
                                className="button button--secondary"
                                style={{ padding: '5px 9px', fontSize: 11.5 }}
                                onClick={() => {
                                  const uid = member.userId!;
                                  setAuditUserId(uid);
                                  setTab('audit');
                                  void loadAudit(0, uid);
                                }}
                                title="View employee audit history"
                              >
                                <History size={13} /> Activity
                              </button>
                            </>
                          ) : (
                            <span style={{ fontSize: 11.5, color: '#64748b', padding: '5px 8px' }}>
                              Profile only · Login disabled
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'salary' && salaryAllowed && (
        <section className="panel" style={{ padding: 20 }}>
          <div style={{ marginBottom: 16 }}>
            <h2 style={{ margin: 0, color: '#17251f' }}>Salary Management</h2>
            <p style={{ margin: '6px 0 0', color: '#718078' }}>Monthly base salaries are private to administrators and managers. Payroll periods copy these amounts into draft records.</p>
            <p role="note" style={{ margin: '12px 0 0', padding: '10px 12px', borderRadius: 9, background: '#fff9df', color: '#75632b', fontSize: 12 }}>
              Demo example: ₹25,000 per month. This sample is not saved; set each employee's verified salary explicitly.
            </p>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead><tr style={{ borderBottom: '1px solid #e8eeea', textAlign: 'left', color: '#7b8982', fontSize: 11, textTransform: 'uppercase' }}>
                <th style={{ padding: '10px 8px' }}>Employee ID</th><th style={{ padding: '10px 8px' }}>Employee</th><th style={{ padding: '10px 8px' }}>Designation</th><th style={{ padding: '10px 8px' }}>Monthly base salary</th><th style={{ padding: '10px 8px' }}>Status</th><th style={{ padding: '10px 8px', textAlign: 'right' }}>Action</th>
              </tr></thead>
              <tbody>{staff.filter((member) => member.profileId).map((member) => <tr key={member.profileId} style={{ borderBottom: '1px solid #f1f5f2' }}>
                <td style={{ padding: '12px 8px', fontWeight: 700 }}>{member.employeeCode ?? '—'}</td>
                <td style={{ padding: '12px 8px' }}>{member.fullName}</td>
                <td style={{ padding: '12px 8px' }}>{member.designation ?? '—'}</td>
                <td style={{ padding: '12px 8px', fontWeight: 700 }}>{member.baseSalary == null ? 'Not set' : `₹${Number(member.baseSalary).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`}</td>
                <td style={{ padding: '12px 8px' }}>{member.employmentStatus.replace('_', ' ')}</td>
                <td style={{ padding: '12px 8px', textAlign: 'right' }}><button className="button button--secondary" style={{ padding: '5px 9px', fontSize: 11.5 }} disabled={busy} onClick={() => void saveSalary(member)}><Edit3 size={13} /> {member.baseSalary == null ? 'Set salary' : 'Edit salary'}</button></td>
              </tr>)}
              {!staff.some((member) => member.profileId) && <tr><td colSpan={6} style={{ padding: 24, textAlign: 'center', color: '#7b8982' }}>No staff profiles are available.</td></tr>}</tbody>
            </table>
          </div>
        </section>
      )}

      {isAdmin && tab === 'audit' && (
        <section className="panel" style={{ padding: 20 }}>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16, alignItems: 'center' }}>
            <select
              value={auditUserId}
              onChange={(e) => { setAuditUserId(e.target.value); void loadAudit(0, e.target.value); }}
              style={{ height: 36, borderRadius: 8, border: '1px solid #e8eeea', padding: '0 10px', fontSize: 12, background: '#fff' }}
            >
              <option value="">All employees</option>
              {staff.filter((s) => Boolean(s.userId)).map((s) => (
                <option key={s.userId!} value={s.userId!}>{s.fullName} ({s.employeeCode || s.email})</option>
              ))}
            </select>
            <input
              value={auditActionFilter}
              onChange={(e) => setAuditActionFilter(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') void loadAudit(0, auditUserId); }}
              placeholder="Filter action (e.g. STAFF_ROLE_CHANGED, USER_LOGIN)"
              style={{ height: 36, borderRadius: 8, border: '1px solid #e8eeea', padding: '0 12px', fontSize: 12, minWidth: 260 }}
            />
            <button className="button button--secondary" onClick={() => void loadAudit(0, auditUserId)}>
              Filter
            </button>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #e8eeea', textAlign: 'left', color: '#7b8982', fontSize: 11, textTransform: 'uppercase' }}>
                  <th style={{ padding: '10px 8px' }}>Timestamp</th>
                  <th style={{ padding: '10px 8px' }}>Actor</th>
                  <th style={{ padding: '10px 8px' }}>Action</th>
                  <th style={{ padding: '10px 8px' }}>Entity</th>
                  <th style={{ padding: '10px 8px' }}>Details</th>
                  <th style={{ padding: '10px 8px' }}>IP</th>
                </tr>
              </thead>
              <tbody>
                {auditLoading ? (
                  <tr><td colSpan={6} style={{ padding: 24, textAlign: 'center', color: '#7b8982' }}>Loading audit logs…</td></tr>
                ) : auditLogs.length === 0 ? (
                  <tr><td colSpan={6} style={{ padding: 24, textAlign: 'center', color: '#7b8982' }}>No audit records found.</td></tr>
                ) : auditLogs.map((entry) => (
                  <tr key={entry.id} style={{ borderBottom: '1px solid #f1f5f2' }}>
                    <td style={{ padding: '10px 8px', whiteSpace: 'nowrap', color: '#6b7b73' }}>{formatDateTime(entry.createdAt)}</td>
                    <td style={{ padding: '10px 8px' }}>
                      <strong style={{ color: '#17251f' }}>{entry.actorName || 'System'}</strong>
                      <div style={{ fontSize: 11, color: '#7b8982' }}>{entry.actorEmail || ''} {entry.actorRole ? `· ${entry.actorRole}` : ''}</div>
                    </td>
                    <td style={{ padding: '10px 8px' }}>
                      <span style={{ padding: '2px 8px', borderRadius: 6, background: '#f1f5f2', fontWeight: 700, fontSize: 11 }}>
                        {entry.action}
                      </span>
                    </td>
                    <td style={{ padding: '10px 8px', color: '#26382f' }}>{entry.entityType}</td>
                    <td style={{ padding: '10px 8px', maxWidth: 340, wordBreak: 'break-word', fontSize: 11.5, color: '#4b5a52' }}>
                      {entry.oldValues && <div><strong>Old:</strong> {entry.oldValues}</div>}
                      {entry.newValues && <div><strong>New:</strong> {entry.newValues}</div>}
                    </td>
                    <td style={{ padding: '10px 8px', fontSize: 11.5, color: '#7b8982' }}>{entry.ipAddress || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {auditTotalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
              <button className="button button--secondary" disabled={auditPage <= 0} onClick={() => void loadAudit(auditPage - 1, auditUserId)}>Previous</button>
              <span style={{ alignSelf: 'center', fontSize: 12, color: '#6b7b73' }}>Page {auditPage + 1} of {auditTotalPages}</span>
              <button className="button button--secondary" disabled={auditPage + 1 >= auditTotalPages} onClick={() => void loadAudit(auditPage + 1, auditUserId)}>Next</button>
            </div>
          )}
        </section>
      )}

      {isAdmin && tab === 'matrix' && (
        <section className="panel" style={{ padding: 20 }}>
          <h2 style={{ margin: '0 0 6px', fontSize: 16, fontWeight: 700, color: '#1b2d24' }}>Role Permissions Matrix</h2>
          <p style={{ margin: '0 0 16px', fontSize: 12, color: '#7b8982' }}>
            Server-enforced permissions mapped to each MarketFlow role.
          </p>
          {matrixLoading || !matrix ? (
            <p style={{ color: '#7b8982', fontSize: 13 }}>Loading permissions matrix…</p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid #e8eeea', textAlign: 'left', color: '#7b8982', fontSize: 11 }}>
                    <th style={{ padding: '10px 8px' }}>Permission</th>
                    {ALL_ROLES.map((r) => (
                      <th key={r} style={{ padding: '10px 8px', textAlign: 'center' }}>{ROLE_LABELS[r]}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {matrix.permissions.map((perm) => (
                    <tr key={perm.key} style={{ borderBottom: '1px solid #f1f5f2' }}>
                      <td style={{ padding: '9px 8px' }}>
                        <strong style={{ color: '#17251f', fontSize: 12 }}>{perm.key}</strong>
                        <div style={{ fontSize: 11, color: '#7b8982' }}>{perm.description}</div>
                      </td>
                      {ALL_ROLES.map((r) => {
                        const allowed = matrix.roleMatrix[r]?.includes(perm.key);
                        return (
                          <td key={r} style={{ padding: '9px 8px', textAlign: 'center' }}>
                            {allowed ? (
                              <span style={{ display: 'inline-grid', placeItems: 'center', width: 22, height: 22, borderRadius: 6, background: '#ecfdf5', color: '#065f46' }}>
                                <Check size={14} />
                              </span>
                            ) : (
                              <span style={{ color: '#cbd5e1' }}>—</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {createOpen && (
        <CreateStaffModal
          onClose={() => setCreateOpen(false)}
          onCreated={async (res) => {
            setCreateOpen(false);
            setNotice(`Employee ${res.member.fullName} created (${res.firebaseStatus}).`);
            if (res.inviteLink && res.member.email && res.member.role) {
              setInviteModal({
                email: res.member.email,
                employeeCode: res.member.employeeCode ?? 'Generated',
                role: res.member.role,
                link: res.inviteLink,
                temporaryPassword: res.temporaryPassword,
                message: 'This temporary credential is shown once. Share it only through a private channel.',
              });
              setCopied(false);
            }
            await loadStaffList();
          }}
        />
      )}

      {editTarget && (
        <EditStaffModal
          member={editTarget}
          onClose={() => setEditTarget(null)}
          onSaved={async (updated) => {
            setEditTarget(null);
            setNotice(`Updated ${updated.fullName}'s profile.`);
            await loadStaffList();
          }}
        />
      )}

      {roleTarget && (
        <div className="catalog-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setRoleTarget(null); }}>
          <section className="catalog-history-modal" role="dialog" aria-modal="true" style={{ maxWidth: 460 }}>
            <div className="catalog-modal-head">
              <div>
                <span className="catalog-eyebrow">ROLE ASSIGNMENT</span>
                <h2>Change Employee Role</h2>
                <p>{roleTarget.fullName} · {roleTarget.email}</p>
              </div>
              <button className="catalog-icon-button" onClick={() => setRoleTarget(null)} aria-label="Close"><X size={18} /></button>
            </div>
            <form onSubmit={handleRoleSubmit} style={{ padding: 20, display: 'grid', gap: 14 }}>
              <label style={{ display: 'grid', gap: 6, fontSize: 12.5, fontWeight: 600 }}>
                Assigned Role
                <select
                  value={newRoleValue}
                  onChange={(e) => setNewRoleValue(e.target.value as AppRole)}
                  style={{ height: 40, borderRadius: 8, border: '1px solid #d5dfd9', padding: '0 10px' }}
                >
                  {ASSIGNABLE_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]} ({r})</option>)}
                </select>
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="button button--secondary" onClick={() => setRoleTarget(null)}>Cancel</button>
                <button type="submit" className="button button--primary" disabled={busy}>{busy ? 'Saving…' : 'Update Role'}</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {inviteModal && (
        <div className="catalog-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setInviteModal(null); }}>
          <section className="catalog-history-modal" role="dialog" aria-modal="true" style={{ maxWidth: 540 }}>
            <div className="catalog-modal-head">
              <div>
                <span className="catalog-eyebrow">SECURE ONBOARDING</span>
                <h2>Employee Account Created</h2>
                <p>{inviteModal.email}</p>
              </div>
              <button className="catalog-icon-button" onClick={() => setInviteModal(null)} aria-label="Close"><X size={18} /></button>
            </div>
            <div style={{ padding: 20, display: 'grid', gap: 12 }}>
              <p style={{ margin: 0, fontSize: 13, color: '#36483f' }}>{inviteModal.message}</p>
              <p style={{ margin: 0, fontSize: 12, color: '#8a4b12' }}>The temporary password is shown once. The employee must change it before accessing ERP modules.</p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div style={{ padding: 10, borderRadius: 8, background: '#f7f9f7', border: '1px solid #e8eeea' }}><small>Employee ID</small><strong style={{ display: 'block' }}>{inviteModal.employeeCode}</strong></div>
                <div style={{ padding: 10, borderRadius: 8, background: '#f7f9f7', border: '1px solid #e8eeea' }}><small>Role</small><strong style={{ display: 'block' }}>{ROLE_LABELS[inviteModal.role]}</strong></div>
              </div>
              <div style={{ padding: 10, borderRadius: 8, background: '#f7f9f7', border: '1px solid #e8eeea', fontSize: 12 }}>
                <span style={{ display: 'block', color: '#65736b', marginBottom: 4 }}>Login email</span><strong>{inviteModal.email}</strong>
              </div>
              {inviteModal.temporaryPassword && (
                <div style={{ padding: 10, borderRadius: 8, background: '#fff7ed', border: '1px solid #fed7aa', fontSize: 13, fontFamily: 'monospace' }}>
                  <span style={{ display: 'block', color: '#9a3412', fontFamily: 'inherit', marginBottom: 4 }}>Temporary password</span>
                  <strong>{inviteModal.temporaryPassword}</strong>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button className="button button--secondary" onClick={handleCopyCredentials}>
                  <Copy size={14} /> {copied ? 'Copied!' : 'Copy Credentials'}
                </button>
                <button className="button button--primary" onClick={() => setInviteModal(null)}>Done</button>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function CreateStaffModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (res: { member: StaffMember; inviteLink: string | null; temporaryPassword: string | null; firebaseStatus: string }) => Promise<void>;
}) {
  const [form, setForm] = useState<CreateStaffPayload>({
    fullName: '',
    email: '',
    phone: '',
    designation: '',
    role: 'CASHIER',
    employmentType: 'FULL_TIME',
    joiningDate: new Date().toISOString().slice(0, 10),
    baseSalary: 0,
    notes: '',
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const payload: CreateStaffPayload = { ...form };
      const res = await createStaffMember(payload);
      await onCreated(res);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Could not create employee.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="catalog-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="catalog-history-modal" role="dialog" aria-modal="true" style={{ maxWidth: 620 }}>
        <div className="catalog-modal-head">
          <div>
            <span className="catalog-eyebrow">NEW TEAM MEMBER</span>
            <h2>Add Employee</h2>
            <p>Creates a brand-new Firebase login with its own UID, then links the account to Neon PostgreSQL. The employee sets their own password using a private setup link.</p>
          </div>
          <button className="catalog-icon-button" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit} style={{ padding: 20, display: 'grid', gap: 14 }}>
          {err && <div className="error-banner">{err}</div>}
          <div className="catalog-form-grid">
            <label>
              Employee ID
              <input disabled value={`Auto-generated from role (${form.role === 'MANAGER' ? 'MGR' : form.role === 'CASHIER' ? 'CSR' : form.role === 'INVENTORY_STAFF' ? 'STF' : 'ACC'}-001+)`} />
            </label>
            <label>Full Name *<input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} placeholder="Asha Nair" /></label>
            <label>Work Email *<input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="asha@marketflow.com" /></label>
            <label>Phone<input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91 98765 43210" /></label>
            <label>Designation<input value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} placeholder="Senior Cashier" /></label>
            <label>
              Assigned Role *
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as AppRole })}>
                {ASSIGNABLE_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
              </select>
            </label>
            <label>
              Employment Type
              <select value={form.employmentType} onChange={(e) => setForm({ ...form, employmentType: e.target.value })}>
                <option value="FULL_TIME">Full Time</option>
                <option value="PART_TIME">Part Time</option>
                <option value="TEMPORARY">Temporary</option>
                <option value="CONTRACT">Contract</option>
              </select>
            </label>
            <label>Joining Date<input type="date" value={form.joiningDate} onChange={(e) => setForm({ ...form, joiningDate: e.target.value })} /></label>
          </div>
          <div style={{ padding: '10px 12px', borderRadius: 8, background: '#f0f7f3', border: '1px solid #d5e9dc', color: '#315b46', fontSize: 12 }}>
            A separate Firebase account and one-time password setup link are created automatically. No shared or administrator-selected password is used.
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="button button--secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="button button--primary" disabled={busy}><Plus size={15} /> {busy ? 'Provisioning…' : 'Create Employee'}</button>
          </div>
        </form>
      </section>
    </div>
  );
}

function EditStaffModal({
  member,
  onClose,
  onSaved,
}: {
  member: StaffMember;
  onClose: () => void;
  onSaved: (updated: StaffMember) => Promise<void>;
}) {
  const [form, setForm] = useState<UpdateStaffPayload>({
    employeeCode: member.employeeCode ?? '',
    fullName: member.fullName,
    phone: member.phone ?? '',
    designation: member.designation ?? '',
    employmentType: member.employmentType,
    employmentStatus: member.employmentStatus,
    joiningDate: member.joiningDate ?? '',
    relievingDate: member.relievingDate ?? '',
    baseSalary: member.baseSalary ?? 0,
    notes: member.notes ?? '',
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const updated = await updateStaffMember(member.userId!, {
        ...form,
        joiningDate: form.joiningDate || undefined,
        relievingDate: form.relievingDate || undefined,
      });
      await onSaved(updated);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Could not update employee.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="catalog-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="catalog-history-modal" role="dialog" aria-modal="true" style={{ maxWidth: 620 }}>
        <div className="catalog-modal-head">
          <div>
            <span className="catalog-eyebrow">EDIT PROFILE</span>
            <h2>{member.fullName}</h2>
            <p>{member.email || 'No login'} · {member.role ? ROLE_LABELS[member.role] : 'Profile Only'}</p>
          </div>
          <button className="catalog-icon-button" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit} style={{ padding: 20, display: 'grid', gap: 14 }}>
          {err && <div className="error-banner">{err}</div>}
          <div className="catalog-form-grid">
            <label>Employee ID *<input required value={form.employeeCode} onChange={(e) => setForm({ ...form, employeeCode: e.target.value })} /></label>
            <label>Full Name *<input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></label>
            <label>Phone<input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
            <label>Designation<input value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} /></label>
            <label>
              Employment Type
              <select value={form.employmentType} onChange={(e) => setForm({ ...form, employmentType: e.target.value })}>
                <option value="FULL_TIME">Full Time</option>
                <option value="PART_TIME">Part Time</option>
                <option value="TEMPORARY">Temporary</option>
                <option value="CONTRACT">Contract</option>
              </select>
            </label>
            <label>
              Employment Status
              <select value={form.employmentStatus} onChange={(e) => setForm({ ...form, employmentStatus: e.target.value })}>
                <option value="ACTIVE">Active</option>
                <option value="ON_LEAVE">On Leave</option>
                <option value="RESIGNED">Resigned</option>
                <option value="TERMINATED">Terminated</option>
              </select>
            </label>
            <label>Joining Date<input type="date" value={form.joiningDate} onChange={(e) => setForm({ ...form, joiningDate: e.target.value })} /></label>
            <label>Relieving Date<input type="date" value={form.relievingDate} onChange={(e) => setForm({ ...form, relievingDate: e.target.value })} /></label>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="button button--secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="button button--primary" disabled={busy}>{busy ? 'Saving…' : 'Save Changes'}</button>
          </div>
        </form>
      </section>
    </div>
  );
}
