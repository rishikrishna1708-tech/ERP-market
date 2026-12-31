import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { backendRequest } from '../../services/backendApi';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  Button,
  Input,
  Badge,
  Avatar,
  Table,
  Modal,
  Select,
  Tabs,
  TabList,
  TabTrigger,
  TabContent,
  ToastProvider,
  Tooltip,
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  StatTile,
  StatTileGrid,
  EmptyState,
  EmptyStatePresets,
  Skeleton,
  SkeletonCard,
  SkeletonTable,
  Spinner,
  Divider,
  Label,
  Checkbox,
  Textarea,
  Alert,
  AlertTitle,
  AlertDescription,
  Breadcrumb,
} from '../../components/ui';
import {
  Search,
  ShoppingCart,
  Barcode,
  PackagePlus,
  Minus,
  Plus,
  X,
  CreditCard,
  Smartphone,
  Banknote,
  UserPlus,
  UserCheck,
  UserX,
  Receipt,
  Printer,
  RotateCcw,
  RefreshCw,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Clock,
  DollarSign,
  TrendingUp,
  TrendingDown,
  Settings,
  MoreHorizontal,
  ChevronDown,
  ChevronUp,
  ScanLine,
  Camera,
  Keyboard,
  Zap,
  DollarSign as DollarSignIcon,
  IndianRupee,
  Loader2,
  Maximize2,
  Minimize2,
  LayoutDashboard,
} from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../../components/ui/Toast';
import '../../styles/pos.css';

// Types
interface Product {
  id: string;
  sku: string;
  name: string;
  barcode?: string;
  sellingPrice: number;
  purchaseCost: number;
  unitSymbol: string;
  categoryName?: string;
  brandName?: string;
  taxRate?: number;
  availableQuantity: number;
  batches?: ProductBatch[];
}

interface ProductBatch {
  id: string;
  batchNumber: string;
  expiryDate?: string;
  availableQuantity: number;
  purchaseCost: number;
}

interface CartItem {
  product: Product;
  quantity: number;
  batchAllocations?: BatchAllocation[];
  lineTotal: number;
  lineTax: number;
}

interface BatchAllocation {
  batchId: string;
  batchNumber: string;
  quantity: number;
  expiryDate?: string;
}

interface Customer {
  id: string;
  fullName: string;
  phone?: string;
  email?: string;
  loyaltyTier?: string;
  creditLimit: number;
  outstandingBalance: number;
  availableCredit: number;
}

interface Shift {
  id: string;
  shiftNumber: number;
  openedAt: string;
  openedBy: string;
  openingCash: number;
  status: 'OPEN' | 'CLOSED' | 'RECONCILED';
  closedAt?: string;
  closedBy?: string;
  countedCash?: number;
  expectedCash?: number;
  variance?: number;
}

interface SaleResponse {
  id: string;
  invoiceNumber: string;
  saleAt: string;
  grandTotal: number;
  customerName?: string;
  paymentMethod: string;
  status: string;
}

interface PaymentMethod {
  value: string;
  label: string;
  icon: React.ReactNode;
}

const PAYMENT_METHODS: PaymentMethod[] = [
  { value: 'CASH', label: 'Cash', icon: <Banknote size={16} /> },
  { value: 'UPI', label: 'UPI', icon: <Smartphone size={16} /> },
  { value: 'CARD', label: 'Card', icon: <CreditCard size={16} /> },
  { value: 'BANK_TRANSFER', label: 'Bank Transfer', icon: <Banknote size={16} /> },
  { value: 'CHEQUE', label: 'Cheque', icon: <CreditCard size={16} /> },
  { value: 'OTHER', label: 'Other', icon: <MoreHorizontal size={16} /> },
];

const GST_RATES = [0, 5, 12, 18, 28];

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatDateTime(dateString: string): string {
  try {
    return format(parseISO(dateString), 'dd MMM yyyy, hh:mm a');
  } catch {
    return dateString;
  }
}

function generateIdempotencyKey(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

// Barcode Scanner Hook
function useBarcodeScanner(onScan: (barcode: string) => void) {
  const bufferRef = useRef<string>('');
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isScanningRef = useRef<boolean>(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if user is typing in an input
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') {
        return;
      }

      // Start scanning detection
      if (e.key === 'Enter' && bufferRef.current.length > 0) {
        e.preventDefault();
        const barcode = bufferRef.current;
        bufferRef.current = '';
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        onScan(barcode);
        return;
      }

      // Accumulate characters
      if (e.key.length === 1) {
        bufferRef.current += e.key;
        isScanningRef.current = true;

        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        timeoutRef.current = setTimeout(() => {
          bufferRef.current = '';
          isScanningRef.current = false;
        }, 100); // 100ms timeout between keystrokes
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [onScan]);

  return { isScanning: isScanningRef.current };
}

// Main POS Page Component
export function POSPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { addToast } = useToast();
  const barcodeScannerRef = useRef<HTMLInputElement>(null);

  // State
  const [shift, setShift] = useState<Shift | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [stateCode, setStateCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Payment state
  const [primaryPaymentMethod, setPrimaryPaymentMethod] = useState<'CASH' | 'UPI' | 'CARD' | 'BANK_TRANSFER' | 'CHEQUE' | 'OTHER'>('CASH');
  const [primaryAmount, setPrimaryAmount] = useState<string>('');
  const [splitTender, setSplitTender] = useState(false);
  const [secondaryPaymentMethod, setSecondaryPaymentMethod] = useState<'CASH' | 'UPI' | 'CARD' | 'BANK_TRANSFER' | 'CHEQUE' | 'OTHER'>('UPI');
  const [secondaryAmount, setSecondaryAmount] = useState<string>('');

  // Modal state
  const [showReceiptModal, setShowReceiptModal] = useState<SaleResponse | null>(null);
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [showProductDetails, setShowProductDetails] = useState<Product | null>(null);
  const [showShiftCloseModal, setShowShiftCloseModal] = useState(false);
  const [shiftCloseCash, setShiftCloseCash] = useState<string>('');

  // Scanned products for quick add
  const [recentScans, setRecentScans] = useState<Product[]>([]);

  // Keyboard shortcuts
  const [showShortcuts, setShowShortcuts] = useState(false);

  // Calculated values
  const subtotal = cart.reduce((sum, item) => sum + item.lineTotal, 0);
  const totalTax = cart.reduce((sum, item) => sum + item.lineTax, 0);
  const grandTotal = subtotal + totalTax;
  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const paidTotal = (parseFloat(primaryAmount) || 0) + (parseFloat(secondaryAmount) || 0);
  const changeDue = Math.max(0, paidTotal - grandTotal);
  const balanceDue = Math.max(0, grandTotal - paidTotal);
  const canCheckout = shift?.status === 'OPEN' && cart.length > 0 && balanceDue <= 0.01;

  // Load initial data
  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [shiftRes, productsRes, customersRes] = await Promise.all([
        backendRequest<Shift | null>('/api/v1/pos/shift/current'),
        backendRequest<{ content: Product[] }>('/api/v1/products?active=true&limit=500'),
        backendRequest<{ content: Customer[] }>('/api/v1/customers?active=true&limit=200'),
      ]);

      setShift(shiftRes);
      setProducts(productsRes.content || []);
      setCustomers(customersRes.content || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load POS data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Barcode scan handler
  const handleBarcodeScan = useCallback(async (barcode: string) => {
    const trimmed = barcode.trim();
    if (!trimmed) return;

    try {
      // First try exact match from loaded products
      let product = products.find(p =>
        p.barcode?.toLowerCase() === trimmed.toLowerCase() ||
        p.sku.toLowerCase() === trimmed.toLowerCase()
      );

      // If not found, search backend
      if (!product) {
        const results = await backendRequest<Product>(`/api/v1/products/barcode/${encodeURIComponent(trimmed)}`);
        if (results) {
          product = results;
        }
      }

      if (product) {
        addProductToCart(product);
        setRecentScans(prev => [product, ...prev.filter(p => p.id !== product.id)].slice(0, 5));
        setSuccessMessage(`Added ${product.name} to cart`);
        setTimeout(() => setSuccessMessage(null), 2000);
      } else {
        setError(`Product not found for barcode: ${trimmed}`);
        setTimeout(() => setError(null), 3000);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to scan product');
      setTimeout(() => setError(null), 3000);
    }
  }, [products, backendRequest]);

  // Barcode scanner hook
  useBarcodeScanner(handleBarcodeScan);

  // Add product to cart with FEFO batch allocation
  const addProductToCart = (product: Product, quantity: number = 1) => {
    setCart(prev => {
      const existingIndex = prev.findIndex(item => item.product.id === product.id);
      const availableQty = product.availableQuantity || 0;

      if (existingIndex >= 0) {
        const newQuantity = prev[existingIndex].quantity + quantity;
        if (newQuantity > availableQty) {
          setError(`Only ${availableQty} units available in stock`);
          setTimeout(() => setError(null), 3000);
          return prev;
        }
        return prev.map((item, i) =>
          i === existingIndex
            ? { ...item, quantity: newQuantity, lineTotal: newQuantity * product.sellingPrice, lineTax: calculateTax(newQuantity * product.sellingPrice, product.taxRate || 0) }
            : item
        );
      } else {
        if (quantity > availableQty) {
          setError(`Only ${availableQty} units available in stock`);
          setTimeout(() => setError(null), 3000);
          return prev;
        }
        const lineTotal = quantity * product.sellingPrice;
        const lineTax = calculateTax(lineTotal, product.taxRate || 0);
        return [...prev, { product, quantity, lineTotal, lineTax }];
      }
    });
    setSearchQuery('');
  };

  const calculateTax = (amount: number, taxRate: number): number => {
    return Math.round(amount * (taxRate / 100) * 100) / 100;
  };

  // Update cart quantity
  const updateQuantity = (productId: string, delta: number) => {
    setCart(prev => {
      const item = prev.find(i => i.product.id === productId);
      if (!item) return prev;

      const newQuantity = item.quantity + delta;
      const availableQty = item.product.availableQuantity || 0;

      if (newQuantity <= 0) {
        return prev.filter(i => i.product.id !== productId);
      }

      if (newQuantity > availableQty) {
        setError(`Only ${availableQty} units available in stock`);
        setTimeout(() => setError(null), 3000);
        return prev;
      }

      return prev.map(i =>
        i.product.id === productId
          ? { ...i, quantity: newQuantity, lineTotal: newQuantity * i.product.sellingPrice, lineTax: calculateTax(newQuantity * i.product.sellingPrice, i.product.taxRate || 0) }
          : i
      );
    });
  };

  // Remove from cart
  const removeFromCart = (productId: string) => {
    setCart(prev => prev.filter(i => i.product.id !== productId));
  };

  // Clear cart
  const clearCart = () => {
    if (cart.length === 0) return;
    if (window.confirm('Clear all items from cart?')) {
      setCart([]);
      setSelectedCustomerId('');
      setPrimaryAmount('');
      setSecondaryAmount('');
      setSplitTender(false);
    }
  };

  // Open cashier shift
  const openShift = async () => {
    const cash = window.prompt('Enter opening cash amount', '0');
    if (cash === null) return;

    const openingCash = parseFloat(cash) || 0;
    setSaving(true);
    try {
      await backendRequest('/api/v1/pos/shift/open', {
        method: 'POST',
        body: JSON.stringify({ openingCash }),
      });
      setSuccessMessage('Cashier shift opened successfully');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to open shift');
    } finally {
      setSaving(false);
    }
  };

  // Close cashier shift
  const closeShift = async () => {
    const cash = shiftCloseCash.trim();
    if (!cash) {
      setError('Please enter counted cash amount');
      return;
    }

    const countedCash = parseFloat(cash);
    if (isNaN(countedCash)) {
      setError('Invalid cash amount');
      return;
    }

    setSaving(true);
    try {
      await backendRequest('/api/v1/pos/shift/close', {
        method: 'POST',
        body: JSON.stringify({ countedCash }),
      });
      setSuccessMessage('Cashier shift closed successfully');
      setShowShiftCloseModal(false);
      setShiftCloseCash('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to close shift');
    } finally {
      setSaving(false);
    }
  };

  // Process checkout
  const checkout = async (method: 'CASH' | 'UPI' | 'CARD') => {
    if (!canCheckout) return;

    setSaving(true);
    setError(null);

    try {
      const idempotencyKey = generateIdempotencyKey();

      // Build payment tenders
      const tenders = [];
      const primaryAmt = parseFloat(primaryAmount) || grandTotal;
      tenders.push({
        paymentMethod: primaryPaymentMethod,
        amount: primaryAmt,
        reference: '',
      });

      if (splitTender && secondaryAmount) {
        const secondaryAmt = parseFloat(secondaryAmount) || 0;
        if (secondaryAmt > 0) {
          tenders.push({
            paymentMethod: secondaryPaymentMethod,
            amount: secondaryAmt,
            reference: '',
          });
        }
      }

      // Build cart items for backend
      const items = cart.map(item => ({
        productId: item.product.id,
        quantity: item.quantity,
        unitPrice: item.product.sellingPrice,
        taxRate: item.product.taxRate || 0,
        batchAllocations: item.batchAllocations || [],
      }));

      const response = await backendRequest<SaleResponse>('/api/v1/pos/checkout', {
        method: 'POST',
        headers: {
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify({
          items,
          customerId: selectedCustomerId || undefined,
          stateCode: stateCode || '33', // Default to Tamil Nadu
          tenders,
          notes: '',
        }),
      });

      setSuccessMessage(`Sale completed! Invoice: ${response.invoiceNumber}`);
      setShowReceiptModal(response);
      setCart([]);
      setSelectedCustomerId('');
      setPrimaryAmount('');
      setSecondaryAmount('');
      setSplitTender(false);
      await loadData(); // Refresh shift data

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed');
    } finally {
      setSaving(false);
    }
  };

  // Print receipt
  const printReceipt = (sale: SaleResponse) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const receiptHtml = generateReceiptHtml(sale);
    printWindow.document.write(receiptHtml);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
    setTimeout(() => printWindow.close(), 500);
  };

  const generateReceiptHtml = (sale: SaleResponse): string => {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Receipt - ${sale.invoiceNumber}</title>
        <style>
          body { font-family: monospace; font-size: 12px; width: 300px; margin: 0 auto; padding: 20px; }
          .header { text-align: center; border-bottom: 1px dashed #000; padding-bottom: 10px; margin-bottom: 10px; }
          .store-name { font-size: 16px; font-weight: bold; }
          .details { margin: 10px 0; }
          .line { display: flex; justify-content: space-between; margin: 5px 0; }
          .total { border-top: 1px dashed #000; padding-top: 5px; font-weight: bold; }
          .footer { text-align: center; margin-top: 15px; font-size: 11px; }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="store-name">MarketFlow Supermarket</div>
          <div>Tax Invoice</div>
        </div>
        <div class="details">
          <div class="line"><span>Invoice:</span><span>${sale.invoiceNumber}</span></div>
          <div class="line"><span>Date:</span><span>${formatDateTime(sale.saleAt)}</span></div>
          <div class="line"><span>Customer:</span><span>${sale.customerName || 'Walk-in'}</span></div>
          <div class="line"><span>Payment:</span><span>${sale.paymentMethod}</span></div>
        </div>
        <div class="total">
          <div class="line"><span>Total:</span><span>${formatCurrency(sale.grandTotal)}</span></div>
        </div>
        <div class="footer">
          <div>Thank you for shopping with us!</div>
          <div>Visit again</div>
        </div>
      </body>
      </html>
    `;
  };

  // Filter products for search
  const filteredProducts = products.filter(p =>
    !searchQuery ||
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.barcode?.toLowerCase().includes(searchQuery.toLowerCase())
  ).slice(0, 20);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // F1 - Show shortcuts
      if (e.key === 'F1') {
        e.preventDefault();
        setShowShortcuts(true);
      }
      // Escape - Close modals/clear search
      if (e.key === 'Escape') {
        setShowShortcuts(false);
        setShowCustomerModal(false);
        setShowProductDetails(null);
        setShowShiftCloseModal(false);
        setSearchQuery('');
        if (barcodeScannerRef.current) {
          barcodeScannerRef.current.focus();
        }
      }
      // F2 - Focus search
      if (e.key === 'F2') {
        e.preventDefault();
        barcodeScannerRef.current?.focus();
      }
      // F3 - New customer
      if (e.key === 'F3') {
        e.preventDefault();
        setShowCustomerModal(true);
      }
      // F4 - Checkout
      if (e.key === 'F4' && canCheckout) {
        e.preventDefault();
        checkout('CASH');
      }
      // F5 - Clear cart
      if (e.key === 'F5') {
        e.preventDefault();
        clearCart();
      }
      // F12 - Open/Close shift
      if (e.key === 'F12') {
        e.preventDefault();
        if (shift?.status === 'OPEN') {
          setShowShiftCloseModal(true);
        } else {
          openShift();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [shift?.status, canCheckout, cart.length]);

  // Auto-calculate primary amount when cart changes
  useEffect(() => {
    if (!primaryAmount && cart.length > 0) {
      setPrimaryAmount(grandTotal.toFixed(2));
    }
  }, [grandTotal, cart.length]);

  if (loading) {
    return (
      <div className="pos-page">
        <div className="pos-header-skeleton">
          <Skeleton className="pos-title-skeleton" />
          <Skeleton className="pos-subtitle-skeleton" />
        </div>
        <div className="pos-grid-skeleton">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
        <div className="pos-main-skeleton">
          <SkeletonCard className="pos-left-skeleton" />
          <SkeletonCard className="pos-right-skeleton" />
        </div>
      </div>
    );
  }

  return (
      <div className="pos-page">
        {/* Header */}
        <header className="pos-header">
          <div className="pos-header-left">
            <Breadcrumb items={[
              { label: 'Home', href: '/dashboard', icon: LayoutDashboard },
              { label: 'Operations', href: '/operations?page=pos' },
              { label: 'Point of Sale', current: true },
            ]} className="pos-breadcrumb" />
            <h1 className="pos-title">Point of Sale</h1>
          </div>
          <div className="pos-header-right">
            {/* Shift Status */}
            <Card variant="outlined" className="pos-shift-card">
              <CardContent className="pos-shift-content">
                <div className="pos-shift-indicator">
                  <span className={`pos-shift-dot ${shift?.status === 'OPEN' ? 'open' : 'closed'}`} />
                  <span className="pos-shift-label">
                    {shift?.status === 'OPEN' ? `Shift #${shift.shiftNumber} · Open` : 'No Active Shift'}
                  </span>
                </div>
                {shift?.status === 'OPEN' && (
                  <div className="pos-shift-details">
                    <span>Opened: {formatDateTime(shift.openedAt)}</span>
                    <span>By: {shift.openedBy}</span>
                    <span>Opening Cash: {formatCurrency(shift.openingCash)}</span>
                  </div>
                )}
                <div className="pos-shift-actions">
                  {shift?.status === 'OPEN' ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowShiftCloseModal(true)}
                      leftIcon={<RotateCcw size={14} />}
                    >
                      Close Shift (F12)
                    </Button>
                  ) : (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={openShift}
                      leftIcon={<Plus size={14} />}
                    >
                      Open Shift (F12)
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Quick Stats */}
            <StatTileGrid
              columns={4}
              className="pos-header-stats"
              tiles={[
                {
                  label: 'Items in Cart',
                  value: itemCount,
                  change: cart.length,
                  changeLabel: 'unique products',
                  trend: 'neutral' as const,
                  icon: <ShoppingCart size={20} />,
                },
                {
                  label: 'Subtotal',
                  value: formatCurrency(subtotal),
                  icon: <DollarSignIcon size={20} />,
                },
                {
                  label: 'Tax',
                  value: formatCurrency(totalTax),
                  icon: <Receipt size={20} />,
                },
                {
                  label: 'Grand Total',
                  value: formatCurrency(grandTotal),
                  icon: <Banknote size={20} />,
                },
              ]}
            />
          </div>
        </header>

        {/* Alerts */}
        {(error || successMessage) && (
          <div className="pos-alerts">
            {error && (
              <Alert variant="error" dismissible onDismiss={() => setError(null)}>
                <AlertTitle>Error</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            {successMessage && (
              <Alert variant="success" dismissible onDismiss={() => setSuccessMessage(null)}>
                <AlertTitle>Success</AlertTitle>
                <AlertDescription>{successMessage}</AlertDescription>
              </Alert>
            )}
          </div>
        )}

        {/* Main POS Grid */}
        <main className="pos-main">
          {/* Left Panel - Product Search & Cart */}
          <div className="pos-left-panel">
            {/* Product Search */}
            <Card className="pos-product-search-card">
              <CardHeader>
                <div className="pos-card-header-row">
                  <div>
                    <CardTitle>Product Search</CardTitle>
                    <CardDescription>Search products or scan barcode (F2 to focus)</CardDescription>
                  </div>
                  <div className="pos-search-actions">
                    <Button variant="ghost" size="sm" leftIcon={<ScanLine size={14} />} onClick={() => barcodeScannerRef.current?.focus()}>
                      Scan Barcode
                    </Button>
                    <Button variant="ghost" size="sm" leftIcon={<Keyboard size={14} />} onClick={() => setShowShortcuts(true)}>
                      Shortcuts (F1)
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="pos-search-input-wrapper">
                  <Search className="pos-search-icon" />
                  <Input
                    ref={barcodeScannerRef}
                    placeholder="Type product name, SKU, or scan barcode..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && searchQuery.trim()) {
                        const term = searchQuery.trim().toLowerCase();
                        const exact = products.find(p =>
                          p.sku.toLowerCase() === term ||
                          (p.barcode || '').toLowerCase() === term
                        );
                        if (exact) {
                          addProductToCart(exact);
                        }
                      }
                    }}
                    leftElement={<Search size={18} />}
                  />
                </div>

                {/* Recent Scans */}
                {recentScans.length > 0 && (
                  <div className="pos-recent-scans">
                    <span className="pos-section-label">Recent Scans</span>
                    <div className="pos-recent-list">
                      {recentScans.map(p => (
                        <button
                          key={p.id}
                          className="pos-recent-item"
                          onClick={() => addProductToCart(p)}
                        >
                          <span className="pos-recent-name">{p.name}</span>
                          <span className="pos-recent-price">{formatCurrency(p.sellingPrice)}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Product Results */}
                <div className="pos-product-results">
                  {filteredProducts.length === 0 && searchQuery ? (
                    <EmptyStatePresets.noResults
                      onClearFilters={() => setSearchQuery('')}
                    />
                  ) : filteredProducts.length === 0 && !searchQuery ? (
                    <EmptyStatePresets.noProducts />
                  ) : (
                    <div className="pos-product-grid">
                      {filteredProducts.map(product => (
                        <button
                          key={product.id}
                          className="pos-product-card"
                          onClick={() => addProductToCart(product)}
                          onContextMenu={(e) => {
                            e.preventDefault();
                            setShowProductDetails(product);
                          }}
                        >
                          <div className="pos-product-info">
                            <strong>{product.name}</strong>
                            <span className="pos-product-meta">
                              {product.sku} · {product.unitSymbol} · Stock: {product.availableQuantity}
                            </span>
                            {product.categoryName && (
                              <span className="pos-product-category">{product.categoryName}</span>
                            )}
                          </div>
                          <div className="pos-product-price-row">
                            <span className="pos-product-price">{formatCurrency(product.sellingPrice)}</span>
                            <PackagePlus size={16} className="pos-add-icon" />
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Cart */}
            <Card className="pos-cart-card">
              <CardHeader>
                <div className="pos-card-header-row">
                  <div>
                    <CardTitle>Current Bill</CardTitle>
                    <CardDescription>{cart.length} product line(s) · {itemCount} total items</CardDescription>
                  </div>
                  {cart.length > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={clearCart}
                      leftIcon={<RotateCcw size={14} />}
                    >
                      Clear Cart (F5)
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {cart.length === 0 ? (
                  <EmptyStatePresets.noData />
                ) : (
                  <>
                    <div className="pos-cart-items">
                      {cart.map((item, index) => (
                        <div key={item.product.id} className="pos-cart-item">
                          <div className="pos-cart-item-info">
                            <div className="pos-cart-item-name">
                              <strong>{item.product.name}</strong>
                              <span className="pos-cart-item-meta">{item.product.sku} · {item.product.unitSymbol}</span>
                            </div>
                            <div className="pos-cart-item-price">
                              {formatCurrency(item.product.sellingPrice)} × {item.quantity} = {formatCurrency(item.lineTotal)}
                            </div>
                          </div>
                          <div className="pos-cart-item-controls">
                            <Button
                              variant="outline"
                              size="xs"
                              onClick={() => updateQuantity(item.product.id, -1)}
                              aria-label="Decrease quantity"
                            >
                              <Minus size={14} />
                            </Button>
                            <span className="pos-cart-qty">{item.quantity}</span>
                            <Button
                              variant="outline"
                              size="xs"
                              onClick={() => updateQuantity(item.product.id, 1)}
                              disabled={item.quantity >= (item.product.availableQuantity || 0)}
                              aria-label="Increase quantity"
                            >
                              <Plus size={14} />
                            </Button>
                            <Button
                              variant="ghost"
                              size="xs"
                              onClick={() => removeFromCart(item.product.id)}
                              className="pos-remove-btn"
                              aria-label="Remove item"
                            >
                              <X size={14} />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Customer Selection */}
                    <Divider className="pos-divider" />
                    <div className="pos-customer-section">
                      <Label htmlFor="pos-customer">Customer (required for credit/partial payment)</Label>
                      <Select
                        value={selectedCustomerId}
                        onChange={(value) => setSelectedCustomerId(typeof value === 'string' ? value : '')}
                        placeholder="Walk-in customer · full payment only"
                        searchable
                        clearable
                        options={[
                          { value: '', label: 'Walk-in Customer', description: 'Full payment only' },
                          ...customers.map(c => ({
                            value: c.id,
                            label: c.fullName,
                            description: c.phone
                          }))
                        ]}
                      />

                      {selectedCustomerId && (() => {
                          const customer = customers.find(c => c.id === selectedCustomerId);
                          if (!customer) return null;
                          return (
                            <div className="pos-customer-info">
                              <span className="pos-customer-credit">
                                Credit Limit: {formatCurrency(customer.creditLimit)} ·
                                Outstanding: {formatCurrency(customer.outstandingBalance)} ·
                                Available: {formatCurrency(customer.availableCredit)}
                              </span>
                              {customer.availableCredit < grandTotal && (
                                <Alert variant="warning" className="pos-credit-warning">
                                  <AlertTriangle className="h-4 w-4" />
                                  <AlertDescription>
                                    Customer's available credit ({formatCurrency(customer.availableCredit)}) is less than grand total ({formatCurrency(grandTotal)})
                                  </AlertDescription>
                                </Alert>
                              )}
                            </div>
                          );
                        })()}
                    </div>

                    {/* State Code */}
                    <div className="pos-state-code">
                      <Label htmlFor="pos-state-code">Place of Supply State Code (2 digits)</Label>
                      <Input
                        id="pos-state-code"
                        value={stateCode}
                        onChange={(e) => setStateCode(e.target.value.replace(/\D/g, '').slice(0, 2))}
                        placeholder="e.g. 33"
                        inputMode="numeric"
                        pattern="[0-9]{2}"
                        maxLength={2}
                      />
                    </div>

                    {/* Totals */}
                    <Divider className="pos-divider" />
                    <div className="pos-totals">
                      <div className="pos-total-row">
                        <span>Subtotal</span>
                        <span>{formatCurrency(subtotal)}</span>
                      </div>
                      <div className="pos-total-row">
                        <span>Tax (GST)</span>
                        <span>{formatCurrency(totalTax)}</span>
                      </div>
                      <div className="pos-total-row pos-grand-total">
                        <span>Grand Total</span>
                        <span>{formatCurrency(grandTotal)}</span>
                      </div>
                    </div>

                    {/* Payment Section */}
                    <Divider className="pos-divider" />
                    <div className="pos-payment-section">
                      <h4 className="pos-section-title">Payment</h4>

                      <div className="pos-payment-methods">
                        <div className="pos-payment-method">
                          <Label>Primary Payment Method</Label>
                          <Select
                            value={primaryPaymentMethod}
                            onChange={(value) => value && setPrimaryPaymentMethod(value as 'CASH' | 'UPI' | 'CARD' | 'BANK_TRANSFER' | 'CHEQUE' | 'OTHER')}
                            options={PAYMENT_METHODS.map(m => ({ value: m.value, label: m.label, icon: m.icon }))}
                          />
                        </div>

                        <div className="pos-payment-amount">
                          <Label htmlFor="pos-primary-amount">Primary Amount (leave blank for remaining total)</Label>
                          <Input
                            id="pos-primary-amount"
                            type="number"
                            step="0.01"
                            min="0"
                            value={primaryAmount}
                            onChange={(e) => setPrimaryAmount(e.target.value)}
                            placeholder={grandTotal.toFixed(2)}
                          />
                        </div>
                      </div>

                      <div className="pos-split-tender">
                        <Label className="pos-checkbox-label">
                          <Checkbox
                            checked={splitTender}
                            onChange={(e) => setSplitTender(e.target.checked)}
                          />
                          <span>Add a second payment method (split tender)</span>
                        </Label>
                      </div>

                      {splitTender && (
                        <div className="pos-secondary-payment">
                          <div className="pos-payment-method">
                            <Label>Second Payment Method</Label>
                            <Select
                              value={secondaryPaymentMethod}
                              onChange={(value) => value && setSecondaryPaymentMethod(value as 'CASH' | 'UPI' | 'CARD' | 'BANK_TRANSFER' | 'CHEQUE' | 'OTHER')}
                              options={PAYMENT_METHODS.map(m => ({ value: m.value, label: m.label, icon: m.icon }))}
                            />
                          </div>
                          <div className="pos-payment-amount">
                            <Label htmlFor="pos-secondary-amount">Second Amount</Label>
                            <Input
                              id="pos-secondary-amount"
                              type="number"
                              step="0.01"
                              min="0"
                              value={secondaryAmount}
                              onChange={(e) => setSecondaryAmount(e.target.value)}
                              placeholder="0.00"
                            />
                          </div>
                        </div>
                      )}

                      {/* Payment Summary */}
                      <div className="pos-payment-summary">
                        <div className="pos-payment-row">
                          <span>Amount Due</span>
                          <span className={balanceDue > 0 ? 'pos-due' : 'pos-paid'}>{formatCurrency(balanceDue)}</span>
                        </div>
                        <div className="pos-payment-row">
                          <span>Paid</span>
                          <span>{formatCurrency(paidTotal)}</span>
                        </div>
                        {changeDue > 0 && (
                          <div className="pos-payment-row pos-change">
                            <span>Change Due</span>
                            <span>{formatCurrency(changeDue)}</span>
                          </div>
                        )}
                      </div>

                      {/* Checkout Buttons */}
                      <div className="pos-checkout-buttons">
                        <Button
                          variant="primary"
                          size="lg"
                          className="pos-checkout-btn pos-cash-btn"
                          onClick={() => checkout('CASH')}
                          disabled={!canCheckout || saving}
                          loading={saving}
                          leftIcon={<Banknote size={18} />}
                        >
                          Pay Cash (F4)
                        </Button>
                        <Button
                          variant="secondary"
                          size="lg"
                          className="pos-checkout-btn pos-upi-btn"
                          onClick={() => checkout('UPI')}
                          disabled={!canCheckout || saving}
                          loading={saving}
                          leftIcon={<Smartphone size={18} />}
                        >
                          Pay UPI
                        </Button>
                        <Button
                          variant="secondary"
                          size="lg"
                          className="pos-checkout-btn pos-card-btn"
                          onClick={() => checkout('CARD')}
                          disabled={!canCheckout || saving}
                          loading={saving}
                          leftIcon={<CreditCard size={18} />}
                        >
                          Pay Card
                        </Button>
                      </div>

                      <p className="pos-disclaimer">
                        The server recalculates tax and total, validates stock and posts sale, tender and FEFO movements in one transaction.
                        Partial payment requires a customer and is checked against the server-side credit limit.
                      </p>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Panel - Quick Actions & Info */}
          <div className="pos-right-panel">
            {/* Quick Actions */}
            <Card className="pos-quick-actions-card">
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
                <CardDescription>Common POS operations</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="pos-action-grid">
                  <Button
                    variant="outline"
                    className="pos-action-btn"
                    onClick={() => setShowCustomerModal(true)}
                    leftIcon={<UserPlus size={18} />}
                  >
                    New Customer
                  </Button>
                  <Button
                    variant="outline"
                    className="pos-action-btn"
                    onClick={() => navigate('/customers')}
                    leftIcon={<UserCheck size={18} />}
                  >
                    Customer Lookup
                  </Button>
                  <Button
                    variant="outline"
                    className="pos-action-btn"
                    onClick={() => navigate('/products')}
                    leftIcon={<PackagePlus size={18} />}
                  >
                    Product Catalog
                  </Button>
                  <Button
                    variant="outline"
                    className="pos-action-btn"
                    onClick={() => navigate('/operations?page=sales')}
                    leftIcon={<Receipt size={18} />}
                  >
                    Sales History
                  </Button>
                  <Button
                    variant="outline"
                    className="pos-action-btn"
                    onClick={() => navigate('/operations?page=inventory')}
                    leftIcon={<TrendingUp size={18} />}
                  >
                    Stock Check
                  </Button>
                  <Button
                    variant="outline"
                    className="pos-action-btn"
                    onClick={() => navigate('/operations?page=reports')}
                    leftIcon={<Settings size={18} />}
                  >
                    Reports
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Cart Summary */}
            {cart.length > 0 && (
              <Card className="pos-summary-card">
                <CardHeader>
                  <CardTitle>Bill Summary</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="pos-summary-stats">
                    <StatTile
                      label="Unique Items"
                      value={cart.length}
                      icon={<PackagePlus size={18} />}
                      size="sm"
                    />
                    <StatTile
                      label="Total Qty"
                      value={itemCount}
                      icon={<ShoppingCart size={18} />}
                      size="sm"
                    />
                    <StatTile
                      label="Subtotal"
                      value={formatCurrency(subtotal)}
                      icon={<IndianRupee size={18} />}
                      size="sm"
                    />
                    <StatTile
                      label="Total"
                      value={formatCurrency(grandTotal)}
                      icon={<IndianRupee size={18} />}
                      size="sm"
                      iconBg="primary"
                    />
                  </div>

                  {selectedCustomerId && (
                    <div className="pos-selected-customer">
                      <Label>Selected Customer</Label>
                      {(() => {
                        const customer = customers.find(c => c.id === selectedCustomerId);
                        return customer ? (
                          <div className="pos-customer-summary">
                            <Avatar
                              src={undefined}
                              alt={customer.fullName}
                              size="sm"
                            />
                            <div>
                              <strong>{customer.fullName}</strong>
                              <span>{customer.phone || 'No phone'}</span>
                            </div>
                          </div>
                        ) : null;
                      })()}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Keyboard Shortcuts Reference */}
            <Card className="pos-shortcuts-card">
              <CardHeader>
                <CardTitle>Keyboard Shortcuts</CardTitle>
                <CardDescription>Speed up your checkout</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="pos-shortcuts-list">
                  <div className="pos-shortcut-row">
                    <kbd>F1</kbd> <span>Show shortcuts</span>
                  </div>
                  <div className="pos-shortcut-row">
                    <kbd>F2</kbd> <span>Focus search / scan barcode</span>
                  </div>
                  <div className="pos-shortcut-row">
                    <kbd>F3</kbd> <span>New customer</span>
                  </div>
                  <div className="pos-shortcut-row">
                    <kbd>F4</kbd> <span>Quick checkout (Cash)</span>
                  </div>
                  <div className="pos-shortcut-row">
                    <kbd>F5</kbd> <span>Clear cart</span>
                  </div>
                  <div className="pos-shortcut-row">
                    <kbd>Esc</kbd> <span>Close modals / clear search</span>
                  </div>
                  <div className="pos-shortcut-row">
                    <kbd>F12</kbd> <span>Open/Close shift</span>
                  </div>
                  <div className="pos-shortcut-row">
                    <kbd>Enter</kbd> <span>Add product from search</span>
                  </div>
                  <div className="pos-shortcut-row">
                    <kbd>↑/↓</kbd> <span>Navigate product list</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </main>

        {/* Modals */}
        {/* Receipt Modal */}
        {showReceiptModal && (
          <Modal
            isOpen={!!showReceiptModal}
            onClose={() => setShowReceiptModal(null)}
            size="lg"
            title={`Sale Complete - ${showReceiptModal.invoiceNumber}`}
            description="Sale has been processed successfully"
          >
            <div className="pos-receipt-modal">
              <div className="pos-receipt-preview">
                <div className="pos-receipt-header">
                  <h3>MarketFlow Supermarket</h3>
                  <p>Tax Invoice</p>
                </div>
                <div className="pos-receipt-details">
                  <div><strong>Invoice:</strong> {showReceiptModal.invoiceNumber}</div>
                  <div><strong>Date:</strong> {formatDateTime(showReceiptModal.saleAt)}</div>
                  <div><strong>Customer:</strong> {showReceiptModal.customerName || 'Walk-in Customer'}</div>
                  <div><strong>Payment:</strong> {showReceiptModal.paymentMethod}</div>
                  <div><strong>Status:</strong> {showReceiptModal.status}</div>
                </div>
                <div className="pos-receipt-total">
                  <span>Grand Total</span>
                  <strong>{formatCurrency(showReceiptModal.grandTotal)}</strong>
                </div>
              </div>
              <div className="pos-receipt-actions">
                <Button variant="outline" onClick={() => printReceipt(showReceiptModal)} leftIcon={<Printer size={16} />}>
                  Print Receipt
                </Button>
                <Button variant="primary" onClick={() => setShowReceiptModal(null)} leftIcon={<CheckCircle size={16} />}>
                  Done
                </Button>
              </div>
            </div>
          </Modal>
        )}

        {/* Customer Modal */}
        {showCustomerModal && (
          <Modal
            isOpen={showCustomerModal}
            onClose={() => setShowCustomerModal(false)}
            size="lg"
            title="Add New Customer"
            description="Create a new customer record for loyalty and credit tracking"
          >
            <CustomerForm onClose={setShowCustomerModal} onSuccess={loadData} backendRequest={backendRequest} />
          </Modal>
        )}

        {/* Product Details Modal */}
        {showProductDetails && (
          <Modal
            isOpen={!!showProductDetails}
            onClose={() => setShowProductDetails(null)}
            size="md"
            title={showProductDetails.name}
            description={`SKU: ${showProductDetails.sku}`}
          >
            <div className="pos-product-details-modal">
              <div className="pos-product-detail-row">
                <span>Selling Price</span>
                <strong>{formatCurrency(showProductDetails.sellingPrice)}</strong>
              </div>
              <div className="pos-product-detail-row">
                <span>Purchase Cost</span>
                <strong>{formatCurrency(showProductDetails.purchaseCost)}</strong>
              </div>
              <div className="pos-product-detail-row">
                <span>Available Stock</span>
                <strong>{showProductDetails.availableQuantity} {showProductDetails.unitSymbol}</strong>
              </div>
              <div className="pos-product-detail-row">
                <span>Category</span>
                <strong>{showProductDetails.categoryName || 'N/A'}</strong>
              </div>
              <div className="pos-product-detail-row">
                <span>Brand</span>
                <strong>{showProductDetails.brandName || 'N/A'}</strong>
              </div>
              <div className="pos-product-detail-row">
                <span>Tax Rate</span>
                <strong>{showProductDetails.taxRate || 0}%</strong>
              </div>
              {showProductDetails.barcode && (
                <div className="pos-product-detail-row">
                  <span>Barcode</span>
                  <strong>{showProductDetails.barcode}</strong>
                </div>
              )}
              {showProductDetails.batches && showProductDetails.batches.length > 0 && (
                <div className="pos-batches-section">
                  <h4>Available Batches</h4>
                  <Table
                    columns={[
                      { key: 'batchNumber', header: 'Batch Number' },
                      { key: 'expiryDate', header: 'Expiry Date' },
                      { key: 'availableQuantity', header: 'Qty' },
                      { key: 'purchaseCost', header: 'Cost' },
                    ]}
                    data={showProductDetails.batches.map(b => ({
                      ...b,
                      expiryDate: b.expiryDate ? formatDateTime(b.expiryDate) : 'No expiry',
                      purchaseCost: formatCurrency(b.purchaseCost),
                    }))}
                    keyExtractor={(row) => row.id}
                  />
                </div>
              )}
              <div className="pos-modal-actions">
                <Button onClick={() => addProductToCart(showProductDetails)} leftIcon={<PackagePlus size={16} />}>
                  Add to Cart
                </Button>
              </div>
            </div>
          </Modal>
        )}

        {/* Shift Close Modal */}
        {showShiftCloseModal && (
          <Modal
            isOpen={showShiftCloseModal}
            onClose={() => setShowShiftCloseModal(false)}
            size="md"
            title="Close Cashier Shift"
            description="Enter the counted cash amount to close the shift"
          >
            <div className="pos-shift-close-modal">
              {shift && (
                <div className="pos-shift-summary">
                  <div className="pos-shift-summary-row">
                    <span>Shift Number</span>
                    <strong>#{shift.shiftNumber}</strong>
                  </div>
                  <div className="pos-shift-summary-row">
                    <span>Opened At</span>
                    <strong>{formatDateTime(shift.openedAt)}</strong>
                  </div>
                  <div className="pos-shift-summary-row">
                    <span>Opened By</span>
                    <strong>{shift.openedBy}</strong>
                  </div>
                  <div className="pos-shift-summary-row">
                    <span>Opening Cash</span>
                    <strong>{formatCurrency(shift.openingCash)}</strong>
                  </div>
                  <div className="pos-shift-summary-row pos-expected">
                    <span>Expected Cash</span>
                    <strong>{formatCurrency(shift.expectedCash || shift.openingCash)}</strong>
                  </div>
                </div>
              )}
              <div className="pos-field">
                <Label htmlFor="shift-close-cash">Counted Cash Amount *</Label>
                <Input
                  id="shift-close-cash"
                  type="number"
                  step="0.01"
                  min="0"
                  value={shiftCloseCash}
                  onChange={(e) => setShiftCloseCash(e.target.value)}
                  placeholder="Enter counted cash"
                  autoFocus
                />
              </div>
              {shift && shift.expectedCash && (
                <div className="pos-variance-preview">
                  <span>Variance: </span>
                  <strong className={
                    (parseFloat(shiftCloseCash) - (shift.expectedCash || 0)) > 0 ? 'pos-positive' :
                    (parseFloat(shiftCloseCash) - (shift.expectedCash || 0)) < 0 ? 'pos-negative' : ''
                  }>
                    {formatCurrency((parseFloat(shiftCloseCash) || 0) - (shift.expectedCash || 0))}
                  </strong>
                </div>
              )}
              <div className="pos-modal-actions">
                <Button variant="outline" onClick={() => { setShowShiftCloseModal(false); setShiftCloseCash(''); }}>
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  onClick={closeShift}
                  loading={saving}
                  leftIcon={<CheckCircle size={16} />}
                >
                  Close Shift
                </Button>
              </div>
            </div>
          </Modal>
        )}

        {/* Shortcuts Modal */}
        {showShortcuts && (
          <Modal
            isOpen={showShortcuts}
            onClose={() => setShowShortcuts(false)}
            size="md"
            title="Keyboard Shortcuts"
            description="Speed up your POS workflow"
          >
            <div className="pos-shortcuts-modal">
              <div className="pos-shortcut-category">
                <h4>Navigation</h4>
                <div className="pos-shortcuts-list">
                  <div className="pos-shortcut-row"><kbd>F1</kbd><span>Show this help</span></div>
                  <div className="pos-shortcut-row"><kbd>F2</kbd><span>Focus search / scan barcode</span></div>
                  <div className="pos-shortcut-row"><kbd>Esc</kbd><span>Close modals / clear search</span></div>
                  <div className="pos-shortcut-row"><kbd>Tab</kbd><span>Navigate between fields</span></div>
                  <div className="pos-shortcut-row"><kbd>Enter</kbd><span>Add product / submit forms</span></div>
                </div>
              </div>
              <div className="pos-shortcut-category">
                <h4>Cart Operations</h4>
                <div className="pos-shortcuts-list">
                  <div className="pos-shortcut-row"><kbd>F5</kbd><span>Clear cart</span></div>
                  <div className="pos-shortcut-row"><kbd>↑/↓</kbd><span>Navigate product list</span></div>
                  <div className="pos-shortcut-row"><kbd>+/-</kbd><span>Adjust quantity (on cart item)</span></div>
                  <div className="pos-shortcut-row"><kbd>Del</kbd><span>Remove item (on cart item)</span></div>
                </div>
              </div>
              <div className="pos-shortcut-category">
                <h4>Actions</h4>
                <div className="pos-shortcuts-list">
                  <div className="pos-shortcut-row"><kbd>F3</kbd><span>New customer</span></div>
                  <div className="pos-shortcut-row"><kbd>F4</kbd><span>Quick checkout (Cash)</span></div>
                  <div className="pos-shortcut-row"><kbd>F12</kbd><span>Open/Close shift</span></div>
                </div>
              </div>
              <div className="pos-shortcut-category">
                <h4>Barcode Scanning</h4>
                <div className="pos-shortcuts-list">
                  <div className="pos-shortcut-row"><kbd>Any key</kbd><span>Starts barcode buffer (when not in input)</span></div>
                  <div className="pos-shortcut-row"><kbd>Enter</kbd><span>Submits scanned barcode</span></div>
                  <div className="pos-shortcut-row"><kbd>Auto</kbd><span>100ms timeout between keystrokes</span></div>
                </div>
              </div>
            </div>
          </Modal>
        )}
      </div>
  );
}

// Customer Form Component
function CustomerForm({ onClose, onSuccess, backendRequest }: { onClose: (open: boolean) => void; onSuccess: () => void; backendRequest: any }) {
  const [formData, setFormData] = useState({
    fullName: '',
    phone: '',
    email: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    state: '',
    stateCode: '',
    postalCode: '',
    gstin: '',
    pan: '',
    creditLimit: '0',
    loyaltyTierId: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      await backendRequest('/api/v1/customers', {
        method: 'POST',
        body: JSON.stringify({
          ...formData,
          creditLimit: parseFloat(formData.creditLimit) || 0,
          loyaltyTierId: formData.loyaltyTierId || undefined,
        }),
      });
      onSuccess();
      onClose(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create customer');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="pos-customer-form">
      {error && (
        <Alert variant="error">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <div className="pos-form-grid">
        <div className="pos-field">
          <Label htmlFor="cust-name">Full Name *</Label>
          <Input
            id="cust-name"
            value={formData.fullName}
            onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
            required
            placeholder="Customer full name"
          />
        </div>
        <div className="pos-field">
          <Label htmlFor="cust-phone">Phone</Label>
          <Input
            id="cust-phone"
            type="tel"
            value={formData.phone}
            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            placeholder="Phone number"
          />
        </div>
        <div className="pos-field">
          <Label htmlFor="cust-email">Email</Label>
          <Input
            id="cust-email"
            type="email"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            placeholder="Email address"
          />
        </div>
        <div className="pos-field pos-full-width">
          <Label htmlFor="cust-addr1">Address Line 1</Label>
          <Input
            id="cust-addr1"
            value={formData.addressLine1}
            onChange={(e) => setFormData({ ...formData, addressLine1: e.target.value })}
            placeholder="Address line 1"
          />
        </div>
        <div className="pos-field pos-full-width">
          <Label htmlFor="cust-addr2">Address Line 2</Label>
          <Input
            id="cust-addr2"
            value={formData.addressLine2}
            onChange={(e) => setFormData({ ...formData, addressLine2: e.target.value })}
            placeholder="Address line 2 (optional)"
          />
        </div>
        <div className="pos-field">
          <Label htmlFor="cust-city">City</Label>
          <Input
            id="cust-city"
            value={formData.city}
            onChange={(e) => setFormData({ ...formData, city: e.target.value })}
            placeholder="City"
          />
        </div>
        <div className="pos-field">
          <Label htmlFor="cust-state">State</Label>
          <Input
            id="cust-state"
            value={formData.state}
            onChange={(e) => setFormData({ ...formData, state: e.target.value })}
            placeholder="State"
          />
        </div>
        <div className="pos-field">
          <Label htmlFor="cust-state-code">State Code (2 digits)</Label>
          <Input
            id="cust-state-code"
            value={formData.stateCode}
            onChange={(e) => setFormData({ ...formData, stateCode: e.target.value.replace(/\D/g, '').slice(0, 2) })}
            placeholder="e.g. 33"
            maxLength={2}
            inputMode="numeric"
          />
        </div>
        <div className="pos-field">
          <Label htmlFor="cust-postal">Postal Code</Label>
          <Input
            id="cust-postal"
            value={formData.postalCode}
            onChange={(e) => setFormData({ ...formData, postalCode: e.target.value })}
            placeholder="PIN code"
          />
        </div>
        <div className="pos-field">
          <Label htmlFor="cust-gstin">GSTIN</Label>
          <Input
            id="cust-gstin"
            value={formData.gstin}
            onChange={(e) => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })}
            placeholder="GSTIN (optional)"
            maxLength={15}
          />
        </div>
        <div className="pos-field">
          <Label htmlFor="cust-pan">PAN</Label>
          <Input
            id="cust-pan"
            value={formData.pan}
            onChange={(e) => setFormData({ ...formData, pan: e.target.value.toUpperCase() })}
            placeholder="PAN (optional)"
            maxLength={10}
          />
        </div>
        <div className="pos-field">
          <Label htmlFor="cust-credit">Credit Limit</Label>
          <Input
            id="cust-credit"
            type="number"
            step="0.01"
            min="0"
            value={formData.creditLimit}
            onChange={(e) => setFormData({ ...formData, creditLimit: e.target.value })}
            placeholder="0.00"
          />
        </div>
      </div>
      <div className="pos-modal-actions">
        <Button type="button" variant="outline" onClick={() => onClose(false)}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={saving}>
          Create Customer
        </Button>
      </div>
    </form>
  );
}

// Export the page component
export default POSPage;