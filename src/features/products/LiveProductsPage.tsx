import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import {
  Activity, Archive, ArrowUpFromLine, BadgeIndianRupee, Check, ChevronDown, ChevronLeft, ChevronRight,
  CircleAlert, Download, Edit3, Eye, FileClock, FileSpreadsheet, Filter, History, Package,
  Plus, RefreshCw, Search, ShieldCheck, Tag, Tags, X,
} from 'lucide-react';
import {
  createBackendBrand, createBackendCategory, createBackendProduct,
  createBackendTaxRate, createBackendUnit, getBackendProductPriceHistory, getProductMasters,
  getBackendProduct, listBackendProducts, setBackendProductActive, updateBackendProduct,
} from '../../services/backendApi';
import type { BackendBrand, BackendCategory, BackendPriceHistory, BackendProduct, BackendTaxRate, BackendUnit, ProductWriteRequest } from '../../services/backendApi';
import {
  Button, Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter,
  Input, Textarea, Badge, Select, Table,
  Modal, ConfirmDialog, Tabs, TabList, TabTrigger, TabContent,
  useToast, Avatar, AvatarGroup,
  Skeleton, SkeletonCard, SkeletonTable, SkeletonStatGrid, StatTile, StatTileGrid,
  EmptyState, EmptyStatePresets, Breadcrumb,
  Tooltip, DropdownMenu, DropdownMenuItem,
} from '../../components/ui';
import type { ToastType } from '../../components/ui/Toast';

const currency = (value: number | null | undefined) => value == null ? '—' : new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: 2,
}).format(Number(value));

function profitPerUnit(product: BackendProduct): number | null {
  return product.purchaseCost == null ? null : Number(product.sellingPrice) - Number(product.purchaseCost);
}

function profitMargin(product: BackendProduct): number | null {
  const profit = profitPerUnit(product);
  const selling = Number(product.sellingPrice);
  return profit == null || selling <= 0 ? null : profit / selling * 100;
}

const dateTime = (value: string) => new Intl.DateTimeFormat('en-IN', {
  day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
}).format(new Date(value));

function csvCell(value: unknown) {
  return `"${String(value ?? '').replaceAll('"', '""')}"`;
}

function downloadCsv(filename: string, rows: unknown[][]) {
  const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index] ?? '';
    if (char === '"' && text[index + 1] === '"' && quoted) { cell += '"'; index += 1; }
    else if (char === '"') quoted = !quoted;
    else if (char === ',' && !quoted) { row.push(cell.trim()); cell = ''; }
    else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && text[index + 1] === '\n') index += 1;
      row.push(cell.trim());
      if (row.some((value) => value.length > 0)) rows.push(row);
      row = []; cell = '';
    } else cell += char;
  }
  row.push(cell.trim());
  if (row.some((value) => value.length > 0)) rows.push(row);
  return rows;
}

function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

type Tab = 'products' | 'categories' | 'brands' | 'units' | 'taxes';
type StatusFilter = 'all' | 'active' | 'inactive';

interface ProductForm {
  sku: string;
  name: string;
  description: string;
  categoryId: string;
  brandId: string;
  unitId: string;
  taxRateId: string;
  hsnCode: string;
  purchaseCost: string;
  sellingPrice: string;
  mrp: string;
  reorderLevel: string;
  targetStock: string;
  trackBatch: boolean;
  trackExpiry: boolean;
  weighable: boolean;
  allowPriceOverride: boolean;
  packSizeText: string;
  imageUrl: string;
  barcode: string;
  barcodeType: string;
  active: boolean;
}

function emptyForm(masters?: { categories: BackendCategory[]; brands: BackendBrand[]; units: BackendUnit[] }): ProductForm {
  return {
    sku: '', name: '', description: '', categoryId: masters?.categories[0]?.id ?? '',
    brandId: '', unitId: masters?.units[0]?.id ?? '', taxRateId: '', hsnCode: '',
    purchaseCost: '0', sellingPrice: '', mrp: '', reorderLevel: '0', targetStock: '0',
    trackBatch: true, trackExpiry: false, weighable: false, allowPriceOverride: false,
    packSizeText: '', imageUrl: '', barcode: '', barcodeType: 'EAN13', active: false,
  };
}

function fromProduct(product: BackendProduct): ProductForm {
  return {
    sku: product.sku, name: product.name, description: product.description ?? '',
    categoryId: product.categoryId, brandId: product.brandId ?? '', unitId: product.unitId,
    taxRateId: product.taxRateId ?? '', hsnCode: product.hsnCode ?? '',
    purchaseCost: String(product.purchaseCost ?? 0), sellingPrice: product.sellingPrice == null ? '' : String(product.sellingPrice),
    mrp: product.mrp == null ? '' : String(product.mrp), reorderLevel: String(product.reorderLevel ?? 0),
    targetStock: product.targetStock == null ? '' : String(product.targetStock),
    trackBatch: product.trackBatch, trackExpiry: product.trackExpiry, weighable: product.weighable,
    allowPriceOverride: product.allowPriceOverride, packSizeText: product.packSizeText ?? '',
    imageUrl: product.imageUrl ?? '', barcode: product.barcode ?? '', barcodeType: product.barcodeType ?? 'EAN13', active: product.active,
  };
}

function toPayload(form: ProductForm): ProductWriteRequest {
  return {
    sku: form.sku.trim().toUpperCase(), name: form.name.trim(), description: form.description.trim() || null,
    categoryId: form.categoryId, brandId: form.brandId || null, unitId: form.unitId,
    taxRateId: form.taxRateId || null, hsnCode: form.hsnCode.trim() || null,
    purchaseCost: Number(form.purchaseCost || 0), sellingPrice: Number(form.sellingPrice),
    mrp: form.mrp.trim() ? Number(form.mrp) : null,
    reorderLevel: Number(form.reorderLevel || 0), targetStock: form.targetStock.trim() ? Number(form.targetStock) : null,
    trackBatch: form.trackBatch, trackExpiry: form.trackExpiry, weighable: form.weighable,
    allowPriceOverride: form.allowPriceOverride, packSizeText: form.packSizeText.trim() || null,
    imageUrl: form.imageUrl.trim() || null, barcode: form.barcode.trim() || null,
    barcodeType: form.barcodeType, active: form.active,
  };
}

interface LiveProductsPageProps {
  role: 'ADMIN' | 'MANAGER' | 'CASHIER' | 'INVENTORY_STAFF' | 'ACCOUNTS';
}

export function LiveProductsPage({ role }: LiveProductsPageProps) {
  const isAdmin = role === 'ADMIN';
  const canSeeInactive = role === 'ADMIN' || role === 'MANAGER';
  const [tab, setTab] = useState<Tab>('products');
  const [products, setProducts] = useState<BackendProduct[]>([]);
  const [masters, setMasters] = useState<{ categories: BackendCategory[]; brands: BackendBrand[]; units: BackendUnit[]; taxRates: BackendTaxRate[] }>({ categories: [], brands: [], units: [], taxRates: [] });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const { addToast: toast, toasts } = useToast();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [page, setPage] = useState(0);
  const [pageSize] = useState(50);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [reload, setReload] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<BackendProduct | null>(null);
  const [form, setForm] = useState<ProductForm>(() => emptyForm());
  const [formError, setFormError] = useState('');
  const [historyProduct, setHistoryProduct] = useState<BackendProduct | null>(null);
  const [history, setHistory] = useState<BackendPriceHistory[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [detailsProduct, setDetailsProduct] = useState<BackendProduct | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [masterName, setMasterName] = useState('');
  const [masterCode, setMasterCode] = useState('');
  const [masterSymbol, setMasterSymbol] = useState('');
  const [allowDecimals, setAllowDecimals] = useState(false);
  const [taxName, setTaxName] = useState('');
  const [gstRate, setGstRate] = useState('');
  const [cgstRate, setCgstRate] = useState('');
  const [sgstRate, setSgstRate] = useState('');
  const [igstRate, setIgstRate] = useState('');
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState('');
  const [updateExisting, setUpdateExisting] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((message: string, type: ToastType = 'success') => {
    toast({ title: message, type });
  }, [toast]);

  const loadMasters = useCallback(async () => {
    const result = await getProductMasters();
    setMasters(result);
  }, []);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await listBackendProducts({
        search: search || undefined,
        categoryId: categoryFilter === 'all' ? undefined : categoryFilter,
        active: statusFilter === 'all' ? undefined : statusFilter === 'active',
        page,
        size: pageSize,
      });
      setProducts(response.content);
      setTotalElements(response.totalElements);
      setTotalPages(response.totalPages);
    } catch (err) {
      setError('Failed to load products');
      showToast('Could not fetch products from Neon', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, statusFilter, page, pageSize, showToast]);

  useEffect(() => {
    loadMasters();
  }, [loadMasters]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts, reload]);

  const tabs = useMemo(() => [
    { id: 'products' as Tab, label: 'Products', count: totalElements },
    { id: 'categories' as Tab, label: 'Categories', count: masters.categories.length },
    { id: 'brands' as Tab, label: 'Brands', count: masters.brands.length },
    { id: 'units' as Tab, label: 'Units', count: masters.units.length },
    { id: 'taxes' as Tab, label: 'GST rates', count: masters.taxRates.length },
  ], [masters, totalElements]);

  const handleTabChange = useCallback((key: string) => {
    setTab(key as Tab);
  }, []);

  const canViewCost = isAdmin || role === 'MANAGER' || role === 'ACCOUNTS';

  const productColumns = useMemo(() => [
    { key: 'sku', header: 'SKU', width: '120px' },
    { key: 'name', header: 'Product name', width: '300px', render: (value: unknown, row: BackendProduct) => (
      <div className="product-name-cell">
        <span>{String(value ?? '')}</span>
        {isAdmin && (
          <button
            type="button"
            className="product-row-edit"
            aria-label={`Edit ${row.name}`}
            title={`Edit ${row.name}`}
            onClick={(event) => {
              event.stopPropagation();
              setForm(fromProduct(row));
              setEditing(row);
              setFormError('');
              setFormOpen(true);
            }}
          >
            <Edit3 size={14} />
            <span>Edit</span>
          </button>
        )}
      </div>
    )},
    { key: 'categoryName', header: 'Category', width: '160px' },
    { key: 'brandName', header: 'Brand', width: '140px' },
    { key: 'unitSymbol', header: 'Unit', width: '80px' },
    { key: 'sellingPrice', header: 'Selling price', width: '140px', align: 'right' as const, render: (v: unknown) => currency(v as number | null | undefined) },
    { key: 'mrp', header: 'MRP', width: '120px', align: 'right' as const, render: (v: unknown) => currency(v as number | null | undefined) },
    { key: 'gstRate', header: 'GST %', width: '80px', align: 'center' as const, render: (v: unknown) => v == null ? '—' : `${Number(v)}%` },
    { key: 'active', header: 'Status', width: '110px', align: 'center' as const, render: (v: unknown) => (
      <Badge variant={(v as boolean) ? 'success' : 'warning'} size="sm">{(v as boolean) ? 'Active' : 'Needs review'}</Badge>
    )},
  ], [isAdmin]);

  const addProduct = async () => {
    setForm(emptyForm(masters));
    setEditing(null);
    setFormError('');
    setFormOpen(true);
  };

  const editProduct = async (product: BackendProduct) => {
    setForm(fromProduct(product));
    setEditing(product);
    setFormError('');
    setFormOpen(true);
  };

  const saveProduct = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.sku.trim() || !form.categoryId || !form.unitId || !form.sellingPrice) {
      setFormError('Please fill all required fields');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await updateBackendProduct(editing.id, toPayload(form));
        showToast('Product updated', 'success');
      } else {
        await createBackendProduct(toPayload(form));
        showToast('Product created', 'success');
      }
      setFormOpen(false);
      setReload(r => r + 1);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Save failed';
      setFormError(message);
      showToast(message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const addCategory = async () => {
    if (!masterName.trim()) return;
    await createBackendCategory({ name: masterName.trim(), slug: masterCode.trim() || slugify(masterName) });
    setMasterName('');
    setMasterCode('');
    loadMasters();
    showToast('Category created', 'success');
  };

  const addBrand = async () => {
    if (!masterName.trim()) return;
    await createBackendBrand({ name: masterName.trim() });
    setMasterName('');
    loadMasters();
    showToast('Brand created', 'success');
  };

  const addUnit = async () => {
    if (!masterName.trim() || !masterCode.trim() || !masterSymbol.trim()) return;
    await createBackendUnit({ name: masterName.trim(), code: masterCode.trim().toUpperCase(), symbol: masterSymbol.trim(), allowsFractional: allowDecimals, decimalPlaces: allowDecimals ? 3 : 0 });
    setMasterName('');
    setMasterCode('');
    setMasterSymbol('');
    setAllowDecimals(false);
    loadMasters();
    showToast('Unit created', 'success');
  };

  const addTaxRate = async () => {
    if (!taxName.trim() || !gstRate) return;
    const gstNum = Number(gstRate ?? '0');
    const cgstNum = cgstRate ? Number(cgstRate ?? '0') : 0;
    const sgstNum = sgstRate ? Number(sgstRate ?? '0') : 0;
    const igstNum = igstRate ? Number(igstRate ?? '0') : 0;
    await createBackendTaxRate({ name: taxName.trim(), gstRate: gstNum, cgstRate: cgstNum, sgstRate: sgstNum, igstRate: igstNum });
    setTaxName('');
    setGstRate('');
    setCgstRate('');
    setSgstRate('');
    setIgstRate('');
    loadMasters();
    showToast('GST rate created', 'success');
  };

  const viewDetails = async (product: BackendProduct) => {
    setDetailsProduct(product);
    setDetailsLoading(true);
    try {
      const fresh = await getBackendProduct(product.id);
      setDetailsProduct(fresh);
    } catch {
      // keep the list product as fallback
    } finally {
      setDetailsLoading(false);
    }
  };

  const viewHistory = async (product: BackendProduct) => {
    setHistoryProduct(product);
    setHistoryLoading(true);
    try {
      const result = await getBackendProductPriceHistory(product.id);
      setHistory(result);
    } catch {
      setHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  const exportAllProducts = async () => {
    try {
      showToast('Preparing export…');
      const response = await listBackendProducts({ size: 10000 });
      const headers = ['SKU', 'Name', 'Category', 'Brand', 'Unit', 'Purchase cost', 'Selling price', 'MRP', 'GST %', 'Reorder', 'Target stock', 'Track batch', 'Track expiry', 'Weighable', 'Allow override', 'Pack size', 'HSN', 'Barcode', 'Barcode type', 'Active'];
      const rows = response.content.map((p: BackendProduct) => [
        p.sku, p.name, p.categoryName, p.brandName ?? '', p.unitSymbol,
        p.purchaseCost == null ? '' : String(p.purchaseCost),
        p.sellingPrice == null ? '' : String(p.sellingPrice),
        p.mrp == null ? '' : String(p.mrp),
        p.gstRate == null ? '' : String(p.gstRate),
        String(p.reorderLevel ?? ''),
        p.targetStock == null ? '' : String(p.targetStock),
        p.trackBatch ? 'Yes' : 'No',
        p.trackExpiry ? 'Yes' : 'No',
        p.weighable ? 'Yes' : 'No',
        p.allowPriceOverride ? 'Yes' : 'No',
        p.packSizeText ?? '',
        p.hsnCode ?? '',
        p.barcode ?? '',
        p.barcodeType ?? '',
        p.active ? 'Yes' : 'No',
      ]);
      downloadCsv(`products-${new Date().toISOString().slice(0, 10)}.csv`, [headers, ...rows]);
      showToast('Export downloaded', 'success');
    } catch {
      showToast('Export failed', 'error');
    }
  };

  const handleImport = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const text = ev.target?.result as string;
      const parsed = parseCsv(text);
      if (parsed.length < 2) { showToast('CSV has no data rows', 'error'); return; }
      const header = parsed[0].map(h => h.toLowerCase().trim());
      const required = ['sku', 'name', 'category', 'unit', 'sellingprice'];
      const missing = required.filter(r => !header.includes(r));
      if (missing.length) { showToast(`Missing columns: ${missing.join(', ')}`, 'error'); return; }
      setImporting(true);
      let success = 0, skipped = 0;
      for (let i = 1; i < parsed.length; i += 1) {
        const row = parsed[i];
        if (row.every(c => !c.trim())) continue;
        const get = (key: string) => row[header.indexOf(key)]?.trim() ?? '';
        const sku = get('sku').toUpperCase();
        const name = get('name');
        const category = get('category');
        const unit = get('unit');
        const sellingPrice = get('sellingprice');
        if (!sku || !name || !category || !unit || !sellingPrice) { skipped++; continue; }
        const cat = masters.categories.find(c => c.name.toLowerCase() === category.toLowerCase() || c.slug.toLowerCase() === category.toLowerCase());
        const un = masters.units.find(u => u.name.toLowerCase() === unit.toLowerCase() || u.code.toLowerCase() === unit.toLowerCase() || u.symbol.toLowerCase() === unit.toLowerCase());
        if (!cat || !un) { skipped++; continue; }
        const brand = get('brand') ? masters.brands.find(b => b.name.toLowerCase() === get('brand').toLowerCase()) : null;
        const tax = get('gst') || get('gstrate') ? masters.taxRates.find(t => Number(t.gstRate) === Number(get('gst') || get('gstrate'))) : null;
        const payload: ProductWriteRequest = {
          sku, name,
          description: get('description') || null,
          categoryId: cat.id,
          brandId: brand?.id ?? null,
          unitId: un.id,
          taxRateId: tax?.id ?? null,
          hsnCode: get('hsn') || get('hsncode') || null,
          purchaseCost: Number(get('purchasecost') || get('cost') || 0),
          sellingPrice: Number(sellingPrice),
          mrp: get('mrp') ? Number(get('mrp')) : null,
          reorderLevel: Number(get('reorder') || get('reorderlevel') || 0),
          targetStock: get('targetstock') || get('target') ? Number(get('targetstock') || get('target')) : null,
          trackBatch: get('trackbatch') === 'yes' || get('trackbatch') === 'true',
          trackExpiry: get('trackexpiry') === 'yes' || get('trackexpiry') === 'true',
          weighable: get('weighable') === 'yes' || get('weighable') === 'true',
          allowPriceOverride: get('allowoverride') === 'yes' || get('allowoverride') === 'true',
          packSizeText: get('packsize') || get('pack') || null,
          imageUrl: get('image') || get('imageurl') || null,
          barcode: get('barcode') || get('ean') || null,
          barcodeType: (get('barcodetype') || 'EAN13').toUpperCase(),
          active: get('active') !== 'no' && get('active') !== 'false' && get('active') !== '0',
        };
        try {
          const existing = products.find(p => p.sku === sku);
          if (existing && updateExisting) {
            await updateBackendProduct(existing.id, payload);
          } else if (!existing) {
            await createBackendProduct(payload);
          } else {
            skipped++;
            continue;
          }
          success++;
        } catch {
          skipped++;
        }
      }
      setImporting(false);
      setReload(r => r + 1);
      if (importRef.current) importRef.current.value = '';
      showToast(`Imported ${success} products${skipped ? `, skipped ${skipped}` : ''}`, skipped ? 'warning' : 'success');
    };
    reader.readAsText(file);
  };

  return (
    <section style={{ padding: 'var(--spacing-6)', maxWidth: '1400px', margin: '0 auto' }}>
      <header style={{ marginBottom: 'var(--spacing-6)' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: 'var(--spacing-4)' }}>
          <div>
            <Breadcrumb items={[
              { label: 'Home', href: '/' },
              { label: 'Products' }
            ]} />
            <h1 style={{ fontSize: 'var(--text-3xl)', fontWeight: 700, marginTop: 'var(--spacing-3)', color: 'var(--color-slate-900)' }}>Live product catalogue</h1>
            <p style={{ marginTop: 'var(--spacing-1)', color: 'var(--color-slate-500)', fontSize: 'var(--text-sm)' }}>
              Connected to <strong>Neon PostgreSQL</strong> · Role: <span style={{ textTransform: 'capitalize', fontWeight: 500 }}>{role.toLowerCase().replace('_', ' ')}</span>
            </p>
          </div>
          {isAdmin && (
            <Button variant="primary" onClick={addProduct} leftIcon={<Plus size={15} />}>
              Add product
            </Button>
          )}
        </div>
      </header>

      {error && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', padding: 'var(--spacing-4)', background: 'var(--color-error-50)', border: '1px solid var(--color-error-200)', borderRadius: 'var(--radius-lg)', marginBottom: 'var(--spacing-4)', color: 'var(--color-error-700)' }}>
          <CircleAlert size={20} />
          <span>{error}</span>
          <Button variant="ghost" size="sm" onClick={() => { setReload(r => r + 1); setError(''); }}>Retry</Button>
        </div>
      )}

      {/* Tabs */}
      <Tabs
        tabs={tabs.map((item) => ({
          key: item.id,
          label: item.label,
          badge: item.count,
          children: (
            <div style={{ marginTop: 'var(--spacing-4)' }}>
              {item.id === 'products' && (
                <>
                  {/* Toolbar */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--spacing-3)', marginBottom: 'var(--spacing-4)', alignItems: 'center' }}>
                    <div style={{ position: 'relative', flex: 1, minWidth: 250 }}>
                      <Search size={16} style={{ position: 'absolute', left: 'var(--spacing-3)', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-slate-400)' }} />
                      <input
                        type="search"
                        value={search}
                        onChange={(e) => { setSearch(e.target.value); setPage(0); }}
                        placeholder="Search product, SKU or barcode"
                        style={{ width: '100%', paddingLeft: 'var(--spacing-10)', paddingRight: 'var(--spacing-3)' }}
                        className="input-field"
                      />
                      <kbd style={{ position: 'absolute', right: 'var(--spacing-3)', top: '50%', transform: 'translateY(-50%)', fontSize: 'var(--text-xs)', color: 'var(--color-slate-400)', background: 'var(--color-slate-100)', padding: '0 var(--spacing-1)', borderRadius: 'var(--radius-sm)' }}>⌘K</kbd>
                    </div>
                    <div className="catalog-filter-wrap">
                      <select
                        aria-label="Filter products by category"
                        className="catalog-filter-select"
                        value={categoryFilter}
                        onChange={(event) => { setCategoryFilter(event.target.value); setPage(0); }}
                      >
                        <option value="all">All categories</option>
                        {masters.categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                      </select>
                      <ChevronDown className="catalog-filter-chevron" size={17} aria-hidden="true" />
                    </div>
                    <div className="catalog-filter-wrap catalog-filter-wrap--status">
                      <select
                        aria-label="Filter products by status"
                        className="catalog-filter-select"
                        value={statusFilter}
                        onChange={(event) => { setStatusFilter(event.target.value as StatusFilter); setPage(0); }}
                      >
                        <option value="all">All statuses</option>
                        <option value="active">Active</option>
                        {canSeeInactive && <option value="inactive">Needs review / inactive</option>}
                      </select>
                      <ChevronDown className="catalog-filter-chevron" size={17} aria-hidden="true" />
                    </div>
                    <Button variant="ghost" size="sm" onClick={exportAllProducts} leftIcon={<Download size={15} />}>
                      Export
                    </Button>
                  </div>

                  {isAdmin && (
                    <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', marginBottom: 'var(--spacing-4)', fontSize: 'var(--text-sm)', color: 'var(--color-slate-600)' }}>
                      <input type="checkbox" checked={updateExisting} onChange={(e) => setUpdateExisting(e.target.checked)} />
                      Update existing products when the CSV SKU matches. Price changes will be recorded in history.
                    </label>
                  )}

                  {/* Products Table */}
                  <Card variant="outlined">
                    <CardHeader>
                      <CardTitle>Product catalogue</CardTitle>
                      <CardDescription>Live records from Neon PostgreSQL</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <Table
                        data={products}
                        columns={productColumns}
                        keyExtractor={(row: BackendProduct) => row.sku || row.id || String(row.id)}
                        loading={loading}
                        emptyMessage={loading ? 'Loading catalogue from Neon…' : 'No products match these filters. Try another search or add a product.'}
                        striped
                        hoverable
                        bordered
                      />
                    </CardContent>
                    <CardFooter style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 'var(--spacing-3)', borderTop: '1px solid var(--color-slate-200)' }}>
                      <span style={{ fontSize: 'var(--text-sm)', color: 'var(--color-slate-600)' }}>
                        Showing {products.length ? page * pageSize + 1 : 0}–{page * pageSize + products.length} of {totalElements} products
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)' }}>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={page <= 0 || loading}
                          onClick={() => setPage(v => Math.max(0, v - 1))}
                          aria-label="Previous page"
                        >
                          <ChevronLeft size={15} />
                        </Button>
                        <span style={{ fontSize: 'var(--text-sm)', color: 'var(--color-slate-600)', minWidth: '80px', textAlign: 'center' }}>
                          Page {totalPages === 0 ? 0 : page + 1} of {totalPages}
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={page + 1 >= totalPages || loading}
                          onClick={() => setPage(v => v + 1)}
                          aria-label="Next page"
                        >
                          <ChevronRight size={15} />
                        </Button>
                      </div>
                    </CardFooter>
                  </Card>

                  {!isAdmin && (
                    <div style={{ marginTop: 'var(--spacing-4)', display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', padding: 'var(--spacing-3)', background: 'var(--color-slate-50)', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-slate-200)' }}>
                      <ShieldCheck size={16} style={{ color: 'var(--color-slate-500)' }} />
                      <span style={{ fontSize: 'var(--text-sm)', color: 'var(--color-slate-600)' }}>
                        You can view product details. Only an administrator can add products, change prices or archive records.
                      </span>
                    </div>
                  )}
                </>
              )}
              {item.id === 'categories' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 'var(--spacing-6)' }}>
                  {isAdmin && (
                    <Card variant="outlined">
                      <CardHeader>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)' }}>
                          <div style={{ width: 40, height: 40, borderRadius: 'var(--radius-md)', background: 'var(--color-primary-100)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-primary-700)' }}>
                            <Tags size={18} />
                          </div>
                          <div>
                            <CardTitle>Add category</CardTitle>
                            <CardDescription>Use categories that match the way the store groups its shelves.</CardDescription>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-4)' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--spacing-4)' }}>
                          <Input
                            label="Category name"
                            value={masterName}
                            onChange={(e) => setMasterName(e.target.value)}
                            placeholder="e.g. Cooking essentials"
                            required
                          />
                          <Input
                            label="Category code / slug"
                            value={masterCode}
                            onChange={(e) => setMasterCode(e.target.value)}
                            placeholder="Optional; generated from name"
                          />
                        </div>
                        <Button variant="primary" onClick={addCategory} leftIcon={<Plus size={15} />}>
                          Save category
                        </Button>
                      </CardContent>
                    </Card>
                  )}
                  <Card variant="outlined">
                    <CardHeader>
                      <CardTitle>Categories</CardTitle>
                      <CardDescription>{masters.categories.length} active categories from the database</CardDescription>
                    </CardHeader>
                    <CardContent>
                      {masters.categories.length === 0 ? (
                        <EmptyStatePresets.noData />
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-2)' }}>
                          {masters.categories.map((item) => (
                            <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', padding: 'var(--spacing-3)', background: 'var(--color-slate-50)', borderRadius: 'var(--radius-md)' }}>
                              <Avatar size="md" fallback={item.name.slice(0,1)} />
                              <div style={{ flex: 1 }}>
                                <strong>{item.name}</strong>
                                <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-slate-500)' }}>{item.slug}</div>
                              </div>
                              <Badge variant="success" size="sm">Active</Badge>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              )}
              {item.id === 'brands' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 'var(--spacing-6)' }}>
                  {isAdmin && (
                    <Card variant="outlined">
                      <CardHeader>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)' }}>
                          <div style={{ width: 40, height: 40, borderRadius: 'var(--radius-md)', background: 'var(--color-accent-100)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-accent-700)' }}>
                            <Tag size={18} />
                          </div>
                          <div>
                            <CardTitle>Add brand</CardTitle>
                            <CardDescription>Keep product manufacturer names consistent across the catalogue.</CardDescription>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-4)' }}>
                        <Input
                          label="Brand name"
                          value={masterName}
                          onChange={(e) => setMasterName(e.target.value)}
                          placeholder="e.g. Local producer"
                          required
                        />
                        <Button variant="primary" onClick={addBrand} leftIcon={<Plus size={15} />}>
                          Save brand
                        </Button>
                      </CardContent>
                    </Card>
                  )}
                  <Card variant="outlined">
                    <CardHeader>
                      <CardTitle>Brands &amp; manufacturers</CardTitle>
                      <CardDescription>{masters.brands.length} active brands</CardDescription>
                    </CardHeader>
                    <CardContent>
                      {masters.brands.length === 0 ? (
                        <EmptyStatePresets.noData />
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-2)' }}>
                          {masters.brands.map((item) => (
                            <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', padding: 'var(--spacing-3)', background: 'var(--color-slate-50)', borderRadius: 'var(--radius-md)' }}>
                              <Avatar size="md" fallback={item.name.slice(0,1)} />
                              <div style={{ flex: 1 }}>
                                <strong>{item.name}</strong>
                                <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-slate-500)' }}>{item.description || 'Brand record'}</div>
                              </div>
                              <Badge variant="success" size="sm">Active</Badge>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              )}
              {item.id === 'units' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 'var(--spacing-6)' }}>
                  {isAdmin && (
                    <Card variant="outlined">
                      <CardHeader>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)' }}>
                          <div style={{ width: 40, height: 40, borderRadius: 'var(--radius-md)', background: 'var(--color-success-100)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-success-700)' }}>
                            <Package size={18} />
                          </div>
                          <div>
                            <CardTitle>Add unit</CardTitle>
                            <CardDescription>Configure whether stock quantities allow decimal values.</CardDescription>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-4)' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 'var(--spacing-4)' }}>
                          <Input
                            label="Unit name"
                            value={masterName}
                            onChange={(e) => setMasterName(e.target.value)}
                            placeholder="e.g. Kilogram"
                            required
                          />
                          <Input
                            label="Unit code"
                            value={masterCode}
                            onChange={(e) => setMasterCode(e.target.value)}
                            placeholder="e.g. KG"
                            required
                          />
                          <Input
                            label="Display symbol"
                            value={masterSymbol}
                            onChange={(e) => setMasterSymbol(e.target.value)}
                            placeholder="e.g. kg"
                            required
                          />
                        </div>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', fontSize: 'var(--text-sm)', cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={allowDecimals}
                            onChange={(e) => setAllowDecimals(e.target.checked)}
                            style={{ width: 18, height: 18, accentColor: 'var(--color-primary-600)' }}
                          />
                          Allow decimal quantities
                        </label>
                        <Button variant="primary" onClick={addUnit} leftIcon={<Plus size={15} />}>
                          Save unit
                        </Button>
                      </CardContent>
                    </Card>
                  )}
                  <Card variant="outlined">
                    <CardHeader>
                      <CardTitle>Units of measurement</CardTitle>
                      <CardDescription>{masters.units.length} available units</CardDescription>
                    </CardHeader>
                    <CardContent>
                      {masters.units.length === 0 ? (
                        <EmptyStatePresets.noData />
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-2)' }}>
                          {masters.units.map((item) => (
                            <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', padding: 'var(--spacing-3)', background: 'var(--color-slate-50)', borderRadius: 'var(--radius-md)' }}>
                              <div style={{ width: 44, height: 44, borderRadius: 'var(--radius-md)', background: 'var(--color-primary-100)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-primary-700)', fontWeight: 600, fontSize: 'var(--text-sm)' }}>
                                {item.symbol}
                              </div>
                              <div style={{ flex: 1 }}>
                                <strong>{item.name}</strong>
                                <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-slate-500)' }}>
                                  {item.code} · {item.allowsFractional ? `Up to ${item.decimalPlaces} decimals` : 'Whole quantities only'}
                                </div>
                              </div>
                              <Badge variant="success" size="sm">Active</Badge>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              )}
              {item.id === 'taxes' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 'var(--spacing-6)' }}>
                  {isAdmin && (
                    <Card variant="outlined">
                      <CardHeader>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)' }}>
                          <div style={{ width: 40, height: 40, borderRadius: 'var(--radius-md)', background: 'var(--color-warning-100)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-warning-700)' }}>
                            <BadgeIndianRupee size={18} />
                          </div>
                          <div>
                            <CardTitle>Add GST configuration</CardTitle>
                            <CardDescription>Enter the rates applicable to your products. Confirm classifications and tax treatment with your accountant.</CardDescription>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-4)' }}>
                        <Input
                          label="Tax label"
                          value={taxName}
                          onChange={(e) => setTaxName(e.target.value)}
                          placeholder="e.g. GST 5%"
                          required
                        />
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--spacing-4)' }}>
                          <Input
                            type="number"
                            label="Total GST (%)"
                            value={gstRate}
                            onChange={(e) => setGstRate(e.target.value)}
                            min={0}
                            max={100}
                            step={0.01}
                            required
                          />
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--spacing-4)' }}>
                          <Input
                            type="number"
                            label="CGST (%)"
                            value={cgstRate}
                            onChange={(e) => setCgstRate(e.target.value)}
                            min={0}
                            max={100}
                            step={0.01}
                          />
                          <Input
                            type="number"
                            label="SGST (%)"
                            value={sgstRate}
                            onChange={(e) => setSgstRate(e.target.value)}
                            min={0}
                            max={100}
                            step={0.01}
                          />
                        </div>
                        <Input
                          type="number"
                          label="IGST (%)"
                          value={igstRate}
                          onChange={(e) => setIgstRate(e.target.value)}
                          min={0}
                          max={100}
                          step={0.01}
                        />
                        <Button variant="primary" onClick={addTaxRate} leftIcon={<Plus size={15} />}>
                          Save tax rate
                        </Button>
                      </CardContent>
                    </Card>
                  )}
                  <Card variant="outlined">
                    <CardHeader>
                      <CardTitle>Configured GST rates</CardTitle>
                      <CardDescription>{masters.taxRates.length} active tax configurations</CardDescription>
                    </CardHeader>
                    <CardContent>
                      {masters.taxRates.length === 0 ? (
                        <EmptyStatePresets.noData />
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-2)' }}>
                          {masters.taxRates.map((item) => (
                            <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', padding: 'var(--spacing-3)', background: 'var(--color-slate-50)', borderRadius: 'var(--radius-md)' }}>
                              <Badge variant="primary" size="md">{Number(item.gstRate)}%</Badge>
                              <div style={{ flex: 1 }}>
                                <strong>{item.name}</strong>
                                <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-slate-500)' }}>
                                  CGST {Number(item.cgstRate)}% · SGST {Number(item.sgstRate)}% · IGST {Number(item.igstRate)}%
                                </div>
                              </div>
                              <Badge variant="success" size="sm">Active</Badge>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              )}
            </div>
          )
        }))}
        defaultTab={tab}
        onChange={handleTabChange}
        variant="line"
      />

      {/* Modals */}
      {detailsProduct && (
        <Modal
          isOpen
          onClose={() => setDetailsProduct(null)}
          title="Product Details"
          size="lg"
          description={`${detailsProduct.name} · ${detailsProduct.sku} · ${detailsProduct.categoryName} · ${detailsProduct.unitSymbol}`}
        >
          {detailsLoading ? (
            <SkeletonCard />
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--spacing-4)' }}>
              {canViewCost && (
                <div>
                  <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-slate-500)' }}>Purchase cost</div>
                  <div style={{ fontSize: 'var(--text-lg)', fontWeight: 600, fontFamily: 'var(--font-mono)' }}>{currency(detailsProduct.purchaseCost)}</div>
                </div>
              )}
              <div>
                <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-slate-500)' }}>Selling price</div>
                <div style={{ fontSize: 'var(--text-lg)', fontWeight: 600, fontFamily: 'var(--font-mono)' }}>{currency(detailsProduct.sellingPrice)}</div>
              </div>
              <div>
                <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-slate-500)' }}>MRP</div>
                <div style={{ fontSize: 'var(--text-lg)', fontWeight: 600, fontFamily: 'var(--font-mono)' }}>{currency(detailsProduct.mrp)}</div>
              </div>
              {canViewCost && (
                <>
                  <div>
                    <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-slate-500)' }}>Profit per unit</div>
                    <div style={{ fontSize: 'var(--text-lg)', fontWeight: 600, fontFamily: 'var(--font-mono)', color: profitPerUnit(detailsProduct) != null && profitPerUnit(detailsProduct)! >= 0 ? 'var(--color-success-600)' : 'var(--color-error-600)' }}>
                      {currency(profitPerUnit(detailsProduct))}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-slate-500)' }}>Profit margin</div>
                    <div style={{ fontSize: 'var(--text-lg)', fontWeight: 600 }}>
                      {profitMargin(detailsProduct) == null ? '—' : `${profitMargin(detailsProduct)!.toFixed(2)}%`}
                    </div>
                  </div>
                </>
              )}
              <div>
                <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-slate-500)' }}>GST</div>
                <div style={{ fontSize: 'var(--text-lg)', fontWeight: 600 }}>
                  {detailsProduct.gstRate == null ? 'Not configured' : `${Number(detailsProduct.gstRate)}%`}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-slate-500)' }}>Brand</div>
                <div style={{ fontSize: 'var(--text-lg)', fontWeight: 600 }}>{detailsProduct.brandName || 'Unbranded'}</div>
              </div>
              <div>
                <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-slate-500)' }}>Barcode</div>
                <div style={{ fontSize: 'var(--text-lg)', fontWeight: 600, fontFamily: 'var(--font-mono)' }}>{detailsProduct.barcode || 'Not entered'}</div>
              </div>
              <div>
                <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-slate-500)' }}>HSN code</div>
                <div style={{ fontSize: 'var(--text-lg)', fontWeight: 600 }}>{detailsProduct.hsnCode || 'Not entered'}</div>
              </div>
              <div>
                <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-slate-500)' }}>Status</div>
                <div style={{ fontSize: 'var(--text-lg)', fontWeight: 600 }}>
                  <Badge variant={detailsProduct.active ? 'success' : 'warning'} size="md">
                    {detailsProduct.active ? 'Active' : 'Needs review'}
                  </Badge>
                </div>
              </div>
            </div>
          )}
          {detailsProduct.description && (
            <div style={{ marginTop: 'var(--spacing-6)', paddingTop: 'var(--spacing-4)', borderTop: '1px solid var(--color-slate-200)' }}>
              <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-slate-500)', marginBottom: 'var(--spacing-2)' }}>Description</div>
              <p style={{ color: 'var(--color-slate-700)' }}>{detailsProduct.description}</p>
            </div>
          )}
        </Modal>
      )}

      {formOpen && (
        <Modal
          isOpen
          onClose={() => setFormOpen(false)}
          title={editing ? 'Edit product details' : 'Add a product'}
          description="These details are saved directly to your Neon database."
          size="xl"
        >
          <form onSubmit={saveProduct} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-6)' }}>
            <div>
              <div style={{ fontSize: 'var(--text-xs)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--color-slate-500)', marginBottom: 'var(--spacing-3)' }}>Product identity</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 'var(--spacing-4)' }}>
                <Input
                  label="Product name *"
                  value={form.name}
                  onChange={(e) => setForm(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g. Sona Masoori Rice"
                  required
                  maxLength={180}
                />
                <Input
                  label="SKU / item code *"
                  value={form.sku}
                  onChange={(e) => setForm(prev => ({ ...prev, sku: e.target.value.toUpperCase() }))}
                  placeholder="e.g. RICE-001"
                  required
                  maxLength={64}
                />
                <Select
                  label="Category *"
                  value={form.categoryId}
                  onChange={(value) => setForm(prev => ({ ...prev, categoryId: value as string }))}
                  placeholder="Choose category"
                  required
                  options={[
                    { value: '', label: 'Choose category' },
                    ...masters.categories.map((item) => ({ value: item.id, label: item.name }))
                  ]}
                />
                <Select
                  label="Brand"
                  value={form.brandId}
                  onChange={(value) => setForm(prev => ({ ...prev, brandId: value as string }))}
                  placeholder="No brand / unbranded"
                  options={[
                    { value: '', label: 'No brand / unbranded' },
                    ...masters.brands.map((item) => ({ value: item.id, label: item.name }))
                  ]}
                />
                <Select
                  label="Unit *"
                  value={form.unitId}
                  onChange={(value) => setForm(prev => ({ ...prev, unitId: value as string }))}
                  placeholder="Choose unit"
                  required
                  options={[
                    { value: '', label: 'Choose unit' },
                    ...masters.units.map((item) => ({ value: item.id, label: `${item.name} (${item.symbol})` }))
                  ]}
                />
                <Input
                  label="Pack size"
                  value={form.packSizeText}
                  onChange={(e) => setForm(prev => ({ ...prev, packSizeText: e.target.value }))}
                  placeholder="e.g. 1 kg pouch"
                  maxLength={80}
                />
                <Input
                  label="Barcode / EAN"
                  value={form.barcode}
                  onChange={(e) => setForm(prev => ({ ...prev, barcode: e.target.value.replace(/\s/g, '') }))}
                  placeholder="Scan with a USB barcode reader or type it"
                  maxLength={64}
                  hint="Click this field before scanning. The scanner types the code like a keyboard."
                />
                <Select
                  label="Barcode type"
                  value={form.barcodeType}
                  onChange={(value) => setForm(prev => ({ ...prev, barcodeType: value as string }))}
                  options={[
                    { value: 'EAN13', label: 'EAN-13' },
                    { value: 'EAN8', label: 'EAN-8' },
                    { value: 'UPC_A', label: 'UPC-A' },
                    { value: 'UPC_E', label: 'UPC-E' },
                    { value: 'CODE128', label: 'Code 128' },
                    { value: 'INTERNAL', label: 'Internal label' }
                  ]}
                />
                <Input
                  label="HSN code"
                  value={form.hsnCode}
                  onChange={(e) => setForm(prev => ({ ...prev, hsnCode: e.target.value }))}
                  placeholder="Enter from supplier / tax records"
                  maxLength={16}
                />
                <Textarea
                  label="Description"
                  value={form.description}
                  onChange={(e) => setForm(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Optional product details"
                  rows={2}
                />
              </div>
            </div>

            <div>
              <div style={{ fontSize: 'var(--text-xs)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--color-slate-500)', marginBottom: 'var(--spacing-3)' }}>Prices &amp; tax</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--spacing-4)' }}>
                <Input
                  type="number"
                  label="Purchase cost (INR)"
                  value={form.purchaseCost}
                  onChange={(e) => setForm(prev => ({ ...prev, purchaseCost: e.target.value }))}
                  min={0}
                  step={0.01}
                />
                <Input
                  type="number"
                  label="Selling price (INR) *"
                  value={form.sellingPrice}
                  onChange={(e) => setForm(prev => ({ ...prev, sellingPrice: e.target.value }))}
                  min={0}
                  step={0.01}
                  required
                />
                <Input
                  type="number"
                  label="MRP (INR)"
                  value={form.mrp}
                  onChange={(e) => setForm(prev => ({ ...prev, mrp: e.target.value }))}
                  min={0}
                  step={0.01}
                />
                <Select
                  label="GST configuration"
                  value={form.taxRateId}
                  onChange={(value) => setForm(prev => ({ ...prev, taxRateId: value as string }))}
                  placeholder="Not configured yet"
                  style={{ gridColumn: '1 / -1' }}
                  options={[
                    { value: '', label: 'Not configured yet' },
                    ...masters.taxRates.map((item) => ({ value: item.id, label: `${item.name} · ${Number(item.gstRate)}%` }))
                  ]}
                />
              </div>
            </div>

            <div>
              <div style={{ fontSize: 'var(--text-xs)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--color-slate-500)', marginBottom: 'var(--spacing-3)' }}>Stock rules</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--spacing-4)' }}>
                <Input
                  type="number"
                  label="Reorder level"
                  value={form.reorderLevel}
                  onChange={(e) => setForm(prev => ({ ...prev, reorderLevel: e.target.value }))}
                  min={0}
                  step={0.001}
                />
                <Input
                  type="number"
                  label="Target stock"
                  value={form.targetStock}
                  onChange={(e) => setForm(prev => ({ ...prev, targetStock: e.target.value }))}
                  min={0}
                  step={0.001}
                />
                <Input
                  type="url"
                  label="Product image URL"
                  value={form.imageUrl}
                  onChange={(e) => setForm(prev => ({ ...prev, imageUrl: e.target.value }))}
                  placeholder="https://…"
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--spacing-3)' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', fontSize: 'var(--text-sm)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={form.trackBatch}
                  onChange={(e) => setForm(prev => ({ ...prev, trackBatch: e.target.checked }))}
                />
                Track batches
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', fontSize: 'var(--text-sm)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={form.trackExpiry}
                  onChange={(e) => setForm(prev => ({ ...prev, trackExpiry: e.target.checked }))}
                />
                Track expiry
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', fontSize: 'var(--text-sm)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={form.weighable}
                  onChange={(e) => setForm(prev => ({ ...prev, weighable: e.target.checked }))}
                />
                Weighable item
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', fontSize: 'var(--text-sm)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={form.allowPriceOverride}
                  onChange={(e) => setForm(prev => ({ ...prev, allowPriceOverride: e.target.checked }))}
                />
                Allow cashier price override
              </label>
            </div>

            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--spacing-3)', padding: 'var(--spacing-4)', background: 'var(--color-slate-50)', borderRadius: 'var(--radius-md)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => setForm(prev => ({ ...prev, active: e.target.checked }))}
                style={{ marginTop: '2px' }}
              />
              <div>
                <strong>Make available for billing</strong>
                <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-slate-500)' }}>
                  Requires a configured GST rate and verified product details. Leave unticked while reviewing an imported catalogue entry.
                </div>
              </div>
            </label>

            {formError && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', padding: 'var(--spacing-3)', background: 'var(--color-error-50)', border: '1px solid var(--color-error-200)', borderRadius: 'var(--radius-md)', color: 'var(--color-error-700)' }}>
                <CircleAlert size={16} />
                {formError}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--spacing-3)', paddingTop: 'var(--spacing-4)', borderTop: '1px solid var(--color-slate-200)' }}>
              <Button variant="ghost" onClick={() => setFormOpen(false)} disabled={saving}>
                Cancel
              </Button>
              <Button variant="primary" type="submit" disabled={saving} leftIcon={saving ? undefined : <Check size={15} />}>
                {saving ? 'Saving…' : editing ? 'Save product' : 'Create product'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {historyProduct && (
        <Modal
          isOpen
          onClose={() => setHistoryProduct(null)}
          title="Price history"
          size="lg"
          description={`${historyProduct.name} · ${historyProduct.sku}`}
        >
          {historyLoading ? (
            <SkeletonCard />
          ) : history.length === 0 ? (
            <EmptyStatePresets.noData />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-3)' }}>
              {history.map((item) => (
                <div key={item.id} style={{ display: 'flex', gap: 'var(--spacing-3)', padding: 'var(--spacing-4)', background: 'var(--color-slate-50)', borderRadius: 'var(--radius-md)' }}>
                  <div style={{ width: 40, height: 40, borderRadius: 'var(--radius-md)', background: 'var(--color-primary-100)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-primary-700)', flexShrink: 0 }}>
                    <History size={16} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 'var(--spacing-1)' }}>
                      <strong>{item.changeType.replaceAll('_', ' ')}</strong>
                      <span style={{ fontSize: 'var(--text-sm)', color: 'var(--color-slate-500)' }}>{dateTime(item.effectiveAt)}</span>
                    </div>
                    <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-slate-500)', marginBottom: 'var(--spacing-2)' }}>
                      Changed by {item.changedBy || 'System'} · {item.note || 'Price record'}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--spacing-4)', fontSize: 'var(--text-sm)', fontFamily: 'var(--font-mono)' }}>
                      <span>Purchase {currency(item.oldPurchaseCost)} → {currency(item.newPurchaseCost)}</span>
                      <span>Selling {currency(item.oldSellingPrice)} → {currency(item.newSellingPrice)}</span>
                      <span>MRP {currency(item.oldMrp)} → {currency(item.newMrp)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Modal>
      )}

      {/* Import file input */}
      <input
        type="file"
        ref={importRef}
        accept=".csv"
        onChange={handleImport}
        style={{ display: 'none' }}
      />
    </section>
  );
}
