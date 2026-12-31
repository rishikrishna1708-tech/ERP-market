import { useEffect, useMemo, useState } from 'react';
import { backendRequest, listBackendCustomers, type BackendCustomer } from '../../services/backendApi';

interface Row { [key: string]: unknown }
interface Props { canCollect: boolean }
const rows = (value: unknown): Row[] => Array.isArray(value) ? value as Row[] : [];
const html = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ?? character);
const money = (value: unknown) => `₹${Number(value ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const DEMO_CUSTOMER_ID = 'demo-customer-ui-only';
const DEMO_INVOICE: Row = {
  id: 'demo-invoice-ui-only',
  demo: true,
  invoiceNumber: 'DEMO-INV-001',
  saleAt: '2026-12-01',
  grandTotal: 28000,
  paidAmount: 3000,
  returnedAmount: 0,
  outstandingAmount: 25000,
};
const DEMO_DUE: Row = {
  id: DEMO_CUSTOMER_ID,
  demo: true,
  customerCode: 'DEMO-CUST-001',
  customerName: 'Demo Customer',
  openingDue: 0,
  saleOutstanding: 25000,
  totalOutstanding: 25000,
};

export function CustomerAccountsPanel({ canCollect }: Props) {
  const [dues, setDues] = useState<Row[]>([]);
  const [customers, setCustomers] = useState<BackendCustomer[]>([]);
  const [accounts, setAccounts] = useState<Row[]>([]);
  const [invoices, setInvoices] = useState<Row[]>([]);
  const [customerId, setCustomerId] = useState('');
  const [saleId, setSaleId] = useState('');
  const [accountId, setAccountId] = useState('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('CASH');
  const [demoPreview, setDemoPreview] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const selectedInvoice = useMemo(() => invoices.find((row) => String(row.id) === saleId), [invoices, saleId]);

  async function load() {
    setLoading(true); setError('');
    try {
      const tasks: Promise<unknown>[] = [backendRequest('/api/v1/customers/dues'), listBackendCustomers()];
      if (canCollect) tasks.push(backendRequest('/api/v1/accounts'));
      const result = await Promise.all(tasks);
      setDues(rows(result[0]));
      setCustomers(result[1] as BackendCustomer[]);
      if (canCollect) {
        const loadedAccounts = rows(result[2]).filter((row) => row.active !== false);
        setAccounts(loadedAccounts);
        if (!accountId && loadedAccounts.length) setAccountId(String(loadedAccounts[0].id));
      }
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not load customer balances.'); }
    finally { setLoading(false); }
  }

  useEffect(() => { void load(); }, [canCollect]);

  async function selectCustomer(nextId: string) {
    setCustomerId(nextId); setSaleId(''); setInvoices([]); setNotice('');
    if (!nextId) return;
    if (nextId === DEMO_CUSTOMER_ID) {
      setInvoices([DEMO_INVOICE]);
      return;
    }
    try { setInvoices(rows(await backendRequest(`/api/v1/customers/${encodeURIComponent(nextId)}/sales`))); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not load customer invoices.'); }
  }

  async function generateInvoice(row: Row) {
    const popup = window.open('', '_blank');
    if (!popup) { setError('Allow pop-ups to print this invoice.'); return; }
    if (row.demo === true) {
      popup.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${html(row.invoiceNumber)}</title><style>body{font:14px Arial,sans-serif;color:#172033;margin:36px}.demo{padding:12px;border:2px solid #b7791f;color:#80520a;font-weight:bold;text-align:center;margin-bottom:24px}header{display:flex;justify-content:space-between;border-bottom:2px solid #172033;padding-bottom:18px}table{width:100%;border-collapse:collapse;margin-top:24px}th,td{text-align:left;padding:12px 8px;border-bottom:1px solid #ddd}.totals{margin:24px 0 0 auto;width:280px}.totals div{display:flex;justify-content:space-between;padding:5px 0}.grand{font-size:18px;font-weight:bold;border-top:2px solid #172033;margin-top:8px;padding-top:12px}.note{margin-top:24px;color:#80520a}@media print{body{margin:14mm}}</style></head><body><div class="demo">DEMO SAMPLE — NOT A TAX INVOICE OR PAYMENT REQUEST</div><header><div><h1>Sample customer statement</h1><p>Demo Customer · not stored in MarketFlow</p></div><div><strong>${html(row.invoiceNumber)}</strong><p>${html(row.saleAt)}</p></div></header><table><thead><tr><th>Description</th><th>Qty</th><th>Amount</th></tr></thead><tbody><tr><td>Illustrative grocery basket (sample only)</td><td>1</td><td>${money(row.grandTotal)}</td></tr></tbody></table><section class="totals"><div><span>Sample total</span><strong>${money(row.grandTotal)}</strong></div><div><span>Sample paid</span><strong>${money(row.paidAmount)}</strong></div><div class="grand"><span>Sample due</span><span>${money(row.outstandingAmount)}</span></div></section><p class="note">This preview exists only in this browser session. No customer, sale, payment, tax or invoice record was created.</p><button onclick="window.print()">Print sample</button></body></html>`);
      popup.document.close();
      return;
    }
    popup.document.write('<p style="font:16px Arial;padding:24px">Preparing invoice...</p>');
    try {
      const [itemsResult, shopResult] = await Promise.all([
        backendRequest(`/api/v1/sales/${encodeURIComponent(String(row.id))}/items`),
        backendRequest('/api/v1/stores'),
      ]);
      const items = rows(itemsResult);
      const shop = (shopResult && typeof shopResult === 'object' ? shopResult : {}) as Row;
      const customer = customers.find((entry) => entry.id === customerId);
      const lines = items.map((item) => `<tr><td>${html(item.productName)}<small>${html(item.sku)}</small></td><td>${html(item.quantity)}</td><td>${money(item.unitPrice)}</td><td>${Number(item.gstRate ?? 0)}%</td><td>${money(item.lineTotal)}</td></tr>`).join('');
      popup.document.open();
      popup.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Invoice ${html(row.invoiceNumber)}</title><style>body{font:14px Arial,sans-serif;color:#172033;margin:36px}header{display:flex;justify-content:space-between;border-bottom:2px solid #172033;padding-bottom:18px}h1{margin:0 0 8px;font-size:24px}p{margin:5px 0;color:#596273}.meta{margin:22px 0}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{text-align:left;padding:12px 8px;border-bottom:1px solid #ddd}th{background:#f4f2ec}small{display:block;color:#687080;margin-top:4px}.totals{margin:24px 0 0 auto;width:280px}.totals div{display:flex;justify-content:space-between;padding:5px 0}.grand{font-size:18px;font-weight:bold;border-top:2px solid #172033;margin-top:8px;padding-top:12px!important}.footer{margin-top:40px;color:#687080}@media print{body{margin:14mm}button{display:none}}</style></head><body><header><div><h1>${html(shop.storeName ?? 'Supermarket')}</h1><p>${html(shop.addressLine1)} ${html(shop.city)} ${html(shop.postalCode)}</p><p>${html(shop.phone)} ${html(shop.email)}</p>${shop.gstin ? `<p>GSTIN: ${html(shop.gstin)}</p>` : ''}</div><div><h1>TAX INVOICE</h1><p>${html(row.invoiceNumber)}</p><p>${html(String(row.saleAt ?? '').slice(0, 10))}</p></div></header><section class="meta"><strong>Bill to: ${html(customer?.fullName ?? 'Customer')}</strong><p>${html(customer?.phone)}</p></section><table><thead><tr><th>Item</th><th>Qty</th><th>Rate</th><th>GST</th><th>Amount</th></tr></thead><tbody>${lines}</tbody></table><section class="totals"><div><span>Invoice total</span><strong>${money(row.grandTotal)}</strong></div><div><span>Paid</span><strong>${money(row.paidAmount)}</strong></div><div class="grand"><span>Balance due</span><span>${money(row.outstandingAmount)}</span></div></section><p class="footer">${html(shop.footerMessage ?? 'Thank you for shopping with us.')}</p><button onclick="window.print()">Print invoice</button><script>window.onload=()=>window.print()</script></body></html>`);
      popup.document.close();
    } catch (reason) {
      popup.close();
      setError(reason instanceof Error ? reason.message : 'Could not generate this invoice.');
    }
  }

  async function collect(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(''); setNotice('');
    try {
      if (!customerId || !saleId || !accountId) throw new Error('Select a customer, an outstanding invoice and a financial account.');
      const value = Number(amount);
      if (!Number.isFinite(value) || value <= 0) throw new Error('Enter a collection amount greater than zero.');
      await backendRequest('/api/v1/accounts/customer-collections', {
        method: 'POST', body: JSON.stringify({ customerId, saleId, financialAccountId: accountId, amount: value, paymentMethod: method }),
      });
      setNotice('Customer payment was posted to the selected invoice and financial account.');
      setAmount(''); await selectCustomer(customerId); await load();
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not record the customer collection.'); }
    finally { setSaving(false); }
  }

  return <section className="ops-page" style={{ paddingTop: 8 }}>
    <div className="ops-page-head"><div><div className="ops-eyebrow">CUSTOMER LEDGER</div><h2>Outstanding balances & purchase history</h2><p>Figures are derived from the customer balance views and posted sale payments.</p></div><div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button className="ops-secondary-button" type="button" aria-pressed={demoPreview} onClick={() => setDemoPreview((visible) => !visible)}>{demoPreview ? 'Hide demo sample' : 'Show demo sample'}</button><button className="ops-secondary-button" onClick={() => void load()} disabled={loading}>Refresh</button></div></div>
    {error && <div className="ops-alert ops-alert--error">{error}</div>}{notice && <div className="ops-alert ops-alert--success">{notice}</div>}
    <div className="ops-panel">
      <div className="ops-panel-head"><div><h3>Customer dues</h3><p>Only customers with a positive balance are listed.</p></div></div>
      {demoPreview && <div role="note" style={{ margin: '0 18px 14px', padding: '10px 12px', borderRadius: 9, background: '#fff9df', color: '#75632b', fontSize: 12 }}>Demo preview only — ₹25,000 sample balance and invoice are not stored in Neon and cannot be collected.</div>}
      {loading ? <div className="ops-loading">Loading customer balances…</div> : <div className="ops-table-wrap"><table className="ops-table"><thead><tr><th>Customer</th><th>Opening due</th><th>Invoice outstanding</th><th>Total outstanding</th><th /></tr></thead><tbody>
        {dues.map((row) => <tr key={String(row.id)}><td><strong>{String(row.customerName ?? '')}</strong><small>{String(row.customerCode ?? '')}</small></td><td>{money(row.openingDue)}</td><td>{money(row.saleOutstanding)}</td><td><strong>{money(row.totalOutstanding)}</strong></td><td><button className="ops-secondary-button" onClick={() => void selectCustomer(String(row.id))}>View invoices</button></td></tr>)}
        {demoPreview && <tr key={DEMO_CUSTOMER_ID}><td><strong>{String(DEMO_DUE.customerName)}</strong><small>{String(DEMO_DUE.customerCode)} · Demo only</small></td><td>{money(DEMO_DUE.openingDue)}</td><td>{money(DEMO_DUE.saleOutstanding)}</td><td><strong>{money(DEMO_DUE.totalOutstanding)}</strong></td><td><button className="ops-secondary-button" onClick={() => void selectCustomer(DEMO_CUSTOMER_ID)}>View sample invoice</button></td></tr>}
        {!dues.length && !demoPreview && <tr><td colSpan={5} className="ops-empty">No outstanding customer dues are recorded in the live database. Use “Show demo sample” to preview a non-persistent example.</td></tr>}
      </tbody></table></div>}
    </div>
    {customerId && <div className="ops-panel" style={{ marginTop: 18 }}>
      <div className="ops-panel-head"><div><h3>Customer invoice history</h3><p>Invoices and outstanding amounts for the selected customer.</p></div><button className="ops-secondary-button" onClick={() => { setCustomerId(''); setInvoices([]); setSaleId(''); }}>Clear selection</button></div>
      <div className="ops-table-wrap"><table className="ops-table"><thead><tr><th>Invoice</th><th>Date</th><th>Gross total</th><th>Paid</th><th>Returns</th><th>Outstanding</th><th>Invoice copy</th></tr></thead><tbody>
        {invoices.map((row) => <tr key={String(row.id)}><td>{String(row.invoiceNumber ?? '')}</td><td>{String(row.saleAt ?? '').slice(0, 10)}</td><td>{money(row.grandTotal)}</td><td>{money(row.paidAmount)}</td><td>{money(row.returnedAmount)}</td><td><strong>{money(row.outstandingAmount)}</strong></td><td><button className="ops-secondary-button" type="button" onClick={() => void generateInvoice(row)}>Generate invoice</button></td></tr>)}
        {!invoices.length && <tr><td colSpan={7} className="ops-empty">No sales are linked to this customer.</td></tr>}
      </tbody></table></div>
      <div className="ops-form-grid" style={{ padding: 18 }}>
        <label className="ops-field"><span>Choose customer</span><select value={customerId} onChange={(event) => void selectCustomer(event.target.value)}><option value="">Select customer</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.fullName}{customer.phone ? ` · ${customer.phone}` : ''}</option>)}{demoPreview && <option value={DEMO_CUSTOMER_ID}>Demo Customer · sample only</option>}</select></label>
      </div>
      {canCollect && customerId !== DEMO_CUSTOMER_ID && <form onSubmit={collect} className="ops-form-grid" style={{ padding: 18 }}>
        <label className="ops-field"><span>Outstanding invoice</span><select value={saleId} onChange={(event) => setSaleId(event.target.value)} required><option value="">Select invoice</option>{invoices.filter((row) => Number(row.outstandingAmount ?? 0) > 0).map((row) => <option value={String(row.id)} key={String(row.id)}>{String(row.invoiceNumber)} · Due {money(row.outstandingAmount)}</option>)}</select></label>
        <label className="ops-field"><span>Financial account</span><select value={accountId} onChange={(event) => setAccountId(event.target.value)} required><option value="">Select account</option>{accounts.map((row) => <option key={String(row.id)} value={String(row.id)}>{String(row.accountCode)} · {String(row.accountName)}</option>)}</select></label>
        <label className="ops-field"><span>Amount</span><input type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} required max={selectedInvoice ? Number(selectedInvoice.outstandingAmount ?? 0) : undefined}/></label>
        <label className="ops-field"><span>Payment method</span><select value={method} onChange={(event) => setMethod(event.target.value)}><option>CASH</option><option>UPI</option><option>CARD</option><option>BANK_TRANSFER</option><option>CHEQUE</option><option>OTHER</option></select></label>
        <button className="ops-primary-button" type="submit" disabled={saving || !selectedInvoice || Number(selectedInvoice.outstandingAmount ?? 0) <= 0}>{saving ? 'Posting…' : 'Post customer collection'}</button>
      </form>}
    </div>}
  </section>;
}
