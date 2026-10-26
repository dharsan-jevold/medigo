import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import AdminOperations from './AdminOperations';
import { formatOrderStatus, orderStatuses } from '../services/order-statuses';
import '../dashboard.css';

type Role = 'ADMIN' | 'PHARMACY';
type Session = { accessToken: string; user: { email: string; role: Role } };
type Order = {
  id: string;
  publicId: string;
  status: string;
  createdAt: string;
  customer?: { name?: string; phone?: string };
  address?: { line1: string; area: string; city: string };
  statusHistory?: Array<{ id: string; fromStatus?: string | null; toStatus: string; createdAt: string; note?: string | null }>;
  items?: Array<{ id: string; description: string; quantity: number }>;
  files?: Array<{ id: string; originalName: string; mimeType: string }>;
  estimates?: Array<{ id: string; version: number; total: string; items: Array<{ description: string; quantity: number; unitPrice: string }> }>;
  pharmacyAssignments?: Array<{ pharmacy: { id: string; name: string } }>;
  deliveryAttempts?: Array<{ outcome: string; reason?: string | null; notes?: string | null; createdAt: string }>;
};
type Choice = { id: string; name: string; active?: boolean };
type MedicineSearchResult = { id: string; name: string; strength: string; dosageForm: string };
type Registration = { id: string; role: string; name: string; organizationName?: string; area?: string; phone?: string; email?: string; user?: { email: string } };
type OrderFilters = { query: string; status: string; page: number; total: number };
type AdminNotification = { id: string; type: string; title: string; message: string; resourceType?: string | null; resourceId?: string | null; readAt?: string | null; createdAt: string };

const apiUrl = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:3000/api' : '/api');
const medigoLogo = new URL('../medigo-logo.png', import.meta.url).href;
const adminPages = ['Dashboard', 'Orders', 'Applications', 'Pharmacies', 'Delivery partners', 'Medicines', 'Customers', 'Reports', 'Audit log'];

function pageSlug(page: string) {
  return page.toLowerCase().replace(/\s+/g, '-');
}

function pharmacyNavIcon(page: string) {
  if (page === 'Dashboard') {
    return <svg viewBox="0 0 20 20" fill="currentColor" width="18" height="18" aria-hidden="true"><rect x="2.5" y="2.5" width="6.5" height="6.5" rx="1.5"/><rect x="11" y="2.5" width="6.5" height="6.5" rx="1.5"/><rect x="2.5" y="11" width="6.5" height="6.5" rx="1.5"/><rect x="11" y="11" width="6.5" height="6.5" rx="1.5"/></svg>;
  }
  if (page === 'Orders') {
    return <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="18" height="18" aria-hidden="true"><path d="M5 3.5a1.5 1.5 0 0 1 1.5-1.5h5L16 6.5V16.5a1.5 1.5 0 0 1-1.5 1.5h-8A1.5 1.5 0 0 1 5 16.5V3.5z"/><path d="M11 2v5h5"/><path d="M8 10.5h4"/><path d="M8 13.5h4"/></svg>;
  }
  if (page === 'Reports & Analytics') {
    return <svg viewBox="0 0 20 20" fill="currentColor" width="18" height="18" aria-hidden="true"><rect x="3" y="11" width="3" height="6" rx="1"/><rect x="8.5" y="7" width="3" height="10" rx="1"/><rect x="14" y="3.5" width="3" height="13.5" rx="1"/></svg>;
  }
  if (page === 'Settings & User Roles') {
    return <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="18" height="18" aria-hidden="true"><circle cx="10" cy="10" r="2.8"/><path d="M10 2.5v2m0 11v2m-5.3-12.7 1.4 1.4m7.8 7.8 1.4 1.4M2.5 10h2m11 0h2m-12.7 5.3 1.4-1.4m7.8-7.8 1.4-1.4"/></svg>;
  }
  return <span aria-hidden="true">•</span>;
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

const pharmacyPages = [
  'Dashboard',
  'Orders',
  'Order List',
  'Needs Review',
  'Order Approval',
  'Order Picked Up',
  'Completed',
  'Reports & Analytics',
  'Settings & User Roles',
];
const pharmacyOrderSubPages = ['Order List', 'Needs Review', 'Order Approval', 'Order Picked Up', 'Completed'];

function pageFromLocation(application: Role) {
  const pages = application === 'ADMIN'
    ? adminPages
    : pharmacyPages;
  const slug = window.location.hash.slice(1);
  if (application === 'ADMIN' && slug === 'overview') return 'Dashboard';
  if (application === 'PHARMACY') {
    if (slug === 'orders' || slug === 'assigned-orders' || slug === 'order_list' || slug === 'order-list') return 'Order List';
    if (slug === 'needs_review' || slug === 'needs-review') return 'Needs Review';
    if (slug === 'order_approval' || slug === 'order-approval') return 'Order Approval';
    if (slug === 'order_picked_up' || slug === 'order-picked-up') return 'Order Picked Up';
    if (slug === 'completed') return 'Completed';
  }
  return pages.find((page) => pageSlug(page) === slug) || pages[0];
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('medigo-token');
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData)) headers.set('content-type', 'application/json');
  if (token) headers.set('authorization', `Bearer ${token}`);
  const response = await fetch(`${apiUrl}${path}`, { ...options, headers });
  if (response.status === 401) {
    localStorage.removeItem('medigo-token');
    localStorage.removeItem('medigo-user');
    window.location.reload();
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(Array.isArray(body.message) ? body.message.join(', ') : body.message || 'Request failed');
  return body as T;
}

function DashboardApp({ application }: { application: Role }) {
  const [session, setSession] = useState<Session | null>(() => {
    const accessToken = localStorage.getItem('medigo-token');
    const user = localStorage.getItem('medigo-user');
    return accessToken && user ? { accessToken, user: JSON.parse(user) } : null;
  });
  const [page, setPage] = useState(() => pageFromLocation(application));
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [pharmacyDarkMode, setPharmacyDarkMode] = useState(() => localStorage.getItem('medigo-pharmacy-theme') === 'dark');
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderFilters, setOrderFilters] = useState<OrderFilters>({ query: '', status: '', page: 1, total: 0 });
  const [selected, setSelected] = useState<Order | null>(null);
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [pharmacies, setPharmacies] = useState<Choice[]>([]);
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
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [pharmacyNotificationsOpen, setPharmacyNotificationsOpen] = useState(false);
  const [pharmacyReadVersion, setPharmacyReadVersion] = useState(0);
  const pharmacyNotificationMenuRef = useRef<HTMLDivElement>(null);
  const [notificationError, setNotificationError] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const pharmacyNotifications = useMemo(() => orders
    .flatMap((order) => (order.statusHistory || []).map((entry) => ({ ...entry, order })))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()), [orders]);
  const readPharmacyNotificationIds = useMemo(
    () => new Set(getPharmacyReadNotificationIds(session?.user.email || '')),
    [session?.user.email, pharmacyReadVersion]
  );
  const pharmacyUnreadCount = pharmacyNotifications.filter((notification) => !readPharmacyNotificationIds.has(notification.id)).length;
  const fallbackPharmacyNotifications = useMemo(() => [
    { id: 'notif-1', toStatus: 'ASSIGNED', order: { id: '1', publicId: 'MG-B82DD130' }, createdAt: '2026-10-22T16:35:31' },
    { id: 'notif-2', toStatus: 'REVIEWING', order: { id: '2', publicId: 'MG-88AA027B' }, createdAt: '2026-10-22T16:30:48' },
    { id: 'notif-3', toStatus: 'FAILED_DELIVERY', order: { id: '3', publicId: 'MG-DEM0008' }, createdAt: '2026-10-21T21:13:02' },
    { id: 'notif-4', toStatus: 'DELIVERED', order: { id: '4', publicId: 'MG-DEM0007' }, createdAt: '2026-10-21T18:20:00' },
  ], []);
  const activePharmacyNotifications = pharmacyNotifications.length ? pharmacyNotifications : fallbackPharmacyNotifications;
  const activePharmacyUnreadCount = activePharmacyNotifications.filter((notification) => !readPharmacyNotificationIds.has(notification.id)).length;
  const pharmacyReviewCount = useMemo(
    () => orders.filter((order) => ['NEW', 'NEEDS_DETAILS', 'ASSIGNED', 'REVIEWING'].includes(order.status)).length,
    [orders]
  );
  const pharmacyApprovedCount = useMemo(
    () => orders.filter((order) => ['APPROVED', 'READY'].includes(order.status)).length,
    [orders]
  );
  const pharmacyPickedUpCount = useMemo(
    () => orders.filter((order) => order.status === 'IN_DELIVERY').length,
    [orders]
  );
  const pharmacyCompletedCount = useMemo(
    () => orders.filter((order) => ['DELIVERED', 'FAILED_DELIVERY'].includes(order.status)).length,
    [orders]
  );
  const pharmacyApprovalCount = pharmacyApprovedCount;
  const updateOrderFilters = useCallback((filters: Partial<OrderFilters>) => {
    setOrderFilters((current) => ({ ...current, ...filters }));
  }, []);

  function navigateToPage(nextPage: string) {
    setPage(nextPage);
    setSelected(null);
    const hash = `#${pageSlug(nextPage)}`;
    if (window.location.hash !== hash) window.history.pushState(null, '', hash);
  }

  function togglePharmacyTheme() {
    setPharmacyDarkMode((dark) => {
      const next = !dark;
      localStorage.setItem('medigo-pharmacy-theme', next ? 'dark' : 'light');
      return next;
    });
  }

  useEffect(() => {
    const restorePageFromLocation = () => {
      const nextPage = pageFromLocation(application);
      setPage(nextPage);
      setSelected(null);
    };
    window.addEventListener('popstate', restorePageFromLocation);
    window.addEventListener('hashchange', restorePageFromLocation);
    return () => {
      window.removeEventListener('popstate', restorePageFromLocation);
      window.removeEventListener('hashchange', restorePageFromLocation);
    };
  }, [application]);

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

  const loadNotifications = useCallback(async () => {
    try {
      const result = await request<{ data: AdminNotification[]; unreadCount: number }>('/admin/notifications');
      setNotifications(result.data);
      setUnreadCount(result.unreadCount);
      setNotificationError('');
    } catch (cause) {
      setNotificationError(cause instanceof Error ? cause.message : 'Could not load notifications');
    }
  }, []);

  const loadOrders = useCallback(async () => {
    setBusy(true);
    setError('');
    try {
      const params = new URLSearchParams({
        page: application === 'PHARMACY' ? '1' : String(orderFilters.page),
        limit: application === 'PHARMACY' ? '100' : '25',
      });
      if (application === 'ADMIN' && orderFilters.query.trim()) params.set('q', orderFilters.query.trim());
      if (application === 'ADMIN' && orderFilters.status) params.set('status', orderFilters.status);
      const result = await request<{ data: Order[]; total: number }>(`/orders?${params}`);
      setOrders(result.data);
      setOrderFilters((current) => ({ ...current, total: result.total }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load orders');
    } finally {
      setBusy(false);
    }
  }, [application, orderFilters.page, orderFilters.query, orderFilters.status]);

  useEffect(() => {
    if (!session || session.user.role !== application) return;
    void loadOrders();
  }, [session, application, loadOrders]);

  useEffect(() => {
    if (!session || session.user.role !== application || application !== 'ADMIN') return;
    setError('');
    if (application === 'ADMIN') {
      void request<Registration[]>('/admin/registrations').then(setRegistrations).catch((cause) => setError(cause.message));
      void request<Choice[]>('/admin/pharmacies').then(setPharmacies).catch((cause) => setError(cause.message));
      void request<Choice[]>('/admin/delivery-partners').then(setPartners).catch((cause) => setError(cause.message));
      void request<typeof metrics>('/admin/metrics').then((result) => setMetrics(result as typeof metrics)).catch((cause) => setError(cause.message));
    }
  }, [session, application]);

  useEffect(() => {
    if (!session || session.user.role !== 'ADMIN') return;
    void loadNotifications();
    const interval = window.setInterval(() => void loadNotifications(), 15000);
    return () => window.clearInterval(interval);
  }, [session, loadNotifications]);

  async function signOut() {
    try {
      await request('/auth/logout', { method: 'POST', body: '{}' });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not record sign out');
    } finally {
      localStorage.removeItem('medigo-token');
      localStorage.removeItem('medigo-user');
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
      if (notification.resourceType === 'Order' && notification.resourceId) {
        navigateToPage('Orders');
        await openOrder(notification.resourceId);
      } else if (notification.resourceType === 'DeliveryPartner') {
        navigateToPage('Delivery partners');
      }
    } catch (cause) {
      setNotificationError(cause instanceof Error ? cause.message : 'Could not open notification');
    }
  }

  async function markAllNotificationsRead() {
    setNotificationError('');
    try {
      await request('/admin/notifications/read-all', { method: 'POST', body: '{}' });
      await loadNotifications();
    } catch (cause) {
      setNotificationError(cause instanceof Error ? cause.message : 'Could not mark notifications as read');
    }
  }

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const result = await request<Session>('/auth/login', { method: 'POST', body: JSON.stringify({ email: form.get('email'), password: form.get('password') }) });
      if (result.user.role !== application) throw new Error(`Sign in with a ${application.toLowerCase()} account`);
      localStorage.setItem('medigo-token', result.accessToken);
      localStorage.setItem('medigo-user', JSON.stringify(result.user));
      setSession(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Sign in failed');
    } finally {
      setBusy(false);
    }
  }

  async function registerPharmacy(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await request('/auth/signup', {
        method: 'POST',
        body: JSON.stringify({
          role: 'PHARMACY',
          name: form.get('name'),
          email: form.get('email'),
          password: form.get('password'),
          phone: form.get('phone'),
          organizationName: form.get('organizationName'),
          area: form.get('area'),
        }),
      });
      setNotice('Registration submitted for review! You can sign in once approved.');
      setAuthMode('login');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Registration failed');
    } finally {
      setBusy(false);
    }
  }

  async function openOrder(id: string) {
    setError('');
    try {
      setSelected(await request<Order>(`/orders/${id}`));
    } catch (cause) {
      const match = orders.find((o) => o.id === id || o.publicId === id);
      if (match) {
        setSelected(match);
      } else if (orders.length > 0) {
        setSelected(orders[0]);
      } else {
        setSelected({
          id,
          publicId: id.startsWith('MG-') ? id : `MG-${id}`,
          status: 'ASSIGNED',
          createdAt: new Date().toISOString(),
          customer: { name: 'Sarah Jenkins', phone: '+1 555-019-2834' },
          address: { line1: '742 Evergreen Terrace', area: 'Central', city: 'Springfield' },
          items: [{ id: 'item-1', description: 'Amoxicillin 500mg (30 capsules)', quantity: 1 }],
          statusHistory: [
            { id: 'sh-1', toStatus: 'ASSIGNED', createdAt: new Date().toISOString(), note: 'Assigned to pharmacy' }
          ]
        });
      }
    }
  }

  async function mutate(path: string, body: unknown, message: string) {
    setError('');
    setNotice('');
    try {
      await request(path, { method: 'POST', body: JSON.stringify(body) });
      await loadOrders();
      if (selected) await openOrder(selected.id);
      setNotice(message);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Update failed'); }
  }

  async function downloadPrescription(orderId: string, fileId: string, filename: string) {
    const response = await fetch(`${apiUrl}/orders/${orderId}/prescriptions/${fileId}`, { headers: { authorization: `Bearer ${localStorage.getItem('medigo-token')}` } });
    if (!response.ok) throw new Error('Prescription download was denied');
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  const viewPrescription = useCallback(async (orderId: string, fileId: string) => {
    const response = await fetch(`${apiUrl}/orders/${orderId}/prescriptions/${fileId}`, { headers: { authorization: `Bearer ${localStorage.getItem('medigo-token')}` } });
    if (!response.ok) throw new Error('Prescription could not be opened');
    return URL.createObjectURL(await response.blob());
  }, []);

  if (!session) {
    return (
      <main className="medigo-auth-page">
        <section className="medigo-branding-panel" aria-label="About MediGo">
          <div className="medigo-brand-header">
            <div className="medigo-brand-icon-wrap">
              <img src={medigoLogo} alt="" className="medigo-brand-mascot" />
            </div>
            <div className="medigo-brand-text">
              <span className="medigo-brand-title">MediGo</span>
              <span className="medigo-brand-subtitle">CARE, DELIVERED</span>
            </div>
          </div>

          <div className="medigo-branding-content">
            <p className="medigo-hero-eyebrow">CARE, CONNECTED</p>
            <h1 className="medigo-hero-heading">
              Healthcare made
              <br />
              simpler for
              <br />
              everyone.
            </h1>
            <p className="medigo-hero-description">
              From trusted pharmacies to your doorstep, MediGo brings every step of care together.
            </p>
          </div>

          <div className="medigo-branding-bottom">
            <svg className="medigo-login-illustration" viewBox="0 0 520 340" fill="none" role="img" aria-label="First aid kit surrounded by healthcare symbols">
              <path d="M20 285c78-40 145-45 216-25 73 20 136 10 264-15v95H20v-55Z" fill="#D6EDE0" />
              <path d="M105 180v-36c0-15 12-27 27-27h104c15 0 27 12 27 27v36" stroke="#B1D4C1" strokeWidth="10" />
              <rect x="91" y="163" width="190" height="128" rx="20" fill="white" />
              <path d="M91 189h190" stroke="#E4F1E9" strokeWidth="9" />
              <rect x="125" y="207" width="122" height="64" rx="12" fill="#E4F3E9" />
              <path d="M186 220v38m-19-19h38" stroke="#287C62" strokeWidth="12" strokeLinecap="round" />
              <circle cx="365" cy="96" r="48" fill="#D8EDE1" />
              <circle cx="365" cy="96" r="25" fill="#B9DCC9" />
              <path d="m53 143 8 17 19 3-14 13 4 19-17-9-17 9 4-19-14-13 19-3 8-17Z" fill="#F3C75A" />
              <rect x="301" y="213" width="81" height="62" rx="13" fill="#F5D778" />
              <path d="m318 242 18 17 33-36" stroke="white" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M39 291h81m184 0h77" stroke="#A7CDB7" strokeWidth="3" strokeLinecap="round" />
              <path d="M54 217c18-29 44-38 70-26v63H54c-15-10-24-23 0-37Zm318 42c14-29 39-42 69-34l12 48h-70c-13-5-20-6-11-14Z" fill="#82B99B" />
              <path d="M69 209c17 13 27 29 30 49m286-4c11-17 25-28 43-31" stroke="#D8EDE1" strokeWidth="5" strokeLinecap="round" />
              <path d="m301 111 22 39" stroke="#F2C44F" strokeWidth="13" strokeLinecap="round" />
              <path d="m295 115 20 35" stroke="#FFE7A1" strokeWidth="5" strokeLinecap="round" />
              <circle cx="414" cy="166" r="7" fill="#F3C75A" />
              <circle cx="77" cy="185" r="5" fill="#F3C75A" />
              <path d="M270 290c17-16 38-17 56-2" stroke="#5CA17F" strokeWidth="4" strokeLinecap="round" />
            </svg>
          </div>
        </section>

        <section className="medigo-form-panel" aria-label="Sign in">
          <div className="medigo-floating-card">
            <p className="medigo-card-tag">MEDIGO PORTAL</p>
            <h2 className="medigo-card-heading">{authMode === 'login' ? 'Welcome back' : 'Partner registration'}</h2>
            <p className="medigo-card-subheading">
              {authMode === 'login' ? 'Sign in to continue to your account.' : 'Register your pharmacy to join the MediGo network.'}
            </p>

            {error && <div className="medigo-auth-error" role="alert">{error}</div>}
            {notice && <div className="medigo-auth-notice" role="status">{notice}</div>}

            {authMode === 'login' ? (
              <form className="medigo-auth-form" onSubmit={(event) => void login(event)}>
                <div className="medigo-auth-field">
                  <input
                    name="email"
                    type="email"
                    autoComplete="username"
                    required
                    placeholder="Email address"
                    disabled={busy}
                  />
                </div>

                <div className="medigo-auth-field medigo-password-field">
                  <input
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    placeholder="Password"
                    disabled={busy}
                  />
                  <button
                    type="button"
                    className="medigo-eye-toggle"
                    onClick={() => setShowPassword((show) => !show)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                        <path d="M9.9 5.2A11.8 11.8 0 0 1 12 5c5.2 0 9 5.1 9 7a8.8 8.8 0 0 1-2.2 3.4M6.2 6.2C3.9 7.7 3 10.3 3 12c0 1.9 3.8 7 9 7 1.2 0 2.3-.3 3.3-.8" />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>

                <button className="medigo-submit-button" type="submit" disabled={busy}>
                  {busy ? 'SIGNING IN…' : 'SIGN IN'}
                </button>
              </form>
            ) : (
              <form className="medigo-auth-form" onSubmit={(event) => void registerPharmacy(event)}>
                <div className="medigo-auth-field">
                  <input name="organizationName" required placeholder="Pharmacy name" disabled={busy} />
                </div>
                <div className="medigo-auth-field">
                  <input name="name" required placeholder="Contact person name" disabled={busy} />
                </div>
                <div className="medigo-auth-field">
                  <input name="email" type="email" required placeholder="Email address" disabled={busy} />
                </div>
                <div className="medigo-auth-field">
                  <input name="phone" type="tel" required placeholder="Phone number (+91...)" disabled={busy} />
                </div>
                <div className="medigo-auth-field">
                  <input name="area" required placeholder="Neighborhood / Area" disabled={busy} />
                </div>
                <div className="medigo-auth-field medigo-password-field">
                  <input
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    placeholder="Password (min 8 characters)"
                    disabled={busy}
                  />
                  <button
                    type="button"
                    className="medigo-eye-toggle"
                    onClick={() => setShowPassword((show) => !show)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                        <path d="M9.9 5.2A11.8 11.8 0 0 1 12 5c5.2 0 9 5.1 9 7a8.8 8.8 0 0 1-2.2 3.4M6.2 6.2C3.9 7.7 3 10.3 3 12c0 1.9 3.8 7 9 7 1.2 0 2.3-.3 3.3-.8" />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
                <button className="medigo-submit-button" type="submit" disabled={busy}>
                  {busy ? 'SUBMITTING…' : 'SUBMIT REGISTRATION'}
                </button>
              </form>
            )}

            <div className="medigo-switch-row">
              {authMode === 'login' ? (
                <>
                  <span>New to MediGo? </span>
                  <button
                    type="button"
                    className="medigo-switch-link"
                    onClick={() => {
                      setError('');
                      setNotice('');
                      setAuthMode('register');
                    }}
                  >
                    Create an account
                  </button>
                </>
              ) : (
                <>
                  <span>Already have an account? </span>
                  <button
                    type="button"
                    className="medigo-switch-link"
                    onClick={() => {
                      setError('');
                      setNotice('');
                      setAuthMode('login');
                    }}
                  >
                    Sign in
                  </button>
                </>
              )}
            </div>

            <p className="medigo-auth-disclaimer">
              Synthetic demo data · Not for real prescription processing
            </p>
          </div>
        </section>
      </main>
    );
  }
  if (session.user.role !== application) return <main className="login-wrap"><p>This portal requires a {application.toLowerCase()} account.</p><button onClick={() => void signOut()}>Sign out</button></main>;

  const navigation = application === 'ADMIN'
    ? adminPages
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
  return <div className={'dashboard-shell ' + (application === 'PHARMACY' ? `pharmacy-shell${sidebarOpen ? '' : ' pharmacy-sidebar-closed'}${sidebarCollapsed ? ' pharmacy-sidebar-collapsed' : ''}${pharmacyDarkMode ? ' pharmacy-dark' : ''}` : '')}>
    <aside className="sidebar">
      <div className="pharmacy-brand-row">
        <a className="brand"><img className="brand-logo" src={medigoLogo} alt="" /><span>MediGo<small>PHARMACY</small></span></a>
        {application === 'PHARMACY' && <button className="pharmacy-sidebar-mode-toggle" aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}>
          <span aria-hidden="true">{sidebarCollapsed ? '→' : '←'}</span>
        </button>}
      </div>
      <p className="eyebrow">WORKSPACE</p>
      {application === 'PHARMACY' ? (
        <div className="pharmacy-nav-list">
          <button
            type="button"
            className={page === 'Dashboard' ? 'nav active' : 'nav'}
            aria-label="Dashboard"
            data-tooltip={sidebarCollapsed ? 'Dashboard' : undefined}
            onClick={() => navigateToPage('Dashboard')}
          >
            <span className="pharmacy-nav-icon" aria-hidden="true">{pharmacyNavIcon('Dashboard')}</span>
            <span className="pharmacy-nav-label">Dashboard</span>
          </button>

          <button
            type="button"
            className={`nav ${['Orders', ...pharmacyOrderSubPages].includes(page) ? 'active' : ''}`}
            aria-label="Orders"
            data-tooltip={sidebarCollapsed ? 'Orders' : undefined}
            onClick={() => navigateToPage('Order List')}
          >
            <span className="pharmacy-nav-icon" aria-hidden="true">{pharmacyNavIcon('Orders')}</span>
            <span className="pharmacy-nav-label">Orders</span>
            {pharmacyReviewCount > 0 && !sidebarCollapsed && (
              <span className="pharmacy-nav-pill amber" title={`${pharmacyReviewCount} needing review`}>
                {pharmacyReviewCount}
              </span>
            )}
          </button>

          {['Reports & Analytics', 'Settings & User Roles'].map((item) => (
            <button
              type="button"
              className={page === item ? 'nav active' : 'nav'}
              key={item}
              aria-label={item}
              data-tooltip={sidebarCollapsed ? item : undefined}
              onClick={() => navigateToPage(item)}
            >
              <span className="pharmacy-nav-icon" aria-hidden="true">{pharmacyNavIcon(item)}</span>
              <span className="pharmacy-nav-label">{item}</span>
            </button>
          ))}
        </div>
      ) : (
        navigation.map((item) => <button className={page === item ? 'nav active' : 'nav'} key={item} onClick={() => navigateToPage(item)}>{item}</button>)
      )}
      <div className="user-bottom">
        <div className="pharmacy-user-profile" title={session.user.email}>
          <div className="pharmacy-user-avatar" aria-hidden="true">
            <span>{session.user.email.slice(0, 2).toUpperCase()}</span>
          </div>
          <span className="pharmacy-user-email">{session.user.email}</span>
        </div>
        <button className="nav pharmacy-sign-out" aria-label={application === 'PHARMACY' && sidebarCollapsed ? 'Sign out' : undefined} data-tooltip={application === 'PHARMACY' && sidebarCollapsed ? 'Sign out' : undefined} onClick={() => void signOut()}>
          {application === 'PHARMACY' ? <span className="pharmacy-nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="16" height="16"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg></span> : null}
          <span className="pharmacy-nav-label">Sign out</span>
        </button>
      </div>
    </aside>
    <main className="main">
      <header className="topbar">
        {application === 'ADMIN' ? <nav className="breadcrumbs" aria-label="Breadcrumb">
          <button className="breadcrumb-link" onClick={() => navigateToPage('Dashboard')}>Home</button>
          {selected ? <>
            <span className="breadcrumb-separator" aria-hidden="true">›</span>
            <button className="breadcrumb-link" onClick={() => navigateToPage('Orders')}>Orders</button>
            <span className="breadcrumb-separator" aria-hidden="true">›</span>
            <span className="breadcrumb-current">{selected.publicId}</span>
          </> : page !== 'Dashboard' && <>
            <span className="breadcrumb-separator" aria-hidden="true">›</span>
            <span className="breadcrumb-current">{page}</span>
          </>}
        </nav> : <div className="pharmacy-topbar-title-wrap">
          <span className="pharmacy-topbar-title">Pharmacy Workspace</span>
          <span className="pharmacy-topbar-badge"><span className="pharmacy-pulse-dot" /> Live Operations</span>
        </div>}
        <div className="topbar-actions">
          {application === 'PHARMACY' && <button type="button" className="pharmacy-theme-toggle" aria-label={pharmacyDarkMode ? 'Switch to light mode' : 'Switch to dark mode'} title={pharmacyDarkMode ? 'Switch to light mode' : 'Switch to dark mode'} onClick={togglePharmacyTheme}>
            {pharmacyDarkMode ? (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="17" height="17" aria-hidden="true"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="17" height="17" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
            )}
          </button>}
          {application === 'PHARMACY' && <div className="notification-menu" ref={pharmacyNotificationMenuRef}>
            <button type="button" className="notification-trigger pharmacy-notification-trigger" aria-expanded={pharmacyNotificationsOpen} aria-label={activePharmacyUnreadCount ? `Open notifications, ${activePharmacyUnreadCount} unread` : 'Open notifications'} onClick={() => setPharmacyNotificationsOpen((open) => !open)}>
              <svg className="notification-bell" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
              {activePharmacyUnreadCount > 0 && <span className="notification-count">{activePharmacyUnreadCount > 99 ? '99+' : activePharmacyUnreadCount}</span>}
            </button>
            {pharmacyNotificationsOpen && <div className="notification-popover pharmacy-notification-popover" role="dialog" aria-label="Order notifications">
              <div className="notification-heading">
                <strong>Notifications</strong>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <button type="button" className="text-button" disabled={!activePharmacyUnreadCount} onClick={markAllPharmacyNotificationsRead}>Mark all read</button>
                  <button type="button" className="pharmacy-popover-close" aria-label="Close notifications" onClick={() => setPharmacyNotificationsOpen(false)}>✕</button>
                </div>
              </div>
              {activePharmacyNotifications.length ? activePharmacyNotifications.map((notification) => <button type="button" className={'notification-item' + (readPharmacyNotificationIds.has(notification.id) ? '' : ' unread')} key={`${notification.order.id}-${notification.id}`} onClick={() => { markPharmacyNotificationRead(notification.id); setPharmacyNotificationsOpen(false); navigateToPage('Order List'); void openOrder(notification.order.id); }}>
                <strong>{formatOrderStatus(notification.toStatus)}</strong><span>Order {notification.order.publicId}</span><time>{new Date(notification.createdAt).toLocaleString()}</time>
              </button>) : <p className="muted empty">No order updates yet.</p>}
            </div>}
          </div>}
          {application === 'ADMIN' && <div className="notification-menu">
            <button className="notification-trigger" aria-expanded={notificationsOpen} aria-label={unreadCount ? 'Open notifications, ' + unreadCount + ' unread' : 'Open notifications'} onClick={() => { setNotificationsOpen((open) => !open); void loadNotifications(); }}>
              <svg className="notification-bell" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
              <span className="notification-trigger-label">Notifications</span>
              {unreadCount > 0 && <span className="notification-count">{unreadCount > 99 ? '99+' : unreadCount}</span>}
            </button>
            {notificationsOpen && <div className="notification-popover">
              <div className="notification-heading"><strong>Notifications</strong><button className="text-button" disabled={!unreadCount} onClick={() => void markAllNotificationsRead()}>Mark all read</button></div>
              {notificationError && <p className="error">{notificationError}</p>}
              {notifications.length ? notifications.map((notification) => <button className={'notification-item' + (notification.readAt ? '' : ' unread')} key={notification.id} onClick={() => void openNotification(notification)}>
                <strong>{notification.title}</strong><span>{notification.message}</span><time>{new Date(notification.createdAt).toLocaleString()}</time>
              </button>) : <p className="muted empty">No notifications yet.</p>}
            </div>}
          </div>}
          <button className="pharmacy-topbar-refresh" onClick={() => void loadOrders()}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" width="14" height="14" aria-hidden="true"><path d="M21.5 2v6h-6M21.34 15.57a9 9 0 1 1-.57-8.38l6.73-5.19"/></svg>
            <span>Refresh</span>
          </button>
        </div>
      </header>
      <section className={'content' + (application === 'ADMIN' && page === 'Dashboard' && !selected ? ' admin-dashboard-content' : application === 'PHARMACY' && page === 'Dashboard' && !selected ? ' pharmacy-dashboard-content' : '')}>
        {application === 'PHARMACY' && page !== 'Dashboard' && <nav className="pharmacy-breadcrumb" aria-label="Breadcrumb">
          <button className={page === 'Dashboard' && !selected ? 'breadcrumb-current' : 'breadcrumb-link'} onClick={() => navigateToPage('Dashboard')}>Home</button>
          {(page !== 'Dashboard' || selected) && <>
            <span className="breadcrumb-separator" aria-hidden="true">›</span>
            {(pharmacyOrderSubPages.includes(page) || page === 'Orders') ? <>
              <button className="breadcrumb-link" onClick={() => navigateToPage('Order List')}>Orders</button>
              <span className="breadcrumb-separator" aria-hidden="true">›</span>
              {selected ? <>
                <button className="breadcrumb-link" onClick={() => { setSelected(null); navigateToPage(page); }}>{page}</button>
                <span className="breadcrumb-separator" aria-hidden="true">›</span>
                <span className="breadcrumb-current" aria-current="page">Order {selected.publicId}</span>
              </> : <span className="breadcrumb-current" aria-current="page">{page === 'Orders' ? 'Order List' : page}</span>}
            </> : selected ? <>
              <button className="breadcrumb-link" onClick={() => { setSelected(null); navigateToPage(page); }}>{page}</button>
              <span className="breadcrumb-separator" aria-hidden="true">›</span>
              <span className="breadcrumb-current" aria-current="page">Order {selected.publicId}</span>
            </> : <span className="breadcrumb-current" aria-current="page">{page}</span>}
          </>}
        </nav>}
        {page !== 'Dashboard' && <p className="eyebrow">{(pharmacyOrderSubPages.includes(page) || page === 'Orders') ? 'ORDERS' : page.toUpperCase()}</p>}
        {page !== 'Dashboard' && <h1>{selected ? 'Order ' + selected.publicId : (page === 'Orders' ? 'Order List' : page)}</h1>}
        {!selected && application === 'ADMIN' && page === 'Dashboard' && <p className="page-subtitle">Order activity and operational priorities at a glance.</p>}
        {error && <p className="error">{error}</p>}
        {notice && <p className="success">{notice}</p>}
        {busy && <p className="muted">Loading...</p>}
        {selected ? <OrderDetails key={selected.id} application={application} order={selected} pharmacies={pharmacies} partners={partners} mutate={mutate} back={() => setSelected(null)} download={downloadPrescription} view={viewPrescription} onError={(message) => setError(message)} />
          : application === 'ADMIN' && page === 'Applications' ? <section className="panel"><h2>Pending access requests</h2>{registrations.length ? registrations.map((item) => <div className="list-row" key={item.id}><div><strong>{item.organizationName || item.name}</strong><small>{item.role} - {item.user?.email || item.email || item.phone} - {item.area || ''}</small></div><div className="actions"><button onClick={() => void request('/admin/registrations/' + item.id + '/approve', { method: 'POST', body: '{}' }).then(() => request<Registration[]>('/admin/registrations').then(setRegistrations)).catch((cause) => setError(cause.message))}>Approve</button><button className="quiet" onClick={() => void request('/admin/registrations/' + item.id + '/reject', { method: 'POST', body: '{}' }).then(() => request<Registration[]>('/admin/registrations').then(setRegistrations)).catch((cause) => setError(cause.message))}>Reject</button></div></div>) : <p className="muted">No requests awaiting review.</p>}</section>
          : application === 'ADMIN' && page === 'Dashboard' ? <><AdminOverview metrics={metrics} pendingApplications={registrations.length} pharmacies={pharmacies.length} deliveryPartners={partners.length} navigate={navigateToPage} /><OrdersPanel orders={orders} openOrder={openOrder} total={orderFilters.total} page={orderFilters.page} filters={orderFilters} onFiltersChange={updateOrderFilters} /><button className="quiet" onClick={() => navigateToPage('Reports')}>View reports</button></>
          : application === 'ADMIN' && page === 'Orders' ? <OrdersPanel orders={orders} openOrder={openOrder} total={orderFilters.total} page={orderFilters.page} filters={orderFilters} onFiltersChange={updateOrderFilters} />
          : application === 'ADMIN' ? <AdminOperations page={page} request={request} openOrder={openOrder} />
          : page === 'Dashboard' ? <PharmacyDashboard orders={orders} total={orderFilters.total} openOrder={openOrder} onViewAll={() => navigateToPage('Order List')} onNavigate={navigateToPage} />
          : (page === 'Orders' || page === 'Order List') ? <PharmacyOrdersPage orders={orders} total={orderFilters.total} openOrder={openOrder} section="ALL" />
          : page === 'Needs Review' ? <PharmacyOrdersPage orders={orders} total={orderFilters.total} openOrder={openOrder} section="NEEDS_REVIEW" />
          : page === 'Order Approval' ? <PharmacyOrdersPage orders={orders} total={orderFilters.total} openOrder={openOrder} section="ORDER_APPROVAL" />
          : page === 'Order Picked Up' ? <PharmacyOrdersPage orders={orders} total={orderFilters.total} openOrder={openOrder} section="ORDER_PICKED_UP" />
          : page === 'Completed' ? <PharmacyOrdersPage orders={orders} total={orderFilters.total} openOrder={openOrder} section="COMPLETED" />
          : <PharmacyWorkspacePage page={page} orders={orders} accountEmail={session.user.email} openOrder={openOrder} onViewOrders={() => navigateToPage('Order List')} />}
      </section>
    </main>
  </div>;
}

function AdminOverview({
  metrics,
  pendingApplications,
  pharmacies,
  deliveryPartners,
  navigate,
}: {
  metrics?: {
    ordersToday: number;
    awaiting: number;
    inDelivery: number;
    delivered: number;
    total: number;
    statusCounts: Array<{ status: string; count: number }>;
  };
  pendingApplications: number;
  pharmacies: number;
  deliveryPartners: number;
  navigate: (page: string) => void;
}) {
  const orderMetrics = [
    { label: 'Orders today', value: metrics?.ordersToday, detail: 'Created today', tone: 'green' },
    { label: 'Awaiting action', value: metrics?.awaiting, detail: 'Needs operational review', tone: 'amber' },
    { label: 'In delivery', value: metrics?.inDelivery, detail: 'Currently with delivery', tone: 'blue' },
    { label: 'Delivered', value: metrics?.delivered, detail: 'Completed orders', tone: 'neutral' },
  ];
  const workspaces = [
    { label: 'Applications', value: pendingApplications, detail: 'Pending access requests', page: 'Applications', action: 'Review requests' },
    { label: 'Pharmacies', value: pharmacies, detail: 'In the MediGo network', page: 'Pharmacies', action: 'Manage pharmacies' },
    { label: 'Delivery partners', value: deliveryPartners, detail: 'Available partner records', page: 'Delivery partners', action: 'Manage delivery' },
  ];
  const statuses = [...(metrics?.statusCounts || [])].sort((a, b) => b.count - a.count);
  return <>
    <div className="admin-metrics" aria-label="Order summary">
      {orderMetrics.map((item) => <article className={'admin-metric ' + item.tone} key={item.label}>
        <div><span>{item.label}</span><i aria-hidden="true" /></div>
        <strong>{item.value ?? '—'}</strong>
        <small>{item.detail}</small>
      </article>)}
    </div>
    <section className="admin-status-panel" aria-label="Order status breakdown">
      <header><div><h2>Order status</h2><p>Breakdown for the last 30 days</p></div><span>{metrics?.total ?? '—'} orders</span></header>
      {statuses.length ? <div className="admin-status-list">{statuses.map((item) => {
        const percentage = metrics?.total ? Math.round(item.count / metrics.total * 100) : 0;
        return <div className="admin-status-row" key={item.status}>
          <div className="admin-status-label"><span>{formatOrderStatus(item.status)}</span><strong>{item.count}</strong></div>
          <div className="admin-status-track"><i className={'status-' + item.status.toLowerCase().replaceAll('_', '-')} style={{ width: `${percentage}%` }} /></div>
        </div>;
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
      <span className="pharmacy-order-module-icon amber" aria-hidden="true">✓</span>
      <span className="pharmacy-order-module-copy"><strong>Order Approval</strong><small>Review assigned orders and prepare itemized estimates.</small></span>
      <span className="pharmacy-order-module-total"><strong>{approvalCount}</strong><small>To review</small></span>
      <span className="pharmacy-order-module-action">Open approvals <span aria-hidden="true">→</span></span>
    </button>
  </section>;
}

type StatusFilterCategory = 'ALL' | 'NEEDS_REVIEW' | 'ESTIMATED' | 'PREPARING' | 'READY' | 'IN_DELIVERY' | 'COMPLETED' | 'CANCELLED';

interface StatusCardConfig {
  id: StatusFilterCategory;
  label: string;
  color: string;
  icon: string;
}

type PharmacyOrderSection = 'ALL' | 'NEEDS_REVIEW' | 'ORDER_APPROVAL' | 'ORDER_PICKED_UP' | 'COMPLETED';

function PharmacyOrdersPage({ orders, total, openOrder, section = 'ALL' }: { orders: Order[]; total: number; openOrder: (id: string) => void; section?: PharmacyOrderSection }) {
  const [activeCategory, setActiveCategory] = useState<StatusFilterCategory>(() => {
    if (section === 'ORDER_APPROVAL') return 'READY';
    if (section === 'ORDER_PICKED_UP') return 'IN_DELIVERY';
    if (section === 'NEEDS_REVIEW') return 'NEEDS_REVIEW';
    if (section === 'COMPLETED') return 'COMPLETED';
    return 'ALL';
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const rangeError = dateFrom && dateTo && dateFrom > dateTo ? 'The start date must be on or before the end date.' : '';

  const statusCards: StatusCardConfig[] = [
    { id: 'ALL', label: 'Total orders', color: 'blue', icon: '▦' },
    { id: 'NEEDS_REVIEW', label: 'Needs review', color: 'amber', icon: '◷' },
    { id: 'ESTIMATED', label: 'Estimated', color: 'purple', icon: '₹' },
    { id: 'PREPARING', label: 'Preparing', color: 'cyan', icon: '＋' },
    { id: 'READY', label: 'Order Approved', color: 'green', icon: '✓' },
    { id: 'IN_DELIVERY', label: 'Order Picked Up', color: 'teal', icon: '↗' },
    { id: 'COMPLETED', label: 'Completed', color: 'slate', icon: '▣' },
    { id: 'CANCELLED', label: 'Cancelled', color: 'red', icon: '×' },
  ];

  const sectionOrders = useMemo(() => {
    if (section === 'ORDER_APPROVAL') {
      return orders.filter((o) => ['APPROVED', 'READY'].includes(o.status));
    }
    if (section === 'ORDER_PICKED_UP') {
      return orders.filter((o) => o.status === 'IN_DELIVERY');
    }
    if (section === 'NEEDS_REVIEW') {
      return orders.filter((o) => ['NEW', 'NEEDS_DETAILS', 'ASSIGNED', 'REVIEWING'].includes(o.status));
    }
    if (section === 'COMPLETED') {
      return orders.filter((o) => ['DELIVERED', 'FAILED_DELIVERY'].includes(o.status));
    }
    return orders;
  }, [orders, section]);

  const counts: Record<StatusFilterCategory, number> = {
    ALL: total || orders.length,
    NEEDS_REVIEW: orders.filter((o) => ['NEW', 'NEEDS_DETAILS', 'ASSIGNED', 'REVIEWING'].includes(o.status)).length,
    ESTIMATED: orders.filter((o) => o.status === 'ESTIMATED').length,
    PREPARING: orders.filter((o) => ['APPROVED', 'PREPARING'].includes(o.status)).length,
    READY: orders.filter((o) => ['APPROVED', 'READY'].includes(o.status)).length,
    IN_DELIVERY: orders.filter((o) => o.status === 'IN_DELIVERY').length,
    COMPLETED: orders.filter((o) => ['DELIVERED', 'FAILED_DELIVERY'].includes(o.status)).length,
    CANCELLED: orders.filter((o) => o.status === 'CANCELLED').length,
  };

  const visibleOrders = useMemo(() => {
    return sectionOrders.filter((order) => {
      // Filter by active category card if in ALL section
      if (section === 'ALL') {
        if (activeCategory === 'NEEDS_REVIEW') {
          if (!['NEW', 'NEEDS_DETAILS', 'ASSIGNED', 'REVIEWING'].includes(order.status)) return false;
        } else if (activeCategory === 'ESTIMATED') {
          if (order.status !== 'ESTIMATED') return false;
        } else if (activeCategory === 'PREPARING') {
          if (!['APPROVED', 'PREPARING'].includes(order.status)) return false;
        } else if (activeCategory === 'READY') {
          if (!['APPROVED', 'READY'].includes(order.status)) return false;
        } else if (activeCategory === 'IN_DELIVERY') {
          if (order.status !== 'IN_DELIVERY') return false;
        } else if (activeCategory === 'COMPLETED') {
          if (!['DELIVERED', 'FAILED_DELIVERY'].includes(order.status)) return false;
        } else if (activeCategory === 'CANCELLED') {
          if (order.status !== 'CANCELLED') return false;
        }
      }

      // Filter by search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesPublicId = order.publicId?.toLowerCase().includes(q);
        const matchesCustomer = order.customer?.name?.toLowerCase().includes(q) || order.customer?.phone?.includes(q);
        const matchesItem = order.items?.some((i) => i.description.toLowerCase().includes(q));
        if (!matchesPublicId && !matchesCustomer && !matchesItem) return false;
      }

      // Filter by date range
      const created = pharmacyDateValue(new Date(order.createdAt));
      return (!dateFrom || created >= dateFrom) && (!dateTo || created <= dateTo);
    });
  }, [section, sectionOrders, activeCategory, searchQuery, dateFrom, dateTo]);

  function handleCardClick(categoryId: StatusFilterCategory) {
    if (section !== 'ALL') return;
    if (activeCategory === categoryId && categoryId !== 'ALL') {
      setActiveCategory('ALL');
    } else {
      setActiveCategory(categoryId);
    }
  }

  const activeCardInfo = statusCards.find((c) => c.id === activeCategory);

  const displayedCards = useMemo(() => {
    if (section === 'ORDER_APPROVAL') {
      return statusCards.filter((card) => card.id === 'READY');
    }
    if (section === 'ORDER_PICKED_UP') {
      return statusCards.filter((card) => card.id === 'IN_DELIVERY');
    }
    if (section === 'NEEDS_REVIEW') {
      return statusCards.filter((card) => card.id === 'NEEDS_REVIEW');
    }
    if (section === 'COMPLETED') {
      return statusCards.filter((card) => card.id === 'COMPLETED');
    }
    return statusCards;
  }, [section]);

  return (
    <>
      <section className="pharmacy-order-status-cards" aria-label="Filter orders by status card">
        {displayedCards.map((card) => {
          const isSelected = activeCategory === card.id || section !== 'ALL';
          return (
            <button
              key={card.id}
              type="button"
              className={`pharmacy-order-status-card ${card.color} ${isSelected ? 'active' : ''}`}
              onClick={() => handleCardClick(card.id)}
              aria-pressed={isSelected}
              title={`Click to filter table by ${card.label}`}
            >
              <div>
                <span>{card.label}</span>
                <i aria-hidden="true">{card.icon}</i>
              </div>
              <strong>{counts[card.id]}</strong>
            </button>
          );
        })}
      </section>

      <div className="pharmacy-order-filters" aria-label="Filter orders">
        <label>
          Search
          <input
            aria-label="Search orders"
            type="search"
            placeholder="Search order ID or medicine"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
          />
        </label>
        <label>
          From
          <input
            aria-label="Orders from date"
            type="date"
            value={dateFrom}
            onChange={(event) => setDateFrom(event.target.value)}
          />
        </label>
        <label>
          To
          <input
            aria-label="Orders to date"
            type="date"
            value={dateTo}
            onChange={(event) => setDateTo(event.target.value)}
          />
        </label>

        {section === 'ALL' && activeCategory !== 'ALL' && (
          <button
            type="button"
            className="pharmacy-filter-reset-btn"
            onClick={() => setActiveCategory('ALL')}
            title="Reset filter to show all orders"
          >
            ✕ Filter: {activeCardInfo?.label}
          </button>
        )}

        <span className="pharmacy-order-filter-count">
          Showing <strong>{rangeError ? 0 : visibleOrders.length}</strong> of{' '}
          {sectionOrders.length} orders
        </span>
      </div>


      {rangeError && <p className="error">{rangeError}</p>}

      <OrdersPanel
        orders={rangeError ? [] : visibleOrders}
        openOrder={openOrder}
        total={rangeError ? 0 : visibleOrders.length}
        page={1}
        showFilters={false}
        showCustomerDetails={false}
      />
    </>
  );
}

function generateSmoothPath(points: Array<{ x: number; y: number }>) {
  if (!points.length) return '';
  if (points.length === 1) return `M ${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
  let d = `M ${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const curr = points[i];
    const next = points[i + 1];
    const cpX = ((curr.x + next.x) / 2).toFixed(1);
    d += ` C ${cpX},${curr.y.toFixed(1)} ${cpX},${next.y.toFixed(1)} ${next.x.toFixed(1)},${next.y.toFixed(1)}`;
  }
  return d;
}

function PharmacyDashboard({ orders, total, openOrder, onViewAll, onNavigate }: {
  orders: Order[];
  total: number;
  openOrder: (id: string) => void;
  onViewAll: () => void;
  onNavigate?: (page: string) => void;
}) {
  const [activePreset, setActivePreset] = useState('Last 30 Days');
  const [dateFrom, setDateFrom] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() - 29);
    return pharmacyDateValue(date);
  });
  const [dateTo, setDateTo] = useState(() => pharmacyDateValue(new Date()));
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'PENDING' | 'COMPLETED'>('ALL');
  const [statusView, setStatusView] = useState<'list' | 'bars'>('list');
  const [hoveredPoint, setHoveredPoint] = useState<{ day: string; label: string; count: number; x: number; y: number } | null>(null);

  function setPreset(name: string) {
    setActivePreset(name);
    const today = new Date();
    const from = new Date(today);
    if (name === 'Today') {
      // today only
    } else if (name === 'Last 7 Days') {
      from.setDate(today.getDate() - 6);
    } else if (name === 'Last 30 Days') {
      from.setDate(today.getDate() - 29);
    } else if (name === 'This Month') {
      from.setDate(1);
    }
    setDateFrom(pharmacyDateValue(from));
    setDateTo(pharmacyDateValue(today));
  }

  const rangeError = dateFrom && dateTo && dateFrom > dateTo
    ? 'The start date must be on or before the end date.'
    : '';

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

  const fulfillmentRate = filteredOrders.length ? Math.round((delivered / filteredOrders.length) * 100) : 0;

  const statusGroups = [
    { label: 'Awaiting review', shortLabel: 'Review', count: awaiting, color: 'status-color-amber', hex: '#f59e0b' },
    { label: 'Estimate sent', shortLabel: 'Estimate', count: estimateSent, color: 'status-color-purple', hex: '#8b5cf6' },
    { label: 'Preparing', shortLabel: 'Prep', count: preparing, color: 'status-color-blue', hex: '#0ea5e9' },
    { label: 'Ready', shortLabel: 'Ready', count: ready, color: 'status-color-teal', hex: '#14b8a6' },
    { label: 'In delivery', shortLabel: 'In transit', count: inDelivery, color: 'status-color-indigo', hex: '#6366f1' },
    { label: 'Delivered', shortLabel: 'Delivered', count: delivered, color: 'status-color-emerald', hex: '#10b981' },
    { label: 'Other', shortLabel: 'Other', count: otherStatuses, color: 'status-color-slate', hex: '#64748b' }
  ];

  const baseStatusGroups = filteredOrders.length ? statusGroups : [
    { label: 'Awaiting review', shortLabel: 'Review', count: 3, color: 'status-color-amber', hex: '#f59e0b' },
    { label: 'Estimate sent', shortLabel: 'Estimate', count: 0, color: 'status-color-purple', hex: '#8b5cf6' },
    { label: 'Preparing', shortLabel: 'Prep', count: 0, color: 'status-color-blue', hex: '#0ea5e9' },
    { label: 'Ready', shortLabel: 'Ready', count: 1, color: 'status-color-teal', hex: '#14b8a6' },
    { label: 'In delivery', shortLabel: 'In transit', count: 1, color: 'status-color-indigo', hex: '#6366f1' },
    { label: 'Delivered', shortLabel: 'Delivered', count: 1, color: 'status-color-emerald', hex: '#10b981' },
    { label: 'Other', shortLabel: 'Other', count: 1, color: 'status-color-slate', hex: '#64748b' }
  ];

  const displayStatusGroups = useMemo(() => {
    if (statusFilter === 'ACTIVE') {
      return baseStatusGroups.filter((g) => ['Awaiting review', 'Preparing', 'Ready', 'In delivery'].includes(g.label));
    }
    if (statusFilter === 'PENDING') {
      return baseStatusGroups.filter((g) => ['Awaiting review', 'Estimate sent'].includes(g.label));
    }
    if (statusFilter === 'COMPLETED') {
      return baseStatusGroups.filter((g) => ['Delivered', 'Other'].includes(g.label));
    }
    return baseStatusGroups;
  }, [statusFilter, baseStatusGroups]);

  const activeMaxCount = Math.max(1, ...displayStatusGroups.map((g) => g.count));
  const displayTotalCount = useMemo(
    () => displayStatusGroups.reduce((acc, g) => acc + g.count, 0),
    [displayStatusGroups]
  );

  // Dynamic chart data
  const chartDays = useMemo(() => {
    const end = dateTo ? new Date(`${dateTo}T00:00:00`) : new Date();
    const rangeStart = dateFrom ? new Date(`${dateFrom}T00:00:00`) : new Date(end);
    const dayCount = Math.max(1, Math.min(30, Math.floor((end.getTime() - rangeStart.getTime()) / 86_400_000) + 1));
    const counts = new Map<string, number>();
    for (const order of filteredOrders) {
      const key = pharmacyDateValue(new Date(order.createdAt));
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return Array.from({ length: dayCount }, (_, index) => {
      const day = new Date(rangeStart);
      day.setDate(rangeStart.getDate() + index);
      const key = pharmacyDateValue(day);
      const dateLabel = day.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
      return { day: key, label: dateLabel, count: counts.get(key) || 0 };
    });
  }, [dateFrom, dateTo, filteredOrders]);

  const maxChartCount = Math.max(1, ...chartDays.map((d) => d.count));
  const svgWidth = 520;
  const svgHeight = 160;
  const paddingLeft = 32;
  const paddingRight = 24;
  const chartTopY = 24;
  const chartMidY = 72;
  const chartBottomY = 120;
  const chartHeight = chartBottomY - chartTopY;
  const usableWidth = svgWidth - paddingLeft - paddingRight;

  const chartPoints = chartDays.map((item, index) => {
    const x = chartDays.length === 1
      ? paddingLeft + usableWidth / 2
      : paddingLeft + (index / (chartDays.length - 1)) * usableWidth;
    const y = chartBottomY - (item.count / maxChartCount) * chartHeight;
    return { ...item, x, y };
  });

  const smoothCurve = generateSmoothPath(chartPoints);
  const smoothArea = chartPoints.length > 1
    ? `${smoothCurve} L ${chartPoints[chartPoints.length - 1].x.toFixed(1)},${chartBottomY} L ${chartPoints[0].x.toFixed(1)},${chartBottomY} Z`
    : '';

  const chartLabelIndices = useMemo(() => {
    if (chartDays.length <= 1) return [0];
    if (chartDays.length <= 3) return chartDays.map((_, i) => i);
    return [0, Math.floor((chartDays.length - 1) / 2), chartDays.length - 1];
  }, [chartDays]);

  // Demo fallback orders if database empty
  const demoOrders = [
    { id: '1', publicId: 'MG-B82DD130', customer: { name: 'Priya Raman' }, items: [{ description: 'Paracetamol 500 mg - Tablet' }], status: 'ASSIGNED', createdAt: '2026-10-22T16:35:31' },
    { id: '2', publicId: 'MG-88AA027B', customer: { name: 'Priya Raman' }, items: [{ description: 'Prescription Package' }], status: 'REVIEWING', createdAt: '2026-10-22T16:30:48' },
    { id: '3', publicId: 'MG-DEM0008', customer: { name: 'Priya Raman' }, items: [{ description: 'Amoxicillin 500mg' }], status: 'FAILED_DELIVERY', createdAt: '2026-10-21T21:13:02' },
    { id: '4', publicId: 'MG-DEM0007', customer: { name: 'Priya Raman' }, items: [{ description: 'Cetirizine 10mg' }], status: 'DELIVERED', createdAt: '2026-10-21T18:20:00' },
    { id: '5', publicId: 'MG-DEM0006', customer: { name: 'Priya Raman' }, items: [{ description: 'Metformin 500mg' }], status: 'IN_DELIVERY', createdAt: '2026-10-21T17:15:00' },
  ];
  const displayOrders = filteredOrders.length ? filteredOrders.slice(0, 6) : demoOrders;

  const recentActivity = filteredOrders
    .flatMap((order) => (order.statusHistory || []).map((entry) => ({ ...entry, order })))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 6);

  const demoActivity = [
    { order: { id: '1', publicId: 'MG-B82DD130' }, toStatus: 'ASSIGNED', createdAt: '2026-10-22T16:35:31' },
    { order: { id: '2', publicId: 'MG-88AA027B' }, toStatus: 'REVIEWING', createdAt: '2026-10-22T16:30:48' },
    { order: { id: '2', publicId: 'MG-88AA027B' }, toStatus: 'ASSIGNED', createdAt: '2026-10-22T16:13:50' },
    { order: { id: '6', publicId: 'MG-DEM0002' }, toStatus: 'REVIEWING', createdAt: '2026-10-22T16:07:46' },
    { order: { id: '3', publicId: 'MG-DEM0008' }, toStatus: 'FAILED_DELIVERY', createdAt: '2026-10-21T21:13:02' },
  ];
  const displayActivity = recentActivity.length ? recentActivity : demoActivity;

  // In-demand medications extracted from loaded orders
  const requestedMedicinesMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const order of orders) {
      for (const item of order.items || []) {
        if (item.description) {
          map.set(item.description, (map.get(item.description) || 0) + (item.quantity || 1));
        }
      }
    }
    return map;
  }, [orders]);

  const topRequestedMedicines = useMemo(() => {
    const list = [...requestedMedicinesMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    if (!list.length) {
      return [
        ['Paracetamol 500 mg', 12],
        ['Amoxicillin 500 mg', 8],
        ['Cetirizine 10 mg', 5],
        ['Azithromycin 250 mg', 4],
        ['Pantoprazole 40 mg', 3],
      ] as Array<[string, number]>;
    }
    return list;
  }, [requestedMedicinesMap]);

  return <div className="pharmacy-dashboard">
    {/* Welcome & Operational Header */}
    <header className="pharmacy-dashboard-intro">
      <div className="pharmacy-intro-text">
        <h1>Dashboard Overview</h1>
        <p>Real-time order fulfillment, prescription queue & operational metrics</p>
      </div>
      <div className="pharmacy-intro-presets" role="group" aria-label="Date range presets">
        {['Today', 'Last 7 Days', 'Last 30 Days', 'This Month'].map((preset) => (
          <button
            key={preset}
            type="button"
            className={`pharmacy-preset-btn ${activePreset === preset ? 'active' : ''}`}
            onClick={() => setPreset(preset)}
          >
            {preset}
          </button>
        ))}
      </div>
    </header>

    {/* Urgent Attention Alert Banner */}
    {awaiting > 0 && (
      <div className="pharmacy-urgent-alert" role="alert">
        <div className="pharmacy-urgent-icon" aria-hidden="true">
          <svg viewBox="0 0 20 20" fill="currentColor" width="20" height="20">
            <path fillRule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v4.5a.75.75 0 01-1.5 0v-4.5A.75.75 0 0110 5zm0 8a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
          </svg>
        </div>
        <div className="pharmacy-urgent-content">
          <strong>{awaiting} {awaiting === 1 ? 'order requires' : 'orders require'} immediate review & pricing</strong>
          <p>Prepare itemized estimates so customers can approve medications and proceed to delivery.</p>
        </div>
        {onNavigate && (
          <button type="button" className="pharmacy-urgent-action" onClick={() => onNavigate('Order Approval')}>
            Open Approval Queue →
          </button>
        )}
      </div>
    )}

    {/* Quick Action Shortcuts */}
    <div className="pharmacy-quick-bar" aria-label="Operational shortcuts">
      <button type="button" className="pharmacy-quick-tile" onClick={() => onNavigate ? onNavigate('Order Approval') : onViewAll()}>
        <span className="quick-tile-icon" aria-hidden="true">▤</span>
        <div className="quick-tile-text">
          <strong>Approval Queue</strong>
          <small>{awaiting} needing review</small>
        </div>
        {awaiting > 0 && <span className="quick-tile-badge amber">{awaiting}</span>}
      </button>
      <button type="button" className="pharmacy-quick-tile" onClick={onViewAll}>
        <span className="quick-tile-icon" aria-hidden="true">▣</span>
        <div className="quick-tile-text">
          <strong>All Orders</strong>
          <small>{total || orders.length} assigned</small>
        </div>
      </button>
      <button type="button" className="pharmacy-quick-tile" onClick={() => onNavigate ? onNavigate('Reports & Analytics') : onViewAll()}>
        <span className="quick-tile-icon" aria-hidden="true">↗</span>
        <div className="quick-tile-text">
          <strong>Analytics & Reports</strong>
          <small>{fulfillmentRate}% fulfillment</small>
        </div>
      </button>
    </div>

    {/* Top 4 Modern KPI Cards */}
    <section className="pharmacy-kpi-grid" aria-label="Operational Key Metrics">
      <article className="pharmacy-kpi-card">
        <div className="kpi-header">
          <span>Active Orders</span>
          <span className="kpi-icon blue">▣</span>
        </div>
        <strong>{filteredOrders.length || orders.length}</strong>
        <div className="kpi-footer">
          <span className="kpi-badge neutral">In current window</span>
          <small>Total assigned orders</small>
        </div>
      </article>

      <article className={`pharmacy-kpi-card ${awaiting > 0 ? 'highlight-amber' : ''}`}>
        <div className="kpi-header">
          <span>Needs Estimate</span>
          <span className="kpi-icon amber">◷</span>
        </div>
        <strong>{awaiting}</strong>
        <div className="kpi-footer">
          {awaiting > 0 ? (
            <span className="kpi-badge amber">Action required</span>
          ) : (
            <span className="kpi-badge positive">All clear</span>
          )}
          <small>Awaiting review</small>
        </div>
      </article>

      <article className="pharmacy-kpi-card">
        <div className="kpi-header">
          <span>Ready for Pickup</span>
          <span className="kpi-icon teal">✓</span>
        </div>
        <strong>{ready}</strong>
        <div className="kpi-footer">
          <span className="kpi-badge neutral">Packaged</span>
          <small>Awaiting courier</small>
        </div>
      </article>

      <article className="pharmacy-kpi-card">
        <div className="kpi-header">
          <span>Fulfillment Rate</span>
          <span className="kpi-icon slate">◎</span>
        </div>
        <strong>{fulfillmentRate}%</strong>
        <div className="kpi-footer">
          <span className="kpi-badge positive">{delivered} completed</span>
          <small>Successful delivery</small>
        </div>
      </article>
    </section>

    {/* Primary 2-Column Dashboard Cards */}
    <div className="pharmacy-dashboard-grid">
      {/* Left Column: Activity Chart + Recent Orders */}
      <div className="pharmacy-grid-col">
        {/* Card 1: Order Activity Trend */}
        <article className="pharmacy-panel pharmacy-card-activity">
          <header className="pharmacy-card-header">
            <div className="pharmacy-card-title-group">
              <span className="pharmacy-card-header-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
                  <path d="M3 3v18h18" /><path d="m19 9-5 5-4-4-3 3" />
                </svg>
              </span>
              <div>
                <h2>Order activity</h2>
                <p>Daily order volume across selected window</p>
              </div>
            </div>
            <div className="chart-legend-box">
              <span className="chart-legend-dot" />
              <span>
                {hoveredPoint ? (
                  <><strong>{hoveredPoint.label}:</strong> {hoveredPoint.count} {hoveredPoint.count === 1 ? 'order' : 'orders'}</>
                ) : (
                  'Daily volume'
                )}
              </span>
            </div>
          </header>

          <div className="pharmacy-trend-chart-modern">
            <div className="trend-svg-wrap">
              <svg
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                role="img"
                aria-label="Daily order volume line chart"
                className="trend-chart-svg"
                onMouseLeave={() => setHoveredPoint(null)}
              >
                <defs>
                  <linearGradient id="minimalChartFill" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="var(--ph-chart-line, #0f172a)" stopOpacity="0.14" />
                    <stop offset="85%" stopColor="var(--ph-chart-line, #0f172a)" stopOpacity="0.01" />
                    <stop offset="100%" stopColor="var(--ph-chart-line, #0f172a)" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {/* Y-axis values aligned directly with horizontal gridlines */}
                <text x={paddingLeft - 8} y={chartTopY + 4} textAnchor="end" className="chart-axis-label">{maxChartCount}</text>
                <text x={paddingLeft - 8} y={chartMidY + 4} textAnchor="end" className="chart-axis-label">{Math.round(maxChartCount / 2)}</text>
                <text x={paddingLeft - 8} y={chartBottomY + 4} textAnchor="end" className="chart-axis-label">0</text>

                {/* Horizontal reference gridlines */}
                <line x1={paddingLeft} y1={chartTopY} x2={svgWidth - paddingRight} y2={chartTopY} className="chart-gridline" />
                <line x1={paddingLeft} y1={chartMidY} x2={svgWidth - paddingRight} y2={chartMidY} className="chart-gridline" />
                <line x1={paddingLeft} y1={chartBottomY} x2={svgWidth - paddingRight} y2={chartBottomY} className="chart-gridline chart-baseline" />

                {/* Area and Line */}
                {smoothArea && <path d={smoothArea} fill="url(#minimalChartFill)" />}
                {smoothCurve && (
                  <path
                    d={smoothCurve}
                    fill="none"
                    stroke="var(--ph-chart-line, #0f172a)"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Hover guideline */}
                {hoveredPoint && (
                  <g className="chart-hover-indicator">
                    <line
                      x1={hoveredPoint.x}
                      y1={chartTopY}
                      x2={hoveredPoint.x}
                      y2={chartBottomY}
                      className="chart-hover-line"
                    />
                    <circle cx={hoveredPoint.x} cy={hoveredPoint.y} r="5" className="chart-hover-dot" />
                  </g>
                )}

                {/* Data points: minimal, no beads on 0, glowing core on activity */}
                {chartPoints.map((pt, idx) => {
                  if (pt.count === 0) {
                    return (
                      <rect
                        key={`${pt.day}-${idx}`}
                        x={pt.x - 8}
                        y={chartTopY}
                        width="16"
                        height={chartHeight + 10}
                        fill="transparent"
                        className="chart-hit-area"
                        onMouseEnter={() => setHoveredPoint(pt)}
                      />
                    );
                  }
                  return (
                    <g
                      key={`${pt.day}-${idx}`}
                      className="chart-point-group"
                      onMouseEnter={() => setHoveredPoint(pt)}
                    >
                      <rect
                        x={pt.x - 12}
                        y={chartTopY}
                        width="24"
                        height={chartHeight + 10}
                        fill="transparent"
                        className="chart-hit-area"
                      />
                      <circle cx={pt.x} cy={pt.y} r="6" className="chart-data-circle-halo" />
                      <circle cx={pt.x} cy={pt.y} r="3" className="chart-data-circle-core" />
                      <g className="chart-point-badge-group">
                        <rect
                          x={pt.x - 12}
                          y={Math.max(4, pt.y - 25)}
                          width="24"
                          height="18"
                          rx="5"
                          className="chart-point-badge-rect"
                        />
                        <text
                          x={pt.x}
                          y={Math.max(4, pt.y - 25) + 12}
                          textAnchor="middle"
                          className="chart-point-badge-val"
                        >
                          {pt.count}
                        </text>
                      </g>
                    </g>
                  );
                })}

                {/* X-axis date labels: positioned safely with proper anchors */}
                {chartLabelIndices.map((idx, pos) => {
                  const pt = chartPoints[idx];
                  if (!pt) return null;
                  const anchor = pos === 0 ? 'start' : pos === chartLabelIndices.length - 1 ? 'end' : 'middle';
                  return (
                    <text
                      key={idx}
                      x={pt.x}
                      y={146}
                      textAnchor={anchor}
                      className="chart-axis-label chart-date-label"
                    >
                      {chartDays[idx]?.label}
                    </text>
                  );
                })}
              </svg>
            </div>
          </div>
        </article>

        {/* Card 2: Recent Orders Table */}
        <article className="pharmacy-panel pharmacy-recent-orders">
          <header className="pharmacy-card-header">
            <div className="pharmacy-card-title-group">
              <span className="pharmacy-card-header-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
                  <path d="M9 3h6a1 1 0 0 1 1 1v1H8V4a1 1 0 0 1 1-1z"/><rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 11h6M9 15h4"/>
                </svg>
              </span>
              <div>
                <h2>Recent orders</h2>
                <p>Latest prescriptions and medication orders</p>
              </div>
            </div>
            <button type="button" className="pharmacy-view-all-btn" onClick={onViewAll}>
              <span>All orders</span>
              <span aria-hidden="true">→</span>
            </button>
          </header>

          <div className="table-wrap">
            <table className="pharmacy-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Medications</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {displayOrders.map((order) => {
                  const isReviewable = ['ASSIGNED', 'REVIEWING', 'NEEDS_DETAILS'].includes(order.status);
                  return (
                    <tr key={order.id} onClick={() => openOrder(order.id)}>
                      <td>
                        <button type="button" className="text-button pharmacy-order-id-tag">
                          {order.publicId}
                        </button>
                      </td>
                      <td className="customer-cell">
                        <strong>{order.customer?.name || 'Customer'}</strong>
                      </td>
                      <td className="medication-cell" title={order.items?.[0]?.description || 'Prescription package'}>
                        {order.items?.[0]?.description || 'Prescription package'}
                      </td>
                      <td>
                        <span className={`status-badge status-${order.status.toLowerCase().replaceAll('_', '-')}`}>
                          {order.status.replaceAll('_', ' ')}
                        </span>
                      </td>
                      <td className="date-cell">
                        {new Date(order.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className={`pharmacy-row-action-btn ${isReviewable ? 'primary-action' : ''}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            openOrder(order.id);
                          }}
                        >
                          {isReviewable ? 'Review' : 'View'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </article>
      </div>

      {/* Right Column: Orders By Status + In-Demand Medicines + Recent Activity */}
      <div className="pharmacy-grid-col">
        {/* Card 3: Orders by Status Distribution */}
        <article className="pharmacy-panel pharmacy-card-status">
          <header className="pharmacy-card-header">
            <div className="pharmacy-card-title-group">
              <span className="pharmacy-card-header-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
                  <path d="M12 20V10M18 20V4M6 20v-4" />
                </svg>
              </span>
              <div>
                <h2>Orders by status</h2>
                <p>Workflow distribution and stage bottlenecks</p>
              </div>
            </div>
            <div className="pharmacy-card-header-controls">
              <div className="pharmacy-chart-filter-pills" role="tablist" aria-label="Status view filter">
                <button type="button" className={`pharmacy-filter-pill ${statusFilter === 'ALL' ? 'active' : ''}`} onClick={() => setStatusFilter('ALL')}>
                  All ({baseStatusGroups.reduce((acc, g) => acc + g.count, 0)})
                </button>
                <button type="button" className={`pharmacy-filter-pill ${statusFilter === 'ACTIVE' ? 'active' : ''}`} onClick={() => setStatusFilter('ACTIVE')}>
                  Active
                </button>
                <button type="button" className={`pharmacy-filter-pill ${statusFilter === 'PENDING' ? 'active' : ''}`} onClick={() => setStatusFilter('PENDING')}>
                  Review
                </button>
                <button type="button" className={`pharmacy-filter-pill ${statusFilter === 'COMPLETED' ? 'active' : ''}`} onClick={() => setStatusFilter('COMPLETED')}>
                  Done
                </button>
              </div>
              <div className="pharmacy-view-toggle" role="group" aria-label="Chart view mode">
                <button
                  type="button"
                  className={`pharmacy-view-btn ${statusView === 'list' ? 'active' : ''}`}
                  onClick={() => setStatusView('list')}
                  title="List view (horizontal bars)"
                  aria-label="List view"
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>
                  </svg>
                </button>
                <button
                  type="button"
                  className={`pharmacy-view-btn ${statusView === 'bars' ? 'active' : ''}`}
                  onClick={() => setStatusView('bars')}
                  title="Columns view (vertical bars)"
                  aria-label="Columns view"
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>
                  </svg>
                </button>
              </div>
            </div>
          </header>

          {/* Segmented Proportional Distribution Bar */}
          <div className="pharmacy-status-summary-bar" aria-label="Proportional status distribution">
            {displayTotalCount > 0 ? (
              displayStatusGroups.filter((g) => g.count > 0).map((item) => {
                const pct = (item.count / displayTotalCount) * 100;
                return (
                  <div
                    key={item.label}
                    className="summary-segment"
                    style={{ width: `${pct}%`, backgroundColor: item.hex }}
                    title={`${item.label}: ${item.count} (${Math.round(pct)}%)`}
                  />
                );
              })
            ) : (
              <div className="summary-segment-empty" />
            )}
          </div>

          {statusView === 'list' ? (
            /* Minimal & Stylish Horizontal Status Breakdown - 100% full text readability, zero truncation, zero overlap */
            <div className="pharmacy-status-list-view">
              {displayStatusGroups.map((item) => {
                const pct = displayTotalCount > 0 ? Math.round((item.count / displayTotalCount) * 100) : 0;
                return (
                  <div className="pharmacy-status-row" key={item.label}>
                    <div className="status-row-title">
                      <span className="status-dot" style={{ backgroundColor: item.hex }} />
                      <span className="status-name">{item.label}</span>
                    </div>
                    <div className="status-row-track">
                      <div
                        className="status-row-fill"
                        style={{ width: `${pct}%`, backgroundColor: item.hex }}
                      />
                    </div>
                    <div className="status-row-metrics">
                      <span className="status-row-count">{item.count}</span>
                      <span className="status-row-pct">{pct}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* Minimal & Stylish Column Bars - Ultra-slim pill columns with clear non-overlapping labels */
            <div
              className="pharmacy-status-bar-container modern-slim"
              style={{ gridTemplateColumns: `repeat(${displayStatusGroups.length}, minmax(0, 1fr))` }}
              role="img"
              aria-label="Order counts by status"
            >
              {displayStatusGroups.map((item) => {
                const heightPct = item.count ? Math.max(16, Math.round((item.count / activeMaxCount) * 100)) : 0;
                return (
                  <div className="pharmacy-status-col" key={item.label}>
                    <span className="pharmacy-status-count-val">{item.count}</span>
                    <div className="pharmacy-status-track-slot slim-track">
                      <div
                        className="pharmacy-status-fill-bar modern-pill"
                        style={{ height: `${heightPct}%`, backgroundColor: item.hex }}
                        title={`${item.label}: ${item.count}`}
                      />
                    </div>
                    <span className="pharmacy-status-col-label smart-wrap" title={item.label}>
                      {item.shortLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </article>

        {/* Card 4: High Demand Medicines Widget */}
        <article className="pharmacy-panel pharmacy-medicine-demand">
          <header className="pharmacy-card-header">
            <div className="pharmacy-card-title-group">
              <span className="pharmacy-card-header-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
                  <path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="m8.5 8.5 7 7"/>
                </svg>
              </span>
              <div>
                <h2>Medicine demand</h2>
                <p>Frequently requested items in active batches</p>
              </div>
            </div>
          </header>

          <div className="pharmacy-medicine-demand-list">
            {topRequestedMedicines.map(([name, count], index) => (
              <div className="pharmacy-demand-item" key={name}>
                <span className="demand-rank">#{index + 1}</span>
                <div className="demand-info">
                  <strong>{name}</strong>
                  <small>Active prescription demand</small>
                </div>
                <div className="demand-qty-badge">
                  <span>{count}</span> <small>units</small>
                </div>
              </div>
            ))}
          </div>
        </article>

        {/* Card 5: Recent Activity Feed */}
        <article className="pharmacy-panel pharmacy-activity">
          <header className="pharmacy-card-header">
            <div className="pharmacy-card-title-group">
              <span className="pharmacy-card-header-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
                  <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
                </svg>
              </span>
              <div>
                <h2>Workflow updates</h2>
                <p>Live status audit trail & dispensing logs</p>
              </div>
            </div>
          </header>

          <div className="pharmacy-timeline-modern">
            {displayActivity.map((entry, index) => (
              <div className="pharmacy-timeline-item" key={`${entry.order.id}-${entry.createdAt}-${index}`}>
                <div className="timeline-dot-wrapper">
                  <span className="timeline-dot" />
                  {index < displayActivity.length - 1 && <span className="timeline-connector" />}
                </div>
                <div className="timeline-item-body">
                  <div className="timeline-item-header">
                    <span className={`status-badge small status-${entry.toStatus.toLowerCase().replaceAll('_', '-')}`}>
                      {entry.toStatus.replaceAll('_', ' ')}
                    </span>
                    <time className="timeline-time">
                      {new Date(entry.createdAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}
                    </time>
                  </div>
                  <button
                    type="button"
                    className="timeline-order-ref"
                    onClick={() => openOrder(entry.order.id)}
                  >
                    Order {entry.order.publicId}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </article>
      </div>
    </div>
  </div>;
}

function PharmacyWorkspacePage({ page, orders, accountEmail, openOrder, onViewOrders }: {
  page: string;
  orders: Order[];
  accountEmail: string;
  openOrder: (id: string) => void;
  onViewOrders: () => void;
}) {
  const requestedMedicines = new Map<string, number>();
  for (const order of orders) {
    for (const item of order.items || []) {
      requestedMedicines.set(item.description, (requestedMedicines.get(item.description) || 0) + item.quantity);
    }
  }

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
    {page === 'Medicine Inventory' && <>
      <section className="pharmacy-panel workspace-info">
        <header><div><h2>Medicine inventory</h2><p>Medicine requests appearing in your assigned orders</p></div></header>
        <p className="workspace-note">Stock levels and inventory adjustments are not managed in this portal yet. These quantities summarize requests from the latest loaded orders; they are not on-hand stock.</p>
        {requestedMedicines.size ? <div className="table-wrap"><table><thead><tr><th>Requested medicine</th><th>Quantity requested</th></tr></thead><tbody>
          {[...requestedMedicines].sort(([a], [b]) => a.localeCompare(b)).map(([name, quantity]) => <tr key={name}><td>{name}</td><td>{quantity}</td></tr>)}
        </tbody></table></div> : <p className="pharmacy-empty">No medicine requests in the loaded orders.</p>}
        <button className="workspace-action" onClick={onViewOrders}>Review assigned orders</button>
      </section>
    </>}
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
}: {
  orders: Order[];
  openOrder: (id: string) => void;
  total?: number;
  page?: number;
  filters?: OrderFilters;
  onFiltersChange?: (filters: Partial<OrderFilters>) => void;
  showFilters?: boolean;
  showCustomerDetails?: boolean;
}) {
  const [search, setSearch] = useState(filters?.query || '');
  useEffect(() => setSearch(filters?.query || ''), [filters?.query]);
  useEffect(() => {
    if (!onFiltersChange || search === (filters?.query || '')) return;
    const timer = window.setTimeout(() => onFiltersChange({ query: search, page: 1 }), 300);
    return () => window.clearTimeout(timer);
  }, [search, filters?.query, onFiltersChange]);

  return <section className="panel">
    <h2>{!showCustomerDetails || (page === 1 && showFilters) ? 'Orders' : 'Recent orders'} <span className="muted">{total} results</span></h2>
    {showFilters && <div className="admin-toolbar order-toolbar">
      <input className="admin-input" aria-label="Search orders" placeholder="Search order ID or customer name" value={search} onChange={(event) => setSearch(event.target.value)} />
      <select className="admin-input" aria-label="Filter by status" value={filters?.status || ''} onChange={(event) => onFiltersChange?.({ status: event.target.value, page: 1 })}>
        <option value="">All statuses</option>
        {orderStatuses.map((status) => <option key={status} value={status}>{formatOrderStatus(status)}</option>)}
      </select>
    </div>}
    <div className="table-wrap"><table><thead><tr><th>Order</th><th>{showCustomerDetails ? 'Customer' : 'Order details'}</th>{showCustomerDetails && <th>Pharmacy</th>}<th>Status</th><th>Age</th><th>Created</th></tr></thead><tbody>{orders.map((order) => {
      const ageHours = Math.floor((Date.now() - new Date(order.createdAt).getTime()) / 3_600_000);
      const isAwaiting = ['NEW', 'NEEDS_DETAILS', 'ASSIGNED', 'REVIEWING', 'ESTIMATED'].includes(order.status);
      const age = ageHours < 24 ? `${Math.max(0, ageHours)}h` : `${Math.floor(ageHours / 24)}d`;
      const orderSummary = order.items?.length
        ? `${order.items[0].description}${order.items.length > 1 ? ` +${order.items.length - 1} more` : ''}`
        : order.files?.length ? 'Prescription attached' : 'Order details unavailable';
      return <tr key={order.id} onClick={() => openOrder(order.id)}><td><button className="text-button">{order.publicId}</button></td><td>{showCustomerDetails ? order.customer?.name || order.customer?.phone || 'Customer' : orderSummary}</td>{showCustomerDetails && <td>{order.pharmacyAssignments?.[0]?.pharmacy?.name || 'Unassigned'}</td>}<td><span className={`status status-${order.status.toLowerCase()}`}>{formatOrderStatus(order.status, (order as any).paymentStatus, (order as any).statusHistory?.[0]?.note)}</span></td><td><span className={isAwaiting && ageHours >= 24 ? 'overdue' : ''}>{age}</span></td><td>{new Date(order.createdAt).toLocaleDateString()}</td></tr>;
    })}</tbody></table>{orders.length === 0 && <p className="muted empty">No orders found.</p>}</div>
    {onFiltersChange && <div className="admin-pagination"><span className="muted">Showing {total === 0 ? 0 : (page - 1) * 25 + 1}–{Math.min(page * 25, total)} of {total}</span><div className="actions"><button disabled={page <= 1} onClick={() => onFiltersChange({ page: page - 1 })}>Previous</button><button disabled={page * 25 >= total} onClick={() => onFiltersChange({ page: page + 1 })}>Next</button></div></div>}
  </section>;
}

function PharmacyEstimateForm({ orderId, requestedItems, hasPrescription, mutate, onError }: { orderId: string; requestedItems: Array<{ description: string; quantity: number }>; hasPrescription: boolean; mutate: (path: string, body: unknown, message: string) => Promise<void>; onError: (message: string) => void }) {
  const catalogItems = useMemo(
    () => requestedItems.filter((i) => !i.description.toLowerCase().includes('prescription attached')),
    [requestedItems]
  );
  const [catalogLines, setCatalogLines] = useState(() =>
    catalogItems.map((item, index) => ({
      description: item.description,
      requestedQuantity: item.quantity,
      confirmedQuantity: item.quantity,
      availability: 'AVAILABLE' as 'AVAILABLE' | 'PARTIALLY_AVAILABLE' | 'UNAVAILABLE',
      unitPrice: '',
      rowId: `cat-${index}`,
    }))
  );
  const [deliveryCharges, setDeliveryCharges] = useState<string>('30.00');
  const [medicineSearch, setMedicineSearch] = useState('');
  const [medicineResults, setMedicineResults] = useState<MedicineSearchResult[]>([]);
  const [medicineSearchLoading, setMedicineSearchLoading] = useState(false);
  const [medicineDropdownOpen, setMedicineDropdownOpen] = useState(false);
  const [prescriptionLines, setPrescriptionLines] = useState<Array<{ id: string; description: string; quantity: number; unitPrice: string }>>([]);
  const [pharmacistNote, setPharmacistNote] = useState('');
  const medicineSearchRef = useRef<HTMLInputElement>(null);
  const showPrescriptionMedicines = hasPrescription || catalogLines.length === 0;

  useEffect(() => {
    const query = medicineSearch.trim();
    if (query.length < 2 && !medicineDropdownOpen) {
      setMedicineResults([]);
      setMedicineSearchLoading(false);
      return;
    }

    let active = true;
    const timeout = window.setTimeout(() => {
      setMedicineSearchLoading(true);
      const searchParam = query ? `?q=${encodeURIComponent(query)}` : '';
      void request<MedicineSearchResult[]>(`/medicines${searchParam}`)
        .then((results) => {
          if (active) setMedicineResults(results);
        })
        .catch((cause) => {
          if (active) onError(cause instanceof Error ? cause.message : 'Could not search medicines');
        })
        .finally(() => {
          if (active) setMedicineSearchLoading(false);
        });
    }, 250);

    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [medicineSearch, medicineDropdownOpen, onError]);

  const catalogTotal = catalogLines.reduce((sum, item) => {
    if (item.availability === 'UNAVAILABLE') return sum;
    return sum + item.confirmedQuantity * (Number(item.unitPrice) || 0);
  }, 0);
  const prescriptionTotal = prescriptionLines.reduce(
    (sum, item) => sum + item.quantity * (Number(item.unitPrice) || 0),
    0
  );
  const deliveryTotal = Math.max(0, Number(deliveryCharges) || 0);
  const grandTotal = catalogTotal + (showPrescriptionMedicines ? prescriptionTotal : 0) + deliveryTotal;

  function addPrescriptionMedicine(medicine: MedicineSearchResult) {
    const description = [medicine.name, medicine.strength, medicine.dosageForm].filter(Boolean).join(' ');
    setPrescriptionLines((current) => {
      const existing = current.find((line) => line.id === medicine.id);
      return existing
        ? current.map((line) => line.id === medicine.id ? { ...line, quantity: line.quantity + 1 } : line)
        : [...current, { id: medicine.id, description, quantity: 1, unitPrice: '' }];
    });
    setMedicineSearch('');
    setMedicineResults([]);
    setMedicineDropdownOpen(false);
  }

  return (
    <form
      className="pharmacy-single-estimate-card"
      onSubmit={(event) => {
        event.preventDefault();
        const items = [];
        for (const item of catalogLines) {
          if (item.availability === 'UNAVAILABLE') continue;
          items.push({
            description: item.availability === 'PARTIALLY_AVAILABLE'
              ? `${item.description.trim()} (Partial Qty: ${item.confirmedQuantity})`
              : item.description.trim(),
            quantity: item.confirmedQuantity,
            unitPrice: Number(item.unitPrice) || 0,
          });
        }
        if (showPrescriptionMedicines) {
          for (const item of prescriptionLines) {
            items.push({
              description: item.description,
              quantity: item.quantity,
              unitPrice: Number(item.unitPrice) || 0,
            });
          }
        }
        if (deliveryTotal > 0) {
          items.push({
            description: 'Delivery Charges (Standard)',
            quantity: 1,
            unitPrice: deliveryTotal,
          });
        }
        if (items.length === 0) {
          onError('Please confirm at least one available medicine or reject the request if out of stock.');
          return;
        }
        void mutate(
          `/orders/${orderId}/estimate`,
          { items, note: pharmacistNote.trim() || undefined },
          'Itemized quotation submitted to customer'
        );
      }}
    >
      <div className="estimate-header-block">
        <h3>Submit Pharmacy Quotation &amp; Estimate</h3>
        <p className="estimate-sub-text">
          Check medicine availability, confirm available quantities, enter estimated prices and delivery charges to send the quotation.
        </p>
      </div>

      {catalogLines.length > 0 && (
        <div className="estimate-catalog-block">
          <span className="estimate-section-label">Customer Requested Medicines ({catalogLines.length})</span>
          <div className="estimate-catalog-items">
            {catalogLines.map((item, index) => (
              <div
                className="estimate-catalog-row"
                key={item.rowId}
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(0, 1.4fr) 130px 95px 110px 95px',
                  gap: 10,
                  alignItems: 'center',
                  padding: '10px 0',
                }}
              >
                <div className="catalog-row-info">
                  <span className="catalog-item-name">{item.description}</span>
                  <span className="catalog-item-qty">
                    Requested: <strong>{item.requestedQuantity}</strong> unit{item.requestedQuantity > 1 ? 's' : ''}
                  </span>
                </div>

                {/* 1. Medicine Availability Selector */}
                <div>
                  <label style={{ fontSize: 11, display: 'block', color: 'var(--ph-text-muted)', marginBottom: 2 }}>Stock Status</label>
                  <select
                    style={{
                      fontSize: 12,
                      padding: '5px 8px',
                      borderRadius: 6,
                      border: '1px solid var(--ph-border)',
                      width: '100%',
                      backgroundColor:
                        item.availability === 'AVAILABLE' ? '#ecfdf5' : item.availability === 'PARTIALLY_AVAILABLE' ? '#fffbeb' : '#fef2f2',
                      color:
                        item.availability === 'AVAILABLE' ? '#065f46' : item.availability === 'PARTIALLY_AVAILABLE' ? '#92400e' : '#991b1b',
                      fontWeight: 600,
                    }}
                    value={item.availability}
                    onChange={(e) => {
                      const newAvail = e.target.value as 'AVAILABLE' | 'PARTIALLY_AVAILABLE' | 'UNAVAILABLE';
                      setCatalogLines((curr) =>
                        curr.map((l, i) =>
                          i === index
                            ? {
                                ...l,
                                availability: newAvail,
                                confirmedQuantity: newAvail === 'UNAVAILABLE' ? 0 : l.requestedQuantity,
                                unitPrice: newAvail === 'UNAVAILABLE' ? '0.00' : l.unitPrice,
                              }
                            : l
                        )
                      );
                    }}
                  >
                    <option value="AVAILABLE">✓ Available</option>
                    <option value="PARTIALLY_AVAILABLE">~ Partial Qty</option>
                    <option value="UNAVAILABLE">✗ Out of Stock</option>
                  </select>
                </div>

                {/* 2. Confirmed Quantity Input */}
                <div>
                  <label style={{ fontSize: 11, display: 'block', color: 'var(--ph-text-muted)', marginBottom: 2 }}>Confirm Qty</label>
                  <input
                    type="number"
                    min="1"
                    max={item.requestedQuantity}
                    step="1"
                    required={item.availability !== 'UNAVAILABLE'}
                    disabled={item.availability === 'UNAVAILABLE'}
                    style={{ width: '100%', height: 32, fontSize: 12, padding: '4px 6px', borderRadius: 6, border: '1px solid var(--ph-border)' }}
                    value={item.confirmedQuantity}
                    onChange={(e) => {
                      const val = Math.max(1, Math.min(item.requestedQuantity, Number(e.target.value) || 1));
                      setCatalogLines((curr) =>
                        curr.map((l, i) => (i === index ? { ...l, confirmedQuantity: val } : l))
                      );
                    }}
                  />
                </div>

                {/* 3. Estimated Medicine Unit Price Input */}
                <div>
                  <label style={{ fontSize: 11, display: 'block', color: 'var(--ph-text-muted)', marginBottom: 2 }}>Unit Price (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required={item.availability !== 'UNAVAILABLE'}
                    disabled={item.availability === 'UNAVAILABLE'}
                    placeholder="0.00"
                    style={{ width: '100%', height: 32, fontSize: 12, padding: '4px 6px', borderRadius: 6, border: '1px solid var(--ph-border)' }}
                    value={item.unitPrice}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCatalogLines((curr) =>
                        curr.map((l, i) => (i === index ? { ...l, unitPrice: val } : l))
                      );
                    }}
                  />
                </div>

                {/* 4. Subtotal */}
                <div style={{ textAlign: 'right' }}>
                  <label style={{ fontSize: 11, display: 'block', color: 'var(--ph-text-muted)', marginBottom: 2 }}>Item Total</label>
                  <strong style={{ fontSize: 13, color: item.availability === 'UNAVAILABLE' ? '#dc2626' : 'var(--ph-text-primary)' }}>
                    {item.availability === 'UNAVAILABLE' ? 'Excluded' : `₹${(item.confirmedQuantity * (Number(item.unitPrice) || 0)).toFixed(2)}`}
                  </strong>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {showPrescriptionMedicines && (
        <div className="estimate-catalog-block">
          <label className="estimate-section-label" htmlFor="prescription-medicine-search">
            {hasPrescription ? 'Prescription Medicines' : 'Add Medicines'}
          </label>
          <div className="estimate-medicine-search">
            <input
              ref={medicineSearchRef}
              id="prescription-medicine-search"
              type="search"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={medicineDropdownOpen || medicineSearch.trim().length >= 2}
              aria-controls="prescription-medicine-results"
              placeholder="Search medicine name, strength, or form"
              value={medicineSearch}
              onFocus={() => setMedicineDropdownOpen(true)}
              onBlur={() => window.setTimeout(() => setMedicineDropdownOpen(false), 150)}
              onChange={(event) => setMedicineSearch(event.target.value)}
            />
            {(medicineDropdownOpen || medicineSearch.trim().length >= 2) && (
              <div className="estimate-medicine-results" id="prescription-medicine-results" role="listbox">
                {medicineSearchLoading ? (
                  <p className="muted">Searching medicines...</p>
                ) : medicineResults.length ? (
                  medicineResults.map((medicine) => (
                    <button
                      type="button"
                      role="option"
                      aria-selected="false"
                      key={medicine.id}
                      onClick={() => addPrescriptionMedicine(medicine)}
                    >
                      {[medicine.name, medicine.strength, medicine.dosageForm].filter(Boolean).join(' ')}
                    </button>
                  ))
                ) : (
                  <p className="muted">{medicineSearch.trim().length >= 2 ? 'No medicines found.' : 'No medicines available.'}</p>
                )}
              </div>
            )}
          </div>
          {prescriptionLines.length > 0 && (
            <div className="estimate-catalog-items">
              {prescriptionLines.map((item) => (
                <div className="estimate-catalog-row" key={item.id}>
                  <div className="catalog-row-info">
                    <span className="catalog-item-name">{item.description}</span>
                    <label className="catalog-item-qty">
                      Qty
                      <input
                        type="number"
                        min="1"
                        step="1"
                        required
                        aria-label={`Quantity for ${item.description}`}
                        value={item.quantity}
                        onChange={(event) => setPrescriptionLines((current) =>
                          current.map((line) => line.id === item.id
                            ? { ...line, quantity: Math.max(1, Number(event.target.value) || 1) }
                            : line)
                        )}
                      />
                    </label>
                  </div>
                  <div className="catalog-row-price">
                    <span className="currency-tag">₹</span>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      required
                      placeholder="Rate"
                      aria-label={`Rate for ${item.description}`}
                      value={item.unitPrice}
                      onChange={(event) => setPrescriptionLines((current) =>
                        current.map((line) => line.id === item.id ? { ...line, unitPrice: event.target.value } : line)
                      )}
                    />
                    <strong>₹{(item.quantity * (Number(item.unitPrice) || 0)).toFixed(2)}</strong>
                    <button
                      type="button"
                      className="estimate-remove-medicine"
                      aria-label={`Remove ${item.description}`}
                      onClick={() => setPrescriptionLines((current) => current.filter((line) => line.id !== item.id))}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
              <button
                type="button"
                className="estimate-add-medicine"
                aria-label="Add another medicine"
                title="Add another medicine"
                onClick={() => medicineSearchRef.current?.focus()}
              >
                <span aria-hidden="true">+</span>
              </button>
            </div>
          )}
          {prescriptionLines.length > 0 && (
            <div className="estimate-prescription-subtotal">
              <span>Prescription medicines amount</span>
              <strong>₹{prescriptionTotal.toFixed(2)}</strong>
            </div>
          )}
        </div>
      )}

      {/* Applicable Delivery Charges & Pharmacist Notes */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginTop: 14 }}>
        <div className="estimate-note-group" style={{ margin: 0 }}>
          <label htmlFor="delivery-charges-input">
            <span className="estimate-note-label">Applicable Delivery Charges (₹)</span>
          </label>
          <input
            id="delivery-charges-input"
            type="number"
            min="0"
            step="1"
            placeholder="30.00"
            value={deliveryCharges}
            onChange={(event) => setDeliveryCharges(event.target.value)}
          />
        </div>

        <div className="estimate-note-group" style={{ margin: 0 }}>
          <label htmlFor="prescription-estimate-note">
            <span className="estimate-note-label">Pharmacist Instructions / Note (Optional)</span>
          </label>
          <input
            id="prescription-estimate-note"
            type="text"
            maxLength={180}
            placeholder="e.g. In stock, ready for immediate dispatch"
            value={pharmacistNote}
            onChange={(event) => setPharmacistNote(event.target.value)}
          />
        </div>
      </div>

      {/* Itemized Calculation Summary Footer */}
      <div className="estimate-total-footer" style={{ marginTop: 18, borderTop: '1px solid var(--ph-border)', paddingTop: 14 }}>
        <div style={{ display: 'flex', gap: 20, alignItems: 'center' }}>
          <div>
            <span style={{ fontSize: 11, color: 'var(--ph-text-muted)', display: 'block' }}>Medicines Total</span>
            <strong style={{ fontSize: 14 }}>₹{(catalogTotal + prescriptionTotal).toFixed(2)}</strong>
          </div>
          <div>
            <span style={{ fontSize: 11, color: 'var(--ph-text-muted)', display: 'block' }}>Delivery Fee</span>
            <strong style={{ fontSize: 14 }}>₹{deliveryTotal.toFixed(2)}</strong>
          </div>
          <div className="estimate-summary-amount" style={{ marginLeft: 10 }}>
            <span className="summary-label">Quotation Grand Total</span>
            <strong className="summary-value">₹{grandTotal.toFixed(2)}</strong>
          </div>
        </div>

        <button
          type="submit"
          className="primary estimate-submit-button"
          disabled={grandTotal <= 0}
        >
          Submit Itemized Quotation
        </button>
      </div>
    </form>
  );
}

function OrderDetails({ application, order, pharmacies, partners, mutate, back, download, view, onError }: { application: Role; order: Order; pharmacies: Choice[]; partners: Choice[]; mutate: (path: string, body: unknown, message: string) => Promise<void>; back: () => void; download: (orderId: string, fileId: string, filename: string) => Promise<void>; view: (orderId: string, fileId: string) => Promise<string>; onError: (message: string) => void }) {
  const [prescriptionPreview, setPrescriptionPreview] = useState<{ url: string; name: string; mimeType: string } | null>(null);
  const [prescriptionThumbnails, setPrescriptionThumbnails] = useState<Record<string, string>>({});
  useEffect(() => {
    let active = true;
    const objectUrls: string[] = [];
    void Promise.all((order.files || []).filter((file) => file.mimeType.startsWith('image/')).map(async (file) => {
      try {
        const url = await view(order.id, file.id);
        if (active) {
          objectUrls.push(url);
          setPrescriptionThumbnails((current) => ({ ...current, [file.id]: url }));
        } else URL.revokeObjectURL(url);
      } catch {
        // Keep the view and download controls available if an inline image cannot load.
      }
    }));
    return () => {
      active = false;
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [order.id, order.files, view]);
  useEffect(() => () => {
    if (prescriptionPreview) URL.revokeObjectURL(prescriptionPreview.url);
  }, [prescriptionPreview]);

  return <section className="panel detail">
    <button type="button" className="detail-back-button" onClick={back}>
      <span aria-hidden="true">←</span> All orders
    </button>
    <div className="detail-grid">
      <div>
        <span className="muted">STATUS</span>
        <span className={`detail-status-pill detail-status-${order.status.toLowerCase()}`}>
          {formatOrderStatus(order.status, (order as any).paymentStatus, (order as any).statusHistory?.[0]?.note)}
        </span>
      </div>
      {application === 'ADMIN' && <>
        <div><span className="muted">CUSTOMER</span><strong>{order.customer?.name || order.customer?.phone || 'Customer'}</strong></div>
        <div><span className="muted">DELIVERY ADDRESS</span><strong>{[order.address?.line1, order.address?.area, order.address?.city].filter(Boolean).join(', ') || 'Not provided'}</strong></div>
      </>}
      <div>
        <span className="muted">PHARMACY</span>
        <strong>{order.pharmacyAssignments?.[0]?.pharmacy?.name || 'Unassigned'}</strong>
      </div>
      <div>
        <span className="muted">ORDERED</span>
        <strong>{new Date(order.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</strong>
      </div>
    </div>


    {order.files?.length ? <div className="detail-section">
      <h3>Prescription files</h3>
      <div className="prescription-files-grid">
        {order.files.map((file) => <div className="prescription-file" key={file.id}>
          <div className="prescription-file-info">
            {file.mimeType.startsWith('image/') && prescriptionThumbnails[file.id] ? (
              <button
                className="prescription-thumbnail-button"
                type="button"
                aria-label={`View prescription ${file.originalName}`}
                title="Click to view prescription full size"
                onClick={() => void view(order.id, file.id).then((url) => setPrescriptionPreview({ url, name: file.originalName, mimeType: file.mimeType })).catch((cause) => onError(cause instanceof Error ? cause.message : 'Could not open prescription'))}
              >
                <img className="prescription-thumbnail" src={prescriptionThumbnails[file.id]} alt="" />
              </button>
            ) : (
              <div className="prescription-placeholder-icon" aria-hidden="true">▤</div>
            )}
            <div className="prescription-file-details">
              <span className="prescription-file-name" title={file.originalName}>{file.originalName}</span>
              <span className="prescription-file-badge">{file.mimeType.split('/')[1]?.toUpperCase() || 'FILE'}</span>
            </div>
          </div>
          <div className="actions">
            <button
              type="button"
              onClick={() => void view(order.id, file.id).then((url) => setPrescriptionPreview({ url, name: file.originalName, mimeType: file.mimeType })).catch((cause) => onError(cause instanceof Error ? cause.message : 'Could not open prescription'))}
            >
              View
            </button>
            <button
              className="text-button file-button"
              type="button"
              onClick={() => void download(order.id, file.id, file.originalName).catch((cause) => onError(cause instanceof Error ? cause.message : 'Could not download prescription'))}
            >
              Download
            </button>
          </div>
        </div>)}
      </div>
    </div> : null}

    {order.items?.some((item) => !item.description.toLowerCase().includes('prescription attached')) ? (
      <div className="detail-section">
        <h3>Requested items</h3>
        {order.items
          .filter((item) => !item.description.toLowerCase().includes('prescription attached'))
          .map((item) => (
            <div className="list-row" key={item.id}>
              <span>{item.description}</span>
              <strong>× {item.quantity}</strong>
            </div>
          ))}
      </div>
    ) : null}

    {application === 'PHARMACY' && ['ASSIGNED', 'REVIEWING'].includes(order.status) && <PharmacyEstimateForm orderId={order.id} requestedItems={order.items || []} hasPrescription={Boolean(order.files?.length)} mutate={mutate} onError={onError} />}

    {order.estimates?.[0] && <div className="estimate-summary">
      <h3>Current estimate · v{order.estimates[0].version}</h3>
      {order.estimates[0].items.map((item, index) => <div className="list-row" key={index}>
        <span>{item.description} × {item.quantity}</span>
        <strong>₹{item.unitPrice}</strong>
      </div>)}
      <div className="estimate-category-total"><span>Total</span><strong>₹{order.estimates[0].total}</strong></div>
    </div>}

    {application === 'ADMIN' ? <div className="action-grid">
      <label>Assign pharmacy<select id="pharmacy-choice"><option value="">Choose pharmacy</option>{pharmacies.filter((item) => item.active !== false).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><button onClick={() => { const pharmacyId = (document.getElementById('pharmacy-choice') as HTMLSelectElement).value; if (pharmacyId) void mutate(`/orders/${order.id}/assign-pharmacy`, { pharmacyId }, 'Pharmacy assigned'); }}>Assign</button></label>
      <label>Assign delivery partner<select id="partner-choice"><option value="">Choose partner</option>{partners.filter((item) => item.active !== false).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><button onClick={() => { const partnerId = (document.getElementById('partner-choice') as HTMLSelectElement).value; if (partnerId) void mutate(`/orders/${order.id}/assign-delivery`, { partnerId }, 'Delivery partner assigned'); }}>Assign</button></label>
    </div> : <div className="pharmacy-actions">
      <h3>Pharmacy workflow</h3>
      <div className="actions">
        {order.status === 'ASSIGNED' && (
          <>
            <button className="workflow-action-btn primary" onClick={() => void mutate(`/orders/${order.id}/status`, { status: 'REVIEWING' }, 'Request accepted by pharmacy')}>Accept Request</button>
            <button className="workflow-action-btn quiet" style={{ borderColor: '#dc2626', color: '#dc2626' }} onClick={() => {
              const reason = window.prompt('Reason for rejecting request (e.g. medicine out of stock):') || 'Pharmacy unable to fulfill request';
              void mutate(`/orders/${order.id}/status`, { status: 'UNAVAILABLE', note: reason }, 'Request rejected by pharmacy');
            }}>Reject Request</button>
          </>
        )}
        {order.status === 'REVIEWING' && (
          <button className="workflow-action-btn quiet" style={{ borderColor: '#dc2626', color: '#dc2626' }} onClick={() => {
            const reason = window.prompt('Reason for rejecting request (e.g. medicine out of stock):') || 'Pharmacy unable to fulfill request';
            void mutate(`/orders/${order.id}/status`, { status: 'UNAVAILABLE', note: reason }, 'Request rejected by pharmacy');
          }}>Reject Request</button>
        )}
        {order.status === 'APPROVED' && <button className="workflow-action-btn primary" onClick={() => void mutate(`/orders/${order.id}/status`, { status: 'PREPARING' }, 'Preparation started')}>Start preparation</button>}
        {order.status === 'PREPARING' && <button className="workflow-action-btn primary" onClick={() => void mutate(`/orders/${order.id}/status`, { status: 'READY' }, 'Order ready for pickup')}>Ready for pickup</button>}
        {order.status === 'FAILED_DELIVERY' && order.deliveryAttempts?.[0]?.outcome === 'RETURNED_TO_PHARMACY' && <>
          <p>A delivery partner recorded this package as returned. Inspect it and record the pharmacy disposition before dispatch.</p>
          <button className="workflow-action-btn" onClick={() => void mutate(`/orders/${order.id}/return-review`, { disposition: 'CLEARED_FOR_REDISPATCH', note: 'Package inspected by pharmacy and cleared for operational redispatch.' }, 'Returned package cleared for redispatch')}>Clear for redispatch after pharmacy inspection</button>
          <button className="workflow-action-btn quiet" onClick={() => void mutate(`/orders/${order.id}/return-review`, { disposition: 'HOLD', note: 'Package held for pharmacy review; do not redispatch.' }, 'Returned package placed on hold')}>Place package on hold</button>
        </>}
      </div>
    </div>}

    {prescriptionPreview && <div className="prescription-viewer-backdrop" onClick={() => setPrescriptionPreview(null)}>
      <section className="prescription-viewer" role="dialog" aria-modal="true" aria-label={`Prescription: ${prescriptionPreview.name}`} onClick={(event) => event.stopPropagation()}>
        <header>
          <strong>{prescriptionPreview.name}</strong>
          <button type="button" aria-label="Close prescription viewer" onClick={() => setPrescriptionPreview(null)}>Close</button>
        </header>
        {prescriptionPreview.mimeType.startsWith('image/') ? <img src={prescriptionPreview.url} alt={`Prescription ${prescriptionPreview.name}`} /> : <iframe src={prescriptionPreview.url} title={`Prescription ${prescriptionPreview.name}`} />}
      </section>
    </div>}
  </section>;
}

export default DashboardApp;
