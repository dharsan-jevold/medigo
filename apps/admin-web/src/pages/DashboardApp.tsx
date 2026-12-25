import { PrescriptionRoute, isSearching, routeStatus } from '../../../shared-assets/PrescriptionRoute';
import { requestErrorMessage, requestFetch } from "../../../shared-assets/request-state";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import AdminOperations from './AdminOperations';
import AdminSignInPage from './AdminSignInPage';
import AdminAuditLogPage from './AdminAuditLogPage';
import AdminDashboardPage, { type AdminDashboardMetrics } from './AdminDashboardPage';
import AdminFinancialsPage from './AdminFinancialsPage';
import AdminMastersPage from './AdminMastersPage';
import AdminOrdersPage, { OrdersPanel, type AdminOrderFilters } from './AdminOrdersPage';
import AdminReportsPage from './AdminReportsPage';
import AdminSupportQueriesPage from './AdminSupportQueriesPage';
import { InlineIcon } from '../components/InlineIcon';
import CodeSlots from '../components/CodeSlots';
import { AdminLiveDeliveryMap, type TrackingRoute } from '../components/AdminLiveDeliveryMap';
import { AdminSuccessToast } from '../components/AdminSuccessToast';
import { OrderStatusHistory, type StatusChange } from '../components/OrderStatusHistory';
import { formatOrderStatus, isOrderStatusFilter, orderStatuses, statusesForFilter } from '../services/order-statuses';
import '../dashboard.css';
import '../../../shared-assets/medigo-card-background.css';

type Role = 'ADMIN' | 'PHARMACY';
type Session = { accessToken: string; user: { email: string; role: Role } };
type Order = {
  id: string;
  publicId: string;
  status: string;
  createdAt: string;
  currency?: string;
  paymentMethod?: string | null;
  paymentStatus?: string | null;
  paymentRef?: string | null;
  pharmacyRouting?: string | null;
  acceptsAlternatives?: boolean;
  preferredPharmacy?: string | null;
  specialInstructions?: string | null;
  retailPrice?: string | number | null;
  partnerDiscountPercent?: string | number | null;
  partnerPrice?: string | number | null;
  platformMargin?: string | number | null;
  deliveryCharge?: string | number | null;
  customerMedicinePrice?: string | number | null;
  finalTotal?: string | number | null;
  pharmacySettlementAmount?: string | number | null;
  pharmacySettlementStatus?: string | null;
  platformRevenue?: string | number | null;
  assignedPharmacyId?: string | null;
  assignedDeliveryPartnerId?: string | null;
  customerNotes?: string | null;
  customer?: { name?: string; phone?: string };
  address?: { line1: string; area: string; city: string; postalCode?: string; latitude?: number | null; longitude?: number | null };
  statusHistory?: StatusChange[];
  items?: Array<{ id: string; description: string; quantity: number }>;
  files?: Array<{ id: string; originalName: string }>;
  estimates?: Array<{ id: string; version: number; status?: string | null; total: string; retailTotal?: string | number | null; partnerTotal?: string | number | null; platformMargin?: string | number | null; deliveryCharge?: string | number | null; customerTotal?: string | number | null; note?: string | null; items: Array<{ id?: string; description: string; quantity: number; unitPrice: string; lineTotal?: string; retailPrice?: string | number; partnerPrice?: string | number }> }>;
  pharmacyAssignments?: Array<{ pharmacy: { id: string; name: string } }>;
  deliveryAssignments?: Array<{
    status: string;
    partner: { id: string; name: string; phone: string; active: boolean; available: boolean; latitude?: number | null; longitude?: number | null };
    locations?: Array<{ latitude: string | number; longitude: string | number; recordedAt: string }>;
  }>;
  deliveryAttempts?: Array<{ attemptNumber: number; outcome: string; reason?: string | null; notes?: string | null; createdAt: string }>;
};
type Choice = { id: string; name: string; active?: boolean; available?: boolean; area?: string };
type ServiceAreaChoice = { id: string; name: string; city: string; locality: string; active: boolean; postalCode: string; pharmacies: Array<{ pharmacy: { id: string } }> };
type Registration = {
  id: string;
  role: string;
  name: string;
  organizationName?: string | null;
  area?: string | null;
  phone?: string | null;
  email?: string | null;
  licenseRef?: string | null;
  addressLine1?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  identityDocumentType?: string | null;
  identityDocumentRef?: string;
  panNumber?: string;
  drivingLicenseRef?: string;
  drivingLicenseVerifiedAt?: string | null;
  drivingLicenseVerifiedBy?: string | null;
  documentsVerifiedAt?: string | null;
  hasIdentityDocumentUpload?: boolean;
  hasPanDocumentUpload?: boolean;
  hasDrivingLicenseUpload?: boolean;
  ageConfirmed?: boolean;
  vehicleType?: string | null;
  createdAt: string;
  user?: { email: string };
};
type OrderFilters = AdminOrderFilters;
type AdminNotification = { id: string; type: string; title: string; message: string; resourceType?: string | null; resourceId?: string | null; readAt?: string | null; createdAt: string };

function deliveryLocalityFromGeocode(value: unknown): string | null {
  if (typeof value !== 'object' || value === null || !('address' in value)) return null;
  const address = value.address;
  if (typeof address !== 'object' || address === null) return null;
  const candidates = [
    'village' in address ? address.village : null,
    'town' in address ? address.town : null,
    'suburb' in address ? address.suburb : null,
    'neighbourhood' in address ? address.neighbourhood : null,
    'hamlet' in address ? address.hamlet : null,
    'city_district' in address ? address.city_district : null,
    'municipality' in address ? address.municipality : null,
    'city' in address ? address.city : null,
    'county' in address ? address.county : null,
    'state_district' in address ? address.state_district : null,
  ];
  return candidates.find((candidate): candidate is string => typeof candidate === 'string' && candidate.trim().length > 0)?.trim() || null;
}

const apiUrl = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:3000/api' : '/api');
const medigoLogo = new URL('../medigo-logo.png', import.meta.url).href;
const adminBasePath = import.meta.env.BASE_URL.replace(/\/+$/, '');
const sessionExpiredStorageKey = 'medigo-session-expired-message';
const adminPages = ['Dashboard', 'Prescription Requests', 'Pharmacy Quotations', 'Orders', 'Financials', 'Transactions', 'Pharmacy Settlements', 'Delivery Settlements', 'Refunds', 'Refunds & Cancellations', 'Pharmacies', 'Delivery partners', 'Medicines', 'Customers', 'Support queries', 'Reports', 'Audit log'];
const adminNavigationPages = ['Dashboard', 'Orders', 'Financials', 'Masters', 'Support queries', 'Reports', 'Audit log'];
const adminInternalPages = ['Order list', 'Delivery assignments', 'Delivery partner performance', 'Manage pharmacy access', 'Manage delivery access', 'Pharmacy table', 'Delivery partner table', 'Delivery partner activity', 'Delivery disputes', 'Notification history', 'Service Areas', 'Add pharmacy', 'Add delivery partner', 'Add medicine'];
const adminBreadcrumbParents: Record<string, string> = {
  'Order list': 'Orders',
  'Delivery assignments': 'Orders',
  'Prescription Requests': 'Orders',
  'Pharmacy Quotations': 'Orders',
  Transactions: 'Financials',
  'Pharmacy Settlements': 'Financials',
  'Delivery Settlements': 'Financials',
  Refunds: 'Financials',
  'Refunds & Cancellations': 'Financials',
  'Service Areas': 'Masters',
  Customers: 'Masters',
  Pharmacies: 'Masters',
  'Delivery partners': 'Masters',
  'Delivery partner performance': 'Delivery partners',
  'Manage pharmacy access': 'Pharmacies',
  'Pharmacy table': 'Pharmacies',
  'Add pharmacy': 'Pharmacies',
  'Manage delivery access': 'Delivery partners',
  'Delivery partner table': 'Delivery partners',
  'Add delivery partner': 'Delivery partners',
  'Delivery partner activity': 'Delivery partners',
  'Delivery disputes': 'Delivery partners',
};

function pageSlug(page: string) {
  return page.toLowerCase().replace(/\s+/g, '-');
}

function adminPageUrl(page: string, params?: URLSearchParams) {
  const query = params?.toString() || '';
  return `${adminBasePath}/${pageSlug(page)}${query ? `?${query}` : ''}`;
}

function locationParams(application: Role) {
  if (application === 'ADMIN' && window.location.search) {
    return new URLSearchParams(window.location.search);
  }
  const [, query = ''] = window.location.hash.slice(1).split('?');
  return new URLSearchParams(query);
}

function adminBreadcrumbPath(page: string) {
  const ancestors: string[] = [];
  let current = page;
  while (adminBreadcrumbParents[current]) {
    current = adminBreadcrumbParents[current];
    ancestors.unshift(current);
  }
  return ancestors;
}

function pharmacyNavIcon(page: string) {
  const icons: Record<string, 'grid' | 'file' | 'report' | 'settings'> = {
    Dashboard: 'grid',
    Orders: 'file',
    'Reports & Analytics': 'report',
    'Settings & User Roles': 'settings',
  };
  return <InlineIcon name={icons[page] || 'grid'} />;
}

function pharmacyReadNotificationsKey(email: string) {
  return `medigo-pharmacy-read-notifications:${email.toLowerCase()}`;
}

function getPharmacyReadNotificationIds(email: string) {
  try {
    const stored = localStorage.getItem(pharmacyReadNotificationsKey(email));
    const parsed: unknown = stored ? JSON.parse(stored) : [];
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function orderIdFromLocation(application: Role) {
  return locationParams(application).get('orderId') || '';
}

function pageFromLocation(application: Role) {
  const pages = application === 'ADMIN'
    ? [...adminPages, 'Masters', ...adminInternalPages]
    : ['Dashboard', 'Orders', 'Order List', 'Order Approval', 'Reports & Analytics', 'Settings & User Roles', 'Notifications'];
  const [legacySlug = ''] = window.location.hash.slice(1).split('?');
  const currentPath = window.location.pathname.replace(/\/+$/, '');
  const adminSlug = currentPath === adminBasePath
    ? ''
    : currentPath.startsWith(`${adminBasePath}/`)
      ? currentPath.slice(adminBasePath.length + 1).split('/')[0] || ''
      : '';
  const slug = application === 'ADMIN' ? adminSlug || legacySlug : legacySlug;
  if (application === 'ADMIN' && !slug && currentPath !== adminBasePath && !currentPath.startsWith(`${adminBasePath}/`) && !legacySlug) return 'Not Found';
  if (application === 'ADMIN' && slug === 'overview') return 'Dashboard';
  if (application === 'PHARMACY' && slug === 'assigned-orders') return 'Order List';
  if (!slug) return pages[0];
  return pages.find((page) => pageSlug(page) === slug) || (application === 'ADMIN' ? 'Not Found' : pages[0]);
}

function orderStatusFromLocation(application: Role) {
  const status = locationParams(application).get('status') || '';
  return isOrderStatusFilter(status) ? status : '';
}

function orderDateFiltersFromLocation(application: Role) {
  const params = locationParams(application);
  return { from: params.get('from') || '', to: params.get('to') || '' };
}

const ADMIN_TOKEN_KEY = 'medigo-admin-token';
const ADMIN_USER_KEY = 'medigo-admin-user';

function storedAuthItem(key: 'medigo-token' | 'medigo-user' | typeof ADMIN_TOKEN_KEY | typeof ADMIN_USER_KEY) {
  const specificKey = key === 'medigo-token' || key === ADMIN_TOKEN_KEY ? ADMIN_TOKEN_KEY : ADMIN_USER_KEY;
  const val = localStorage.getItem(specificKey) ?? sessionStorage.getItem(specificKey);
  if (val) return val;
  // Fallback to legacy key only if user role is ADMIN
  const legacyUser = localStorage.getItem('medigo-user') ?? sessionStorage.getItem('medigo-user');
  if (legacyUser) {
    try {
      const parsed = JSON.parse(legacyUser);
      if (parsed.role === 'ADMIN') {
        if (specificKey === ADMIN_USER_KEY) return legacyUser;
        return localStorage.getItem('medigo-token') ?? sessionStorage.getItem('medigo-token');
      }
    } catch {}
  }
  return null;
}

function clearStoredAuth() {
  localStorage.removeItem(ADMIN_TOKEN_KEY);
  localStorage.removeItem(ADMIN_USER_KEY);
  sessionStorage.removeItem(ADMIN_TOKEN_KEY);
  sessionStorage.removeItem(ADMIN_USER_KEY);
  try {
    const legacyUser = localStorage.getItem('medigo-user') ?? sessionStorage.getItem('medigo-user');
    if (legacyUser && JSON.parse(legacyUser).role === 'ADMIN') {
      localStorage.removeItem('medigo-token');
      localStorage.removeItem('medigo-user');
      sessionStorage.removeItem('medigo-token');
      sessionStorage.removeItem('medigo-user');
    }
  } catch {}
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = storedAuthItem('medigo-token');
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData)) headers.set('content-type', 'application/json');
  if (token) headers.set('authorization', `Bearer ${token}`);
  const response = await requestFetch(`${apiUrl}${path}`, { ...options, headers });
  if (response.status === 401 && token && storedAuthItem('medigo-token') === token && !path.startsWith('/auth/')) {
    clearStoredAuth();
    sessionStorage.setItem(sessionExpiredStorageKey, 'Your session expired. Please sign in again.');
    window.location.reload();
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(requestErrorMessage(response.status, body.message));
  return body as T;
}

function PartnerRegistrationForm({ onBack }: { onBack: () => void }) {
  const [role, setRole] = useState<'PHARMACY' | 'DELIVERY'>('PHARMACY');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [otpStatus, setOtpStatus] = useState<'idle' | 'error' | 'success'>('idle');
  const [otpSent, setOtpSent] = useState(false);
  const [verificationToken, setVerificationToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  async function sendOtp() {
    if (!email.trim()) {
      setError('Enter an email address before requesting an OTP.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await request('/auth/email-verification/send', { method: 'POST', body: JSON.stringify({ email: email.trim().toLowerCase() }) });
      setOtpSent(true);
      setVerificationToken('');
      setOtp('');
      setOtpStatus('idle');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not send email verification code');
    } finally {
      setBusy(false);
    }
  }

  async function verifyOtp() {
    setBusy(true);
    setError('');
    try {
      const result = await request<{ verificationToken: string }>('/auth/email-verification/verify', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim().toLowerCase(), otp }),
      });
      setOtpStatus('success');
      setVerificationToken(result.verificationToken);
    } catch (cause) {
      setOtpStatus('error');
      setError(cause instanceof Error ? cause.message : 'Could not verify email address');
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!verificationToken) {
      setError('Verify your email address with the OTP before submitting.');
      return;
    }
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      await request('/auth/signup', {
        method: 'POST',
        body: JSON.stringify({
          role,
          name: form.get('name'),
          email: email.trim().toLowerCase(),
          password: form.get('password'),
          phone,
          emailVerificationToken: verificationToken,
          ...(role === 'PHARMACY' ? {
            organizationName: form.get('organizationName'),
            area: form.get('area'),
            licenseRef: form.get('licenseRef'),
          } : {}),
        }),
      });
      setSubmitted(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not submit registration');
    } finally {
      setBusy(false);
    }
  }

  if (submitted) {
    return <section className="login-card partner-register-card">
      <img className="brand-logo brand-logo-login" src={medigoLogo} alt="ZIVIPLUS" />
      <p className="eyebrow">APPLICATION RECEIVED</p>
      <h1>Thanks for registering</h1>
      <p className="muted">Your details are awaiting ZIVIPLUS admin approval. We’ll send an email when your registration is approved.</p>
      <button type="button" className="primary" onClick={onBack}>Back to sign in</button>
    </section>;
  }

  return <form className="login-card partner-register-card" onSubmit={submit}>
    <img className="brand-logo brand-logo-login" src={medigoLogo} alt="ZIVIPLUS" />
    <p className="eyebrow">PARTNER ONBOARDING</p>
    <h1>Register with ZIVIPLUS</h1>
    <label>Partner type<select name="role" value={role} onChange={(event) => { const value = event.currentTarget.value; if (value === 'PHARMACY' || value === 'DELIVERY') setRole(value); }}><option value="PHARMACY">Pharmacy</option><option value="DELIVERY">Delivery partner</option></select></label>
    <label>{role === 'PHARMACY' ? 'Owner / contact name' : 'Full name'}<input name="name" autoComplete="name" required minLength={2} maxLength={120} /></label>
    {role === 'PHARMACY' && <>
      <label>Pharmacy / organization name<input name="organizationName" required minLength={2} maxLength={160} /></label>
      <label>Area<input name="area" required minLength={2} maxLength={100} /></label>
      <label>Drug license number <span className="onboarding-optional">Optional for initial review</span><input name="licenseRef" maxLength={100} /></label>
    </>}
    <label>Mobile number<input name="phone" type="tel" autoComplete="tel" inputMode="tel" placeholder="+91 98765 43210" required value={phone} onChange={(event) => setPhone(event.currentTarget.value)} /></label>
    <label>Email address<input name="email" type="email" autoComplete="email" required value={email} onChange={(event) => { setEmail(event.currentTarget.value); setOtpSent(false); setOtp(''); setVerificationToken(''); }} /></label>
    <div className="partner-register-otp">
      <button type="button" disabled={busy || !email.trim()} onClick={() => void sendOtp()}>{busy ? 'Please wait…' : otpSent ? 'Resend email code' : 'Send code to email'}</button>
      {otpSent && <>
        <div style={{ display: 'grid', gap: 6 }}>
          <span style={{ fontSize: 13, fontWeight: 600 }}>6-digit verification code</span>
          <CodeSlots
            length={6}
            value={otp}
            status={otpStatus}
            disabled={busy}
            ariaLabel="6-digit verification code"
            slotSize={42}
            gap={6}
            radius={10}
            onChange={(code) => {
              setOtp(code);
              if (otpStatus !== 'idle') setOtpStatus('idle');
            }}
          />
        </div>
        {verificationToken ? <p className="onboarding-email-verified">Email verified</p> : <button type="button" disabled={busy || otp.length !== 6} onClick={() => void verifyOtp()}>{busy ? 'Verifying…' : 'Verify email'}</button>}
      </>}
    </div>
    <label>Create password<input name="password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required /></label>
    {error && <p className="error">{error}</p>}
    <button className="primary" disabled={busy || !verificationToken}>{busy ? 'Submitting…' : 'Submit application'}</button>
    <button className="quiet" type="button" onClick={onBack}>Back to sign in</button>
  </form>;
}

function DashboardApp({ application }: { application: Role }) {
  const [session, setSession] = useState<Session | null>(() => {
    const accessToken = storedAuthItem('medigo-token');
    const user = storedAuthItem('medigo-user');
    return accessToken && user ? { accessToken, user: JSON.parse(user) } : null;
  });
  const [registrationOpen, setRegistrationOpen] = useState(false);
  const [page, setPage] = useState(() => pageFromLocation(application));
  const [financialOverview, setFinancialOverview] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [adminSidebarOpen, setAdminSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [adminDarkMode, setAdminDarkMode] = useState(() => localStorage.getItem('medigo-admin-theme') === 'dark');
  const [pharmacyDarkMode, setPharmacyDarkMode] = useState(() => localStorage.getItem('medigo-pharmacy-theme') === 'dark');
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderFilters, setOrderFilters] = useState<OrderFilters>(() => ({ query: '', status: orderStatusFromLocation(application), ...orderDateFiltersFromLocation(application), page: 1, pageSize: 25, total: 0 }));
  const [selected, setSelected] = useState<Order | null>(null);
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [pharmacies, setPharmacies] = useState<Choice[]>([]);
  const [serviceAreas, setServiceAreas] = useState<ServiceAreaChoice[]>([]);
  const [partners, setPartners] = useState<Choice[]>([]);
  const [metrics, setMetrics] = useState<AdminDashboardMetrics>();
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [adminWorkflowCounts, setAdminWorkflowCounts] = useState<{ prescriptionRequests: number; pharmacyQuotations: number; deliveryAssignments: number } | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [pharmacyNotificationsOpen, setPharmacyNotificationsOpen] = useState(false);
  const [pharmacyReadVersion, setPharmacyReadVersion] = useState(0);
  const adminNotificationMenuRef = useRef<HTMLDivElement>(null);
  const adminNotificationTriggerRef = useRef<HTMLButtonElement>(null);
  const notificationLoadSequenceRef = useRef(0);
  const pharmacyNotificationMenuRef = useRef<HTMLDivElement>(null);
  const pharmacyNotificationTriggerRef = useRef<HTMLButtonElement>(null);
  const adminSidebarToggleRef = useRef<HTMLButtonElement>(null);
  const [notificationError, setNotificationError] = useState('');
  const [notificationNotice, setNotificationNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(() => {
    const expiredMessage = sessionStorage.getItem(sessionExpiredStorageKey);
    if (expiredMessage) sessionStorage.removeItem(sessionExpiredStorageKey);
    return expiredMessage || '';
  });
  const [notice, setNotice] = useState('');
  const [isOffline, setIsOffline] = useState(() => !navigator.onLine);
  const pharmacyNotifications = useMemo(() => orders
    .flatMap((order) => (order.statusHistory || []).map((entry) => ({ ...entry, order })))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()), [orders]);
  const readPharmacyNotificationIds = useMemo(
    () => new Set(getPharmacyReadNotificationIds(session?.user.email || '')),
    [session?.user.email, pharmacyReadVersion]
  );
  const pharmacyUnreadCount = pharmacyNotifications.filter((notification) => !readPharmacyNotificationIds.has(notification.id)).length;
  const unreadNotifications = notifications.filter((notification) => !notification.readAt);
  useEffect(() => {
    const updateConnection = () => setIsOffline(!navigator.onLine);
    window.addEventListener('online', updateConnection);
    window.addEventListener('offline', updateConnection);
    return () => {
      window.removeEventListener('online', updateConnection);
      window.removeEventListener('offline', updateConnection);
    };
  }, []);
  const updateOrderFilters = useCallback((filters: Partial<OrderFilters>) => {
    if (
      application === 'ADMIN'
      && page === 'Order list'
      && (filters.status !== undefined || filters.from !== undefined || filters.to !== undefined)
    ) {
      const next = { status: orderFilters.status, from: orderFilters.from, to: orderFilters.to, ...filters };
      const params = new URLSearchParams();
      if (next.status) params.set('status', next.status);
      if (next.from) params.set('from', next.from);
      if (next.to) params.set('to', next.to);
      window.history.pushState({ orderStatus: next.status }, '', adminPageUrl('Order list', params));
    }
    setOrderFilters((current) => ({ ...current, ...filters }));
  }, [application, page, orderFilters.status, orderFilters.from, orderFilters.to]);
  function navigateToPage(nextPage: string, params?: Record<string, string>) {
    setPage(nextPage);
    if (nextPage === 'Financials') setFinancialOverview(false);
    setSelected(null);
    if (application === 'ADMIN') setAdminSidebarOpen(false);
    if (application === 'ADMIN') {
      const url = adminPageUrl(nextPage, params ? new URLSearchParams(params) : undefined);
      if (`${window.location.pathname}${window.location.search}` !== url || window.location.hash) {
        window.history.pushState({ medigoPreviousPage: page }, '', url);
      }
    } else {
      const query = params ? new URLSearchParams(params).toString() : '';
      const hash = `#${pageSlug(nextPage)}${query ? `?${query}` : ''}`;
      if (window.location.hash !== hash) window.history.pushState(null, '', hash);
    }
  }

  function openOrdersFromOverview(status = '', dateRange?: { from: string; to: string }) {
    const from = dateRange?.from || '';
    const to = dateRange?.to || '';
    setOrderFilters((current) => ({ ...current, query: '', status, from, to, page: 1 }));
    const params: Record<string, string> = {};
    if (status) params.status = status;
    if (from) params.from = from;
    if (to) params.to = to;
    navigateToPage('Order list', params);
  }
  const loadTopMedicines = useCallback((from: string, to: string, areaIds: string[]) => {
    const params = new URLSearchParams({ from, to });
    areaIds.forEach((areaId) => params.append('area', areaId));
    return request<Array<{ name: string; units: number; orders: number }>>(`/admin/top-medicines?${params.toString()}`);
  }, []);

  function backFromOrder() {
    if (application === 'ADMIN') {
      const currentParams = new URLSearchParams(window.location.search);
      const params: Record<string, string> = {};
      for (const key of ['status', 'from', 'to']) {
        const value = currentParams.get(key);
        if (value) params[key] = value;
      }
      setOrderFilters((current) => ({
        ...current,
        query: '',
        status: params.status || '',
        from: params.from || '',
        to: params.to || '',
        page: 1,
      }));
      setPage('Order list');
      setSelected(null);
      setAdminSidebarOpen(false);
      window.history.replaceState(
        { orderStatus: params.status || '' },
        '',
        adminPageUrl('Order list', new URLSearchParams(params)),
      );
      return;
    }
    if (window.history.state?.orderDetail) {
      window.history.back();
      return;
    }
    setSelected(null);
    const currentSlug = window.location.hash.slice(1).split('?')[0];
    const params = new URLSearchParams(window.location.hash.split('?')[1] || '');
    params.delete('orderId');
    const query = params.toString();
    const hash = `#${currentSlug}${query ? `?${query}` : ''}`;
    window.history.replaceState(null, '', hash);
  }

  function togglePharmacyTheme() {
    setPharmacyDarkMode((dark) => {
      const next = !dark;
      localStorage.setItem('medigo-pharmacy-theme', next ? 'dark' : 'light');
      return next;
    });
  }

  function toggleAdminTheme() {
    setAdminDarkMode((dark) => {
      const next = !dark;
      localStorage.setItem('medigo-admin-theme', next ? 'dark' : 'light');
      return next;
    });
  }

  useEffect(() => {
    const restorePageFromLocation = () => {
      const nextPage = pageFromLocation(application);
      setPage(nextPage);
      const restoredOrderId = orderIdFromLocation(application);
      if (restoredOrderId) {
        // Re-open the order from URL (e.g. after browser back/forward)
        void openOrder(restoredOrderId);
      } else {
        setSelected(null);
      }
      if (application === 'ADMIN' && nextPage === 'Order list') {
        setOrderFilters((current) => ({
          ...current,
          status: orderStatusFromLocation(application),
          ...orderDateFiltersFromLocation(application),
          page: 1,
        }));
      }
    };
    window.addEventListener('popstate', restorePageFromLocation);
    if (application === 'PHARMACY') window.addEventListener('hashchange', restorePageFromLocation);
    return () => {
      window.removeEventListener('popstate', restorePageFromLocation);
      if (application === 'PHARMACY') window.removeEventListener('hashchange', restorePageFromLocation);
    };
  }, [application]);

  useEffect(() => {
    if (!notificationsOpen) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !adminNotificationMenuRef.current?.contains(event.target)) {
        setNotificationsOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setNotificationsOpen(false);
        adminNotificationTriggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [notificationsOpen]);

  useEffect(() => {
    if (!pharmacyNotificationsOpen) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !pharmacyNotificationMenuRef.current?.contains(event.target)) {
        setPharmacyNotificationsOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPharmacyNotificationsOpen(false);
        pharmacyNotificationTriggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [pharmacyNotificationsOpen]);

  useEffect(() => {
    if (application !== 'ADMIN' || !adminSidebarOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAdminSidebarOpen(false);
        adminSidebarToggleRef.current?.focus();
      }
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [application, adminSidebarOpen]);

  const loadNotifications = useCallback(async () => {
    const requestSequence = ++notificationLoadSequenceRef.current;
    try {
      const result = await request<{ data: AdminNotification[]; unreadCount: number }>('/admin/notifications?page=1&limit=50&actionableOnly=true');
      if (requestSequence !== notificationLoadSequenceRef.current) return 0;
      setNotifications(result.data);
      setUnreadCount(result.unreadCount);
      setNotificationError('');
      return result.data.length;
    } catch (cause) {
      if (requestSequence === notificationLoadSequenceRef.current) {
        setNotificationError(cause instanceof Error ? cause.message : 'Could not load notifications');
      }
      return 0;
    }
  }, []);

  const loadAdminWorkflowCounts = useCallback(async () => {
    try {
      setAdminWorkflowCounts(await request<{ prescriptionRequests: number; pharmacyQuotations: number; deliveryAssignments: number }>('/admin/workflow-counts'));
    } catch {
      // Workflow badges are supplemental; don't replace an unrelated page with a global error.
    }
  }, []);

  const loadOrders = useCallback(async () => {
    setBusy(true);
    setError('');
    try {
      const dashboardPreview = application === 'ADMIN' && page === 'Dashboard';
      const params = new URLSearchParams({
        page: application === 'PHARMACY' || dashboardPreview ? '1' : String(orderFilters.page),
        limit: application === 'PHARMACY' ? '100' : dashboardPreview ? '5' : String(orderFilters.pageSize),
      });
      if (application === 'ADMIN' && !dashboardPreview && orderFilters.query.trim()) params.set('q', orderFilters.query.trim());
      if (application === 'ADMIN' && !dashboardPreview && orderFilters.status) {
        const statuses = statusesForFilter(orderFilters.status);
        if (statuses) params.set('status', statuses.join(','));
      }
      if (application === 'ADMIN' && !dashboardPreview && orderFilters.from) params.set('from', orderFilters.from);
      if (application === 'ADMIN' && !dashboardPreview && orderFilters.to) params.set('to', orderFilters.to);
      const result = await request<{ data: Order[]; total: number }>(`/orders?${params}`);
      setOrders(result.data);
      setOrderFilters((current) => ({ ...current, total: result.total }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load orders');
    } finally {
      setBusy(false);
    }
  }, [application, page, orderFilters.page, orderFilters.pageSize, orderFilters.query, orderFilters.status, orderFilters.from, orderFilters.to]);

  useEffect(() => {
    if (!session || session.user.role !== application) return;
    if (application === 'ADMIN' && page !== 'Dashboard' && page !== 'Order list') return;
    void loadOrders();
  }, [session, application, page, loadOrders]);

  // Restore order detail view from URL on page load / refresh
  useEffect(() => {
    if (!session || session.user.role !== application) return;
    const restoredOrderId = orderIdFromLocation(application);
    if (restoredOrderId && !selected) {
      void openOrder(restoredOrderId);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, application]);

  useEffect(() => {
    if (
      application !== 'ADMIN'
      || session?.user.role !== 'ADMIN'
      || !selected
      || !['IN_DELIVERY', 'OUT_FOR_DELIVERY'].includes(selected.status)
    ) return;
    const interval = window.setInterval(() => {
      void request<Order>(`/orders/${selected.id}`)
        .then((updatedOrder) => {
          setSelected((current) => current?.id === updatedOrder.id ? updatedOrder : current);
        })
        .catch((cause) => setError(cause instanceof Error ? cause.message : 'Could not refresh delivery location'));
    }, 10000);
    return () => window.clearInterval(interval);
  }, [application, selected?.id, selected?.status, session?.user.role]);

  useEffect(() => {
    if (!session || session.user.role !== application || application !== 'ADMIN') return;
    setError('');
    if (application === 'ADMIN') {
      void request<Registration[]>('/admin/registrations').then(setRegistrations).catch((cause) => setError(cause.message));
      void request<Choice[]>('/admin/pharmacies').then(setPharmacies).catch((cause) => setError(cause.message));
      void request<ServiceAreaChoice[]>('/admin/service-areas').then(setServiceAreas).catch((cause) => setError(cause.message));
      void request<Choice[]>('/admin/delivery-partners').then(setPartners).catch((cause) => setError(cause.message));
      void request<typeof metrics>('/admin/metrics').then((result) => setMetrics(result as typeof metrics)).catch((cause) => setError(cause.message));
    }
  }, [session, application]);

  useEffect(() => {
    if (!session || session.user.role !== 'ADMIN') return;
    void loadNotifications();
    void loadAdminWorkflowCounts();
    const interval = window.setInterval(() => {
      void loadNotifications();
      void loadAdminWorkflowCounts();
    }, 15000);
    return () => window.clearInterval(interval);
  }, [session, loadNotifications, loadAdminWorkflowCounts]);

  async function signOut() {
    try {
      await request('/auth/logout', { method: 'POST', body: '{}' });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not record sign out');
    } finally {
      clearStoredAuth();
      setSession(null);
    }
  }

  async function openNotification(notification: AdminNotification) {
    setNotificationError('');
    try {
      if (!notification.readAt) {
        await request(`/admin/notifications/${notification.id}/read`, { method: 'PATCH', body: '{}' });
      }
      await loadNotifications();
      setNotificationsOpen(false);
      if (!notification.resourceId) return;
      switch (notification.resourceType) {
        case 'RegistrationApplication':
          setRegistrations(await request<Registration[]>('/admin/registrations'));
          navigateToPage(notification.type === 'PHARMACY_REGISTRATION_SUBMITTED' ? 'Manage pharmacy access' : 'Manage delivery access', {
            applicationId: notification.resourceId,
          });
          break;
        case 'Order':
          navigateToPage('Orders');
          await openOrder(notification.resourceId);
          break;
        case 'DeliveryPartner':
          navigateToPage('Delivery partner activity', {
            partnerId: notification.resourceId,
            notificationType: notification.type,
            occurredAt: notification.createdAt,
          });
          break;
        case 'CustomerSupportMessage':
          navigateToPage('Support queries', { section: 'customers', queryId: notification.resourceId });
          break;
        case 'DeliveryPartnerSupportTicket':
          navigateToPage('Support queries', { section: 'partners', queryId: notification.resourceId });
          break;
        case 'DeliveryEarningsDispute':
          navigateToPage('Delivery disputes', { disputeId: notification.resourceId });
          break;
        case 'PharmacyBill':
          navigateToPage('Pharmacy Settlements');
          break;
      }
    } catch (cause) {
      setNotificationError(cause instanceof Error ? cause.message : 'Could not open notification');
    }
  }

  async function markAllNotificationsRead() {
    setNotificationError('');
    setNotificationNotice('');
    try {
      const result = await request<{ updated: number }>('/admin/notifications/read-all', { method: 'POST', body: '{}' });
      notificationLoadSequenceRef.current += 1;
      const readAt = new Date().toISOString();
      setNotifications((current) => current.map((notification) => notification.readAt ? notification : { ...notification, readAt }));
      setUnreadCount(0);
      setNotificationNotice(result.updated > 0 ? 'All notifications marked as read.' : 'You are all caught up.');
    } catch (cause) {
      setNotificationError(cause instanceof Error ? cause.message : 'Could not mark notifications as read');
    }
  }

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError('');
    setBusy(true);
    try {
      const rememberMe = application === 'ADMIN' && form.get('rememberMe') === 'on';
      const result = await request<Session>('/auth/login', { method: 'POST', body: JSON.stringify({ email: form.get('email'), password: form.get('password'), rememberMe }) });
      if (result.user.role !== application) throw new Error(`Sign in with a ${application.toLowerCase()} account`);
      clearStoredAuth();
      const storage = application === 'ADMIN' && !rememberMe ? sessionStorage : localStorage;
      storage.setItem(ADMIN_TOKEN_KEY, result.accessToken);
      storage.setItem(ADMIN_USER_KEY, JSON.stringify(result.user));
      setSession(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Sign in failed');
    } finally {
      setBusy(false);
    }
  }

  async function openOrder(id: string) {
    setError('');
    try {
      const order = await request<Order>(`/orders/${id}`);
      if (application === 'ADMIN') {
        const params = new URLSearchParams(window.location.search);
        params.set('orderId', id);
        window.history.pushState(
          { orderDetail: id, orderStatus: orderFilters.status },
          '',
          `${window.location.pathname}?${params}`,
        );
      } else {
        const currentSlug = window.location.hash.slice(1).split('?')[0] || pageSlug(page);
        const params = new URLSearchParams(window.location.hash.split('?')[1] || '');
        params.set('orderId', id);
        const hash = `#${currentSlug}?${params}`;
        window.history.pushState({ orderDetail: id, orderStatus: orderFilters.status }, '', hash);
      }
      setSelected(order);
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load order'); }
  }

  async function mutate(path: string, body: unknown, message: string) {
    setError('');
    setNotice('');
    try {
      await request(path, { method: 'POST', body: JSON.stringify(body) });
      await loadOrders();
      if (selected) await openOrder(selected.id);
      if (application === 'ADMIN') await loadAdminWorkflowCounts();
      setNotice(message);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Update failed'); }
  }

  async function reviewRegistration(id: string, decision: 'approve' | 'reject') {
    setError('');
    setNotice('');
    try {
      const result = await request<{ notificationDelivery?: { errors?: string[] } }>(`/admin/registrations/${id}/${decision}`, {
        method: 'POST',
        body: '{}',
      });
      setRegistrations(await request<Registration[]>('/admin/registrations'));
      if (result.notificationDelivery?.errors?.length) {
        const outcome = decision === 'approve' ? 'approved' : 'rejected';
        setError(`Registration ${outcome}, but notification delivery needs attention: ${result.notificationDelivery.errors.join(' ')}`);
      } else if (decision === 'approve') {
        setNotice('Registration approved. Email confirmation sent.');
      } else if (result.notificationDelivery) {
        setNotice('Delivery registration rejected. Email notification sent.');
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : `Could not ${decision} registration`);
    }
  }

  async function verifyRegistrationDocuments(id: string) {
    setError('');
    setNotice('');
    try {
      await request(`/admin/registrations/${id}/verify-documents`, { method: 'POST', body: '{}' });
      setRegistrations(await request<Registration[]>('/admin/registrations'));
      setNotice('Uploaded identity, PAN, and driving-licence documents verified.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not verify uploaded documents');
    }
  }

  async function openRegistrationDocument(id: string, documentType: 'identity' | 'pan' | 'driving-license') {
    setError('');
    const previewWindow = window.open('about:blank', '_blank');
    try {
      const token = storedAuthItem('medigo-token');
      const response = await fetch(`${apiUrl}/admin/registrations/${id}/documents/${documentType}`, {
        headers: token ? { authorization: 'Bearer '.concat(token) } : {},
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(Array.isArray(body.message) ? body.message.join(', ') : body.message || 'Document download was denied');
      }
      const url = URL.createObjectURL(await response.blob());
      if (previewWindow) {
        previewWindow.opener = null;
        previewWindow.location.href = url;
      } else {
        const link = document.createElement('a');
        link.href = url;
        link.download = `${documentType}-document`;
        link.click();
      }
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (cause) {
      previewWindow?.close();
      setError(cause instanceof Error ? cause.message : 'Could not open uploaded document');
    }
  }

  async function downloadPrescription(orderId: string, fileId: string, filename: string) {
    const token = storedAuthItem('medigo-token');
    const response = await fetch(`${apiUrl}/orders/${orderId}/prescriptions/${fileId}`, { headers: token ? { authorization: `Bearer ${token}` } : {} });
    if (!response.ok) throw new Error('Prescription download was denied');
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  if (!session) {
    if (application === 'ADMIN') {
      return (
        <AdminSignInPage
          onLogin={login}
          onSendReset={async () => {
            await request('/auth/admin-password-reset/send', { method: 'POST' });
          }}
          onVerifyReset={async (otp) => {
            const result = await request<{ verificationToken: string }>('/auth/admin-password-reset/verify', { method: 'POST', body: JSON.stringify({ otp }) });
            return result.verificationToken;
          }}
          onResetPassword={async (verificationToken, password) => {
            await request('/auth/admin-password-reset/complete', { method: 'POST', body: JSON.stringify({ verificationToken, password }) });
          }}
          busy={busy}
          error={error}
        />
      );
    }

    return (
      <main className="login-wrap">
        {registrationOpen
          ? <PartnerRegistrationForm onBack={() => setRegistrationOpen(false)} />
          : <div className="login-card"><form className="partner-sign-in-form" onSubmit={login}><img className="brand-logo brand-logo-login" src={medigoLogo} alt="ZIVIPLUS" /><p className="eyebrow">ZIVIPLUS OPERATIONS</p><h1>Pharmacy sign in</h1><label>Email<input name="email" type="email" autoComplete="username" required /></label><label>Password<input name="password" type="password" autoComplete="current-password" required /></label>{error && <p className="error">{error}</p>}<button className="primary">Sign in</button></form><button type="button" className="quiet partner-register-link" onClick={() => setRegistrationOpen(true)}>Register as a pharmacy or delivery partner</button></div>}
      </main>
    );
  };
  if (session.user.role !== application) {
    if (application === 'ADMIN') return <main className={'admin-state-page' + (adminDarkMode ? ' admin-dark' : '')}>
      <section className="admin-state-card" role="alert">
        <span className="admin-state-code">403</span>
        <h1>Access denied</h1>
        <p>This account does not have permission to use the admin portal.</p>
        <button type="button" className="primary" onClick={() => void signOut()}>Sign out</button>
      </section>
    </main>;
    return <main className="login-wrap"><p>This portal requires a {application.toLowerCase()} account.</p><button onClick={() => void signOut()}>Sign out</button></main>;
  }

  const navigation = application === 'ADMIN'
    ? adminNavigationPages
    : ['Dashboard', 'Orders', 'Reports & Analytics', 'Settings & User Roles'];

  function markPharmacyNotificationRead(notificationId: string) {
    const email = session?.user.email || '';
    const readIds = new Set(getPharmacyReadNotificationIds(email));
    readIds.add(notificationId);
    localStorage.setItem(pharmacyReadNotificationsKey(email), JSON.stringify([...readIds]));
    setPharmacyReadVersion((version) => version + 1);
  }

  function markAllPharmacyNotificationsRead() {
    const email = session?.user.email || '';
    const readIds = new Set(getPharmacyReadNotificationIds(email));
    pharmacyNotifications.forEach((notification) => readIds.add(notification.id));
    localStorage.setItem(pharmacyReadNotificationsKey(email), JSON.stringify([...readIds]));
    setPharmacyReadVersion((version) => version + 1);
  }
  return <>
    <a className="admin-skip-link" href="#admin-main-content">Skip to main content</a>
    <div className={'dashboard-shell ' + (application === 'PHARMACY' ? `pharmacy-shell${sidebarOpen ? '' : ' pharmacy-sidebar-closed'}${sidebarCollapsed ? ' pharmacy-sidebar-collapsed' : ''}${pharmacyDarkMode ? ' pharmacy-dark' : ''}` : application === 'ADMIN' ? `admin-mobile-navigation${adminSidebarOpen ? ' is-open' : ''}${adminDarkMode ? ' admin-dark' : ''}` : '')}>
    {application === 'ADMIN' && adminSidebarOpen && <button type="button" className="admin-sidebar-backdrop" aria-label="Close navigation menu" onClick={() => setAdminSidebarOpen(false)} />}
    <aside className="sidebar" id={application === 'ADMIN' ? 'admin-sidebar-navigation' : undefined} aria-label={application === 'ADMIN' ? 'Admin navigation' : 'Pharmacy navigation'}>
      <div className="pharmacy-brand-row">
        <a className="brand"><img className="brand-logo" src={medigoLogo} alt="" /><span>ZIVIPLUS<small>OPERATIONS</small></span></a>
        {application === 'ADMIN' && <button type="button" className="admin-sidebar-close admin-close-button" aria-label="Close navigation menu" onClick={() => setAdminSidebarOpen(false)}><InlineIcon name="close" size={20} /></button>}
        {application === 'PHARMACY' && <button className="pharmacy-sidebar-mode-toggle" aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}>
          <span aria-hidden="true">{sidebarCollapsed ? '⇥' : '⇤'}</span>
        </button>}
      </div>
      <p className="eyebrow">WORKSPACE</p>
      {application === 'PHARMACY' ? <>
        {navigation.map((item) => <button className={page === item || (item === 'Orders' && ['Order List', 'Order Approval'].includes(page)) ? 'nav active' : 'nav'} key={item} aria-label={sidebarCollapsed ? item : undefined} data-tooltip={sidebarCollapsed ? item : undefined} onClick={() => navigateToPage(item)}><span className="pharmacy-nav-icon" aria-hidden="true">{pharmacyNavIcon(item)}</span><span className="pharmacy-nav-label">{item}</span></button>)}
      </> : navigation.map((item) => {
        if (application !== 'ADMIN' || !['Orders', 'Financials', 'Masters', 'Pharmacies', 'Delivery partners'].includes(item)) {
          const active = page === item || (item === 'Medicines' && page === 'Add medicine');
          return <button className={active ? 'nav active' : 'nav'} key={item} onClick={() => navigateToPage(item)}>
            <span>{item}</span>
          </button>;
        }
        const orders = item === 'Orders';
        const masters = item === 'Masters';
        const financials = item === 'Financials';
        const pharmacies = item === 'Pharmacies';
        const tablePage = pharmacies ? 'Pharmacy table' : 'Delivery partner table';
        const accessPage = pharmacies ? 'Manage pharmacy access' : 'Manage delivery access';
        const masterPages = ['Masters', 'Customers', 'Pharmacies', 'Delivery partners', 'Service Areas', 'Pharmacy table', 'Delivery partner table', 'Delivery partner performance', 'Manage pharmacy access', 'Manage delivery access', 'Delivery partner activity', 'Delivery disputes', 'Add pharmacy', 'Add delivery partner'];
        const orderPages = ['Orders', 'Order list', 'Delivery assignments', 'Prescription Requests', 'Pharmacy Quotations'];
        const financialPages = ['Financials', 'Transactions', 'Pharmacy Settlements', 'Delivery Settlements', 'Refunds', 'Refunds & Cancellations'];
        const active = orders
          ? orderPages.includes(page)
          : masters
            ? masterPages.includes(page)
            : financials ? financialPages.includes(page)
              : page === item || page === tablePage || page === accessPage || page === (pharmacies ? 'Add pharmacy' : 'Add delivery partner');
        const pendingOrderCount = (adminWorkflowCounts?.prescriptionRequests || 0)
          + (adminWorkflowCounts?.pharmacyQuotations || 0)
          + (adminWorkflowCounts?.deliveryAssignments || 0);
        return <div className={`admin-nav-group${active ? ' active' : ''}`} key={item}>
          <div className="admin-nav-group-heading">
            <button type="button" className={`nav admin-nav-link${active ? ' active' : ''}`} aria-current={active ? 'page' : undefined} onClick={() => navigateToPage(item)}>
              <span>{item}</span>{orders && pendingOrderCount > 0 && <span className="admin-nav-count" aria-label={`${pendingOrderCount} pending orders`}>{pendingOrderCount > 99 ? '99+' : pendingOrderCount}</span>}
            </button>
          </div>
        </div>;
      })}
      <div className="user-bottom">
        <span>{session.user.email}</span>
        <button className="nav pharmacy-sign-out" aria-label={application === 'PHARMACY' && sidebarCollapsed ? 'Sign out' : undefined} data-tooltip={application === 'PHARMACY' && sidebarCollapsed ? 'Sign out' : undefined} onClick={() => void signOut()}>{application === 'PHARMACY' && <span className="pharmacy-nav-icon" aria-hidden="true">↪</span>}<span className="pharmacy-nav-label">Sign out</span></button>
      </div>
    </aside>
    <main className="main" id="admin-main-content" tabIndex={-1}>
      <header className="topbar">
        {application === 'ADMIN' && <button ref={adminSidebarToggleRef} type="button" className="admin-sidebar-toggle admin-close-button" aria-label={adminSidebarOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={adminSidebarOpen} aria-controls="admin-sidebar-navigation" onClick={() => setAdminSidebarOpen((open) => !open)}><InlineIcon name={adminSidebarOpen ? 'close' : 'menu'} size={20} /></button>}
        {application === 'PHARMACY' && <button className="pharmacy-sidebar-menu-toggle" aria-label={sidebarOpen ? 'Close sidebar' : 'Open sidebar'} title={sidebarOpen ? 'Close sidebar' : 'Open sidebar'} onClick={() => setSidebarOpen((open) => !open)}><InlineIcon name="menu" size={18} /></button>}
        {application === 'ADMIN' ? <nav className="breadcrumbs" aria-label="Breadcrumb">
          <button className="breadcrumb-link" onClick={() => navigateToPage('Dashboard')}>Home</button>
          {selected ? <>
            <span className="breadcrumb-separator" aria-hidden="true">›</span>
            <button className="breadcrumb-link" onClick={backFromOrder}>Order list</button>
            <span className="breadcrumb-separator" aria-hidden="true">›</span>
            <span className="breadcrumb-current">{selected.publicId}</span>
          </> : page === 'Add medicine' ? <>
            <span className="breadcrumb-separator" aria-hidden="true">›</span>
            <button className="breadcrumb-link" onClick={() => navigateToPage('Medicines')}>Medicines</button>
            <span className="breadcrumb-separator" aria-hidden="true">›</span>
            <span className="breadcrumb-current">Add Medicine</span>
          </> : page === 'Orders' ? <>
            <span className="breadcrumb-separator" aria-hidden="true">›</span>
            <span className="breadcrumb-current">Orders</span>
          </> : page === 'Financials' && financialOverview ? <>
            <span className="breadcrumb-separator" aria-hidden="true">›</span>
            <button className="breadcrumb-link" onClick={() => setFinancialOverview(false)}>Financials</button>
            <span className="breadcrumb-separator" aria-hidden="true">›</span>
            <span className="breadcrumb-current">Overview</span>
          </> : adminBreadcrumbParents[page] ? <>
            {adminBreadcrumbPath(page).map((ancestor) => <Fragment key={ancestor}>
              <span className="breadcrumb-separator" aria-hidden="true">›</span>
              <button className="breadcrumb-link" onClick={() => navigateToPage(ancestor)}>{ancestor}</button>
            </Fragment>)}
            <span className="breadcrumb-separator" aria-hidden="true">›</span>
            <span className="breadcrumb-current">{page}</span>
          </> : page !== 'Dashboard' && <>
            <span className="breadcrumb-separator" aria-hidden="true">›</span>
            <span className="breadcrumb-current">{page}</span>
          </>}
        </nav> : <span>Pharmacy workspace</span>}
        <div className="topbar-actions">
          {application === 'ADMIN' && <button type="button" className="admin-theme-toggle" aria-label={adminDarkMode ? 'Switch to light mode' : 'Switch to dark mode'} title={adminDarkMode ? 'Switch to light mode' : 'Switch to dark mode'} onClick={toggleAdminTheme}>
            <InlineIcon name={adminDarkMode ? 'sun' : 'moon'} size={16} />
          </button>}
          {application === 'PHARMACY' && <button className="pharmacy-theme-toggle" aria-label={pharmacyDarkMode ? 'Switch to light mode' : 'Switch to dark mode'} title={pharmacyDarkMode ? 'Switch to light mode' : 'Switch to dark mode'} onClick={togglePharmacyTheme}>
            <InlineIcon name={pharmacyDarkMode ? 'sun' : 'moon'} size={16} />
          </button>}
          {application === 'PHARMACY' && <div className="notification-menu" ref={pharmacyNotificationMenuRef}>
            <button ref={pharmacyNotificationTriggerRef} className="notification-trigger pharmacy-notification-trigger" aria-expanded={pharmacyNotificationsOpen} aria-haspopup="dialog" aria-label={pharmacyUnreadCount ? `Open notifications, ${pharmacyUnreadCount} unread` : 'Open notifications'} onClick={() => setPharmacyNotificationsOpen((open) => !open)}>
              <svg className="notification-bell" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
              {pharmacyUnreadCount > 0 && <span className="notification-count">{pharmacyUnreadCount > 99 ? '99+' : pharmacyUnreadCount}</span>}
            </button>
            {pharmacyNotificationsOpen && <div className="notification-popover pharmacy-notification-popover" role="dialog" aria-label="Notifications">
              <div className="notification-heading"><strong>Notifications</strong><button className="text-button" disabled={!pharmacyUnreadCount} onClick={markAllPharmacyNotificationsRead}>Mark all as read</button></div>
              {pharmacyNotifications.length ? pharmacyNotifications.map((notification) => <button className={'notification-item' + (readPharmacyNotificationIds.has(notification.id) ? '' : ' unread')} key={`${notification.order.id}-${notification.id}`} onClick={() => { markPharmacyNotificationRead(notification.id); setPharmacyNotificationsOpen(false); navigateToPage('Order List'); void openOrder(notification.order.id); }}>
                <strong>{formatOrderStatus(notification.toStatus)}</strong><span>{notification.order.publicId}</span><time>{new Date(notification.createdAt).toLocaleString()}</time>
              </button>) : <p className="muted empty">No order updates yet.</p>}
            </div>}
          </div>}
          {application === 'ADMIN' && <div className="notification-menu" ref={adminNotificationMenuRef}>
            <button ref={adminNotificationTriggerRef} className="notification-trigger" aria-expanded={notificationsOpen} aria-haspopup="dialog" aria-label={unreadCount ? 'Open notifications, ' + unreadCount + ' unread' : 'Open notifications'} onClick={() => { const willOpen = !notificationsOpen; setNotificationsOpen(willOpen); if (willOpen) { setNotificationNotice(''); void loadNotifications(); } }}>
              <svg className="notification-bell" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
              <span className="notification-trigger-label">Notifications</span>
              {unreadCount > 0 && <span className="notification-count">{unreadCount > 99 ? '99+' : unreadCount}</span>}
            </button>
            {notificationsOpen && <div className="notification-popover" role="dialog" aria-label="Notifications">
              <div className="notification-heading">
                <strong>Notifications</strong>
                <div className="notification-heading-actions">
                  <button className="text-button" onClick={() => { setNotificationsOpen(false); navigateToPage('Notification history'); }}>View history</button>
                  <button className="text-button" disabled={!unreadCount} onClick={() => void markAllNotificationsRead()}>Mark all read{unreadCount ? ` (${unreadCount})` : ''}</button>
                </div>
              </div>
              {notificationError && <p className="error">{notificationError}</p>}
              {notificationNotice && <p className="notification-feedback" role="status">{notificationNotice}</p>}
              {unreadNotifications.length ? unreadNotifications.map((notification) => <button className="notification-item unread" key={notification.id} onClick={() => void openNotification(notification)}>
                <strong>{notification.title}</strong><span>{notification.message}</span><time>{new Date(notification.createdAt).toLocaleString()}</time>
              </button>) : !notificationError && <div className="notification-empty-state" role="status">
                <span className="notification-empty-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.7" />
                    <path d="m8.5 12.2 2.2 2.2 4.8-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <div className="notification-empty-copy">
                  <strong>You're all caught up</strong>
                  <p>New updates will appear here when there's something to review.</p>
                </div>
              </div>}
            </div>}
          </div>}
          {application === 'PHARMACY' && <button onClick={() => void loadOrders()}>Refresh</button>}
        </div>
      </header>
      {application === 'ADMIN' && isOffline && <div className="admin-offline-banner" role="status">You’re offline. Changes may not save.</div>}
      <section className={'content' + (application === 'ADMIN' && page === 'Dashboard' && !selected ? ' admin-dashboard-content' : '') + (application === 'ADMIN' && ['Add pharmacy', 'Add delivery partner'].includes(page) ? ' admin-network-partner-create' : '')}>
        {application === 'PHARMACY' && <nav className="pharmacy-breadcrumb" aria-label="Breadcrumb">
          <button className={page === 'Dashboard' && !selected ? 'breadcrumb-current' : 'breadcrumb-link'} onClick={() => navigateToPage('Dashboard')}>Home</button>
          {(page !== 'Dashboard' || selected) && <>
            <span className="breadcrumb-separator" aria-hidden="true">›</span>
            {selected ? <>
              <button className="breadcrumb-link" onClick={() => { setSelected(null); navigateToPage(page === 'Order Approval' ? 'Order Approval' : 'Order List'); }}>{page === 'Order Approval' ? 'Order Approval' : 'Order List'}</button>
              <span className="breadcrumb-separator" aria-hidden="true">›</span>
              <span className="breadcrumb-current" aria-current="page">Order {selected.publicId}</span>
            </> : <span className="breadcrumb-current" aria-current="page">{page}</span>}
          </>}
        </nav>}
        {!(application === 'ADMIN' && !selected && ['Prescription Requests', 'Pharmacy Quotations', 'Support queries'].includes(page)) && <>
          {['Customers', 'Pharmacies', 'Delivery partners'].includes(page) && <p className="eyebrow">MASTERS</p>}
          {page === 'Add medicine' && <p className="eyebrow">MEDICINES</p>}
          {application === 'ADMIN' && ['Transactions', 'Pharmacy Settlements', 'Delivery Settlements', 'Refunds', 'Refunds & Cancellations'].includes(page) ? (
            <div className="financial-page-title-row">
              <button type="button" className="financial-icon-back" aria-label="Go back to previous page" onClick={() => window.history.state?.medigoPreviousPage ? window.history.back() : navigateToPage('Financials')}>
                <span aria-hidden="true">←</span>
              </button>
              <h1 className="admin-page-title">{page}</h1>
            </div>
          ) : application === 'ADMIN' && page === 'Financials' ? null : selected ? null : (
            <h1 className={application === 'ADMIN' ? 'admin-page-title' : undefined}>{page === 'Add medicine' ? 'Add Medicine' : page === 'Prescription Requests' ? 'Requests' : page === 'Pharmacy Quotations' ? 'Quotations' : page}</h1>
          )}
        </>}
        {error && <p className="error" role="alert">{error}</p>}
        {application === 'ADMIN' && notice && <AdminSuccessToast message={notice} onDismiss={() => setNotice('')} />}
        {application !== 'ADMIN' && notice && <p className="success" role="status">{notice}</p>}
        {busy && (application === 'ADMIN'
          ? <div className="admin-page-loading" role="status" aria-live="polite"><span className="admin-loading-spinner" aria-hidden="true" />Loading…</div>
          : <p className="muted" role="status">Loading…</p>)}
        {application === 'ADMIN' && page === 'Not Found' ? <section className="admin-state-card admin-not-found" role="status">
          <span className="admin-state-code">404</span>
          <h2>Page not found</h2>
          <p>This admin page doesn’t exist or may have moved.</p>
          <button type="button" className="primary" onClick={() => navigateToPage('Dashboard')}>Go to dashboard</button>
        </section>
          : selected ? <OrderDetails key={selected.id} application={application} darkMode={application === 'ADMIN' && adminDarkMode} order={selected} pharmacies={pharmacies} serviceAreas={serviceAreas} mutate={mutate} back={backFromOrder} download={downloadPrescription} onError={(message) => setError(message)} />
          : application === 'ADMIN' && ['Manage pharmacy access', 'Manage delivery access'].includes(page) ? <PartnerAccessRequests role={page === 'Manage pharmacy access' ? 'PHARMACY' : 'DELIVERY'} registrations={registrations} onReview={reviewRegistration} onVerifyDocuments={verifyRegistrationDocuments} onOpenDocument={openRegistrationDocument} actionError={error} />
          : application === 'ADMIN' && page === 'Dashboard' ? <AdminDashboardPage metrics={metrics} workflowCounts={adminWorkflowCounts} pharmacies={pharmacies.length} deliveryPartners={partners.length} navigate={navigateToPage} openOrders={openOrdersFromOverview} loadTopMedicines={loadTopMedicines} serviceAreas={serviceAreas} orders={orders} total={orderFilters.total} openOrder={openOrder} />
          : application === 'ADMIN' && page === 'Orders' ? <AdminOrdersPage navigate={navigateToPage} counts={adminWorkflowCounts} />
          : application === 'ADMIN' && page === 'Financials' ? <AdminFinancialsPage request={request} navigate={navigateToPage} overview={financialOverview} onOverviewChange={setFinancialOverview} />
          : application === 'ADMIN' && page === 'Masters' ? <AdminMastersPage navigate={navigateToPage} />
          : application === 'ADMIN' && page === 'Support queries' ? <AdminSupportQueriesPage key={`${page}-${window.location.search}`} request={request} apiUrl={apiUrl} />
          : application === 'ADMIN' && page === 'Reports' ? <AdminReportsPage request={request} />
          : application === 'ADMIN' && page === 'Audit log' ? <AdminAuditLogPage request={request} />
          : application === 'ADMIN' && page === 'Order list' ? <OrdersPanel orders={orders} openOrder={openOrder} total={orderFilters.total} page={orderFilters.page} filters={orderFilters} onFiltersChange={updateOrderFilters} showStatusTabs />
          : application === 'ADMIN' ? <AdminOperations key={`${page}-${window.location.pathname}${window.location.search}`} page={page} request={request} openOrder={openOrder} navigate={navigateToPage} openNotification={openNotification} onWorkflowCountsChange={loadAdminWorkflowCounts} />
          : page === 'Dashboard' ? <PharmacyDashboard orders={orders} total={orderFilters.total} openOrder={openOrder} onViewAll={() => navigateToPage('Order List')} />
          : page === 'Orders' ? <PharmacyOrdersHome orders={orders} total={orderFilters.total} onOpenList={() => navigateToPage('Order List')} onOpenApproval={() => navigateToPage('Order Approval')} />
          : page === 'Order List' ? <PharmacyOrdersPage orders={orders} total={orderFilters.total} openOrder={openOrder} />
          : page === 'Order Approval' ? <PharmacyOrdersPage orders={orders} total={orderFilters.total} openOrder={openOrder} approvalOnly />
          : <PharmacyWorkspacePage page={page} orders={orders} accountEmail={session.user.email} openOrder={openOrder} onViewOrders={() => navigateToPage('Order List')} />}
      </section>
    </main>
    </div>
  </>;
}

function PartnerAccessRequests({
  role,
  registrations,
  onReview,
  onVerifyDocuments,
  onOpenDocument,
  actionError,
}: {
  role: 'PHARMACY' | 'DELIVERY';
  registrations: Registration[];
  onReview: (id: string, decision: 'approve' | 'reject') => Promise<void>;
  onVerifyDocuments: (id: string) => Promise<void>;
  onOpenDocument: (id: string, documentType: 'identity' | 'pan' | 'driving-license') => Promise<void>;
  actionError: string;
}) {
  const requests = registrations.filter((registration) => registration.role === role);
  const label = role === 'PHARMACY' ? 'pharmacy' : 'delivery partner';
  const applicationId = new URLSearchParams(window.location.search).get('applicationId');
  const [query, setQuery] = useState('');
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [activeRequestId, setActiveRequestId] = useState<string | null>(null);
  async function runAction(id: string, action: string, callback: () => Promise<void>) {
    if (pendingAction) return;
    setActiveRequestId(id);
    setPendingAction(`${id}/${action}`);
    try { await callback(); } finally { setPendingAction(null); }
  }
  const normalizedQuery = query.trim().toLowerCase();
  const visibleRequests = requests.filter((item) => [
    item.name,
    item.organizationName,
    item.area,
    item.phone,
    item.email,
    item.user?.email,
    item.licenseRef,
    item.city,
    item.state,
    item.postalCode,
    item.identityDocumentRef,
    item.panNumber,
    item.drivingLicenseRef,
  ].some((value) => value?.toLowerCase().includes(normalizedQuery)));
  const verifiedCount = requests.filter((item) => item.documentsVerifiedAt).length;

  return <section className="panel partner-access-panel">
    <header className="partner-access-heading">
      <div><span className="eyebrow">PARTNER ONBOARDING</span><h2>{label === 'pharmacy' ? 'Pharmacy access requests' : 'Delivery partner access requests'}</h2><p className="muted">Review and decide who can join the ZIVIPLUS {label} network.</p></div>
      <span className="partner-access-count">{requests.length} pending</span>
    </header>
    {!pendingAction && actionError && !requests.some((item) => item.id === activeRequestId) && <p className="error" role="alert">{actionError}</p>}
    {requests.length ? <>
      <div className="partner-access-toolbar">
        <label htmlFor="partner-access-search">Find an application</label>
        <input id="partner-access-search" type="search" placeholder="Search name, email, phone, area or license" value={query} onChange={(event) => setQuery(event.target.value)} />
        {role === 'DELIVERY' && <span>{verifiedCount} of {requests.length} documents verified</span>}
      </div>
      {visibleRequests.length ? <div className="partner-access-list">{visibleRequests.map((item) => {
        const documentsUploaded = Boolean(item.hasIdentityDocumentUpload && item.hasPanDocumentUpload && item.hasDrivingLicenseUpload);
        return <article className="partner-access-row" key={item.id}>
      <span className="partner-access-avatar" aria-hidden="true">{(item.organizationName || item.name).slice(0, 1).toUpperCase()}</span>
      <div className="partner-access-details">
        <strong>{item.organizationName || item.name}</strong>
        <span>{item.name}{item.area ? ` · ${item.area}` : ''}</span>
        <small>{item.user?.email || item.email || 'No email'}{item.phone ? ` · ${item.phone}` : ''}</small>
      </div>
      <span className={`partner-access-readiness ${role === 'DELIVERY' ? item.documentsVerifiedAt ? 'is-ready' : documentsUploaded ? 'is-review' : 'is-incomplete' : item.licenseRef ? 'is-ready' : 'is-review'}`}>
        {role === 'DELIVERY' ? item.documentsVerifiedAt ? 'Documents verified' : documentsUploaded ? 'Ready for verification' : 'Documents incomplete' : item.licenseRef ? 'License provided' : 'License pending · optional'}
      </span>
      <div className="partner-access-actions">
        {role === 'DELIVERY' && !item.documentsVerifiedAt && <button className="quiet" disabled={!documentsUploaded || !!pendingAction} title={!documentsUploaded ? 'All three documents must be uploaded before verification.' : undefined} onClick={() => void runAction(item.id, 'verify', () => onVerifyDocuments(item.id))}>{pendingAction === `${item.id}/verify` ? 'Verifying…' : 'Verify documents'}</button>}
        <button className="primary" disabled={!!pendingAction || (role === 'DELIVERY' && !item.documentsVerifiedAt)} aria-describedby={role === 'DELIVERY' && !item.documentsVerifiedAt ? `approval-help-${item.id}` : undefined} onClick={() => void runAction(item.id, 'approve', () => onReview(item.id, 'approve'))}>{pendingAction === `${item.id}/approve` ? 'Approving…' : 'Approve'}</button>
        <button className="quiet" disabled={!!pendingAction} onClick={() => void runAction(item.id, 'reject', () => onReview(item.id, 'reject'))}>{pendingAction === `${item.id}/reject` ? 'Declining…' : 'Decline'}</button>
      </div>
      {role === 'DELIVERY' && !item.documentsVerifiedAt && <p className="partner-access-action-feedback" id={`approval-help-${item.id}`}>{documentsUploaded ? 'Review the uploaded identity, PAN, and driving licence below, then select Verify documents to enable approval.' : 'Approval requires all three documents. The applicant must finish uploading them first.'}</p>}
      {activeRequestId === item.id && !pendingAction && actionError && <p className="partner-access-action-feedback error" role="alert">{actionError}</p>}
      <details className="partner-access-review" open={item.id === applicationId}>
        <summary>Review application details <span>Submitted {new Date(item.createdAt).toLocaleDateString()}</span></summary>
        <div className="partner-access-review-grid">
          <div><span>Applicant / contact name</span><strong>{item.name}</strong></div>
          {role === 'PHARMACY' && <div><span>Pharmacy / organization</span><strong>{item.organizationName || 'Not provided'}</strong></div>}
          <div><span>Email</span><strong>{item.user?.email || item.email || 'Not provided'}</strong></div>
          <div><span>Phone</span><strong>{item.phone || 'Not provided'}</strong></div>
          {item.addressLine1 && <div><span>Address</span><strong>{item.addressLine1}</strong></div>}
          <div><span>Area</span><strong>{item.area || 'Not provided'}</strong></div>
          {(item.city || role === 'DELIVERY') && <div><span>City</span><strong>{item.city || 'Not provided'}</strong></div>}
          {(item.state || role === 'DELIVERY') && <div><span>State</span><strong>{item.state || 'Not provided'}</strong></div>}
          {(item.postalCode || role === 'DELIVERY') && <div><span>PIN code</span><strong>{item.postalCode || 'Not provided'}</strong></div>}
          {role === 'PHARMACY' && <div><span>Drug license number</span><strong>{item.licenseRef || 'Not provided'}</strong></div>}
          {role === 'DELIVERY' && <>
            <div><span>Vehicle type</span><strong>{item.vehicleType?.replaceAll('_', ' ') || 'Not provided'}</strong></div>
            <div><span>Identity document type</span><strong>{item.identityDocumentType?.replaceAll('_', ' ') || 'Not provided'}</strong></div>
            <div><span>Identity document number</span><strong>{item.identityDocumentRef || 'Not provided'}</strong></div>
            <div><span>PAN number</span><strong>{item.panNumber || 'Not provided'}</strong></div>
            <div><span>Driving licence number</span><strong>{item.drivingLicenseRef || 'Not provided'}</strong></div>
            <div className="partner-access-document"><span>Identity document scan</span><strong>{item.hasIdentityDocumentUpload ? <button className="quiet" onClick={() => void onOpenDocument(item.id, 'identity')}>Open document</button> : 'Not uploaded'}</strong></div>
            <div className="partner-access-document"><span>PAN card scan</span><strong>{item.hasPanDocumentUpload ? <button className="quiet" onClick={() => void onOpenDocument(item.id, 'pan')}>Open document</button> : 'Not uploaded'}</strong></div>
            <div className="partner-access-document"><span>Driving licence scan</span><strong>{item.hasDrivingLicenseUpload ? <button className="quiet" onClick={() => void onOpenDocument(item.id, 'driving-license')}>Open document</button> : 'Not uploaded'}</strong></div>
            <div><span>Document verification</span><strong>{item.documentsVerifiedAt ? `Verified ${new Date(item.documentsVerifiedAt).toLocaleString()}` : 'Awaiting admin review'}</strong></div>
            <div><span>Age 18 or older confirmed</span><strong>{item.ageConfirmed ? 'Yes' : 'No'}</strong></div>
          </>}
          <div><span>Application submitted</span><strong>{new Date(item.createdAt).toLocaleString()}</strong></div>
        </div>
        <p className="partner-access-review-note">Passwords and email verification codes are never displayed.</p>
      </details>
    </article>;
      })}</div> : <div className="partner-access-empty partner-access-no-results">
      <strong>No matching applications</strong><p>Try another name, email, phone number, area or license.</p>
    </div>}
    </> : <div className="partner-access-empty">
      <InlineIcon name="check" /><strong>No pending {label} requests</strong><p>New {label} applications will appear here for review.</p>
    </div>}
  </section>;
}

function pharmacyDateValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function PharmacyOrdersHome({ orders, total, onOpenList, onOpenApproval }: {
  orders: Order[];
  total: number;
  onOpenList: () => void;
  onOpenApproval: () => void;
}) {
  const approvalCount = orders.filter((order) => ['ASSIGNED', 'REVIEWING'].includes(order.status)).length;

  return <section className="pharmacy-order-module-cards" aria-label="Order modules">
    <button className="pharmacy-order-module-card" onClick={onOpenList}>
      <span className="pharmacy-order-module-icon blue" aria-hidden="true">▤</span>
      <span className="pharmacy-order-module-copy"><strong>Order List</strong><small>View and filter all orders assigned to your pharmacy.</small></span>
      <span className="pharmacy-order-module-total"><strong>{total}</strong><small>Total</small></span>
      <span className="pharmacy-order-module-action">Open order list <span aria-hidden="true">→</span></span>
    </button>
    <button className="pharmacy-order-module-card" onClick={onOpenApproval}>
      <span className="pharmacy-order-module-icon amber" aria-hidden="true"><InlineIcon name="check" /></span>
      <span className="pharmacy-order-module-copy"><strong>Order Approval</strong><small>Review assigned orders and prepare itemized estimates.</small></span>
      <span className="pharmacy-order-module-total"><strong>{approvalCount}</strong><small>To review</small></span>
      <span className="pharmacy-order-module-action">Open approvals <span aria-hidden="true">→</span></span>
    </button>
  </section>;
}

function PharmacyOrdersPage({ orders, total, openOrder, approvalOnly = false }: { orders: Order[]; total: number; openOrder: (id: string) => void; approvalOnly?: boolean }) {
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const rangeError = dateFrom && dateTo && dateFrom > dateTo ? 'The start date must be on or before the end date.' : '';
  const approvalStatuses = ['ASSIGNED', 'REVIEWING'];
  const availableStatuses = approvalOnly ? approvalStatuses : ['NEW', 'NEEDS_DETAILS', 'ASSIGNED', 'REVIEWING', 'ESTIMATED', 'APPROVED', 'PREPARING', 'READY', 'IN_DELIVERY', 'DELIVERED', 'FAILED_DELIVERY', 'UNAVAILABLE', 'CANCELLED'];
  const visibleOrders = useMemo(() => orders.filter((order) => {
    if (approvalOnly && !approvalStatuses.includes(order.status)) return false;
    if (statusFilter !== 'ALL' && order.status !== statusFilter) return false;
    const created = pharmacyDateValue(new Date(order.createdAt));
    return (!dateFrom || created >= dateFrom) && (!dateTo || created <= dateTo);
  }), [approvalOnly, dateFrom, dateTo, orders, statusFilter]);
  const statuses = [
    { label: 'Total orders', color: 'blue' },
    { label: 'Needs review', color: 'amber' },
    { label: 'Estimated', color: 'purple' },
    { label: 'Preparing', color: 'cyan' },
    { label: 'Ready', color: 'green' },
    { label: 'In delivery', color: 'teal' },
    { label: 'Completed', color: 'slate' },
  ];
  const counts: Record<string, number> = {
    'Total orders': total,
    'Needs review': orders.filter((order) => ['NEW', 'NEEDS_DETAILS', 'ASSIGNED', 'REVIEWING'].includes(order.status)).length,
    Estimated: orders.filter((order) => order.status === 'ESTIMATED').length,
    Preparing: orders.filter((order) => ['APPROVED', 'PREPARING'].includes(order.status)).length,
    Ready: orders.filter((order) => order.status === 'READY').length,
    'In delivery': orders.filter((order) => order.status === 'IN_DELIVERY').length,
    Completed: orders.filter((order) => order.status === 'DELIVERED').length,
  };

  return <>
    <section className="pharmacy-order-status-cards" aria-label="Order status summary">
      {(approvalOnly ? statuses.filter((status) => ['Total orders', 'Needs review'].includes(status.label)) : statuses).map((status) => <article className={`pharmacy-order-status-card ${status.color}`} key={status.label}>
        <div><span>{status.label}</span><i aria-hidden="true">{status.label === 'Total orders' ? '▦' : status.label === 'Needs review' ? '◷' : status.label === 'Estimated' ? '₹' : status.label === 'Preparing' ? '＋' : status.label === 'Ready' ? <InlineIcon name="check" /> : status.label === 'In delivery' ? '↗' : '▣'}</i></div>
        <strong>{approvalOnly && status.label === 'Total orders' ? orders.filter((order) => approvalStatuses.includes(order.status)).length : approvalOnly && status.label === 'Needs review' ? orders.filter((order) => order.status === 'ASSIGNED').length : counts[status.label]}</strong>
      </article>)}
    </section>
    <div className="pharmacy-order-filters" aria-label="Filter orders">
      <label>Status<select aria-label="Filter orders by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
        <option value="ALL">All statuses</option>
        {availableStatuses.map((status) => <option key={status} value={status}>{formatOrderStatus(status)}</option>)}
      </select></label>
      <label>From<input aria-label="Orders from date" type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} /></label>
      <label>To<input aria-label="Orders to date" type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} /></label>
      <span className="pharmacy-order-filter-count">Showing {rangeError ? 0 : visibleOrders.length} of {approvalOnly ? orders.filter((order) => approvalStatuses.includes(order.status)).length : total} orders</span>
    </div>
    {rangeError && <p className="error">{rangeError}</p>}
    <OrdersPanel orders={rangeError ? [] : visibleOrders} openOrder={openOrder} total={rangeError ? 0 : visibleOrders.length} page={1} showFilters={false} showCustomerDetails={false} />
  </>;
}

function PharmacyDashboard({ orders, total, openOrder, onViewAll }: { orders: Order[]; total: number; openOrder: (id: string) => void; onViewAll: () => void }) {
  const [dateFrom, setDateFrom] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() - 29);
    return pharmacyDateValue(date);
  });
  const [dateTo, setDateTo] = useState(() => pharmacyDateValue(new Date()));
  const rangeError = dateFrom && dateTo && dateFrom > dateTo
    ? 'The start date must be on or before the end date.'
    : '';
  const ranges = ['Today', 'Last 7 Days', 'Last 30 Days', 'This Month', 'Last Month', 'This FY'];

  const filteredOrders = useMemo(() => {
    if (dateFrom && dateTo && dateFrom > dateTo) return [];
    return orders.filter((order) => {
      const created = pharmacyDateValue(new Date(order.createdAt));
      return (!dateFrom || created >= dateFrom) && (!dateTo || created <= dateTo);
    });
  }, [dateFrom, dateTo, orders]);

  const awaiting = filteredOrders.filter((order) =>
    ['NEEDS_DETAILS', 'ASSIGNED', 'REVIEWING'].includes(order.status)
  ).length;
  const preparing = filteredOrders.filter((order) => ['APPROVED', 'PREPARING'].includes(order.status)).length;
  const ready = filteredOrders.filter((order) => order.status === 'READY').length;
  const inDelivery = filteredOrders.filter((order) => order.status === 'IN_DELIVERY').length;
  const delivered = filteredOrders.filter((order) => order.status === 'DELIVERED').length;
  const estimateSent = filteredOrders.filter((order) => order.status === 'ESTIMATED').length;
  const otherStatuses = filteredOrders.length - awaiting - preparing - ready - inDelivery - delivered - estimateSent;
  const statusGroups = [
    { label: 'Awaiting review', count: awaiting },
    { label: 'Estimate sent', count: estimateSent },
    { label: 'Preparing', count: preparing },
    { label: 'Ready', count: ready },
    { label: 'In delivery', count: inDelivery },
    { label: 'Delivered', count: delivered },
    { label: 'Other', count: otherStatuses }
  ];
  const maxStatusCount = Math.max(1, ...statusGroups.map((item) => item.count));

  const chartDays = useMemo(() => {
    const end = dateTo ? new Date(`${dateTo}T00:00:00`) : new Date();
    const rangeStart = dateFrom ? new Date(`${dateFrom}T00:00:00`) : new Date(end);
    const latestWindowStart = new Date(end);
    latestWindowStart.setDate(latestWindowStart.getDate() - 29);
    const start = rangeStart > latestWindowStart ? rangeStart : latestWindowStart;
    const dayCount = Math.max(1, Math.floor((end.getTime() - start.getTime()) / 86_400_000) + 1);
    const counts = new Map<string, number>();
    for (const order of filteredOrders) {
      const key = pharmacyDateValue(new Date(order.createdAt));
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return Array.from({ length: Math.min(dayCount, 30) }, (_, index) => {
      const day = new Date(start);
      day.setDate(start.getDate() + index);
      const key = pharmacyDateValue(day);
      return { day: key, count: counts.get(key) || 0 };
    });
  }, [dateFrom, dateTo, filteredOrders]);

  const chartPoints = chartDays.map((item, index) => {
    const max = Math.max(1, ...chartDays.map((day) => day.count));
    return {
      ...item,
      x: chartDays.length === 1 ? 50 : (index / (chartDays.length - 1)) * 100,
      y: 88 - (item.count / max) * 68
    };
  });
  const chartLine = chartPoints.map((point) => `${point.x},${point.y}`).join(' ');
  const chartArea = chartPoints.length
    ? `0,100 ${chartLine} 100,100`
    : '';
  const chartLabelIndices = [...new Set([0, Math.floor((chartDays.length - 1) / 2), chartDays.length - 1])];
  const recentActivity = filteredOrders
    .flatMap((order) => (order.statusHistory || []).map((entry) => ({ ...entry, order })))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5);

  function setPreset(name: string) {
    const today = new Date();
    const from = new Date(today);
    if (name === 'Last 7 Days') from.setDate(today.getDate() - 6);
    else if (name === 'Last 30 Days') from.setDate(today.getDate() - 29);
    else if (name === 'This Month') from.setDate(1);
    else if (name === 'Last Month') {
      from.setDate(1);
      from.setMonth(today.getMonth() - 1);
      const end = new Date(today.getFullYear(), today.getMonth(), 0);
      setDateFrom(pharmacyDateValue(from));
      setDateTo(pharmacyDateValue(end));
      return;
    } else if (name === 'This FY') {
      from.setFullYear(today.getMonth() < 3 ? today.getFullYear() - 1 : today.getFullYear(), 3, 1);
    }
    setDateFrom(pharmacyDateValue(from));
    setDateTo(pharmacyDateValue(today));
  }

  return <div className="pharmacy-dashboard">
    <section className="pharmacy-date-filter" aria-label="Filter orders by date">
      <label>From<input aria-label="From date" type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} /></label>
      <label>To<input aria-label="To date" type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} /></label>
      <div className="pharmacy-date-presets">{ranges.map((range) => <button key={range} onClick={() => setPreset(range)}>{range}</button>)}</div>
    </section>
    {rangeError && <p className="error">{rangeError}</p>}
    <p className="pharmacy-data-note">Showing {orders.length} of {total} assigned orders. Summary and charts use the loaded orders in the selected period.</p>

    <section className="pharmacy-metrics" aria-label="Order summary">
      {[
        { label: 'Orders in period', value: filteredOrders.length, icon: '▦', tone: 'blue' },
        { label: 'Awaiting review', value: awaiting, icon: '◷', tone: 'amber' },
        { label: 'Being prepared', value: preparing, icon: '+', tone: 'cyan' },
        { label: 'Ready for delivery', value: ready, icon: 'check', tone: 'green' }
      ].map((item) => <article className={`pharmacy-metric ${item.tone}`} key={item.label}>
        <div><span>{item.label}</span><i className="material-symbols-rounded" aria-hidden="true">{item.icon === 'check' ? <InlineIcon name="check" /> : item.icon}</i></div>
        <strong>{item.value}</strong>
        <small>Selected period</small>
      </article>)}
    </section>

    <section className="pharmacy-highlights" aria-label="Delivery status">
      <article><span className="highlight-symbol delivery">↗</span><div><small>In delivery</small><strong>{inDelivery}</strong></div></article>
      <article><span className="highlight-symbol complete"><InlineIcon name="check" /></span><div><small>Delivered</small><strong>{delivered}</strong></div></article>
      <article><span className="highlight-symbol patients">◎</span><div><small>Customers served</small><strong>{new Set(filteredOrders.map((order) => order.customer?.phone || order.customer?.name).filter(Boolean)).size}</strong></div></article>
    </section>

    <section className="pharmacy-chart-grid">
      <article className="pharmacy-panel">
        <header><div><h2>Order activity</h2><p>Daily assigned orders in the selected period</p></div><span className="chart-legend"><i /> Orders</span></header>
        {filteredOrders.length ? <div className="pharmacy-trend-chart">
          <div className="trend-axis"><span>{Math.max(1, ...chartDays.map((item) => item.count))}</span><span>0</span></div>
          <div className="trend-plot">
            <div className="trend-gridlines"><i /><i /><i /><i /></div>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Daily order activity chart">
              <defs><linearGradient id="pharmacyOrderFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#26735c" stopOpacity=".25" /><stop offset="100%" stopColor="#26735c" stopOpacity=".02" /></linearGradient></defs>
              <polygon points={chartArea} fill="url(#pharmacyOrderFill)" />
              <polyline points={chartLine} fill="none" stroke="#26735c" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
              {chartPoints.filter((_, index) => index === 0 || index === chartPoints.length - 1 || index % 7 === 0).map((point) => <circle key={point.day} cx={point.x} cy={point.y} r="1.2" fill="#fff" stroke="#26735c" strokeWidth=".7" vectorEffect="non-scaling-stroke" />)}
            </svg>
          </div>
          <div className="trend-dates">{chartLabelIndices.map((index) => <span key={chartDays[index].day} style={{ left: `${chartPoints[index].x}%` }}>{new Date(`${chartDays[index].day}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>)}</div>
        </div> : <p className="pharmacy-empty">No assigned orders in this period.</p>}
      </article>

      <article className="pharmacy-panel">
        <header><div><h2>Orders by status</h2><p>Pharmacy and delivery workflow</p></div></header>
        {filteredOrders.length ? <div className="pharmacy-status-chart" role="img" aria-label="Assigned orders by status">
          {statusGroups.map((item) => <div className="pharmacy-status-column" key={item.label}>
            <strong>{item.count}</strong>
            <div className="pharmacy-status-track"><span style={{ height: `${item.count ? Math.max(8, item.count / maxStatusCount * 100) : 0}%` }} /></div>
            <small>{item.label}</small>
          </div>)}
        </div> : <p className="pharmacy-empty">No status activity to show.</p>}
      </article>
    </section>

    <section className="pharmacy-bottom-grid">
      <article className="pharmacy-panel pharmacy-recent-orders">
        <header><div><h2>Recent orders</h2><p>Latest orders assigned to your pharmacy</p></div><button onClick={onViewAll}>View all</button></header>
        <div className="table-wrap"><table><thead><tr><th>Order</th><th>Customer</th><th>Requested items</th><th>Status</th><th>Created</th></tr></thead><tbody>
          {filteredOrders.slice(0, 5).map((order) => <tr key={order.id}>
            <td><button type="button" className="text-button" onClick={() => openOrder(order.id)}>{order.publicId}</button></td>
            <td>{order.customer?.name || order.customer?.phone || 'Customer'}</td>
            <td>{order.items?.[0]?.description || 'Prescription'}</td>
            <td><span className={`status status-${order.status.toLowerCase()}`}>{order.status.replaceAll('_', ' ')}</span></td>
            <td>{new Date(order.createdAt).toLocaleDateString('en-IN')}</td>
          </tr>)}
        </tbody></table>{!filteredOrders.length && <p className="muted empty">No orders in this period.</p>}</div>
      </article>
      <article className="pharmacy-panel pharmacy-activity">
        <header><div><h2>Recent activity</h2><p>Latest order workflow updates</p></div></header>
        {recentActivity.map((entry, index) => <div className="pharmacy-activity-row" key={`${entry.order.id}-${entry.createdAt}-${index}`}>
          <i />
          <div><strong>{entry.toStatus.replaceAll('_', ' ')}</strong><small>{entry.order.publicId} · {new Date(entry.createdAt).toLocaleString('en-IN')}</small></div>
        </div>)}
        {!recentActivity.length && <p className="pharmacy-empty">No recent order activity.</p>}
      </article>
    </section>
  </div>;
}

function PharmacyWorkspacePage({ page, orders, accountEmail, openOrder }: {
  page: string;
  orders: Order[];
  accountEmail: string;
  openOrder: (id: string) => void;
  onViewOrders?: () => void;
}) {
  const notifications = orders
    .flatMap((order) => (order.statusHistory || []).map((entry) => ({ ...entry, order })))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 20);
  const statusCounts = new Map<string, number>();
  for (const order of orders) {
    statusCounts.set(order.status, (statusCounts.get(order.status) || 0) + 1);
  }
  const delivered = statusCounts.get('DELIVERED') || 0;
  const deliveredRate = orders.length ? Math.round((delivered / orders.length) * 100) : 0;

  return <div className="pharmacy-workspace-page">
    {page === 'Reports & Analytics' && <>
      <section className="pharmacy-workspace-metrics">
        <article className="pharmacy-metric"><div><span>Loaded orders</span></div><strong>{orders.length}</strong><small>Latest assigned orders</small></article>
        <article className="pharmacy-metric green"><div><span>Delivered</span></div><strong>{delivered}</strong><small>{deliveredRate}% of loaded orders</small></article>
        <article className="pharmacy-metric amber"><div><span>Awaiting pharmacy action</span></div><strong>{orders.filter((order) => ['NEEDS_DETAILS', 'ASSIGNED', 'REVIEWING'].includes(order.status)).length}</strong><small>Review and estimate workflow</small></article>
      </section>
      <section className="pharmacy-panel workspace-info">
        <header><div><h2>Orders by status</h2><p>Summary of the latest loaded assigned orders</p></div></header>
        {statusCounts.size ? [...statusCounts].sort(([, a], [, b]) => b - a).map(([status, count]) => <div className="list-row" key={status}><span>{status.replaceAll('_', ' ')}</span><strong>{count}</strong></div>) : <p className="pharmacy-empty">No order data available for reporting.</p>}
        <p className="workspace-note">Reports are based on the latest 100 assigned orders available to this workspace.</p>
      </section>
    </>}
    {page === 'Notifications' && <section className="pharmacy-panel workspace-info">
      <header><div><h2>Notifications</h2><p>Recent updates to orders assigned to your pharmacy</p></div></header>
      {notifications.length ? notifications.map((entry, index) => <button className="workspace-notification" key={`${entry.order.id}-${entry.createdAt}-${index}`} onClick={() => openOrder(entry.order.id)}>
        <span className="notification-dot" />
        <span><strong>{entry.toStatus.replaceAll('_', ' ')}</strong><small>{entry.order.publicId}{entry.note ? ` · ${entry.note}` : ''}</small></span>
        <time>{new Date(entry.createdAt).toLocaleString('en-IN')}</time>
      </button>) : <p className="pharmacy-empty">No order notifications yet.</p>}
    </section>}
    {page === 'Settings & User Roles' && <section className="pharmacy-panel workspace-info">
      <header><div><h2>Settings & user roles</h2><p>Signed-in workspace account</p></div></header>
      <div className="workspace-setting"><span>Email address</span><strong>{accountEmail}</strong></div>
      <div className="workspace-setting"><span>Workspace role</span><strong>Pharmacy</strong></div>
      <p className="workspace-note">Pharmacy access and user roles are managed by your ZIVIPLUS administrator. Contact your administrator if this account needs an access change.</p>
    </section>}
  </div>;
}

function OrderDetails({ application, darkMode, order, pharmacies, serviceAreas, mutate, back, download, onError }: { application: Role; darkMode: boolean; order: Order; pharmacies: Choice[]; serviceAreas: ServiceAreaChoice[]; mutate: (path: string, body: unknown, message: string) => Promise<void>; back: () => void; download: (orderId: string, fileId: string, filename: string) => Promise<void>; onError: (message: string) => void }) {
  const [cancellationReason, setCancellationReason] = useState('');
  const pharmacy = order.pharmacyAssignments?.[0]?.pharmacy;
  const delivery = order.deliveryAssignments?.[0];
  const latestDeliveryLocation = delivery?.locations?.[0];
  const deliveryLatitude = Number(latestDeliveryLocation?.latitude);
  const deliveryLongitude = Number(latestDeliveryLocation?.longitude);
  const eligiblePharmacyIds = new Set(serviceAreas
    .filter((area) => area.active && area.postalCode === order.address?.postalCode)
    .flatMap((area) => area.pharmacies.map(({ pharmacy }) => pharmacy.id)));
  const eligiblePharmacies = pharmacies.filter((item) => item.active !== false && eligiblePharmacyIds.has(item.id));
  const hasDeliveryLocation = Number.isFinite(deliveryLatitude)
    && Number.isFinite(deliveryLongitude)
    && deliveryLatitude >= -90
    && deliveryLatitude <= 90
    && deliveryLongitude >= -180
    && deliveryLongitude <= 180;
  const hasDropLocation = Number.isFinite(order.address?.latitude)
    && Number.isFinite(order.address?.longitude)
    && Number(order.address?.latitude) >= -90
    && Number(order.address?.latitude) <= 90
    && Number(order.address?.longitude) >= -180
    && Number(order.address?.longitude) <= 180;
  const [deliveryPartnerLocationName, setDeliveryPartnerLocationName] = useState('');
  const deliveryLocationNameCache = useRef(new Map<string, string>());
  const deliveryLocationKey = hasDeliveryLocation
    ? `${deliveryLatitude.toFixed(3)},${deliveryLongitude.toFixed(3)}`
    : '';
  useEffect(() => {
    if (!deliveryLocationKey) {
      setDeliveryPartnerLocationName('');
      return;
    }
    const cachedName = deliveryLocationNameCache.current.get(deliveryLocationKey);
    if (cachedName) {
      setDeliveryPartnerLocationName(cachedName);
      return;
    }

    let active = true;
    const controller = new AbortController();
    const [latitude, longitude] = deliveryLocationKey.split(',');
    setDeliveryPartnerLocationName('Locating area…');
    const query = new URLSearchParams({
      format: 'jsonv2',
      lat: latitude,
      lon: longitude,
      zoom: '14',
      addressdetails: '1',
    });
    void fetch(`https://nominatim.openstreetmap.org/reverse?${query}`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    }).then(async (response) => {
      if (!response.ok) throw new Error(`Location lookup returned ${response.status}`);
      const locationName = deliveryLocalityFromGeocode(await response.json());
      if (!locationName) throw new Error('No nearby locality was returned');
      deliveryLocationNameCache.current.set(deliveryLocationKey, locationName);
      if (active) setDeliveryPartnerLocationName(locationName);
    }).catch(() => {
      if (active && !controller.signal.aborted) setDeliveryPartnerLocationName('Area unavailable');
    });
    return () => {
      active = false;
      controller.abort();
    };
  }, [deliveryLocationKey]);
  const [mapTheme, setMapTheme] = useState<'dark' | 'light'>(() => {
    return localStorage.getItem('medigo-admin-theme') === 'dark' ? 'dark' : 'light';
  });
  useEffect(() => {
    setMapTheme(darkMode ? 'dark' : 'light');
  }, [darkMode]);
  const deliveryDestination = [order.address?.line1, order.address?.area, order.address?.city].filter(Boolean).join(', ')
    || 'Delivery address unavailable';
  const latestAttempt = order.deliveryAttempts?.[0];
  const latestUpdate = order.statusHistory?.[0];
  const deliveredAt = order.statusHistory?.find((event) => event.toStatus === 'DELIVERED')?.createdAt;
  const deliveryStatuses = ['READY', 'READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'DELIVERY_ACCEPTED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'IN_DELIVERY', 'FAILED_DELIVERY', 'DELIVERED'];
  const showPrescription = true;
  const showAddress = true;
  const showPayment = ['PAYMENT_SUCCESSFUL', 'PREPARING', 'READY', 'READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'DELIVERY_ACCEPTED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'IN_DELIVERY', 'DELIVERED'].includes(order.status)
    || !!(order.paymentMethod || (order.paymentStatus && order.paymentStatus !== 'PENDING'));
  const estimate = order.estimates?.[0];

  // Pricing inputs for Admin
  const estimateRetail = estimate?.items.reduce(
    (total, item) => total + item.quantity * Number(item.retailPrice ?? item.unitPrice),
    0
  ) || Number(estimate?.retailTotal) || Number(estimate?.total) || 0;
  const defaultRetail = Number(order.retailPrice) || estimateRetail;
  const estimatePartnerTotal = estimate?.items.reduce(
    (total, item) => total + item.quantity * Number(item.partnerPrice ?? item.retailPrice ?? item.unitPrice),
    0
  ) || Number(estimate?.partnerTotal) || 0;
  const defaultPartnerPrice = Number(order.partnerPrice) || estimatePartnerTotal || defaultRetail;
  const mediGoDiscountAmount = Math.max(0, defaultRetail - defaultPartnerPrice);
  const mediGoDiscountPercent = Number(order.partnerDiscountPercent)
    || (defaultRetail > 0 ? (mediGoDiscountAmount / defaultRetail) * 100 : 0);
  const customerMedicineSubtotal = defaultPartnerPrice;
  const [adminMargin, setAdminMargin] = useState<string>(() =>
    order.platformMargin != null
      ? String(order.platformMargin)
      : String(Math.max(0, defaultRetail - defaultPartnerPrice))
  );
  const [adminDeliveryCharge, setAdminDeliveryCharge] = useState<string>(() =>
    Number(order.deliveryCharge) > 0 ? String(order.deliveryCharge) : '40'
  );

  // Pharmacy Quotation inputs
  const [pharmacyItems, setPharmacyItems] = useState(() => {
    if (estimate?.items.length) {
      return estimate.items.map((item) => ({
        description: item.description,
        quantity: item.quantity,
        retailPrice: String(item.retailPrice ?? item.unitPrice ?? ''),
      }));
    }
    return order.items?.length
      ? order.items.map((item) => ({ description: item.description, quantity: item.quantity, retailPrice: '' }))
      : [{ description: 'Prescribed medicines', quantity: 1, retailPrice: '' }];
  });
  const [pharmacyDiscount, setPharmacyDiscount] = useState<string>(() =>
    Number(order.partnerDiscountPercent) > 0 ? String(order.partnerDiscountPercent) : ''
  );

  const pharmacyRetailTotal = pharmacyItems.reduce((acc, it) => acc + (Number(it.retailPrice) || 0) * (it.quantity || 1), 0);
  const pharmacyPartnerTotal = Math.round(pharmacyRetailTotal * (1 - (Number(pharmacyDiscount) || 0) / 100));

  const adminCustomerTotal = defaultPartnerPrice + (Number(adminMargin) || 0) + (Number(adminDeliveryCharge) || 0);
  const quotedItems = (estimate?.items && estimate.items.length > 0 ? estimate.items : order.items) || [];

  const formatMoney = (value: string | number) => new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: order.currency || 'INR',
    maximumFractionDigits: 2,
  }).format(Number(value));

  const paymentStatusLabel = order.paymentStatus?.replaceAll('_', ' ') || 'Pending';

  const statusGuidance: Record<string, string> = {
    PRESCRIPTION_SUBMITTED: 'Prescription received. Awaiting pharmacy assignment.',
    ADMIN_REVIEW: 'Admin is reviewing prescription and selecting an appropriate partner pharmacy.',
    PHARMACY_ASSIGNED: 'Pharmacy partner assigned. Waiting for pharmacy stock verification and wholesale quotation.',
    AWAITING_PHARMACY_QUOTATION: 'Pharmacy is reviewing items and preparing wholesale partner quotation.',
    QUOTATION_RECEIVED: 'Pharmacy quotation received. Admin must review discount and set customer selling price.',
    ADMIN_APPROVED_QUOTATION: 'Admin approved quotation. Sent to customer application for approval.',
    AWAITING_CUSTOMER_APPROVAL: 'Customer has received quotation in their app. Awaiting customer acceptance.',
    CUSTOMER_APPROVED: 'Customer accepted quotation. Waiting for customer payment completion.',
    PAYMENT_PENDING: 'Customer payment is processing.',
    PAYMENT_FAILED: 'Customer payment failed. Waiting for customer to retry payment or confirm Cash on Delivery.',
    PAYMENT_SUCCESSFUL: 'Payment verified! Pharmacy has received confirmed order to dispense medicines.',
    PREPARING: 'Pharmacy partner is dispensing and packaging medicines.',
    READY_FOR_PICKUP: 'Medicines packed. Order published to open delivery pool for courier acceptance.',
    WAITING_FOR_DELIVERY_PARTNER: 'Open delivery pool: waiting for an eligible delivery partner to accept.',
    DELIVERY_ACCEPTED: 'Delivery partner accepted order and is en route to pharmacy.',
    PICKED_UP: 'Delivery partner collected medicines from pharmacy and started delivery journey.',
    OUT_FOR_DELIVERY: 'Delivery partner is navigating to customer address.',
    DELIVERED: 'Order successfully delivered to customer.',
    CUSTOMER_REJECTED: 'Customer rejected the quotation. Request closed.',
    ADMIN_REJECTED: 'Admin rejected prescription request.',
    PHARMACY_UNAVAILABLE: 'Assigned pharmacy was unable to fulfill medicines.',
    CANCELLED: 'Order cancelled.',
    NEW: 'Review incoming request and assign a pharmacy partner.',
    ASSIGNED: 'Pharmacy is reviewing request.',
    REVIEWING: 'Pharmacy is checking items in stock.',
    ESTIMATED: 'Quotation submitted.',
    APPROVED: 'Approved. Ready for preparation.',
    READY: 'Ready for pickup.',
  };

  return <section className="panel detail">
    <button type="button" className="quiet order-detail-back-button" onClick={back}>← Back to orders</button>
    <header className="order-detail-heading">
      <div><h1 className="order-detail-title">{order.publicId}</h1></div>
      <span className="status">{routeStatus(order) || formatOrderStatus(order.status)}</span>
    </header>
    {!latestUpdate?.note && <p className="order-status-guidance">{isSearching(order) ? 'Eligible pharmacies can accept this request. The first acceptance reserves it.' : statusGuidance[order.status] || 'Review the latest order information.'}</p>}

    <PrescriptionRoute order={order} />
    {order.pharmacyRouting && order.specialInstructions && <p>{order.specialInstructions}</p>}
    {!order.pharmacyRouting && order.preferredPharmacy && <div className="admin-preferred-pharmacy-note">
      <div className="admin-preferred-pharmacy-title">
        <InlineIcon name="star" size={15} /> Customer Preferred Medical Shop: {order.preferredPharmacy}
      </div>
      {order.specialInstructions && <div className="admin-preferred-pharmacy-instructions">
        <strong>Special Instructions:</strong> {order.specialInstructions}
      </div>}
    </div>}

    <div className="detail-grid">
      {application === 'ADMIN' && <div><span className="muted">CUSTOMER</span><strong>{order.customer?.name || order.customer?.phone || 'Customer'}</strong></div>}
      <div><span className="muted">SUBMITTED ON</span><strong>{new Date(order.createdAt).toLocaleString()}</strong></div>
      {pharmacy && <div><span className="muted">ASSIGNED PHARMACY</span><strong>{pharmacy.name}</strong></div>}
      {delivery && <div><span className="muted">{order.status === 'DELIVERED' ? 'DELIVERED BY' : 'DELIVERY PARTNER'}</span><strong>{delivery.partner.name} · {delivery.partner.phone}</strong></div>}
      {order.status === 'DELIVERED' && <div><span className="muted">DELIVERED AT</span><strong>{deliveredAt ? new Date(deliveredAt).toLocaleString() : 'Time not recorded'}</strong></div>}
      {showAddress && <div><span className="muted">DELIVERY ADDRESS</span><strong>{[order.address?.line1, order.address?.area, order.address?.city].filter(Boolean).join(', ') || 'Not provided'}</strong></div>}
    </div>

    {application === 'ADMIN' && ['IN_DELIVERY', 'OUT_FOR_DELIVERY'].includes(order.status) && <section className="admin-live-delivery" aria-label="Delivery partner live location">
      <header className="admin-live-delivery-heading">
        <div>
          <span className="admin-live-delivery-kicker">LIVE DELIVERY</span>
          <h3>Live delivery locations</h3>
          <p>Delivery partner and customer destination</p>
        </div>
        <span className={`admin-live-delivery-indicator${hasDeliveryLocation ? ' is-sharing' : ''}`}>
          <i aria-hidden="true" />{hasDeliveryLocation ? 'Location received' : 'Waiting for location'}
        </span>
      </header>
      <div className="admin-live-delivery-map-card">
        <div className={`admin-live-delivery-map-frame${mapTheme === 'dark' ? ' map-dark' : ''}`}>
          <AdminLiveDeliveryMap
            orderId={order.id}
            locationKey={latestDeliveryLocation?.recordedAt || ''}
            apiKey={import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ''}
            courier={hasDeliveryLocation ? { latitude: deliveryLatitude, longitude: deliveryLongitude } : null}
            courierLabel={deliveryPartnerLocationName || 'Delivery partner'}
            destination={hasDropLocation ? { latitude: Number(order.address?.latitude), longitude: Number(order.address?.longitude) } : null}
            dark={mapTheme === 'dark'}
            onRequestRoute={(orderId) => request<TrackingRoute>(`/orders/${encodeURIComponent(orderId)}/tracking-route`)}
          />
          <div className="admin-live-map-badge">
            <span className={`admin-live-map-pulse-dot${hasDeliveryLocation ? '' : ' is-idle'}`} />
            <div>
              <strong>{hasDeliveryLocation ? deliveryPartnerLocationName || 'Locating area…' : 'Waiting for location'}</strong>
              <small>Delivery partner</small>
            </div>
          </div>
          <div className="admin-live-map-overlay-actions">
            <button
              type="button"
              className="admin-live-map-toggle-btn"
              onClick={() => setMapTheme((current) => (current === 'dark' ? 'light' : 'dark'))}
              title={mapTheme === 'dark' ? 'Switch to daylight map' : 'Switch to night mode map'}
            >
              {mapTheme === 'dark' ? '☀️ Day map' : '🌙 Night map'}
            </button>
          </div>
        </div>
        <div className="admin-live-delivery-meta-bar">
          <div className="admin-live-meta-item">
            <span>Delivery partner location</span>
            <strong>{hasDeliveryLocation ? deliveryPartnerLocationName || 'Locating area…' : 'Waiting for location'}</strong>
          </div>
          <div className="admin-live-meta-item admin-live-meta-address">
            <span>Delivering to</span>
            <strong>{deliveryDestination}</strong>
          </div>
        </div>
      </div>
    </section>}

    {(latestUpdate || (showPrescription && !!order.files?.length)) && <div className="order-detail-context-grid">
      {latestUpdate && <div className="order-latest-update">
        <strong>Latest update</strong>
        <time>{new Date(latestUpdate.createdAt).toLocaleString()}</time>
        {application === 'ADMIN' && latestUpdate.note && <p>{latestUpdate.note}</p>}
        {application === 'ADMIN' && <OrderStatusHistory key={order.id} publicId={order.publicId} entries={order.statusHistory || []} />}
      </div>}

      {showPrescription && !!order.files?.length && <section className="order-prescription-section">
        <header><h3>Prescription document</h3><span>{order.files.length} {order.files.length === 1 ? 'file' : 'files'}</span></header>
        <div className="order-prescription-files">
          {order.files.map((file) => <button className="order-prescription-file" key={file.id} onClick={() => void download(order.id, file.id, file.originalName).catch((cause) => onError(cause instanceof Error ? cause.message : 'Could not download prescription'))}>
            <span className="order-prescription-file-icon"><InlineIcon name="file" size={16} /></span>
            <span className="order-prescription-file-name">{file.originalName}</span>
            <span className="order-prescription-file-action">{application === 'ADMIN' ? 'Review / Download' : 'Download'}</span>
          </button>)}
        </div>
      </section>}
    </div>}

    {/* ADMIN ACTION 1: ASSIGN PRESCRIPTION TO REGISTERED PHARMACY */}
    {application === 'ADMIN' && !order.pharmacyRouting && (['PRESCRIPTION_SUBMITTED', 'ADMIN_REVIEW', 'NEW'].includes(order.status) || (order.status === 'NEEDS_DETAILS' && !order.assignedPharmacyId && !order.pharmacyAssignments?.length)) && <div className="admin-order-action-card">
      <h3 style={{ margin: '0 0 8px', fontSize: 16 }}>Assign Registered Pharmacy Partner</h3>
      <p className="admin-order-action-copy">Select a qualified pharmacy to review this prescription and provide a wholesale quotation.</p>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <select id="pharmacy-assign-select" className="admin-input" style={{ flex: 1, minWidth: 260 }} defaultValue={order.assignedPharmacyId || ''}>
          <option value="">Select registered pharmacy partner...</option>
          {eligiblePharmacies.map((p) => <option key={p.id} value={p.id}>
            {p.name} ({p.area || 'Partner'})
          </option>)}
        </select>
        {eligiblePharmacies.length === 0 && <small>No active pharmacies assigned to PIN {order.address?.postalCode || '—'}.</small>}
        <button className="primary" disabled={eligiblePharmacies.length === 0} onClick={() => {
          const select = document.getElementById('pharmacy-assign-select') as HTMLSelectElement;
          const pharmacyId = select?.value;
          if (!pharmacyId) { onError('Please select a pharmacy partner.'); return; }
          void mutate(`/orders/${order.id}/assign-pharmacy`, { pharmacyId }, 'Prescription assigned to pharmacy partner');
        }}>Assign to Pharmacy</button>
      </div>
    </div>}

    {/* ADMIN ACTION 2: PHARMACY QUOTATION REVIEW & FINAL PRICE MANAGEMENT */}
    {application === 'ADMIN' && ['QUOTATION_RECEIVED', 'ESTIMATED'].includes(order.status) && (!order.estimates?.[0]?.status || ['QUOTATION_SUBMITTED', 'SUBMITTED_BY_PHARMACY', 'PENDING'].includes(order.estimates[0].status)) && <div className="admin-quotation-panel" style={{ borderRadius: 12, padding: 22, marginTop: 20 }}>
      <div className="admin-quotation-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
        <div>
          <h3 style={{ margin: '0 0 4px', fontSize: 17 }}>Pharmacy Quotation &amp; Final Price Management</h3>
          <p style={{ margin: 0, fontSize: 13 }}>
            Review itemized prices submitted by <strong>{order.pharmacyAssignments?.[0]?.pharmacy?.name || 'Assigned Pharmacy'}</strong> and configure final customer charges.
          </p>
        </div>
        <span className="admin-quotation-tag" style={{ fontSize: 12, padding: '4px 10px', borderRadius: 6, fontWeight: 700 }}>
          Quotation Received
        </span>
      </div>

      {/* Itemized Medicine Breakdown from Pharmacy */}
      <div className="admin-quotation-card" style={{ borderRadius: 8, padding: 14, marginBottom: 16 }}>
        <h4 style={{ margin: '0 0 10px', fontSize: 14, fontWeight: 700 }}>
          Medicines &amp; Prices Quoted by Pharmacy
        </h4>
        <table className="admin-quotation-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr className="admin-quotation-table-header" style={{ borderBottom: '1.5px solid #cbd5e1', textAlign: 'left' }}>
              <th data-label="Medicine" style={{ padding: '8px 10px' }}>Medicine Name</th>
              <th data-label="Quantity" style={{ padding: '8px 10px', textAlign: 'center' }}>Quantity</th>
              <th data-label="Unit price" style={{ padding: '8px 10px', textAlign: 'right' }}>Unit Price</th>
              <th data-label="Retail total" style={{ padding: '8px 10px', textAlign: 'right' }}>Retail Total</th>
            </tr>
          </thead>
          <tbody>
            {quotedItems.map((it: any, idx: number) => {
              const q = Number(it.quantity) || 1;
              const u = Number(it.unitPrice) || Number(it.retailPrice) || 0;
              const line = Number(it.lineTotal) || (q * u);
              return (
                <tr key={it.id || idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td data-label="Medicine" style={{ padding: '8px 10px', fontWeight: 600 }}>{it.description}</td>
                  <td data-label="Quantity" style={{ padding: '8px 10px', textAlign: 'center' }}>{q}</td>
                  <td data-label="Unit price" style={{ padding: '8px 10px', textAlign: 'right' }}>₹{u.toFixed(2)}</td>
                  <td data-label="Retail total" style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 700 }}>₹{line.toFixed(2)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="admin-quotation-mobile-list">
          {quotedItems.map((it: any, idx: number) => {
            const quantity = Number(it.quantity) || 1;
            const unitPrice = Number(it.unitPrice) || Number(it.retailPrice) || 0;
            const lineTotal = Number(it.lineTotal) || quantity * unitPrice;
            return <article className="admin-quotation-mobile-item" key={it.id || idx}>
              <div className="admin-quotation-mobile-item-heading">
                <strong>{it.description}</strong><span>Qty {quantity}</span>
              </div>
              <div className="admin-quotation-mobile-item-prices">
                <span>Unit price<strong>{formatMoney(unitPrice)}</strong></span>
                <span>Retail total<strong>{formatMoney(lineTotal)}</strong></span>
              </div>
            </article>;
          })}
        </div>

        {application === 'ADMIN' && <div className="admin-quotation-breakdown">
          <div className="admin-quotation-breakdown-item">
            <span>Retail total</span><strong>{formatMoney(defaultRetail)}</strong>
          </div>
          <div className="admin-quotation-breakdown-item discount">
            <span>ZIVIPLUS discount · {mediGoDiscountPercent.toFixed(2)}%</span><strong>−{formatMoney(mediGoDiscountAmount)}</strong>
          </div>
          <div className="admin-quotation-breakdown-item settlement">
            <span>Pharmacy subtotal after discount</span><strong>{formatMoney(defaultPartnerPrice)}</strong>
          </div>
        </div>}

        {/* Pharmacy Notes */}
        {(estimate?.note || order.statusHistory?.[0]?.note || order.customerNotes) && (
          <div className="admin-quotation-notes" style={{ marginTop: 10, padding: '8px 12px', borderRadius: 6, fontSize: 12.5 }}>
            <strong>Pharmacy Notes:</strong> {estimate?.note || order.statusHistory?.[0]?.note || order.customerNotes}
          </div>
        )}
      </div>

      {/* Editable Final Pricing Section */}
      <div className="admin-final-pricing-card" style={{ borderRadius: 10, padding: 18, marginBottom: 16 }}>
        <h4 style={{ margin: '0 0 14px', fontSize: 14, fontWeight: 700 }}>
          Configure Final Pricing for Customer
        </h4>
        <div className="admin-final-pricing-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14, alignItems: 'flex-end' }}>
          <div className="admin-final-price-base">
            <span className="muted" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>PHARMACY SUBTOTAL (AFTER DISCOUNT)</span>
            <strong className="admin-final-price-highlight" style={{ fontSize: 18 }}>{formatMoney(customerMedicineSubtotal)}</strong>
          </div>
          <label className="admin-final-price-input" style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13, fontWeight: 600 }}>
            Platform Margin (₹)
            <input className="admin-input" type="text" inputMode="decimal" placeholder="0" value={adminMargin} onFocus={(e) => e.currentTarget.select()} onChange={(e) => setAdminMargin(e.target.value)} />
          </label>
          <label className="admin-final-price-input" style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13, fontWeight: 600 }}>
            Delivery Charge (₹)
            <input className="admin-input" type="text" inputMode="decimal" placeholder="0" value={adminDeliveryCharge} onFocus={(e) => e.currentTarget.select()} onChange={(e) => setAdminDeliveryCharge(e.target.value)} />
          </label>
          <div className="admin-final-price-total" style={{ padding: '10px 14px', borderRadius: 8 }}>
            <span style={{ fontSize: 11, fontWeight: 600, display: 'block' }}>FINAL CUSTOMER AMOUNT</span>
            <strong style={{ display: 'block', fontSize: 20 }}>{formatMoney(adminCustomerTotal)}</strong>
          </div>
        </div>
      </div>

      <button className="admin-final-price-submit primary" style={{ padding: '12px 28px', fontSize: 14.5, fontWeight: 700, borderRadius: 8 }} onClick={() => {
        void mutate(`/orders/${order.id}/admin-pricing`, {
          platformMargin: Number(adminMargin) || 0,
          deliveryCharge: Number(adminDeliveryCharge) || 0,
          finalCustomerPayable: adminCustomerTotal,
          customerTotal: adminCustomerTotal,
        }, 'Quotation pricing approved and final quotation sent to customer');
      }}>Save and Approve Final Quotation</button>
    </div>}

    {/* PHARMACY ACTION 1: SUBMIT QUOTATION WITH NORMAL RETAIL & PARTNER DISCOUNT */}
    {application === 'PHARMACY' && ['PHARMACY_ASSIGNED', 'AWAITING_PHARMACY_QUOTATION', 'ASSIGNED', 'REVIEWING'].includes(order.status) && <div className="pharmacy-action-card quotation-form-card" style={{ borderRadius: 12, padding: 20, marginTop: 20 }}>
      <h3 style={{ margin: '0 0 8px', fontSize: 16 }}>Submit Itemized Wholesale Quotation to Admin</h3>
      <p className="pharmacy-action-copy">Enter the normal retail value and your agreed partner discount. Quotation is sent directly to Admin for pricing approval.</p>

      {pharmacyItems.map((item, index) => <div key={index} style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 10 }}>
        <input className="admin-input" style={{ flex: 2 }} placeholder="Medicine name & strength" value={item.description} onChange={(e) => setPharmacyItems(curr => curr.map((line, i) => i === index ? { ...line, description: e.target.value } : line))} />
        <input className="admin-input" style={{ width: 80 }} type="number" min="1" placeholder="Qty" value={item.quantity} onChange={(e) => setPharmacyItems(curr => curr.map((line, i) => i === index ? { ...line, quantity: Number(e.target.value) || 1 } : line))} />
        <input className="admin-input" style={{ width: 120 }} type="text" inputMode="decimal" placeholder="Retail ₹" value={item.retailPrice} onFocus={(e) => e.currentTarget.select()} onChange={(e) => setPharmacyItems(curr => curr.map((line, i) => i === index ? { ...line, retailPrice: e.target.value } : line))} />
        <button type="button" className="text-button" onClick={() => setPharmacyItems(curr => curr.filter((_, i) => i !== index))} disabled={pharmacyItems.length <= 1}>Remove</button>
      </div>)}

      <button type="button" className="quiet" style={{ marginBottom: 16 }} onClick={() => setPharmacyItems(curr => [...curr, { description: '', quantity: 1, retailPrice: '' }])}>+ Add Medicine Item</button>

      <div className="pharmacy-quotation-summary-card" style={{ display: 'flex', gap: 20, alignItems: 'center', padding: 14, borderRadius: 8, marginBottom: 16 }}>
        <div><span className="muted" style={{ fontSize: 12 }}>Normal Retail Total:</span> <strong>{formatMoney(pharmacyRetailTotal)}</strong></div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600 }}>
          Agreed Partner Discount:
          <input className="admin-input" style={{ width: 70 }} type="text" inputMode="decimal" placeholder="0" value={pharmacyDiscount} onFocus={(e) => e.currentTarget.select()} onChange={(e) => setPharmacyDiscount(e.target.value)} /> %
        </label>
        <div><span className="muted" style={{ fontSize: 12 }}>Partner Price Quotation:</span> <strong className="pharmacy-partner-total" style={{ fontSize: 16 }}>{formatMoney(pharmacyPartnerTotal)}</strong></div>
      </div>

      <button className="primary" onClick={() => {
        if (!pharmacyItems.some(i => i.description && Number(i.retailPrice) > 0)) {
          onError('Please enter valid medicines and prices.');
          return;
        }
        void mutate(`/orders/${order.id}/pharmacy-quotation`, {
          items: pharmacyItems.map(i => ({ description: i.description, quantity: i.quantity, retailPrice: Number(i.retailPrice) })),
          retailTotal: pharmacyRetailTotal,
          discountPercent: Number(pharmacyDiscount) || 0,
          partnerTotal: pharmacyPartnerTotal,
        }, 'Quotation submitted directly to Admin');
      }}>Submit Quotation to Admin</button>
    </div>}

    {/* PHARMACY ACTION 2: PREPARATION & READY FOR PICKUP */}
    {application === 'PHARMACY' && (order.status === 'PAYMENT_SUCCESSFUL' || (['APPROVED', 'CUSTOMER_APPROVED'].includes(order.status) && ['PAID', 'COD_PENDING'].includes((order.paymentStatus || '').toUpperCase()))) && <div className="pharmacy-action-card payment-confirmed-card" style={{ borderRadius: 12, padding: 20, marginTop: 20 }}>
      <h3 style={{ margin: '0 0 8px', fontSize: 16 }}>Customer Payment Confirmed</h3>
      <p className="pharmacy-action-copy">Customer payment has been verified. Please dispense and pack the medicines.</p>
      <button className="primary" onClick={() => void mutate(`/orders/${order.id}/start-preparing`, {}, 'Preparation started')}>
        Start Preparing Order
      </button>
    </div>}

    {application === 'PHARMACY' && order.status === 'PREPARING' && <div className="pharmacy-action-card preparing-card" style={{ borderRadius: 12, padding: 20, marginTop: 20 }}>
      <h3 style={{ margin: '0 0 8px', fontSize: 16 }}>Medicines Packed</h3>
      <p className="pharmacy-action-copy">Marking ready for pickup will automatically broadcast the order to all eligible delivery partners in the open delivery pool.</p>
      <button className="primary" onClick={() => void mutate(`/orders/${order.id}/ready-for-pickup`, {}, 'Order published to open delivery pool')}>
        Mark Ready for Pickup
      </button>
    </div>}

    {/* FINANCIAL SUMMARY & SETTLEMENT */}
    {showPayment && <div className="order-payment-summary" style={{ marginTop: 20 }}>
      <h3>Financial Breakdown &amp; Payment Status</h3>
      <div className="detail-grid order-payment-grid">
        <div><span className="muted">PAYMENT METHOD</span><strong>{order.paymentMethod === 'ONLINE' ? 'Online Payment' : order.paymentMethod || 'Not recorded'}</strong></div>
        <div><span className="muted">PAYMENT STATUS</span><strong>{paymentStatusLabel}</strong></div>
        <div><span className="muted">CUSTOMER TOTAL</span><strong>{order.finalTotal ? formatMoney(order.finalTotal) : estimate ? formatMoney(estimate.total) : 'Not available'}</strong></div>
        {order.partnerPrice && <div><span className="muted">PHARMACY PARTNER PRICE</span><strong>{formatMoney(order.partnerPrice)}</strong></div>}
        {order.platformRevenue != null && <div><span className="muted">ZIVIPLUS REVENUE</span><strong>{formatMoney(order.platformRevenue)}</strong></div>}
        {order.platformMargin && <div><span className="muted">PLATFORM FEE / MARGIN</span><strong>{formatMoney(order.platformMargin)}</strong></div>}
        {order.deliveryCharge && <div><span className="muted">DELIVERY FEE</span><strong>{formatMoney(order.deliveryCharge)}</strong></div>}
        {application === 'ADMIN' && <div>
          <span className="muted">PHARMACY SETTLEMENT</span>
          <strong>{order.pharmacySettlementStatus || 'PENDING'}</strong>
          {order.pharmacySettlementStatus !== 'SETTLED' && <small className="muted" style={{ display: 'block', marginTop: 4 }}>Record payment reference in Financials → Pharmacy settlements.</small>}
        </div>}
      </div>
    </div>}

    {application === 'ADMIN' && ['PRESCRIPTION_SUBMITTED', 'ADMIN_REVIEW', 'PHARMACY_ASSIGNED', 'AWAITING_PHARMACY_QUOTATION', 'QUOTATION_RECEIVED', 'ADMIN_APPROVED_QUOTATION', 'AWAITING_CUSTOMER_APPROVAL', 'CUSTOMER_APPROVED', 'PAYMENT_PENDING', 'PAYMENT_SUCCESSFUL', 'PREPARING', 'READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'DELIVERY_ACCEPTED', 'PAYMENT_FAILED', 'NEW', 'NEEDS_DETAILS', 'ASSIGNED', 'REVIEWING', 'ESTIMATED', 'APPROVED', 'READY', 'FAILED_DELIVERY'].includes(order.status) && <section className="refund-cancellation-action" aria-label="Cancel order" style={{ marginTop: 20 }}>
      <div><h3 style={{ margin: '0 0 4px' }}>Cancel this order</h3><p className="muted" style={{ margin: 0 }}>Customer will be notified. Handle refunds in Financials.</p></div>
      <label>Cancellation reason
        <input id="order-cancellation-reason" className="admin-input" aria-describedby="order-cancellation-reason-help" minLength={5} maxLength={500} value={cancellationReason} onChange={(event) => setCancellationReason(event.target.value)} placeholder="Reason for cancellation" />
        <small className="refund-cancellation-reason-hint" id="order-cancellation-reason-help">Minimum 5 characters.</small>
      </label>
      <button type="button" className="quiet" disabled={cancellationReason.trim().length < 5} title={cancellationReason.trim().length < 5 ? 'Enter a reason with at least 5 characters.' : undefined} onClick={() => void mutate(`/admin/orders/${order.id}/cancel`, { reason: cancellationReason.trim() }, `Order ${order.publicId} cancelled. The customer was notified.`)}>Cancel order</button>
    </section>}
  </section>;
}

export default DashboardApp;
