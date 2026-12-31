import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactElement } from 'react';
import { AlertCircle, ArrowDownToLine, ArrowLeftRight, BadgeCheck, Boxes, Building2, CalendarDays, CheckCircle2, ClipboardCheck, CreditCard, FilePlus2, PackagePlus, RefreshCw, Search, Settings2, ShoppingBag, ShoppingCart, Truck, Wallet } from 'lucide-react';
import { backendRequest, BackendApiError, getBackendProduct, getBackendProductByBarcode, listBackendCustomers, updateBackendProduct, type BackendCustomer, type BackendProduct, type BackendUser, type ProductWriteRequest } from '../../services/backendApi';
import { listBackendProducts } from '../../services/backendApi';
import type { PageKey } from '../../components/Sidebar';

type Row = Record<string, unknown>;
type WorkspaceData = Record<string, unknown>;

const TITLES: Partial<Record<PageKey, string>> = {
  pos: 'POS & Billing', sales: 'Sales Management', inventory: 'Inventory Management',
  purchases: 'Purchase Management', suppliers: 'Supplier Management', expenses: 'Expense Management',
  accounts: 'Payment & Accounts', reports: 'Reports & Analytics', settings: 'Settings & Security',
};
const DESCRIPTIONS: Partial<Record<PageKey, string>> = {
  pos: 'Barcode-ready checkout with server-side stock allocation, payment posting and invoice numbering.',
  sales: 'Completed invoices, sale items, returns, approvals and refund status.',
  inventory: 'Live batch balances, FEFO stock movement history, expiry alerts and physical stock counts.',
  purchases: 'Purchase orders, approved orders, goods receipts and supplier bills.',
  suppliers: 'Supplier records, purchase balances and payment history.',
  expenses: 'Operating expenses and linked payment records.',
  accounts: 'Financial account balances, posted transactions, collections, supplier payments and reconciliation.',
  reports: 'Operational and management reports calculated from posted business records.',
  settings: 'Single-store identity, GST registration fields, invoice numbering and receipt details.',
};
const LABELS: Record<string, string> = {
  sku: 'SKU', name: 'Product', productName: 'Product', productId: 'Product ID', storeName: 'Store',
  supplierName: 'Supplier', supplierCode: 'Supplier code', purchaseOrderId: 'Purchase order', poNumber: 'PO number',
  grnNumber: 'GRN number', invoiceNumber: 'Invoice', paymentDetails: 'Payments', saleAt: 'Sale time', saleDate: 'Sale date',
  customerName: 'Customer', cashier: 'Cashier', grandTotal: 'Grand total', totalAmount: 'Total amount',
  onHandQuantity: 'On hand', sellableQuantity: 'Sellable', stockCostValue: 'Stock value', reorderLevel: 'Reorder at',
  availableQuantity: 'Available', expiryDate: 'Expiry date', batchNumber: 'Batch', movementType: 'Movement',
  quantityDelta: 'Quantity change', unitCost: 'Unit cost', orderDate: 'Order date', expectedDate: 'Expected date',
  orderedUnits: 'Ordered units', receivedUnits: 'Received units', status: 'Status', billNumber: 'Bill number',
  billDate: 'Bill date', outstandingAmount: 'Outstanding', paidAmount: 'Paid', paymentMethod: 'Method',
  transactionNumber: 'Transaction', transactionAt: 'Date', direction: 'Direction', accountName: 'Account',
  accountType: 'Account type', accountCode: 'Code', balance: 'Balance', expenseNumber: 'Expense no.',
  expenseDate: 'Date', description: 'Description', category: 'Category', amountBeforeTax: 'Before tax',
  taxAmount: 'Tax entered', grossProfit: 'Gross profit', netOperatingResult: 'Net operating result',
  salesTotal: 'Sales', returnsTotal: 'Returns', netSales: 'Net sales', costOfGoodsSold: 'Cost of goods sold',
  operatingExpenses: 'Operating expenses', taxable_value: 'Taxable value', cgst_booked: 'CGST booked',
  sgst_booked: 'SGST booked', igst_booked: 'IGST booked', hsn: 'HSN', gst_rate: 'GST rate',
};
const SALES_PAGE_SIZE = 20;
const currencyInr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
function inr(value: number): string { return currencyInr.format(value); }

function rows(value: unknown): Row[] { return Array.isArray(value) ? value.filter((item): item is Row => Boolean(item) && typeof item === 'object') : []; }
function obj(value: unknown): Row { return value && typeof value === 'object' ? value as Row : {}; }
function html(value: unknown): string { return String(value ?? '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ?? character); }
function fmt(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') return value.toLocaleString('en-IN', { maximumFractionDigits: 3 });
  if (typeof value === 'string' && value.includes('T')) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date.toLocaleString('en-IN');
  }
  return String(value);
}
interface CheckoutInvoice {
  sale: Row;
  items: Row[];
  payments: Array<{ paymentMethod: string; amount: number }>;
  paidAmount: number;
  dueAmount: number;
  customerName: string;
  warning: string;
}
function titleFor(key: string): string { return LABELS[key] ?? key.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase()); }
function today(): string {
  const date = new Date(Date.now() + 330 * 60 * 1000).toISOString();
  return date.slice(0, 10);
}
function monthStart(): string { return `${today().slice(0, 8)}01`; }
function roundToRupee(amount: number): number { return Math.floor(amount + 0.5); }

function DataTable({ data, empty, onChoose, actionLabel, onAction, canAction }: { data: Row[]; empty: string; onChoose?: (row: Row) => void; actionLabel?: string | ((row: Row) => string); onAction?: (row: Row) => void; canAction?: (row: Row) => boolean }) {
  const columns = useMemo(() => {
    if (!data.length) return [];
    const available = Object.keys(data[0]).filter((key) => !['id', 'productId', 'customerId', 'supplierId', 'financialAccountId', 'saleId', 'purchaseOrderId'].includes(key));
    return available.includes('paymentStatus')
      ? [...available.filter((key) => key !== 'paymentStatus').slice(0, 7), 'paymentStatus']
      : available.slice(0, 8);
  }, [data]);
  if (!data.length) return <div className="ops-empty"><PackagePlus size={22}/><strong>No records yet</strong><span>{empty}</span></div>;
  return <div className="ops-table-wrap"><table className="ops-table"><thead><tr>{columns.map((key) => <th key={key}>{titleFor(key)}</th>)}{(onChoose || onAction) && <th>Action</th>}</tr></thead><tbody>
    {data.map((row, index) => <tr key={String(row.id ?? index)} onClick={onChoose ? () => onChoose(row) : undefined} className={onChoose ? 'ops-row-selectable' : ''}>
      {columns.map((key) => <td key={key}>{['status', 'refundStatus', 'paymentStatus'].includes(key) ? <span className={`ops-status ops-status--${String(row[key] ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}>{fmt(row[key])}</span> : fmt(row[key])}</td>)}
      {(onChoose || onAction) && <td><div className="ops-row-actions">{onChoose && <button type="button" className="ops-small-button" onClick={(event) => { event.stopPropagation(); onChoose(row); }}>View</button>}{onAction && (!canAction || canAction(row)) && <button type="button" className="ops-small-button ops-small-button--primary" onClick={(event) => { event.stopPropagation(); onAction(row); }}>{typeof actionLabel === 'function' ? actionLabel(row) : actionLabel ?? 'Open'}</button>}</div></td>}
    </tr>)}
  </tbody></table></div>;
}

function MetricCards({ values }: { values: Row }) {
  const entries = Object.entries(values).filter(([key, value]) => key !== 'note' && value !== null && typeof value !== 'object').slice(0, 5);
  if (!entries.length) return null;
  return <div className="ops-metrics">{entries.map(([key, value]) => <div className="ops-metric" key={key}><span>{titleFor(key)}</span><strong>{fmt(value)}</strong></div>)}</div>;
}

export function OperationsWorkspacePage(props: { page: PageKey; user: BackendUser; onNavigate: (page: PageKey) => void }) {
  const { page, onNavigate } = props;
  const user = {
    ...props.user,
    permissions: Array.from(new Set(props.user.permissions.flatMap((permission) => [
      permission,
      permission.startsWith('PERM_') ? permission.slice(5) : `PERM_${permission}`,
    ]))),
  };
  const [data, setData] = useState<WorkspaceData>({});
  const [products, setProducts] = useState<BackendProduct[]>([]);
  const [inventoryEditProduct, setInventoryEditProduct] = useState<BackendProduct | null>(null);
  const [suppliers, setSuppliers] = useState<Row[]>([]);
  const [accounts, setAccounts] = useState<Row[]>([]);
  const [categories, setCategories] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [storeSetupRequired, setStoreSetupRequired] = useState(false);
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState('main');
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<'default' | 'category' | 'account'>('default');
  const [adjustmentProductSearch, setAdjustmentProductSearch] = useState('');
  const [adjustmentProductId, setAdjustmentProductId] = useState('');
  const [adjustmentType, setAdjustmentType] = useState('INCREASE');
  const [adjustmentDirection, setAdjustmentDirection] = useState('DECREASE');
  const [adjustmentQuantity, setAdjustmentQuantity] = useState('');
  const [purchaseBillItems, setPurchaseBillItems] = useState<Row[]>([]);
  const [selectedPurchaseBillItemId, setSelectedPurchaseBillItemId] = useState('');
  const [selectedPurchaseBillId, setSelectedPurchaseBillId] = useState('');
  const [returnBatches, setReturnBatches] = useState<Row[]>([]);
  const [returnSupplierId, setReturnSupplierId] = useState('');
  const [supplierHistory, setSupplierHistory] = useState<Row[]>([]);
  const [selectedSupplier, setSelectedSupplier] = useState<Row | null>(null);
  const [selected, setSelected] = useState<Row | null>(null);
  const [invoiceShop, setInvoiceShop] = useState<Row>({});
  const [checkoutInvoice, setCheckoutInvoice] = useState<CheckoutInvoice | null>(null);
  const [purchaseOrderItems, setPurchaseOrderItems] = useState<Row[]>([]);
  const [purchaseLineCount, setPurchaseLineCount] = useState(1);
  const [salesItems, setSalesItems] = useState<Row[]>([]);
  const [shift, setShift] = useState<Row | null>(null);
  const [posCustomers, setPosCustomers] = useState<BackendCustomer[]>([]);
  const [posCustomerId, setPosCustomerId] = useState('');
  const [posPaidAmount, setPosPaidAmount] = useState('');
  const [posSplitTender, setPosSplitTender] = useState(false);
  const [posSecondaryMethod, setPosSecondaryMethod] = useState('UPI');
  const [posSecondaryAmount, setPosSecondaryAmount] = useState('');
  const [cart, setCart] = useState<Array<{ product: BackendProduct; quantity: number }>>([]);
  const posSearchSequence = useRef(0);
  const [checkoutKey, setCheckoutKey] = useState(() => crypto.randomUUID());
  const checkoutInProgress = useRef(false);
  const [salesPage, setSalesPage] = useState(0);
  const [salesFromDate, setSalesFromDate] = useState('');
  const [salesToDate, setSalesToDate] = useState('');
  const [posStateCode, setPosStateCode] = useState('');
  const [posSearch, setPosSearch] = useState('');
  const [reportType, setReportType] = useState('sales');
  const [fromDate, setFromDate] = useState(monthStart());
  const [toDate, setToDate] = useState(today());

  const load = useCallback(async () => {
    setLoading(true); setError(''); setStoreSetupRequired(false);
    try {
      const needsProducts = ['pos', 'inventory', 'purchases'].includes(page);
      const productRequest = needsProducts && page !== 'pos'
        ? listBackendProducts({ page: 0, size: 100, active: page === 'inventory' ? undefined : true })
        : page === 'pos' ? Promise.resolve(null)
        : Promise.resolve(null);
      const tasks: Promise<unknown>[] = [productRequest];
      if (page === 'inventory') tasks.push(Promise.all([backendRequest('/api/v1/inventory/workspace'), backendRequest('/api/v1/inventory/stock-counts')]));
      else if (page === 'suppliers') tasks.push(backendRequest('/api/v1/suppliers'));
      else if (page === 'purchases') tasks.push(Promise.all([
        backendRequest('/api/v1/purchases/orders'), backendRequest('/api/v1/purchases/goods-receipts'), backendRequest('/api/v1/purchases/bills'), backendRequest('/api/v1/suppliers'), backendRequest('/api/v1/purchases/returns'),
      ]));
      else if (page === 'sales') {
        const salesParams = new URLSearchParams();
        if (search.trim()) salesParams.set('search', search.trim());
        if (salesFromDate) salesParams.set('from', salesFromDate);
        if (salesToDate) salesParams.set('to', salesToDate);
        const query = salesParams.toString();
        tasks.push(Promise.all([
          backendRequest(`/api/v1/sales${query ? `?${query}` : ''}`),
          backendRequest(`/api/v1/sales/returns${query ? `?${query}` : ''}`),
        ]));
      }
      else if (page === 'expenses') tasks.push(Promise.all([
        backendRequest(`/api/v1/expenses?from=${fromDate}&to=${toDate}`), backendRequest('/api/v1/expense-categories'), backendRequest('/api/v1/accounts'),
      ]));
      else if (page === 'accounts') tasks.push(Promise.all([
        backendRequest('/api/v1/accounts'), backendRequest(`/api/v1/accounts/transactions?from=${fromDate}&to=${toDate}`),
        backendRequest('/api/v1/customers/dues'), backendRequest('/api/v1/suppliers'), backendRequest('/api/v1/purchases/bills'),
      ]));
      else if (page === 'reports') tasks.push(backendRequest(`/api/v1/reports/${reportType}?from=${fromDate}&to=${toDate}`));
      else if (page === 'settings') tasks.push(backendRequest('/api/v1/settings/shop'));
      else if (page === 'pos') tasks.push(Promise.all([backendRequest('/api/v1/pos/shift'), backendRequest('/api/v1/stores'), listBackendCustomers()]));
      const result = await Promise.all(tasks);
      const productPage = obj(result[0]);
      if (page !== 'pos') setProducts(rows(productPage.content) as unknown as BackendProduct[]);
      const payload = result[1];
      if (page === 'purchases' && Array.isArray(payload)) {
        const [orders, receipts, bills, supplierRows, purchaseReturnRows] = payload as unknown[];
        setData({ orders, receipts, bills, returns: purchaseReturnRows }); setSuppliers(rows(supplierRows));
      } else if (page === 'inventory' && Array.isArray(payload)) {
        const [workspace, stockCounts] = payload as unknown[]; setData({ ...obj(workspace), stockCounts });
      } else if (page === 'sales' && Array.isArray(payload)) {
        const [salesRows, returnRows] = payload as unknown[]; setData({ sales: salesRows, returns: returnRows });
      } else if ((page === 'expenses' || page === 'accounts') && Array.isArray(payload)) {
        const values = payload as unknown[];
        if (page === 'expenses') { setData({ expenses: values[0] }); setCategories(rows(values[1])); setAccounts(rows(values[2])); }
        else { setData({ accounts: values[0], transactions: values[1], dues: values[2], suppliers: values[3], bills: values[4] }); setAccounts(rows(values[0])); setSuppliers(rows(values[3])); }
      } else if (page === 'pos' && Array.isArray(payload)) {
        const [shiftData, shopData, customerRows] = payload as unknown[];
        setShift(obj(shiftData).open ? obj(shiftData).shift as Row : null); setData({ shop: shopData });
        setPosCustomers(Array.isArray(customerRows) ? customerRows as BackendCustomer[] : []);
        setPosStateCode((current) => current || String(obj(shopData).stateCode ?? ''));
      } else if (page === 'settings') setData({ settings: payload });
      else if (page === 'reports') setData({ report: payload });
      else setData(obj(payload));
    } catch (e) {
      if (page === 'pos' && e instanceof BackendApiError && e.path === '/api/v1/stores' && e.status === 404) {
        setStoreSetupRequired(true);
        setError(user.role === 'ADMIN'
          ? 'Store setup is required before billing. Enter the real store details in Settings & Security.'
          : 'Store setup is required before billing. Ask an Administrator to complete Settings & Security.');
      } else setError(e instanceof Error ? e.message : 'Unable to load module data.');
    }
    finally { setLoading(false); }
  }, [page, fromDate, toDate, reportType, search, salesFromDate, salesToDate, user.role]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (page !== 'pos') return undefined;
    const sequence = ++posSearchSequence.current;
    const timer = window.setTimeout(() => {
      void listBackendProducts({ search: posSearch.trim(), page: 0, size: 30, active: true })
        .then((result) => {
          if (sequence === posSearchSequence.current) setProducts(result.content);
        })
        .catch((reason: unknown) => {
          if (sequence === posSearchSequence.current) {
            setError(reason instanceof Error ? reason.message : 'Could not search products.');
          }
        });
    }, posSearch.trim() ? 180 : 0);
    return () => {
      window.clearTimeout(timer);
      posSearchSequence.current += 1;
    };
  }, [page, posSearch]);

  const message = (text: string) => { setNotice(text); setError(''); window.setTimeout(() => setNotice(''), 4500); };
  const openInventoryProductEditor = async (row: Row) => {
    const productId = String(row.productId ?? '');
    if (!productId) { setError('This inventory row does not include a product identifier.'); return; }
    try {
      setInventoryEditProduct(await getBackendProduct(productId));
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load product details for editing.');
    }
  };
  const saveInventoryProduct = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const product = inventoryEditProduct;
    if (!product) return;
    const form = new FormData(event.currentTarget);
    const name = String(form.get('name') ?? '').trim();
    const sellingPrice = Number(form.get('sellingPrice'));
    const reorderLevel = Number(form.get('reorderLevel'));
    const targetValue = String(form.get('targetStock') ?? '').trim();
    const targetStock = targetValue ? Number(targetValue) : null;
    if (!name || !Number.isFinite(sellingPrice) || sellingPrice < 0
      || !Number.isFinite(reorderLevel) || reorderLevel < 0
      || (targetStock !== null && (!Number.isFinite(targetStock) || targetStock < 0))) {
      setError('Enter a product name and valid non-negative price and stock thresholds.');
      return;
    }
    const payload: ProductWriteRequest = {
      sku: product.sku,
      name,
      description: product.description,
      categoryId: product.categoryId,
      brandId: product.brandId,
      unitId: product.unitId,
      taxRateId: product.taxRateId,
      hsnCode: product.hsnCode,
      purchaseCost: Number(product.purchaseCost ?? 0),
      sellingPrice,
      mrp: product.mrp,
      reorderLevel,
      targetStock,
      trackBatch: product.trackBatch,
      trackExpiry: product.trackExpiry,
      weighable: product.weighable,
      allowPriceOverride: product.allowPriceOverride,
      packSizeText: product.packSizeText,
      imageUrl: product.imageUrl,
      barcode: product.barcode,
      barcodeType: product.barcodeType ?? 'EAN13',
      active: product.active,
    };
    setSaving(true); setError('');
    try {
      await updateBackendProduct(product.id, payload);
      setInventoryEditProduct(null);
      message('Product details updated. On-hand stock was not changed.');
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not update product details.');
    } finally {
      setSaving(false);
    }
  };
  const submitForm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true); setError('');
    const fd = new FormData(event.currentTarget);
    const v = (key: string) => String(fd.get(key) ?? '').trim();
    const n = (key: string) => Number(v(key) || 0);
    try {
      if (page === 'expenses' && formMode === 'category') {
        await backendRequest('/api/v1/expense-categories', { method:'POST', body:JSON.stringify({ name:v('name'), description:v('description')||null }) });
        message('Expense category created.');
      } else if (page === 'accounts' && formMode === 'account') {
        await backendRequest('/api/v1/accounts', { method:'POST', body:JSON.stringify({ accountCode:v('accountCode'), accountName:v('accountName'), accountType:v('accountType'), providerName:v('providerName')||null, accountReference:v('accountReference')||null, openingBalance:n('openingBalance'), openingBalanceDate:v('openingBalanceDate')||null }) });
        message('Financial account created.');
      } else if (page === 'suppliers') {
        await backendRequest('/api/v1/suppliers', { method: 'POST', body: JSON.stringify({ supplierCode:v('supplierCode'), name:v('name'), contactPerson:v('contactPerson')||null, phone:v('phone')||null, email:v('email')||null, gstin:v('gstin')||null, paymentTermsDays:n('paymentTermsDays'), openingBalance:n('openingBalance') }) });
        message('Supplier saved.');
      } else if (page === 'inventory' && tab === 'stockCounts') {
        await backendRequest('/api/v1/inventory/stock-counts',{method:'POST',body:JSON.stringify({countScope:'SELECTED_PRODUCTS',notes:v('notes')||null,items:[{productId:v('productId'),batchId:v('batchId'),countedQuantity:n('countedQuantity')}]})});
        message('Physical count saved. Apply it only after reviewing the captured variance.');
      } else if (page === 'inventory') {
        const type=v('adjustmentType');
        const productId=v('productId');
        const quantity=n('quantity');
        const direction=type==='CORRECTION'?v('direction'):'DECREASE';
        const stockRow=rows(data.stock).find((row)=>String(row.productId)===productId);
        const onHand=stockRow?.onHandQuantity===null||stockRow?.onHandQuantity===undefined?Number.NaN:Number(stockRow.onHandQuantity);
        const sellable=stockRow?.sellableQuantity===null||stockRow?.sellableQuantity===undefined?Number.NaN:Number(stockRow.sellableQuantity);
        const increases=type==='INCREASE'||(type==='CORRECTION'&&direction==='INCREASE');
        const reductionLimit=type==='DAMAGE'||type==='EXPIRY'||type==='WASTAGE'?onHand:sellable;
        if(!productId||!products.some((product)=>product.id===productId)) throw new Error('Select a product from the search results.');
        if(!stockRow||!Number.isFinite(onHand)||!Number.isFinite(sellable)) throw new Error('Current inventory is unavailable for this product. Refresh inventory and try again.');
        if(!Number.isFinite(quantity)||quantity<=0) throw new Error('Adjustment quantity must be greater than zero.');
        if(!increases&&quantity>reductionLimit) throw new Error('Adjustment quantity exceeds the available stock for this adjustment type.');
        if(type==='CORRECTION'&&!['INCREASE','DECREASE'].includes(direction)) throw new Error('Choose whether the stock correction increases or decreases stock.');
        const adjustmentDate=v('adjustmentDate');
        if(!adjustmentDate) throw new Error('Adjustment date is required.');
        const after=onHand+(increases?quantity:-quantity);
        const productName=products.find((product)=>product.id===productId)?.name??'selected product';
        if(!window.confirm(`Post ${type==='WASTAGE'?'lost stock':type.toLowerCase()} adjustment for ${productName}?\nOn hand: ${onHand} → ${after}`)) return;
        await backendRequest('/api/v1/inventory/adjustments', { method:'POST', body:JSON.stringify({
          adjustmentType:type, direction, adjustmentDate, referenceNumber:v('referenceNumber')||null,
          reason:v('reason'), notes:v('notes')||null,
          items:[{ productId, quantity, batchNumber:v('batchNumber')||null, expiryDate:v('expiryDate')||null }],
        }) });
        message('Stock adjustment posted with ledger movement.');
      } else if (page === 'purchases' && tab === 'main') {
        const products=fd.getAll('productId').map(String), quantities=fd.getAll('quantity').map(Number), costs=fd.getAll('unitCost').map(Number);
        const items=products.map((productId,i)=>({productId,quantity:quantities[i],unitCost:costs[i]}));
        if(items.some(i=>!i.productId||!Number.isFinite(i.quantity)||i.quantity<=0||!Number.isFinite(i.unitCost)||i.unitCost<0)) throw new Error('Complete every purchase order line with a product, positive quantity and valid cost.');
        await backendRequest('/api/v1/purchases/orders', { method:'POST', body:JSON.stringify({ supplierId:v('supplierId'), expectedDate:v('expectedDate')||null, notes:v('notes')||null, items }) });
        message(`Draft purchase order created with ${items.length} line(s). Stock has not changed.`);
      } else if (page === 'purchases' && tab === 'receipts') {
        const poId=v('purchaseOrderId')||null;
        const products=fd.getAll('productId').map(String), poItems=fd.getAll('purchaseOrderItemId').map(String), accepted=fd.getAll('acceptedQuantity').map(Number), rejected=fd.getAll('rejectedQuantity').map(Number), costs=fd.getAll('unitCost').map(Number), batches=fd.getAll('batchNumber').map(String), expiries=fd.getAll('expiryDate').map(String);
        const items=products.map((productId,i)=>({productId,purchaseOrderItemId:poItems[i]||null,acceptedQuantity:accepted[i],rejectedQuantity:rejected[i]||0,unitCost:costs[i],batchNumber:batches[i]||null,expiryDate:expiries[i]||null}));
        if(items.some(i=>!i.productId||!Number.isFinite(i.acceptedQuantity)||i.acceptedQuantity<=0||!Number.isFinite(i.rejectedQuantity)||i.rejectedQuantity<0||!Number.isFinite(i.unitCost)||i.unitCost<0)) throw new Error('Complete every goods receipt line with valid accepted/rejected quantities and unit cost.');
        if(poId && items.some(i=>!i.purchaseOrderItemId)) throw new Error('Every line on a PO-linked receipt must select its matching purchase order line.');
        await backendRequest('/api/v1/purchases/goods-receipts', { method:'POST', body:JSON.stringify({ supplierId:v('supplierId'), purchaseOrderId:poId, deliveryNote:v('deliveryNote')||null, notes:v('notes')||null, items }) });
        message(`Goods receipt saved as draft with ${items.length} line(s). Post it after checking quantities and batch details.`);
      } else if (page === 'purchases' && tab === 'bills') {
        const products=fd.getAll('productId').map(String), quantities=fd.getAll('lineQuantity').map(Number), costs=fd.getAll('lineUnitCost').map(Number), discounts=fd.getAll('lineDiscount').map(Number), rates=fd.getAll('gstRate').map(Number), cgsts=fd.getAll('lineCgst').map(Number), sgsts=fd.getAll('lineSgst').map(Number), igsts=fd.getAll('lineIgst').map(Number);
        const items=products.map((productId,i)=>({productId,quantity:quantities[i],unitCost:costs[i],discountAmount:discounts[i]||0,gstRate:rates[i]||0,cgstAmount:cgsts[i]||0,sgstAmount:sgsts[i]||0,igstAmount:igsts[i]||0}));
        if(items.some(i=>!i.productId||!Number.isFinite(i.quantity)||i.quantity<=0||!Number.isFinite(i.unitCost)||i.unitCost<0||i.discountAmount<0||i.discountAmount>i.quantity*i.unitCost)) throw new Error('Complete every purchase bill line with valid product, quantity, cost and discount.');
        const subtotal=items.reduce((sum,i)=>sum+i.quantity*i.unitCost,0), discount=items.reduce((sum,i)=>sum+i.discountAmount,0), taxableTotal=subtotal-discount;
        const cgst=items.reduce((sum,i)=>sum+i.cgstAmount,0), sgst=items.reduce((sum,i)=>sum+i.sgstAmount,0), igst=items.reduce((sum,i)=>sum+i.igstAmount,0), grandTotal=taxableTotal+cgst+sgst+igst;
        await backendRequest('/api/v1/purchases/bills', { method:'POST', body:JSON.stringify({ supplierId:v('supplierId'), purchaseOrderId:v('purchaseOrderId')||null, goodsReceiptId:v('goodsReceiptId')||null, supplierInvoiceNumber:v('supplierInvoiceNumber')||null, billDate:v('billDate')||null, dueDate:v('dueDate')||null, subtotal, discountTotal:discount, taxableTotal, cgstTotal:cgst, sgstTotal:sgst, igstTotal:igst, grandTotal, notes:v('notes')||null, items }) });
        message(`Purchase bill with ${items.length} line(s) recorded against the selected supplier. This does not create stock.`);
      } else if (page === 'purchases' && tab === 'returns') {
        const billLine=purchaseBillItems.find((item)=>String(item.id)===v('purchaseBillItemId'));
        if(!billLine) throw new Error('Select a purchase bill line before creating a supplier return.');
        await backendRequest('/api/v1/purchases/returns',{method:'POST',body:JSON.stringify({supplierId:v('supplierId'),purchaseBillId:v('purchaseBillId'),reason:v('reason'),items:[{productId:String(billLine.productId),purchaseBillItemId:v('purchaseBillItemId'),stockBatchId:v('stockBatchId')||null,quantity:n('quantity'),unitCost:Number(billLine.unitCost),taxAmount:n('taxAmount') }]})});
        message('Draft purchase return created. Approve and post it to reduce stock and create the supplier credit note.');
      } else if (page === 'expenses') {
        await backendRequest('/api/v1/expenses', { method:'POST', body:JSON.stringify({ categoryId:v('categoryId'), expenseDate:v('expenseDate')||today(), description:v('description'), vendorName:v('vendorName')||null, invoiceReference:v('invoiceReference')||null, amountBeforeTax:n('amountBeforeTax'), taxAmount:n('taxAmount'), totalAmount:n('totalAmount'), paidAmount:n('paidAmount'), paymentMethod:v('paymentMethod')||'CASH', financialAccountId:v('financialAccountId')||null }) });
        message('Expense posted. Any payment is recorded separately in the financial ledger.');
      } else if (page === 'accounts') {
        const type=v('transactionAction');
        if (type === 'SUPPLIER_PAYMENT') { if(!v('supplierId')||!v('purchaseBillId')) throw new Error('Select a supplier and its outstanding purchase bill before recording a payment.'); await backendRequest('/api/v1/accounts/supplier-payments',{method:'POST',body:JSON.stringify({supplierId:v('supplierId'),purchaseBillId:v('purchaseBillId')||null,financialAccountId:v('financialAccountId'),paymentMethod:v('paymentMethod'),amount:n('amount'),reference:v('reference')||null,notes:v('notes')||null})}); }
        else if (type === 'CUSTOMER_COLLECTION') await backendRequest('/api/v1/accounts/customer-collections',{method:'POST',body:JSON.stringify({customerId:v('customerId'),saleId:v('saleId')||null,financialAccountId:v('financialAccountId'),paymentMethod:v('paymentMethod'),amount:n('amount'),reference:v('reference')||null,notes:v('notes')||null})});
        else if (type === 'TRANSFER') await backendRequest('/api/v1/accounts/transfers',{method:'POST',body:JSON.stringify({sourceAccountId:v('sourceAccountId'),destinationAccountId:v('destinationAccountId'),amount:n('amount'),reference:v('reference')||null,notes:v('notes')||null})});
        else await backendRequest('/api/v1/accounts/reconciliations',{method:'POST',body:JSON.stringify({financialAccountId:v('financialAccountId'),reconciliationDate:v('reconciliationDate')||today(),countedClosingBalance:n('countedClosingBalance'),notes:v('notes')||null})});
        message('Financial transaction saved.');
      } else if (page === 'settings') {
        const setup = obj(data.settings).configured === false;
        await backendRequest(setup ? '/api/v1/settings/shop/setup' : '/api/v1/settings/shop',{method:setup?'POST':'PUT',body:JSON.stringify({storeName:v('storeName'),legalName:v('legalName')||null,gstin:v('gstin')||null,pan:v('pan')||null,phone:v('phone'),email:v('email'),addressLine1:v('addressLine1'),addressLine2:v('addressLine2')||null,city:v('city'),district:v('district')||null,state:v('state'),stateCode:v('stateCode'),postalCode:v('postalCode'),country:v('country')||'India',currencyCode:v('currencyCode')||'INR',timeZone:v('timeZone')||'Asia/Kolkata',invoicePrefix:v('invoicePrefix')||'INV',purchasePrefix:v('purchasePrefix')||'PO',grnPrefix:v('grnPrefix')||'GRN',footerMessage:v('footerMessage')||null,logoUrl:v('logoUrl')||null})});
        if (setup) window.dispatchEvent(new Event('marketflow:store-configured'));
        message(setup ? 'Store setup is complete. POS and invoice numbering are now available.' : 'Shop settings updated.');
      }
      setFormOpen(false); setFormMode('default'); setPurchaseLineCount(1); await load();
    } catch (e) { setError(e instanceof Error ? e.message : 'The action could not be completed.'); }
    finally { setSaving(false); }
  };

  const productSelect = <select name="productId" required defaultValue=""><option value="">Select product</option>{products.map((p) => <option key={p.id} value={p.id}>{p.sku} · {p.name}</option>)}</select>;
  const supplierSelect = <select name="supplierId" required defaultValue=""><option value="">Select supplier</option>{suppliers.map((s) => <option key={String(s.id)} value={String(s.id)}>{String(s.supplierCode ?? '')} · {String(s.name ?? '')}</option>)}</select>;
  const accountSelect = <select name="financialAccountId" defaultValue=""><option value="">Select account</option>{accounts.map((a) => <option key={String(a.id)} value={String(a.id)}>{String(a.accountCode ?? '')} · {String(a.accountName ?? '')}</option>)}</select>;
  const field = (label:string,name:string,type='text',required=true,placeholder='') => <label className="ops-field"><span>{label}</span><input name={name} type={type} required={required} placeholder={placeholder}/></label>;
  const saveLabel = page==='purchases' ? 'Save draft' : page==='inventory'&&tab==='stockCounts' ? 'Save count' : page==='inventory' ? 'Post adjustment' : page==='expenses' ? (formMode==='category'?'Create category':'Record expense') : page==='accounts' ? (formMode==='account'?'Create account':'Record transaction') : page==='settings' ? (obj(data.settings).configured===false?'Complete store setup':'Save settings') : page==='suppliers' ? 'Save supplier' : 'Save';
  const saveButton = <button className="ops-primary-button" type="submit" disabled={saving}>{saving ? 'Saving…' : saveLabel}</button>;

  const addProductToCart = (product: BackendProduct) => {
    setCheckoutKey(crypto.randomUUID());
    setCart((old) => {
      const found=old.find((line)=>line.product.id===product.id);
      return found?old.map((line)=>line.product.id===product.id?{...line,quantity:line.quantity+1}:line):[...old,{product,quantity:1}];
    });
  };
  const scanPosInput = async (value: string) => {
    const code = value.trim();
    if (!code) return;
    try {
      let product: BackendProduct;
      try {
        product = await getBackendProductByBarcode(code);
      } catch (reason) {
        if (!(reason instanceof BackendApiError) || reason.status !== 404) throw reason;
        const result = await listBackendProducts({ search: code, page: 0, size: 30, active: true });
        const normalized = code.toLocaleLowerCase();
        const match = result.content.find((candidate) =>
          candidate.sku.toLocaleLowerCase() === normalized
          || candidate.barcode?.toLocaleLowerCase() === normalized);
        if (!match) throw new Error('No active product matches that barcode or SKU.');
        product = match;
      }
      addProductToCart(product);
      setPosSearch('');
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not scan this product.');
    }
  };
  const cartTotal = roundToRupee(cart.reduce((sum,line)=>
    sum + Math.round(line.quantity*Number(line.product.sellingPrice)*100)/100,0));
  const printCheckoutInvoice = (invoice: CheckoutInvoice) => {
    const popup = window.open('', '_blank');
    if (!popup) { setError('Allow pop-ups to print this invoice.'); return; }
    const shop = obj(data.shop);
    const lines = invoice.items.map((item) => `<tr><td>${html(item.productName)}<small>${html(item.sku)}</small></td><td>${html(item.quantity)}</td><td>${inr(Number(item.unitPrice ?? 0))}</td><td>${inr(Number(item.cgstAmount ?? 0) + Number(item.sgstAmount ?? 0) + Number(item.igstAmount ?? 0))}</td><td>${inr(Number(item.lineTotal ?? 0))}</td></tr>`).join('');
    const roundOff = Number(invoice.sale.roundOff ?? 0);
    const tenders = invoice.payments.map((payment) => `<div><span>${html(payment.paymentMethod)}</span><strong>${inr(payment.amount)}</strong></div>`).join('');
    popup.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Invoice ${html(invoice.sale.invoiceNumber)}</title><style>body{font:14px Arial,sans-serif;color:#172033;margin:36px}header{display:flex;justify-content:space-between;border-bottom:2px solid #172033;padding-bottom:18px}h1{margin:0 0 8px;font-size:23px}p{margin:5px 0;color:#596273}.meta{margin:22px 0}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{text-align:left;padding:11px 8px;border-bottom:1px solid #ddd}th{background:#f4f2ec}small{display:block;color:#687080;margin-top:4px}.totals{margin:24px 0 0 auto;width:300px}.totals div{display:flex;justify-content:space-between;padding:5px 0}.grand{font-size:18px;font-weight:bold;border-top:2px solid #172033;margin-top:8px;padding-top:12px!important}.footer{margin-top:36px;color:#687080}@media print{body{margin:14mm}button{display:none}}</style></head><body><header><div><h1>${html(shop.legalName ?? shop.storeName ?? 'MarketFlow Supermarket')}</h1><p>${html(shop.addressLine1)} ${html(shop.city)} ${html(shop.postalCode)}</p><p>${html(shop.phone)} ${html(shop.email)}</p>${shop.gstin ? `<p>GSTIN: ${html(shop.gstin)}</p>` : ''}</div><div><h1>TAX INVOICE</h1><p>${html(invoice.sale.invoiceNumber)}</p><p>${html(invoice.sale.completedAt ?? invoice.sale.saleAt ?? '')}</p></div></header><section class="meta"><strong>Bill to: ${html(invoice.customerName || 'Walk-in customer')}</strong></section>${invoice.warning ? `<p role="alert">${html(invoice.warning)}</p>` : ''}<table><thead><tr><th>Item</th><th>Qty</th><th>Rate</th><th>Tax</th><th>Amount</th></tr></thead><tbody>${lines}</tbody></table><section class="totals"><div><span>Round-off</span><strong>${inr(roundOff)}</strong></div><div><span>Invoice total</span><strong>${inr(Number(invoice.sale.grandTotal ?? 0))}</strong></div>${tenders}<div><span>Total paid</span><strong>${inr(invoice.paidAmount)}</strong></div><div class="grand"><span>Balance due</span><span>${inr(invoice.dueAmount)}</span></div></section><p class="footer">${html(shop.footerMessage ?? 'Thank you for shopping with us.')}</p><button onclick="window.print()">Print invoice</button></body></html>`);
    popup.document.close();
  };
  const checkout = async (method:string) => {
    if (checkoutInProgress.current) return;
    if(!cart.length) {setError('Add products to the cart first.');return;}
    if(!posStateCode.trim()) {setError('Enter the place-of-supply state code before billing.');return;}
    const secondaryAmount = posSplitTender ? Number(posSecondaryAmount || 0) : 0;
    const primaryAmount = posPaidAmount.trim() ? Number(posPaidAmount) : Number(Math.max(cartTotal-secondaryAmount,0).toFixed(2));
    if (!Number.isFinite(primaryAmount) || primaryAmount < 0 || !Number.isFinite(secondaryAmount) || secondaryAmount < 0) { setError('Enter valid tender amounts.'); return; }
    const payments = [
      ...(primaryAmount > 0 ? [{ paymentMethod:method, amount:Number(primaryAmount.toFixed(2)) }] : []),
      ...(secondaryAmount > 0 ? [{ paymentMethod:posSecondaryMethod, amount:Number(secondaryAmount.toFixed(2)) }] : []),
    ];
    const paidNow = payments.reduce((sum,payment)=>sum+payment.amount,0);
    if (!payments.length || paidNow > cartTotal + 0.01) { setError('Enter a positive payment total that does not exceed the invoice.'); return; }
    if (paidNow + 0.01 < cartTotal && !posCustomerId) { setError("Select a customer before accepting a partial payment. The server checks the customer's available credit limit."); return; }
    checkoutInProgress.current = true;
    setSaving(true);setError('');
    try {
      const res=await backendRequest('/api/v1/pos/checkout',{method:'POST',body:JSON.stringify({idempotencyKey:checkoutKey,customerId:posCustomerId||null,placeOfSupplyStateCode:posStateCode,items:cart.map(line=>({productId:line.product.id,quantity:line.quantity})),payments})});
      const payload=obj(res); const sale=obj(payload.sale);
      let saleItems: Row[] = [];
      let invoiceWarning = '';
      try {
        saleItems = rows(await backendRequest(`/api/v1/sales/${encodeURIComponent(String(sale.id))}/items`));
      } catch (reason) {
        const detail = reason instanceof Error ? ` ${reason.message}` : '';
        invoiceWarning = `Sale was saved, but item details could not be loaded.${detail} Retrieve the full invoice from Sales Management.`;
      }
      setCheckoutInvoice({
        sale,
        items: saleItems,
        payments,
        paidAmount: Number(payload.paidAmount ?? paidNow),
        dueAmount: Number(payload.dueAmount ?? Math.max(Number(sale.grandTotal ?? cartTotal) - paidNow, 0)),
        customerName: posCustomers.find((customer) => customer.id === posCustomerId)?.fullName ?? '',
        warning: invoiceWarning,
      });
      message(`Checkout completed · Invoice ${String(sale.invoiceNumber ?? '')} · Due ${inr(Number(payload.dueAmount??0))}`);
      setCart([]);setPosCustomerId('');setPosPaidAmount('');setPosSecondaryAmount('');setPosSplitTender(false);setCheckoutKey(crypto.randomUUID()); await load();
    } catch(e){setError(e instanceof Error?e.message:'Checkout failed.');}
    finally{checkoutInProgress.current = false;setSaving(false);}
  };

  const loadPurchaseBillItems = async (id:string) => {
    setSelectedPurchaseBillId(id); setSelectedPurchaseBillItemId(''); setReturnBatches([]);
    if(!id){setPurchaseBillItems([]);return;}
    try{setPurchaseBillItems(rows(await backendRequest(`/api/v1/purchases/bills/${id}/items`)));}catch(e){setError(e instanceof Error?e.message:'Could not load purchase bill lines.');}
  };
  const loadPurchaseReturnBatches = async (productId:string) => {
    const selectedBill=rows(data.bills).find(b=>String(b.id)===selectedPurchaseBillId);
    const receiptId=String(selectedBill?.goodsReceiptId??'');
    if(!productId||!returnSupplierId||!receiptId){setReturnBatches([]);return;}
    try{setReturnBatches(rows(await backendRequest(`/api/v1/purchases/return-batches/${returnSupplierId}/${receiptId}/${productId}`)));}catch(e){setError(e instanceof Error?e.message:'Could not load source stock batches.');}
  };
  const loadOrderItems = async (id:string) => {
    if(!id){setPurchaseOrderItems([]);return;}
    try{setPurchaseOrderItems(rows(await backendRequest(`/api/v1/purchases/orders/${id}/items`)));}catch(e){setError(e instanceof Error?e.message:'Could not load purchase order lines.');}
  };
  const chooseSale = async (row:Row) => {
    setSelected(row);setSalesItems([]);setFormOpen(false);
    const [itemsResult,shopResult]=await Promise.allSettled([
      backendRequest(`/api/v1/sales/${String(row.id)}/items`),
      backendRequest('/api/v1/stores'),
    ]);
    if(itemsResult.status==='fulfilled')setSalesItems(rows(itemsResult.value));
    else setError(itemsResult.reason instanceof Error?itemsResult.reason.message:'Could not load invoice lines.');
    if(shopResult.status==='fulfilled')setInvoiceShop(obj(shopResult.value));
  };

  const report = obj(data.report); const reportRows = rows(report.rows);
  const filteredRows = useMemo(() => {
    let active = page==='inventory' ? rows(data[tab==='main'?'stock':tab])
      : page==='purchases' ? rows(data[tab==='main'?'orders':tab==='returns'?'returns':tab])
      : page==='sales' ? rows(data[tab==='main'?'sales':'returns'])
      : page==='accounts' ? rows(data[tab==='main'?'accounts':tab])
      : page==='expenses' ? rows(data.expenses)
      : page==='suppliers' ? rows(data)
      : [];
    if (page === 'inventory' && tab === 'main') {
      active = [...active].sort((a, b) => {
        const reorderA = Number(a.reorderLevel ?? 0);
        const reorderB = Number(b.reorderLevel ?? 0);
        const lowA = reorderA > 0 && Number(a.sellableQuantity ?? 0) <= reorderA;
        const lowB = reorderB > 0 && Number(b.sellableQuantity ?? 0) <= reorderB;
        if (lowA !== lowB) return Number(lowB) - Number(lowA);
        const expiryA = Boolean(a.nextExpiryDate);
        const expiryB = Boolean(b.nextExpiryDate);
        if (expiryA !== expiryB) return Number(expiryB) - Number(expiryA);
        const stockedA = Number(a.onHandQuantity ?? 0) > 0;
        const stockedB = Number(b.onHandQuantity ?? 0) > 0;
        if (stockedA !== stockedB) return Number(stockedB) - Number(stockedA);
        return String(a.name ?? '').localeCompare(String(b.name ?? ''));
      });
    }
    if (page === 'sales' && tab === 'main') {
      active = active.map((row) => {
        const total = Number(row.grandTotal ?? 0);
        const paid = Number(row.paidAmount ?? 0);
        const paymentStatus = paid + 0.01 >= total ? 'PAID' : paid > 0 ? 'PARTIAL' : 'DUE';
        return { ...row, paymentStatus };
      });
    }
    return active.filter((row) => {
      const matchesSearch = !search.trim()
        || Object.values(row).some((value) => String(value ?? '').toLowerCase().includes(search.toLowerCase()));
      if (!matchesSearch) return false;
      if (page !== 'sales') return true;
      const dateKey = tab === 'main' ? 'saleAt' : 'returnedAt';
      const recordDate = String(row[dateKey] ?? '').slice(0, 10);
      return (!salesFromDate || !recordDate || recordDate >= salesFromDate)
        && (!salesToDate || !recordDate || recordDate <= salesToDate);
    });
  },[data,page,tab,search,salesFromDate,salesToDate]);
  const salesPageCount = Math.max(1, Math.ceil(filteredRows.length / SALES_PAGE_SIZE));
  const tableRows = page === 'sales'
    ? filteredRows.slice(salesPage * SALES_PAGE_SIZE, (salesPage + 1) * SALES_PAGE_SIZE)
    : filteredRows;
  useEffect(() => { setSalesPage(0); }, [page, tab, search, salesFromDate, salesToDate]);

  const tabs:Record<string,string[]>={inventory:['main','batches','movements','lowStock','expiryAlerts','stockCounts'],purchases:['main','receipts','bills','returns'],sales:['main','returns'],accounts:['main','transactions','dues']};
  const tabLabels:Record<string,string>={main:page==='inventory'?'Stock overview':page==='purchases'?'Purchase orders':page==='sales'?'Sales history':'Accounts',batches:'Batch register',movements:'Stock ledger',lowStock:'Low stock',expiryAlerts:'Expiry alerts',stockCounts:'Stock counts',receipts:'Goods receipts',bills:'Purchase bills',returns:page==='purchases'?'Purchase returns':'Sales returns',transactions:'Transactions',dues:'Customer dues'};
  const summary = page==='inventory'?obj(data.summary):page==='reports'?obj(report.summary):{};
  const title = TITLES[page] ?? 'Operations';

  return <section className="ops-page">
    <div className="ops-page-head"><div><div className="ops-eyebrow">MARKETFLOW · OPERATIONS</div><h1>{title}</h1><p>{DESCRIPTIONS[page]}</p></div><div className="ops-head-actions"><button className="ops-icon-button" onClick={()=>void load()} title="Refresh"><RefreshCw size={16}/></button>{!['pos','reports','sales'].includes(page)&&page!=='settings'&&(page!=='inventory'||user.permissions.includes('PERM_INVENTORY_MANAGE'))&&<button className="ops-primary-button" onClick={()=>{setFormMode('default');setPurchaseLineCount(1);setFormOpen(!formOpen);setAdjustmentProductSearch('');setAdjustmentProductId('');setAdjustmentType('INCREASE');setAdjustmentDirection('DECREASE');setAdjustmentQuantity('');}}><FilePlus2 size={16}/>{page==='inventory'?(tab==='stockCounts'?'New stock count':'Stock adjustment'):page==='purchases'?'New document':page==='sales'?'Create return':page==='suppliers'?'Add supplier':page==='expenses'?'Add expense':'Record transaction'}</button>}</div></div>
    {error&&<div className="ops-alert ops-alert--error"><AlertCircle size={16}/><span>{error}</span>{storeSetupRequired&&user.role==='ADMIN'&&<button type="button" className="ops-small-button" onClick={()=>onNavigate('settings')}>Open store setup</button>}</div>}{notice&&<div className="ops-alert ops-alert--success"><CheckCircle2 size={16}/>{notice}</div>}
    {page==='inventory'&&formOpen&&tab!=='stockCounts'&&user.permissions.includes('PERM_INVENTORY_MANAGE')&&<div className="ops-adjustment-overlay" role="presentation" onMouseDown={(event)=>{if(event.target===event.currentTarget)setFormOpen(false);}}>
      <section className="ops-adjustment-dialog" role="dialog" aria-modal="true" aria-labelledby="stock-adjustment-title">
        <div className="ops-panel-head"><div><h2 id="stock-adjustment-title">Stock adjustment</h2><p>Record a verified stock change. Every posted adjustment is audited and written to the stock ledger.</p></div><button type="button" className="ops-close" aria-label="Close stock adjustment" onClick={()=>setFormOpen(false)}>×</button></div>
        <form onSubmit={submitForm} className="ops-form-grid ops-adjustment-form">
          <div className="ops-adjustment-product">
            <label className="ops-field"><span>Find product</span><input aria-label="Search products by name, SKU or barcode" value={adjustmentProductSearch} onChange={(event)=>{setAdjustmentProductSearch(event.target.value);setAdjustmentProductId('');}} placeholder="Search name, SKU or scan barcode"/></label>
            {!adjustmentProductId&&<div className="ops-adjustment-results">{products.filter((product)=>!adjustmentProductSearch||[product.name,product.sku,product.barcode??''].some((value)=>value.toLowerCase().includes(adjustmentProductSearch.trim().toLowerCase()))).slice(0,8).map((product)=><button type="button" key={product.id} className="ops-adjustment-result" onClick={()=>{setAdjustmentProductId(product.id);setAdjustmentProductSearch(`${product.name} · ${product.sku}`);}}><span><strong>{product.name}</strong><small>{product.sku}{product.barcode?` · ${product.barcode}`:''}</small></span><PackagePlus size={16}/></button>)}{products.length===0&&<p>No products are available for stock management.</p>}</div>}
            {adjustmentProductId&&<input type="hidden" name="productId" value={adjustmentProductId}/>}
          </div>
          <label className="ops-field"><span>Adjustment type</span><select name="adjustmentType" value={adjustmentType} onChange={(event)=>setAdjustmentType(event.target.value)}><option value="INCREASE">Stock increase</option><option value="DECREASE">Stock decrease</option><option value="DAMAGE">Damaged stock</option><option value="EXPIRY">Expired stock</option><option value="WASTAGE">Lost stock</option><option value="CORRECTION">Stock correction</option></select></label>
          {adjustmentType==='CORRECTION'&&<label className="ops-field"><span>Correction direction</span><select name="direction" value={adjustmentDirection} onChange={(event)=>setAdjustmentDirection(event.target.value)}><option value="INCREASE">Increase on-hand stock</option><option value="DECREASE">Decrease on-hand stock</option></select></label>}
          <label className="ops-field"><span>Adjustment quantity</span><input name="quantity" type="number" min="0.001" step="any" required value={adjustmentQuantity} onChange={(event)=>setAdjustmentQuantity(event.target.value)}/></label>
          <label className="ops-field"><span>Adjustment date</span><input name="adjustmentDate" type="date" required defaultValue={today()}/></label>
          <label className="ops-field"><span>Reason / description</span><input name="reason" required maxLength={500} placeholder="Why is this stock change needed?"/></label>
          <label className="ops-field"><span>Reference number</span><input name="referenceNumber" maxLength={120} placeholder="Optional document or approval reference"/></label>
          {(adjustmentType==='INCREASE' || (adjustmentType==='CORRECTION' && adjustmentDirection==='INCREASE')) && <><label className="ops-field"><span>Batch number</span><input name="batchNumber" maxLength={100} placeholder="Optional supplier batch number"/></label><label className="ops-field"><span>Expiry date</span><input name="expiryDate" type="date" required={Boolean(products.find((product)=>product.id===adjustmentProductId)?.trackExpiry)}/></label></>}
          <label className="ops-field ops-adjustment-notes"><span>Notes</span><textarea name="notes" rows={2} maxLength={2000} placeholder="Additional details (optional)"/></label>
          {(()=>{const stock=rows(data.stock).find((row)=>String(row.productId)===adjustmentProductId);const onHand=stock?.onHandQuantity===null||stock?.onHandQuantity===undefined?Number.NaN:Number(stock.onHandQuantity);const sellable=stock?.sellableQuantity===null||stock?.sellableQuantity===undefined?Number.NaN:Number(stock.sellableQuantity);const quantity=Number(adjustmentQuantity);const increases=adjustmentType==='INCREASE'||(adjustmentType==='CORRECTION'&&adjustmentDirection==='INCREASE');const available=adjustmentType==='DAMAGE'||adjustmentType==='EXPIRY'||adjustmentType==='WASTAGE'?onHand:sellable;const after=onHand+(increases?quantity:-quantity);const unit=String(products.find((product)=>product.id===adjustmentProductId)?.unitSymbol??'');return <div className="ops-adjustment-preview" aria-live="polite"><div><span>Current on hand</span><strong>{Number.isFinite(onHand)?`${onHand} ${unit}`:'Select a product'}</strong></div><div><span>Sellable now</span><strong>{Number.isFinite(sellable)?`${sellable} ${unit}`:'—'}</strong></div><div><span>After adjustment</span><strong className={Number.isFinite(after)&&after<0?'ops-adjustment-invalid':''}>{Number.isFinite(onHand)&&Number.isFinite(quantity)&&quantity>0?`${after} ${unit}`:'—'}</strong></div>{Number.isFinite(available)&&Number.isFinite(quantity)&&quantity>available&&!increases&&<small>Quantity exceeds the available stock for this adjustment type.</small>}</div>;})()}
          <div className="ops-adjustment-actions"><button type="button" className="ops-secondary-button" onClick={()=>setFormOpen(false)} disabled={saving}>Cancel</button><button className="ops-primary-button" type="submit" disabled={saving||!adjustmentProductId}>{saving?'Posting…':'Review and post adjustment'}</button></div>
        </form>
      </section>
    </div>}
    {page==='inventory'&&inventoryEditProduct&&<div className="ops-adjustment-overlay" role="presentation" onMouseDown={(event)=>{if(event.target===event.currentTarget&&!saving)setInventoryEditProduct(null);}}>
      <section className="ops-adjustment-dialog" role="dialog" aria-modal="true" aria-labelledby="inventory-product-edit-title">
        <div className="ops-panel-head"><div><h2 id="inventory-product-edit-title">Edit product details</h2><p>{inventoryEditProduct.sku} · inventory quantities remain ledger-controlled.</p></div><button type="button" className="ops-close" aria-label="Close product editor" disabled={saving} onClick={()=>setInventoryEditProduct(null)}>×</button></div>
        <form className="ops-form-grid" onSubmit={(event)=>void saveInventoryProduct(event)}>
          <label className="ops-field"><span>Product name</span><input name="name" required maxLength={200} defaultValue={inventoryEditProduct.name}/></label>
          <label className="ops-field"><span>Selling price (₹)</span><input name="sellingPrice" type="number" min="0" step="0.01" required defaultValue={inventoryEditProduct.sellingPrice}/></label>
          <label className="ops-field"><span>Reorder threshold</span><input name="reorderLevel" type="number" min="0" step="any" required defaultValue={inventoryEditProduct.reorderLevel}/></label>
          <label className="ops-field"><span>Target stock (optional)</span><input name="targetStock" type="number" min="0" step="any" defaultValue={inventoryEditProduct.targetStock ?? ''}/></label>
          <p className="ops-disclaimer">Product edits are Admin-only. To change on-hand quantity, use Stock adjustment or Stock counts so the inventory ledger stays auditable.</p>
          <div className="ops-adjustment-actions"><button type="button" className="ops-secondary-button" disabled={saving} onClick={()=>setInventoryEditProduct(null)}>Cancel</button><button type="submit" className="ops-primary-button" disabled={saving}>{saving?'Saving…':'Save product'}</button></div>
        </form>
      </section>
    </div>}
    {loading?<div className="ops-loading"><RefreshCw size={18} className="ops-spin"/>Loading verified records…</div>:<>

      {page==='pos'&&<>
        <div className="ops-pos-status"><div><span>Cashier shift</span><strong>{shift?'Open · '+String(shift.shiftNumber??''):'No open shift'}</strong></div>{shift?<button className="ops-secondary-button" onClick={async()=>{const cash=window.prompt('Enter counted closing cash amount');if(cash===null)return;try{await backendRequest('/api/v1/pos/shift/close',{method:'POST',body:JSON.stringify({countedCash:Number(cash)})});message('Cashier shift closed.');await load();}catch(e){setError(e instanceof Error?e.message:'Unable to close shift.');}}}>Close shift</button>:<button className="ops-primary-button" onClick={async()=>{const cash=window.prompt('Enter opening cash amount','0');if(cash===null)return;try{await backendRequest('/api/v1/pos/shift/open',{method:'POST',body:JSON.stringify({openingCash:Number(cash)})});message('Cashier shift opened.');await load();}catch(e){setError(e instanceof Error?e.message:'Unable to open shift.');}}}>Open cashier shift</button>}</div>
        <div className="ops-pos-layout"><div className="ops-panel"><div className="ops-panel-head"><div><h2>Product lookup</h2><p>Search runs against the full server catalog. Scan or enter a barcode/SKU and press Enter.</p></div></div><div className="ops-search"><Search size={17}/><input aria-label="Search products or scan barcode" value={posSearch} onChange={e=>setPosSearch(e.target.value)} onKeyDown={e=>{if(e.key!=='Enter')return;e.preventDefault();void scanPosInput(posSearch);}} placeholder="Search by product name, SKU or barcode"/></div><div className="ops-product-list">{products.map(p=><button key={p.id} className="ops-product-result" onClick={()=>addProductToCart(p)}><span><strong>{p.name}</strong><small>{p.sku} · {p.unitSymbol}</small></span><b>₹{Number(p.sellingPrice).toFixed(2)}</b><PackagePlus size={16}/></button>)}</div></div>
          <div className="ops-panel ops-cart-panel">
            <div className="ops-panel-head"><div><h2>Current bill</h2><p>{cart.length} product line(s)</p></div><ShoppingCart size={20}/></div>
            {cart.length ? cart.map((line) => {
              const step = line.product.allowsFractional ? 1 / (10 ** line.product.decimalPlaces) : 1;
              return <div className="ops-cart-line" key={line.product.id}>
                <div><strong>{line.product.name}</strong><small>{line.product.sku} · ₹{Number(line.product.sellingPrice).toFixed(2)} / {line.product.unitSymbol}</small></div>
                <div className="ops-qty">
                  <button type="button" aria-label={`Decrease ${line.product.name} quantity`} onClick={() => {
                    setCheckoutKey(crypto.randomUUID());
                    setCart((old) => old.map((item) => item.product.id === line.product.id
                      ? { ...item, quantity: Math.max(step, Number((item.quantity - step).toFixed(line.product.decimalPlaces))) }
                      : item));
                  }}>−</button>
                  <input aria-label={`${line.product.name} quantity`} type="number" min={step} step={step} value={line.quantity}
                    onChange={(event) => {
                      const quantity = Number(event.target.value);
                      if (!Number.isFinite(quantity) || quantity <= 0) return;
                      setCheckoutKey(crypto.randomUUID());
                      setCart((old) => old.map((item) => item.product.id === line.product.id ? { ...item, quantity } : item));
                    }}/>
                  <button type="button" aria-label={`Increase ${line.product.name} quantity`} onClick={() => {
                    setCheckoutKey(crypto.randomUUID());
                    setCart((old) => old.map((item) => item.product.id === line.product.id
                      ? { ...item, quantity: Number((item.quantity + step).toFixed(line.product.decimalPlaces)) }
                      : item));
                  }}>+</button>
                  <button type="button" className="ops-remove" aria-label={`Remove ${line.product.name}`} onClick={() => {
                    setCheckoutKey(crypto.randomUUID());
                    setCart((old) => old.filter((item) => item.product.id !== line.product.id));
                  }}>×</button>
                </div>
              </div>;
            }) : <div className="ops-empty">Scan or select products to begin billing.</div>}
            <label className="ops-field" style={{ margin: '14px 0' }}><span>Customer (required for credit/partial payment)</span><select value={posCustomerId} onChange={e=>setPosCustomerId(e.target.value)}><option value="">Walk-in customer · full payment only</option>{posCustomers.map(c=><option key={c.id} value={c.id}>{c.fullName}{c.phone?` · ${c.phone}`:''}</option>)}</select></label>
            <label className="ops-field" style={{ margin: '14px 0' }}><span>Place of supply state code (2 digits)</span><input value={posStateCode} onChange={(event)=>{setPosStateCode(event.target.value.replace(/\D/g,'').slice(0,2));}} inputMode="numeric" pattern="[0-9]{2}" maxLength={2} placeholder="e.g. 33" /></label>
            <div className="ops-cart-total"><span>Estimated total (GST included in prices; rounded to rupee)</span><strong>₹{cartTotal.toFixed(2)}</strong></div>
            <label className="ops-field" style={{ margin: '14px 0' }}><span>Primary tender amount (leave blank for the remaining total)</span><input value={posPaidAmount} onChange={e=>setPosPaidAmount(e.target.value)} type="number" min="0" max={cartTotal.toFixed(2)} step="0.01" placeholder={cartTotal.toFixed(2)} /></label>
            <label className="ops-field ops-checkbox-field" style={{ margin: '8px 0' }}><input type="checkbox" checked={posSplitTender} onChange={e=>setPosSplitTender(e.target.checked)}/><span>Add a second payment method</span></label>
            {posSplitTender&&<div className="ops-form-grid"><label className="ops-field"><span>Second payment method</span><select value={posSecondaryMethod} onChange={e=>setPosSecondaryMethod(e.target.value)}><option value="CASH">Cash</option><option value="UPI">UPI</option><option value="CARD">Card</option><option value="BANK_TRANSFER">Bank transfer</option><option value="CHEQUE">Cheque</option><option value="OTHER">Other</option></select></label><label className="ops-field"><span>Second tender amount</span><input value={posSecondaryAmount} onChange={e=>setPosSecondaryAmount(e.target.value)} type="number" min="0" max={cartTotal.toFixed(2)} step="0.01" placeholder="0.00"/></label></div>}
            <div className="ops-cart-buttons"><button disabled={!shift||!cart.length||saving} onClick={()=>void checkout('CASH')}>Pay cash</button><button disabled={!shift||!cart.length||saving} onClick={()=>void checkout('UPI')}>Pay UPI</button><button disabled={!shift||!cart.length||saving} onClick={()=>void checkout('CARD')}>Pay card</button></div>
            <small className="ops-disclaimer">The server recalculates tax and total, validates stock and posts sale, tender and FEFO movements in one transaction. Partial payment requires a customer and is checked against the server-side credit limit. Cash, UPI, card and other tenders can be split across two methods. The server validates the paid total and customer credit limit.</small>
          </div>
        </div>
      </>}

      {page==='inventory'&&<><MetricCards values={summary}/><div className="ops-tabs">{(tabs.inventory??[]).map(t=><button className={tab===t?'active':''} key={t} onClick={()=>{setTab(t);setFormOpen(false);setPurchaseLineCount(1);}}>{tabLabels[t]}</button>)}</div><div className="ops-toolbar"><div className="ops-search"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Filter visible inventory rows"/></div></div><DataTable data={filteredRows} empty="Stock levels appear after opening stock or a posted goods receipt." onAction={tab==='stockCounts'?(row)=>{if(String(row.status)==='IN_PROGRESS')void backendRequest(`/api/v1/inventory/stock-counts/${String(row.id)}/apply`,{method:'POST'}).then(()=>{message('Physical stock count applied and movement history recorded.');void load();}).catch(e=>setError(e instanceof Error?e.message:'Could not apply stock count.'));}:tab==='main'&&user.permissions.includes('PRODUCT_EDIT')?(row)=>void openInventoryProductEditor(row):undefined} canAction={tab==='main'?()=>user.permissions.includes('PRODUCT_EDIT'):undefined} actionLabel={tab==='stockCounts'?'Apply count':'Edit product'}/></>}

      {page==='suppliers'&&<><div className="ops-toolbar"><div className="ops-search"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search supplier name, code or phone"/></div></div><DataTable data={filteredRows} empty="No supplier records match this search." onChoose={row=>{setSelectedSupplier(row);void backendRequest(`/api/v1/suppliers/${String(row.id)}/history`).then(r=>setSupplierHistory(rows(r))).catch(e=>setError(e instanceof Error?e.message:'Could not load supplier purchase history.'));}} onAction={row=>{const name=window.prompt('Supplier name',String(row.name??''));if(name===null)return;const phone=window.prompt('Phone',String(row.phone??''));if(phone===null)return;const email=window.prompt('Email',String(row.email??''));if(email===null)return;const gstin=window.prompt('GSTIN',String(row.gstin??''));if(gstin===null)return;void backendRequest(`/api/v1/suppliers/${String(row.id)}`,{method:'PUT',body:JSON.stringify({name,phone,email,gstin,paymentTermsDays:Number(row.paymentTermsDays??0),active:row.active})}).then(()=>{message('Supplier details updated.');void load();}).catch(e=>setError(e instanceof Error?e.message:'Could not update supplier.'));}} actionLabel="Edit"/>{selectedSupplier&&<div className="ops-form-panel" style={{marginTop:18}}><div className="ops-panel-head"><div><h2>{String(selectedSupplier.name)} · Purchase history</h2><p>Orders, supplier bills, payments and current outstanding balances.</p></div><button className="ops-close" onClick={()=>{setSelectedSupplier(null);setSupplierHistory([]);}}>×</button></div><DataTable data={supplierHistory} empty="No purchase orders, bills or allocated supplier payments are linked to this supplier."/></div>}</>}

      {page==='purchases'&&<><div className="ops-tabs">{(tabs.purchases??[]).map(t=><button className={tab===t?'active':''} key={t} onClick={()=>{setTab(t);setFormOpen(false);setPurchaseLineCount(1);}}>{tabLabels[t]}</button>)}</div><div className="ops-toolbar"><div className="ops-search"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Filter purchase records"/></div>{tab==='main'&&<button className="ops-secondary-button" onClick={()=>setTab('receipts')}>Receive goods <ArrowDownToLine size={15}/></button>}</div><DataTable data={filteredRows} empty="No purchase documents found." onAction={tab==='main'?(row)=>{if(String(row.status)==='DRAFT')void backendRequest(`/api/v1/purchases/orders/${String(row.id)}/approve`,{method:'POST'}).then(()=>{message('Purchase order approved. It still has no stock impact.');void load();}).catch(e=>setError(e instanceof Error?e.message:'Could not approve purchase order.'));}:tab==='receipts'?(row)=>{if(String(row.status)==='DRAFT')void backendRequest(`/api/v1/purchases/goods-receipts/${String(row.id)}/post`,{method:'POST'}).then(()=>{message('Goods receipt posted; stock batches and movements were created.');void load();}).catch(e=>setError(e instanceof Error?e.message:'Could not post receipt.'));}:tab==='returns'?(row)=>{const id=String(row.id);const action=String(row.status)==='DRAFT'?backendRequest(`/api/v1/purchases/returns/${id}/approve`,{method:'POST'}).then(()=>backendRequest(`/api/v1/purchases/returns/${id}/post`,{method:'POST'})):String(row.status)==='APPROVED'?backendRequest(`/api/v1/purchases/returns/${id}/post`,{method:'POST'}):Promise.resolve();void action.then(()=>{message('Purchase return processed. Stock was reduced and a supplier credit note was created.');void load();}).catch(e=>setError(e instanceof Error?e.message:'Could not post purchase return.'));}:undefined} canAction={row=>tab==='main'?String(row.status)==='DRAFT'&&user.permissions.includes('PERM_PURCHASE_APPROVE'):tab==='receipts'?String(row.status)==='DRAFT'&&user.permissions.includes('PERM_PURCHASE_RECEIVE'):tab==='returns'?String(row.status)==='DRAFT'?user.permissions.includes('PERM_PURCHASE_APPROVE')&&user.permissions.includes('PERM_PURCHASE_RECEIVE'):String(row.status)==='APPROVED'&&user.permissions.includes('PERM_PURCHASE_RECEIVE'):false} actionLabel={tab==='main'?'Approve PO':tab==='receipts'?'Post GRN':tab==='returns'?'Approve / post return':'Open'}/></>}

      {page==='sales'&&selected&&tab==='main'&&<div className="ops-form-panel ops-print-invoice">
        <div className="ops-invoice-store">
          <h2>{String(invoiceShop.legalName??invoiceShop.storeName??'MarketFlow Supermarket')}</h2>
          <strong>Tax Invoice</strong>
          <p>{[invoiceShop.addressLine1,invoiceShop.addressLine2,invoiceShop.city,invoiceShop.district,invoiceShop.state,invoiceShop.postalCode].filter(Boolean).map(String).join(', ')}</p>
          <p>{[invoiceShop.phone,invoiceShop.email].filter(Boolean).map(String).join(' · ')}</p>
        </div>
        <div className="ops-panel-head">
          <div><h2>Invoice · {String(selected.invoiceNumber??'')}</h2><p>{String(selected.customerName??'Walk-in customer')} · {fmt(selected.saleAt)} · {fmt(selected.status)}</p><p>Payment method(s): {String(selected.paymentDetails??'Payment record unavailable')}</p></div>
          <div className="ops-row-actions"><button className="ops-secondary-button" onClick={()=>window.print()}>Print invoice</button>{user.permissions.includes('PERM_RETURNS_CREATE')&&<button className="ops-primary-button" onClick={()=>setFormOpen(true)}>Create return</button>}<button className="ops-close" onClick={()=>{setSelected(null);setSalesItems([]);setFormOpen(false);}}>×</button></div>
        </div>
        <DataTable data={salesItems} empty="No invoice lines were returned by the server."/>
        <div className="ops-invoice-totals">
          <div><span>Subtotal</span><strong>₹{Number(selected.subtotal??0).toFixed(2)}</strong></div>
          <div><span>Discount</span><strong>₹{Number(selected.discountTotal??0).toFixed(2)}</strong></div>
          <div><span>CGST</span><strong>₹{Number(selected.cgstTotal??0).toFixed(2)}</strong></div>
          <div><span>SGST</span><strong>₹{Number(selected.sgstTotal??0).toFixed(2)}</strong></div>
          <div><span>IGST</span><strong>₹{Number(selected.igstTotal??0).toFixed(2)}</strong></div>
          <div><span>Paid</span><strong>₹{Number(selected.paidAmount??0).toFixed(2)}</strong></div>
          <div className="ops-invoice-grand-total"><span>Invoice total</span><strong>₹{Number(selected.grandTotal??0).toFixed(2)}</strong></div>
        </div>
      </div>}
      {page==='sales'&&<><div className="ops-tabs">{(tabs.sales??[]).map(t=><button className={tab===t?'active':''} key={t} onClick={()=>{setTab(t);setSearch('');setSalesPage(0);}}>{tabLabels[t]}</button>)}</div><div className="ops-toolbar"><div className="ops-search"><Search size={16}/><input aria-label="Search invoice or customer" value={search} onChange={e=>{setSearch(e.target.value);setSalesPage(0);}} placeholder="Search invoice or customer"/></div><div className="ops-date-filter"><label>From<input type="date" aria-label="Filter from date" value={salesFromDate} onChange={e=>{setSalesFromDate(e.target.value);setSalesPage(0);}}/></label><label>To<input type="date" aria-label="Filter to date" value={salesToDate} onChange={e=>{setSalesToDate(e.target.value);setSalesPage(0);}}/></label></div></div><DataTable data={tableRows} empty="No sales or returns match the selected search and date range." onChoose={tab==='main'?chooseSale:undefined} onAction={tab==='main'?chooseSale:tab==='returns'&&user.permissions.some(permission=>['PERM_RETURNS_APPROVE','PERM_REFUND_PROCESS'].includes(permission))?row=>{const id=String(row.id);const status=String(row.status);const refundStatus=String(row.refundStatus);const action=status==='DRAFT'&&user.permissions.includes('PERM_RETURNS_APPROVE')?backendRequest(`/api/v1/sales/returns/${id}/approve`,{method:'POST'}).then(()=>{message('Return approved. Process the refund as the next step.');void load();}):status==='APPROVED'&&refundStatus!=='COMPLETED'&&user.permissions.includes('PERM_REFUND_PROCESS')?(()=>{const method=window.prompt('Refund method: CASH, UPI, CARD, BANK_TRANSFER or OTHER','CASH');if(method===null)return Promise.resolve();return backendRequest(`/api/v1/sales/returns/${id}/refund`,{method:'POST',body:JSON.stringify({paymentMethod:method.trim().toUpperCase()})}).then(()=>{message('Refund posted and returned batch disposition recorded.');void load();});})():Promise.resolve();void action.catch(e=>setError(e instanceof Error?e.message:'Could not process sales return.'));}:undefined} canAction={row=>tab==='main'?true:String(row.status)==='DRAFT'?user.permissions.includes('PERM_RETURNS_APPROVE'):String(row.status)==='APPROVED'&&String(row.refundStatus)!=='COMPLETED'&&user.permissions.includes('PERM_REFUND_PROCESS')} actionLabel={row=>tab==='main'?'Generate invoice':String(row.status)==='DRAFT'?'Approve return':'Process refund'}/>{filteredRows.length>0&&<div className="ops-pagination"><span>Showing {salesPage*SALES_PAGE_SIZE+1}–{Math.min((salesPage+1)*SALES_PAGE_SIZE,filteredRows.length)} of {filteredRows.length} {tab==='main'?'sales':'returns'}</span><div><button type="button" disabled={salesPage===0} onClick={()=>setSalesPage(value=>Math.max(0,value-1))}>Previous</button><span>Page {salesPage+1} of {salesPageCount}</span><button type="button" disabled={salesPage+1>=salesPageCount} onClick={()=>setSalesPage(value=>Math.min(salesPageCount-1,value+1))}>Next</button></div></div>}</>}

      {page==='expenses'&&<><div className="ops-toolbar"><button className="ops-secondary-button" onClick={()=>{setFormMode('category');setFormOpen(true);}}>Manage categories</button><div className="ops-date-filter"><label>From<input type="date" value={fromDate} onChange={e=>setFromDate(e.target.value)}/></label><label>To<input type="date" value={toDate} onChange={e=>setToDate(e.target.value)}/></label></div></div><DataTable data={rows(data.expenses)} empty="No expense records exist in the selected date range."/></>}

      {page==='accounts'&&<><div className="ops-tabs">{(tabs.accounts??[]).map(t=><button className={tab===t?'active':''} key={t} onClick={()=>setTab(t)}>{tabLabels[t]}</button>)}</div><div className="ops-toolbar"><div className="ops-date-filter"><label>From<input type="date" value={fromDate} onChange={e=>setFromDate(e.target.value)}/></label><label>To<input type="date" value={toDate} onChange={e=>setToDate(e.target.value)}/></label></div><button className="ops-secondary-button" onClick={()=>{setFormMode('account');setFormOpen(true);}}>Add account <Building2 size={15}/></button><button className="ops-secondary-button" onClick={()=>{setFormMode('default');setPurchaseLineCount(1);setFormOpen(!formOpen);}}>Record transaction <CreditCard size={15}/></button></div><DataTable data={filteredRows} empty="No financial records found."/></>}

      {page==='reports'&&<><div className="ops-report-controls"><label>Report<select value={reportType} onChange={e=>setReportType(e.target.value)}><option value="sales">Sales summary</option><option value="purchases">Purchase summary</option><option value="inventory">Inventory valuation</option>{user.permissions.includes('REPORTS_FINANCIAL_VIEW')&&<option value="profit-loss">Profit & loss</option>}{user.permissions.includes('REPORTS_FINANCIAL_VIEW')&&<option value="gst">Verified GST classification reconciliation</option>}</select></label><label>From<input type="date" value={fromDate} onChange={e=>setFromDate(e.target.value)}/></label><label>To<input type="date" value={toDate} onChange={e=>setToDate(e.target.value)}/></label><button className="ops-primary-button" onClick={()=>void load()}>Run report</button><button className="ops-secondary-button" onClick={()=>exportCsv(reportRows,`${reportType}-${fromDate}-${toDate}.csv`)}><ArrowDownToLine size={15}/>Export CSV</button></div><MetricCards values={obj(report.summary)}/>{typeof report.disclaimer==='string'&&<div className="ops-report-note">{report.disclaimer}</div>}{typeof obj(report.summary).note==='string'&&<div className="ops-report-note">{String(obj(report.summary).note)}</div>}<DataTable data={reportRows} empty="No report rows are available for this period."/></>}

      {page==='settings'&&<SettingsForm settings={obj(data.settings)} onSave={submitForm} saving={saving} field={field} saveButton={saveButton}/ >}

      {page==='purchases'&&formOpen&&<div className="ops-form-panel"><div className="ops-panel-head"><div><h2>{tab==='main'?'Create purchase order':tab==='receipts'?'Create goods receipt draft':'Record purchase bill'}</h2><p>Build multi-line documents. Only posting a verified goods receipt changes stock.</p></div><button className="ops-close" onClick={()=>{setFormOpen(false);setPurchaseLineCount(1);}}>×</button></div><form onSubmit={submitForm} className="ops-form-grid">
        {supplierSelect}
        {tab==='main'?<>{field('Expected date','expectedDate','date',false)}{Array.from({length:purchaseLineCount},(_,i)=><div className="ops-line-item" key={i}><strong>Order line {i+1}</strong>{productSelect}{field('Ordered quantity','quantity','number')}{field('Unit cost','unitCost','number')}</div>)}<button type="button" className="ops-secondary-button" onClick={()=>setPurchaseLineCount(n=>n+1)}>Add another product line</button>{field('Notes','notes','text',false)}{saveButton}</>:tab==='receipts'?<>{field('Delivery note','deliveryNote','text',false)}<label className="ops-field"><span>Purchase order (optional)</span><select name="purchaseOrderId" defaultValue="" onChange={e=>void loadOrderItems(e.target.value)}><option value="">Standalone receipt</option>{rows(data.orders).filter(o=>!['RECEIVED','CANCELLED'].includes(String(o.status))).map(o=><option key={String(o.id)} value={String(o.id)}>{String(o.poNumber)} · {String(o.supplierName)}</option>)}</select></label>{Array.from({length:purchaseLineCount},(_,i)=><div className="ops-line-item" key={i}><strong>Receipt line {i+1}</strong><label className="ops-field"><span>Purchase order line (required when linked)</span><select name="purchaseOrderItemId" defaultValue=""><option value="">Select line / standalone</option>{purchaseOrderItems.map(item=><option key={String(item.id)} value={String(item.id)}>{String(item.sku)} · {String(item.productName)} · remaining {String(item.remainingQuantity)}</option>)}</select></label>{productSelect}{field('Accepted quantity','acceptedQuantity','number')}{field('Rejected quantity','rejectedQuantity','number',false)}{field('Unit cost','unitCost','number')}{field('Batch number','batchNumber','text',false)}{field('Expiry date','expiryDate','date',false)}</div>)}<button type="button" className="ops-secondary-button" onClick={()=>setPurchaseLineCount(n=>n+1)}>Add another receipt line</button>{saveButton}</>:<>{field('Supplier invoice number','supplierInvoiceNumber')}{field('Bill date','billDate','date')}{field('Due date','dueDate','date',false)}<label className="ops-field"><span>Purchase order (optional)</span><select name="purchaseOrderId" defaultValue=""><option value="">No linked PO</option>{rows(data.orders).map(o=><option key={String(o.id)} value={String(o.id)}>{String(o.poNumber)}</option>)}</select></label><label className="ops-field"><span>Posted goods receipt (recommended)</span><select name="goodsReceiptId" defaultValue=""><option value="">No linked GRN</option>{rows(data.receipts).filter(r=>String(r.status)==='POSTED').map(r=><option key={String(r.id)} value={String(r.id)}>{String(r.grnNumber)} · {String(r.supplierName)}</option>)}</select></label>{Array.from({length:purchaseLineCount},(_,i)=><div className="ops-line-item" key={i}><strong>Bill line {i+1}</strong>{productSelect}{field('Line quantity','lineQuantity','number')}{field('Unit cost','lineUnitCost','number')}{field('Line discount','lineDiscount','number',false)}{field('GST rate shown on supplier bill (%)','gstRate','number',false)}{field('CGST amount','lineCgst','number',false)}{field('SGST amount','lineSgst','number',false)}{field('IGST amount','lineIgst','number',false)}</div>)}<button type="button" className="ops-secondary-button" onClick={()=>setPurchaseLineCount(n=>n+1)}>Add another bill line</button><p className="ops-disclaimer">Enter the tax amounts from the supplier invoice. The backend reconciles each line and header total against the entered GST rate and configured product master. This form does not certify legal GST classification.</p>{field('Notes','notes','text',false)}{saveButton}</>}
      </form></div>}

      {page==='inventory'&&formOpen&&tab==='stockCounts'&&<div className="ops-form-panel"><div className="ops-panel-head"><div><h2>Capture physical stock count</h2><p>Count a batch against its system balance. Posting the count writes only the variance to stock_movements.</p></div><button className="ops-close" onClick={()=>setFormOpen(false)}>×</button></div><form onSubmit={submitForm} className="ops-form-grid">{productSelect}<label className="ops-field"><span>Stock batch</span><select name="batchId" required defaultValue=""><option value="">Select batch</option>{rows(data.batches).map(b=><option key={String(b.id)} value={String(b.id)}>{String(b.sku)} · {String(b.batchNumber??'Unlabelled')} · available {String(b.availableQuantity)}</option>)}</select></label>{field('Counted quantity','countedQuantity','number')}{field('Notes','notes','text',false)}{saveButton}</form></div>}

      {page==='suppliers'&&formOpen&&<div className="ops-form-panel"><div className="ops-panel-head"><div><h2>Add supplier</h2><p>Supplier code and name are required.</p></div><button className="ops-close" onClick={()=>setFormOpen(false)}>×</button></div><form onSubmit={submitForm} className="ops-form-grid">{field('Supplier code','supplierCode')}{field('Supplier name','name')}{field('Contact person','contactPerson','text',false)}{field('Phone','phone','tel',false)}{field('Email','email','email',false)}{field('GSTIN','gstin','text',false)}{field('Payment terms (days)','paymentTermsDays','number',false)}{field('Opening balance','openingBalance','number',false)}{saveButton}</form></div>}

      {page==='purchases'&&formOpen&&tab==='returns'&&<div className="ops-form-panel"><div className="ops-panel-head"><div><h2>Create supplier return</h2><p>Select a bill linked to a posted goods receipt. Returns are blocked when the original received stock cannot be traced.</p></div><button className="ops-close" onClick={()=>setFormOpen(false)}>×</button></div><form onSubmit={submitForm} className="ops-form-grid"><label className="ops-field"><span>Supplier</span><select name="supplierId" required value={returnSupplierId} onChange={e=>{setReturnSupplierId(e.target.value);setPurchaseBillItems([]);setReturnBatches([]);setSelectedPurchaseBillItemId('');setSelectedPurchaseBillId('');}}><option value="">Select supplier</option>{suppliers.map(s=><option key={String(s.id)} value={String(s.id)}>{String(s.supplierCode??'')} · {String(s.name??'')}</option>)}</select></label><label className="ops-field"><span>Purchase bill</span><select name="purchaseBillId" required defaultValue="" onChange={e=>void loadPurchaseBillItems(e.target.value)}><option value="">Select bill</option>{rows(data.bills).filter(b=>String(b.status)!=='VOIDED'&&String(b.goodsReceiptStatus)==='POSTED'&&(!returnSupplierId||String(b.supplierId)===returnSupplierId)).map(b=><option key={String(b.id)} value={String(b.id)}>{String(b.billNumber)} · {String(b.supplierName)} · ₹{Number(b.grandTotal??0).toFixed(2)}</option>)}</select></label><label className="ops-field"><span>Purchase bill item</span><select name="purchaseBillItemId" required value={selectedPurchaseBillItemId} onChange={e=>{setSelectedPurchaseBillItemId(e.target.value);const line=purchaseBillItems.find(i=>String(i.id)===e.target.value);void loadPurchaseReturnBatches(String(line?.productId??''));}}><option value="">Select bill line</option>{purchaseBillItems.filter(i=>Number(i.returnableQuantity??0)>0).map(i=><option key={String(i.id)} value={String(i.id)}>{String(i.sku)} · {String(i.productName)} · returnable {String(i.returnableQuantity)}</option>)}</select></label><label className="ops-field"><span>Source stock batch (choose the matching batch when the receipt has multiple batches)</span><select name="stockBatchId" defaultValue=""><option value="">Auto-trace original GRN</option>{returnBatches.map(b=><option key={String(b.id)} value={String(b.id)}>{String(b.batchNumber??'Unlabelled')} · {String(b.grnNumber??'GRN')} · available {String(b.availableQuantity)} · {String(b.status)}</option>)}</select></label>{field('Return quantity','quantity','number')}{field('Tax amount to credit (from source bill)','taxAmount','number',false)}{field('Reason','reason')}{saveButton}</form></div>}

      {page==='expenses'&&formOpen&&<div className="ops-form-panel"><div className="ops-panel-head"><div><h2>{formMode==='category'?'Create expense category':'Record expense'}</h2><p>{formMode==='category'?'Add a category for rent, utilities, transport or another genuine expense type.':'Tax values entered here are recorded as provided; they are not certified GST classifications.'}</p></div><button className="ops-close" onClick={()=>setFormOpen(false)}>×</button></div>{formMode==='category'?<form onSubmit={submitForm} className="ops-form-grid">{field('Category name','name')}{field('Description','description','text',false)}{saveButton}</form>:<form onSubmit={submitForm} className="ops-form-grid"><label className="ops-field"><span>Category</span><select name="categoryId" required defaultValue=""><option value="">Select category</option>{categories.map(c=><option key={String(c.id)} value={String(c.id)}>{String(c.name)}</option>)}</select></label>{field('Expense date','expenseDate','date')}{field('Description','description')}{field('Vendor','vendorName','text',false)}{field('Invoice reference','invoiceReference','text',false)}{field('Amount before tax','amountBeforeTax','number')}{field('Tax amount (as entered)','taxAmount','number',false)}{field('Total amount','totalAmount','number')}{field('Amount paid now','paidAmount','number',false)}<label className="ops-field"><span>Payment method (when paid)</span><select name="paymentMethod"><option>CASH</option><option>UPI</option><option>CARD</option><option>BANK_TRANSFER</option><option>CHEQUE</option><option>OTHER</option></select></label>{accountSelect}{saveButton}</form>}</div>}

      {page==='accounts'&&formOpen&&<div className="ops-form-panel"><div className="ops-panel-head"><div><h2>{formMode==='account'?'Create financial account':'Record financial transaction'}</h2><p>{formMode==='account'?'Register a real cash, bank, UPI or clearing account; opening balances need a verified effective date.':'Every transaction is posted to the selected existing financial account.'}</p></div><button className="ops-close" onClick={()=>setFormOpen(false)}>×</button></div>{formMode==='account'?<form onSubmit={submitForm} className="ops-form-grid">{field('Account code','accountCode')}{field('Account name','accountName')}<label className="ops-field"><span>Account type</span><select name="accountType"><option>CASH</option><option>BANK</option><option>UPI</option><option>CARD_CLEARING</option><option>OTHER</option></select></label>{field('Provider name','providerName','text',false)}{field('Account reference (last digits only)','accountReference','text',false)}{field('Opening balance','openingBalance','number',false)}{field('Opening balance date','openingBalanceDate','date',false)}{saveButton}</form>:<form onSubmit={submitForm} className="ops-form-grid"><label className="ops-field"><span>Transaction type</span><select name="transactionAction"><option value="SUPPLIER_PAYMENT">Supplier payment</option><option value="TRANSFER">Account transfer</option><option value="RECONCILIATION">Account reconciliation</option></select></label><label className="ops-field"><span>Supplier</span><select name="supplierId" defaultValue=""><option value="">Select supplier</option>{suppliers.map(s=><option key={String(s.id)} value={String(s.id)}>{String(s.supplierCode)} · {String(s.name)}</option>)}</select></label><label className="ops-field"><span>Purchase bill to allocate (required for supplier payment)</span><select name="purchaseBillId" defaultValue=""><option value="">Select bill</option>{rows(data.bills).filter(b=>Number(b.outstandingAmount??0)>0).map(b=><option key={String(b.id)} value={String(b.id)}>{String(b.billNumber)} · {String(b.supplierName)} · Due ₹{Number(b.outstandingAmount).toFixed(2)}</option>)}</select></label>{accountSelect}<label className="ops-field"><span>Destination account (transfer)</span><select name="destinationAccountId" defaultValue=""><option value="">Select destination</option>{accounts.map(a=><option key={String(a.id)} value={String(a.id)}>{String(a.accountName)}</option>)}</select></label><label className="ops-field"><span>Source account (transfer)</span><select name="sourceAccountId" defaultValue=""><option value="">Select source</option>{accounts.map(a=><option key={String(a.id)} value={String(a.id)}>{String(a.accountName)}</option>)}</select></label>{field('Amount','amount','number',false)}<label className="ops-field"><span>Payment method</span><select name="paymentMethod"><option>CASH</option><option>UPI</option><option>CARD</option><option>BANK_TRANSFER</option><option>CHEQUE</option><option>OTHER</option></select></label>{field('Reconciliation date','reconciliationDate','date',false)}{field('Counted closing balance','countedClosingBalance','number',false)}{field('Reference','reference','text',false)}{field('Notes','notes','text',false)}{saveButton}</form>}</div>}

      {page==='sales'&&formOpen&&selected&&<div className="ops-form-panel"><div className="ops-panel-head"><div><h2>Create return · {String(selected.invoiceNumber)}</h2><p>Select invoice line and returned quantity. Approval and refund are separate steps.</p></div><button className="ops-close" onClick={()=>{setFormOpen(false);setSelected(null);}}>×</button></div><form onSubmit={async e=>{e.preventDefault();const fd=new FormData(e.currentTarget);try{await backendRequest('/api/v1/sales/returns',{method:'POST',body:JSON.stringify({saleId:selected.id,reason:String(fd.get('reason')),reasonCode:String(fd.get('reasonCode')),items:[{saleItemId:String(fd.get('saleItemId')),quantity:Number(fd.get('quantity')),conditionStatus:String(fd.get('conditionStatus'))}]})});message('Return request created. It requires approval before refund.');setFormOpen(false);setSelected(null);await load();}catch(err){setError(err instanceof Error?err.message:'Could not create return.');}}} className="ops-form-grid"><label className="ops-field"><span>Invoice line</span><select name="saleItemId" required defaultValue=""><option value="">Select item</option>{salesItems.filter(i=>Number(i.alreadyReturned??0)<Number(i.quantity??0)).map(i=><option key={String(i.id)} value={String(i.id)}>{String(i.productName)} · sold {String(i.quantity)} · returned {String(i.alreadyReturned)}</option>)}</select></label>{field('Quantity to return','quantity','number')}{field('Reason','reason') }<label className="ops-field"><span>Reason code</span><select name="reasonCode"><option>OTHER</option><option>DAMAGED</option><option>DEFECTIVE</option><option>WRONG_PRODUCT</option><option>EXPIRED</option><option>QUALITY_ISSUE</option><option>CUSTOMER_CHANGED_MIND</option><option>DUPLICATE_PURCHASE</option><option>BILLING_ERROR</option></select></label><label className="ops-field"><span>Condition</span><select name="conditionStatus"><option>SELLABLE</option><option>DAMAGED</option><option>QUARANTINE</option><option>EXPIRED</option></select></label><button className="ops-primary-button" type="submit">Create return request</button></form></div>}
    </>}
    {checkoutInvoice && <div className="ops-adjustment-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setCheckoutInvoice(null); }}>
      <section className="ops-adjustment-dialog" role="dialog" aria-modal="true" aria-labelledby="checkout-invoice-title">
        <div className="ops-panel-head"><div><h2 id="checkout-invoice-title">Invoice · {String(checkoutInvoice.sale.invoiceNumber ?? '')}</h2><p>Sale completed. Payment methods and any remaining balance are shown below.</p></div><button className="ops-close" aria-label="Close invoice" onClick={() => setCheckoutInvoice(null)}>×</button></div>
        {checkoutInvoice.warning && <div className="ops-alert ops-alert--error" role="alert">{checkoutInvoice.warning}</div>}
        <div className="ops-invoice-store"><h3>{String(obj(data.shop).legalName ?? obj(data.shop).storeName ?? 'MarketFlow Supermarket')}</h3><strong>Tax invoice</strong><p>{String(checkoutInvoice.customerName || 'Walk-in customer')}</p></div>
        <div className="ops-table-wrap"><table className="ops-table"><thead><tr><th>Item</th><th>Qty</th><th>Rate</th><th>GST</th><th>Total</th></tr></thead><tbody>
          {checkoutInvoice.items.map((item, index) => <tr key={String(item.id ?? index)}><td>{String(item.productName ?? '—')}<small>{String(item.sku ?? '')}</small></td><td>{fmt(item.quantity)}</td><td>{inr(Number(item.unitPrice ?? 0))}</td><td>{inr(Number(item.cgstAmount ?? 0) + Number(item.sgstAmount ?? 0) + Number(item.igstAmount ?? 0))}</td><td>{inr(Number(item.lineTotal ?? 0))}</td></tr>)}
          {!checkoutInvoice.items.length && <tr><td colSpan={5} className="ops-empty">No invoice lines are available in this preview.</td></tr>}
        </tbody></table></div>
        <div className="ops-invoice-totals"><div><span>Round-off</span><strong>{inr(Number(checkoutInvoice.sale.roundOff ?? 0))}</strong></div><div><span>Invoice total</span><strong>{inr(Number(checkoutInvoice.sale.grandTotal ?? 0))}</strong></div>
          {checkoutInvoice.payments.map((payment, index) => <div key={`${payment.paymentMethod}-${index}`}><span>{payment.paymentMethod}</span><strong>{inr(payment.amount)}</strong></div>)}
          <div><span>Total paid</span><strong>{inr(checkoutInvoice.paidAmount)}</strong></div><div className="ops-invoice-grand-total"><span>Balance due</span><strong>{inr(checkoutInvoice.dueAmount)}</strong></div>
        </div>
        <div className="ops-adjustment-actions"><button className="ops-secondary-button" onClick={() => setCheckoutInvoice(null)}>Done</button><button className="ops-primary-button" disabled={!checkoutInvoice.items.length} onClick={() => printCheckoutInvoice(checkoutInvoice)}>Print invoice</button></div>
      </section>
    </div>}
  </section>;
}

function SettingsForm({settings,onSave,saving,field,saveButton}:{settings:Row;onSave:(event:FormEvent<HTMLFormElement>)=>void;saving:boolean;field:(label:string,name:string,type?:string,required?:boolean,placeholder?:string)=>ReactElement;saveButton:ReactElement}) {
  if(settings.configured===false) return <div className="ops-form-panel"><div className="ops-panel-head"><div><h2>Configure your single store</h2><p>No shop_settings row exists yet. Enter the store's genuine details to enable billing and sequence generation.</p></div><Building2 size={22}/></div><SettingsFields settings={{}} field={field} saveButton={saveButton} onSave={onSave}/></div>;
  return <><div className="ops-settings-banner"><Settings2 size={18}/><span>One store is configured for this MarketFlow deployment. Multi-store switching is intentionally disabled.</span></div><div className="ops-form-panel"><div className="ops-panel-head"><div><h2>Store profile & invoice settings</h2><p>These details are used by POS invoices, purchase order numbers and goods receipt numbers.</p></div><Building2 size={22}/></div><SettingsFields settings={settings} field={field} saveButton={saveButton} onSave={onSave}/></div><div className="ops-settings-banner"><BadgeCheck size={18}/><span>Backup retention and point-in-time restore are controlled in the Neon project console. This app does not claim to create or verify an external backup file.</span></div></>;
}

function SettingsFields({settings,field,saveButton,onSave}:{settings:Row;field:(label:string,name:string,type?:string,required?:boolean,placeholder?:string)=>ReactElement;saveButton:ReactElement;onSave:(event:FormEvent<HTMLFormElement>)=>void}) {
  const defaults:Record<string,string>={country:'India',currencyCode:'INR',timeZone:'Asia/Kolkata',invoicePrefix:'INV',purchasePrefix:'PO',grnPrefix:'GRN'};
  const requiredFields=new Set(['storeName','phone','email','addressLine1','city','state','stateCode','postalCode']);
  const input=(label:string,name:string,type='text',required=false)=> <label className="ops-field"><span>{label}</span><input name={name} type={type} defaultValue={settings[name]==null?(defaults[name]??''):String(settings[name])} required={required||requiredFields.has(name)} pattern={name==='stateCode'?'[0-9]{2}':undefined} maxLength={name==='stateCode'?2:undefined}/></label>;
  return <><form onSubmit={onSave} className="ops-settings-form">
    <section className="ops-settings-section"><h3>Store and regional settings</h3><p>Store identity and locale used throughout this single-store workspace.</p><div className="ops-settings-fields">{input('Store name','storeName','text',true)}{input('Legal name','legalName')}{input('Country','country')}{input('Currency code','currencyCode')}{input('Time zone','timeZone')}</div></section>
    <section className="ops-settings-section"><h3>Tax registration</h3><p>Registration and place-of-supply details used by billing workflows.</p><div className="ops-settings-fields">{input('GSTIN','gstin')}{input('PAN','pan')}{input('State','state')}{input('State code','stateCode')}</div></section>
    <section className="ops-settings-section"><h3>Contact and address</h3><p>Contact details displayed on store records and receipts.</p><div className="ops-settings-fields">{input('Phone','phone','tel')}{input('Email','email','email')}{input('Address line 1','addressLine1')}{input('Address line 2','addressLine2')}{input('City','city')}{input('District','district')}{input('Postal code','postalCode')}</div></section>
    <section className="ops-settings-section"><h3>Documents and receipts</h3><p>Prefixes and footer text for generated store documents.</p><div className="ops-settings-fields">{input('Invoice prefix','invoicePrefix')}{input('Purchase prefix','purchasePrefix')}{input('GRN prefix','grnPrefix')}{input('Receipt footer','footerMessage')}{input('Logo URL','logoUrl')}</div></section>
    <p className="ops-settings-boundaries">Tax-rate maintenance, payment processing, employee roles and sign-in security use their existing authorized workflows. This screen only reads and saves shop settings; it does not expose credentials.</p>
    {saveButton}
  </form></>;
}

function exportCsv(data:Row[],filename:string) {
  if(!data.length)return;
  const columns=Object.keys(data[0]);
  const escape=(value:unknown)=>`"${String(value??'').replace(/"/g,'""')}"`;
  const csv=[columns.map(escape).join(','),...data.map(row=>columns.map(c=>escape(row[c])).join(','))].join('\r\n');
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download=filename;link.click();URL.revokeObjectURL(url);
}
