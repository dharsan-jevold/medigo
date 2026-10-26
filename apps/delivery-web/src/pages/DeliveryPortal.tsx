import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import '../portals.css';

type Session = { accessToken: string; user: { id: string; email: string; role: string; registrationRequired?: boolean; registration?: { name: string; phone: string } } };
type VehicleType = 'CYCLE' | 'E_BIKE' | 'TWO_WHEELER';
type RegistrationFields = {
  addressLine1: string;
  area: string;
  city: string;
  state: string;
  postalCode: string;
  vehicleType: VehicleType | '';
  panNumber: string;
  identityDocumentType: 'AADHAAR' | 'VOTER_ID' | 'PASSPORT' | '';
  identityDocumentRef: string;
  drivingLicenseRef: string;
  ageConfirmed: boolean;
};
function identityDocumentError(type: RegistrationFields['identityDocumentType'], reference: string) {
  const value = reference.trim().toUpperCase().replace(/[\s-]/g, '');
  if (type === 'AADHAAR') return /^[2-9]\d{11}$/.test(value) ? '' : 'Enter a 12-digit Aadhaar number.';
  if (type === 'VOTER_ID') return /^[A-Z]{3}\d{7}$/.test(value) ? '' : 'Enter a 10-character Voter ID (3 letters followed by 7 digits).';
  if (type === 'PASSPORT') return /^[A-Z]\d{7}$/.test(value) ? '' : 'Enter a passport number (1 letter followed by 7 digits).';
  return 'Choose an identity document type.';
}
function drivingLicenseError(reference: string) {
  const value = reference.trim().toUpperCase().replace(/[\s-]/g, '');
  return /^[A-Z]{2}\d{2}(?:\d{4})?\d{6,11}$/.test(value) ? '' : 'Enter a licence number with a 2-letter state code, 2-digit RTO code, and valid number.';
}
function RegistrationDocumentUpload({
  title,
  helper,
  file,
  error,
  onChange,
  capturePhoto = false,
}: {
  title: string;
  helper: string;
  file: File | null;
  error: string;
  onChange: (input: HTMLInputElement) => void;
  capturePhoto?: boolean;
}) {
  const [previewUrl, setPreviewUrl] = useState('');
  useEffect(() => {
    if (!file || !file.type.startsWith('image/')) {
      setPreviewUrl('');
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return <div className={`delivery-document-upload${file ? ' has-file' : ''}${error ? ' has-error' : ''}`}>
    <label className="delivery-document-dropzone">
      <input
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
        capture={capturePhoto ? 'environment' : undefined}
        aria-label={title}
        onChange={(event) => onChange(event.currentTarget)}
      />
      {previewUrl ? <img className="delivery-document-preview" src={previewUrl} alt={`${title} preview`} /> : <span className="delivery-document-icon" aria-hidden="true">{file?.type === 'application/pdf' ? 'PDF' : '↑'}</span>}
      <span className="delivery-document-copy">
        <strong>{file ? file.name : `Upload ${title.toLowerCase()}`}</strong>
        <small>{file ? 'Tap to replace this file' : helper}</small>
      </span>
      <span className="delivery-document-action">{file ? 'Replace' : capturePhoto ? 'Add photo' : 'Choose file'}</span>
    </label>
    {error && <small className="delivery-field-error delivery-document-error">{error}</small>}
  </div>;
}
type Order = {
  id: string;
  publicId: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  customer?: { name?: string; phone?: string };
  address?: { line1: string; area: string; city: string };
  pharmacyAssignments?: Array<{ assignedAt: string; pharmacy?: { name: string; area: string; addressLine1?: string; city?: string; state?: string; postalCode?: string } }>;
  deliveryAssignments?: Array<{ assignedAt: string; status: string; packageIntegrityConfirmed?: boolean; handoverTemperature?: number | null }>;
  deliveryAttempts?: Array<{ outcome: string; reason?: string | null; notes?: string | null; createdAt: string }>;
  handlingInstructions?: string | null;
  requiresTemperatureControl?: boolean;
  packageIntegrityConfirmed?: boolean;
  handoverTemperature?: number | null;
};
type Profile = {
  id: string;
  name: string;
  phone: string;
  email: string;
  addressLine1?: string | null;
  area?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  vehicleType?: VehicleType | null;
  profilePhotoUrl?: string | null;
  profilePhotoUpdatedAt?: string | null;
  active: boolean;
  available: boolean;
  registrationRequired?: boolean;
};
type DeliveryNotification = { id: string; type: string; title: string; message: string; readAt?: string | null; resourceType?: string | null; resourceId?: string | null; createdAt: string };
type Tab = 'home' | 'deliveries' | 'history' | 'earnings' | 'support' | 'notifications' | 'profile';
type SupportTicket = { id: string; category: string; message: string; status: string; response?: string | null; createdAt: string; resourceId?: string | null };
type PayoutRecord = { id: string; payoutReference: string; amount: number; currency: string; status: string; settlementReference?: string | null; paidAt?: string | null; createdAt: string };
type DisputeRecord = { id: string; reason: string; description: string; status: string; resolutionNotes?: string | null; earningId?: string | null; payoutId?: string | null; createdAt: string; resolvedAt?: string | null };
type EarningsRecord = { id: string; orderReference: string; amount: number; currency: string; status: string; note?: string | null; payoutId?: string | null; payoutReference?: string | null; payoutStatus?: string | null; settlementReference?: string | null; createdAt: string; settledAt?: string | null };
type EarningsStatus = {
  ledgerConfigured: boolean;
  payoutsConfigured: boolean;
  currency: string;
  today: number;
  week: number;
  month: number;
  pendingSettlement: number;
  inProcessing: number;
  totalSettled: number;
  disputedAmount: number;
  records: EarningsRecord[];
  payouts: PayoutRecord[];
  disputes: DisputeRecord[];
  message: string;
};

const apiUrl = '/api';
const deliveryBasePath = '/delivery/';
const tabs: Tab[] = ['home', 'deliveries', 'history', 'earnings', 'support', 'notifications', 'profile'];
type SidebarTab = 'home' | 'deliveries' | 'history' | 'earnings' | 'support' | 'profile';
const sidebarTabs: SidebarTab[] = ['home', 'deliveries', 'history', 'earnings', 'support', 'profile'];
const mascotLogo = new URL('../assets/medigo-mascot.png', import.meta.url).href;
const tokenKey = 'medigo-delivery-web-token';
const registrationSetupKey = 'medigo-delivery-registration-setup';
const text = (value: unknown, fallback = '—') => typeof value === 'string' && value.trim() ? value : fallback;
const statusLabel = (status: unknown) => text(status, 'Unknown').replaceAll('_', ' ').toLowerCase().replace(/^./, (letter) => letter.toUpperCase());
const dateTime = (value: unknown) => {
  const date = typeof value === 'string' || typeof value === 'number' ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleString() : 'Date unavailable';
};
const list = <T,>(value: unknown): T[] => Array.isArray(value) ? value as T[] : [];
const terminalStatuses = ['DELIVERED', 'FAILED_DELIVERY', 'CANCELLED'];
const initials = (name?: string) => (name?.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'D');

function tabFromPath(pathname: string): Tab {
  const route = pathname.startsWith(deliveryBasePath)
    ? pathname.slice(deliveryBasePath.length).replace(/\/+$/, '')
    : '';
  return tabs.includes(route as Tab) ? (route as Tab) : 'home';
}

function isDeliveryPath(pathname: string): boolean {
  return pathname === deliveryBasePath || tabs.some((tab) => pathname === `${deliveryBasePath}${tab}` || pathname === `${deliveryBasePath}${tab}/`);
}

async function request<T>(path: string, token: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (token) headers.set('authorization', `Bearer ${token}`);
  if (!(options.body instanceof FormData)) headers.set('content-type', 'application/json');
  const response = await fetch(`${apiUrl}${path}`, { ...options, headers });
  const body = await response.json().catch(() => ({}));
  if (response.status === 401) {
    localStorage.removeItem(tokenKey);
    window.dispatchEvent(new CustomEvent('medigo:session-expired'));
    throw new Error('Your session has expired. Please sign in again.');
  }
  if (response.status === 429) {
    throw new Error(path === '/auth/login'
      ? 'Too many sign-in attempts. Please wait a minute before trying again.'
      : 'Too many requests. Please wait before trying again.');
  }
  if (!response.ok) throw new Error(Array.isArray(body.message) ? body.message.join(', ') : body.message || 'Request failed');
  return body as T;
}

export default function DeliveryPortal() {
  const [splashVisible, setSplashVisible] = useState(true);
  const [token, setToken] = useState(() => localStorage.getItem(tokenKey) || '');
  const [registrationSetup, setRegistrationSetup] = useState(() => localStorage.getItem(registrationSetupKey) === 'true');
  const [registrationSubmitted, setRegistrationSubmitted] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [registration, setRegistration] = useState<RegistrationFields>({
    addressLine1: '', area: '', city: '', state: '', postalCode: '', vehicleType: '',
    panNumber: '', identityDocumentType: '', identityDocumentRef: '', drivingLicenseRef: '', ageConfirmed: false,
  });
  const [registrationDocuments, setRegistrationDocuments] = useState<{ identity: File | null; pan: File | null; drivingLicense: File | null }>({
    identity: null, pan: null, drivingLicense: null,
  });
  const [registrationOtp, setRegistrationOtp] = useState('');
  const [registrationEmailSent, setRegistrationEmailSent] = useState('');
  const [emailVerificationToken, setEmailVerificationToken] = useState('');
  const [profileDraft, setProfileDraft] = useState({
    name: '', phone: '', addressLine1: '', area: '', city: '', state: '', postalCode: '', vehicleType: 'E_BIKE' as VehicleType,
  });
  const [profilePhotoPreview, setProfilePhotoPreview] = useState('');
  const [selectedProfilePhoto, setSelectedProfilePhoto] = useState<File | null>(null);
  const profilePhotoInput = useRef<HTMLInputElement>(null);
  const localPhotoPreview = useRef('');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [notifications, setNotifications] = useState<DeliveryNotification[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [supportCategory, setSupportCategory] = useState('DELIVERY_PROBLEM');
  const [supportMessage, setSupportMessage] = useState('');
  const [earningsStatus, setEarningsStatus] = useState<EarningsStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [trackingOrderId, setTrackingOrderId] = useState('');
  const watchId = useRef<number | undefined>(undefined);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [tab, setTab] = useState<Tab>(() => tabFromPath(window.location.pathname));
  const [filter, setFilter] = useState<'ALL' | 'READY' | 'IN_DELIVERY' | 'HISTORY'>('ALL');
  const [historyQuery, setHistoryQuery] = useState('');
  const [historyDate, setHistoryDate] = useState('');
  const [historyStatus, setHistoryStatus] = useState('ALL');
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [online, setOnline] = useState(navigator.onLine);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setProfileDraft({
      name: profile.name || '',
      phone: profile.phone || '',
      addressLine1: profile.addressLine1 || '',
      area: profile.area || '',
      city: profile.city || '',
      state: profile.state || '',
      postalCode: profile.postalCode || '',
      vehicleType: profile.vehicleType === 'CYCLE' ? 'CYCLE' : profile.vehicleType === 'TWO_WHEELER' ? 'TWO_WHEELER' : 'E_BIKE',
    });
  }, [profile]);

  useEffect(() => {
    if (!token || !profile?.profilePhotoUpdatedAt) {
      setProfilePhotoPreview('');
      return;
    }
    let current = true;
    let photoUrl = '';
    void fetch(`${apiUrl}/delivery/profile/photo?v=${encodeURIComponent(profile.profilePhotoUpdatedAt)}`, {
      headers: { authorization: `Bearer ${token}` },
    }).then(async (response) => {
      if (!response.ok) throw new Error('Could not load your profile photo.');
      const blob = await response.blob();
      photoUrl = URL.createObjectURL(blob);
      if (current) setProfilePhotoPreview(photoUrl);
      else URL.revokeObjectURL(photoUrl);
    }).catch((cause) => {
      if (current) setError(cause instanceof Error ? cause.message : 'Could not load your profile photo.');
    });
    return () => {
      current = false;
      if (photoUrl) URL.revokeObjectURL(photoUrl);
    };
  }, [token, profile?.profilePhotoUpdatedAt]);

  // Special handling handover state
  const [handoverOrder, setHandoverOrder] = useState<Order | null>(null);
  const [handoverIntegrityChecked, setHandoverIntegrityChecked] = useState(false);
  const [handoverTempInput, setHandoverTempInput] = useState('');

  // Earnings dispute state
  const [disputeModalTarget, setDisputeModalTarget] = useState<{ earningId?: string; payoutId?: string; reference: string } | null>(null);
  const [disputeReason, setDisputeReason] = useState<'INCORRECT_AMOUNT' | 'MISSING_PAYOUT' | 'DELAYED_SETTLEMENT' | 'OTHER'>('INCORRECT_AMOUNT');
  const [disputeDescription, setDisputeDescription] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => setSplashVisible(false), 1850);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const handleExpired = () => {
      localStorage.removeItem(tokenKey);
      localStorage.removeItem(registrationSetupKey);
      setToken('');
      setRegistrationSetup(false);
      setError('Your session has expired. Please sign in again.');
    };
    window.addEventListener('medigo:session-expired', handleExpired);
    return () => window.removeEventListener('medigo:session-expired', handleExpired);
  }, []);

  useEffect(() => {
    if (token) {
      if (!registrationSetup) {
        void load();
        void loadNotifications();
      }
      void request<Profile>('/delivery/profile', token).then(setProfile).catch((cause) => setError(cause.message));
    }
  }, [token, registrationSetup]);

  useEffect(() => {
    if (!registrationSetup || !profile?.registrationRequired) return;
    setName(profile.name || '');
    setPhone(profile.phone || '');
    setRegistration((current) => ({
      ...current,
      addressLine1: profile.addressLine1 || '',
      area: profile.area || '',
      city: profile.city || '',
      state: profile.state || '',
      postalCode: profile.postalCode || '',
      vehicleType: profile.vehicleType || '',
    }));
  }, [registrationSetup, profile?.id, profile?.registrationRequired, profile?.addressLine1, profile?.area, profile?.city, profile?.state, profile?.postalCode, profile?.vehicleType]);

  useEffect(() => {
    if (!registrationSetup) return;
    setTab('profile');
    setSelectedOrderId('');
    window.history.replaceState(null, '', `${deliveryBasePath}profile`);
  }, [registrationSetup]);

  useEffect(() => {
    if (!token || registrationSetup || tab !== 'notifications') return;
    const timer = window.setInterval(() => void loadNotifications(), 30_000);
    return () => window.clearInterval(timer);
  }, [token, tab, registrationSetup]);

  useEffect(() => {
    if (!token || registrationSetup || !['home', 'deliveries'].includes(tab)) return;
    const timer = window.setInterval(() => void load(), 5_000);
    return () => window.clearInterval(timer);
  }, [token, tab, registrationSetup]);

  useEffect(() => {
    if (token && !registrationSetup && tab === 'support') void loadSupportTickets();
  }, [token, tab, registrationSetup]);

  const loadEarnings = async () => {
    if (!token) return;
    try {
      const data = await request<EarningsStatus>('/delivery/earnings', token);
      setEarningsStatus(data);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load earnings status');
    }
  };

  useEffect(() => {
    if (!token || registrationSetup || tab !== 'earnings') return;
    void loadEarnings();
  }, [token, tab, registrationSetup]);

  useEffect(() => {
    const restoreTabFromPath = () => {
      const { pathname } = window.location;
      if (!isDeliveryPath(pathname)) {
        window.history.replaceState(null, '', `${deliveryBasePath}home`);
        setTab('home');
      } else {
        setTab(tabFromPath(pathname));
      }
      setSelectedOrderId('');
    };

    window.addEventListener('popstate', restoreTabFromPath);
    if (token && !registrationSetup && window.location.pathname === deliveryBasePath) {
      window.history.replaceState(null, '', `${deliveryBasePath}home`);
      setTab('home');
    }
    return () => window.removeEventListener('popstate', restoreTabFromPath);
  }, [token, registrationSetup]);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  useEffect(() => () => {
    if (watchId.current !== undefined && navigator.geolocation) navigator.geolocation.clearWatch(watchId.current);
  }, []);

  async function load() {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const payload = await request<{ data?: unknown }>('/orders', token);
      setOrders(list<Order>(payload.data));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load assignments');
    } finally {
      setLoading(false);
    }
  }

  async function loadNotifications() {
    if (!token) return;
    try {
      const payload = await request<{ data: DeliveryNotification[]; unreadCount: number }>('/delivery/notifications', token);
      setNotifications(payload.data || []);
      setUnreadNotifications(payload.unreadCount || 0);
    } catch {
      // non-blocking
    }
  }

  async function loadSupportTickets() {
    if (!token) return;
    try {
      const payload = await request<unknown>('/delivery/support', token);
      setSupportTickets(list<SupportTicket>(Array.isArray(payload) ? payload : (payload as { data?: unknown })?.data));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load support tickets');
    }
  }

  async function submitSupportTicket(event: FormEvent) {
    event.preventDefault();
    if (!token || supportMessage.trim().length < 5 || busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await request('/delivery/support', token, {
        method: 'POST',
        body: JSON.stringify({ category: supportCategory, message: supportMessage.trim() }),
      });
      setSupportMessage('');
      setNotice('Support request saved. You can track its status below.');
      await loadSupportTickets();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save support ticket');
    } finally {
      setBusy(false);
    }
  }

  async function submitEarningsDispute(event: FormEvent) {
    event.preventDefault();
    if (!token || !disputeModalTarget || disputeDescription.trim().length < 5 || busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await request('/delivery/earnings/disputes', token, {
        method: 'POST',
        body: JSON.stringify({
          earningId: disputeModalTarget.earningId || undefined,
          payoutId: disputeModalTarget.payoutId || undefined,
          reason: disputeReason,
          description: disputeDescription.trim(),
        }),
      });
      setDisputeModalTarget(null);
      setDisputeDescription('');
      setNotice('Earnings dispute submitted. Admin has been notified for review.');
      await loadEarnings();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not submit earnings dispute');
    } finally {
      setBusy(false);
    }
  }

  function changeRegistration<K extends keyof RegistrationFields>(field: K, value: RegistrationFields[K]) {
    setRegistration((current) => ({ ...current, [field]: value }));
  }
  function chooseRegistrationDocument(field: keyof typeof registrationDocuments, input: HTMLInputElement) {
    const file = input.files?.[0] || null;
    if (file && !['application/pdf', 'image/jpeg', 'image/png'].includes(file.type)) {
      setError('Documents must be a PDF, JPG, or PNG file.');
      input.value = '';
      return;
    }
    if (file && file.size > 5 * 1024 * 1024) {
      setError('Each document must be 5 MB or smaller.');
      input.value = '';
      return;
    }
    setError('');
    setRegistrationDocuments((current) => ({ ...current, [field]: file }));
    if (file) setNotice(`${file.name} added. It will be securely submitted for admin review.`);
  }

  async function sendRegistrationCode() {
    if (registrationErrors.email) {
      setError(registrationErrors.email);
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await request('/auth/email-verification/send', '', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      setRegistrationEmailSent(email.trim().toLowerCase());
      setEmailVerificationToken('');
      setNotice('Verification code sent. Check your email.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not send verification code.');
    } finally {
      setBusy(false);
    }
  }

  async function verifyRegistrationCode() {
    if (registrationEmailSent !== email.trim().toLowerCase()) {
      setError('Request a new verification code for this email address.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await request<{ verificationToken: string }>('/auth/email-verification/verify', '', {
        method: 'POST',
        body: JSON.stringify({ email: registrationEmailSent, otp: registrationOtp }),
      });
      setEmailVerificationToken(result.verificationToken);
      setNotice('Email verified. Create your account, then complete your delivery details after signing in.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not verify the code.');
    } finally {
      setBusy(false);
    }
  }

  async function signIn(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (authMode === 'register') {
        if (!personalDetailsValid) throw new Error('Complete your personal details and verify your email before creating your account.');
        const result = await request<{ message?: string }>('/delivery/registration', '', {
          method: 'POST',
          body: JSON.stringify({
            email: email.trim().toLowerCase(), password, name: name.trim(), phone: phone.trim(),
            emailVerificationToken,
          }),
        });
        setNotice(result.message || 'Your account is ready. Sign in to complete your delivery and identity details.');
        setAuthMode('login');
        setPassword('');
        setConfirmPassword('');
        setRegistrationOtp('');
        setEmailVerificationToken('');
        return;
      }
      const session = await request<Session>('/auth/login', '', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
      });
      if (session.user.role !== 'DELIVERY') throw new Error('Use a delivery partner account to access this portal.');
      localStorage.setItem(tokenKey, session.accessToken);
      if (session.user.registrationRequired) {
        localStorage.setItem(registrationSetupKey, 'true');
        setRegistrationSetup(true);
        setTab('profile');
        setName(session.user.registration?.name || '');
        setPhone(session.user.registration?.phone || '');
        setToken(session.accessToken);
        setPassword('');
        setNotice('');
        return;
      }
      localStorage.removeItem(registrationSetupKey);
      setRegistrationSetup(false);
      setToken(session.accessToken);
      setPassword('');
      setNotice('');
      navigateTo('home');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Authentication failed');
    } finally {
      setBusy(false);
    }
  }

  async function completeRegistration(event: FormEvent) {
    event.preventDefault();
    if (!token || busy) return;
    if (!completionDetailsValid) {
      setError('Complete all required details and upload all three documents before submitting.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const documents = [
        ['identity', registrationDocuments.identity],
        ['pan', registrationDocuments.pan],
        ['driving-license', registrationDocuments.drivingLicense],
      ] as const;
      for (const [documentType, file] of documents) {
        if (!file) throw new Error('Upload the identity document, PAN card, and driving licence before submitting.');
        const form = new FormData();
        form.append('document', file);
        await request(`/delivery/registration/documents/${documentType}`, token, { method: 'POST', body: form });
      }
      const result = await request<{ message?: string }>('/delivery/registration/complete', token, {
        method: 'PATCH',
        body: JSON.stringify({
          ...registration,
          panNumber: registration.panNumber.trim().toUpperCase(),
          identityDocumentRef: registration.identityDocumentRef.trim().toUpperCase(),
          drivingLicenseRef: registration.drivingLicenseRef.trim().toUpperCase().replace(/[\s-]/g, '') || undefined,
        }),
      });
      setRegistrationSubmitted(true);
      setProfile((current) => current ? { ...current, registrationRequired: false } : current);
      setNotice(result.message || 'Your application is complete and pending approval.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not submit your delivery details.');
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    try {
      if (token && !registrationSetup) await request('/auth/logout', token, { method: 'POST', body: '{}' });
    } catch {
      // safe fallback
    } finally {
      stopTracking();
      localStorage.removeItem(tokenKey);
      localStorage.removeItem(registrationSetupKey);
      setToken('');
      setRegistrationSetup(false);
      setPassword('');
      setTab('home');
      setSelectedOrderId('');
      setHandoverOrder(null);
    }
  }

  async function setAvailability(available: boolean) {
    if (!token || busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const updated = await request<{ available: boolean }>('/delivery/availability', token, {
        method: 'PATCH',
        body: JSON.stringify({ available }),
      });
      setProfile((current) => (current ? { ...current, available: updated.available } : current));
      setNotice(updated.available ? 'You are now online for assignments.' : 'You are now offline.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update availability');
    } finally {
      setBusy(false);
    }
  }

  function chooseProfilePhoto(file?: File) {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Choose a JPG, PNG, or WebP image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Profile photos must be 5 MB or smaller.');
      return;
    }
    if (localPhotoPreview.current) URL.revokeObjectURL(localPhotoPreview.current);
    localPhotoPreview.current = URL.createObjectURL(file);
    setSelectedProfilePhoto(file);
    setProfilePhotoPreview(localPhotoPreview.current);
    setError('');
    setNotice('');
  }

  async function saveProfilePhoto() {
    if (!token || !selectedProfilePhoto || busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const form = new FormData();
      form.append('photo', selectedProfilePhoto);
      await request('/delivery/profile/photo', token, { method: 'POST', body: form });
      const updated = await request<Profile>('/delivery/profile', token);
      setProfile(updated);
      setSelectedProfilePhoto(null);
      setNotice('Profile photo updated.');
      if (profilePhotoInput.current) profilePhotoInput.current.value = '';
      if (localPhotoPreview.current) URL.revokeObjectURL(localPhotoPreview.current);
      localPhotoPreview.current = '';
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save profile photo.');
    } finally {
      setBusy(false);
    }
  }

  async function removeProfilePhoto() {
    if (!token || busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await request('/delivery/profile/photo', token, { method: 'DELETE' });
      const updated = await request<Profile>('/delivery/profile', token);
      setProfile(updated);
      setSelectedProfilePhoto(null);
      setProfilePhotoPreview('');
      if (localPhotoPreview.current) URL.revokeObjectURL(localPhotoPreview.current);
      localPhotoPreview.current = '';
      if (profilePhotoInput.current) profilePhotoInput.current.value = '';
      setNotice('Profile photo removed.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not remove profile photo.');
    } finally {
      setBusy(false);
    }
  }

  async function saveProfile() {
    if (!token || busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const updated = await request<Profile>('/delivery/profile', token, {
        method: 'PATCH',
        body: JSON.stringify(profileDraft),
      });
      setProfile(updated);
      setNotice('Profile changes saved.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save profile changes.');
    } finally {
      setBusy(false);
    }
  }

  async function updateStatus(order: Order, status: 'IN_DELIVERY' | 'DELIVERED' | 'FAILED_DELIVERY') {
    if (busy) return;
    if (status === 'IN_DELIVERY') {
      const assignmentStatus = order.deliveryAssignments?.[0]?.status;
      if (assignmentStatus === 'ACCEPTED') {
        await confirmAssignmentStage(order, 'arrive');
      } else if (assignmentStatus === 'ARRIVED_AT_PHARMACY') {
        // Open handover verification dialog
        setHandoverOrder(order);
        setHandoverIntegrityChecked(false);
        setHandoverTempInput('');
      }
      return;
    }
    let failureReason: string | undefined;
    let verificationCode: string | undefined;
    if (status === 'FAILED_DELIVERY') {
      const input = window.prompt(`Select failure reason for ${order.publicId}:\n1. CUSTOMER_UNAVAILABLE\n2. INCORRECT_ADDRESS\n3. CUSTOMER_REFUSED\n4. OTP_FAILURE\n5. PACKAGE_DAMAGED\n6. PACKAGE_MISSING\n7. OTHER\n\nType the reason exactly as shown above:`);
      if (!input) return;
      failureReason = input.trim().toUpperCase();
      if (!['CUSTOMER_UNAVAILABLE', 'INCORRECT_ADDRESS', 'CUSTOMER_REFUSED', 'OTP_FAILURE', 'PACKAGE_DAMAGED', 'PACKAGE_MISSING', 'OTHER'].includes(failureReason)) {
        setError('Enter one of the valid failure reasons.');
        return;
      }
    }
    if (status === 'DELIVERED') {
      verificationCode = window.prompt(`Enter the six-digit customer delivery code for ${order.publicId}:`)?.trim();
      if (!verificationCode) return;
      if (!/^\d{6}$/.test(verificationCode)) {
        setError('Enter the six-digit code shown in the customer app.');
        return;
      }
    }
    const prompt = status === 'DELIVERED' ? `Confirm ${order.publicId} has been handed to the customer?` : `Report a delivery issue for ${order.publicId}?`;
    if (!window.confirm(prompt)) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await request(`/orders/${order.id}/status`, token, {
        method: 'POST',
        body: JSON.stringify({ status, failureReason, verificationCode, note: status === 'DELIVERED' ? 'Customer handoff code verified' : undefined }),
      });
      if (trackingOrderId) stopTracking();
      setNotice(status === 'DELIVERED' ? 'Handoff code verified and delivery completed.' : 'Delivery issue reported and saved.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update delivery status');
    } finally {
      setBusy(false);
    }
  }

  async function completeHandoverPickup(event: FormEvent) {
    event.preventDefault();
    if (!handoverOrder || !token || busy) return;
    if (!handoverIntegrityChecked) {
      setError('You must confirm package integrity before accepting handover.');
      return;
    }
    let temperature: number | undefined;
    if (handoverTempInput.trim()) {
      const parsed = parseFloat(handoverTempInput);
      if (isNaN(parsed) || parsed < -50 || parsed > 50) {
        setError('Enter a valid temperature between -50°C and 50°C.');
        return;
      }
      temperature = parsed;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await request(`/delivery/orders/${handoverOrder.id}/pickup`, token, {
        method: 'POST',
        body: JSON.stringify({
          packageIntegrityConfirmed: true,
          temperature,
        }),
      });
      setNotice('Package handover confirmed. Delivery is now in progress.');
      setHandoverOrder(null);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not confirm package handover');
    } finally {
      setBusy(false);
    }
  }

  async function decideAssignment(order: Order, decision: 'accept' | 'reject') {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await request(`/delivery/orders/${order.id}/${decision}`, token, { method: 'POST', body: '{}' });
      setNotice(decision === 'accept' ? `${order.publicId} accepted. Confirm pickup when you reach the pharmacy.` : `${order.publicId} declined.`);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : `Could not ${decision} this assignment`);
    } finally {
      setBusy(false);
    }
  }

  async function confirmAssignmentStage(order: Order, stage: 'arrive') {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await request(`/delivery/orders/${order.id}/${stage}`, token, { method: 'POST', body: '{}' });
      setNotice('Pharmacy arrival recorded. Inspect the sealed package handover from pharmacy staff.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update the pickup workflow');
    } finally {
      setBusy(false);
    }
  }

  async function returnDamagedPackage(order: Order) {
    if (!window.confirm(`Confirm that ${order.publicId} has been physically handed back to the pharmacy? Pharmacy review is required before another dispatch.`)) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await request(`/delivery/orders/${order.id}/return`, token, { method: 'POST', body: '{}' });
      setNotice('Package return recorded. Pharmacy review is required before any further dispatch.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not record the package return');
    } finally {
      setBusy(false);
    }
  }

  function stopTracking() {
    if (watchId.current !== undefined && navigator.geolocation) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = undefined;
    setTrackingOrderId('');
  }

  function startTracking(order: Order) {
    if (!navigator.geolocation) {
      setError('Location sharing is not supported by this browser.');
      return;
    }
    stopTracking();
    setTrackingOrderId(order.id);
    setNotice(`Sharing location for ${order.publicId}.`);
    watchId.current = navigator.geolocation.watchPosition(
      (position) => {
        void request(`/orders/${order.id}/location`, token, {
          method: 'POST',
          body: JSON.stringify({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
        }).catch(() => {});
      },
      (geoError) => setError(`Location sharing issue: ${geoError.message}`),
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 20_000 }
    );
  }

  async function markNotificationRead(item: DeliveryNotification) {
    if (!token || item.readAt) return;
    try {
      await request(`/delivery/notifications/${item.id}/read`, token, { method: 'PATCH', body: '{}' });
      setNotifications((current) => current.map((entry) => (entry.id === item.id ? { ...entry, readAt: new Date().toISOString() } : entry)));
      setUnreadNotifications((count) => Math.max(0, count - 1));
    } catch {
      // non-blocking
    }
  }

  function navigateTo(nextTab: Tab) {
    setTab(nextTab);
    setSelectedOrderId('');
    setHandoverOrder(null);
    setDisputeModalTarget(null);
    window.history.pushState(null, '', `${deliveryBasePath}${nextTab}`);
  }

  const normalizedEmail = email.trim().toLowerCase();
  const registrationErrors = {
    name: name.trim().length >= 2 ? '' : 'Enter your full name.',
    phone: /^\+?[0-9 ()-]{7,20}$/.test(phone.trim()) && phone.replace(/\D/g, '').length >= 8 ? '' : 'Enter a valid mobile number.',
    email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
      ? 'Enter a valid email address.'
      : /(?:^|\.)local$|^localhost$/i.test(normalizedEmail.split('@')[1] || '')
        ? 'This address cannot receive email. Use a real inbox such as Gmail or Outlook.'
        : '',
    password: password.length >= 8 && password.length <= 72 ? '' : 'Use 8 to 72 characters.',
    confirmPassword: confirmPassword && confirmPassword === password ? '' : 'Passwords must match.',
    addressLine1: registration.addressLine1.trim().length >= 3 ? '' : 'Enter your address line.',
    area: registration.area.trim().length >= 2 ? '' : 'Enter your area.',
    city: registration.city.trim().length >= 2 ? '' : 'Enter your city.',
    state: registration.state.trim().length >= 2 ? '' : 'Enter your state.',
    postalCode: /^\d{6}$/.test(registration.postalCode) ? '' : 'Enter a 6-digit PIN code.',
    vehicleType: registration.vehicleType ? '' : 'Choose a vehicle type.',
    panNumber: /^[A-Z]{5}[0-9]{4}[A-Z]$/i.test(registration.panNumber.trim()) ? '' : 'Enter a valid PAN number.',
    identityDocumentType: registration.identityDocumentType ? '' : 'Choose an identity document type.',
    identityDocumentRef: identityDocumentError(registration.identityDocumentType, registration.identityDocumentRef),
    drivingLicenseRef: drivingLicenseError(registration.drivingLicenseRef),
    identityDocumentFile: registrationDocuments.identity ? '' : 'Upload a scan or clear photo of this identity document.',
    panDocumentFile: registrationDocuments.pan ? '' : 'Upload a scan or clear photo of the PAN card.',
    drivingLicenseFile: registrationDocuments.drivingLicense ? '' : 'Upload a scan or clear photo of the driving licence.',
    ageConfirmed: registration.ageConfirmed ? '' : 'Confirm that you are at least 18 years old.',
    verification: emailVerificationToken && registrationEmailSent === normalizedEmail ? '' : 'Verify your email address to submit.',
  };
  const personalDetailsValid = ['name', 'phone', 'email', 'password', 'confirmPassword', 'verification']
    .every((field) => !registrationErrors[field as keyof typeof registrationErrors]);
  const completionDetailsValid = ['addressLine1', 'area', 'city', 'state', 'postalCode', 'vehicleType', 'panNumber', 'identityDocumentType', 'identityDocumentRef', 'drivingLicenseRef', 'identityDocumentFile', 'panDocumentFile', 'drivingLicenseFile', 'ageConfirmed']
    .every((field) => !registrationErrors[field as keyof typeof registrationErrors]);
  const selectedOrder = useMemo(() => orders.find((order) => order.id === selectedOrderId) || null, [orders, selectedOrderId]);
  const activeOrders = useMemo(() => orders.filter((order) => ['READY', 'IN_DELIVERY'].includes(order.status)), [orders]);
  const visibleOrders = orders.filter((order) =>
    tab === 'history'
      ? terminalStatuses.includes(text(order.status, '')) &&
        text(order.publicId, '').toLowerCase().includes(historyQuery.trim().toLowerCase()) &&
        (!historyDate || order.updatedAt?.slice(0, 10) === historyDate) &&
        (historyStatus === 'ALL' || order.status === historyStatus)
      : filter === 'ALL' || (filter === 'HISTORY' ? terminalStatuses.includes(order.status) : order.status === filter)
  );

  if (splashVisible) return <main className="delivery-splash"><img src={mascotLogo} alt="MediGo" /><span className="delivery-splash-lines" /><strong>MEDIGO</strong><span>Your Health, Delivered with Care.</span><i /></main>;

  const registrationSetupForm = token && registrationSetup && !registrationSubmitted && profile?.registrationRequired !== false ? (
        <section className="delivery-profile-card delivery-profile-form delivery-setup-card">
          <p className="medigo-card-tag">MEDIGO PORTAL</p>
          <h2>Delivery and identity details</h2>
          <p className="delivery-profile-note">Signed in as {profile?.name || 'delivery partner'} · {profile?.phone || profile?.email}. Complete the remaining details to submit your application for review.</p>
          {error && <p className="delivery-error" role="alert">{error}</p>}
          {notice && <p className="delivery-success" role="status">{notice}</p>}
          <form onSubmit={(event) => void completeRegistration(event)}>
            <div className="delivery-registration-grid">
              <div className="delivery-registration-section delivery-registration-wide"><span>01</span><div><strong>Home address</strong><small>Your current address for account records</small></div></div>
              <label className="delivery-registration-wide">Address line <span aria-hidden="true">*</span><input required autoComplete="street-address" value={registration.addressLine1} onChange={(event) => changeRegistration('addressLine1', event.target.value)} />{registration.addressLine1 && registrationErrors.addressLine1 && <small className="delivery-field-error">{registrationErrors.addressLine1}</small>}</label>
              <label>Area <span aria-hidden="true">*</span><input required autoComplete="address-level3" value={registration.area} onChange={(event) => changeRegistration('area', event.target.value)} />{registration.area && registrationErrors.area && <small className="delivery-field-error">{registrationErrors.area}</small>}</label>
              <label>City <span aria-hidden="true">*</span><input required autoComplete="address-level2" value={registration.city} onChange={(event) => changeRegistration('city', event.target.value)} />{registration.city && registrationErrors.city && <small className="delivery-field-error">{registrationErrors.city}</small>}</label>
              <label>State <span aria-hidden="true">*</span><input required autoComplete="address-level1" value={registration.state} onChange={(event) => changeRegistration('state', event.target.value)} />{registration.state && registrationErrors.state && <small className="delivery-field-error">{registrationErrors.state}</small>}</label>
              <label>6-digit PIN code <span aria-hidden="true">*</span><input required inputMode="numeric" autoComplete="postal-code" maxLength={6} value={registration.postalCode} onChange={(event) => changeRegistration('postalCode', event.target.value.replace(/\D/g, '').slice(0, 6))} aria-invalid={!!registration.postalCode && !!registrationErrors.postalCode} />{registration.postalCode && registrationErrors.postalCode && <small className="delivery-field-error">{registrationErrors.postalCode}</small>}</label>
              <div className="delivery-registration-section delivery-registration-wide"><span>02</span><div><strong>Delivery and identity</strong><small>Vehicle eligibility and encrypted verification details</small></div></div>
              <label>Vehicle type <span aria-hidden="true">*</span><select required value={registration.vehicleType} onChange={(event) => changeRegistration('vehicleType', event.target.value as VehicleType | '')}><option value="">Choose a vehicle</option><option value="E_BIKE">E-bike</option><option value="TWO_WHEELER">Two-wheeler</option></select>{registrationErrors.vehicleType && registration.vehicleType && <small className="delivery-field-error">{registrationErrors.vehicleType}</small>}</label>
                <label>Driving-licence number <span aria-hidden="true">*</span><input required maxLength={24} placeholder="e.g. TN0120110123456" value={registration.drivingLicenseRef} onChange={(event) => changeRegistration('drivingLicenseRef', event.target.value.toUpperCase())} aria-invalid={!!registration.drivingLicenseRef && !!registrationErrors.drivingLicenseRef} />{registration.drivingLicenseRef && registrationErrors.drivingLicenseRef && <small className="delivery-field-error">{registrationErrors.drivingLicenseRef}</small>}<small>Required for all delivery partners. An administrator will manually verify the licence before approval.</small></label>
                <div className="delivery-registration-document delivery-registration-wide"><strong>Driving licence photo or scan <span aria-hidden="true">*</span></strong><RegistrationDocumentUpload title="Driving licence" helper="PDF, JPG or PNG · up to 5 MB" file={registrationDocuments.drivingLicense} error={registrationErrors.drivingLicenseFile} onChange={(input) => chooseRegistrationDocument('drivingLicense', input)} /></div>
              <label>PAN number <span aria-hidden="true">*</span><input required autoCapitalize="characters" maxLength={10} value={registration.panNumber} onChange={(event) => changeRegistration('panNumber', event.target.value.toUpperCase())} />{registration.panNumber && registrationErrors.panNumber && <small className="delivery-field-error">{registrationErrors.panNumber}</small>}</label>
                <div className="delivery-registration-document"><strong>PAN card photo or scan <span aria-hidden="true">*</span></strong><RegistrationDocumentUpload title="PAN card" helper="PDF, JPG or PNG · up to 5 MB" file={registrationDocuments.pan} error={registrationErrors.panDocumentFile} onChange={(input) => chooseRegistrationDocument('pan', input)} /></div>
                <label>Identity document type <span aria-hidden="true">*</span><select required value={registration.identityDocumentType} onChange={(event) => {
                  const value = event.target.value as RegistrationFields['identityDocumentType'];
                  if (value !== registration.identityDocumentType) setRegistrationDocuments((current) => ({ ...current, identity: null }));
                changeRegistration('identityDocumentType', value);
                }}><option value="">Choose a document</option><option value="AADHAAR">Aadhaar</option><option value="VOTER_ID">Voter ID</option><option value="PASSPORT">Passport</option></select>{registration.identityDocumentType && registrationErrors.identityDocumentType && <small className="delivery-field-error">{registrationErrors.identityDocumentType}</small>}</label>
              <label>Identity-document number <span aria-hidden="true">*</span><input required inputMode={registration.identityDocumentType === 'AADHAAR' ? 'numeric' : 'text'} maxLength={registration.identityDocumentType === 'AADHAAR' ? 12 : registration.identityDocumentType === 'PASSPORT' ? 8 : 10} placeholder={registration.identityDocumentType === 'AADHAAR' ? '12-digit Aadhaar number' : registration.identityDocumentType === 'VOTER_ID' ? 'ABC1234567' : registration.identityDocumentType === 'PASSPORT' ? 'A1234567' : ''} value={registration.identityDocumentRef} onChange={(event) => changeRegistration('identityDocumentRef', registration.identityDocumentType === 'AADHAAR' ? event.target.value.replace(/\D/g, '').slice(0, 12) : event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, registration.identityDocumentType === 'PASSPORT' ? 8 : 10))} aria-invalid={!!registration.identityDocumentRef && !!registrationErrors.identityDocumentRef} />{registration.identityDocumentRef && registrationErrors.identityDocumentRef && <small className="delivery-field-error">{registrationErrors.identityDocumentRef}</small>}<small>Only authorized operations staff can review your encrypted identity details.</small></label>
                <div className="delivery-registration-document delivery-registration-wide"><strong>{registration.identityDocumentType ? `${registration.identityDocumentType === 'AADHAAR' ? 'Aadhaar' : registration.identityDocumentType === 'VOTER_ID' ? 'Voter ID' : 'Passport'} photo or scan` : 'Identity document photo or scan'} <span aria-hidden="true">*</span></strong><RegistrationDocumentUpload title={registration.identityDocumentType ? `${registration.identityDocumentType === 'AADHAAR' ? 'Aadhaar' : registration.identityDocumentType === 'VOTER_ID' ? 'Voter ID' : 'Passport'} document` : 'identity document'} helper="Take a photo or choose a PDF, JPG or PNG · up to 5 MB" file={registrationDocuments.identity} error={registrationErrors.identityDocumentFile} capturePhoto onChange={(input) => chooseRegistrationDocument('identity', input)} /></div>
              <label className="delivery-age-confirm delivery-registration-wide"><input type="checkbox" checked={registration.ageConfirmed} onChange={(event) => changeRegistration('ageConfirmed', event.target.checked)} /><span>I confirm that I am at least 18 years old. <strong>*</strong></span></label>
            </div>
            <button className="medigo-submit-button" type="submit" disabled={busy || !completionDetailsValid}>{busy ? 'SUBMITTING…' : 'SUBMIT FOR REVIEW'}</button>
          </form>
          <button className="medigo-switch-link" type="button" onClick={() => void signOut()}>Sign out</button>
        </section>
  ) : null;

  if (!token) {
    return (
      <main className="medigo-auth-page">
        <section className="medigo-branding-panel" aria-label="About MediGo">
          <div className="medigo-brand-header">
            <div className="medigo-brand-icon-wrap">
              <img src={mascotLogo} alt="" className="medigo-brand-mascot" />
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

        <section className={`medigo-form-panel${authMode === 'register' ? ' is-registration-panel' : ''}`} aria-label="Sign in">
          <div className={`medigo-floating-card${authMode === 'register' ? ' is-registration' : ''}`}>
            <p className="medigo-card-tag">MEDIGO PORTAL</p>
            <h2 className="medigo-card-heading">{authMode === 'login' ? 'Welcome back' : 'Partner registration'}</h2>
            <p className="medigo-card-subheading">
              {authMode === 'login' ? 'Sign in to continue to your account.' : 'Register to deliver essential medicines safely in your city.'}
            </p>

            {error && <p className="delivery-error" role="alert">{error}</p>}
            {notice && <p className="delivery-success" role="status">{notice}</p>}

            <form className="medigo-auth-form" onSubmit={(event) => void signIn(event)}>
              {authMode === 'register' && (
                <div className="delivery-registration-grid">
                  <div className="delivery-registration-section delivery-registration-wide"><span>01</span><div><strong>Personal details</strong><small>Your name and contact information</small></div></div>
                  <label>Full name <span aria-hidden="true">*</span><input required autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} aria-invalid={!!name && !!registrationErrors.name} />{name && registrationErrors.name && <small className="delivery-field-error">{registrationErrors.name}</small>}</label>
                  <label>Mobile number <span aria-hidden="true">*</span><input required type="tel" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+91..." aria-invalid={!!phone && !!registrationErrors.phone} />{phone && registrationErrors.phone && <small className="delivery-field-error">{registrationErrors.phone}</small>}</label>
                  <label className="delivery-registration-wide">Email address <span aria-hidden="true">*</span><input type="email" autoComplete="email" required value={email} onChange={(event) => { setEmail(event.target.value); setEmailVerificationToken(''); setRegistrationEmailSent(''); setRegistrationOtp(''); }} aria-invalid={!!email && !!registrationErrors.email} />{email && registrationErrors.email && <small className="delivery-field-error">{registrationErrors.email}</small>}<small>Use an inbox you can access. Local-only addresses such as @medigo.local cannot receive verification codes.</small></label>
                  <div className="delivery-email-verification delivery-registration-wide">
                    {registrationEmailSent && registrationEmailSent === normalizedEmail ? (
                      <>
                        <label>Email verification code<input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={registrationOtp} onChange={(event) => setRegistrationOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="6-digit code" /></label>
                        <button type="button" className="delivery-secondary" disabled={busy || registrationOtp.length !== 6} onClick={() => void verifyRegistrationCode()}>{emailVerificationToken ? 'Email verified' : busy ? 'Verifying…' : 'Verify email'}</button>
                        {emailVerificationToken && <small className="delivery-field-success">Email address verified.</small>}
                      </>
                    ) : (
                      <button type="button" className="delivery-secondary" disabled={busy || !!registrationErrors.email} onClick={() => void sendRegistrationCode()}>{busy ? 'Sending…' : 'Send verification code'}</button>
                    )}
                  </div>
                  <label>Password <span aria-hidden="true">*</span>
                    <div className="delivery-password-field">
                      <input type={showPassword ? 'text' : 'password'} autoComplete="new-password" required minLength={8} maxLength={72} value={password} onChange={(event) => setPassword(event.target.value)} aria-invalid={!!password && !!registrationErrors.password} />
                      <button className="delivery-password-toggle" type="button" onClick={() => setShowPassword((show) => !show)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? 'Hide' : 'Show'}</button>
                    </div>
                    <small className={`delivery-field-error delivery-password-error${password && registrationErrors.password ? ' is-visible' : ''}`} aria-live="polite">{password && registrationErrors.password ? registrationErrors.password : '\u00a0'}</small>
                    <small className="delivery-password-hint">Use at least 8 characters.</small>
                  </label>
                  <label>Confirm password <span aria-hidden="true">*</span>
                    <div className="delivery-password-field">
                      <input type={showPassword ? 'text' : 'password'} autoComplete="new-password" required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} aria-invalid={!!confirmPassword && !!registrationErrors.confirmPassword} />
                      <button className="delivery-password-toggle" type="button" onClick={() => setShowPassword((show) => !show)} aria-label={showPassword ? 'Hide confirmation' : 'Show confirmation'}>{showPassword ? 'Hide' : 'Show'}</button>
                    </div>
                    <small className={`delivery-field-error delivery-password-error${confirmPassword && registrationErrors.confirmPassword ? ' is-visible' : ''}`} aria-live="polite">{confirmPassword && registrationErrors.confirmPassword ? registrationErrors.confirmPassword : '\u00a0'}</small>
                    <small className="delivery-password-hint">Re-enter your password to confirm.</small>
                  </label>
                  {!emailVerificationToken && <small className="delivery-registration-wide">Verify your email to create your account. You can complete your address, vehicle, and identity details after signing in.</small>}
                </div>
              )}
              {authMode === 'login' && (
                <>
                  <div className="medigo-auth-field">
                    <input
                      type="email"
                      autoComplete="username"
                      required
                      placeholder="Email address"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      disabled={busy}
                    />
                  </div>
                  <div className="medigo-auth-field medigo-password-field">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      placeholder="Password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      disabled={busy}
                    />
                    <button
                      type="button"
                      className="medigo-eye-toggle"
                      onClick={() => setShowPassword(!showPassword)}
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
                </>
              )}
              <button
                className="medigo-submit-button"
                type="submit"
                disabled={busy || (authMode === 'register' ? !personalDetailsValid : !email.trim() || !password)}
              >
                {busy ? 'PROCESSING…' : authMode === 'login' ? 'SIGN IN' : 'SUBMIT REGISTRATION'}
              </button>
              <div className="medigo-switch-row">
                {authMode === 'login' ? (
                  <>
                    <span>New to MediGo? </span>
                    <button
                      type="button"
                      className="medigo-switch-link"
                      onClick={() => {
                        setAuthMode('register');
                        setError('');
                        setNotice('');
                        setPassword('');
                        setConfirmPassword('');
                      }}
                    >
                      Create an account
                    </button>
                  </>
                ) : (
                  <>
                    <span>Already approved? </span>
                    <button
                      type="button"
                      className="medigo-switch-link"
                      onClick={() => {
                        setAuthMode('login');
                        setError('');
                        setNotice('');
                        setConfirmPassword('');
                      }}
                    >
                      Back to sign in
                    </button>
                  </>
                )}
              </div>
              <p className="medigo-auth-disclaimer">
                Synthetic demo data · Not for real prescription processing
              </p>
            </form>
          </div>
        </section>
      </main>
    );
  }

  const pickupCount = orders.filter((order) => order.status === 'READY').length;
  const inProgressCount = orders.filter((order) => order.status === 'IN_DELIVERY').length;
  const completedToday = orders.filter((order) => order.status === 'DELIVERED' && new Date(order.updatedAt).toDateString() === new Date().toDateString()).length;
  const attentionCount = orders.filter((order) => order.status === 'FAILED_DELIVERY').length;

  return (
    <div className="delivery-shell">
      <aside className="delivery-sidebar">
        <div className="delivery-brand">
          <img src={mascotLogo} alt="" />
          <span><b>MEDIGO</b><small>DELIVERY PARTNER</small></span>
        </div>
        <p className="delivery-nav-caption">WORKSPACE</p>
        <nav>
          {sidebarTabs.map((item) => (
            <button key={item} className={tab === item ? 'active' : ''} onClick={() => navigateTo(item)}>
              <span>{({ home: '⌂', deliveries: '▣', history: '◷', earnings: '₹', support: '?', profile: '●' })[item]}</span>
              {({ home: 'Home', deliveries: 'Deliveries', history: 'History', earnings: 'Earnings', support: 'Help & support', profile: 'Profile' })[item]}
              {registrationSetup && item !== 'profile' && <span className="delivery-nav-lock" aria-label="Locked">🔒</span>}
            </button>
          ))}
        </nav>
        <div className="delivery-sidebar-bottom">
          <span className={`delivery-online-dot ${profile?.available ? 'is-online' : ''}`} />
          {profile?.available ? 'Available for assignments' : 'Currently offline'}
          <small>{profile?.email}</small>
        </div>
      </aside>
      <main className="delivery-main">
        <header className="delivery-topbar">
          <span>Delivery partner</span>
          <div className="delivery-top-actions">
            <span className={`delivery-connectivity ${online ? '' : 'is-offline'}`}>{online ? 'Connected' : 'Offline'}</span>
            <button className={`delivery-notification-bell${tab === 'notifications' ? ' active' : ''}`} onClick={() => navigateTo('notifications')} aria-label={unreadNotifications > 0 ? `Notifications, ${unreadNotifications} unread` : 'Notifications'} disabled={registrationSetup}>
              <svg viewBox="0 0 24 24" fill="none" width="20" height="20"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
              {unreadNotifications > 0 && <span className="delivery-notification-count">{unreadNotifications > 99 ? '99+' : unreadNotifications}</span>}
            </button>
            <button className={`delivery-avatar${tab === 'profile' ? ' active' : ''}`} onClick={() => navigateTo('profile')} aria-label="Open profile">
              {profilePhotoPreview ? <img src={profilePhotoPreview} alt="" /> : initials(profile?.name)}
            </button>
          </div>
        </header>
        <div className={`delivery-content${registrationSetup && tab !== 'profile' ? ' is-feature-locked' : ''}`}>
          <div className="delivery-content-inner" inert={registrationSetup && tab !== 'profile'}>
          {error && <p className="delivery-error delivery-message" role="alert">{error}<button onClick={() => void load()}>Retry</button></p>}
          {notice && <p className="delivery-success delivery-message">{notice}</p>}
          {!online && <p className="delivery-offline-note">You’re offline. Showing the latest assignments loaded in this session. Actions need a connection.</p>}

          {tab === 'home' && (
            <>
              <div className="delivery-page-heading">
                <div>
                  <span className="delivery-eyebrow">YOUR WORKSPACE</span>
                  <h1>Hello, {profile?.name || 'Partner'}</h1>
                  <p>Here’s what’s happening with your deliveries today.</p>
                </div>
                <button className="delivery-secondary" onClick={() => void load()} disabled={loading}>↻ &nbsp;Refresh</button>
              </div>
              <section className="delivery-availability">
                <div>
                  <span className={`delivery-online-dot ${profile?.available ? 'is-online' : ''}`} />
                  <div>
                    <b>{profile?.available ? 'You’re online' : 'You’re offline'}</b>
                    <small>{profile?.available ? 'You can receive new delivery assignments.' : 'You won’t receive new assignments while offline.'}</small>
                  </div>
                </div>
                <button
                  className={profile?.available ? 'delivery-toggle is-on' : 'delivery-toggle'}
                  aria-label="Toggle availability"
                  aria-pressed={!!profile?.available}
                  disabled={busy || !profile?.active}
                  onClick={() => void setAvailability(!profile?.available)}
                >
                  <i />
                </button>
              </section>
              <div className="delivery-stats">
                {[[pickupCount, 'Ready for pickup', 'Current assigned orders'], [inProgressCount, 'In progress', 'Currently on the way'], [completedToday, 'Completed today', 'Confirmed handoffs'], [attentionCount, 'Needs attention', 'Failed deliveries']].map(([value, label, hint]) => (
                  <article key={String(label)} className="delivery-stat">
                    <span>{label}</span>
                    <strong>{loading ? '—' : value}</strong>
                    <small>{hint}</small>
                  </article>
                ))}
              </div>
              <section className="delivery-panel">
                <div className="delivery-panel-heading">
                  <div>
                    <span className="delivery-eyebrow">ACTIVE WORK</span>
                    <h2>Continue a delivery</h2>
                  </div>
                  <button className="delivery-text-button" onClick={() => navigateTo('deliveries')}>All deliveries →</button>
                </div>
                {loading && !orders.length ? (
                  <div className="delivery-empty">Loading your assignments…</div>
                ) : activeOrders.length ? (
                  <div className="delivery-order-list">
                    {activeOrders.slice(0, 2).map((order) => (
                      <OrderCard key={order.id} order={order} busy={busy} tracking={trackingOrderId === order.id} onOpen={() => setSelectedOrderId(order.id)} onStatus={updateStatus} onTrack={startTracking} onDecision={decideAssignment} />
                    ))}
                  </div>
                ) : (
                  <div className="delivery-empty">
                    <span>✓</span>
                    <b>No active deliveries</b>
                    <p>New assignments will appear here when available.</p>
                    <button className="delivery-secondary" onClick={() => void load()}>Refresh assignments</button>
                  </div>
                )}
              </section>
            </>
          )}

          {tab === 'deliveries' && (
            <>
              <div className="delivery-page-heading">
                <div>
                  <span className="delivery-eyebrow">ASSIGNMENTS</span>
                  <h1>My deliveries</h1>
                  <p>Pickup, special handling, and handoff details for your assigned orders.</p>
                </div>
                <button className="delivery-secondary" onClick={() => void load()} disabled={loading}>↻ &nbsp;Refresh</button>
              </div>
              <div className="delivery-filter-row">
                {(['ALL', 'READY', 'IN_DELIVERY'] as const).map((item) => (
                  <button key={item} className={filter === item ? 'selected' : ''} onClick={() => setFilter(item)}>
                    {item === 'ALL' ? 'All' : item === 'READY' ? 'Ready for pickup' : 'In progress'}
                  </button>
                ))}
              </div>
              {loading && !orders.length ? (
                <div className="delivery-empty">Loading assignments…</div>
              ) : visibleOrders.length ? (
                <div className="delivery-order-list">
                  {visibleOrders.map((order) => (
                    <OrderCard key={order.id} order={order} busy={busy} tracking={trackingOrderId === order.id} onOpen={() => setSelectedOrderId(order.id)} onStatus={updateStatus} onTrack={startTracking} onDecision={decideAssignment} />
                  ))}
                </div>
              ) : (
                <Empty title="No assignments in this view" copy="Assigned delivery work will appear here when available." onRetry={() => void load()} />
              )}
            </>
          )}

          {tab === 'history' && (
            <>
              <div className="delivery-page-heading">
                <div>
                  <span className="delivery-eyebrow">PAST WORK</span>
                  <h1>Delivery history</h1>
                  <p>Completed and reported deliveries from your assignments.</p>
                </div>
                <button className="delivery-secondary" onClick={() => void load()} disabled={loading}>↻ &nbsp;Refresh</button>
              </div>
              <div className="delivery-history-filters">
                <input type="search" aria-label="Search by delivery ID" placeholder="Search delivery ID" value={historyQuery} onChange={(event) => setHistoryQuery(event.target.value)} />
                <input type="date" aria-label="Filter by date" value={historyDate} onChange={(event) => setHistoryDate(event.target.value)} />
                <select aria-label="Filter by status" value={historyStatus} onChange={(event) => setHistoryStatus(event.target.value)}>
                  <option value="ALL">All statuses</option>
                  <option value="DELIVERED">Delivered</option>
                  <option value="FAILED_DELIVERY">Failed</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </div>
              {loading && !orders.length ? (
                <div className="delivery-empty">Loading history…</div>
              ) : visibleOrders.length ? (
                <div className="delivery-order-list">
                  {visibleOrders.map((order) => (
                    <OrderCard key={order.id} order={order} busy={busy} tracking={false} onOpen={() => setSelectedOrderId(order.id)} onStatus={updateStatus} onTrack={startTracking} onDecision={decideAssignment} history />
                  ))}
                </div>
              ) : (
                <Empty title="No deliveries match these filters" copy="Try another search, date, or status." onRetry={() => void load()} />
              )}
            </>
          )}

          {tab === 'earnings' && (
            <>
              <div className="delivery-page-heading">
                <div>
                  <span className="delivery-eyebrow">PAYMENTS & SETTLEMENTS</span>
                  <h1>Earnings & payouts</h1>
                  <p>Delivery credits, payout records, and earnings dispute resolutions.</p>
                </div>
                <button className="delivery-secondary" onClick={() => void loadEarnings()} disabled={loading}>↻ &nbsp;Refresh</button>
              </div>
              {earningsStatus?.ledgerConfigured ? (
                <>
                  <section className="delivery-stats">
                    <article className="delivery-stat">
                      <span>Total settled</span>
                      <strong>{earningsStatus.currency} {earningsStatus.totalSettled.toFixed(2)}</strong>
                      <small>Paid via manual settlement</small>
                    </article>
                    <article className="delivery-stat">
                      <span>Pending settlement</span>
                      <strong>{earningsStatus.currency} {earningsStatus.pendingSettlement.toFixed(2)}</strong>
                      <small>Eligible for next payout</small>
                    </article>
                    <article className="delivery-stat">
                      <span>In processing</span>
                      <strong>{earningsStatus.currency} {earningsStatus.inProcessing.toFixed(2)}</strong>
                      <small>Included in active batch</small>
                    </article>
                    <article className="delivery-stat">
                      <span>This month</span>
                      <strong>{earningsStatus.currency} {earningsStatus.month.toFixed(2)}</strong>
                      <small>Credited this month</small>
                    </article>
                  </section>
                  <p className="delivery-muted">{earningsStatus.message}</p>

                  <section className="delivery-panel" style={{ marginBottom: 20 }}>
                    <div className="delivery-panel-heading">
                      <div>
                        <span className="delivery-eyebrow">SETTLEMENTS</span>
                        <h2>Confirmed payouts</h2>
                      </div>
                    </div>
                    {earningsStatus.payouts.length ? (
                      <div className="delivery-order-list">
                        {earningsStatus.payouts.map((payout) => (
                          <article className="payout-card" key={payout.id}>
                            <div className="delivery-order-top">
                              <h3>{payout.payoutReference}</h3>
                              <strong>{payout.currency} {payout.amount.toFixed(2)}</strong>
                            </div>
                            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                              <span className={`delivery-status status-${payout.status.toLowerCase()}`}>{statusLabel(payout.status)}</span>
                              {payout.settlementReference && <small>Ref: {payout.settlementReference}</small>}
                            </div>
                            <small>Created {new Date(payout.createdAt).toLocaleString()}{payout.paidAt ? ` · Settled ${new Date(payout.paidAt).toLocaleDateString()}` : ''}</small>
                            {['PENDING', 'PROCESSING', 'PAID'].includes(payout.status) && (
                              <button
                                className="delivery-secondary"
                                style={{ justifySelf: 'start', marginTop: 4 }}
                                onClick={() => setDisputeModalTarget({ payoutId: payout.id, reference: payout.payoutReference })}
                              >
                                Dispute this payout
                              </button>
                            )}
                          </article>
                        ))}
                      </div>
                    ) : (
                      <p className="delivery-muted" style={{ padding: '8px 0' }}>No payouts recorded yet. Completed orders will appear below and be bundled into manual settlements by admin.</p>
                    )}
                  </section>

                  <section className="delivery-panel" style={{ marginBottom: 20 }}>
                    <div className="delivery-panel-heading">
                      <div>
                        <span className="delivery-eyebrow">LEDGER CREDITS</span>
                        <h2>Per-delivery earnings</h2>
                      </div>
                    </div>
                    {earningsStatus.records.length ? (
                      <div className="delivery-order-list">
                        {earningsStatus.records.map((record) => (
                          <article className="delivery-order-card" key={record.id}>
                            <div className="delivery-order-top">
                              <h3>{record.orderReference}</h3>
                              <strong>{record.currency} {record.amount.toFixed(2)}</strong>
                            </div>
                            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                              <span className={`delivery-status status-${record.status.toLowerCase()}`}>{statusLabel(record.status)}</span>
                              {record.payoutReference && <small>Payout: {record.payoutReference}</small>}
                            </div>
                            <small>{new Date(record.createdAt).toLocaleString()}</small>
                            {record.status !== 'DISPUTED' && (
                              <button
                                className="delivery-secondary"
                                style={{ justifySelf: 'start', marginTop: 4 }}
                                onClick={() => setDisputeModalTarget({ earningId: record.id, reference: record.orderReference })}
                              >
                                Dispute credit
                              </button>
                            )}
                          </article>
                        ))}
                      </div>
                    ) : (
                      <Empty title="No delivery credits yet" copy="Completed deliveries will appear here after they are credited." onRetry={() => void loadEarnings()} />
                    )}
                  </section>

                  {earningsStatus.disputes.length > 0 && (
                    <section className="delivery-panel">
                      <div className="delivery-panel-heading">
                        <div>
                          <span className="delivery-eyebrow">RESOLUTIONS</span>
                          <h2>Raised disputes</h2>
                        </div>
                      </div>
                      <div className="delivery-order-list">
                        {earningsStatus.disputes.map((dispute) => (
                          <article className="payout-card" key={dispute.id}>
                            <div className="delivery-order-top">
                              <h3>{dispute.reason.replaceAll('_', ' ')}</h3>
                              <span className={`dispute-badge ${dispute.status.toLowerCase()}`}>{dispute.status}</span>
                            </div>
                            <p style={{ fontSize: 11, margin: '4px 0' }}>{dispute.description}</p>
                            {dispute.resolutionNotes && (
                              <div className="handling-banner">
                                <strong>Admin resolution:</strong> {dispute.resolutionNotes}
                              </div>
                            )}
                            <small>Submitted {new Date(dispute.createdAt).toLocaleString()}{dispute.resolvedAt ? ` · Resolved ${new Date(dispute.resolvedAt).toLocaleDateString()}` : ''}</small>
                          </article>
                        ))}
                      </div>
                    </section>
                  )}
                </>
              ) : (
                <section className="delivery-empty delivery-panel">
                  <span>₹</span>
                  <b>Earnings ledger is not configured</b>
                  <p>{earningsStatus?.message || 'Checking the earnings ledger…'}</p>
                </section>
              )}
            </>
          )}

          {tab === 'support' && (
            <>
              <div className="delivery-page-heading">
                <div>
                  <span className="delivery-eyebrow">HELP</span>
                  <h1>Help & support</h1>
                  <p>Report a delivery, package, vehicle, or operational issue.</p>
                </div>
              </div>
              <form className="delivery-profile-card" onSubmit={(event) => void submitSupportTicket(event)}>
                <label>Issue type
                  <select value={supportCategory} onChange={(event) => setSupportCategory(event.target.value)}>
                    <option value="DELIVERY_PROBLEM">Delivery problem</option>
                    <option value="PACKAGE_DAMAGED_OR_MISSING">Damaged or missing package</option>
                    <option value="VEHICLE_ISSUE">Vehicle issue</option>
                    <option value="EARNINGS_DISCREPANCY">Earnings discrepancy</option>
                    <option value="OTHER">Other</option>
                  </select>
                </label>
                <label>Details
                  <textarea required minLength={5} maxLength={2000} value={supportMessage} onChange={(event) => setSupportMessage(event.target.value)} placeholder="Describe what happened and include an order reference if relevant." />
                </label>
                <button className="delivery-primary" disabled={busy || supportMessage.trim().length < 5}>
                  {busy ? 'Submitting…' : 'Submit support request'}
                </button>
              </form>
              <h2>My support requests</h2>
              {supportTickets.length ? (
                <div className="delivery-order-list">
                  {supportTickets.map((ticket) => (
                    <article className="delivery-order-card" key={ticket.id}>
                      <div className="delivery-order-top">
                        <h3>{statusLabel(ticket.category)}</h3>
                        <span>{statusLabel(ticket.status)}</span>
                      </div>
                      <p>{text(ticket.message, 'No details provided.')}</p>
                      {ticket.response && <p><strong>Support response:</strong> {ticket.response}</p>}
                      <small>{dateTime(ticket.createdAt)}</small>
                    </article>
                  ))}
                </div>
              ) : (
                <Empty title="No support requests yet" copy="Submit a request above and its status will appear here." onRetry={() => void loadSupportTickets()} />
              )}
            </>
          )}

          {tab === 'notifications' && (
            <>
              <div className="delivery-page-heading">
                <div>
                  <span className="delivery-eyebrow">UPDATES</span>
                  <h1>Notifications</h1>
                  <p>{unreadNotifications} unread · Updates refresh while this page is open.</p>
                </div>
                <button className="delivery-secondary" onClick={() => void loadNotifications()}>Refresh</button>
              </div>
              {notifications.length ? (
                <div className="delivery-order-list">
                  {notifications.map((item) => (
                    <article className="delivery-order-card" key={item.id} style={{ borderLeft: item.readAt ? undefined : '4px solid #198754' }}>
                      <div className="delivery-order-top">
                        <h3>{item.title}</h3>
                        <span>{new Date(item.createdAt).toLocaleString()}</span>
                      </div>
                      <p>{item.message}</p>
                      <div className="delivery-card-actions">
                        {item.resourceType === 'Order' && item.resourceId && (
                          <button className="delivery-secondary" onClick={() => { void markNotificationRead(item); setTab('deliveries'); setSelectedOrderId(item.resourceId!); window.history.pushState(null, '', `${deliveryBasePath}deliveries`); }}>
                            View delivery
                          </button>
                        )}
                        {!item.readAt && <button className="delivery-primary" onClick={() => void markNotificationRead(item)}>Mark as read</button>}
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <Empty title="You’re all caught up" copy="New assignments and delivery changes will appear here." onRetry={() => void loadNotifications()} />
              )}
            </>
          )}

          {tab === 'profile' && (
            <>
              <div className="delivery-page-heading">
                <div>
                  <span className="delivery-eyebrow">YOUR ACCOUNT</span>
                  <h1>{registrationSetup ? registrationSubmitted || profile?.registrationRequired === false ? 'Application submitted' : 'Complete your profile' : 'Profile'}</h1>
                  <p>{registrationSetup ? registrationSubmitted || profile?.registrationRequired === false ? 'Your details are with our team for verification. Features unlock after approval.' : 'Submit the required details for verification. Other features unlock after approval.' : 'Manage your profile, contact details, and account settings.'}</p>
                </div>
              </div>
              {registrationSetup ? (registrationSubmitted || profile?.registrationRequired === false ? <div className="delivery-profile-card delivery-registration-pending" role="status">
                <span aria-hidden="true">✓</span>
                <div><h2>Application submitted</h2><p>Your profile and documents are being reviewed by our team. You can stay signed in; all delivery features will unlock once your account is approved.</p></div>
              </div> : registrationSetupForm) : <form className="delivery-profile-card delivery-profile-form" onSubmit={(event) => { event.preventDefault(); void saveProfile(); }}>
                <div className="delivery-profile-heading">
                  <span className="delivery-avatar large">{profilePhotoPreview ? <img src={profilePhotoPreview} alt="" /> : initials(profile?.name)}</span>
                  <div>
                    <h2>{profile?.name || 'Delivery partner'}</h2>
                    <p>{profile?.active ? 'Active account' : 'Account unavailable'} · {profile?.available ? 'Online' : 'Offline'}</p>
                  </div>
                </div>
                <div className="delivery-photo-actions">
                  <input ref={profilePhotoInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(event) => chooseProfilePhoto(event.target.files?.[0])} aria-label="Choose profile photo" />
                  <button className="delivery-secondary" type="button" onClick={() => profilePhotoInput.current?.click()}>{profilePhotoPreview ? 'Replace photo' : 'Choose photo'}</button>
                  {selectedProfilePhoto && <button className="delivery-primary" type="button" disabled={busy} onClick={() => void saveProfilePhoto()}>{busy ? 'Saving…' : 'Save photo'}</button>}
                  {profile?.profilePhotoUrl && !selectedProfilePhoto && <button className="delivery-text-button" type="button" disabled={busy} onClick={() => void removeProfilePhoto()}>Remove photo</button>}
                  <small>JPG, PNG, or WebP · maximum 5 MB</small>
                </div>
                <div className="delivery-profile-section">
                  <div className="delivery-profile-section-heading"><h2>Personal information</h2><span>Account details</span></div>
                  <div className="delivery-profile-fields">
                    <label>Full name<input required minLength={2} maxLength={120} value={profileDraft.name} onChange={(event) => setProfileDraft((draft) => ({ ...draft, name: event.target.value }))} /></label>
                    <label>Phone number<input required type="tel" value={profileDraft.phone} onChange={(event) => setProfileDraft((draft) => ({ ...draft, phone: event.target.value }))} /></label>
                    <label className="delivery-profile-wide">Email address<input disabled readOnly value={profile?.email || ''} /><small>Email is read-only. Contact support if it needs to be changed.</small></label>
                  </div>
                </div>
                <div className="delivery-profile-section">
                  <div className="delivery-profile-section-heading"><h2>Address</h2><span>Used for service coordination</span></div>
                  <div className="delivery-profile-fields">
                    <label className="delivery-profile-wide">Address line<input required minLength={3} maxLength={200} value={profileDraft.addressLine1} onChange={(event) => setProfileDraft((draft) => ({ ...draft, addressLine1: event.target.value }))} /></label>
                    <label>Area<input required minLength={2} maxLength={100} value={profileDraft.area} onChange={(event) => setProfileDraft((draft) => ({ ...draft, area: event.target.value }))} /></label>
                    <label>City<input required minLength={2} maxLength={100} value={profileDraft.city} onChange={(event) => setProfileDraft((draft) => ({ ...draft, city: event.target.value }))} /></label>
                    <label>State<input required minLength={2} maxLength={100} value={profileDraft.state} onChange={(event) => setProfileDraft((draft) => ({ ...draft, state: event.target.value }))} /></label>
                    <label>6-digit PIN code<input required inputMode="numeric" maxLength={6} value={profileDraft.postalCode} onChange={(event) => setProfileDraft((draft) => ({ ...draft, postalCode: event.target.value.replace(/\D/g, '').slice(0, 6) }))} /></label>
                  </div>
                </div>
                <div className="delivery-profile-section">
                  <div className="delivery-profile-section-heading"><h2>Delivery details</h2><span>Partner identity</span></div>
                  <div className="delivery-profile-fields">
                    <label>Vehicle type<select required value={profileDraft.vehicleType} onChange={(event) => setProfileDraft((draft) => ({ ...draft, vehicleType: event.target.value as VehicleType }))}>{profileDraft.vehicleType === 'CYCLE' && <option value="CYCLE">Legacy cycle (choose a replacement)</option>}<option value="E_BIKE">E-bike</option><option value="TWO_WHEELER">Two-wheeler</option></select></label>
                    <label>Partner ID<input readOnly disabled value={profile?.id || ''} /></label>
                  </div>
                </div>
                <div className="delivery-profile-actions">
                  <button className="delivery-primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save profile changes'}</button>
                  <button className="delivery-secondary" type="button" onClick={() => void signOut()}>Sign out</button>
                </div>
                <p className="delivery-profile-note">Location is shared only for an active delivery after you start location sharing.</p>
              </form>}
            </>
          )}

          {/* Details Modal */}
          {selectedOrder && (
            <div className="delivery-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedOrderId(''); }}>
              <section className="delivery-detail-modal">
                <button className="delivery-close" onClick={() => setSelectedOrderId('')} aria-label="Close details">×</button>
                <span className="delivery-eyebrow">DELIVERY DETAILS</span>
                <h2>{selectedOrder.publicId}</h2>
                <p className="delivery-status">{statusLabel(selectedOrder.status)}</p>
                <OrderDetails order={selectedOrder} />

                {selectedOrder.status === 'READY' && selectedOrder.deliveryAssignments?.[0]?.status === 'ASSIGNED' && (
                  <>
                    <button className="delivery-primary" disabled={busy} onClick={() => void decideAssignment(selectedOrder, 'accept')}>Accept delivery</button>
                    <button className="delivery-secondary" disabled={busy} onClick={() => void decideAssignment(selectedOrder, 'reject')}>Decline assignment</button>
                  </>
                )}
                {selectedOrder.status === 'READY' && selectedOrder.deliveryAssignments?.[0]?.status === 'ACCEPTED' && (
                  <button className="delivery-primary" disabled={busy} onClick={() => void updateStatus(selectedOrder, 'IN_DELIVERY')}>Confirm arrival at pharmacy</button>
                )}
                {selectedOrder.status === 'READY' && selectedOrder.deliveryAssignments?.[0]?.status === 'ARRIVED_AT_PHARMACY' && (
                  <button className="delivery-primary" disabled={busy} onClick={() => void updateStatus(selectedOrder, 'IN_DELIVERY')}>Inspect package & confirm handover</button>
                )}
                {selectedOrder.status === 'IN_DELIVERY' && (
                  <>
                    <button className="delivery-secondary" onClick={() => startTracking(selectedOrder)}>{trackingOrderId === selectedOrder.id ? 'Location sharing active' : 'Share location for this delivery'}</button>
                    <button className="delivery-primary" disabled={busy} onClick={() => void updateStatus(selectedOrder, 'DELIVERED')}>Confirm delivery</button>
                    <button className="delivery-secondary" disabled={busy} onClick={() => void updateStatus(selectedOrder, 'FAILED_DELIVERY')}>Report delivery issue</button>
                  </>
                )}
                {selectedOrder.status === 'FAILED_DELIVERY' && ['PACKAGE_DAMAGED', 'PACKAGE_MISSING'].includes(selectedOrder.deliveryAttempts?.[0]?.reason || '') && (
                  <button className="delivery-primary" disabled={busy} onClick={() => void returnDamagedPackage(selectedOrder)}>Confirm return to pharmacy</button>
                )}
              </section>
            </div>
          )}

          {/* Handover Inspection Modal */}
          {handoverOrder && (
            <div className="delivery-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setHandoverOrder(null); }}>
              <section className="delivery-detail-modal">
                <button className="delivery-close" onClick={() => setHandoverOrder(null)} aria-label="Close handover">×</button>
                <span className="delivery-eyebrow">PHARMACY HANDOVER VERIFICATION</span>
                <h2>{handoverOrder.publicId}</h2>
                <p>Inspect the medicine package thoroughly before receiving it from pharmacy staff.</p>

                {handoverOrder.handlingInstructions && (
                  <div className="handling-banner">
                    <strong>Pharmacy Handling Instructions:</strong>
                    <p style={{ margin: '4px 0 0' }}>{handoverOrder.handlingInstructions}</p>
                  </div>
                )}

                {handoverOrder.requiresTemperatureControl && (
                  <div className="coldchain-badge">
                    ❄ Cold Chain Item · Temperature Monitoring Required
                  </div>
                )}

                <form onSubmit={(event) => void completeHandoverPickup(event)} className="handover-box">
                  <label className="handover-checkbox">
                    <input
                      type="checkbox"
                      checked={handoverIntegrityChecked}
                      onChange={(e) => setHandoverIntegrityChecked(e.target.checked)}
                      required
                    />
                    <span><b>Package integrity check passed:</b> Tamper-evident seal is intact, undamaged, and package matches dispatch specification.</span>
                  </label>

                  {handoverOrder.requiresTemperatureControl && (
                    <label style={{ display: 'grid', gap: 4, fontSize: 11 }}>
                      <span><b>Handover Temperature (°C):</b></span>
                      <input
                        type="number"
                        step="0.1"
                        placeholder="e.g. 4.2"
                        value={handoverTempInput}
                        onChange={(e) => setHandoverTempInput(e.target.value)}
                        style={{ padding: '8px 10px', borderRadius: 6, border: '1px solid #ccc' }}
                      />
                      <small style={{ color: '#777' }}>Record temperature reading from cold bag or pharmacy thermometer.</small>
                    </label>
                  )}

                  <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
                    <button className="delivery-primary" disabled={!handoverIntegrityChecked || busy} style={{ flex: 1 }}>
                      {busy ? 'Verifying…' : 'Confirm handover & start delivery'}
                    </button>
                    <button type="button" className="delivery-secondary" onClick={() => setHandoverOrder(null)}>
                      Cancel
                    </button>
                  </div>
                </form>
              </section>
            </div>
          )}

          {/* Dispute Submission Modal */}
          {disputeModalTarget && (
            <div className="delivery-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setDisputeModalTarget(null); }}>
              <section className="delivery-detail-modal">
                <button className="delivery-close" onClick={() => setDisputeModalTarget(null)} aria-label="Close dispute">×</button>
                <span className="delivery-eyebrow">EARNINGS DISPUTE</span>
                <h2>Dispute: {disputeModalTarget.reference}</h2>
                <p>Raise an inquiry with MediGo accounts operations regarding this payment record.</p>

                <form onSubmit={(event) => void submitEarningsDispute(event)} style={{ display: 'grid', gap: 12 }}>
                  <label style={{ display: 'grid', gap: 4, fontSize: 11 }}>
                    <span>Dispute reason</span>
                    <select value={disputeReason} onChange={(e) => setDisputeReason(e.target.value as any)}>
                      <option value="INCORRECT_AMOUNT">Incorrect amount</option>
                      <option value="MISSING_PAYOUT">Missing payout credit</option>
                      <option value="DELAYED_SETTLEMENT">Delayed settlement</option>
                      <option value="OTHER">Other inquiry</option>
                    </select>
                  </label>

                  <label style={{ display: 'grid', gap: 4, fontSize: 11 }}>
                    <span>Explanation & reference details</span>
                    <textarea
                      required
                      minLength={5}
                      maxLength={2000}
                      rows={4}
                      value={disputeDescription}
                      onChange={(e) => setDisputeDescription(e.target.value)}
                      placeholder="Explain the discrepancy and any supporting transaction details..."
                      style={{ padding: '8px 10px', borderRadius: 6, border: '1px solid #ccc' }}
                    />
                  </label>

                  <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
                    <button className="delivery-primary" disabled={disputeDescription.trim().length < 5 || busy} style={{ flex: 1 }}>
                      {busy ? 'Submitting…' : 'Submit dispute'}
                    </button>
                    <button type="button" className="delivery-secondary" onClick={() => setDisputeModalTarget(null)}>
                      Cancel
                    </button>
                  </div>
                </form>
              </section>
            </div>
          )}
          </div>
          {registrationSetup && tab !== 'profile' && (
            <div className="delivery-feature-lock" role="status" aria-label="Feature locked until profile approval">
              <span className="delivery-feature-lock-icon" aria-hidden="true">🔒</span>
              <strong>Feature locked</strong>
              <p>Complete your profile and wait for verification to unlock delivery features.</p>
              <button className="delivery-primary" onClick={() => navigateTo('profile')}>Go to profile</button>
              <span className="delivery-feature-watermark" aria-hidden="true">🔒</span>
            </div>
          )}
        </div>
        <nav className="delivery-bottom-nav">
          {sidebarTabs.map((item) => (
            <button key={item} className={tab === item ? 'active' : ''} onClick={() => navigateTo(item)}>
              <span>{({ home: '⌂', deliveries: '▣', history: '◷', earnings: '₹', support: '?', profile: '●' })[item]}</span>
              {({ home: 'Home', deliveries: 'Deliveries', history: 'History', earnings: 'Earn', support: 'Help', profile: 'Profile' })[item]}
              {registrationSetup && item !== 'profile' && <span className="delivery-nav-lock" aria-label="Locked">🔒</span>}
            </button>
          ))}
        </nav>
      </main>
    </div>
  );
}

function Empty({ title, copy, onRetry }: { title: string; copy: string; onRetry: () => void }) {
  return (
    <div className="delivery-empty">
      <span>✓</span>
      <b>{title}</b>
      <p>{copy}</p>
      <button className="delivery-secondary" onClick={onRetry}>Refresh</button>
    </div>
  );
}

function OrderDetails({ order }: { order: Order }) {
  const pickup = order.pharmacyAssignments?.[0]?.pharmacy;
  const pickupAddress = [pickup?.name, pickup?.addressLine1, pickup?.area, pickup?.city, pickup?.state, pickup?.postalCode].filter(Boolean).join(', ');
  const dropoffAddress = [order.address?.line1, order.address?.area, order.address?.city].filter(Boolean).join(', ');

  return (
    <>
      {order.requiresTemperatureControl && (
        <div className="coldchain-badge">
          ❄ Temperature-Controlled Delivery
        </div>
      )}
      {order.handlingInstructions && (
        <div className="handling-banner">
          <strong>Handling Instructions:</strong> {order.handlingInstructions}
        </div>
      )}
      {order.handoverTemperature !== null && order.handoverTemperature !== undefined && (
        <div style={{ fontSize: 11, color: '#0277bd', margin: '4px 0' }}>
          Handover recorded temp: <b>{order.handoverTemperature}°C</b>
        </div>
      )}

      <div className="delivery-route-step">
        <span>1</span>
        <div>
          <small>PICKUP</small>
          <b>{pickupAddress || 'Pickup details unavailable'}</b>
        </div>
        <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(pickupAddress)}`} target="_blank" rel="noreferrer">
          Navigate ↗
        </a>
      </div>
      <div className="delivery-route-step">
        <span>2</span>
        <div>
          <small>DROP-OFF</small>
          <b>{order.customer?.name || 'Customer'}</b>
          <p>{dropoffAddress || 'Delivery address unavailable'}</p>
          {order.customer?.phone && <a href={`tel:${order.customer.phone}`}>Call customer</a>}
        </div>
        <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(dropoffAddress)}`} target="_blank" rel="noreferrer">
          Navigate ↗
        </a>
      </div>
      <p className="delivery-detail-foot">
        Order reference · {order.publicId}<br />
        Assigned {new Date(order.deliveryAssignments?.[0]?.assignedAt || order.createdAt).toLocaleString()}
      </p>
    </>
  );
}

function OrderCard({
  order,
  busy,
  tracking,
  onOpen,
  onStatus,
  onTrack,
  onDecision,
  history = false,
}: {
  order: Order;
  busy: boolean;
  tracking: boolean;
  onOpen: () => void;
  onStatus: (order: Order, status: 'IN_DELIVERY' | 'DELIVERED' | 'FAILED_DELIVERY') => void;
  onTrack: (order: Order) => void;
  onDecision: (order: Order, decision: 'accept' | 'reject') => void;
  history?: boolean;
}) {
  const pickup = order.pharmacyAssignments?.[0]?.pharmacy;
  const pickupAddress = [pickup?.name, pickup?.addressLine1, pickup?.area, pickup?.city, pickup?.state, pickup?.postalCode].filter(Boolean).join(', ');
  const dropoffAddress = [order.address?.line1, order.address?.area, order.address?.city].filter(Boolean).join(', ');
  const assignmentStatus = order.deliveryAssignments?.[0]?.status || 'ASSIGNED';

  return (
    <article className="delivery-order-card">
      <div className="delivery-order-top">
        <div>
          <span className="delivery-eyebrow">ORDER REFERENCE</span>
          <h3>{order.publicId}</h3>
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          {order.requiresTemperatureControl && <span className="coldchain-badge">❄ Cold</span>}
          <span className={`delivery-status status-${order.status.toLowerCase()}`}>{statusLabel(order.status)}</span>
        </div>
      </div>

      {order.handlingInstructions && (
        <div className="handling-banner" style={{ margin: '4px 0', padding: '6px 10px', fontSize: 10 }}>
          <strong>Special Handling:</strong> {order.handlingInstructions}
        </div>
      )}

      <p className="delivery-order-time">
        Assigned {new Date(order.deliveryAssignments?.[0]?.assignedAt || order.createdAt).toLocaleString()}
      </p>
      <div className="delivery-route-summary">
        <div>
          <span>PICKUP</span>
          <b>{pickupAddress || 'Details unavailable'}</b>
        </div>
        <i>→</i>
        <div>
          <span>DROP-OFF</span>
          <b>{dropoffAddress || 'Address unavailable'}</b>
        </div>
      </div>
      <div className="delivery-card-actions">
        <button className="delivery-secondary" onClick={onOpen}>
          {history ? 'View summary' : 'View details'}
        </button>
        {!history && order.status === 'READY' && assignmentStatus === 'ASSIGNED' && (
          <>
            <button className="delivery-primary" disabled={busy} onClick={() => onDecision(order, 'accept')}>
              Accept delivery
            </button>
            <button className="delivery-secondary" disabled={busy} onClick={() => onDecision(order, 'reject')}>
              Decline
            </button>
          </>
        )}
        {!history && order.status === 'READY' && ['ACCEPTED', 'ARRIVED_AT_PHARMACY'].includes(assignmentStatus) && (
          <button className="delivery-primary" disabled={busy} onClick={() => onStatus(order, 'IN_DELIVERY')}>
            {assignmentStatus === 'ACCEPTED' ? 'Confirm arrival at pharmacy' : 'Inspect & confirm handover'}
          </button>
        )}
        {!history && order.status === 'IN_DELIVERY' && (
          <>
            <button className="delivery-secondary" onClick={() => onTrack(order)}>
              {tracking ? 'Location sharing active' : 'Share location'}
            </button>
            <button className="delivery-primary" disabled={busy} onClick={() => onStatus(order, 'DELIVERED')}>
              Confirm delivery
            </button>
          </>
        )}
      </div>
    </article>
  );
}
