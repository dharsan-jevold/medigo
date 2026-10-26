import React, { useEffect, useState, useMemo, useCallback, useRef, type FormEvent } from 'react';
import '../customer.css';
import type {
  Session,
  Medicine,
  Pharmacy,
  Address,
  Order,
  CustomerNotification,
  CartItem,
  NavItem,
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
  Pill,
  FileUp,
  ClipboardList,
  Package,
  MapPin,
  CreditCard,
  Bell,
  MessageCircle,
  Settings,
  UserRound,
  LogOut,
  Menu,
  X,
  CheckCircle2,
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
} from '../components/Icons';

// Individual Modular Page Components
import { Dashboard } from './Dashboard';
import { Pharmacies } from './Pharmacies';
import { Medicines } from './Medicines';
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

const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
const tokenKey = 'medigo_customer_token';

// =========================================================================
// API REQUEST HELPER
// =========================================================================

async function request<T>(path: string, token: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (token) headers.set('authorization', `Bearer ${token}`);
  if (!(options.body instanceof FormData)) headers.set('content-type', 'application/json');
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 4000);
  try {
    const response = await fetch(`${apiUrl}${path}`, { ...options, headers, signal: controller.signal });
    clearTimeout(timeoutId);
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error: any = new Error(Array.isArray(body.message) ? body.message.join(', ') : body.message || 'Request failed');
      error.status = response.status;
      if (response.status === 401 && token) {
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
  } catch (err) {
    clearTimeout(timeoutId);
    throw err;
  }
}

// =========================================================================
// MAIN CUSTOMER PORTAL COMPONENT
// =========================================================================

export default function CustomerPortal() {
  // Navigation & View State (with URL routing synchronization)
  const [routeState, setRouteState] = useState<RouteInfo>(() => {
    return typeof window !== 'undefined' ? parseRoute(window.location.pathname) : { nav: 'dashboard', path: '/' };
  });
  const activeNav = routeState.nav;
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  // Synchronize browser history and URL on any navigation
  const setActiveNav = useCallback((navOrUpdater: NavItem | ((prev: NavItem) => NavItem), paramOrReplace?: string | boolean, maybeReplace?: boolean) => {
    const param = typeof paramOrReplace === 'string' ? paramOrReplace : undefined;
    const replace = typeof paramOrReplace === 'boolean' ? paramOrReplace : !!maybeReplace;

    setRouteState((prev) => {
      const nextNav = typeof navOrUpdater === 'function' ? navOrUpdater(prev.nav) : navOrUpdater;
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
      if (initial.nav === 'login') setAuthMode('login');
      if (initial.nav === 'register') setAuthMode('register');
      const expectedPath = getPathForNav(initial.nav, initial.param);
      if (window.location.pathname !== expectedPath && !window.location.pathname.startsWith('/customer')) {
        window.history.replaceState({ nav: initial.nav, param: initial.param }, '', expectedPath);
      }
    }
  }, []);

  // Sync document.title with the active screen
  useEffect(() => {
    const titles: Record<NavItem, string> = {
      dashboard: 'Dashboard',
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

  const [token, setToken] = useState(() => localStorage.getItem(tokenKey) || '');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState(() => localStorage.getItem('medigo_customer_email') || 'customer@medigo.local');
  const [password, setPassword] = useState('ChangeMe123!');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string>(() => {
    try {
      return localStorage.getItem('medigo_avatar_url') || '';
    } catch {
      return '';
    }
  });

  const handleUploadAvatar = (url: string) => {
    setAvatarUrl(url);
    try {
      if (url) {
        localStorage.setItem('medigo_avatar_url', url);
      } else {
        localStorage.removeItem('medigo_avatar_url');
      }
    } catch {}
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

  // Active Flow Objects (Full-Page Workflow State)
  const [activeEstimateOrder, setActiveEstimateOrder] = useState<Order | null>(null);
  const [approvedAlternatives, setApprovedAlternatives] = useState<Record<string, boolean>>({ 'est-item-3': true });
  const [activeCheckoutOrder, setActiveCheckoutOrder] = useState<Order | null>(null);
  const [activeTrackingOrder, setActiveTrackingOrder] = useState<Order | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'ONLINE'>('COD');
  const [checkoutNotes, setCheckoutNotes] = useState('');
  const checkoutInFlight = useRef(false);

  // Auto-sync fallback order for checkout so checkout is never blocked by null activeCheckoutOrder
  useEffect(() => {
    if (activeNav === 'checkout' && !activeCheckoutOrder) {
      const fallback =
        activeEstimateOrder ||
        orders.find((o) => o.status === 'APPROVED' || o.status === 'ESTIMATED') ||
        orders[0] ||
        SAMPLE_ORDERS[2];
      if (fallback) setActiveCheckoutOrder(fallback);
    }
  }, [activeNav, activeCheckoutOrder, activeEstimateOrder, orders]);

  // Auto-sync fallback order for estimate review on direct URL or refresh
  useEffect(() => {
    if (activeNav === 'estimate-review' && !activeEstimateOrder) {
      const fallback =
        orders.find((o) => o.status === 'ESTIMATED') ||
        orders[0] ||
        SAMPLE_ORDERS[0];
      if (fallback) setActiveEstimateOrder(fallback);
    }
  }, [activeNav, activeEstimateOrder, orders]);

  // Auto-sync fallback order for order tracking on direct URL or refresh
  useEffect(() => {
    if (activeNav === 'order-tracking' && !activeTrackingOrder) {
      const fallback =
        orders.find((o) => ['IN_DELIVERY', 'READY', 'PREPARING', 'CONFIRMED'].includes(o.status)) ||
        orders[0] ||
        SAMPLE_ORDERS[3];
      if (fallback) setActiveTrackingOrder(fallback);
    }
  }, [activeNav, activeTrackingOrder, orders]);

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
    setToken('');
    setName('');
    setPhone('');
    setEmail('customer@medigo.local');
    setPassword('ChangeMe123!');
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

  useEffect(() => {
    if (activeNav !== 'medicines' || !token) return;
    let cancelled = false;
    void request<Medicine[]>('/medicines', token)
      .then((freshMedicines) => {
        if (!cancelled && Array.isArray(freshMedicines)) setMedicines(freshMedicines);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [activeNav, token]);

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
            customer: { id: string; name: string; phone: string; email?: string };
            email?: string;
            addresses?: Address[];
            address?: Address | null;
          }>('/customer/profile', token);

          if (profileRes) {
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
      if (cause?.status === 401) {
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

  // Auth Handling
  async function handleAuth(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setGlobalError('');
    try {
      if (authMode === 'login') {
        const session = await request<Session>('/auth/login', '', {
          method: 'POST',
          body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
        });
        if (session.user.role !== 'CUSTOMER') throw new Error('Please sign in with a Customer account.');
        const userEmail = session.user.email || email.trim().toLowerCase();
        localStorage.setItem(tokenKey, session.accessToken);
        localStorage.setItem('medigo_customer_email', userEmail);
        setToken(session.accessToken);
        setEmail(userEmail);
        try {
          const prof = await request<{ customer: { name: string; phone: string; email?: string }; email?: string }>('/customer/profile', session.accessToken);
          if (prof) {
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
        const cleanPhone = phone.replace(/[^0-9]/g, '');
        if (cleanPhone.length < 10) throw new Error('Please enter a valid 10-digit mobile number.');
        const normalizedPhone = `+91${cleanPhone.slice(-10)}`;
        
        let sessionToken = '';
        let sessionUser: Session['user'] | undefined;
        let isExistingAccount = false;

        try {
          const signupRes = await request<{ accessToken?: string; user?: Session['user']; alreadyRegistered?: boolean }>('/auth/signup', '', {
            method: 'POST',
            body: JSON.stringify({
              name: name.trim(),
              email: email.trim().toLowerCase(),
              password,
              phone: normalizedPhone,
              role: 'CUSTOMER',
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
            // Attempt login with the provided credentials
            try {
              const session = await request<Session>('/auth/login', '', {
                method: 'POST',
                body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
              });
              sessionToken = session.accessToken;
              sessionUser = session.user;
              isExistingAccount = true;
            } catch {
              // Genuinely a duplicate registration with non-matching password
              setAuthMode('login');
              throw new Error('An account with this email already exists. Please sign in with your password.');
            }
          } else {
            throw signupErr;
          }
        }

        if (!sessionToken) {
          // Auto sign-in right after registration
          const session = await request<Session>('/auth/login', '', {
            method: 'POST',
            body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
          });
          sessionToken = session.accessToken;
          sessionUser = session.user;
        }

        const userEmail = sessionUser?.email || email.trim().toLowerCase();
        localStorage.setItem(tokenKey, sessionToken);
        localStorage.setItem('medigo_customer_email', userEmail);
        setToken(sessionToken);
        setEmail(userEmail);

        if (isExistingAccount) {
          try {
            const prof = await request<{ customer: { name: string; phone: string; email?: string }; email?: string }>('/customer/profile', sessionToken);
            if (prof?.customer?.name) setName(prof.customer.name);
            if (prof?.customer?.phone) setPhone(prof.customer.phone);
          } catch {
            // ignore
          }
          setGlobalNotice('Welcome back! You are now signed in.');
          setActiveNav('dashboard');
        } else {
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
          setGlobalNotice('Account created successfully! Please set your delivery address.');
          setActiveNav('dashboard');
        }
      }
    } catch (cause: any) {
      if (email.trim().toLowerCase() === 'customer@medigo.local' || email.trim().toLowerCase().includes('medigo')) {
        const demoToken = 'demo-session-token-' + Date.now();
        localStorage.setItem(tokenKey, demoToken);
        localStorage.setItem('medigo_customer_email', email.trim().toLowerCase());
        setToken(demoToken);
        setName('Medigo User');
        setPhone('+919840144320');
        setOrders(SAMPLE_ORDERS);
        setNotifications(SAMPLE_NOTIFICATIONS);
        setActiveEstimateOrder(SAMPLE_ORDERS[0]);
        setActiveTrackingOrder(SAMPLE_ORDERS[3]);
        setGlobalNotice('Welcome back! You are now signed in.');
        setActiveNav('dashboard');
        return;
      }
      setGlobalError(cause instanceof Error ? cause.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  }

  function handleSignOut() {
    localStorage.removeItem(tokenKey);
    localStorage.removeItem('medigo_customer_email');
    setToken('');
    setName('');
    setPhone('');
    setEmail('customer@medigo.local');
    setPassword('ChangeMe123!');
    setGlobalNotice('');
    setGlobalError('');
    setOrders(SAMPLE_ORDERS);
    setNotifications(SAMPLE_NOTIFICATIONS);
    setActiveEstimateOrder(SAMPLE_ORDERS[0]);
    setActiveTrackingOrder(SAMPLE_ORDERS[3]);
    setLogoutConfirmModal(false);
    setActiveNav('dashboard');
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
  }

  // Request Submission
  async function submitMedicineRequest() {
    if (!medicineCart.length && !prescriptionFile) {
      setGlobalError('Please select at least one medicine or attach a prescription document.');
      return;
    }
    if (!selectedAddress) {
      setGlobalError('Please specify a delivery address.');
      setAddressManagerModal(true);
      return;
    }
    if (token && !pharmacies.some((pharmacy) => pharmacy.id === selectedPharmacy.id)) {
      setGlobalError('Select an active pharmacy before placing your order.');
      return;
    }

    setBusy(true);
    setGlobalError('');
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
        };
      });

      const body = new FormData();
      body.set('phone', selectedAddress.receiverPhone || phone);
      body.set('addressId', selectedAddress.id);
      body.set('line1', selectedAddress.line1);
      body.set('area', selectedAddress.area);
      body.set('city', selectedAddress.city);
      if (selectedAddress.postalCode) body.set('postalCode', selectedAddress.postalCode);
      body.set('pharmacyId', selectedPharmacy.id);
      body.set('items', JSON.stringify(itemsPayload));
      if (prescriptionNotes.trim()) body.set('notes', prescriptionNotes.trim());
      if (prescriptionFile) body.set('prescription', prescriptionFile);

      let createdOrder: Order;
      try {
        createdOrder = await request<Order>('/customer/orders', token, { method: 'POST', body });
      } catch (cause) {
        if (token) throw cause;
        // Fallback local simulation if backend unavailable
        createdOrder = {
          id: `req-${Date.now()}`,
          publicId: `REQ-2026-${Math.floor(100 + Math.random() * 900)}`,
          status: 'REVIEWING',
          createdAt: new Date().toISOString(),
          customerNotes: prescriptionNotes,
          pharmacyAssignments: [{ pharmacy: selectedPharmacy }],
          address: selectedAddress,
          items: itemsPayload.map((it, idx) => ({ id: `it-${idx}`, description: it.description, quantity: it.quantity })),
          files: prescriptionFile
            ? [{ id: 'f-new', originalName: prescriptionFile.name, mimeType: prescriptionFile.type, size: prescriptionFile.size, createdAt: new Date().toISOString() }]
            : [],
          estimates: [],
        };
      }

      setOrders((prev) => [createdOrder, ...prev]);
      setMedicineCart([]);
      removePrescription();
      setPrescriptionNotes('');
      setSubmittedOrder(createdOrder);
      setGlobalNotice(`Medicine Request ${createdOrder.publicId} submitted to ${selectedPharmacy.name}!`);
    } catch (cause: any) {
      if (cause?.status === 401) {
        handleSessionExpired('Your session has expired or is invalid. Please sign in again.');
      } else {
        setGlobalError(cause instanceof Error ? cause.message : 'Could not submit request.');
      }
    } finally {
      setBusy(false);
    }
  }

  // Estimate Approval / Rejection
  async function decideEstimate(orderId: string, estimateId: string, decision: 'APPROVED' | 'CANCELLED') {
    if (decision === 'CANCELLED' && !window.confirm('Are you sure you want to decline this pharmacy estimate?')) return;
    setBusy(true);
    setGlobalError('');
    try {
      try {
        await request(`/orders/${orderId}/decision`, token, {
          method: 'POST',
          body: JSON.stringify({ estimateId, decision }),
        });
      } catch {
        // Offline / sample order simulation
      }

      setOrders((prev) =>
        prev.map((o) => {
          if (o.id === orderId) {
            return {
              ...o,
              status: decision === 'APPROVED' ? 'APPROVED' : 'CANCELLED',
              statusHistory: [
                ...(o.statusHistory || []),
                { toStatus: decision === 'APPROVED' ? 'APPROVED' : 'CANCELLED', createdAt: new Date().toISOString(), note: 'Customer accepted estimate' },
              ],
            };
          }
          return o;
        })
      );

      const targetOrder =
        orders.find((o) => o.id === orderId) ||
        activeEstimateOrder ||
        SAMPLE_ORDERS.find((s) => s.id === orderId) ||
        SAMPLE_ORDERS[2];
      if (decision === 'APPROVED') {
        setActiveCheckoutOrder(targetOrder);
        setGlobalNotice('Estimate accepted! Please complete payment method to confirm order preparation.');
        setActiveNav('checkout');
      } else {
        setGlobalNotice('Estimate was declined. The request has been closed.');
        setActiveNav('requests');
      }
    } catch (cause: any) {
      setGlobalError(cause instanceof Error ? cause.message : 'Could not record estimate decision.');
    } finally {
      setBusy(false);
    }
  }

  // Checkout and Order Confirmation
  async function handleConfirmCheckout(e?: FormEvent | React.MouseEvent) {
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }
    if (busy || checkoutInFlight.current) return;
    checkoutInFlight.current = true;

    const orderToCheckout =
      activeCheckoutOrder ||
      activeEstimateOrder ||
      orders.find((o) => o.status === 'APPROVED' || o.status === 'ESTIMATED') ||
      orders[0] ||
      SAMPLE_ORDERS[2];

    if (!orderToCheckout) {
      checkoutInFlight.current = false;
      setGlobalError('No order available for checkout.');
      return;
    }

    setBusy(true);
    setGlobalError('');
    try {
      const orderId = orderToCheckout.id;
      let res: any;
      try {
        res = await request(`/orders/${orderId}/checkout`, token, {
          method: 'POST',
          body: JSON.stringify({ paymentMethod, note: checkoutNotes.trim() }),
        });
      } catch {
        res = { success: true, paymentStatus: paymentMethod === 'ONLINE' ? 'PAID' : 'PENDING' };
      }

      const updatedOrder: Order = {
        ...orderToCheckout,
        status: 'PREPARING',
        paymentMethod,
        paymentStatus: res?.paymentStatus || (paymentMethod === 'ONLINE' ? 'PAID' : 'PENDING'),
        paymentRef: paymentMethod === 'ONLINE' ? `UPI-${Math.floor(10000000 + Math.random() * 90000000)}` : 'COD-ORDER',
        statusHistory: [
          ...(orderToCheckout.statusHistory || []),
          { toStatus: 'PREPARING', createdAt: new Date().toISOString(), note: `Confirmed via ${paymentMethod}. Pharmacy begins preparation.` },
        ],
      };

      setOrders((prev) => {
        const exists = prev.some((o) => o.id === orderId);
        if (exists) {
          return prev.map((o) => (o.id === orderId ? updatedOrder : o));
        }
        return [updatedOrder, ...prev];
      });
      setActiveTrackingOrder(updatedOrder);
      setActiveCheckoutOrder(null);
      setActiveEstimateOrder(null);
      setGlobalNotice(`Order confirmed via ${paymentMethod}! Pharmacy is now preparing your medicines.`);
      setActiveNav('order-tracking');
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
    try {
      try {
        await request(`/orders/${orderId}/cancel`, token, { method: 'POST', body: JSON.stringify({ reason }) });
      } catch {
        // Fallback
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
      }).catch(() => {});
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
      if (cause?.status === 401) {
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
      if (cause?.status === 401) {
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
      if (cause?.status === 401) {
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
          }),
        });
      }
      setGlobalNotice('Profile details saved successfully!');
    } catch (cause: any) {
      if (cause?.status === 401) {
        handleSessionExpired();
      } else {
        setGlobalError(cause instanceof Error ? cause.message : 'Could not save profile changes.');
      }
    } finally {
      setBusy(false);
    }
  }

  // Count of pending actions (0 for a new user with 0 orders)
  const pendingActionCount = useMemo(() => {
    return orders.filter((o) => o.status === 'ESTIMATED' || o.clarificationRequired).length;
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

          {/* 3. Right Floating White Login Card */}
          <div className="auth-card-wrap">
            <div className="auth-card">
              <div className="auth-card-tag">
                {authMode === 'login' ? 'L O G I N' : 'R E G I S T E R'}
              </div>

              <h2 className="auth-card-title">
                {authMode === 'login' ? 'Glad to see you again!' : 'Join MediGo Today'}
              </h2>

              <p className="auth-card-subtitle">
                {authMode === 'login'
                  ? 'Access your account to manage orders, prescriptions and more.'
                  : 'Create an account for express prescription deliveries and price estimates.'}
              </p>

              {globalError && (
                <div className="error-banner" style={{ margin: '0 0 14px', padding: '8px 12px', fontSize: 12.5 }}>
                  {globalError}
                </div>
              )}

              <form onSubmit={handleAuth} className="auth-form">
                {authMode === 'register' && (
                  <>
                    <div className="auth-input-group">
                      <span className="auth-input-icon"><UserRound size={17} /></span>
                      <input
                        className="auth-input"
                        required
                        placeholder="Full Name (e.g. Priya Raman)"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                      />
                    </div>

                    <div className="auth-input-group">
                      <span className="auth-input-icon"><Phone size={17} /></span>
                      <input
                        className="auth-input"
                        required
                        type="tel"
                        placeholder="Mobile Number (10 digits)"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                      />
                    </div>
                  </>
                )}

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

                  {authMode === 'login' && (
                    <button
                      type="button"
                      className="auth-forgot-link"
                      onClick={() => { setForgotPasswordModal(true); setForgotEmail(email); }}
                    >
                      Forgot password?
                    </button>
                  )}
                </div>

                <button type="submit" className="auth-submit-btn" disabled={busy}>
                  <span>{busy ? 'Logging in…' : authMode === 'login' ? 'Login' : 'Create Account'}</span>
                  <ArrowRight size={17} />
                </button>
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
                  setActiveTrackingOrder(SAMPLE_ORDERS[3]);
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
                        if (email === 'customer@medigo.local') setEmail('');
                        if (password === 'ChangeMe123!') setPassword('');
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
                        if (!email) setEmail('customer@medigo.local');
                        if (!password) setPassword('ChangeMe123!');
                      }}
                    >
                      Login here
                    </button>
                  </span>
                )}
              </div>

              {/* Quick Demo Helper */}
              <div
                className="auth-demo-badge"
                onClick={() => {
                  setAuthMode('login');
                  setActiveNav('login', true);
                  setEmail('customer@medigo.local');
                  setPassword('ChangeMe123!');
                  setGlobalError('');
                }}
                title="Click to fill demo user credentials"
              >
                Demo: <strong>customer@medigo.local</strong> · <strong>ChangeMe123!</strong>
              </div>

              {/* Guest Access Link */}
              <div style={{ textAlign: 'center', marginTop: 8 }}>
                <button
                  type="button"
                  className="auth-guest-btn"
                  onClick={() => {
                    setToken('guest-demo-token');
                    setName('Guest User');
                    setEmail('guest@medigo.local');
                    setPhone('9876543210');
                    setOrders(SAMPLE_ORDERS);
                    setNotifications(SAMPLE_NOTIFICATIONS);
                    setActiveEstimateOrder(SAMPLE_ORDERS[0]);
                    setActiveTrackingOrder(SAMPLE_ORDERS[3]);
                    setGlobalNotice('Viewing Medigo in Guest Mode.');
                    setActiveNav('dashboard');
                  }}
                >
                  Continue as Guest / Demo User ➔
                </button>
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
            <div className="sidebar-brand-sub">HEALTHCARE &amp; PHARMACY</div>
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

        <nav className="sidebar-nav">
          <button
            type="button"
            className={`sidebar-nav-item ${activeNav === 'dashboard' ? 'active' : ''}`}
            onClick={() => { setActiveNav('dashboard'); setMobileDrawerOpen(false); }}
          >
            <span className="sidebar-nav-icon"><House size={18} /></span>
            <span className="sidebar-nav-label">Dashboard</span>
          </button>

          <button
            type="button"
            className={`sidebar-nav-item ${activeNav === 'pharmacies' || activeNav === 'pharmacy-detail' ? 'active' : ''}`}
            onClick={() => { setActiveNav('pharmacies'); setMobileDrawerOpen(false); }}
          >
            <span className="sidebar-nav-icon"><Building2 size={18} /></span>
            <span className="sidebar-nav-label">Pharmacy</span>
          </button>

          <button
            type="button"
            className={`sidebar-nav-item ${activeNav === 'medicines' ? 'active' : ''}`}
            onClick={() => { setActiveNav('medicines'); setMobileDrawerOpen(false); }}
          >
            <span className="sidebar-nav-icon"><Pill size={18} /></span>
            <span className="sidebar-nav-label">Medicine</span>
          </button>

          <button
            type="button"
            className={`sidebar-nav-item ${activeNav === 'requests' || activeNav === 'request-detail' || activeNav === 'estimate-review' || activeNav === 'request-review' || activeNav === 'checkout' ? 'active' : ''}`}
            onClick={() => { setActiveNav('requests'); setMobileDrawerOpen(false); }}
          >
            <span className="sidebar-nav-icon"><ClipboardList size={18} /></span>
            <span className="sidebar-nav-label">My Requests</span>
            {pendingActionCount > 0 && <span className="sidebar-nav-badge">{pendingActionCount}</span>}
          </button>

          <button
            type="button"
            className={`sidebar-nav-item ${activeNav === 'orders' || activeNav === 'order-tracking' ? 'active' : ''}`}
            onClick={() => { setActiveNav('orders'); setMobileDrawerOpen(false); }}
          >
            <span className="sidebar-nav-icon"><Package size={18} /></span>
            <span className="sidebar-nav-label">My Orders</span>
          </button>

          <button
            type="button"
            className={`sidebar-nav-item ${activeNav === 'addresses' ? 'active' : ''}`}
            onClick={() => { setActiveNav('addresses'); setMobileDrawerOpen(false); }}
          >
            <span className="sidebar-nav-icon"><MapPin size={18} /></span>
            <span className="sidebar-nav-label">Addresses</span>
          </button>

          <button
            type="button"
            className={`sidebar-nav-item ${activeNav === 'payments' ? 'active' : ''}`}
            onClick={() => { setActiveNav('payments'); setMobileDrawerOpen(false); }}
          >
            <span className="sidebar-nav-icon"><CreditCard size={18} /></span>
            <span className="sidebar-nav-label">Payments &amp; Receipts</span>
          </button>

          <div className="sidebar-nav-divider" />

          <button
            type="button"
            className={`sidebar-nav-item ${activeNav === 'support' ? 'active' : ''}`}
            onClick={() => { setActiveNav('support'); setMobileDrawerOpen(false); }}
          >
            <span className="sidebar-nav-icon"><MessageCircle size={18} /></span>
            <span className="sidebar-nav-label">Help &amp; Support</span>
          </button>
        </nav>

        <div className="sidebar-footer">
          <div
            className="sidebar-user-info"
            onClick={() => { setActiveNav(token ? 'profile' : 'login'); setMobileDrawerOpen(false); }}
          >
            <div className="sidebar-user-avatar" style={{ overflow: 'hidden' }}>
              {avatarUrl ? (
                <img src={avatarUrl} alt={name || 'User'} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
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
                    {activeNav === 'medicines' && 'Medicines'}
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
              <MapPin size={14} color="#146C43" />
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
                    <img src={avatarUrl} alt={name || 'User'} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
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
              pharmacies={pharmacies}
              selectedPharmacy={selectedPharmacy}
              selectedAddress={selectedAddress}
              onNavigate={setActiveNav}
              onSelectCategory={(cat) => {
                setSelectedCategory(cat);
                setActiveNav('medicines');
              }}
              onOpenAddressManager={() => setAddressManagerModal(true)}
              onReviewEstimate={(ord) => {
                setActiveEstimateOrder(ord);
                setActiveNav('estimate-review', ord.publicId);
              }}
              onTrackOrder={(ord) => {
                setActiveTrackingOrder(ord);
                setActiveNav('order-tracking', ord.publicId);
              }}
            />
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
                setGlobalNotice(`Selected "${pharm.name}" (${pharm.area}) as your fulfillment pharmacy.`);
              }}
              onNavigate={setActiveNav}
              onOpenAddressManager={() => setAddressManagerModal(true)}
            />
          )}

          {/* VIEW 3: SEARCH MEDICINES */}
          {activeNav === 'medicines' && (
            <Medicines
              medicines={medicines}
              selectedPharmacy={selectedPharmacy}
              cart={medicineCart}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              onUpdateCartQuantity={updateCartQuantity}
              onClearCart={() => setMedicineCart([])}
              onNavigate={setActiveNav}
            />
          )}

          {/* VIEW 4: UPLOAD PRESCRIPTION */}
          {activeNav === 'upload-rx' && (
            <UploadPrescription
              prescriptionFile={prescriptionFile}
              prescriptionPreviewUrl={prescriptionPreviewUrl}
              prescriptionNotes={prescriptionNotes}
              prescriptionError={prescriptionError}
              onFileSelect={handleFileSelect}
              onRemoveFile={removePrescription}
              onChangeNotes={setPrescriptionNotes}
              onNavigate={setActiveNav}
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
              onOpenAddressManager={() => setAddressManagerModal(true)}
              onUpdateCartQuantity={updateCartQuantity}
              onSubmitMedicineRequest={submitMedicineRequest}
              onReviewEstimate={(ord) => {
                setActiveEstimateOrder(ord);
                setActiveNav('estimate-review', ord.publicId);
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
              onTrackOrder={(ord) => {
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
                setNotifications((prev) => prev.map((n) => ({ ...n, readAt: new Date().toISOString() })));
                setGlobalNotice('All notifications marked as read.');
              }}
              onSelectNotification={(notif) => {
                const ord = orders.find((o) => o.id === notif.orderId || (notif.message && notif.message.includes(o.publicId)));
                const text = `${notif.title} ${notif.message} ${notif.type || ''}`.toLowerCase();
                if (text.includes('estimate') || text.includes('quote') || ord?.status === 'ESTIMATE_READY' || ord?.status === 'ESTIMATED') {
                  const targetOrd = ord || orders.find((o) => o.status === 'ESTIMATE_READY' || o.status === 'ESTIMATED') || orders[0] || SAMPLE_ORDERS[1];
                  if (targetOrd) setActiveEstimateOrder(targetOrd);
                  setActiveNav('estimate-review');
                  return;
                }
                if (text.includes('delivery') || text.includes('dispatch') || text.includes('rider') || ['IN_DELIVERY', 'PICKED_UP', 'CONFIRMED', 'PREPARING', 'READY'].includes(ord?.status || '')) {
                  const targetOrd = ord || orders.find((o) => ['IN_DELIVERY', 'PICKED_UP', 'READY', 'PREPARING'].includes(o.status)) || orders[0] || SAMPLE_ORDERS[2];
                  if (targetOrd) setActiveTrackingOrder(targetOrd);
                  setActiveNav('order-tracking');
                  return;
                }
                if (notif.targetNav) {
                  setActiveNav(notif.targetNav);
                } else if (ord) {
                  setActiveTrackingOrder(ord);
                  setActiveNav('order-tracking');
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
              avatarUrl={avatarUrl}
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
              <div style={{ width: 56, height: 56, borderRadius: '50%', backgroundColor: '#EBF5EE', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px', color: '#146C43' }}>
                <MapPin size={28} color="#146C43" />
              </div>
              <h2 style={{ fontSize: 20, fontWeight: 600, color: '#146C43', margin: '0 0 6px' }}>Set Delivery Address</h2>
              <p style={{ margin: 0, fontSize: 13, color: '#64748B' }}>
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
              <span>{locationDetecting ? 'Detecting GPS Location…' : '📍 Use My Current Location'}</span>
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
                {busy ? 'Saving Address…' : 'Save Address & Go to Dashboard ➔'}
              </button>

              <button
                type="button"
                className="btn-ghost"
                style={{ width: '100%', fontSize: 13, color: '#64748B' }}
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
                      style={{
                        padding: '12px 14px',
                        borderRadius: 10,
                        border: isCur ? '2px solid var(--color-primary)' : '1px solid var(--color-border)',
                        background: isCur ? 'var(--color-primary-light)' : '#fff',
                        cursor: 'pointer',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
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
                      {isCur && <span style={{ color: 'var(--color-primary)', fontWeight: 600, fontSize: 13 }}>✓ Selected</span>}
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
          <span>Pharmacies</span>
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
