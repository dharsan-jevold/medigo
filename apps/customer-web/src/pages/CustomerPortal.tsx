import React, { useEffect, useLayoutEffect, useState, useMemo, useCallback, useRef, type FormEvent } from 'react';
import '../customer.css';
import Dock, { type DockItemData } from '../components/Dock';
import {
  type Session,
  type Medicine,
  type Pharmacy,
  type Address,
  type Order,
  type CustomerNotification,
  type CartItem,
  type NavItem,
  formatRequiredStatus,
  hasAdminFinalQuotation,
  isAwaitingCustomerQuotationReview,
  isPaymentConfirmed,
  needsCustomerPayment,
  isOrderTrackable,
} from '../types';
import {
  CATEGORIES,
  NAV_TO_PATH,
  PATH_TO_NAV,
  type RouteInfo,
  parseRoute,
  getNavFromPath,
  getPathForNav,
  SAMPLE_MEDICINES,
  SAMPLE_PHARMACIES,
  SAMPLE_ORDERS,
  SAMPLE_NOTIFICATIONS,
} from '../data/sampleData';
import {
  House,
  Building2,
  FileUp,
  ClipboardList,
  Package,
  MapPin,
  Bell,
  Settings,
  UserRound,
  LogOut,
  Menu,
  X,
  CheckCircle2,
  Check,
  Navigation,
  Eye,
  EyeOff,
  ChevronRight,
  ShieldCheck,
  RotateCcw,
  Mail,
  Lock,
  GoogleIcon,
  Truck,
  Heart,
  ArrowRight,
  Phone,
  ShoppingBag,
  Sun,
  Moon,
  NavHomeIcon,
  NavShopIcon,
  NavRequestsIcon,
  NavOrdersIcon,
  NavPaymentsIcon,
  NavSupportIcon,
} from '../components/Icons';

// Individual Modular Page Components
import { Dashboard } from './Dashboard';
import { Pharmacies } from './Pharmacies';
import { UploadPrescription } from './UploadPrescription';
import { Cart } from './Cart';
import { Checkout } from './Checkout';
import { Requests } from './Requests';
import { Orders } from './Orders';
import { Addresses } from './Addresses';
import { Payments } from './Payments';
import { Notifications } from './Notifications';
import { Help } from './Help';
import { Profile } from './Profile';

const apiUrl = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:3000/api' : '/api');
const tokenKey = 'medigo_customer_token';

export function resolveAvatarUrl(url?: string | null): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:') || url.startsWith('blob:')) {
    return url;
  }
  const cleanUrl = url.startsWith('/') ? url : `/${url}`;
  if (typeof window !== 'undefined' && cleanUrl.startsWith('/api')) {
    return cleanUrl;
  }
  if (apiUrl.startsWith('http://') || apiUrl.startsWith('https://')) {
    try {
      const baseOrigin = new URL(apiUrl).origin;
      return `${baseOrigin}${cleanUrl.startsWith('/api') ? cleanUrl : `/api${cleanUrl}`}`;
    } catch {
      return `${apiUrl.replace(/\/api$/, '')}${cleanUrl.startsWith('/api') ? cleanUrl : `/api${cleanUrl}`}`;
    }
  }
  return cleanUrl.startsWith('/api') ? cleanUrl : `/api${cleanUrl}`;
}

// =========================================================================
// API REQUEST HELPER
// =========================================================================

async function request<T>(path: string, token: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (token) headers.set('authorization', `Bearer ${token}`);
  if (!(options.body instanceof FormData)) headers.set('content-type', 'application/json');
  const controller = new AbortController();
  const timeoutMs = path.includes('/auth/') ? 30000 : 15000;
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${apiUrl}${path}`, { ...options, headers, signal: controller.signal });
    clearTimeout(timeoutId);
    const body = await response.json().catch(() => ({}));
    if (response.status === 429) {
      throw new Error(path === '/auth/login'
        ? 'Too many sign-in attempts. Please wait a minute before trying again.'
        : 'Too many requests. Please wait before trying again.');
    }
    if (!response.ok) {
      const rawMessage = Array.isArray(body.message) ? body.message.join(', ') : body.message || 'Request failed';
      // Detect delivery-partner guard messages leaking to customer app — treat as stale/wrong token
      const isDeliveryGuardError = typeof rawMessage === 'string' && (
        rawMessage.toLowerCase().includes('delivery partner') ||
        rawMessage.toLowerCase().includes('registration') ||
        rawMessage.toLowerCase().includes('complete your delivery')
      );
      const error: any = new Error(isDeliveryGuardError ? 'Your session has expired. Please sign in again.' : rawMessage);
      error.status = response.status;
      if ((response.status === 401 || (response.status === 403 && isDeliveryGuardError)) && token) {
        try {
          localStorage.removeItem(tokenKey);
          window.dispatchEvent(new CustomEvent('medigo:session-expired', { detail: { message: error.message } }));
        } catch {
          // ignore
        }
      }
      throw error;
    }
    return body as T;
  } catch (err: any) {
    clearTimeout(timeoutId);
    if (err?.name === 'AbortError' || String(err?.message || '').toLowerCase().includes('abort')) {
      throw new Error('Connection timed out while sending request. Please check your network or try again.');
    }
    throw err;
  }
}

// =========================================================================
// MAIN CUSTOMER PORTAL COMPONENT
// =========================================================================

export default function CustomerPortal() {
  const [token, setToken] = useState(() => (typeof window !== 'undefined' ? localStorage.getItem(tokenKey) || '' : ''));
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');

  // Navigation & View State (with URL routing synchronization)
  const [routeState, setRouteState] = useState<RouteInfo>(() => {
    if (typeof window === 'undefined') return { nav: 'login', path: '/login' };
    const parsed = parseRoute(window.location.pathname);
    const hasToken = Boolean(localStorage.getItem(tokenKey));
    if (!hasToken && parsed.nav !== 'register') {
      return { nav: 'login', path: getPathForNav('login') };
    }
    return parsed;
  });
  const activeNav = routeState.nav;
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [serviceModule, setServiceModule] = useState<'medicine' | 'nursing'>(() => {
    if (typeof window === 'undefined') return 'medicine';
    if (parseRoute(window.location.pathname).nav === 'nursing') return 'nursing';
    return window.localStorage.getItem('medigo_customer_service_module') === 'nursing' ? 'nursing' : 'medicine';
  });

  // Track navigation history stack so Back can accurately return to the previous page
  const navHistoryRef = useRef<Array<{ nav: NavItem; param?: string }>>([]);

  // Synchronize browser history and URL on any navigation
  const setActiveNav = useCallback((navOrUpdater: NavItem | ((prev: NavItem) => NavItem), paramOrReplace?: string | boolean, maybeReplace?: boolean) => {
    const param = typeof paramOrReplace === 'string' ? paramOrReplace : undefined;
    const replace = typeof paramOrReplace === 'boolean' ? paramOrReplace : !!maybeReplace;

    setRouteState((prev) => {
      const nextNav = typeof navOrUpdater === 'function' ? navOrUpdater(prev.nav) : navOrUpdater;
      if (!replace && prev.nav !== nextNav) {
        navHistoryRef.current.push({ nav: prev.nav, param: prev.param });
      }
      const targetPath = getPathForNav(nextNav, param);
      if (typeof window !== 'undefined') {
        if (window.location.pathname !== targetPath) {
          if (replace) {
            window.history.replaceState({ nav: nextNav, param }, '', targetPath);
          } else {
            window.history.pushState({ nav: nextNav, param }, '', targetPath);
          }
        }
      }
      return { nav: nextNav, path: targetPath, param };
    });
  }, []);

  const changeServiceModule = useCallback((module: 'medicine' | 'nursing') => {
    setServiceModule(module);
    try { window.localStorage.setItem('medigo_customer_service_module', module); } catch { /* storage may be unavailable */ }
    setActiveNav(module === 'nursing' ? 'nursing' : 'dashboard');
    setMobileDrawerOpen(false);
  }, [setActiveNav]);

  useEffect(() => {
    if (!token) return;
    if (serviceModule === 'nursing' && activeNav === 'dashboard') setActiveNav('nursing', true);
    if (serviceModule === 'medicine' && activeNav === 'nursing') setActiveNav('dashboard', true);
  }, [activeNav, serviceModule, setActiveNav, token]);

  useEffect(() => {
    if (!token && activeNav !== 'login' && activeNav !== 'register') {
      setAuthMode('login');
      setActiveNav('login', true);
    }
  }, [activeNav, setActiveNav, token]);

  const handleBack = useCallback((fallbackNav: NavItem = 'dashboard', fallbackParam?: string) => {
    if (navHistoryRef.current.length > 0) {
      const prev = navHistoryRef.current.pop();
      if (prev && (prev.nav !== activeNav || prev.param !== routeState.param)) {
        setActiveNav(prev.nav, prev.param, true);
        return;
      }
    }
    if (typeof window !== 'undefined' && window.history.length > 1) {
      window.history.back();
      return;
    }
    setActiveNav(fallbackNav, fallbackParam);
  }, [activeNav, routeState.param, setActiveNav]);

  // Listen to browser Back / Forward buttons (popstate)
  useEffect(() => {
    const handlePopState = () => {
      const parsed = parseRoute(window.location.pathname);
      setRouteState(parsed);
      if (parsed.nav === 'login') setAuthMode('login');
      if (parsed.nav === 'register') setAuthMode('register');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Normalize initial URL on mount (without blowing away parameters)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const initial = parseRoute(window.location.pathname);
      const hasToken = Boolean(localStorage.getItem(tokenKey));
      if (!hasToken && initial.nav !== 'register') {
        setAuthMode('login');
        const loginPath = getPathForNav('login');
        if (window.location.pathname !== loginPath) {
          window.history.replaceState({ nav: 'login' }, '', loginPath);
        }
        return;
      }
      if (initial.nav === 'login') setAuthMode('login');
      if (initial.nav === 'register') setAuthMode('register');
      const expectedPath = getPathForNav(initial.nav, initial.param);
      if (window.location.pathname !== expectedPath && !window.location.pathname.startsWith('/customer')) {
        window.history.replaceState({ nav: initial.nav, param: initial.param }, '', expectedPath);
      }
    }
  }, []);

  // Redirect away from removed medicines page if accessed
  useEffect(() => {
    if (activeNav === 'medicines') {
      setActiveNav('dashboard', true);
    }
  }, [activeNav, setActiveNav]);

  // Sync document.title with the active screen
  useEffect(() => {
    const titles: Record<NavItem, string> = {
      dashboard: 'Dashboard',
      nursing: 'Home Nursing',
      pharmacies: 'Select Pharmacy',
      'pharmacy-detail': 'Pharmacy Details',
      medicines: 'Search Medicines',
      'upload-rx': 'Upload Prescription',
      requests: 'My Requests',
      'request-detail': 'Request Details',
      orders: 'My Orders',
      addresses: 'Addresses',
      payments: 'Payments & Receipts',
      notifications: 'Notifications',
      support: 'Help & Support',
      profile: 'Profile & Settings',
      'estimate-review': 'Pharmacy Estimate Review',
      'request-review': 'Cart Review',
      cart: 'Medicine Cart',
      checkout: 'Checkout & Payment',
      'order-tracking': 'Live Delivery Tracking',
      login: 'Customer Sign In',
      register: 'Create Customer Account',
    };
    document.title = `${titles[activeNav] || 'Customer'} | Medigo`;
  }, [activeNav]);

  // Splash & Auth State (Only show splash once per browser session)

  // Dark / Light Theme Mode
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const savedTheme = localStorage.getItem('medigo_customer_theme');
      if (savedTheme === 'dark' || savedTheme === 'light') return savedTheme;
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const isAuthScreen = activeNav === 'login' || activeNav === 'register';

  useLayoutEffect(() => {
    document.documentElement.setAttribute('data-theme', isAuthScreen ? 'light' : theme);
    try {
      localStorage.setItem('medigo_customer_theme', theme);
    } catch { }
  }, [theme, isAuthScreen]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const [splashVisible, setSplashVisible] = useState(() => {
    if (typeof window === 'undefined') return false;
    return !sessionStorage.getItem('medigo_splash_shown');
  });

  useEffect(() => {
    if (splashVisible) {
      sessionStorage.setItem('medigo_splash_shown', 'true');
      const timer = setTimeout(() => setSplashVisible(false), 900);
      return () => clearTimeout(timer);
    }
  }, [splashVisible]);

  const [email, setEmail] = useState(() => {
    const saved = localStorage.getItem('medigo_customer_email');
    return saved && !saved.includes('medigo.local') ? saved : '';
  });
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [registrationEmailSent, setRegistrationEmailSent] = useState('');
  const [registrationOtp, setRegistrationOtp] = useState('');
  const [emailVerificationToken, setEmailVerificationToken] = useState('');
  const [showOtpSection, setShowOtpSection] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [userId, setUserId] = useState<string>(() => {
    try {
      return localStorage.getItem('medigo_customer_user_id') || '';
    } catch {
      return '';
    }
  });

  const [avatarUrl, setAvatarUrl] = useState<string>(() => {
    try {
      const savedUid = localStorage.getItem('medigo_customer_user_id');
      if (savedUid) {
        return localStorage.getItem(`medigo_avatar_${savedUid}`) || '';
      }
      return '';
    } catch {
      return '';
    }
  });

  const handleUploadAvatar = async (url: string, file?: File) => {
    setAvatarUrl(url);
    const currentUid = userId || localStorage.getItem('medigo_customer_user_id') || '';
    if (currentUid) {
      if (url) {
        localStorage.setItem(`medigo_avatar_${currentUid}`, url);
      } else {
        localStorage.removeItem(`medigo_avatar_${currentUid}`);
      }
    }
    localStorage.removeItem('medigo_avatar_url');

    if (token) {
      if (!url) {
        void request('/customer/profile/photo', token, { method: 'DELETE' }).catch(() => { });
        void request('/customer/profile', token, {
          method: 'PATCH',
          body: JSON.stringify({ avatarUrl: '' }),
        }).catch(() => { });
        return;
      }

      if (file) {
        try {
          const form = new FormData();
          form.append('photo', file);
          const res = await request<{ avatarUrl?: string; profilePhotoUrl?: string }>('/customer/profile/photo', token, {
            method: 'POST',
            body: form,
          });
          const persistentUrl = res.avatarUrl || res.profilePhotoUrl;
          if (persistentUrl) {
            setAvatarUrl(persistentUrl);
            if (currentUid) {
              localStorage.setItem(`medigo_avatar_${currentUid}`, persistentUrl);
            }
          }
          return;
        } catch {
          // If multipart fails, fallback to PATCH
        }
      }

      void request<{ avatarUrl?: string }>('/customer/profile', token, {
        method: 'PATCH',
        body: JSON.stringify({ avatarUrl: url || '' }),
      }).then((res) => {
        if (res?.avatarUrl) {
          setAvatarUrl(res.avatarUrl);
          if (currentUid) {
            localStorage.setItem(`medigo_avatar_${currentUid}`, res.avatarUrl);
          }
        }
      }).catch(() => { });
    }
  };

  const [forgotPasswordModal, setForgotPasswordModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSent, setForgotSent] = useState(false);
  const [logoutConfirmModal, setLogoutConfirmModal] = useState(false);

  // Core Data: Authenticated accounts start empty (until loaded), guest/demo accounts start with sample data
  const [orders, setOrders] = useState<Order[]>(() => (localStorage.getItem(tokenKey) ? [] : SAMPLE_ORDERS));
  const [medicines, setMedicines] = useState<Medicine[]>(SAMPLE_MEDICINES);
  const [pharmacies, setPharmacies] = useState<Pharmacy[]>(SAMPLE_PHARMACIES);
  const [selectedPharmacyId, setSelectedPharmacyId] = useState<string>('seed-apollo');
  const [savedAddresses, setSavedAddresses] = useState<Address[]>([]);
  const [selectedAddress, setSelectedAddress] = useState<Address | null>(null);
  const [nursingServiceType, setNursingServiceType] = useState('Post-operative care');
  const [nursingScheduledAt, setNursingScheduledAt] = useState('');
  const [nursingCustomerNotes, setNursingCustomerNotes] = useState('');
  const [nursingCoverage, setNursingCoverage] = useState<{
    loading: boolean;
    serviceable?: boolean;
    homeNursingAvailable?: boolean;
    error?: string;
  }>({ loading: false });
  const [notifications, setNotifications] = useState<CustomerNotification[]>(() =>
    localStorage.getItem(tokenKey) ? [] : SAMPLE_NOTIFICATIONS
  );

  // Medicine Selection & Cart
  const [medicineCart, setMedicineCart] = useState<CartItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [submittedOrder, setSubmittedOrder] = useState<Order | null>(null);

  // Prescription Upload State
  const [prescriptionFile, setPrescriptionFile] = useState<File | null>(null);
  const [prescriptionPreviewUrl, setPrescriptionPreviewUrl] = useState<string>('');
  const [prescriptionError, setPrescriptionError] = useState('');
  const [prescriptionNotes, setPrescriptionNotes] = useState('');
  const [prescriptionIssueDate, setPrescriptionIssueDate] = useState<string>('');
  const [isIssueDateUnconfirmed, setIsIssueDateUnconfirmed] = useState<boolean>(false);
  const [preferredPharmacy, setPreferredPharmacy] = useState<string>('');

  // Active Flow Objects (Full-Page Workflow State)
  const [activeEstimateOrder, setActiveEstimateOrder] = useState<Order | null>(null);
  const [approvedAlternatives, setApprovedAlternatives] = useState<Record<string, boolean>>({ 'est-item-3': true });
  const [activeCheckoutOrder, setActiveCheckoutOrder] = useState<Order | null>(null);
  const [activeTrackingOrder, setActiveTrackingOrder] = useState<Order | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'ONLINE'>('COD');
  const [checkoutNotes, setCheckoutNotes] = useState('');
  const checkoutInFlight = useRef(false);
  const requestInFlight = useRef(false);
  const requestIdempotencyKeyRef = useRef<string | null>(null);

  // Sync valid order for checkout (only after customer accepted Admin's final quotation and before payment succeeds)
  useEffect(() => {
    if (activeNav === 'checkout') {
      if (activeCheckoutOrder && needsCustomerPayment(activeCheckoutOrder)) return;
      if (activeEstimateOrder && needsCustomerPayment(activeEstimateOrder)) {
        setActiveCheckoutOrder(activeEstimateOrder);
        return;
      }
      const fallback = orders.find((o) => needsCustomerPayment(o)) || null;
      if (fallback) {
        setActiveCheckoutOrder(fallback);
      } else if (activeCheckoutOrder) {
        setActiveCheckoutOrder(null);
      }
    }
  }, [activeNav, activeCheckoutOrder, activeEstimateOrder, orders]);

  // Sync valid order for estimate review (only when Admin final quotation exists)
  useEffect(() => {
    if (activeNav === 'estimate-review') {
      if (activeEstimateOrder && (isAwaitingCustomerQuotationReview(activeEstimateOrder) || needsCustomerPayment(activeEstimateOrder))) {
        return;
      }
      const fallback =
        orders.find((o) => isAwaitingCustomerQuotationReview(o)) ||
        orders.find((o) => needsCustomerPayment(o)) ||
        (!token ? SAMPLE_ORDERS[0] : null);
      if (fallback) setActiveEstimateOrder(fallback);
    }
  }, [activeNav, activeEstimateOrder, orders, token]);

  // Sync valid order for order tracking ONLY after payment confirmation
  useEffect(() => {
    if (activeNav === 'order-tracking') {
      if (routeState.param) {
        const targeted = orders.find((o) => o.publicId === routeState.param || o.id === routeState.param) || null;
        setActiveTrackingOrder(targeted && isOrderTrackable(targeted) ? targeted : null);
        return;
      }
      if (activeTrackingOrder && isOrderTrackable(activeTrackingOrder)) return;
      const fallback =
        orders.find((o) => isOrderTrackable(o)) ||
        (!token ? SAMPLE_ORDERS[2] : null);
      setActiveTrackingOrder(fallback || null);
    }
  }, [activeNav, activeTrackingOrder, orders, routeState.param, token]);

  // Address Manager Modals
  const [addressManagerModal, setAddressManagerModal] = useState(false);
  const [addressFormModal, setAddressFormModal] = useState(false);
  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrReceiverName, setAddrReceiverName] = useState('');
  const [addrReceiverPhone, setAddrReceiverPhone] = useState('');
  const [addrLine1, setAddrLine1] = useState('12, Gandhi Street');
  const [addrArea, setAddrArea] = useState('Adyar');
  const [addrCity, setAddrCity] = useState('Chennai');
  const [addrPostalCode, setAddrPostalCode] = useState('600020');
  const [addrIsDefault, setAddrIsDefault] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [showAddressOnboarding, setShowAddressOnboarding] = useState(false);
  const [locationDetecting, setLocationDetecting] = useState(false);
  const [locationStatus, setLocationStatus] = useState('');
  const [addrLandmark, setAddrLandmark] = useState('');
  const [addrLatitude, setAddrLatitude] = useState<number | null>(null);
  const [addrLongitude, setAddrLongitude] = useState<number | null>(null);

  // Support State
  const [supportCategory, setSupportCategory] = useState('Estimate Clarification');
  const [supportMessage, setSupportMessage] = useState('');
  const [supportOrderId, setSupportOrderId] = useState<string | null>(null);
  const [supportSuccessNotice, setSupportSuccessNotice] = useState(false);

  // UI Feedback
  const [busy, setBusy] = useState(false);
  const [globalNotice, setGlobalNotice] = useState('');
  const [globalError, setGlobalError] = useState('');

  // Handle Session Expiration Gracefully
  const handleSessionExpired = useCallback((customMsg?: string) => {
    localStorage.removeItem(tokenKey);
    localStorage.removeItem('medigo_customer_email');
    localStorage.removeItem('medigo_customer_user_id');
    localStorage.removeItem('medigo_avatar_url');
    setToken('');
    setUserId('');
    setAvatarUrl('');
    setName('');
    setPhone('');
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setEmailVerificationToken('');
    setRegistrationEmailSent('');
    setRegistrationOtp('');
    setOrders(SAMPLE_ORDERS);
    setNotifications(SAMPLE_NOTIFICATIONS);
    setGlobalError(customMsg || 'Your session has expired or is invalid. Please sign in again.');
  }, []);

  useEffect(() => {
    const onSessionExpired = (e: any) => {
      handleSessionExpired(e.detail?.message || 'Your session has expired. Please sign in again.');
    };
    window.addEventListener('medigo:session-expired', onSessionExpired);
    return () => window.removeEventListener('medigo:session-expired', onSessionExpired);
  }, [handleSessionExpired]);

  // Synchronize data on mount/token change
  useEffect(() => {
    if (token) void loadData();
  }, [token]);

  // Partner acceptance and admin pricing happen in separate apps. Refresh both
  // orders and notifications so real status & notifications sync without stale UI.
  const refreshLiveState = useCallback(async () => {
    if (!token) return;
    const [orderRes, notifRes] = await Promise.all([
      request<{ data: Order[] }>('/orders?page=1&limit=50', token).catch(() => null),
      request<{ data: CustomerNotification[] }>('/customer/notifications', token).catch(() => null),
    ]);
    if (orderRes?.data) {
      const latestOrders = orderRes.data;
      setOrders(latestOrders);
      setActiveEstimateOrder((active) => active ? latestOrders.find((order) => order.id === active.id) || active : active);
      setActiveCheckoutOrder((active) => active ? latestOrders.find((order) => order.id === active.id) || active : active);
      setActiveTrackingOrder((active) => {
        if (!active) return active;
        const fresh = latestOrders.find((order) => order.id === active.id);
        if (!fresh) return active;
        return isOrderTrackable(fresh) ? fresh : null;
      });
    }
    if (notifRes?.data) {
      setNotifications(notifRes.data);
    }
  }, [token]);

  useEffect(() => {
    if (!token) return;
    const timer = window.setInterval(() => void refreshLiveState(), 10_000);
    return () => window.clearInterval(timer);
  }, [token, refreshLiveState]);



  // Clean up prescription preview URL
  useEffect(() => {
    return () => {
      if (prescriptionPreviewUrl) URL.revokeObjectURL(prescriptionPreviewUrl);
    };
  }, [prescriptionPreviewUrl]);

  // Clear notices on page navigation so notices never leak onto other pages
  useEffect(() => {
    setGlobalNotice('');
    setGlobalError('');
  }, [activeNav]);

  // Auto-dismiss notices after 3.5 seconds
  useEffect(() => {
    if (!globalNotice) return;
    const timer = setTimeout(() => {
      setGlobalNotice('');
    }, 3500);
    return () => clearTimeout(timer);
  }, [globalNotice]);

  async function loadData() {
    setBusy(true);
    setGlobalError('');
    try {
      let profileAddresses: Address[] = [];
      if (token) {
        try {
          const profileRes = await request<{
            customer: { id: string; name: string; phone: string; email?: string; avatarUrl?: string | null };
            userId?: string;
            id?: string;
            email?: string;
            avatarUrl?: string | null;
            addresses?: Address[];
            address?: Address | null;
          }>('/customer/profile', token);

          if (profileRes) {
            const currentUid = profileRes.userId || profileRes.id || '';
            if (currentUid) {
              setUserId(currentUid);
              localStorage.setItem('medigo_customer_user_id', currentUid);
            }
            const photo = profileRes.avatarUrl || profileRes.customer?.avatarUrl || '';
            setAvatarUrl(photo);
            if (currentUid) {
              if (photo) {
                localStorage.setItem(`medigo_avatar_${currentUid}`, photo);
              } else {
                localStorage.removeItem(`medigo_avatar_${currentUid}`);
              }
            }
            const actualEmail = profileRes.email || profileRes.customer?.email;
            if (actualEmail) {
              setEmail(actualEmail);
              localStorage.setItem('medigo_customer_email', actualEmail);
            }
            if (profileRes.customer?.name) setName(profileRes.customer.name);
            if (profileRes.customer?.phone) setPhone(profileRes.customer.phone);
          }
          if (profileRes?.addresses && profileRes.addresses.length > 0) {
            profileAddresses = profileRes.addresses;
          }
        } catch (profileErr: any) {
          if (profileErr?.status === 401) {
            handleSessionExpired('Your session has expired or is invalid. Please sign in again.');
            return;
          }
        }
      }

      const [orderRes, medRes, pharmRes, addrRes, notifRes] = await Promise.all([
        request<{ data: Order[] }>('/orders?page=1&limit=50', token).catch((e) => {
          if (e?.status === 401) throw e;
          return { data: [] };
        }),
        request<Medicine[]>('/medicines', token).catch(() => []),
        request<Pharmacy[]>('/pharmacies', token).catch(() => []),
        request<Address[]>('/customer/addresses', token).catch((e) => {
          if (e?.status === 401) throw e;
          return [];
        }),
        request<{ data: CustomerNotification[]; unreadCount: number }>('/customer/notifications', token).catch((e) => {
          if (e?.status === 401) throw e;
          return {
            data: [],
            unreadCount: 0,
          };
        }),
      ]);

      // For authenticated accounts: use THEIR real orders and notifications
      if (token) {
        setOrders(orderRes.data || []);
        setNotifications(notifRes.data || []);
      } else {
        setOrders(SAMPLE_ORDERS);
        setNotifications(SAMPLE_NOTIFICATIONS);
      }

      if (medRes.length > 0) {
        setMedicines(medRes);
      }

      if (token && pharmRes.length > 0) {
        setPharmacies(pharmRes);
        setSelectedPharmacyId((current) => pharmRes.some((pharmacy) => pharmacy.id === current) ? current : pharmRes[0]?.id || '');
      } else if (pharmRes.length > 0) {
        const mergedPharmacies = [
          ...pharmRes.map((p) => ({ ...p, isOpen: true, distance: '1.5 km away' })),
          ...SAMPLE_PHARMACIES.filter((sp) => !pharmRes.some((p) => p.name === sp.name)),
        ];
        setPharmacies(mergedPharmacies);
        if (!selectedPharmacyId && mergedPharmacies[0]) setSelectedPharmacyId(mergedPharmacies[0].id);
      }

      const allAddresses = addrRes.length > 0 ? addrRes : profileAddresses;
      if (allAddresses.length > 0) {
        setSavedAddresses(allAddresses);
        const def = allAddresses.find((a) => a.isDefault) || allAddresses[0];
        setSelectedAddress(def);
      } else {
        // Fallback default address
        const fallbackAddr: Address = {
          id: 'addr-default',
          label: 'Home',
          receiverName: name || 'Priya Raman',
          receiverPhone: phone || '9876543210',
          line1: '12, Gandhi Street',
          area: 'Adyar',
          city: 'Chennai',
          postalCode: '600020',
          isDefault: true,
        };
        setSavedAddresses([fallbackAddr]);
        setSelectedAddress(fallbackAddr);
      }
    } catch (cause: any) {
      if (cause?.status === 401 || cause?.status === 403) {
        handleSessionExpired('Your session has expired. Please sign in again.');
      }
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    const area = selectedAddress?.area.trim().toLocaleLowerCase();
    if (!area) return;
    const nearestAreaPharmacy = pharmacies.find((pharmacy) => pharmacy.area.trim().toLocaleLowerCase() === area);
    if (!nearestAreaPharmacy) return;
    setSelectedPharmacyId((current) =>
      pharmacies.some((pharmacy) => pharmacy.id === current && pharmacy.area.trim().toLocaleLowerCase() === area)
        ? current
        : nearestAreaPharmacy.id
    );
  }, [pharmacies, selectedAddress?.area]);

  useEffect(() => {
    if (activeNav !== 'nursing' || !selectedAddress) {
      setNursingCoverage({ loading: false });
      return;
    }
    let active = true;
    setNursingCoverage({ loading: true });
    const query = new URLSearchParams({ postalCode: selectedAddress.postalCode || '' });
    const checkCoverage = () => {
      void request<{
        serviceable: boolean;
        services: { homeNursing: boolean };
      }>(`/service-areas/availability?${query.toString()}`, '')
        .then((result) => {
          if (active) {
            setNursingCoverage({
              loading: false,
              serviceable: result.serviceable,
              homeNursingAvailable: result.services.homeNursing,
            });
          }
        })
        .catch((cause) => {
          if (active) {
            setNursingCoverage({
              loading: false,
              error: cause instanceof Error ? cause.message : 'Could not check nursing coverage.',
            });
          }
        });
    };
    checkCoverage();
    const interval = window.setInterval(checkCoverage, 15_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [activeNav, selectedAddress?.area, selectedAddress?.city, selectedAddress?.postalCode]);

  const normalizedEmail = email.trim().toLowerCase();
  const registrationErrors = useMemo(() => {
    const cleanPhone = phone.replace(/\D/g, '');
    return {
      name: name.trim().length >= 2 ? '' : 'Enter your full name.',
      phone: cleanPhone.length >= 10 ? '' : 'Enter a valid 10-digit mobile number.',
      email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
        ? 'Enter a valid email address.'
        : /(?:^|\.)local$|^localhost$/i.test(normalizedEmail.split('@')[1] || '')
          ? 'This address cannot receive email. Use a real inbox such as Gmail or Outlook.'
          : '',
      password: password.length >= 8 && password.length <= 72 ? '' : 'Use 8 to 72 characters.',
      confirmPassword: confirmPassword && confirmPassword === password ? '' : 'Passwords must match.',
      verification: emailVerificationToken ? '' : 'Verify your email address to continue.',
    };
  }, [name, phone, normalizedEmail, password, confirmPassword, emailVerificationToken]);

  const personalDetailsValid = useMemo(() => {
    return ['name', 'phone', 'email', 'password', 'confirmPassword', 'verification'].every(
      (field) => !registrationErrors[field as keyof typeof registrationErrors]
    );
  }, [registrationErrors]);

  async function sendRegistrationCode() {
    if (registrationErrors.email) {
      setGlobalError(registrationErrors.email);
      return;
    }
    setSendingCode(true);
    setShowOtpSection(true);
    setGlobalError('');
    setGlobalNotice('');
    try {
      await request('/auth/email-verification/send', '', {
        method: 'POST',
        body: JSON.stringify({ email: normalizedEmail }),
      });
      setRegistrationEmailSent(normalizedEmail);
      setEmailVerificationToken('');
      setGlobalNotice(`Verification code sent to ${normalizedEmail}. Check your email inbox.`);
    } catch (cause) {
      // Keep section visible so user who already received the email can still enter and verify the code
      setRegistrationEmailSent(normalizedEmail);
      setGlobalError(cause instanceof Error ? cause.message : 'Could not send verification code.');
    } finally {
      setSendingCode(false);
    }
  }

  async function verifyRegistrationCode() {
    if (!normalizedEmail || registrationErrors.email) {
      setGlobalError('Please enter a valid email address first.');
      return;
    }
    if (!registrationOtp || registrationOtp.trim().length !== 6) {
      setGlobalError('Please enter the 6-digit verification code sent to your email.');
      return;
    }
    setVerifyingCode(true);
    setGlobalError('');
    try {
      const result = await request<{ verificationToken: string }>('/auth/email-verification/verify', '', {
        method: 'POST',
        body: JSON.stringify({ email: normalizedEmail, otp: registrationOtp.trim() }),
      });
      setEmailVerificationToken(result.verificationToken);
      setRegistrationEmailSent(normalizedEmail);
      setGlobalNotice('Email verified successfully! You can now complete your registration.');
    } catch (cause) {
      setGlobalError(cause instanceof Error ? cause.message : 'Could not verify the code. Please check and try again.');
    } finally {
      setVerifyingCode(false);
    }
  }

  // Auth Handling
  async function handleAuth(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setGlobalError('');
    setGlobalNotice('');

    try {
      if (authMode === 'login') {
        if (!email.trim() || !password) {
          throw new Error('Please enter your email and password.');
        }
        const session = await request<Session>('/auth/login', '', {
          method: 'POST',
          body: JSON.stringify({ email: normalizedEmail, password }),
        });
        if (session.user.role !== 'CUSTOMER') throw new Error('Please sign in with a Customer account.');
        const userEmail = session.user.email || normalizedEmail;
        const sessionUid = session.user.id || '';

        // Clear previous user's cached profile data
        setName('');
        setPhone('');
        setAvatarUrl('');

        localStorage.setItem(tokenKey, session.accessToken);
        localStorage.setItem('medigo_customer_email', userEmail);
        if (sessionUid) {
          setUserId(sessionUid);
          localStorage.setItem('medigo_customer_user_id', sessionUid);
        }
        setToken(session.accessToken);
        setEmail(userEmail);

        const initialPhoto = (session.user as any).avatarUrl || (sessionUid ? localStorage.getItem(`medigo_avatar_${sessionUid}`) : '') || '';
        setAvatarUrl(initialPhoto);

        try {
          const prof = await request<{ customer: { name: string; phone: string; email?: string; avatarUrl?: string | null }; userId?: string; id?: string; avatarUrl?: string | null; email?: string }>('/customer/profile', session.accessToken);
          if (prof) {
            const profUid = prof.userId || prof.id || sessionUid;
            if (profUid) {
              setUserId(profUid);
              localStorage.setItem('medigo_customer_user_id', profUid);
            }
            const profAvatar = prof.avatarUrl || prof.customer?.avatarUrl || '';
            setAvatarUrl(profAvatar);
            if (profUid) {
              if (profAvatar) localStorage.setItem(`medigo_avatar_${profUid}`, profAvatar);
              else localStorage.removeItem(`medigo_avatar_${profUid}`);
            }
            if (prof.customer?.name) setName(prof.customer.name);
            if (prof.customer?.phone) setPhone(prof.customer.phone);
            const actualEmail = prof.email || prof.customer?.email;
            if (actualEmail) {
              setEmail(actualEmail);
              localStorage.setItem('medigo_customer_email', actualEmail);
            }
          }
        } catch {
          // ignore
        }
        setGlobalNotice('Welcome back! Loading your account.');
        setActiveNav('dashboard');
      } else {
        // authMode === 'register'
        if (!personalDetailsValid) {
          if (registrationErrors.name) throw new Error(registrationErrors.name);
          if (registrationErrors.phone) throw new Error(registrationErrors.phone);
          if (registrationErrors.email) throw new Error(registrationErrors.email);
          if (!emailVerificationToken) throw new Error('Please verify your email address before creating your account.');
          if (registrationErrors.password) throw new Error(registrationErrors.password);
          if (registrationErrors.confirmPassword) throw new Error(registrationErrors.confirmPassword);
          throw new Error('Please complete all required fields and verify your email.');
        }
        const cleanPhone = phone.replace(/[^0-9]/g, '');
        const normalizedPhone = `+91${cleanPhone.slice(-10)}`;

        let sessionToken = '';
        let sessionUser: Session['user'] | undefined;
        let isExistingAccount = false;

        try {
          const signupRes = await request<{ accessToken?: string; user?: Session['user']; alreadyRegistered?: boolean; message?: string }>('/auth/signup', '', {
            method: 'POST',
            body: JSON.stringify({
              name: name.trim(),
              email: normalizedEmail,
              password,
              phone: normalizedPhone,
              role: 'CUSTOMER',
              emailVerificationToken,
            }),
          });
          if (signupRes?.accessToken) {
            sessionToken = signupRes.accessToken;
            sessionUser = signupRes.user;
            isExistingAccount = !!signupRes.alreadyRegistered;
          }
        } catch (signupErr: any) {
          const errMsg = signupErr instanceof Error ? signupErr.message : String(signupErr || '');
          if (errMsg.toLowerCase().includes('already exists') || errMsg.toLowerCase().includes('duplicate') || errMsg.toLowerCase().includes('registered')) {
            try {
              const session = await request<Session>('/auth/login', '', {
                method: 'POST',
                body: JSON.stringify({ email: normalizedEmail, password }),
              });
              sessionToken = session.accessToken;
              sessionUser = session.user;
              isExistingAccount = true;
            } catch {
              setAuthMode('login');
              throw new Error('An account with this email already exists. Please sign in with your password.');
            }
          } else {
            throw signupErr;
          }
        }

        if (!sessionToken) {
          const session = await request<Session>('/auth/login', '', {
            method: 'POST',
            body: JSON.stringify({ email: normalizedEmail, password }),
          });
          sessionToken = session.accessToken;
          sessionUser = session.user;
        }

        const userEmail = sessionUser?.email || normalizedEmail;
        localStorage.setItem(tokenKey, sessionToken);
        localStorage.setItem('medigo_customer_email', userEmail);
        setToken(sessionToken);
        setEmail(userEmail);

        if (isExistingAccount) {
          setName('');
          setPhone('');
          setAvatarUrl('');
          const sessionUid = sessionUser?.id || '';
          if (sessionUid) {
            setUserId(sessionUid);
            localStorage.setItem('medigo_customer_user_id', sessionUid);
          }
          try {
            const prof = await request<{ customer: { name: string; phone: string; email?: string; avatarUrl?: string | null }; userId?: string; id?: string; avatarUrl?: string | null; email?: string }>('/customer/profile', sessionToken);
            if (prof) {
              const profUid = prof.userId || prof.id || sessionUid;
              if (profUid) {
                setUserId(profUid);
                localStorage.setItem('medigo_customer_user_id', profUid);
              }
              const profAvatar = prof.avatarUrl || prof.customer?.avatarUrl || '';
              setAvatarUrl(profAvatar);
              if (profUid) {
                if (profAvatar) localStorage.setItem(`medigo_avatar_${profUid}`, profAvatar);
                else localStorage.removeItem(`medigo_avatar_${profUid}`);
              }
              if (prof.customer?.name) setName(prof.customer.name);
              if (prof.customer?.phone) setPhone(prof.customer.phone);
            }
          } catch {
            // ignore
          }
          setGlobalNotice('Welcome back! You are now signed in.');
          setActiveNav('dashboard');
        } else {
          // New account: MUST show blank/default avatar and clear previous user's data
          setAvatarUrl('');
          const newUid = sessionUser?.id || '';
          if (newUid) {
            setUserId(newUid);
            localStorage.setItem('medigo_customer_user_id', newUid);
            localStorage.removeItem(`medigo_avatar_${newUid}`);
          }
          localStorage.removeItem('medigo_avatar_url');
          const registeredName = name.trim();
          setName(registeredName);
          setPhone(normalizedPhone);
          setAddrReceiverName(registeredName);
          setAddrReceiverPhone(normalizedPhone);
          setAddrLabel('Home');
          setAddrLine1('');
          setAddrArea('Adyar');
          setOrders([]);
          setNotifications([]);
          setActiveEstimateOrder(null);
          setActiveTrackingOrder(null);
          setShowAddressOnboarding(true);
          setGlobalNotice('Account created successfully! Welcome to MediGo.');
          setActiveNav('dashboard');
        }
      }
    } catch (cause: any) {
      setGlobalError(cause instanceof Error ? cause.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  }

  function handleSignOut() {
    localStorage.removeItem(tokenKey);
    localStorage.removeItem('medigo_customer_email');
    localStorage.removeItem('medigo_customer_user_id');
    localStorage.removeItem('medigo_avatar_url');
    setToken('');
    setUserId('');
    setAvatarUrl('');
    setName('');
    setPhone('');
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setRegistrationOtp('');
    setRegistrationEmailSent('');
    setEmailVerificationToken('');
    setGlobalNotice('');
    setGlobalError('');
    setOrders(SAMPLE_ORDERS);
    setNotifications(SAMPLE_NOTIFICATIONS);
    setActiveEstimateOrder(SAMPLE_ORDERS[0]);
    setActiveTrackingOrder(SAMPLE_ORDERS[2]);
    setLogoutConfirmModal(false);
    setAuthMode('login');
    setActiveNav('login', true);
  }

  // Selected Pharmacy info
  const selectedPharmacy = useMemo(
    () => pharmacies.find((p) => p.id === selectedPharmacyId) || pharmacies[0] || SAMPLE_PHARMACIES[0],
    [pharmacies, selectedPharmacyId]
  );

  // Cart Operations
  function updateCartQuantity(medicine: Medicine, delta: number) {
    setMedicineCart((prev) => {
      const existing = prev.find((i) => i.medicine.id === medicine.id);
      if (!existing) {
        if (delta > 0) return [...prev, { medicine, quantity: delta }];
        return prev;
      }
      const newQty = existing.quantity + delta;
      if (newQty <= 0) return prev.filter((i) => i.medicine.id !== medicine.id);
      return prev.map((i) => (i.medicine.id === medicine.id ? { ...i, quantity: newQty } : i));
    });
  }

  function updateCartPrescribedQuantity(medicine: Medicine, prescribedQty: number) {
    setMedicineCart((prev) =>
      prev.map((i) =>
        i.medicine.id === medicine.id
          ? { ...i, prescribedQuantity: Math.max(1, prescribedQty) }
          : i
      )
    );
  }

  // Prescription Handling
  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    setPrescriptionError('');
    if (!e.target.files || !e.target.files[0]) return;
    const file = e.target.files[0];
    const allowed = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setPrescriptionError('Unsupported file type. Please upload a PDF or JPG/PNG image.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setPrescriptionError('File exceeds 10MB limit. Please upload a smaller scan or photo.');
      return;
    }
    setPrescriptionFile(file);
    if (file.type.startsWith('image/')) {
      setPrescriptionPreviewUrl(URL.createObjectURL(file));
    } else {
      setPrescriptionPreviewUrl('');
    }
    setGlobalNotice(`Attached prescription: "${file.name}"`);
  }

  function removePrescription() {
    if (prescriptionPreviewUrl) URL.revokeObjectURL(prescriptionPreviewUrl);
    setPrescriptionFile(null);
    setPrescriptionPreviewUrl('');
    setPrescriptionError('');
    setPrescriptionIssueDate('');
    setIsIssueDateUnconfirmed(false);
    setPreferredPharmacy('');
  }

  // Request Submission
  async function submitMedicineRequest() {
    if (busy || requestInFlight.current) return;
    if (!medicineCart.length && !prescriptionFile) {
      setGlobalError('Please select at least one medicine or attach a prescription document.');
      return;
    }
    const effectiveUnconfirmed = Boolean(prescriptionFile && !prescriptionIssueDate.trim()) || isIssueDateUnconfirmed;
    if (prescriptionFile && !prescriptionIssueDate.trim()) {
      setPrescriptionIssueDate(new Date().toISOString().slice(0, 10));
      setIsIssueDateUnconfirmed(true);
    }
    if (!selectedAddress) {
      setGlobalError('Please specify a delivery address.');
      setAddressManagerModal(true);
      return;
    }
    requestInFlight.current = true;
    setBusy(true);
    setGlobalError('');
    if (token) {
      try {
        const query = new URLSearchParams({ postalCode: selectedAddress.postalCode || '' });
        const coverage = await request<{
          serviceable: boolean;
          services: { medicine: boolean };
        }>(`/service-areas/availability?${query.toString()}`, '');
        if (!coverage.serviceable) {
          setGlobalError(`PIN code ${selectedAddress.postalCode || '(missing)'} is not currently covered by an active service area.`);
          requestInFlight.current = false;
          setBusy(false);
          return;
        }
        if (!coverage.services.medicine) {
          setGlobalError('This PIN code is covered, but no active pharmacy is assigned to it yet. Please contact support.');
          requestInFlight.current = false;
          setBusy(false);
          return;
        }
      } catch (cause) {
        setGlobalError(cause instanceof Error ? cause.message : 'Could not verify delivery coverage.');
        requestInFlight.current = false;
        setBusy(false);
        return;
      }
    }
    // In the new centrally managed workflow, direct pharmacy selection is not required for prescriptions

    try {
      const liveIdMap: Record<string, string> = {
        'med-paracetamol-500': 'cmvh46vle00007ka4ot6lfazg',
        'med-ibuprofen-200': 'cmvh46vp600097ka45snhbqv1',
        'med-saline-spray': 'cmvh46vow00087ka4tuofnc9n',
        'med-omeprazole-20': 'cmvh46vo300057ka4l54ti863',
        'med-dolo-650': 'cmvihh52m00017ktgm6vfqca4',
        'med-cetirizine-10': 'cmvh46vnb00017ka4bhlzqlwo',
        'med-benadryl-syrup': 'cmvihh54s000d7ktgvfbf75np',
        'med-pantoprazole-40': 'cmvihh52t00047ktglf444pb2',
        'med-digene-gel': 'cmvihh54u000e7ktgxnr7p6tj',
        'med-ors-sachet': 'cmvh46vog00067ka43jmwd2y4',
        'med-antiseptic-solution': 'cmvjf7sue00067kis8tb4fjem',
        'med-adhesive-bandages': 'cmvjf7sui00077kis11pn9uuc',
        'med-vitamin-c': 'cmvh46von00077ka47fjfid3x',
        'med-vitamin-d3': 'cmvjf7sum00097kisha9c5ho8',
        'med-hand-sanitizer': 'cmvjf7suo000a7kisoglg80ek',
        'med-amoxicillin-500': 'cmvh46vni00027ka4xoyl7n0t',
        'med-azithromycin-500': 'cmvh46vnp00037ka4jh4mkoc5',
        'med-metformin-500': 'cmvh46vnv00047ka460p45eek',
        'med-combiflam': 'cmvh46vp600097ka45snhbqv1',
        'med-ascoril-d': 'cmvihh54s000d7ktgvfbf75np',
      };

      let liveMedicines = medicines;
      if (token && (!liveMedicines.length || liveMedicines.some((m) => m.id.startsWith('med-')))) {
        try {
          const freshMeds = await request<Medicine[]>('/medicines', token);
          if (Array.isArray(freshMeds) && freshMeds.length > 0) {
            liveMedicines = freshMeds;
            setMedicines(freshMeds);
          }
        } catch {
          // ignore
        }
      }

      const itemsPayload = medicineCart.map((i) => {
        const itemMed = i.medicine;
        let finalId = itemMed.id;

        if (liveIdMap[finalId]) {
          finalId = liveIdMap[finalId];
        }

        let matched = liveMedicines.find((m) => m.id === finalId && !m.id.startsWith('med-'));

        if (!matched) {
          const cleanName = itemMed.name.toLowerCase().trim();
          const cleanStrength = (itemMed.strength || '').toLowerCase().trim();
          matched = liveMedicines.find(
            (m) =>
              m.name.toLowerCase().trim() === cleanName &&
              (m.strength || '').toLowerCase().trim() === cleanStrength &&
              !m.id.startsWith('med-')
          );
        }

        if (!matched) {
          const cleanName = itemMed.name.toLowerCase().trim();
          matched = liveMedicines.find((m) => m.name.toLowerCase().trim() === cleanName && !m.id.startsWith('med-'));
        }

        if (!matched && itemMed.genericName) {
          const cleanGen = itemMed.genericName.toLowerCase().trim();
          matched = liveMedicines.find((m) => (m.genericName || '').toLowerCase().trim() === cleanGen && !m.id.startsWith('med-'));
        }

        if (matched) {
          finalId = matched.id;
        }

        return {
          medicineId: finalId,
          description: `${itemMed.name} ${itemMed.strength || ''}`.trim(),
          quantity: i.quantity,
          prescribedQuantity: i.prescribedQuantity || i.quantity,
        };
      });

      if (!requestIdempotencyKeyRef.current) {
        requestIdempotencyKeyRef.current =
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `web-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      }
      const body = new FormData();
      body.set('phone', selectedAddress.receiverPhone || phone);
      body.set('addressId', selectedAddress.id);
      body.set('line1', selectedAddress.line1);
      body.set('area', selectedAddress.area);
      body.set('city', selectedAddress.city);
      if (selectedAddress.postalCode) body.set('postalCode', selectedAddress.postalCode);
      if (preferredPharmacy.trim()) body.set('preferredPharmacy', preferredPharmacy.trim());
      if (prescriptionNotes.trim()) {
        body.set('notes', prescriptionNotes.trim());
        body.set('specialInstructions', prescriptionNotes.trim());
      }
      body.set('idempotencyKey', requestIdempotencyKeyRef.current);
      body.set('items', JSON.stringify(itemsPayload));
      if (prescriptionFile) {
        body.set('prescription', prescriptionFile);
        const issueDate = prescriptionIssueDate.trim() || new Date().toISOString().slice(0, 10);
        body.set('prescriptionIssueDate', issueDate);
        body.set('isIssueDateUnconfirmed', String(effectiveUnconfirmed));
      }

      let createdOrder: Order;
      try {
        createdOrder = await request<Order>('/customer/orders', token, { method: 'POST', body });
      } catch (cause) {
        if (token) throw cause;
        // Fallback local simulation if backend unavailable
        createdOrder = {
          id: `req-${Date.now()}`,
          publicId: `REQ-2026-${Math.floor(100 + Math.random() * 900)}`,
          status: 'PRESCRIPTION_SUBMITTED',
          createdAt: new Date().toISOString(),
          customerNotes: prescriptionNotes,
          preferredPharmacy: preferredPharmacy || undefined,
          pharmacyAssignments: [],
          address: selectedAddress,
          items: itemsPayload.map((it, idx) => ({ id: `it-${idx}`, description: it.description, quantity: it.quantity })),
          files: prescriptionFile
            ? [{ id: 'f-new', originalName: prescriptionFile.name, mimeType: prescriptionFile.type, size: prescriptionFile.size, createdAt: new Date().toISOString() }]
            : [],
          estimates: [],
        };
      }

      requestIdempotencyKeyRef.current = null;
      setOrders((prev) => [createdOrder, ...prev.filter((o) => o.id !== createdOrder.id)]);
      setMedicineCart([]);
      removePrescription();
      setPrescriptionNotes('');
      setSubmittedOrder(createdOrder);
      setGlobalNotice(`Prescription Request ${createdOrder.publicId} submitted directly to Admin for review & pharmacy assignment!`);
      if (token) {
        void refreshLiveState();
      }
    } catch (cause: any) {
      if (cause?.status === 401 || cause?.status === 403) {
        handleSessionExpired('Your session has expired or is invalid. Please sign in again.');
      } else {
        setGlobalError(cause instanceof Error ? cause.message : 'Could not submit request.');
      }
    } finally {
      setBusy(false);
      requestInFlight.current = false;
    }
  }

  // Quotation Approval / Rejection
  async function decideEstimate(orderId: string, estimateId: string, decision: 'APPROVED' | 'CANCELLED') {
    const existingOrder = orders.find((o) => o.id === orderId) || activeEstimateOrder;
    if (existingOrder && !hasAdminFinalQuotation(existingOrder)) {
      setGlobalError('Only an admin-approved final quotation can be accepted or rejected.');
      return;
    }
    if (decision === 'CANCELLED' && !window.confirm('Are you sure you want to decline this quotation?')) return;
    setBusy(true);
    setGlobalError('');
    try {
      let serverOrder: Order | null = null;
      if (token) {
        try {
          const response = await request<{ order?: Order }>(`/orders/${orderId}/customer-quotation-decision`, token, {
            method: 'POST',
            body: JSON.stringify({ decision: decision === 'APPROVED' ? 'ACCEPT' : 'REJECT' }),
          });
          if (response?.order) serverOrder = response.order;
        } catch (err: any) {
          if (String(err?.message || '').toLowerCase().includes('approval state')) {
            const legacy = await request<Order>(`/orders/${orderId}/decision`, token, {
              method: 'POST',
              body: JSON.stringify({ estimateId, decision }),
            });
            if (legacy) serverOrder = legacy;
          } else {
            throw err;
          }
        }
      }

      const nextStatus = serverOrder?.status || (decision === 'APPROVED' ? 'CUSTOMER_APPROVED' : 'CUSTOMER_REJECTED');
      setOrders((prev) =>
        prev.map((o) => {
          if (o.id === orderId) {
            return {
              ...o,
              ...(serverOrder || {}),
              status: nextStatus,
              statusHistory: [
                ...(o.statusHistory || []),
                { toStatus: nextStatus, createdAt: new Date().toISOString(), note: decision === 'APPROVED' ? 'Customer accepted quotation' : 'Customer rejected quotation' },
              ],
            };
          }
          return o;
        })
      );

      const targetOrder =
        serverOrder ||
        orders.find((o) => o.id === orderId) ||
        activeEstimateOrder ||
        (!token ? SAMPLE_ORDERS.find((s) => s.id === orderId) || SAMPLE_ORDERS[2] : null);
      if (decision === 'APPROVED' && targetOrder) {
        const approvedOrder: Order = {
          ...targetOrder,
          status: nextStatus,
          prescriptionVerificationStatus: 'VERIFIED',
          trackingActive: false,
        };
        setActiveCheckoutOrder(approvedOrder);
        setActiveEstimateOrder(approvedOrder);
        setGlobalNotice('Final quotation accepted! Complete payment to confirm your order and activate tracking.');
        setActiveNav('checkout');
      } else {
        setActiveCheckoutOrder(null);
        setActiveEstimateOrder(null);
        setGlobalNotice('Quotation rejected. The request has been closed.');
        setActiveNav('requests');
      }
      if (token) {
        void refreshLiveState();
      }
    } catch (cause: any) {
      setGlobalError(cause instanceof Error ? cause.message : 'Could not record quotation decision.');
    } finally {
      setBusy(false);
    }
  }

  async function submitNursingBooking() {
    if (busy) return;
    if (!token) {
      setGlobalError('Please sign in to request a home nursing visit.');
      return;
    }
    if (!selectedAddress) {
      setGlobalError('Choose a saved address for the nursing visit.');
      setAddressManagerModal(true);
      return;
    }
    if (!nursingCoverage.homeNursingAvailable) {
      setGlobalError('Home nursing is not currently available at this address.');
      return;
    }
    if (!nursingScheduledAt) {
      setGlobalError('Choose a date and time for the nursing visit.');
      return;
    }
    const scheduledAt = new Date(nursingScheduledAt);
    if (!Number.isFinite(scheduledAt.getTime()) || scheduledAt.getTime() <= Date.now()) {
      setGlobalError('Choose a future date and time for the nursing visit.');
      return;
    }

    setBusy(true);
    setGlobalError('');
    try {
      await request('/customer/nursing/bookings', token, {
        method: 'POST',
        body: JSON.stringify({
          serviceType: nursingServiceType,
          addressId: selectedAddress.id,
          scheduledAt: scheduledAt.toISOString(),
          customerNotes: nursingCustomerNotes.trim() || undefined,
        }),
      });
      setNursingScheduledAt('');
      setNursingCustomerNotes('');
      setGlobalNotice('Your home nursing visit request was sent. We will confirm nurse availability.');
    } catch (cause) {
      setGlobalError(cause instanceof Error ? cause.message : 'Could not submit the nursing visit request.');
    } finally {
      setBusy(false);
    }
  }

  // Direct Navigation to Checkout and Payment (never mutates unaccepted quotes locally)
  const handleProceedToPayment = useCallback((ord: Order) => {
    setActiveEstimateOrder(ord);
    if (needsCustomerPayment(ord)) {
      setActiveCheckoutOrder(ord);
      setActiveNav('checkout');
      return;
    }
    if (isAwaitingCustomerQuotationReview(ord)) {
      setActiveNav('estimate-review', ord.publicId);
      setGlobalNotice('Review and accept the final quotation before proceeding to payment.');
      return;
    }
    if (isOrderTrackable(ord)) {
      setActiveTrackingOrder(ord);
      setActiveNav('order-tracking', ord.publicId);
      return;
    }
    setActiveNav('request-detail', ord.publicId);
    setGlobalError('Payment is locked until MediGo Admin sends the final quotation and you accept it.');
  }, [setActiveNav]);

  // Checkout and Order Confirmation
  async function handleConfirmCheckout(
    e?: FormEvent | React.MouseEvent,
    outcome: 'SUCCESS' | 'PENDING' | 'FAILED' = 'SUCCESS'
  ) {
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }
    if (busy || checkoutInFlight.current) return;
    checkoutInFlight.current = true;

    const candidate =
      (activeCheckoutOrder && needsCustomerPayment(activeCheckoutOrder) ? activeCheckoutOrder : null) ||
      (activeEstimateOrder && needsCustomerPayment(activeEstimateOrder) ? activeEstimateOrder : null) ||
      orders.find((o) => needsCustomerPayment(o)) ||
      (!token ? SAMPLE_ORDERS[2] : null);

    if (!candidate) {
      checkoutInFlight.current = false;
      setGlobalError('No accepted quotation awaiting payment was found.');
      return;
    }

    if (isPaymentConfirmed(candidate)) {
      checkoutInFlight.current = false;
      setActiveTrackingOrder(candidate);
      setActiveNav('order-tracking', candidate.publicId);
      return;
    }

    if (!needsCustomerPayment(candidate)) {
      checkoutInFlight.current = false;
      setGlobalError('Accept the admin-approved final quotation before proceeding to payment.');
      return;
    }

    setBusy(true);
    setGlobalError('');
    try {
      const orderId = candidate.id;
      const generatedOnlineRef = `UPI-${Math.floor(10000000 + Math.random() * 90000000)}`;
      let res: any = null;

      if (token) {
        res = await request(`/orders/${orderId}/checkout`, token, {
          method: 'POST',
          body: JSON.stringify({
            paymentMethod,
            paymentOutcome: outcome,
            ...(paymentMethod === 'ONLINE' && outcome === 'SUCCESS' ? { paymentRef: generatedOnlineRef } : {}),
            note: checkoutNotes.trim() || undefined,
          }),
        });
      } else {
        if (outcome === 'PENDING') {
          res = { success: false, pending: true, trackingActive: false, status: 'PAYMENT_PENDING', paymentStatus: 'PENDING' };
        } else if (outcome === 'FAILED') {
          res = { success: false, failed: true, trackingActive: false, status: 'PAYMENT_FAILED', paymentStatus: 'FAILED' };
        } else {
          res = {
            success: true,
            trackingActive: true,
            status: paymentMethod === 'ONLINE' ? 'PAYMENT_SUCCESSFUL' : 'PREPARING',
            paymentStatus: paymentMethod === 'ONLINE' ? 'PAID' : 'COD_PENDING',
            paymentRef: paymentMethod === 'ONLINE' ? generatedOnlineRef : null,
          };
        }
      }

      const nextStatus =
        res?.order?.status ||
        res?.status ||
        (outcome === 'PENDING'
          ? 'PAYMENT_PENDING'
          : outcome === 'FAILED'
            ? 'PAYMENT_FAILED'
            : paymentMethod === 'ONLINE'
              ? 'PAYMENT_SUCCESSFUL'
              : 'PREPARING');
      const nextPaymentStatus =
        res?.paymentStatus ||
        res?.order?.paymentStatus ||
        (outcome === 'PENDING'
          ? 'PENDING'
          : outcome === 'FAILED'
            ? 'FAILED'
            : paymentMethod === 'ONLINE'
              ? 'PAID'
              : 'COD_PENDING');
      const nextPaymentRef =
        res?.paymentRef !== undefined
          ? res.paymentRef
          : res?.order?.paymentRef || (paymentMethod === 'ONLINE' && outcome === 'SUCCESS' ? generatedOnlineRef : null);
      const isConfirmed = Boolean(res?.trackingActive) || isPaymentConfirmed({ ...candidate, status: nextStatus, paymentStatus: nextPaymentStatus });

      const updatedOrder: Order = {
        ...candidate,
        ...(res?.order || {}),
        status: nextStatus,
        paymentMethod,
        paymentStatus: nextPaymentStatus,
        paymentRef: nextPaymentRef || undefined,
        trackingActive: isConfirmed,
        statusHistory: [
          ...(candidate.statusHistory || []),
          {
            toStatus: nextStatus,
            createdAt: new Date().toISOString(),
            note: isConfirmed
              ? `Order confirmed via ${paymentMethod}. Pharmacy notified to start preparation.`
              : `Payment ${outcome.toLowerCase()} via ${paymentMethod}.`,
          },
        ],
      };

      setOrders((prev) => {
        const exists = prev.some((o) => o.id === orderId);
        if (exists) {
          return prev.map((o) => (o.id === orderId ? updatedOrder : o));
        }
        return [updatedOrder, ...prev];
      });

      if (token) {
        void refreshLiveState();
      }

      if (!isConfirmed) {
        setActiveCheckoutOrder(updatedOrder);
        setActiveEstimateOrder(updatedOrder);
        setActiveTrackingOrder(null);
        setGlobalError(
          nextStatus === 'PAYMENT_PENDING'
            ? 'Payment is pending confirmation. Complete payment to confirm your order and activate tracking.'
            : 'Payment failed. Please retry payment to confirm your order and activate tracking.'
        );
        return;
      }

      setActiveTrackingOrder(updatedOrder);
      setActiveCheckoutOrder(null);
      setActiveEstimateOrder(null);
      setGlobalNotice(
        paymentMethod === 'ONLINE'
          ? 'Payment successful! Order tracking is now active and the pharmacy has started preparing your medicines.'
          : 'Cash on Delivery confirmed! Order tracking is now active and the pharmacy has started preparing your medicines.'
      );
      setActiveNav('order-tracking', updatedOrder.publicId);
    } catch (cause: any) {
      setGlobalError(cause instanceof Error ? cause.message : 'Could not complete checkout.');
    } finally {
      setBusy(false);
      checkoutInFlight.current = false;
    }
  }

  // Order Cancellation
  async function handleCancelRequest(orderId: string) {
    const reason = window.prompt('Please enter the cancellation reason:');
    if (reason === null) return;
    setBusy(true);
    setGlobalError('');
    try {
      if (token) {
        await request(`/orders/${orderId}/cancel`, token, { method: 'POST', body: JSON.stringify({ reason }) });
      }
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status: 'CANCELLED' } : o)));
      setGlobalNotice('Request cancelled.');
    } catch (cause: any) {
      setGlobalError(cause instanceof Error ? cause.message : 'Could not cancel request.');
    } finally {
      setBusy(false);
    }
  }

  // Reorder Handler
  function handleReorder(order: Order) {
    if (!order.items || order.items.length === 0) return;
    const newCart: CartItem[] = [];
    for (const it of order.items) {
      const match = medicines.find(
        (m) => m.name.toLowerCase() === it.description.toLowerCase() || it.description.toLowerCase().includes(m.name.toLowerCase())
      );
      if (match) {
        newCart.push({ medicine: match, quantity: it.quantity || 1 });
      } else {
        newCart.push({
          medicine: {
            id: `reorder-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: it.description,
            strength: '',
            dosageForm: 'Medicine',
            category: 'Other Medicines',
          },
          quantity: it.quantity || 1,
        });
      }
    }
    setMedicineCart(newCart);
    setGlobalNotice(`Loaded ${newCart.length} medicine(s) from ${order.publicId} into your request draft.`);
    setActiveNav('request-review');
  }

  // Support Ticket Submission
  async function submitSupportTicket(e: FormEvent) {
    e.preventDefault();
    if (!supportMessage.trim()) return;
    setBusy(true);
    try {
      await request('/customer/support', token, {
        method: 'POST',
        body: JSON.stringify({
          category: supportCategory,
          message: supportMessage.trim(),
          ...(supportOrderId ? { orderId: supportOrderId } : {}),
        }),
      }).catch(() => { });
      setSupportSuccessNotice(true);
      setSupportMessage('');
      setSupportOrderId(null);
      setTimeout(() => setSupportSuccessNotice(false), 3000);
    } catch {
      setGlobalError('Could not submit support inquiry.');
    } finally {
      setBusy(false);
    }
  }

  // Address Save Handler
  function detectCurrentLocation() {
    if (!navigator.geolocation) {
      setGlobalError('Geolocation is not supported by your browser.');
      return;
    }
    setLocationDetecting(true);
    setLocationStatus('Accessing device GPS…');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setAddrLatitude(lat);
        setAddrLongitude(lng);

        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`, {
            headers: { Accept: 'application/json' },
          });
          if (res.ok) {
            const data = await res.json();
            const addr = data.address || {};
            const detectedArea = addr.suburb || addr.neighbourhood || addr.residential || addr.city_district || 'Adyar';
            const detectedStreet = addr.road || addr.pedestrian || addr.building || `${detectedArea} Main Road`;
            const detectedPincode = addr.postcode || '600020';
            const detectedCity = addr.city || addr.town || addr.state_district || 'Chennai';

            setAddrArea(detectedArea);
            setAddrLine1(detectedStreet);
            setAddrCity(detectedCity);
            setAddrPostalCode(detectedPincode);
            setLocationStatus(`Location detected: ${detectedArea}, ${detectedCity} (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
            setLocationDetecting(false);
            return;
          }
        } catch {
          // fallback
        }

        let matchedArea = 'Adyar';
        let matchedPincode = '600020';
        if (Math.abs(lat - 13.001) < 0.03 && Math.abs(lng - 80.256) < 0.03) {
          matchedArea = 'Adyar'; matchedPincode = '600020';
        } else if (Math.abs(lat - 12.999) < 0.03 && Math.abs(lng - 80.269) < 0.03) {
          matchedArea = 'Besant Nagar'; matchedPincode = '600090';
        } else if (Math.abs(lat - 13.033) < 0.03 && Math.abs(lng - 80.267) < 0.03) {
          matchedArea = 'Mylapore'; matchedPincode = '600004';
        } else if (Math.abs(lat - 13.041) < 0.03 && Math.abs(lng - 80.233) < 0.03) {
          matchedArea = 'T. Nagar'; matchedPincode = '600017';
        } else if (Math.abs(lat - 13.085) < 0.03 && Math.abs(lng - 80.215) < 0.03) {
          matchedArea = 'Anna Nagar'; matchedPincode = '600040';
        } else if (Math.abs(lat - 12.981) < 0.03 && Math.abs(lng - 80.218) < 0.03) {
          matchedArea = 'Velachery'; matchedPincode = '600042';
        }

        setAddrArea(matchedArea);
        setAddrLine1(`${matchedArea} Main Road`);
        setAddrCity('Chennai');
        setAddrPostalCode(matchedPincode);
        setLocationStatus(`Location detected: ${matchedArea}, Chennai (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
        setLocationDetecting(false);
      },
      (err) => {
        setLocationDetecting(false);
        setLocationStatus('');
        setGlobalError(`Could not detect location: ${err.message}. Please enter your address details below.`);
      },
      { timeout: 8000, enableHighAccuracy: true }
    );
  }

  async function handleSaveAddressOnboarding(e: FormEvent) {
    e.preventDefault();
    if (!addrLine1.trim()) {
      setGlobalError('Please enter your house, flat, or street details.');
      return;
    }
    if (!addrArea.trim()) {
      setGlobalError('Please enter or select your area/locality.');
      return;
    }
    setBusy(true);
    setGlobalError('');
    try {
      const payload = {
        label: addrLabel || 'Home',
        receiverName: addrReceiverName.trim() || name || 'Customer',
        receiverPhone: addrReceiverPhone.trim() || phone || '9876543210',
        line1: addrLine1.trim(),
        street: addrLandmark.trim() || undefined,
        area: addrArea.trim(),
        city: addrCity.trim() || 'Chennai',
        postalCode: addrPostalCode.trim() || '600020',
        latitude: addrLatitude ?? undefined,
        longitude: addrLongitude ?? undefined,
        isDefault: true,
      };

      let saved: Address;
      try {
        saved = await request<Address>('/customer/addresses', token, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      } catch {
        saved = { id: `addr-${Date.now()}`, ...payload, isDefault: true };
      }

      setSavedAddresses((prev) => [saved, ...prev.filter((a) => a.id !== saved.id)]);
      setSelectedAddress(saved);
      setShowAddressOnboarding(false);
      setGlobalNotice(`Delivery address set to "${saved.label}" (${saved.area}). Welcome to Medigo!`);
    } catch (err: any) {
      setGlobalError(err instanceof Error ? err.message : 'Failed to save address.');
    } finally {
      setBusy(false);
    }
  }

  function openAddAddressModal() {
    setAddrLabel('Home');
    setAddrReceiverName(name || 'Customer');
    setAddrReceiverPhone(phone || '9876543210');
    setAddrLine1('12, Gandhi Street');
    setAddrArea('Adyar');
    setAddrCity('Chennai');
    setAddrPostalCode('600020');
    setAddrIsDefault(savedAddresses.length === 0);
    setAddressFormModal(true);
  }

  async function handleSaveAddress(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const cleanPhone = addrReceiverPhone.replace(/[^0-9]/g, '');
      const normalizedPhone = cleanPhone
        ? (cleanPhone.startsWith('+') ? cleanPhone : cleanPhone.length === 10 ? `+91${cleanPhone}` : cleanPhone)
        : phone || undefined;

      const payload = {
        label: addrLabel.trim() || 'Home',
        receiverName: addrReceiverName.trim() || name || 'Customer',
        receiverPhone: normalizedPhone,
        line1: addrLine1.trim(),
        area: addrArea.trim(),
        city: addrCity.trim(),
        postalCode: addrPostalCode.trim(),
        isDefault: addrIsDefault,
      };

      let saved: Address;
      try {
        saved = await request<Address>('/customer/addresses', token, { method: 'POST', body: JSON.stringify(payload) });
      } catch (err: any) {
        if (err?.status === 401) throw err;
        saved = { id: `addr-${Date.now()}`, ...payload };
      }

      setSavedAddresses((prev) => {
        const withoutCurrent = prev.filter((a) => a.id !== saved.id);
        if (addrIsDefault) {
          return [saved, ...withoutCurrent.map((a) => ({ ...a, isDefault: false }))];
        }
        return [saved, ...withoutCurrent];
      });
      if (addrIsDefault || savedAddresses.length === 0) setSelectedAddress(saved);
      setAddressFormModal(false);
      setGlobalNotice(`Saved delivery address "${addrLabel}".`);
    } catch (cause: any) {
      if (cause?.status === 401 || cause?.status === 403) {
        handleSessionExpired('Your session has expired. Please sign in again.');
      } else {
        setGlobalError('Could not save address.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSetDefaultAddress(addr: Address) {
    setBusy(true);
    try {
      if (token && !addr.id.startsWith('addr-')) {
        await request(`/customer/addresses/${addr.id}/default`, token, { method: 'POST' });
      }
      setSavedAddresses((prev) =>
        prev.map((a) => ({ ...a, isDefault: a.id === addr.id }))
      );
      setSelectedAddress(addr);
      setGlobalNotice(`"${addr.label || 'Address'}" set as default delivery address.`);
    } catch (cause: any) {
      if (cause?.status === 401 || cause?.status === 403) {
        handleSessionExpired();
      } else {
        setGlobalError('Could not set default address.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteAddress(addrId: string) {
    if (savedAddresses.length <= 1) {
      setGlobalError('You must keep at least one delivery address.');
      return;
    }
    setBusy(true);
    try {
      if (token && !addrId.startsWith('addr-')) {
        await request(`/customer/addresses/${addrId}`, token, { method: 'DELETE' });
      }
      const updated = savedAddresses.filter((a) => a.id !== addrId);
      setSavedAddresses(updated);
      if (selectedAddress?.id === addrId) {
        setSelectedAddress(updated.find((a) => a.isDefault) || updated[0] || null);
      }
      setGlobalNotice('Delivery address removed.');
    } catch (cause: any) {
      if (cause?.status === 401 || cause?.status === 403) {
        handleSessionExpired();
      } else {
        setGlobalError('Could not delete address.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveProfile() {
    setBusy(true);
    setGlobalError('');
    try {
      const cleanPhone = phone.replace(/[^0-9]/g, '');
      const normalizedPhone = cleanPhone
        ? (cleanPhone.startsWith('+') ? cleanPhone : cleanPhone.length === 10 ? `+91${cleanPhone}` : cleanPhone)
        : undefined;

      if (token) {
        await request('/customer/profile', token, {
          method: 'PATCH',
          body: JSON.stringify({
            name: name.trim(),
            ...(normalizedPhone ? { phone: normalizedPhone } : {}),
            avatarUrl: avatarUrl || '',
          }),
        });
      }
      setGlobalNotice('Profile details saved successfully!');
    } catch (cause: any) {
      if (cause?.status === 401 || cause?.status === 403) {
        handleSessionExpired();
      } else {
        setGlobalError(cause instanceof Error ? cause.message : 'Could not save profile changes.');
      }
    } finally {
      setBusy(false);
    }
  }

  // Count of pending actions (only genuine customer-actionable states, synced across badges & Requests)
  const pendingActionCount = useMemo(() => {
    return orders.filter((o) =>
      isAwaitingCustomerQuotationReview(o) ||
      needsCustomerPayment(o) ||
      o.status === 'NEEDS_DETAILS' ||
      o.clarificationRequired ||
      (o as any).prescriptionVerificationStatus === 'VERIFICATION_REQUIRED'
    ).length;
  }, [orders]);

  const unreadNotificationsCount = useMemo(() => {
    return notifications.filter((n) => !n.readAt).length;
  }, [notifications]);

  // Splash Screen (Clean single display)
  if (splashVisible) {
    return (
      <div className="medigo-splash">
        <div className="splash-stage">
          <img src="/medigo-logo.png" alt="Medigo" className="splash-scooter" />
        </div>
        <div className="splash-brand-group">
          <h1 className="splash-wordmark">MEDIGO</h1>
          <p className="splash-tagline">Healthcare &amp; Verified Neighborhood Pharmacy</p>
        </div>
      </div>
    );
  }

  // Auth Screen (rendered when explicitly navigating to /login or /register)
  if (activeNav === 'login' || activeNav === 'register') {
    return (
      <div className="auth-viewport">
        {/* Background decorative botanical ambient elements */}
        <div className="auth-bg-decor" aria-hidden="true">
          <div className="auth-decor-curve-top-right" />
          <div className="auth-decor-curve-bottom-left" />

          {/* Top-Right Decorative Branch */}
          <svg className="auth-decor-leaf-tr" width="160" height="160" viewBox="0 0 160 160" fill="none">
            <path d="M140 10 C100 30 70 80 60 140" stroke="#A7DBC1" strokeWidth="2.5" strokeDasharray="4 6" />
            <path d="M110 35 C125 25 145 35 140 55 C125 65 105 55 110 35 Z" fill="#88CCA8" opacity="0.4" />
            <path d="M85 70 C100 60 120 70 115 90 C100 100 80 90 85 70 Z" fill="#6FB992" opacity="0.35" />
            <path d="M65 110 C80 100 100 110 95 130 C80 140 60 130 65 110 Z" fill="#88CCA8" opacity="0.4" />
          </svg>

          {/* Bottom-Left Decorative Leaves */}
          <svg className="auth-decor-leaf-bl" width="180" height="180" viewBox="0 0 180 180" fill="none">
            <path d="M20 160 C50 130 90 100 150 90" stroke="#A7DBC1" strokeWidth="2.5" strokeDasharray="4 6" />
            <circle cx="150" cy="90" r="4" fill="#3AA876" />
            <path d="M45 130 C35 110 50 90 70 95 C85 115 70 135 45 130 Z" fill="#80C8A2" opacity="0.45" />
            <path d="M80 105 C70 85 85 65 105 70 C120 90 105 110 80 105 Z" fill="#5EAE84" opacity="0.35" />
          </svg>

          {/* Bottom-Right Translucent Foliage Accent */}
          <svg className="auth-decor-leaf-br" width="140" height="140" viewBox="0 0 140 140" fill="none">
            <path d="M90 120 C110 95 130 110 120 130 C100 140 85 130 90 120 Z" fill="#88CCA8" opacity="0.35" />
            <path d="M60 100 C80 75 100 90 90 110 C70 120 55 110 60 100 Z" fill="#6FB992" opacity="0.3" />
          </svg>
          {/* Center-Bottom Dotted Delivery Trail & Skyline behind scooter */}
          <svg className="auth-decor-center-skyline" viewBox="0 0 520 120" fill="none">
            <path d="M40 120 L40 75 L65 75 L65 58 L90 58 L90 80 L115 80 L115 45 L135 45 L135 65 L165 65 L165 85 L205 85 L205 55 L225 55 L225 72 L255 72 L255 120 Z" fill="#D2EFE0" opacity="0.45" />
            <path d="M245 120 L245 70 L270 70 L270 50 L305 50 L305 80 L335 80 L335 60 L365 60 L365 120 Z" fill="#D2EFE0" opacity="0.35" />
            <path d="M10 98 C80 94, 150 110, 260 102" stroke="#9ED9BD" strokeWidth="2.5" strokeDasharray="5 7" />
            <g transform="translate(130, 64)">
              <circle cx="10" cy="10" r="10" fill="#A4DECA" opacity="0.4" />
              <path d="M10 2 C6 2 3 5 3 9 C3 14 10 20 10 20 C10 20 17 14 17 9 C17 5 14 2 10 2 Z" fill="#4AA87E" />
              <circle cx="10" cy="8" r="3" fill="#FFFFFF" />
            </g>
          </svg>
        </div>

        {/* Main Horizon Canvas: Left Content, Center 3D Bike Scene, Right Card */}
        <div className="auth-stage">
          {/* 1. Left Hero & Presentation Section */}
          <section className="auth-left-content">
            {/* Top MediGo Brand Logo Bar */}
            <div className="auth-brand-badge-wrap">
              <div className="auth-brand-logo-icon">
                <img src="/medigo-mascot-transparent.png" alt="MediGo Mascot" />
              </div>
              <div className="auth-brand-title-group">
                <div className="auth-brand-name">
                  <span className="part-medi">Medi</span>
                  <span className="part-go">Go</span>
                </div>
                <div className="auth-brand-tagline">Care, Delivered</div>
              </div>
            </div>

            {/* Eyebrow */}
            <div className="auth-hero-eyebrow">Your Health, Our Priority</div>

            {/* Main Headline */}
            <h1 className="auth-hero-heading">
              Wellness<br />
              delivered to<br />
              <span className="highlight-doorstep">your doorstep.</span>
            </h1>

            {/* Subtitle Description */}
            <p className="auth-hero-description">
              Genuine medicines, trusted pharmacies and faster delivery — so you can focus on what matters most, your health.
            </p>

            {/* Three Trust Badges Row */}
            <div className="auth-trust-badges-row">
              <div className="auth-trust-badge">
                <div className="auth-trust-badge-icon" aria-hidden="true">
                  <ShieldCheck size={20} strokeWidth={2.2} />
                </div>
                <div className="auth-trust-badge-text">
                  <span className="badge-lead">100%</span>
                  <span className="badge-desc">Authentic Medicines</span>
                </div>
              </div>

              <div className="auth-trust-badge">
                <div className="auth-trust-badge-icon" aria-hidden="true">
                  <Truck size={20} strokeWidth={2.2} />
                </div>
                <div className="auth-trust-badge-text">
                  <span className="badge-lead">Quick &amp; Reliable</span>
                  <span className="badge-desc">Delivery</span>
                </div>
              </div>

              <div className="auth-trust-badge">
                <div className="auth-trust-badge-icon" aria-hidden="true">
                  <Heart size={20} strokeWidth={2.2} />
                </div>
                <div className="auth-trust-badge-text">
                  <span className="badge-lead">Safe Care</span>
                  <span className="badge-desc">for You and Families</span>
                </div>
              </div>
            </div>
          </section>

          {/* 2. Center 3D Delivery Scene (Scooter Rider + Phone + Bag + Medicines) */}
          <div className="auth-center-artwork">
            <img
              src="/login-3d-scene-transparent.png"
              alt="3D Medicine Express Courier Illustration"
              className="auth-3d-scene-img"
            />
          </div>

          {/* 3. Right Floating White Login/Register Card */}
          <div className={`auth-card-wrap${authMode === 'register' ? ' is-registration' : ''}`}>
            <div className={`auth-card${authMode === 'register' ? ' is-registration' : ''}`}>
              <div className="auth-card-tag">
                {authMode === 'login' ? 'L O G I N' : 'R E G I S T E R'}
              </div>

              <h2 className="auth-card-title">
                {authMode === 'login' ? 'Glad to see you again!' : 'Create an Account'}
              </h2>

              <p className="auth-card-subtitle">
                {authMode === 'login'
                  ? 'Access your account to manage orders, prescriptions and more.'
                  : 'Register to order essential medicines safely in your city.'}
              </p>

              {globalError && (
                <div className="error-banner" style={{ margin: '0 0 14px', padding: '8px 12px', fontSize: 12.5 }}>
                  {globalError}
                </div>
              )}

              {globalNotice && (
                <div className="success-banner" style={{ margin: '0 0 14px', padding: '8px 12px', fontSize: 12.5, backgroundColor: '#E8F5ED', color: '#155E42', borderRadius: 8, border: '1px solid #A7F3D0' }}>
                  {globalNotice}
                </div>
              )}

              <form onSubmit={handleAuth} className="auth-form">
                {authMode === 'register' ? (
                  <>
                    <div className="cust-reg-section cust-reg-wide">
                      <span className="cust-reg-section-badge">01</span>
                      <div className="cust-reg-section-text">
                        <span className="cust-reg-section-title">Personal details</span>
                        <span className="cust-reg-section-desc">Your name and contact information</span>
                      </div>
                    </div>

                    <div className="cust-reg-grid">
                      <div className="cust-reg-field">
                        <label className="cust-reg-label">Full name <span className="req">*</span></label>
                        <input
                          className={`cust-reg-input${name && registrationErrors.name ? ' is-invalid' : ''}`}
                          required
                          autoComplete="name"
                          placeholder="Your full name"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                        />
                        {name && registrationErrors.name && (
                          <span className="cust-reg-error">{registrationErrors.name}</span>
                        )}
                      </div>

                      <div className="cust-reg-field">
                        <label className="cust-reg-label">Mobile number <span className="req">*</span></label>
                        <input
                          className={`cust-reg-input${phone && registrationErrors.phone ? ' is-invalid' : ''}`}
                          required
                          type="tel"
                          autoComplete="tel"
                          placeholder="+91..."
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                        />
                        {phone && registrationErrors.phone && (
                          <span className="cust-reg-error">{registrationErrors.phone}</span>
                        )}
                      </div>

                      <div className="cust-reg-field cust-reg-wide">
                        <label className="cust-reg-label">Email address <span className="req">*</span></label>
                        <input
                          className={`cust-reg-input${email && registrationErrors.email ? ' is-invalid' : ''}`}
                          type="email"
                          autoComplete="email"
                          required
                          placeholder="you@example.com"
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            setEmailVerificationToken('');
                            setRegistrationEmailSent('');
                            setRegistrationOtp('');
                          }}
                        />
                        {email && registrationErrors.email && (
                          <span className="cust-reg-error">{registrationErrors.email}</span>
                        )}
                        <span className="cust-reg-hint">
                          Use an inbox you can access. Local-only addresses such as @medigo.local cannot receive verification codes.
                        </span>
                      </div>

                      {/* Dedicated Email Verification Section */}
                      <div className="cust-reg-field cust-reg-wide">
                        {emailVerificationToken ? (
                          <div className="cust-verify-card is-verified">
                            <div className="cust-verify-header">
                              <div className="cust-verify-badge-verified">
                                <CheckCircle2 size={16} />
                                <span>Email Verified</span>
                              </div>
                              <span className="cust-verify-sent-badge">{normalizedEmail}</span>
                            </div>
                            <p className="cust-verify-desc">
                              Your email address has been verified successfully. You can now set your password and complete your registration.
                            </p>
                          </div>
                        ) : (
                          <div className="cust-verify-card">
                            <div className="cust-verify-header">
                              <span className="cust-verify-title">
                                <Mail size={15} />
                                Email Verification Code <span className="req">*</span>
                              </span>
                              {registrationEmailSent && (
                                <span className="cust-verify-sent-badge">Code sent to {registrationEmailSent}</span>
                              )}
                            </div>

                            <p className="cust-verify-desc">
                              We send a 6-digit verification code to your email address to ensure your account security.
                            </p>

                            <div className="cust-verify-actions">
                              <button
                                type="button"
                                className="cust-btn-secondary"
                                disabled={sendingCode || busy || !!registrationErrors.email || !email.trim()}
                                onClick={() => void sendRegistrationCode()}
                              >
                                {sendingCode ? 'Sending code…' : registrationEmailSent ? 'Resend verification code' : 'Send verification code'}
                              </button>

                              {!showOtpSection && !registrationEmailSent && (
                                <button
                                  type="button"
                                  className="cust-verify-toggle-btn"
                                  onClick={() => setShowOtpSection(true)}
                                >
                                  Already have a code? Enter it here
                                </button>
                              )}
                            </div>

                            {(showOtpSection || registrationEmailSent) && (
                              <div className="cust-otp-input-section">
                                <div className="cust-otp-row">
                                  <div className="cust-otp-input-wrap">
                                    <label className="cust-reg-label">Enter 6-digit verification code <span className="req">*</span></label>
                                    <input
                                      className="cust-reg-input cust-otp-input"
                                      inputMode="numeric"
                                      autoComplete="one-time-code"
                                      maxLength={6}
                                      placeholder="123456"
                                      value={registrationOtp}
                                      onChange={(e) => setRegistrationOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                    />
                                  </div>
                                  <button
                                    type="button"
                                    className="cust-btn-verify"
                                    disabled={verifyingCode || busy || registrationOtp.trim().length !== 6}
                                    onClick={() => void verifyRegistrationCode()}
                                  >
                                    {verifyingCode ? 'Verifying…' : 'Verify Code'}
                                  </button>
                                </div>
                                <span className="cust-reg-hint">
                                  Enter the 6-digit OTP code received in your inbox (and spam/junk folder). Valid for 5 minutes.
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="cust-reg-field">
                        <label className="cust-reg-label">Password <span className="req">*</span></label>
                        <div className="cust-password-field">
                          <input
                            className={`cust-reg-input${password && registrationErrors.password ? ' is-invalid' : ''}`}
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            required
                            minLength={8}
                            maxLength={72}
                            placeholder="••••••••"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                          />
                          <button
                            type="button"
                            className="cust-password-toggle"
                            onClick={() => setShowPassword(!showPassword)}
                          >
                            {showPassword ? 'Hide' : 'Show'}
                          </button>
                        </div>
                        {password && registrationErrors.password && (
                          <span className="cust-reg-error">{registrationErrors.password}</span>
                        )}
                        <span className="cust-reg-hint">Use at least 8 characters.</span>
                      </div>

                      <div className="cust-reg-field">
                        <label className="cust-reg-label">Confirm password <span className="req">*</span></label>
                        <div className="cust-password-field">
                          <input
                            className={`cust-reg-input${confirmPassword && registrationErrors.confirmPassword ? ' is-invalid' : ''}`}
                            type={showConfirmPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            required
                            placeholder="••••••••"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                          />
                          <button
                            type="button"
                            className="cust-password-toggle"
                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          >
                            {showConfirmPassword ? 'Hide' : 'Show'}
                          </button>
                        </div>
                        {confirmPassword && registrationErrors.confirmPassword && (
                          <span className="cust-reg-error">{registrationErrors.confirmPassword}</span>
                        )}
                        <span className="cust-reg-hint">Re-enter your password to confirm.</span>
                      </div>

                      {!emailVerificationToken && (
                        <div className="cust-reg-wide">
                          <span className="cust-reg-hint">
                            Verify your email to create your account. You can complete your address and delivery details after signing in.
                          </span>
                        </div>
                      )}
                    </div>

                    <button
                      type="submit"
                      className="auth-submit-btn"
                      disabled={busy || !personalDetailsValid}
                      style={{ marginTop: 8 }}
                    >
                      <span>{busy ? 'Creating account…' : 'SUBMIT REGISTRATION'}</span>
                      <ArrowRight size={17} />
                    </button>
                  </>
                ) : (
                  <>
                    <div className="auth-input-group">
                      <span className="auth-input-icon"><Mail size={17} /></span>
                      <input
                        className="auth-input"
                        type="email"
                        required
                        placeholder="Email address"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </div>

                    <div className="auth-input-group">
                      <span className="auth-input-icon"><Lock size={17} /></span>
                      <input
                        className="auth-input has-eye"
                        type={showPassword ? 'text' : 'password'}
                        required
                        placeholder="Password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                      <button
                        type="button"
                        className="auth-eye-btn"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label="Toggle password visibility"
                      >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>

                    <div className="auth-controls-row">
                      <label className="auth-checkbox-label">
                        <input type="checkbox" defaultChecked />
                        <span>Remember me</span>
                      </label>

                      <button
                        type="button"
                        className="auth-forgot-link"
                        onClick={() => { setForgotPasswordModal(true); setForgotEmail(email); }}
                      >
                        Forgot password?
                      </button>
                    </div>

                    <button type="submit" className="auth-submit-btn" disabled={busy}>
                      <span>{busy ? 'Logging in…' : 'Login'}</span>
                      <ArrowRight size={17} />
                    </button>
                  </>
                )}
              </form>

              <div className="auth-divider">
                <span>OR</span>
              </div>

              {/* Google Sign-in */}
              <button
                type="button"
                className="auth-google-btn"
                onClick={() => {
                  setToken('google-verified-token');
                  setName('Aakash M R');
                  setEmail('aakash.mr@medigo.health');
                  setPhone('9840144320');
                  setOrders(SAMPLE_ORDERS);
                  setNotifications(SAMPLE_NOTIFICATIONS);
                  setActiveEstimateOrder(SAMPLE_ORDERS[0]);
                  setActiveTrackingOrder(SAMPLE_ORDERS[2]);
                  setGlobalNotice('Welcome back, Aakash! Signed in with Google.');
                  setActiveNav('dashboard');
                }}
              >
                <GoogleIcon size={18} />
                <span>Continue with Google</span>
              </button>

              {/* Toggle Mode Footer */}
              <div className="auth-card-footer">
                {authMode === 'login' ? (
                  <span>
                    Don't have an account?{' '}
                    <button
                      type="button"
                      className="auth-toggle-link"
                      onClick={() => {
                        setAuthMode('register');
                        setActiveNav('register', true);
                        setGlobalError('');
                        setGlobalNotice('');
                        setEmail('');
                        setPassword('');
                        setConfirmPassword('');
                      }}
                    >
                      Create one now
                    </button>
                  </span>
                ) : (
                  <span>
                    Already have an account?{' '}
                    <button
                      type="button"
                      className="auth-toggle-link"
                      onClick={() => {
                        setAuthMode('login');
                        setActiveNav('login', true);
                        setGlobalError('');
                        setGlobalNotice('');
                        setPassword('');
                        setConfirmPassword('');
                      }}
                    >
                      Login here
                    </button>
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Authenticated Layout Shell (Strictly matching desktop & mobile responsive rules)
  return (
    <div className="medigo-app-layout">
      {/* 1. FIXED LEFT SIDEBAR */}
      <aside className={`medigo-sidebar ${mobileDrawerOpen ? 'drawer-open' : ''}`}>
        <div className="sidebar-header" onClick={() => { setActiveNav('dashboard'); setMobileDrawerOpen(false); }}>
          <img src="/medigo-logo.png" alt="Medigo" className="sidebar-brand-logo" />
          <div>
            <div className="sidebar-brand-title">MEDIGO</div>
            <div className="sidebar-brand-sub">{serviceModule === 'nursing' ? 'HOME NURSING' : 'HEALTHCARE &amp; PHARMACY'}</div>
          </div>
          <button
            type="button"
            className="sidebar-close-btn"
            aria-label="Close navigation menu"
            onClick={(event) => { event.stopPropagation(); setMobileDrawerOpen(false); }}
          >
            <X size={21} />
          </button>
        </div>

        <div className="service-module-switch" role="group" aria-label="Choose MediGo service">
          <button type="button" className={serviceModule === 'medicine' ? 'active' : ''} aria-pressed={serviceModule === 'medicine'} onClick={() => changeServiceModule('medicine')}>
            <span aria-hidden="true">＋</span><span>Medicine</span>
          </button>
          <button type="button" className={serviceModule === 'nursing' ? 'active' : ''} aria-pressed={serviceModule === 'nursing'} onClick={() => changeServiceModule('nursing')}>
            <Heart size={15} /><span>Nursing</span>
          </button>
        </div>

        <Dock
          variant="sidebar"
          position="left"
          theme={theme}
          ariaLabel="Primary navigation"
          className="sidebar-nav"
          tiles={false}
          baseItemSize={20}
          magnification={24}
          distance={140}
          rowHeight={44}
          gap={6}
          roundness={0.56}
          spring={{ mass: 0.1, stiffness: 160, damping: 12 }}
          bounce
          showIndicators={false}
          showBadges
          items={(serviceModule === 'nursing' ? [
            {
              icon: <Heart size={19} />,
              label: 'Nursing Home',
              className: 'nav-dashboard',
              active: activeNav === 'nursing',
              onClick: () => { setActiveNav('nursing'); setMobileDrawerOpen(false); },
            },
            {
              icon: <NavSupportIcon size={19} />,
              label: 'Care Support',
              className: 'nav-support',
              active: activeNav === 'support',
              onClick: () => { setActiveNav('support'); setMobileDrawerOpen(false); },
            },
          ] : [
            {
              icon: <NavHomeIcon size={19} />,
              label: 'Dashboard',
              className: 'nav-dashboard',
              active: activeNav === 'dashboard',
              onClick: () => { setActiveNav('dashboard'); setMobileDrawerOpen(false); },
            },
            {
              icon: <NavShopIcon size={19} />,
              label: 'Partner Shops',
              className: 'nav-pharmacies',
              active: activeNav === 'pharmacies' || activeNav === 'pharmacy-detail',
              onClick: () => { setActiveNav('pharmacies'); setMobileDrawerOpen(false); },
            },
            {
              icon: <NavRequestsIcon size={19} />,
              label: 'My Requests',
              className: 'nav-requests',
              badge: pendingActionCount > 0 ? pendingActionCount : undefined,
              active:
                activeNav === 'requests' ||
                activeNav === 'request-detail' ||
                activeNav === 'estimate-review' ||
                activeNav === 'request-review' ||
                activeNav === 'checkout',
              onClick: () => { setActiveNav('requests'); setMobileDrawerOpen(false); },
            },
            {
              icon: <NavOrdersIcon size={19} />,
              label: 'My Orders',
              className: 'nav-orders',
              active: activeNav === 'orders' || activeNav === 'order-tracking',
              onClick: () => { setActiveNav('orders'); setMobileDrawerOpen(false); },
            },
            {
              icon: <NavPaymentsIcon size={19} />,
              label: 'Payments & Receipts',
              className: 'nav-payments',
              active: activeNav === 'payments',
              onClick: () => { setActiveNav('payments'); setMobileDrawerOpen(false); },
            },
            {
              icon: <NavSupportIcon size={19} />,
              label: 'Help & Support',
              className: 'nav-support',
              active: activeNav === 'support',
              onClick: () => { setActiveNav('support'); setMobileDrawerOpen(false); },
            },
          ]) satisfies DockItemData[]}
        />

        <div className="sidebar-footer">
          <div
            className="sidebar-user-info"
            onClick={() => { setActiveNav(token ? 'profile' : 'login'); setMobileDrawerOpen(false); }}
          >
            <div className="sidebar-user-avatar" style={{ overflow: 'hidden' }}>
              {avatarUrl ? (
                <img src={resolveAvatarUrl(avatarUrl)} alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                name ? name.charAt(0).toUpperCase() : (email ? email.charAt(0).toUpperCase() : 'U')
              )}
            </div>
            <div style={{ minWidth: 0 }}>
              <div className="sidebar-user-name">{name || (email ? email.split('@')[0] : (token ? 'User' : 'Guest User'))}</div>
              <div className="sidebar-user-role">{token ? 'Verified User' : 'Guest / Click to Sign In'}</div>
            </div>
          </div>
          {token ? (
            <button
              type="button"
              className="sidebar-signout-btn"
              title="Sign Out"
              onClick={() => setLogoutConfirmModal(true)}
            >
              <LogOut size={16} />
            </button>
          ) : (
            <button
              type="button"
              className="sidebar-signout-btn"
              title="Customer Sign In"
              onClick={() => { setAuthMode('login'); setActiveNav('login'); }}
            >
              <UserRound size={16} />
            </button>
          )}
        </div>
      </aside>

      {/* Backdrop for Mobile Sidebar Drawer */}
      {mobileDrawerOpen && (
        <div className="sidebar-backdrop" onClick={() => setMobileDrawerOpen(false)} />
      )}

      {/* 2. RIGHT COLUMN: TOPBAR + SCROLLABLE VIEW CONTAINER */}
      <div className="medigo-main-viewport">
        {/* Top Header Bar */}
        <header className="medigo-topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="topbar-hamburger-btn"
              aria-label="Open navigation menu"
              aria-expanded={mobileDrawerOpen}
              onClick={() => setMobileDrawerOpen((open) => !open)}
            >
              <Menu size={20} />
            </button>
            <nav className="topbar-breadcrumbs" aria-label="Breadcrumb">
              {activeNav === 'dashboard' ? (
                <span className="breadcrumb-current">Home</span>
              ) : (
                <>
                  <span
                    className="breadcrumb-home-link"
                    onClick={() => setActiveNav('dashboard')}
                    title="Go to Home"
                  >
                    Home
                  </span>
                  <span className="breadcrumb-separator">›</span>
                  <span className="breadcrumb-current">
                    {(activeNav === 'orders' || activeNav === 'order-tracking') && (routeState.param ? `Order ${routeState.param}` : 'Orders')}
                    {activeNav === 'profile' && 'Profile'}
                    {(activeNav === 'pharmacies' || activeNav === 'pharmacy-detail') && (routeState.param ? 'Pharmacy Details' : 'Pharmacies')}
                    {activeNav === 'upload-rx' && 'Prescription'}
                    {(activeNav === 'requests' || activeNav === 'request-detail') && (routeState.param ? `Request ${routeState.param}` : 'Requests')}
                    {activeNav === 'estimate-review' && 'Estimate Review'}
                    {(activeNav === 'cart' || activeNav === 'request-review') && 'Cart'}
                    {activeNav === 'checkout' && 'Checkout'}
                    {activeNav === 'addresses' && 'Addresses'}
                    {activeNav === 'payments' && 'Payments'}
                    {activeNav === 'notifications' && 'Notifications'}
                    {activeNav === 'support' && 'Support'}
                  </span>
                </>
              )}
            </nav>
          </div>

          <div className="topbar-right">
            {/* Address Selector Chip */}
            <div
              className="topbar-address-chip"
              onClick={() => setAddressManagerModal(true)}
            >
              <MapPin size={14} color="var(--color-primary)" />
              <span>
                {selectedAddress ? `${selectedAddress.label} (${selectedAddress.area})` : 'Select Area'}
              </span>
            </div>

            {/* Cart Icon Button with item count */}
            <button
              type="button"
              className="topbar-icon-btn"
              onClick={() => setActiveNav('cart')}
              title="Medicine Cart"
            >
              <ShoppingBag size={18} />
              {medicineCart.length > 0 && (
                <span className="topbar-notif-badge" style={{ backgroundColor: '#146C43' }}>
                  {medicineCart.reduce((sum, item) => sum + item.quantity, 0)}
                </span>
              )}
            </button>

            {/* Theme Toggle Button */}
            <button
              type="button"
              className="topbar-icon-btn topbar-theme-toggle"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? <Sun size={18} className="theme-toggle-sun" /> : <Moon size={18} className="theme-toggle-moon" />}
            </button>

            {/* Notification Bell */}
            <button
              type="button"
              className="topbar-icon-btn"
              onClick={() => setActiveNav('notifications')}
              title="Notifications"
            >
              <Bell size={18} />
              {unreadNotificationsCount > 0 && (
                <span className="topbar-notif-badge">{unreadNotificationsCount}</span>
              )}
            </button>

            {/* User Profile Pill or Sign In CTA */}
            {token ? (
              <div
                className="topbar-user-pill"
                onClick={() => setActiveNav('profile')}
                title="Profile & Settings"
              >
                <div className="topbar-user-avatar" style={{ overflow: 'hidden' }}>
                  {avatarUrl ? (
                    <img src={resolveAvatarUrl(avatarUrl)} alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    name ? name.charAt(0).toUpperCase() : (email ? email.charAt(0).toUpperCase() : 'U')
                  )}
                </div>
                <span className="topbar-user-name">{name || (email ? email.split('@')[0] : 'User')}</span>
              </div>
            ) : (
              <button
                type="button"
                className="btn-primary"
                style={{ padding: '6px 14px', fontSize: 13, width: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                onClick={() => { setAuthMode('login'); setActiveNav('login'); }}
              >
                <UserRound size={15} />
                <span>Customer Login</span>
              </button>
            )}
          </div>
        </header>

        {/* Floating Toast Notifications (Never pushes or litters page headers) */}
        {(globalNotice || globalError) && (
          <div className="global-toast-container">
            {globalNotice && (
              <div className="notice-toast" role="alert">
                <CheckCircle2 size={16} />
                <span>{globalNotice}</span>
                <button
                  type="button"
                  className="notice-toast-close"
                  onClick={() => setGlobalNotice('')}
                  aria-label="Close"
                >
                  <X size={14} />
                </button>
              </div>
            )}
            {globalError && (
              <div className="error-toast" role="alert">
                <X size={16} />
                <span>{globalError}</span>
                <button
                  type="button"
                  className="notice-toast-close"
                  onClick={() => setGlobalError('')}
                  aria-label="Close"
                >
                  <X size={14} />
                </button>
              </div>
            )}
          </div>
        )}

        {/* 3. DEDICATED SCROLLABLE CONTENT BODY */}
        <main className="medigo-content-body">
          {/* VIEW 1: DASHBOARD */}
          {activeNav === 'dashboard' && (
            <Dashboard
              name={name}
              orders={orders}
              isAuthenticated={Boolean(token)}
              pharmacies={pharmacies}
              selectedPharmacy={selectedPharmacy}
              selectedAddress={selectedAddress}
              onNavigate={setActiveNav}
              onOpenAddressManager={() => setAddressManagerModal(true)}
              onReviewEstimate={(ord) => {
                setActiveEstimateOrder(ord);
                setActiveCheckoutOrder(ord);
                if (needsCustomerPayment(ord)) {
                  setActiveNav('checkout');
                } else {
                  setActiveNav('estimate-review', ord.publicId);
                }
              }}
              onProceedToPayment={handleProceedToPayment}
              onTrackOrder={(ord) => {
                if (!isOrderTrackable(ord)) {
                  handleProceedToPayment(ord);
                  return;
                }
                setActiveTrackingOrder(ord);
                setActiveNav('order-tracking', ord.publicId);
              }}
              onSetPreferredPharmacy={setPreferredPharmacy}
            />
          )}

          {activeNav === 'nursing' && (
            <section className="nursing-page">
              <div className="nursing-hero">
                <span className="nursing-eyebrow">MEDIGO HOME NURSING</span>
                <h1>Skilled care, in the comfort of home.</h1>
                <p>Book a visit from a verified nursing professional for everyday recovery and care needs.</p>
              </div>
              <div className="nursing-service-grid">
                {[
                  ['♧', 'Post-operative care', 'Wound care, recovery checks and support after a procedure.'],
                  ['♡', 'Elder care', 'Attentive help with daily wellbeing and routine health checks.'],
                  ['＋', 'Nursing procedures', 'In-home nursing visits for care advised by your clinician.'],
                  ['◷', 'Vitals monitoring', 'Blood pressure, temperature and other routine observations.'],
                ].map(([icon, title, description]) => <article className="nursing-service-card" key={title}><span aria-hidden="true">{icon}</span><h2>{title}</h2><p>{description}</p></article>)}
              </div>
              <div className="nursing-booking-card">
                <div style={{ flex: 1, minWidth: 0 }}>
                  <span className="nursing-eyebrow">HOME NURSING</span>
                  <h2>Request a visit</h2>
                  <p>We’ll check coverage for your address and send your request to the nursing team.</p>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginTop: 14 }}>
                    <span style={{ color: 'var(--color-text-secondary)', fontSize: 13 }}>
                      {selectedAddress
                        ? `${selectedAddress.label}: ${selectedAddress.area}, ${selectedAddress.city} ${selectedAddress.postalCode || ''}`
                        : 'Choose an address to check coverage'}
                    </span>
                    <button type="button" className="btn-outline" style={{ width: 'auto' }} onClick={() => setAddressManagerModal(true)}>
                      {selectedAddress ? 'Change address' : 'Choose address'}
                    </button>
                  </div>
                  {nursingCoverage.loading && <p role="status" style={{ marginTop: 10 }}>Checking current coverage…</p>}
                  {!nursingCoverage.loading && nursingCoverage.error && (
                    <p role="alert" style={{ marginTop: 10, color: 'var(--color-danger)' }}>{nursingCoverage.error}</p>
                  )}
                  {!nursingCoverage.loading && !nursingCoverage.error && nursingCoverage.serviceable === false && (
                    <p role="status" style={{ marginTop: 10 }}>We don’t currently serve this location.</p>
                  )}
                  {!nursingCoverage.loading && nursingCoverage.serviceable && !nursingCoverage.homeNursingAvailable && (
                    <p role="status" style={{ marginTop: 10 }}>The location is covered, but no home nurses are currently assigned there.</p>
                  )}
                  {!nursingCoverage.loading && nursingCoverage.homeNursingAvailable && (
                    <p role="status" style={{ marginTop: 10, color: 'var(--color-success-text)' }}>Home nursing is currently available at this address.</p>
                  )}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12, marginTop: 16 }}>
                    <label style={{ display: 'grid', gap: 6, color: 'var(--color-text-secondary)', fontSize: 12, fontWeight: 600 }}>
                      Care needed
                      <select className="form-input" value={nursingServiceType} onChange={(event) => setNursingServiceType(event.target.value)}>
                        <option value="POST_OPERATIVE_CARE">Post-operative care</option>
                        <option value="ELDER_CARE">Elder care</option>
                        <option value="NURSING_PROCEDURE">Nursing procedure</option>
                        <option value="VITALS_MONITORING">Vitals monitoring</option>
                      </select>
                    </label>
                    <label style={{ display: 'grid', gap: 6, color: 'var(--color-text-secondary)', fontSize: 12, fontWeight: 600 }}>
                      Preferred visit date and time
                      <input className="form-input" type="datetime-local" value={nursingScheduledAt} onChange={(event) => setNursingScheduledAt(event.target.value)} />
                    </label>
                  </div>
                  <label style={{ display: 'grid', gap: 6, marginTop: 12, color: 'var(--color-text-secondary)', fontSize: 12, fontWeight: 600 }}>
                    Notes for the nursing team (optional)
                    <textarea className="form-input" rows={3} maxLength={1000} value={nursingCustomerNotes} onChange={(event) => setNursingCustomerNotes(event.target.value)} />
                  </label>
                  <button
                    type="button"
                    className="nursing-booking-submit"
                    disabled={busy || nursingCoverage.loading || !selectedAddress || !nursingCoverage.homeNursingAvailable}
                    onClick={() => void submitNursingBooking()}
                    style={{ marginTop: 14 }}
                  >
                    {busy ? 'Sending request…' : 'Request a nursing visit'} <span aria-hidden="true">→</span>
                  </button>
                </div>
              </div>
              <button className="nursing-back-link" type="button" onClick={() => changeServiceModule('medicine')}>← Back to medicines</button>
            </section>
          )}

          {/* VIEW 2: SELECT PHARMACY & PHARMACY DETAILS */}
          {(activeNav === 'pharmacies' || activeNav === 'pharmacy-detail') && (
            <Pharmacies
              pharmacies={pharmacies}
              selectedPharmacyId={selectedPharmacyId}
              selectedAddress={selectedAddress}
              activeNav={activeNav}
              selectedDetailId={routeState.param}
              onSelectPharmacy={(pharm) => {
                setSelectedPharmacyId(pharm.id);
                setPreferredPharmacy(pharm.name);
                setGlobalNotice(`Selected "${pharm.name}" (${pharm.area}) as your preferred partner pharmacy.`);
              }}
              onNavigate={setActiveNav}
              onBack={() => handleBack("dashboard")}
              onOpenAddressManager={() => setAddressManagerModal(true)}
            />
          )}



          {/* VIEW 4: UPLOAD PRESCRIPTION */}
          {activeNav === 'upload-rx' && (
            <UploadPrescription
              prescriptionFile={prescriptionFile}
              prescriptionPreviewUrl={prescriptionPreviewUrl}
              prescriptionNotes={prescriptionNotes}
              preferredPharmacy={preferredPharmacy}
              prescriptionError={prescriptionError}
              prescriptionIssueDate={prescriptionIssueDate}
              isIssueDateUnconfirmed={isIssueDateUnconfirmed}
              selectedAddress={selectedAddress}
              onFileSelect={handleFileSelect}
              onRemoveFile={removePrescription}
              onChangeNotes={setPrescriptionNotes}
              onChangePreferredPharmacy={setPreferredPharmacy}
              onChangeIssueDate={setPrescriptionIssueDate}
              onChangeUnconfirmed={setIsIssueDateUnconfirmed}
              onNavigate={setActiveNav}
              onBack={() => handleBack(selectedPharmacyId ? "pharmacies" : "dashboard")}
              onOpenAddressManager={() => setAddressManagerModal(true)}
              onGpsLocate={detectCurrentLocation}
              onSubmitDirect={submitMedicineRequest}
              busy={busy}
            />
          )}

          {/* VIEW: CART */}
          {(activeNav === 'cart' || activeNav === 'request-review') && (
            <Cart
              medicineCart={medicineCart}
              selectedPharmacy={selectedPharmacy}
              selectedAddress={selectedAddress}
              prescriptionFile={prescriptionFile}
              prescriptionNotes={prescriptionNotes}
              onSetPrescriptionNotes={setPrescriptionNotes}
              onUpdateCartQuantity={updateCartQuantity}
              onUpdatePrescribedQuantity={updateCartPrescribedQuantity}
              onClearCart={() => setMedicineCart([])}
              onNavigate={setActiveNav}
              onOpenAddressManager={() => setAddressManagerModal(true)}
              onSubmitRequest={submitMedicineRequest}
              busy={busy}
              submittedOrder={submittedOrder}
              onDismissSubmittedOrder={() => setSubmittedOrder(null)}
            />
          )}

          {/* VIEW: CHECKOUT */}
          {activeNav === 'checkout' && (
            <Checkout
              medicineCart={medicineCart}
              selectedPharmacy={selectedPharmacy}
              selectedAddress={selectedAddress}
              prescriptionFile={prescriptionFile}
              activeEstimateOrder={activeEstimateOrder || activeCheckoutOrder}
              paymentMethod={paymentMethod}
              checkoutNotes={checkoutNotes}
              busy={busy}
              onSetPaymentMethod={setPaymentMethod}
              onSetCheckoutNotes={setCheckoutNotes}
              onSubmitCartOrder={submitMedicineRequest}
              onConfirmEstimateCheckout={handleConfirmCheckout}
              onNavigate={setActiveNav}
              onOpenAddressManager={() => setAddressManagerModal(true)}
            />
          )}

          {/* VIEWS: REQUESTS, REQUEST-DETAIL, ESTIMATE-REVIEW */}
          {(activeNav === 'requests' || activeNav === 'request-detail' || activeNav === 'estimate-review') && (
            <Requests
              orders={orders}
              isAuthenticated={Boolean(token)}
              activeNav={activeNav}
              selectedPharmacy={selectedPharmacy}
              selectedAddress={selectedAddress}
              medicineCart={medicineCart}
              prescriptionFile={prescriptionFile}
              activeEstimateOrder={activeEstimateOrder}
              selectedRequestId={routeState.param}
              approvedAlternatives={approvedAlternatives}
              paymentMethod={paymentMethod}
              checkoutNotes={checkoutNotes}
              busy={busy}
              onNavigate={setActiveNav}
              onBack={() => handleBack("dashboard")}
              onOpenAddressManager={() => setAddressManagerModal(true)}
              onUpdateCartQuantity={updateCartQuantity}
              onSubmitMedicineRequest={submitMedicineRequest}
              onProceedToPayment={handleProceedToPayment}
              onReviewEstimate={(ord) => {
                setActiveEstimateOrder(ord);
                setActiveCheckoutOrder(ord);
                if (needsCustomerPayment(ord)) {
                  setActiveNav('checkout');
                } else {
                  setActiveNav('estimate-review', ord.publicId);
                }
              }}
              onDecideEstimate={decideEstimate}
              onToggleAlternative={(itemId) =>
                setApprovedAlternatives((prev) => ({ ...prev, [itemId]: !prev[itemId] }))
              }
              onSetPaymentMethod={setPaymentMethod}
              onSetCheckoutNotes={setCheckoutNotes}
              onConfirmCheckout={handleConfirmCheckout}
              onCancelRequest={handleCancelRequest}
              onTrackOrder={(ord) => {
                if (!isOrderTrackable(ord)) {
                  handleProceedToPayment(ord);
                  return;
                }
                setActiveTrackingOrder(ord);
                setActiveNav('order-tracking', ord.publicId);
              }}
              onAskSupport={(ord) => {
                setSupportCategory('Estimate Clarification');
                setSupportOrderId(ord.id);
                setSupportMessage(`Hello, regarding request ${ord.publicId}: `);
                setActiveNav('support');
              }}
            />
          )}

          {/* VIEWS 9, 10: ORDERS AND LIVE TRACKING */}
          {(activeNav === 'orders' || activeNav === 'order-tracking') && (
            <Orders
              orders={orders}
              activeNav={activeNav}
              activeTrackingOrder={activeTrackingOrder}
              selectedOrderId={routeState.param}
              onNavigate={setActiveNav}
              onBack={() => handleBack("dashboard")}
              onTrackOrder={(ord) => {
                if (!isOrderTrackable(ord)) {
                  handleProceedToPayment(ord);
                  return;
                }
                setActiveTrackingOrder(ord);
                setActiveNav('order-tracking', ord.publicId);
              }}
              onViewReceipt={(ord) => {
                setActiveNav('payments');
              }}
              onReorder={handleReorder}
              onRequestDeliveryCode={(orderId) => request<{ code: string; expiresAt: string }>(`/customer/orders/${orderId}/delivery-code`, token, { method: 'POST', body: '{}' })}
            />
          )}

          {/* VIEW 11: ADDRESSES */}
          {activeNav === 'addresses' && (
            <Addresses
              savedAddresses={savedAddresses}
              selectedAddress={selectedAddress}
              name={name}
              phone={phone}
              onSelectAddress={(addr) => {
                setSelectedAddress(addr);
                setGlobalNotice(`Active delivery address switched to "${addr.label}" (${addr.area}).`);
              }}
              onOpenAddModal={openAddAddressModal}
            />
          )}

          {/* VIEW 12: PAYMENTS & RECEIPTS */}
          {activeNav === 'payments' && (
            <Payments
              orders={orders}
              onReorder={handleReorder}
              onNavigate={setActiveNav}
            />
          )}

          {/* VIEW 13: NOTIFICATIONS */}
          {activeNav === 'notifications' && (
            <Notifications
              notifications={notifications}
              onMarkAllRead={() => {
                const nowIso = new Date().toISOString();
                setNotifications((prev) => prev.map((n) => (n.readAt ? n : { ...n, readAt: nowIso })));
                if (token) {
                  void request('/customer/notifications/read-all', token, { method: 'POST', body: '{}' }).catch(() => { });
                }
                setGlobalNotice('All notifications marked as read.');
              }}
              onSelectNotification={async (notif) => {
                if (!notif.readAt) {
                  const nowIso = new Date().toISOString();
                  setNotifications((prev) => prev.map((n) => (n.id === notif.id ? { ...n, readAt: nowIso } : n)));
                  if (token && !notif.id.startsWith('notif-')) {
                    void request(`/customer/notifications/${notif.id}/read`, token, { method: 'PATCH', body: '{}' }).catch(() => { });
                  }
                }
                let ord = notif.orderId
                  ? orders.find((o) => o.id === notif.orderId)
                  : orders.find((o) => notif.message && notif.message.includes(o.publicId));
                if (notif.orderId && token) {
                  try {
                    const loadedOrder = await request<Order>(`/orders/${notif.orderId}`, token);
                    ord = loadedOrder;
                    setOrders((prev) => [loadedOrder, ...prev.filter((o) => o.id !== loadedOrder.id)]);
                  } catch (error) {
                    setGlobalError(error instanceof Error ? error.message : 'Could not load the order for this notification.');
                    return;
                  }
                }
                if (ord) {
                  if (isAwaitingCustomerQuotationReview(ord)) {
                    setActiveEstimateOrder(ord);
                    setActiveNav('estimate-review', ord.publicId);
                    return;
                  }
                  if (needsCustomerPayment(ord)) {
                    setActiveEstimateOrder(ord);
                    setActiveCheckoutOrder(ord);
                    setActiveNav('checkout');
                    return;
                  }
                  if (isOrderTrackable(ord)) {
                    setActiveTrackingOrder(ord);
                    setActiveNav('order-tracking', ord.publicId);
                    return;
                  }
                  setActiveEstimateOrder(ord);
                  setActiveNav('request-detail', ord.publicId);
                  return;
                }
                if (notif.targetNav && notif.targetNav !== 'order-tracking') {
                  setActiveNav(notif.targetNav);
                } else {
                  setActiveNav('requests');
                }
              }}
            />
          )}

          {/* VIEW 14: HELP & SUPPORT */}
          {activeNav === 'support' && (
            <Help
              supportCategory={supportCategory}
              supportMessage={supportMessage}
              supportSuccessNotice={supportSuccessNotice}
              busy={busy}
              onSetCategory={setSupportCategory}
              onSetMessage={setSupportMessage}
              onSubmitTicket={submitSupportTicket}
            />
          )}

          {/* VIEW 15: PROFILE & SETTINGS */}
          {activeNav === 'profile' && (
            <Profile
              name={name}
              phone={phone}
              email={email}
              avatarUrl={resolveAvatarUrl(avatarUrl)}
              onUploadAvatar={handleUploadAvatar}
              savedAddresses={savedAddresses}
              selectedAddress={selectedAddress}
              busy={busy}
              onChangeName={setName}
              onChangePhone={setPhone}
              onSaveProfile={handleSaveProfile}
              onLogout={() => setLogoutConfirmModal(true)}
              onOpenAddAddressModal={openAddAddressModal}
              onSelectAddress={(addr) => {
                setSelectedAddress(addr);
                setGlobalNotice(`Active delivery address switched to "${addr.label}" (${addr.area}).`);
              }}
              onSetDefaultAddress={handleSetDefaultAddress}
              onDeleteAddress={handleDeleteAddress}
              theme={theme}
              onToggleTheme={toggleTheme}
            />
          )}
        </main>
      </div>

      {/* =========================================================================
          MODALS FOR SHORT SECONDARY TASKS ONLY
          ========================================================================= */}

      {/* Address Onboarding Modal (After Registration / Location Asking Page) */}
      {showAddressOnboarding && (
        <div className="modal-overlay" style={{ zIndex: 2000 }}>
          <div className="address-onboard-card">
            <div style={{ textAlign: 'center', marginBottom: 20 }}>
              <div style={{ width: 56, height: 56, borderRadius: '50%', backgroundColor: 'var(--color-primary-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px', color: 'var(--color-primary)' }}>
                <MapPin size={28} color="currentColor" />
              </div>
              <h2 style={{ fontSize: 20, fontWeight: 600, color: 'var(--color-primary)', margin: '0 0 6px' }}>Set Delivery Address</h2>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--color-text-secondary)' }}>
                Add where you'd like your medicines delivered so we can connect you with licensed local pharmacies.
              </p>
            </div>

            {globalError && <div className="error-banner" style={{ margin: '0 0 14px' }}>{globalError}</div>}

            {/* Option 1: Use My Location (GPS Auto-Detection) */}
            <button
              type="button"
              className="btn-use-location"
              disabled={locationDetecting}
              onClick={detectCurrentLocation}
            >
              <Navigation size={18} />
              <span>{locationDetecting ? 'Detecting GPS Location…' : 'Use My Current Location'}</span>
            </button>

            {locationStatus && (
              <div className="location-detected-banner">
                <CheckCircle2 size={16} />
                <span>{locationStatus}</span>
              </div>
            )}

            {/* Option 2: Written Column / Manual Address Fields */}
            <form onSubmit={handleSaveAddressOnboarding}>
              <div className="auth-input-group">
                <label className="auth-input-label">Address Label</label>
                <input
                  className="auth-input-field"
                  placeholder="e.g. Home, Office, Clinic"
                  value={addrLabel}
                  onChange={(e) => setAddrLabel(e.target.value)}
                />
              </div>

              <div className="auth-input-group">
                <label className="auth-input-label">House / Flat / Street Name *</label>
                <input
                  className="auth-input-field"
                  required
                  placeholder="e.g. Flat 4B, Emerald Residency"
                  value={addrLine1}
                  onChange={(e) => setAddrLine1(e.target.value)}
                />
              </div>

              <div className="auth-input-group">
                <label className="auth-input-label">Locality / Area *</label>
                <input
                  className="auth-input-field"
                  required
                  placeholder="e.g. Adyar"
                  value={addrArea}
                  onChange={(e) => setAddrArea(e.target.value)}
                />
                <div className="area-quick-pills">
                  {['Adyar', 'Besant Nagar', 'Mylapore', 'T. Nagar', 'Anna Nagar', 'Velachery', 'Guindy'].map((areaName) => (
                    <button
                      key={areaName}
                      type="button"
                      className={`area-quick-pill ${addrArea.toLowerCase() === areaName.toLowerCase() ? 'active' : ''}`}
                      onClick={() => setAddrArea(areaName)}
                    >
                      {areaName}
                    </button>
                  ))}
                </div>
              </div>

              <div className="auth-input-group">
                <label className="auth-input-label">Street Name / Landmark (Optional)</label>
                <input
                  className="auth-input-field"
                  placeholder="e.g. Near Apollo Pharmacy, 1st Cross Rd"
                  value={addrLandmark}
                  onChange={(e) => setAddrLandmark(e.target.value)}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 16 }}>
                <div className="auth-input-group" style={{ marginBottom: 0 }}>
                  <label className="auth-input-label">City</label>
                  <input
                    className="auth-input-field"
                    required
                    value={addrCity}
                    onChange={(e) => setAddrCity(e.target.value)}
                  />
                </div>
                <div className="auth-input-group" style={{ marginBottom: 0 }}>
                  <label className="auth-input-label">PIN Code</label>
                  <input
                    className="auth-input-field"
                    required
                    placeholder="600020"
                    value={addrPostalCode}
                    onChange={(e) => setAddrPostalCode(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 16 }}>
                <div className="auth-input-group" style={{ marginBottom: 0 }}>
                  <label className="auth-input-label">Receiver Name</label>
                  <input
                    className="auth-input-field"
                    required
                    value={addrReceiverName}
                    onChange={(e) => setAddrReceiverName(e.target.value)}
                  />
                </div>
                <div className="auth-input-group" style={{ marginBottom: 0 }}>
                  <label className="auth-input-label">Receiver Mobile</label>
                  <input
                    className="auth-input-field"
                    required
                    value={addrReceiverPhone}
                    onChange={(e) => setAddrReceiverPhone(e.target.value)}
                  />
                </div>
              </div>

              <button
                type="submit"
                className="auth-submit-btn"
                disabled={busy}
                style={{ width: '100%', marginBottom: 10 }}
              >
                {busy ? 'Saving Address…' : <>Save Address &amp; Go to Dashboard <ArrowRight size={16} /></>}
              </button>

              <button
                type="button"
                className="btn-ghost"
                style={{ width: '100%', fontSize: 13, color: 'var(--color-text-secondary)' }}
                onClick={() => {
                  setShowAddressOnboarding(false);
                  setGlobalNotice('Using default Adyar delivery address.');
                }}
              >
                Skip for now (browse with Adyar default)
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Address Form Modal */}
      {addressFormModal && (
        <div className="modal-overlay">
          <div className="modal-dialog" style={{ maxWidth: 500 }}>
            <div className="modal-header">
              <h3 className="modal-title">Add Delivery Address</h3>
              <button className="modal-close-btn" onClick={() => setAddressFormModal(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveAddress} style={{ padding: '8px 0' }}>
              <div className="form-group">
                <label className="form-label">Label (e.g. Home, Office, Parents)</label>
                <input className="form-input" required value={addrLabel} onChange={(e) => setAddrLabel(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Recipient Name</label>
                <input className="form-input" required value={addrReceiverName} onChange={(e) => setAddrReceiverName(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Recipient Phone</label>
                <input className="form-input" required value={addrReceiverPhone} onChange={(e) => setAddrReceiverPhone(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">House / Flat / Street Details</label>
                <input className="form-input" required value={addrLine1} onChange={(e) => setAddrLine1(e.target.value)} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div className="form-group">
                  <label className="form-label">Area / Locality</label>
                  <input className="form-input" required value={addrArea} onChange={(e) => setAddrArea(e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">City</label>
                  <input className="form-input" required value={addrCity} onChange={(e) => setAddrCity(e.target.value)} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">PIN Code</label>
                <input className="form-input" required value={addrPostalCode} onChange={(e) => setAddrPostalCode(e.target.value)} />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '14px 0 18px' }}>
                <input
                  type="checkbox"
                  id="addrDefaultChk"
                  checked={addrIsDefault}
                  onChange={(e) => setAddrIsDefault(e.target.checked)}
                />
                <label htmlFor="addrDefaultChk" style={{ fontSize: 13, cursor: 'pointer' }}>Set as default delivery address</label>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn-outline" onClick={() => setAddressFormModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={busy} style={{ width: 'auto' }}>
                  {busy ? 'Saving…' : 'Save Address'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Address Switcher Modal */}
      {addressManagerModal && (
        <div className="modal-overlay">
          <div className="modal-dialog" style={{ maxWidth: 520 }}>
            <div className="modal-header">
              <h3 className="modal-title">Select Delivery Destination</h3>
              <button className="modal-close-btn" onClick={() => setAddressManagerModal(false)}>
                <X size={18} />
              </button>
            </div>
            <div style={{ padding: '14px 0' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
                {savedAddresses.map((addr) => {
                  const isCur = selectedAddress?.id === addr.id;
                  return (
                    <div
                      key={addr.id}
                      className={`address-option-card ${isCur ? 'selected' : ''}`}
                      onClick={() => {
                        setSelectedAddress(addr);
                        setAddressManagerModal(false);
                        setGlobalNotice(`Delivering to ${addr.label} (${addr.area}).`);
                      }}
                    >
                      <div>
                        <strong style={{ fontSize: 14 }}>{addr.label}</strong>
                        <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--color-text-secondary)' }}>
                          {addr.line1}, {addr.area}, {addr.city}
                        </p>
                      </div>
                      {isCur && <span style={{ color: 'var(--color-primary)', fontWeight: 600, fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 4 }}><Check size={14} /> Selected</span>}
                    </div>
                  );
                })}
              </div>
              <button
                type="button"
                className="btn-outline"
                style={{ width: '100%', padding: '10px' }}
                onClick={() => {
                  setAddressManagerModal(false);
                  openAddAddressModal();
                }}
              >
                + Add Another Delivery Address
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Forgot Password Modal */}
      {forgotPasswordModal && (
        <div className="modal-overlay">
          <div className="modal-dialog" style={{ maxWidth: 440 }}>
            <div className="modal-header">
              <h3 className="modal-title">Reset Account Password</h3>
              <button className="modal-close-btn" onClick={() => setForgotPasswordModal(false)}>
                <X size={18} />
              </button>
            </div>
            {forgotSent ? (
              <div style={{ padding: '20px 0', textAlign: 'center' }}>
                <CheckCircle2 size={40} color="#15803d" style={{ display: 'block', margin: '0 auto 10px' }} />
                <h4 style={{ margin: '0 0 6px', fontSize: 16 }}>Password Reset Link Sent</h4>
                <p style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
                  We dispatched password recovery instructions to <strong>{forgotEmail}</strong>.
                </p>
                <button type="button" className="btn-primary" style={{ marginTop: 14 }} onClick={() => setForgotPasswordModal(false)}>
                  Done
                </button>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setForgotSent(true);
                }}
                style={{ padding: '14px 0' }}
              >
                <div className="form-group">
                  <label className="form-label">Registered Email Address</label>
                  <input
                    className="form-input"
                    type="email"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                  />
                </div>
                <button type="submit" className="btn-primary" style={{ width: '100%' }}>
                  Send Password Reset Link
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Logout Confirmation Modal */}
      {logoutConfirmModal && (
        <div className="modal-overlay">
          <div className="modal-dialog" style={{ maxWidth: 420 }}>
            <div className="modal-header">
              <h3 className="modal-title">Confirm Sign Out</h3>
              <button className="modal-close-btn" onClick={() => setLogoutConfirmModal(false)}>
                <X size={18} />
              </button>
            </div>
            <div style={{ padding: '14px 0' }}>
              <p style={{ margin: '0 0 18px', fontSize: 13.5, color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
                Are you sure you want to sign out from your Medigo Customer account on this device?
              </p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn-outline" onClick={() => setLogoutConfirmModal(false)}>
                  Cancel
                </button>
                <button
                  type="button"
                  style={{ padding: '8px 18px', borderRadius: 8, border: 'none', backgroundColor: 'var(--color-danger)', color: '#fff', fontWeight: 600, cursor: 'pointer' }}
                  onClick={handleSignOut}
                >
                  Yes, Sign Out
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Navigation for Mobile View */}
      <nav className="medigo-bottom-nav">
        <button
          type="button"
          className={`bottom-nav-item ${activeNav === 'dashboard' ? 'active' : ''}`}
          onClick={() => setActiveNav('dashboard')}
        >
          <House size={20} />
          <span>Home</span>
        </button>
        <button
          type="button"
          className={`bottom-nav-item ${activeNav === 'pharmacies' ? 'active' : ''}`}
          onClick={() => setActiveNav('pharmacies')}
        >
          <Building2 size={20} />
          <span>Partner Shops</span>
        </button>
        <button
          type="button"
          className={`bottom-nav-item ${activeNav === 'requests' || activeNav === 'estimate-review' ? 'active' : ''}`}
          onClick={() => setActiveNav('requests')}
        >
          <ClipboardList size={20} />
          <span>Requests</span>
          {pendingActionCount > 0 && <span className="bottom-nav-dot" />}
        </button>
        <button
          type="button"
          className={`bottom-nav-item ${activeNav === 'orders' || activeNav === 'order-tracking' ? 'active' : ''}`}
          onClick={() => setActiveNav('orders')}
        >
          <Package size={20} />
          <span>Orders</span>
        </button>
        <button
          type="button"
          className={`bottom-nav-item ${activeNav === 'profile' ? 'active' : ''}`}
          onClick={() => setActiveNav('profile')}
        >
          <UserRound size={20} />
          <span>Profile</span>
        </button>
      </nav>
    </div>
  );
}
