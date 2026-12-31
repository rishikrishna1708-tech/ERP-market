import { useEffect, useState } from 'react';
import { backendRequest, listStaff, type StaffMember } from '../../services/backendApi';

interface Row { [key: string]: unknown }
interface Props { permissions: string[] }
const rows = (value: unknown): Row[] => Array.isArray(value) ? value as Row[] : [];
const today = () => new Date().toISOString().slice(0, 10);
const money = (value: unknown) => `₹${Number(value ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const can = (permissions: string[], permission: string) => permissions.includes(permission);

export function StaffOperationsPage({ permissions }: Props) {
  const canAttendance = can(permissions, 'STAFF_ATTENDANCE_MANAGE');
  const canPayroll = can(permissions, 'PAYROLL_MANAGE');
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [attendance, setAttendance] = useState<Row[]>([]);
  const [payroll, setPayroll] = useState<{ periods: Row[]; records: Row[] }>({ periods: [], records: [] });
  const [accounts, setAccounts] = useState<Row[]>([]);
  const [selectedPeriod, setSelectedPeriod] = useState('');
  const [selectedAccount, setSelectedAccount] = useState('');
  const [date, setDate] = useState(today());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function load() {
    setLoading(true); setError('');
    try {
      const tasks: Promise<unknown>[] = [listStaff()];
      if (canAttendance) tasks.push(backendRequest(`/api/v1/staff/attendance?from=${date}&to=${date}`));
      if (canPayroll) tasks.push(backendRequest('/api/v1/staff/payroll'), backendRequest('/api/v1/accounts'));
      const result = await Promise.all(tasks);
      setStaff(result[0] as StaffMember[]);
      let index = 1;
      if (canAttendance) { setAttendance(rows(result[index])); index += 1; }
      if (canPayroll) {
        const p = (result[index] ?? {}) as { periods?: unknown; records?: unknown }; index += 1;
        const periodRows = rows(p.periods); setPayroll({ periods: periodRows, records: rows(p.records) });
        if (!selectedPeriod && periodRows.length) setSelectedPeriod(String(periodRows[0].id));
        const accountRows = rows(result[index]).filter((row) => row.active !== false); setAccounts(accountRows);
        if (!selectedAccount && accountRows.length) setSelectedAccount(String(accountRows[0].id));
      }
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not load staff operations.'); }
    finally { setLoading(false); }
  }

  useEffect(() => { void load(); }, [date, canAttendance, canPayroll]);

  async function action(path: string, method = 'POST', body?: unknown, success = 'Changes saved.') {
    setBusy(true); setError(''); setNotice('');
    try { await backendRequest(path, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }); setNotice(success); await load(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'The action could not be completed.'); }
    finally { setBusy(false); }
  }

  async function createPeriod(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget);
    await action('/api/v1/staff/payroll/periods', 'POST', { periodName: String(form.get('periodName')), periodStart: String(form.get('periodStart')), periodEnd: String(form.get('periodEnd')) }, 'Payroll period created from active staff salary records.');
  }

  async function editPayroll(record: Row) {
    const basicSalary = window.prompt('Basic salary', String(record.basicSalary ?? 0)); if (basicSalary === null) return;
    const allowances = window.prompt('Allowances', String(record.allowances ?? 0)); if (allowances === null) return;
    const overtimeAmount = window.prompt('Overtime amount', String(record.overtimeAmount ?? 0)); if (overtimeAmount === null) return;
    const deductions = window.prompt('Deductions', String(record.deductions ?? 0)); if (deductions === null) return;
    await action(`/api/v1/staff/payroll/records/${String(record.id)}`, 'PUT', { basicSalary: Number(basicSalary), allowances: Number(allowances), overtimeAmount: Number(overtimeAmount), deductions: Number(deductions) }, 'Payroll draft updated.');
  }

  return <section className="ops-page">
    <div className="ops-page-head"><div><div className="ops-eyebrow">PEOPLE OPERATIONS</div><h1>Staff operations</h1><p>Attendance, shifts and payroll use the existing staff, attendance and payroll records.</p></div><button className="ops-secondary-button" onClick={() => void load()} disabled={loading}>Refresh</button></div>
    {error && <div className="ops-alert ops-alert--error">{error}</div>}{notice && <div className="ops-alert ops-alert--success">{notice}</div>}
    {loading ? <div className="ops-loading">Loading staff records…</div> : <>
      {canAttendance && <>
        <div className="ops-panel"><div className="ops-panel-head"><div><h2>Attendance</h2><p>Record employee check-in and check-out for the selected date.</p></div><label className="ops-field"><span>Attendance date</span><input type="date" value={date} onChange={(event) => setDate(event.target.value)}/></label></div>
          <div className="ops-table-wrap"><table className="ops-table"><thead><tr><th>Employee</th><th>Employee ID</th><th>Check in</th><th>Check out</th><th>Status</th><th>Action</th></tr></thead><tbody>
            {staff.filter((person) => person.profileId && person.employmentStatus === 'ACTIVE').map((person) => { const rec = attendance.find((row) => String(row.staffId) === person.profileId); return <tr key={person.profileId}><td>{person.fullName}</td><td>{person.employeeCode}</td><td>{String(rec?.checkInAt ?? '—').replace('T', ' ').slice(0, 16)}</td><td>{String(rec?.checkOutAt ?? '—').replace('T', ' ').slice(0, 16)}</td><td>{String(rec?.status ?? 'Not marked')}</td><td><div style={{ display: 'flex', gap: 6 }}>{!Boolean(rec?.checkInAt) && <button className="ops-secondary-button" disabled={busy} onClick={() => void action('/api/v1/staff/attendance', 'POST', { staffId: person.profileId, attendanceDate: date, action: 'CHECK_IN' }, `${person.fullName} checked in.`)}>Check in</button>}{Boolean(rec?.checkInAt) && !Boolean(rec?.checkOutAt) && <button className="ops-secondary-button" disabled={busy} onClick={() => void action('/api/v1/staff/attendance', 'POST', { staffId: person.profileId, attendanceDate: date, action: 'CHECK_OUT' }, `${person.fullName} checked out.`)}>Check out</button>}</div></td></tr>; })}
            {!staff.some((person) => person.profileId && person.employmentStatus === 'ACTIVE') && <tr><td className="ops-empty" colSpan={6}>No active staff profiles are available.</td></tr>}
          </tbody></table></div>
        </div>
        <div className="ops-panel" style={{ marginTop: 18 }}><div className="ops-panel-head"><div><h2>Schedule a staff shift</h2><p>Plan a shift using a staff profile and local store time.</p></div></div><form className="ops-form-grid" onSubmit={(event) => { event.preventDefault(); const f = new FormData(event.currentTarget); void action('/api/v1/staff/shifts', 'POST', { staffId: String(f.get('staffId')), shiftDate: String(f.get('shiftDate')), shiftName: String(f.get('shiftName') ?? ''), plannedStart: String(f.get('plannedStart')), plannedEnd: String(f.get('plannedEnd')) }, 'Staff shift scheduled.'); }}>
          <label className="ops-field"><span>Employee</span><select name="staffId" required defaultValue=""><option value="">Select employee</option>{staff.filter((p) => p.profileId && p.employmentStatus === 'ACTIVE').map((p) => <option key={p.profileId} value={p.profileId!}>{p.employeeCode} · {p.fullName}</option>)}</select></label>
          <label className="ops-field"><span>Date</span><input name="shiftDate" type="date" defaultValue={date} required/></label><label className="ops-field"><span>Shift name</span><input name="shiftName" placeholder="Morning / Evening"/></label><label className="ops-field"><span>Start</span><input name="plannedStart" type="time" required/></label><label className="ops-field"><span>End</span><input name="plannedEnd" type="time" required/></label><button className="ops-primary-button" type="submit" disabled={busy}>Schedule shift</button>
        </form></div>
      </>}
      {canPayroll && <>
        <div className="ops-panel" style={{ marginTop: canAttendance ? 18 : 0 }}><div className="ops-panel-head"><div><h2>Payroll periods</h2><p>Create a payroll period; active employees' current base salaries are copied into draft payroll rows.</p></div></div><form className="ops-form-grid" onSubmit={createPeriod}><label className="ops-field"><span>Period name</span><input name="periodName" placeholder="December 2026" required/></label><label className="ops-field"><span>Start date</span><input name="periodStart" type="date" required/></label><label className="ops-field"><span>End date</span><input name="periodEnd" type="date" required/></label><button className="ops-primary-button" type="submit" disabled={busy}>Create payroll period</button></form></div>
        <div className="ops-panel" style={{ marginTop: 18 }}><div className="ops-panel-head"><div><h2>Payroll records</h2><p>Edit draft amounts, approve them, then post payment to a financial account.</p></div><label className="ops-field"><span>Filter period</span><select value={selectedPeriod} onChange={(event) => setSelectedPeriod(event.target.value)}><option value="">All periods</option>{payroll.periods.map((period) => <option key={String(period.id)} value={String(period.id)}>{String(period.periodName)}</option>)}</select></label></div>
          <div className="ops-table-wrap"><table className="ops-table"><thead><tr><th>Period</th><th>Employee</th><th>Basic</th><th>Gross</th><th>Net</th><th>Status</th><th>Actions</th></tr></thead><tbody>
            {payroll.records.filter((record) => !selectedPeriod || String(record.payrollPeriodId) === selectedPeriod).map((record) => <tr key={String(record.id)}><td>{String(record.periodName)}</td><td>{String(record.employeeCode)} · {String(record.staffName)}</td><td>{money(record.basicSalary)}</td><td>{money(record.grossAmount)}</td><td>{money(record.netAmount)}</td><td>{String(record.status)}</td><td><div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{record.status === 'DRAFT' && <><button className="ops-secondary-button" disabled={busy} onClick={() => void editPayroll(record)}>Edit</button><button className="ops-secondary-button" disabled={busy} onClick={() => void action(`/api/v1/staff/payroll/records/${String(record.id)}/approve`, 'POST', undefined, 'Payroll record approved.')}>Approve</button></>}{record.status === 'APPROVED' && <button className="ops-primary-button" disabled={busy || !selectedAccount} onClick={() => void action(`/api/v1/staff/payroll/records/${String(record.id)}/pay`, 'POST', { financialAccountId: selectedAccount, paymentMethod: 'BANK_TRANSFER' }, 'Payroll payment posted.')}>Pay</button>}</div></td></tr>)}
            {!payroll.records.length && <tr><td colSpan={7} className="ops-empty">No payroll records exist yet.</td></tr>}
          </tbody></table></div>
          <div className="ops-form-grid" style={{ padding: 18 }}><label className="ops-field"><span>Payroll payment account</span><select value={selectedAccount} onChange={(event) => setSelectedAccount(event.target.value)}><option value="">Select account</option>{accounts.map((account) => <option key={String(account.id)} value={String(account.id)}>{String(account.accountCode)} · {String(account.accountName)}</option>)}</select></label></div>
        </div>
      </>}
      {!canAttendance && !canPayroll && <div className="ops-panel">Your account does not have attendance or payroll permissions.</div>}
    </>}
  </section>;
}
