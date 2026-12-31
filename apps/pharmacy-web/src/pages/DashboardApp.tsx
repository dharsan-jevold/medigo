import { MedicinePreference } from '../../../shared-assets/PrescriptionRoute';
import { requestErrorMessage, requestFetch } from "../../../shared-assets/request-state";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Outlet, useLocation, useMatch, useNavigate } from 'react-router-dom';
import { createPortal } from 'react-dom';
import SwipeToast from '../components/SwipeToast';
import AdminOperations from './AdminOperations';
import { InlineIcon } from '../components/InlineIcon';
import PrescriptionPanel from '../components/PrescriptionPanel';
import pharmacyHeroArt from '../../../customer-web/src/assets/landing-right-medicines.webp';
import prescriptionArt from '../../../customer-web/src/assets/landing-card-rx.webp';
import quotationArt from '../../../customer-web/src/assets/landing-card-order.webp';
import pickupArt from '../../../customer-web/src/assets/landing-mascot.webp';
import {
  formatOrderStatus,
  formatPharmacyStatusBadge,
  orderStatuses,
  PHARMACY_WORKFLOW_FILTERS,
  type PharmacyWorkflowCounts,
  type PharmacyWorkflowFilter,
} from '../services/order-statuses';
import '../dashboard.css';
import '../dispensing-desk.css';
import '../financials.css';
import '../../../shared-assets/medigo-card-background.css';

type Role = 'ADMIN' | 'PHARMACY';
type Session = { accessToken: string; user: { email: string; role: Role } };
type Order = {
  id: string;
  publicId: string;
  status: string;
  createdAt: string;
  pharmacyRouting?: string | null;
  acceptsAlternatives?: boolean;
  preferredPharmacy?: string | null;
  specialInstructions?: string | null;
  customerNotes?: string | null;
  paymentMethod?: string | null;
  paymentStatus?: string | null;
  paymentRef?: string | null;
  finalTotal?: string | number | null;
  customer?: { name?: string; phone?: string };
  address?: { line1: string; area: string; city: string; receiverName?: string | null; receiverPhone?: string | null };
  retailPrice?: string | number | null;
  partnerPrice?: string | number | null;
  pharmacySettlementAmount?: string | number | null;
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
type MedicineSearchResult = {
  id: string;
  name: string;
  strength: string;
  dosageForm: string;
  genericName?: string | null;
};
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
const pharmacyAuthWorkflows = [
  { title: 'Prescription review', description: 'Check requests and flag missing details.', image: prescriptionArt },
  { title: 'Quotations', description: 'Send itemized pricing directly to customers.', image: quotationArt },
  { title: 'Courier pickup', description: 'Mark packed orders ready for collection.', image: pickupArt },
];

function pageSlug(page: string) {
  return page.toLowerCase().replace(/\s+/g, '-');
}

function pharmacyNavIcon(page: string) {
  if (page === 'Dashboard') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" width="19" height="19" aria-hidden="true">
        <rect x="3" y="3" width="8" height="8" rx="2.5" />
        <rect x="13" y="3" width="8" height="8" rx="2.5" fillOpacity="0.5" />
        <rect x="3" y="13" width="8" height="8" rx="2.5" />
        <rect x="13" y="13" width="8" height="8" rx="2.5" />
      </svg>
    );
  }
  if (page === 'Orders' || page === 'Prescription Requests') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" width="19" height="19" aria-hidden="true">
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M6 2.5h7.75v4.75A1.5 1.5 0 0 0 15.25 8.75h4.25V20a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4.5a2 2 0 0 1 2-2Zm1.75 8.75a.75.75 0 0 0 0 1.5h4.5a.75.75 0 0 0 0-1.5h-4.5Zm0 3.25a.75.75 0 0 0 0 1.5h8.5a.75.75 0 0 0 0-1.5h-8.5Zm0 3.25a.75.75 0 0 0 0 1.5h8.5a.75.75 0 0 0 0-1.5h-8.5Z"
        />
        <path d="M14.75 2.75 19.25 7.25H15.5a.75.75 0 0 1-.75-.75V2.75Z" fillOpacity="0.5" />
      </svg>
    );
  }
  if (page === 'Financials') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" width="19" height="19" aria-hidden="true">
        <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v13a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 18.5v-13Zm4 3a.75.75 0 0 0 0 1.5h8a.75.75 0 0 0 0-1.5H8Zm0 3.75a.75.75 0 0 0 0 1.5h5.5a.75.75 0 0 0 0-1.5H8Zm0 3.75a.75.75 0 0 0 0 1.5h3.5a.75.75 0 0 0 0-1.5H8Z" />
      </svg>
    );
  }
  if (page === 'Reports & Analytics') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" width="19" height="19" aria-hidden="true">
        <rect x="3" y="11.5" width="4.5" height="7" rx="1.75" fillOpacity="0.5" />
        <rect x="9.75" y="3.5" width="4.5" height="15" rx="1.75" />
        <rect x="16.5" y="7.5" width="4.5" height="11" rx="1.75" />
        <rect x="2.5" y="19.75" width="19" height="1.75" rx="0.875" fillOpacity="0.5" />
      </svg>
    );
  }
  if (page === 'Settings & User Roles') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" width="19" height="19" aria-hidden="true">
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M18.68,10.26 L20.86,10.43 Q21.60,10.60 21.65,10.98 L21.65,13.02 Q21.60,13.40 20.86,13.57 L18.68,13.74 Q18.25,14.59 17.95,15.49 L19.37,17.16 Q19.78,17.80 19.54,18.10 L18.10,19.54 Q17.80,19.78 17.16,19.37 L15.49,17.95 Q14.59,18.25 13.74,18.68 L13.57,20.86 Q13.40,21.60 13.02,21.65 L10.98,21.65 Q10.60,21.60 10.43,20.86 L10.26,18.68 Q9.41,18.25 8.51,17.95 L6.84,19.37 Q6.20,19.78 5.90,19.54 L4.46,18.10 Q4.22,17.80 4.63,17.16 L6.05,15.49 Q5.75,14.59 5.32,13.74 L3.14,13.57 Q2.40,13.40 2.35,13.02 L2.35,10.98 Q2.40,10.60 3.14,10.43 L5.32,10.26 Q5.75,9.41 6.05,8.51 L4.63,6.84 Q4.22,6.20 4.46,5.90 L5.90,4.46 Q6.20,4.22 6.84,4.63 L8.51,6.05 Q9.41,5.75 10.26,5.32 L10.43,3.14 Q10.60,2.40 10.98,2.35 L13.02,2.35 Q13.40,2.40 13.57,3.14 L13.74,5.32 Q14.59,5.75 15.49,6.05 L17.16,4.63 Q17.80,4.22 18.10,4.46 L19.54,5.90 Q19.78,6.20 19.37,6.84 L17.95,8.51 Q18.37,9.36 18.68,10.26 Z M12,8.4 A3.6,3.6 0 1,0 12,15.6 A3.6,3.6 0 1,0 12,8.4 Z"
        />
        <circle cx="12" cy="12" r="1.75" fillOpacity="0.5" />
      </svg>
    );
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
  'Financials',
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
  Financials: '/financials',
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
  financials: 'Financials',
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

const PHARMACY_TOKEN_KEY = 'medigo-pharmacy-token';
const PHARMACY_USER_KEY = 'medigo-pharmacy-user';

function getPharmacyToken(): string | null {
  const token = localStorage.getItem(PHARMACY_TOKEN_KEY);
  if (token) return token;
  const rawUser = localStorage.getItem('medigo-user');
  if (rawUser) {
    try {
      const user = JSON.parse(rawUser);
      if (user.role === 'PHARMACY') {
        return localStorage.getItem('medigo-token');
      }
    } catch {}
  }
  return null;
}

function clearPharmacyAuth() {
  localStorage.removeItem(PHARMACY_TOKEN_KEY);
  localStorage.removeItem(PHARMACY_USER_KEY);
  try {
    const rawUser = localStorage.getItem('medigo-user');
    if (rawUser && JSON.parse(rawUser).role === 'PHARMACY') {
      localStorage.removeItem('medigo-token');
      localStorage.removeItem('medigo-user');
    }
  } catch {}
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getPharmacyToken();
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData)) headers.set('content-type', 'application/json');
  if (token) headers.set('authorization', `Bearer ${token}`);
  const response = await requestFetch(`${apiUrl}${path}`, { ...options, headers });
  const isPublicAuthRequest = ['/auth/login', '/auth/signup'].includes(path) || path.startsWith('/auth/pharmacy-password-reset');
  if (response.status === 401 && token && getPharmacyToken() === token && !isPublicAuthRequest) {
    clearPharmacyAuth();
    sessionStorage.setItem('medigo-pharmacy-session-expired', 'Your session expired. Please sign in again.');
    window.location.reload();
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(requestErrorMessage(response.status, body.message));
  return body as T;
}

function readStoredSession(): Session | null {
  let accessToken = localStorage.getItem(PHARMACY_TOKEN_KEY);
  let rawUser = localStorage.getItem(PHARMACY_USER_KEY);
  if (!accessToken || !rawUser) {
    const legacyToken = localStorage.getItem('medigo-token');
    const legacyUser = localStorage.getItem('medigo-user');
    if (legacyToken && legacyUser) {
      try {
        const user = JSON.parse(legacyUser);
        if (user.role === 'PHARMACY') {
          accessToken = legacyToken;
          rawUser = legacyUser;
          localStorage.setItem(PHARMACY_TOKEN_KEY, legacyToken);
          localStorage.setItem(PHARMACY_USER_KEY, legacyUser);
        }
      } catch {}
    }
  }
  if (!accessToken || !rawUser) return null;
  try {
    const user = JSON.parse(rawUser) as Session['user'];
    if (typeof user.email === 'string' && (user.role === 'ADMIN' || user.role === 'PHARMACY')) {
      return { accessToken, user };
    }
  } catch {
    // Treat malformed persisted session data as signed out, without changing the route.
  }
  clearPharmacyAuth();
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
  const [deskRefreshKey, setDeskRefreshKey] = useState(0);
  const [dashboardWindow, setDashboardWindow] = useState<PharmacyDashboardWindow>('30d');
  const [dashboardData, setDashboardData] = useState<PharmacyDashboardData | null>(null);
  const [financialsRefreshKey, setFinancialsRefreshKey] = useState(0);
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
  const [toastQueue, setToastQueue] = useState<PharmacyNotification[]>([]);
  const seenNotifications = useRef<Set<string> | null>(null);
  const notificationRequest = useRef(0);
  const pharmacyNotificationMenuRef = useRef<HTMLDivElement>(null);
  const [notificationError, setNotificationError] = useState('');
  const [busy, setBusy] = useState(false);
  const [orderDetailsLoading, setOrderDetailsLoading] = useState(false);
  const [error, setError] = useState(() => sessionStorage.getItem('medigo-pharmacy-session-expired') ?? '');
  useEffect(() => { sessionStorage.removeItem('medigo-pharmacy-session-expired'); }, []);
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
    const isDarkActive = application === 'PHARMACY' && Boolean(session) && pharmacyDarkMode;
    document.documentElement.classList.toggle('pharmacy-dark-root', isDarkActive);
    return () => {
      document.documentElement.classList.remove('pharmacy-dark-root');
    };
  }, [application, session, pharmacyDarkMode]);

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
    const requestId = ++notificationRequest.current;
    try {
      const result = await request<PharmacyNotification[]>('/pharmacy/notifications');
      if (requestId !== notificationRequest.current) return;
      const items = Array.isArray(result) ? result : [];
      const seen = seenNotifications.current;
      // Keep the initial notification history in the bell without replaying it.
      const arrivals = seen ? items.filter((item) => !item.readAt && !seen.has(item.id)) : [];
      seenNotifications.current = new Set(items.map((item) => item.id));
      const unreadIds = new Set(items.filter((item) => !item.readAt).map((item) => item.id));
      setToastQueue((queue) => [...queue.filter((item) => unreadIds.has(item.id)), ...arrivals]);
      setPharmacyNotifications(items);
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

  type Offer = Pick<Order, 'id' | 'publicId' | 'createdAt' | 'items' | 'acceptsAlternatives'>;
  const [offers, setOffers] = useState<Offer[]>([]);
  const [claiming, setClaiming] = useState('');
  const [offerError, setOfferError] = useState('');
  const [offerRefresh, setOfferRefresh] = useState(0);

  useEffect(() => {
    if (!session || application !== 'PHARMACY' || selected || !['Dashboard', 'Prescription Requests', 'Orders'].includes(page)) return;
    let current = true;
    async function refreshOffers() {
      try {
        const available = await request<Offer[]>('/pharmacy/offers');
        if (current) { setOffers(available); setOfferError(''); }
      } catch {
        if (current) setOfferError('Could not check for available prescriptions.');
      }
    }
    void refreshOffers();
    const timer = window.setInterval(() => { if (!document.hidden) void refreshOffers(); }, 15000);
    return () => { current = false; window.clearInterval(timer); };
  }, [session, application, selected, offerRefresh, deskRefreshKey, page]);

  async function claimOffer(id: string) {
    setClaiming(id);
    setError('');
    try {
      await request(`/orders/${id}/claim`, { method: 'POST', body: '{}' });
      setOffers(current => current.filter(offer => offer.id !== id));
      setDeskRefreshKey(key => key + 1);
      await openOrder(id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not accept this request.');
    } finally {
      setOfferRefresh(key => key + 1);
      setClaiming('');
    }
  }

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
    if (application !== 'PHARMACY' || page !== 'Dashboard') void loadOrders();
  }, [session, application, page, loadOrders]);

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
  }, [session, application, loadPharmacyNotifications]);

  async function signOut() {
    try {
      await request('/auth/logout', { method: 'POST', body: '{}' });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not record sign out');
    } finally {
      clearPharmacyAuth();
      notificationRequest.current++;
      seenNotifications.current = null;
      setToastQueue([]);
      setPharmacyNotifications([]);
      setPharmacyNotificationsOpen(false);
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
      localStorage.setItem(PHARMACY_TOKEN_KEY, result.accessToken);
      localStorage.setItem(PHARMACY_USER_KEY, JSON.stringify(result.user));
      try {
        const rawUser = localStorage.getItem('medigo-user');
        if (rawUser && JSON.parse(rawUser).role === 'PHARMACY') {
          localStorage.removeItem('medigo-token');
          localStorage.removeItem('medigo-user');
        }
      } catch {}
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
      const result = await request<{ rerouted?: boolean }>(path, { method: 'POST', body: JSON.stringify(body) });
      if (result?.rerouted) {
        setSelected(null);
        navigateToPage('Prescription Requests');
        setNotice('Stock unavailable. Other pharmacies have been notified.');
        setDeskRefreshKey(key => key + 1);
        return;
      }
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
    const token = getPharmacyToken();
    const response = await fetch(`${apiUrl}/orders/${orderId}/prescriptions/${fileId}`, { headers: token ? { authorization: `Bearer ${token}` } : {} });
    if (!response.ok) throw new Error('Prescription download was denied');
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  const viewPrescription = useCallback(async (orderId: string, fileId: string) => {
    const token = getPharmacyToken();
    const response = await fetch(`${apiUrl}/orders/${orderId}/prescriptions/${fileId}`, { headers: token ? { authorization: `Bearer ${token}` } : {} });
    if (!response.ok) throw new Error('Prescription could not be opened');
    return URL.createObjectURL(await response.blob());
  }, []);

  if (!session) {
    const authLabelClass = application === 'PHARMACY' && authMode !== 'login' ? 'sr-only' : undefined;
    return (
      <main className={'medigo-auth-page' + (application === 'PHARMACY' ? ' pharmacy-auth-page' : '')}>
        <section className="medigo-branding-panel" aria-label="About ZIVIPLUS">
          <div className="medigo-brand-header">
            <div className="medigo-brand-icon-wrap">
              <img src={application === 'PHARMACY' ? pickupArt : medigoLogo} alt="" className="medigo-brand-mascot" />
            </div>
            <div className="medigo-brand-text">
              <span className="medigo-brand-title">ZIVIPLUS</span>
              <span className="medigo-brand-subtitle">{application === 'PHARMACY' ? 'PHARMACY PORTAL' : 'CARE, DELIVERED'}</span>
            </div>
          </div>

          <div className="medigo-branding-content">
            {application === 'PHARMACY' ? (
              <>
                <div className="pharmacy-auth-hero">
                  <div>
                    <h1 className="medigo-hero-heading">From prescription<br /> to pickup.</h1>
                    <p className="medigo-hero-description">See your branch’s assigned requests.</p>
                  </div>
                  <img className="pharmacy-auth-hero-art" src={pharmacyHeroArt} alt="" loading="lazy" />
                </div>
                <ul className="pharmacy-auth-workflows" role="list">
                  {pharmacyAuthWorkflows.map(({ title, description, image }) => (
                    <li key={title}>
                      <h2>{title}</h2>
                      <p>{description}</p>
                      <img src={image} alt="" loading="lazy" />
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <>
                <p className="medigo-hero-eyebrow">CARE, CONNECTED</p>
                <h1 className="medigo-hero-heading">
                  Healthcare made
                  <br />
                  simpler for
                  <br />
                  everyone.
                </h1>
                <p className="medigo-hero-description">
                  From trusted pharmacies to your doorstep, ZIVIPLUS brings every step of care together.
                </p>
              </>
            )}
          </div>

          {application === 'ADMIN' && <div className="medigo-branding-bottom">
            <svg className="medigo-login-illustration" viewBox="0 0 520 340" fill="none" role="img" aria-label="First aid kit surrounded by healthcare symbols">
              <path d="M20 285c78-40 145-45 216-25 73 20 136 10 264-15v95H20v-55Z" fill="#E5F5E0" />
              <path d="M105 180v-36c0-15 12-27 27-27h104c15 0 27 12 27 27v36" stroke="#B1D4C1" strokeWidth="10" />
              <rect x="91" y="163" width="190" height="128" rx="20" fill="white" />
              <path d="M91 189h190" stroke="#E4F1E9" strokeWidth="9" />
              <rect x="125" y="207" width="122" height="64" rx="12" fill="#E4F3E9" />
              <path d="M186 220v38m-19-19h38" stroke="#4BA00C" strokeWidth="12" strokeLinecap="round" />
              <circle cx="365" cy="96" r="48" fill="#E5F5E0" />
              <circle cx="365" cy="96" r="25" fill="#BDE8A8" />
              <path d="m53 143 8 17 19 3-14 13 4 19-17-9-17 9 4-19-14-13 19-3 8-17Z" fill="#8CE23C" />
              <rect x="301" y="213" width="81" height="62" rx="13" fill="#8CE23C" />
              <path d="m318 242 18 17 33-36" stroke="white" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M39 291h81m184 0h77" stroke="#A7CDB7" strokeWidth="3" strokeLinecap="round" />
              <path d="M54 217c18-29 44-38 70-26v63H54c-15-10-24-23 0-37Zm318 42c14-29 39-42 69-34l12 48h-70c-13-5-20-6-11-14Z" fill="#82B99B" />
              <path d="M69 209c17 13 27 29 30 49m286-4c11-17 25-28 43-31" stroke="#D8EDE1" strokeWidth="5" strokeLinecap="round" />
              <path d="m301 111 22 39" stroke="#3FC026" strokeWidth="13" strokeLinecap="round" />
              <path d="m295 115 20 35" stroke="#C9F3B1" strokeWidth="5" strokeLinecap="round" />
              <circle cx="414" cy="166" r="7" fill="#8CE23C" />
              <circle cx="77" cy="185" r="5" fill="#8CE23C" />
              <path d="M270 290c17-16 38-17 56-2" stroke="#5CA17F" strokeWidth="4" strokeLinecap="round" />
            </svg>
          </div>}
        </section>

        <section className={authMode === 'login' && application === 'PHARMACY' ? 'medigo-form-panel pharmacy-login' : 'medigo-form-panel'} aria-label="Sign in">
          <div className="medigo-floating-card">
            <p className="medigo-card-tag">{application === 'PHARMACY' ? (authMode === 'login' ? 'Pharmacy portal' : 'PHARMACY') : 'ZIVIPLUS PORTAL'}</p>
            <h2 className="medigo-card-heading">
              {authMode === 'login' ? (application === 'PHARMACY' ? 'Welcome back' : 'Partner sign in') : authMode === 'register' ? 'Partner registration' : 'Forgot password'}
            </h2>
            <p className="medigo-card-subheading">
              {authMode === 'login'
                ? (application === 'PHARMACY' ? 'Sign in with the email registered to your pharmacy.' : 'Use your registered email to access your workspace.')
                : authMode === 'register'
                  ? 'Register your pharmacy.'
                  : 'Enter your registered email for a reset link.'}
            </p>

            {error && <div className="medigo-auth-error" role="alert">{error}</div>}
            {notice && <div className="medigo-auth-notice" role="status">{notice}</div>}

            {authMode === 'login' ? (
              <form className={'medigo-auth-form' + (application === 'PHARMACY' ? ' pharmacy-sign-in-form' : '')} onSubmit={(event) => void login(event)}>
                <div className="medigo-auth-field">
                  <label className={authLabelClass} htmlFor="partner-email">Email address</label>
                  {application === 'PHARMACY' && (
                    <svg className="login-field-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                      <rect x="3" y="5" width="18" height="14" rx="3" />
                      <path d="m4 7 8 6 8-6" strokeLinejoin="round" />
                    </svg>
                  )}
                  <input
                    name="email" id="partner-email"
                    type="email"
                    autoComplete="username"
                    required
                    placeholder="Email address"
                    disabled={busy}
                  />
                </div>

                <div className="medigo-auth-field medigo-password-field">
                  <label className={authLabelClass} htmlFor="partner-password">Password</label>
                  {application === 'PHARMACY' && <span className="login-field-icon" aria-hidden="true"><InlineIcon name="lock" size={18} /></span>}
                  <input
                    name="password" id="partner-password"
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
                  {busy ? 'Signing in…' : 'Sign in'}
                  {application === 'PHARMACY' && !busy && (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M4 12h16m-6-6 6 6-6 6" />
                    </svg>
                  )}
                </button>
              </form>
            ) : authMode === 'register' ? (
              <form className="medigo-auth-form" onSubmit={(event) => void registerPharmacy(event)}>
                <div className="medigo-auth-field">
                  <label className={authLabelClass} htmlFor="partner-organizationName">Pharmacy name</label>
                  <input name="organizationName" id="partner-organizationName" required placeholder="Pharmacy name" disabled={busy} />
                </div>
                <div className="medigo-auth-field">
                  <label className={authLabelClass} htmlFor="partner-name">Contact person</label>
                  <input name="name" id="partner-name" required placeholder="Contact person name" disabled={busy} />
                </div>
                <div className="medigo-auth-field">
                  <label className={authLabelClass} htmlFor="partner-email">Email address</label>
                  <input name="email" id="partner-email" type="email" required placeholder="Email address" disabled={busy} />
                </div>
                <div className="medigo-auth-field">
                  <label className={authLabelClass} htmlFor="partner-phone">Phone number</label>
                  <input name="phone" id="partner-phone" type="tel" required placeholder="Phone number (+91...)" disabled={busy} />
                </div>
                <div className="medigo-auth-field">
                  <label className={authLabelClass} htmlFor="partner-area">Neighborhood or area</label>
                  <input name="area" id="partner-area" required placeholder="Neighborhood / Area" disabled={busy} />
                </div>
                <div className="medigo-auth-field medigo-password-field">
                  <label className={authLabelClass} htmlFor="partner-password">Password</label>
                  <input
                    name="password" id="partner-password"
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
                  <label className={authLabelClass} htmlFor="partner-email">Email address</label>
                  <input
                    name="email" id="partner-email"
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
                  <span>New to ZIVIPLUS? </span>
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

  function dismissToast(id: string) {
    setToastQueue((queue) => queue.filter((item) => item.id !== id));
  }

  function openPharmacyNotification(notification: PharmacyNotification) {
    if (!notification.readAt) void markPharmacyNotificationRead(notification.id);
    setPharmacyNotificationsOpen(false);
    dismissToast(notification.id);
    if (notification.type === 'PRESCRIPTION_OFFER') {
      setOfferRefresh(key => key + 1);
      navigateToPage('Prescription Requests');
    } else if (notification.resourceId) {
      void openOrder(notification.resourceId, pharmacyPagePaths['Prescription Requests']);
    } else {
      navigateToPage('Prescription Requests');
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

  const offerTitle = page === 'Dashboard' ? 'Select orders' : 'Available prescriptions';
  const availablePrescriptions = (
    <section className="rx-paper rx-offers" aria-label={offerTitle}>
      <header className="rx-panel-heading">
        <h2>{offerTitle}</h2>
        {!offerError && <span className="rx-offer-count" aria-live="polite">{offers.length}</span>}
        <button type="button" aria-label="Refresh offers" title="Refresh offers" onClick={() => setOfferRefresh(key => key + 1)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="16" height="16" aria-hidden="true">
            <path d="M21.5 2v6h-6M21.34 15.57a9 9 0 1 1-.57-8.38l6.73-5.19" />
          </svg>
        </button>
      </header>
      {offerError ? <p role="alert">{offerError}</p> : offers.length === 0 ? (
        <p>No open offers in your service area.</p>
      ) : (
        <div className="rx-offer-list">
          {offers.map(offer => <article key={offer.id}>
            <div>
              <strong>{offer.publicId}</strong>
              <time dateTime={offer.createdAt}>{formatPharmacyDate(offer.createdAt)}</time>
              <p>{offer.items?.map(item => item.description.startsWith('Prescription attached')
                ? 'Prescription available after acceptance' : `${item.description} × ${item.quantity}`).join(', ')}</p>
            </div>
            <MedicinePreference order={offer} />
            <button type="button" disabled={!!claiming} onClick={() => void claimOffer(offer.id)}>
              {claiming === offer.id ? 'Accepting…' : 'Accept and review'}
            </button>
          </article>)}
        </div>
      )}
    </section>
  );

  return <div className={'dashboard-shell ' + (application === 'PHARMACY' ? `pharmacy-shell${sidebarOpen ? '' : ' pharmacy-sidebar-closed'}${sidebarCollapsed ? ' pharmacy-sidebar-collapsed' : ''}${pharmacyDarkMode ? ' pharmacy-dark' : ''}` : '')}>
    {application === 'PHARMACY' && toastQueue[0] && (
      <SwipeToast
        key={toastQueue[0].id}
        title={toastQueue[0].title}
        description={toastQueue[0].message}
        actionLabel="Open"
        onAction={() => openPharmacyNotification(toastQueue[0])}
        onClose={() => dismissToast(toastQueue[0].id)}
        background="#073638"
        fuseColor="#dcf277"
        duration={6000}
        closeButton
      />
    )}
    <aside className="sidebar">
      {application === 'PHARMACY' ? (
        <div className="pharmacy-brand-row">
          <a className="brand" onClick={() => navigateToPage('Dashboard')} style={{ cursor: 'pointer' }} title="ZIVIPLUS Pharmacy">
            <div className="pharmacy-logo-box" aria-hidden="true">
              <img className="pharmacy-logo-img" src={medigoLogo} alt="ZIVIPLUS" />
            </div>
            <div className="pharmacy-brand-info">
              <span className="pharmacy-brand-title">ZIVIPLUS</span>
              <span className="pharmacy-brand-subtitle">Pharmacy</span>
            </div>
          </a>
          <button className="pharmacy-sidebar-mode-toggle" aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}>
            <span aria-hidden="true">{sidebarCollapsed ? '→' : '←'}</span>
          </button>
        </div>
      ) : (
        <div className="pharmacy-brand-row">
          <a className="brand"><img className="brand-logo" src={medigoLogo} alt="" /><span>ZIVIPLUS<small>PHARMACY</small></span></a>
        </div>
      )}
      {application === 'ADMIN' && <p className="eyebrow">WORKSPACE</p>}
      {application === 'PHARMACY' ? (
        <nav className="pharmacy-nav-list" aria-label="Pharmacy navigation">
          <button
            type="button"
            className={`nav nav-dashboard ${page === 'Dashboard' ? 'active' : ''}`}
            aria-current={page === 'Dashboard' ? 'page' : undefined}
            aria-label="Dispensing desk"
            title="Dispensing desk"
            onClick={() => navigateToPage('Dashboard')}
          >
            <span className="pharmacy-nav-icon" aria-hidden="true">{pharmacyNavIcon('Dashboard')}</span>
            <span className="pharmacy-nav-label" data-mobile-label="Home" aria-hidden="true">Dispensing desk</span>
          </button>

          <button
            type="button"
            className={`nav nav-requests ${['Prescription Requests', 'Orders', ...pharmacyOrderSubPages].includes(page) ? 'active' : ''}`}
            aria-current={['Prescription Requests', 'Orders', ...pharmacyOrderSubPages].includes(page) ? 'page' : undefined}
            aria-label="Requests"
            title="Requests"
            onClick={() => navigateToPage('Prescription Requests')}
          >
            <span className="pharmacy-nav-icon" aria-hidden="true">{pharmacyNavIcon('Prescription Requests')}</span>
            <span className="pharmacy-nav-label" data-mobile-label="Requests" aria-hidden="true">Requests</span>
            {pharmacyReviewCount > 0 && (
              <span className="pharmacy-nav-pill amber" title={`${pharmacyReviewCount} needing review`}>
                {pharmacyReviewCount}
              </span>
            )}
          </button>

          {[
            { item: 'Financials', label: 'Financials', cls: 'nav-financials' },
            { item: 'Reports & Analytics', label: 'Reports', cls: 'nav-analytics' },
            { item: 'Settings & User Roles', label: 'Settings', cls: 'nav-settings' },
          ].map(({ item, label, cls }) => (
            <button
              type="button"
              className={`nav ${cls} ${page === item ? 'active' : ''}`}
              key={item}
              aria-current={page === item ? 'page' : undefined}
              aria-label={label}
              title={label}
              onClick={() => navigateToPage(item)}
            >
              <span className="pharmacy-nav-icon" aria-hidden="true">{pharmacyNavIcon(item)}</span>
              <span
                className="pharmacy-nav-label"
                data-mobile-label={item === 'Financials' ? 'Finance' : label}
                aria-hidden="true"
              >
                {label}
              </span>
            </button>
          ))}
        </nav>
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
              <span className="live-dot" /> {dashboardData?.pharmacy?.name || 'Pharmacy partner'}
            </span>
          </div>
        </div>
        {application === 'ADMIN' && (
          <button className="pharmacy-sign-out-btn" aria-label="Sign Out" title="Sign Out" onClick={() => void signOut()}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="16" height="16" aria-hidden="true">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
              <polyline points="16 17 21 12 16 7"/>
              <line x1="21" y1="12" x2="9" y2="12"/>
            </svg>
            <span>Sign Out</span>
          </button>
        )}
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
          <nav className="pharmacy-breadcrumb" aria-label="Breadcrumb">
            {!selected && page === 'Dashboard' ? (
              <span className="breadcrumb-current" aria-current="page">Pharmacy workspace</span>
            ) : <>
              <button type="button" className="breadcrumb-link" onClick={() => navigateToPage('Dashboard')}>Workspace</button>
              <span className="breadcrumb-separator" aria-hidden="true">›</span>
              {selected ? <>
                {orderOriginPage !== 'Dashboard' && <>
                  <button type="button" className="breadcrumb-link" onClick={() => handleBack(orderOriginPage)}>{orderOriginPage}</button>
                  <span className="breadcrumb-separator" aria-hidden="true">›</span>
                </>}
                <span className="breadcrumb-current" aria-current="page">Order {selected.publicId}</span>
              </> : pharmacyOrderSubPages.includes(page) ? <>
                <button type="button" className="breadcrumb-link" onClick={() => navigateToPage('Prescription Requests')}>Requests</button>
                <span className="breadcrumb-separator" aria-hidden="true">›</span>
                <span className="breadcrumb-current" aria-current="page">{page}</span>
              </> : <span className="breadcrumb-current" aria-current="page">{page === 'Prescription Requests' ? 'Requests' : page}</span>}
            </>}
          </nav>
        )}
        <div className="topbar-actions">
          {application === 'PHARMACY' && (
            <div className="pharmacy-mobile-identity pharmacy-header-identity">
              <span className="pharmacy-mobile-avatar pharmacy-header-avatar" aria-hidden="true">
                {(dashboardData?.pharmacy?.name || session.user.email || 'PH').slice(0, 1).toUpperCase()}
              </span>
              <span className="pharmacy-mobile-name pharmacy-header-name" title={dashboardData?.pharmacy?.name || 'Pharmacy'}>
                {dashboardData?.pharmacy?.name || 'Pharmacy'}
              </span>
            </div>
          )}
          {application === 'PHARMACY' && (
            <button
              type="button"
              className="pharmacy-theme-toggle"
              aria-label={`Switch to ${pharmacyDarkMode ? 'light' : 'dark'} mode`}
              aria-pressed={pharmacyDarkMode}
              title={`Switch to ${pharmacyDarkMode ? 'light' : 'dark'} mode`}
              onClick={togglePharmacyTheme}
            >
              {pharmacyDarkMode ? (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z" />
                </svg>
              )}
            </button>
          )}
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
                        onClick={() => openPharmacyNotification(notification)}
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
            type="button"
            aria-label="Refresh current page"
            className="pharmacy-topbar-refresh-btn"
            onClick={() => {
              setOfferRefresh(key => key + 1);
              if (application === 'PHARMACY' && page === 'Dashboard') setDeskRefreshKey(key => key + 1);
              else void loadOrders();
              if (application === 'PHARMACY') {
                void loadPharmacyDashboard();
                void loadPharmacyNotifications();
                if (page === 'Financials') {
                  setFinancialsRefreshKey((key) => key + 1);
                }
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
        {application === 'ADMIN' && page !== 'Dashboard' && <p className="eyebrow">{page.toUpperCase()}</p>}
        {application === 'ADMIN' && page !== 'Dashboard' && <h1>{selected ? 'Order ' + selected.publicId : page}</h1>}
        {!selected && application === 'ADMIN' && page === 'Dashboard' && <p className="page-subtitle">Order activity and operational priorities at a glance.</p>}
        {error && <p className="error" role="alert">{error}</p>}
        {notice && <p className="success" role="status">{notice}</p>}
        {busy && <p className="muted">Loading...</p>}
        {selected ? (
          <OrderDetails key={selected.id} application={application} order={selected} pharmacies={pharmacies} mutate={mutate} back={() => handleBack(orderOriginPage)} download={downloadPrescription} view={viewPrescription} onError={(message) => setError(message)} />
        ) : routeOrderId && orderDetailsLoading ? (
          <p className="muted">Loading order details...</p>
        ) : page === 'Not Found' ? (
          <section className="panel">
            <h2>Page not found</h2>
            <p className="muted">This Pharmacy Web route does not exist.</p>
            <button type="button" className="quiet" onClick={() => navigateToPage('Prescription Requests')}>Open Requests</button>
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
            availablePrescriptions={availablePrescriptions}
            dashboardData={dashboardData}
            refreshKey={deskRefreshKey}
            openOrder={openOrder}
            dashboardWindow={dashboardWindow}
            onWindowChange={setDashboardWindow}
            onViewAll={() => navigatePharmacyWithFilter('ALL')}
          />
        ) : ['Prescription Requests', 'Orders', 'Order List', 'Needs Review', 'Order Approval', 'Order Picked Up', 'Completed'].includes(page) ? (
          <>
            {!selected && application === 'PHARMACY' && ['Prescription Requests', 'Orders'].includes(page) && (
              <div className="rx-offers-container">{availablePrescriptions}</div>
            )}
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
          </>
        ) : page === 'Financials' ? (
          <PharmacyFinancialsPage request={request} openOrder={openOrder} refreshKey={financialsRefreshKey} />
        ) : (
          <PharmacyWorkspacePage
            page={page}
            dashboardData={dashboardData}
            accountEmail={session.user.email}
            onViewOrders={() => navigateToPage('Prescription Requests')}
            onSignOut={() => void signOut()}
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
    { label: 'Pharmacies', value: pharmacies, detail: 'In the ZIVIPLUS network', page: 'Pharmacies', action: 'Manage pharmacies' },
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

function getFilterDotColor(value: PharmacyWorkflowFilter): string {
  switch (value) {
    case 'ALL':
      return '#3FC026';
    case 'NEW_REQUESTS':
      return '#2563EB';
    case 'REVIEWING':
      return '#D97706';
    case 'VERIFICATION_REQUIRED':
      return '#F59E0B';
    case 'ESTIMATE_SENT':
      return '#7C3AED';
    case 'AWAITING_CUSTOMER_APPROVAL':
      return '#D97706';
    case 'PREPARING_MEDICINES':
      return '#0284C7';
    case 'READY_FOR_PICKUP':
      return '#4BA00C';
    case 'COMPLETED':
      return '#3FC026';
    case 'REJECTED_CANCELLED':
      return '#DC2626';
    default:
      return '#64748B';
  }
}

function getEmptyStateTitle(filter: PharmacyWorkflowFilter, hasActiveFilters: boolean): string {
  if (hasActiveFilters && filter === 'ALL') {
    return 'No matching orders';
  }
  switch (filter) {
    case 'NEW_REQUESTS':
      return 'No new requests';
    case 'REVIEWING':
      return 'No orders under review';
    case 'VERIFICATION_REQUIRED':
      return 'No prescriptions to verify';
    case 'ESTIMATE_SENT':
      return 'No estimates awaiting approval';
    case 'AWAITING_CUSTOMER_APPROVAL':
      return 'No orders awaiting customer approval';
    case 'PREPARING_MEDICINES':
      return 'No orders in preparation';
    case 'READY_FOR_PICKUP':
      return 'No packages ready for pickup';
    case 'COMPLETED':
      return 'No completed orders';
    case 'REJECTED_CANCELLED':
      return 'No rejected or cancelled requests';
    default:
      return 'No prescription requests';
  }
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
  const activeFilterMeta = useMemo(() => {
    return PHARMACY_WORKFLOW_FILTERS.find((opt) => opt.value === filters.filter) || PHARMACY_WORKFLOW_FILTERS[0];
  }, [filters.filter]);
  const [isStatusDropdownOpen, setIsStatusDropdownOpen] = useState(false);
  const statusDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (statusDropdownRef.current && !statusDropdownRef.current.contains(event.target as Node)) {
        setIsStatusDropdownOpen(false);
      }
    }
    if (isStatusDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isStatusDropdownOpen]);

  function handleStatusDropdownKeyDown(e: React.KeyboardEvent<HTMLButtonElement>) {
    if (e.key === 'Escape') {
      setIsStatusDropdownOpen(false);
    } else if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setIsStatusDropdownOpen(true);
    }
  }
  const [showManualModal, setShowManualModal] = useState(() => {
    if (typeof window !== 'undefined') {
      const h = window.location.hash.toLowerCase();
      return h === '#prescription-upload' || h === '#upload-prescription' || h === '#upload-rx';
    }
    return false;
  });
  const [manualSuccess, setManualSuccess] = useState('');
  const [manualForm, setManualForm] = useState({
    medications: '',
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
    if (!manualForm.medications.trim()) return;
    setManualSuccess('Walk-in prescription note logged. Assigned ZIVIPLUS digital orders sync here automatically.');
    setShowManualModal(false);
    setManualForm({ medications: '' });
    window.setTimeout(() => setManualSuccess(''), 5000);
  }

  return (
    <div className="pharmacy-orders-view pharmacy-prescription-requests-view">
      <header className="pharmacy-page-header">
        <div>
          <h1>Prescription requests</h1>
        </div>
        <button
          type="button"
          className="pharmacy-primary-action-btn"
          onClick={() => setShowManualModal(true)}
        >
          <span aria-hidden="true">+</span> Add prescription
        </button>
      </header>

      <DispensingStages stage={filters.filter} counts={workflowCounts} onSelect={filter => onFiltersChange({ filter, page: 1 })} />

      {manualSuccess && <div className="pharmacy-toast-success">{manualSuccess}</div>}

      <div className="pharmacy-filters-bar" role="search" aria-label="Order filters">
        <div className="pharmacy-filters-top-row">
          <div className="pharmacy-status-filter-field request-search-field">
            <label htmlFor="pharmacy-request-search">Search</label>
            <div className="pharmacy-search-input-wrap">
              <InlineIcon name="search" size={16} />
              <input
                id="pharmacy-request-search"
                type="search"
                aria-label="Search prescriptions"
                placeholder="ID or medicine"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </div>
          </div>

          <div className="pharmacy-status-filter-field" ref={statusDropdownRef}>
            <label id="pharmacy-order-status-label">Status</label>
            <button
              id="pharmacy-order-status-filter"
              type="button"
              className={`pharmacy-custom-dropdown-trigger ${isStatusDropdownOpen ? 'is-open' : ''}`}
              aria-haspopup="listbox"
              aria-expanded={isStatusDropdownOpen}
              aria-labelledby="pharmacy-order-status-label pharmacy-order-status-filter"
              onClick={() => setIsStatusDropdownOpen((prev) => !prev)}
              onKeyDown={handleStatusDropdownKeyDown}
            >
              <div className="pharmacy-custom-dropdown-selected">
                <span
                  className="pharmacy-dropdown-dot"
                  style={{ backgroundColor: getFilterDotColor(activeFilterMeta.value) }}
                  aria-hidden="true"
                />
                <span className="pharmacy-dropdown-selected-label">{activeFilterMeta.label}</span>
                <span className="pharmacy-dropdown-selected-count">
                  ({workflowCounts?.[activeFilterMeta.value] ?? 0})
                </span>
              </div>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                width="15"
                height="15"
                className={`pharmacy-dropdown-chevron ${isStatusDropdownOpen ? 'is-open' : ''}`}
                aria-hidden="true"
              >
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>

            {isStatusDropdownOpen && (
              <div
                className="pharmacy-custom-dropdown-menu"
                role="listbox"
                aria-labelledby="pharmacy-order-status-label"
              >
                <div className="pharmacy-custom-dropdown-menu-inner">
                  {PHARMACY_WORKFLOW_FILTERS.map((opt) => {
                    const isSelected = filters.filter === opt.value;
                    const count = workflowCounts?.[opt.value] ?? 0;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        className={`pharmacy-custom-dropdown-item ${isSelected ? 'is-selected' : ''}`}
                        onClick={() => {
                          onFiltersChange({ filter: opt.value, page: 1 });
                          setIsStatusDropdownOpen(false);
                        }}
                      >
                        <div className="pharmacy-custom-dropdown-item-left">
                          <span
                            className="pharmacy-dropdown-dot"
                            style={{ backgroundColor: getFilterDotColor(opt.value) }}
                            aria-hidden="true"
                          />
                          <span className="pharmacy-dropdown-item-label">{opt.label}</span>
                        </div>
                        <div className="pharmacy-custom-dropdown-item-right">
                          <span className={`pharmacy-dropdown-count ${count > 0 && !isSelected ? 'has-count' : ''}`}>
                            {count}
                          </span>
                          {isSelected && (
                            <svg
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              width="14"
                              height="14"
                              className="pharmacy-dropdown-check"
                              aria-hidden="true"
                            >
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="pharmacy-status-filter-field">
            <label htmlFor="pharmacy-request-from">From date</label>
            <input type="date" id="pharmacy-request-from" className="pharmacy-date-picker-input"
              value={filters.from} onChange={(e) => onFiltersChange({ from: e.target.value, page: 1 })} />
          </div>
          <div className="pharmacy-status-filter-field">
            <label htmlFor="pharmacy-request-to">To date</label>
            <input type="date" id="pharmacy-request-to" className="pharmacy-date-picker-input"
              value={filters.to} onChange={(e) => onFiltersChange({ to: e.target.value, page: 1 })} />
          </div>
          {(filters.from || filters.to) && (
            <button type="button" className="pharmacy-clear-dates-btn"
              onClick={() => onFiltersChange({ from: '', to: '', page: 1 })}>
              Clear Dates
            </button>
          )}
        </div>
      </div>

      <div className="pharmacy-table-card">
        <div className="pharmacy-table-header-strip">
          <div className="pharmacy-table-header-info">
            <div className="pharmacy-table-header-title-row">
              <h2 className="pharmacy-table-header-title">{activeFilterMeta.label}</h2>
              <span className="pharmacy-table-count-badge">
                {total} {total === 1 ? 'request' : 'requests'}
              </span>
            </div>
          </div>
        </div>

        {filters.filter === 'REJECTED_CANCELLED' && (
          <div className="pharmacy-filter-breakdown-bar" role="status">
            <span>Rejected and Cancelled requests are tracked separately internally and grouped in this filter.</span>
            <div className="pharmacy-filter-breakdown-pills">
              <span className="pharmacy-status-pill red">
                <span className="pharmacy-status-dot" aria-hidden="true" />
                Rejected: {workflowCounts?.breakdown?.rejected ?? 0}
              </span>
              <span className="pharmacy-status-pill slate">
                <span className="pharmacy-status-dot" aria-hidden="true" />
                Cancelled: {workflowCounts?.breakdown?.cancelled ?? 0}
              </span>
            </div>
          </div>
        )}

        <div className="pharmacy-table-responsive-wrapper">
          <table className="pharmacy-table-v2">
            <thead>
              <tr>
                <th>ORDER ID</th>
                <th>STATUS</th>
                <th>DURATION</th>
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
                    <td data-label="Order ID">
                      <div className="pharmacy-order-id-main">
                        <span className="pharmacy-order-id-hash">#</span>{order.publicId}
                      </div>
                      {order.pharmacyRouting && <MedicinePreference order={order} />}
                    </td>
                    <td data-label="Status">
                      <span className={`pharmacy-status-pill ${badge.className}`}>
                        <span className="pharmacy-status-dot" aria-hidden="true" />
                        <span>{badge.label}</span>
                      </span>
                    </td>
                    <td data-label="Duration">
                      <span className="pharmacy-duration-badge">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="12" height="12" aria-hidden="true" style={{ opacity: 0.65, flexShrink: 0 }}>
                          <circle cx="12" cy="12" r="10" />
                          <polyline points="12 6 12 12 16 14" />
                        </svg>
                        <span>{ageText}</span>
                      </span>
                    </td>
                    <td data-label="Date">
                      <span className="pharmacy-date-text">{dateText}</span>
                    </td>
                    <td data-label="Actions" style={{ textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                      <div className="pharmacy-table-actions">
                        {/* Incoming orders go directly to the quotation form. */}
                        {!isRejectedTerminal && ['NEW', 'ASSIGNED', 'NEEDS_DETAILS', 'PHARMACY_ASSIGNED', 'AWAITING_PHARMACY_QUOTATION', 'REVIEWING'].includes(order.status) && (
                          <button
                            type="button"
                            className="pharmacy-action-btn accent"
                            onClick={(e) => {
                              e.stopPropagation();
                              openOrder(order.id);
                            }}
                            title="Open the order and prepare its itemized quotation"
                          >
                            Quote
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

                        {/* 4. Preparing: ready for courier collection / broadcast */}
                        {!isRejectedTerminal && order.status === 'PREPARING' && (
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
                            aria-label="Preview prescription"
                            onClick={(e) => void handleQuickRxView(e, order)}
                            title="Quick preview attached prescription document"
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="13" height="13" aria-hidden="true">
                              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                              <circle cx="12" cy="12" r="3" />
                            </svg>
                          </button>
                        )}

                        {/* Empty fallback placeholder when no active actions remain */}
                        {!hasPrescriptionFile &&
                          !['NEW', 'ASSIGNED', 'NEEDS_DETAILS', 'PHARMACY_ASSIGNED', 'AWAITING_PHARMACY_QUOTATION', 'REVIEWING', 'PREPARING'].includes(order.status) &&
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
                <td colSpan={5} style={{ padding: '56px 24px', textAlign: 'center' }}>
                  <div className="pharmacy-empty-state-card">
                    <div className="pharmacy-empty-icon-wrap">
                      {busy ? (
                        <div className="pharmacy-spinner-icon" aria-hidden="true" />
                      ) : (
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" width="30" height="30" aria-hidden="true" style={{ color: '#4BA00C' }}>
                          <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
                          <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
                          <path d="M9 14l2 2 4-4" />
                        </svg>
                      )}
                    </div>
                    <h3 className="pharmacy-empty-state-title">
                      {busy
                        ? 'Loading prescription requests...'
                        : getEmptyStateTitle(filters.filter, Boolean(filters.query || filters.from || filters.to))}
                    </h3>
                    {!busy && (filters.filter !== 'ALL' || filters.query || filters.from || filters.to) && (
                      <div className="pharmacy-empty-state-actions">
                        <button
                          type="button"
                          className="pharmacy-empty-reset-btn"
                          onClick={() => onFiltersChange({ filter: 'ALL', query: '', from: '', to: '', page: 1 })}
                        >
                          View All Requests
                        </button>
                      </div>
                    )}
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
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
                <span className="prescription-viewer-subid">Order {rxPreview.publicId}</span>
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
              <iframe src={`${rxPreview.url}#toolbar=0`} title={`Prescription ${rxPreview.name}`} />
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
                  <label>Medications &amp; Dosage *</label>
                  <textarea
                    required
                    rows={3}
                    placeholder="e.g. Paracetamol 500 mg, Dolo 650..."
                    value={manualForm.medications}
                    onChange={(e) => setManualForm({ ...manualForm, medications: e.target.value })}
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

const deskStages = [
  { filter: 'NEW_REQUESTS', title: 'Awaiting quote', icon: 'file', tone: 'blue' },
  { filter: 'VERIFICATION_REQUIRED', title: 'Verification', icon: 'alert', tone: 'amber' },
  { filter: 'PREPARING_MEDICINES', title: 'In preparation', icon: 'package', tone: 'violet' },
  { filter: 'READY_FOR_PICKUP', title: 'Ready for pickup', icon: 'truck', tone: 'teal' },
] as const;

function DispensingStages({ stage, counts, onSelect }: {
  stage: PharmacyWorkflowFilter;
  counts?: PharmacyWorkflowCounts | null;
  onSelect: (next: PharmacyWorkflowFilter) => void;
}) {
  return (
    <div className="rx-stages" role="group" aria-label="Dispensing stages">
        {deskStages.map(item => (
          <button type="button" key={item.filter} className={'rx-stage rx-' + item.tone}
            aria-pressed={stage === item.filter} onClick={() => onSelect(stage === item.filter ? 'ALL' : item.filter)}>
            <span className="rx-icon"><InlineIcon name={item.icon} size={19} /></span>
            <span className="rx-stage-label">{item.title}</span>
            <strong>{counts?.[item.filter] ?? '—'}</strong>
          </button>
        ))}
      </div>
  );
}

function PharmacyDashboard({ availablePrescriptions, dashboardData, dashboardWindow, onWindowChange, openOrder, onViewAll, refreshKey }: {
  availablePrescriptions: ReactNode;
  dashboardData: PharmacyDashboardData | null;
  dashboardWindow: PharmacyDashboardWindow;
  onWindowChange: (win: PharmacyDashboardWindow) => void;
  openOrder: (id: string) => void;
  onViewAll: () => void;
  refreshKey: number;
}) {
  const [stage, setStage] = useState<PharmacyWorkflowFilter>('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<{data: Order[]; total: number} | null>(null);
  const [failure, setFailure] = useState('');
  const [retry, setRetry] = useState(0);
  const [activityMetric, setActivityMetric] = useState<'count' | 'completed'>('count');
  const pageSize = 3;

  useEffect(() => {
    const controller = new AbortController();
    setResult(null);
    setFailure('');
    const timer = window.setTimeout(async () => {
      const params = new URLSearchParams({page: String(page), limit: String(pageSize)});
      if (stage !== 'ALL') params.set('filter', stage);
      if (search.trim()) params.set('q', search.trim());
      try {
        const records = await request<{data: Order[]; total: number}>('/orders?' + params, {signal: controller.signal});
        if (controller.signal.aborted) return;
        const lastPage = Math.max(1, Math.ceil(records.total / pageSize));
        if (page > lastPage) setPage(lastPage);
        else setResult(records);
      } catch (error) {
        if (!controller.signal.aborted) setFailure(error instanceof Error ? error.message : 'Could not load the worklist.');
      }
    }, search.trim() ? 200 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [page, stage, search, refreshKey, retry]);

  const selectStage = (next: PharmacyWorkflowFilter) => {
    setStage(next);
    setPage(1);
  };
  const counts = dashboardData?.workflowCounts;
  const periodCounts = dashboardData?.windowCounts;
  const days = dashboardData?.dailyActivity ?? [];
  const peak = Math.max(1, ...days.map(day => day[activityMetric]));
  const daySpacing = 100 / Math.max(1, days.length - 1);
  const activityPoints = days.map((day, index) => {
    const y = 68 - day[activityMetric] / peak * 66;
    return days.length === 1 ? `0,${y} 100,${y}` : `${index * daySpacing},${y}`;
  }).join(' ');
  const medicines = dashboardData?.topMedicines ?? [];
  const stageLabel = PHARMACY_WORKFLOW_FILTERS.find(item => item.value === stage)?.label ?? 'All prescriptions';
  const lastPage = Math.max(1, Math.ceil((result?.total ?? 0) / pageSize));
  return (
    <div className="rx-desk">
      <header className="rx-desk-title">
        <h1>Dispensing desk</h1>
        <button className="rx-primary" type="button" onClick={onViewAll}>View all requests <span aria-hidden="true">&rarr;</span></button>
      </header>

      <DispensingStages stage={stage} counts={counts} onSelect={selectStage} />

      <div className="rx-desk-columns">
        <div className="rx-order-column">
          {availablePrescriptions}
          <section className="rx-paper rx-worklist" aria-labelledby="worklist-title">
            <header className="rx-panel-heading rx-worklist-heading">
              <h2 id="worklist-title">Prescription worklist</h2>
              {result && <span className="rx-offer-count">{result.total}<span className="sr-only"> {result.total === 1 ? 'request' : 'requests'}</span></span>}
            </header>
            <div className="rx-tools">
              <label className="rx-search"><InlineIcon name="search" size={16} />
                <input type="search" aria-label="Search prescription worklist" placeholder="ID or medicine" value={search}
                  onChange={event => {setSearch(event.target.value); setPage(1);}} /></label>
              <select aria-label="Worklist stage" value={stage} onChange={event => selectStage(event.target.value as PharmacyWorkflowFilter)}>
                <option value="ALL">All stages</option>
                {PHARMACY_WORKFLOW_FILTERS.filter(item => item.value !== 'ALL').map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </div>
            <div className="rx-records" aria-busy={!result && !failure}>
              {result?.data.length ? (
                <table className="rx-table"><caption className="sr-only">Pharmacy prescription worklist</caption>
                  <thead><tr><th scope="col">Prescription</th><th scope="col">Status</th><th scope="col">Received</th></tr></thead>
                  <tbody>{result.data.map(order => {
                    const badge = formatPharmacyStatusBadge(order);
                    const items = order.items ?? [];
                    return <tr key={order.id}>
                      <td><button type="button" className="rx-record-link" onClick={() => openOrder(order.id)} aria-label={`Open order ${order.publicId}`}>
                        {order.publicId} <span aria-hidden="true">&rsaquo;</span>
                      </button>
                        <small>{items[0]?.description || (order.files?.length ? 'Uploaded prescription' : 'Prescription request')}{items.length > 1 ? ' +' + (items.length - 1) : ''}</small>
                        {order.pharmacyRouting && <MedicinePreference order={order} />}</td>
                      <td><span className={'pharmacy-status-pill ' + badge.className}><span className="pharmacy-status-dot" aria-hidden="true" />{badge.label}</span></td>
                      <td><time dateTime={order.createdAt}>{formatPharmacyDate(order.createdAt)}</time></td>
                    </tr>;
                  })}</tbody>
                </table>
              ) : <div className="rx-empty" role="status">
                <span className="rx-empty-icon"><InlineIcon name="file" size={24} /></span>
                <strong>{failure ? 'Worklist unavailable' : !result ? 'Loading prescriptions…' : search.trim() ? 'No matching prescriptions' : 'No prescriptions in this queue'}</strong>
                {failure ? <><p>{failure}</p><button onClick={() => setRetry(value => value + 1)}>Retry</button></> :
                  result && (stage !== 'ALL' || search) && <button onClick={() => {selectStage('ALL'); setSearch('');}}>Clear filters</button>}
              </div>}
            </div>
            <footer className="rx-list-footer">
              <span>{result?.total ? `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, result.total)} of ${result.total}` : stageLabel}</span>
              <div>
                <button type="button" aria-label="Previous worklist page" disabled={!result || page <= 1} onClick={() => setPage(page - 1)}>&larr;</button>
                <button type="button" aria-label="Next worklist page" disabled={!result || page >= lastPage} onClick={() => setPage(page + 1)}>&rarr;</button>
              </div>
            </footer>
          </section>
        </div>

        <aside className="rx-insights" aria-label="Pharmacy activity">
          <section className="rx-paper rx-report">
            <header><h2>Performance</h2><select aria-label="Reporting period" value={dashboardWindow}
              onChange={event => onWindowChange(event.target.value as PharmacyDashboardWindow)}>
              {DASHBOARD_WINDOW_OPTIONS.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select></header>
            <div className="rx-report-total"><strong>{periodCounts?.ALL ?? '—'}</strong><span>Total orders</span></div>
            <dl><div><dt>Delivered</dt><dd>{periodCounts?.COMPLETED ?? '—'}</dd></div>
              <div><dt>Awaiting estimate</dt><dd>{periodCounts ? periodCounts.NEW_REQUESTS + periodCounts.REVIEWING + periodCounts.VERIFICATION_REQUIRED : '—'}</dd></div>
              <div><dt>Fulfillment</dt><dd>{dashboardData ? dashboardData.fulfillmentRate + '%' : '—'}</dd></div></dl>
            <div className="rx-activity-heading"><h3>Order activity</h3>
              <select aria-label="Order activity metric" value={activityMetric} onChange={e => setActivityMetric(e.target.value as 'count' | 'completed')}>
                <option value="count">All orders</option><option value="completed">Completed</option></select></div>
            {days.length ? <><svg className="rx-activity-line" viewBox="0 0 100 70" preserveAspectRatio="none" role="img"
              aria-label={days.map(d => d.label + ': ' + d[activityMetric]).join(', ')}>
              <path className="rx-chart-grid" d="M0 2H100M0 35H100M0 68H100" vectorEffect="non-scaling-stroke" />
              <polygon className="rx-chart-fill" points={`0,68 ${activityPoints} 100,68`} />
              <polyline points={activityPoints} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              {days.map((day, index) => {
                const start = Math.max(0, (index - 0.5) * daySpacing);
                const end = Math.min(100, (index + 0.5) * daySpacing);
                return <rect key={day.date} x={start} y="0" width={days.length === 1 ? 100 : end - start} height="70" fill="transparent">
                  <title>{day.label + ': ' + day[activityMetric]}</title>
                </rect>;
              })}
            </svg><div className="rx-chart-range"><span>{days[0].label}</span>{days.length > 1 && <span>{days[days.length - 1].label}</span>}</div></> :
              <p className="rx-chart-empty">No activity recorded for this period.</p>}
          </section>
          <section className="rx-paper rx-demand"><header className="rx-panel-heading"><h2>Medicine demand</h2></header>
            {medicines.length ? <ol role="list">{medicines.slice(0, 5).map(item => <li key={item.name}>
              <span>{item.name}</span><strong>{item.units} <small>units</small></strong>
            </li>)}</ol> : <p>No medicine demand for this period.</p>}
          </section>
        </aside>
      </div>
    </div>
  );
}

function PharmacyFinancialsPage({
  request,
  openOrder,
  refreshKey,
}: {
  request: <T>(path: string, options?: RequestInit) => Promise<T>;
  openOrder: (id: string) => void;
  refreshKey: number;
}) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'history' | 'orders' | 'billed'>('orders');
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [billModal, setBillModal] = useState<{ mode: 'preview' | 'view'; bill?: any } | null>(null);
  const [billSubmitting, setBillSubmitting] = useState(false);
  const [filters, setFilters] = useState({
    status: 'ALL',
    method: 'ALL',
    from: '',
    to: '',
    search: '',
  });

  async function loadFinancials(current = filters) {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (current.status !== 'ALL') params.set('status', current.status);
      if (current.method !== 'ALL') params.set('method', current.method);
      if (current.from) params.set('from', current.from);
      if (current.to) params.set('to', current.to);
      if (current.search.trim()) params.set('search', current.search.trim());
      const query = params.toString();
      const res = await request<any>(`/pharmacy/financials${query ? `?${query}` : ''}`);
      setData(res);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load pharmacy financials');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadFinancials(filters);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [filters, refreshKey]);

  const summary = data?.summary || {
    totalOrders: 0,
    totalAmount: 0,
    settledAmount: 0,
    dueAmount: 0,
    pendingAmount: 0,
    settledCount: 0,
    dueCount: 0,
    pendingCount: 0,
    currentBalanceDue: 0,
  };
  const historyList = data?.settlementHistory || [];
  const ordersList = data?.orders || [];
  const billsList = data?.bills || [];
  const pendingOrdersList = ordersList.filter((order: any) =>
    !order.pharmacyBillId
    && order.pharmacySettlementStatus !== 'SETTLED'
    && order.status === 'DELIVERED'
    && ['PAID', 'COD_PENDING'].includes(order.paymentStatus || '')
    && Number(order.pharmacySettlementAmount ?? order.partnerPrice ?? 0) > 0
  );
  const selectedOrders = pendingOrdersList.filter((order: any) => selectedOrderIds.includes(order.id));
  const outstandingBills = billsList.filter((bill: any) => bill.status !== 'SETTLED');
  const settledBills = billsList.filter((bill: any) => bill.status === 'SETTLED');
  const pharmacyHistoryList = [
    ...historyList,
    ...settledBills.map((bill: any) => ({
      id: `bill:${bill.id}`,
      kind: 'PHARMACY_BILL',
      amount: bill.totalAmount,
      method: bill.method,
      reference: bill.reference,
      notes: bill.notes,
      createdAt: bill.settledAt || bill.createdAt,
      bill,
    })),
  ].sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const activeReminder = data?.activeReminder;
  const formatInr = (val: unknown) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(val) || 0);
  const hasFilters = filters.status !== 'ALL' || filters.method !== 'ALL' || Boolean(filters.from || filters.to || filters.search);
  const recordCount = activeTab === 'orders' ? pendingOrdersList.length : activeTab === 'history' ? pharmacyHistoryList.length : outstandingBills.length;
  const recordUnit = { orders: 'eligible order', history: 'settlement', billed: 'unpaid bill' }[activeTab];
  const recordTitle = activeTab === 'orders' ? 'Pending payments' : activeTab === 'history' ? 'Settlement history' : 'Unpaid bills';
  const recordDescription = activeTab === 'orders'
    ? 'Select eligible orders to create a settlement bill.'
    : activeTab === 'history' ? 'Review payments recorded by Ziviplus and the remaining balance.' : 'Track bills sent to Ziviplus for settlement.';
  const emptyState = <div className="finance-empty" role="status">
    <InlineIcon name="file" size={26} />
    <strong>{loading ? 'Loading records…' : hasFilters ? 'No matching records' : activeTab === 'orders' ? 'No billable orders yet' : activeTab === 'history' ? 'No settlements recorded' : 'No unpaid bills'}</strong>
    <p>{loading ? 'Fetching your latest settlement details.' : hasFilters ? 'Try a different search or clear the filters.' : activeTab === 'orders' ? 'Delivered, paid orders appear here when they are ready to bill.' : activeTab === 'history' ? 'Payments recorded by Ziviplus will appear here.' : 'Create a bill from pending payments to request settlement.'}</p>
  </div>;

  function openBill(bill: any) {
    setBillModal({ mode: 'view', bill });
  }

  async function createBill() {
    if (!selectedOrders.length || billSubmitting) return;
    setBillSubmitting(true);
    setError('');
    try {
      const bill = await request<any>('/pharmacy/bills', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ orderIds: selectedOrders.map((order: any) => order.id) }),
      });
      setSelectedOrderIds([]);
      setActiveTab('billed');
      await loadFinancials(filters);
      setBillModal({ mode: 'view', bill });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create bill');
    } finally {
      setBillSubmitting(false);
    }
  }

  return (
    <div className="pharmacy-orders-view pharmacy-financials-view finance-workspace">
      <header className="pharmacy-page-header">
        <div>
          <h1>Settlements &amp; billing</h1>
          <p className="finance-page-description">Review your balances, track payments, and manage settlement bills.</p>
        </div>
      </header>

      {error && <div className="error" role="alert">{error}</div>}

      {activeReminder && (
        <div
          className="pharmacy-financial-reminder"
          role="status"
          style={{
            padding: '12px 16px',
            borderRadius: 10,
            background: '#FFFBEB',
            border: '1px solid #FDE68A',
            color: '#92400E',
          }}
        >
          <strong>Balance Payment Reminder from ZIVIPLUS Admin:</strong> Remaining balance{' '}
          <strong>{formatInr(activeReminder.balanceRemaining)}</strong> scheduled for{' '}
          <strong>{new Date(activeReminder.balanceReminderAt).toLocaleDateString()}</strong>
          {activeReminder.balanceReminderNote ? ` — ${activeReminder.balanceReminderNote}` : ''}
        </div>
      )}

      <section className="finance-overview" aria-label="Settlement overview">
        <article className="pharmacy-mobile-outstanding-card">
          <span>Outstanding Balance</span>
          <strong>{formatInr(summary.currentBalanceDue)}</strong>
          <small>{summary.dueCount} {Number(summary.dueCount) === 1 ? 'order' : 'orders'} awaiting settlement</small>
        </article>

        <div className="pharmacy-analytics-kpis rx-finance-totals">
          <article className="pharmacy-analytics-kpi-card finance-metric">
            <span className="pharmacy-analytics-kpi-eyebrow">Order value</span>
            <div className="pharmacy-analytics-kpi-val">{formatInr(summary.totalAmount)}</div>
            <small>{summary.totalOrders} {Number(summary.totalOrders) === 1 ? 'order' : 'orders'}</small>
          </article>
          <article className="pharmacy-analytics-kpi-card finance-metric is-settled">
            <span className="pharmacy-analytics-kpi-eyebrow">Settled</span>
            <div className="pharmacy-analytics-kpi-val">{formatInr(summary.settledAmount)}</div>
            <small>{summary.settledCount} settled {Number(summary.settledCount) === 1 ? 'order' : 'orders'}</small>
          </article>
          <article className="pharmacy-analytics-kpi-card finance-metric">
            <span className="pharmacy-analytics-kpi-eyebrow">Due for settlement</span>
            <div className="pharmacy-analytics-kpi-val">
              {formatInr(summary.dueAmount)}
            </div>
            <small>{summary.dueCount} delivered &amp; payable</small>
          </article>
          <article className="pharmacy-analytics-kpi-card finance-metric">
            <span className="pharmacy-analytics-kpi-eyebrow">All unsettled</span>
            <div className="pharmacy-analytics-kpi-val">{formatInr(summary.pendingAmount)}</div>
            <small>{summary.pendingCount} unsettled {Number(summary.pendingCount) === 1 ? 'order' : 'orders'}</small>
          </article>
        </div>
      </section>

      <section className="finance-records" aria-label="Settlement records">
        <nav className="pharmacy-quick-filters finance-tabs" aria-label="Financial records">
          <button
            type="button"
            className={`pharmacy-quick-filter-pill ${activeTab === 'orders' ? 'active' : ''}`}
            aria-pressed={activeTab === 'orders'}
            aria-label={`Pending payments, ${pendingOrdersList.length}`}
            onClick={() => setActiveTab('orders')}
          >
            <span data-mobile-label="Pending" aria-hidden="true">Pending payments</span>
            <span className="pharmacy-quick-filter-count" aria-hidden="true">{pendingOrdersList.length}</span>
          </button>
          <button
            type="button"
            className={`pharmacy-quick-filter-pill ${activeTab === 'history' ? 'active' : ''}`}
            aria-pressed={activeTab === 'history'}
            aria-label={`Settlement history, ${pharmacyHistoryList.length}`}
            onClick={() => { setActiveTab('history'); setSelectedOrderIds([]); }}
          >
            <span data-mobile-label="Settlements" aria-hidden="true">Settlement history</span>
            <span className="pharmacy-quick-filter-count" aria-hidden="true">{pharmacyHistoryList.length}</span>
          </button>
          <button
            type="button"
            className={`pharmacy-quick-filter-pill ${activeTab === 'billed' ? 'active' : ''}`}
            aria-pressed={activeTab === 'billed'}
            aria-label={`Bills, ${outstandingBills.length}`}
            onClick={() => { setActiveTab('billed'); setSelectedOrderIds([]); }}
          >
            <span data-mobile-label="Bills" aria-hidden="true">Bills</span>
            <span className="pharmacy-quick-filter-count" aria-hidden="true">{outstandingBills.length}</span>
          </button>
        </nav>

        <div className="pharmacy-filters-bar" role="search" aria-label="Financial filters">
          {hasFilters && <div className="finance-filter-heading">
            <span>Filters applied</span>
            <button type="button" className="finance-reset-filters" onClick={() => setFilters({ status: 'ALL', method: 'ALL', from: '', to: '', search: '' })}>Clear filters</button>
          </div>}
          <div className="pharmacy-filters-top-row">
            <div className="pharmacy-status-filter-field financial-search-field">
              <label htmlFor="pharmacy-fin-search">Search</label>
              <div className="pharmacy-search-input-wrap">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="16" height="16" aria-hidden="true">
                  <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <input
                  type="search"
                  id="pharmacy-fin-search"
                  placeholder="Order ID, reference or notes"
                  value={filters.search}
                  onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
                />
              </div>
            </div>
            <div className="pharmacy-status-filter-field">
              <label htmlFor="pharmacy-fin-status">Status</label>
              <select
                id="pharmacy-fin-status"
                className="pharmacy-status-filter-select"
                value={filters.status}
                onChange={(e) => setFilters((prev) => ({ ...prev, status: e.target.value }))}
              >
                <option value="ALL">All</option>
                <option value="DUE">Due (Ready)</option>
                <option value="PENDING">Pending (All Unsettled)</option>
                <option value="SETTLED">Settled</option>
              </select>
            </div>
            <div className="pharmacy-status-filter-field">
              <label htmlFor="pharmacy-fin-method">Method</label>
              <select
                id="pharmacy-fin-method"
                className="pharmacy-status-filter-select"
                value={filters.method}
                onChange={(e) => setFilters((prev) => ({ ...prev, method: e.target.value }))}
              >
                <option value="ALL">All methods</option>
                <option value="BANK_TRANSFER">Bank transfer</option>
                <option value="CASH">Cash</option>
              </select>
            </div>
            <div className="pharmacy-status-filter-field">
              <label htmlFor="pharmacy-fin-from">From date</label>
              <input
                type="date"
                className="pharmacy-date-picker-input"
                id="pharmacy-fin-from"
                value={filters.from}
                onChange={(e) => setFilters((prev) => ({ ...prev, from: e.target.value }))}
              />
            </div>
            <div className="pharmacy-status-filter-field">
              <label htmlFor="pharmacy-fin-to">To date</label>
              <input
                type="date"
                className="pharmacy-date-picker-input"
                id="pharmacy-fin-to"
                value={filters.to}
                onChange={(e) => setFilters((prev) => ({ ...prev, to: e.target.value }))}
              />
            </div>

          </div>
        </div>

        <div className="pharmacy-table-card" aria-busy={loading}>
          <div className="pharmacy-bill-toolbar finance-records-heading">
            <div>
              <h2>{recordTitle}</h2>
              <span>{recordDescription}</span>
            </div>
            {activeTab === 'orders' && <button type="button" className="pharmacy-btn-primary" disabled={!selectedOrders.length || billSubmitting} onClick={() => setBillModal({ mode: 'preview' })}>
              Create bill{selectedOrders.length ? ` · ${selectedOrders.length} selected` : ''}
            </button>}
          </div>
          <div className="finance-desktop-table">
            {activeTab === 'history' ? (
              <table className="pharmacy-table-v2 finance-history-table" aria-label="Settlement history">
                <thead>
                  <tr>
                    <th>TYPE / ORDER</th>
                    <th>AMOUNT PAID</th>
                    <th>BALANCE AFTER</th>
                    <th>METHOD</th>
                    <th>REFERENCE</th>
                    <th>REMINDER</th>
                    <th>RECORDED</th>
                    <th>NOTES</th>
                  </tr>
                </thead>
                <tbody>
                  {pharmacyHistoryList.length > 0 ? (
                    pharmacyHistoryList.map((rec: any) => (
                      <tr key={rec.id}>
                        <td>
                          {rec.bill ? (
                            <button type="button" className="text-button" onClick={() => openBill(rec.bill)}>
                              {rec.bill.billNumber}
                            </button>
                          ) : rec.order ? (
                            <button type="button" className="text-button" onClick={() => openOrder(rec.order.id)}>
                              {rec.order.publicId}
                            </button>
                          ) : (
                            <>
                              <div className="pharmacy-order-id-main">Admin Settlement</div>
                              <div className="pharmacy-patient-name">Due snapshot: {formatInr(rec.totalDueSnapshot || 0)}</div>
                            </>
                          )}
                        </td>
                        <td><strong className="finance-paid-amount">{formatInr(rec.amount)}</strong></td>
                        <td>{rec.balanceRemaining != null ? formatInr(rec.balanceRemaining) : '—'}</td>
                        <td>{rec.method === 'CASH' ? 'Cash' : 'Bank transfer'}</td>
                        <td>{rec.reference || '—'}</td>
                        <td>
                          {rec.balanceReminderAt ? (
                            <div>
                              <div>{new Date(rec.balanceReminderAt).toLocaleDateString()}</div>
                              {rec.balanceReminderNote && <small style={{ color: '#64748B' }}>{rec.balanceReminderNote}</small>}
                            </div>
                          ) : '—'}
                        </td>
                        <td>{new Date(rec.createdAt).toLocaleString()}</td>
                        <td>{rec.notes || '—'}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={8} className="finance-empty-cell">{emptyState}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            ) : activeTab === 'billed' ? (
              <table className="pharmacy-table-v2 finance-bills-table" aria-label="Unpaid bills">
                <thead><tr><th>BILL</th><th>ORDERS</th><th>TOTAL AMOUNT</th><th>STATUS</th><th>CREATED</th><th>ACTION</th></tr></thead>
                <tbody>
                  {outstandingBills.length ? outstandingBills.map((bill: any) => (
                    <tr key={bill.id}>
                      <td><strong>{bill.billNumber}</strong></td>
                      <td>{bill.orders.length} {bill.orders.length === 1 ? 'order' : 'orders'}</td>
                      <td><strong>{formatInr(bill.totalAmount)}</strong></td>
                      <td><span className="pharmacy-status-pill amber">Awaiting admin</span></td>
                      <td>{formatPharmacyDate(bill.createdAt)}</td>
                      <td><button type="button" className="pharmacy-btn-secondary" onClick={() => openBill(bill)}>Open bill</button></td>
                    </tr>
                  )) : <tr><td colSpan={6} className="finance-empty-cell">{emptyState}</td></tr>}
                </tbody>
              </table>
            ) : (
              <table className="pharmacy-table-v2 finance-payments-table" aria-label="Pending payments">
                <thead>
                  <tr>
                    <th><input type="checkbox" aria-label="Select all billable orders" checked={pendingOrdersList.length > 0 && selectedOrders.length === pendingOrdersList.length} onChange={(event) => setSelectedOrderIds(event.target.checked ? pendingOrdersList.map((order: any) => order.id) : [])} /></th>
                    <th>ORDER ID</th>
                    <th>ORDER STATUS</th>
                    <th>PAYMENT</th>
                    <th>PHARMACY AMOUNT</th>
                    <th>SETTLEMENT</th>
                    <th>DATE</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingOrdersList.length > 0 ? (
                    pendingOrdersList.map((ord: any) => {
                      const amount = Number(ord.pharmacySettlementAmount ?? ord.partnerPrice ?? 0);
                      return (
                        <tr key={ord.id} onClick={() => openOrder(ord.id)} style={{ cursor: 'pointer' }}>
                          <td onClick={(event) => event.stopPropagation()}><input type="checkbox" aria-label={`Select order ${ord.publicId}`} checked={selectedOrderIds.includes(ord.id)} onChange={(event) => setSelectedOrderIds((current) => event.target.checked ? [...new Set([...current, ord.id])] : current.filter((id) => id !== ord.id))} /></td>
                          <td>
                            <button type="button" className="finance-order-link" onClick={(event) => { event.stopPropagation(); openOrder(ord.id); }}>{ord.publicId}</button>
                          </td>
                          <td>{formatOrderStatus(ord.status)}</td>
                          <td>{ord.paymentStatus || 'PENDING'}</td>
                          <td><strong>{formatInr(amount)}</strong></td>
                          <td>
                            <span className="pharmacy-status-pill amber">Pending</span>
                          </td>
                          <td>{formatPharmacyDate(ord.createdAt)}</td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={7} className="finance-empty-cell">{emptyState}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>
          <div className="pharmacy-financials-mobile-records">
            {activeTab === 'history' ? (
              pharmacyHistoryList.length ? pharmacyHistoryList.map((record: any) => (
                <article className="pharmacy-financial-record" key={record.id}>
                  <header className="pharmacy-financial-record-heading">
                    <div>
                      {record.bill ? (
                        <button type="button" className="pharmacy-financial-record-link" onClick={() => openBill(record.bill)}>
                          {record.bill.billNumber}
                        </button>
                      ) : record.order ? (
                        <button type="button" className="pharmacy-financial-record-link" onClick={() => openOrder(record.order.id)}>
                          {record.order.publicId}
                        </button>
                      ) : <strong>Admin settlement</strong>}
                      <small>{formatPharmacyDate(record.createdAt)}</small>
                    </div>
                    <span className="pharmacy-financial-status settled">Settled</span>
                  </header>
                  <div className="pharmacy-financial-record-details">
                    <div><small>Amount paid</small><strong>{formatInr(record.amount)}</strong></div>
                    <div><small>Method</small><strong>{record.method === 'CASH' ? 'Cash' : 'Bank transfer'}</strong></div>
                    {record.balanceRemaining != null && <div><small>Balance after</small><strong>{formatInr(record.balanceRemaining)}</strong></div>}
                    {record.reference && <div><small>Reference</small><strong>{record.reference}</strong></div>}
                  </div>
                  {record.balanceReminderAt && (
                    <p className="pharmacy-financial-record-note">
                      Reminder: {new Date(record.balanceReminderAt).toLocaleDateString()}
                      {record.balanceReminderNote ? ` · ${record.balanceReminderNote}` : ''}
                    </p>
                  )}
                  {record.notes && <p className="pharmacy-financial-record-note">{record.notes}</p>}
                </article>
              )) : emptyState
            ) : activeTab === 'billed' ? (
              outstandingBills.length ? outstandingBills.map((bill: any) => (
                <article className="pharmacy-financial-record" key={bill.id}>
                  <header className="pharmacy-financial-record-heading">
                    <div><strong>{bill.billNumber}</strong><small>{bill.orders.length} {bill.orders.length === 1 ? 'order' : 'orders'} · {formatPharmacyDate(bill.createdAt)}</small></div>
                    <span className="pharmacy-financial-status pending">Pending</span>
                  </header>
                  <div className="pharmacy-financial-record-details">
                    <div><small>Total amount</small><strong>{formatInr(bill.totalAmount)}</strong></div>
                    <div><small>Payment</small><strong>Awaiting admin</strong></div>
                  </div>
                  <button type="button" className="pharmacy-financial-record-action" onClick={() => openBill(bill)}>View bill</button>
                </article>
              )) : emptyState
            ) : (
              pendingOrdersList.length ? pendingOrdersList.map((order: any) => (
                <article className="pharmacy-financial-record" key={order.id}>
                  <header className="pharmacy-financial-record-heading">
                    <div>
                      <button type="button" className="pharmacy-financial-record-link" onClick={() => openOrder(order.id)}>
                        {order.publicId}
                      </button>
                      <small>{formatPharmacyDate(order.createdAt)}</small>
                    </div>
                    <span className="pharmacy-financial-status pending">Pending</span>
                  </header>
                  <div className="pharmacy-financial-record-details">
                    <div>
                      <small>Pharmacy amount</small>
                      <strong>{formatInr(order.pharmacySettlementAmount ?? order.partnerPrice ?? 0)}</strong>
                    </div>
                    <div>
                      <small>Customer payment</small>
                      <strong>{order.paymentStatus || 'PENDING'}</strong>
                    </div>
                    <div><small>Order status</small><strong>{formatOrderStatus(order.status)}</strong></div>
                  </div>
                  <label className="pharmacy-financial-select-order">
                    <input
                      type="checkbox"
                      checked={selectedOrderIds.includes(order.id)}
                      onChange={(event) => setSelectedOrderIds((current) => event.target.checked
                        ? [...new Set([...current, order.id])]
                        : current.filter((id) => id !== order.id))}
                    />
                    <span>Select for bill</span>
                  </label>
                </article>
              )) : emptyState
            )}
          </div>
        </div>

        <footer className="finance-results-footer" aria-live="polite">
          <span>{loading ? 'Updating records…' : `${recordCount} ${recordUnit}${recordCount === 1 ? '' : 's'}`}</span>
          <span>{hasFilters ? 'Filtered results' : 'All records'}</span>
        </footer>
      </section>

      {billModal && (() => {
        const isPreview = billModal.mode === 'preview';
        const bill = billModal.bill;
        const billOrders = isPreview ? selectedOrders : bill?.orders || [];
        const billAmount = isPreview
          ? selectedOrders.reduce((sum: number, order: any) => sum + Number(order.pharmacySettlementAmount ?? order.partnerPrice ?? 0), 0)
          : Number(bill?.totalAmount || 0);
        return (
          <div className="pharmacy-bill-modal-backdrop" onMouseDown={(event) => {
            if (event.target === event.currentTarget && !billSubmitting) setBillModal(null);
          }}>
            <section className="pharmacy-bill-modal" role="dialog" aria-modal="true" aria-labelledby="pharmacy-bill-title">
              <header className="pharmacy-bill-modal-heading">
                <div>
                  <p>{isPreview ? 'BILL PREVIEW' : 'PHARMACY BILL'}</p>
                  <h2 id="pharmacy-bill-title">{isPreview ? 'Review selected orders' : bill?.billNumber}</h2>
                  <span>{isPreview ? 'Review the order details and total before sending this bill to Admin.' : `Created ${formatPharmacyDate(bill?.createdAt)} · ${bill?.status === 'SETTLED' ? 'Paid by Admin' : 'Awaiting Admin settlement'}`}</span>
                </div>
                <button type="button" className="pharmacy-btn-secondary" disabled={billSubmitting} onClick={() => setBillModal(null)}>Close</button>
              </header>
              <div className="pharmacy-bill-modal-table-wrap">
                <table className="pharmacy-table-v2">
                  <thead><tr><th>ORDER</th><th>MEDICINES</th><th>ORDER STATUS</th><th>AMOUNT</th></tr></thead>
                  <tbody>
                    {billOrders.map((order: any) => (
                      <tr key={order.id}>
                        <td><strong>{order.publicId}</strong><small>{formatPharmacyDate(order.createdAt)}</small></td>
                        <td>{order.items?.length ? order.items.map((item: any) => `${item.description} × ${item.quantity}`).join(', ') : 'Order details'}</td>
                        <td>{formatOrderStatus(order.status)}<small>{order.paymentStatus || 'PAID'}</small></td>
                        <td><strong>{formatInr(order.pharmacySettlementAmount ?? order.partnerPrice ?? 0)}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <footer className="pharmacy-bill-modal-footer">
                <div><span>{billOrders.length} {billOrders.length === 1 ? 'order' : 'orders'}</span><strong>Total {formatInr(billAmount)}</strong></div>
                {isPreview ? (
                  <button type="button" className="pharmacy-btn-primary" disabled={!selectedOrders.length || billSubmitting} onClick={() => void createBill()}>
                    {billSubmitting ? 'Sending bill…' : 'Create and send bill'}
                  </button>
                ) : (
                  <span className={`pharmacy-status-pill ${bill?.status === 'SETTLED' ? 'green' : 'amber'}`}>
                    {bill?.status === 'SETTLED' ? 'Settled' : 'Sent to Admin'}
                  </span>
                )}
              </footer>
            </section>
          </div>
        );
      })()}
    </div>
  );
}

function PharmacyWorkspacePage({
  page,
  dashboardData,
  accountEmail,
  onViewOrders,
  onSignOut,
}: {
  page: string;
  dashboardData: PharmacyDashboardData | null;
  accountEmail: string;
  onViewOrders: () => void;
  onSignOut: () => void;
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
      const header = ['Order ID', 'Workflow Status', 'Payment Status', 'Final Total (INR)', 'Pharmacy Settlement (INR)', 'Created At'];
      const rows = (result.data || []).map((order) => [
        escapeCsvCell(order.publicId),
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
      link.download = 'ziviplus-pharmacy-audit-report.csv';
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
            <h1>Pharmacy reports</h1>
          </div>
        </header>

        {downloadError && <div className="error">{downloadError}</div>}
        {downloadNotice && <div className="pharmacy-toast-success">{downloadNotice}</div>}

        <div className="pharmacy-analytics-kpis">
          <article className="pharmacy-analytics-kpi-card">
            <span className="pharmacy-analytics-kpi-eyebrow">AVERAGE PRICING TURNAROUND</span>
            <div className="pharmacy-analytics-kpi-val">{turnaroundText}</div>
            <div className="pharmacy-analytics-kpi-delta">
              <span>{analytics?.quotedOrdersCount ?? 0} quoted orders</span>
            </div>
          </article>

          <article className="pharmacy-analytics-kpi-card">
            <span className="pharmacy-analytics-kpi-eyebrow">CUSTOMER APPROVAL RATE</span>
            <div className="pharmacy-analytics-kpi-val">{approvalText}</div>
            <div className="pharmacy-analytics-kpi-delta">
              <span>{analytics?.decidedOrdersCount ?? 0} estimates</span>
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
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" width="28" height="28">
              <circle cx="12" cy="12" r="10"/>
              <path d="M12 2a10 10 0 0 1 10 10h-10z"/>
            </svg>
          </div>
          <h2>Order audit</h2>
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
            <span>Download CSV</span>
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
            <h1>Settings</h1>
          </div>
        </header>

        {saveSuccess && <div className="pharmacy-toast-success">{saveSuccess}</div>}

        <section className="pharmacy-settings-card">
          <h2>Branch details</h2>
          <dl className="branch-details">
            <div><dt>Pharmacy name</dt><dd>{pharmacyInfo?.name || 'Loading branch details...'}</dd></div>
            <div><dt>Drug license number</dt><dd>{pharmacyInfo?.licenseRef || '—'}</dd></div>
            <div>
              <dt>Location and hours</dt>
              <dd>{[
                [pharmacyInfo?.area, pharmacyInfo?.city].filter(Boolean).join(', '),
                pharmacyInfo?.openingTime && pharmacyInfo?.closingTime ? pharmacyInfo.openingTime + ' – ' + pharmacyInfo.closingTime : '',
              ].filter(Boolean).join(' · ') || '—'}</dd>
            </div>
            <div><dt>Pharmacist in charge</dt><dd>{pharmacyInfo?.pharmacistName || accountEmail}</dd></div>
          </dl>
        </section>
        <section className="pharmacy-settings-card">
          <h2>Notification preferences</h2>
          <form onSubmit={handleSaveSettings}>
            <div className="pharmacy-settings-toggle-row">
              <div className="pharmacy-toggle-text">
                <strong>SMS notifications</strong>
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
        <section className="pharmacy-settings-card pharmacy-account-card">
          <h2>Account</h2>
          <button type="button" className="pharmacy-settings-signout" onClick={onSignOut}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18" aria-hidden="true">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
              <polyline points="16 17 21 12 16 7"/>
              <line x1="21" y1="12" x2="9" y2="12"/>
            </svg>
            Sign Out
          </button>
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

function PharmacyEstimateForm({ acceptsAlternatives, orderId, requestedItems, hasPrescription, mutate, onError, workflow, requestedItemsPanel, prescription, previousEstimate }: {
  acceptsAlternatives?: boolean;
  orderId: string;
  requestedItems: Array<{ description: string; quantity: number }>;
  hasPrescription: boolean;
  mutate: (path: string, body: unknown, message: string) => Promise<void>;
  onError: (message: string) => void;
  workflow: ReactNode;
  requestedItemsPanel: ReactNode;
  prescription: ReactNode;
  previousEstimate: ReactNode;
}) {
  const formId = `pharmacy-quotation-${orderId}`;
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
  const [activeSearchRowId, setActiveSearchRowId] = useState<string | null>(null);
  const [medicineSearchResults, setMedicineSearchResults] = useState<MedicineSearchResult[]>([]);
  const [isSearchingMedicines, setIsSearchingMedicines] = useState(false);
  const [medicineSearchError, setMedicineSearchError] = useState<string | null>(null);
  const [medicineDropdownPosition, setMedicineDropdownPosition] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
  } | null>(null);
  const medicineInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const [alternativeRows, setAlternativeRows] = useState<string[]>([]);
  const [stockNotes, setStockNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [localSuccess, setLocalSuccess] = useState<string | null>(null);
  const activeSearchQuery = medicineRows.find((row) => row.id === activeSearchRowId)?.name.trim() || '';

  useLayoutEffect(() => {
    if (!activeSearchRowId) {
      setMedicineDropdownPosition(null);
      return;
    }

    const updatePosition = () => {
      const input = medicineInputRefs.current[activeSearchRowId];
      if (!input) return;
      const rect = input.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom - 12;
      const spaceAbove = rect.top - 12;
      const opensAbove = spaceBelow < 180 && spaceAbove > spaceBelow;
      const availableSpace = opensAbove ? spaceAbove : spaceBelow;
      setMedicineDropdownPosition({
        top: opensAbove ? Math.max(8, rect.top - Math.min(280, availableSpace) - 4) : rect.bottom + 4,
        left: rect.left,
        width: rect.width,
        maxHeight: Math.max(100, Math.min(280, availableSpace)),
      });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [activeSearchRowId, activeSearchQuery, isSearchingMedicines, medicineSearchResults.length, medicineSearchError]);

  useEffect(() => {
    if (!activeSearchRowId || activeSearchQuery.length < 2) {
      setMedicineSearchResults([]);
      setIsSearchingMedicines(false);
      setMedicineSearchError(null);
      return;
    }

    let isCurrentSearch = true;
    setIsSearchingMedicines(true);
    setMedicineSearchError(null);
    const timer = window.setTimeout(() => {
      void request<MedicineSearchResult[]>(`/medicines?q=${encodeURIComponent(activeSearchQuery)}`)
        .then((results) => {
          if (isCurrentSearch) setMedicineSearchResults(results);
        })
        .catch((cause) => {
          if (isCurrentSearch) {
            setMedicineSearchResults([]);
            setMedicineSearchError(cause instanceof Error ? cause.message : 'Could not search the medicine catalog.');
          }
        })
        .finally(() => {
          if (isCurrentSearch) setIsSearchingMedicines(false);
        });
    }, 250);

    return () => {
      isCurrentSearch = false;
      window.clearTimeout(timer);
    };
  }, [activeSearchRowId, activeSearchQuery]);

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

  function selectMedicine(rowIndex: number, medicine: MedicineSearchResult) {
    const details = [medicine.name, medicine.strength, medicine.dosageForm].filter(Boolean).join(' ');
    updateRow(rowIndex, 'name', details);
    setActiveSearchRowId(null);
    setMedicineSearchResults([]);
    setMedicineSearchError(null);
  }

  // Row total and subtotal calculations
  const subtotal = useMemo(() => {
    return medicineRows.reduce((acc, row) => {
      const q = Math.max(0, Number(row.quantity) || 0);
      const p = Math.max(0, Number(row.unitPrice) || 0);
      return acc + (q * p);
    }, 0);
  }, [medicineRows]);
  const discountAmount = Math.round(Math.round(subtotal * 100) / 10) / 100;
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
          availability: acceptsAlternatives && alternativeRows.includes(r.id) ? 'ALTERNATIVE' : 'IN_STOCK',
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
          note: stockNotes.trim() || undefined,
        },
        'Quotation sent to the customer for review.'
      );
      setLocalSuccess('Quotation sent to the customer.');
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : 'Could not send the quotation.';
      setLocalError(msg);
      onError(msg);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className={`pharmacy-order-layout has-quotation${hasPrescription ? ' has-prescription' : ''}`}>
      <div className="pharmacy-order-workbench">
        {workflow}
        {requestedItemsPanel}
        <form id={formId} className="pharmacy-single-estimate-card" aria-labelledby="medicine-quotation-title" onSubmit={handleSubmit}>
          <header className="estimate-header-block">
            <div className="estimate-header-top">
              <h2 className="estimate-header-title" id="medicine-quotation-title">Medicine quotation</h2>
              <span className="estimate-medicine-policy">{acceptsAlternatives ? 'Alternatives allowed' : 'Exact medicines only'}</span>
            </div>
            <p className="estimate-sub-text">Enter the available medicines, quantities, and unit prices.</p>
            {acceptsAlternatives && <p className="estimate-sub-text">Mark each proposed alternative for customer review.</p>}
          </header>

          {/* Dynamic Medicine Rows Table */}
          <div className="estimate-table-wrap">
            <table className="estimate-table" role="table" aria-label="Medicines in quotation">
              <colgroup>
                <col />
                <col className="estimate-quantity-column" />
                <col className="estimate-price-column" />
                <col className="estimate-total-column" />
                <col className="estimate-action-column" />
              </colgroup>
              <thead role="rowgroup">
                <tr>
                  <th scope="col">Medicine</th>
                  <th scope="col">Quantity</th>
                  <th scope="col">Unit price (₹)</th>
                  <th scope="col">Line total</th>
                  <th scope="col"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {medicineRows.map((row, index) => {
                  const qty = Number(row.quantity) || 0;
                  const unitPrice = Number(row.unitPrice) || 0;
                  const rowTotal = (qty * unitPrice).toFixed(2);
                  const dropdownPortalTarget = medicineInputRefs.current[row.id]?.closest('.pharmacy-shell');

                  return (
                    <tr key={row.id} role="row">
                      <td className="estimate-medicine-cell" role="cell">
                        <span className="estimate-mobile-label" aria-hidden="true">Medicine</span>
                        {acceptsAlternatives && <label>
                          <input type="checkbox" checked={alternativeRows.includes(row.id)}
                            onChange={event => {
                              const checked = event.target.checked;
                              setAlternativeRows(ids => checked ? [...ids, row.id] : ids.filter(id => id !== row.id));
                            }} /> Proposed alternative
                        </label>}
                        <div className="estimate-medicine-search">
                          <input
                            ref={(element) => { medicineInputRefs.current[row.id] = element; }}
                            type="text"
                            className="admin-input estimate-cell-input"
                            placeholder="Search medicine"
                            value={row.name}
                            role="combobox"
                            aria-label={`Medicine for row ${index + 1}`}
                            aria-autocomplete="list"
                            aria-expanded={activeSearchRowId === row.id && (isSearchingMedicines || medicineSearchResults.length > 0 || Boolean(medicineSearchError))}
                            aria-controls={`estimate-medicine-results-${row.id}`}
                            onFocus={() => {
                              setMedicineSearchError(null);
                              setActiveSearchRowId(row.id);
                            }}
                            onBlur={() => setActiveSearchRowId(null)}
                            onChange={(e) => {
                              updateRow(index, 'name', e.target.value);
                              setActiveSearchRowId(row.id);
                            }}
                            onKeyDown={(event) => {
                              if (event.key === 'Escape') setActiveSearchRowId(null);
                            }}
                            required
                          />
                          {activeSearchRowId === row.id && activeSearchQuery.length >= 2 && (
                            medicineDropdownPosition && dropdownPortalTarget
                              ? createPortal(
                                <div
                                  id={`estimate-medicine-results-${row.id}`}
                                  className="estimate-medicine-results"
                                  role="listbox"
                                  aria-label="Medicine search results"
                                  style={{
                                    position: 'fixed',
                                    top: medicineDropdownPosition.top,
                                    left: medicineDropdownPosition.left,
                                    right: 'auto',
                                    width: medicineDropdownPosition.width,
                                    maxHeight: medicineDropdownPosition.maxHeight,
                                  }}
                                >
                                  {isSearchingMedicines ? (
                                    <p className="muted" role="status">Searching medicines…</p>
                                  ) : medicineSearchError ? (
                                    <p className="muted" role="alert">{medicineSearchError}</p>
                                  ) : medicineSearchResults.length ? (
                                    medicineSearchResults.map((medicine) => (
                                      <button
                                        key={medicine.id}
                                        type="button"
                                        role="option"
                                        aria-selected={false}
                                        onMouseDown={(event) => event.preventDefault()}
                                        onClick={() => selectMedicine(index, medicine)}
                                      >
                                        <strong>{medicine.name} {medicine.strength} {medicine.dosageForm}</strong>
                                        {medicine.genericName ? <small>{medicine.genericName}</small> : null}
                                      </button>
                                    ))
                                  ) : (
                                    <p className="muted" role="status">No medicines found. Try a different search.</p>
                                  )}
                                </div>,
                                dropdownPortalTarget
                              )
                              : null
                          )}
                        </div>
                      </td>
                      <td role="cell">
                        <span className="estimate-mobile-label" aria-hidden="true">Quantity</span>
                        <input
                          type="number"
                          className="admin-input estimate-cell-input estimate-qty-input"
                          min="1"
                          step="1"
                          placeholder="Qty"
                          aria-label={`Quantity for row ${index + 1}`}
                          value={row.quantity}
                          onChange={(e) => updateRow(index, 'quantity', Math.max(1, parseInt(e.target.value, 10) || 1))}
                          onWheel={(e) => e.currentTarget.blur()}
                          required
                        />
                      </td>
                      <td role="cell">
                        <span className="estimate-mobile-label" aria-hidden="true">Unit price (₹)</span>
                        <input
                          type="number"
                          className="admin-input estimate-cell-input estimate-price-input"
                          min="0.01"
                          step="0.01"
                          placeholder="0.00"
                          aria-label={`Unit price in rupees for row ${index + 1}`}
                          value={row.unitPrice}
                          onChange={(e) => updateRow(index, 'unitPrice', e.target.value)}
                          onWheel={(e) => e.currentTarget.blur()}
                          required
                        />
                      </td>
                      <td className="estimate-row-total" role="cell">
                        <span className="estimate-mobile-label">Line total</span>
                        <span className="estimate-line-amount">₹{rowTotal}</span>
                      </td>
                      <td className="estimate-row-action" role="cell">
                        <button
                          type="button"
                          className="estimate-remove-row-btn"
                          aria-label={`Remove medicine row ${index + 1}`}
                          title="Remove medicine"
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
          <div className="estimate-add-row-wrap">
            <button
              type="button"
              className="btn-outline estimate-add-row-btn"
              onClick={addRow}
            >
              <span aria-hidden="true">+</span> Add medicine
            </button>
          </div>

          <div className="estimate-notes-section">
            <label className="estimate-field-label estimate-notes-field">
              <span>Stock and dispensing notes <small>(optional)</small></span>
              <textarea
                rows={3}
                className="admin-input estimate-notes-textarea"
                placeholder="Add stock availability or handling instructions"
                value={stockNotes}
                onChange={(e) => setStockNotes(e.target.value)}
              />
            </label>
          </div>

          {/* Inline Feedback Alerts */}
          {localError && (
            <div className="estimate-inline-alert is-error" role="alert">
              <InlineIcon name="alert" size={15} /> {localError}
            </div>
          )}
          {localSuccess && (
            <div className="estimate-inline-alert is-success" role="status">
              <InlineIcon name="check" size={15} /> {localSuccess}
            </div>
          )}

        </form>
        {previousEstimate}
      </div>
      <div className="pharmacy-order-review">
        {prescription}
        <section className="estimate-pricing-summary" aria-labelledby="quotation-summary-title">
          <h3 id="quotation-summary-title">Quotation summary</h3>
          <dl className="estimate-calc-summary" aria-live="polite">
            <div><dt>Medicine subtotal</dt><dd>₹{subtotal.toFixed(2)}</dd></div>
            <div><dt>Ziviplus discount (10%)</dt><dd>−₹{discountAmount.toFixed(2)}</dd></div>
            <div className="estimate-payable"><dt>Payable to pharmacy</dt><dd>₹{pharmacySettlement.toFixed(2)}</dd></div>
          </dl>
          <p>Admin settles your medicine subtotal less 10% after delivery.</p>
          <button type="submit" form={formId} className="primary estimate-submit-action" disabled={isSubmitting || subtotal <= 0}>
            {isSubmitting ? 'Sending…' : 'Send quotation to customer'}
          </button>
        </section>
      </div>
    </div>
  );
}

function OrderDetails({ application, order, pharmacies, mutate, back, download, view, onError }: { application: Role; order: Order; pharmacies: Choice[]; mutate: (path: string, body: unknown, message: string) => Promise<void>; back: () => void; download: (orderId: string, fileId: string, filename: string) => Promise<void>; view: (orderId: string, fileId: string) => Promise<string>; onError: (message: string) => void }) {
  const isPharmacy = application === 'PHARMACY';
  const [prescriptionPreview, setPrescriptionPreview] = useState<{ url: string; name: string; mimeType: string } | null>(null);
  const [prescriptionThumbnails, setPrescriptionThumbnails] = useState<Record<string, string>>({});
  const [rejectionModalOpen, setRejectionModalOpen] = useState(false);
  const [rejectionReasonSelect, setRejectionReasonSelect] = useState('Ordinary handwritten paper / personal note (not a valid medical prescription)');
  const [customRejectionText, setCustomRejectionText] = useState('');
  const [verificationModalOpen, setVerificationModalOpen] = useState(false);
  const [verificationReasonSelect, setVerificationReasonSelect] = useState('Prescription issue date or doctor registration number unclear');
  const [customVerificationText, setCustomVerificationText] = useState('');
  useEffect(() => {
    if (isPharmacy) return;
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
  }, [isPharmacy, order.id, order.files, view]);
  useEffect(() => () => {
    if (prescriptionPreview) URL.revokeObjectURL(prescriptionPreview.url);
  }, [prescriptionPreview]);

  const canQuote = isPharmacy && order.prescriptionVerificationStatus !== 'REJECTED'
    && ['ASSIGNED', 'REVIEWING', 'NEEDS_DETAILS', 'PHARMACY_ASSIGNED', 'AWAITING_PHARMACY_QUOTATION', 'NEW'].includes(order.status);
  const backButton = <button type="button" className="detail-back-button" onClick={back}>
    <span aria-hidden="true">←</span> All orders
  </button>;
  const orderMetadata = <>
    <div className="detail-grid">
      <div>
        <span className="muted">STATUS</span>
        <span className={`detail-status-pill detail-status-${order.status.toLowerCase()}`}>
          {formatOrderStatus(order.status, (order as any).paymentStatus, (order as any).statusHistory?.[0]?.note, (order as any).prescriptionVerificationStatus)}
        </span>
      </div>
      {application === 'ADMIN' && <>
        <div><span className="muted">CUSTOMER / RECIPIENT</span><strong>{order.address?.receiverName || order.customer?.name || order.customer?.phone || 'Customer'}</strong></div>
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
      {order.prescriptionIssueDate && (
        <div>
          <span className="muted">PRESCRIPTION ISSUE DATE</span>
          <strong>{new Date(order.prescriptionIssueDate).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</strong>
          {order.issueDateUnconfirmed && (
            <span style={{ display: 'block', fontSize: 11, color: '#d97706', fontWeight: 600 }}>
              <InlineIcon name="alert" size={13} /> Unconfirmed by customer · Verification required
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
        <div className="detail-rejection-banner">
          <span className="muted detail-rejection-label">REJECTION REASON</span>
          <strong className="detail-rejection-text">{order.rejectionReason}</strong>
        </div>
      )}
    </div>

    {application === 'ADMIN' && (order.customerNotes || order.specialInstructions || order.preferredPharmacy) && (
      <div className="customer-preference-card">
        <span className="customer-preference-title">Customer Instructions &amp; Preference</span>
        {order.preferredPharmacy && <p className="customer-preferred-shop"><InlineIcon name="check" size={14} /> <strong>Customer Preferred Medical Shop:</strong> {order.preferredPharmacy}</p>}
        {order.customerNotes && <p className="customer-preference-note"><strong>Customer Delivery Notes:</strong> {order.customerNotes}</p>}
        {order.specialInstructions && order.specialInstructions !== order.customerNotes && <p className="customer-preference-note"><strong>Special Instructions:</strong> {order.specialInstructions}</p>}
      </div>
    )}
  </>;

  const prescriptionFiles = order.files?.length ? <div className="detail-section">
      <div className="prescription-section-header">
        <h3 style={{ margin: 0 }}>Original Prescription Files</h3>
        <div className="prescription-section-badges">
          {order.prescriptionVerificationStatus === 'VERIFIED' && <span className="rx-verification-pill is-verified"><InlineIcon name="check" size={13} /> Medical Prescription Verified</span>}
          {order.prescriptionVerificationStatus === 'VERIFICATION_REQUIRED' && <span className="rx-verification-pill is-required"><InlineIcon name="alert" size={13} /> Verification Required</span>}
          {order.prescriptionVerificationStatus === 'REJECTED' && <span className="rx-verification-pill is-rejected">× Prescription Rejected</span>}
        </div>
      </div>
      <div className="pharmacy-verification-note">
        <p>
          <strong>Manual Healthcare Verification:</strong> Verify provider credentials, patient details, medicines, dosage, and issue date. Reject non-prescription documents.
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
    </div> : null;

  const requestedItems = <>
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
                  Prescribed: {item.prescribedQuantity} · Requested: {item.quantity}
                  </span>
                )}
              </div>
              <strong>× {item.quantity}</strong>
            </div>
          ))}
      </div>
    ) : null}

  </>;

  const currentEstimate = order.estimates?.[0] && <div className="estimate-summary">
      <h3>Current estimate · v{order.estimates[0].version}</h3>
      {order.estimates[0].items.map((item, index) => <div className="list-row" key={index}>
        <span>{item.description} × {item.quantity}</span>
        <strong>₹{item.unitPrice}</strong>
      </div>)}
      <div className="estimate-category-total"><span>Total</span><strong>₹{order.estimates[0].total}</strong></div>
    </div>;

  const orderActions = application === 'ADMIN' ? <div className="action-grid">
      <label>Assign pharmacy<select id="pharmacy-choice"><option value="">Choose pharmacy</option>{pharmacies.filter((item) => item.active !== false).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><button onClick={() => { const pharmacyId = (document.getElementById('pharmacy-choice') as HTMLSelectElement).value; if (pharmacyId) void mutate(`/orders/${order.id}/assign-pharmacy`, { pharmacyId }, 'Pharmacy assigned'); }}>Assign</button></label>
    </div> : <div className="pharmacy-actions">
      <h3>Pharmacy workflow</h3>
      {canQuote && order.pharmacyRouting && <p className="order-stock-guidance">
        {order.pharmacyRouting === 'ONLY' ? 'This pharmacy only. Reporting missing stock closes the request.'
          : 'Missing stock? Release this request to other eligible pharmacies.'}
      </p>}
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
            {canQuote && <button className="workflow-action-btn quiet is-danger-outline"
              onClick={() => void mutate(`/orders/${order.id}/status`, { status: 'PHARMACY_UNAVAILABLE', rejectionReason: 'Out of stock' }, 'Stock unavailable. Request closed.').catch(() => {})}>
              {order.pharmacyRouting && order.pharmacyRouting !== 'ONLY' ? 'Out of stock · Try other pharmacies' : 'Out of stock · Close request'}
            </button>}
            {!isRejectedTerminal && ['NEW', 'ASSIGNED', 'NEEDS_DETAILS', 'PHARMACY_ASSIGNED', 'AWAITING_PHARMACY_QUOTATION'].includes(order.status) && (
              <>
                <button className="workflow-action-btn is-warning-outline" onClick={() => setVerificationModalOpen(true)}>
                  {order.status === 'NEEDS_DETAILS' ? 'Update Verification Request' : 'Mark Verification Required'}
                </button>
                <button className="workflow-action-btn quiet is-danger-outline" onClick={() => setRejectionModalOpen(true)}>Invalid prescription</button>
              </>
            )}
            {!isRejectedTerminal && order.status === 'REVIEWING' && (
              <>
                <button className="workflow-action-btn is-warning-outline" onClick={() => setVerificationModalOpen(true)}>Mark Verification Required</button>
                <button className="workflow-action-btn quiet is-danger-outline" onClick={() => setRejectionModalOpen(true)}>Invalid prescription</button>
              </>
            )}
            {order.status === 'QUOTATION_RECEIVED' && (
              <div className="pharmacy-workflow-banner tone-neutral">
                <InlineIcon name="check" size={15} /> Quotation submitted. Admin is reviewing pricing.
              </div>
            )}
            {['ADMIN_APPROVED_QUOTATION', 'AWAITING_CUSTOMER_APPROVAL', 'ESTIMATED'].includes(order.status) && (
              <div className="pharmacy-workflow-banner tone-amber">
                Quotation sent. Waiting for the customer to accept or decline.
              </div>
            )}
            {['CUSTOMER_APPROVED', 'APPROVED', 'PAYMENT_PENDING', 'PAYMENT_FAILED'].includes(order.status) && !isPaymentConfirmedForPrep && (
              <div className={`pharmacy-workflow-banner ${order.status === 'PAYMENT_FAILED' ? 'tone-red' : 'tone-amber'}`}>
                {order.status === 'PAYMENT_FAILED'
                  ? 'Payment failed. Awaiting customer retry or Cash on Delivery before preparation.'
                  : 'Estimate approved. Awaiting payment before preparation.'}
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
              <div className="pharmacy-workflow-banner tone-blue">
                {order.status === 'DELIVERY_ACCEPTED'
                  ? <> <InlineIcon name="truck" size={15} /> Delivery partner {partnerName ? `${partnerName} ` : ''}accepted pickup and is en route.</>
                  : <><InlineIcon name="package" size={15} /> Package ready for courier pickup.</>}
              </div>
            )}
            {['PICKED_UP', 'OUT_FOR_DELIVERY', 'IN_DELIVERY'].includes(order.status) && (
              <div className="pharmacy-workflow-banner tone-blue">
                <InlineIcon name="truck" size={15} /> Out for delivery{partnerName ? ` with ${partnerName}` : ''}.
              </div>
            )}
            {order.status === 'DELIVERED' && (
              <div className="pharmacy-workflow-banner tone-green">
                <InlineIcon name="check" size={15} /> Delivered.
              </div>
            )}
            {isRejectedTerminal && (
              <div className="pharmacy-workflow-banner tone-red">
                <InlineIcon name="close" size={15} /> Request rejected ({formatOrderStatus(order.status, order.paymentStatus, order.statusHistory?.[0]?.note, order.prescriptionVerificationStatus)}){order.rejectionReason ? `: ${order.rejectionReason}` : '.'}
              </div>
            )}
            {order.status === 'CANCELLED' && (
              <div className="pharmacy-workflow-banner tone-slate">
                Request cancelled. {order.statusHistory?.[0]?.note || ''}
              </div>
            )}
            {order.status === 'FAILED_DELIVERY' && order.deliveryAttempts?.[0]?.outcome === 'RETURNED_TO_PHARMACY' && <>
              <p>Package returned. Record a disposition before dispatch.</p>
              <button className="workflow-action-btn" onClick={() => void mutate(`/orders/${order.id}/return-review`, { disposition: 'CLEARED_FOR_REDISPATCH', note: 'Package inspected by pharmacy and cleared for operational redispatch.' }, 'Returned package cleared for redispatch')}>Clear for redispatch after pharmacy inspection</button>
              <button className="workflow-action-btn quiet" onClick={() => void mutate(`/orders/${order.id}/return-review`, { disposition: 'HOLD', note: 'Package held for pharmacy review; do not redispatch.' }, 'Returned package placed on hold')}>Place package on hold</button>
            </>}
          </div>
        );
      })()}
    </div>;

  return <section className={isPharmacy ? 'pharmacy-order-detail' : 'panel detail'}>
    {isPharmacy ? (
      <>
        <header className="pharmacy-order-heading">
          <div className="pharmacy-order-title">
            <h1>Order {order.publicId}</h1>
            <span className={`detail-status-pill detail-status-${order.status.toLowerCase()}`}>
              {formatOrderStatus(order.status, order.paymentStatus, order.statusHistory?.[0]?.note, order.prescriptionVerificationStatus)}
            </span>
          </div>
          {backButton}
        </header>
        <dl className="pharmacy-order-meta">
          <div><dt>Pharmacy</dt><dd>{order.pharmacyAssignments?.[0]?.pharmacy?.name || 'Unassigned'}</dd></div>
          <div><dt>Ordered</dt><dd>{new Date(order.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</dd></div>
          {order.prescriptionIssueDate && <div>
            <dt>Issued</dt>
            <dd>{new Date(order.prescriptionIssueDate).toLocaleDateString('en-IN', { dateStyle: 'medium' })}
              {order.issueDateUnconfirmed && <span className="order-date-warning" title="Issue date unconfirmed by customer. Verification required."><InlineIcon name="alert" size={13} /> Date unconfirmed</span>}
            </dd>
          </div>}
          {order.prescriptionExpiryDate && <div><dt>Expires</dt><dd>{new Date(order.prescriptionExpiryDate).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</dd></div>}
          {order.rejectionReason && <div className="order-rejection-reason"><dt>Rejection reason</dt><dd>{order.rejectionReason}</dd></div>}
        </dl>
        {canQuote && !!order.files?.length && <nav className="order-section-shortcuts" aria-label="Order sections">
          <a href="#rx-document-title">Read prescription</a>
          <a href="#medicine-quotation-title">Enter medicines <span aria-hidden="true">↓</span></a>
        </nav>}
        {canQuote ? <PharmacyEstimateForm
          acceptsAlternatives={order.acceptsAlternatives}
          orderId={order.id}
          requestedItems={order.items || []}
          hasPrescription={Boolean(order.files?.length)}
          mutate={mutate}
          onError={onError}
          workflow={orderActions}
          requestedItemsPanel={requestedItems}
          previousEstimate={currentEstimate}
          prescription={order.files?.length ? <PrescriptionPanel orderId={order.id} files={order.files} verificationStatus={order.prescriptionVerificationStatus} view={view} /> : null}
        /> : <div className={`pharmacy-order-layout${order.files?.length ? ' has-prescription' : ''}`}>
          <div className="pharmacy-order-workbench">
            {orderActions}
            {requestedItems}
            {currentEstimate}
          </div>
          {!!order.files?.length && <div className="pharmacy-order-review"><PrescriptionPanel orderId={order.id} files={order.files} verificationStatus={order.prescriptionVerificationStatus} view={view} /></div>}
        </div>}
      </>
    ) : <>{backButton}{orderMetadata}{prescriptionFiles}{requestedItems}{currentEstimate}{orderActions}</>}
    {verificationModalOpen && (
      <div className="prescription-viewer-backdrop" onClick={() => setVerificationModalOpen(false)}>
        <section className="prescription-viewer pharmacy-action-modal" role="dialog" aria-modal="true" aria-label="Mark Verification Required" onClick={(e) => e.stopPropagation()}>
          <header className="pharmacy-action-modal-header">
            <h3 className="pharmacy-action-modal-title is-warning">Mark Verification Required</h3>
            <button type="button" className="pharmacy-action-modal-close" aria-label="Close" onClick={() => setVerificationModalOpen(false)}>×</button>
          </header>
          <p className="pharmacy-action-modal-desc">
            Flag the prescription for clarification. The customer and operations team will be notified.
          </p>
          <div className="pharmacy-action-modal-field">
            <label>Clarification Reason</label>
            <select
              value={verificationReasonSelect}
              onChange={(e) => setVerificationReasonSelect(e.target.value)}
            >
              <option value="Prescription issue date or doctor registration number unclear">Prescription issue date or doctor registration number unclear</option>
              <option value="Medicine strength, form, or dosage frequency needs clarification">Medicine strength, form, or dosage frequency needs clarification</option>
              <option value="Uploaded prescription image is cropped or partially blurry">Uploaded prescription image is cropped or partially blurry</option>
              <option value="Requested quantity exceeds prescribed duration">Requested quantity exceeds prescribed duration</option>
              <option value="Substitute availability confirmation needed">Substitute availability confirmation needed</option>
            </select>
          </div>
          <div className="pharmacy-action-modal-field is-last">
            <label>Details for Customer / Ops (Optional)</label>
            <textarea
              rows={3}
              value={customVerificationText}
              onChange={(e) => setCustomVerificationText(e.target.value)}
              placeholder="Describe what clarification or updated photo is needed..."
            />
          </div>
          <div className="pharmacy-action-modal-footer">
            <button type="button" className="text-button" onClick={() => setVerificationModalOpen(false)}>Cancel</button>
            <button
              type="button"
              className="primary pharmacy-action-modal-submit is-warning"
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
        <section className="prescription-viewer pharmacy-action-modal" role="dialog" aria-modal="true" aria-label="Reject Prescription" onClick={(e) => e.stopPropagation()}>
          <header className="pharmacy-action-modal-header">
            <h3 className="pharmacy-action-modal-title is-danger">Reject invalid prescription</h3>
            <button type="button" className="pharmacy-action-modal-close" aria-label="Close" onClick={() => setRejectionModalOpen(false)}>×</button>
          </header>
          <p className="pharmacy-action-modal-desc">
            Use this for document issues. For missing medicines, use Out of stock.
          </p>
          <div className="pharmacy-action-modal-field">
            <label>Standard Rejection Reason</label>
            <select
              value={rejectionReasonSelect}
              onChange={(e) => setRejectionReasonSelect(e.target.value)}
            >
              <option value="Ordinary handwritten paper / personal note (not a valid medical prescription)">Ordinary handwritten paper / personal note (not a valid medical prescription)</option>
              <option value="Shopping list or medicine list written on plain paper">Shopping list or medicine list written on plain paper</option>
              <option value="Prescription has expired (older than 3 months)">Prescription has expired (older than 3 months)</option>
              <option value="Illegible or unclear prescription document">Illegible or unclear prescription document</option>
              <option value="Prescription missing doctor signature or registration number">Prescription missing doctor signature or registration number</option>
              <option value="Other invalid document">Other invalid document (specify below)</option>
            </select>
          </div>
          <div className="pharmacy-action-modal-field is-last">
            <label>Additional Notes for Customer (Optional)</label>
            <textarea
              rows={3}
              value={customRejectionText}
              onChange={(e) => setCustomRejectionText(e.target.value)}
              placeholder="Add guidance for the customer..."
            />
          </div>
          <div className="pharmacy-action-modal-footer">
            <button type="button" className="text-button" onClick={() => setRejectionModalOpen(false)}>Cancel</button>
            <button
              type="button"
              className="primary pharmacy-action-modal-submit is-danger"
              onClick={() => {
                const finalReason = customRejectionText.trim() ? `${rejectionReasonSelect} - ${customRejectionText.trim()}` : rejectionReasonSelect;
                setRejectionModalOpen(false);
                setCustomRejectionText('');
                void mutate(`/orders/${order.id}/status`, { status: 'PHARMACY_UNAVAILABLE', prescriptionVerificationStatus: 'REJECTED', rejectionReason: finalReason, note: finalReason }, 'Request closed').catch(() => {});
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
