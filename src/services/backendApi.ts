import { auth } from '../lib/firebase';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '');
const ACTIVITY_KEY = 'marketflow.lastHumanActivityAt';

export function recordUserActivity(): void {
  if (typeof window === 'undefined') return;
  const now = Date.now();
  window.sessionStorage.setItem(ACTIVITY_KEY, String(now));
  // Share genuine activity across tabs for the same signed-in browser session.
  window.localStorage.setItem(ACTIVITY_KEY, String(now));
}

export class BackendApiError extends Error {
  status: number;
  code?: string;
  path?: string;
  method?: string;

  constructor(message: string, status: number, code?: string, path?: string, method?: string) {
    super(message);
    this.name = 'BackendApiError';
    this.status = status;
    this.code = code;
    this.path = path;
    this.method = method;
  }
}

export async function backendRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const user = auth?.currentUser;
  if (!user) throw new BackendApiError('Sign in before accessing the store database.', 401, 'NOT_SIGNED_IN');
  const method = (init.method ?? 'GET').toUpperCase();

  const executeFetch = async (forceRefresh: boolean): Promise<Response> => {
    const token = await user.getIdToken(forceRefresh);
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${token}`);
    if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    headers.set('Accept', 'application/json');
    const lastActivity = Number(window.localStorage.getItem(ACTIVITY_KEY) ?? window.sessionStorage.getItem(ACTIVITY_KEY));
    if (Number.isFinite(lastActivity) && Date.now() - lastActivity < 120_000) {
      headers.set('X-MarketFlow-User-Activity', 'true');
    }

    try {
      return await fetch(`${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`, {
        ...init,
        headers,
      });
    } catch {
      throw new BackendApiError(
        `${method} ${path} failed: the MarketFlow API could not be reached. Check that the Spring Boot service is running.`,
        0,
        'API_UNAVAILABLE',
        path,
        method,
      );
    }
  };

  let response = await executeFetch(false);
  if (response.status === 401) {
    const firstError = await response.clone().json().catch(() => null) as { code?: string } | null;
    if (firstError?.code !== 'SESSION_EXPIRED') {
      // Refresh once for an expired Firebase ID token; auth_time cannot be refreshed.
      response = await executeFetch(true);
    }
  }

  const body = await response.json().catch(() => null) as { message?: string; code?: string } | null;
  if (!response.ok) {
    const code = body?.code ? ` (${body.code})` : '';
    const detail = body?.message || 'The request failed.';
    throw new BackendApiError(
      `${method} ${path} failed with HTTP ${response.status}${code}: ${detail}`,
      response.status,
      body?.code,
      path,
      method,
    );
  }
  return body as T;
}

export type AppRole = 'ADMIN' | 'MANAGER' | 'CASHIER' | 'INVENTORY_STAFF' | 'ACCOUNTS';

export interface BackendUser {
  id: string;
  firebaseUid: string;
  email: string;
  displayName: string;
  role: AppRole;
  permissions: string[];
  employeeCode: string | null;
  designation: string | null;
  phone: string | null;
  active: boolean;
  lastLoginAt: string | null;
}


export interface StoreSummary {
  id: number;
  storeName: string;
  legalName: string | null;
  phone: string | null;
  email: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  district: string | null;
  state: string | null;
  stateCode: string | null;
  postalCode: string | null;
  currencyCode: string;
  timeZone: string;
}

export async function getMainStore(): Promise<StoreSummary> {
  return backendRequest<StoreSummary>('/api/v1/stores');
}

export async function endBackendSession(reason: 'MANUAL_LOGOUT' | 'IDLE_TIMEOUT' = 'MANUAL_LOGOUT'): Promise<{ ended: boolean }> {
  return backendRequest<{ ended: boolean }>('/api/v1/auth/logout', { method: 'POST', body: JSON.stringify({ reason }) });
}

export interface EmployeeLoginActivityEvent {
  eventId: string;
  eventType: 'SUCCESSFUL_LOGIN' | 'FAILED_AUTH_REQUEST';
  userId: string | null;
  employeeCode: string | null;
  displayName: string | null;
  email: string | null;
  role: AppRole | null;
  occurredAt: string | null;
  startedAt: string | null;
  lastSeenAt: string | null;
  endedAt: string | null;
  durationSeconds: number;
  durationLabel: string;
  sessionStatus: 'ACTIVE' | 'ENDED' | 'EXPIRED' | 'REVOKED' | 'FAILED';
  logoutReason: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  failureCode: string | null;
  source: string;
}

export interface EmployeeSessionSummary {
  activeEmployees: number;
  activeSessions: number;
  todayLogins: number;
  todayLogouts: number;
  totalDurationSeconds: number;
  totalDurationLabel: string;
  idleTimeoutSessions: number;
  revokedSessions: number;
  visibilityScope: 'ALL_AUTHORIZED' | 'TEAM_NON_ADMIN';
}

export interface ActivityFilterParams {
  page?: number;
  size?: number;
  preset?: 'today' | 'yesterday' | '7d' | '30d' | 'month' | 'custom';
  from?: string;
  to?: string;
  role?: string;
  status?: string;
  logoutReason?: string;
  search?: string;
}

function buildActivityQuery(params: ActivityFilterParams): URLSearchParams {
  const query = new URLSearchParams();
  if (params.page !== undefined) query.set('page', String(params.page));
  if (params.size !== undefined) query.set('size', String(params.size));
  if (params.preset) query.set('preset', params.preset);
  if (params.from) query.set('from', params.from);
  if (params.to) query.set('to', params.to);
  if (params.role && params.role !== 'ALL') query.set('role', params.role);
  if (params.status && params.status !== 'ALL') query.set('status', params.status);
  if (params.logoutReason && params.logoutReason !== 'ALL') query.set('logoutReason', params.logoutReason);
  if (params.search && params.search.trim()) query.set('search', params.search.trim());
  return query;
}

export async function listEmployeeLoginActivity(
  paramsOrPage: ActivityFilterParams | number = 0,
  size = 30,
): Promise<BackendPage<EmployeeLoginActivityEvent>> {
  const params: ActivityFilterParams = typeof paramsOrPage === 'number'
    ? { page: paramsOrPage, size }
    : { page: 0, size: 30, ...paramsOrPage };
  const query = buildActivityQuery(params);
  return backendRequest<BackendPage<EmployeeLoginActivityEvent>>(
    `/api/v1/auth/activity?${query.toString()}`,
  );
}

export async function getEmployeeSessionSummary(): Promise<EmployeeSessionSummary> {
  return backendRequest<EmployeeSessionSummary>('/api/v1/auth/activity/summary');
}

export async function revokeEmployeeSession(
  sessionId: string,
  reason?: string,
): Promise<{ sessionId: string; revoked: boolean; reason: string }> {
  return backendRequest<{ sessionId: string; revoked: boolean; reason: string }>(
    `/api/v1/auth/activity/sessions/${encodeURIComponent(sessionId)}/revoke`,
    { method: 'POST', body: JSON.stringify(reason ? { reason } : {}) },
  );
}

export async function exportEmployeeLoginActivityCsv(params: ActivityFilterParams = {}): Promise<Blob> {
  const user = auth?.currentUser;
  if (!user) throw new BackendApiError('Sign in before exporting activity reports.', 401, 'NOT_SIGNED_IN');
  const token = await user.getIdToken(false);
  const query = buildActivityQuery({ ...params, page: undefined, size: undefined });
  const response = await fetch(`${API_BASE_URL}/api/v1/auth/activity/export?${query.toString()}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'text/csv',
    },
  });
  if (!response.ok) {
    throw new BackendApiError(`CSV export failed with HTTP ${response.status}.`, response.status);
  }
  return response.blob();
}

export interface BackendPage<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  first: boolean;
  last: boolean;
}

export async function getBackendUser(): Promise<BackendUser> {
  return backendRequest<BackendUser>('/api/v1/auth/me');
}

export async function completePasswordChange(): Promise<{ passwordChangeRequired: boolean }> {
  return backendRequest<{ passwordChangeRequired: boolean }>('/api/v1/auth/password-change-complete', {
    method: 'POST',
  });
}

export async function validateWorkspace(expectedRole: AppRole): Promise<BackendUser> {
  return backendRequest<BackendUser>('/api/v1/auth/validate-workspace', {
    method: 'POST', body: JSON.stringify({ expectedRole }),
  });
}

export interface PortalSecurityNotification {
  eventId: string;
  userId: string;
  employeeName: string | null;
  email: string | null;
  employeeCode: string | null;
  verifiedRole: AppRole | null;
  requestedPortal: AppRole | null;
  accessResult: string;
  userAgent: string | null;
  occurredAt: string | null;
  attemptsInFiveMinutes: number;
}

export async function listPortalSecurityNotifications(limit = 20): Promise<PortalSecurityNotification[]> {
  const query = new URLSearchParams({ limit: String(limit) });
  return backendRequest<PortalSecurityNotification[]>(`/api/v1/auth/security-notifications?${query.toString()}`);
}

export async function getBackendHealth(): Promise<{ status: string; service: string; time: string }> {
  const response = await fetch(`${API_BASE_URL}/api/v1/health`);
  if (!response.ok) throw new BackendApiError('MarketFlow API health check failed.', response.status);
  return response.json() as Promise<{ status: string; service: string; time: string }>;
}

export async function listBackendProducts(params: ProductListParams = {}): Promise<BackendPage<BackendProduct>> {
  const query = new URLSearchParams();
  if (params.search) query.set('search', params.search);
  if (params.categoryId) query.set('categoryId', params.categoryId);
  if (params.active !== undefined) query.set('active', String(params.active));
  query.set('page', String(params.page ?? 0));
  query.set('size', String(params.size ?? 50));
  return backendRequest<BackendPage<BackendProduct>>(`/api/v1/products?${query.toString()}`);
}

export async function getBackendProduct(id: string): Promise<BackendProduct> {
  return backendRequest<BackendProduct>(`/api/v1/products/${encodeURIComponent(id)}`);
}

export async function getBackendProductByBarcode(barcode: string): Promise<BackendProduct> {
  return backendRequest<BackendProduct>(`/api/v1/products/barcode/${encodeURIComponent(barcode)}`);
}

export interface BackendCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  parentCategoryId: string | null;
}

export interface BackendBrand {
  id: string;
  name: string;
  description: string | null;
}

export interface BackendUnit {
  id: string;
  code: string;
  name: string;
  symbol: string;
  allowsFractional: boolean;
  decimalPlaces: number;
}

export interface BackendTaxRate {
  id: string;
  name: string;
  gstRate: number;
  cgstRate: number;
  sgstRate: number;
  igstRate: number;
  effectiveFrom: string;
  effectiveTo: string | null;
}

export interface BackendProduct {
  id: string;
  sku: string;
  barcode: string | null;
  barcodeType: string | null;
  name: string;
  description: string | null;
  categoryId: string;
  categoryName: string;
  brandId: string | null;
  brandName: string | null;
  unitId: string;
  unitName: string;
  unitSymbol: string;
  allowsFractional: boolean;
  decimalPlaces: number;
  taxRateId: string | null;
  taxRateName: string | null;
  gstRate: number | null;
  hsnCode: string | null;
  purchaseCost: number | null;
  sellingPrice: number;
  mrp: number | null;
  reorderLevel: number;
  targetStock: number | null;
  trackBatch: boolean;
  trackExpiry: boolean;
  weighable: boolean;
  allowPriceOverride: boolean;
  packSizeText: string | null;
  imageUrl: string | null;
  catalogStatus: 'REVIEW_REQUIRED' | 'READY' | 'REJECTED';
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProductWriteRequest {
  sku: string;
  name: string;
  description: string | null;
  categoryId: string;
  brandId: string | null;
  unitId: string;
  taxRateId: string | null;
  hsnCode: string | null;
  purchaseCost: number;
  sellingPrice: number;
  mrp: number | null;
  reorderLevel: number;
  targetStock: number | null;
  trackBatch: boolean;
  trackExpiry: boolean;
  weighable: boolean;
  allowPriceOverride: boolean;
  packSizeText: string | null;
  imageUrl: string | null;
  barcode: string | null;
  barcodeType: string;
  active: boolean;
}

export interface BackendPriceHistory {
  id: string;
  changeType: string;
  oldPurchaseCost: number | null;
  newPurchaseCost: number | null;
  oldSellingPrice: number | null;
  newSellingPrice: number | null;
  oldMrp: number | null;
  newMrp: number | null;
  effectiveAt: string;
  changedBy: string;
  note: string | null;
}

export interface ProductListParams {
  search?: string;
  categoryId?: string;
  active?: boolean;
  page?: number;
  size?: number;
}

export async function getProductMasters(): Promise<{
  categories: BackendCategory[];
  brands: BackendBrand[];
  units: BackendUnit[];
  taxRates: BackendTaxRate[];
}> {
  const [categories, brands, units, taxRates] = await Promise.all([
    backendRequest<BackendCategory[]>('/api/v1/catalog/categories'),
    backendRequest<BackendBrand[]>('/api/v1/catalog/brands'),
    backendRequest<BackendUnit[]>('/api/v1/catalog/units'),
    backendRequest<BackendTaxRate[]>('/api/v1/catalog/tax-rates'),
  ]);
  return { categories, brands, units, taxRates };
}

export async function createBackendProduct(payload: ProductWriteRequest): Promise<BackendProduct> {
  return backendRequest<BackendProduct>('/api/v1/products', {
    method: 'POST', body: JSON.stringify(payload),
  });
}

export async function updateBackendProduct(id: string, payload: ProductWriteRequest): Promise<BackendProduct> {
  return backendRequest<BackendProduct>(`/api/v1/products/${encodeURIComponent(id)}`, {
    method: 'PUT', body: JSON.stringify(payload),
  });
}

export async function setBackendProductActive(id: string, active: boolean): Promise<BackendProduct> {
  return backendRequest<BackendProduct>(`/api/v1/products/${encodeURIComponent(id)}/status?active=${active}`, {
    method: 'PATCH',
  });
}

export async function getBackendProductPriceHistory(id: string): Promise<BackendPriceHistory[]> {
  return backendRequest<BackendPriceHistory[]>(`/api/v1/products/${encodeURIComponent(id)}/price-history`);
}

export async function createBackendCategory(payload: { name: string; slug?: string; description?: string }): Promise<BackendCategory> {
  return backendRequest<BackendCategory>('/api/v1/catalog/categories', { method: 'POST', body: JSON.stringify(payload) });
}

export async function createBackendBrand(payload: { name: string; description?: string }): Promise<BackendBrand> {
  return backendRequest<BackendBrand>('/api/v1/catalog/brands', { method: 'POST', body: JSON.stringify(payload) });
}

export async function createBackendUnit(payload: { code: string; name: string; symbol: string; allowsFractional: boolean; decimalPlaces: number }): Promise<BackendUnit> {
  return backendRequest<BackendUnit>('/api/v1/catalog/units', { method: 'POST', body: JSON.stringify(payload) });
}

export async function createBackendTaxRate(payload: { name: string; gstRate: number; cgstRate: number; sgstRate: number; igstRate: number; effectiveFrom?: string }): Promise<BackendTaxRate> {
  return backendRequest<BackendTaxRate>('/api/v1/catalog/tax-rates', { method: 'POST', body: JSON.stringify(payload) });
}

export interface StaffMember {
  userId: string | null;
  profileId: string | null;
  firebaseUid: string | null;
  employeeCode: string | null;
  fullName: string;
  email: string | null;
  phone: string | null;
  designation: string | null;
  role: AppRole | null;
  active: boolean;
  loginEnabled?: boolean;
  employmentType: 'FULL_TIME' | 'PART_TIME' | 'TEMPORARY' | 'CONTRACT';
  employmentStatus: 'ACTIVE' | 'ON_LEAVE' | 'RESIGNED' | 'TERMINATED';
  joiningDate: string | null;
  relievingDate: string | null;
  baseSalary: number;
  notes: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateStaffPayload {
  employeeCode?: string;
  fullName: string;
  email: string;
  phone?: string;
  designation?: string;
  role: AppRole;
  employmentType: string;
  joiningDate?: string;
  baseSalary?: number;
  notes?: string;
}

export interface CreateStaffResult {
  member: StaffMember;
  inviteLink: string | null;
  temporaryPassword: string | null;
  firebaseStatus: string;
}

export interface UpdateStaffPayload {
  employeeCode: string;
  fullName: string;
  phone?: string;
  designation?: string;
  employmentType: string;
  employmentStatus: string;
  joiningDate?: string;
  relievingDate?: string;
  baseSalary?: number;
  notes?: string;
}

export interface StaffInviteResponse {
  userId: string;
  email: string;
  resetLink: string;
  message: string;
}

export interface AuditLogEntry {
  id: string;
  userId: string | null;
  actorName: string | null;
  actorEmail: string | null;
  actorRole: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  oldValues: string | null;
  newValues: string | null;
  ipAddress: string | null;
  createdAt: string;
}

export interface PermissionsMatrixResponse {
  permissions: { key: string; description: string }[];
  roleMatrix: Record<string, string[]>;
}

export async function listStaff(params: { search?: string; role?: AppRole | ''; active?: string } = {}): Promise<StaffMember[]> {
  const query = new URLSearchParams();
  if (params.search) query.set('search', params.search);
  if (params.role) query.set('role', params.role);
  if (params.active === 'true' || params.active === 'false') query.set('active', params.active);
  const qs = query.toString();
  return backendRequest<StaffMember[]>(`/api/v1/staff${qs ? `?${qs}` : ''}`);
}

export async function createStaffMember(payload: CreateStaffPayload): Promise<CreateStaffResult> {
  return backendRequest<CreateStaffResult>('/api/v1/staff', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateStaffMember(userId: string, payload: UpdateStaffPayload): Promise<StaffMember> {
  return backendRequest<StaffMember>(`/api/v1/staff/${encodeURIComponent(userId)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function changeStaffRole(userId: string, role: AppRole): Promise<StaffMember> {
  return backendRequest<StaffMember>(`/api/v1/staff/${encodeURIComponent(userId)}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  });
}

export async function setStaffActive(userId: string, active: boolean): Promise<StaffMember> {
  return backendRequest<StaffMember>(`/api/v1/staff/${encodeURIComponent(userId)}/status?active=${active}`, {
    method: 'PATCH',
  });
}

export async function resetStaffInvite(userId: string): Promise<StaffInviteResponse> {
  return backendRequest<StaffInviteResponse>(`/api/v1/staff/${encodeURIComponent(userId)}/reset-invite`, {
    method: 'POST',
  });
}

export async function listAuditLogs(params: { userId?: string; action?: string; entityType?: string; page?: number; size?: number } = {}): Promise<BackendPage<AuditLogEntry>> {
  const query = new URLSearchParams();
  if (params.userId) query.set('userId', params.userId);
  if (params.action) query.set('action', params.action);
  if (params.entityType) query.set('entityType', params.entityType);
  query.set('page', String(params.page ?? 0));
  query.set('size', String(params.size ?? 30));
  return backendRequest<BackendPage<AuditLogEntry>>(`/api/v1/staff/audit-logs?${query.toString()}`);
}

export async function getPermissionsMatrix(): Promise<PermissionsMatrixResponse> {
  return backendRequest<PermissionsMatrixResponse>('/api/v1/staff/permissions-matrix');
}

export interface BackendCustomer {
  id: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  loyaltyEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCustomerRequest {
  fullName: string;
  phone: string | null;
  email: string | null;
  loyaltyEnabled?: boolean;
}

export interface UpdateCustomerRequest {
  fullName: string;
  phone: string | null;
  email: string | null;
  loyaltyEnabled?: boolean;
}

export async function listBackendCustomers(params: { search?: string } = {}): Promise<BackendCustomer[]> {
  const query = new URLSearchParams();
  if (params.search) query.set('search', params.search);
  const qs = query.toString();
  return backendRequest<BackendCustomer[]>(`/api/v1/customers${qs ? `?${qs}` : ''}`);
}

export async function createBackendCustomer(payload: CreateCustomerRequest): Promise<BackendCustomer> {
  return backendRequest<BackendCustomer>('/api/v1/customers', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateBackendCustomer(id: string, payload: UpdateCustomerRequest): Promise<BackendCustomer> {
  return backendRequest<BackendCustomer>(`/api/v1/customers/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}
