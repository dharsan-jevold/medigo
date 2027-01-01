import { requestErrorMessage, requestFetch } from "../../../shared-assets/request-state";
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import '../portals.css';
import '../earnings.css';
import '../../../shared-assets/medigo-card-background.css';
import { InlineIcon } from '../components/InlineIcon';
import { GoogleSignIn } from '../components/GoogleSignIn';
import CodeSlots from '../components/CodeSlots';

type Session = { accessToken: string; user: { id: string; email: string; role: string; homeNurse?: { id: string; name: string; phone: string }; registrationRequired?: boolean; registration?: { name: string; phone: string } } };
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
  deliveryAssignments?: Array<{ assignedAt: string; status: string; active?: boolean; packageIntegrityConfirmed?: boolean; handoverTemperature?: number | null }>;
  deliveryAttempts?: Array<{ outcome: string; reason?: string | null; notes?: string | null; createdAt: string }>;
  handlingInstructions?: string | null;
  requiresTemperatureControl?: boolean;
  packageIntegrityConfirmed?: boolean;
  handoverTemperature?: number | null;
  deliveryCharge?: number | null;
  deliveryFee?: number | null;
  deliveryDistanceKm?: number | null;
  paymentMethod?: string | null;
  finalTotal?: string | number | null;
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
  registrationStatus?: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewedAt?: string | null;
};
type DeliveryNotification = { id: string; type: string; title: string; message: string; readAt?: string | null; resourceType?: string | null; resourceId?: string | null; createdAt: string };
type Tab = 'home' | 'deliveries' | 'history' | 'earnings' | 'support' | 'notifications' | 'profile';
type DeliveryFilter = 'ALL' | 'READY' | 'IN_PROGRESS' | 'COMPLETED';
type SupportAttachment = { id: string; fileName: string; mimeType: string; size: number; createdAt?: string };
type SupportTicket = { id: string; category: string; message: string; status: string; response?: string | null; createdAt: string; resourceId?: string | null; attachments?: SupportAttachment[] };
type PayoutRecord = { id: string; payoutReference: string; amount: number; currency: string; status: string; method?: string | null; settlementReference?: string | null; paidAt?: string | null; createdAt: string };
type DisputeRecord = { id: string; reason: string; description: string; status: string; resolutionNotes?: string | null; earningId?: string | null; payoutId?: string | null; createdAt: string; resolvedAt?: string | null };
type EarningsRecord = {
  id: string;
  orderId?: string;
  orderReference: string;
  amount: number;
  currency: string;
  status: string;
  note?: string | null;
  payoutId?: string | null;
  payoutReference?: string | null;
  payoutStatus?: string | null;
  settlementReference?: string | null;
  createdAt: string;
  settledAt?: string | null;
  orderDetails?: { pickupPharmacy?: string | null; deliveryCharge?: number | null };
};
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
type EarningsDateRange = 'THIS_MONTH' | 'LAST_30_DAYS' | 'ALL_AVAILABLE';
type EarningsFilter = 'ALL' | 'PENDING' | 'SETTLED' | 'DISPUTED';
type EarningsChartDays = 7 | 30;
type DisputeReason = 'INCORRECT_AMOUNT' | 'MISSING_PAYOUT' | 'DELAYED_SETTLEMENT' | 'OTHER' | 'MISSING_BONUS' | 'INCORRECT_DISTANCE';

const apiUrl = import.meta.env.VITE_API_URL || '/api';
const deliveryBasePath = import.meta.env.BASE_URL;
const tabs: Tab[] = ['home', 'deliveries', 'history', 'earnings', 'support', 'notifications', 'profile'];
type SidebarTab = 'home' | 'deliveries' | 'history' | 'earnings' | 'support' | 'profile';
const sidebarTabs: SidebarTab[] = ['home', 'deliveries', 'history', 'earnings', 'support', 'profile'];
const sidebarLabels: Record<SidebarTab, string> = {
  home: 'Home', deliveries: 'Deliveries', history: 'History', earnings: 'Earnings', support: 'Help & support', profile: 'Profile',
};
const sidebarIcons: Record<SidebarTab, 'home' | 'package' | 'clock' | 'rupee' | 'headset' | 'user'> = {
  home: 'home', deliveries: 'package', history: 'clock', earnings: 'rupee', support: 'headset', profile: 'user',
};
const mascotLogo = new URL('../assets/medigo-logo.png', import.meta.url).href;
const tokenKey = 'medigo-delivery-web-token';
const portalRoleKey = 'medigo-delivery-web-role';
const registrationSetupKey = 'medigo-delivery-registration-setup';
const text = (value: unknown, fallback = '—') => typeof value === 'string' && value.trim() ? value : fallback;
const statusLabel = (status: unknown) => {
  const s = text(status, 'Unknown').toUpperCase();
  if (s === 'DELIVERED') return 'Delivery completed';
  if (s === 'READY_FOR_PICKUP' || s === 'WAITING_FOR_DELIVERY_PARTNER' || s === 'READY') return 'Ready for pickup';
  if (s === 'DELIVERY_ACCEPTED') return 'Accepted for pickup';
  if (s === 'PICKED_UP') return 'Picked up';
  if (s === 'OUT_FOR_DELIVERY' || s === 'IN_DELIVERY') return 'Out for delivery';
  return text(status, 'Unknown').replaceAll('_', ' ').toLowerCase().replace(/^./, (letter) => letter.toUpperCase());
};
const dateTime = (value: unknown) => {
  const date = typeof value === 'string' || typeof value === 'number' ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleString() : 'Date unavailable';
};
const formatMoney = (currency: string, amount: number) => `${currency} ${Number(amount || 0).toFixed(2)}`;
const earningsStatusLabel = (status: string) => {
  if (status === 'PENDING_MANUAL_SETTLEMENT') return 'Pending manual settlement';
  if (status === 'PROCESSING') return 'In processing';
  if (status === 'SETTLED') return 'Settled';
  if (status === 'DISPUTED') return 'Dispute under review';
  return status.replaceAll('_', ' ').toLowerCase().replace(/^./, (letter) => letter.toUpperCase());
};
const list = <T,>(value: unknown): T[] => Array.isArray(value) ? value as T[] : [];
const terminalStatuses = ['DELIVERED', 'FAILED_DELIVERY', 'CANCELLED'];
const initials = (name?: string) => (name?.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'D');

function downloadEarningsCsv(records: EarningsRecord[]) {
  const rows = [
    ['Order reference', 'Credit amount', 'Currency', 'Status', 'Payout batch', 'Credited date', 'Settled date', 'Ledger ID'],
    ...records.map((record) => [
      record.orderReference,
      record.amount.toFixed(2),
      record.currency,
      earningsStatusLabel(record.status),
      record.payoutReference || 'Pending settlement batch',
      new Date(record.createdAt).toISOString(),
      record.settledAt ? new Date(record.settledAt).toISOString() : '',
      record.id,
    ]),
  ];
  const csv = `\uFEFF${rows.map((row) => row.map((value) => {
    const cell = String(value ?? '').replace(/^[=+\-@]/, (prefix) => `'${prefix}`);
    return `"${cell.replace(/"/g, '""')}"`;
  }).join(',')).join('\r\n')}`;
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `ziviplus-earnings-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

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
  const response = await requestFetch(`${apiUrl}${path}`, { ...options, headers });
  const body = await response.json().catch(() => ({}));
  if (response.status === 401 && token && localStorage.getItem(tokenKey) === token && !path.startsWith('/auth/')) {
    localStorage.removeItem(tokenKey);
    window.dispatchEvent(new CustomEvent('medigo:session-expired'));
    throw new Error('Your session has expired. Please sign in again.');
  }
  if (response.status === 429) {
    throw new Error(path === '/auth/login'
      ? 'Too many sign-in attempts. Please wait a minute before trying again.'
      : 'Too many requests. Please wait before trying again.');
  }
  if (!response.ok) throw new Error(requestErrorMessage(response.status, body.message));
  return body as T;
}

export default function DeliveryPortal() {
  const [splashVisible, setSplashVisible] = useState(true);
  const [token, setToken] = useState(() => localStorage.getItem(tokenKey) || '');
  const [portalRole, setPortalRole] = useState<'DELIVERY' | 'HOME_NURSE'>(() => localStorage.getItem(portalRoleKey) === 'HOME_NURSE' ? 'HOME_NURSE' : 'DELIVERY');
  const [registrationSetup, setRegistrationSetup] = useState(() => localStorage.getItem(registrationSetupKey) === 'true');
  const [darkMode, setDarkMode] = useState(() => {
    try {
      const savedTheme = localStorage.getItem('medigo-delivery-theme');
      if (savedTheme === 'dark') return true;
      if (savedTheme === 'light') return false;
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return false;
    }
  });
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const applyDeviceTheme = () => {
      const savedTheme = localStorage.getItem('medigo-delivery-theme');
      if (savedTheme === 'dark' || savedTheme === 'light') {
        setDarkMode(savedTheme === 'dark');
      } else {
        setDarkMode(media.matches);
      }
    };
    applyDeviceTheme();
    media.addEventListener('change', applyDeviceTheme);
    return () => media.removeEventListener('change', applyDeviceTheme);
  }, []);
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);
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
  const [registrationOtpStatus, setRegistrationOtpStatus] = useState<'idle' | 'error' | 'success'>('idle');
  const [deliveryOtpStatus, setDeliveryOtpStatus] = useState<'idle' | 'error' | 'success'>('idle');
  const [registrationEmailSent, setRegistrationEmailSent] = useState('');
  const [emailVerificationToken, setEmailVerificationToken] = useState('');
  const [profileDraft, setProfileDraft] = useState({
    name: '', phone: '', addressLine1: '', area: '', city: '', state: '', postalCode: '', vehicleType: 'E_BIKE' as VehicleType,
  });
  const [profilePhotoPreview, setProfilePhotoPreview] = useState('');
  const [selectedProfilePhoto, setSelectedProfilePhoto] = useState<File | null>(null);
  const [photoToCrop, setPhotoToCrop] = useState<File | null>(null);
  const profilePhotoInput = useRef<HTMLInputElement>(null);
  const localPhotoPreview = useRef('');
  const savedPhotoPreview = useRef('');
  const lastRegistrationStatus = useRef<{ token: string; status: string } | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [notifications, setNotifications] = useState<DeliveryNotification[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [notificationError, setNotificationError] = useState('');
  const [clearingNotifications, setClearingNotifications] = useState(false);
  const [notificationMenuOpen, setNotificationMenuOpen] = useState(false);
  const notificationMenuRef = useRef<HTMLDivElement>(null);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [supportSearch, setSupportSearch] = useState('');
  const [supportStatusFilter, setSupportStatusFilter] = useState<'ALL' | 'OPEN' | 'IN_PROGRESS' | 'RESOLVED'>('ALL');
  const [supportPage, setSupportPage] = useState(1);
  const [expandedSupportTicketId, setExpandedSupportTicketId] = useState<string | null>(null);
  const [supportCategory, setSupportCategory] = useState('');
  const [supportOrderId, setSupportOrderId] = useState('');
  const [supportMessage, setSupportMessage] = useState('');
  const [supportFiles, setSupportFiles] = useState<File[]>([]);
  const [supportFilesDragging, setSupportFilesDragging] = useState(false);
  const supportFileInput = useRef<HTMLInputElement>(null);
  const [earningsStatus, setEarningsStatus] = useState<EarningsStatus | null>(null);
  const [earningsLoading, setEarningsLoading] = useState(false);
  const [earningsError, setEarningsError] = useState('');
  const [earningsDateRange, setEarningsDateRange] = useState<EarningsDateRange>('THIS_MONTH');
  const [earningsFilter, setEarningsFilter] = useState<EarningsFilter>('ALL');
  const [earningsSearch, setEarningsSearch] = useState('');
  const [earningsChartDays, setEarningsChartDays] = useState<EarningsChartDays>(7);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [trackingOrderId, setTrackingOrderId] = useState('');
  const watchId = useRef<number | undefined>(undefined);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [tab, setTab] = useState<Tab>(() => tabFromPath(window.location.pathname));
  const [filter, setFilter] = useState<'ALL' | 'READY' | 'IN_DELIVERY' | 'HISTORY'>('ALL');
  const [deliveryFilter, setDeliveryFilter] = useState<DeliveryFilter>('ALL');
  const [historyQuery, setHistoryQuery] = useState('');
  const [historyDate, setHistoryDate] = useState('');
  const [historyStatus, setHistoryStatus] = useState('ALL');
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [online, setOnline] = useState(navigator.onLine);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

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
      savedPhotoPreview.current = '';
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
      if (current) {
        savedPhotoPreview.current = photoUrl;
        if (!localPhotoPreview.current) setProfilePhotoPreview(photoUrl);
      }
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
  const [disputeReason, setDisputeReason] = useState<DisputeReason>('INCORRECT_AMOUNT');
  const [selectedEarningRecord, setSelectedEarningRecord] = useState<EarningsRecord | null>(null);
  const [selectedPayoutRecord, setSelectedPayoutRecord] = useState<PayoutRecord | null>(null);
  const [selectedDisputeRecord, setSelectedDisputeRecord] = useState<DisputeRecord | null>(null);

  // Complete Delivery (OTP verification) Modal state
  const [completeDeliveryOrder, setCompleteDeliveryOrder] = useState<Order | null>(null);
  const [deliveryOtpInput, setDeliveryOtpInput] = useState('');
  const [completionError, setCompletionError] = useState('');
  const [resendOtpSuccess, setResendOtpSuccess] = useState('');
  const [refreshingOtp, setRefreshingOtp] = useState(false);

  // Delivery Issue Modal state
  const [issueOrder, setIssueOrder] = useState<Order | null>(null);
  const [issueReason, setIssueReason] = useState('CUSTOMER_UNAVAILABLE');
  const [issueNote, setIssueNote] = useState('');
  const [issueError, setIssueError] = useState('');

  // Return Damaged Package Modal state
  const [returnOrder, setReturnOrder] = useState<Order | null>(null);
  const [disputeDescription, setDisputeDescription] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => setSplashVisible(false), 1850);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const handleExpired = () => {
      localStorage.removeItem(tokenKey);
      localStorage.removeItem(portalRoleKey);
      localStorage.removeItem(registrationSetupKey);
      setToken('');
      setPortalRole('DELIVERY');
      setRegistrationSetup(false);
      setError('Your session has expired. Please sign in again.');
    };
    window.addEventListener('medigo:session-expired', handleExpired);
    return () => window.removeEventListener('medigo:session-expired', handleExpired);
  }, []);

  useEffect(() => {
    if (token && portalRole === 'DELIVERY') {
      if (!registrationSetup) {
        void load();
        void loadNotifications();
      }
      void request<Profile>('/delivery/profile', token).then(setProfile).catch((cause) => setError(cause.message));
    }
  }, [token, registrationSetup, portalRole]);

  useEffect(() => {
    const status = profile?.registrationStatus;
    if (!registrationSetup || !status) return;
    const previous = lastRegistrationStatus.current;
    if (previous?.token === token && previous.status === 'PENDING' && status !== 'PENDING') {
      const message = status === 'APPROVED'
        ? 'Your delivery partner verification has been approved. Sign in again to access delivery features.'
        : 'Your delivery partner application was declined. Please contact ZIVIPLUS support for assistance.';
      setNotice(message);
    }
    lastRegistrationStatus.current = { token, status };
  }, [profile?.registrationStatus, registrationSetup, token]);

  useEffect(() => {
    if (!token || portalRole !== 'DELIVERY' || !registrationSetup) return;
    const timer = window.setInterval(() => {
      void request<Profile>('/delivery/profile', token)
        .then(setProfile)
        .catch((cause) => setError(cause instanceof Error ? cause.message : 'Could not refresh application status'));
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [token, registrationSetup, portalRole]);

  useEffect(() => {
    if (!notificationMenuOpen) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (event.target instanceof Node && !notificationMenuRef.current?.contains(event.target)) {
        setNotificationMenuOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setNotificationMenuOpen(false);
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [notificationMenuOpen]);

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
    if (!token || portalRole !== 'DELIVERY' || registrationSetup) return;
    void loadNotifications();
    const timer = window.setInterval(() => void loadNotifications(), 10_000);
    return () => window.clearInterval(timer);
  }, [token, registrationSetup, portalRole]);

  useEffect(() => {
    if (!token || portalRole !== 'DELIVERY' || registrationSetup || !['home', 'deliveries'].includes(tab)) return;
    const timer = window.setInterval(() => void load(), 5_000);
    return () => window.clearInterval(timer);
  }, [token, tab, registrationSetup, portalRole]);

  useEffect(() => {
    if (token && portalRole === 'DELIVERY' && !registrationSetup && tab === 'support') void loadSupportTickets();
  }, [token, tab, registrationSetup, portalRole]);

  const loadEarnings = async () => {
    if (!token) return;
    setEarningsLoading(true);
    setEarningsError('');
    try {
      const data = await request<EarningsStatus>('/delivery/earnings', token);
      setEarningsStatus(data);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Could not load earnings status';
      setEarningsError(message);
      setError(message);
    } finally {
      setEarningsLoading(false);
    }
  };

  useEffect(() => {
    if (!token || portalRole !== 'DELIVERY' || registrationSetup || !['home', 'earnings', 'history'].includes(tab)) return;
    void loadEarnings();
  }, [token, tab, registrationSetup, portalRole]);

  useEffect(() => {
    const restoreTabFromPath = () => {
      const { pathname } = window.location;
      if (portalRole === 'HOME_NURSE') {
        window.history.replaceState(null, '', `${deliveryBasePath}nursing`);
        setTab('home');
      } else if (!isDeliveryPath(pathname)) {
        window.history.replaceState(null, '', `${deliveryBasePath}home`);
        setTab('home');
      } else {
        setTab(tabFromPath(pathname));
      }
      setSelectedOrderId('');
    };

    window.addEventListener('popstate', restoreTabFromPath);
    if (token && portalRole === 'DELIVERY' && !registrationSetup && window.location.pathname === deliveryBasePath) {
      window.history.replaceState(null, '', `${deliveryBasePath}home`);
      setTab('home');
    }
    return () => window.removeEventListener('popstate', restoreTabFromPath);
  }, [token, registrationSetup, portalRole]);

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
      const payload = await request<{ data?: unknown }>('/orders?limit=100', token);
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
      setNotificationError('');
    } catch (cause) {
      setNotificationError(cause instanceof Error ? cause.message : 'Could not load notifications');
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

  function addSupportFiles(files: FileList | null) {
    if (!files?.length) return;
    const selected = Array.from(files);
    if (supportFileInput.current) supportFileInput.current.value = '';
    if (supportFiles.length + selected.length > 3) {
      setError('Attach up to 3 files per request.');
      return;
    }
    const allowedTypes = new Set(['application/pdf', 'image/jpeg', 'image/png']);
    const invalidFile = selected.find((file) => !allowedTypes.has(file.type) || file.size > 5 * 1024 * 1024 || file.size === 0);
    if (invalidFile) {
      setError(`${invalidFile.name} must be a non-empty PDF, JPG, or PNG file no larger than 5 MB.`);
      return;
    }
    setError('');
    setSupportFiles((current) => [...current, ...selected]);
  }

  async function submitSupportTicket(event: FormEvent) {
    event.preventDefault();
    if (!token || !supportCategory || supportMessage.trim().length < 5 || busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const form = new FormData();
      form.append('category', supportCategory);
      form.append('message', supportMessage.trim());
      if (supportOrderId) form.append('orderId', supportOrderId);
      supportFiles.forEach((file) => form.append('attachments', file));
      await request('/delivery/support', token, {
        method: 'POST',
        body: form,
      });
      setSupportMessage('');
      setSupportOrderId('');
      setSupportCategory('');
      setSupportFiles([]);
      setNotice('Support request saved. You can track its status below.');
      await loadSupportTickets();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save support ticket');
    } finally {
      setBusy(false);
    }
  }

  async function downloadSupportAttachment(ticketId: string, attachment: SupportAttachment) {
    if (!token) return;
    try {
      const response = await fetch(
        `${apiUrl}/delivery/support/${encodeURIComponent(ticketId)}/attachments/${encodeURIComponent(attachment.id)}`,
        { headers: { authorization: `Bearer ${token}` } },
      );
      if (response.status === 401) {
        localStorage.removeItem(tokenKey);
        window.dispatchEvent(new CustomEvent('medigo:session-expired'));
        throw new Error('Your session has expired. Please sign in again.');
      }
      if (!response.ok) throw new Error('Could not download this support attachment.');
      const blobUrl = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = attachment.fileName;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not download this support attachment.');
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
      setRegistrationOtp('');
      setRegistrationOtpStatus('idle');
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
      setRegistrationOtpStatus('success');
      setNotice('Email verified. Create your account, then complete your delivery details after signing in.');
    } catch (cause) {
      setRegistrationOtpStatus('error');
      setError(cause instanceof Error ? cause.message : 'Could not verify the code.');
    } finally {
      setBusy(false);
    }
  }

  function completeSignIn(session: Session) {
    if (session.user.role !== 'DELIVERY') throw new Error('This account is not registered as a delivery partner.');
    localStorage.setItem(tokenKey, session.accessToken);
    localStorage.setItem(portalRoleKey, 'DELIVERY');
    setPortalRole('DELIVERY');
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
  }

  async function signInWithGoogle(idToken: string) {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const session = await request<Session>('/auth/google/delivery', '', {
        method: 'POST',
        body: JSON.stringify({ idToken }),
      });
      completeSignIn(session);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Google Sign-In failed.');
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
      completeSignIn(session);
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
          phone: phone.trim(),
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
      localStorage.removeItem(portalRoleKey);
      localStorage.removeItem(registrationSetupKey);
      setToken('');
      setPortalRole('DELIVERY');
      setRegistrationSetup(false);
      setPassword('');
      setTab('home');
      setSelectedOrderId('');
      setHandoverOrder(null);
    }
  }

  async function setAvailability(available: boolean) {
    if (!token || busy) return;
    if (!available && profile?.available && hasOngoingDelivery) {
      setError('Complete your active delivery before going offline.');
      return;
    }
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
      if (updated.available) void load();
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
    setPhotoToCrop(file);
    setError('');
    setNotice('');
  }

  function applyProfilePhotoCrop(file: File) {
    if (localPhotoPreview.current) URL.revokeObjectURL(localPhotoPreview.current);
    localPhotoPreview.current = URL.createObjectURL(file);
    setSelectedProfilePhoto(file);
    setProfilePhotoPreview(localPhotoPreview.current);
    setPhotoToCrop(null);
  }

  function cancelProfilePhotoChange() {
    setSelectedProfilePhoto(null);
    setProfilePhotoPreview(savedPhotoPreview.current);
    if (localPhotoPreview.current) URL.revokeObjectURL(localPhotoPreview.current);
    localPhotoPreview.current = '';
    if (profilePhotoInput.current) profilePhotoInput.current.value = '';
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
      savedPhotoPreview.current = '';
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
      const primaryAssignment =
        order.deliveryAssignments?.find((a) => a.active !== false && a.status !== 'EXPIRED' && a.status !== 'REJECTED') ||
        order.deliveryAssignments?.find((a) => a.status !== 'EXPIRED');
      const assignmentStatus = primaryAssignment?.status;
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
    if (status === 'DELIVERED') {
      setCompleteDeliveryOrder(order);
      setDeliveryOtpInput('');
      setDeliveryOtpStatus('idle');
      setCompletionError('');
      setResendOtpSuccess('');
      return;
    }
    if (status === 'FAILED_DELIVERY') {
      setIssueOrder(order);
      setIssueReason('CUSTOMER_UNAVAILABLE');
      setIssueNote('');
      setIssueError('');
      return;
    }
  }

  async function resendCustomerDeliveryCode(orderId: string) {
    setRefreshingOtp(true);
    setCompletionError('');
    setResendOtpSuccess('');
    try {
      await request<{ sent?: boolean; delivered?: boolean }>(`/delivery/orders/${orderId}/delivery-code`, token, {
        method: 'POST',
        body: '{}',
      });
      setResendOtpSuccess('A fresh delivery verification code was sent to the customer.');
    } catch (cause) {
      setCompletionError(cause instanceof Error ? cause.message : 'Could not resend verification code');
    } finally {
      setRefreshingOtp(false);
    }
  }

  async function submitCompleteDelivery(event: FormEvent) {
    event.preventDefault();
    if (!completeDeliveryOrder || busy) return;
    const order = completeDeliveryOrder;
    const code = deliveryOtpInput.trim();
    if (!/^\d{6}$/.test(code)) {
      setDeliveryOtpStatus('error');
      setCompletionError('Please enter a valid 6-digit numeric verification code.');
      return;
    }
    setBusy(true);
    setCompletionError('');
    try {
      await request(`/orders/${order.id}/status`, token, {
        method: 'POST',
        body: JSON.stringify({ status: 'DELIVERED', verificationCode: code, note: 'Customer handoff code verified' }),
      });
      setDeliveryOtpStatus('success');
      if (trackingOrderId === order.id) stopTracking();
      setCompleteDeliveryOrder(null);
      setNotice(`Order ${order.publicId} delivered successfully!`);
      await load();
    } catch (cause) {
      setDeliveryOtpStatus('error');
      setCompletionError(cause instanceof Error ? cause.message : 'Could not complete delivery. Please check the code.');
    } finally {
      setBusy(false);
    }
  }

  async function submitDeliveryIssue(event: FormEvent) {
    event.preventDefault();
    if (!issueOrder || busy) return;
    const order = issueOrder;
    setBusy(true);
    setIssueError('');
    try {
      await request(`/orders/${order.id}/status`, token, {
        method: 'POST',
        body: JSON.stringify({ status: 'FAILED_DELIVERY', failureReason: issueReason, note: issueNote.trim() || undefined }),
      });
      if (trackingOrderId === order.id) stopTracking();
      setIssueOrder(null);
      setNotice(`Delivery issue recorded for ${order.publicId}.`);
      await load();
    } catch (cause) {
      setIssueError(cause instanceof Error ? cause.message : 'Could not report delivery issue');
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
      setNotice(decision === 'accept' ? `Order ${order.publicId} accepted! Proceed to the assigned pharmacy for pickup.` : `${order.publicId} declined.`);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : `Could not ${decision} this assignment`);
    } finally {
      setBusy(false);
    }
  }

  async function startOutForDelivery(order: Order) {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await request(`/delivery/orders/${order.id}/out-for-delivery`, token, { method: 'POST', body: '{}' });
      setNotice(`Order ${order.publicId} is now out for delivery.`);
      startTracking(order);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not start out for delivery');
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

  function returnDamagedPackage(order: Order) {
    setReturnOrder(order);
  }

  async function confirmReturnDamagedPackage(order: Order) {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await request(`/delivery/orders/${order.id}/return`, token, { method: 'POST', body: '{}' });
      setReturnOrder(null);
      setNotice('Package return recorded. Pharmacy review is required before any further dispatch.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not record the package return');
      setReturnOrder(null);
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
    setNotice('');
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
      setNotificationError('');
    } catch (cause) {
      setNotificationError(cause instanceof Error ? cause.message : 'Could not update this notification');
    }
  }

  async function clearNotification(item: DeliveryNotification) {
    if (!token || clearingNotifications) return;
    setClearingNotifications(true);
    setNotificationError('');
    try {
      await request(`/delivery/notifications/${item.id}`, token, { method: 'DELETE' });
      setNotifications((current) => current.filter((entry) => entry.id !== item.id));
      if (!item.readAt) setUnreadNotifications((count) => Math.max(0, count - 1));
    } catch (cause) {
      setNotificationError(cause instanceof Error ? cause.message : 'Could not clear this notification');
    } finally {
      setClearingNotifications(false);
    }
  }

  async function clearAllNotifications() {
    if (!token || notifications.length === 0 || clearingNotifications) return;
    setClearingNotifications(true);
    setNotificationError('');
    try {
      await request<{ deleted: number }>('/delivery/notifications', token, { method: 'DELETE' });
      setNotifications([]);
      setUnreadNotifications(0);
      setNotice('All notifications cleared.');
    } catch (cause) {
      setNotificationError(cause instanceof Error ? cause.message : 'Could not clear notifications');
    } finally {
      setClearingNotifications(false);
    }
  }

  function toggleTheme() {
    setDarkMode((dark) => {
      const next = !dark;
      localStorage.setItem('medigo-delivery-theme', next ? 'dark' : 'light');
      return next;
    });
  }

  function navigateTo(nextTab: Tab) {
    setTab(nextTab);
    setSelectedOrderId('');
    setHandoverOrder(null);
    setDisputeModalTarget(null);
    setSelectedEarningRecord(null);
    setSelectedPayoutRecord(null);
    setSelectedDisputeRecord(null);
    window.history.pushState(null, '', `${deliveryBasePath}${nextTab}`);
  }

  const filteredEarningsRecords = useMemo(() => {
    const records = earningsStatus?.records || [];
    const now = new Date();
    const rangeStart = earningsDateRange === 'THIS_MONTH'
      ? new Date(now.getFullYear(), now.getMonth(), 1)
      : earningsDateRange === 'LAST_30_DAYS'
        ? new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29)
        : null;
    const query = earningsSearch.trim().toLowerCase();
    return records.filter((record) => {
      const createdAt = new Date(record.createdAt);
      if (rangeStart && (Number.isNaN(createdAt.getTime()) || createdAt < rangeStart)) return false;
      if (earningsFilter === 'PENDING' && !['PENDING_MANUAL_SETTLEMENT', 'PENDING', 'PROCESSING'].includes(record.status)) return false;
      if (earningsFilter === 'SETTLED' && record.status !== 'SETTLED') return false;
      if (earningsFilter === 'DISPUTED' && record.status !== 'DISPUTED') return false;
      if (query && !`${record.orderReference} ${record.payoutReference || ''} ${record.status}`.toLowerCase().includes(query)) return false;
      return true;
    });
  }, [earningsStatus?.records, earningsDateRange, earningsFilter, earningsSearch]);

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
    .every((field) => !registrationErrors[field as keyof typeof registrationErrors]) && (!!profile?.phone || !registrationErrors.phone);
  const selectedOrder = useMemo(() => orders.find((order) => order.id === selectedOrderId) || null, [orders, selectedOrderId]);
  const selectedAssignment = selectedOrder
    ? (selectedOrder.deliveryAssignments?.find((a) => a.active !== false && a.status !== 'EXPIRED' && a.status !== 'REJECTED') ||
      selectedOrder.deliveryAssignments?.find((a) => a.status !== 'EXPIRED'))
    : undefined;
  const availableOrders = useMemo(() => orders.filter((order) => {
    const isOpenDelivery = ['READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'READY'].includes(order.status);
    const assignments = order.deliveryAssignments || [];
    const hasMyAcceptance = assignments.some((a) => ['ACCEPTED', 'ARRIVED_AT_PHARMACY', 'PICKED_UP'].includes(a.status));
    if (hasMyAcceptance) return false;
    const hasDirectOffer = assignments.some((a) => a.status === 'ASSIGNED' && a.active !== false);
    const isIgnored = !hasDirectOffer && assignments.some((a) => a.status === 'REJECTED');
    if (isIgnored) return false;
    const liveAssignments = assignments.filter((a) => a.status !== 'EXPIRED' && a.status !== 'TAKEN' && a.active !== false);
    const isUnassignedOpen = !liveAssignments.length || liveAssignments.every((a) => a.status === 'ASSIGNED');
    return isOpenDelivery && (hasDirectOffer || isUnassignedOpen);
  }), [orders]);

  const assignedOrders = useMemo(() => orders.filter((order) => {
    const assignments = order.deliveryAssignments || [];
    const hasMyAssignment = assignments.some((a) => ['ACCEPTED', 'ARRIVED_AT_PHARMACY', 'PICKED_UP'].includes(a.status));
    const isDeliveryStage = ['DELIVERY_ACCEPTED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'IN_DELIVERY', 'DELIVERED', 'FAILED_DELIVERY'].includes(order.status);
    const hasDirectOffer = assignments.some((a) => a.status === 'ASSIGNED' && a.active !== false);
    const isMyIgnored = !hasDirectOffer && !hasMyAssignment && assignments.some((a) => a.status === 'REJECTED');
    return hasMyAssignment || (isDeliveryStage && !isMyIgnored) || isMyIgnored;
  }), [orders]);

  const activeOrders = useMemo(() => assignedOrders.filter((order) => {
    const assignments = order.deliveryAssignments || [];
    const hasLive = assignments.some((a) => a.active !== false && ['ASSIGNED', 'ACCEPTED', 'ARRIVED_AT_PHARMACY', 'PICKED_UP'].includes(a.status));
    const isMyIgnored = !hasLive && assignments.some((a) => a.status === 'REJECTED');
    return !isMyIgnored &&
      ['READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'READY', 'DELIVERY_ACCEPTED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'IN_DELIVERY'].includes(order.status);
  }), [assignedOrders]);
  const primaryActiveOrder = activeOrders[0] || null;
  const readyDeliveryOrders = activeOrders.filter((order) => ['READY', 'READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER'].includes(order.status));
  const inProgressDeliveryOrders = activeOrders.filter((order) => ['DELIVERY_ACCEPTED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'IN_DELIVERY'].includes(order.status));
  const completedDeliveryOrders = assignedOrders.filter((order) => order.status === 'DELIVERED');
  const visibleDeliveryOrders = deliveryFilter === 'READY'
    ? readyDeliveryOrders
    : deliveryFilter === 'IN_PROGRESS'
      ? inProgressDeliveryOrders
      : deliveryFilter === 'COMPLETED'
        ? completedDeliveryOrders
        : [...activeOrders, ...completedDeliveryOrders];
  const historyOutcomeOrders = assignedOrders.filter((order) => ['DELIVERED', 'FAILED_DELIVERY'].includes(order.status));
  const completedHistoryOrders = historyOutcomeOrders.filter((order) => order.status === 'DELIVERED');
  const earningByOrderId = new Map((earningsStatus?.records || []).map((record) => [record.orderId, record.amount]));
  const historyEarningsTotal = earningsStatus?.ledgerConfigured
    ? completedHistoryOrders.reduce((total, order) => total + (earningByOrderId.get(order.id) || 0), 0)
    : null;
  const historySuccessRate = historyOutcomeOrders.length ? Math.round((completedHistoryOrders.length / historyOutcomeOrders.length) * 100) : 0;
  const hasOngoingDelivery = orders.some((order) =>
    !['DELIVERED', 'CANCELLED', 'UNAVAILABLE'].includes(order.status)
      && order.deliveryAssignments?.some((assignment) => assignment.active !== false && ['ACCEPTED', 'ARRIVED_AT_PHARMACY', 'PICKED_UP'].includes(assignment.status)),
  );

  const visibleOrders = assignedOrders.filter((order) => {
    const assignments = order.deliveryAssignments || [];
    const hasLive = assignments.some((a) => a.active !== false && ['ASSIGNED', 'ACCEPTED', 'ARRIVED_AT_PHARMACY', 'PICKED_UP'].includes(a.status));
    const isMyIgnored = !hasLive && assignments.some((a) => a.status === 'REJECTED');
    if (tab === 'history') {
      const matchesTerminal = terminalStatuses.includes(text(order.status, '')) || isMyIgnored;
      const searchText = `${text(order.publicId, '')} ${order.pharmacyAssignments?.[0]?.pharmacy?.name || ''}`.toLowerCase();
      const matchesQuery = searchText.includes(historyQuery.trim().toLowerCase());
      const matchesDate = !historyDate || order.updatedAt?.slice(0, 10) === historyDate || order.deliveryAssignments?.[0]?.assignedAt?.slice(0, 10) === historyDate;
      const matchesStatus = historyStatus === 'ALL'
        ? true
        : historyStatus === 'IGNORED'
          ? isMyIgnored
          : order.status === historyStatus && !isMyIgnored;
      return matchesTerminal && matchesQuery && matchesDate && matchesStatus;
    }
    if (isMyIgnored || terminalStatuses.includes(order.status)) return false;
    return filter === 'ALL' || (filter === 'HISTORY' ? terminalStatuses.includes(order.status) :
      filter === 'READY' ? ['READY', 'READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'DELIVERY_ACCEPTED'].includes(order.status) :
      ['PICKED_UP', 'OUT_FOR_DELIVERY', 'IN_DELIVERY'].includes(order.status));
  });

  const supportPageSize = 4;
  const filteredSupportTickets = useMemo(() => {
    const query = supportSearch.trim().toLowerCase();
    return [...supportTickets]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .filter((ticket) => supportStatusFilter === 'ALL' || ticket.status.toUpperCase() === supportStatusFilter)
      .filter((ticket) => {
        if (!query) return true;
        const relatedOrder = orders.find((order) => order.id === ticket.resourceId);
        return [
          ticket.id,
          ticket.category,
          ticket.status,
          ticket.message,
          ticket.response || '',
          ticket.resourceId || '',
          relatedOrder?.publicId || '',
        ].some((value) => value.toLowerCase().includes(query));
      });
  }, [orders, supportSearch, supportStatusFilter, supportTickets]);
  const supportPageCount = Math.max(1, Math.ceil(filteredSupportTickets.length / supportPageSize));
  const currentSupportPage = Math.min(supportPage, supportPageCount);
  const visibleSupportTickets = filteredSupportTickets.slice((currentSupportPage - 1) * supportPageSize, currentSupportPage * supportPageSize);

  if (splashVisible) return <main className="delivery-splash"><img src={mascotLogo} alt="ZIVIPLUS" /><span className="delivery-splash-lines" /><strong>ZIVIPLUS</strong><span>Your Health, Delivered with Care.</span><i /></main>;

  const registrationSetupForm = token && registrationSetup && !registrationSubmitted && profile?.registrationRequired !== false ? (
        <section className="delivery-profile-card delivery-profile-form delivery-setup-card">
          <p className="medigo-card-tag">ZIVIPLUS PORTAL</p>
          <h2>Delivery and identity details</h2>
          <p className="delivery-profile-note">Signed in as {profile?.name || 'delivery partner'} · {profile?.phone || profile?.email}. Complete the remaining details to submit your application for review.</p>
          {error && <p className="delivery-error" role="alert">{error}</p>}
          {notice && <p className="delivery-success" role="status">{notice}</p>}
          <form onSubmit={(event) => void completeRegistration(event)}>
            <div className="delivery-registration-grid">
              <div className="delivery-registration-section delivery-registration-wide"><span>01</span><div><strong>Home address</strong><small>Your current address for account records</small></div></div>
              {!profile?.phone && <label className="delivery-registration-wide">Mobile number <span aria-hidden="true">*</span><input required type="tel" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} aria-invalid={!!phone && !!registrationErrors.phone} />{phone && registrationErrors.phone && <small className="delivery-field-error">{registrationErrors.phone}</small>}<small>We need a contact number for your delivery application.</small></label>}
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
      <main className={`medigo-auth-page${authMode === 'register' ? ' is-registration' : ''}${darkMode ? ' is-dark' : ''}`}>
        <section className="medigo-branding-panel" aria-label="About ZIVIPLUS">
          <div className="medigo-brand-header">
            <div className="medigo-brand-icon-wrap">
              <img src={mascotLogo} alt="" className="medigo-brand-mascot" />
            </div>
            <div className="medigo-brand-text">
              <span className="medigo-brand-title">ZIVIPLUS</span>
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
              From trusted pharmacies to your doorstep, ZIVIPLUS brings every step of care together.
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
            <p className="medigo-card-tag">{authMode === 'login' ? 'L O G I N' : 'ZIVIPLUS PORTAL'}</p>
            <h2 className="medigo-card-heading">{authMode === 'login' ? 'Glad to see you again!' : 'Partner registration'}</h2>
            <p className="medigo-card-subheading">
              {authMode === 'login' ? 'Sign in to manage your deliveries and account.' : 'Register to deliver essential medicines safely in your city.'}
            </p>

            {error && <p className="delivery-error" role="alert">{error}</p>}
            {notice && <p className="delivery-success" role="status">{notice}</p>}

            <form className={`medigo-auth-form${authMode === 'login' ? ' is-login' : ''}`} onSubmit={(event) => void signIn(event)}>
              {authMode === 'register' && (
                <div className="delivery-registration-grid">
                  <div className="delivery-registration-section delivery-registration-wide"><span>01</span><div><strong>Personal details</strong><small>Your name and contact information</small></div></div>
                  <label>Full name <span aria-hidden="true">*</span><input required autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} aria-invalid={!!name && !!registrationErrors.name} />{name && registrationErrors.name && <small className="delivery-field-error">{registrationErrors.name}</small>}</label>
                  <label>Mobile number <span aria-hidden="true">*</span><input required type="tel" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+91..." aria-invalid={!!phone && !!registrationErrors.phone} />{phone && registrationErrors.phone && <small className="delivery-field-error">{registrationErrors.phone}</small>}</label>
                  <label className="delivery-registration-wide">Email address <span aria-hidden="true">*</span><input type="email" autoComplete="email" required value={email} onChange={(event) => { setEmail(event.target.value); setEmailVerificationToken(''); setRegistrationEmailSent(''); setRegistrationOtp(''); }} aria-invalid={!!email && !!registrationErrors.email} />{email && registrationErrors.email && <small className="delivery-field-error">{registrationErrors.email}</small>}<small>Use an inbox you can access. Local-only .local addresses cannot receive verification codes.</small></label>
                  <div className="delivery-email-verification delivery-registration-wide">
                    {registrationEmailSent && registrationEmailSent === normalizedEmail ? (
                      <>
                        <div style={{ display: 'grid', gap: 6 }}>
                          <span style={{ fontSize: 13, fontWeight: 600 }}>Email verification code</span>
                          <CodeSlots
                            length={6}
                            value={registrationOtp}
                            status={registrationOtpStatus}
                            disabled={busy}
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
                        <button type="button" className="delivery-secondary" disabled={busy || registrationOtp.length !== 6 || !!emailVerificationToken} onClick={() => void verifyRegistrationCode()}>{emailVerificationToken ? 'Email verified' : busy ? 'Verifying…' : 'Verify email'}</button>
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
                    <span className="medigo-auth-input-icon" aria-hidden="true">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="5" width="18" height="14" rx="2" />
                        <path d="m3 7 9 6 9-6" />
                      </svg>
                    </span>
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
                    <span className="medigo-auth-input-icon" aria-hidden="true">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="4" y="10" width="16" height="11" rx="2" />
                        <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                      </svg>
                    </span>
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
                className={`medigo-submit-button${authMode === 'login' ? ' is-login' : ''}`}
                type="submit"
                disabled={busy || (authMode === 'register' ? !personalDetailsValid : !email.trim() || !password)}
              >
                {busy ? 'PROCESSING…' : authMode === 'login' ? 'Login' : 'SUBMIT REGISTRATION'}
                {authMode === 'login' && (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12h14" />
                    <path d="m12 5 7 7-7 7" />
                  </svg>
                )}
              </button>
              {authMode === 'login' && (
                <>
                  <div className="delivery-auth-divider"><span>OR</span></div>
                  <GoogleSignIn onCredential={(idToken) => void signInWithGoogle(idToken)} onError={setError} />
                </>
              )}
            <div className={`medigo-switch-row${authMode === 'login' ? ' is-login' : ''}`}>
                {authMode === 'login' ? (
                  <>
                    <span>New to ZIVIPLUS? </span>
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

  if (portalRole === 'HOME_NURSE') return <HomeNurseWorkspace token={token} onSignOut={() => void signOut()} darkMode={darkMode} onToggleTheme={toggleTheme} />;

  const pickupCount = activeOrders.filter((order) => ['READY', 'READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER'].includes(order.status)).length;
  const inProgressCount = assignedOrders.filter((order) => ['DELIVERY_ACCEPTED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'IN_DELIVERY'].includes(order.status)).length;
  const completedToday = orders.filter((order) => order.status === 'DELIVERED' && new Date(order.updatedAt).toDateString() === new Date().toDateString()).length;
  const attentionCount = orders.filter((order) => order.status === 'FAILED_DELIVERY').length;
  const currentHour = new Date().getHours();
  const greeting = currentHour < 12 ? 'Good morning' : currentHour < 17 ? 'Good afternoon' : 'Good evening';
  return (
    <div className={`delivery-shell${darkMode ? ' delivery-dark' : ''}`}>
      <main className="delivery-main">
        <header className="delivery-topbar">
          <button type="button" className="delivery-header-brand" onClick={() => navigateTo('home')} aria-label="ZIVIPLUS Delivery Partner home">
            <span className="delivery-header-mark"><img src={mascotLogo} alt="" /></span>
            <span><strong>ZIVIPLUS</strong><small>Delivery Partner</small></span>
          </button>
          <nav className="delivery-primary-nav" aria-label="Primary navigation">
            {sidebarTabs.map((item) => (
              <button key={item} type="button" className={tab === item ? 'active' : ''} aria-current={tab === item ? 'page' : undefined} onClick={() => navigateTo(item)}>
                <InlineIcon name={sidebarIcons[item]} size={14} />
                <span>{sidebarLabels[item]}</span>
                {registrationSetup && item !== 'profile' && <span className="delivery-nav-lock" aria-label="Locked"><InlineIcon name="lock" size={12} /></span>}
              </button>
            ))}
          </nav>
          <div className="delivery-top-actions">
            <span
              className="delivery-location"
              title={`Location: ${[profile?.area, profile?.city].filter(Boolean).join(', ') || 'Set your delivery area'}`}
            >
              <svg viewBox="0 0 24 24" fill="none" width="14" height="14" aria-hidden="true"><path d="M20 10.1c0 5.2-8 11.4-8 11.4S4 15.3 4 10.1a8 8 0 1 1 16 0Z" stroke="currentColor" strokeWidth="1.7" /><circle cx="12" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.7" /></svg>
              Location: {[profile?.area, profile?.city].filter(Boolean).join(', ') || 'Set your delivery area'}
            </span>
            <span className={`delivery-connectivity ${online ? '' : 'is-offline'}`}>{online ? 'Connected' : 'Offline'}</span>
            <button type="button" className="delivery-theme-toggle" aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'} title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'} onClick={toggleTheme}>
              <InlineIcon name={darkMode ? 'sun' : 'moon'} size={16} />
            </button>
            <div className="delivery-notification-anchor" ref={notificationMenuRef}>
              <button className={`delivery-notification-bell${notificationMenuOpen || tab === 'notifications' ? ' active' : ''}`} onClick={() => {
                const open = !notificationMenuOpen;
                setNotificationMenuOpen(open);
                if (open) void loadNotifications();
              }} aria-label={unreadNotifications > 0 ? `Notifications, ${unreadNotifications} unread` : 'Notifications'} aria-expanded={notificationMenuOpen} aria-haspopup="dialog" disabled={registrationSetup}>
                <svg viewBox="0 0 24 24" fill="none" width="20" height="20"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                {unreadNotifications > 0 && <span className="delivery-notification-count">{unreadNotifications > 99 ? '99+' : unreadNotifications}</span>}
              </button>
              {notificationMenuOpen && <section className="delivery-notification-menu" role="dialog" aria-label="Recent notifications">
                <div className="delivery-notification-menu-heading">
                  <strong>Notifications</strong>
                  <span>{unreadNotifications} unread</span>
                  <button className="delivery-notification-close" onClick={() => setNotificationMenuOpen(false)} aria-label="Close notifications">×</button>
                </div>
                {notificationError ? <div className="delivery-notification-error" role="alert">
                  <span>{notificationError}</span>
                  <button onClick={() => void loadNotifications()}>Retry</button>
                </div> : notifications.slice(0, 4).length ? <div className="delivery-notification-preview-list">
                  {notifications.slice(0, 4).map((item) => <article key={item.id} className={`delivery-notification-preview${item.readAt ? '' : ' unread'}`}>
                    <button className="delivery-notification-preview-content" onClick={() => {
                      void markNotificationRead(item);
                      if (item.resourceType === 'Order' && item.resourceId && (item.type !== 'ORDER_PAYMENT_CONFIRMED' || orders.some((o) => o.id === item.resourceId))) {
                        setNotificationMenuOpen(false);
                        navigateTo('deliveries');
                        setSelectedOrderId(item.resourceId);
                      } else if (item.type === 'ORDER_PAYMENT_CONFIRMED') {
                        setNotificationMenuOpen(false);
                        setNotice('Pharmacy is currently preparing this order. It will appear under Available Deliveries once ready for pickup.');
                      }
                    }}>
                      <strong>{item.title}</strong>
                      <span>{item.message}</span>
                      <small>{dateTime(item.createdAt)}</small>
                    </button>
                    <button className="delivery-notification-delete" onClick={() => void clearNotification(item)} disabled={clearingNotifications} aria-label={`Clear notification: ${item.title}`}>Clear</button>
                  </article>)}
                </div> : <p className="delivery-notification-menu-empty">You’re all caught up.</p>}
                {notifications.length > 0 && <button className="delivery-notification-clear" onClick={() => void clearAllNotifications()} disabled={clearingNotifications}>
                  {clearingNotifications ? 'Clearing…' : 'Clear all notifications'}
                </button>}
                <button className="delivery-notification-more" onClick={() => {
                  setNotificationMenuOpen(false);
                  navigateTo('notifications');
                }}>More · View all notifications</button>
              </section>}
            </div>
            <button type="button" className={`delivery-account-button${tab === 'profile' ? ' active' : ''}`} onClick={() => navigateTo('profile')} aria-label={`Open profile for ${profile?.name || 'delivery partner'}`}>
              <span className="delivery-avatar" aria-hidden="true">
                {profilePhotoPreview ? <img src={profilePhotoPreview} alt="" /> : initials(profile?.name)}
              </span>
              <span className="delivery-account-name">{profile?.name || 'Delivery partner'}</span>
            </button>
          </div>
          <nav className="delivery-mobile-nav" aria-label="Primary navigation">
            {sidebarTabs.map((item) => (
              <button key={item} type="button" className={tab === item ? 'active' : ''} aria-current={tab === item ? 'page' : undefined} onClick={() => navigateTo(item)}>
                {sidebarLabels[item]}
                {registrationSetup && item !== 'profile' && <InlineIcon name="lock" size={11} />}
              </button>
            ))}
          </nav>
        </header>
        <div className={`delivery-content${registrationSetup && tab !== 'profile' ? ' is-feature-locked' : ''}`}>
          <div key={tab} className={`delivery-content-inner delivery-page-enter${tab === 'support' ? ' delivery-content-inner-support' : ''}`} inert={registrationSetup && tab !== 'profile'}>
          {error && <p className="delivery-error delivery-message" role="alert">{error}<button onClick={() => void load()}>Retry</button></p>}
          {notice && <p className="delivery-success delivery-message" role="status">{notice}</p>}
          {!online && <p className="delivery-offline-note" role="status">You’re offline. Showing the latest assignments loaded in this session. Actions need a connection.</p>}

          {tab === 'home' && (
            <div className="delivery-home">
              <section className="delivery-home-hero">
                <div className="delivery-home-copy">
                  <div className="delivery-home-welcome">
                    <span className="delivery-home-zone"><span aria-hidden="true">⚡</span> Fast delivery · {profile?.city || profile?.area || 'Your zone'}</span>
                    <h1>Your health,<br />delivered with care.</h1>
                    <p className="delivery-home-welcome-copy">{greeting}, {profile?.name || 'Partner'}. Your next delivery is one step away.</p>
                  </div>
                  <div className="delivery-home-hero-tools">
                    <div className="delivery-home-duty">
                      <span className={`delivery-online-dot ${profile?.available ? 'is-online' : ''}`} />
                      <span>{profile?.available ? 'Online' : 'Offline'}</span>
                      <button
                        type="button"
                        className={profile?.available ? 'delivery-toggle is-on' : 'delivery-toggle'}
                        aria-label={profile?.available ? hasOngoingDelivery ? 'Complete active delivery before going offline' : 'Go offline' : 'Go online'}
                        aria-pressed={!!profile?.available}
                        disabled={busy || !profile?.active || (!!profile?.available && hasOngoingDelivery)}
                        title={profile?.available && hasOngoingDelivery ? 'Complete your active delivery before going offline.' : undefined}
                        onClick={() => void setAvailability(!profile?.available)}
                      >
                        <i />
                      </button>
                    </div>
                    <button
                      type="button"
                      className="delivery-secondary delivery-home-refresh"
                      onClick={() => {
                        void load();
                        void loadNotifications();
                      }}
                      disabled={loading}
                    >
                      <span aria-hidden="true" className={loading ? 'is-refreshing' : ''}>↻</span>
                      {loading ? 'Refreshing…' : 'Refresh'}
                    </button>
                  </div>
                </div>
                <div className="delivery-home-illustration" aria-hidden="true">
                  <svg viewBox="0 0 240 145" fill="none">
                    <ellipse cx="113" cy="127" rx="91" ry="8" fill="#287b16" opacity=".22" />
                    <path d="M66 103h63l19 15H54l12-15Z" fill="#fff" />
                    <path d="M78 103 91 77h39l19 26H78Z" fill="#fff" />
                    <path d="m88 99 10-17h27l12 17H88Z" fill="#43a51e" />
                    <circle cx="75" cy="119" r="15" fill="#132a20" />
                    <circle cx="75" cy="119" r="7" fill="#dce8df" />
                    <circle cx="157" cy="119" r="15" fill="#132a20" />
                    <circle cx="157" cy="119" r="7" fill="#dce8df" />
                    <path d="m142 103 18-56 12 3-13 57" stroke="#fff" strokeWidth="7" strokeLinecap="round" />
                    <path d="m161 50 19 1" stroke="#173528" strokeWidth="5" strokeLinecap="round" />
                    <path d="M109 77V58c0-9 7-16 16-16s16 7 16 16v16" fill="#fff" />
                    <circle cx="127" cy="34" r="11" fill="#fff" />
                    <path d="M117 32c2-9 17-11 21-1-6 4-14 4-21 1Z" fill="#173528" />
                    <path d="M116 63h27l13 16h-25l-15-16Z" fill="#43a51e" />
                    <rect x="36" y="61" width="36" height="33" rx="5" fill="#173528" />
                    <path d="M45 61v-8h18v8m-9 9v15m-8-7h16" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
                    <path d="M14 75h17m-23 11h20" stroke="#e4f2dc" strokeWidth="3" strokeLinecap="round" />
                  </svg>
                </div>
                <button
                  type="button"
                  className="delivery-home-hero-cta"
                  onClick={() => document.getElementById('delivery-available-offers')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                >
                  <span>View available offers</span>
                  <span className="delivery-home-hero-cta-arrow" aria-hidden="true">→</span>
                </button>
              </section>
              <section className="delivery-home-stats" aria-label="Today’s delivery summary">
                {[
                  { value: pickupCount, label: 'Ready for pickup', hint: 'Current assigned orders', icon: 'package' as const },
                  { value: inProgressCount, label: 'In progress', hint: 'Currently on the way', icon: 'clock' as const },
                  { value: completedToday, label: 'Completed today', hint: 'Confirmed handoffs', icon: 'check' as const },
                  { value: attentionCount, label: 'Needs attention', hint: 'Failed deliveries', icon: 'alert' as const },
                ].map(({ value, label, hint, icon }) => (
                  <article key={String(label)} className="delivery-stat">
                    <span className="delivery-stat-icon" aria-hidden="true"><InlineIcon name={icon} size={19} /></span>
                    <span>{label}</span>
                    <strong>{loading ? '—' : value}</strong>
                    <small>{hint}</small>
                  </article>
                ))}
              </section>
              <div className="delivery-home-work">
                <section className="delivery-panel">
                  <div className="delivery-panel-heading">
                    <div>
                      <h2>Active delivery</h2>
                    </div>
                    <button className="delivery-text-button" onClick={() => navigateTo('deliveries')}>All deliveries →</button>
                  </div>
                  {loading && !orders.length ? (
                    <div className="delivery-empty">Loading your assignments…</div>
                  ) : activeOrders.length ? (
                    <div className="delivery-order-list">
                      {primaryActiveOrder && (
                        <OrderCard key={primaryActiveOrder.id} order={primaryActiveOrder} busy={busy} tracking={trackingOrderId === primaryActiveOrder.id} onOpen={() => setSelectedOrderId(primaryActiveOrder.id)} onStatus={updateStatus} onTrack={startTracking} onDecision={decideAssignment} onStartOutForDelivery={startOutForDelivery} />
                      )}
                    </div>
                  ) : (
                    <div className="delivery-empty delivery-empty-no-art">
                      <svg className="delivery-empty-illustration" viewBox="0 0 100 72" fill="none" aria-hidden="true">
                        <ellipse cx="50" cy="64" rx="34" ry="4" fill="#eaf4e6" />
                        <circle cx="31" cy="52" r="10" fill="#19372a" />
                        <circle cx="31" cy="52" r="4" fill="#fff" />
                        <circle cx="68" cy="52" r="10" fill="#19372a" />
                        <circle cx="68" cy="52" r="4" fill="#fff" />
                        <path d="M31 49h32l8-12H50l-9 6h-8l-2 6Z" fill="#47a722" stroke="#19372a" strokeWidth="2" strokeLinejoin="round" />
                        <path d="M58 37h10l4-9m-8 0h9" stroke="#19372a" strokeWidth="2" strokeLinecap="round" />
                        <rect x="20" y="10" width="22" height="21" rx="3" fill="#ffd46a" stroke="#19372a" strokeWidth="2" />
                        <path d="M31 10v21M20 20h22" stroke="#19372a" strokeWidth="1.5" />
                      </svg>
                      <b>You’re all caught up</b>
                      <p>Accepted deliveries will appear here so you can pick up where you left off.</p>
                      <button className="delivery-secondary" onClick={() => navigateTo('deliveries')}>Browse deliveries</button>
                    </div>
                  )}
                </section>
                <section className="delivery-panel" id="delivery-available-offers">
                  <div className="delivery-panel-heading">
                    <div>
                      <h2>Available deliveries</h2>
                    </div>
                    <span className="delivery-status">{loading ? '…' : `${availableOrders.length} available`}</span>
                  </div>
                  {!profile?.available && <p className="delivery-profile-note">Go online to accept a delivery offer.</p>}
                  {loading && !orders.length ? <div className="delivery-empty">Checking for new delivery offers…</div> : availableOrders.length ? (
                    <div className="delivery-order-list">
                      {availableOrders.slice(0, 2).map((order) => (
                        <OrderCard key={order.id} order={order} busy={busy || !profile?.available} tracking={false} onOpen={() => setSelectedOrderId(order.id)} onStatus={updateStatus} onTrack={startTracking} onDecision={decideAssignment} onStartOutForDelivery={startOutForDelivery} />
                      ))}
                    </div>
                  ) : <div className="delivery-empty delivery-empty-no-art">
                    <svg className="delivery-empty-illustration" viewBox="0 0 100 72" fill="none" aria-hidden="true">
                      <ellipse cx="50" cy="62" rx="36" ry="5" fill="#eaf4e6" />
                      <path d="m15 43 23-10 20 8 26-10v18L59 60l-20-8-24 10V43Z" fill="#f3f8f2" stroke="#738e7b" strokeWidth="2" strokeLinejoin="round" />
                      <path d="m38 33 20 8v19m-20-8 20-11 26-10" stroke="#a8c8a4" strokeWidth="1.5" strokeDasharray="3 3" />
                      <path d="m39 20 12-6 12 6-12 7-12-7Z" fill="#ffd46a" stroke="#19372a" strokeWidth="2" strokeLinejoin="round" />
                      <path d="M39 20v14l12 7V27m12-7v14l-12 7" stroke="#19372a" strokeWidth="2" strokeLinejoin="round" />
                      <circle cx="69" cy="12" r="8" fill="#49a923" stroke="#19372a" strokeWidth="2" />
                      <circle cx="69" cy="12" r="2" fill="#fff" />
                    </svg>
                    <b>No new offers right now</b>
                    <p>We’ll show new delivery offers here as soon as they’re available.</p>
                    <span className="delivery-offers-live"><span aria-hidden="true">⚡</span> Offers update automatically</span>
                  </div>}
                </section>
              </div>
            </div>
          )}

          {tab === 'deliveries' && (
            <>
              <div className="delivery-page-heading">
                <div>
                  <h1>My deliveries</h1>
                  <p>Pickup, special handling, and handoff details for your assigned orders.</p>
                </div>
              </div>
              <div className="delivery-filter-row delivery-work-filters" role="group" aria-label="Filter deliveries">
                {([
                  ['ALL', 'All', activeOrders.length + completedDeliveryOrders.length],
                  ['READY', 'Ready for pickup', readyDeliveryOrders.length],
                  ['IN_PROGRESS', 'In progress', inProgressDeliveryOrders.length],
                  ['COMPLETED', 'Completed', completedDeliveryOrders.length],
                ] as const).map(([value, label, count]) => (
                  <button
                    key={value}
                    type="button"
                    className={deliveryFilter === value ? 'selected' : ''}
                    aria-pressed={deliveryFilter === value}
                    onClick={() => setDeliveryFilter(value)}
                  >
                    {label}<span>{count}</span>
                  </button>
                ))}
              </div>
              {loading && !orders.length ? (
                <div className="delivery-empty">Loading assignments…</div>
              ) : visibleDeliveryOrders.length ? (
                <div className="delivery-order-list delivery-assignment-orders">
                  {visibleDeliveryOrders.map((order) => (
                    <OrderCard key={order.id} order={order} busy={busy} tracking={trackingOrderId === order.id} onOpen={() => setSelectedOrderId(order.id)} onStatus={updateStatus} onTrack={startTracking} onDecision={decideAssignment} onStartOutForDelivery={startOutForDelivery} />
                  ))}
                </div>
              ) : (
                <section className="delivery-assignment-empty">
                  <svg viewBox="0 0 220 145" fill="none" aria-hidden="true">
                    <ellipse cx="111" cy="127" rx="74" ry="7" fill="#eaf4e6" />
                    <rect x="83" y="24" width="38" height="35" rx="5" fill="#43a51e" />
                    <path d="M92 24v-8h20v8m-10 9v17m-9-8h18" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
                    <circle cx="77" cy="106" r="20" fill="#173528" />
                    <circle cx="77" cy="106" r="9" fill="#fff" />
                    <circle cx="153" cy="106" r="20" fill="#173528" />
                    <circle cx="153" cy="106" r="9" fill="#fff" />
                    <path d="M77 101h65l13-24h-43l-21 13H82l-5 11Z" fill="#48aa23" stroke="#173528" strokeWidth="4" strokeLinejoin="round" />
                    <path d="m140 77 13-38 10 2-9 40m6-39h16" stroke="#173528" strokeWidth="4" strokeLinecap="round" />
                    <path d="M108 76v-17c0-10 8-18 18-18s18 8 18 18v18" fill="#fff" />
                    <circle cx="127" cy="34" r="12" fill="#fff" />
                    <path d="M116 33c3-10 18-12 23-1-7 4-15 5-23 1Z" fill="#173528" />
                    <path d="M27 81h28m-37 12h26" stroke="#b8d5b5" strokeWidth="4" strokeLinecap="round" />
                  </svg>
                  <h2>No assignments in this view</h2>
                  <p>Assigned delivery work will appear here when available.</p>
                  <button type="button" className="delivery-primary" onClick={() => navigateTo('home')}>
                    <span aria-hidden="true">←</span> Go to Home
                  </button>
                </section>
              )}
            </>
          )}

          {tab === 'history' && (
            <>
              <div className="delivery-page-heading delivery-history-heading">
                <div>
                  <h1>Delivery history</h1>
                  <p>Past completed deliveries and handoff summaries.</p>
                </div>
                <div className="delivery-history-filters">
                  <input type="search" aria-label="Search by order ID or pharmacy" placeholder="Search order ID, pharmacy..." value={historyQuery} onChange={(event) => setHistoryQuery(event.target.value)} />
                  <input type="date" aria-label="Filter by date" value={historyDate} onChange={(event) => setHistoryDate(event.target.value)} />
                  <select aria-label="Filter by status" value={historyStatus} onChange={(event) => setHistoryStatus(event.target.value)}>
                    <option value="ALL">All statuses</option>
                    <option value="DELIVERED">Delivered</option>
                    <option value="FAILED_DELIVERY">Failed</option>
                    <option value="CANCELLED">Cancelled</option>
                    <option value="IGNORED">Ignored</option>
                  </select>
                </div>
              </div>
              <section className="delivery-history-summary" aria-label="Delivery history summary">
                <article><span>Total completed</span><strong>{completedHistoryOrders.length} deliveries</strong></article>
                <article><span>Total earnings</span><strong>{historyEarningsTotal === null ? 'Not tracked' : `₹${historyEarningsTotal.toFixed(2)}`}</strong></article>
                <article><span>Delivery success rate</span><strong>{historySuccessRate}%</strong></article>
              </section>
              {loading && !orders.length ? (
                <div className="delivery-empty">Loading history…</div>
              ) : visibleOrders.length ? (
                <div className="delivery-table-wrap">
                  <table className="delivery-table">
                    <thead>
                      <tr>
                        <th>Order ID</th>
                        <th>Pharmacy</th>
                        <th>Date &amp; Time</th>
                        <th>Status</th>
                        <th>Earned</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleOrders.map((order) => {
                        const pickup = order.pharmacyAssignments?.[0]?.pharmacy;
                        const pickupAddress = [pickup?.name, pickup?.area, pickup?.city].filter(Boolean).join(', ');
                        const assignments = order.deliveryAssignments || [];
                        const hasLive = assignments.some((a) => a.active !== false && ['ASSIGNED', 'ACCEPTED', 'ARRIVED_AT_PHARMACY', 'PICKED_UP'].includes(a.status));
                        const isIgnored = !hasLive && assignments.some((a) => a.status === 'REJECTED');
                        const primary = assignments.find((a) => a.active !== false && a.status !== 'EXPIRED') || assignments.find((a) => a.status !== 'EXPIRED');
                        const fee = earningByOrderId.get(order.id);
                        const time = primary?.assignedAt || order.updatedAt || order.createdAt;
                        return (
                          <tr
                            key={order.id}
                            className="clickable-row"
                            onClick={() => setSelectedOrderId(order.id)}
                            title="Click over row to view delivery details"
                          >
                            <td>
                              <span className="delivery-table-order-id">{order.publicId}</span>
                              {order.requiresTemperatureControl && <span className="coldchain-badge" style={{ marginLeft: 6 }}><InlineIcon name="thermometer" size={14} /> Cold</span>}
                            </td>
                            <td>
                              <div className="delivery-table-address" title={pickupAddress}>
                                <strong>{pickup?.name || 'Partner Pharmacy'}</strong>
                                <div className="delivery-table-subtext">{pickup?.area || pickup?.city || 'Chennai'}</div>
                              </div>
                            </td>
                            <td className="delivery-table-timestamp">
                              {new Date(time).toLocaleString()}
                            </td>
                            <td>
                              <span className={`delivery-status ${isIgnored ? 'status-ignored' : `status-${order.status.toLowerCase()}`}`}>
                                {isIgnored ? 'Ignored' : statusLabel(order.status)}
                              </span>
                            </td>
                            <td><span className="delivery-table-fee">{fee === undefined ? '—' : `₹${fee.toFixed(2)}`}</span></td>
                            <td>
                              <button
                                type="button"
                                className="delivery-table-action-btn"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedOrderId(order.id);
                                }}
                              >
                                View details
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Empty title="No deliveries match these filters" copy="Try another search, date, or status." />
              )}
            </>
          )}

          {tab === 'earnings' && (
            <div className="earnings-dashboard">
              <div className="delivery-page-heading earnings-page-heading">
                <div>
                  <span className="earnings-eyebrow">FINANCIAL OVERVIEW</span>
                  <h1>Earnings & payouts</h1>
                  <p>Delivery credits, payout records, and earnings dispute resolutions.</p>
                </div>
                <div className="earnings-page-actions">
                  <label className="earnings-range-select">
                    <span className="sr-only">Earnings date range</span>
                    <select value={earningsDateRange} onChange={(event) => setEarningsDateRange(event.target.value as EarningsDateRange)}>
                      <option value="THIS_MONTH">This month</option>
                      <option value="LAST_30_DAYS">Last 30 days</option>
                      <option value="ALL_AVAILABLE">All available</option>
                    </select>
                  </label>
                  <button type="button" className="earnings-export-button" onClick={() => downloadEarningsCsv(filteredEarningsRecords)} disabled={!filteredEarningsRecords.length}>
                    <span aria-hidden="true">↓</span> Export statement (CSV)
                  </button>
                </div>
              </div>
              {earningsLoading && !earningsStatus ? (
                <section className="earnings-loading-card" role="status"><span className="delivery-loading-indicator" /><b>Loading earnings</b><p>Checking your delivery credits and payouts…</p></section>
              ) : earningsError && !earningsStatus ? (
                <section className="earnings-loading-card" role="alert">
                  <span className="earnings-alert-icon">!</span>
                  <b>Earnings couldn’t be loaded</b>
                  <p>{earningsError}</p>
                  <button type="button" className="earnings-secondary-button" onClick={() => void loadEarnings()}>Try again</button>
                </section>
              ) : earningsStatus?.ledgerConfigured ? (
                <>
                  <section className="earnings-kpi-grid" aria-label="Earnings summary">
                    <article className="earnings-kpi-card">
                      <span className="earnings-kpi-icon" aria-hidden="true">↗</span>
                      <span className="earnings-kpi-label">Total settled</span>
                      <strong className="earnings-amount">{formatMoney(earningsStatus.currency, earningsStatus.totalSettled)}</strong>
                      <small>Paid via manual settlement</small>
                    </article>
                    <article className="earnings-kpi-card is-highlighted">
                      <span className="earnings-kpi-icon" aria-hidden="true">◷</span>
                      <span className="earnings-kpi-label">Pending settlement</span>
                      <strong className="earnings-amount">{formatMoney(earningsStatus.currency, earningsStatus.pendingSettlement)}</strong>
                      <small>Eligible for next payout</small>
                    </article>
                    <article className="earnings-kpi-card">
                      <span className="earnings-kpi-icon" aria-hidden="true">⟳</span>
                      <span className="earnings-kpi-label">In processing</span>
                      <strong className="earnings-amount">{formatMoney(earningsStatus.currency, earningsStatus.inProcessing)}</strong>
                      <small>Included in active batch</small>
                    </article>
                    <article className="earnings-kpi-card">
                      <span className="earnings-kpi-icon" aria-hidden="true">▦</span>
                      <span className="earnings-kpi-label">This month</span>
                      <strong className="earnings-amount">{formatMoney(earningsStatus.currency, earningsStatus.month)}</strong>
                      <small>Credited this month</small>
                    </article>
                  </section>

                  <p className="earnings-info-banner"><span aria-hidden="true">i</span>{earningsStatus.message}</p>

                  <div className="earnings-analytics-grid">
                    <EarningsWeekChart
                      records={earningsStatus.records}
                      currency={earningsStatus.currency}
                      daysCount={earningsChartDays}
                      onDaysCountChange={setEarningsChartDays}
                    />
                    <section className="earnings-readiness-card" aria-labelledby="earnings-readiness-title">
                      <div className="earnings-card-heading">
                        <div>
                          <span className="earnings-eyebrow">PAYOUT READINESS</span>
                          <h2 id="earnings-readiness-title">Settlement overview</h2>
                        </div>
                        <span className="earnings-manual-badge">MANUAL</span>
                      </div>
                      <p className="earnings-readiness-copy">
                        {earningsStatus.inProcessing > 0 ? 'Your payout batch is being processed.' : 'Completed delivery credits are waiting for an admin settlement batch.'}
                      </p>
                      <div className="earnings-method-row">
                        <span className="earnings-method-icon" aria-hidden="true">↗</span>
                        <div><small>Settlement method</small><strong>Admin-managed manual settlement</strong></div>
                        <span className="earnings-method-status">Admin managed</span>
                      </div>
                      <div className="earnings-breakdown">
                        <h3>Current earnings breakdown</h3>
                        <div><span>Pending settlement</span><strong>{formatMoney(earningsStatus.currency, earningsStatus.pendingSettlement)}</strong></div>
                        <div><span>In processing</span><strong>{formatMoney(earningsStatus.currency, earningsStatus.inProcessing)}</strong></div>
                        {earningsStatus.disputedAmount > 0 && <div><span>Under dispute</span><strong className="earnings-danger-amount">{formatMoney(earningsStatus.currency, earningsStatus.disputedAmount)}</strong></div>}
                        <div className="earnings-breakdown-total"><span>Eligible for next batch</span><strong>{formatMoney(earningsStatus.currency, earningsStatus.pendingSettlement)}</strong></div>
                      </div>
                      <p className="earnings-method-note">Payout method details and per-credit bonuses aren’t itemized in the delivery ledger.</p>
                    </section>
                  </div>

                  <section className="earnings-ledger-card" aria-labelledby="earnings-ledger-title">
                    <div className="earnings-ledger-heading">
                      <div>
                        <span className="earnings-eyebrow">CREDIT HISTORY</span>
                        <h2 id="earnings-ledger-title">Per-delivery earnings</h2>
                        <p>{filteredEarningsRecords.length} of {earningsStatus.records.length} credits</p>
                      </div>
                      <label className="earnings-search">
                        <span className="sr-only">Search by order reference or payout batch</span>
                        <span aria-hidden="true">⌕</span>
                        <input type="search" value={earningsSearch} onChange={(event) => setEarningsSearch(event.target.value)} placeholder="Search order ref..." />
                      </label>
                    </div>
                    <div className="earnings-filter-row" role="group" aria-label="Filter earnings by status">
                      {([['ALL', 'All'], ['PENDING', 'Pending'], ['SETTLED', 'Settled'], ['DISPUTED', 'Disputed']] as const).map(([value, label]) => (
                        <button key={value} type="button" className={earningsFilter === value ? 'is-active' : ''} aria-pressed={earningsFilter === value} onClick={() => setEarningsFilter(value)}>{label}</button>
                      ))}
                    </div>
                    {filteredEarningsRecords.length ? (
                      <div className="earnings-table-scroll">
                        <table className="earnings-table">
                          <thead><tr><th>Order reference</th><th>Credit amount</th><th>Status</th><th>Payout batch</th><th>Credited date</th><th>Action</th></tr></thead>
                          <tbody>
                            {filteredEarningsRecords.map((record) => (
                              <tr key={record.id}>
                                <td><span className="earnings-order-reference">{record.orderReference}</span></td>
                                <td><strong className="earnings-credit-amount">{formatMoney(record.currency, record.amount)}</strong></td>
                                <td><span className={`earnings-status-badge ${record.status === 'DISPUTED' ? 'is-disputed' : record.status === 'SETTLED' ? 'is-settled' : record.status === 'PROCESSING' ? 'is-processing' : 'is-pending'}`}>{earningsStatusLabel(record.status)}</span></td>
                                <td>{record.payoutReference || 'Pending settlement batch'}</td>
                                <td><time dateTime={record.createdAt}>{dateTime(record.createdAt)}</time></td>
                                <td>
                                  <div className="earnings-row-actions">
                                    <button type="button" className="earnings-text-button" onClick={() => setSelectedEarningRecord(record)}>View details</button>
                                    {record.status !== 'DISPUTED' && <button type="button" className="earnings-dispute-button" onClick={() => setDisputeModalTarget({ earningId: record.id, reference: record.orderReference })}>Dispute</button>}
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="earnings-empty-state"><span aria-hidden="true">⌕</span><strong>{earningsSearch || earningsFilter !== 'ALL' ? 'No matching credits' : 'No delivery credits yet'}</strong><p>{earningsSearch || earningsFilter !== 'ALL' ? 'Try another search, status, or date range.' : 'Completed deliveries will appear here after they are credited.'}</p></div>
                    )}
                  </section>

                  <section className="earnings-payouts-card" aria-labelledby="confirmed-payouts-title">
                    <div className="earnings-ledger-heading">
                      <div>
                        <span className="earnings-eyebrow">SETTLEMENT HISTORY</span>
                        <h2 id="confirmed-payouts-title">Confirmed payouts</h2>
                      </div>
                    </div>
                    {earningsStatus.payouts.length ? (
                      <div className="earnings-table-scroll">
                        <table className="earnings-table">
                          <thead><tr><th>Payout reference</th><th>Amount</th><th>Status</th><th>Payment / reference</th><th>Created date</th><th>Settled date</th><th>Action</th></tr></thead>
                          <tbody>
                            {earningsStatus.payouts.map((payout) => (
                              <tr key={payout.id}>
                                <td><span className="earnings-order-reference">{payout.payoutReference}</span></td>
                                <td><strong className="earnings-credit-amount">{formatMoney(payout.currency, payout.amount)}</strong></td>
                                <td><span className={`earnings-status-badge ${payout.status === 'PAID' ? 'is-settled' : payout.status === 'DISPUTED' ? 'is-disputed' : 'is-pending'}`}>{statusLabel(payout.status)}</span></td>
                                <td>{payout.status === 'PAID' ? payout.method === 'CASH' ? 'Cash' : 'Bank transfer' : '—'}{payout.settlementReference && <small>{payout.settlementReference}</small>}</td>
                                <td><time dateTime={payout.createdAt}>{dateTime(payout.createdAt)}</time></td>
                                <td>{payout.paidAt ? <time dateTime={payout.paidAt}>{dateTime(payout.paidAt)}</time> : 'Pending'}</td>
                                <td>
                                  <div className="earnings-row-actions">
                                    <button type="button" className="earnings-text-button" onClick={() => setSelectedPayoutRecord(payout)}>View details</button>
                                    {['PENDING', 'PROCESSING', 'PAID'].includes(payout.status) && <button type="button" className="earnings-dispute-button" onClick={() => setDisputeModalTarget({ payoutId: payout.id, reference: payout.payoutReference })}>Dispute</button>}
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="earnings-payout-empty"><span aria-hidden="true">↗</span><p>No payouts recorded yet. Completed orders will appear above and be bundled into manual settlements by admin.</p></div>
                    )}
                  </section>

                  {earningsStatus.disputes.length > 0 && (
                    <section className="earnings-payouts-card">
                      <div className="earnings-ledger-heading">
                        <div>
                          <span className="earnings-eyebrow">CASE HISTORY</span>
                          <h2>Raised disputes</h2>
                        </div>
                      </div>
                      <div className="earnings-table-scroll">
                        <table className="earnings-table">
                          <thead><tr><th>Reason</th><th>Status</th><th>Description</th><th>Admin resolution</th><th>Submitted date</th><th>Action</th></tr></thead>
                          <tbody>
                            {earningsStatus.disputes.map((dispute) => (
                              <tr key={dispute.id}>
                                <td><strong>{dispute.reason.replaceAll('_', ' ')}</strong></td>
                                <td><span className={`earnings-status-badge ${dispute.status === 'RESOLVED' ? 'is-settled' : dispute.status === 'REJECTED' ? 'is-disputed' : 'is-pending'}`}>{statusLabel(dispute.status)}</span></td>
                                <td>{dispute.description}</td>
                                <td>{dispute.resolutionNotes || '—'}</td>
                                <td><time dateTime={dispute.createdAt}>{dateTime(dispute.createdAt)}</time></td>
                                <td>
                                  <button type="button" className="earnings-text-button" onClick={() => setSelectedDisputeRecord(dispute)}>View details</button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </section>
                  )}
                </>
              ) : (
                <section className="delivery-earnings-not-enabled" aria-labelledby="delivery-earnings-not-enabled-title">
                  <span className="delivery-earnings-icon" aria-hidden="true">₹</span>
                  <div className="delivery-earnings-copy">
                    <h2 id="delivery-earnings-not-enabled-title">Earnings tracking isn’t enabled yet</h2>
                    <p>ZIVIPLUS hasn’t enabled earnings tracking yet. You can continue accepting and completing deliveries. Your delivery and payout history will appear here once it’s available.</p>
                    <button className="delivery-secondary" onClick={() => { setSupportCategory('EARNINGS_DISCREPANCY'); navigateTo('support'); }}>Ask about earnings</button>
                  </div>
                </section>
              )}
            </div>
          )}

          {tab === 'support' && (
            <>
              <div className="delivery-page-heading delivery-support-page-heading">
                <div>
                  <h1>Help & support</h1>
                  <p>Choose a topic and share enough detail so our team can resolve it quickly.</p>
                </div>
              </div>
              <div className="delivery-support-layout">
                <section className="delivery-support-compose" aria-labelledby="delivery-support-compose-title">
                  <div className="delivery-support-section-heading">
                    <span className="delivery-support-eyebrow">CONTACT SUPPORT</span>
                    <h2 id="delivery-support-compose-title">Send us a message</h2>
                    <p>Get help with delivery issues, payments, or account problems.</p>
                  </div>
                  <form id="delivery-support-request-form" className="delivery-profile-card delivery-support-form" onSubmit={(event) => void submitSupportTicket(event)}>
                    <label><span>Issue type <span className="delivery-support-required">*</span></span>
                      <select required value={supportCategory} onChange={(event) => setSupportCategory(event.target.value)}>
                        <option value="" disabled>Select the type of issue</option>
                        <option value="DELIVERY_PROBLEM">Delivery problem</option>
                        <option value="PACKAGE_DAMAGED_OR_MISSING">Damaged or missing package</option>
                        <option value="VEHICLE_ISSUE">Vehicle issue</option>
                        <option value="EARNINGS_DISCREPANCY">Earnings discrepancy</option>
                        <option value="OTHER">Other</option>
                      </select>
                    </label>
                    <label><span>Related delivery <span className="delivery-support-optional">(optional)</span></span>
                      <select value={supportOrderId} onChange={(event) => setSupportOrderId(event.target.value)}>
                        <option value="">None selected</option>
                        {assignedOrders.map((order) => (
                          <option key={order.id} value={order.id}>{order.publicId} · {statusLabel(order.status)}</option>
                        ))}
                      </select>
                    </label>
                    <label className="delivery-support-details-label" htmlFor="delivery-support-details">
                      <span className="delivery-support-details-heading">
                        <span>Details <span className="delivery-support-required">*</span></span>
                        <span id="delivery-support-character-count" aria-live="polite">{supportMessage.length} / 2000</span>
                      </span>
                      <textarea
                        id="delivery-support-details"
                        required
                        minLength={5}
                        maxLength={2000}
                        value={supportMessage}
                        onChange={(event) => setSupportMessage(event.target.value)}
                        placeholder="Describe what happened and include an order reference if relevant."
                        aria-describedby="delivery-support-details-hint delivery-support-character-count"
                      />
                      <span id="delivery-support-details-hint" className="delivery-support-form-hint">
                        Provide at least 5 characters to submit.
                      </span>
                    </label>
                    <div className="delivery-support-attachments">
                      <span className="delivery-support-attachment-label">Attachments <span className="delivery-support-optional">(optional)</span></span>
                      <label
                        className={`delivery-support-dropzone${supportFilesDragging ? ' is-dragging' : ''}`}
                        onDragOver={(event) => {
                          event.preventDefault();
                          setSupportFilesDragging(true);
                        }}
                        onDragLeave={(event) => {
                          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setSupportFilesDragging(false);
                        }}
                        onDrop={(event) => {
                          event.preventDefault();
                          setSupportFilesDragging(false);
                          addSupportFiles(event.dataTransfer.files);
                        }}
                      >
                        <input
                          ref={supportFileInput}
                          type="file"
                          accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                          multiple
                          aria-label="Attach JPG, PNG, or PDF files"
                          onChange={(event) => addSupportFiles(event.target.files)}
                        />
                        <span className="delivery-support-dropzone-icon" aria-hidden="true">⇧</span>
                        <span className="delivery-support-dropzone-copy">
                          <strong>Click to upload or drag files here</strong>
                          <small>JPG, PNG, or PDF · up to 5 MB each · 3 files max</small>
                        </span>
                      </label>
                      {supportFiles.length > 0 && (
                        <ul className="delivery-support-file-list" aria-label="Selected attachments">
                          {supportFiles.map((file, index) => (
                            <li key={`${file.name}-${file.lastModified}-${index}`}>
                              <span>{file.name} <small>{(file.size / (1024 * 1024)).toFixed(1)} MB</small></span>
                              <button
                                type="button"
                                aria-label={`Remove ${file.name}`}
                                onClick={() => setSupportFiles((current) => current.filter((_, fileIndex) => fileIndex !== index))}
                              >
                                Remove
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <button className="delivery-primary delivery-support-submit" disabled={busy || !supportCategory || supportMessage.trim().length < 5}>
                      {busy ? 'Submitting…' : <><span aria-hidden="true">↗</span> Submit support request</>}
                    </button>
                  </form>
                </section>
                <section className="delivery-support-requests" aria-labelledby="delivery-support-requests-title">
                  <div className="delivery-support-list-heading">
                    <div className="delivery-support-section-heading">
                      <span className="delivery-support-eyebrow">REQUEST ACTIVITY</span>
                      <h2 id="delivery-support-requests-title">My support requests</h2>
                    </div>
                    <span>{supportTickets.length} request{supportTickets.length === 1 ? '' : 's'}</span>
                  </div>
                  {supportTickets.length ? (
                    <>
                      <div className="delivery-support-browse">
                        <input
                          type="search"
                          value={supportSearch}
                          onChange={(event) => {
                            setSupportSearch(event.target.value);
                            setSupportPage(1);
                          }}
                          placeholder="Search by topic, message, ID or detail..."
                          aria-label="Search support requests"
                        />
                      </div>
                      <div className="delivery-support-filters" role="group" aria-label="Filter support requests by status">
                        {([
                          ['ALL', 'All'],
                          ['OPEN', 'Open'],
                          ['IN_PROGRESS', 'In Progress'],
                          ['RESOLVED', 'Resolved'],
                        ] as const).map(([value, label]) => (
                          <button
                            type="button"
                            key={value}
                            className={supportStatusFilter === value ? 'is-active' : ''}
                            aria-pressed={supportStatusFilter === value}
                            onClick={() => {
                              setSupportStatusFilter(value);
                              setSupportPage(1);
                            }}
                          >
                            {label}
                          </button>
                        ))}
                        {filteredSupportTickets.length > 0 && (
                          <span className="delivery-support-result-count">
                            Showing {(currentSupportPage - 1) * supportPageSize + 1}–{Math.min(currentSupportPage * supportPageSize, filteredSupportTickets.length)} of {filteredSupportTickets.length}
                          </span>
                        )}
                      </div>
                      {visibleSupportTickets.length ? (
                        <div className="delivery-order-list delivery-support-list">
                          {visibleSupportTickets.map((ticket) => (
                            <article className={`delivery-order-card delivery-support-ticket${expandedSupportTicketId === ticket.id ? ' is-expanded' : ''}`} key={ticket.id}>
                              <button
                                type="button"
                                className="delivery-support-ticket-toggle"
                                aria-expanded={expandedSupportTicketId === ticket.id}
                                aria-controls={`delivery-support-details-${ticket.id}`}
                                onClick={() => setExpandedSupportTicketId((current) => current === ticket.id ? null : ticket.id)}
                              >
                                <span className="delivery-order-top">
                                  <span className="delivery-support-ticket-heading">
                                    <strong>{statusLabel(ticket.category)}</strong>
                                    <span className="delivery-support-ticket-id">#{ticket.id.slice(0, 8).toUpperCase()}</span>
                                  </span>
                                  <span className="delivery-support-ticket-meta">
                                    <span className={`delivery-support-status ${ticket.status.toLowerCase()}`}>{statusLabel(ticket.status)}</span>
                                    <time dateTime={ticket.createdAt}>{dateTime(ticket.createdAt)}</time>
                                  </span>
                                </span>
                              </button>
                              <p className="delivery-support-ticket-preview">{text(ticket.message, 'No details provided.')}</p>
                              <div className="delivery-support-ticket-footer">
                                {ticket.resourceId ? (
                                  <span className="delivery-support-order-ref">
                                    <span aria-hidden="true">◇</span>
                                    {orders.find((order) => order.id === ticket.resourceId)?.publicId || ticket.resourceId}
                                    {orders.find((order) => order.id === ticket.resourceId) && (
                                      <> · {statusLabel(orders.find((order) => order.id === ticket.resourceId)?.status)}</>
                                    )}
                                  </span>
                                ) : <span className="delivery-support-order-ref">No delivery linked</span>}
                                <button
                                  type="button"
                                  className="delivery-support-view-details"
                                  aria-expanded={expandedSupportTicketId === ticket.id}
                                  aria-controls={`delivery-support-details-${ticket.id}`}
                                  onClick={() => setExpandedSupportTicketId((current) => current === ticket.id ? null : ticket.id)}
                                >
                                  {expandedSupportTicketId === ticket.id ? 'Hide details' : 'View details'} <span aria-hidden="true">›</span>
                                </button>
                              </div>
                              <div
                                className="delivery-support-ticket-expanded"
                                id={`delivery-support-details-${ticket.id}`}
                                hidden={expandedSupportTicketId !== ticket.id}
                              >
                                <div className="delivery-support-ticket-message">
                                  <strong>Your message</strong>
                                  <p>{text(ticket.message, 'No details provided.')}</p>
                                </div>
                                {ticket.response && <div className="delivery-support-response"><strong>Support response</strong><p>{ticket.response}</p></div>}
                                {!!ticket.attachments?.length && (
                                  <div className="delivery-support-ticket-attachments">
                                    <strong>Attachments</strong>
                                    {ticket.attachments.map((attachment) => (
                                      <button
                                        type="button"
                                        key={attachment.id}
                                        onClick={() => void downloadSupportAttachment(ticket.id, attachment)}
                                      >
                                        {attachment.fileName} <span>({(attachment.size / (1024 * 1024)).toFixed(1)} MB)</span>
                                      </button>
                                    ))}
                                  </div>
                                )}
                                <dl className="delivery-support-ticket-details">
                                  <div><dt>Request ID</dt><dd>{ticket.id}</dd></div>
                                  {ticket.resourceId && <div><dt>Related delivery</dt><dd>{orders.find((order) => order.id === ticket.resourceId)?.publicId || ticket.resourceId}</dd></div>}
                                </dl>
                              </div>
                            </article>
                          ))}
                        </div>
                      ) : (
                        <div className="delivery-support-no-results">
                          <p>{supportSearch ? `No requests match “${supportSearch}”.` : `No ${supportStatusFilter === 'IN_PROGRESS' ? 'in progress' : supportStatusFilter.toLowerCase()} requests found.`}</p>
                          <button
                            type="button"
                            className="delivery-text-button"
                            onClick={() => {
                              setSupportSearch('');
                              setSupportStatusFilter('ALL');
                              setSupportPage(1);
                            }}
                          >
                            Clear filters
                          </button>
                        </div>
                      )}
                      {supportPageCount > 1 && (
                        <nav className="delivery-support-pagination" aria-label="Support request pages">
                          <button type="button" className="delivery-secondary" onClick={() => setSupportPage((page) => Math.max(1, page - 1))} disabled={currentSupportPage === 1}>Previous</button>
                          <button type="button" className="delivery-secondary" onClick={() => setSupportPage((page) => Math.min(supportPageCount, page + 1))} disabled={currentSupportPage === supportPageCount}>Next</button>
                        </nav>
                      )}
                    </>
                  ) : (
                    <Empty title="No support requests yet" copy="Submit a request and its status will appear here." />
                  )}
                </section>
              </div>
            </>
          )}

          {tab === 'notifications' && (
            <>
              <div className="delivery-page-heading">
                <div>
                  <h1>Notifications</h1>
                  <p>{unreadNotifications} unread · Updates refresh while this page is open.</p>
                </div>
                <div className="delivery-notification-actions">
                  {notifications.length > 0 && <button className="delivery-notification-clear" onClick={() => void clearAllNotifications()} disabled={clearingNotifications}>
                    {clearingNotifications ? 'Clearing…' : 'Clear all notifications'}
                  </button>}
                </div>
              </div>
              {notificationError && <p className="delivery-error delivery-message" role="alert">{notificationError}<button onClick={() => void loadNotifications()}>Retry</button></p>}
              {notifications.length ? (
                <div className="delivery-order-list">
                  {notifications.map((item) => (
                    <article className={`delivery-order-card delivery-notification-card${item.readAt ? '' : ' is-unread'}`} key={item.id}>
                      <div className="delivery-order-top">
                        <h3>{item.title}</h3>
                        <time dateTime={item.createdAt}>{dateTime(item.createdAt)}</time>
                      </div>
                      <p>{item.message}</p>
                      <div className="delivery-card-actions">
                        {item.resourceType === 'Order' && item.resourceId && (
                          item.type !== 'ORDER_PAYMENT_CONFIRMED' || orders.some((o) => o.id === item.resourceId) ? (
                            <button className="delivery-secondary" onClick={() => { void markNotificationRead(item); setTab('deliveries'); setSelectedOrderId(item.resourceId!); window.history.pushState(null, '', `${deliveryBasePath}deliveries`); }}>
                              View delivery
                            </button>
                          ) : (
                            <span className="delivery-notification-read-label">Preparing at pharmacy · Pickup pending</span>
                          )
                        )}
                        <button className="delivery-secondary delivery-notification-delete" onClick={() => void clearNotification(item)} disabled={clearingNotifications} aria-label={`Clear notification: ${item.title}`}>Clear</button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <Empty title="You’re all caught up" copy="New assignments and delivery changes will appear here." />
              )}
            </>
          )}

          {tab === 'profile' && (
            <>
              <div className="delivery-page-heading">
                <div>
                  <h1>{registrationSetup ? profile?.registrationStatus === 'APPROVED' ? 'Application approved' : profile?.registrationStatus === 'REJECTED' ? 'Application declined' : registrationSubmitted || profile?.registrationRequired === false ? 'Application submitted' : 'Complete your profile' : 'Profile'}</h1>
                  <p>{registrationSetup ? profile?.registrationStatus === 'APPROVED' ? 'Your verification is complete. Sign in again to use delivery features.' : profile?.registrationStatus === 'REJECTED' ? 'Your verification was declined. Contact ZIVIPLUS support for assistance.' : registrationSubmitted || profile?.registrationRequired === false ? 'Your details are with our team for verification. We’ll notify you here when they have been reviewed.' : 'Submit the required details for verification. Other features unlock after approval.' : 'Manage your profile, contact details, and account settings.'}</p>
                </div>
              </div>
              {registrationSetup ? (profile?.registrationStatus === 'APPROVED' ? <div className="delivery-profile-card delivery-registration-pending" role="status">
                <span aria-hidden="true"><InlineIcon name="check" size={18} /></span>
                <div><h2>Delivery partner verification approved</h2><p>Your account is ready. Sign out and sign in again to access delivery features.</p><button className="delivery-secondary" type="button" onClick={() => void signOut()}>Sign in to continue</button></div>
              </div> : profile?.registrationStatus === 'REJECTED' ? <div className="delivery-profile-card delivery-registration-pending" role="status">
                <span aria-hidden="true">!</span>
                <div><h2>Delivery partner verification declined</h2><p>Please contact ZIVIPLUS support for assistance.</p></div>
              </div> : registrationSubmitted || profile?.registrationRequired === false ? <div className="delivery-profile-card delivery-registration-pending" role="status">
                <span aria-hidden="true"><InlineIcon name="check" size={18} /></span>
                <div><h2>Application submitted</h2><p>Your profile and documents are being reviewed by our team. We’ll notify you here when your application has been reviewed.</p></div>
              </div> : registrationSetupForm) : <form className="delivery-profile-card delivery-profile-form" onSubmit={(event) => { event.preventDefault(); void saveProfile(); }}>
                <div className="delivery-profile-heading">
                  <div className="delivery-profile-photo">
                    <input ref={profilePhotoInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(event) => {
                      chooseProfilePhoto(event.target.files?.[0]);
                      event.currentTarget.value = '';
                    }} aria-label="Choose profile photo" />
                    <button className="delivery-profile-photo-button" type="button" onClick={() => profilePhotoInput.current?.click()} aria-label={selectedProfilePhoto ? 'Choose a different profile photo' : 'Edit profile photo'}>
                      {profilePhotoPreview ? <img src={profilePhotoPreview} alt="" /> : <span>{initials(profile?.name)}</span>}
                      <span className="delivery-profile-photo-edit" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" width="16" height="16"><path d="M4.5 8A2.5 2.5 0 0 1 7 5.5h2l1.4-1.8h3.2L15 5.5h2A2.5 2.5 0 0 1 19.5 8v8.5A2.5 2.5 0 0 1 17 19H7a2.5 2.5 0 0 1-2.5-2.5V8Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/><circle cx="12" cy="12" r="3.3" stroke="currentColor" strokeWidth="1.7"/></svg>
                      </span>
                    </button>
                  </div>
                  <div className="delivery-profile-identity">
                    <h2>{profile?.name || 'Delivery partner'}</h2>
                    <p>{profile?.active ? 'Active account' : 'Account unavailable'} · {profile?.available ? 'Online' : 'Offline'}</p>
                  </div>
                </div>
                {selectedProfilePhoto && <div className="delivery-profile-photo-actions">
                  <span>JPG, PNG, or WebP · maximum 5 MB</span>
                  <div>
                    <button className="delivery-secondary" type="button" onClick={cancelProfilePhotoChange} disabled={busy}>Cancel</button>
                    <button className="delivery-primary" type="button" disabled={busy} onClick={() => void saveProfilePhoto()}>{busy ? 'Saving…' : 'Save photo'}</button>
                  </div>
                </div>}
                {!selectedProfilePhoto && profile?.profilePhotoUrl && <button className="delivery-profile-photo-remove" type="button" disabled={busy} onClick={() => void removeProfilePhoto()}>Remove photo</button>}
                <div className="delivery-profile-sections">
                  <div className="delivery-profile-section">
                    <div className="delivery-profile-section-heading"><h2>Personal information</h2></div>
                    <div className="delivery-profile-fields">
                      <label>Full name<input required minLength={2} maxLength={120} value={profileDraft.name} onChange={(event) => setProfileDraft((draft) => ({ ...draft, name: event.target.value }))} /></label>
                      <label>Phone number<input required type="tel" value={profileDraft.phone} onChange={(event) => setProfileDraft((draft) => ({ ...draft, phone: event.target.value }))} /></label>
                      <label className="delivery-profile-wide">Email address<input disabled readOnly value={profile?.email || ''} /><small>Email is read-only. Contact support if it needs to be changed.</small></label>
                    </div>
                  </div>
                  <div className="delivery-profile-section">
                    <div className="delivery-profile-section-heading"><h2>Address</h2></div>
                    <div className="delivery-profile-fields">
                      <label className="delivery-profile-wide">Address line<input required minLength={3} maxLength={200} value={profileDraft.addressLine1} onChange={(event) => setProfileDraft((draft) => ({ ...draft, addressLine1: event.target.value }))} /></label>
                      <label>Area<input required minLength={2} maxLength={100} value={profileDraft.area} onChange={(event) => setProfileDraft((draft) => ({ ...draft, area: event.target.value }))} /></label>
                      <label>City<input required minLength={2} maxLength={100} value={profileDraft.city} onChange={(event) => setProfileDraft((draft) => ({ ...draft, city: event.target.value }))} /></label>
                      <label>State<input required minLength={2} maxLength={100} value={profileDraft.state} onChange={(event) => setProfileDraft((draft) => ({ ...draft, state: event.target.value }))} /></label>
                      <label>6-digit PIN code<input required inputMode="numeric" maxLength={6} value={profileDraft.postalCode} onChange={(event) => setProfileDraft((draft) => ({ ...draft, postalCode: event.target.value.replace(/\D/g, '').slice(0, 6) }))} /></label>
                    </div>
                  </div>
                  <div className="delivery-profile-section">
                    <div className="delivery-profile-section-heading"><h2>Delivery details</h2></div>
                    <div className="delivery-profile-fields">
                      <label>Vehicle type<select required value={profileDraft.vehicleType} onChange={(event) => setProfileDraft((draft) => ({ ...draft, vehicleType: event.target.value as VehicleType }))}>{profileDraft.vehicleType === 'CYCLE' && <option value="CYCLE">Legacy cycle (choose a replacement)</option>}<option value="E_BIKE">E-bike</option><option value="TWO_WHEELER">Two-wheeler</option></select></label>
                      <label>Partner ID<input readOnly disabled value={profile?.id || ''} /></label>
                    </div>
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
                <p className="delivery-status">
                  {selectedAssignment?.status === 'REJECTED' ? 'Ignored' : statusLabel(selectedOrder.status)}
                </p>
                <OrderDetails order={selectedOrder} />

                {selectedAssignment?.status === 'REJECTED' ? (
                  <p className="delivery-profile-note">
                    You ignored this delivery offer on {new Date(selectedAssignment.assignedAt || selectedOrder.updatedAt).toLocaleString()}.
                  </p>
                ) : (
                  (['READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'READY'].includes(selectedOrder.status) && selectedAssignment?.status !== 'ACCEPTED') && (
                    <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                      <button className="delivery-primary" disabled={busy} onClick={() => void decideAssignment(selectedOrder, 'accept')}>
                        ACCEPT DELIVERY
                      </button>
                      <button className="delivery-secondary" disabled={busy} onClick={() => { void decideAssignment(selectedOrder, 'reject'); setSelectedOrderId(''); }}>
                        Ignore
                      </button>
                    </div>
                  )
                )}
                {['APPROVED', 'PREPARING'].includes(selectedOrder.status) && selectedAssignment?.status === 'ACCEPTED' && <p className="delivery-profile-note">You accepted this delivery. The pharmacy is preparing the order; pickup actions will be available when it is ready.</p>}
                {(['READY', 'DELIVERY_ACCEPTED', 'WAITING_FOR_DELIVERY_PARTNER'].includes(selectedOrder.status) || selectedAssignment?.status === 'ACCEPTED') && !['PICKED_UP', 'OUT_FOR_DELIVERY', 'IN_DELIVERY', 'DELIVERED'].includes(selectedOrder.status) && (
                  <>
                    {selectedAssignment?.status === 'ACCEPTED' && (
                      <button className="delivery-secondary" disabled={busy} onClick={() => void confirmAssignmentStage(selectedOrder, 'arrive')}>Confirm arrival at pharmacy</button>
                    )}
                    <button className="delivery-primary" disabled={busy} onClick={() => void updateStatus(selectedOrder, 'IN_DELIVERY')}>Inspect package & confirm handover</button>
                  </>
                )}
                {selectedOrder.status === 'PICKED_UP' && (
                  <button className="delivery-primary" disabled={busy} onClick={() => void startOutForDelivery(selectedOrder)}>
                    Start delivery (Out for delivery)
                  </button>
                )}
                {['OUT_FOR_DELIVERY', 'IN_DELIVERY'].includes(selectedOrder.status) && (
                  <>
                    <button className="delivery-secondary" onClick={() => startTracking(selectedOrder)}>{trackingOrderId === selectedOrder.id ? 'Location sharing active' : 'Share location for this delivery'}</button>
                    <button className="delivery-primary" disabled={busy} onClick={() => void updateStatus(selectedOrder, 'DELIVERED')}>Complete delivery</button>
                    <button className="delivery-secondary" disabled={busy} onClick={() => void updateStatus(selectedOrder, 'FAILED_DELIVERY')}>Report delivery issue</button>
                  </>
                )}
                {selectedOrder.status === 'FAILED_DELIVERY' && ['PACKAGE_DAMAGED', 'PACKAGE_MISSING'].includes(selectedOrder.deliveryAttempts?.[0]?.reason || '') && (
                  <button className="delivery-primary" disabled={busy} onClick={() => void returnDamagedPackage(selectedOrder)}>Confirm return to pharmacy</button>
                )}
              </section>
            </div>
          )}

          {/* Earning Record Details Modal */}
          {selectedEarningRecord && (
            <div className="delivery-modal-backdrop earnings-drawer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedEarningRecord(null); }}>
              <section className="delivery-detail-modal earnings-detail-drawer" role="dialog" aria-modal="true" aria-label="Earning credit details">
                <button className="delivery-close" onClick={() => setSelectedEarningRecord(null)} aria-label="Close earning details">×</button>
                <span className="earnings-eyebrow">EARNING CREDIT DETAILS</span>
                <h2>{selectedEarningRecord.orderReference}</h2>
                <div className="earnings-receipt-total">
                  <span className={`earnings-status-badge ${selectedEarningRecord.status === 'DISPUTED' ? 'is-disputed' : selectedEarningRecord.status === 'SETTLED' ? 'is-settled' : 'is-pending'}`}>{earningsStatusLabel(selectedEarningRecord.status)}</span>
                  <strong>{formatMoney(selectedEarningRecord.currency, selectedEarningRecord.amount)}</strong>
                </div>
                <dl className="earnings-receipt-list">
                  <div><dt>Pickup pharmacy</dt><dd>{selectedEarningRecord.orderDetails?.pickupPharmacy || 'Not recorded'}</dd></div>
                  <div><dt>Drop-off distance</dt><dd>Not recorded in the ledger</dd></div>
                  <div><dt>Delivery charge</dt><dd>{selectedEarningRecord.orderDetails?.deliveryCharge != null ? formatMoney(selectedEarningRecord.currency, selectedEarningRecord.orderDetails.deliveryCharge) : 'Not itemized separately'}</dd></div>
                  <div><dt>Tip / bonus</dt><dd>Not itemized in the ledger</dd></div>
                  <div><dt>Settlement status</dt><dd>{earningsStatusLabel(selectedEarningRecord.status)}</dd></div>
                  <div><dt>Payout batch</dt><dd>{selectedEarningRecord.payoutReference || 'Pending settlement batch'}</dd></div>
                  <div><dt>Credited at</dt><dd>{dateTime(selectedEarningRecord.createdAt)}</dd></div>
                  {selectedEarningRecord.settledAt && <div><dt>Settled at</dt><dd>{dateTime(selectedEarningRecord.settledAt)}</dd></div>}
                  <div><dt>Ledger ID</dt><dd>{selectedEarningRecord.id}</dd></div>
                  {selectedEarningRecord.note && <div><dt>Ledger note</dt><dd>{selectedEarningRecord.note}</dd></div>}
                </dl>
                <div className="earnings-receipt-actions">
                  {orders.some((o) => o.id === selectedEarningRecord.orderId || o.publicId === selectedEarningRecord.orderReference || o.id === selectedEarningRecord.orderReference) && (
                    <button
                      type="button"
                      className="earnings-export-button"
                      onClick={() => {
                        const matched = orders.find((o) => o.id === selectedEarningRecord.orderId || o.publicId === selectedEarningRecord.orderReference || o.id === selectedEarningRecord.orderReference);
                        if (matched) {
                          setSelectedEarningRecord(null);
                          setSelectedOrderId(matched.id);
                        }
                      }}
                    >
                      View associated order details
                    </button>
                  )}
                  {selectedEarningRecord.status !== 'DISPUTED' && (
                    <button
                      type="button"
                      className="earnings-dispute-button"
                      onClick={() => {
                        const rec = selectedEarningRecord;
                        setSelectedEarningRecord(null);
                        setDisputeModalTarget({ earningId: rec.id, reference: rec.orderReference });
                      }}
                    >
                      Dispute credit
                    </button>
                  )}
                </div>
              </section>
            </div>
          )}

          {/* Payout Details Modal */}
          {selectedPayoutRecord && (
            <div className="delivery-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedPayoutRecord(null); }}>
              <section className="delivery-detail-modal">
                <button className="delivery-close" onClick={() => setSelectedPayoutRecord(null)} aria-label="Close payout details">×</button>
                <span className="delivery-eyebrow">PAYOUT DETAILS</span>
                <h2>{selectedPayoutRecord.payoutReference}</h2>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', margin: '4px 0' }}>
                  <span className={`delivery-status status-${selectedPayoutRecord.status.toLowerCase()}`}>
                    {statusLabel(selectedPayoutRecord.status)}
                  </span>
                  <strong className="delivery-payout-amount" style={{ fontSize: 18 }}>
                    {selectedPayoutRecord.currency} {selectedPayoutRecord.amount.toFixed(2)}
                  </strong>
                </div>
                <dl className="delivery-profile-card" style={{ border: 'none', padding: 0, margin: '10px 0' }}>
                  <div><dt>Payout Reference</dt><dd>{selectedPayoutRecord.payoutReference}</dd></div>
                  <div><dt>Total Amount</dt><dd>{selectedPayoutRecord.currency} {selectedPayoutRecord.amount.toFixed(2)}</dd></div>
                  <div><dt>Status</dt><dd>{selectedPayoutRecord.status}</dd></div>
                  <div><dt>Payment method</dt><dd>{selectedPayoutRecord.status === 'PAID' ? selectedPayoutRecord.method === 'CASH' ? 'Cash' : 'Bank transfer' : 'Pending confirmation'}</dd></div>
                  <div><dt>Settlement / receipt reference</dt><dd>{selectedPayoutRecord.settlementReference || (selectedPayoutRecord.method === 'CASH' && selectedPayoutRecord.status === 'PAID' ? 'No receipt recorded' : 'Pending confirmation')}</dd></div>
                  <div><dt>Created Date</dt><dd>{new Date(selectedPayoutRecord.createdAt).toLocaleString()}</dd></div>
                  <div><dt>Settled Date</dt><dd>{selectedPayoutRecord.paidAt ? new Date(selectedPayoutRecord.paidAt).toLocaleString() : 'Not yet settled'}</dd></div>
                </dl>
                {['PENDING', 'PROCESSING', 'PAID'].includes(selectedPayoutRecord.status) && (
                  <div style={{ marginTop: 12 }}>
                    <button
                      className="delivery-secondary"
                      onClick={() => {
                        const p = selectedPayoutRecord;
                        setSelectedPayoutRecord(null);
                        setDisputeModalTarget({ payoutId: p.id, reference: p.payoutReference });
                      }}
                    >
                      Dispute this payout
                    </button>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* Dispute Details Modal */}
          {selectedDisputeRecord && (
            <div className="delivery-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedDisputeRecord(null); }}>
              <section className="delivery-detail-modal">
                <button className="delivery-close" onClick={() => setSelectedDisputeRecord(null)} aria-label="Close dispute details">×</button>
                <span className="delivery-eyebrow">DISPUTE DETAILS</span>
                <h2>{selectedDisputeRecord.reason.replaceAll('_', ' ')}</h2>
                <div style={{ margin: '4px 0' }}>
                  <span className={`dispute-badge ${selectedDisputeRecord.status.toLowerCase()}`}>
                    {selectedDisputeRecord.status}
                  </span>
                </div>
                <dl className="delivery-profile-card" style={{ border: 'none', padding: 0, margin: '10px 0' }}>
                  <div><dt>Reason</dt><dd>{selectedDisputeRecord.reason.replaceAll('_', ' ')}</dd></div>
                  <div><dt>Description</dt><dd style={{ whiteSpace: 'pre-wrap' }}>{selectedDisputeRecord.description}</dd></div>
                  <div><dt>Submitted Date</dt><dd>{new Date(selectedDisputeRecord.createdAt).toLocaleString()}</dd></div>
                  {selectedDisputeRecord.resolvedAt && <div><dt>Resolved Date</dt><dd>{new Date(selectedDisputeRecord.resolvedAt).toLocaleString()}</dd></div>}
                </dl>
                {selectedDisputeRecord.resolutionNotes && (
                  <div className="handling-banner" style={{ marginTop: 10 }}>
                    <strong>Admin resolution notes:</strong>
                    <p style={{ margin: '4px 0 0' }}>{selectedDisputeRecord.resolutionNotes}</p>
                  </div>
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
                    <InlineIcon name="thermometer" size={15} /> Cold Chain Item · Temperature Monitoring Required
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
                        className="delivery-modal-field"
                      />
                      <small className="delivery-modal-hint">Record temperature reading from cold bag or pharmacy thermometer.</small>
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
              <section className="delivery-detail-modal earnings-dispute-modal" role="dialog" aria-modal="true" aria-labelledby="earnings-dispute-title">
                <button className="delivery-close" onClick={() => setDisputeModalTarget(null)} aria-label="Close dispute">×</button>
                <span className="earnings-eyebrow">EARNINGS DISPUTE</span>
                <h2 id="earnings-dispute-title">Dispute: {disputeModalTarget.reference}</h2>
                <p>Raise an inquiry with ZIVIPLUS accounts operations regarding this payment record.</p>

                <form onSubmit={(event) => void submitEarningsDispute(event)} className="earnings-dispute-form">
                  <label>
                    <span>Dispute reason</span>
                    <select value={disputeReason} onChange={(event) => setDisputeReason(event.currentTarget.value as DisputeReason)}>
                      <option value="MISSING_BONUS">Missing bonus</option>
                      <option value="INCORRECT_DISTANCE">Incorrect distance</option>
                      <option value="DELAYED_SETTLEMENT">Delayed settlement</option>
                      <option value="INCORRECT_AMOUNT">Incorrect amount</option>
                      <option value="MISSING_PAYOUT">Missing payout credit</option>
                      <option value="OTHER">Other inquiry</option>
                    </select>
                  </label>

                  <label>
                    <span>Explanation & reference details</span>
                    <textarea
                      required
                      minLength={5}
                      maxLength={2000}
                      rows={4}
                      value={disputeDescription}
                      onChange={(e) => setDisputeDescription(e.target.value)}
                      placeholder="Explain the discrepancy and any supporting transaction details..."
                    />
                  </label>

                  <div className="earnings-dispute-actions">
                    <button type="submit" className="earnings-export-button" disabled={disputeDescription.trim().length < 5 || busy}>
                      {busy ? 'Submitting…' : 'Submit dispute'}
                    </button>
                    <button type="button" className="earnings-secondary-button" onClick={() => setDisputeModalTarget(null)}>
                      Cancel
                    </button>
                  </div>
                </form>
              </section>
            </div>
          )}

          {/* Complete Delivery (OTP verification) Modal */}
          {completeDeliveryOrder && (
            <div
              className="delivery-modal-backdrop"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget && !busy) setCompleteDeliveryOrder(null);
              }}
            >
              <section className="delivery-detail-modal">
                <button
                  className="delivery-close"
                  onClick={() => setCompleteDeliveryOrder(null)}
                  disabled={busy}
                  aria-label="Close"
                >
                  ×
                </button>
                <span className="delivery-eyebrow">CONFIRM CUSTOMER HANDOFF</span>
                <h2>Complete delivery · {completeDeliveryOrder.publicId}</h2>
                <p>Enter the six-digit delivery code from the customer's ZIVIPLUS order tracking screen to verify handoff.</p>

                <div className="delivery-completion-summary" style={{ padding: '12px 16px', borderRadius: 8, margin: '12px 0', fontSize: 13 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span className="delivery-summary-label">Customer</span>
                    <strong>{completeDeliveryOrder.customer?.name || 'Customer'}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span className="delivery-summary-label">Drop-off Address</span>
                    <span className="delivery-summary-value">
                      {[completeDeliveryOrder.address?.line1, completeDeliveryOrder.address?.area, completeDeliveryOrder.address?.city].filter(Boolean).join(', ') || 'Customer address'}
                    </span>
                  </div>
                  {completeDeliveryOrder.customer?.phone && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <span className="delivery-summary-label">Contact Phone</span>
                      <strong>{completeDeliveryOrder.customer.phone}</strong>
                    </div>
                  )}
                  {completeDeliveryOrder.paymentMethod === 'COD' && (
                    <div className="delivery-summary-cod" style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, paddingTop: 6 }}>
                      <span>Collect Cash on Delivery (COD):</span>
                      <span>₹{completeDeliveryOrder.finalTotal || '0'}</span>
                    </div>
                  )}
                </div>

                {completionError && (
                  <p className="delivery-error delivery-message" role="alert" style={{ margin: '10px 0' }}>
                    {completionError}
                  </p>
                )}
                {resendOtpSuccess && (
                  <p className="delivery-notice delivery-message delivery-resend-success" role="status" style={{ margin: '10px 0' }}>
                    <InlineIcon name="check" size={15} /> {resendOtpSuccess}
                  </p>
                )}

                <form onSubmit={(event) => void submitCompleteDelivery(event)} style={{ display: 'grid', gap: 14 }}>
                  <div style={{ display: 'grid', gap: 8 }}>
                    <span className="delivery-modal-label">
                      6-Digit Customer Delivery Code (OTP)
                    </span>
                    <div style={{ display: 'flex', justifyContent: 'center', padding: '4px 0' }}>
                      <CodeSlots
                        length={6}
                        value={deliveryOtpInput}
                        status={deliveryOtpStatus}
                        disabled={busy}
                        autoFocus
                        ariaLabel="6-digit customer delivery verification code"
                        slotSize={44}
                        gap={6}
                        radius={12}
                        onChange={(code) => {
                          setDeliveryOtpInput(code);
                          if (deliveryOtpStatus !== 'idle') setDeliveryOtpStatus('idle');
                          if (completionError) setCompletionError('');
                        }}
                      />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 2 }}>
                      <small className="delivery-modal-hint">
                        Ask the customer for the 6-digit code shown in their app or SMS.
                      </small>
                      <button
                        type="button"
                        onClick={() => void resendCustomerDeliveryCode(completeDeliveryOrder.id)}
                        disabled={refreshingOtp || busy}
                        className="delivery-resend-otp"
                      >
                        {refreshingOtp ? 'Sending code…' : <><InlineIcon name="refresh" size={13} /> Resend OTP to customer</>}
                      </button>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
                    <button
                      type="submit"
                      className="delivery-primary"
                      disabled={busy || deliveryOtpInput.length !== 6}
                      style={{ flex: 1, minHeight: 44, fontWeight: 700 }}
                    >
                      {busy ? 'Verifying OTP…' : 'Confirm & complete delivery'}
                    </button>
                    <button
                      type="button"
                      className="delivery-secondary"
                      disabled={busy}
                      onClick={() => setCompleteDeliveryOrder(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </section>
            </div>
          )}

          {/* Report Delivery Issue Modal */}
          {issueOrder && (
            <div
              className="delivery-modal-backdrop"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget && !busy) setIssueOrder(null);
              }}
            >
              <section className="delivery-detail-modal">
                <button
                  className="delivery-close"
                  onClick={() => setIssueOrder(null)}
                  disabled={busy}
                  aria-label="Close"
                >
                  ×
                </button>
                <span className="delivery-eyebrow">DELIVERY EXCEPTION</span>
                <h2>Report delivery issue · {issueOrder.publicId}</h2>
                <p>Record an issue preventing this order from being delivered to the customer.</p>

                {issueError && (
                  <p className="delivery-error delivery-message" role="alert" style={{ margin: '10px 0' }}>
                    {issueError}
                  </p>
                )}

                <form onSubmit={(event) => void submitDeliveryIssue(event)} style={{ display: 'grid', gap: 14 }}>
                  <label className="delivery-modal-form-label">
                    <span>Reason for Failure</span>
                    <select
                      value={issueReason}
                      onChange={(e) => setIssueReason(e.target.value)}
                      required
                      className="delivery-modal-field"
                    >
                      <option value="CUSTOMER_UNAVAILABLE">Customer unavailable / unreachable</option>
                      <option value="INCORRECT_ADDRESS">Incorrect / incomplete delivery address</option>
                      <option value="CUSTOMER_REFUSED">Customer refused delivery</option>
                      <option value="OTP_FAILURE">OTP failure / customer cannot provide code</option>
                      <option value="PACKAGE_DAMAGED">Package damaged (return to pharmacy)</option>
                      <option value="PACKAGE_MISSING">Package missing</option>
                      <option value="OTHER">Other exception</option>
                    </select>
                  </label>

                  <label className="delivery-modal-form-label">
                    <span>Additional Notes (Optional)</span>
                    <textarea
                      value={issueNote}
                      onChange={(e) => setIssueNote(e.target.value)}
                      placeholder="Add details about the delivery issue..."
                      rows={3}
                      className="delivery-modal-field"
                    />
                  </label>

                  <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
                    <button
                      type="submit"
                      className="delivery-primary"
                      disabled={busy}
                      style={{ flex: 1, minHeight: 44, background: '#dc2626', borderColor: '#dc2626', color: '#fff', fontWeight: 700 }}
                    >
                      {busy ? 'Reporting…' : 'Submit issue report'}
                    </button>
                    <button
                      type="button"
                      className="delivery-secondary"
                      disabled={busy}
                      onClick={() => setIssueOrder(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </section>
            </div>
          )}

          {/* Return Damaged Package Modal */}
          {returnOrder && (
            <div
              className="delivery-modal-backdrop"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget && !busy) setReturnOrder(null);
              }}
            >
              <section className="delivery-detail-modal">
                <button
                  className="delivery-close"
                  onClick={() => setReturnOrder(null)}
                  disabled={busy}
                  aria-label="Close"
                >
                  ×
                </button>
                <span className="delivery-eyebrow">RETURN TO PHARMACY</span>
                <h2>Confirm return · {returnOrder.publicId}</h2>
                <p>Confirm that this package has been physically handed back to the pharmacy staff. A pharmacy review will take place before any further dispatch.</p>

                <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
                  <button
                    type="button"
                    className="delivery-primary"
                    disabled={busy}
                    onClick={() => void confirmReturnDamagedPackage(returnOrder)}
                    style={{ flex: 1, minHeight: 44, fontWeight: 700 }}
                  >
                    {busy ? 'Recording return…' : 'Confirm return to pharmacy'}
                  </button>
                  <button
                    type="button"
                    className="delivery-secondary"
                    disabled={busy}
                    onClick={() => setReturnOrder(null)}
                  >
                    Cancel
                  </button>
                </div>
              </section>
            </div>
          )}
          </div>
          {registrationSetup && tab !== 'profile' && (
            <div className="delivery-feature-lock" role="status" aria-label="Feature locked until profile approval">
              <span className="delivery-feature-lock-icon" aria-hidden="true"><InlineIcon name="lock" size={18} /></span>
              <strong>Feature locked</strong>
              <p>Complete your profile and wait for verification to unlock delivery features.</p>
              <button className="delivery-primary" onClick={() => navigateTo('profile')}>Go to profile</button>
              <span className="delivery-feature-watermark" aria-hidden="true"><InlineIcon name="lock" size={18} /></span>
            </div>
          )}
        </div>
      </main>
      {photoToCrop && (
        <ProfilePhotoCropper
          file={photoToCrop}
          onCancel={() => setPhotoToCrop(null)}
          onApply={applyProfilePhotoCrop}
        />
      )}
    </div>
  );
}

type NursingVisit = {
  id: string;
  serviceType: string;
  scheduledAt: string;
  durationMinutes: number;
  status: 'REQUESTED' | 'CONFIRMED' | 'ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  customerNotes?: string | null;
  addressSnapshot: { line1?: string; area?: string; city?: string; postalCode?: string };
  quotedPrice?: string | number | null;
  customer: { name?: string | null; phone: string };
};
type NurseProfile = { id: string; name: string; phone: string; email?: string; specialties: string[]; serviceAreas: string[] };

function HomeNurseWorkspace({ token, onSignOut, darkMode, onToggleTheme }: { token: string; onSignOut: () => void; darkMode: boolean; onToggleTheme: () => void }) {
  const [profile, setProfile] = useState<NurseProfile | null>(null);
  const [visits, setVisits] = useState<NursingVisit[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let mounted = true;
    const loadVisits = async (showLoading = false) => {
      if (showLoading) setLoading(true);
      try {
        const [nurse, assignedVisits] = await Promise.all([
          request<NurseProfile>('/nursing/profile', token),
          request<NursingVisit[]>('/nursing/bookings', token),
        ]);
        if (mounted) { setProfile(nurse); setVisits(assignedVisits); setError(''); }
      } catch (cause) {
        if (mounted) setError(cause instanceof Error ? cause.message : 'Could not load nursing visits.');
      } finally { if (mounted) setLoading(false); }
    };
    void loadVisits(true);
    const timer = window.setInterval(() => void loadVisits(), 15_000);
    return () => { mounted = false; window.clearInterval(timer); };
  }, [token]);

  async function updateVisit(visit: NursingVisit) {
    if (busyId) return;
    const status = visit.status === 'ASSIGNED' ? 'IN_PROGRESS' : 'COMPLETED';
    setBusyId(visit.id); setError(''); setNotice('');
    try {
      await request(`/nursing/bookings/${visit.id}/status`, token, { method: 'PATCH', body: JSON.stringify({ status }) });
      setVisits((current) => current.map((item) => item.id === visit.id ? { ...item, status } : item));
      setNotice(status === 'IN_PROGRESS' ? 'Visit marked as started.' : 'Visit marked as completed.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not update visit status.'); }
    finally { setBusyId(''); }
  }

  const activeVisits = visits.filter((visit) => !['COMPLETED', 'CANCELLED'].includes(visit.status));
  const visitHistory = visits.filter((visit) => ['COMPLETED', 'CANCELLED'].includes(visit.status));
  const addressText = (visit: NursingVisit) => [visit.addressSnapshot?.line1, visit.addressSnapshot?.area, visit.addressSnapshot?.city, visit.addressSnapshot?.postalCode].filter(Boolean).join(', ');
  const renderVisit = (visit: NursingVisit) => <article className="nurse-visit-card" key={visit.id}>
    <div className="nurse-visit-main"><div className="nurse-visit-title"><h3>{visit.serviceType.replaceAll('_', ' ')}</h3><span className={`nurse-visit-status ${visit.status.toLowerCase()}`}>{visit.status.replaceAll('_', ' ')}</span></div>
      <p className="nurse-visit-datetime">{new Date(visit.scheduledAt).toLocaleString()} · {visit.durationMinutes} minutes</p>
      <div className="nurse-visit-patient"><strong>{visit.customer.name || 'Customer'}</strong><a href={`tel:${visit.customer.phone}`}>{visit.customer.phone}</a></div>
      <p className="nurse-visit-address">{addressText(visit) || 'Address unavailable'}</p>
      {visit.customerNotes && <p className="nurse-visit-notes">{visit.customerNotes}</p>}
    </div>
    {visit.status === 'ASSIGNED' && <button className="delivery-primary" disabled={busyId === visit.id} onClick={() => void updateVisit(visit)}>{busyId === visit.id ? 'Saving…' : 'Start visit'}</button>}
    {visit.status === 'IN_PROGRESS' && <button className="delivery-primary" disabled={busyId === visit.id} onClick={() => void updateVisit(visit)}>{busyId === visit.id ? 'Saving…' : 'Complete visit'}</button>}
  </article>;

  return <main className={`nurse-workspace${darkMode ? ' nurse-dark' : ''}`}>
    <header className="nurse-topbar"><div className="nurse-brand"><img src={mascotLogo} alt="" /><span><strong>ZIVIPLUS</strong><small>HOME NURSING</small></span></div><div className="nurse-account"><span>{profile?.name || 'Home nurse'}</span><button type="button" className="delivery-theme-toggle" aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'} title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'} onClick={onToggleTheme}><InlineIcon name={darkMode ? 'sun' : 'moon'} size={16} /></button><button className="delivery-secondary" onClick={onSignOut}>Sign out</button></div></header>
    <div className="nurse-content"><section className="nurse-welcome"><div><span className="nurse-eyebrow">NURSING WORKSPACE</span><h1>Your care visits</h1><p>Review only the visits assigned to your account and update their progress.</p></div><div className="nurse-welcome-icon" aria-hidden="true">✚</div></section>
      {error && <p className="nurse-alert error" role="alert">{error}</p>}{notice && <p className="nurse-alert success" role="status">{notice}</p>}
      <section className="nurse-profile-strip"><div><span>Specialties</span><strong>{profile?.specialties.join(' · ') || 'Nursing care'}</strong></div><div><span>Service areas</span><strong>{profile?.serviceAreas.join(' · ') || 'Assigned areas'}</strong></div><div><span>Active visits</span><strong>{activeVisits.length}</strong></div></section>
      <section className="nurse-visits-section"><div className="nurse-section-heading"><div><h2>Assigned visits</h2><p>Visit details are limited to work assigned to you.</p></div><button className="delivery-secondary" onClick={() => window.location.reload()}>Refresh</button></div>
        {loading ? <p className="nurse-empty">Loading your visits…</p> : activeVisits.length ? <div className="nurse-visit-list">{activeVisits.map(renderVisit)}</div> : <p className="nurse-empty">No active visits are assigned to you right now.</p>}
      </section>
      <section className="nurse-visits-section"><div className="nurse-section-heading"><div><h2>Visit history</h2><p>Completed and cancelled visits assigned to you.</p></div></div>
        {loading ? <p className="nurse-empty">Loading visit history…</p> : visitHistory.length ? <div className="nurse-visit-list">{visitHistory.map(renderVisit)}</div> : <p className="nurse-empty">No visit history yet.</p>}
      </section>
    </div>
  </main>;
}

function ProfilePhotoCropper({
  file,
  onCancel,
  onApply,
}: {
  file: File;
  onCancel: () => void;
  onApply: (file: File) => void;
}) {
  const [imageUrl, setImageUrl] = useState('');
  const [imageReady, setImageReady] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const imageRef = useRef<HTMLImageElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const dragStart = useRef<{ x: number; y: number; offsetX: number; offsetY: number } | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setImageUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !saving) onCancel();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onCancel, saving]);

  function clampOffset(x: number, y: number, nextZoom: number) {
    const size = viewportRef.current?.getBoundingClientRect().width || 280;
    const limit = size * (nextZoom - 1) / 2;
    return { x: Math.max(-limit, Math.min(limit, x)), y: Math.max(-limit, Math.min(limit, y)) };
  }

  async function applyCrop() {
    const image = imageRef.current;
    const viewport = viewportRef.current;
    if (!image || !viewport || !image.naturalWidth || !image.naturalHeight) {
      setError('The selected photo could not be loaded. Please choose another image.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const size = viewport.getBoundingClientRect().width;
      const baseScale = Math.max(size / image.naturalWidth, size / image.naturalHeight);
      const sourceSize = size / (baseScale * zoom);
      const sourceX = Math.max(0, Math.min(image.naturalWidth - sourceSize, (image.naturalWidth - sourceSize) / 2 - offset.x / (baseScale * zoom)));
      const sourceY = Math.max(0, Math.min(image.naturalHeight - sourceSize, (image.naturalHeight - sourceSize) / 2 - offset.y / (baseScale * zoom)));
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 512;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Photo editor is unavailable in this browser.');
      context.drawImage(image, sourceX, sourceY, sourceSize, sourceSize, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((result) => result ? resolve(result) : reject(new Error('Could not prepare the cropped photo.')), 'image/png');
      });
      onApply(new File([blob], 'profile-photo.png', { type: 'image/png' }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not prepare the cropped photo.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="delivery-modal-backdrop delivery-photo-crop-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !saving) onCancel();
    }}>
      <section className="delivery-photo-crop-modal" role="dialog" aria-modal="true" aria-labelledby="delivery-photo-crop-title">
        <div className="delivery-photo-crop-heading">
          <div>
            <h2 id="delivery-photo-crop-title">Adjust profile photo</h2>
            <p>Drag to position your photo inside the circle.</p>
          </div>
          <button type="button" className="delivery-close" onClick={onCancel} disabled={saving} aria-label="Close photo editor">×</button>
        </div>
        <div
          ref={viewportRef}
          className="delivery-photo-crop-viewport"
          onPointerDown={(event) => {
            if (saving) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            dragStart.current = { x: event.clientX, y: event.clientY, offsetX: offset.x, offsetY: offset.y };
          }}
          onPointerMove={(event) => {
            if (!dragStart.current) return;
            setOffset(clampOffset(dragStart.current.offsetX + event.clientX - dragStart.current.x, dragStart.current.offsetY + event.clientY - dragStart.current.y, zoom));
          }}
          onPointerUp={() => { dragStart.current = null; }}
          onPointerCancel={() => { dragStart.current = null; }}
          aria-label="Drag photo to adjust crop"
        >
          {imageUrl && <img ref={imageRef} src={imageUrl} alt="Photo crop preview" draggable={false} onLoad={() => setImageReady(true)} onError={() => setError('The selected photo could not be loaded. Please choose another image.')} style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})` }} />}
          <span className="delivery-photo-crop-guide" aria-hidden="true" />
        </div>
        <label className="delivery-photo-zoom">
          <span>Zoom</span>
          <input
            type="range"
            min="1"
            max="3"
            step="0.01"
            value={zoom}
            onChange={(event) => {
              const nextZoom = Number(event.target.value);
              setZoom(nextZoom);
              setOffset((current) => clampOffset(current.x, current.y, nextZoom));
            }}
          />
          <span>{zoom.toFixed(1)}×</span>
        </label>
        {error && <p className="delivery-error" role="alert">{error}</p>}
        <div className="delivery-photo-crop-actions">
          <button type="button" className="delivery-secondary" onClick={onCancel} disabled={saving}>Cancel</button>
          <button type="button" className="delivery-primary" onClick={() => void applyCrop()} disabled={saving || !imageReady}>{saving ? 'Preparing…' : 'Use this photo'}</button>
        </div>
      </section>
    </div>
  );
}

function Empty({ title, copy }: { title: string; copy: string }) {
  return (
    <div className="delivery-empty">
      <span><InlineIcon name="check" size={18} /></span>
      <b>{title}</b>
      <p>{copy}</p>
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
          <InlineIcon name="thermometer" size={15} /> Temperature-Controlled Delivery
        </div>
      )}
      {order.handlingInstructions && (
        <div className="handling-banner">
          <strong>Handling Instructions:</strong> {order.handlingInstructions}
        </div>
      )}
      {order.handoverTemperature !== null && order.handoverTemperature !== undefined && (
        <div className="delivery-temperature-reading">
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
        {(order.deliveryAssignments?.find((a) => a.active !== false && a.status !== 'EXPIRED') || order.deliveryAssignments?.[0])?.status === 'ASSIGNED' ? 'Offer received' : 'Accepted'} {new Date((order.deliveryAssignments?.find((a) => a.active !== false && a.status !== 'EXPIRED') || order.deliveryAssignments?.[0])?.assignedAt || order.createdAt).toLocaleString()}
      </p>
    </>
  );
}

function EarningsWeekChart({
  records,
  currency,
  daysCount,
  onDaysCountChange,
}: {
  records: EarningsRecord[];
  currency: string;
  daysCount: EarningsChartDays;
  onDaysCountChange: (days: EarningsChartDays) => void;
}) {
  const days = useMemo(() => {
    const today = new Date();
    const firstDay = new Date(today);
    firstDay.setHours(0, 0, 0, 0);
    firstDay.setDate(firstDay.getDate() - (daysCount - 1));
    const buckets = Array.from({ length: daysCount }, (_, index) => {
      const date = new Date(firstDay);
      date.setDate(firstDay.getDate() + index);
      return {
        date,
        label: daysCount === 7
          ? new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(date)
          : new Intl.DateTimeFormat(undefined, { day: 'numeric' }).format(date),
        amount: 0,
        deliveries: 0,
      };
    });

    for (const record of records) {
      const date = new Date(record.createdAt);
      if (Number.isNaN(date.getTime())) continue;
      const bucket = buckets.find((day) => day.date.toDateString() === date.toDateString());
      if (bucket) {
        bucket.amount += record.amount;
        bucket.deliveries += 1;
      }
    }

    return buckets;
  }, [records, daysCount]);
  const maxAmount = Math.max(0, ...days.map((day) => day.amount));
  const latestCreditDay = [...days].reverse().find((day) => day.amount > 0)?.date.toDateString();

  return (
    <section className="earnings-chart-card" aria-labelledby="delivery-earnings-chart-title">
      <div className="earnings-chart-heading">
        <div className="earnings-chart-title">
          <span className="earnings-eyebrow">CREDIT ACTIVITY</span>
          <h2 id="delivery-earnings-chart-title">Last {daysCount} days</h2>
          <p>Daily delivery credits</p>
        </div>
        <div className="earnings-chart-controls">
          <span className="earnings-currency-badge">{currency}</span>
          <div className="earnings-chart-toggle" role="group" aria-label="Chart date range">
            {([7, 30] as const).map((range) => (
              <button key={range} type="button" className={daysCount === range ? 'is-active' : ''} aria-pressed={daysCount === range} onClick={() => onDaysCountChange(range)}>{range} Days</button>
            ))}
          </div>
        </div>
      </div>
      <div className="earnings-chart-scroll">
        <div className={`earnings-chart-grid${daysCount === 30 ? ' is-month' : ''}`} aria-label={`Daily delivery credits for the last ${daysCount} days`}>
          {days.map((day) => {
            const barHeight = maxAmount ? Math.max(day.amount ? 5 : 1.5, (day.amount / maxAmount) * 100) : 1.5;
            const activeDay = day.date.toDateString() === latestCreditDay;
            return (
              <div className={`earnings-chart-day${activeDay ? ' is-active' : ''}`} key={day.date.toISOString()} tabIndex={0} title={`${day.date.toLocaleDateString()}: ${formatMoney(currency, day.amount)} · ${day.deliveries} ${day.deliveries === 1 ? 'delivery' : 'deliveries'}`}>
                <span className="earnings-chart-value">{day.amount > 0 ? day.amount.toFixed(0) : ''}</span>
                <div className="earnings-chart-track">
                  <span className="earnings-chart-bar" style={{ height: `${barHeight}%` }} />
                </div>
                <span className="earnings-chart-label">{day.label}</span>
                <span className="earnings-chart-tooltip">
                  <strong>{day.date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</strong>
                  <span>{formatMoney(currency, day.amount)}</span>
                  <small>{day.deliveries} {day.deliveries === 1 ? 'delivery' : 'deliveries'}</small>
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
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
  onStartOutForDelivery,
  history = false,
  hasActiveDelivery = false,
  activeOrderPublicId,
}: {
  order: Order;
  busy: boolean;
  tracking: boolean;
  onOpen: () => void;
  onStatus: (order: Order, status: 'IN_DELIVERY' | 'DELIVERED' | 'FAILED_DELIVERY') => void;
  onTrack: (order: Order) => void;
  onDecision: (order: Order, decision: 'accept' | 'reject') => void;
  onStartOutForDelivery?: (order: Order) => void;
  history?: boolean;
  hasActiveDelivery?: boolean;
  activeOrderPublicId?: string;
}) {
  const pickup = order.pharmacyAssignments?.[0]?.pharmacy;
  const pickupAddress = [pickup?.name, pickup?.addressLine1, pickup?.area, pickup?.city, pickup?.state, pickup?.postalCode].filter(Boolean).join(', ');
  const dropoffAddress = [order.address?.line1, order.address?.area, order.address?.city].filter(Boolean).join(', ');
  const primaryAssignment =
    order.deliveryAssignments?.find((a) => a.active !== false && a.status !== 'EXPIRED' && a.status !== 'REJECTED') ||
    order.deliveryAssignments?.find((a) => a.status !== 'EXPIRED');
  const hasAssignment = !!primaryAssignment;
  const assignmentStatus = primaryAssignment?.status || 'UNASSIGNED';
  const isOpenPoolRequest = ['READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'READY'].includes(order.status) && assignmentStatus !== 'ACCEPTED';
  const deliveryFee = order.deliveryCharge ?? order.deliveryFee ?? 40;
  const distance = order.deliveryDistanceKm ? `${order.deliveryDistanceKm} km` : '2.4 km (est.)';
  const deliveryProgressStep = ['OUT_FOR_DELIVERY', 'IN_DELIVERY'].includes(order.status)
    ? 2
    : order.status === 'PICKED_UP'
      ? 1
      : order.status === 'DELIVERED'
        ? 3
        : 0;

  return (
    <article className="delivery-order-card">
      <div className="delivery-order-top">
        <div>
          <h3>{order.publicId}</h3>
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          {order.requiresTemperatureControl && <span className="coldchain-badge"><InlineIcon name="thermometer" size={14} /> Cold</span>}
          <span className={`delivery-status status-${order.status.toLowerCase()}`}>{statusLabel(order.status)}</span>
        </div>
      </div>

      <div className="delivery-order-metadata">
        <div>
          <span>Pharmacy</span>
          <strong>{pickup?.name || 'Partner Pharmacy'}</strong>
        </div>
        <div>
          <span>Delivery fee</span>
          <strong className="delivery-order-fee">₹{deliveryFee}</strong>
        </div>
        <div>
          <span>Distance</span>
          <strong>{distance}</strong>
        </div>
      </div>

      {order.handlingInstructions && (
        <div className="handling-banner" style={{ margin: '4px 0', padding: '6px 10px', fontSize: 10 }}>
          <strong>Special Handling:</strong> {order.handlingInstructions}
        </div>
      )}

      <p className="delivery-order-time">
        {hasAssignment ? 'Assigned' : 'Available'} {new Date(primaryAssignment?.assignedAt || order.createdAt).toLocaleString()}
      </p>
      <div className="delivery-route-summary">
        <div>
          <span>PICKUP (PHARMACY)</span>
          <b>{pickupAddress || 'Pharmacy address unavailable'}</b>
        </div>
        <i>→</i>
        <div>
          <span>DROP-OFF (CUSTOMER)</span>
          <b>{dropoffAddress || 'Customer address unavailable'}</b>
        </div>
      </div>
      {!history && hasAssignment && !['FAILED_DELIVERY', 'CANCELLED'].includes(order.status) && (
        <ol className="delivery-card-progress" aria-label="Delivery progress">
          {['Assigned', 'Picked up', 'Out for delivery', 'Delivered'].map((step, index) => (
            <li key={step} className={index <= deliveryProgressStep ? 'is-complete' : ''} aria-current={index === deliveryProgressStep ? 'step' : undefined}>
              <span aria-hidden="true">{index < deliveryProgressStep ? '✓' : index + 1}</span>
              <small>{step}</small>
            </li>
          ))}
        </ol>
      )}
      <div className="delivery-card-actions">
        {(hasAssignment || !['READY', 'READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER'].includes(order.status)) && (
          <button className="delivery-secondary" onClick={onOpen}>
            {history ? 'View summary' : 'View details'}
          </button>
        )}
        {!history && isOpenPoolRequest && (
          <>
            <button
              className="delivery-primary"
              disabled={busy || hasActiveDelivery}
              onClick={() => onDecision(order, 'accept')}
              title={hasActiveDelivery ? `Complete active delivery (${activeOrderPublicId}) first` : undefined}
              style={{ fontWeight: 700, opacity: hasActiveDelivery ? 0.65 : 1, cursor: hasActiveDelivery ? 'not-allowed' : 'pointer' }}
            >
              {hasActiveDelivery ? 'Complete active delivery first' : 'ACCEPT DELIVERY'}
            </button>
            <button className="delivery-secondary" disabled={busy} onClick={() => onDecision(order, 'reject')}>
              Ignore
            </button>
          </>
        )}
        {!history && !isOpenPoolRequest && ['APPROVED', 'PREPARING', 'READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'READY'].includes(order.status) && assignmentStatus === 'ASSIGNED' && (
          <>
            <button
              className="delivery-primary"
              disabled={busy || hasActiveDelivery}
              onClick={() => onDecision(order, 'accept')}
              title={hasActiveDelivery ? `Complete active delivery (${activeOrderPublicId}) first` : undefined}
              style={{ fontWeight: 700, opacity: hasActiveDelivery ? 0.65 : 1, cursor: hasActiveDelivery ? 'not-allowed' : 'pointer' }}
            >
              {hasActiveDelivery ? 'Complete active delivery first' : 'ACCEPT DELIVERY'}
            </button>
            <button className="delivery-secondary" disabled={busy} onClick={() => onDecision(order, 'reject')}>
              Ignore
            </button>
          </>
        )}
        {!history && (assignmentStatus === 'ACCEPTED' || assignmentStatus === 'ARRIVED_AT_PHARMACY') && !['PICKED_UP', 'OUT_FOR_DELIVERY', 'IN_DELIVERY', 'DELIVERED'].includes(order.status) && (
          <button className="delivery-primary" disabled={busy} onClick={() => onStatus(order, 'IN_DELIVERY')}>
            {assignmentStatus === 'ACCEPTED' ? 'Confirm arrival at pharmacy' : 'Inspect & confirm handover'}
          </button>
        )}
        {!history && order.status === 'PICKED_UP' && (
          <button className="delivery-primary" disabled={busy} onClick={() => onStartOutForDelivery ? onStartOutForDelivery(order) : undefined}>
            Start delivery (Out for delivery)
          </button>
        )}
        {!history && ['OUT_FOR_DELIVERY', 'IN_DELIVERY'].includes(order.status) && (
          <>
            <button className="delivery-secondary" onClick={() => onTrack(order)}>
              {tracking ? 'Location sharing active' : 'Share location'}
            </button>
            <button className="delivery-primary" disabled={busy} onClick={() => onStatus(order, 'DELIVERED')}>
              Enter delivery code
            </button>
          </>
        )}
      </div>
    </article>
  );
}
