import { PrescriptionPreferences } from '../components/PrescriptionPreferences';
import { confirmAction } from "../../../shared-assets/confirm-action";
import { requestErrorMessage, requestFetch } from "../../../shared-assets/request-state";
import React, { useEffect, useLayoutEffect, useState, useMemo, useCallback, useRef, type FormEvent } from 'react';
import { gsap } from 'gsap';
import '../customer.css';
import '../../../shared-assets/medigo-card-background.css';
import {
  type Session,
  type Medicine,
  type Pharmacy,
  type Address,
  type Order,
  type CustomerNotification,
  type CartItem,
  type NavItem,
  type TrackingRoute,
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
  Truck,
  Heart,
  ArrowRight,
  Phone,
  ShoppingBag,
  Sun,
  Moon,
  NavHomeIcon,
  NavShopIcon,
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
import { PrescriptionSuccess } from './PrescriptionSuccess';
import { OrderConfirmationAnimation } from '../components/OrderConfirmationAnimation';
import AnimatedContent from '../components/AnimatedContent';
import SwipeToast from '../components/SwipeToast';
import { LandingPage, type LandingQuickArea } from '../components/LandingPage';
import { AboutPage } from '../components/AboutPage';
import { HowItWorksPage } from '../components/HowItWorksPage';
import type { PublicPageRoute } from '../components/PublicLayout';
import { GoogleSignIn } from '../components/GoogleSignIn';
import CodeSlots from '../components/CodeSlots';

function parsePublicPageRoute(pathname: string): PublicPageRoute {
  let clean = (pathname || '/').replace(/\/$/, '') || '/';
  if (clean === '/customer' || clean.startsWith('/customer/')) {
    clean = clean.replace(/^\/customer/, '') || '/';
  }
  if (clean === '/about') return 'about';
  if (clean === '/how-it-works') return 'how-it-works';
  return 'landing';
}

function getPublicPagePath(page: PublicPageRoute, currentPathname = ''): string {
  const hasCustomerPrefix =
    currentPathname === '/customer' || currentPathname.startsWith('/customer/');
  const prefix = hasCustomerPrefix ? '/customer' : '';
  if (page === 'about') return `${prefix}/about`;
  if (page === 'how-it-works') return `${prefix}/how-it-works`;
  return prefix || '/';
}

const apiUrl = import.meta.env.VITE_API_URL || '/api';
const tokenKey = 'medigo_customer_token';
const googleRefreshKey = 'medigo_customer_google_refresh';
let hasPlayedNavbarEntrance = false;

function resolveLocationRoute(pathname: string, hasToken: boolean): RouteInfo {
  const parsed = parseRoute(pathname);
  if (parsed.invalidPath) return parsed;
  if (parsed.nav === 'login' && typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('resetToken')) return parsed;
  if (!hasToken) {
    const clean = ((pathname || '/').replace(/\/$/, '') || '/').replace(/^\/customer(?=\/|$)/, '') || '/';
    if (clean === '/' || clean === '/home') {
      return { nav: 'login', path: getPublicPagePath('landing', pathname) };
    }
    const nav: NavItem = parsed.nav === 'register' ? 'register' : 'login';
    return { nav, path: getPathForNav(nav) };
  }
  if (parsed.nav === 'login' || parsed.nav === 'register' || parsed.nav === 'medicines') {
    return { nav: 'dashboard', path: getPathForNav('dashboard') };
  }
  return { nav: parsed.nav, path: getPathForNav(parsed.nav, parsed.param), param: parsed.param };
}

function getUnauthenticatedDeepLink(pathname: string): {
  openModal: boolean;
  mode: 'login' | 'register';
  target: { nav: NavItem; param?: string } | null;
  hint: string;
} {
  const clean = ((pathname || '/').replace(/\/$/, '') || '/').replace(/^\/customer(?=\/|$)/, '') || '/';
  if (clean === '/' || clean === '/home' || clean === '/about' || clean === '/how-it-works') {
    return { openModal: false, mode: 'login', target: null, hint: '' };
  }
  const parsed = parseRoute(pathname);
  if (parsed.invalidPath) {
    return { openModal: false, mode: 'login', target: null, hint: '' };
  }
  if (parsed.nav === 'register') {
    return { openModal: true, mode: 'register', target: null, hint: '' };
  }
  if (parsed.nav === 'login') {
    return { openModal: true, mode: 'login', target: null, hint: '' };
  }
  return {
    openModal: true,
    mode: 'login',
    target: { nav: parsed.nav, param: parsed.param },
    hint: 'Sign in to open this page in your ZiviPlus account.',
  };
}

function getPrimaryNavKey(nav: NavItem): NavItem | null {
  switch (nav) {
    case 'dashboard':
      return 'dashboard';
    case 'requests':
    case 'request-detail':
    case 'estimate-review':
    case 'request-review':
    case 'prescription-success':
    case 'checkout':
    case 'orders':
    case 'order-tracking':
      return 'orders';
    case 'payments':
      return 'payments';
    case 'support':
      return 'support';
    case 'pharmacies':
    case 'pharmacy-detail':
      return 'pharmacies';
    default:
      return null;
  }
}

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
  const timeoutMs = path.includes('/auth/') ? 30000 : path.endsWith('/tracking-route') ? 25000 : 15000;
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await requestFetch(`${apiUrl}${path}`, { ...options, headers, signal: controller.signal });
    clearTimeout(timeoutId);
    const body = await response.json().catch(() => ({}));
    if (response.status === 429) {
      throw new Error(path === '/auth/login'
        ? 'Too many sign-in attempts. Please wait a minute before trying again.'
        : 'Too many requests. Please wait before trying again.');
    }
    if (!response.ok) {
      const rawMessage = requestErrorMessage(response.status, body.message);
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
  const [token, setToken] = useState(() => (typeof window !== 'undefined' && !localStorage.getItem(googleRefreshKey) ? localStorage.getItem(tokenKey) || '' : ''));
  const [googleSessionPending, setGoogleSessionPending] = useState(() => typeof window !== 'undefined' && Boolean(localStorage.getItem(googleRefreshKey)));
  useEffect(() => {
    let active = true;
    async function refreshGoogle() {
      const refreshToken = localStorage.getItem(googleRefreshKey);
      if (!refreshToken) {
        if (active) setGoogleSessionPending(false);
        return;
      }
      try {
        const session = await request<Session & {refreshToken:string}>('/auth/google/refresh', '', {method:'POST',body:JSON.stringify({refreshToken})});
        if (!active || localStorage.getItem(googleRefreshKey) !== refreshToken) return;
        localStorage.setItem(googleRefreshKey, session.refreshToken);
        localStorage.setItem(tokenKey, session.accessToken);
        setToken(session.accessToken);
      } catch (cause) {
        if (!active) return;
        if ((cause as {status?:number}).status === 401 && localStorage.getItem(googleRefreshKey) === refreshToken) {
          localStorage.removeItem(googleRefreshKey);
          localStorage.removeItem(tokenKey);
          setToken('');
          setAuthMode('login');
          setAuthModalOpen(true);
          setActiveNav('login', true);
        } else setToken(localStorage.getItem(tokenKey) || '');
      } finally {
        if (active) setGoogleSessionPending(false);
      }
    }
    void refreshGoogle();
    const timer = window.setInterval(() => void refreshGoogle(), 7 * 60 * 60 * 1000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);
  const initialDeepLink = useMemo(() => {
    if (typeof window === 'undefined') {
      return { openModal: false, mode: 'login' as const, target: null, hint: '' };
    }
    const deepLink = getUnauthenticatedDeepLink(window.location.pathname);
    const hasSavedSession = Boolean(localStorage.getItem(tokenKey) || localStorage.getItem(googleRefreshKey)) && !new URLSearchParams(window.location.search).has('resetToken');
    return hasSavedSession ? { ...deepLink, openModal: false } : deepLink;
  }, []);
  const [authMode, setAuthMode] = useState<'login' | 'register'>(() => initialDeepLink.mode);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(() => initialDeepLink.openModal);
  const [authPromptHint, setAuthPromptHint] = useState(() => initialDeepLink.hint);
  const pendingPostAuthNavRef = useRef<NavItem | null>(initialDeepLink.target?.nav ?? null);
  const pendingPostAuthParamRef = useRef<string | undefined>(initialDeepLink.target?.param);
  const [landingDeliveryLocation, setLandingDeliveryLocation] = useState<{
    label: string;
    area: string;
    city: string;
    postalCode?: string;
    line1: string;
    latitude?: number;
    longitude?: number;
  } | null>(() => {
    try {
      const raw = localStorage.getItem('medigo_landing_location');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });



  const [publicPage, setPublicPage] = useState<PublicPageRoute>(() => {
    if (typeof window === 'undefined') return 'landing';
    return parsePublicPageRoute(window.location.pathname);
  });

  const prevTokenRef = useRef(token);
  useEffect(() => {
    if (!prevTokenRef.current && token) {
      setPublicPage('landing');
    }
    prevTokenRef.current = token;
  }, [token]);

  const navigatePublicPage = useCallback((page: PublicPageRoute) => {
    setAuthModalOpen(false);
    setAuthPromptHint('');
    setPublicPage(page);
    if (typeof window !== 'undefined') {
      const targetPath = getPublicPagePath(page, window.location.pathname);
      if (window.location.pathname !== targetPath) {
        window.history.pushState({ publicPage: page }, '', targetPath);
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const handleOpenLandingAuth = (mode: 'login' | 'register', targetNav?: NavItem, hint?: string) => {
    if (targetNav) {
      pendingPostAuthNavRef.current = targetNav;
      pendingPostAuthParamRef.current = undefined;
    }
    setAuthPromptHint(hint || '');
    setGlobalError('');
    setGlobalNotice('');
    setAuthMode(mode);
    setAuthModalOpen(true);
    if (publicPage === 'landing') {
      if (mode === 'register' && activeNav !== 'register') {
        setActiveNav('register', true);
      } else if (mode === 'login' && activeNav !== 'login') {
        setActiveNav('login', true);
      }
    }
  };

  // Navigation & View State (with URL routing synchronization)
  const [routeState, setRouteState] = useState<RouteInfo>(() => {
    if (typeof window === 'undefined') return { nav: 'login', path: '/login' };
    return resolveLocationRoute(window.location.pathname, Boolean(localStorage.getItem(tokenKey)));
  });
  const activeNav = routeState.nav;

  const handleCloseLandingAuth = useCallback(() => {
    setAuthModalOpen(false);
    setAuthPromptHint('');
    if (activeNav === 'register') {
      setAuthMode('login');
    }
    if (typeof window !== 'undefined') {
      const targetPath = getPublicPagePath(publicPage, window.location.pathname);
      if (window.location.pathname !== targetPath) {
        window.history.replaceState({ publicPage }, '', targetPath);
      }
      const nextState: RouteInfo = { nav: 'login', path: targetPath };
      routeStateRef.current = nextState;
      setRouteState(nextState);
    }
  }, [activeNav, publicPage]);

  useEffect(() => {
    if (!authModalOpen) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleCloseLandingAuth();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authModalOpen, handleCloseLandingAuth]);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [topbarHidden, setTopbarHidden] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const lastScrollTopRef = useRef(0);
  const mainViewportRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setTopbarHidden(false);
    setIsScrolled(false);
    setMobileDrawerOpen(false);
    lastScrollTopRef.current = 0;
    if (mainViewportRef.current) {
      mainViewportRef.current.scrollTop = 0;
    }
  }, [activeNav]);

  const navRafRef = useRef<number | null>(null);

  const updateFloatingNavOnScroll = useCallback((rawScrollTop: number) => {
    const currentScrollTop = Math.max(0, rawScrollTop);
    const nextScrolled = currentScrollTop > 12;
    setIsScrolled((prev) => (prev === nextScrolled ? prev : nextScrolled));

    if (currentScrollTop <= 16) {
      lastScrollTopRef.current = currentScrollTop;
      setTopbarHidden((prev) => (prev ? false : prev));
      return;
    }

    const diff = currentScrollTop - lastScrollTopRef.current;
    if (Math.abs(diff) < 12) {
      return;
    }

    if (diff > 0 && currentScrollTop > 72) {
      setTopbarHidden((prev) => (prev ? prev : true));
    } else if (diff < 0) {
      setTopbarHidden((prev) => (prev ? false : prev));
    }
    lastScrollTopRef.current = currentScrollTop;
  }, []);

  const handleContentScroll = (e: React.UIEvent<HTMLElement>) => {
    const scrollTop = e.currentTarget.scrollTop;
    if (navRafRef.current !== null) return;
    navRafRef.current = window.requestAnimationFrame(() => {
      navRafRef.current = null;
      const liveScrollTop = mainViewportRef.current?.scrollTop ?? scrollTop;
      updateFloatingNavOnScroll(liveScrollTop);
    });
  };

  useEffect(() => {
    if (typeof window === 'undefined' || !token) return;
    let ticking = false;
    const onWindowScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        ticking = false;
        const viewportScroll = mainViewportRef.current?.scrollTop ?? 0;
        if (viewportScroll <= 0) {
          updateFloatingNavOnScroll(window.scrollY || window.pageYOffset || 0);
        }
      });
    };
    window.addEventListener('scroll', onWindowScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onWindowScroll);
      if (navRafRef.current !== null) {
        window.cancelAnimationFrame(navRafRef.current);
        navRafRef.current = null;
      }
    };
  }, [token, updateFloatingNavOnScroll]);

  // Track navigation history stack so Back can accurately return to the previous page
  const navHistoryRef = useRef<Array<{ nav: NavItem; param?: string }>>([]);
  const routeStateRef = useRef<RouteInfo>(routeState);
  routeStateRef.current = routeState;

  // Synchronize browser history and URL on any navigation
  const setActiveNav = useCallback((navOrUpdater: NavItem | ((prev: NavItem) => NavItem), paramOrReplace?: string | boolean, maybeReplace?: boolean) => {
    const param = typeof paramOrReplace === 'string' ? paramOrReplace : undefined;
    const replace = typeof paramOrReplace === 'boolean' ? paramOrReplace : !!maybeReplace;
    const prev = routeStateRef.current;
    const requestedNav = typeof navOrUpdater === 'function' ? navOrUpdater(prev.nav) : navOrUpdater;
    const nextNav = requestedNav === 'requests' ? 'orders' : requestedNav;

    if (!replace && prev.nav !== nextNav) {
      navHistoryRef.current.push({ nav: prev.nav, param: prev.param });
    }
    const targetPath = getPathForNav(nextNav, param);
    if (typeof window !== 'undefined' && window.location.pathname !== targetPath) {
      if (replace) {
        window.history.replaceState({ nav: nextNav, param }, '', targetPath);
      } else {
        window.history.pushState({ nav: nextNav, param }, '', targetPath);
      }
    }
    const nextState: RouteInfo = { nav: nextNav, path: targetPath, param };
    routeStateRef.current = nextState;
    setRouteState(nextState);
  }, []);

  useEffect(() => {
    if (!token && !googleSessionPending && activeNav !== 'login' && activeNav !== 'register' && publicPage === 'landing') {
      setAuthMode('login');
      const landingPath = typeof window !== 'undefined' ? getPublicPagePath('landing', window.location.pathname) : '/';
      if (typeof window !== 'undefined' && window.location.pathname !== landingPath) {
        window.history.replaceState({ publicPage: 'landing' }, '', landingPath);
      }
      const nextState: RouteInfo = { nav: 'login', path: landingPath };
      routeStateRef.current = nextState;
      setRouteState(nextState);
    }
  }, [activeNav, googleSessionPending, publicPage, token]);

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
      const nextPublic = parsePublicPageRoute(window.location.pathname);
      setPublicPage(nextPublic);
      if (nextPublic !== 'landing') {
        window.scrollTo({ top: 0, behavior: 'auto' });
        return;
      }
      if (!localStorage.getItem(tokenKey)) {
        const deepLink = getUnauthenticatedDeepLink(window.location.pathname);
        pendingPostAuthNavRef.current = deepLink.target?.nav ?? null;
        pendingPostAuthParamRef.current = deepLink.target?.param;
        setAuthPromptHint(deepLink.hint);
        if (deepLink.openModal) {
          setAuthMode(deepLink.mode);
          setAuthModalOpen(true);
        }
      }
      const nextState = resolveLocationRoute(window.location.pathname, Boolean(localStorage.getItem(tokenKey)));
      if (window.location.pathname !== nextState.path) {
        window.history.replaceState({ nav: nextState.nav, param: nextState.param }, '', nextState.path);
      }
      routeStateRef.current = nextState;
      setRouteState(nextState);
      if (nextState.nav === 'login') setAuthMode('login');
      if (nextState.nav === 'register') setAuthMode('register');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Normalize initial URL on mount (without blowing away parameters or public subpages)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const initialPublic = parsePublicPageRoute(window.location.pathname);
    if (initialPublic !== 'landing') {
      setPublicPage(initialPublic);
      return;
    }
    const nextState = resolveLocationRoute(window.location.pathname, Boolean(localStorage.getItem(tokenKey)));
    if (nextState.nav === 'login') setAuthMode('login');
    if (nextState.nav === 'register') setAuthMode('register');
    if (window.location.pathname !== nextState.path) {
      window.history.replaceState({ nav: nextState.nav, param: nextState.param }, '', nextState.path);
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
    if (publicPage === 'about') {
      document.title = 'About Us | ZIVIPLUS';
      return;
    }
    if (publicPage === 'how-it-works') {
      document.title = 'How It Works | ZIVIPLUS';
      return;
    }
    const titles: Record<NavItem, string> = {
      dashboard: 'Dashboard',
      pharmacies: 'Select Pharmacy',
      'pharmacy-detail': 'Pharmacy Details',
      medicines: 'Search Medicines',
      'upload-rx': 'Upload Prescription',
      'prescription-success': 'Prescription Submitted Successfully',
      requests: 'My Orders',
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
    document.title = `${titles[activeNav] || 'Customer'} | ZIVIPLUS`;
  }, [activeNav, publicPage]);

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

  const floatingNavRef = useRef<HTMLElement | null>(null);
  const [navbarEntering, setNavbarEntering] = useState(() => !hasPlayedNavbarEntrance);
  const isPortalNavbarVisible = !splashVisible && activeNav !== 'login' && activeNav !== 'register';

  useLayoutEffect(() => {
    if (!navbarEntering || !isPortalNavbarVisible) return undefined;
    const navEl = floatingNavRef.current;
    if (!navEl) return undefined;

    const reduceMotion =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);

    if (reduceMotion) {
      hasPlayedNavbarEntrance = true;
      setNavbarEntering(false);
      return undefined;
    }

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        onComplete: () => {
          hasPlayedNavbarEntrance = true;
          setNavbarEntering(false);
          gsap.set(navEl, { clearProps: 'transform,opacity' });
        },
      });

      tl.fromTo(
        navEl,
        { y: -26, scale: 0.986 },
        {
          y: 0,
          scale: 1,
          duration: 0.72,
          ease: 'back.out(1.12)',
        },
        0
      ).fromTo(
        navEl,
        { opacity: 0 },
        {
          opacity: 1,
          duration: 0.42,
          ease: 'power2.out',
        },
        0
      );
    }, navEl);

    return () => ctx.revert();
  }, [navbarEntering, isPortalNavbarVisible]);

  const activePrimaryKey = getPrimaryNavKey(activeNav);
  const navLinksRef = useRef<HTMLElement | null>(null);
  const navPillRef = useRef<HTMLSpanElement | null>(null);
  const navTabRefs = useRef<Partial<Record<NavItem, HTMLButtonElement | null>>>({});
  const pillVisibleRef = useRef(false);
  const prevPrimaryKeyRef = useRef<NavItem | null>(null);

  useLayoutEffect(() => {
    if (!isPortalNavbarVisible) {
      pillVisibleRef.current = false;
      prevPrimaryKeyRef.current = null;
      return undefined;
    }

    const pillEl = navPillRef.current;
    const linksEl = navLinksRef.current;
    if (!pillEl || !linksEl) return undefined;

    const reduceMotion =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);

    if (!activePrimaryKey) {
      if (pillVisibleRef.current) {
        gsap.to(pillEl, {
          opacity: 0,
          duration: reduceMotion ? 0 : 0.18,
          ease: 'power2.out',
          overwrite: 'auto',
        });
      } else {
        gsap.set(pillEl, { opacity: 0 });
      }
      pillVisibleRef.current = false;
      prevPrimaryKeyRef.current = null;
      return undefined;
    }

    const activeBtn = navTabRefs.current[activePrimaryKey];
    if (!activeBtn) return undefined;

    const syncPill = (animate: boolean) => {
      const width = activeBtn.offsetWidth;
      const height = activeBtn.offsetHeight;
      if (width <= 0 || height <= 0) {
        gsap.set(pillEl, { opacity: 0, overwrite: 'auto' });
        return;
      }

      const targetProps = {
        x: activeBtn.offsetLeft,
        y: activeBtn.offsetTop,
        width,
        height,
        opacity: 1,
        overwrite: 'auto' as const,
      };

      if (animate) {
        gsap.to(pillEl, {
          ...targetProps,
          duration: 0.36,
          ease: 'power3.out',
        });
      } else {
        gsap.set(pillEl, targetProps);
      }
    };

    const shouldSlide =
      !reduceMotion &&
      pillVisibleRef.current &&
      prevPrimaryKeyRef.current !== null &&
      prevPrimaryKeyRef.current !== activePrimaryKey;

    syncPill(shouldSlide);
    pillVisibleRef.current = true;
    prevPrimaryKeyRef.current = activePrimaryKey;

    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => {
      syncPill(false);
    });
    ro.observe(linksEl);
    ro.observe(activeBtn);

    return () => {
      ro.disconnect();
    };
  }, [activePrimaryKey, isPortalNavbarVisible]);

  const [email, setEmail] = useState(() => {
    const saved = localStorage.getItem('medigo_customer_email');
    return saved && !saved.includes('medigo.local') ? saved : '';
  });
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [registrationEmailSent, setRegistrationEmailSent] = useState('');
  const [registrationOtp, setRegistrationOtp] = useState('');
  const [registrationOtpStatus, setRegistrationOtpStatus] = useState<'idle' | 'error' | 'success'>('idle');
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
  const [avatarImgFailed, setAvatarImgFailed] = useState(false);

  useEffect(() => {
    setAvatarImgFailed(false);
  }, [avatarUrl]);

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
  const [forgotBusy, setForgotBusy] = useState(false);
  const [forgotError, setForgotError] = useState('');
  const [forgotNotice, setForgotNotice] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [resetPassword, setResetPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');
  const [resetBusy, setResetBusy] = useState(false);
  const [resetError, setResetError] = useState('');
  const [logoutConfirmModal, setLogoutConfirmModal] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const tokenParam = params.get('resetToken')?.trim();
    if (tokenParam) {
      setResetToken(tokenParam);
      setResetError('');
      setResetPassword('');
      setResetConfirmPassword('');
    }
  }, []);

  // Core Data: Authenticated accounts start empty (until loaded), guest/demo accounts start with sample data
  const [orders, setOrders] = useState<Order[]>(() => (localStorage.getItem(tokenKey) ? [] : SAMPLE_ORDERS));
  const [medicines, setMedicines] = useState<Medicine[]>(SAMPLE_MEDICINES);
  const [pharmacies, setPharmacies] = useState<Pharmacy[]>(token ? [] : SAMPLE_PHARMACIES);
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
  const [prescriptionIssueDate, setPrescriptionIssueDate] = useState<string>('');
  const [isIssueDateUnconfirmed, setIsIssueDateUnconfirmed] = useState<boolean>(false);
  const [preferredPharmacy, setPreferredPharmacy] = useState('');
  const [strictPharmacy, setStrictPharmacy] = useState(false);
  const [acceptsAlternatives, setAcceptsAlternatives] = useState(false);
  const [eligibleShops, setEligibleShops] = useState<Pharmacy[]>([]);
  const deliveryPin = selectedAddress?.postalCode;
  useEffect(() => {
    let cancelled = false;
    setEligibleShops([]);
    if (token && deliveryPin) {
      request<Pharmacy[]>(`/pharmacies?postalCode=${encodeURIComponent(deliveryPin)}`, token)
        .then(shops => { if (!cancelled) setEligibleShops(shops); })
        .catch(() => { if (!cancelled) setGlobalError('Could not load pharmacies for your PIN code.'); });
    }
    return () => { cancelled = true; };
  }, [deliveryPin, token]);

  const availablePharmacyPool = useMemo(() => {
    const merged = [...eligibleShops, ...pharmacies];
    const seen = new Set<string>();
    return merged.filter((p) => {
      if (!p?.id || seen.has(p.id)) return false;
      seen.add(p.id);
      return true;
    });
  }, [eligibleShops, pharmacies]);
  const selectedPreferredPharmacyObj = useMemo(
    () => (preferredPharmacy ? availablePharmacyPool.find((shop) => shop.id === preferredPharmacy) || null : null),
    [preferredPharmacy, availablePharmacyPool]
  );

  const activeShopsForPrefs = token && deliveryPin ? eligibleShops : pharmacies;
  const routingFields = (
    <PrescriptionPreferences
      shops={activeShopsForPrefs}
      selectedId={preferredPharmacy}
      selectedName={selectedPreferredPharmacyObj?.name}
      strict={strictPharmacy}
      alternatives={acceptsAlternatives}
      onSelect={id => { setPreferredPharmacy(id); setStrictPharmacy(false); }}
      onStrict={setStrictPharmacy}
      onAlternatives={setAcceptsAlternatives}
      onChangePharmacy={() => setActiveNav('pharmacies')}
    />
  );

  const cartRoutingFields = (
    <PrescriptionPreferences
      shops={activeShopsForPrefs}
      selectedId={preferredPharmacy}
      selectedName={selectedPreferredPharmacyObj?.name}
      strict={strictPharmacy}
      alternatives={acceptsAlternatives}
      onSelect={id => { setPreferredPharmacy(id); setStrictPharmacy(false); }}
      onStrict={setStrictPharmacy}
      onAlternatives={setAcceptsAlternatives}
      onChangePharmacy={() => setActiveNav('pharmacies')}
      showSummaryHeader
    />
  );

  // Active Flow Objects (Full-Page Workflow State)
  const [activeEstimateOrder, setActiveEstimateOrder] = useState<Order | null>(null);
  const [activeCheckoutOrder, setActiveCheckoutOrder] = useState<Order | null>(null);
  const [activeTrackingOrder, setActiveTrackingOrder] = useState<Order | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'ONLINE'>('COD');
  const [checkoutNotes, setCheckoutNotes] = useState('');
  const checkoutInFlight = useRef(false);
  const requestInFlight = useRef(false);
  const requestIdempotencyKeyRef = useRef<string | null>(null);
  const [orderConfirmationState, setOrderConfirmationState] = useState<{
    order: Order;
    leaving: boolean;
  } | null>(null);
  const confirmedOrderIdsRef = useRef<Set<string>>(new Set());
  const pendingConfirmationRef = useRef<{ order: Order; notice: string } | null>(null);
  const confirmationDismissTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (confirmationDismissTimerRef.current !== null) {
        window.clearTimeout(confirmationDismissTimerRef.current);
      }
    };
  }, []);

  const handleOrderConfirmationComplete = useCallback(() => {
    const pending = pendingConfirmationRef.current;
    if (!pending) {
      setOrderConfirmationState(null);
      return;
    }
    pendingConfirmationRef.current = null;
    setActiveTrackingOrder(pending.order);
    setActiveCheckoutOrder(null);
    setActiveEstimateOrder(null);
    setGlobalNotice(pending.notice);
    setActiveNav('order-tracking', pending.order.publicId, true);
    setOrderConfirmationState((prev) => (prev ? { ...prev, leaving: true } : null));
    if (confirmationDismissTimerRef.current !== null) {
      window.clearTimeout(confirmationDismissTimerRef.current);
    }
    confirmationDismissTimerRef.current = window.setTimeout(() => {
      confirmationDismissTimerRef.current = null;
      setOrderConfirmationState(null);
    }, 320);
  }, [setActiveNav]);

  // Sync valid order for checkout (only after customer accepted the quotation and before payment succeeds)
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

  // Sync valid order for estimate review (only when the final quotation exists)
  useEffect(() => {
    if (activeNav === 'estimate-review') {
      if (routeState.param) {
        const targeted = orders.find((o) => o.publicId === routeState.param || o.id === routeState.param);
        setActiveEstimateOrder(targeted || null);
        return;
      }
      if (activeEstimateOrder && (isAwaitingCustomerQuotationReview(activeEstimateOrder) || needsCustomerPayment(activeEstimateOrder))) {
        return;
      }
      const fallback =
        orders.find((o) => isAwaitingCustomerQuotationReview(o)) ||
        orders.find((o) => needsCustomerPayment(o)) ||
        (!token ? SAMPLE_ORDERS[0] : null);
      if (fallback) setActiveEstimateOrder(fallback);
    }
  }, [activeNav, activeEstimateOrder, orders, routeState.param, token]);

  // Sync valid order for order tracking ONLY after payment confirmation
  useEffect(() => {
    if (activeNav === 'order-tracking') {
      if (routeState.param) {
        const targeted = orders.find((o) => o.publicId === routeState.param || o.id === routeState.param) || null;
        if (targeted) {
          setActiveTrackingOrder(isOrderTrackable(targeted) || targeted.status === 'DELIVERED' ? targeted : null);
        } else {
          setActiveTrackingOrder((prev) =>
            prev &&
            (prev.publicId === routeState.param || prev.id === routeState.param) &&
            (isOrderTrackable(prev) || prev.status === 'DELIVERED')
              ? prev
              : null
          );
        }
        return;
      }
      if (activeTrackingOrder && (isOrderTrackable(activeTrackingOrder) || activeTrackingOrder.status === 'DELIVERED')) return;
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
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const notifsSeededRef = useRef(false);
  const [liveToastNotifs, setLiveToastNotifs] = useState<CustomerNotification[]>([]);

  // Handle Session Expiration Gracefully
  const handleSessionExpired = useCallback((customMsg?: string) => {
    const intended = getUnauthenticatedDeepLink(window.location.pathname);
    pendingPostAuthNavRef.current = intended.target?.nav ?? null;
    pendingPostAuthParamRef.current = intended.target?.param;
    setAuthMode('login');
    setAuthModalOpen(true);
    localStorage.removeItem(tokenKey);
    localStorage.removeItem(googleRefreshKey);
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
    seenNotifIdsRef.current.clear();
    notifsSeededRef.current = false;
    setLiveToastNotifs([]);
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
      const incoming = notifRes.data;
      if (notifsSeededRef.current) {
        const freshUnread = incoming.filter((n) => !seenNotifIdsRef.current.has(n.id) && !n.readAt);
        if (freshUnread.length > 0) {
          setLiveToastNotifs((prev) => {
            const existingIds = new Set(prev.map((item) => item.id));
            const uniqueFresh = freshUnread.filter((n) => !existingIds.has(n.id));
            return [...prev, ...uniqueFresh].slice(-3);
          });
        }
      }
      incoming.forEach((n) => seenNotifIdsRef.current.add(n.id));
      notifsSeededRef.current = true;
      setNotifications(incoming);
    }
  }, [token]);

  useEffect(() => {
    if (!token) return;
    const timer = window.setInterval(() => void refreshLiveState(), 10_000);
    return () => window.clearInterval(timer);
  }, [token, refreshLiveState]);

  const handleSelectNotification = useCallback(async (notif: CustomerNotification) => {
    if (!notif.readAt) {
      const nowIso = new Date().toISOString();
      setNotifications((prev) => prev.map((n) => (n.id === notif.id ? { ...n, readAt: nowIso } : n)));
      if (token && !notif.id.startsWith('notif-')) {
        void request(`/customer/notifications/${notif.id}/read`, token, { method: 'PATCH', body: '{}' }).catch(() => {});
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
      setActiveNav('orders');
    }
  }, [orders, token, setActiveNav]);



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

  // Auto-dismiss auth screen inline notices; inside the portal SwipeToast handles the fuse timer
  useEffect(() => {
    if (!globalNotice || (activeNav !== 'login' && activeNav !== 'register')) return;
    const timer = setTimeout(() => {
      setGlobalNotice('');
    }, 4000);
    return () => clearTimeout(timer);
  }, [globalNotice, activeNav]);

  async function loadData() {
    setBusy(true);
    setGlobalError('');
    try {
      let profileAddresses: Address[] = [];
      let loadedName = name;
      let loadedPhone = phone;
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
            if (profileRes.customer?.name) {
              loadedName = profileRes.customer.name;
              setName(profileRes.customer.name);
            }
            if (profileRes.customer?.phone) {
              loadedPhone = profileRes.customer.phone;
              setPhone(profileRes.customer.phone);
            }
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
        const loadedNotifs = notifRes.data || [];
        seenNotifIdsRef.current = new Set(loadedNotifs.map((n) => n.id));
        notifsSeededRef.current = true;
        setOrders(orderRes.data || []);
        setNotifications(loadedNotifs);
      } else {
        setOrders(SAMPLE_ORDERS);
        setNotifications(SAMPLE_NOTIFICATIONS);
      }

      if (medRes.length > 0) {
        setMedicines(medRes);
      }

      if (token) {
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
          receiverName: loadedName || name || 'Customer',
          receiverPhone: loadedPhone || phone || '',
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
      setRegistrationOtpStatus('idle');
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
      setRegistrationOtpStatus('success');
      setRegistrationEmailSent(normalizedEmail);
      setGlobalNotice('Email verified successfully! You can now complete your registration.');
    } catch (cause) {
      setRegistrationOtpStatus('error');
      setGlobalError(cause instanceof Error ? cause.message : 'Could not verify the code. Please check and try again.');
    } finally {
      setVerifyingCode(false);
    }
  }

  // Auth Handling
  async function handleGoogleCredential(idToken:string) {
    setBusy(true);
    setGlobalError('');
    try {
      const session = await request<Session & {refreshToken:string;needsAddressSetup:boolean}>('/auth/google', '', {method:'POST',body:JSON.stringify({idToken})});
      if (session.user.role !== 'CUSTOMER') throw new Error('Please sign in with a Customer account.');
      localStorage.setItem(tokenKey, session.accessToken);
      localStorage.setItem(googleRefreshKey, session.refreshToken);
      localStorage.setItem('medigo_customer_email', session.user.email);
      localStorage.setItem('medigo_customer_user_id', session.user.id);
      setUserId(session.user.id);
      setEmail(session.user.email);
      setName(session.user.name || '');
      setPhone(session.user.phone || '');
      setAvatarUrl('');
      setToken(session.accessToken);
      setAddrLabel('Home');
      setAddrReceiverName(session.user.name || '');
      setAddrReceiverPhone(session.user.phone || '');
      setAddrLine1(landingDeliveryLocation?.line1 || '');
      setAddrArea(landingDeliveryLocation?.area || 'Adyar');
      setAddrCity(landingDeliveryLocation?.city || 'Chennai');
      setAddrPostalCode(landingDeliveryLocation?.postalCode || '600020');
      setAddrLandmark('');
      setAddrLatitude(landingDeliveryLocation?.latitude ?? null);
      setAddrLongitude(landingDeliveryLocation?.longitude ?? null);
      setOrders([]);
      setNotifications([]);
      setActiveEstimateOrder(null);
      setActiveTrackingOrder(null);
      setShowAddressOnboarding(session.needsAddressSetup);
      const nextNav = pendingPostAuthNavRef.current || 'dashboard';
      const nextParam = pendingPostAuthParamRef.current;
      pendingPostAuthNavRef.current = null;
      pendingPostAuthParamRef.current = undefined;
      setAuthPromptHint('');
      setAuthModalOpen(false);
      setActiveNav(nextNav, nextParam);
    } catch (cause) {
      setGlobalError(cause instanceof Error ? cause.message : 'Google Sign-In failed.');
    } finally { setBusy(false); }
  }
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

        localStorage.removeItem(googleRefreshKey);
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
        const nextNav = pendingPostAuthNavRef.current || 'dashboard';
        const nextParam = pendingPostAuthParamRef.current;
        pendingPostAuthNavRef.current = null;
        pendingPostAuthParamRef.current = undefined;
        setAuthPromptHint('');
        setAuthModalOpen(false);
        setGlobalNotice('Welcome back! Loading your account.');
        setActiveNav(nextNav, nextParam);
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
        localStorage.removeItem(googleRefreshKey);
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
          const nextNav = pendingPostAuthNavRef.current || 'dashboard';
          const nextParam = pendingPostAuthParamRef.current;
          pendingPostAuthNavRef.current = null;
          pendingPostAuthParamRef.current = undefined;
          setAuthPromptHint('');
          setAuthModalOpen(false);
          setGlobalNotice('Welcome back! You are now signed in.');
          setActiveNav(nextNav, nextParam);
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
          setAddrLine1(landingDeliveryLocation?.line1 || '');
          setAddrArea(landingDeliveryLocation?.area || 'Adyar');
          if (landingDeliveryLocation?.city) setAddrCity(landingDeliveryLocation.city);
          if (landingDeliveryLocation?.postalCode) setAddrPostalCode(landingDeliveryLocation.postalCode);
          if (typeof landingDeliveryLocation?.latitude === 'number') setAddrLatitude(landingDeliveryLocation.latitude);
          if (typeof landingDeliveryLocation?.longitude === 'number') setAddrLongitude(landingDeliveryLocation.longitude);
          setOrders([]);
          setNotifications([]);
          setActiveEstimateOrder(null);
          setActiveTrackingOrder(null);
          setShowAddressOnboarding(true);
          const nextNav = pendingPostAuthNavRef.current || 'dashboard';
          const nextParam = pendingPostAuthParamRef.current;
          pendingPostAuthNavRef.current = null;
          pendingPostAuthParamRef.current = undefined;
          setAuthPromptHint('');
          setAuthModalOpen(false);
          setGlobalNotice('Account created successfully! Welcome to ZIVIPLUS.');
          setActiveNav(nextNav, nextParam);
        }
      }
    } catch (cause: any) {
      setGlobalError(cause instanceof Error ? cause.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  }

  function handleSignOut() {
    if (token) void request('/auth/logout', token, {method:'POST',body:'{}'}).catch(() => {});
    localStorage.removeItem(tokenKey);
    localStorage.removeItem(googleRefreshKey);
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
    seenNotifIdsRef.current.clear();
    notifsSeededRef.current = false;
    setLiveToastNotifs([]);
    setGlobalNotice('');
    setGlobalError('');
    setOrders(SAMPLE_ORDERS);
    setNotifications(SAMPLE_NOTIFICATIONS);
    setActiveEstimateOrder(SAMPLE_ORDERS[0]);
    setActiveTrackingOrder(SAMPLE_ORDERS[2]);
    pendingPostAuthNavRef.current = null;
    setAuthPromptHint('');
    setAuthModalOpen(false);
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
    if (token && preferredPharmacy && !eligibleShops.some(shop => shop.id === preferredPharmacy)) {
      setGlobalError('Choose a pharmacy serving your delivery address.');
      return;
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
        if (!coverage.serviceable && !prescriptionFile) {
          setGlobalError(`PIN code ${selectedAddress.postalCode || '(missing)'} is not currently covered by an active service area.`);
          requestInFlight.current = false;
          setBusy(false);
          return;
        }
        if (!coverage.services.medicine && !prescriptionFile) {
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
      const candidatePhone = (selectedAddress.receiverPhone || phone || savedAddresses.find(a => a.receiverPhone)?.receiverPhone || '').trim();
      if (candidatePhone && !/^\+?[0-9 ()-]{7,20}$/.test(candidatePhone)) {
        setGlobalError('Please enter a valid 10-digit mobile number on your profile or address.');
        requestInFlight.current = false;
        setBusy(false);
        return;
      }
      const body = new FormData();
      if (candidatePhone) body.set('phone', candidatePhone);
      body.set('addressId', selectedAddress.id);
      body.set('line1', selectedAddress.line1);
      body.set('area', selectedAddress.area);
      body.set('city', selectedAddress.city);
      if (selectedAddress.postalCode) body.set('postalCode', selectedAddress.postalCode);
      if (preferredPharmacy) body.set('pharmacyId', preferredPharmacy);
      body.set('pharmacyRouting', preferredPharmacy ? (strictPharmacy ? 'ONLY' : 'PREFERRED') : 'ANY');
      body.set('acceptsAlternatives', String(acceptsAlternatives));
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
          preferredPharmacy: availablePharmacyPool.find(shop => shop.id === preferredPharmacy)?.name,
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
      setPreferredPharmacy('');
      setStrictPharmacy(false);
      setAcceptsAlternatives(false);
      setPrescriptionNotes('');
      setSubmittedOrder(createdOrder);
      setActiveNav('prescription-success', createdOrder.publicId);
      setGlobalNotice(`Prescription Request ${createdOrder.publicId} sent for pharmacy review.`);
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
      setGlobalError('Only a final quotation can be accepted or rejected.');
      return;
    }
    if (decision === 'CANCELLED' && !(await confirmAction('Are you sure you want to decline this quotation?'))) return;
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
        setActiveNav('orders');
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
    setGlobalError('Payment is locked until the pharmacy sends the final quotation and you accept it.');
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
      setGlobalError('Accept the pharmacy quotation before proceeding to payment.');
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

      const confirmationNotice =
        paymentMethod === 'ONLINE'
          ? 'Payment successful! Order tracking is now active and the pharmacy has started preparing your medicines.'
          : 'Cash on Delivery confirmed! Order tracking is now active and the pharmacy has started preparing your medicines.';

      if (!confirmedOrderIdsRef.current.has(updatedOrder.id)) {
        confirmedOrderIdsRef.current.add(updatedOrder.id);
        pendingConfirmationRef.current = { order: updatedOrder, notice: confirmationNotice };
        setOrderConfirmationState({ order: updatedOrder, leaving: false });
        return;
      }

      setActiveTrackingOrder(updatedOrder);
      setActiveCheckoutOrder(null);
      setActiveEstimateOrder(null);
      setGlobalNotice(confirmationNotice);
      setActiveNav('order-tracking', updatedOrder.publicId, true);
    } catch (cause: any) {
      setGlobalError(cause instanceof Error ? cause.message : 'Could not complete checkout.');
    } finally {
      setBusy(false);
      checkoutInFlight.current = false;
    }
  }

  // Order Cancellation
  async function handleCancelRequest(orderId: string, customReason?: string) {
    let reason = customReason;
    if (reason === undefined) {
      const prompted = window.prompt('Please enter the cancellation reason:');
      if (prompted === null) return;
      reason = prompted.trim() || 'Cancelled by customer';
    }
    setBusy(true);
    setGlobalError('');
    try {
      if (token) {
        await request(`/orders/${orderId}/cancel`, token, { method: 'POST', body: JSON.stringify({ reason }) });
      }
      setOrders((prev) => prev.map((o) => (o.id === orderId || o.publicId === orderId ? { ...o, status: 'CANCELLED' } : o)));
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

  function getBrowserPosition(options: PositionOptions): Promise<GeolocationPosition> {
    return new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, options);
    });
  }

  async function fetchReverseGeocodedAddress(lat: number, lng: number): Promise<{
    area: string;
    line1: string;
    city: string;
    postalCode: string;
  } | null> {
    const fetchWithTimeout = async (url: string, ms: number) => {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), ms);
      try {
        return await fetch(url, { headers: { Accept: 'application/json' }, signal: controller.signal });
      } finally {
        window.clearTimeout(timer);
      }
    };

    try {
      const res = await fetchWithTimeout(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&addressdetails=1&zoom=18`,
        4500
      );
      if (res.ok) {
        const data = await res.json();
        const addr = data?.address || {};
        const area =
          addr.suburb ||
          addr.neighbourhood ||
          addr.residential ||
          addr.city_district ||
          addr.quarter ||
          addr.town_district ||
          addr.village ||
          addr.county ||
          '';
        const city = addr.city || addr.town || addr.municipality || addr.state_district || addr.state || '';
        const streetParts = [addr.house_number, addr.road || addr.pedestrian || addr.street || addr.building].filter(Boolean);
        const line1 = streetParts.join(', ') || (area ? `${area} Main Road` : '') || data?.display_name?.split(',').slice(0, 2).join(', ') || '';
        const postalCode = addr.postcode || '';
        if (area || city || line1) {
          return {
            area: area || city || 'Current Location',
            line1: line1 || `${area || city || 'GPS'} Location`,
            city: city || selectedAddress?.city || 'Chennai',
            postalCode,
          };
        }
      }
    } catch {
      // fall through to secondary reverse geocoder
    }

    try {
      const bdcRes = await fetchWithTimeout(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`,
        4500
      );
      if (bdcRes.ok) {
        const data = await bdcRes.json();
        const area = data.locality || data.cityDistrict || data.principalSubdivision || '';
        const city = data.city || data.locality || data.principalSubdivision || '';
        const postalCode = data.postcode || '';
        if (area || city) {
          return {
            area: area || city,
            line1: area && city && area !== city ? `${area}, ${city}` : `${area || city} Current Location`,
            city: city || selectedAddress?.city || 'Chennai',
            postalCode,
          };
        }
      }
    } catch {
      // fall through to local Chennai/GPS fallback
    }

    return null;
  }

  // Address GPS Detection Handler (works both inside address modals and directly on Upload Prescription)
  async function detectCurrentLocation(applyToSelectedAddress = false) {
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setGlobalError('GPS location detection requires HTTPS or localhost.');
      return;
    }
    if (!navigator.geolocation) {
      setGlobalError('Geolocation is not supported by your browser.');
      return;
    }
    setGlobalError('');
    setLocationDetecting(true);
    setLocationStatus('Accessing device GPS…');

    let pos: GeolocationPosition;
    try {
      pos = await getBrowserPosition({ timeout: 7000, enableHighAccuracy: true, maximumAge: 30000 });
    } catch (firstErr: any) {
      if (firstErr?.code === 1) {
        setLocationDetecting(false);
        setLocationStatus('');
        setGlobalError('Location permission denied. Please enable location access in your browser settings.');
        return;
      }
      try {
        // Fallback for desktop / non-GPS devices when high-accuracy times out or is unavailable
        pos = await getBrowserPosition({ timeout: 10000, enableHighAccuracy: false, maximumAge: 120000 });
      } catch (secondErr: any) {
        setLocationDetecting(false);
        setLocationStatus('');
        const msg =
          secondErr?.code === 1
            ? 'Location permission denied. Please enable location access in your browser settings.'
            : secondErr?.message || 'Unable to detect your GPS coordinates.';
        setGlobalError(`Could not detect location: ${msg}`);
        return;
      }
    }

    const lat = pos.coords.latitude;
    const lng = pos.coords.longitude;
    setAddrLatitude(lat);
    setAddrLongitude(lng);

    const geocoded = await fetchReverseGeocodedAddress(lat, lng);

    let detectedArea = geocoded?.area || '';
    let detectedStreet = geocoded?.line1 || '';
    let detectedCity = geocoded?.city || '';
    let detectedPincode = geocoded?.postalCode || '';

    if (!geocoded) {
      if (Math.abs(lat - 13.001) < 0.03 && Math.abs(lng - 80.256) < 0.03) {
        detectedArea = 'Adyar'; detectedPincode = '600020'; detectedCity = 'Chennai';
      } else if (Math.abs(lat - 12.999) < 0.03 && Math.abs(lng - 80.269) < 0.03) {
        detectedArea = 'Besant Nagar'; detectedPincode = '600090'; detectedCity = 'Chennai';
      } else if (Math.abs(lat - 13.033) < 0.03 && Math.abs(lng - 80.267) < 0.03) {
        detectedArea = 'Mylapore'; detectedPincode = '600004'; detectedCity = 'Chennai';
      } else if (Math.abs(lat - 13.041) < 0.03 && Math.abs(lng - 80.233) < 0.03) {
        detectedArea = 'T. Nagar'; detectedPincode = '600017'; detectedCity = 'Chennai';
      } else if (Math.abs(lat - 13.085) < 0.03 && Math.abs(lng - 80.215) < 0.03) {
        detectedArea = 'Anna Nagar'; detectedPincode = '600040'; detectedCity = 'Chennai';
      } else if (Math.abs(lat - 12.981) < 0.03 && Math.abs(lng - 80.218) < 0.03) {
        detectedArea = 'Velachery'; detectedPincode = '600042'; detectedCity = 'Chennai';
      } else {
        detectedArea = selectedAddress?.area || `GPS (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
        detectedStreet = selectedAddress?.line1 || `GPS Coordinates ${lat.toFixed(4)}, ${lng.toFixed(4)}`;
        detectedCity = selectedAddress?.city || 'Local Area';
        detectedPincode = selectedAddress?.postalCode || '';
      }
      if (!detectedStreet) detectedStreet = `${detectedArea} Main Road`;
    }

    if (!detectedPincode) {
      detectedPincode = selectedAddress?.postalCode || '';
    }

    setAddrArea(detectedArea);
    setAddrLine1(detectedStreet);
    setAddrCity(detectedCity);
    if (detectedPincode) setAddrPostalCode(detectedPincode);
    setLocationStatus(`Location detected: ${detectedArea}, ${detectedCity} (${lat.toFixed(4)}, ${lng.toFixed(4)})`);

    if (applyToSelectedAddress) {
      const gpsLabel = 'Current GPS Location';
      const receiverNameVal = (selectedAddress?.receiverName || name || 'Customer').trim().slice(0, 120);
      const rawPhone = (selectedAddress?.receiverPhone || phone || '').trim();
      const receiverPhoneVal = /^\+?[0-9 ()-]{7,20}$/.test(rawPhone) ? rawPhone : undefined;
      const safeStreet = (detectedStreet.length >= 2 ? detectedStreet : `${detectedArea || 'GPS'} Location`).slice(0, 200);
      const safeArea = (detectedArea.length >= 2 ? detectedArea : 'Current Area').slice(0, 100);
      const safeCity = (detectedCity.length >= 2 ? detectedCity : 'Local Area').slice(0, 100);
      const safePincode = detectedPincode ? detectedPincode.slice(0, 20) : undefined;
      const gpsPayload = {
        label: gpsLabel,
        receiverName: receiverNameVal,
        receiverPhone: receiverPhoneVal,
        line1: safeStreet,
        area: safeArea,
        city: safeCity,
        postalCode: safePincode,
        latitude: Number(lat),
        longitude: Number(lng),
        isDefault: savedAddresses.length === 0,
      };

      let resolvedAddress: Address = {
        id: selectedAddress?.id && selectedAddress.label === gpsLabel ? selectedAddress.id : `addr-gps-${Date.now()}`,
        label: gpsLabel,
        receiverName: receiverNameVal,
        receiverPhone: receiverPhoneVal,
        line1: safeStreet,
        area: safeArea,
        city: safeCity,
        postalCode: safePincode,
        latitude: lat,
        longitude: lng,
        isDefault: savedAddresses.length === 0,
      };

      if (token) {
        try {
          const existingGps = savedAddresses.find(
            (a) => a.label === gpsLabel && !a.id.startsWith('addr-') && !a.id.startsWith('seed-')
          );
          if (existingGps) {
            resolvedAddress = await request<Address>(`/customer/addresses/${existingGps.id}`, token, {
              method: 'PATCH',
              body: JSON.stringify(gpsPayload),
            });
          } else {
            resolvedAddress = await request<Address>('/customer/addresses', token, {
              method: 'POST',
              body: JSON.stringify(gpsPayload),
            });
          }
        } catch (saveErr: any) {
          if (saveErr?.status === 401 || saveErr?.status === 403) {
            setLocationDetecting(false);
            handleSessionExpired('Your session has expired or is invalid. Please sign in again.');
            return;
          }
        }
      }

      setSavedAddresses((prev) => {
        const filtered = prev.filter((a) => a.id !== resolvedAddress.id && a.label !== gpsLabel);
        return [resolvedAddress, ...filtered];
      });
      setSelectedAddress(resolvedAddress);
      const landingLoc = {
        label: `${safeArea}, ${safeCity}`,
        area: safeArea,
        city: safeCity,
        postalCode: safePincode,
        line1: safeStreet,
        latitude: lat,
        longitude: lng,
      };
      setLandingDeliveryLocation(landingLoc);
      try {
        localStorage.setItem('medigo_landing_location', JSON.stringify(landingLoc));
      } catch {
        // ignore storage quota errors
      }
      setGlobalNotice(`GPS location updated: ${detectedArea}, ${detectedCity} (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
    }

    setLocationDetecting(false);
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
      setGlobalNotice(`Delivery address set to "${saved.label}" (${saved.area}). Welcome to ZIVIPLUS!`);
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
    setAddrLatitude(null);
    setAddrLongitude(null);
    setLocationStatus('');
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
        latitude: addrLatitude ?? undefined,
        longitude: addrLongitude ?? undefined,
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
          <img src="/medigo-logo.png" alt="ZIVIPLUS" className="splash-scooter" />
        </div>
        <div className="splash-brand-group">
          <h1 className="splash-wordmark">ZIVIPLUS</h1>
          <p className="splash-tagline">Healthcare &amp; Verified Neighborhood Pharmacy</p>
        </div>
      </div>
    );
  }

  const clearResetTokenFromUrl = () => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (url.searchParams.has('resetToken')) {
      url.searchParams.delete('resetToken');
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    }
  };

  const handleRequestPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetEmail = forgotEmail.trim();
    if (!targetEmail) {
      setForgotError('Please enter your registered email address.');
      return;
    }
    setForgotBusy(true);
    setForgotError('');
    try {
      const response = await fetch(`${apiUrl}/auth/password-reset/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: targetEmail }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload?.message || 'Unable to process password reset request right now.');
      }
      setForgotNotice(payload?.message || 'If an account exists for this email, a password reset link has been sent.');
      setForgotSent(true);
    } catch (err: any) {
      setForgotError(err?.message || 'Unable to process password reset request right now.');
    } finally {
      setForgotBusy(false);
    }
  };

  const handleCompletePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (resetPassword.length < 8) {
      setResetError('New password must be at least 8 characters long.');
      return;
    }
    if (resetPassword !== resetConfirmPassword) {
      setResetError('Passwords do not match.');
      return;
    }
    setResetBusy(true);
    setResetError('');
    try {
      const response = await fetch(`${apiUrl}/auth/password-reset/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: resetToken, password: resetPassword }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload?.message || 'This password reset link is invalid or has expired.');
      }
      setResetToken('');
      setResetPassword('');
      setResetConfirmPassword('');
      clearResetTokenFromUrl();
      setGlobalError('');
      setGlobalNotice(payload?.message || 'Your password has been updated. Please sign in with your new password.');
      handleOpenLandingAuth('login');
    } catch (err: any) {
      setResetError(err?.message || 'Unable to reset your password right now.');
    } finally {
      setResetBusy(false);
    }
  };

  const forgotPasswordDialog = (
    <>
      {forgotPasswordModal ? (
        <div
          className="modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setForgotPasswordModal(false);
          }}
        >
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
                <h4 style={{ margin: '0 0 6px', fontSize: 16 }}>Check Your Email</h4>
                <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
                  {forgotNotice || 'If an account exists for this email, password recovery instructions have been sent.'}
                </p>
                <button type="button" className="btn-primary" style={{ marginTop: 14 }} onClick={() => setForgotPasswordModal(false)}>
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleRequestPasswordReset} style={{ padding: '14px 0' }}>
                {forgotError ? (
                  <p style={{ margin: '0 0 12px', padding: '10px 12px', borderRadius: 8, background: '#FEF2F2', color: '#B91C1C', fontSize: 13 }}>
                    {forgotError}
                  </p>
                ) : null}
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
                <button type="submit" className="btn-primary" style={{ width: '100%' }} disabled={forgotBusy}>
                  {forgotBusy ? 'Sending...' : 'Send Password Reset Link'}
                </button>
              </form>
            )}
          </div>
        </div>
      ) : null}
      {resetToken ? (
        <div
          className="modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget && !resetBusy) {
              setResetToken('');
              clearResetTokenFromUrl();
            }
          }}
        >
          <div className="modal-dialog" style={{ maxWidth: 440 }}>
            <div className="modal-header">
              <h3 className="modal-title">Create New Password</h3>
              <button
                className="modal-close-btn"
                onClick={() => {
                  if (resetBusy) return;
                  setResetToken('');
                  clearResetTokenFromUrl();
                }}
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCompletePasswordReset} style={{ padding: '14px 0' }}>
              {resetError ? (
                <p style={{ margin: '0 0 12px', padding: '10px 12px', borderRadius: 8, background: '#FEF2F2', color: '#B91C1C', fontSize: 13 }}>
                  {resetError}
                </p>
              ) : null}
              <div className="form-group">
                <label className="form-label">New Password</label>
                <input
                  className="form-input"
                  type="password"
                  required
                  minLength={8}
                  maxLength={72}
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Confirm New Password</label>
                <input
                  className="form-input"
                  type="password"
                  required
                  minLength={8}
                  maxLength={72}
                  value={resetConfirmPassword}
                  onChange={(e) => setResetConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                />
              </div>
              <button type="submit" className="btn-primary" style={{ width: '100%' }} disabled={resetBusy}>
                {resetBusy ? 'Updating Password...' : 'Update Password'}
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );

  if (routeState.invalidPath) {
    return (
      <main className="empty-state-card" style={{ minHeight: '100vh', display: 'grid', placeContent: 'center', textAlign: 'center', padding: 24 }}>
        <h1 style={{ color: 'var(--color-primary)', fontSize: 30 }}>ZIVIPLUS</h1>
        <h2 className="empty-state-title">Page Not Found</h2>
        <p className="empty-state-desc">This link is invalid or has expired.</p>
        <a className="btn-primary" href="/" style={{ display: 'inline-block', width: 'auto', margin: '20px auto' }}>Go to Home</a>
      </main>
    );
  }

  // Landing, Public Info (/about, /how-it-works) & Auth Screen
  if (activeNav === 'login' || activeNav === 'register' || publicPage === 'about' || publicPage === 'how-it-works') {
    const authModalElement = (
      <div
        className="landing-modal-overlay landing-auth-overlay"
        role="dialog"
        aria-modal="true"
        aria-label={authMode === 'login' ? 'Sign in to ZIVIPLUS' : 'Create a ZIVIPLUS account'}
        onClick={(e) => {
          if (e.target === e.currentTarget) handleCloseLandingAuth();
        }}
      >
        <div className={`auth-card-wrap landing-auth-card-wrap${authMode === 'register' ? ' is-registration' : ''}`}>
          <div className={`auth-card landing-auth-card${authMode === 'register' ? ' is-registration' : ''}`}>
            <button
              type="button"
              className="landing-auth-close-btn"
              aria-label="Close sign in dialog"
              onClick={handleCloseLandingAuth}
            >
              <X size={18} />
            </button>
            <div className="auth-card-tag">
              {authMode === 'login' ? 'L O G I N' : 'R E G I S T E R'}
            </div>

            <h2 className="auth-card-title">
              {authMode === 'login' ? 'Glad to see you again!' : 'Create an Account'}
            </h2>

            <p className="auth-card-subtitle">
              {authPromptHint ||
                (authMode === 'login'
                  ? 'Access your account to manage orders, prescriptions and more.'
                  : 'Register to order essential medicines safely in your city.')}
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
                          Use an inbox you can access. Local-only .local addresses cannot receive verification codes.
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
                                    <CodeSlots
                                      length={6}
                                      value={registrationOtp}
                                      status={registrationOtpStatus}
                                      disabled={verifyingCode || busy}
                                      ariaLabel="6-digit email verification code"
                                      slotSize={42}
                                      gap={6}
                                      radius={10}
                                      onChange={(code) => {
                                        setRegistrationOtp(code);
                                        if (registrationOtpStatus !== 'idle') setRegistrationOtpStatus('idle');
                                      }}
                                    />
                                  </div>
                                  <button
                                    type="button"
                                    className="cust-btn-verify"
                                    disabled={verifyingCode || busy || registrationOtp.trim().length !== 6 || registrationOtpStatus === 'success'}
                                    onClick={() => void verifyRegistrationCode()}
                                  >
                                    {verifyingCode ? 'Verifying…' : registrationOtpStatus === 'success' ? 'Verified' : 'Verify Code'}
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
                        onClick={() => {
                          setForgotError('');
                          setForgotNotice('');
                          setForgotSent(false);
                          setForgotEmail(email);
                          setForgotPasswordModal(true);
                        }}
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
              <GoogleSignIn onCredential={(idToken) => void handleGoogleCredential(idToken)} onError={setGlobalError} />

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
    );

    if (publicPage === 'about') {
      return (
        <>
          <AboutPage
            isAuthenticated={Boolean(token)}
            onNavigatePublic={navigatePublicPage}
            onOpenAuth={(mode, targetNav, hint) => {
              if (token && targetNav) {
                setPublicPage('landing');
                setActiveNav(targetNav);
                return;
              }
              handleOpenLandingAuth(mode, targetNav, hint);
            }}
          />
          {authModalOpen && authModalElement}
        </>
      );
    }

    if (publicPage === 'how-it-works') {
      return (
        <>
          <HowItWorksPage
            isAuthenticated={Boolean(token)}
            onNavigatePublic={navigatePublicPage}
            onOpenAuth={(mode, targetNav, hint) => {
              if (token && targetNav) {
                setPublicPage('landing');
                setActiveNav(targetNav);
                return;
              }
              handleOpenLandingAuth(mode, targetNav, hint);
            }}
          />
          {authModalOpen && authModalElement}
        </>
      );
    }

    return (
      <>
        <LandingPage
          deliveryLabel={landingDeliveryLocation ? landingDeliveryLocation.label : ''}
          locationDetecting={locationDetecting}
          locationStatus={locationStatus}
          onOpenAuth={handleOpenLandingAuth}
          onNavigatePublic={navigatePublicPage}
          onDetectGpsLocation={() => detectCurrentLocation(true)}
          onSelectManualArea={(preset: LandingQuickArea) => {
            const loc = {
              label: `${preset.area}, ${preset.city}`,
              area: preset.area,
              city: preset.city,
              postalCode: preset.postalCode,
              line1: preset.line1,
            };
            setLandingDeliveryLocation(loc);
            setAddrArea(preset.area);
            setAddrCity(preset.city);
            setAddrLine1(preset.line1);
            if (preset.postalCode) setAddrPostalCode(preset.postalCode);
            setSelectedAddress({
              id: `addr-landing-${Date.now()}`,
              label: 'Selected Location',
              receiverName: name || 'Customer',
              receiverPhone: phone || '',
              line1: preset.line1,
              area: preset.area,
              city: preset.city,
              postalCode: preset.postalCode,
              isDefault: false,
            });
            try {
              localStorage.setItem('medigo_landing_location', JSON.stringify(loc));
            } catch {
              // ignore
            }
            setGlobalNotice(`Delivery area set to ${preset.area}, ${preset.city}.`);
          }}
          authModalOpen={authModalOpen}
          authModalContent={authModalElement}
        />
        {!authModalOpen && (globalNotice || globalError) && (
          <div className="medigo-swipe-toast-stack">
            {globalNotice && (
              <SwipeToast
                key={`landing-notice-${globalNotice}`}
                inline
                title={globalNotice}
                icon={<CheckCircle2 size={18} color="#4ADE80" />}
                onClose={() => setGlobalNotice('')}
                background="#FFFFFF"
                color="#111827"
                fuseColor="#22C55E"
                width={360}
                radius={14}
                duration={3800}
                fuse="bottom"
                pauseOnHover
                closeButton={false}
              />
            )}
            {globalError && (
              <SwipeToast
                key={`landing-error-${globalError}`}
                inline
                title="Location Notice"
                description={globalError}
                icon={<X size={18} color="#FCA5A5" />}
                onClose={() => setGlobalError('')}
                background="#2B1416"
                color="#FEE2E2"
                fuseColor="#F87171"
                width={370}
                radius={14}
                duration={5200}
                fuse="bottom"
                pauseOnHover
                closeButton
              />
            )}
          </div>
        )}
        {forgotPasswordDialog}
      </>
    );
  }

  const primaryNavItems: Array<{
    key: NavItem;
    label: string;
    fullLabel: string;
    className: string;
    icon: React.ReactNode;
    active: boolean;
    badge?: number;
  }> = [
    {
      key: 'dashboard',
      label: 'Dashboard',
      fullLabel: 'Dashboard',
      className: 'nav-dashboard',
      icon: <NavHomeIcon size={18} />,
      active: activePrimaryKey === 'dashboard',
    },
    {
      key: 'pharmacies',
      label: 'Pharmacies',
      fullLabel: 'Partner Shops',
      className: 'nav-pharmacies',
      icon: <NavShopIcon size={18} />,
      active: activePrimaryKey === 'pharmacies',
    },
    {
      key: 'orders',
      label: 'Orders',
      fullLabel: 'My Orders',
      className: 'nav-orders',
      icon: <NavOrdersIcon size={18} />,
      badge: pendingActionCount > 0 ? pendingActionCount : undefined,
      active: activePrimaryKey === 'orders',
    },
    {
      key: 'payments',
      label: 'Payments',
      fullLabel: 'Payments & Receipts',
      className: 'nav-payments',
      icon: <NavPaymentsIcon size={18} />,
      active: activePrimaryKey === 'payments',
    },
    {
      key: 'support',
      label: 'Support',
      fullLabel: 'Help & Support',
      className: 'nav-support',
      icon: <NavSupportIcon size={18} />,
      active: activePrimaryKey === 'support',
    },
  ];

  // Authenticated Layout Shell (Full-width canvas with sticky floating horizontal navbar)
  return (
    <div className="medigo-app-layout">
      {/* FULL-WIDTH SCROLLABLE VIEWPORT WITH STICKY FLOATING NAVBAR */}
      <div
        ref={mainViewportRef}
        className="medigo-main-viewport"
        onScroll={handleContentScroll}
      >
        {/* Sticky Floating Rounded Pill Horizontal Navbar */}
        <div className={`medigo-floating-nav-wrap${isScrolled ? ' is-scrolled' : ''}${topbarHidden ? ' is-hidden' : ''}`}>
          <header
            ref={floatingNavRef}
            className={`medigo-floating-nav${navbarEntering ? ' floating-nav--entering' : ''}`}
            role="banner"
          >
            {/* Brand Logo on the Left */}
            <button
              type="button"
              className="floating-nav-brand"
              onClick={() => { setActiveNav('dashboard'); setMobileDrawerOpen(false); }}
              title="Go to Dashboard"
            >
              <img src="/medigo-logo.png" alt="ZIVIPLUS" className="floating-nav-logo" />
              <div className="floating-nav-brand-text">
                <div className="floating-nav-brand-title">ZIVIPLUS</div>
                <div className="floating-nav-brand-sub">HEALTHCARE &amp; PHARMACY</div>
              </div>
            </button>

            {/* Primary Horizontal Navigation Links */}
            <nav ref={navLinksRef} className="floating-nav-links" aria-label="Primary navigation">
              <span ref={navPillRef} className="floating-nav-indicator" aria-hidden="true" />
              {primaryNavItems.map((item) => (
                <button
                  key={item.key}
                  ref={(el) => {
                    navTabRefs.current[item.key] = el;
                  }}
                  type="button"
                  className={`floating-nav-item ${item.className} ${item.active ? 'active' : ''}`}
                  aria-current={item.active ? 'page' : undefined}
                  onClick={() => {
                    setActiveNav(item.key);
                    setMobileDrawerOpen(false);
                  }}
                  title={item.fullLabel}
                >
                  <span className="floating-nav-icon">{item.icon}</span>
                  <span className="floating-nav-label">{item.label}</span>
                  {item.badge !== undefined && (
                    <span className="floating-nav-badge">{item.badge}</span>
                  )}
                </button>
              ))}
            </nav>

            {/* Utility Controls on the Right: Location, Cart, Notifications, Theme Toggle, Profile */}
            <div className="floating-nav-right">
              <button
                type="button"
                className="topbar-address-chip floating-nav-address"
                onClick={() => setAddressManagerModal(true)}
                title="Change Delivery Address"
              >
                <MapPin size={14} color="var(--color-primary)" />
                <span>
                  {selectedAddress ? `${selectedAddress.label} (${selectedAddress.area})` : 'Select Area'}
                </span>
              </button>

              <button
                type="button"
                className={`topbar-icon-btn ${activeNav === 'cart' ? 'topbar-icon-btn--active' : ''}`}
                onClick={() => { setActiveNav('cart'); setMobileDrawerOpen(false); }}
                title="Medicine Cart"
                aria-label="Medicine Cart"
              >
                <ShoppingBag size={17} />
                {medicineCart.length > 0 && (
                  <span className="topbar-notif-badge" style={{ backgroundColor: '#248411' }}>
                    {medicineCart.reduce((sum, item) => sum + item.quantity, 0)}
                  </span>
                )}
              </button>

              <button
                type="button"
                className={`topbar-icon-btn ${activeNav === 'notifications' ? 'topbar-icon-btn--active' : ''}`}
                onClick={() => { setActiveNav('notifications'); setMobileDrawerOpen(false); }}
                title="Notifications"
                aria-label="Notifications"
              >
                <Bell size={17} />
                {unreadNotificationsCount > 0 && (
                  <span className="topbar-notif-badge">{unreadNotificationsCount}</span>
                )}
              </button>

              <button
                type="button"
                className="topbar-icon-btn topbar-theme-toggle"
                onClick={toggleTheme}
                title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              >
                {theme === 'dark' ? <Sun size={17} className="theme-toggle-sun" /> : <Moon size={17} className="theme-toggle-moon" />}
              </button>

              {token ? (
                <button
                  type="button"
                  className={`topbar-user-pill ${activeNav === 'profile' ? 'topbar-user-pill--active' : ''}`}
                  onClick={() => { setActiveNav('profile'); setMobileDrawerOpen(false); }}
                  title="Profile & Settings"
                >
                  <div className="topbar-user-avatar" style={{ overflow: 'hidden' }}>
                    {avatarUrl && !avatarImgFailed ? (
                      <img
                        src={resolveAvatarUrl(avatarUrl)}
                        alt=""
                        onError={() => setAvatarImgFailed(true)}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    ) : (
                      name ? name.charAt(0).toUpperCase() : (email ? email.charAt(0).toUpperCase() : 'U')
                    )}
                  </div>
                  <span className="topbar-user-name">{name || (email ? email.split('@')[0] : 'User')}</span>
                </button>
              ) : (
                <button
                  type="button"
                  className="btn-primary floating-nav-login-btn"
                  onClick={() => { setAuthMode('login'); setActiveNav('login'); }}
                >
                  <UserRound size={15} />
                  <span>Customer Login</span>
                </button>
              )}

              <button
                type="button"
                className="topbar-icon-btn floating-nav-menu-btn"
                aria-label={mobileDrawerOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={mobileDrawerOpen}
                onClick={() => setMobileDrawerOpen((open) => !open)}
              >
                {mobileDrawerOpen ? <X size={18} /> : <Menu size={18} />}
              </button>
            </div>
          </header>

          {/* Responsive Dropdown Navigation Menu (Compact Viewports) */}
          {mobileDrawerOpen && (
            <>
              <div
                className="floating-nav-backdrop"
                onClick={() => setMobileDrawerOpen(false)}
              />
              <nav className="floating-nav-mobile-menu" aria-label="Responsive navigation menu">
                <div className="floating-nav-mobile-grid">
                  {primaryNavItems.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      className={`floating-nav-item floating-nav-mobile-item ${item.className} ${item.active ? 'active' : ''}`}
                      aria-current={item.active ? 'page' : undefined}
                      onClick={() => {
                        setActiveNav(item.key);
                        setMobileDrawerOpen(false);
                      }}
                    >
                      <span className="floating-nav-icon">{item.icon}</span>
                      <span className="floating-nav-label">{item.fullLabel}</span>
                      {item.badge !== undefined && (
                        <span className="floating-nav-badge">{item.badge}</span>
                      )}
                    </button>
                  ))}
                </div>
                <div className="floating-nav-mobile-footer">
                  <button
                    type="button"
                    className="floating-nav-mobile-account"
                    onClick={() => {
                      setActiveNav(token ? 'profile' : 'login');
                      setMobileDrawerOpen(false);
                    }}
                  >
                    <UserRound size={16} />
                    <span>{token ? `${name || (email ? email.split('@')[0] : 'Account')} · Profile` : 'Customer Sign In'}</span>
                  </button>
                  {token && (
                    <button
                      type="button"
                      className="floating-nav-mobile-signout"
                      onClick={() => {
                        setMobileDrawerOpen(false);
                        setLogoutConfirmModal(true);
                      }}
                    >
                      <LogOut size={15} />
                      <span>Sign Out</span>
                    </button>
                  )}
                </div>
              </nav>
            </>
          )}
        </div>

        {/* Floating SwipeToast Notifications Stack */}
        {(globalNotice || globalError || liveToastNotifs.length > 0) && (
          <div className="medigo-swipe-toast-stack">
            {liveToastNotifs.map((notif) => (
              <SwipeToast
                key={`live-notif-${notif.id}`}
                inline
                title={notif.title}
                description={notif.message}
                icon={<Bell size={18} color="#4ADE80" />}
                actionLabel="View"
                onAction={() => void handleSelectNotification(notif)}
                onClose={() => setLiveToastNotifs((prev) => prev.filter((item) => item.id !== notif.id))}
                background={theme === 'dark' ? '#111111' : '#FFFFFF'}
                color={theme === 'dark' ? '#F4FAF6' : '#111827'}
                fuseColor="#22C55E"
                width={370}
                radius={14}
                duration={6000}
                fuse="bottom"
                pauseOnHover
                closeButton
              />
            ))}
            {globalNotice && (
              <SwipeToast
                key={`notice-${globalNotice}`}
                inline
                title={globalNotice}
                icon={<CheckCircle2 size={18} color="#4ADE80" />}
                onClose={() => setGlobalNotice('')}
                background={theme === 'dark' ? '#111111' : '#FFFFFF'}
                color={theme === 'dark' ? '#F4FAF6' : '#111827'}
                fuseColor="#22C55E"
                width={360}
                radius={14}
                duration={4000}
                fuse="bottom"
                pauseOnHover
                closeButton={false}
              />
            )}
            {globalError && (
              <SwipeToast
                key={`error-${globalError}`}
                inline
                title="Action Could Not Complete"
                description={globalError}
                icon={<X size={18} color="#FCA5A5" />}
                onClose={() => setGlobalError('')}
                background="#2B1416"
                color="#FEE2E2"
                fuseColor="#F87171"
                width={370}
                radius={14}
                duration={5500}
                fuse="bottom"
                pauseOnHover
                closeButton
              />
            )}
          </div>
        )}

        {/* FULL-WIDTH CONTENT BODY */}
        <main className="medigo-content-body">
          {/* VIEW 1: DASHBOARD */}
          {activeNav === 'dashboard' && (
            <Dashboard
              name={name}
              orders={orders}
              isAuthenticated={Boolean(token)}
              pharmacies={token && deliveryPin ? eligibleShops : pharmacies}
              selectedPharmacy={pharmacies.find(shop => shop.id === preferredPharmacy)}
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
                if (!isOrderTrackable(ord) && ord.status !== 'DELIVERED') {
                  handleProceedToPayment(ord);
                  return;
                }
                setActiveTrackingOrder(ord);
                setActiveNav('order-tracking', ord.publicId);
              }}
              onCancelOrder={handleCancelRequest}
            />
          )}

          {/* VIEW 2: SELECT PHARMACY & PHARMACY DETAILS */}
          {(activeNav === 'pharmacies' || activeNav === 'pharmacy-detail') && (
            <Pharmacies
              pharmacies={token && deliveryPin ? eligibleShops : pharmacies}
              selectedPharmacyId={preferredPharmacy}
              selectedAddress={selectedAddress}
              activeNav={activeNav}
              selectedDetailId={routeState.param}
              onChooseAny={() => {
                setPreferredPharmacy('');
                setStrictPharmacy(false);
                setActiveNav('upload-rx');
              }}
              onSelectPharmacy={(pharm) => {
                setSelectedPharmacyId(pharm.id);
                setPreferredPharmacy(pharm.id);
                setStrictPharmacy(false);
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
              selectedPharmacy={selectedPreferredPharmacyObj}
              prescriptionError={prescriptionError}
              prescriptionIssueDate={prescriptionIssueDate}
              isIssueDateUnconfirmed={isIssueDateUnconfirmed}
              selectedAddress={selectedAddress}
              onFileSelect={handleFileSelect}
              onRemoveFile={removePrescription}
              onChangeNotes={setPrescriptionNotes}
              routingFields={routingFields}
              onChangeIssueDate={setPrescriptionIssueDate}
              onChangeUnconfirmed={setIsIssueDateUnconfirmed}
              onChangePharmacy={() => setActiveNav('pharmacies')}
              onNavigate={setActiveNav}
              onBack={() => handleBack('pharmacies')}
              onOpenAddressManager={() => setAddressManagerModal(true)}
              onGpsLocate={() => void detectCurrentLocation(true)}
              gpsLocating={locationDetecting}
              onSubmitDirect={submitMedicineRequest}
              busy={busy}
            />
          )}

          {/* VIEW: PRESCRIPTION SUBMISSION SUCCESS */}
          {activeNav === 'prescription-success' && (
            <PrescriptionSuccess
              order={
                (routeState.param ? orders.find((o) => o.publicId === routeState.param || o.id === routeState.param) : null) ||
                submittedOrder ||
                orders[0] ||
                null
              }
              onNavigate={setActiveNav}
              onUploadAnother={() => {
                setSubmittedOrder(null);
                removePrescription();
                setPrescriptionNotes('');
                setPreferredPharmacy('');
                setStrictPharmacy(false);
                setActiveNav('pharmacies');
              }}
            />
          )}

          {/* VIEW: CART */}
          {(activeNav === 'cart' || activeNav === 'request-review') && (
            <Cart
              routingFields={cartRoutingFields}
              medicineCart={medicineCart}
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

          {/* Existing detail and quotation workflows for My Orders. */}
          {(activeNav === 'request-detail' || activeNav === 'estimate-review') && (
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
              paymentMethod={paymentMethod}
              checkoutNotes={checkoutNotes}
              busy={busy}
              onNavigate={setActiveNav}
              onBack={() => setActiveNav('orders')}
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
              onSetPaymentMethod={setPaymentMethod}
              onSetCheckoutNotes={setCheckoutNotes}
              onConfirmCheckout={handleConfirmCheckout}
              onCancelRequest={handleCancelRequest}
              onTrackOrder={(ord) => {
                if (!isOrderTrackable(ord) && ord.status !== 'DELIVERED') {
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
                if (!isOrderTrackable(ord) && ord.status !== 'DELIVERED') {
                  handleProceedToPayment(ord);
                  return;
                }
                setActiveTrackingOrder(ord);
                setActiveNav('order-tracking', ord.publicId);
              }}
              onViewReceipt={(ord) => {
                setActiveNav('payments', ord.publicId);
              }}
              onReviewEstimate={(ord) => {
                setActiveEstimateOrder(ord);
                setActiveNav('estimate-review', ord.publicId);
              }}
              onDecideEstimate={decideEstimate}
              onProceedToPayment={handleProceedToPayment}
              onCancelRequest={handleCancelRequest}
              busy={busy}
              onReorder={handleReorder}
              onRequestDeliveryCode={(orderId) => request<{ code: string; expiresAt: string }>(`/customer/orders/${orderId}/delivery-code`, token, { method: 'POST', body: '{}' })}
              onRequestTrackingRoute={(orderId) => request<TrackingRoute>(`/orders/${orderId}/tracking-route`, token)}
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
              loading={busy && orders.length === 0}
              selectedOrderId={routeState.param}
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
              onSelectNotification={handleSelectNotification}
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
              onClick={() => void detectCurrentLocation(false)}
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

              <div className="portal-modal-grid-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 16 }}>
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

              <div className="portal-modal-grid-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 16 }}>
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
              <button
                type="button"
                className="btn-use-location"
                disabled={locationDetecting}
                onClick={() => void detectCurrentLocation(false)}
                style={{ marginBottom: 12 }}
              >
                <Navigation size={16} />
                <span>{locationDetecting ? 'Detecting GPS Location…' : 'Use My Current Location'}</span>
              </button>
              {locationStatus && (
                <div className="location-detected-banner" style={{ marginBottom: 12 }}>
                  <CheckCircle2 size={15} />
                  <span>{locationStatus}</span>
                </div>
              )}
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
              <div className="portal-modal-grid-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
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
      {forgotPasswordDialog}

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
                Are you sure you want to sign out from your ZIVIPLUS Customer account on this device?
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
      <nav className={`medigo-bottom-nav ${topbarHidden ? 'bottom-nav-hidden' : ''}`}>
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
          className={`bottom-nav-item ${activePrimaryKey === 'orders' ? 'active' : ''}`}
          onClick={() => setActiveNav('orders')}
        >
          <Package size={20} />
          <span>Orders</span>
          {pendingActionCount > 0 && <span className="bottom-nav-dot" />}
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

      {orderConfirmationState && (
        <OrderConfirmationAnimation
          key={orderConfirmationState.order.id}
          visible={Boolean(orderConfirmationState)}
          leaving={orderConfirmationState.leaving}
          orderId={orderConfirmationState.order.publicId || orderConfirmationState.order.id}
          onComplete={handleOrderConfirmationComplete}
        />
      )}
    </div>
  );
}
