import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Activity, AlertCircle, Check, Edit3, Mail, Plus, Search, X, Users,
} from 'lucide-react';
import {
  createBackendCustomer, listBackendCustomers, updateBackendCustomer,
} from '../../services/backendApi';
import type { BackendCustomer } from '../../services/backendApi';

interface CustomerForm {
  fullName: string;
  phone: string;
  email: string;
}

const dateTime = (value: string) => new Intl.DateTimeFormat('en-IN', {
  day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
}).format(new Date(value));

interface LiveCustomersPageProps {
  role: 'ADMIN' | 'MANAGER' | 'CASHIER' | 'INVENTORY_STAFF' | 'ACCOUNTS';
}

export function LiveCustomersPage({ role }: LiveCustomersPageProps) {
  const isAdmin = role === 'ADMIN' || role === 'MANAGER';
  const [customers, setCustomers] = useState<BackendCustomer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<BackendCustomer | null>(null);
  const [form, setForm] = useState<CustomerForm>({ fullName: '', phone: '', email: '' });
  const [formError, setFormError] = useState('');
  const [toast, setToast] = useState('');

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 3200);
  }, []);

  const loadCustomers = useCallback(async (cancelled?: () => boolean) => {
    setLoading(true);
    setError('');
    try {
      const result = await listBackendCustomers({
        search: search.trim() || undefined,
      });
      if (cancelled?.()) return;
      setCustomers(result);
    } catch (reason) {
      if (cancelled?.()) return;
      setError(reason instanceof Error ? reason.message : 'Could not load customers.');
    } finally {
      if (!cancelled?.()) setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    let active = true;
    loadCustomers(() => !active);
    return () => { active = false; };
  }, [loadCustomers]);

  const activeCount = useMemo(() => customers.filter((item) => item.loyaltyEnabled).length, [customers]);

  function openCreate() {
    setEditing(null);
    setForm({ fullName: '', phone: '', email: '' });
    setFormError('');
    setFormOpen(true);
  }

  function openEdit(customer: BackendCustomer) {
    setEditing(customer);
    setForm({
      fullName: customer.fullName,
      phone: customer.phone ?? '',
      email: customer.email ?? '',
    });
    setFormError('');
    setFormOpen(true);
  }

  async function saveCustomer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError('');
    if (!form.fullName.trim()) {
      setFormError('Customer name is required.');
      return;
    }
    if (form.email && !form.email.includes('@')) {
      setFormError('Enter a valid email address.');
      return;
    }

    try {
      if (editing) {
        await updateBackendCustomer(editing.id, {
          fullName: form.fullName.trim(),
          phone: form.phone.trim() || null,
          email: form.email.trim() || null,
        });
        showToast('Customer details updated.');
      } else {
        await createBackendCustomer({
          fullName: form.fullName.trim(),
          phone: form.phone.trim() || null,
          email: form.email.trim() || null,
        });
        showToast('Customer added to the store database.');
      }
      setFormOpen(false);
      loadCustomers();
    } catch (reason) {
      setFormError(reason instanceof Error ? reason.message : 'Could not save customer.');
    }
  }

  const tabs: Array<{ id: 'customers'; label: string; count: number }> = [
    { id: 'customers', label: 'Customers', count: customers.length },
  ];

  return (
    <section className="live-catalog-page">
      <div className="live-catalog-heading">
        <div>
          <span className="catalog-eyebrow">CUSTOMER MANAGEMENT</span>
          <h1>Customer directory</h1>
          <p>Manage customer records and loyalty program members.</p>
        </div>
        <div className="catalog-heading-actions">
          <button className="catalog-button catalog-button--quiet" onClick={() => setSearch('')}>
            <X size={15}/>Clear
          </button>
          {isAdmin && (
            <button className="catalog-button catalog-button--primary" onClick={openCreate}>
              <Plus size={16}/>Add customer
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="catalog-alert catalog-alert--error">
          <AlertCircle size={17}/>
          <span>{error}</span>
          <button onClick={() => loadCustomers()}>Try again</button>
        </div>
      )}

      <div className="catalog-summary-row">
        <div className="catalog-summary">
          <span className="catalog-summary-icon"><Users size={17}/></span>
          <div><small>Total customers</small><strong>{customers.length}</strong></div>
        </div>
        <div className="catalog-summary">
          <span className="catalog-summary-icon"><Mail size={17}/></span>
          <div><small>With email</small><strong>{customers.filter(c => c.email).length}</strong></div>
        </div>
        <div className="catalog-summary">
          <span className="catalog-summary-icon"><Activity size={17}/></span>
          <div><small>Loyalty enabled</small><strong>{activeCount}</strong></div>
        </div>
      </div>

      <div className="catalog-toolbar">
        <label className="catalog-search">
          <Search size={16}/>
          <input
            value={search}
            onChange={(event) => { setSearch(event.target.value); }}
            placeholder="Search by name, phone or email"
          />
          <kbd>/</kbd>
        </label>
      </div>

      <div className="catalog-table-card">
        <div className="catalog-table-topline">
          <div>
            <strong>Customer directory</strong>
            <span>Live records from Neon PostgreSQL</span>
          </div>
          <span className="catalog-source"><i/>LIVE DATABASE</span>
        </div>

        <div className="catalog-table-scroll">
          <table className="catalog-table">
            <thead>
              <tr>
                <th>CUSTOMER</th>
                <th>PHONE</th>
                <th>EMAIL</th>
                <th>LOYALTY</th>
                <th>CREATED</th>
                <th aria-label="Actions"/>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td className="catalog-empty" colSpan={6}>Loading customers from Neon…</td></tr>}
              {!loading && customers.map((customer) => (
                <tr key={customer.id}>
                  <td>
                    <div className="catalog-product-cell">
                      <span className="catalog-monogram">{customer.fullName.slice(0, 1).toUpperCase()}</span>
                      <span><strong>{customer.fullName}</strong></span>
                    </div>
                  </td>
                  <td>{customer.phone || '—'}</td>
                  <td>{customer.email || '—'}</td>
                  <td>
                    {customer.loyaltyEnabled ? (
                      <span className="catalog-status is-active">Enabled</span>
                    ) : (
                      <span className="catalog-status">Disabled</span>
                    )}
                  </td>
                  <td>{dateTime(customer.createdAt)}</td>
                  <td>
                    <div className="catalog-row-actions">
                      {isAdmin && (
                        <button
                          title="Edit customer"
                          aria-label={`Edit ${customer.fullName}`}
                          onClick={() => openEdit(customer)}
                        >
                          <Edit3 size={15}/>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && customers.length === 0 && (
                <tr>
                  <td className="catalog-empty" colSpan={6}>
                    No customers match these filters. Add a customer or clear the search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {formOpen && (
        <div className="catalog-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setFormOpen(false); }}>
          <section className="catalog-modal" role="dialog" aria-modal="true" aria-labelledby="customer-form-title">
            <div className="catalog-modal-head">
              <div>
                <span className="catalog-eyebrow">CUSTOMER</span>
                <h2 id="customer-form-title">{editing ? 'Edit customer' : 'Add customer'}</h2>
                <p>These details are saved directly to your Neon database.</p>
              </div>
              <button
                className="catalog-icon-button"
                onClick={() => setFormOpen(false)}
                aria-label="Close"
              >
                <X size={18}/>
              </button>
            </div>
            <form className="catalog-form" onSubmit={saveCustomer}>
              <div className="catalog-form-section">Customer details</div>
              <div className="catalog-form-grid catalog-form-grid--two">
                <label>
                  Full name *
                  <input
                    required
                    maxLength={200}
                    value={form.fullName}
                    onChange={(event) => setForm((current) => ({ ...current, fullName: event.target.value }))}
                    placeholder="e.g. John Doe"
                  />
                </label>
                <label>
                  Phone
                  <input
                    type="tel"
                    maxLength={20}
                    value={form.phone}
                    onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
                    placeholder="e.g. +91 98765 43210"
                  />
                </label>
                <label className="catalog-field-wide">
                  Email
                  <input
                    type="email"
                    maxLength={320}
                    value={form.email}
                    onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                    placeholder="e.g. john@example.com"
                  />
                </label>
              </div>
              {formError && (
                <div className="catalog-alert catalog-alert--error">
                  <AlertCircle size={16}/>
                  {formError}
                </div>
              )}
              <div className="catalog-modal-actions">
                <button
                  type="button"
                  className="catalog-button catalog-button--quiet"
                  disabled={loading}
                  onClick={() => setFormOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="catalog-button catalog-button--primary"
                  disabled={loading}
                >
                  {loading ? 'Saving…' : editing ? 'Save customer' : 'Create customer'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {toast && (
        <div className="catalog-toast">
          <Check size={15}/>
          {toast}
        </div>
      )}
    </section>
  );
}