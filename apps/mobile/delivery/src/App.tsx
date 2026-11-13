import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, Easing, Image, KeyboardAvoidingView, Linking, PermissionsAndroid, Platform, Pressable, SafeAreaView, ScrollView, StatusBar, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as SecureStore from 'expo-secure-store';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import Constants from 'expo-constants';
import { ApiError, api, apiBase } from './api';
import { LOCATION_TASK } from './backgroundLocation';

const mascot = require('../assets/medigo-mascot.png');
type Order = {
  id: string;
  publicId: string;
  status: string;
  createdAt?: string;
  updatedAt?: string;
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
type VehicleType = 'CYCLE' | 'E_BIKE' | 'TWO_WHEELER';
type IdentityDocumentType = 'AADHAAR' | 'VOTER_ID' | 'PASSPORT';
type RegistrationFields = {
  addressLine1: string;
  area: string;
  city: string;
  state: string;
  postalCode: string;
  vehicleType: VehicleType | '';
  panNumber: string;
  identityDocumentType: IdentityDocumentType | '';
  identityDocumentRef: string;
  drivingLicenseRef: string;
  ageConfirmed: boolean;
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
type Session = { accessToken: string; user: { role: string; email: string; registrationRequired?: boolean; registration?: { name: string; phone: string } } };
type Tab = 'home' | 'deliveries' | 'history' | 'earnings' | 'support' | 'notifications' | 'profile';
type SupportTicket = { id: string; category: string; message: string; status: string; response?: string | null; createdAt: string; resourceId?: string | null };
const supportCategories = [
  { label: 'Delivery problem', value: 'DELIVERY_PROBLEM' },
  { label: 'Damaged or missing package', value: 'PACKAGE_DAMAGED_OR_MISSING' },
  { label: 'Vehicle issue', value: 'VEHICLE_ISSUE' },
  { label: 'Earnings discrepancy', value: 'EARNINGS_DISCREPANCY' },
  { label: 'Other', value: 'OTHER' },
];
type PayoutRecord = { id: string; payoutReference: string; amount: number; currency: string; status: string; settlementReference?: string | null; paidAt?: string | null; createdAt: string };
type DisputeRecord = { id: string; reason: string; description: string; status: string; resolutionNotes?: string | null; earningId?: string | null; payoutId?: string | null; createdAt: string; resolvedAt?: string | null };
type EarningsRecord = { id: string; orderReference: string; amount: number; currency: string; status: string; payoutReference?: string | null; createdAt: string };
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
type Filter = 'ALL' | 'READY' | 'IN_DELIVERY';
const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 20_000, retry: 1, refetchOnWindowFocus: false } } });
const locationIntervalMs = Number(Constants.expoConfig?.extra?.locationIntervalMs) || 20_000;
const locationDistanceMeters = Number(Constants.expoConfig?.extra?.locationDistanceMeters) || 75;
const terminal = ['DELIVERED', 'FAILED_DELIVERY', 'CANCELLED'];
const text = (value: unknown, fallback = '—') => typeof value === 'string' && value.trim() ? value : fallback;
const label = (status: unknown) => {
  const s = text(status, 'Unknown').toUpperCase();
  if (s === 'DELIVERED') return 'Delivery completed';
  return text(status, 'Unknown').replaceAll('_', ' ').toLowerCase().replace(/^./, (letter) => letter.toUpperCase());
};
const dateTime = (value: unknown) => {
  const date = typeof value === 'string' || typeof value === 'number' ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleString() : 'Date unavailable';
};
const list = <T,>(value: unknown): T[] => Array.isArray(value) ? value as T[] : [];
const initials = (name?: string) => name?.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'D';
type ProfilePhotoSelection = { uri: string; mimeType: string; fileName: string; fileSize: number };
type RegistrationDocumentSelection = ProfilePhotoSelection;
function RegistrationDocumentCard({ title, helper, selection, error, onPress }: {
  title: string;
  helper: string;
  selection: RegistrationDocumentSelection | null;
  error: string;
  onPress: () => void;
}) {
  return <View style={styles.documentField}>
    <Pressable accessibilityRole="button" accessibilityLabel={`${selection ? 'Replace' : 'Upload'} ${title}`} onPress={onPress} style={[styles.documentCard, selection && styles.documentCardSelected]}>
      {selection
        ? <Image source={{ uri: selection.uri }} style={styles.documentPreview} resizeMode="cover" />
        : <View style={styles.documentIcon}><Text style={styles.documentIconText}>＋</Text></View>}
      <View style={styles.documentCopy}>
        <Text numberOfLines={1} style={styles.documentTitle}>{selection ? selection.fileName : title}</Text>
        <Text style={styles.documentHelper}>{selection ? 'Photo ready · tap to replace' : helper}</Text>
      </View>
      <Text style={styles.documentAction}>{selection ? 'Replace' : 'Add photo'}</Text>
    </Pressable>
    {error ? <Text style={styles.fieldError}>{error}</Text> : null}
  </View>;
}

export default function App() { return <QueryClientProvider client={queryClient}><DeliveryApp /></QueryClientProvider>; }

function DeliveryApp() {
  const cache = useQueryClient();
  const [splash, setSplash] = useState(true);
  const [token, setToken] = useState('');
  const [registrationSetup, setRegistrationSetup] = useState(false);
  const [registrationSubmitted, setRegistrationSubmitted] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [registration, setRegistration] = useState<RegistrationFields>({
    addressLine1: '', area: '', city: '', state: '', postalCode: '', vehicleType: '',
    panNumber: '', identityDocumentType: '', identityDocumentRef: '', drivingLicenseRef: '', ageConfirmed: false,
  });
  const [registrationDocuments, setRegistrationDocuments] = useState<{ identity: RegistrationDocumentSelection | null; pan: RegistrationDocumentSelection | null; drivingLicense: RegistrationDocumentSelection | null }>({
    identity: null, pan: null, drivingLicense: null,
  });
  const [registrationOtp, setRegistrationOtp] = useState('');
  const [registrationEmailSent, setRegistrationEmailSent] = useState('');
  const [emailVerificationToken, setEmailVerificationToken] = useState('');
  const [profileDraft, setProfileDraft] = useState({
    name: '', phone: '', addressLine1: '', area: '', city: '', state: '', postalCode: '', vehicleType: 'E_BIKE' as VehicleType,
  });
  const [selectedProfilePhoto, setSelectedProfilePhoto] = useState<ProfilePhotoSelection | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [profilePhotoBusy, setProfilePhotoBusy] = useState(false);
  const [profilePhotoLoadFailed, setProfilePhotoLoadFailed] = useState(false);
  const [filter, setFilter] = useState<Filter>('ALL');
  const [historyQuery, setHistoryQuery] = useState('');
  const [historyDate, setHistoryDate] = useState('');
  const [historyStatus, setHistoryStatus] = useState('ALL');
  const [tab, setTab] = useState<Tab>('home');
  const [networkConnected, setNetworkConnected] = useState<boolean | null>(null);
  const [notificationMenuOpen, setNotificationMenuOpen] = useState(false);
  const [trackingOrderId, setTrackingOrderId] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [failureReasonOrderId, setFailureReasonOrderId] = useState('');
  const [verificationOrderId, setVerificationOrderId] = useState('');
  const [verificationCodeInput, setVerificationCodeInput] = useState('');

  // Special handling handover state
  const [handoverOrderId, setHandoverOrderId] = useState('');
  const [handoverIntegrityChecked, setHandoverIntegrityChecked] = useState(false);
  const [handoverTempInput, setHandoverTempInput] = useState('');

  // Earnings dispute state
  const [disputeTarget, setDisputeTarget] = useState<{ earningId?: string; payoutId?: string; reference: string } | null>(null);
  const [disputeReason, setDisputeReason] = useState<'INCORRECT_AMOUNT' | 'MISSING_PAYOUT' | 'DELAYED_SETTLEMENT' | 'OTHER'>('INCORRECT_AMOUNT');
  const [disputeDescription, setDisputeDescription] = useState('');

  const [supportCategory, setSupportCategory] = useState('DELIVERY_PROBLEM');
  const [supportMessage, setSupportMessage] = useState('');
  const [locationStatus, setLocationStatus] = useState('Checking permission');
  const introX = useRef(new Animated.Value(-120)).current;
  const introBounce = useRef(new Animated.Value(0)).current;
  const brandOpacity = useRef(new Animated.Value(0)).current;
  const splashOpacity = useRef(new Animated.Value(1)).current;
  const lastRegistrationStatus = useRef<{ token: string; status: string } | null>(null);

  useEffect(() => {
    Animated.sequence([
      Animated.timing(introX, { toValue: 0, duration: 650, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(introBounce, { toValue: -8, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(introBounce, { toValue: 0, duration: 160, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      Animated.timing(brandOpacity, { toValue: 1, duration: 250, useNativeDriver: true }),
    ]).start();
    void Promise.all([SecureStore.getItemAsync('medigo-token'), SecureStore.getItemAsync('medigo-registration-setup')]).then(([stored, setup]) => {
      if (stored) setToken(stored);
      setRegistrationSetup(!!stored && setup === 'true');
      setTimeout(() => {
        Animated.timing(splashOpacity, { toValue: 0, duration: 220, useNativeDriver: true }).start(() => setSplash(false));
      }, 1450);
    });
  }, []);
  useEffect(() => NetInfo.addEventListener((state) => {
    setNetworkConnected(state.isInternetReachable ?? state.isConnected);
  }), []);

  const ordersQuery = useQuery({
    queryKey: ['delivery-orders', token],
    queryFn: () => api<{ data?: unknown }>('/orders?limit=100', token).then((res) => list<Order>(res.data)),
    enabled: !!token && !registrationSetup,
    refetchInterval: tab === 'home' || tab === 'deliveries' ? 5_000 : false,
  });
  const profileQuery = useQuery({ queryKey: ['delivery-profile', token], queryFn: () => api<Profile>('/delivery/profile', token), enabled: !!token, refetchInterval: registrationSetup ? 30_000 : false });
  const notificationsQuery = useQuery({ queryKey: ['delivery-notifications', token], queryFn: () => api<{ data: DeliveryNotification[]; unreadCount: number }>('/delivery/notifications', token), enabled: !!token && !registrationSetup, refetchInterval: 10_000 });
  const markAllNotificationsReadMutation = useMutation({
    mutationFn: () => api<{ updated: number }>('/delivery/notifications/read-all', token, { method: 'POST', body: '{}' }),
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: ['delivery-notifications', token] });
      setNotice('Unread notifications cleared. Your notification history is still available.');
      setError('');
    },
    onError: (cause) => setError(cause instanceof Error ? cause.message : 'Could not clear unread notifications. Please try again.'),
  });
  const supportQuery = useQuery({ queryKey: ['delivery-support', token], queryFn: () => api<unknown>('/delivery/support', token).then((res) => list<SupportTicket>(Array.isArray(res) ? res : (res as { data?: unknown })?.data)), enabled: !!token && !registrationSetup && tab === 'support' });
  const earningsQuery = useQuery({ queryKey: ['delivery-earnings', token], queryFn: () => api<EarningsStatus>('/delivery/earnings', token), enabled: !!token && !registrationSetup && tab === 'earnings' });
  const profile = profileQuery.data;
  useEffect(() => {
    const status = profile?.registrationStatus;
    if (!registrationSetup || !status) return;
    const previous = lastRegistrationStatus.current;
    if (previous?.token === token && previous.status === 'PENDING' && status !== 'PENDING') {
      Alert.alert(
        status === 'APPROVED' ? 'Verification approved' : 'Verification declined',
        status === 'APPROVED'
          ? 'Your delivery partner account is approved. Sign in again to start using delivery features.'
          : 'Your delivery partner application was declined. Please contact MediGo support for assistance.',
      );
    }
    lastRegistrationStatus.current = { token, status };
  }, [profile?.registrationStatus, registrationSetup, token]);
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
    if (registrationSetup) {
      setTab('profile');
      setSelectedOrderId('');
    }
  }, [registrationSetup]);
  useEffect(() => {
    if (!profile) return;
    setProfileDraft({
      name: profile.name || '', phone: profile.phone || '', addressLine1: profile.addressLine1 || '',
      area: profile.area || '', city: profile.city || '', state: profile.state || '',
      postalCode: profile.postalCode || '', vehicleType: profile.vehicleType === 'CYCLE' ? 'CYCLE' : profile.vehicleType === 'TWO_WHEELER' ? 'TWO_WHEELER' : 'E_BIKE',
    });
  }, [profile?.id, profile?.name, profile?.phone, profile?.addressLine1, profile?.area, profile?.city, profile?.state, profile?.postalCode, profile?.vehicleType]);
  useEffect(() => { setProfilePhotoLoadFailed(false); }, [selectedProfilePhoto?.uri, profile?.profilePhotoUrl, profile?.profilePhotoUpdatedAt]);
  const profileUpdateMutation = useMutation({
    mutationFn: () => api<Profile>('/delivery/profile', token, { method: 'PATCH', body: JSON.stringify(profileDraft) }),
    onSuccess: async (updated) => {
      cache.setQueryData(['delivery-profile', token], updated);
      setNotice('Profile changes saved.');
      setError('');
    },
    onError: (cause) => setError(cause instanceof Error ? cause.message : 'Could not save profile changes.'),
  });

  const orders = useMemo(() => ordersQuery.data || [], [ordersQuery.data]);
  const availableOrders = useMemo(() => orders.filter((order) => ['APPROVED', 'PREPARING', 'READY'].includes(order.status) && order.deliveryAssignments?.[0]?.status === 'ASSIGNED'), [orders]);
  const assignedOrders = useMemo(() => orders.filter((order) => !!order.deliveryAssignments?.length), [orders]);
  const activeOrders = useMemo(() => assignedOrders.filter((order) => ['APPROVED', 'PREPARING', 'READY', 'IN_DELIVERY'].includes(order.status)), [assignedOrders]);
  const currentFilterOrders = useMemo(() => tab === 'history' ? assignedOrders.filter((order) => terminal.includes(text(order.status, '')) && text(order.publicId, '').toLowerCase().includes(historyQuery.trim().toLowerCase()) && (!historyDate || order.updatedAt?.slice(0, 10) === historyDate) && (historyStatus === 'ALL' || order.status === historyStatus)) : assignedOrders.filter((order) => filter === 'ALL' || order.status === filter), [assignedOrders, tab, filter, historyQuery, historyDate, historyStatus]);
  useEffect(() => { const cause = ordersQuery.error || profileQuery.error; if (cause instanceof ApiError && cause.status === 401) { setError('Your session expired. Sign in again.'); void signOut(); } else if (cause) setError(cause.message); }, [ordersQuery.error, profileQuery.error]);
  useEffect(() => { if (!token) return; void Location.getForegroundPermissionsAsync().then((permission) => setLocationStatus(permission.granted ? 'Location permission allowed' : 'Location permission not granted')); }, [token]);

  const normalizedEmail = email.trim().toLowerCase();
  const registrationErrors = {
    name: name.trim().length >= 2 ? '' : 'Enter your full name.',
    phone: /^\+?[0-9 ()-]{7,20}$/.test(phone.trim()) && phone.replace(/\D/g, '').length >= 8 ? '' : 'Enter a valid mobile number.',
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ? '' : 'Enter a valid email address.',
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
    identityDocumentRef: /^[A-Z0-9/-]{5,24}$/i.test(registration.identityDocumentRef.trim()) ? '' : 'Enter a valid document number.',
    drivingLicenseRef: /^[A-Z0-9-]{8,20}$/i.test(registration.drivingLicenseRef.trim()) ? '' : 'Enter a valid driving-licence number.',
    identityDocumentFile: registrationDocuments.identity ? '' : 'Upload a clear photo of this identity document.',
    panDocumentFile: registrationDocuments.pan ? '' : 'Upload a clear photo of the PAN card.',
    drivingLicenseFile: registrationDocuments.drivingLicense ? '' : 'Upload a clear photo of the driving licence.',
    ageConfirmed: registration.ageConfirmed ? '' : 'Confirm that you are at least 18 years old.',
    verification: emailVerificationToken && registrationEmailSent === normalizedEmail ? '' : 'Verify your email address to create your account.',
  };
  const personalDetailsValid = ['name', 'phone', 'email', 'password', 'confirmPassword', 'verification']
    .every((field) => !registrationErrors[field as keyof typeof registrationErrors]);
  const completionDetailsValid = ['addressLine1', 'area', 'city', 'state', 'postalCode', 'vehicleType', 'panNumber', 'identityDocumentType', 'identityDocumentRef', 'drivingLicenseRef', 'identityDocumentFile', 'panDocumentFile', 'drivingLicenseFile', 'ageConfirmed']
    .every((field) => !registrationErrors[field as keyof typeof registrationErrors]);
  const profileErrors = {
    name: profileDraft.name.trim().length >= 2 ? '' : 'Enter your full name.',
    phone: /^\+?[0-9 ()-]{7,20}$/.test(profileDraft.phone.trim()) && profileDraft.phone.replace(/\D/g, '').length >= 8 ? '' : 'Enter a valid phone number.',
    addressLine1: profileDraft.addressLine1.trim().length >= 3 ? '' : 'Enter your address line.',
    area: profileDraft.area.trim().length >= 2 ? '' : 'Enter your area.',
    city: profileDraft.city.trim().length >= 2 ? '' : 'Enter your city.',
    state: profileDraft.state.trim().length >= 2 ? '' : 'Enter your state.',
    postalCode: /^\d{6}$/.test(profileDraft.postalCode) ? '' : 'Enter a 6-digit PIN code.',
  };
  const profileValid = Object.values(profileErrors).every((message) => !message) && !!profileDraft.vehicleType;

  function changeRegistration<K extends keyof RegistrationFields>(field: K, value: RegistrationFields[K]) {
    setRegistration((current) => ({ ...current, [field]: value }));
  }
  async function sendRegistrationCode() {
    if (registrationErrors.email) { setError(registrationErrors.email); return; }
    setAuthBusy(true);
    setError('');
    setNotice('');
    try {
      await api('/auth/email-verification/send', '', { method: 'POST', body: JSON.stringify({ email: normalizedEmail }) });
      setRegistrationEmailSent(normalizedEmail);
      setEmailVerificationToken('');
      setNotice('Verification code sent. Check your email.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not send verification code.'); }
    finally { setAuthBusy(false); }
  }
  async function verifyRegistrationCode() {
    if (registrationEmailSent !== normalizedEmail) { setError('Request a new verification code for this email address.'); return; }
    setAuthBusy(true);
    setError('');
    try {
      const result = await api<{ verificationToken: string }>('/auth/email-verification/verify', '', { method: 'POST', body: JSON.stringify({ email: registrationEmailSent, otp: registrationOtp }) });
      setEmailVerificationToken(result.verificationToken);
      setNotice('Email verified. Create your account, then complete your delivery details after signing in.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not verify the code.'); }
    finally { setAuthBusy(false); }
  }

  async function signIn() {
    if (authBusy) return;
    setAuthBusy(true);
    setError('');
    try {
      if (authMode === 'register') {
        if (!personalDetailsValid) { setError('Complete your personal details and verify your email before creating your account.'); return; }
        const result = await api<{ message?: string }>('/delivery/registration', '', {
          method: 'POST',
          body: JSON.stringify({
            email: normalizedEmail, password, name: name.trim(), phone: phone.trim(),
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
      const response = await api<Session>('/auth/login', '', { method: 'POST', body: JSON.stringify({ email: email.trim().toLowerCase(), password }) });
      if (response.user.role !== 'DELIVERY') throw new Error('Use your approved delivery partner account to sign in.');
      await SecureStore.setItemAsync('medigo-token', response.accessToken);
      if (response.user.registrationRequired) {
        await SecureStore.setItemAsync('medigo-registration-setup', 'true');
        setRegistrationSetup(true);
        setTab('profile');
        setName(response.user.registration?.name || '');
        setPhone(response.user.registration?.phone || '');
        setToken(response.accessToken);
        setPassword('');
        setNotice('');
        return;
      }
      await SecureStore.deleteItemAsync('medigo-registration-setup');
      setRegistrationSetup(false);
      setToken(response.accessToken);
      setPassword('');
      setNotice('');
      setTab('home');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Sign in failed'); }
    finally { setAuthBusy(false); }
  }
  async function completeRegistration() {
    if (!token || authBusy) return;
    if (!completionDetailsValid) {
      setError('Complete all required address, vehicle, and identity details before submitting.');
      return;
    }
    setAuthBusy(true);
    setError('');
    setNotice('');
    try {
      const documents = [
        ['identity', registrationDocuments.identity],
        ['pan', registrationDocuments.pan],
        ['driving-license', registrationDocuments.drivingLicense],
      ] as const;
      for (const [documentType, selection] of documents) {
        if (!selection) throw new Error('Upload the identity document, PAN card, and driving licence before submitting.');
        const form = new FormData();
        form.append('document', {
          uri: selection.uri,
          name: selection.fileName,
          type: selection.mimeType,
        } as unknown as Blob);
        await api(`/delivery/registration/documents/${documentType}`, token, { method: 'POST', body: form });
      }
      const result = await api<{ message?: string }>('/delivery/registration/complete', token, {
        method: 'PATCH',
        body: JSON.stringify({
          ...registration,
          panNumber: registration.panNumber.trim().toUpperCase(),
          identityDocumentRef: registration.identityDocumentRef.trim().toUpperCase(),
          drivingLicenseRef: registration.drivingLicenseRef.trim().toUpperCase() || undefined,
        }),
      });
      setRegistrationSubmitted(true);
      await cache.invalidateQueries({ queryKey: ['delivery-profile', token] });
      setRegistrationDocuments({ identity: null, pan: null, drivingLicense: null });
      setNotice(result.message || 'Your application is complete and pending approval.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not submit your delivery details.');
    } finally {
      setAuthBusy(false);
    }
  }
  async function selectRegistrationDocument(field: keyof typeof registrationDocuments, source: 'camera' | 'library') {
    setError('');
    try {
      const result = source === 'camera'
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.9 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 0.9 });
      if (result.canceled) return;
      const asset = result.assets[0];
      const extensionMime = asset.fileName?.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
      const mimeType = asset.mimeType || extensionMime;
      if (!['image/jpeg', 'image/png'].includes(mimeType)) throw new Error('Choose a JPG or PNG photo of the document.');
      if ((asset.fileSize || 0) > 5 * 1024 * 1024) throw new Error('Each document photo must be 5 MB or smaller.');
      setRegistrationDocuments((current) => ({
        ...current,
        [field]: {
          uri: asset.uri,
          mimeType,
          fileName: asset.fileName || `${field}.${mimeType === 'image/png' ? 'png' : 'jpg'}`,
          fileSize: asset.fileSize || 0,
        },
      }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not select the document photo.');
    }
  }
  function chooseRegistrationDocument(field: keyof typeof registrationDocuments) {
    Alert.alert('Add document photo', 'Take a clear photo now or choose one from your gallery.', [
      { text: 'Take photo', onPress: () => void selectRegistrationDocument(field, 'camera') },
      { text: 'Choose from gallery', onPress: () => void selectRegistrationDocument(field, 'library') },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }
  async function stopTracking() { if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK)) await Location.stopLocationUpdatesAsync(LOCATION_TASK); await SecureStore.deleteItemAsync('pending-location-updates'); await SecureStore.deleteItemAsync('active-delivery-id'); setTrackingOrderId(''); }
  async function signOut() {
    try { if (token) await api('/auth/logout', token, { method: 'POST', body: '{}' }); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not record sign out'); }
    finally { await stopTracking(); await SecureStore.deleteItemAsync('medigo-token'); await SecureStore.deleteItemAsync('medigo-registration-setup'); setToken(''); setRegistrationSetup(false); setPassword(''); setConfirmPassword(''); setSelectedProfilePhoto(null); setTab('home'); setSelectedOrderId(''); cache.clear(); }
  }
  async function markDeliveryNotificationRead(item: DeliveryNotification) {
    if (item.readAt) return;
    try {
      await api(`/delivery/notifications/${item.id}/read`, token, { method: 'PATCH', body: '{}' });
      await cache.invalidateQueries({ queryKey: ['delivery-notifications', token] });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not mark notification as read');
    }
  }
  async function chooseProfilePhoto() {
    setError('');
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, quality: 0.85 });
      if (result.canceled) return;
      const asset = result.assets[0];
      const extensionMime = asset.fileName?.toLowerCase().endsWith('.png') ? 'image/png'
        : asset.fileName?.toLowerCase().endsWith('.webp') ? 'image/webp'
          : asset.fileName?.toLowerCase().match(/\.jpe?g$/) ? 'image/jpeg' : '';
      const mimeType = asset.mimeType || extensionMime;
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
        throw new Error('Choose a JPG, PNG, or WebP image.');
      }
      if ((asset.fileSize || 0) > 5 * 1024 * 1024) {
        throw new Error('Profile photos must be 5 MB or smaller.');
      }
      setSelectedProfilePhoto({
        uri: asset.uri, mimeType, fileName: asset.fileName || `profile-photo.${mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg'}`,
        fileSize: asset.fileSize || 0,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not select a profile photo.');
    }
  }
  async function saveProfilePhoto() {
    if (!selectedProfilePhoto || profilePhotoBusy) return;
    setProfilePhotoBusy(true);
    setError('');
    try {
      const form = new FormData();
      form.append('photo', {
        uri: selectedProfilePhoto.uri,
        name: selectedProfilePhoto.fileName,
        type: selectedProfilePhoto.mimeType,
      } as unknown as Blob);
      await api('/delivery/profile/photo', token, { method: 'POST', body: form });
      setSelectedProfilePhoto(null);
      await cache.invalidateQueries({ queryKey: ['delivery-profile', token] });
      setNotice('Profile photo updated.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save profile photo.');
    } finally {
      setProfilePhotoBusy(false);
    }
  }
  async function removeProfilePhoto() {
    if (profilePhotoBusy) return;
    if (selectedProfilePhoto) {
      setSelectedProfilePhoto(null);
      return;
    }
    setProfilePhotoBusy(true);
    setError('');
    try {
      await api('/delivery/profile/photo', token, { method: 'DELETE' });
      await cache.invalidateQueries({ queryKey: ['delivery-profile', token] });
      setNotice('Profile photo removed.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not remove profile photo.');
    } finally {
      setProfilePhotoBusy(false);
    }
  }
  const availabilityMutation = useMutation({ mutationFn: (available: boolean) => api<{ available: boolean }>('/delivery/availability', token, { method: 'PATCH', body: JSON.stringify({ available }) }), onSuccess: async (result) => { await cache.setQueryData(['delivery-profile', token], (old: Profile | undefined) => old ? { ...old, available: result.available } : old); setNotice(result.available ? 'You’re available for assignments.' : 'You’re offline and won’t receive new assignments.'); setError(''); }, onError: (cause) => setError(cause instanceof Error ? cause.message : 'Could not update availability') });
  const statusMutation = useMutation({ mutationFn: ({ order, status, failureReason, verificationCode }: { order: Order; status: 'DELIVERED' | 'FAILED_DELIVERY'; failureReason?: string; verificationCode?: string }) => api(`/orders/${order.id}/status`, token, { method: 'POST', body: JSON.stringify({ status, failureReason, verificationCode, note: status === 'DELIVERED' ? 'Customer handoff code verified' : undefined }) }), onSuccess: async (_data, variables) => { setNotice(variables.status === 'DELIVERED' ? 'Handoff code verified and delivery completed.' : 'Delivery issue reported and saved.'); await stopTracking(); setVerificationOrderId(''); setVerificationCodeInput(''); setError(''); await cache.invalidateQueries({ queryKey: ['delivery-orders', token] }); }, onError: (cause) => setError(cause instanceof Error ? cause.message : 'The server did not confirm this action.') });
  const arrivalMutation = useMutation({ mutationFn: (order: Order) => api(`/delivery/orders/${order.id}/arrive`, token, { method: 'POST', body: '{}' }), onSuccess: async () => { setNotice('Arrival at the pharmacy recorded. Confirm the package handover when staff gives you the sealed order.'); await cache.invalidateQueries({ queryKey: ['delivery-orders', token] }); }, onError: (cause) => setError(cause instanceof Error ? cause.message : 'Could not record pharmacy arrival.') });

  const pickupMutation = useMutation({
    mutationFn: ({ order, temperature }: { order: Order; temperature?: number }) =>
      api(`/delivery/orders/${order.id}/pickup`, token, {
        method: 'POST',
        body: JSON.stringify({ packageIntegrityConfirmed: true, temperature }),
      }),
    onSuccess: async () => {
      setNotice('Package handover recorded. Delivery is now in progress.');
      setError('');
      setHandoverOrderId('');
      await cache.invalidateQueries({ queryKey: ['delivery-orders', token] });
    },
    onError: (cause) => setError(cause instanceof Error ? cause.message : 'Could not confirm package handover.')
  });

  const assignmentMutation = useMutation({ mutationFn: ({ order, decision }: { order: Order; decision: 'accept' | 'reject' }) => api(`/delivery/orders/${order.id}/${decision}`, token, { method: 'POST', body: '{}' }), onSuccess: async (_data, variables) => { setNotice(variables.decision === 'accept' ? `${variables.order.publicId} accepted. We’ll notify you when the pharmacy has it ready for pickup.` : `${variables.order.publicId} declined.`); setError(''); await cache.invalidateQueries({ queryKey: ['delivery-orders', token] }); }, onError: (cause) => setError(cause instanceof Error ? cause.message : 'This assignment could not be updated.') });
  const supportMutation = useMutation({ mutationFn: () => api('/delivery/support', token, { method: 'POST', body: JSON.stringify({ category: supportCategory, message: supportMessage.trim() }) }), onSuccess: async () => { setNotice('Support request submitted.'); setSupportMessage(''); setError(''); await cache.invalidateQueries({ queryKey: ['delivery-support', token] }); }, onError: (cause) => setError(cause instanceof Error ? cause.message : 'Could not save support request') });

  const disputeMutation = useMutation({
    mutationFn: () =>
      api('/delivery/earnings/disputes', token, {
        method: 'POST',
        body: JSON.stringify({
          earningId: disputeTarget?.earningId || undefined,
          payoutId: disputeTarget?.payoutId || undefined,
          reason: disputeReason,
          description: disputeDescription.trim(),
        }),
      }),
    onSuccess: async () => {
      setNotice('Earnings dispute submitted. Admin notified.');
      setDisputeTarget(null);
      setDisputeDescription('');
      setError('');
      await cache.invalidateQueries({ queryKey: ['delivery-earnings', token] });
    },
    onError: (cause) => setError(cause instanceof Error ? cause.message : 'Could not submit dispute'),
  });

  function decideAssignment(order: Order, decision: 'accept' | 'reject') {
    if (decision === 'reject') { Alert.alert('Decline assignment', `Decline ${order.publicId}? Dispatch can assign it to another available partner.`, [{ text: 'Keep assignment', style: 'cancel' }, { text: 'Decline', style: 'destructive', onPress: () => assignmentMutation.mutate({ order, decision }) }]); return; }
    assignmentMutation.mutate({ order, decision });
  }
  async function updateStatus(order: Order, status: 'IN_DELIVERY' | 'DELIVERED' | 'FAILED_DELIVERY') {
    if (status === 'IN_DELIVERY') { arrivalMutation.mutate(order); return; }
    if (status === 'DELIVERED') { setVerificationOrderId(order.id); setVerificationCodeInput(''); return; }
    if (status === 'FAILED_DELIVERY') {
      setFailureReasonOrderId(order.id);
      return;
    }
    setError(''); setNotice(''); statusMutation.mutate({ order, status });
  }
  function returnDamagedPackage(order: Order) {
    Alert.alert('Return package to pharmacy', 'Confirm the package has physically been handed back to pharmacy staff. Pharmacy review is required before another dispatch.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Confirm handover', onPress: () => { void api(`/delivery/orders/${order.id}/return`, token, { method: 'POST', body: '{}' }).then(async () => { setNotice('Return recorded. Pharmacy review is required before dispatch.'); setError(''); await cache.invalidateQueries({ queryKey: ['delivery-orders', token] }); }).catch((cause) => setError(cause instanceof Error ? cause.message : 'Could not record package return.')); } },
    ]);
  }
  async function startTracking(order: Order) {
    setError('');
    try { const foreground = await Location.requestForegroundPermissionsAsync(); if (foreground.status !== 'granted') throw new Error('Allow location while using the app to share an active delivery location.'); const background = await Location.requestBackgroundPermissionsAsync(); if (background.status !== 'granted') throw new Error('Allow background location to share your location while the app is minimized.'); if (Platform.OS === 'android' && Number(Platform.Version) >= 33) { const permission = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS); if (permission !== PermissionsAndroid.RESULTS.GRANTED) throw new Error('Allow notifications so Android can show the active location service.'); } await SecureStore.setItemAsync('active-delivery-id', order.id); if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK)) await Location.stopLocationUpdatesAsync(LOCATION_TASK); await Location.startLocationUpdatesAsync(LOCATION_TASK, { accuracy: Location.Accuracy.Balanced, timeInterval: locationIntervalMs, distanceInterval: locationDistanceMeters, pausesUpdatesAutomatically: true, foregroundService: { notificationTitle: 'MediGo delivery active', notificationBody: `Sharing location for ${order.publicId}`, killServiceOnDestroy: true } }); setTrackingOrderId(order.id); setLocationStatus(`Sharing location for ${order.publicId}`); setNotice(''); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not start location tracking'); }
  }
  function openMaps(address: string) { if (!address.trim()) { setError('This location is unavailable.'); return; } void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`).catch(() => setError('Could not open a maps app on this device.')); }
  const selected = orders.find((order) => order.id === selectedOrderId) || null;
  const unreadCount = notificationsQuery.data?.unreadCount || 0;
  const dashboardGreeting = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 17 ? 'Good afternoon' : 'Good evening';
  const dashboardDate = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date());
  const avatarSource = selectedProfilePhoto
    ? { uri: selectedProfilePhoto.uri }
    : profile?.profilePhotoUrl
      ? { uri: `${apiBase}${profile.profilePhotoUrl}?v=${encodeURIComponent(profile.profilePhotoUpdatedAt || '')}`, headers: { authorization: `Bearer ${token}` } }
      : undefined;

  if (splash) return <Animated.View style={[styles.splash, { opacity: splashOpacity }]}><StatusBar barStyle="dark-content" /><Animated.View style={{ transform: [{ translateX: introX }, { translateY: introBounce }] }}><Image source={mascot} style={styles.splashImage} resizeMode="contain" /></Animated.View><Animated.View style={{ opacity: brandOpacity, alignItems: 'center' }}><Text style={styles.brand}>MEDIGO</Text><Text style={styles.tagline}>Your Health, Delivered with Care.</Text></Animated.View><View style={styles.splashLoader}><ActivityIndicator color={C.green} size="small" /><Text style={styles.muted}>Connecting with MediGo.</Text></View></Animated.View>;
  if (!token) return (
    <SafeAreaView style={styles.auth}>
      <StatusBar barStyle="dark-content" />
      <KeyboardAvoidingView style={styles.keyboardContainer} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.authContent} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}>
          <Image source={mascot} style={styles.authLogo} resizeMode="contain" />
          <Text style={[styles.eyebrow, styles.authEyebrow]}>DELIVERY PARTNER</Text>
          <Text style={styles.authTitle}>{authMode === 'login' ? 'Welcome Back' : 'Partner registration'}</Text>
          <Text style={styles.authSubtitle}>{authMode === 'login' ? 'Your next delivery starts here.' : 'Apply to deliver essential medicines safely in your city.'}</Text>
          {notice ? <Text style={styles.success} accessibilityLiveRegion="polite">{notice}</Text> : null}
          {authMode === 'login' ? (
            <>
              <Text style={styles.fieldLabel}>Email address</Text>
              <TextInput autoCapitalize="none" keyboardType="email-address" showSoftInputOnFocus accessibilityLabel="Email address" autoComplete="username" returnKeyType="next" placeholder="you@example.com" value={email} onChangeText={setEmail} style={styles.input} />
              <Text style={styles.fieldLabel}>Password</Text>
              <View style={styles.passwordInputRow}>
                <TextInput secureTextEntry={!showPassword} autoComplete="current-password" accessibilityLabel="Password" returnKeyType="done" placeholder="Enter your password" value={password} onChangeText={setPassword} style={[styles.input, styles.passwordInput]} />
                <Pressable style={styles.passwordToggle} accessibilityRole="button" accessibilityLabel={showPassword ? 'Hide password' : 'Show password'} onPress={() => setShowPassword((shown) => !shown)}><Text style={styles.link}>{showPassword ? 'Hide' : 'Show'}</Text></Pressable>
              </View>
              <Text style={styles.authFoot}>Use your approved delivery partner account.</Text>
            </>
          ) : (
            <View style={styles.registrationForm}>
              <Text style={styles.sectionTitle}>Personal details</Text>
              <Text style={styles.fieldLabel}>Full name *</Text>
              <TextInput autoComplete="name" accessibilityLabel="Full name" placeholder="Your full name" value={name} onChangeText={setName} style={styles.input} />
              {name && registrationErrors.name ? <Text style={styles.fieldError}>{registrationErrors.name}</Text> : null}
              <Text style={styles.fieldLabel}>Mobile number *</Text>
              <TextInput keyboardType="phone-pad" autoComplete="tel" accessibilityLabel="Mobile number" placeholder="+91..." value={phone} onChangeText={setPhone} style={styles.input} />
              {phone && registrationErrors.phone ? <Text style={styles.fieldError}>{registrationErrors.phone}</Text> : null}
              <Text style={styles.fieldLabel}>Email address *</Text>
              <TextInput autoCapitalize="none" keyboardType="email-address" showSoftInputOnFocus accessibilityLabel="Email address" autoComplete="email" returnKeyType="next" placeholder="you@example.com" value={email} onChangeText={(value) => { setEmail(value); setEmailVerificationToken(''); setRegistrationEmailSent(''); setRegistrationOtp(''); }} style={styles.input} />
              {email && registrationErrors.email ? <Text style={styles.fieldError}>{registrationErrors.email}</Text> : null}
              {registrationEmailSent && registrationEmailSent === normalizedEmail ? (
                <>
                  <Text style={styles.fieldLabel}>Email verification code</Text>
                  <TextInput keyboardType="number-pad" autoComplete="one-time-code" maxLength={6} accessibilityLabel="Email verification code" placeholder="6-digit code" value={registrationOtp} onChangeText={(value) => setRegistrationOtp(value.replace(/\D/g, '').slice(0, 6))} style={styles.input} />
                  <Primary title={emailVerificationToken ? 'Email verified' : 'Verify email'} busy={authBusy} disabled={registrationOtp.length !== 6 || !!emailVerificationToken} onPress={() => void verifyRegistrationCode()} />
                </>
              ) : (
                <Primary title="Send verification code" busy={authBusy} onPress={() => void sendRegistrationCode()} />
              )}
              {emailVerificationToken ? <Text style={styles.fieldSuccess}>Email address verified.</Text> : null}
              <Text style={styles.fieldLabel}>Password *</Text>
              <View style={styles.passwordInputRow}>
                <TextInput secureTextEntry={!showPassword} autoComplete="new-password" accessibilityLabel="Password" placeholder="At least 8 characters" value={password} onChangeText={setPassword} style={[styles.input, styles.passwordInput]} />
                <Pressable accessibilityRole="button" accessibilityLabel={showPassword ? 'Hide password' : 'Show password'} onPress={() => setShowPassword((shown) => !shown)}><Text style={styles.link}>{showPassword ? 'Hide' : 'Show'}</Text></Pressable>
              </View>
              <Text style={[styles.fieldError, styles.passwordFeedback, !(password && registrationErrors.password) && styles.passwordFeedbackEmpty]}>{password && registrationErrors.password ? registrationErrors.password : ' '}</Text>
              <Text style={styles.passwordHint}>Use at least 8 characters.</Text>
              <Text style={styles.fieldLabel}>Confirm password *</Text>
              <View style={styles.passwordInputRow}>
                <TextInput secureTextEntry={!showPassword} autoComplete="new-password" accessibilityLabel="Confirm password" placeholder="Re-enter your password" value={confirmPassword} onChangeText={setConfirmPassword} style={[styles.input, styles.passwordInput]} />
                <Pressable style={styles.passwordToggle} accessibilityRole="button" accessibilityLabel={showPassword ? 'Hide confirmation' : 'Show confirmation'} onPress={() => setShowPassword((shown) => !shown)}><Text style={styles.link}>{showPassword ? 'Hide' : 'Show'}</Text></Pressable>
              </View>
              <Text style={[styles.fieldError, styles.passwordFeedback, !(confirmPassword && registrationErrors.confirmPassword) && styles.passwordFeedbackEmpty]}>{confirmPassword && registrationErrors.confirmPassword ? registrationErrors.confirmPassword : ' '}</Text>
              <Text style={styles.passwordHint}>Re-enter your password to confirm.</Text>
              <Text style={styles.hint}>Verify your email to create your account. You can complete your address, vehicle, and identity details after signing in.</Text>
            </View>
          )}
          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
          <Pressable accessibilityRole="button" disabled={authBusy || (authMode === 'register' ? !personalDetailsValid : !email.trim() || !password)} style={[styles.primary, (authBusy || (authMode === 'register' ? !personalDetailsValid : !email.trim() || !password)) && styles.disabled]} onPress={() => void signIn()}>
            <Text style={styles.primaryText}>{authBusy ? 'Processing…' : authMode === 'login' ? 'Sign in' : 'Create account'}</Text>
          </Pressable>
          <View style={[styles.authSwitch, styles.authSwitchCompact]}>
            <Text style={styles.authSwitchPrompt}>{authMode === 'login' ? 'Need an account?' : 'Already approved?'}</Text>
            <Pressable accessibilityRole="button" onPress={() => { setAuthMode(authMode === 'login' ? 'register' : 'login'); setError(''); setNotice(''); setPassword(''); setConfirmPassword(''); }} style={[styles.authSwitchButton, styles.authSwitchActionButton]}>
              <Text style={[styles.authSwitchAction, styles.authSwitchActionText]}>{authMode === 'login' ? 'Apply as partner' : 'Back to sign in'}</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );

  const registrationSetupForm = registrationSetup ? (
    <View style={styles.registrationGateCard}>
      <View style={[styles.authContent, styles.registrationAuthContent]}>
        <Image source={mascot} style={[styles.authLogo, styles.registrationAuthLogo]} resizeMode="contain" />
        <Text style={[styles.eyebrow, styles.authEyebrow]}>DELIVERY PARTNER</Text>
        <Text style={[styles.authTitle, styles.registrationAuthTitle]}>Complete your profile</Text>
        <Text style={[styles.authSubtitle, styles.registrationAuthSubtitle]}>Signed in as {profile?.name || 'delivery partner'} · {profile?.phone || profile?.email}</Text>
        <View style={styles.registrationForm}>
          <Text style={[styles.sectionTitle, styles.registrationSectionTitle]}>Home address</Text>
          <Text style={[styles.fieldLabel, styles.registrationFieldLabel]}>Address line *</Text>
          <TextInput autoComplete="street-address" accessibilityLabel="Address line" placeholder="House / street / building" value={registration.addressLine1} onChangeText={(value) => changeRegistration('addressLine1', value)} style={[styles.input, styles.registrationInput]} />
          {registration.addressLine1 && registrationErrors.addressLine1 ? <Text style={styles.fieldError}>{registrationErrors.addressLine1}</Text> : null}
          <Text style={[styles.fieldLabel, styles.registrationFieldLabel]}>Area *</Text>
          <TextInput accessibilityLabel="Area" placeholder="Your area" value={registration.area} onChangeText={(value) => changeRegistration('area', value)} style={[styles.input, styles.registrationInput]} />
          {registration.area && registrationErrors.area ? <Text style={styles.fieldError}>{registrationErrors.area}</Text> : null}
          <Text style={[styles.fieldLabel, styles.registrationFieldLabel]}>City *</Text>
          <TextInput accessibilityLabel="City" placeholder="City" value={registration.city} onChangeText={(value) => changeRegistration('city', value)} style={[styles.input, styles.registrationInput]} />
          {registration.city && registrationErrors.city ? <Text style={styles.fieldError}>{registrationErrors.city}</Text> : null}
          <Text style={[styles.fieldLabel, styles.registrationFieldLabel]}>State *</Text>
          <TextInput accessibilityLabel="State" placeholder="State" value={registration.state} onChangeText={(value) => changeRegistration('state', value)} style={[styles.input, styles.registrationInput]} />
          {registration.state && registrationErrors.state ? <Text style={styles.fieldError}>{registrationErrors.state}</Text> : null}
          <Text style={[styles.fieldLabel, styles.registrationFieldLabel]}>6-digit PIN code *</Text>
          <TextInput keyboardType="number-pad" maxLength={6} accessibilityLabel="PIN code" placeholder="PIN code" value={registration.postalCode} onChangeText={(value) => changeRegistration('postalCode', value.replace(/\D/g, '').slice(0, 6))} style={[styles.input, styles.registrationInput]} />
          {registration.postalCode && registrationErrors.postalCode ? <Text style={styles.fieldError}>{registrationErrors.postalCode}</Text> : null}
          <Text style={[styles.sectionTitle, styles.registrationSectionTitle]}>Delivery details</Text>
          <Text style={[styles.fieldLabel, styles.registrationFieldLabel]}>Vehicle type *</Text>
          <View style={styles.choiceRow}>
            {([['E-bike', 'E_BIKE'], ['Two-wheeler', 'TWO_WHEELER']] as const).map(([title, value]) => (
              <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: registration.vehicleType === value }} style={registration.vehicleType === value ? styles.choiceActive : styles.choice} onPress={() => changeRegistration('vehicleType', value)}>
                <Text style={registration.vehicleType === value ? styles.choiceTextActive : styles.choiceText}>{title}</Text>
              </Pressable>
            ))}
          </View>
          {!registration.vehicleType ? <Text style={styles.hint}>{registrationErrors.vehicleType}</Text> : null}
          <Text style={[styles.fieldLabel, styles.registrationFieldLabel]}>Driving-licence number *</Text>
          <TextInput autoCapitalize="characters" accessibilityLabel="Driving licence number" placeholder="Enter your driving-licence number" value={registration.drivingLicenseRef} onChangeText={(value) => changeRegistration('drivingLicenseRef', value.toUpperCase())} style={[styles.input, styles.registrationInput]} />
          {registration.drivingLicenseRef && registrationErrors.drivingLicenseRef ? <Text style={styles.fieldError}>{registrationErrors.drivingLicenseRef}</Text> : null}
          <Text style={styles.hint}>Required for all delivery partners. An administrator will verify it before approval.</Text>
          <RegistrationDocumentCard title="Driving licence photo *" helper="Take a photo or choose from your gallery · max 5 MB" selection={registrationDocuments.drivingLicense} error={registrationDocuments.drivingLicense ? '' : registrationErrors.drivingLicenseFile} onPress={() => chooseRegistrationDocument('drivingLicense')} />
          <Text style={[styles.fieldLabel, styles.registrationFieldLabel]}>PAN number *</Text>
          <TextInput autoCapitalize="characters" maxLength={10} accessibilityLabel="PAN number" placeholder="ABCDE1234F" value={registration.panNumber} onChangeText={(value) => changeRegistration('panNumber', value.toUpperCase())} style={[styles.input, styles.registrationInput]} />
          {registration.panNumber && registrationErrors.panNumber ? <Text style={styles.fieldError}>{registrationErrors.panNumber}</Text> : null}
          <RegistrationDocumentCard title="PAN card photo *" helper="Take a photo or choose from your gallery · max 5 MB" selection={registrationDocuments.pan} error={registrationDocuments.pan ? '' : registrationErrors.panDocumentFile} onPress={() => chooseRegistrationDocument('pan')} />
          <Text style={[styles.sectionTitle, styles.registrationSectionTitle]}>Identity verification</Text>
          <Text style={[styles.fieldLabel, styles.registrationFieldLabel]}>Identity document type *</Text>
          <View style={styles.choiceRow}>
            {([['Aadhaar', 'AADHAAR'], ['Voter ID', 'VOTER_ID'], ['Passport', 'PASSPORT']] as const).map(([title, value]) => (
              <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: registration.identityDocumentType === value }} style={registration.identityDocumentType === value ? styles.choiceActive : styles.choice} onPress={() => {
                if (registration.identityDocumentType !== value) setRegistrationDocuments((current) => ({ ...current, identity: null }));
                changeRegistration('identityDocumentType', value);
              }}>
                <Text style={registration.identityDocumentType === value ? styles.choiceTextActive : styles.choiceText}>{title}</Text>
              </Pressable>
            ))}
          </View>
          {!registration.identityDocumentType ? <Text style={styles.hint}>{registrationErrors.identityDocumentType}</Text> : null}
          <Text style={[styles.fieldLabel, styles.registrationFieldLabel]}>Identity-document number *</Text>
          <TextInput autoCapitalize="characters" maxLength={24} accessibilityLabel="Identity document number" placeholder="Enter document number" value={registration.identityDocumentRef} onChangeText={(value) => changeRegistration('identityDocumentRef', value.toUpperCase())} style={[styles.input, styles.registrationInput]} />
          {registration.identityDocumentRef && registrationErrors.identityDocumentRef ? <Text style={styles.fieldError}>{registrationErrors.identityDocumentRef}</Text> : null}
          <RegistrationDocumentCard
            title={`${registration.identityDocumentType === 'AADHAAR' ? 'Aadhaar' : registration.identityDocumentType === 'VOTER_ID' ? 'Voter ID' : registration.identityDocumentType === 'PASSPORT' ? 'Passport' : 'Identity document'} photo *`}
            helper="Take a clear photo or choose one from your gallery · max 5 MB"
            selection={registrationDocuments.identity}
            error={registrationDocuments.identity ? '' : registrationErrors.identityDocumentFile}
            onPress={() => chooseRegistrationDocument('identity')}
          />
          <Text style={styles.hint}>Identity and tax details are encrypted and reviewed by authorized operations staff.</Text>
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: registration.ageConfirmed }} onPress={() => changeRegistration('ageConfirmed', !registration.ageConfirmed)} style={styles.ageConfirmation}>
            <View style={registration.ageConfirmed ? styles.checkboxChecked : styles.checkbox} />
            <Text style={styles.body}>I confirm that I am at least 18 years old. *</Text>
          </Pressable>
          {!registration.ageConfirmed ? <Text style={styles.hint}>{registrationErrors.ageConfirmed}</Text> : null}
        </View>
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        {notice ? <Text style={styles.success} accessibilityLiveRegion="polite">{notice}</Text> : null}
        <Primary title="Submit for review" busy={authBusy} disabled={!completionDetailsValid} onPress={() => void completeRegistration()} />
        <Pressable style={styles.secondary} onPress={() => void signOut()}><Text style={styles.secondaryText}>Sign out</Text></Pressable>
      </View>
    </View>
  ) : null;

  const pickupCount = assignedOrders.filter((order) => order.status === 'READY').length;
  const activeCount = orders.filter((order) => order.status === 'IN_DELIVERY').length;
  const completedToday = orders.filter((order) => order.status === 'DELIVERED' && order.updatedAt && new Date(order.updatedAt).toDateString() === new Date().toDateString()).length;
  const issueCount = orders.filter((order) => order.status === 'FAILED_DELIVERY').length;

  return <SafeAreaView style={styles.safe}>
    <StatusBar barStyle="dark-content" />
    <KeyboardAvoidingView style={styles.app} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={styles.topbar}>
        <View style={styles.brandSmall}>
          <View style={styles.logoTile}><Image source={mascot} style={styles.topLogo} resizeMode="contain" /></View>
          <View><Text style={styles.brandSmallText}>MEDIGO</Text><Text style={styles.brandSmallSub}>DELIVERY PARTNER</Text></View>
        </View>
        <View style={styles.topActions}>
          {networkConnected === false && <View style={styles.offlineBadge} accessibilityRole="text" accessibilityLabel="No internet connection">
            <View style={styles.offlineDot} />
            <Text style={styles.offlineBadgeText}>Offline</Text>
          </View>}
          <Pressable style={[styles.notificationBell, styles.headerActionAccessible, (notificationMenuOpen || tab === 'notifications') && styles.notificationBellActive]} onPress={() => {
            const open = !notificationMenuOpen;
            setNotificationMenuOpen(open);
            if (open) void notificationsQuery.refetch();
          }} accessibilityRole="button" accessibilityLabel={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'} accessibilityState={{ expanded: notificationMenuOpen }} disabled={registrationSetup}>
            <View style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center' }}><MobileIcon name="bell" color={(notificationMenuOpen || tab === 'notifications') ? '#176447' : '#52645a'} size={18} /></View>
            {unreadCount > 0 && <View style={styles.notificationDot}><Text style={styles.notificationDotText}>{unreadCount > 99 ? '99+' : unreadCount}</Text></View>}
          </Pressable>
          <Pressable style={[styles.avatar, styles.headerActionAccessible, tab === 'profile' && styles.avatarActive]} onPress={() => { setNotificationMenuOpen(false); setTab('profile'); setSelectedOrderId(''); }} accessibilityRole="button" accessibilityLabel="Profile">
            {avatarSource && !profilePhotoLoadFailed ? <Image source={avatarSource} style={styles.avatarImage} resizeMode="cover" onError={() => setProfilePhotoLoadFailed(true)} /> : <Text style={[styles.avatarText, tab === 'profile' && styles.avatarTextActive]}>{initials(profile?.name)}</Text>}
          </Pressable>
        </View>
      </View>
      {notificationMenuOpen && !registrationSetup && <View style={styles.notificationMenu} accessibilityLabel="Recent notifications">
        <View style={styles.notificationMenuHeader}>
          <Text style={styles.cardTitle}>Notifications</Text>
          <Text style={styles.muted}>{unreadCount} unread</Text>
        </View>
        {notificationsQuery.isError && !notificationsQuery.data ? <View style={styles.notificationMenuEmpty}>
          <Text style={styles.body}>Notifications couldn’t be loaded.</Text>
          <Pressable accessibilityRole="button" style={styles.secondary} onPress={() => void notificationsQuery.refetch()}><Text style={styles.secondaryText}>Try again</Text></Pressable>
        </View> : notificationsQuery.data?.data.slice(0, 4).length ? notificationsQuery.data.data.slice(0, 4).map((item) => <View key={item.id} style={[styles.notificationPreview, !item.readAt && styles.notificationPreviewUnread]}>
          <Pressable accessibilityRole="button" style={styles.notificationPreviewContent} onPress={() => {
            setNotificationMenuOpen(false);
            if (item.resourceType === 'Order' && item.resourceId) {
              setTab('deliveries');
              setSelectedOrderId(item.resourceId);
              void markDeliveryNotificationRead(item);
              void ordersQuery.refetch();
            } else {
              void markDeliveryNotificationRead(item);
            }
          }}>
            <Text numberOfLines={1} style={styles.cardTitle}>{item.title}</Text>
            <Text numberOfLines={2} style={styles.body}>{item.message}</Text>
            <Text style={styles.muted}>{dateTime(item.createdAt)}</Text>
          </Pressable>
          {!item.readAt && <Pressable accessibilityRole="button" style={styles.notificationReadButton} onPress={() => void markDeliveryNotificationRead(item)}><Text style={styles.link}>Read</Text></Pressable>}
        </View>) : <View style={styles.notificationMenuEmpty}>
          {notificationsQuery.isFetching ? <ActivityIndicator color={C.green} /> : <Text style={styles.body}>You’re all caught up.</Text>}
        </View>}
        {unreadCount > 0 && <Pressable
          accessibilityRole="button"
          style={[styles.notificationClear, markAllNotificationsReadMutation.isPending && styles.disabled]}
          disabled={markAllNotificationsReadMutation.isPending}
          onPress={() => markAllNotificationsReadMutation.mutate()}
        >
          <Text style={styles.link}>{markAllNotificationsReadMutation.isPending ? 'Clearing…' : 'Mark all as read'}</Text>
        </Pressable>}
        <Pressable accessibilityRole="button" style={styles.notificationMore} onPress={() => {
          setNotificationMenuOpen(false);
          setTab('notifications');
          setSelectedOrderId('');
        }}><Text style={styles.secondaryText}>More · View all notifications</Text></Pressable>
      </View>}
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}>
        {networkConnected === false && !registrationSetup && <View style={styles.offlineNotice} accessibilityRole="alert">
          <Text style={styles.offlineNoticeTitle}>You’re offline</Text>
          <Text style={styles.offlineNoticeText}>Showing the latest information available. Reconnect to accept offers or update deliveries.</Text>
        </View>}
        {registrationSetup && tab !== 'profile' ? (
          <View style={styles.lockedFeature} accessibilityRole="alert">
            <View style={styles.lockedFeatureIcon}><MobileIcon name="lock" color={C.green} size={34} /></View>
            <Text style={styles.lockedFeatureTitle}>Feature locked</Text>
            <Text style={styles.body}>Complete your profile and wait for verification to unlock delivery features.</Text>
            <Pressable style={styles.primary} onPress={() => setTab('profile')}><Text style={styles.primaryText}>Go to profile</Text></Pressable>
            <View style={styles.lockWatermark} accessibilityElementsHidden><MobileIcon name="lock" color="rgba(23, 100, 71, 0.055)" size={180} /></View>
          </View>
        ) : (
          <>
            {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
            {notice ? <Text style={styles.success} accessibilityLiveRegion="polite">{notice}</Text> : null}
            {tab === 'home' && <>
              <View style={styles.dashboardHero}>
                <View style={styles.headingRow}>
                  <View style={styles.dashboardWelcome}>
                    <Text style={styles.eyebrow}>YOUR DELIVERY DASHBOARD</Text>
                    <Text style={styles.title}>{dashboardGreeting}, {profile?.name || 'Partner'}</Text>
                    <Text style={styles.subtitle}>Your daily overview and next delivery are here.</Text>
                  </View>
                  <Pressable accessibilityRole="button" accessibilityLabel={ordersQuery.isFetching ? 'Refreshing deliveries' : 'Refresh deliveries'} disabled={ordersQuery.isFetching} onPress={() => void ordersQuery.refetch()} style={[styles.refresh, styles.refreshAccessible]}>
                    {ordersQuery.isFetching ? <ActivityIndicator color={C.green} size="small" /> : <Text style={styles.link}>↻</Text>}
                  </Pressable>
                </View>
                <Text style={styles.dashboardDate}>{dashboardDate}</Text>
              </View>
              <View style={[styles.availability, profile?.available && styles.availabilityOnline]}>
                <View style={styles.availabilityLeft}><View style={[styles.dot, profile?.available && styles.dotOnline]} /><View style={styles.availabilityCopy}><Text style={styles.availabilityTitle}>{profile?.available ? 'You’re online' : 'You’re offline'}</Text><Text style={styles.availabilityText}>{!profile?.active ? 'Your account is inactive. Contact support for help.' : profile?.available ? 'You’re visible and can receive new delivery offers.' : 'Go online when you’re ready to receive delivery offers.'}</Text></View></View><Switch accessibilityLabel={profile?.available ? 'Go offline' : 'Go online'} accessibilityState={{ checked: !!profile?.available, disabled: availabilityMutation.isPending || !profile?.active }} value={!!profile?.available} disabled={availabilityMutation.isPending || !profile?.active} onValueChange={(val) => availabilityMutation.mutate(val)} thumbColor="#fff" trackColor={{ false: '#d7ded9', true: C.green }} />
              </View>
              <View style={styles.statGrid}>
                <View style={styles.stat}><Text style={styles.statValue}>{ordersQuery.isLoading && !orders.length ? '—' : pickupCount}</Text><Text style={styles.statLabel}>Ready for pickup</Text></View>
                <View style={styles.stat}><Text style={styles.statValue}>{ordersQuery.isLoading && !orders.length ? '—' : activeCount}</Text><Text style={styles.statLabel}>Out for delivery</Text></View>
                <View style={styles.stat}><Text style={styles.statValue}>{ordersQuery.isLoading && !orders.length ? '—' : completedToday}</Text><Text style={styles.statLabel}>Completed today</Text></View>
                <View style={styles.stat}><Text style={styles.statValue}>{ordersQuery.isLoading && !orders.length ? '—' : issueCount}</Text><Text style={styles.statLabel}>Needs attention</Text></View>
              </View>
              <View style={styles.card}>
                <View style={styles.sectionHead}><View><Text style={styles.eyebrow}>NEW OFFERS</Text><Text style={styles.sectionTitle}>Delivery offers to accept</Text></View><Text style={styles.offerCount}>{availableOrders.length} available</Text></View>
                {!profile?.available && <Text style={styles.hint}>Go online to accept a delivery offer.</Text>}
                {ordersQuery.isLoading && !orders.length ? <View style={styles.loadingInline}><ActivityIndicator color={C.green} /><Text style={styles.body}>Checking for delivery offers…</Text></View> : availableOrders.length ? availableOrders.slice(0, 3).map((order) => <OrderCard key={order.id} order={order} tracking={trackingOrderId === order.id} onMaps={openMaps} onStatus={updateStatus} onPickup={(order) => { setHandoverOrderId(order.id); setHandoverIntegrityChecked(false); setHandoverTempInput(''); }} onDecision={decideAssignment} onTrack={startTracking} onDetails={() => setSelectedOrderId(order.id)} busy={statusMutation.isPending || assignmentMutation.isPending || arrivalMutation.isPending || pickupMutation.isPending || !profile?.available} />) : <View style={styles.offerEmpty}><Text style={styles.cardTitle}>No new offers right now</Text><Text style={styles.body}>We’ll show new delivery offers here as soon as they’re available.</Text></View>}
              </View>
              <View style={styles.sectionHead}><Text style={styles.sectionTitle}>Active assignments</Text><Pressable accessibilityRole="button" onPress={() => setTab('deliveries')}><Text style={styles.link}>See all ({assignedOrders.length})</Text></Pressable></View>
              {ordersQuery.isLoading && !orders.length ? <View style={styles.empty}><ActivityIndicator color={C.green} /><Text style={styles.body}>Loading assignments…</Text></View> : activeOrders.length ? activeOrders.slice(0, 2).map((order) => <OrderCard key={order.id} order={order} tracking={trackingOrderId === order.id} onMaps={openMaps} onStatus={updateStatus} onPickup={(order) => { setHandoverOrderId(order.id); setHandoverIntegrityChecked(false); setHandoverTempInput(''); }} onDecision={decideAssignment} onTrack={startTracking} onDetails={() => setSelectedOrderId(order.id)} busy={statusMutation.isPending || assignmentMutation.isPending || arrivalMutation.isPending || pickupMutation.isPending} />) : <Empty title="No active deliveries" copy="New assignments will appear here when available." onRetry={() => void ordersQuery.refetch()} />}
            </>}
            {tab === 'deliveries' && <>
              <View style={styles.headingRow}>
                <View><Text style={styles.eyebrow}>ASSIGNMENTS</Text><Text style={styles.title}>My deliveries</Text><Text style={styles.subtitle}>Pickup, progress, and handoff details.</Text></View>
                <Pressable onPress={() => void ordersQuery.refetch()} style={styles.refresh}><Text style={styles.link}>↻</Text></Pressable>
              </View>
              <View style={styles.card}>
                <View style={styles.sectionHead}><Text style={styles.sectionTitle}>Available deliveries</Text><Text style={styles.link}>{availableOrders.length}</Text></View>
                {ordersQuery.isLoading && !orders.length
                  ? <View style={styles.empty}><ActivityIndicator color={C.green} /><Text style={styles.body}>Loading available deliveries…</Text></View>
                  : availableOrders.length
                    ? <>
                      {!profile?.available && <Text style={styles.hint}>Go online to accept an available delivery.</Text>}
                      {availableOrders.map((order) => <OrderCard key={order.id} order={order} tracking={trackingOrderId === order.id} onMaps={openMaps} onStatus={updateStatus} onPickup={(order) => { setHandoverOrderId(order.id); setHandoverIntegrityChecked(false); setHandoverTempInput(''); }} onDecision={decideAssignment} onTrack={startTracking} onDetails={() => setSelectedOrderId(order.id)} busy={statusMutation.isPending || assignmentMutation.isPending || arrivalMutation.isPending || pickupMutation.isPending || !profile?.available} />)}
                    </>
                    : <Text style={styles.body}>Ready orders will appear here until another delivery partner accepts them.</Text>}
              </View>
              <View style={styles.filterRow}>{(['ALL', 'READY', 'IN_DELIVERY'] as Filter[]).map((item) => <Pressable key={item} style={filter === item ? styles.filterActive : styles.filter} onPress={() => setFilter(item)}><Text style={filter === item ? styles.filterTextActive : styles.filterText}>{item === 'ALL' ? 'All' : item === 'READY' ? 'Ready' : 'In progress'}</Text></Pressable>)}</View>
              {currentFilterOrders.length
                ? currentFilterOrders.map((order) => <OrderCard key={order.id} order={order} tracking={trackingOrderId === order.id} onMaps={openMaps} onStatus={updateStatus} onPickup={(order) => { setHandoverOrderId(order.id); setHandoverIntegrityChecked(false); setHandoverTempInput(''); }} onDecision={decideAssignment} onTrack={startTracking} onDetails={() => setSelectedOrderId(order.id)} busy={statusMutation.isPending || assignmentMutation.isPending || arrivalMutation.isPending || pickupMutation.isPending} />)
                : <Empty title="No assignments in this view" copy="Orders you accept will appear here with their pickup and delivery details." onRetry={() => void ordersQuery.refetch()} />}
            </>}
            {tab === 'history' && <><Text style={styles.eyebrow}>PAST WORK</Text><Text style={styles.title}>Delivery history</Text><Text style={[styles.subtitle, styles.bottomGap]}>Completed and reported deliveries.</Text><TextInput value={historyQuery} onChangeText={setHistoryQuery} placeholder="Search delivery ID" style={styles.input} accessibilityLabel="Search by delivery ID" /><TextInput value={historyDate} onChangeText={setHistoryDate} placeholder="Date · YYYY-MM-DD" style={styles.input} accessibilityLabel="Filter history by date" /><View style={styles.filterRow}>{(['ALL', 'DELIVERED', 'FAILED_DELIVERY', 'CANCELLED'] as const).map((item) => <Pressable key={item} style={historyStatus === item ? styles.filterActive : styles.filter} onPress={() => setHistoryStatus(item)}><Text style={historyStatus === item ? styles.filterTextActive : styles.filterText}>{item === 'ALL' ? 'All' : item === 'FAILED_DELIVERY' ? 'Failed' : item === 'DELIVERED' ? 'Delivery completed' : 'Cancelled'}</Text></Pressable>)}</View>{currentFilterOrders.length ? currentFilterOrders.map((order) => <OrderCard key={order.id} order={order} tracking={trackingOrderId === order.id} onMaps={openMaps} onStatus={updateStatus} onPickup={(order) => { setHandoverOrderId(order.id); setHandoverIntegrityChecked(false); setHandoverTempInput(''); }} onDecision={decideAssignment} onTrack={startTracking} onDetails={() => setSelectedOrderId(order.id)} busy={statusMutation.isPending} history />) : <Empty title="No deliveries match these filters" copy="Try another search, date, or status." onRetry={() => void ordersQuery.refetch()} />}</>}
            {tab === 'earnings' && <>
              <View style={styles.headingRow}>
                <View style={styles.earningsHeading}>
                  <Text style={styles.eyebrow}>PAYMENTS & SETTLEMENTS</Text>
                  <Text style={styles.title}>Earnings & payouts</Text>
                  <Text style={styles.subtitle}>Delivery credits, payout records, and earnings dispute resolutions.</Text>
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel="Refresh earnings" disabled={earningsQuery.isFetching} onPress={() => void earningsQuery.refetch()} style={styles.refresh}>
                  {earningsQuery.isFetching ? <ActivityIndicator color={C.green} size="small" /> : <Text style={styles.link}>↻</Text>}
                </Pressable>
              </View>
              {earningsQuery.isLoading ? (
                <View style={styles.earningsUnavailable}>
                  <ActivityIndicator color={C.green} />
                  <Text style={styles.body}>Loading earnings and payout information…</Text>
                </View>
              ) : earningsQuery.isError && !earningsQuery.data ? (
                <View style={styles.earningsUnavailable}>
                  <Text style={styles.earningsEmptyIcon}>!</Text>
                  <Text style={styles.cardTitle}>Earnings couldn’t be loaded</Text>
                  <Text style={styles.body}>{earningsQuery.error instanceof Error ? earningsQuery.error.message : 'Check your connection and try again.'}</Text>
                  <Pressable style={styles.secondary} onPress={() => void earningsQuery.refetch()}><Text style={styles.secondaryText}>Try again</Text></Pressable>
                </View>
              ) : earningsQuery.data?.ledgerConfigured ? (
                <>
                  <View style={styles.card}>
                    <Text style={styles.cardTitle}>Total settled · {earningsQuery.data.currency} {earningsQuery.data.totalSettled?.toFixed(2) || '0.00'}</Text>
                    <Text style={styles.body}>Pending settlement · {earningsQuery.data.currency} {earningsQuery.data.pendingSettlement?.toFixed(2) || '0.00'}</Text>
                    <Text style={styles.body}>In processing · {earningsQuery.data.currency} {earningsQuery.data.inProcessing?.toFixed(2) || '0.00'}</Text>
                    <Text style={styles.muted}>This month · {earningsQuery.data.currency} {earningsQuery.data.month?.toFixed(2) || '0.00'}</Text>
                  </View>
                  <Text style={styles.body}>{earningsQuery.data.message}</Text>

                  {earningsQuery.data.payouts?.length ? (
                    <View style={{ gap: 8 }}>
                      <Text style={styles.sectionTitle}>Confirmed payouts</Text>
                      {earningsQuery.data.payouts.map((payout) => (
                        <View key={payout.id} style={styles.card}>
                          <View style={styles.cardTop}>
                            <Text style={styles.cardTitle}>{payout.payoutReference}</Text>
                            <Text style={styles.status}>{label(payout.status)}</Text>
                          </View>
                          <Text style={styles.body}>{payout.currency} {payout.amount.toFixed(2)}{payout.settlementReference ? ` · Ref: ${payout.settlementReference}` : ''}</Text>
                          <Text style={styles.muted}>{new Date(payout.createdAt).toLocaleDateString()}</Text>
                          <Pressable
                            style={styles.secondary}
                            onPress={() => {
                              setDisputeTarget({ payoutId: payout.id, reference: payout.payoutReference });
                              setDisputeDescription('');
                            }}
                          >
                            <Text style={styles.secondaryText}>Dispute payout</Text>
                          </Pressable>
                        </View>
                      ))}
                    </View>
                  ) : null}

                  {earningsQuery.data.records.length ? (
                    <View style={{ gap: 8, marginTop: 8 }}>
                      <Text style={styles.sectionTitle}>Delivery credits</Text>
                      {earningsQuery.data.records.map((record) => (
                        <View key={record.id} style={styles.card}>
                          <View style={styles.cardTop}>
                            <Text style={styles.cardTitle}>{record.orderReference}</Text>
                            <Text style={styles.status}>{label(record.status)}</Text>
                          </View>
                          <Text style={styles.body}>{record.currency} {record.amount.toFixed(2)}{record.payoutReference ? ` · Payout: ${record.payoutReference}` : ''}</Text>
                          <Text style={styles.muted}>{new Date(record.createdAt).toLocaleString()}</Text>
                          {record.status !== 'DISPUTED' && (
                            <Pressable
                              style={styles.secondary}
                              onPress={() => {
                                setDisputeTarget({ earningId: record.id, reference: record.orderReference });
                                setDisputeDescription('');
                              }}
                            >
                              <Text style={styles.secondaryText}>Dispute credit</Text>
                            </Pressable>
                          )}
                        </View>
                      ))}
                    </View>
                  ) : (
                    <Empty title="No delivery credits yet" copy="Completed deliveries will appear here after they are credited." onRetry={() => void earningsQuery.refetch()} />
                  )}

                  {earningsQuery.data.disputes?.length ? (
                    <View style={{ gap: 8, marginTop: 8 }}>
                      <Text style={styles.sectionTitle}>Disputes & resolutions</Text>
                      {earningsQuery.data.disputes.map((dispute) => (
                        <View key={dispute.id} style={styles.card}>
                          <View style={styles.cardTop}>
                            <Text style={styles.cardTitle}>{dispute.reason.replaceAll('_', ' ')}</Text>
                            <Text style={styles.status}>{dispute.status}</Text>
                          </View>
                          <Text style={styles.body}>{dispute.description}</Text>
                          {dispute.resolutionNotes ? (
                            <Text style={styles.warning}>Admin note: {dispute.resolutionNotes}</Text>
                          ) : null}
                          <Text style={styles.muted}>Submitted {new Date(dispute.createdAt).toLocaleString()}</Text>
                        </View>
                      ))}
                    </View>
                  ) : null}

                  {/* Dispute Modal/Form */}
                  {disputeTarget ? (
                    <View style={[styles.card, { borderColor: C.green, borderWidth: 1.5 }]}>
                      <Text style={styles.eyebrow}>RAISE DISPUTE</Text>
                      <Text style={styles.cardTitle}>Inquiry for {disputeTarget.reference}</Text>
                      <Text style={styles.fieldLabel}>Dispute reason</Text>
                      {[
                        ['Incorrect amount', 'INCORRECT_AMOUNT'],
                        ['Missing payout', 'MISSING_PAYOUT'],
                        ['Delayed settlement', 'DELAYED_SETTLEMENT'],
                        ['Other inquiry', 'OTHER'],
                      ].map(([lbl, val]) => (
                        <Pressable
                          key={val}
                          style={disputeReason === val ? styles.filterActive : styles.filter}
                          onPress={() => setDisputeReason(val as any)}
                        >
                          <Text style={disputeReason === val ? styles.filterTextActive : styles.filterText}>{lbl}</Text>
                        </Pressable>
                      ))}
                      <Text style={styles.fieldLabel}>Details</Text>
                      <TextInput
                        value={disputeDescription}
                        onChangeText={setDisputeDescription}
                        placeholder="Explain the discrepancy..."
                        multiline
                        style={[styles.input, { minHeight: 70, textAlignVertical: 'top' }]}
                      />
                      <Primary
                        title="Submit dispute"
                        busy={disputeMutation.isPending}
                        onPress={() => {
                          if (disputeDescription.trim().length < 5) {
                            setError('Enter at least five characters describing the dispute.');
                            return;
                          }
                          disputeMutation.mutate();
                        }}
                      />
                      <Pressable style={styles.secondary} onPress={() => setDisputeTarget(null)}>
                        <Text style={styles.secondaryText}>Cancel</Text>
                      </Pressable>
                    </View>
                  ) : null}
                </>
              ) : (
                <View style={styles.earningsNotEnabled}>
                  <Text style={styles.earningsEmptyIcon}>₹</Text>
                  <View style={styles.earningsNotEnabledCopy}>
                    <Text style={styles.eyebrow}>EARNINGS STATUS</Text>
                    <Text style={styles.cardTitle}>Earnings tracking isn’t enabled yet</Text>
                    <Text style={styles.body}>MediGo hasn’t enabled earnings tracking yet. You can continue accepting and completing deliveries. Your delivery and payout history will appear here once it’s available.</Text>
                    <Pressable style={styles.secondary} onPress={() => { setSupportCategory('EARNINGS_DISCREPANCY'); setTab('support'); }}><Text style={styles.secondaryText}>Ask about earnings</Text></Pressable>
                  </View>
                </View>
              )}
            </>}
            {tab === 'support' && <>
              <Text style={styles.eyebrow}>HELP</Text>
              <Text style={styles.title}>Help & support</Text>
              <Text style={styles.subtitle}>Report a delivery, package, vehicle, or operational issue.</Text>
              <View style={styles.supportForm}>
                <Text style={styles.fieldLabel}>Issue type</Text>
                <Pressable accessibilityRole="button" accessibilityLabel={`Issue type: ${supportCategories.find((item) => item.value === supportCategory)?.label || 'Other'}`} style={styles.supportSelect} onPress={() => Alert.alert('Issue type', 'Choose the type of support you need.', [
                  ...supportCategories.map((item) => ({ text: item.label, onPress: () => setSupportCategory(item.value) })),
                  { text: 'Cancel', style: 'cancel' as const },
                ])}>
                  <Text style={styles.supportSelectText}>{supportCategories.find((item) => item.value === supportCategory)?.label || 'Choose an issue type'}</Text>
                  <Text style={styles.supportSelectArrow}>⌄</Text>
                </Pressable>
                <Text style={styles.fieldLabel}>Details</Text>
                <TextInput value={supportMessage} onChangeText={setSupportMessage} placeholder="Describe what happened and include an order reference if relevant." multiline maxLength={2000} style={[styles.input, styles.supportDetails]} accessibilityLabel="Support request details" />
                <Primary title="Submit support request" busy={supportMutation.isPending} disabled={supportMessage.trim().length < 5} onPress={() => {
                  if (supportMessage.trim().length < 5) {
                    setError('Add at least five characters describing the issue.');
                    return;
                  }
                  supportMutation.mutate();
                }} />
              </View>
              <Text style={styles.sectionTitle}>My support requests</Text>
              {supportQuery.isLoading ? <View style={styles.empty}><ActivityIndicator color={C.green} /><Text style={styles.body}>Loading support requests…</Text></View> : supportQuery.data?.length ? supportQuery.data.map((ticket) => <View key={ticket.id} style={styles.supportTicket}>
                <View style={styles.supportTicketHeader}>
                  <Text style={styles.cardTitle}>{label(ticket.category)}</Text>
                  <Text style={[styles.supportStatus, ticket.status !== 'OPEN' && styles.supportStatusResolved]}>{label(ticket.status)}</Text>
                </View>
                <Text style={styles.body}>{text(ticket.message, 'No details provided.')}</Text>
                {ticket.response ? <View style={styles.supportResponse}><Text style={styles.supportResponseLabel}>Support response</Text><Text style={styles.body}>{ticket.response}</Text></View> : null}
                <Text style={styles.muted}>{dateTime(ticket.createdAt)}</Text>
              </View>) : <Empty title="No support requests yet" copy="Submit a request above and its status will appear here." onRetry={() => void supportQuery.refetch()} />}
            </>}
            {tab === 'notifications' && <>
              <Text style={styles.eyebrow}>UPDATES</Text>
              <Text style={styles.title}>Notifications</Text>
              <View style={styles.notificationPageHeading}>
                <Text style={styles.subtitle}>{unreadCount} unread · New updates appear automatically.</Text>
                <View style={styles.notificationPageActions}>
                  {unreadCount > 0 && <Pressable
                    accessibilityRole="button"
                    disabled={markAllNotificationsReadMutation.isPending}
                    style={[styles.notificationClear, markAllNotificationsReadMutation.isPending && styles.disabled]}
                    onPress={() => markAllNotificationsReadMutation.mutate()}
                  >
                    <Text style={styles.link}>{markAllNotificationsReadMutation.isPending ? 'Clearing…' : 'Mark all as read'}</Text>
                  </Pressable>}
                  <Pressable accessibilityRole="button" accessibilityLabel="Refresh notifications" disabled={notificationsQuery.isFetching} onPress={() => void notificationsQuery.refetch()} style={styles.refresh}>
                    {notificationsQuery.isFetching ? <ActivityIndicator color={C.green} size="small" /> : <Text style={styles.link}>↻</Text>}
                  </Pressable>
                </View>
              </View>
              {notificationsQuery.isError && !notificationsQuery.data ? (
                <View style={styles.empty}>
                  <Text style={styles.cardTitle}>Notifications couldn’t be loaded</Text>
                  <Text style={styles.body}>{notificationsQuery.error instanceof Error ? notificationsQuery.error.message : 'Check your connection and try again.'}</Text>
                  <Pressable accessibilityRole="button" style={styles.secondary} onPress={() => void notificationsQuery.refetch()}><Text style={styles.secondaryText}>Try again</Text></Pressable>
                </View>
              ) : notificationsQuery.isLoading ? (
                <View style={styles.empty}><ActivityIndicator color={C.green} /><Text style={styles.body}>Loading notifications…</Text></View>
              ) : notificationsQuery.data?.data.length ? notificationsQuery.data.data.map((item) => <View key={item.id} style={[styles.card, !item.readAt && styles.notificationUnread]}>
                <View style={styles.notificationCardHeader}>
                  <Text style={styles.eyebrow}>{dateTime(item.createdAt)}</Text>
                  <Text style={[styles.notificationReadState, !item.readAt && styles.notificationUnreadState]}>{item.readAt ? 'Read' : 'Unread'}</Text>
                </View>
                <Text style={styles.cardTitle}>{item.title}</Text>
                <Text style={styles.body}>{item.message}</Text>
                {item.resourceType === 'Order' && item.resourceId && <Pressable accessibilityRole="button" style={styles.secondary} onPress={() => {
                  setTab('deliveries');
                  setSelectedOrderId(item.resourceId!);
                  void markDeliveryNotificationRead(item);
                  void ordersQuery.refetch();
                }}><Text style={styles.secondaryText}>View delivery</Text></Pressable>}
                {!item.readAt && <Pressable accessibilityRole="button" style={styles.secondary} onPress={() => void markDeliveryNotificationRead(item)}><Text style={styles.secondaryText}>Mark as read</Text></Pressable>}
              </View>) : <Empty title="You’re all caught up" copy="New assignments and delivery changes will appear here." onRetry={() => void notificationsQuery.refetch()} />}
            </>}
            {tab === 'profile' && registrationSetup && (registrationSubmitted || profile?.registrationRequired === false) && <>
              <Text style={styles.eyebrow}>APPLICATION STATUS</Text>
              <Text style={styles.title}>{profile?.registrationStatus === 'APPROVED' ? 'Application approved' : profile?.registrationStatus === 'REJECTED' ? 'Application declined' : 'Application submitted'}</Text>
              <View style={styles.card}>
                {profile?.registrationStatus === 'APPROVED' ? <>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><MobileIcon name="check" color={C.green} /><Text style={styles.success}>Your delivery partner verification is approved</Text></View>
                  <Text style={styles.body}>Sign out and sign in again to access delivery features.</Text>
                  <Pressable accessibilityRole="button" style={styles.secondary} onPress={() => void signOut()}><Text style={styles.secondaryText}>Sign in to continue</Text></Pressable>
                </> : profile?.registrationStatus === 'REJECTED' ? <>
                  <Text style={styles.error}>Your delivery partner verification was declined.</Text>
                  <Text style={styles.body}>Please contact MediGo support for assistance.</Text>
                </> : <>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><MobileIcon name="check" color={C.green} /><Text style={styles.success}>Your profile is under review</Text></View>
                  <Text style={styles.body}>Your details and documents are with our team for verification. We’ll notify you here when your application has been reviewed.</Text>
                </>}
              </View>
            </>}
            {tab === 'profile' && registrationSetup && !registrationSubmitted && profile?.registrationRequired !== false && <>
              <Text style={styles.eyebrow}>YOUR ACCOUNT</Text>
              <Text style={styles.title}>Complete your profile</Text>
              <Text style={styles.subtitle}>Submit the required details for verification. Other features unlock after approval.</Text>
              {registrationSetupForm}
            </>}
            {tab === 'profile' && !registrationSetup && !profile && <View style={styles.empty}>
              {profileQuery.isLoading ? <ActivityIndicator color={C.green} /> : <Text style={styles.cardTitle}>Profile unavailable</Text>}
              <Text style={styles.body}>{profileQuery.isLoading ? 'Loading your account details…' : 'We could not load your account details. Try again.'}</Text>
              {!profileQuery.isLoading ? <Pressable accessibilityRole="button" style={styles.secondary} onPress={() => void profileQuery.refetch()}><Text style={styles.secondaryText}>Retry</Text></Pressable> : null}
            </View>}
            {tab === 'profile' && !registrationSetup && profile && <>
              <Text style={styles.eyebrow}>YOUR ACCOUNT</Text>
              <Text style={styles.title}>Profile</Text>
              <Text style={styles.subtitle}>Manage your profile, contact details, and account settings.</Text>
              <View style={styles.card}>
                <View style={styles.profileHead}>
                  <View style={[styles.avatar, styles.avatarLarge]}>
                    {avatarSource && !profilePhotoLoadFailed ? <Image source={avatarSource} style={styles.avatarImage} resizeMode="cover" onError={() => setProfilePhotoLoadFailed(true)} /> : <Text style={styles.avatarText}>{initials(profile?.name)}</Text>}
                  </View>
                  <View style={styles.profileHeadingText}>
                    <Text style={styles.cardTitle}>{profile?.name || 'Delivery partner'}</Text>
                    <Text style={styles.body}>{profile?.active ? 'Active account' : 'Account unavailable'} · {profile?.available ? 'Online' : 'Offline'}</Text>
                    <Text style={styles.muted}>Partner ID · {profile?.id || '—'}</Text>
                  </View>
                </View>
                <View style={styles.buttonRow}>
                  <Pressable accessibilityRole="button" style={styles.secondary} disabled={profilePhotoBusy} onPress={() => void chooseProfilePhoto()}><Text style={styles.secondaryText}>{avatarSource ? 'Replace photo' : 'Choose photo'}</Text></Pressable>
                  {selectedProfilePhoto ? <Primary title="Save photo" busy={profilePhotoBusy} onPress={() => void saveProfilePhoto()} /> : null}
                  {selectedProfilePhoto || profile?.profilePhotoUrl ? <Pressable accessibilityRole="button" style={styles.secondary} disabled={profilePhotoBusy} onPress={() => void removeProfilePhoto()}><Text style={styles.secondaryText}>Remove photo</Text></Pressable> : null}
                </View>
                <Text style={styles.hint}>JPG, PNG, or WebP · maximum 5 MB. Your photo is private to your account.</Text>
              </View>
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Personal information</Text>
                <Text style={styles.fieldLabel}>Full name *</Text>
                <TextInput accessibilityLabel="Full name" autoCapitalize="words" maxLength={120} value={profileDraft.name} onChangeText={(value) => setProfileDraft((draft) => ({ ...draft, name: value }))} style={styles.input} />
                {profileDraft.name && profileErrors.name ? <Text style={styles.fieldError}>{profileErrors.name}</Text> : null}
                <Text style={styles.fieldLabel}>Phone number *</Text>
                <TextInput accessibilityLabel="Phone number" keyboardType="phone-pad" value={profileDraft.phone} onChangeText={(value) => setProfileDraft((draft) => ({ ...draft, phone: value }))} style={styles.input} />
                {profileDraft.phone && profileErrors.phone ? <Text style={styles.fieldError}>{profileErrors.phone}</Text> : null}
                <Text style={styles.fieldLabel}>Email address</Text>
                <TextInput accessibilityLabel="Email address (read-only)" value={profile?.email || ''} editable={false} style={[styles.input, styles.readOnlyInput]} />
                <Text style={styles.hint}>Email is read-only. Contact support if it needs to be changed.</Text>
              </View>
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Address</Text>
                <Text style={styles.fieldLabel}>Address line *</Text>
                <TextInput accessibilityLabel="Address line" autoCapitalize="words" value={profileDraft.addressLine1} onChangeText={(value) => setProfileDraft((draft) => ({ ...draft, addressLine1: value }))} style={styles.input} />
                {profileDraft.addressLine1 && profileErrors.addressLine1 ? <Text style={styles.fieldError}>{profileErrors.addressLine1}</Text> : null}
                <Text style={styles.fieldLabel}>Area *</Text>
                <TextInput accessibilityLabel="Area" autoCapitalize="words" value={profileDraft.area} onChangeText={(value) => setProfileDraft((draft) => ({ ...draft, area: value }))} style={styles.input} />
                {profileDraft.area && profileErrors.area ? <Text style={styles.fieldError}>{profileErrors.area}</Text> : null}
                <Text style={styles.fieldLabel}>City *</Text>
                <TextInput accessibilityLabel="City" autoCapitalize="words" value={profileDraft.city} onChangeText={(value) => setProfileDraft((draft) => ({ ...draft, city: value }))} style={styles.input} />
                {profileDraft.city && profileErrors.city ? <Text style={styles.fieldError}>{profileErrors.city}</Text> : null}
                <Text style={styles.fieldLabel}>State *</Text>
                <TextInput accessibilityLabel="State" autoCapitalize="words" value={profileDraft.state} onChangeText={(value) => setProfileDraft((draft) => ({ ...draft, state: value }))} style={styles.input} />
                {profileDraft.state && profileErrors.state ? <Text style={styles.fieldError}>{profileErrors.state}</Text> : null}
                <Text style={styles.fieldLabel}>6-digit PIN code *</Text>
                <TextInput accessibilityLabel="PIN code" keyboardType="number-pad" maxLength={6} value={profileDraft.postalCode} onChangeText={(value) => setProfileDraft((draft) => ({ ...draft, postalCode: value.replace(/\D/g, '').slice(0, 6) }))} style={styles.input} />
                {profileDraft.postalCode && profileErrors.postalCode ? <Text style={styles.fieldError}>{profileErrors.postalCode}</Text> : null}
              </View>
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Delivery details</Text>
                <Text style={styles.fieldLabel}>Vehicle type *</Text>
                <View style={styles.choiceRow}>
                  {profileDraft.vehicleType === 'CYCLE' ? <Text style={styles.hint}>This account has a legacy cycle vehicle. Choose an available vehicle to replace it.</Text> : null}
                  {([['E-bike', 'E_BIKE'], ['Two-wheeler', 'TWO_WHEELER']] as const).map(([title, value]) => (
                    <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: profileDraft.vehicleType === value }} style={profileDraft.vehicleType === value ? styles.choiceActive : styles.choice} onPress={() => setProfileDraft((draft) => ({ ...draft, vehicleType: value }))}>
                      <Text style={profileDraft.vehicleType === value ? styles.choiceTextActive : styles.choiceText}>{title}</Text>
                    </Pressable>
                  ))}
                </View>
                <Info label="Availability" value={profile?.available ? 'Online' : 'Offline'} />
                <Info label="GPS permission" value={locationStatus} />
                <Pressable style={styles.secondary} onPress={() => void Linking.openSettings()}><Text style={styles.secondaryText}>Location settings</Text></Pressable>
                <Text style={styles.body}>Location is shared only during an active delivery after you enable tracking.</Text>
              </View>
              {!profileValid ? <Text style={styles.hint}>Complete all required profile fields before saving.</Text> : null}
              <Primary title="Save profile changes" busy={profileUpdateMutation.isPending} disabled={!profileValid} onPress={() => profileUpdateMutation.mutate()} />
              <Pressable style={styles.secondary} onPress={() => void signOut()}><Text style={styles.secondaryText}>Sign out</Text></Pressable>
            </>}

            {/* Selected Order Details */}
            {selected && (
              <View style={styles.card}>
                <View style={styles.sectionHead}>
                  <View>
                    <Text style={styles.eyebrow}>DELIVERY DETAILS</Text>
                    <Text style={styles.sectionTitle}>{selected.publicId}</Text>
                  </View>
                  <Pressable onPress={() => { setSelectedOrderId(''); setFailureReasonOrderId(''); setVerificationOrderId(''); setHandoverOrderId(''); }}>
                    <Text style={styles.link}>Close</Text>
                  </Pressable>
                </View>
                <OrderInfo order={selected} onMaps={openMaps} detailed />
                {trackingOrderId === selected.id && <View style={styles.trackingActiveNotice} accessibilityRole="text">
                  <View style={styles.trackingActiveDot} />
                  <Text style={styles.trackingActiveText}>Location sharing is active for this delivery.</Text>
                </View>}

                {['APPROVED', 'PREPARING', 'READY'].includes(selected.status) && selected.deliveryAssignments?.[0]?.status === 'ASSIGNED' && (
                  <>
                    <Primary title="Accept delivery" busy={assignmentMutation.isPending} onPress={() => decideAssignment(selected, 'accept')} />
                    <Pressable style={styles.secondary} onPress={() => decideAssignment(selected, 'reject')}>
                      <Text style={styles.secondaryText}>Decline assignment</Text>
                    </Pressable>
                  </>
                )}
                {['APPROVED', 'PREPARING'].includes(selected.status) && selected.deliveryAssignments?.[0]?.status === 'ACCEPTED' && (
                  <Text style={styles.hint}>You accepted this delivery. The pharmacy is preparing the order; pickup actions will be available when it is ready.</Text>
                )}
                {selected.status === 'READY' && selected.deliveryAssignments?.[0]?.status === 'ACCEPTED' && (
                  <Primary title="Confirm arrival at pharmacy" busy={arrivalMutation.isPending} onPress={() => arrivalMutation.mutate(selected)} />
                )}

                {selected.status === 'READY' && selected.deliveryAssignments?.[0]?.status === 'ARRIVED_AT_PHARMACY' && (
                  <Primary
                    title="Inspect & confirm package handover"
                    busy={pickupMutation.isPending}
                    onPress={() => {
                      setHandoverOrderId(selected.id);
                      setHandoverIntegrityChecked(false);
                      setHandoverTempInput('');
                    }}
                  />
                )}

                {/* Handover Inspection Box */}
                {handoverOrderId === selected.id && (
                  <View style={[styles.card, { borderColor: C.green, borderWidth: 1.5 }]}>
                    <Text style={styles.eyebrow}>HANDOVER INSPECTION</Text>
                    <Text style={styles.cardTitle}>Verify package before pickup</Text>

                    {selected.handlingInstructions ? (
                      <Text style={styles.warning}>Special handling: {selected.handlingInstructions}</Text>
                    ) : null}

                    {selected.requiresTemperatureControl ? (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><MobileIcon name="thermometer" color="#0277bd" /><Text style={[styles.body, { color: '#0277bd', fontWeight: '700' }]}>Cold Chain Item · Temperature monitored</Text></View>
                    ) : null}

                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 6 }}>
                      <Switch
                        value={handoverIntegrityChecked}
                        onValueChange={setHandoverIntegrityChecked}
                        trackColor={{ false: '#d7ded9', true: C.green }}
                      />
                      <Text style={[styles.body, { flex: 1, fontWeight: '700' }]}>
                        Package seal is intact and undamaged
                      </Text>
                    </View>

                    {selected.requiresTemperatureControl ? (
                      <View style={{ gap: 4 }}>
                        <Text style={styles.fieldLabel}>Handover Temperature (°C)</Text>
                        <TextInput
                          value={handoverTempInput}
                          onChangeText={setHandoverTempInput}
                          keyboardType="numeric"
                          placeholder="e.g. 4.0"
                          style={styles.input}
                        />
                      </View>
                    ) : null}

                    <Primary
                      title="Confirm handover & start delivery"
                      busy={pickupMutation.isPending}
                      onPress={() => {
                        if (!handoverIntegrityChecked) {
                          setError('You must confirm package integrity before accepting handover.');
                          return;
                        }
                        let temp: number | undefined;
                        if (handoverTempInput.trim()) {
                          const parsed = parseFloat(handoverTempInput);
                          if (isNaN(parsed) || parsed < -50 || parsed > 50) {
                            setError('Enter a valid temperature between -50°C and 50°C.');
                            return;
                          }
                          temp = parsed;
                        }
                        pickupMutation.mutate({ order: selected, temperature: temp });
                      }}
                    />
                    <Pressable style={styles.secondary} onPress={() => setHandoverOrderId('')}>
                      <Text style={styles.secondaryText}>Cancel</Text>
                    </Pressable>
                  </View>
                )}

                {selected.status === 'IN_DELIVERY' && (
                  <>
                    <Pressable style={[styles.secondary, trackingOrderId === selected.id && styles.trackingActiveButton]} disabled={trackingOrderId === selected.id} onPress={() => startTracking(selected)}>
                      <Text style={[styles.secondaryText, trackingOrderId === selected.id && styles.trackingActiveText]}>{trackingOrderId === selected.id ? 'Location sharing active' : 'Share location for this delivery'}</Text>
                    </Pressable>
                    <Primary title="Enter delivery code" busy={statusMutation.isPending} onPress={() => updateStatus(selected, 'DELIVERED')} />
                    <Pressable style={styles.secondary} onPress={() => updateStatus(selected, 'FAILED_DELIVERY')}>
                      <Text style={styles.secondaryText}>Report delivery issue</Text>
                    </Pressable>

                    {verificationOrderId === selected.id && (
                      <View>
                        <Text style={styles.fieldLabel}>Ask the customer for their six-digit delivery code</Text>
                        <TextInput value={verificationCodeInput} onChangeText={setVerificationCodeInput} keyboardType="number-pad" maxLength={6} accessibilityLabel="Customer delivery code" placeholder="6-digit code" style={styles.input} />
                        <Primary title="Verify code and complete" busy={statusMutation.isPending} onPress={() => { if (!/^\d{6}$/.test(verificationCodeInput)) { setError('Enter the six-digit customer delivery code.'); return; } statusMutation.mutate({ order: selected, status: 'DELIVERED', verificationCode: verificationCodeInput }); }} />
                        <Pressable style={styles.secondary} onPress={() => setVerificationOrderId('')}><Text style={styles.secondaryText}>Cancel</Text></Pressable>
                      </View>
                    )}

                    {failureReasonOrderId === selected.id && (
                      <View>
                        <Text style={styles.fieldLabel}>Select failure reason</Text>
                        {[
                          ['Customer unavailable', 'CUSTOMER_UNAVAILABLE'],
                          ['Incorrect address', 'INCORRECT_ADDRESS'],
                          ['Customer refused', 'CUSTOMER_REFUSED'],
                          ['OTP verification failed', 'OTP_FAILURE'],
                          ['Package damaged', 'PACKAGE_DAMAGED'],
                          ['Package missing', 'PACKAGE_MISSING'],
                          ['Other', 'OTHER'],
                        ].map(([lbl, reason]) => (
                          <Pressable key={reason} style={styles.secondary} disabled={statusMutation.isPending} onPress={() => { setFailureReasonOrderId(''); statusMutation.mutate({ order: selected, status: 'FAILED_DELIVERY', failureReason: reason }); }}>
                            <Text style={styles.secondaryText}>{lbl}</Text>
                          </Pressable>
                        ))}
                        <Pressable style={styles.secondary} onPress={() => setFailureReasonOrderId('')}><Text style={styles.secondaryText}>Cancel</Text></Pressable>
                      </View>
                    )}
                  </>
                )}

                {selected.status === 'FAILED_DELIVERY' && ['PACKAGE_DAMAGED', 'PACKAGE_MISSING'].includes(selected.deliveryAttempts?.[0]?.reason || '') && (
                  <Primary title="Confirm return to pharmacy" busy={statusMutation.isPending} onPress={() => returnDamagedPackage(selected)} />
                )}
              </View>
            )}
          </>
        )}
      </ScrollView>
      <View style={[styles.bottomNav, styles.bottomNavAccessible]}>
        {(['home', 'deliveries', 'history', 'earnings', 'support', 'profile'] as const).map((item) => (
          <Pressable key={item} style={[styles.navButton, styles.navButtonAccessible]} accessibilityRole="button" accessibilityLabel={`${item === 'earnings' ? 'Earnings' : item === 'support' ? 'Help and support' : item[0].toUpperCase() + item.slice(1)} tab${registrationSetup && item !== 'profile' ? ', locked' : ''}`} accessibilityState={{ selected: tab === item, disabled: registrationSetup && item !== 'profile' }} onPress={() => { setTab(item); setSelectedOrderId(''); }}>
            <Text style={[styles.navIcon, styles.navIconAccessible, tab === item && styles.navActive]}>{({ home: '⌂', deliveries: '▣', history: '◷', earnings: '₹', support: '?', profile: '●' })[item]}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}><Text style={[styles.navLabel, styles.navLabelAccessible, tab === item && styles.navActive]}>{({ home: 'Home', deliveries: 'Deliveries', history: 'History', earnings: 'Earn', support: 'Help', profile: 'Profile' })[item]}</Text>{registrationSetup && item !== 'profile' && <MobileIcon name="lock" size={11} color={tab === item ? C.green : C.muted} />}</View>
          </Pressable>
        ))}
      </View>
    </KeyboardAvoidingView></SafeAreaView>;
}

const C = { green: '#176447', dark: '#0f4430', soft: '#e8f5ed', ink: '#182c28', muted: '#78877f', border: '#e5ece7', bg: '#f5f8f5' };
function MobileIcon({ name, size = 16, color = C.green }: { name: 'bell' | 'check' | 'lock' | 'thermometer'; size?: number; color?: string }) {
  if (name === 'check') return <View style={{ width: size * 0.55, height: size * 0.3, borderLeftWidth: 2, borderBottomWidth: 2, borderColor: color, transform: [{ rotate: '-45deg' }], marginTop: -size * 0.08 }} />;
  if (name === 'lock') return <View style={{ width: size * 0.7, height: size * 0.55, borderWidth: Math.max(1.5, size * 0.08), borderColor: color, borderRadius: size * 0.08, marginTop: size * 0.3 }}>
    <View style={{ position: 'absolute', width: size * 0.38, height: size * 0.42, borderWidth: Math.max(1.5, size * 0.08), borderColor: color, borderTopLeftRadius: size * 0.2, borderTopRightRadius: size * 0.2, borderBottomWidth: 0, top: -size * 0.45, left: size * 0.08 }} />
  </View>;
  if (name === 'thermometer') return <View style={{ width: size * 0.3, height: size * 0.9, borderWidth: 1.6, borderColor: color, borderRadius: size * 0.2, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 2 }}>
    <View style={{ width: size * 0.14, height: size * 0.42, backgroundColor: color, borderRadius: size * 0.1 }} />
  </View>;
  return <View style={{ width: size * 0.8, height: size * 0.65, borderWidth: 1.6, borderColor: color, borderTopLeftRadius: size * 0.4, borderTopRightRadius: size * 0.4, borderBottomLeftRadius: size * 0.08, borderBottomRightRadius: size * 0.08, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 1 }}>
    <View style={{ width: size * 0.2, height: 1.6, backgroundColor: color, borderRadius: 2 }} />
  </View>;
}
function Empty({ title, copy, onRetry }: { title: string; copy: string; onRetry: () => void }) { return <View style={styles.empty}><View style={{ width: 28, height: 28, alignItems: 'center', justifyContent: 'center' }}><MobileIcon name="check" size={22} /></View><Text style={styles.cardTitle}>{title}</Text><Text style={styles.body}>{copy}</Text><Pressable style={styles.secondary} onPress={onRetry}><Text style={styles.secondaryText}>Refresh assignments</Text></Pressable></View>; }
function Primary({ title, busy, disabled = false, onPress }: { title: string; busy: boolean; disabled?: boolean; onPress: () => void }) { return <Pressable disabled={busy || disabled} style={[styles.primary, (busy || disabled) && styles.disabled]} onPress={onPress}><Text style={styles.primaryText}>{busy ? 'Updating…' : title}</Text></Pressable>; }
function Info({ label, value }: { label: string; value: string }) { return <View style={styles.info}><Text style={styles.infoLabel}>{label}</Text><Text style={styles.infoValue}>{value}</Text></View>; }

function OrderInfo({ order, onMaps, detailed = false }: { order: Order; onMaps: (address: string) => void; detailed?: boolean }) {
  const pickup = order.pharmacyAssignments?.[0]?.pharmacy;
  const pickupAddress = [pickup?.name, pickup?.addressLine1, pickup?.area, pickup?.city, pickup?.state, pickup?.postalCode].filter(Boolean).join(', ');
  const dropoff = [order.address?.line1, order.address?.area, order.address?.city].filter(Boolean).join(', ');
  const phone = order.customer?.phone;
  return <>
    {order.requiresTemperatureControl ? (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><MobileIcon name="thermometer" color="#0277bd" /><Text style={[styles.body, { color: '#0277bd', fontWeight: '700' }]}>Temperature-Controlled Item</Text></View>
    ) : null}
    {order.handlingInstructions ? (
      <Text style={styles.warning}>Handling: {order.handlingInstructions}</Text>
    ) : null}
    {order.handoverTemperature !== null && order.handoverTemperature !== undefined ? (
      <Text style={[styles.body, { color: '#0277bd' }]}>Handover recorded temp: {order.handoverTemperature}°C</Text>
    ) : null}
    <View style={styles.route}><View style={styles.routeDot}><Text style={styles.routeNumber}>1</Text></View><View style={styles.routeInfo}><Text style={styles.routeLabel}>PICKUP</Text><Text style={styles.body}>{pickupAddress || 'Pickup details unavailable'}</Text><Pressable onPress={() => onMaps(pickupAddress)}><Text style={styles.link}>Navigate to pharmacy ↗</Text></Pressable></View></View>
    <View style={styles.route}><View style={styles.routeDot}><Text style={styles.routeNumber}>2</Text></View><View style={styles.routeInfo}><Text style={styles.routeLabel}>DROP-OFF</Text><Text style={styles.cardTitle}>{order.customer?.name || 'Customer'}</Text>{detailed && phone && <Pressable onPress={() => void Linking.openURL(`tel:${phone}`)}><Text style={styles.link}>Call customer · {phone}</Text></Pressable>}<Text style={styles.body}>{dropoff || 'Delivery address unavailable'}</Text><Pressable onPress={() => onMaps(dropoff)}><Text style={styles.link}>Navigate to customer ↗</Text></Pressable></View></View>
    {detailed && <Text style={styles.body}>{order.deliveryAssignments?.[0]?.status === 'ASSIGNED' ? 'Offer received' : 'Accepted'} {new Date(order.deliveryAssignments?.[0]?.assignedAt || order.createdAt || Date.now()).toLocaleString()}{'\n'}Order reference · {order.publicId}</Text>}
  </>;
}

function OrderCard({ order, onMaps, onStatus, onPickup, onDecision, onTrack, onDetails, busy, history = false, tracking = false }: { order: Order; onMaps: (address: string) => void; onStatus: (order: Order, status: 'IN_DELIVERY' | 'DELIVERED' | 'FAILED_DELIVERY') => void; onPickup: (order: Order) => void; onDecision: (order: Order, decision: 'accept' | 'reject') => void; onTrack: (order: Order) => void; onDetails: () => void; busy: boolean; history?: boolean; tracking?: boolean }) {
  const pickup = order.pharmacyAssignments?.[0]?.pharmacy;
  const dropoff = [order.address?.line1, order.address?.area, order.address?.city].filter(Boolean).join(', ');
  const pickupAddress = [pickup?.name, pickup?.addressLine1, pickup?.area, pickup?.city, pickup?.state, pickup?.postalCode].filter(Boolean).join(', ');
  const hasAssignment = !!order.deliveryAssignments?.length;
  const assignmentStatus = order.deliveryAssignments?.[0]?.status || 'UNASSIGNED';
  return <View style={styles.card}>
    <View style={styles.cardTop}>
      <View>
        <Text style={styles.routeLabel}>ORDER REFERENCE</Text>
        <Text style={styles.cardTitle}>{text(order.publicId, 'Order unavailable')}</Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {order.requiresTemperatureControl ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}><MobileIcon name="thermometer" size={12} color="#0277bd" /><Text style={{ fontSize: 9, color: '#0277bd', fontWeight: '700' }}>Cold</Text></View> : null}
        <Text style={styles.status}>{label(order.status)}</Text>
      </View>
    </View>
    {order.handlingInstructions ? (
      <Text style={styles.warning}>Handling: {order.handlingInstructions}</Text>
    ) : null}
    <Text style={styles.body}>{assignmentStatus === 'ASSIGNED' ? 'Offer received' : hasAssignment ? 'Accepted' : 'Available'} {dateTime(order.deliveryAssignments?.[0]?.assignedAt || order.createdAt)}</Text>
    <OrderInfo order={order} onMaps={onMaps} />
    <View style={styles.buttonRow}>
      {(hasAssignment || order.status !== 'READY') && <Pressable style={styles.secondary} onPress={onDetails}>
        <Text style={styles.secondaryText}>{history ? 'View summary' : 'View details'}</Text>
      </Pressable>}
      {!history && ['APPROVED', 'PREPARING', 'READY'].includes(order.status) && assignmentStatus === 'ASSIGNED' && (
        <>
          <Primary title="Accept delivery" busy={busy} onPress={() => onDecision(order, 'accept')} />
          <Pressable disabled={busy} style={styles.secondary} onPress={() => onDecision(order, 'reject')}>
            <Text style={styles.secondaryText}>Decline</Text>
          </Pressable>
        </>
      )}
      {!history && order.status === 'READY' && assignmentStatus === 'ACCEPTED' && (
        <Primary title="Confirm arrival at pharmacy" busy={busy} onPress={() => onStatus(order, 'IN_DELIVERY')} />
      )}
      {!history && order.status === 'READY' && assignmentStatus === 'ARRIVED_AT_PHARMACY' && (
        <Primary title="Inspect & confirm handover" busy={busy} onPress={() => onPickup(order)} />
      )}
      {!history && order.status === 'IN_DELIVERY' && (
        <>
          <Pressable style={[styles.secondary, tracking && styles.trackingActiveButton]} disabled={tracking} onPress={() => onTrack(order)}>
            <Text style={[styles.secondaryText, tracking && styles.trackingActiveText]}>{tracking ? 'Location sharing active' : 'Share location'}</Text>
          </Pressable>
          <Primary title="Enter delivery code" busy={busy} onPress={() => onStatus(order, 'DELIVERED')} />
        </>
      )}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight || 24 : 0, backgroundColor: '#fff' }, app: { flex: 1, backgroundColor: C.bg }, splash: { flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', padding: 24 }, splashImage: { width: 190, height: 150 }, splashLoader: { position: 'absolute', bottom: 48, alignItems: 'center', gap: 8 }, brand: { marginTop: 11, color: C.green, fontSize: 31, fontWeight: '900', letterSpacing: 3 }, tagline: { marginTop: 4, color: '#5e7569', fontSize: 13, fontWeight: '600' },
  auth: { flex: 1, paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight || 24 : 0, backgroundColor: C.bg }, keyboardContainer: { flex: 1 }, authContent: { width: '100%', maxWidth: 480, alignSelf: 'center', flexGrow: 1, justifyContent: 'flex-start', paddingHorizontal: 24, paddingTop: 30, paddingBottom: 36, gap: 12 }, authLogo: { alignSelf: 'center', width: 92, height: 82, marginBottom: 5 }, eyebrow: { color: C.green, fontSize: 9, fontWeight: '800', letterSpacing: 1.35 }, authEyebrow: { alignSelf: 'stretch', textAlign: 'center' }, authTitle: { color: C.ink, textAlign: 'center', fontSize: 26, fontWeight: '800' }, authSubtitle: { marginTop: -7, marginBottom: 10, color: C.muted, textAlign: 'center', fontSize: 12 }, fieldLabel: { color: '#52675b', fontSize: 11, fontWeight: '700' }, input: { minHeight: 46, paddingHorizontal: 12, borderWidth: 1, borderColor: '#dce6df', borderRadius: 8, backgroundColor: '#fff', color: C.ink }, authFoot: { marginTop: 4, color: '#8b978f', textAlign: 'center', fontSize: 10 }, authSwitch: { alignItems: 'center', gap: 7, marginTop: 4 }, authSwitchPrompt: { color: C.muted, fontSize: 10 }, authSwitchButton: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 18, borderWidth: 1, borderColor: C.green, borderRadius: 8, backgroundColor: C.soft }, authSwitchAction: { color: C.green, fontSize: 11, fontWeight: '800' },
  topbar: { height: 58, paddingHorizontal: 17, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#fff', borderBottomWidth: StyleSheet.hairlineWidth, borderColor: C.border }, brandSmall: { flexDirection: 'row', alignItems: 'center', gap: 9 }, logoTile: { width: 39, height: 39, borderRadius: 10, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' }, topLogo: { width: 40, height: 40 }, brandSmallText: { color: C.ink, fontSize: 16, fontWeight: '900', letterSpacing: .1 }, brandSmallSub: { marginTop: 2, color: '#829188', fontSize: 7, fontWeight: '800', letterSpacing: 1.15 }, topActions: { flexDirection: 'row', alignItems: 'center', gap: 10 }, notificationBell: { position: 'relative', width: 36, height: 36, borderRadius: 18, backgroundColor: '#fff', borderWidth: 1, borderColor: '#dce6df', alignItems: 'center', justifyContent: 'center' }, notificationBellActive: { backgroundColor: C.soft, borderColor: C.green }, bellIcon: { fontSize: 16, color: '#607168' }, bellIconActive: { color: C.green }, notificationDot: { position: 'absolute', top: -3, right: -3, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: '#e74c3c', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 }, notificationDotText: { color: '#fff', fontSize: 8, fontWeight: '800', lineHeight: 10 }, avatar: { width: 36, height: 36, borderRadius: 20, backgroundColor: C.soft, borderWidth: 1, borderColor: '#d9ebdf', alignItems: 'center', justifyContent: 'center' }, avatarActive: { backgroundColor: C.green, borderColor: C.green }, avatarText: { color: C.green, fontWeight: '800', fontSize: 13 }, avatarTextActive: { color: '#fff' }, content: { paddingHorizontal: 16, paddingTop: 13, paddingBottom: 25, gap: 13 }, headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, earningsHeading: { flex: 1, gap: 2 }, title: { marginTop: 4, color: C.ink, fontSize: 24, fontWeight: '800' }, subtitle: { marginTop: 4, color: C.muted, fontSize: 11, lineHeight: 17 }, refresh: { width: 38, height: 38, borderRadius: 9, backgroundColor: '#fff', borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center' }, link: { color: C.green, fontSize: 11, fontWeight: '700' },
  offlineBadge: { minHeight: 30, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, borderRadius: 15, backgroundColor: '#fbefee' },
  offlineDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#c16b5b' },
  offlineBadgeText: { color: '#9c4944', fontSize: 10, fontWeight: '700' },
  offlineNotice: { gap: 4, padding: 12, borderWidth: 1, borderColor: '#f0d7a4', borderRadius: 9, backgroundColor: '#fff8e6' },
  offlineNoticeTitle: { color: '#72591d', fontSize: 12, fontWeight: '800' },
  offlineNoticeText: { color: '#72591d', fontSize: 11, lineHeight: 16 },
  trackingActiveNotice: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 11, borderRadius: 8, backgroundColor: C.soft },
  trackingActiveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#70b94b' },
  trackingActiveButton: { backgroundColor: C.soft, borderColor: '#cde3d5' },
  trackingActiveText: { color: C.green, fontSize: 11, fontWeight: '700' },
  earningsNotEnabled: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 16, borderWidth: 1, borderColor: C.border, borderRadius: 12, backgroundColor: '#fff' },
  earningsNotEnabledCopy: { flex: 1, alignItems: 'flex-start', gap: 8 },
  notificationMenu: { marginHorizontal: 10, paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.border, backgroundColor: '#fff', elevation: 4 },
  notificationMenuHeader: { paddingBottom: 8, borderBottomWidth: 1, borderColor: C.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  notificationPreview: { paddingVertical: 9, borderBottomWidth: 1, borderColor: '#edf1ee', flexDirection: 'row', alignItems: 'center', gap: 8 },
  notificationPreviewContent: { flex: 1, gap: 4 },
  notificationReadButton: { minHeight: 36, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  notificationPreviewUnread: { paddingLeft: 8, borderLeftWidth: 3, borderLeftColor: C.green, backgroundColor: '#f7fbf8' },
  notificationMenuEmpty: { minHeight: 65, alignItems: 'center', justifyContent: 'center' },
  notificationMore: { minHeight: 40, marginTop: 8, borderWidth: 1, borderColor: C.border, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  notificationClear: { minHeight: 44, marginTop: 8, paddingHorizontal: 10, borderWidth: 1, borderColor: C.border, borderRadius: 8, backgroundColor: '#f7faf8', alignItems: 'center', justifyContent: 'center' },
  notificationPageHeading: { flexDirection: 'column', alignItems: 'stretch', gap: 8 },
  notificationPageActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 8 },
  notificationCardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  notificationUnread: { borderLeftWidth: 4, borderLeftColor: C.green, backgroundColor: '#fbfdfb' },
  notificationReadState: { color: C.muted, fontSize: 9, fontWeight: '700' },
  notificationUnreadState: { color: C.green },
  supportForm: { gap: 10, padding: 14, borderWidth: 1, borderColor: C.border, borderRadius: 10, backgroundColor: '#fff' },
  supportSelect: { minHeight: 44, paddingHorizontal: 12, borderWidth: 1, borderColor: '#dce6df', borderRadius: 8, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  supportSelectText: { color: '#34493d', fontSize: 11 },
  supportSelectArrow: { color: '#607168', fontSize: 18 },
  supportDetails: { minHeight: 92, textAlignVertical: 'top', paddingTop: 12 },
  supportTicket: { gap: 10, padding: 14, borderWidth: 1, borderColor: C.border, borderRadius: 10, backgroundColor: '#fff' },
  supportTicketHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  supportStatus: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 15, backgroundColor: '#fff5d8', color: '#72591d', fontSize: 9, fontWeight: '700' },
  supportStatusResolved: { backgroundColor: C.soft, color: C.green },
  supportResponse: { gap: 4, padding: 10, borderRadius: 8, backgroundColor: '#f7faf8' },
  supportResponseLabel: { color: C.green, fontSize: 10, fontWeight: '700' },
  earningsUnavailable: { minHeight: 180, padding: 22, borderWidth: 1, borderColor: C.border, borderRadius: 10, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', gap: 10 },
  earningsEmptyIcon: { width: 38, height: 38, borderRadius: 19, overflow: 'hidden', backgroundColor: C.soft, color: C.green, textAlign: 'center', textAlignVertical: 'center', fontSize: 18, fontWeight: '700' },
  dashboardHero: { gap: 8, padding: 15, borderWidth: 1, borderColor: '#dcebe1', borderRadius: 13, backgroundColor: '#f4faf5' },
  headerActionAccessible: { width: 44, height: 44 },
  refreshAccessible: { width: 44, height: 44 },
  bottomNavAccessible: { minHeight: 64, paddingTop: 7, paddingBottom: 6 },
  navButtonAccessible: { minHeight: 48, justifyContent: 'center', gap: 3 },
  navIconAccessible: { fontSize: 20 },
  navLabelAccessible: { fontSize: 9 },
  dashboardWelcome: { flex: 1, minWidth: 0 },
  dashboardDate: { color: '#5e7569', fontSize: 11, fontWeight: '700' },
  availabilityOnline: { borderColor: '#d6e8dc', backgroundColor: '#f7fbf8' },
  availabilityCopy: { flex: 1, minWidth: 0 },
  offerCount: { paddingHorizontal: 9, paddingVertical: 6, borderRadius: 15, backgroundColor: C.soft, color: C.green, fontSize: 10, fontWeight: '700' },
  loadingInline: { minHeight: 72, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  offerEmpty: { minHeight: 86, justifyContent: 'center', gap: 5 },
  availability: { minHeight: 68, paddingHorizontal: 13, paddingVertical: 12, borderWidth: 1, borderColor: C.border, borderRadius: 10, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, availabilityLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 8 }, dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#bdc7c0' }, dotOnline: { backgroundColor: '#70b94b' }, availabilityTitle: { color: C.ink, fontSize: 13, fontWeight: '700' }, availabilityText: { marginTop: 3, color: C.muted, fontSize: 11, lineHeight: 16 }, statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, stat: { width: '48%', minHeight: 88, padding: 12, borderWidth: 1, borderColor: C.border, borderRadius: 10, backgroundColor: '#fff' }, statValue: { color: C.ink, fontSize: 23, fontWeight: '800' }, statLabel: { marginTop: 4, color: C.muted, fontSize: 10, lineHeight: 15 }, sectionHead: { marginTop: 6, marginBottom: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, sectionTitle: { marginTop: 4, color: C.ink, fontSize: 16, fontWeight: '700' },
  card: { gap: 10, padding: 14, borderWidth: 1, borderColor: C.border, borderRadius: 11, backgroundColor: '#fff' }, cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }, cardTitle: { color: C.ink, fontSize: 14, fontWeight: '700' }, body: { color: '#687a70', fontSize: 11, lineHeight: 17 }, status: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 15, backgroundColor: C.soft, color: C.green, fontSize: 10, fontWeight: '700' }, route: { flexDirection: 'row', gap: 10, paddingTop: 5 }, routeDot: { width: 21, height: 21, borderRadius: 11, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' }, routeNumber: { color: C.green, fontSize: 9, fontWeight: '800' }, routeInfo: { flex: 1, gap: 4 }, routeLabel: { color: '#94a199', fontSize: 8, fontWeight: '800', letterSpacing: 1 }, buttonRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, primary: { minHeight: 44, paddingHorizontal: 13, paddingVertical: 11, borderRadius: 8, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' }, primaryText: { color: '#fff', fontSize: 11, fontWeight: '700', textAlign: 'center' }, disabled: { opacity: .55 }, secondary: { minHeight: 44, paddingHorizontal: 11, paddingVertical: 9, borderWidth: 1, borderColor: '#dce6df', borderRadius: 8, alignItems: 'center', justifyContent: 'center' }, secondaryText: { color: '#365548', fontSize: 11, fontWeight: '700' },
  filterRow: { flexDirection: 'row', gap: 7 }, filter: { paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: '#dce6df', borderRadius: 20, backgroundColor: '#fff' }, filterActive: { paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: C.green, borderRadius: 20, backgroundColor: C.green }, filterText: { color: '#617269', fontSize: 9, fontWeight: '600' }, filterTextActive: { color: '#fff', fontSize: 9, fontWeight: '700' }, empty: { minHeight: 170, padding: 19, borderWidth: 1, borderColor: C.border, borderRadius: 10, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', gap: 9 }, emptyIcon: { color: C.green, fontSize: 21 }, bottomGap: { marginBottom: 5 },
  profileHead: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 13, borderBottomWidth: 1, borderColor: '#edf1ee' }, avatarLarge: { width: 52, height: 52, borderRadius: 26 }, info: { paddingVertical: 10, borderBottomWidth: 1, borderColor: '#f0f3f1', flexDirection: 'row', justifyContent: 'space-between', gap: 8 }, infoLabel: { color: '#859189', fontSize: 10 }, infoValue: { flexShrink: 1, color: '#34493d', fontSize: 10, fontWeight: '600', textAlign: 'right' }, warning: { padding: 11, borderRadius: 8, backgroundColor: '#fff5d8', color: '#72591d', fontSize: 10, lineHeight: 16 }, error: { padding: 11, borderRadius: 8, backgroundColor: '#fbefee', color: '#9c4944', fontSize: 10, lineHeight: 16 }, success: { padding: 11, borderRadius: 8, backgroundColor: '#edf7f0', color: C.green, fontSize: 10 }, muted: { color: C.muted, fontSize: 10 }, bottomNav: { minHeight: 59, paddingHorizontal: 3, paddingTop: 6, paddingBottom: 4, borderTopWidth: 1, borderColor: C.border, backgroundColor: '#fff', flexDirection: 'row', justifyContent: 'space-around' }, navButton: { minWidth: 0, flex: 1, alignItems: 'center', gap: 2 }, navIcon: { color: '#829087', fontSize: 18 }, navLabel: { color: '#829087', fontSize: 7 }, navActive: { color: C.green, fontWeight: '800' },
  registrationForm: { gap: 8 }, passwordInputRow: { minHeight: 46, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#dce6df', borderRadius: 8, backgroundColor: '#fff' }, passwordInput: { flex: 1, minHeight: 44, paddingHorizontal: 12, borderWidth: 0, borderRadius: 8, backgroundColor: 'transparent' }, passwordToggle: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 }, fieldError: { color: '#9c4944', fontSize: 10 }, passwordFeedback: { minHeight: 12, lineHeight: 12 }, passwordFeedbackEmpty: { color: 'transparent' }, passwordHint: { minHeight: 12, color: C.muted, fontSize: 10, lineHeight: 12 }, fieldSuccess: { color: C.green, fontSize: 10 }, hint: { color: C.muted, fontSize: 10, lineHeight: 15 }, choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 }, choice: { paddingHorizontal: 10, paddingVertical: 8, borderWidth: 1, borderColor: '#dce6df', borderRadius: 20, backgroundColor: '#fff' }, choiceActive: { paddingHorizontal: 10, paddingVertical: 8, borderWidth: 1, borderColor: C.green, borderRadius: 20, backgroundColor: C.green }, choiceText: { color: '#617269', fontSize: 9, fontWeight: '600' }, choiceTextActive: { color: '#fff', fontSize: 9, fontWeight: '700' }, ageConfirmation: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderWidth: 1, borderColor: C.border, borderRadius: 8, backgroundColor: C.bg }, checkbox: { width: 18, height: 18, borderWidth: 1, borderColor: '#9aa79f', borderRadius: 4, backgroundColor: '#fff' }, checkboxChecked: { width: 18, height: 18, borderWidth: 1, borderColor: C.green, borderRadius: 4, backgroundColor: C.green }, readOnlyInput: { backgroundColor: '#f5f8f5', color: C.muted }, avatarImage: { width: '100%', height: '100%', borderRadius: 26 }, profileHeadingText: { flex: 1, gap: 2 },
  documentField: { gap: 5 },
  documentCard: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 7, borderWidth: 1, borderStyle: 'dashed', borderColor: '#bfd3c6', borderRadius: 9, backgroundColor: '#f8fbf8' },
  documentCardSelected: { borderStyle: 'solid', borderColor: '#9fc6ad', backgroundColor: '#f4faf5' },
  documentIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#e0ebe3', borderRadius: 8, backgroundColor: '#fff' },
  documentIconText: { color: C.green, fontSize: 20, fontWeight: '600' },
  documentPreview: { width: 42, height: 42, borderRadius: 7, backgroundColor: '#eaf3ed' },
  documentCopy: { flex: 1, gap: 2 },
  documentTitle: { color: C.ink, fontSize: 10, fontWeight: '700' },
  documentHelper: { color: C.muted, fontSize: 8, lineHeight: 11 },
  documentAction: { color: C.green, fontSize: 8, fontWeight: '800' },
  registrationGateCard: { width: '100%', borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: '#fff', overflow: 'hidden' },
  registrationAuthContent: { paddingHorizontal: 18, paddingTop: 18, paddingBottom: 24, gap: 8 },
  registrationAuthLogo: { width: 62, height: 54, marginBottom: 0 },
  registrationAuthTitle: { fontSize: 22 },
  registrationAuthSubtitle: { marginTop: -5, marginBottom: 3, fontSize: 10, lineHeight: 15 },
  registrationSectionTitle: { marginTop: 6, fontSize: 14 },
  registrationInput: { minHeight: 42, paddingHorizontal: 10 },
  registrationFieldLabel: { fontSize: 10 },
  authSwitchCompact: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 3, rowGap: 0, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#e4ece6' },
  authSwitchActionButton: { minHeight: 44, paddingHorizontal: 8, borderWidth: 0, backgroundColor: 'transparent' },
  authSwitchActionText: { color: C.green, fontSize: 11, fontWeight: '800' },
  lockedFeature: { flex: 1, minHeight: 430, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', gap: 12, padding: 22, borderRadius: 14, borderWidth: 1, borderColor: C.border, backgroundColor: '#fff', textAlign: 'center' },
  lockedFeatureIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  lockedFeatureTitle: { color: C.ink, fontSize: 21, fontWeight: '800' },
  lockWatermark: { position: 'absolute', right: -8, bottom: -45, width: 190, height: 190, alignItems: 'center', justifyContent: 'center' },
});
