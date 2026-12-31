import { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, CircleHelp, Search, ShieldAlert } from 'lucide-react';
import type { PageKey } from '../../components/Sidebar';

type HelpArticle = { title: string; page: PageKey; summary: string; steps: string[] };
type HelpQuestion = { question: string; answer: string };

const articles: HelpArticle[] = [
  { title: 'Dashboard', page: 'dashboard', summary: 'Review the KPIs and operational summaries available to your role.', steps: ['Sign in with your Firebase account.', 'Use the dashboard cards and charts available to your assigned permissions.', 'Open a module from the sidebar for the underlying records.'] },
  { title: 'Product Management', page: 'products', summary: 'Maintain product identity, SKU, barcode, unit, price and tax references.', steps: ['Create or open a product using the Products module.', 'Use a unique SKU and enter verified product details.', 'Review catalog readiness and configure the product’s applicable tax rate before selling.'] },
  { title: 'Inventory', page: 'inventory', summary: 'Review batch balances, stock movements, low-stock and expiry information.', steps: ['Use Stock overview and Batch register to check current stock.', 'Create a physical count or adjustment only after verifying the source documents.', 'Review the immutable movement history after a posted operation.'] },
  { title: 'Purchase Management', page: 'purchases', summary: 'Create purchase orders, receive goods and record supplier bills.', steps: ['Create a purchase order with the supplier and ordered lines.', 'Approve the order, then create a goods receipt with accepted quantities and batch details.', 'Post a reviewed receipt to create stock batches; draft documents do not change stock.'] },
  { title: 'Supplier Management', page: 'suppliers', summary: 'Maintain supplier details and review linked purchase and payment history.', steps: ['Search by supplier name, code or phone.', 'Use the supplier history to review orders, bills and allocated payments.', 'Keep supplier contact and registration data accurate.'] },
  { title: 'POS & Billing', page: 'pos', summary: 'Open a cashier shift, scan products and complete a server-validated sale.', steps: ['Open a cashier shift and enter the actual opening cash.', 'Search by product, SKU or barcode and review the cart.', 'Choose payment methods and complete checkout; the server validates tax, credit, stock and FEFO allocation.'] },
  { title: 'Sales & Returns', page: 'sales', summary: 'Search completed invoices, inspect line items and follow return approvals.', steps: ['Search invoices or customers and set a date range.', 'Open an invoice to review its stored lines and payment status.', 'Create a return request from the original invoice; approval and refund are separate authorized steps.'] },
  { title: 'Customer Management', page: 'customers', summary: 'Maintain customer profiles and review eligible account balances.', steps: ['Search for an existing customer before creating a new record.', 'Keep contact details accurate for credit and account workflows.', 'Review dues and sale history from the customer workspace.'] },
  { title: 'Staff Management', page: 'staff', summary: 'Manage employee profiles, roles, permissions and operational records.', steps: ['Use the staff workspace to review assigned roles and status.', 'Assign only the permissions required for the employee’s duties.', 'Review audit and login activity when investigating access.'] },
  { title: 'Expense Management', page: 'expenses', summary: 'Record genuine business expenses and any associated payments.', steps: ['Select an existing expense category or create an appropriate one.', 'Enter the actual expense date, vendor, invoice reference and amounts.', 'Select a financial account and payment details only when recording a real payment.'] },
  { title: 'Payment & Accounts', page: 'accounts', summary: 'Review financial accounts and record supported collections, payments and reconciliation.', steps: ['Verify the destination account before recording a transaction.', 'Use the correct transaction type and payment method.', 'Review the posted ledger and account balance after saving.'] },
  { title: 'Reports & Analytics', page: 'reports', summary: 'Review operational and management reports for a selected period.', steps: ['Choose a report type and valid start/end dates.', 'Review summary totals and any report-specific classification notes.', 'Treat management reports as operational information, not statutory filings.'] },
  { title: 'Settings & Security', page: 'settings', summary: 'Configure store identity, GST registration and document numbering.', steps: ['Administrators complete the guided store setup using genuine business details.', 'Keep the state code and contact details accurate for billing.', 'Use Settings to update saved shop details; staff access and authentication remain separately controlled.'] },
];

const questions: HelpQuestion[] = [
  { question: 'How do I configure the store?', answer: 'An Administrator opens Settings & Security and completes the first-time store profile. Store name, contact, address, state, two-digit state code and postal code are required. Currency and time zone default to INR and Asia/Kolkata. No store record is created until the Administrator submits genuine details.' },
  { question: 'How do I add products?', answer: 'Open Product Management and enter the verified SKU, product name, unit, price and applicable tax reference. Review catalog readiness, barcode and HSN data before making a product available for sale.' },
  { question: 'How do I manage stock?', answer: 'Use Inventory to review stock summaries, batch balances, movements and expiry alerts. Receive stock through a reviewed and posted goods receipt where possible; adjustments should describe the verified reason.' },
  { question: 'How do I receive purchased goods?', answer: 'Create or select a purchase order, then record a goods receipt with accepted quantities and batch/expiry details. Posting a receipt is the step that creates stock batches and movements.' },
  { question: 'How do I open a cashier shift?', answer: 'Open POS & Billing and choose Open cashier shift. Enter the actual opening cash balance. The backend prevents a cashier from opening a second active shift.' },
  { question: 'How do I create a sale?', answer: 'Open a shift, search or scan an active product, verify the cart and payment, then complete checkout. The backend recalculates totals and posts the sale, payment and FEFO stock allocation transactionally.' },
  { question: 'How do I process a return?', answer: 'Open Sales & Returns, select the original invoice and create a return request for its eligible line. An authorized user approves it; an authorized refund user then posts the refund.' },
  { question: 'How do I manage cash and UPI payments?', answer: 'Use the payment method controls in POS or the supported financial account workflows. Select only an existing configured account; posted transactions are reflected in the account ledger.' },
  { question: 'How do I add staff and assign permissions?', answer: 'Use User Management to maintain employee profiles and roles. Only an authorized Administrator should assign roles, and each user’s backend access is based on the saved role and permissions.' },
  { question: 'How do I configure GST?', answer: 'Maintain tax rates and product tax references through their existing catalog workflows. Verify state code, HSN and effective date/rate before billing. MarketFlow management reports are not statutory GST filings.' },
  { question: 'How do I generate reports?', answer: 'Open Reports & Analytics, choose the report and date range, then review the returned summary and rows. Financial report visibility depends on your assigned permissions.' },
];

export function HelpSupportPage({ onNavigate }: { onNavigate: (page: PageKey) => void }) {
  const [search, setSearch] = useState('');
  const query = search.trim().toLocaleLowerCase();
  const visibleArticles = useMemo(
    () => articles.filter((article) => !query || `${article.title} ${article.summary} ${article.steps.join(' ')}`.toLocaleLowerCase().includes(query)),
    [query],
  );
  const visibleQuestions = useMemo(
    () => questions.filter((item) => !query || `${item.question} ${item.answer}`.toLocaleLowerCase().includes(query)),
    [query],
  );

  return (
    <section className="help-page">
      <header className="help-hero">
        <div className="help-eyebrow">MARKETFLOW · HELP CENTER</div>
        <h1>How can we help?</h1>
        <p>Find practical guidance for your assigned MarketFlow workflows.</p>
        <label className="help-search"><Search size={18} /><input aria-label="Search help articles and questions" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search modules, tasks or questions" /></label>
      </header>

      <section className="help-section">
        <div className="help-section-heading"><div><BookOpen size={19} /><h2>Module guides</h2></div><span>{visibleArticles.length} guides</span></div>
        {visibleArticles.length ? <div className="help-grid">{visibleArticles.map((article) => (
          <article className="help-card" key={article.page}>
            <h3>{article.title}</h3>
            <p>{article.summary}</p>
            <ol>{article.steps.map((step) => <li key={step}>{step}</li>)}</ol>
            <button type="button" onClick={() => onNavigate(article.page)}>Open {article.title}<ArrowRight size={15} /></button>
          </article>
        ))}</div> : <p className="help-empty">No guides match this search.</p>}
      </section>

      <section className="help-section">
        <div className="help-section-heading"><div><CircleHelp size={19} /><h2>Frequently asked questions</h2></div></div>
        {visibleQuestions.length ? <div className="help-faqs">{visibleQuestions.map((item) => (
          <details key={item.question}><summary>{item.question}</summary><p>{item.answer}</p></details>
        ))}</div> : <p className="help-empty">No questions match this search.</p>}
      </section>

      <aside className="help-support-notice">
        <ShieldAlert size={20} />
        <div><h2>Support requests</h2><p>Ticket submission and request history are not configured in this deployment. No support-ticket table or service exists in the connected schema, so this page does not pretend to submit or store requests. Ask your MarketFlow Administrator to enable an approved support workflow.</p></div>
      </aside>
    </section>
  );
}
