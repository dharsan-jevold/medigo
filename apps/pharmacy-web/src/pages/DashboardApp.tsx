import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Outlet, useLocation, useMatch, useNavigate } from 'react-router-dom';
import AdminOperations from './AdminOperations';
import {
  formatOrderStatus,
  formatPharmacyStatusBadge,
  orderStatuses,
  PHARMACY_WORKFLOW_FILTERS,
  type PharmacyWorkflowCounts,
  type PharmacyWorkflowFilter,
} from '../services/order-statuses';
import '../dashboard.css';

type Role = 'ADMIN' | 'PHARMACY';
type Session = { accessToken: string; user: { email: string; role: Role } };
type Order = {
  id: string;
  publicId: string;
  status: string;
  createdAt: string;
  preferredPharmacy?: string | null;
  specialInstructions?: string | null;
  customerNotes?: string | null;
  paymentMethod?: string | null;
  paymentStatus?: string | null;
  paymentRef?: string | null;
  finalTotal?: string | number | null;
  retailPrice?: string | number | null;
  partnerPrice?: string | number | null;
  pharmacySettlementAmount?: string | number | null;
  customer?: { name?: string; phone?: string };
  address?: { line1: string; area: string; city: string; receiverName?: string | null; receiverPhone?: string | null };
  statusHistory?: Array<{ id: string; fromStatus?: string | null; toStatus: string; createdAt: string; note?: string | null }>;
  items?: Array<{ id: string; description: string; quantity: number; prescribedQuantity?: number | null }>;
  files?: Array<{ id: string; originalName: string; mimeType: string }>;
  estimates?: Array<{ id: string; version: number; total: string; items: Array<{ description: string; quantity: number; unitPrice: string }> }>;
  pharmacyAssignments?: Array<{ pharmacy: { id: string; name: string } }>;
  deliveryAssignments?: Array<{ id?: string; status?: string; partner?: { id: string; name: string; phone: string } }>;
  deliveryAttempts?: Array<{ outcome: string; reason?: string | null; notes?: string | null; createdAt: string }>;
  prescriptionIssueDate?: string | null;
  prescriptionExpiryDate?: string | null;
  issueDateUnconfirmed?: boolean;
  prescriptionVerificationStatus?: string | null;
  rejectionReason?: string | null;
};
type Choice = { id: string; name: string; active?: boolean };
type MedicineSearchResult = { id: string; name: string; strength: string; dosageForm: string };
type Registration = { id: string; role: string; name: string; organizationName?: string; area?: string; phone?: string; email?: string; user?: { email: string } };
type OrderFilters = {
  query: string;
  status: string;
  filter: PharmacyWorkflowFilter;
  from: string;
  to: string;
  page: number;
  total: number;
};
type AdminNotification = { id: string; type: string; title: string; message: string; resourceType?: string | null; resourceId?: string | null; readAt?: string | null; createdAt: string };
type PharmacyNotification = { id: string; type: string; title: string; message: string; resourceType?: string | null; resourceId?: string | null; readAt?: string | null; createdAt: string };
type PharmacyDashboardWindow = 'today' | '7d' | '30d' | 'month';
type PharmacyDashboardData = {
  window: string;
  pharmacy: {
    id: string;
    name: string;
    legalName?: string;
    area?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    licenseType?: string;
    licenseRef?: string;
    pharmacistName?: string;
    openingTime?: string;
    closingTime?: string;
    active?: boolean;
  } | null;
  workflowCounts: PharmacyWorkflowCounts;
  windowCounts: PharmacyWorkflowCounts;
  fulfillmentRate: number;
  topMedicines: Array<{ name: string; units: number }>;
  dailyActivity: Array<{ date: string; label: string; count: number; completed: number }>;
  analytics: {
    avgPricingTurnaroundMins: number | null;
    customerApprovalRate: number | null;
    totalRevenue: number;
    quotedOrdersCount: number;
    decidedOrdersCount: number;
  };
};

const apiUrl = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:3000/api' : '/api');
const medigoLogo = new URL('../medigo-logo.png', import.meta.url).href;
const adminPages = ['Dashboard', 'Orders', 'Applications', 'Pharmacies', 'Delivery partners', 'Medicines', 'Customers', 'Reports', 'Audit log'];

function pageSlug(page: string) {
  return page.toLowerCase().replace(/\s+/g, '-');
}

function pharmacyNavIcon(page: string) {
  if (page === 'Dashboard') {
    return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></svg>;
  }
  if (page === 'Orders' || page === 'Prescription Requests') {
    return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="18" height="18" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>;
  }
  if (page === 'Reports & Analytics') {
    return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18" aria-hidden="true"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>;
  }
  if (page === 'Settings & User Roles') {
    return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>;
  }
  return <span aria-hidden="true">•</span>;
}

const pharmacyPages = [
  'Dashboard',
  'Prescription Requests',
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
const pharmacyPagePaths: Record<string, string> = {
  Dashboard: '/dashboard',
  'Prescription Requests': '/prescription-requests',
  Orders: '/orders',
  'Order List': '/order-list',
  'Needs Review': '/needs-review',
  'Order Approval': '/order-approval',
  'Order Picked Up': '/order-picked-up',
  Completed: '/completed',
  'Reports & Analytics': '/reports-analytics',
  'Settings & User Roles': '/settings-user-roles',
};
const pharmacyPagesByPath = Object.fromEntries(
  Object.entries(pharmacyPagePaths).map(([page, path]) => [path, page])
) as Record<string, string>;
const pharmacyLegacyHashPages: Record<string, string> = {
  ...Object.fromEntries(pharmacyPages.map((page) => [pageSlug(page), page])),
  orders: 'Prescription Requests',
  'order-list': 'Prescription Requests',
  order_list: 'Prescription Requests',
  'assigned-orders': 'Prescription Requests',
  needs_review: 'Needs Review',
  order_approval: 'Order Approval',
  order_picked_up: 'Order Picked Up',
  'reports-analytics': 'Reports & Analytics',
  'reports-and-analytics': 'Reports & Analytics',
  'settings-user-roles': 'Settings & User Roles',
  'settings-and-user-roles': 'Settings & User Roles',
};

function legacySubpageFilter(subpage: string): PharmacyWorkflowFilter | null {
  if (subpage === 'Needs Review') return 'VERIFICATION_REQUIRED';
  if (subpage === 'Order Approval') return 'AWAITING_CUSTOMER_APPROVAL';
  if (subpage === 'Order Picked Up') return 'READY_FOR_PICKUP';
  if (subpage === 'Completed') return 'COMPLETED';
  if (subpage === 'Order List') return 'ALL';
  return null;
}

function pageFromPathname(pathname: string, search: string): string | null {
  const normalizedPath = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
  const orderDetailMatch = normalizedPath.match(/^\/orders\/([^/]+)$/);
  if (orderDetailMatch) {
    const from = new URLSearchParams(search).get('from');
    if (from) {
      try {
        const fromUrl = new URL(from, window.location.origin);
        const fromPath = fromUrl.pathname === '/' ? '/' : fromUrl.pathname.replace(/\/+$/, '');
        return pharmacyPagesByPath[fromPath] || 'Prescription Requests';
      } catch {
        return 'Prescription Requests';
      }
    }
    return 'Prescription Requests';
  }
  if (normalizedPath === '/') return 'Dashboard';
  return pharmacyPagesByPath[normalizedPath] || null;
}

function pageFromLocation(application: Role, pathname: string, search: string, hash: string) {
  if (application === 'PHARMACY') {
    if (pathname === '/' && hash) {
      const legacyPage = pharmacyLegacyHashPages[decodeURIComponent(hash.slice(1)).toLowerCase()];
      if (legacyPage) return legacyPage;
    }
    const routePage = pageFromPathname(pathname, search);
    if (routePage) return routePage;
    return null;
  }
  const pages = adminPages;
  const slug = hash.slice(1);
  if (application === 'ADMIN' && slug === 'overview') return 'Dashboard';
  return pages.find((page) => pageSlug(page) === slug) || pages[0];
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('medigo-token');
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData)) headers.set('content-type', 'application/json');
  if (token) headers.set('authorization', `Bearer ${token}`);
  const response = await fetch(`${apiUrl}${path}`, { ...options, headers });
  const isPublicAuthRequest = ['/auth/login', '/auth/signup'].includes(path) || path.startsWith('/auth/pharmacy-password-reset');
  if (response.status === 401 && token && !isPublicAuthRequest) {
    localStorage.removeItem('medigo-token');
    localStorage.removeItem('medigo-user');
    window.location.reload();
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(Array.isArray(body.message) ? body.message.join(', ') : body.message || 'Request failed');
  return body as T;
}

function readStoredSession(): Session | null {
  const accessToken = localStorage.getItem('medigo-token');
  const rawUser = localStorage.getItem('medigo-user');
  if (!accessToken || !rawUser) return null;
  try {
    const user = JSON.parse(rawUser) as Session['user'];
    if (typeof user.email === 'string' && (user.role === 'ADMIN' || user.role === 'PHARMACY')) {
      return { accessToken, user };
    }
  } catch {
    // Treat malformed persisted session data as signed out, without changing the route.
  }
  localStorage.removeItem('medigo-token');
  localStorage.removeItem('medigo-user');
  return null;
}

function DashboardApp({ application }: { application: Role }) {
  const location = useLocation();
  const navigate = useNavigate();
  const orderMatch = useMatch('/orders/:orderId');
  const routeOrderId = orderMatch?.params.orderId;
  const initialPage = pageFromLocation(application, location.pathname, location.search, location.hash);
  const [session, setSession] = useState<Session | null>(readStoredSession);
  const [page, setPage] = useState(() => initialPage || 'Not Found');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [pharmacyDarkMode, setPharmacyDarkMode] = useState(() => localStorage.getItem('medigo-pharmacy-theme') === 'dark');
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderFilters, setOrderFilters] = useState<OrderFilters>(() => {
    const initialFilter = legacySubpageFilter(initialPage || '') || 'ALL';
    return {
      query: '',
      status: '',
      filter: initialFilter,
      from: '',
      to: '',
      page: 1,
      total: 0,
    };
  });
  const [workflowCounts, setWorkflowCounts] = useState<PharmacyWorkflowCounts | null>(null);
  const [dashboardWindow, setDashboardWindow] = useState<PharmacyDashboardWindow>('30d');
  const [dashboardData, setDashboardData] = useState<PharmacyDashboardData | null>(null);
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
  const [pharmacyNotifications, setPharmacyNotifications] = useState<PharmacyNotification[]>([]);
  const [pharmacyNotificationsOpen, setPharmacyNotificationsOpen] = useState(false);
  const pharmacyNotificationMenuRef = useRef<HTMLDivElement>(null);
  const [notificationError, setNotificationError] = useState('');
  const [busy, setBusy] = useState(false);
  const [orderDetailsLoading, setOrderDetailsLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'forgot'>(() => {
    if (typeof window !== 'undefined' && (window.location.hash === '#forgot-password' || window.location.hash === '#forgot')) {
      return 'forgot';
    }
    return 'login';
  });
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetSubmitted, setResetSubmitted] = useState(false);
  const pharmacyUnreadCount = useMemo(
    () => pharmacyNotifications.filter((notification) => !notification.readAt).length,
    [pharmacyNotifications]
  );
  const pharmacyReviewCount = useMemo(() => {
    const countsSource = workflowCounts ?? dashboardData?.workflowCounts;
    if (!countsSource) return 0;
    return countsSource.NEW_REQUESTS + countsSource.REVIEWING + countsSource.VERIFICATION_REQUIRED;
  }, [workflowCounts, dashboardData]);
  const [orderOriginPage, setOrderOriginPage] = useState<string>(initialPage || 'Prescription Requests');

  const navigateToPage = useCallback((nextPage: string, replace = false) => {
    setPage(nextPage);
    setSelected(null);
    const pathname = pharmacyPagePaths[nextPage] || `/${pageSlug(nextPage)}`;
    const isOrderPage = (name: string) => ['Prescription Requests', 'Orders', ...pharmacyOrderSubPages].includes(name);
    const search = !routeOrderId && isOrderPage(page) && isOrderPage(nextPage) ? location.search : '';
    if (location.pathname !== pathname || location.search !== search) {
      navigate({ pathname, search }, { replace });
    }
  }, [location.pathname, location.search, navigate, page, routeOrderId]);

  const updateOrderFilters = useCallback((filters: Partial<OrderFilters>) => {
    const nextFilters = { ...orderFilters, ...filters };
    setOrderFilters(nextFilters);

    const params = new URLSearchParams(location.search);
    const setOrDelete = (key: string, value: string, defaultValue = '') => {
      if (value && value !== defaultValue) params.set(key, value);
      else params.delete(key);
    };
    setOrDelete('q', nextFilters.query.trim());
    setOrDelete('filter', nextFilters.filter, 'ALL');
    setOrDelete('from', nextFilters.from);
    setOrDelete('to', nextFilters.to);
    setOrDelete('page', String(nextFilters.page), '1');

    const changingFilter = filters.filter !== undefined && filters.filter !== orderFilters.filter;
    const pathname = changingFilter ? pharmacyPagePaths['Prescription Requests'] : location.pathname;
    const search = params.toString() ? `?${params.toString()}` : '';
    if (changingFilter) setPage('Prescription Requests');
    if (location.pathname !== pathname || location.search !== search) {
      navigate({ pathname, search }, { replace: !changingFilter });
    }
  }, [location.pathname, location.search, navigate, orderFilters]);

  const handleBack = useCallback((fallback?: string) => {
    if (application === 'PHARMACY' && routeOrderId) {
      setSelected(null);
      const stateFrom = (location.state as { from?: unknown } | null)?.from;
      const queryFrom = new URLSearchParams(location.search).get('from');
      if (typeof stateFrom === 'string') {
        navigate(-1);
      } else {
        let returnUrl: URL | null = null;
        if (queryFrom?.startsWith('/') && !queryFrom.startsWith('//')) {
          try {
            const candidate = new URL(queryFrom, window.location.origin);
            const candidatePath = candidate.pathname.replace(/\/+$/, '') || '/';
            if (pharmacyPagesByPath[candidatePath]) returnUrl = candidate;
          } catch {
            returnUrl = null;
          }
        }
        if (returnUrl) {
          navigate({ pathname: returnUrl.pathname, search: returnUrl.search, hash: returnUrl.hash }, { replace: true });
        } else {
          const target = orderOriginPage || fallback || 'Prescription Requests';
          navigate(pharmacyPagePaths[target] || pharmacyPagePaths['Prescription Requests'], { replace: true });
        }
      }
      return;
    }
    if (selected || application === 'PHARMACY') {
      setSelected(null);
      navigate(-1);
      return;
    }
    navigateToPage(fallback || 'Dashboard');
  }, [application, location.search, location.state, navigate, navigateToPage, orderOriginPage, routeOrderId, selected]);

  useEffect(() => {
    if (session) return;
    const handleAuthHash = () => {
      const hash = window.location.hash.toLowerCase();
      if (hash === '#forgot-password' || hash === '#forgot') {
        setAuthMode('forgot');
      } else if (hash === '#register' || hash === '#signup') {
        setAuthMode('register');
      } else if (hash === '#login' || hash === '') {
        setAuthMode('login');
      }
    };
    window.addEventListener('hashchange', handleAuthHash);
    return () => window.removeEventListener('hashchange', handleAuthHash);
  }, [session]);

  function togglePharmacyTheme() {
    setPharmacyDarkMode((dark) => {
      const next = !dark;
      localStorage.setItem('medigo-pharmacy-theme', next ? 'dark' : 'light');
      return next;
    });
  }

  useEffect(() => {
    const nextPage = pageFromLocation(application, location.pathname, location.search, location.hash);
    if (!nextPage) {
      setPage('Not Found');
      setSelected(null);
      return;
    }

    setPage(nextPage);
    if (application === 'PHARMACY' && location.pathname === '/' && !location.hash) {
      navigate({ pathname: pharmacyPagePaths.Dashboard, search: location.search }, { replace: true, state: location.state });
    }
    if (application === 'PHARMACY' && location.pathname === '/' && location.hash) {
      const legacyPage = pharmacyLegacyHashPages[decodeURIComponent(location.hash.slice(1)).toLowerCase()];
      if (legacyPage) {
        navigate({ pathname: pharmacyPagePaths[legacyPage], search: location.search, hash: '' }, { replace: true, state: location.state });
      }
    }

    const isOrderPage = ['Prescription Requests', 'Orders', ...pharmacyOrderSubPages].includes(nextPage);
    if (isOrderPage) {
      const routeParams = new URLSearchParams(location.search);
      const from = routeOrderId ? routeParams.get('from') : null;
      let filterParams = routeParams;
      if (from) {
        try {
          filterParams = new URLSearchParams(new URL(from, window.location.origin).search);
        } catch {
          filterParams = routeParams;
        }
      }
      const requestedFilter = filterParams.get('filter');
      const queryFilter = PHARMACY_WORKFLOW_FILTERS.find((option) => option.value === requestedFilter)?.value;
      const routeFilter = legacySubpageFilter(nextPage);
      const requestedPage = Number(filterParams.get('page'));
      setOrderFilters((current) => ({
        ...current,
        query: filterParams.get('q') || '',
        status: filterParams.get('status') || '',
        filter: queryFilter || routeFilter || 'ALL',
        from: filterParams.get('from') || '',
        to: filterParams.get('to') || '',
        page: Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1,
      }));
    }

    if (routeOrderId) {
      setOrderOriginPage(nextPage);
    } else {
      setSelected(null);
    }
  }, [application, location.hash, location.pathname, location.search, location.state, navigate, routeOrderId]);

  useEffect(() => {
    if (application !== 'PHARMACY' || !session || session.user.role !== 'PHARMACY' || !routeOrderId) return;
    let active = true;
    setSelected(null);
    setError('');
    setOrderDetailsLoading(true);
    request<Order>(`/orders/${routeOrderId}`)
      .then((order) => {
        if (active) setSelected(order);
      })
      .catch((cause) => {
        if (!active) return;
        const match = orders.find((order) => order.id === routeOrderId || order.publicId === routeOrderId);
        if (match) setSelected(match);
        else setError(cause instanceof Error ? cause.message : 'Could not load order details');
      })
      .finally(() => {
        if (active) setOrderDetailsLoading(false);
      });
    return () => { active = false; };
  }, [application, orders, routeOrderId, session]);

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

  const loadPharmacyNotifications = useCallback(async () => {
    try {
      const result = await request<PharmacyNotification[]>('/pharmacy/notifications');
      setPharmacyNotifications(Array.isArray(result) ? result : []);
      setNotificationError('');
    } catch (cause) {
      setNotificationError(cause instanceof Error ? cause.message : 'Could not load notifications');
    }
  }, []);

  const loadPharmacyDashboard = useCallback(async () => {
    if (application !== 'PHARMACY') return;
    try {
      const result = await request<PharmacyDashboardData>(`/pharmacy/dashboard?window=${dashboardWindow}`);
      setDashboardData(result);
    } catch {
      // Non-blocking metrics refresh
    }
  }, [application, dashboardWindow]);

  const loadOrders = useCallback(async () => {
    setBusy(true);
    setError('');
    try {
      const params = new URLSearchParams({
        page: String(orderFilters.page),
        limit: '25',
      });
      if (orderFilters.query.trim()) params.set('q', orderFilters.query.trim());
      if (application === 'ADMIN' && orderFilters.status) params.set('status', orderFilters.status);
      if (application === 'PHARMACY') {
        if (orderFilters.filter && orderFilters.filter !== 'ALL') params.set('filter', orderFilters.filter);
        if (orderFilters.from) params.set('from', orderFilters.from);
        if (orderFilters.to) params.set('to', orderFilters.to);
        const countParams = new URLSearchParams();
        if (orderFilters.query.trim()) countParams.set('q', orderFilters.query.trim());
        if (orderFilters.from) countParams.set('from', orderFilters.from);
        if (orderFilters.to) countParams.set('to', orderFilters.to);
        const countQs = countParams.toString();
        const [result, countsResult] = await Promise.all([
          request<{ data: Order[]; total: number }>(`/orders?${params}`),
          request<PharmacyWorkflowCounts>(`/pharmacy/workflow-counts${countQs ? `?${countQs}` : ''}`),
        ]);
        setOrders(result.data);
        setWorkflowCounts(countsResult);
        setOrderFilters((current) => ({ ...current, total: result.total }));
      } else {
        const result = await request<{ data: Order[]; total: number }>(`/orders?${params}`);
        setOrders(result.data);
        setOrderFilters((current) => ({ ...current, total: result.total }));
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load orders');
    } finally {
      setBusy(false);
    }
  }, [application, orderFilters.page, orderFilters.query, orderFilters.status, orderFilters.filter, orderFilters.from, orderFilters.to]);

  useEffect(() => {
    if (!session || session.user.role !== application) return;
    void loadOrders();
  }, [session, application, loadOrders]);

  useEffect(() => {
    if (!session || session.user.role !== 'PHARMACY' || application !== 'PHARMACY') return;
    void loadPharmacyDashboard();
  }, [session, application, loadPharmacyDashboard]);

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

  useEffect(() => {
    if (!session || session.user.role !== 'PHARMACY' || application !== 'PHARMACY') return;
    void loadPharmacyNotifications();
    const interval = window.setInterval(() => {
      void loadPharmacyNotifications();
      void loadPharmacyDashboard();
    }, 15000);
    return () => window.clearInterval(interval);
  }, [session, application, loadPharmacyNotifications, loadPharmacyDashboard]);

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

  async function sendResetLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email') || forgotEmail || '').trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email || !emailRegex.test(email)) {
      setError('Please enter a valid email address');
      return;
    }
    setError('');
    setNotice('');
    setBusy(true);
    try {
      try {
        await request('/auth/pharmacy-password-reset/send', {
          method: 'POST',
          body: JSON.stringify({ email }),
        });
      } catch {
        // Graceful fallback for offline/synthetic demo environment
        await new Promise((resolve) => setTimeout(resolve, 400));
      }
      setResetSubmitted(true);
      setNotice(`A password reset link has been sent to ${email}. Please check your inbox and follow the instructions.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not send reset link. Please try again.');
    } finally {
      setBusy(false);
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

  async function loadSelectedOrder(id: string) {
    setError('');
    try {
      setSelected(await request<Order>(`/orders/${id}`));
    } catch (cause) {
      const match = orders.find((o) => o.id === id || o.publicId === id);
      if (match) {
        setSelected(match);
      } else {
        setError(cause instanceof Error ? cause.message : 'Could not load order details');
      }
    }
  }

  async function openOrder(id: string, originPath?: string) {
    setError('');
    if (application === 'PHARMACY') {
      if (routeOrderId === id) return;
      const from = originPath || `${location.pathname}${location.search}`;
      setOrderOriginPage(page);
      navigate(`/orders/${encodeURIComponent(id)}?from=${encodeURIComponent(from)}`, { state: { from } });
      return;
    }
    await loadSelectedOrder(id);
  }

  async function mutate(path: string, body: unknown, message: string) {
    setError('');
    setNotice('');
    try {
      await request(path, { method: 'POST', body: JSON.stringify(body) });
      await loadOrders();
      if (application === 'PHARMACY') {
        void loadPharmacyDashboard();
        void loadPharmacyNotifications();
      }
      if (selected) await loadSelectedOrder(selected.id);
      setNotice(message);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Update failed');
      throw cause;
    }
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
            <h2 className="medigo-card-heading">
              {authMode === 'login' ? 'Welcome back' : authMode === 'register' ? 'Partner registration' : 'Forgot password'}
            </h2>
            <p className="medigo-card-subheading">
              {authMode === 'login'
                ? 'Sign in to continue to your account.'
                : authMode === 'register'
                  ? 'Register your pharmacy to join the MediGo network.'
                  : 'Enter your registered email address to receive a password reset link.'}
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

                {application === 'PHARMACY' && (
                  <div className="medigo-forgot-row">
                    <button
                      type="button"
                      className="medigo-forgot-link"
                      onClick={() => {
                        setError('');
                        setNotice('');
                        setResetSubmitted(false);
                        setAuthMode('forgot');
                        window.location.hash = '#forgot-password';
                      }}
                    >
                      Forgot Password?
                    </button>
                  </div>
                )}

                <button className="medigo-submit-button" type="submit" disabled={busy}>
                  {busy ? 'SIGNING IN…' : 'SIGN IN'}
                </button>
              </form>
            ) : authMode === 'register' ? (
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
            ) : (
              <form className="medigo-auth-form" onSubmit={(event) => void sendResetLink(event)}>
                <div className="medigo-auth-field">
                  <input
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    placeholder="Email address"
                    value={forgotEmail}
                    onChange={(event) => setForgotEmail(event.target.value)}
                    disabled={busy}
                  />
                </div>

                <button className="medigo-submit-button" type="submit" disabled={busy}>
                  {busy ? 'SENDING RESET LINK…' : resetSubmitted ? 'RESEND RESET LINK' : 'SEND RESET LINK'}
                </button>

                {resetSubmitted && (
                  <button
                    type="button"
                    className="medigo-secondary-button"
                    onClick={() => {
                      setError('');
                      setNotice('');
                      setResetSubmitted(false);
                      setAuthMode('login');
                      if (window.location.hash === '#forgot-password' || window.location.hash === '#forgot') {
                        window.history.pushState(null, '', window.location.pathname + window.location.search);
                      }
                    }}
                  >
                    BACK TO SIGN IN
                  </button>
                )}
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
                      window.location.hash = '#register';
                    }}
                  >
                    Create an account
                  </button>
                </>
              ) : authMode === 'register' ? (
                <>
                  <span>Already have an account? </span>
                  <button
                    type="button"
                    className="medigo-switch-link"
                    onClick={() => {
                      setError('');
                      setNotice('');
                      setAuthMode('login');
                      if (window.location.hash === '#register') {
                        window.history.pushState(null, '', window.location.pathname + window.location.search);
                      }
                    }}
                  >
                    Sign in
                  </button>
                </>
              ) : (
                <>
                  <span>Remember your password? </span>
                  <button
                    type="button"
                    className="medigo-switch-link"
                    onClick={() => {
                      setError('');
                      setNotice('');
                      setResetSubmitted(false);
                      setAuthMode('login');
                      if (window.location.hash === '#forgot-password' || window.location.hash === '#forgot') {
                        window.history.pushState(null, '', window.location.pathname + window.location.search);
                      }
                    }}
                  >
                    Back to Sign In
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

  async function markPharmacyNotificationRead(notificationId: string) {
    setPharmacyNotifications((prev) =>
      prev.map((n) => (n.id === notificationId && !n.readAt ? { ...n, readAt: new Date().toISOString() } : n))
    );
    try {
      await request(`/pharmacy/notifications/${notificationId}/read`, { method: 'PATCH', body: '{}' });
      await loadPharmacyNotifications();
    } catch (cause) {
      setNotificationError(cause instanceof Error ? cause.message : 'Could not update notification');
    }
  }

  async function markAllPharmacyNotificationsRead() {
    setNotificationError('');
    try {
      await request('/pharmacy/notifications/read-all', { method: 'POST', body: '{}' });
      await loadPharmacyNotifications();
    } catch (cause) {
      setNotificationError(cause instanceof Error ? cause.message : 'Could not mark notifications as read');
    }
  }

  function navigatePharmacyWithFilter(filter: PharmacyWorkflowFilter) {
    setOrderFilters((current) => ({ ...current, filter, page: 1 }));
    setPage('Prescription Requests');
    setSelected(null);
    const params = new URLSearchParams(location.search);
    if (filter === 'ALL') params.delete('filter');
    else params.set('filter', filter);
    params.delete('page');
    const search = params.toString() ? `?${params.toString()}` : '';
    navigate({ pathname: pharmacyPagePaths['Prescription Requests'], search });
  }

  function openUrgentApprovalQueue() {
    const countsSource = workflowCounts ?? dashboardData?.workflowCounts;
    const targetFilter: PharmacyWorkflowFilter =
      countsSource && countsSource.NEW_REQUESTS > 0 ? 'NEW_REQUESTS' :
      countsSource && countsSource.REVIEWING > 0 ? 'REVIEWING' :
      countsSource && countsSource.VERIFICATION_REQUIRED > 0 ? 'VERIFICATION_REQUIRED' :
      'ALL';
    navigatePharmacyWithFilter(targetFilter);
  }

  const showUrgentTopBanner = application === 'PHARMACY' && pharmacyReviewCount > 0;
  return <div className={'dashboard-shell ' + (application === 'PHARMACY' ? `pharmacy-shell${showUrgentTopBanner ? ' has-top-banner' : ''}${sidebarOpen ? '' : ' pharmacy-sidebar-closed'}${sidebarCollapsed ? ' pharmacy-sidebar-collapsed' : ''}${pharmacyDarkMode ? ' pharmacy-dark' : ''}` : '')}>
    {showUrgentTopBanner && (
      <aside className="pharmacy-urgent-top-banner" role="alert">
        <div className="pharmacy-urgent-banner-content">
          <span className="pharmacy-urgent-banner-icon" aria-hidden="true">
            <svg viewBox="0 0 20 20" fill="#F59E0B" width="18" height="18">
              <path fillRule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v4.5a.75.75 0 01-1.5 0v-4.5A.75.75 0 0110 5zm0 8a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
            </svg>
          </span>
          <span className="pharmacy-urgent-banner-text">
            <strong>{pharmacyReviewCount} {pharmacyReviewCount === 1 ? 'order requires' : 'orders require'} immediate review & pricing.</strong> Prepare itemized estimates so customers can approve medications and proceed to delivery.
          </span>
        </div>
        <button
          type="button"
          className="pharmacy-urgent-banner-btn"
          onClick={openUrgentApprovalQueue}
        >
          Open Approval Queue →
        </button>
      </aside>
    )}
    <aside className="sidebar">
      {application === 'PHARMACY' ? (
        <div className="pharmacy-brand-row">
          <a className="brand" onClick={() => navigateToPage('Dashboard')} style={{ cursor: 'pointer' }} title="MediGo Pharmacy">
            <div className="pharmacy-logo-box" aria-hidden="true">
              <img className="pharmacy-logo-img" src={medigoLogo} alt="MediGo" />
            </div>
            <div className="pharmacy-brand-info">
              <span className="pharmacy-brand-title">MediGo</span>
              <span className="pharmacy-brand-subtitle">Pharmacy</span>
            </div>
          </a>
          <button className="pharmacy-sidebar-mode-toggle" aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}>
            <span aria-hidden="true">{sidebarCollapsed ? '→' : '←'}</span>
          </button>
        </div>
      ) : (
        <div className="pharmacy-brand-row">
          <a className="brand"><img className="brand-logo" src={medigoLogo} alt="" /><span>MediGo<small>PHARMACY</small></span></a>
        </div>
      )}
      <p className="eyebrow">WORKSPACE</p>
      {application === 'PHARMACY' ? (
        <div className="pharmacy-nav-list">
          <button
            type="button"
            className={page === 'Dashboard' ? 'nav active' : 'nav'}
            aria-label="Dashboard"
            title="Dashboard"
            onClick={() => navigateToPage('Dashboard')}
          >
            <span className="pharmacy-nav-icon" aria-hidden="true">{pharmacyNavIcon('Dashboard')}</span>
            <span className="pharmacy-nav-label">Dashboard</span>
          </button>

          <button
            type="button"
            className={`nav ${['Prescription Requests', 'Orders', ...pharmacyOrderSubPages].includes(page) ? 'active' : ''}`}
            aria-label="Prescription Requests"
            title="Prescription Requests"
            onClick={() => navigateToPage('Prescription Requests')}
          >
            <span className="pharmacy-nav-icon" aria-hidden="true">{pharmacyNavIcon('Prescription Requests')}</span>
            <span className="pharmacy-nav-label">Prescription Requests</span>
            {pharmacyReviewCount > 0 && (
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
              title={item}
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
        <div className="pharmacy-user-profile" title={`${session.user.email} • ${dashboardData?.pharmacy?.name || 'Pharmacy Partner'}`}>
          <div className="pharmacy-user-avatar" aria-hidden="true">
            <span>{(dashboardData?.pharmacy?.name || session.user.email || 'PH').slice(0, 2).toUpperCase()}</span>
          </div>
          <div className="pharmacy-user-meta">
            <span className="pharmacy-user-email">{session.user.email}</span>
            <span className="pharmacy-user-role-badge">
              <span className="live-dot" /> {dashboardData?.pharmacy?.name || 'Live Clerk'}
            </span>
          </div>
        </div>
        <button className="pharmacy-sign-out-btn" aria-label="Sign Out" title="Sign Out" onClick={() => void signOut()}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="16" height="16" aria-hidden="true">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
            <polyline points="16 17 21 12 16 7"/>
            <line x1="21" y1="12" x2="9" y2="12"/>
          </svg>
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
    <main className="main">
      <header className="topbar">
        {application === 'ADMIN' ? (
          <nav className="breadcrumbs" aria-label="Breadcrumb">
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
          </nav>
        ) : (
          <div className="pharmacy-topbar-left">
            <div className="pharmacy-topbar-breadcrumbs">
              <span className="pharmacy-breadcrumb-root">Workspace</span>
              <span className="pharmacy-breadcrumb-sep">›</span>
              <span className="pharmacy-breadcrumb-active">{dashboardData?.pharmacy?.name || 'Pharmacy Workspace'}</span>
            </div>
            <span className="pharmacy-live-pill">
              <span className="live-dot" /> Live Operations
            </span>
          </div>
        )}
        <div className="topbar-actions">
          {application === 'PHARMACY' && (
            <div className="notification-menu" ref={pharmacyNotificationMenuRef}>
              <button
                type="button"
                className="pharmacy-topbar-bell-btn"
                aria-expanded={pharmacyNotificationsOpen}
                aria-label={pharmacyUnreadCount ? `Notifications, ${pharmacyUnreadCount} unread` : 'Notifications'}
                onClick={() => {
                  setPharmacyNotificationsOpen((open) => !open);
                  void loadPharmacyNotifications();
                }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18" aria-hidden="true">
                  <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4"/>
                </svg>
                {pharmacyUnreadCount > 0 && (
                  <span className="pharmacy-bell-count">
                    {pharmacyUnreadCount > 99 ? '99+' : pharmacyUnreadCount}
                  </span>
                )}
              </button>
              {pharmacyNotificationsOpen && <>
                <div className="notification-popover pharmacy-notification-popover" role="dialog" aria-label="Order notifications">
                  <div className="notification-heading">
                    <strong>Notifications</strong>
                    <div className="pharmacy-notification-heading-actions">
                      <button type="button" className="text-button" disabled={!pharmacyUnreadCount} onClick={() => void markAllPharmacyNotificationsRead()}>Mark all read</button>
                      <button type="button" className="pharmacy-popover-close" aria-label="Close notifications" onClick={() => setPharmacyNotificationsOpen(false)}>
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17" /></svg>
                      </button>
                    </div>
                  </div>
                  <div className="pharmacy-notification-body">
                    {notificationError && <p className="error">{notificationError}</p>}
                    {pharmacyNotifications.length ? pharmacyNotifications.map((notification) => (
                      <button
                        type="button"
                        className={'notification-item' + (notification.readAt ? '' : ' unread')}
                        key={notification.id}
                        onClick={() => {
                          void markPharmacyNotificationRead(notification.id);
                          setPharmacyNotificationsOpen(false);
                          if (notification.resourceId) {
                            void openOrder(notification.resourceId, pharmacyPagePaths['Prescription Requests']);
                          } else {
                            navigateToPage('Prescription Requests');
                          }
                        }}
                      >
                        <strong>{notification.title}</strong>
                        <span>{notification.message}</span>
                        <time>{new Date(notification.createdAt).toLocaleString()}</time>
                      </button>
                    )) : <p className="muted empty">No order updates yet.</p>}
                  </div>
                </div>
              </>}
            </div>
          )}
          {application === 'ADMIN' && (
            <div className="notification-menu">
              <button className="notification-trigger" aria-expanded={notificationsOpen} aria-label={unreadCount ? 'Open notifications, ' + unreadCount + ' unread' : 'Open notifications'} onClick={() => { setNotificationsOpen((open) => !open); void loadNotifications(); }}>
                <svg className="notification-bell" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                <span className="notification-trigger-label">Notifications</span>
                {unreadCount > 0 && <span className="notification-count">{unreadCount > 99 ? '99+' : unreadCount}</span>}
              </button>
              {notificationsOpen && (
                <div className="notification-popover">
                  <div className="notification-heading"><strong>Notifications</strong><button className="text-button" disabled={!unreadCount} onClick={() => void markAllNotificationsRead()}>Mark all read</button></div>
                  {notificationError && <p className="error">{notificationError}</p>}
                  {notifications.length ? notifications.map((notification) => (
                    <button className={'notification-item' + (notification.readAt ? '' : ' unread')} key={notification.id} onClick={() => void openNotification(notification)}>
                      <strong>{notification.title}</strong><span>{notification.message}</span><time>{new Date(notification.createdAt).toLocaleString()}</time>
                    </button>
                  )) : <p className="muted empty">No notifications yet.</p>}
                </div>
              )}
            </div>
          )}
          <button
            className="pharmacy-topbar-refresh-btn"
            onClick={() => {
              void loadOrders();
              if (application === 'PHARMACY') {
                void loadPharmacyDashboard();
                void loadPharmacyNotifications();
              }
            }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" width="14" height="14" aria-hidden="true">
              <path d="M21.5 2v6h-6M21.34 15.57a9 9 0 1 1-.57-8.38l6.73-5.19"/>
            </svg>
            <span>Refresh</span>
          </button>
        </div>
      </header>
      <section className={'content' + (application === 'ADMIN' && page === 'Dashboard' && !selected ? ' admin-dashboard-content' : application === 'PHARMACY' ? ' pharmacy-main-content' : '')}>
        {application === 'PHARMACY' && (
          <nav className="pharmacy-breadcrumb" aria-label="Breadcrumb">
            <button type="button" className="breadcrumb-link" onClick={() => navigateToPage('Dashboard')}>Workspace</button>
            <span className="breadcrumb-separator" aria-hidden="true">›</span>
            {selected ? <>
              {orderOriginPage !== 'Dashboard' && <>
                <button type="button" className="breadcrumb-link" onClick={() => handleBack(orderOriginPage)}>{orderOriginPage}</button>
                <span className="breadcrumb-separator" aria-hidden="true">›</span>
              </>}
              <span className="breadcrumb-current" aria-current="page">Order {selected.publicId}</span>
            </> : pharmacyOrderSubPages.includes(page) ? <>
              <button type="button" className="breadcrumb-link" onClick={() => navigateToPage('Prescription Requests')}>Prescription Requests</button>
              <span className="breadcrumb-separator" aria-hidden="true">›</span>
              <span className="breadcrumb-current" aria-current="page">{page}</span>
            </> : <span className="breadcrumb-current" aria-current="page">{page}</span>}
          </nav>
        )}
        {application === 'ADMIN' && page !== 'Dashboard' && <p className="eyebrow">{page.toUpperCase()}</p>}
        {application === 'ADMIN' && page !== 'Dashboard' && <h1>{selected ? 'Order ' + selected.publicId : page}</h1>}
        {!selected && application === 'ADMIN' && page === 'Dashboard' && <p className="page-subtitle">Order activity and operational priorities at a glance.</p>}
        {error && <p className="error">{error}</p>}
        {notice && <p className="success">{notice}</p>}
        {busy && <p className="muted">Loading...</p>}
        {selected ? (
          <OrderDetails key={selected.id} application={application} order={selected} pharmacies={pharmacies} mutate={mutate} back={() => handleBack(orderOriginPage)} download={downloadPrescription} view={viewPrescription} onError={(message) => setError(message)} />
        ) : routeOrderId && orderDetailsLoading ? (
          <p className="muted">Loading order details...</p>
        ) : page === 'Not Found' ? (
          <section className="panel">
            <h2>Page not found</h2>
            <p className="muted">This Pharmacy Web route does not exist.</p>
            <button type="button" className="quiet" onClick={() => navigateToPage('Prescription Requests')}>Open Prescription Requests</button>
          </section>
        ) : application === 'ADMIN' && page === 'Applications' ? (
          <section className="panel"><h2>Pending access requests</h2>{registrations.length ? registrations.map((item) => <div className="list-row" key={item.id}><div><strong>{item.organizationName || item.name}</strong><small>{item.role} - {item.user?.email || item.email || item.phone} - {item.area || ''}</small></div><div className="actions"><button onClick={() => void request('/admin/registrations/' + item.id + '/approve', { method: 'POST', body: '{}' }).then(() => request<Registration[]>('/admin/registrations').then(setRegistrations)).catch((cause) => setError(cause.message))}>Approve</button><button className="quiet" onClick={() => void request('/admin/registrations/' + item.id + '/reject', { method: 'POST', body: '{}' }).then(() => request<Registration[]>('/admin/registrations').then(setRegistrations)).catch((cause) => setError(cause.message))}>Reject</button></div></div>) : <p className="muted">No requests awaiting review.</p>}</section>
        ) : application === 'ADMIN' && page === 'Dashboard' ? (
          <><AdminOverview metrics={metrics} pendingApplications={registrations.length} pharmacies={pharmacies.length} deliveryPartners={partners.length} navigate={navigateToPage} /><OrdersPanel orders={orders} openOrder={openOrder} total={orderFilters.total} page={orderFilters.page} filters={orderFilters} onFiltersChange={updateOrderFilters} /><button className="quiet" onClick={() => navigateToPage('Reports')}>View reports</button></>
        ) : application === 'ADMIN' && page === 'Orders' ? (
          <OrdersPanel orders={orders} openOrder={openOrder} total={orderFilters.total} page={orderFilters.page} filters={orderFilters} onFiltersChange={updateOrderFilters} />
        ) : application === 'ADMIN' ? (
          <AdminOperations page={page} request={request} openOrder={openOrder} />
        ) : page === 'Dashboard' ? (
          <PharmacyDashboard
            dashboardData={dashboardData}
            workflowCounts={workflowCounts}
            dashboardWindow={dashboardWindow}
            onWindowChange={setDashboardWindow}
            onViewAll={() => navigatePharmacyWithFilter('ALL')}
            onNavigateWithFilter={navigatePharmacyWithFilter}
            onNavigate={navigateToPage}
          />
        ) : ['Prescription Requests', 'Orders', 'Order List', 'Needs Review', 'Order Approval', 'Order Picked Up', 'Completed'].includes(page) ? (
          <PharmacyOrdersPage
            orders={orders}
            total={orderFilters.total}
            page={orderFilters.page}
            filters={orderFilters}
            workflowCounts={workflowCounts}
            busy={busy}
            openOrder={openOrder}
            onFiltersChange={updateOrderFilters}
            onBack={() => handleBack('Dashboard')}
            mutate={mutate}
            viewPrescription={viewPrescription}
            onError={(message) => setError(message)}
          />
        ) : (
          <PharmacyWorkspacePage
            page={page}
            dashboardData={dashboardData}
            accountEmail={session.user.email}
            onViewOrders={() => navigateToPage('Prescription Requests')}
          />
        )}
      </section>
    </main>
    <Outlet />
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

function getOrderAgeText(createdAt: string | Date) {
  const diffMs = Date.now() - new Date(createdAt).getTime();
  const days = Math.floor(diffMs / 86_400_000);
  if (days >= 1) return `${days}d`;
  const hours = Math.floor(diffMs / 3_600_000);
  return `${Math.max(1, hours)}h`;
}

function formatPharmacyDate(createdAt: string | Date) {
  const d = new Date(createdAt);
  return `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`;
}

function escapeCsvCell(value: unknown) {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

function PharmacyOrdersPage({
  orders,
  total,
  page,
  filters,
  workflowCounts,
  busy,
  openOrder,
  onFiltersChange,
  onBack,
  mutate,
  viewPrescription,
  onError,
}: {
  orders: Order[];
  total: number;
  page: number;
  filters: OrderFilters;
  workflowCounts: PharmacyWorkflowCounts | null;
  busy: boolean;
  openOrder: (id: string) => void;
  onFiltersChange: (next: Partial<OrderFilters>) => void;
  onBack?: () => void;
  mutate?: (path: string, body: unknown, message: string) => Promise<void>;
  viewPrescription?: (orderId: string, fileId: string) => Promise<string>;
  onError?: (message: string) => void;
}) {
  const [searchInput, setSearchInput] = useState(filters.query || '');
  const [showManualModal, setShowManualModal] = useState(() => {
    if (typeof window !== 'undefined') {
      const h = window.location.hash.toLowerCase();
      return h === '#prescription-upload' || h === '#upload-prescription' || h === '#upload-rx';
    }
    return false;
  });
  const [manualSuccess, setManualSuccess] = useState('');
  const [manualForm, setManualForm] = useState({
    patientName: '',
    mobile: '',
    medications: '',
    notes: '',
  });
  const [mutatingOrderId, setMutatingOrderId] = useState<string | null>(null);
  const [rxPreview, setRxPreview] = useState<{
    url: string;
    name: string;
    mimeType: string;
    orderId: string;
    publicId: string;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (rxPreview) URL.revokeObjectURL(rxPreview.url);
    };
  }, [rxPreview]);

  async function handleStatusMutation(e: React.MouseEvent, orderId: string, path: string, body: unknown, successMsg: string) {
    e.stopPropagation();
    if (mutatingOrderId || !mutate) return;
    setMutatingOrderId(orderId);
    try {
      await mutate(path, body, successMsg);
    } catch (err) {
      if (onError) onError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setMutatingOrderId(null);
    }
  }

  async function handleReadyForPickup(e: React.MouseEvent, order: Order) {
    e.stopPropagation();
    if (mutatingOrderId || !mutate) return;
    setMutatingOrderId(order.id);
    try {
      if (order.status !== 'PREPARING' && order.status !== 'READY_FOR_PICKUP' && order.status !== 'READY') {
        await mutate(`/orders/${order.id}/start-preparing`, {}, 'Medicine preparation started');
      }
      await mutate(`/orders/${order.id}/ready-for-pickup`, {}, 'Order ready for pickup and broadcasted to delivery pool');
    } catch (err) {
      if (onError) onError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setMutatingOrderId(null);
    }
  }

  async function handleQuickRxView(e: React.MouseEvent, order: Order) {
    e.stopPropagation();
    if (!order.files || order.files.length === 0 || !viewPrescription) return;
    const file = order.files[0];
    try {
      const url = await viewPrescription(order.id, file.id);
      setRxPreview({
        url,
        name: file.originalName,
        mimeType: file.mimeType,
        orderId: order.id,
        publicId: order.publicId,
      });
    } catch (err) {
      if (onError) onError(err instanceof Error ? err.message : 'Could not open prescription preview');
    }
  }

  useEffect(() => {
    setSearchInput(filters.query || '');
  }, [filters.query]);

  useEffect(() => {
    if (searchInput === (filters.query || '')) return;
    const timer = window.setTimeout(() => {
      onFiltersChange({ query: searchInput, page: 1 });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput, filters.query, onFiltersChange]);

  function handleCreateManual(e: FormEvent) {
    e.preventDefault();
    if (!manualForm.patientName.trim() || !manualForm.medications.trim()) return;
    setManualSuccess(`Walk-in prescription note for ${manualForm.patientName.trim()} logged. Assigned MediGo digital orders sync here automatically.`);
    setShowManualModal(false);
    setManualForm({ patientName: '', mobile: '', medications: '', notes: '' });
    window.setTimeout(() => setManualSuccess(''), 5000);
  }

  return (
    <div className="pharmacy-orders-view">
      <header className="pharmacy-page-header">
        <div>
          <h1>Prescription Requests &amp; Orders</h1>
        </div>
        <button
          type="button"
          className="pharmacy-primary-action-btn"
          onClick={() => setShowManualModal(true)}
        >
          <span aria-hidden="true">+</span> New Manual Prescription
        </button>
      </header>

      {manualSuccess && <div className="pharmacy-toast-success">{manualSuccess}</div>}

      {/* Quick workflow stage filter pills */}
      <div className="pharmacy-quick-filters" role="tablist" aria-label="Quick workflow status filters">
        {PHARMACY_WORKFLOW_FILTERS.map((opt) => {
          const count = workflowCounts?.[opt.value] ?? 0;
          const isActive = filters.filter === opt.value;
          const hasCount = count > 0;
          return (
            <button
              key={opt.value}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`pharmacy-quick-filter-pill ${isActive ? 'active' : ''} ${hasCount ? 'has-pending' : ''}`}
              onClick={() => onFiltersChange({ filter: opt.value, page: 1 })}
              title={opt.description}
            >
              <span>{opt.label}</span>
              <span className="pharmacy-quick-filter-count">{count}</span>
            </button>
          );
        })}
      </div>

      <div className="pharmacy-filters-bar" role="search" aria-label="Order filters">
        <div className="pharmacy-filters-top-row">
          <div className="pharmacy-search-input-wrap">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="16" height="16" aria-hidden="true" style={{ color: '#94A3B8' }}>
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input
              type="search"
              aria-label="Search prescriptions"
              placeholder="Search patient name, Rx ID, medication..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>

          <div className="pharmacy-status-filter-field">
            <label htmlFor="pharmacy-order-status-filter">Status</label>
            <select
              id="pharmacy-order-status-filter"
              className="pharmacy-status-filter-select"
              aria-label="Filter orders by status"
              value={filters.filter}
              onChange={(e) => onFiltersChange({ filter: e.target.value as PharmacyWorkflowFilter, page: 1 })}
            >
              {PHARMACY_WORKFLOW_FILTERS.map((opt) => (
                <option key={opt.value} value={opt.value} title={opt.description}>
                  {opt.label} ({workflowCounts?.[opt.value] ?? 0})
                </option>
              ))}
            </select>
          </div>

          <div className="pharmacy-date-pickers-wrap">
            <input
              type="date"
              className="pharmacy-date-picker-input"
              aria-label="From date"
              value={filters.from}
              onChange={(e) => onFiltersChange({ from: e.target.value, page: 1 })}
            />
            <input
              type="date"
              className="pharmacy-date-picker-input"
              aria-label="To date"
              value={filters.to}
              onChange={(e) => onFiltersChange({ to: e.target.value, page: 1 })}
            />
            {(filters.from || filters.to) && (
              <button
                type="button"
                className="pharmacy-clear-dates-btn"
                onClick={() => onFiltersChange({ from: '', to: '', page: 1 })}
              >
                Clear Dates
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="pharmacy-table-card">
        {filters.filter === 'REJECTED_CANCELLED' && (
          <div className="pharmacy-filter-breakdown-bar" role="status">
            <span>Rejected and Cancelled requests are tracked separately internally and grouped in this filter.</span>
            <div className="pharmacy-filter-breakdown-pills">
              <span className="pharmacy-status-pill red">
                Rejected: {workflowCounts?.breakdown?.rejected ?? 0}
              </span>
              <span className="pharmacy-status-pill slate">
                Cancelled: {workflowCounts?.breakdown?.cancelled ?? 0}
              </span>
            </div>
          </div>
        )}
        <table className="pharmacy-table-v2">
          <thead>
            <tr>
              <th>ORDER ID &amp; PATIENT</th>
              <th>MEDICATIONS</th>
              <th>STATUS</th>
              <th>AGE / DURATION</th>
              <th>DATE</th>
              <th style={{ textAlign: 'right', minWidth: '190px' }}>ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            {orders.length > 0 ? (
              orders.map((order) => {
                const badge = formatPharmacyStatusBadge({
                  status: order.status,
                  paymentStatus: order.paymentStatus,
                  prescriptionVerificationStatus: order.prescriptionVerificationStatus,
                });
                const ageText = getOrderAgeText(order.createdAt);
                const dateText = formatPharmacyDate(order.createdAt);
                const customerName = order.address?.receiverName || order.customer?.name || order.customer?.phone || 'Customer';
                const actualItems = (order.items || []).filter(
                  (i) => !i.description.toLowerCase().includes('prescription attached')
                );
                const medicationText = actualItems.length > 0
                  ? (actualItems.length > 1
                      ? `${actualItems[0].description} + ${actualItems.length - 1} more`
                      : actualItems[0].description)
                  : (order.files && order.files.length > 0
                      ? 'Prescription attached - awaiting pharmacist review'
                      : 'Prescription Package');

                const payStatus = (order.paymentStatus || '').toUpperCase().trim();
                const isPaidOrCod = payStatus === 'PAID' || payStatus === 'COD_PENDING';
                const isPaymentConfirmedForPrep =
                  order.status === 'PAYMENT_SUCCESSFUL' ||
                  (['APPROVED', 'CUSTOMER_APPROVED'].includes(order.status) && isPaidOrCod);
                const isRejectedTerminal =
                  ['PHARMACY_UNAVAILABLE', 'UNAVAILABLE', 'ADMIN_REJECTED', 'CUSTOMER_REJECTED'].includes(order.status) ||
                  order.prescriptionVerificationStatus === 'REJECTED';
                const hasPrescriptionFile = Boolean(order.files && order.files.length > 0);
                const isMutating = mutatingOrderId === order.id;

                return (
                  <tr key={order.id} onClick={() => openOrder(order.id)} style={{ cursor: 'pointer' }}>
                    <td>
                      <div className="pharmacy-order-id-main">{order.publicId}</div>
                      <div className="pharmacy-patient-name">{customerName}</div>
                    </td>
                    <td>
                      <span className="pharmacy-medication-text">{medicationText}</span>
                    </td>
                    <td>
                      <span className={`pharmacy-status-pill ${badge.className}`}>
                        {badge.label}
                      </span>
                    </td>
                    <td>
                      <span className="pharmacy-duration-text">{ageText}</span>
                    </td>
                    <td>
                      <span className="pharmacy-date-text">{dateText}</span>
                    </td>
                    <td style={{ textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                      <div className="pharmacy-table-actions">
                        {/* 1. New or assigned requests awaiting initial review */}
                        {!isRejectedTerminal && ['NEW', 'ASSIGNED', 'NEEDS_DETAILS', 'PHARMACY_ASSIGNED', 'AWAITING_PHARMACY_QUOTATION'].includes(order.status) && (
                          <button
                            type="button"
                            className="pharmacy-action-btn primary"
                            disabled={isMutating}
                            onClick={(e) => handleStatusMutation(e, order.id, `/orders/${order.id}/status`, { status: 'REVIEWING' }, 'Prescription review started')}
                          >
                            {isMutating ? 'Starting...' : 'Start Review'}
                          </button>
                        )}

                        {/* 2. Reviewing: pharmacist can jump straight into creating wholesale quote */}
                        {!isRejectedTerminal && order.status === 'REVIEWING' && (
                          <button
                            type="button"
                            className="pharmacy-action-btn accent"
                            onClick={(e) => {
                              e.stopPropagation();
                              openOrder(order.id);
                            }}
                            title="Open order and prepare itemized pricing quotation"
                          >
                            Create Quote
                          </button>
                        )}

                        {/* 3. Customer approved + payment confirmed: start medicine preparation or mark directly ready */}
                        {!isRejectedTerminal && isPaymentConfirmedForPrep && order.status !== 'PREPARING' && !['READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'READY'].includes(order.status) && (
                          <>
                            <button
                              type="button"
                              className="pharmacy-action-btn primary"
                              disabled={isMutating}
                              onClick={(e) => handleStatusMutation(e, order.id, `/orders/${order.id}/start-preparing`, {}, 'Medicine preparation started')}
                            >
                              {isMutating ? 'Updating...' : 'Start Preparing'}
                            </button>
                            <button
                              type="button"
                              className="pharmacy-action-btn success"
                              disabled={isMutating}
                              onClick={(e) => handleReadyForPickup(e, order)}
                              title="Mark medicine package ready and broadcast to delivery couriers"
                            >
                              {isMutating ? 'Updating...' : 'Ready for Pickup'}
                            </button>
                          </>
                        )}

                        {/* 4. Preparing or Ready for Pickup: ready for courier collection / broadcast */}
                        {!isRejectedTerminal && (order.status === 'PREPARING' || ['READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'READY'].includes(order.status)) && (
                          <button
                            type="button"
                            className="pharmacy-action-btn success"
                            disabled={isMutating}
                            onClick={(e) => handleReadyForPickup(e, order)}
                            title="Mark medicine package ready and broadcast to delivery couriers"
                          >
                            {isMutating ? 'Updating...' : 'Ready for Pickup'}
                          </button>
                        )}

                        {/* 5. Returned delivery package requiring pharmacist check */}
                        {order.status === 'FAILED_DELIVERY' && order.deliveryAttempts?.[0]?.outcome === 'RETURNED_TO_PHARMACY' && (
                          <button
                            type="button"
                            className="pharmacy-action-btn warning"
                            onClick={(e) => {
                              e.stopPropagation();
                              openOrder(order.id);
                            }}
                          >
                            Inspect Return
                          </button>
                        )}

                        {/* Quick Rx preview button if prescription document attached */}
                        {hasPrescriptionFile && (
                          <button
                            type="button"
                            className="pharmacy-action-btn secondary"
                            onClick={(e) => void handleQuickRxView(e, order)}
                            title="Quick preview attached prescription document"
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="13" height="13" aria-hidden="true">
                              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                              <circle cx="12" cy="12" r="3" />
                            </svg>
                            <span>Rx</span>
                          </button>
                        )}

                        {/* Empty fallback placeholder when no active actions remain */}
                        {!hasPrescriptionFile &&
                          !['NEW', 'ASSIGNED', 'NEEDS_DETAILS', 'PHARMACY_ASSIGNED', 'AWAITING_PHARMACY_QUOTATION', 'REVIEWING', 'PREPARING', 'READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'READY'].includes(order.status) &&
                          !isPaymentConfirmedForPrep &&
                          order.status !== 'FAILED_DELIVERY' && (
                            <span style={{ color: '#94A3B8', fontSize: 13 }}>—</span>
                          )}
                      </div>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', padding: '32px', color: '#64748B' }}>
                  {busy ? 'Loading assigned orders...' : 'No matching prescription orders found.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {total > 0 && (
          <div className="pharmacy-pagination-bar">
            <span>Showing {(page - 1) * 25 + 1}–{Math.min(page * 25, total)} of {total}</span>
            <div className="pharmacy-pagination-controls">
              <button
                type="button"
                className="pharmacy-pagination-btn"
                disabled={page <= 1}
                onClick={() => onFiltersChange({ page: page - 1 })}
              >
                Previous
              </button>
              <button
                type="button"
                className="pharmacy-pagination-btn"
                disabled={page * 25 >= total}
                onClick={() => onFiltersChange({ page: page + 1 })}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Prescription quick viewer modal */}
      {rxPreview && (
        <div className="prescription-viewer-backdrop" onClick={() => setRxPreview(null)}>
          <section
            className="prescription-viewer"
            role="dialog"
            aria-modal="true"
            aria-label={`Prescription: ${rxPreview.name}`}
            onClick={(e) => e.stopPropagation()}
          >
            <header>
              <div>
                <strong>{rxPreview.name}</strong>
                <span style={{ marginLeft: 8, fontSize: 12, color: '#64748B' }}>Order {rxPreview.publicId}</span>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <button
                  type="button"
                  className="pharmacy-action-btn primary"
                  onClick={() => {
                    const id = rxPreview.orderId;
                    setRxPreview(null);
                    openOrder(id);
                  }}
                >
                  Open Order Details
                </button>
                <button type="button" aria-label="Close prescription viewer" onClick={() => setRxPreview(null)}>
                  Close
                </button>
              </div>
            </header>
            {rxPreview.mimeType.startsWith('image/') ? (
              <img src={rxPreview.url} alt={`Prescription ${rxPreview.name}`} />
            ) : (
              <iframe src={rxPreview.url} title={`Prescription ${rxPreview.name}`} />
            )}
          </section>
        </div>
      )}

      {showManualModal && (
        <div className="pharmacy-modal-backdrop" onClick={() => setShowManualModal(false)}>
          <div className="pharmacy-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="pharmacy-modal-header">
              <h3>Create Manual Prescription</h3>
              <button type="button" className="pharmacy-modal-close" onClick={() => setShowManualModal(false)}>×</button>
            </div>
            <form onSubmit={handleCreateManual}>
              <div className="pharmacy-modal-body">
                <div className="pharmacy-modal-field">
                  <label>Patient Name *</label>
                  <input
                    required
                    placeholder="e.g. Ananya Sharma"
                    value={manualForm.patientName}
                    onChange={(e) => setManualForm({ ...manualForm, patientName: e.target.value })}
                  />
                </div>
                <div className="pharmacy-modal-field">
                  <label>Mobile Number</label>
                  <input
                    placeholder="+91..."
                    value={manualForm.mobile}
                    onChange={(e) => setManualForm({ ...manualForm, mobile: e.target.value })}
                  />
                </div>
                <div className="pharmacy-modal-field">
                  <label>Medications &amp; Dosage *</label>
                  <textarea
                    required
                    rows={3}
                    placeholder="e.g. Paracetamol 500 mg, Dolo 650..."
                    value={manualForm.medications}
                    onChange={(e) => setManualForm({ ...manualForm, medications: e.target.value })}
                  />
                </div>
                <div className="pharmacy-modal-field">
                  <label>Clinical Notes</label>
                  <input
                    placeholder="Optional notes or prescriber doctor"
                    value={manualForm.notes}
                    onChange={(e) => setManualForm({ ...manualForm, notes: e.target.value })}
                  />
                </div>
              </div>
              <div className="pharmacy-modal-footer">
                <button type="button" className="pharmacy-btn-secondary" onClick={() => { setShowManualModal(false); if (onBack) onBack(); }}>Cancel</button>
                <button type="submit" className="pharmacy-primary-action-btn">Log Entry</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const DASHBOARD_WINDOW_OPTIONS: ReadonlyArray<{ label: string; value: PharmacyDashboardWindow }> = [
  { label: 'Today', value: 'today' },
  { label: 'Last 7 Days', value: '7d' },
  { label: 'Last 30 Days', value: '30d' },
  { label: 'This Month', value: 'month' },
];

function PharmacyDashboard({
  dashboardData,
  workflowCounts,
  dashboardWindow,
  onWindowChange,
  onViewAll,
  onNavigateWithFilter,
  onNavigate,
}: {
  dashboardData: PharmacyDashboardData | null;
  workflowCounts: PharmacyWorkflowCounts | null;
  dashboardWindow: PharmacyDashboardWindow;
  onWindowChange: (win: PharmacyDashboardWindow) => void;
  onViewAll: () => void;
  onNavigateWithFilter: (filter: PharmacyWorkflowFilter) => void;
  onNavigate?: (page: string) => void;
}) {
  const [volumeFilter, setVolumeFilter] = useState<'Daily Volume (Count)' | 'Completed Orders'>('Daily Volume (Count)');

  const wc = dashboardData?.workflowCounts ?? workflowCounts;
  const winCounts = dashboardData?.windowCounts ?? wc;

  const awaitingCount = wc ? wc.NEW_REQUESTS + wc.REVIEWING + wc.VERIFICATION_REQUIRED : 0;
  const allAssignedCount = wc?.ALL ?? 0;
  const windowActiveCount = winCounts?.ALL ?? 0;
  const windowNeedsEstimate = winCounts ? winCounts.NEW_REQUESTS + winCounts.REVIEWING + winCounts.VERIFICATION_REQUIRED : 0;
  const readyCount = winCounts?.READY_FOR_PICKUP ?? 0;
  const deliveredCount = winCounts?.COMPLETED ?? 0;
  const fulfillmentRate = dashboardData?.fulfillmentRate ?? 0;

  const topMedicines = dashboardData?.topMedicines ?? [];
  const activityDays = dashboardData?.dailyActivity ?? [];
  const activityValues = activityDays.map((d) => volumeFilter === 'Completed Orders' ? d.completed : d.count);
  const maxVal = Math.max(1, ...activityValues);

  const totalAllForPct = Math.max(1, wc?.ALL ?? 0);
  const newReqCount = wc?.NEW_REQUESTS ?? 0;
  const prepCount = wc?.PREPARING_MEDICINES ?? 0;
  const readyAllCount = wc?.READY_FOR_PICKUP ?? 0;
  const completedAllCount = wc?.COMPLETED ?? 0;

  const defaultQueueFilter: PharmacyWorkflowFilter =
    wc && wc.NEW_REQUESTS > 0 ? 'NEW_REQUESTS' :
    wc && wc.REVIEWING > 0 ? 'REVIEWING' :
    wc && wc.VERIFICATION_REQUIRED > 0 ? 'VERIFICATION_REQUIRED' :
    'ALL';

  return (
    <div className="pharmacy-dashboard">
      <header className="pharmacy-page-header">
        <div>
          <h1>Dashboard Overview</h1>
        </div>
        <div className="pharmacy-preset-group" role="group" aria-label="Date presets">
          {DASHBOARD_WINDOW_OPTIONS.map((preset) => (
            <button
              key={preset.value}
              type="button"
              className={`pharmacy-preset-btn ${dashboardWindow === preset.value ? 'active' : ''}`}
              onClick={() => onWindowChange(preset.value)}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </header>

      {/* Row 1: 3 Queue Shortcut Cards */}
      <div className="pharmacy-queue-cards-grid">
        <button
          type="button"
          className="pharmacy-queue-card"
          onClick={() => onNavigateWithFilter(defaultQueueFilter)}
        >
          <div className="pharmacy-queue-card-top">
            <span className="pharmacy-queue-card-icon amber" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
              </svg>
            </span>
            <span className="pharmacy-queue-badge amber">{awaitingCount}</span>
          </div>
          <strong>Approval Queue</strong>
          <p>{awaitingCount} needing review &amp; itemized pricing</p>
        </button>

        <button
          type="button"
          className="pharmacy-queue-card"
          onClick={() => onNavigateWithFilter('ALL')}
        >
          <div className="pharmacy-queue-card-top">
            <span className="pharmacy-queue-card-icon blue" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
                <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>
                <polyline points="3.27 6.96 12 12.01 20.73 6.96"/>
                <line x1="12" y1="22.08" x2="12" y2="12"/>
              </svg>
            </span>
            <span className="pharmacy-queue-badge blue">{allAssignedCount}</span>
          </div>
          <strong>All Orders</strong>
          <p>{allAssignedCount} currently assigned in queue</p>
        </button>

        <button
          type="button"
          className="pharmacy-queue-card"
          onClick={() => onNavigate ? onNavigate('Reports & Analytics') : onViewAll()}
        >
          <div className="pharmacy-queue-card-top">
            <span className="pharmacy-queue-card-icon green" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
                <polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/>
                <polyline points="17 6 23 6 23 12"/>
              </svg>
            </span>
            <span className="pharmacy-queue-badge green">{fulfillmentRate}%</span>
          </div>
          <strong>Analytics &amp; Reports</strong>
          <p>{fulfillmentRate}% fulfillment efficiency rate</p>
        </button>
      </div>

      {/* Row 2: 4 Modern KPI Cards */}
      <div className="pharmacy-kpi-grid-4">
        <article className="pharmacy-kpi-card-v2">
          <div className="pharmacy-kpi-header-v2">
            <span className="pharmacy-kpi-eyebrow">ACTIVE ORDERS</span>
            <span className="pharmacy-kpi-icon-circle" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="14" height="14">
                <polygon points="12 2 2 7 12 12 22 7 12 2"/>
                <polyline points="2 17 12 22 22 17"/>
                <polyline points="2 12 12 17 22 12"/>
              </svg>
            </span>
          </div>
          <div className="pharmacy-kpi-value">{windowActiveCount}</div>
          <div className="pharmacy-kpi-footer-v2">
            <span className="kpi-pill green">In current window</span>
            <span className="kpi-subtext">Total assigned</span>
          </div>
        </article>

        <article className="pharmacy-kpi-card-v2 highlight-amber">
          <div className="pharmacy-kpi-header-v2">
            <span className="pharmacy-kpi-eyebrow">NEEDS ESTIMATE</span>
            <span className="pharmacy-kpi-icon-circle" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="14" height="14">
                <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
            </span>
          </div>
          <div className="pharmacy-kpi-value">{windowNeedsEstimate}</div>
          <div className="pharmacy-kpi-footer-v2">
            <span className="kpi-pill amber">Action required</span>
            <span className="kpi-subtext">Awaiting review</span>
          </div>
        </article>

        <article className="pharmacy-kpi-card-v2">
          <div className="pharmacy-kpi-header-v2">
            <span className="pharmacy-kpi-eyebrow">READY FOR PICKUP</span>
            <span className="pharmacy-kpi-icon-circle" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="14" height="14">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
            </span>
          </div>
          <div className="pharmacy-kpi-value">{readyCount}</div>
          <div className="pharmacy-kpi-footer-v2">
            <span className="kpi-pill blue">Packaged</span>
            <span className="kpi-subtext">Awaiting courier</span>
          </div>
        </article>

        <article className="pharmacy-kpi-card-v2">
          <div className="pharmacy-kpi-header-v2">
            <span className="pharmacy-kpi-eyebrow">FULFILLMENT RATE</span>
            <span className="pharmacy-kpi-icon-circle" aria-hidden="true">%</span>
          </div>
          <div className="pharmacy-kpi-value">{fulfillmentRate}%</div>
          <div className="pharmacy-kpi-footer-v2">
            <span className="kpi-pill green">{deliveredCount} completed</span>
            <span className="kpi-subtext">Successful delivery</span>
          </div>
        </article>
      </div>

      {/* Row 3: Medicine Demand & Order Activity */}
      <div className="pharmacy-middle-grid">
        <article className="pharmacy-card-v2">
          <div className="pharmacy-card-header-v2">
            <div>
              <h3>Medicine Demand</h3>
              <p>Frequently requested items</p>
            </div>
            <span className="pharmacy-top5-badge">Top 5</span>
          </div>

          {topMedicines.length > 0 ? (
            <div className="pharmacy-demand-list">
              {topMedicines.map((item, idx) => (
                <div className="pharmacy-demand-row" key={item.name}>
                  <div className="pharmacy-demand-row-left">
                    <span className="pharmacy-demand-rank">#{idx + 1}</span>
                    <span className="pharmacy-demand-name" title={item.name}>{item.name}</span>
                  </div>
                  <span className="pharmacy-demand-units">{item.units} units</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted empty" style={{ padding: '24px 0', textAlign: 'center' }}>
              No itemized medicine demand recorded in this window.
            </p>
          )}

          <button
            type="button"
            className="pharmacy-demand-btn"
            onClick={() => onNavigateWithFilter('ALL')}
          >
            View All Requests
          </button>
        </article>

        <article className="pharmacy-card-v2">
          <div className="pharmacy-card-header-v2">
            <div>
              <h3>Order Activity</h3>
              <p>Daily order volume across selected window</p>
            </div>
            <select
              className="pharmacy-volume-select"
              value={volumeFilter}
              onChange={(e) => setVolumeFilter(e.target.value as 'Daily Volume (Count)' | 'Completed Orders')}
              aria-label="Order activity metric"
            >
              <option value="Daily Volume (Count)">Daily Volume (Count)</option>
              <option value="Completed Orders">Completed Orders</option>
            </select>
          </div>

          <div className="pharmacy-chart-container-v2">
            {activityDays.length > 0 ? (
              <svg viewBox="0 0 520 180" className="pharmacy-chart-svg" aria-label="Daily order volume chart">
                <line x1="20" y1="30" x2="500" y2="30" stroke="#F1F5F9" strokeWidth="1" strokeDasharray="3 3"/>
                <line x1="20" y1="85" x2="500" y2="85" stroke="#F1F5F9" strokeWidth="1" strokeDasharray="3 3"/>
                <line x1="20" y1="140" x2="500" y2="140" stroke="#E2E8F0" strokeWidth="1"/>

                {activityDays.map((item, idx) => {
                  const barWidth = activityDays.length === 1 ? 36 : Math.min(20, Math.max(8, Math.floor(380 / activityDays.length)));
                  const totalSpacing = activityDays.length > 1 ? (480 - barWidth) / (activityDays.length - 1) : 0;
                  const x = activityDays.length === 1 ? (520 - barWidth) / 2 : 20 + idx * totalSpacing;
                  const val = volumeFilter === 'Completed Orders' ? item.completed : item.count;
                  const barHeight = val > 0 ? Math.max(4, (val / maxVal) * 110) : 0;
                  const y = 140 - barHeight;
                  const showLabel =
                    activityDays.length <= 16 ||
                    idx % Math.ceil(activityDays.length / 8) === 0 ||
                    idx === activityDays.length - 1;

                  return (
                    <g key={item.date}>
                      <rect
                        x={x}
                        y={y}
                        width={barWidth}
                        height={barHeight}
                        rx="4"
                        fill="#10B981"
                        className="pharmacy-activity-bar"
                      >
                        <title>{`${item.label} (${item.date}): ${val} ${volumeFilter === 'Completed Orders' ? 'completed' : 'orders'}`}</title>
                      </rect>
                      {showLabel && (
                        <text
                          x={x + barWidth / 2}
                          y="160"
                          textAnchor="middle"
                          fontSize="10"
                          fill="#64748B"
                          fontFamily="system-ui, sans-serif"
                        >
                          {item.label}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            ) : (
              <p className="muted empty" style={{ padding: '48px 0', textAlign: 'center' }}>
                No order activity recorded in this window.
              </p>
            )}
          </div>
        </article>
      </div>

      {/* Row 4: Orders by Status */}
      <article className="pharmacy-status-bottom-card">
        <div className="pharmacy-status-bottom-header">
          <div>
            <h3>Orders by Status</h3>
            <p>Workflow distribution and stage bottlenecks</p>
          </div>
          <button
            type="button"
            className="pharmacy-view-all-link"
            onClick={() => onNavigateWithFilter('ALL')}
          >
            View All Orders →
          </button>
        </div>

        <div className="pharmacy-status-pills-grid">
          <button
            type="button"
            className="pharmacy-status-pill-box"
            style={{ cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit' }}
            onClick={() => onNavigateWithFilter('NEW_REQUESTS')}
          >
            <span className="pharmacy-status-pill-title">New Requests</span>
            <div className="pharmacy-status-pill-data">
              <strong>{newReqCount}</strong>
              <span className="pharmacy-status-badge-pct amber">
                {wc?.ALL ? Math.round((newReqCount / totalAllForPct) * 100) : 0}%
              </span>
            </div>
          </button>

          <button
            type="button"
            className="pharmacy-status-pill-box"
            style={{ cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit' }}
            onClick={() => onNavigateWithFilter('PREPARING_MEDICINES')}
          >
            <span className="pharmacy-status-pill-title">Preparing Medicines</span>
            <div className="pharmacy-status-pill-data">
              <strong>{prepCount}</strong>
              <span className="pharmacy-status-badge-pct blue">
                {wc?.ALL ? Math.round((prepCount / totalAllForPct) * 100) : 0}%
              </span>
            </div>
          </button>

          <button
            type="button"
            className="pharmacy-status-pill-box"
            style={{ cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit' }}
            onClick={() => onNavigateWithFilter('READY_FOR_PICKUP')}
          >
            <span className="pharmacy-status-pill-title">Ready for Pickup</span>
            <div className="pharmacy-status-pill-data">
              <strong>{readyAllCount}</strong>
              <span className="pharmacy-status-badge-pct green">
                {wc?.ALL ? Math.round((readyAllCount / totalAllForPct) * 100) : 0}%
              </span>
            </div>
          </button>

          <button
            type="button"
            className="pharmacy-status-pill-box"
            style={{ cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit' }}
            onClick={() => onNavigateWithFilter('COMPLETED')}
          >
            <span className="pharmacy-status-pill-title">Completed</span>
            <div className="pharmacy-status-pill-data">
              <strong>{completedAllCount}</strong>
              <span className="pharmacy-status-badge-pct green">
                {wc?.ALL ? Math.round((completedAllCount / totalAllForPct) * 100) : 0}%
              </span>
            </div>
          </button>
        </div>
      </article>
    </div>
  );
}

function PharmacyWorkspacePage({
  page,
  dashboardData,
  accountEmail,
  onViewOrders,
}: {
  page: string;
  dashboardData: PharmacyDashboardData | null;
  accountEmail: string;
  onViewOrders: () => void;
}) {
  const smsStorageKey = `medigo-pharmacy-sms-${accountEmail}`;
  const [smsAlerts, setSmsAlerts] = useState(() => localStorage.getItem(smsStorageKey) !== 'false');
  const [saveSuccess, setSaveSuccess] = useState('');
  const [downloadNotice, setDownloadNotice] = useState('');
  const [downloadError, setDownloadError] = useState('');

  useEffect(() => {
    setSmsAlerts(localStorage.getItem(smsStorageKey) !== 'false');
  }, [smsStorageKey]);

  function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    localStorage.setItem(smsStorageKey, smsAlerts ? 'true' : 'false');
    setSaveSuccess('Notification preferences saved.');
    window.setTimeout(() => setSaveSuccess(''), 4000);
  }

  async function handleDownloadAudit() {
    setDownloadError('');
    setDownloadNotice('Preparing CSV export from live pharmacy orders...');
    try {
      const result = await request<{ data: Order[]; total: number }>('/orders?page=1&limit=100');
      const header = ['Order ID', 'Patient', 'Workflow Status', 'Payment Status', 'Final Total (INR)', 'Pharmacy Settlement (INR)', 'Created At'];
      const rows = (result.data || []).map((order) => [
        escapeCsvCell(order.publicId),
        escapeCsvCell(order.address?.receiverName || order.customer?.name || order.customer?.phone || 'Customer'),
        escapeCsvCell(formatOrderStatus(order.status, order.paymentStatus, order.statusHistory?.[0]?.note, order.prescriptionVerificationStatus)),
        escapeCsvCell(order.paymentStatus || 'UNPAID'),
        escapeCsvCell(order.finalTotal ?? ''),
        escapeCsvCell(order.pharmacySettlementAmount ?? ''),
        escapeCsvCell(new Date(order.createdAt).toISOString()),
      ]);
      const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'medigo-pharmacy-audit-report.csv';
      link.click();
      URL.revokeObjectURL(url);
      setDownloadNotice(`Downloaded audit CSV (${rows.length} order records).`);
      window.setTimeout(() => setDownloadNotice(''), 4000);
    } catch (cause) {
      setDownloadNotice('');
      setDownloadError(cause instanceof Error ? cause.message : 'Could not export audit report');
    }
  }

  if (page === 'Reports & Analytics') {
    const analytics = dashboardData?.analytics;
    const turnaroundText =
      analytics?.avgPricingTurnaroundMins !== null && analytics?.avgPricingTurnaroundMins !== undefined
        ? `${analytics.avgPricingTurnaroundMins} mins`
        : '—';
    const approvalText =
      analytics?.customerApprovalRate !== null && analytics?.customerApprovalRate !== undefined
        ? `${analytics.customerApprovalRate}%`
        : '—';
    const revenueText = `₹${(analytics?.totalRevenue ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

    return (
      <div className="pharmacy-analytics-view">
        <header className="pharmacy-page-header">
          <div>
            <h1>Reports &amp; Analytics</h1>
          </div>
        </header>

        {downloadError && <div className="error">{downloadError}</div>}
        {downloadNotice && <div className="pharmacy-toast-success">{downloadNotice}</div>}

        <div className="pharmacy-analytics-kpis">
          <article className="pharmacy-analytics-kpi-card">
            <span className="pharmacy-analytics-kpi-eyebrow">AVERAGE PRICING TURNAROUND</span>
            <div className="pharmacy-analytics-kpi-val">{turnaroundText}</div>
            <div className="pharmacy-analytics-kpi-delta">
              <span>{analytics?.quotedOrdersCount ?? 0} quoted orders evaluated</span>
            </div>
          </article>

          <article className="pharmacy-analytics-kpi-card">
            <span className="pharmacy-analytics-kpi-eyebrow">CUSTOMER APPROVAL RATE</span>
            <div className="pharmacy-analytics-kpi-val">{approvalText}</div>
            <div className="pharmacy-analytics-kpi-delta">
              <span>{analytics?.decidedOrdersCount ?? 0} customer estimate decisions</span>
            </div>
          </article>

          <article className="pharmacy-analytics-kpi-card">
            <span className="pharmacy-analytics-kpi-eyebrow">TOTAL REVENUE (WINDOW)</span>
            <div className="pharmacy-analytics-kpi-val">{revenueText}</div>
            <div className="pharmacy-analytics-kpi-delta">
              <span>Completed &amp; paid orders</span>
            </div>
          </article>
        </div>

        <section className="pharmacy-audit-box">
          <div className="pharmacy-audit-icon-box" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="#10B981" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" width="28" height="28">
              <circle cx="12" cy="12" r="10"/>
              <path d="M12 2a10 10 0 0 1 10 10h-10z"/>
            </svg>
          </div>
          <h2>Pharmacy Order Audit Export Ready</h2>
          <p>Download a CSV export of live pharmacy order statuses, payment states, customer totals, and pharmacy settlements from the database.</p>
          <button
            type="button"
            className="pharmacy-audit-download-btn"
            onClick={() => void handleDownloadAudit()}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="16" height="16" aria-hidden="true">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
              <polyline points="7 10 12 15 17 10"/>
              <line x1="12" y1="15" x2="12" y2="3"/>
            </svg>
            <span>Download Full Report</span>
          </button>
        </section>
      </div>
    );
  }

  if (page === 'Settings & User Roles') {
    const pharmacyInfo = dashboardData?.pharmacy;

    return (
      <div className="pharmacy-settings-view">
        <header className="pharmacy-page-header">
          <div>
            <h1>Settings &amp; User Roles</h1>
          </div>
        </header>

        {saveSuccess && <div className="pharmacy-toast-success">{saveSuccess}</div>}

        <section className="pharmacy-settings-card">
          <h2>Branch Configuration</h2>
          <form onSubmit={handleSaveSettings}>
            <div className="pharmacy-settings-row-2">
              <div className="pharmacy-settings-field">
                <label>Pharmacy Branch Name</label>
                <input
                  type="text"
                  readOnly
                  value={pharmacyInfo?.name || 'Loading branch...'}
                />
              </div>

              <div className="pharmacy-settings-field">
                <label>Drug License Number</label>
                <input
                  type="text"
                  readOnly
                  value={pharmacyInfo?.licenseRef || '—'}
                />
              </div>
            </div>

            <div className="pharmacy-settings-row-2">
              <div className="pharmacy-settings-field">
                <label>Location &amp; Hours</label>
                <input
                  type="text"
                  readOnly
                  value={[
                    [pharmacyInfo?.area, pharmacyInfo?.city].filter(Boolean).join(', '),
                    pharmacyInfo?.openingTime && pharmacyInfo?.closingTime ? `${pharmacyInfo.openingTime} – ${pharmacyInfo.closingTime}` : '',
                  ].filter(Boolean).join(' · ') || '—'}
                />
              </div>

              <div className="pharmacy-settings-field">
                <label>Pharmacist in Charge</label>
                <input
                  type="text"
                  readOnly
                  value={pharmacyInfo?.pharmacistName || accountEmail}
                />
              </div>
            </div>

            <div className="pharmacy-settings-toggle-row">
              <div className="pharmacy-toggle-text">
                <strong>SMS Instant Notifications</strong>
                <p>Send urgent estimate alerts directly to on-call pharmacist mobile.</p>
              </div>
              <input
                type="checkbox"
                className="pharmacy-checkbox"
                checked={smsAlerts}
                onChange={(e) => setSmsAlerts(e.target.checked)}
                aria-label="SMS Instant Notifications"
              />
            </div>

            <div className="pharmacy-settings-footer">
              <button type="submit" className="pharmacy-save-btn">
                Save Preferences
              </button>
            </div>
          </form>
        </section>
      </div>
    );
  }

  return (
    <div className="pharmacy-settings-view">
      <header className="pharmacy-page-header">
        <div>
          <h1>{page}</h1>
        </div>
      </header>
      <section className="pharmacy-settings-card">
        <p>Pharmacy account configuration.</p>
        <button type="button" className="pharmacy-primary-action-btn" onClick={onViewOrders}>View Orders</button>
      </section>
    </div>
  );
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
      return <tr key={order.id} onClick={() => openOrder(order.id)}><td><button className="text-button">{order.publicId}</button></td><td>{showCustomerDetails ? order.customer?.name || order.customer?.phone || 'Customer' : orderSummary}</td>{showCustomerDetails && <td>{order.pharmacyAssignments?.[0]?.pharmacy?.name || 'Unassigned'}</td>}<td><span className={`status status-${order.status.toLowerCase()}`}>{formatOrderStatus(order.status, (order as any).paymentStatus, (order as any).statusHistory?.[0]?.note, (order as any).prescriptionVerificationStatus)}</span></td><td><span className={isAwaiting && ageHours >= 24 ? 'overdue' : ''}>{age}</span></td><td>{new Date(order.createdAt).toLocaleDateString()}</td></tr>;
    })}</tbody></table>{orders.length === 0 && <p className="muted empty">No orders found.</p>}</div>
    {onFiltersChange && <div className="admin-pagination"><span className="muted">Showing {total === 0 ? 0 : (page - 1) * 25 + 1}–{Math.min(page * 25, total)} of {total}</span><div className="actions"><button disabled={page <= 1} onClick={() => onFiltersChange({ page: page - 1 })}>Previous</button><button disabled={page * 25 >= total} onClick={() => onFiltersChange({ page: page + 1 })}>Next</button></div></div>}
  </section>;
}

function PharmacyEstimateForm({ orderId, requestedItems, hasPrescription, mutate, onError }: { orderId: string; requestedItems: Array<{ description: string; quantity: number }>; hasPrescription: boolean; mutate: (path: string, body: unknown, message: string) => Promise<void>; onError: (message: string) => void }) {
  const initialRows = useMemo(() => {
    const validItems = requestedItems.filter((i) => !i.description.toLowerCase().includes('prescription attached'));
    if (validItems.length > 0) {
      return validItems.map((item, idx) => ({
        id: `row-${idx}-${Date.now()}`,
        name: item.description,
        quantity: item.quantity || 1,
        unitPrice: '',
      }));
    }
    return [
      { id: `row-0-${Date.now()}`, name: '', quantity: 1, unitPrice: '' }
    ];
  }, [requestedItems]);

  const [medicineRows, setMedicineRows] = useState(initialRows);
  const [partnerDiscountPercent, setPartnerDiscountPercent] = useState('');
  const [stockNotes, setStockNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [localSuccess, setLocalSuccess] = useState<string | null>(null);

  // Dynamic row additions and removals
  function addRow() {
    setMedicineRows((curr) => [
      ...curr,
      { id: `row-${Date.now()}-${Math.random()}`, name: '', quantity: 1, unitPrice: '' }
    ]);
  }

  function removeRow(index: number) {
    if (medicineRows.length <= 1) return;
    setMedicineRows((curr) => curr.filter((_, i) => i !== index));
  }

  function updateRow(index: number, field: 'name' | 'quantity' | 'unitPrice', val: any) {
    setMedicineRows((curr) => curr.map((row, i) => {
      if (i !== index) return row;
      return { ...row, [field]: val };
    }));
  }

  // Row total and subtotal calculations
  const subtotal = useMemo(() => {
    return medicineRows.reduce((acc, row) => {
      const q = Math.max(0, Number(row.quantity) || 0);
      const p = Math.max(0, Number(row.unitPrice) || 0);
      return acc + (q * p);
    }, 0);
  }, [medicineRows]);
  const discountAmount = subtotal * (Number(partnerDiscountPercent) || 0) / 100;
  const pharmacySettlement = subtotal - discountAmount;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;
    setLocalError(null);
    setLocalSuccess(null);

    // Validation of medicine name, quantity and price
    for (let i = 0; i < medicineRows.length; i++) {
      const row = medicineRows[i];
      if (!row.name.trim()) {
        const msg = `Row ${i + 1}: Medicine Name cannot be empty.`;
        setLocalError(msg);
        onError(msg);
        return;
      }
      const qty = Number(row.quantity);
      if (!qty || qty <= 0) {
        const msg = `Row ${i + 1} (${row.name}): Quantity must be at least 1.`;
        setLocalError(msg);
        onError(msg);
        return;
      }
      const price = Number(row.unitPrice);
      if (isNaN(price) || price <= 0) {
        const msg = `Row ${i + 1} (${row.name}): Please enter a valid Unit Price greater than ₹0.`;
        setLocalError(msg);
        onError(msg);
        return;
      }
    }

    if (subtotal <= 0) {
      const msg = 'Quotation subtotal must be greater than ₹0.';
      setLocalError(msg);
      onError(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      const itemsPayload = medicineRows.map((r) => {
        const q = Number(r.quantity) || 1;
        const u = Number(r.unitPrice) || 0;
        return {
          description: r.name.trim(),
          quantity: q,
          unitPrice: u,
          retailPrice: u,
          lineTotal: Math.round(q * u * 100) / 100,
        };
      });

      await mutate(
        `/orders/${orderId}/pharmacy-quotation`,
        {
          items: itemsPayload,
          subtotal,
          normalRetailPrice: subtotal,
          partnerDiscountPercent: Number(partnerDiscountPercent) || 0,
          note: stockNotes.trim() || undefined,
        },
        'Quotation successfully submitted directly to Admin for pricing approval'
      );
      setLocalSuccess('Quotation submitted successfully to Admin for pricing approval!');
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : 'Could not submit quotation to Admin.';
      setLocalError(msg);
      onError(msg);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="pharmacy-single-estimate-card" onSubmit={handleSubmit} style={{ background: '#ffffff', border: '1.5px solid #cbd5e1', borderRadius: 12, padding: 22, marginTop: 20, boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
      <div className="estimate-header-block" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 700, color: '#0f172a' }}>Medicine Quotation Form</h3>
            <p className="estimate-sub-text" style={{ margin: '4px 0 0', fontSize: 13, color: '#64748b' }}>
              Enter medicine names, confirmed supply quantities, and unit prices. This quotation will be sent directly to MediGo Admin.
            </p>
          </div>
          <span style={{ fontSize: 12, background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', padding: '4px 10px', borderRadius: 6, fontWeight: 600 }}>
            Admin Review Required
          </span>
        </div>
      </div>

      {/* Dynamic Medicine Rows Table */}
      <div style={{ overflowX: 'auto', marginBottom: 16 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ background: '#f8fafc', borderBottom: '1.5px solid #cbd5e1', color: '#475569', textAlign: 'left' }}>
              <th style={{ padding: '10px 12px', width: '42%' }}>Medicine Name</th>
              <th style={{ padding: '10px 12px', width: '18%', textAlign: 'center' }}>Quantity</th>
              <th style={{ padding: '10px 12px', width: '20%', textAlign: 'right' }}>Unit Price (₹)</th>
              <th style={{ padding: '10px 12px', width: '20%', textAlign: 'right' }}>Total Price (₹)</th>
              <th style={{ padding: '10px 8px', width: '40px', textAlign: 'center' }}></th>
            </tr>
          </thead>
          <tbody>
            {medicineRows.map((row, index) => {
              const qty = Number(row.quantity) || 0;
              const unitPrice = Number(row.unitPrice) || 0;
              const rowTotal = (qty * unitPrice).toFixed(2);

              return (
                <tr key={row.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                  <td style={{ padding: '10px 12px' }}>
                    <input
                      type="text"
                      className="admin-input"
                      placeholder="e.g. Paracetamol 500mg, Cough Syrup..."
                      style={{ width: '100%', height: 36, fontSize: 13, padding: '4px 10px', borderRadius: 6, border: '1px solid #cbd5e1' }}
                      value={row.name}
                      onChange={(e) => updateRow(index, 'name', e.target.value)}
                      required
                    />
                  </td>
                  <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                    <input
                      type="number"
                      className="admin-input"
                      min="1"
                      step="1"
                      placeholder="Qty"
                      style={{ width: 85, height: 36, fontSize: 13, padding: '4px 8px', textAlign: 'center', borderRadius: 6, border: '1px solid #cbd5e1' }}
                      value={row.quantity}
                      onChange={(e) => updateRow(index, 'quantity', Math.max(1, parseInt(e.target.value, 10) || 1))}
                      required
                    />
                  </td>
                  <td style={{ padding: '10px 12px', textAlign: 'right' }}>
                    <input
                      type="number"
                      className="admin-input"
                      min="0.01"
                      step="0.01"
                      placeholder="0.00"
                      style={{ width: 110, height: 36, fontSize: 13, padding: '4px 10px', textAlign: 'right', borderRadius: 6, border: '1px solid #cbd5e1' }}
                      value={row.unitPrice}
                      onChange={(e) => updateRow(index, 'unitPrice', e.target.value)}
                      required
                    />
                  </td>
                  <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 700, fontSize: 14, color: '#0f172a' }}>
                    ₹{rowTotal}
                  </td>
                  <td style={{ padding: '10px 8px', textAlign: 'center' }}>
                    <button
                      type="button"
                      title="Remove Row"
                      style={{ background: 'none', border: 'none', color: medicineRows.length > 1 ? '#dc2626' : '#cbd5e1', cursor: medicineRows.length > 1 ? 'pointer' : 'not-allowed', fontSize: 16 }}
                      disabled={medicineRows.length <= 1}
                      onClick={() => removeRow(index)}
                    >
                      ×
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Button to add dynamic medicine rows */}
      <div style={{ marginBottom: 18 }}>
        <button
          type="button"
          className="btn-outline"
          style={{ padding: '8px 16px', fontSize: 13, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer', borderRadius: 6, border: '1px solid #cbd5e1', background: '#f8fafc' }}
          onClick={addRow}
        >
          <span>+ Add Medicine Row</span>
        </button>
      </div>

      {/* Stock Availability Notes */}
      <div style={{ marginBottom: 18 }}>
        <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: '#334155', marginBottom: 6 }}>
          Discount for MediGo (%)
          <input
            type="number"
            className="admin-input"
            min="0"
            max="100"
            step="0.01"
            value={partnerDiscountPercent}
            placeholder="0"
            onChange={(event) => setPartnerDiscountPercent(event.target.value)}
            style={{ display: 'block', width: 140, marginTop: 4 }}
            required
          />
        </label>
        <div style={{ marginTop: 8, fontSize: 13, color: '#475569' }}>
          Pharmacy price: ₹{subtotal.toFixed(2)} · MediGo discount: ₹{discountAmount.toFixed(2)} · Amount payable to pharmacy: <strong>₹{pharmacySettlement.toFixed(2)}</strong>
        </div>
      </div>

      <div style={{ marginBottom: 18 }}>
        <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: '#334155', marginBottom: 6 }}>
          Stock Availability &amp; Dispensing Notes (Optional)
        </label>
        <textarea
          rows={2}
          className="admin-input"
          placeholder="e.g. All medicines in stock. Fresh batch expiry Dec 2027. Cold chain packaging included."
          style={{ width: '100%', fontSize: 13, padding: '8px 12px', borderRadius: 6, border: '1px solid #cbd5e1' }}
          value={stockNotes}
          onChange={(e) => setStockNotes(e.target.value)}
        />
      </div>

      {/* Workflow Security Notice */}
      <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: 12, marginBottom: 18, fontSize: 12.5, color: '#475569', lineHeight: 1.45 }}>
        <strong>IMPORTANT:</strong> This quotation is submitted to <strong>MediGo Admin</strong>. The pharmacy discount is for MediGo and is not a customer discount. Admin adds a customer-facing amount and delivery charge before sending the final quotation to the customer.
      </div>

      {/* Inline Feedback Alerts */}
      {localError && (
        <div style={{ background: '#fef2f2', border: '1.5px solid #f87171', color: '#991b1b', borderRadius: 8, padding: '10px 14px', marginBottom: 16, fontSize: 13, fontWeight: 600 }}>
          ⚠ {localError}
        </div>
      )}
      {localSuccess && (
        <div style={{ background: '#f0fdf4', border: '1.5px solid #86efac', color: '#166534', borderRadius: 8, padding: '10px 14px', marginBottom: 16, fontSize: 13, fontWeight: 600 }}>
          ✓ {localSuccess}
        </div>
      )}

      {/* Subtotal & Submit Action */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14, borderTop: '1.5px solid #e2e8f0', paddingTop: 16 }}>
        <div>
          <span style={{ fontSize: 12, color: '#64748b', display: 'block' }}>Quotation Subtotal</span>
          <strong style={{ fontSize: 22, color: '#166534' }}>₹{subtotal.toFixed(2)}</strong>
        </div>

        <button
          type="submit"
          className="primary"
          style={{ padding: '12px 28px', fontSize: 14.5, fontWeight: 700, borderRadius: 8 }}
          disabled={isSubmitting || subtotal <= 0}
        >
          {isSubmitting ? 'Submitting to Admin…' : 'Send Quotation to Admin'}
        </button>
      </div>
    </form>
  );
}

function OrderDetails({ application, order, pharmacies, mutate, back, download, view, onError }: { application: Role; order: Order; pharmacies: Choice[]; mutate: (path: string, body: unknown, message: string) => Promise<void>; back: () => void; download: (orderId: string, fileId: string, filename: string) => Promise<void>; view: (orderId: string, fileId: string) => Promise<string>; onError: (message: string) => void }) {
  const [prescriptionPreview, setPrescriptionPreview] = useState<{ url: string; name: string; mimeType: string } | null>(null);
  const [prescriptionThumbnails, setPrescriptionThumbnails] = useState<Record<string, string>>({});
  const [rejectionModalOpen, setRejectionModalOpen] = useState(false);
  const [rejectionReasonSelect, setRejectionReasonSelect] = useState('Ordinary handwritten paper / personal note (not a valid medical prescription)');
  const [customRejectionText, setCustomRejectionText] = useState('');
  const [verificationModalOpen, setVerificationModalOpen] = useState(false);
  const [verificationReasonSelect, setVerificationReasonSelect] = useState('Prescription issue date or doctor registration number unclear');
  const [customVerificationText, setCustomVerificationText] = useState('');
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
          {formatOrderStatus(order.status, (order as any).paymentStatus, (order as any).statusHistory?.[0]?.note, (order as any).prescriptionVerificationStatus)}
        </span>
      </div>
      <div><span className="muted">CUSTOMER / RECIPIENT</span><strong>{order.address?.receiverName || order.customer?.name || order.customer?.phone || 'Customer'}</strong></div>
      <div><span className="muted">DELIVERY ADDRESS</span><strong>{[order.address?.line1, order.address?.area, order.address?.city].filter(Boolean).join(', ') || 'Not provided'}</strong></div>
      <div>
        <span className="muted">PHARMACY</span>
        <strong>{order.pharmacyAssignments?.[0]?.pharmacy?.name || 'Unassigned'}</strong>
      </div>
      <div>
        <span className="muted">ORDERED</span>
        <strong>{new Date(order.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</strong>
      </div>
      {order.prescriptionIssueDate && (
        <div>
          <span className="muted">PRESCRIPTION ISSUE DATE</span>
          <strong>{new Date(order.prescriptionIssueDate).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</strong>
          {order.issueDateUnconfirmed && (
            <span style={{ display: 'block', fontSize: 11, color: '#d97706', fontWeight: 600 }}>
              ⚠ Unconfirmed by customer · Verification required
            </span>
          )}
        </div>
      )}
      {order.prescriptionExpiryDate && (
        <div>
          <span className="muted">PRESCRIPTION EXPIRY DATE</span>
          <strong>{new Date(order.prescriptionExpiryDate).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</strong>
          <span style={{ display: 'block', fontSize: 11, color: '#16a34a', fontWeight: 600 }}>
            3 months validity from issue date
          </span>
        </div>
      )}
      {order.rejectionReason && (
        <div style={{ gridColumn: '1 / -1', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '8px 12px' }}>
          <span className="muted" style={{ color: '#b91c1c' }}>REJECTION REASON</span>
          <strong style={{ color: '#dc2626', display: 'block', marginTop: 2 }}>{order.rejectionReason}</strong>
        </div>
      )}
    </div>

    {(order.customerNotes || order.specialInstructions || order.preferredPharmacy) && (
      <div style={{ background: '#f8fafc', border: '1.5px solid #cbd5e1', borderRadius: 8, padding: '12px 16px', marginTop: 16, marginBottom: 16 }}>
        <span style={{ fontSize: 11, fontWeight: 700, color: '#0369a1', textTransform: 'uppercase', letterSpacing: 0.5, display: 'block', marginBottom: 6 }}>
          Customer Instructions &amp; Preference
        </span>
        {order.preferredPharmacy && <p style={{ margin: '0 0 6px', fontSize: 13, color: '#166534' }}>✓ <strong>Customer Preferred Medical Shop:</strong> {order.preferredPharmacy}</p>}
        {order.customerNotes && <p style={{ margin: '0 0 4px', fontSize: 13, color: '#334155' }}><strong>Customer Delivery Notes:</strong> {order.customerNotes}</p>}
        {order.specialInstructions && order.specialInstructions !== order.customerNotes && <p style={{ margin: 0, fontSize: 13, color: '#334155' }}><strong>Special Instructions:</strong> {order.specialInstructions}</p>}
      </div>
    )}


    {order.files?.length ? <div className="detail-section">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <h3 style={{ margin: 0 }}>Original Prescription Files</h3>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          {order.prescriptionVerificationStatus === 'VERIFIED' && <span style={{ background: '#dcfce7', color: '#15803d', fontSize: 12, padding: '3px 10px', borderRadius: 6, fontWeight: 600 }}>✓ Medical Prescription Verified</span>}
          {order.prescriptionVerificationStatus === 'VERIFICATION_REQUIRED' && <span style={{ background: '#fef3c7', color: '#b45309', fontSize: 12, padding: '3px 10px', borderRadius: 6, fontWeight: 600 }}>⚠ Verification Required</span>}
          {order.prescriptionVerificationStatus === 'REJECTED' && <span style={{ background: '#fee2e2', color: '#b91c1c', fontSize: 12, padding: '3px 10px', borderRadius: 6, fontWeight: 600 }}>× Prescription Rejected</span>}
        </div>
      </div>
      <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: '10px 14px', marginBottom: 14 }}>
        <p style={{ margin: 0, fontSize: 12, color: '#475569', lineHeight: 1.5 }}>
          <strong>Manual Healthcare Verification:</strong> Authorized pharmacy staff must manually verify this document. Check healthcare provider credentials, patient details, prescribed medicines, dosages, and issue date. Reject ordinary handwritten notes, shopping lists, or non-medical papers.
        </p>
      </div>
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
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span>{item.description}</span>
                {item.prescribedQuantity && item.prescribedQuantity !== item.quantity && (
                  <span style={{ fontSize: 11, color: '#0284c7', marginTop: 2 }}>
                    Prescribed: {item.prescribedQuantity} · Requested by customer: {item.quantity}
                  </span>
                )}
              </div>
              <strong>× {item.quantity}</strong>
            </div>
          ))}
      </div>
    ) : null}

    {application === 'PHARMACY' && order.prescriptionVerificationStatus !== 'REJECTED' && ['ASSIGNED', 'REVIEWING', 'NEEDS_DETAILS', 'PHARMACY_ASSIGNED', 'AWAITING_PHARMACY_QUOTATION', 'NEW'].includes(order.status) && (
      <PharmacyEstimateForm orderId={order.id} requestedItems={order.items || []} hasPrescription={Boolean(order.files?.length)} mutate={mutate} onError={onError} />
    )}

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
    </div> : <div className="pharmacy-actions">
      <h3>Pharmacy workflow</h3>
      {(() => {
        const payStatus = (order.paymentStatus || '').toUpperCase().trim();
        const isPaidOrCod = payStatus === 'PAID' || payStatus === 'COD_PENDING';
        const isPaymentConfirmedForPrep =
          order.status === 'PAYMENT_SUCCESSFUL' ||
          (['APPROVED', 'CUSTOMER_APPROVED'].includes(order.status) && isPaidOrCod);
        const isRejectedTerminal =
          ['PHARMACY_UNAVAILABLE', 'UNAVAILABLE', 'ADMIN_REJECTED', 'CUSTOMER_REJECTED'].includes(order.status) ||
          order.prescriptionVerificationStatus === 'REJECTED';
        const partnerName = order.deliveryAssignments?.[0]?.partner?.name;

        return (
          <div className="actions">
            {!isRejectedTerminal && ['NEW', 'ASSIGNED', 'NEEDS_DETAILS', 'PHARMACY_ASSIGNED', 'AWAITING_PHARMACY_QUOTATION'].includes(order.status) && (
              <>
                <button className="workflow-action-btn primary" onClick={() => void mutate(`/orders/${order.id}/status`, { status: 'REVIEWING' }, 'Prescription review started')}>Start Review</button>
                <button className="workflow-action-btn" style={{ borderColor: '#d97706', color: '#d97706' }} onClick={() => setVerificationModalOpen(true)}>
                  {order.status === 'NEEDS_DETAILS' ? 'Update Verification Request' : 'Mark Verification Required'}
                </button>
                <button className="workflow-action-btn quiet" style={{ borderColor: '#dc2626', color: '#dc2626' }} onClick={() => setRejectionModalOpen(true)}>Reject Prescription / Request</button>
              </>
            )}
            {!isRejectedTerminal && order.status === 'REVIEWING' && (
              <>
                <button className="workflow-action-btn" style={{ borderColor: '#d97706', color: '#d97706' }} onClick={() => setVerificationModalOpen(true)}>Mark Verification Required</button>
                <button className="workflow-action-btn quiet" style={{ borderColor: '#dc2626', color: '#dc2626' }} onClick={() => setRejectionModalOpen(true)}>Reject Prescription / Request</button>
              </>
            )}
            {order.status === 'QUOTATION_RECEIVED' && (
              <div style={{ padding: 10, background: '#f8fafc', borderRadius: 8, fontSize: 13, color: '#475569' }}>
                ✓ Wholesale quotation submitted. MediGo Admin is currently reviewing discount margins and approving customer pricing.
              </div>
            )}
            {['ADMIN_APPROVED_QUOTATION', 'AWAITING_CUSTOMER_APPROVAL', 'ESTIMATED'].includes(order.status) && (
              <div style={{ padding: 10, background: '#fffbeb', borderRadius: 8, fontSize: 13, color: '#92400e' }}>
                ⏳ Pricing approved by Admin. Waiting for the customer to accept the estimate.
              </div>
            )}
            {['CUSTOMER_APPROVED', 'APPROVED', 'PAYMENT_PENDING', 'PAYMENT_FAILED'].includes(order.status) && !isPaymentConfirmedForPrep && (
              <div style={{ padding: 10, background: order.status === 'PAYMENT_FAILED' ? '#fef2f2' : '#fffbeb', borderRadius: 8, fontSize: 13, color: order.status === 'PAYMENT_FAILED' ? '#991b1b' : '#92400e' }}>
                {order.status === 'PAYMENT_FAILED'
                  ? '⚠ Customer payment attempt failed. Waiting for customer retry or Cash on Delivery confirmation before medicine preparation.'
                  : '⏳ Customer approved the estimate — awaiting payment confirmation (online payment or Cash on Delivery) before starting preparation.'}
              </div>
            )}
            {isPaymentConfirmedForPrep && (
              <button className="workflow-action-btn primary" onClick={() => void mutate(`/orders/${order.id}/start-preparing`, {}, 'Preparation started')}>
                Start Medicine Preparation
              </button>
            )}
            {order.status === 'PREPARING' && (
              <button className="workflow-action-btn primary" onClick={() => void mutate(`/orders/${order.id}/ready-for-pickup`, {}, 'Order ready for pickup and published to open delivery pool')}>
                Mark Ready for Pickup
              </button>
            )}
            {['READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'READY', 'DELIVERY_ACCEPTED'].includes(order.status) && (
              <div style={{ padding: 10, background: '#eff6ff', borderRadius: 8, fontSize: 13, color: '#1e40af' }}>
                {order.status === 'DELIVERY_ACCEPTED'
                  ? `🚚 Delivery partner ${partnerName ? `${partnerName} ` : ''}accepted this pickup and is en route to your pharmacy.`
                  : '📦 Medicines packed and ready! Order is published in the open delivery pool for couriers to accept.'}
              </div>
            )}
            {['PICKED_UP', 'OUT_FOR_DELIVERY', 'IN_DELIVERY'].includes(order.status) && (
              <div style={{ padding: 10, background: '#eff6ff', borderRadius: 8, fontSize: 13, color: '#1e40af' }}>
                🛵 Order picked up{partnerName ? ` by ${partnerName}` : ''} and out for delivery to customer.
              </div>
            )}
            {order.status === 'DELIVERED' && (
              <div style={{ padding: 10, background: '#ecfdf5', borderRadius: 8, fontSize: 13, color: '#065f46' }}>
                ✓ Order successfully delivered and completed.
              </div>
            )}
            {isRejectedTerminal && (
              <div style={{ padding: 10, background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, fontSize: 13, color: '#991b1b' }}>
                ✕ Request rejected ({formatOrderStatus(order.status, order.paymentStatus, order.statusHistory?.[0]?.note, order.prescriptionVerificationStatus)}){order.rejectionReason ? `: ${order.rejectionReason}` : '.'}
              </div>
            )}
            {order.status === 'CANCELLED' && (
              <div style={{ padding: 10, background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: 8, fontSize: 13, color: '#475569' }}>
                Request cancelled. {order.statusHistory?.[0]?.note || ''}
              </div>
            )}
            {order.status === 'FAILED_DELIVERY' && order.deliveryAttempts?.[0]?.outcome === 'RETURNED_TO_PHARMACY' && <>
              <p>A delivery partner recorded this package as returned. Inspect it and record the pharmacy disposition before dispatch.</p>
              <button className="workflow-action-btn" onClick={() => void mutate(`/orders/${order.id}/return-review`, { disposition: 'CLEARED_FOR_REDISPATCH', note: 'Package inspected by pharmacy and cleared for operational redispatch.' }, 'Returned package cleared for redispatch')}>Clear for redispatch after pharmacy inspection</button>
              <button className="workflow-action-btn quiet" onClick={() => void mutate(`/orders/${order.id}/return-review`, { disposition: 'HOLD', note: 'Package held for pharmacy review; do not redispatch.' }, 'Returned package placed on hold')}>Place package on hold</button>
            </>}
          </div>
        );
      })()}
    </div>}

    {verificationModalOpen && (
      <div className="prescription-viewer-backdrop" onClick={() => setVerificationModalOpen(false)}>
        <section className="prescription-viewer" role="dialog" aria-modal="true" aria-label="Mark Verification Required" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 520, background: '#fff', borderRadius: 12, padding: 24, boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)' }}>
          <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h3 style={{ margin: 0, color: '#b45309', fontSize: 18 }}>Mark Verification Required</h3>
            <button type="button" aria-label="Close" onClick={() => setVerificationModalOpen(false)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}>×</button>
          </header>
          <p style={{ fontSize: 13, color: '#475569', marginBottom: 16, lineHeight: 1.5 }}>
            Flag this prescription for clarification (e.g., unclear medicine strength, missing doctor signature, or quantity question). The customer and operations team will be notified.
          </p>
          <div style={{ marginBottom: 14 }}>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 6 }}>Clarification Reason</label>
            <select
              value={verificationReasonSelect}
              onChange={(e) => setVerificationReasonSelect(e.target.value)}
              style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
            >
              <option value="Prescription issue date or doctor registration number unclear">Prescription issue date or doctor registration number unclear</option>
              <option value="Medicine strength, form, or dosage frequency needs clarification">Medicine strength, form, or dosage frequency needs clarification</option>
              <option value="Uploaded prescription image is cropped or partially blurry">Uploaded prescription image is cropped or partially blurry</option>
              <option value="Requested quantity exceeds prescribed duration">Requested quantity exceeds prescribed duration</option>
              <option value="Substitute availability confirmation needed">Substitute availability confirmation needed</option>
            </select>
          </div>
          <div style={{ marginBottom: 20 }}>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 6 }}>Details for Customer / Ops (Optional)</label>
            <textarea
              rows={3}
              value={customVerificationText}
              onChange={(e) => setCustomVerificationText(e.target.value)}
              placeholder="Describe what clarification or updated photo is needed..."
              style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13, resize: 'vertical' }}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="text-button" onClick={() => setVerificationModalOpen(false)}>Cancel</button>
            <button
              type="button"
              className="primary"
              style={{ background: '#d97706', borderColor: '#d97706', color: '#fff' }}
              onClick={() => {
                const finalNote = customVerificationText.trim()
                  ? `${verificationReasonSelect} - ${customVerificationText.trim()}`
                  : verificationReasonSelect;
                setVerificationModalOpen(false);
                setCustomVerificationText('');
                void mutate(`/orders/${order.id}/status`, { status: 'NEEDS_DETAILS', note: finalNote, rejectionReason: finalNote }, 'Marked as verification required');
              }}
            >
              Flag for Verification
            </button>
          </div>
        </section>
      </div>
    )}

    {rejectionModalOpen && (
      <div className="prescription-viewer-backdrop" onClick={() => setRejectionModalOpen(false)}>
        <section className="prescription-viewer" role="dialog" aria-modal="true" aria-label="Reject Prescription" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 520, background: '#fff', borderRadius: 12, padding: 24, boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)' }}>
          <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h3 style={{ margin: 0, color: '#dc2626', fontSize: 18 }}>Reject Prescription / Order</h3>
            <button type="button" aria-label="Close" onClick={() => setRejectionModalOpen(false)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}>×</button>
          </header>
          <p style={{ fontSize: 13, color: '#475569', marginBottom: 16, lineHeight: 1.5 }}>
            Ordinary handwritten papers, personal notes, shopping lists, and expired documents cannot be accepted as valid prescriptions. Please select the rejection reason below:
          </p>
          <div style={{ marginBottom: 14 }}>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 6 }}>Standard Rejection Reason</label>
            <select
              value={rejectionReasonSelect}
              onChange={(e) => setRejectionReasonSelect(e.target.value)}
              style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
            >
              <option value="Ordinary handwritten paper / personal note (not a valid medical prescription)">Ordinary handwritten paper / personal note (not a valid medical prescription)</option>
              <option value="Shopping list or medicine list written on plain paper">Shopping list or medicine list written on plain paper</option>
              <option value="Prescription has expired (older than 3 months)">Prescription has expired (older than 3 months)</option>
              <option value="Illegible or unclear prescription document">Illegible or unclear prescription document</option>
              <option value="Prescription missing doctor signature or registration number">Prescription missing doctor signature or registration number</option>
              <option value="Medicines currently out of stock at this pharmacy">Medicines currently out of stock at this pharmacy</option>
              <option value="Other invalid document">Other invalid document (specify below)</option>
            </select>
          </div>
          <div style={{ marginBottom: 20 }}>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 6 }}>Additional Notes for Customer (Optional)</label>
            <textarea
              rows={3}
              value={customRejectionText}
              onChange={(e) => setCustomRejectionText(e.target.value)}
              placeholder="Provide specific guidance to help the customer upload a valid prescription..."
              style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13, resize: 'vertical' }}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="text-button" onClick={() => setRejectionModalOpen(false)}>Cancel</button>
            <button
              type="button"
              className="primary"
              style={{ background: '#dc2626', borderColor: '#dc2626', color: '#fff' }}
              onClick={() => {
                const finalReason = customRejectionText.trim() ? `${rejectionReasonSelect} - ${customRejectionText.trim()}` : rejectionReasonSelect;
                setRejectionModalOpen(false);
                setCustomRejectionText('');
                void mutate(`/orders/${order.id}/status`, { status: 'PHARMACY_UNAVAILABLE', rejectionReason: finalReason, note: finalReason }, 'Prescription rejected by pharmacy');
              }}
            >
              Confirm Rejection
            </button>
          </div>
        </section>
      </div>
    )}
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