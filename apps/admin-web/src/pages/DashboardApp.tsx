import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import AdminOperations from './AdminOperations';
import AdminSignInPage from './AdminSignInPage';
import { InlineIcon } from '../components/InlineIcon';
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
  statusHistory?: Array<{ id: string; fromStatus?: string | null; toStatus: string; createdAt: string; note?: string | null }>;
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
type ServiceAreaChoice = { id: string; active: boolean; postalCode: string; pharmacies: Array<{ pharmacy: { id: string } }> };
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
type OrderFilters = { query: string; status: string; from: string; to: string; page: number; pageSize: number; total: number };
type AdminNotification = { id: string; type: string; title: string; message: string; resourceType?: string | null; resourceId?: string | null; readAt?: string | null; createdAt: string };

const apiUrl = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:3000/api' : '/api');
const medigoLogo = new URL('../medigo-logo.png', import.meta.url).href;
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

function orderIdFromLocation() {
  const [, query = ''] = window.location.hash.slice(1).split('?');
  return new URLSearchParams(query).get('orderId') || '';
}

function pageFromLocation(application: Role) {
  const pages = application === 'ADMIN'
    ? [...adminPages, 'Masters', ...adminInternalPages]
    : ['Dashboard', 'Orders', 'Order List', 'Order Approval', 'Reports & Analytics', 'Settings & User Roles', 'Notifications'];
  const slug = window.location.hash.slice(1).split('?')[0];
  if (application === 'ADMIN' && slug === 'overview') return 'Dashboard';
  if (application === 'PHARMACY' && slug === 'assigned-orders') return 'Order List';
  return pages.find((page) => pageSlug(page) === slug) || pages[0];
}

function orderStatusFromLocation() {
  const [, query = ''] = window.location.hash.slice(1).split('?');
  const status = new URLSearchParams(query).get('status') || '';
  return isOrderStatusFilter(status) ? status : '';
}

function orderDateFiltersFromLocation() {
  const [, query = ''] = window.location.hash.slice(1).split('?');
  const params = new URLSearchParams(query);
  return { from: params.get('from') || '', to: params.get('to') || '' };
}

function localDateString(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function storedAuthItem(key: 'medigo-token' | 'medigo-user') {
  return localStorage.getItem(key) ?? sessionStorage.getItem(key);
}

function clearStoredAuth() {
  localStorage.removeItem('medigo-token');
  localStorage.removeItem('medigo-user');
  sessionStorage.removeItem('medigo-token');
  sessionStorage.removeItem('medigo-user');
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = storedAuthItem('medigo-token');
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData)) headers.set('content-type', 'application/json');
  if (token) headers.set('authorization', `Bearer ${token}`);
  const response = await fetch(`${apiUrl}${path}`, { ...options, headers });
  if (response.status === 401 && token) {
    clearStoredAuth();
    window.location.reload();
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(Array.isArray(body.message) ? body.message.join(', ') : body.message || 'Request failed');
  return body as T;
}

function PartnerRegistrationForm({ onBack }: { onBack: () => void }) {
  const [role, setRole] = useState<'PHARMACY' | 'DELIVERY'>('PHARMACY');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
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
      setVerificationToken(result.verificationToken);
    } catch (cause) {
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
      <img className="brand-logo brand-logo-login" src={medigoLogo} alt="MediGo" />
      <p className="eyebrow">APPLICATION RECEIVED</p>
      <h1>Thanks for registering</h1>
      <p className="muted">Your details are awaiting MediGo admin approval. We’ll send an email when your registration is approved.</p>
      <button type="button" className="primary" onClick={onBack}>Back to sign in</button>
    </section>;
  }

  return <form className="login-card partner-register-card" onSubmit={submit}>
    <img className="brand-logo brand-logo-login" src={medigoLogo} alt="MediGo" />
    <p className="eyebrow">PARTNER ONBOARDING</p>
    <h1>Register with MediGo</h1>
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
        <label>6-digit verification code<input name="otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={otp} onChange={(event) => setOtp(event.currentTarget.value)} /></label>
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
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [adminSidebarOpen, setAdminSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [adminDarkMode, setAdminDarkMode] = useState(() => localStorage.getItem('medigo-admin-theme') === 'dark');
  const [pharmacyDarkMode, setPharmacyDarkMode] = useState(() => localStorage.getItem('medigo-pharmacy-theme') === 'dark');
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderFilters, setOrderFilters] = useState<OrderFilters>(() => ({ query: '', status: orderStatusFromLocation(), ...orderDateFiltersFromLocation(), page: 1, pageSize: 25, total: 0 }));
  const [selected, setSelected] = useState<Order | null>(null);
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [pharmacies, setPharmacies] = useState<Choice[]>([]);
  const [serviceAreas, setServiceAreas] = useState<ServiceAreaChoice[]>([]);
  const [partners, setPartners] = useState<Choice[]>([]);
  const [metrics, setMetrics] = useState<{
    ordersToday: number;
    awaiting: number;
    inDelivery: number;
    delivered: number;
    total: number;
    statusCounts: Array<{ status: string; count: number }>;
  }>();
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [adminWorkflowCounts, setAdminWorkflowCounts] = useState<{ prescriptionRequests: number; pharmacyQuotations: number; deliveryAssignments: number } | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [pharmacyNotificationsOpen, setPharmacyNotificationsOpen] = useState(false);
  const [pharmacyReadVersion, setPharmacyReadVersion] = useState(0);
  const adminNotificationMenuRef = useRef<HTMLDivElement>(null);
  const notificationLoadSequenceRef = useRef(0);
  const pharmacyNotificationMenuRef = useRef<HTMLDivElement>(null);
  const [notificationError, setNotificationError] = useState('');
  const [notificationNotice, setNotificationNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const pharmacyNotifications = useMemo(() => orders
    .flatMap((order) => (order.statusHistory || []).map((entry) => ({ ...entry, order })))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()), [orders]);
  const readPharmacyNotificationIds = useMemo(
    () => new Set(getPharmacyReadNotificationIds(session?.user.email || '')),
    [session?.user.email, pharmacyReadVersion]
  );
  const pharmacyUnreadCount = pharmacyNotifications.filter((notification) => !readPharmacyNotificationIds.has(notification.id)).length;
  const unreadNotifications = notifications.filter((notification) => !notification.readAt);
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
      const query = params.toString();
      window.history.pushState({ orderStatus: next.status }, '', `#order-list${query ? `?${query}` : ''}`);
    }
    setOrderFilters((current) => ({ ...current, ...filters }));
  }, [application, page, orderFilters.status, orderFilters.from, orderFilters.to]);
  function navigateToPage(nextPage: string, params?: Record<string, string>) {
    setPage(nextPage);
    setSelected(null);
    if (application === 'ADMIN') setAdminSidebarOpen(false);
    const query = params ? new URLSearchParams(params).toString() : '';
    const hash = `#${pageSlug(nextPage)}${query ? `?${query}` : ''}`;
    if (window.location.hash !== hash) window.history.pushState(null, '', hash);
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

  function backFromOrder() {
    if (window.history.state?.orderDetail) {
      window.history.back();
      return;
    }
    setSelected(null);
    // Remove orderId from the URL hash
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
      const restoredOrderId = orderIdFromLocation();
      if (restoredOrderId) {
        // Re-open the order from URL (e.g. after browser back/forward)
        void openOrder(restoredOrderId);
      } else {
        setSelected(null);
      }
      if (application === 'ADMIN' && nextPage === 'Order list') {
        setOrderFilters((current) => ({
          ...current,
          status: orderStatusFromLocation(),
          ...orderDateFiltersFromLocation(),
          page: 1,
        }));
      }
    };
    window.addEventListener('popstate', restorePageFromLocation);
    window.addEventListener('hashchange', restorePageFromLocation);
    return () => {
      window.removeEventListener('popstate', restorePageFromLocation);
      window.removeEventListener('hashchange', restorePageFromLocation);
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
      if (event.key === 'Escape') setNotificationsOpen(false);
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
      if (event.key === 'Escape') setPharmacyNotificationsOpen(false);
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
      if (event.key === 'Escape') setAdminSidebarOpen(false);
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
      const params = new URLSearchParams({
        page: application === 'PHARMACY' ? '1' : String(orderFilters.page),
        limit: application === 'PHARMACY' ? '100' : String(orderFilters.pageSize),
      });
      if (application === 'ADMIN' && orderFilters.query.trim()) params.set('q', orderFilters.query.trim());
      if (application === 'ADMIN' && orderFilters.status) {
        const statuses = statusesForFilter(orderFilters.status);
        if (statuses) params.set('status', statuses.join(','));
      }
      if (application === 'ADMIN' && orderFilters.from) params.set('from', orderFilters.from);
      if (application === 'ADMIN' && orderFilters.to) params.set('to', orderFilters.to);
      const result = await request<{ data: Order[]; total: number }>(`/orders?${params}`);
      setOrders(result.data);
      setOrderFilters((current) => ({ ...current, total: result.total }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load orders');
    } finally {
      setBusy(false);
    }
  }, [application, orderFilters.page, orderFilters.pageSize, orderFilters.query, orderFilters.status, orderFilters.from, orderFilters.to]);

  useEffect(() => {
    if (!session || session.user.role !== application) return;
    void loadOrders();
  }, [session, application, loadOrders]);

  // Restore order detail view from URL on page load / refresh
  useEffect(() => {
    if (!session || session.user.role !== application) return;
    const restoredOrderId = orderIdFromLocation();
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
      storage.setItem('medigo-token', result.accessToken);
      storage.setItem('medigo-user', JSON.stringify(result.user));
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
      // Encode the order ID in the URL so it survives page refresh
      const currentSlug = window.location.hash.slice(1).split('?')[0] || pageSlug(page);
      const params = new URLSearchParams(window.location.hash.split('?')[1] || '');
      params.set('orderId', id);
      const hash = `#${currentSlug}?${params}`;
      window.history.pushState({ orderDetail: id, orderStatus: orderFilters.status }, '', hash);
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
          onSendReset={async (email) => {
            await request('/auth/admin-password-reset/send', { method: 'POST', body: JSON.stringify({ email }) });
          }}
          onVerifyReset={async (email, otp) => {
            const result = await request<{ verificationToken: string }>('/auth/admin-password-reset/verify', { method: 'POST', body: JSON.stringify({ email, otp }) });
            return result.verificationToken;
          }}
          onResetPassword={async (email, verificationToken, password) => {
            await request('/auth/admin-password-reset/complete', { method: 'POST', body: JSON.stringify({ email, verificationToken, password }) });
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
          : <div className="login-card"><form className="partner-sign-in-form" onSubmit={login}><img className="brand-logo brand-logo-login" src={medigoLogo} alt="MediGo" /><p className="eyebrow">MEDIGO OPERATIONS</p><h1>Pharmacy sign in</h1><label>Email<input name="email" type="email" autoComplete="username" required /></label><label>Password<input name="password" type="password" autoComplete="current-password" required /></label>{error && <p className="error">{error}</p>}<button className="primary">Sign in</button></form><button type="button" className="quiet partner-register-link" onClick={() => setRegistrationOpen(true)}>Register as a pharmacy or delivery partner</button></div>}
      </main>
    );
  };
  if (session.user.role !== application) return <main className="login-wrap"><p>This portal requires a {application.toLowerCase()} account.</p><button onClick={() => void signOut()}>Sign out</button></main>;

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
  return <div className={'dashboard-shell ' + (application === 'PHARMACY' ? `pharmacy-shell${sidebarOpen ? '' : ' pharmacy-sidebar-closed'}${sidebarCollapsed ? ' pharmacy-sidebar-collapsed' : ''}${pharmacyDarkMode ? ' pharmacy-dark' : ''}` : application === 'ADMIN' ? `admin-mobile-navigation${adminSidebarOpen ? ' is-open' : ''}${adminDarkMode ? ' admin-dark' : ''}` : '')}>
    {application === 'ADMIN' && adminSidebarOpen && <button type="button" className="admin-sidebar-backdrop" aria-label="Close navigation menu" onClick={() => setAdminSidebarOpen(false)} />}
    <aside className="sidebar" id={application === 'ADMIN' ? 'admin-sidebar-navigation' : undefined}>
      <div className="pharmacy-brand-row">
        <a className="brand"><img className="brand-logo" src={medigoLogo} alt="" /><span>MediGo<small>OPERATIONS</small></span></a>
        {application === 'ADMIN' && <button type="button" className="admin-sidebar-close" aria-label="Close navigation menu" onClick={() => setAdminSidebarOpen(false)}><span aria-hidden="true">×</span></button>}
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
        const group = orders ? 'orders' : masters ? 'masters' : financials ? 'financials' : pharmacies ? 'pharmacies' : 'delivery';
        const expanded = false;
        const pendingOrderCount = (adminWorkflowCounts?.prescriptionRequests || 0)
          + (adminWorkflowCounts?.pharmacyQuotations || 0)
          + (adminWorkflowCounts?.deliveryAssignments || 0);
        return <div className={`admin-nav-group${active ? ' active' : ''}`} key={item}>
          <div className="admin-nav-group-heading">
            <button type="button" className={`nav admin-nav-link${active ? ' active' : ''}`} aria-current={active ? 'page' : undefined} onClick={() => navigateToPage(item)}>
              <span>{item}</span>{orders && pendingOrderCount > 0 && <span className="admin-nav-count" aria-label={`${pendingOrderCount} pending orders`}>{pendingOrderCount > 99 ? '99+' : pendingOrderCount}</span>}
            </button>
          </div>
          <div className="admin-nav-submenu" id={`admin-menu-${group}`} aria-label={`${item} options`} aria-hidden={!expanded}>
            {orders ? <>
              {[
                { label: 'Requests', page: 'Prescription Requests', count: adminWorkflowCounts?.prescriptionRequests },
                { label: 'Quotations', page: 'Pharmacy Quotations', count: adminWorkflowCounts?.pharmacyQuotations },
                { label: 'Order list', page: 'Orders' },
              ].map((entry) => <button key={entry.page} type="button" className={page === entry.page ? 'active' : ''} tabIndex={expanded ? 0 : -1} onClick={() => navigateToPage(entry.page)}>
                <span>{entry.label}</span>
                {entry.count !== undefined && entry.count > 0 && <span className="admin-nav-count" aria-label={`${entry.count} pending`}>{entry.count > 99 ? '99+' : entry.count}</span>}
              </button>)}
            </> : financials ? <>
              {[
                { label: 'Overview', page: 'Financials' },
                { label: 'Transactions', page: 'Transactions' },
                { label: 'Pharmacy settlements', page: 'Pharmacy Settlements' },
                { label: 'Delivery settlements', page: 'Delivery Settlements' },
                { label: 'Refunds', page: 'Refunds' },
              ].map((entry) => <button key={entry.page} type="button" className={page === entry.page || (entry.page === 'Refunds' && page === 'Refunds & Cancellations') ? 'active' : ''} tabIndex={expanded ? 0 : -1} onClick={() => navigateToPage(entry.page)}>{entry.label}</button>)}
            </> : masters ? <>
              {['Customers', 'Pharmacies', 'Delivery partners', 'Service Areas'].map((masterPage) => <button key={masterPage} type="button" className={page === masterPage || (masterPage === 'Pharmacies' && ['Pharmacy table', 'Manage pharmacy access', 'Add pharmacy'].includes(page)) || (masterPage === 'Delivery partners' && ['Delivery partner table', 'Manage delivery access', 'Add delivery partner'].includes(page)) ? 'active' : ''} tabIndex={expanded ? 0 : -1} onClick={() => navigateToPage(masterPage)}>{masterPage}</button>)}
            </> : <>
              <button type="button" className={page === accessPage ? 'active' : ''} tabIndex={expanded ? 0 : -1} onClick={() => navigateToPage(accessPage)}>Manage access</button>
              <button type="button" className={page === tablePage || page === (pharmacies ? 'Add pharmacy' : 'Add delivery partner') ? 'active' : ''} tabIndex={expanded ? 0 : -1} onClick={() => navigateToPage(tablePage)}>{pharmacies ? 'Pharmacy table' : 'Delivery partner table'}</button>
            </>}
          </div>
        </div>;
      })}
      <div className="user-bottom">
        <span>{session.user.email}</span>
        <button className="nav pharmacy-sign-out" aria-label={application === 'PHARMACY' && sidebarCollapsed ? 'Sign out' : undefined} data-tooltip={application === 'PHARMACY' && sidebarCollapsed ? 'Sign out' : undefined} onClick={() => void signOut()}>{application === 'PHARMACY' && <span className="pharmacy-nav-icon" aria-hidden="true">↪</span>}<span className="pharmacy-nav-label">Sign out</span></button>
      </div>
    </aside>
    <main className="main">
      <header className="topbar">
        {application === 'ADMIN' && <button type="button" className="admin-sidebar-toggle" aria-label={adminSidebarOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={adminSidebarOpen} aria-controls="admin-sidebar-navigation" onClick={() => setAdminSidebarOpen((open) => !open)}><InlineIcon name={adminSidebarOpen ? 'close' : 'menu'} size={18} /></button>}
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
            <button className="notification-trigger pharmacy-notification-trigger" aria-expanded={pharmacyNotificationsOpen} aria-label={pharmacyUnreadCount ? `Open notifications, ${pharmacyUnreadCount} unread` : 'Open notifications'} onClick={() => setPharmacyNotificationsOpen((open) => !open)}>
              <svg className="notification-bell" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
              {pharmacyUnreadCount > 0 && <span className="notification-count">{pharmacyUnreadCount > 99 ? '99+' : pharmacyUnreadCount}</span>}
            </button>
            {pharmacyNotificationsOpen && <div className="notification-popover pharmacy-notification-popover">
              <div className="notification-heading"><strong>Notifications</strong><button className="text-button" disabled={!pharmacyUnreadCount} onClick={markAllPharmacyNotificationsRead}>Mark all as read</button></div>
              {pharmacyNotifications.length ? pharmacyNotifications.map((notification) => <button className={'notification-item' + (readPharmacyNotificationIds.has(notification.id) ? '' : ' unread')} key={`${notification.order.id}-${notification.id}`} onClick={() => { markPharmacyNotificationRead(notification.id); setPharmacyNotificationsOpen(false); navigateToPage('Order List'); void openOrder(notification.order.id); }}>
                <strong>{formatOrderStatus(notification.toStatus)}</strong><span>{notification.order.publicId}</span><time>{new Date(notification.createdAt).toLocaleString()}</time>
              </button>) : <p className="muted empty">No order updates yet.</p>}
            </div>}
          </div>}
          {application === 'ADMIN' && <div className="notification-menu" ref={adminNotificationMenuRef}>
            <button className="notification-trigger" aria-expanded={notificationsOpen} aria-label={unreadCount ? 'Open notifications, ' + unreadCount + ' unread' : 'Open notifications'} onClick={() => { const willOpen = !notificationsOpen; setNotificationsOpen(willOpen); if (willOpen) { setNotificationNotice(''); void loadNotifications(); } }}>
              <svg className="notification-bell" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
              <span className="notification-trigger-label">Notifications</span>
              {unreadCount > 0 && <span className="notification-count">{unreadCount > 99 ? '99+' : unreadCount}</span>}
            </button>
            {notificationsOpen && <div className="notification-popover">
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
              </button>) : <p className="muted empty">No unread notifications. Read messages are available in history.</p>}
            </div>}
          </div>}
          {application === 'PHARMACY' && <button onClick={() => void loadOrders()}>Refresh</button>}
        </div>
      </header>
      <section className={'content' + (application === 'ADMIN' && page === 'Dashboard' && !selected ? ' admin-dashboard-content' : '')}>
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
        {!(application === 'ADMIN' && !selected && ['Prescription Requests', 'Pharmacy Quotations'].includes(page)) && <>
          {['Customers', 'Pharmacies', 'Delivery partners'].includes(page) && <p className="eyebrow">MASTERS</p>}
          {page === 'Add medicine' && <p className="eyebrow">MEDICINES</p>}
          <h1 className={page === 'Masters' ? 'admin-masters-title' : undefined}>{selected ? 'Order ' + selected.publicId : page === 'Add medicine' ? 'Add Medicine' : page === 'Prescription Requests' ? 'Requests' : page === 'Pharmacy Quotations' ? 'Quotations' : page}</h1>
        </>}
        {!selected && application === 'ADMIN' && page === 'Dashboard' && <p className="page-subtitle">Order activity and operational priorities at a glance.</p>}
        {error && <p className="error">{error}</p>}
        {notice && <p className="success">{notice}</p>}
        {busy && <p className="muted">Loading...</p>}
        {selected ? <OrderDetails key={selected.id} application={application} order={selected} pharmacies={pharmacies} serviceAreas={serviceAreas} mutate={mutate} back={backFromOrder} download={downloadPrescription} onError={(message) => setError(message)} />
          : application === 'ADMIN' && ['Manage pharmacy access', 'Manage delivery access'].includes(page) ? <PartnerAccessRequests role={page === 'Manage pharmacy access' ? 'PHARMACY' : 'DELIVERY'} registrations={registrations} onReview={reviewRegistration} onVerifyDocuments={verifyRegistrationDocuments} onOpenDocument={openRegistrationDocument} />
          : application === 'ADMIN' && page === 'Dashboard' ? <><AdminOverview metrics={metrics} pharmacies={pharmacies.length} deliveryPartners={partners.length} navigate={navigateToPage} openOrders={openOrdersFromOverview} /><OrdersPanel orders={orders} openOrder={openOrder} total={orderFilters.total} page={orderFilters.page} filters={orderFilters} onFiltersChange={updateOrderFilters} /><button className="quiet" onClick={() => navigateToPage('Reports')}>View reports</button></>
          : application === 'ADMIN' && page === 'Orders' ? <OrdersHome navigate={navigateToPage} counts={adminWorkflowCounts} />
          : application === 'ADMIN' && page === 'Order list' ? <OrdersPanel orders={orders} openOrder={openOrder} total={orderFilters.total} page={orderFilters.page} filters={orderFilters} onFiltersChange={updateOrderFilters} showStatusTabs />
          : application === 'ADMIN' ? <AdminOperations key={`${page}-${window.location.hash}`} page={page} request={request} openOrder={openOrder} navigate={navigateToPage} openNotification={openNotification} onWorkflowCountsChange={loadAdminWorkflowCounts} />
          : page === 'Dashboard' ? <PharmacyDashboard orders={orders} total={orderFilters.total} openOrder={openOrder} onViewAll={() => navigateToPage('Order List')} />
          : page === 'Orders' ? <PharmacyOrdersHome orders={orders} total={orderFilters.total} onOpenList={() => navigateToPage('Order List')} onOpenApproval={() => navigateToPage('Order Approval')} />
          : page === 'Order List' ? <PharmacyOrdersPage orders={orders} total={orderFilters.total} openOrder={openOrder} />
          : page === 'Order Approval' ? <PharmacyOrdersPage orders={orders} total={orderFilters.total} openOrder={openOrder} approvalOnly />
          : <PharmacyWorkspacePage page={page} orders={orders} accountEmail={session.user.email} openOrder={openOrder} onViewOrders={() => navigateToPage('Order List')} />}
      </section>
    </main>
  </div>;
}

function OrdersHome({ navigate, counts }: { navigate: (page: string) => void; counts: { prescriptionRequests: number; pharmacyQuotations: number; deliveryAssignments: number } | null }) {
  const sections = [
    { title: 'Prescription requests', description: 'Review incoming prescriptions and assign a pharmacy.', page: 'Prescription Requests', count: counts?.prescriptionRequests, action: 'Review requests' },
    { title: 'Pharmacy quotations', description: 'Compare pharmacy quotes and approve the customer price.', page: 'Pharmacy Quotations', count: counts?.pharmacyQuotations, action: 'Review quotations' },
    { title: 'Order list', description: 'Search orders, review status, and open order details.', page: 'Order list', action: 'Browse orders' },
    { title: 'Delivery assignments', description: 'Review ready orders waiting for a delivery partner and send a priority offer.', page: 'Delivery assignments', count: counts?.deliveryAssignments, action: 'Open assignment queue' },
  ];
  return <section className="workspace">
    <header className="support-section-heading"><p>Choose an order workflow to continue.</p></header>
    <div className="admin-partner-operation-cards orders-home-cards">
      {sections.map((section) => <button key={section.page} type="button" className="admin-partner-operation-card orders-home-card" onClick={() => navigate(section.page)}>
        <span className="admin-partner-operation-copy"><span className="orders-home-card-heading"><strong>{section.title}</strong>{section.count !== undefined && <span className={`orders-pending-count${section.count > 0 ? ' has-pending' : ''}`} aria-label={`${section.count} pending`}><b>{section.count}</b><span>pending</span></span>}</span><small>{section.description}</small></span>
        <span className="admin-partner-operation-action">{section.action} <span aria-hidden="true">→</span></span>
      </button>)}
    </div>
  </section>;
}

function AdminOverview({
  metrics,
  pharmacies,
  deliveryPartners,
  navigate,
  openOrders,
}: {
  metrics?: {
    ordersToday: number;
    awaiting: number;
    inDelivery: number;
    delivered: number;
    total: number;
    statusCounts: Array<{ status: string; count: number }>;
  };
  pharmacies: number;
  deliveryPartners: number;
  navigate: (page: string) => void;
  openOrders: (status?: string, dateRange?: { from: string; to: string }) => void;
}) {
  const today = new Date();
  const todayRange = { from: localDateString(today), to: localDateString(today) };
  const monthStart = new Date(today);
  monthStart.setDate(monthStart.getDate() - 29);
  const monthRange = { from: localDateString(monthStart), to: localDateString(today) };
  const orderMetrics = [
    { label: 'Orders today', value: metrics?.ordersToday, detail: 'Created today', tone: 'green', icon: 'package' as const, status: '', range: todayRange },
    { label: 'Awaiting action', value: metrics?.awaiting, detail: 'Needs operational review', tone: 'amber', icon: 'clock' as const, status: 'AWAITING_ACTION', range: monthRange },
    { label: 'In delivery', value: metrics?.inDelivery, detail: 'Currently with delivery', tone: 'blue', icon: 'truck' as const, status: 'IN_DELIVERY', range: monthRange },
    { label: 'Delivered', value: metrics?.delivered, detail: 'Completed orders', tone: 'neutral', icon: 'check' as const, status: 'DELIVERED', range: monthRange },
  ];
  const workspaces = [
    { label: 'Pharmacies', value: pharmacies, detail: 'In the MediGo network', page: 'Pharmacies', action: 'Manage pharmacies' },
    { label: 'Delivery partners', value: deliveryPartners, detail: 'Available partner records', page: 'Delivery partners', action: 'Manage delivery' },
  ];
  const statuses = [...(metrics?.statusCounts || [])].sort((a, b) => b.count - a.count);
  return <>
    <div className="admin-metrics" aria-label="Order summary">
      {orderMetrics.map((item) => <button type="button" className={'admin-metric ' + item.tone} key={item.label} onClick={() => openOrders(item.status, item.range)} aria-label={`View ${item.value ?? 0} ${item.label.toLowerCase()} orders`}>
        <div><span>{item.label}</span><span className="admin-metric-icon"><InlineIcon name={item.icon} size={18} /></span></div>
        <strong>{item.value ?? '—'}</strong>
        <small>{item.detail}</small>
      </button>)}
    </div>
    <section className="admin-status-panel" aria-label="Order status breakdown">
      <header><div><h2>Order status</h2><p>Breakdown for the last 30 days</p></div><span>{metrics?.total ?? '—'} orders</span></header>
      {statuses.length ? <div className="admin-status-list">{statuses.map((item) => {
        const percentage = metrics?.total ? Math.round(item.count / metrics.total * 100) : 0;
        return <button type="button" className="admin-status-row" key={item.status} onClick={() => openOrders(`EXACT:${item.status}`, monthRange)} aria-label={`View ${item.count} ${formatOrderStatus(item.status)} orders`}>
          <div className="admin-status-label"><span>{formatOrderStatus(item.status)}</span><strong>{item.count}</strong></div>
          <div className="admin-status-track"><i className={'status-' + item.status.toLowerCase().replaceAll('_', '-')} style={{ width: `${percentage}%` }} /></div>
        </button>;
      })}</div> : <p className="admin-status-empty">No order activity in this period.</p>}
    </section>
    <section className="admin-operations" aria-label="Operational areas">
      <header><div><h2>Operations</h2><p>Keep the care network and incoming requests moving.</p></div></header>
      <div className="admin-operation-grid">
        {workspaces.map((item) => <button className="admin-operation-card" key={item.page} onClick={() => navigate(item.page)}>
          <span className="admin-operation-count">{item.value}</span>
          <span className="admin-operation-copy"><strong>{item.label}</strong><small>{item.detail}</small></span>
          <span className="admin-operation-action">{item.action}<b aria-hidden="true">→</b></span>
        </button>)}
      </div>
    </section>
  </>;
}

function PartnerAccessRequests({
  role,
  registrations,
  onReview,
  onVerifyDocuments,
  onOpenDocument,
}: {
  role: 'PHARMACY' | 'DELIVERY';
  registrations: Registration[];
  onReview: (id: string, decision: 'approve' | 'reject') => Promise<void>;
  onVerifyDocuments: (id: string) => Promise<void>;
  onOpenDocument: (id: string, documentType: 'identity' | 'pan' | 'driving-license') => Promise<void>;
}) {
  const requests = registrations.filter((registration) => registration.role === role);
  const label = role === 'PHARMACY' ? 'pharmacy' : 'delivery partner';
  const applicationId = new URLSearchParams(window.location.hash.split('?')[1] || '').get('applicationId');
  const [query, setQuery] = useState('');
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
      <div><span className="eyebrow">PARTNER ONBOARDING</span><h2>{label === 'pharmacy' ? 'Pharmacy access requests' : 'Delivery partner access requests'}</h2><p className="muted">Review and decide who can join the MediGo {label} network.</p></div>
      <span className="partner-access-count">{requests.length} pending</span>
    </header>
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
        {role === 'DELIVERY' && !item.documentsVerifiedAt && <button className="quiet" disabled={!documentsUploaded} title={!documentsUploaded ? 'All three documents must be uploaded before verification.' : undefined} onClick={() => void onVerifyDocuments(item.id)}>Verify documents</button>}
        <button className="primary" disabled={role === 'DELIVERY' && !item.documentsVerifiedAt} title={role === 'DELIVERY' && !item.documentsVerifiedAt ? 'Review and verify all three documents before approval.' : undefined} onClick={() => void onReview(item.id, 'approve')}>Approve</button>
        <button className="quiet" onClick={() => void onReview(item.id, 'reject')}>Decline</button>
      </div>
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
          {filteredOrders.slice(0, 5).map((order) => <tr key={order.id} onClick={() => openOrder(order.id)}>
            <td><button className="text-button">{order.publicId}</button></td>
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
      <p className="workspace-note">Pharmacy access and user roles are managed by your MediGo administrator. Contact your administrator if this account needs an access change.</p>
    </section>}
  </div>;
}

function OrdersPanel({
  orders,
  openOrder,
  total = orders.length,
  page = 1,
  filters,
  onFiltersChange,
  showFilters = true,
  showCustomerDetails = true,
  showStatusTabs = false,
  showStatusFilter = true,
}: {
  orders: Order[];
  openOrder: (id: string) => void;
  total?: number;
  page?: number;
  filters?: OrderFilters;
  onFiltersChange?: (filters: Partial<OrderFilters>) => void;
  showFilters?: boolean;
  showCustomerDetails?: boolean;
  showStatusTabs?: boolean;
  showStatusFilter?: boolean;
}) {
  const [search, setSearch] = useState(filters?.query || '');
  useEffect(() => setSearch(filters?.query || ''), [filters?.query]);
  useEffect(() => {
    if (!onFiltersChange || search === (filters?.query || '')) return;
    const timer = window.setTimeout(() => onFiltersChange({ query: search, page: 1 }), 300);
    return () => window.clearTimeout(timer);
  }, [search, filters?.query, onFiltersChange]);

  return <section className={`panel admin-orders-panel${showStatusTabs ? ' admin-orders-page' : ''}`}>
    {!showStatusTabs && <h2>{!showCustomerDetails || (page === 1 && showFilters) ? 'Orders' : 'Recent orders'} <span className="muted">{total} results</span></h2>}
    {showFilters && <div className="admin-toolbar order-toolbar">
      <input className="admin-input" aria-label="Search orders" placeholder="Search order ID or customer name" value={search} onChange={(event) => setSearch(event.target.value)} />
      {!showStatusTabs && showStatusFilter && <label className="order-status-control"><span>Status</span><select className="admin-input" aria-label="Filter by status" value={filters?.status || ''} onChange={(event) => onFiltersChange?.({ status: event.target.value, page: 1 })}>
          <option value="">All statuses</option>
          {orderStatuses.map((status) => <option key={status} value={status}>{formatOrderStatus(status)}</option>)}
        </select></label>}
    </div>}
    {showFilters && showStatusTabs && <div className="order-status-filters" role="group" aria-label="Filter orders by status">
      <button type="button" className={!filters?.status ? 'active' : ''} aria-pressed={!filters?.status} onClick={() => onFiltersChange?.({ status: '', page: 1 })}>All statuses</button>
      <button type="button" className={filters?.status === 'AWAITING_ACTION' ? 'active' : ''} aria-pressed={filters?.status === 'AWAITING_ACTION'} onClick={() => onFiltersChange?.({ status: 'AWAITING_ACTION', page: 1 })}>Awaiting action</button>
      {filters?.status.startsWith('EXACT:') && <button type="button" className="active" aria-pressed="true">{formatOrderStatus(filters.status.slice('EXACT:'.length))}</button>}
      {orderStatuses.map((status) => <button type="button" key={status} className={filters?.status === status ? 'active' : ''} aria-pressed={filters?.status === status} onClick={() => onFiltersChange?.({ status, page: 1 })}>{formatOrderStatus(status)}</button>)}
    </div>}
    {(filters?.from || filters?.to) && <div className="orders-date-scope" aria-live="polite"><span>Created {filters.from || 'any time'} through {filters.to || 'today'}</span><button type="button" onClick={() => onFiltersChange?.({ from: '', to: '', page: 1 })}>Clear date filter</button></div>}
    <div className="table-wrap"><table><thead><tr><th>Order</th><th>{showCustomerDetails ? 'Customer' : 'Order details'}</th>{showCustomerDetails && <th>Pharmacy</th>}<th>Status</th><th>Age</th><th>Created</th></tr></thead><tbody>{orders.map((order) => {
        const ageHours = Math.floor((Date.now() - new Date(order.createdAt).getTime()) / 3_600_000);
        const isAwaiting = ['NEW', 'NEEDS_DETAILS', 'ASSIGNED', 'REVIEWING', 'ESTIMATED', 'PRESCRIPTION_SUBMITTED', 'ADMIN_REVIEW', 'PHARMACY_ASSIGNED', 'AWAITING_PHARMACY_QUOTATION', 'QUOTATION_RECEIVED', 'ADMIN_APPROVED_QUOTATION', 'AWAITING_CUSTOMER_APPROVAL'].includes(order.status);
        const age = ageHours < 24 ? `${Math.max(0, ageHours)}h` : `${Math.floor(ageHours / 24)}d`;
        const orderSummary = order.items?.length
          ? `${order.items[0].description}${order.items.length > 1 ? ` +${order.items.length - 1} more` : ''}`
          : order.files?.length ? 'Prescription attached' : 'Order details unavailable';
        return <tr key={order.id} onClick={() => openOrder(order.id)}>
          <td data-label="Order"><button className="text-button">{order.publicId}</button></td>
          <td data-label={showCustomerDetails ? 'Customer' : 'Details'}>{showCustomerDetails ? order.customer?.name || order.customer?.phone || 'Customer' : orderSummary}</td>
          {showCustomerDetails && <td data-label="Pharmacy">{order.pharmacyAssignments?.[0]?.pharmacy?.name || 'Unassigned'}</td>}
          <td data-label="Status"><span className="status">{formatOrderStatus(order.status)}</span></td>
          <td data-label="Age"><span className={isAwaiting && ageHours >= 24 ? 'overdue' : ''}>{age}</span></td>
          <td data-label="Created">{new Date(order.createdAt).toLocaleDateString()}</td>
        </tr>;
      })}</tbody></table>{orders.length === 0 && <p className="muted empty">No orders found.</p>}</div>
    {onFiltersChange && (() => {
      const pageSize = filters?.pageSize || 25;
      const pageCount = Math.max(1, Math.ceil(total / pageSize));
      return <div className="admin-pagination">
        <span className="muted admin-pagination-page">Page <strong>{page}</strong> of {pageCount}</span>
        <div className="admin-page-controls"><label className="admin-page-size">Rows per page<select className="admin-input" aria-label="Rows per page" value={pageSize} onChange={(event) => onFiltersChange({ pageSize: Number(event.target.value), page: 1 })}><option value={10}>10</option><option value={25}>25</option><option value={50}>50</option></select></label><div className="actions"><button disabled={page <= 1} onClick={() => onFiltersChange({ page: page - 1 })}>Previous</button><button disabled={page >= pageCount} onClick={() => onFiltersChange({ page: page + 1 })}>Next</button></div></div>
      </div>;
    })()}
  </section>;
}

function OrderDetails({ application, order, pharmacies, serviceAreas, mutate, back, download, onError }: { application: Role; order: Order; pharmacies: Choice[]; serviceAreas: ServiceAreaChoice[]; mutate: (path: string, body: unknown, message: string) => Promise<void>; back: () => void; download: (orderId: string, fileId: string, filename: string) => Promise<void>; onError: (message: string) => void }) {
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
  const [mapTheme, setMapTheme] = useState<'dark' | 'light'>(() => {
    return localStorage.getItem('medigo-admin-theme') === 'dark' ? 'dark' : 'light';
  });
  const deltaLat = 0.0035;
  const deltaLng = 0.0055;
  const osmEmbedUrl = hasDeliveryLocation
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${(deliveryLongitude - deltaLng).toFixed(6)}%2C${(deliveryLatitude - deltaLat).toFixed(6)}%2C${(deliveryLongitude + deltaLng).toFixed(6)}%2C${(deliveryLatitude + deltaLat).toFixed(6)}&layer=mapnik&marker=${deliveryLatitude.toFixed(6)}%2C${deliveryLongitude.toFixed(6)}`
    : '';
  const googleMapsUrl = hasDeliveryLocation
    ? `https://www.google.com/maps/search/?api=1&query=${deliveryLatitude},${deliveryLongitude}`
    : '';
  const deliveryMapUrl = hasDeliveryLocation
    ? `https://www.openstreetmap.org/?mlat=${deliveryLatitude}&mlon=${deliveryLongitude}#map=17/${deliveryLatitude}/${deliveryLongitude}`
    : '';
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
    PRESCRIPTION_SUBMITTED: 'Prescription received. Admin must review and assign a registered pharmacy partner.',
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
    <button className="quiet" onClick={back}>← Back to orders</button>
    <header className="order-detail-heading">
      <div><span className="eyebrow">ORDER REQUEST</span><h2>{order.publicId}</h2></div>
      <span className="status">{formatOrderStatus(order.status)}</span>
    </header>
    <p className="order-status-guidance">{statusGuidance[order.status] || 'Review the latest order information.'}</p>

    {order.preferredPharmacy && <div className="admin-preferred-pharmacy-note">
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
          <h3>Delivery partner location</h3>
          <p>{delivery?.partner.name || 'Delivery partner'} · Refreshes every 10 seconds</p>
        </div>
        <span className={`admin-live-delivery-indicator${hasDeliveryLocation ? ' is-sharing' : ''}`}>
          <i aria-hidden="true" />{hasDeliveryLocation ? 'Location received' : 'Waiting for location'}
        </span>
      </header>
      {hasDeliveryLocation && latestDeliveryLocation ? <div className="admin-live-delivery-map-card">
        <div className={`admin-live-delivery-map-frame${mapTheme === 'dark' ? ' map-dark' : ''}`}>
          <iframe
            title={`Live map for ${delivery?.partner.name || 'delivery partner'}`}
            src={osmEmbedUrl}
            className="admin-live-delivery-iframe"
            loading="lazy"
          />
          <div className="admin-live-map-badge">
            <span className="admin-live-map-pulse-dot" />
            <div>
              <strong>{delivery?.partner.name || 'Delivery partner'}</strong>
              <small>{delivery?.partner.phone ? `${delivery.partner.phone} · Active courier` : 'Active courier'}</small>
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
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noreferrer"
              className="admin-live-map-link-btn"
              title="Open in Google Maps"
            >
              Google Maps <span aria-hidden="true">↗</span>
            </a>
            <a
              href={deliveryMapUrl}
              target="_blank"
              rel="noreferrer"
              className="admin-live-map-link-btn osm-btn"
              title="Open in OpenStreetMap"
            >
              OSM <span aria-hidden="true">↗</span>
            </a>
          </div>
        </div>
        <div className="admin-live-delivery-meta-bar">
          <div className="admin-live-meta-item">
            <span>Live Coordinates</span>
            <strong>{deliveryLatitude.toFixed(6)}, {deliveryLongitude.toFixed(6)}</strong>
          </div>
          {order.address?.line1 && <div className="admin-live-meta-item">
            <span>Delivering To</span>
            <strong>{[order.address?.line1, order.address?.area, order.address?.city].filter(Boolean).join(', ')}</strong>
          </div>}
          <div className="admin-live-meta-item">
            <span>Last GPS Update</span>
            <strong>{new Date(latestDeliveryLocation.recordedAt).toLocaleString()}</strong>
          </div>
        </div>
      </div> : <p className="admin-live-delivery-empty">
        The partner has not shared a location for this delivery yet. Location will appear here after sharing starts in the delivery app.
      </p>}
    </section>}

    {latestUpdate && <div className="order-latest-update"><strong>{order.status === 'DELIVERED' ? 'Delivered' : 'Latest status update'}: {formatOrderStatus(latestUpdate.toStatus)}</strong><time>{new Date(latestUpdate.createdAt).toLocaleString()}</time>{application === 'ADMIN' && latestUpdate.note && <p>{latestUpdate.note}</p>}</div>}

    {showPrescription && !!order.files?.length && <div style={{ marginTop: 20 }}>
      <h3>Prescription Document</h3>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 8 }}>
        {order.files.map((file) => <button className="text-button file-button" key={file.id} onClick={() => void download(order.id, file.id, file.originalName).catch((cause) => onError(cause instanceof Error ? cause.message : 'Could not download prescription'))}>
          <InlineIcon name="file" size={14} /> {application === 'ADMIN' ? `${file.originalName} · Review / Download` : 'Download prescription'}
        </button>)}
      </div>
    </div>}

    {/* ADMIN ACTION 1: ASSIGN PRESCRIPTION TO REGISTERED PHARMACY */}
    {application === 'ADMIN' && (['PRESCRIPTION_SUBMITTED', 'ADMIN_REVIEW', 'NEW'].includes(order.status) || (order.status === 'NEEDS_DETAILS' && !order.assignedPharmacyId && !order.pharmacyAssignments?.length)) && <div className="admin-order-action-card">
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
            <span>MediGo discount · {mediGoDiscountPercent.toFixed(2)}%</span><strong>−{formatMoney(mediGoDiscountAmount)}</strong>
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
      <div className="detail-grid">
        <div><span className="muted">PAYMENT METHOD</span><strong>{order.paymentMethod === 'ONLINE' ? 'Online Payment' : order.paymentMethod || 'Not recorded'}</strong></div>
        <div><span className="muted">PAYMENT STATUS</span><strong>{paymentStatusLabel}</strong></div>
        <div><span className="muted">CUSTOMER TOTAL</span><strong>{order.finalTotal ? formatMoney(order.finalTotal) : estimate ? formatMoney(estimate.total) : 'Not available'}</strong></div>
        {order.partnerPrice && <div><span className="muted">PHARMACY PARTNER PRICE</span><strong>{formatMoney(order.partnerPrice)}</strong></div>}
        {order.platformMargin && <div><span className="muted">PLATFORM GROSS MARGIN</span><strong>{formatMoney(order.platformMargin)}</strong></div>}
        {order.deliveryCharge && <div><span className="muted">DELIVERY FEE</span><strong>{formatMoney(order.deliveryCharge)}</strong></div>}
        {application === 'ADMIN' && <div>
          <span className="muted">PHARMACY SETTLEMENT</span>
          <strong>{order.pharmacySettlementStatus || 'PENDING'}</strong>
          {order.pharmacySettlementStatus !== 'SETTLED' && <small className="muted" style={{ display: 'block', marginTop: 4 }}>Record payment reference in Financials → Pharmacy settlements.</small>}
        </div>}
      </div>
    </div>}

    {application === 'ADMIN' && ['PRESCRIPTION_SUBMITTED', 'ADMIN_REVIEW', 'PHARMACY_ASSIGNED', 'AWAITING_PHARMACY_QUOTATION', 'QUOTATION_RECEIVED', 'ADMIN_APPROVED_QUOTATION', 'AWAITING_CUSTOMER_APPROVAL', 'CUSTOMER_APPROVED', 'PAYMENT_PENDING', 'PAYMENT_SUCCESSFUL', 'PREPARING', 'READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'DELIVERY_ACCEPTED', 'PAYMENT_FAILED', 'NEW', 'NEEDS_DETAILS', 'ASSIGNED', 'REVIEWING', 'ESTIMATED', 'APPROVED', 'READY', 'FAILED_DELIVERY'].includes(order.status) && <section className="refund-cancellation-action" aria-label="Cancel order" style={{ marginTop: 20 }}>
      <div><h3 style={{ margin: '0 0 4px' }}>Cancel this order</h3><p className="muted" style={{ margin: 0 }}>The customer will be notified. Any refund must be handled separately in Financials.</p></div>
      <label>Cancellation reason<input className="admin-input" minLength={5} maxLength={500} value={cancellationReason} onChange={(event) => setCancellationReason(event.target.value)} placeholder="Why is this order being cancelled?" /></label>
      <button type="button" className="quiet" disabled={cancellationReason.trim().length < 5} onClick={() => void mutate(`/admin/orders/${order.id}/cancel`, { reason: cancellationReason.trim() }, `Order ${order.publicId} cancelled. The customer was notified.`)}>Cancel order</button>
    </section>}
  </section>;
}

export default DashboardApp;
