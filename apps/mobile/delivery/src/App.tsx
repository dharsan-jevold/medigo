import { useSyncExternalStore } from "react";
import { hasSlowRequest, subscribeToSlowRequests } from "../../../shared-assets/request-state";
import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, AppState, Easing, Image, Keyboard, KeyboardAvoidingView, Linking, Modal, PanResponder, PermissionsAndroid, Platform, Pressable as NativePressable, ScrollView, StatusBar, StyleSheet, Switch, Text as NativeText, TextInput as NativeTextInput, useColorScheme, View as NativeView } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider, onlineManager, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as SecureStore from 'expo-secure-store';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { ApiError, api, apiBase } from './api';
import { AppearancePanel, DeliveryProgress, SettingsRow } from './PartnerPanels';
import { LOCATION_TASK } from './backgroundLocation';
import { mobileDesignTokens } from '../../../shared-assets/mobile-design-tokens';
import {
  extractDeliveryPushTarget,
  installDeliveryForegroundNotificationHandler,
  isDeliveryRemotePushSupported,
  presentForegroundDeliveryPushIfNeeded,
  registerDeliveryPushDeviceToken,
  sendDeliveryFcmTokenToBackend,
  unregisterDeliveryPushDeviceToken,
} from './pushNotifications';

installDeliveryForegroundNotificationHandler();

const mascot = require('../assets/medigo-mascot.png');
const transparentMascot = require('../assets/medigo-mascot-transparent.png');
const DarkModeContext = createContext(false);
const darkTextColors: Record<string, string> = {
  '#153540': '#edf9fb',
  '#087d83': '#64d8cf',
  '#075c65': '#64d8cf',
  '#617a82': '#a8c0c4',
  '#718990': '#a8c0c4',
  '#788d93': '#a8c0c4',
  '#999': '#a8c0c4',
  '#aaa': '#a8c0c4',
  '#c7c7c7': '#c2d7da',
  '#30515a': '#deedef',
  '#91a6aa': '#a8c0c4',
  '#8a9baa': '#b2c9d0',
  '#b64640': '#ffb4ab',
  '#72591d': '#ffe08a',
};
const darkSurfaceColors: Record<string, string> = {
  '#087d83': '#167f83',
  '#fff': '#122c35',
  '#ffffff': '#122c35',
  '#f2f8fa': '#091c26',
  '#eff8f9': '#122c35',
  '#f7fbfc': '#122c35',
  '#f8fafc': '#122c35',
  '#fbfdfd': '#122c35',
  '#e8f3f5': '#0d2530',
  '#ddf3f2': '#1a4549',
  '#fff8e6': '#332a16',
  '#fffaf0': '#251f12',
  '#fff5d8': '#332a16',
  '#fff2c9': '#332a16',
  '#fbefee': '#331d1b',
};
const darkBorderColors: Record<string, string> = {
  '#087d83': '#64d8cf',
  '#d9e8eb': '#28505a',
  '#edf1ee': '#28505a',
  '#f0f3f1': '#28505a',
  '#e4ece6': '#28505a',
};
function surfaceOverrides(style: React.ComponentProps<typeof NativeView>['style']) {
  const flattened = StyleSheet.flatten(style);
  const overrides: { backgroundColor?: string; borderColor?: string } = {};
  const background = typeof flattened?.backgroundColor === 'string' ? flattened.backgroundColor.toLowerCase() : '';
  const border = typeof flattened?.borderColor === 'string' ? flattened.borderColor.toLowerCase() : '';
  if (darkSurfaceColors[background]) overrides.backgroundColor = darkSurfaceColors[background];
  if (darkBorderColors[border]) overrides.borderColor = darkBorderColors[border];
  return overrides;
}
function View(props: React.ComponentProps<typeof NativeView>) {
  const darkMode = useContext(DarkModeContext);
  return <NativeView {...props} style={darkMode ? [props.style, surfaceOverrides(props.style)] : props.style} />;
}
function Pressable(props: React.ComponentProps<typeof NativePressable>) {
  const darkMode = useContext(DarkModeContext);
  const style = props.style;
  const themedStyle = darkMode && typeof style !== 'function' ? [style, surfaceOverrides(style)] : style;
  return <NativePressable {...props} style={themedStyle} />;
}
function Text(props: React.ComponentProps<typeof NativeText>) {
  const darkMode = useContext(DarkModeContext);
  if (!darkMode) return <NativeText {...props} />;
  const flattened = StyleSheet.flatten(props.style);
  const color = typeof flattened?.color === 'string' ? flattened.color.toLowerCase() : '';
  const background = typeof flattened?.backgroundColor === 'string' ? flattened.backgroundColor.toLowerCase() : '';
  const border = typeof flattened?.borderColor === 'string' ? flattened.borderColor.toLowerCase() : '';
  return <NativeText {...props} style={[props.style, {
    color: darkTextColors[color] || color || '#edf9fb',
    ...(darkSurfaceColors[background] ? { backgroundColor: darkSurfaceColors[background] } : {}),
    ...(darkBorderColors[border] ? { borderColor: darkBorderColors[border] } : {}),
  }]} />;
}
function TextInput(props: React.ComponentProps<typeof NativeTextInput>) {
  const darkMode = useContext(DarkModeContext);
  return <NativeTextInput
    {...props}
    placeholderTextColor={darkMode ? props.placeholderTextColor || '#91a9b0' : props.placeholderTextColor}
    style={darkMode ? [props.style, { backgroundColor: '#0d2530', borderColor: '#28505a', color: '#edf9fb' }] : props.style}
  />;
}
type Order = {
  id: string;
  publicId: string;
  status: string;
  createdAt?: string;
  updatedAt?: string;
  customer?: { name?: string; phone?: string };
  address?: { line1: string; area: string; city: string };
  pharmacyAssignments?: Array<{ assignedAt: string; pharmacy?: { name: string; area: string; addressLine1?: string; city?: string; state?: string; postalCode?: string } }>;
  deliveryAssignments?: Array<{ assignedAt: string; status: string; active?: boolean; packageIntegrityConfirmed?: boolean; handoverTemperature?: number | null }>;
  deliveryAttempts?: Array<{ outcome: string; reason?: string | null; notes?: string | null; createdAt: string }>;
  handlingInstructions?: string | null;
  requiresTemperatureControl?: boolean;
  packageIntegrityConfirmed?: boolean;
  handoverTemperature?: number | null;
  deliveryCharge?: number | string | null;
  deliveryFee?: number | string | null;
  deliveryDistanceKm?: number | null;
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
function currentDeliveryNotifications(items: DeliveryNotification[], orders: Order[]) {
  const acceptedOrders = new Set(orders.filter((order) => order.deliveryAssignments?.some((assignment) => ['ACCEPTED', 'ARRIVED_AT_PHARMACY', 'PICKED_UP'].includes(assignment.status))).map((order) => order.id));
  const closedOffers = new Set<string>();
  return items.filter((item) => {
    if (item.resourceType !== 'Order' || !item.resourceId) return true;
    if (['ASSIGNMENT_EXPIRED', 'ASSIGNMENT_TAKEN', 'ASSIGNMENT_CANCELLED'].includes(item.type)) closedOffers.add(item.resourceId);
    return item.type !== 'NEW_ASSIGNMENT' || (!closedOffers.has(item.resourceId) && !acceptedOrders.has(item.resourceId));
  });
}
type Session = { accessToken: string; user: { role: string; email: string; registrationRequired?: boolean; registration?: { name: string; phone: string } } };
type Tab = 'home' | 'deliveries' | 'history' | 'earnings' | 'support' | 'notifications' | 'profile';
type SupportAttachment = { id: string; fileName: string; mimeType: string; size: number };
type SupportTicket = { id: string; category: string; message: string; status: string; response?: string | null; createdAt: string; resourceId?: string | null; attachments?: SupportAttachment[] };
type SupportUpload = { uri: string; name: string; type: string; size: number };
const supportCategories = [
  { label: 'Delivery problem', value: 'DELIVERY_PROBLEM' },
  { label: 'Damaged or missing package', value: 'PACKAGE_DAMAGED_OR_MISSING' },
  { label: 'Vehicle issue', value: 'VEHICLE_ISSUE' },
  { label: 'Earnings discrepancy', value: 'EARNINGS_DISCREPANCY' },
  { label: 'Other', value: 'OTHER' },
];
type PayoutRecord = { id: string; payoutReference: string; amount: number | string; currency: string; status: string; settlementReference?: string | null; paidAt?: string | null; createdAt: string };
type DisputeRecord = { id: string; reason: string; description: string; status: string; resolutionNotes?: string | null; earningId?: string | null; payoutId?: string | null; createdAt: string; resolvedAt?: string | null };
type EarningsRecord = { id: string; orderId?: string; orderReference: string; amount: number | string; currency: string; status: string; note?: string | null; payoutReference?: string | null; payoutStatus?: string | null; settlementReference?: string | null; createdAt: string; settledAt?: string | null; orderDetails?: { pickupPharmacy?: string | null; deliveryCharge?: number | string | null } };
type SupportStatusFilter = 'ALL' | 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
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
const deliveryWebUrl = String(Constants.expoConfig?.extra?.deliveryWebUrl || 'http://10.0.2.2:5177/delivery/');
const terminal = ['DELIVERED', 'FAILED_DELIVERY', 'CANCELLED'];
const listPageSize = 5;
const text = (value: unknown, fallback = '—') => typeof value === 'string' && value.trim() ? value : fallback;
const numericAmount = (amount: number | string | null | undefined) => {
  if (typeof amount === 'string' && !amount.trim()) return undefined;
  const value = typeof amount === 'number' ? amount : Number(amount);
  return Number.isFinite(value) ? value : undefined;
};
const money = (currency: string, amount: number | string | null | undefined) => {
  const value = numericAmount(amount);
  return value === undefined ? '—' : `${currency === 'INR' ? '₹' : `${currency} `}${value.toFixed(2)}`;
};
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

export default function App() {
  const deviceScheme = useColorScheme();
  const [themeMode, setThemeMode] = useState<'system' | 'light' | 'dark'>('system');
  const darkMode = themeMode === 'system' ? deviceScheme === 'dark' : themeMode === 'dark';
  return <SafeAreaProvider><QueryClientProvider client={queryClient}>
    <DarkModeContext.Provider value={darkMode}>
      <DeliveryApp darkMode={darkMode} themeMode={themeMode} setThemeMode={setThemeMode} />
    </DarkModeContext.Provider>
  </QueryClientProvider></SafeAreaProvider>;
}

function DeliveryApp({ darkMode, themeMode, setThemeMode }: {
  darkMode: boolean;
  themeMode: 'system' | 'light' | 'dark';
  setThemeMode: React.Dispatch<React.SetStateAction<'system' | 'light' | 'dark'>>;
}) {
  const cache = useQueryClient();
  const [splash, setSplash] = useState(true);
  const [token, setToken] = useState('');
  const [nursingMode, setNursingMode] = useState(false);
  const [registrationSetup, setRegistrationSetup] = useState(false);
  const [registrationSubmitted, setRegistrationSubmitted] = useState(false);
  const [registrationStep, setRegistrationStep] = useState<0 | 1 | 2>(0);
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
  const [historyScope, setHistoryScope] = useState<'ALL' | 'COMPLETED' | 'THIS_WEEK'>('ALL');
  const [deliveryVisibleCount, setDeliveryVisibleCount] = useState(listPageSize);
  const [historyVisibleCount, setHistoryVisibleCount] = useState(listPageSize);
  const [earningVisibleCount, setEarningVisibleCount] = useState(listPageSize);
  const [payoutVisibleCount, setPayoutVisibleCount] = useState(listPageSize);
  const [disputeVisibleCount, setDisputeVisibleCount] = useState(listPageSize);
  const [notificationVisibleCount, setNotificationVisibleCount] = useState(listPageSize);
  const [earningsChartDays, setEarningsChartDays] = useState<7 | 30>(7);
  const [tab, setTab] = useState<Tab>('home');
  const [supportReturnTab, setSupportReturnTab] = useState<Tab>('profile');
  const [networkConnected, setNetworkConnected] = useState<boolean | null>(null);
  const [notificationMenuOpen, setNotificationMenuOpen] = useState(false);
  const [settingsPage, setSettingsPage] = useState<'overview' | 'personal' | 'vehicle' | 'appearance'>('overview');
  const [notificationScope, setNotificationScope] = useState<'All' | 'Unread' | 'Read'>('All');
  const [showOffers, setShowOffers] = useState(false);
  const [showHomeOverview, setShowHomeOverview] = useState(true);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [trackingOrderId, setTrackingOrderId] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [failureReasonOrderId, setFailureReasonOrderId] = useState('');
  const [verificationOrderId, setVerificationOrderId] = useState('');
  const [verificationCodeInput, setVerificationCodeInput] = useState('');
  const [verificationError, setVerificationError] = useState('');
  const [resendingDeliveryCode, setResendingDeliveryCode] = useState(false);

  // Special handling handover state
  const [handoverOrderId, setHandoverOrderId] = useState('');
  const [handoverIntegrityChecked, setHandoverIntegrityChecked] = useState(false);
  const [handoverTempInput, setHandoverTempInput] = useState('');
  const [handoverError, setHandoverError] = useState('');

  // Earnings dispute state
  const [disputeTarget, setDisputeTarget] = useState<{ earningId?: string; payoutId?: string; reference: string } | null>(null);
  const [disputeReason, setDisputeReason] = useState<'INCORRECT_AMOUNT' | 'MISSING_BONUS' | 'INCORRECT_DISTANCE' | 'DELAYED_SETTLEMENT'>('INCORRECT_AMOUNT');
  const [disputeDescription, setDisputeDescription] = useState('');
  const [earningDetails, setEarningDetails] = useState<EarningsRecord | null>(null);

  const [supportCategory, setSupportCategory] = useState('DELIVERY_PROBLEM');
  const [supportMessage, setSupportMessage] = useState('');
  const [supportOrderId, setSupportOrderId] = useState('');
  const [supportOrderPickerOpen, setSupportOrderPickerOpen] = useState(false);
  const [supportAttachments, setSupportAttachments] = useState<SupportUpload[]>([]);
  const [supportSearch, setSupportSearch] = useState('');
  const [supportStatusFilter, setSupportStatusFilter] = useState<SupportStatusFilter>('ALL');
  const [supportPage, setSupportPage] = useState(1);
  const [expandedSupportTicketId, setExpandedSupportTicketId] = useState('');
  const [locationStatus, setLocationStatus] = useState('Checking permission');
  const introX = useRef(new Animated.Value(-120)).current;
  const introBounce = useRef(new Animated.Value(0)).current;
  const brandOpacity = useRef(new Animated.Value(0)).current;
  const splashOpacity = useRef(new Animated.Value(1)).current;
  const screenOpacity = useRef(new Animated.Value(1)).current;
  const screenOffset = useRef(new Animated.Value(0)).current;
  const lastRegistrationStatus = useRef<{ token: string; status: string } | null>(null);
  const seenDeliveryNotificationIds = useRef<{ token: string; ids: Set<string>; initialized: boolean }>({ token: '', ids: new Set(), initialized: false });

  useEffect(() => {
    Animated.sequence([
      Animated.timing(introX, { toValue: 0, duration: 650, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(introBounce, { toValue: -8, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(introBounce, { toValue: 0, duration: 160, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      Animated.timing(brandOpacity, { toValue: 1, duration: 250, useNativeDriver: true }),
    ]).start();
    void Promise.all([SecureStore.getItemAsync('medigo-token'), SecureStore.getItemAsync('medigo-registration-setup'), SecureStore.getItemAsync('medigo-account-role'), SecureStore.getItemAsync('medigo-delivery-theme')]).then(([stored, setup, role, theme]) => {
      if (stored) setToken(stored);
      setRegistrationSetup(!!stored && setup === 'true');
      setNursingMode(!!stored && role === 'HOME_NURSE');
      if (theme === 'light' || theme === 'dark' || theme === 'system') setThemeMode(theme);
      setTimeout(() => {
        Animated.timing(splashOpacity, { toValue: 0, duration: 220, useNativeDriver: true }).start(() => setSplash(false));
      }, 1450);
    });
  }, []);
  useEffect(() => {
    screenOpacity.setValue(0);
    screenOffset.setValue(6);
    const transition = Animated.parallel([
      Animated.timing(screenOpacity, { toValue: 1, duration: 170, useNativeDriver: true }),
      Animated.timing(screenOffset, { toValue: 0, duration: 170, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]);
    transition.start();
    return () => transition.stop();
  }, [screenOffset, screenOpacity, tab]);
  useEffect(() => NetInfo.addEventListener((state) => {
    const connected = state.isInternetReachable ?? state.isConnected;
    setNetworkConnected(connected);
    if (connected !== null) onlineManager.setOnline(connected);
  }), []);

  const ordersQuery = useQuery({
    queryKey: ['delivery-orders', token],
    queryFn: () => api<{ data?: unknown }>('/orders?limit=100', token).then((res) => list<Order>(res.data)),
    enabled: !!token && !registrationSetup,
    refetchInterval: tab === 'home' || tab === 'deliveries' ? 5_000 : false,
  });
  const profileQuery = useQuery({ queryKey: ['delivery-profile', token], queryFn: () => api<Profile>('/delivery/profile', token), enabled: !!token, refetchInterval: registrationSetup ? 30_000 : false });
  const notificationsQuery = useQuery({ queryKey: ['delivery-notifications', token], queryFn: () => api<{ data: DeliveryNotification[]; unreadCount: number }>('/delivery/notifications', token), enabled: !!token && !registrationSetup, refetchInterval: 10_000 });
  const visibleNotifications = useMemo(() => currentDeliveryNotifications(notificationsQuery.data?.data || [], ordersQuery.data || []), [notificationsQuery.data?.data, ordersQuery.data]);
  useEffect(() => {
    if (!token || registrationSetup || nursingMode) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void cache.invalidateQueries({ queryKey: ['delivery-orders', token] });
        void cache.invalidateQueries({ queryKey: ['delivery-notifications', token] });
      }
    });
    return () => subscription.remove();
  }, [cache, token, registrationSetup, nursingMode]);
  const handledPushIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!token || registrationSetup || nursingMode) return;
    let active = true;

    void registerDeliveryPushDeviceToken(token);

    const handleNotificationResponse = (response: Notifications.NotificationResponse | null) => {
      if (!active || !response) return;
      const responseId = response.notification.request.identifier;
      if (handledPushIdRef.current === responseId) return;
      handledPushIdRef.current = responseId;

      const target = extractDeliveryPushTarget(response);
      setNotificationMenuOpen(false);
      if (target.orderId) {
        setTab('deliveries');
        setSelectedOrderId(target.orderId);
      } else if (target.tab === 'notifications' || target.tab === 'earnings' || target.tab === 'home') {
        setTab(target.tab as Tab);
      } else {
        setTab('deliveries');
      }
      void cache.invalidateQueries({ queryKey: ['delivery-orders', token] });
      void cache.invalidateQueries({ queryKey: ['delivery-notifications', token] });
    };

    void Notifications.getLastNotificationResponseAsync()
      .then((resp) => handleNotificationResponse(resp))
      .catch(() => undefined);

    const receivedSub = Notifications.addNotificationReceivedListener((notification) => {
      void presentForegroundDeliveryPushIfNeeded(notification);
      void cache.invalidateQueries({ queryKey: ['delivery-orders', token] });
      void cache.invalidateQueries({ queryKey: ['delivery-notifications', token] });
    });

    const responseSub = Notifications.addNotificationResponseReceivedListener((resp) => {
      handleNotificationResponse(resp);
    });

    const tokenSub = isDeliveryRemotePushSupported()
      ? Notifications.addPushTokenListener((pushToken) => {
          const fcmToken = typeof pushToken?.data === 'string' ? pushToken.data.trim() : '';
          if (fcmToken) {
            void sendDeliveryFcmTokenToBackend(token, fcmToken);
          }
        })
      : null;

    return () => {
      active = false;
      receivedSub.remove();
      responseSub.remove();
      tokenSub?.remove();
    };
  }, [cache, token, registrationSetup, nursingMode]);
  useEffect(() => {
    if (!token || registrationSetup || nursingMode || !notificationsQuery.data) return;
    let active = true;
    const current = seenDeliveryNotificationIds.current;
    if (current.token !== token) {
      seenDeliveryNotificationIds.current = { token, ids: new Set(visibleNotifications.map((item) => item.id)), initialized: true };
      return;
    }
    if (!current.initialized) {
      current.ids = new Set(visibleNotifications.map((item) => item.id));
      current.initialized = true;
      return;
    }
    const added = visibleNotifications.filter((item) => !current.ids.has(item.id) && !item.readAt);
    if (!added.length) return;
    void (async () => {
      const permission = await Notifications.getPermissionsAsync();
      if (!active || !permission.granted) return;
      for (const item of visibleNotifications) current.ids.add(item.id);
      for (const item of added) {
        await Notifications.scheduleNotificationAsync({
          content: { title: item.title, body: item.message, data: { notificationId: item.id, resourceType: item.resourceType, resourceId: item.resourceId }, ...(Platform.OS === 'ios' ? { sound: 'default' } : {}) },
          trigger: Platform.OS === 'android' ? { channelId: 'delivery-offers' } : null,
        });
      }
    })().catch((cause) => console.warn('Could not show delivery notification', cause));
    return () => { active = false; };
  }, [token, registrationSetup, nursingMode, visibleNotifications]);
  const clearNotificationMutation = useMutation({
    mutationFn: (id: string) => api<{ deleted: boolean }>(`/delivery/notifications/${encodeURIComponent(id)}`, token, { method: 'DELETE' }),
    onSuccess: (_result, id) => {
      cache.setQueryData<{ data: DeliveryNotification[]; unreadCount: number }>(['delivery-notifications', token], (old) => old ? {
        ...old,
        data: old.data.filter((item) => item.id !== id),
        unreadCount: Math.max(0, old.unreadCount - (old.data.some((item) => item.id === id && !item.readAt) ? 1 : 0)),
      } : old);
      setNotice('Notification cleared.');
      setError('');
    },
    onError: (cause) => setError(cause instanceof Error ? cause.message : 'Could not clear notification. Please try again.'),
  });
  const clearAllNotificationsMutation = useMutation({
    mutationFn: () => api<{ deleted: number }>('/delivery/notifications', token, { method: 'DELETE' }),
    onSuccess: () => {
      cache.setQueryData(['delivery-notifications', token], { data: [], unreadCount: 0 });
      setNotice('All notifications cleared.');
      setError('');
    },
    onError: (cause) => setError(cause instanceof Error ? cause.message : 'Could not clear notifications. Please try again.'),
  });
  const supportQuery = useQuery({ queryKey: ['delivery-support', token], queryFn: () => api<unknown>('/delivery/support', token).then((res) => list<SupportTicket>(Array.isArray(res) ? res : (res as { data?: unknown })?.data)), enabled: !!token && !registrationSetup && tab === 'support' });
  const earningsQuery = useQuery({ queryKey: ['delivery-earnings', token], queryFn: () => api<EarningsStatus>('/delivery/earnings', token), enabled: !!token && !registrationSetup && (tab === 'home' || tab === 'earnings') });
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
          : 'Your delivery partner application was declined. Please contact ZIVIPLUS support for assistance.',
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
  const availableOrders = useMemo(() => orders.filter((order) => {
    const open = ['READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'READY'].includes(order.status);
    const assignments = order.deliveryAssignments || [];
    const accepted = assignments.some((assignment) => ['ACCEPTED', 'ARRIVED_AT_PHARMACY', 'PICKED_UP'].includes(assignment.status));
    const directOffer = assignments.some((assignment) => assignment.status === 'ASSIGNED' && assignment.active !== false);
    const ignored = !directOffer && assignments.some((assignment) => assignment.status === 'REJECTED');
    const live = assignments.filter((assignment) => !['EXPIRED', 'TAKEN'].includes(assignment.status) && assignment.active !== false);
    const unassigned = !live.length || live.every((assignment) => assignment.status === 'ASSIGNED');
    return open && !accepted && !ignored && (directOffer || unassigned);
  }), [orders]);
  const assignedOrders = useMemo(() => orders.filter((order) => {
    const assignments = order.deliveryAssignments || [];
    const accepted = assignments.some((assignment) => ['ACCEPTED', 'ARRIVED_AT_PHARMACY', 'PICKED_UP'].includes(assignment.status));
    const deliveryStage = ['DELIVERY_ACCEPTED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'IN_DELIVERY', 'DELIVERED', 'FAILED_DELIVERY'].includes(order.status);
    const directOffer = assignments.some((assignment) => assignment.status === 'ASSIGNED' && assignment.active !== false);
    const ignored = !directOffer && !accepted && assignments.some((assignment) => assignment.status === 'REJECTED');
    return accepted || (deliveryStage && !ignored) || ignored;
  }), [orders]);
  const activeOrders = useMemo(() => assignedOrders.filter((order) => {
    const assignments = order.deliveryAssignments || [];
    const live = assignments.some((assignment) => assignment.active !== false && ['ASSIGNED', 'ACCEPTED', 'ARRIVED_AT_PHARMACY', 'PICKED_UP'].includes(assignment.status));
    const ignored = !live && assignments.some((assignment) => assignment.status === 'REJECTED');
    return !ignored && ['READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'READY', 'DELIVERY_ACCEPTED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'IN_DELIVERY'].includes(order.status);
  }), [assignedOrders]);
  const primaryActiveOrder = activeOrders[0] || null;
  const activeDeliveryOrder = assignedOrders.find((order) => ['PICKED_UP', 'OUT_FOR_DELIVERY', 'IN_DELIVERY'].includes(order.status));
  const hasOngoingDelivery = orders.some((order) =>
    !['DELIVERED', 'CANCELLED', 'UNAVAILABLE'].includes(order.status)
      && order.deliveryAssignments?.some((assignment) => assignment.active !== false && ['ACCEPTED', 'ARRIVED_AT_PHARMACY', 'PICKED_UP'].includes(assignment.status)),
  );
  const historyOrders = useMemo(() => assignedOrders.filter((order) => {
    const assignments = order.deliveryAssignments || [];
    const hasLiveAssignment = assignments.some((assignment) => assignment.active !== false && ['ASSIGNED', 'ACCEPTED', 'ARRIVED_AT_PHARMACY', 'PICKED_UP'].includes(assignment.status));
    const ignored = !hasLiveAssignment && assignments.some((assignment) => assignment.status === 'REJECTED');
    return terminal.includes(text(order.status, '')) || ignored;
  }), [assignedOrders]);
  const recentHistoryOrders = useMemo(() => [...historyOrders]
    .sort((a, b) => (Date.parse(b.updatedAt || b.createdAt || '') || 0) - (Date.parse(a.updatedAt || a.createdAt || '') || 0))
    .slice(0, 2), [historyOrders]);
  const currentFilterOrders = useMemo(() => {
    if (tab === 'history') {
      const now = new Date();
      const weekStart = new Date(now);
      weekStart.setHours(0, 0, 0, 0);
      weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
      const query = historyQuery.trim().toLowerCase();
      return historyOrders.filter((order) => {
        const eventDate = new Date(order.updatedAt || order.deliveryAssignments?.[0]?.assignedAt || order.createdAt || '');
        const matchesScope = historyScope === 'ALL'
          || (historyScope === 'COMPLETED' && order.status === 'DELIVERED')
          || (historyScope === 'THIS_WEEK' && !Number.isNaN(eventDate.getTime()) && eventDate >= weekStart && eventDate <= now);
        return matchesScope && text(order.publicId, '').toLowerCase().includes(query);
      });
    }
    return assignedOrders.filter((order) => {
      const assignments = order.deliveryAssignments || [];
      const live = assignments.some((assignment) => assignment.active !== false && ['ASSIGNED', 'ACCEPTED', 'ARRIVED_AT_PHARMACY', 'PICKED_UP'].includes(assignment.status));
      const ignored = !live && assignments.some((assignment) => assignment.status === 'REJECTED');
      if (ignored || terminal.includes(order.status)) return false;
      return filter === 'ALL'
        || (filter === 'READY' && ['READY', 'READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'DELIVERY_ACCEPTED'].includes(order.status))
        || (filter === 'IN_DELIVERY' && ['PICKED_UP', 'OUT_FOR_DELIVERY', 'IN_DELIVERY'].includes(order.status));
    });
  },
  [assignedOrders, historyOrders, tab, filter, historyQuery, historyScope]);
  const visibleAssignments = tab === 'deliveries' ? activeOrders.filter(order => currentFilterOrders.includes(order)) : [];
  const earningsRecords = earningsQuery.data?.records || [];
  const earningsChart = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Array.from({ length: earningsChartDays }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() - (earningsChartDays - index - 1));
      const amount = (earningsQuery.data?.records || []).reduce((total, record) => {
        const createdAt = new Date(record.createdAt);
        return createdAt.toDateString() === date.toDateString() ? total + (numericAmount(record.amount) ?? 0) : total;
      }, 0);
      return { date, amount };
    });
  }, [earningsQuery.data?.records, earningsChartDays]);
  const filteredSupportTickets = useMemo(() => {
    const query = supportSearch.trim().toLowerCase();
    return [...(supportQuery.data || [])]
      .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime())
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
  }, [orders, supportQuery.data, supportSearch, supportStatusFilter]);
  const supportPageCount = Math.max(1, Math.ceil(filteredSupportTickets.length / 4));
  const currentSupportPage = Math.min(supportPage, supportPageCount);
  const visibleSupportTickets = filteredSupportTickets.slice((currentSupportPage - 1) * 4, currentSupportPage * 4);
  useEffect(() => { const cause = ordersQuery.error || profileQuery.error; if (cause instanceof ApiError && cause.status === 401) { setError('Your session expired. Sign in again.'); void signOut(); } else if (cause) setError(cause.message); }, [ordersQuery.error, profileQuery.error]);
  useEffect(() => {
    if (!token || nursingMode) return;
    void Promise.all([Location.getForegroundPermissionsAsync(), Location.hasServicesEnabledAsync()]).then(([permission, enabled]) => {
      setLocationStatus(!permission.granted ? 'Location permission not granted' : enabled ? 'Location permission allowed · device location on' : 'Device location is turned off');
    });
  }, [token, nursingMode]);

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
  const registrationStepFields = [
    ['addressLine1', 'area', 'city', 'state', 'postalCode'],
    ['vehicleType', 'drivingLicenseRef', 'drivingLicenseFile', 'panNumber', 'panDocumentFile'],
    ['identityDocumentType', 'identityDocumentRef', 'identityDocumentFile', 'ageConfirmed'],
  ] as const;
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
  function advanceRegistrationStep() {
    const firstError = registrationStepFields[registrationStep]
      .map((field) => registrationErrors[field])
      .find(Boolean);
    if (firstError) {
      setError(firstError);
      return;
    }
    setError('');
    Keyboard.dismiss();
    if (registrationStep < 2) setRegistrationStep((step) => (step + 1) as 1 | 2);
    else void completeRegistration();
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
      if (response.user.role === 'HOME_NURSE') {
        await SecureStore.setItemAsync('medigo-token', response.accessToken);
        await SecureStore.setItemAsync('medigo-account-role', 'HOME_NURSE');
        await SecureStore.deleteItemAsync('medigo-registration-setup');
        setNursingMode(true);
        setRegistrationSetup(false);
        setToken(response.accessToken);
        setPassword('');
        setNotice('Login successful. Welcome back!');
        return;
      }
      if (response.user.role !== 'DELIVERY') throw new Error('Use an approved delivery partner or home nurse account to sign in.');
      await SecureStore.setItemAsync('medigo-token', response.accessToken);
      await SecureStore.setItemAsync('medigo-account-role', 'DELIVERY');
      setNursingMode(false);
      if (response.user.registrationRequired) {
        await SecureStore.setItemAsync('medigo-registration-setup', 'true');
        setRegistrationSetup(true);
        setRegistrationStep(0);
        setTab('profile');
        setName(response.user.registration?.name || '');
        setPhone(response.user.registration?.phone || '');
        setToken(response.accessToken);
        setPassword('');
        setNotice('Login successful. Complete your delivery profile to continue.');
        return;
      }
      await SecureStore.deleteItemAsync('medigo-registration-setup');
      setRegistrationSetup(false);
      setToken(response.accessToken);
      setPassword('');
      setNotice('Login successful. Welcome back!');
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
    if (token) void unregisterDeliveryPushDeviceToken(token);
    try { if (token) await api('/auth/logout', token, { method: 'POST', body: '{}' }); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not record sign out'); }
    finally {
      await stopTracking();
      await SecureStore.deleteItemAsync('medigo-token');
      await SecureStore.deleteItemAsync('medigo-registration-setup');
      await SecureStore.deleteItemAsync('medigo-account-role');
      setToken('');
      setNursingMode(false);
      setRegistrationSetup(false);
      setRegistrationStep(0);
      setName('');
      setPhone('');
      setRegistration({ addressLine1: '', area: '', city: '', state: '', postalCode: '', vehicleType: '', panNumber: '', identityDocumentType: '', identityDocumentRef: '', drivingLicenseRef: '', ageConfirmed: false });
      setRegistrationDocuments({ identity: null, pan: null, drivingLicense: null });
      setRegistrationOtp('');
      setRegistrationEmailSent('');
      setEmailVerificationToken('');
      setPassword('');
      setConfirmPassword('');
      setSelectedProfilePhoto(null);
      setTab('home');
      setSelectedOrderId('');
      setNotice('');
      cache.clear();
    }
  }
  async function setDeliveryTheme(mode: 'system' | 'light' | 'dark') {
    setThemeMode(mode);
    await SecureStore.setItemAsync('medigo-delivery-theme', mode);
  }
  function closeProfileMenu() {
    setProfileMenuOpen(false);
  }
  function navigateFromProfileMenu(nextTab: Tab) {
    closeProfileMenu();
    setNotificationMenuOpen(false);
    setSettingsPage('overview');
    if (nextTab === 'support') setSupportReturnTab(tab);
    setTab(nextTab);
    setSelectedOrderId('');
  }
  async function markDeliveryNotificationRead(item: DeliveryNotification) {
    if (item.readAt) return;
    try {
      await api(`/delivery/notifications/${encodeURIComponent(item.id)}/read`, token, { method: 'PATCH', body: '{}' });
      await cache.invalidateQueries({ queryKey: ['delivery-notifications', token] });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not mark notification as read');
    }
  }
  async function chooseSupportAttachments() {
    setError('');
    const remaining = 3 - supportAttachments.length;
    if (remaining <= 0) {
      setError('A support request can include up to three attachments.');
      return;
    }
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/jpeg', 'image/png'],
        copyToCacheDirectory: true,
        multiple: true,
      });
      if (result.canceled) return;
      const selected: SupportUpload[] = [];
      const issues: string[] = [];
      for (const asset of result.assets) {
        const name = asset.name || 'attachment';
        const extensionType = /\.pdf$/i.test(name) ? 'application/pdf'
          : /\.jpe?g$/i.test(name) ? 'image/jpeg'
            : /\.png$/i.test(name) ? 'image/png' : '';
        const type = ['application/pdf', 'image/jpeg', 'image/png'].includes(asset.mimeType || '')
          ? asset.mimeType || extensionType
          : extensionType;
        if (!['application/pdf', 'image/jpeg', 'image/png'].includes(type)) {
          issues.push(`${name}: choose a PDF, JPG, or PNG file.`);
          continue;
        }
        if (!asset.size || asset.size > 5 * 1024 * 1024) {
          issues.push(`${name}: files must be non-empty and 5 MB or smaller.`);
          continue;
        }
        selected.push({ uri: asset.uri, name, type, size: asset.size });
      }
      const accepted = selected.slice(0, remaining);
      setSupportAttachments((current) => [...current, ...accepted]);
      if (selected.length > remaining) issues.push('Only three attachments can be added to one request.');
      if (issues.length) setError(issues.join(' '));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not select support attachments.');
    }
  }
  async function downloadSupportAttachment(ticket: SupportTicket, attachment: SupportAttachment) {
    setError('');
    try {
      if (!FileSystem.cacheDirectory) throw new Error('Temporary file storage is unavailable on this device.');
      const safeName = attachment.fileName.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_');
      const localUri = `${FileSystem.cacheDirectory}support-${Date.now()}-${safeName}`;
      const result = await FileSystem.downloadAsync(
        `${apiBase}/delivery/support/${encodeURIComponent(ticket.id)}/attachments/${encodeURIComponent(attachment.id)}`,
        localUri,
        { headers: { authorization: `Bearer ${token}` } },
      );
      if (result.status !== 200) throw new Error('Could not download this support attachment. Try again.');
      if (!await Sharing.isAvailableAsync()) throw new Error('File sharing is not available on this device.');
      await Sharing.shareAsync(result.uri, { mimeType: attachment.mimeType, dialogTitle: attachment.fileName });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not download support attachment.');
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
  const availabilityMutation = useMutation({ mutationFn: async (available: boolean) => {
    if (available) {
      let notificationPermission = await Notifications.getPermissionsAsync();
      if (!notificationPermission.granted && notificationPermission.canAskAgain) notificationPermission = await Notifications.requestPermissionsAsync();
      if (!notificationPermission.granted) throw new Error('Allow notifications for ZIVIPLUS Delivery in your phone settings before going online.');
      let locationPermission = await Location.getForegroundPermissionsAsync();
      if (!locationPermission.granted) locationPermission = await Location.requestForegroundPermissionsAsync();
      if (!locationPermission.granted) throw new Error('Allow location access while using ZIVIPLUS Delivery before going online.');
      let servicesEnabled = await Location.hasServicesEnabledAsync();
      if (!servicesEnabled && Platform.OS === 'android') {
        try { await Location.enableNetworkProviderAsync(); } catch { /* The partner can enable device location and retry. */ }
        servicesEnabled = await Location.hasServicesEnabledAsync();
      }
      if (!servicesEnabled) throw new Error('Turn on Location in your phone settings before going online.');
      setLocationStatus('Location permission allowed · device location on');
    } else if (profile?.available && hasOngoingDelivery) {
      throw new Error('Complete your active delivery before going offline.');
    }
    return api<{ available: boolean }>('/delivery/availability', token, { method: 'PATCH', body: JSON.stringify({ available }) });
  }, onSuccess: async (result) => { await cache.setQueryData(['delivery-profile', token], (old: Profile | undefined) => old ? { ...old, available: result.available } : old); setNotice(result.available ? 'You’re available for assignments.' : 'You’re offline and won’t receive new assignments.'); setError(''); }, onError: (cause) => setError(cause instanceof Error ? cause.message : 'Could not update availability') });
  const statusMutation = useMutation({ mutationFn: ({ order, status, failureReason, verificationCode }: { order: Order; status: 'DELIVERED' | 'FAILED_DELIVERY'; failureReason?: string; verificationCode?: string }) => api(`/orders/${order.id}/status`, token, { method: 'POST', body: JSON.stringify({ status, failureReason, verificationCode, note: status === 'DELIVERED' ? 'Customer handoff code verified' : undefined }) }), onSuccess: async (_data, variables) => { setNotice(variables.status === 'DELIVERED' ? 'Handoff code verified and delivery completed.' : 'Delivery issue reported and saved.'); await stopTracking(); setVerificationOrderId(''); setVerificationCodeInput(''); setVerificationError(''); setError(''); await cache.invalidateQueries({ queryKey: ['delivery-orders', token] }); }, onError: (cause, variables) => { const message = cause instanceof Error ? cause.message : 'The server did not confirm this action.'; if (variables.status === 'DELIVERED') setVerificationError(message); else setError(message); } });
  const arrivalMutation = useMutation({ mutationFn: (order: Order) => api(`/delivery/orders/${order.id}/arrive`, token, { method: 'POST', body: '{}' }), onSuccess: async () => { setNotice('Arrival at the pharmacy recorded. Confirm the package handover when staff gives you the sealed order.'); await cache.invalidateQueries({ queryKey: ['delivery-orders', token] }); }, onError: (cause) => setError(cause instanceof Error ? cause.message : 'Could not record pharmacy arrival.') });

  const pickupMutation = useMutation({
    mutationFn: ({ order, temperature }: { order: Order; temperature?: number }) =>
      api(`/delivery/orders/${order.id}/pickup`, token, {
        method: 'POST',
        body: JSON.stringify({ packageIntegrityConfirmed: true, temperature }),
      }),
    onSuccess: async () => {
      setNotice('Package handover recorded. Start delivery when you’re ready to leave.');
      setError('');
      setHandoverOrderId('');
      setHandoverIntegrityChecked(false);
      setHandoverTempInput('');
      setHandoverError('');
      await cache.invalidateQueries({ queryKey: ['delivery-orders', token] });
    },
    onError: (cause) => setHandoverError(cause instanceof Error ? cause.message : 'Could not confirm package handover.')
  });
  function openHandover(order: Order) {
    setHandoverOrderId(order.id);
    setHandoverIntegrityChecked(false);
    setHandoverTempInput('');
    setHandoverError('');
    pickupMutation.reset();
  }

  const startDeliveryMutation = useMutation({
    mutationFn: (order: Order) => api(`/delivery/orders/${order.id}/out-for-delivery`, token, { method: 'POST', body: '{}' }),
    onSuccess: async (_result, order) => {
      setNotice(`${order.publicId} is out for delivery.`);
      setError('');
      await cache.invalidateQueries({ queryKey: ['delivery-orders', token] });
      void startTracking(order);
    },
    onError: (cause) => setError(cause instanceof Error ? cause.message : 'Could not start delivery.'),
  });

  const assignmentMutation = useMutation({ mutationFn: ({ order, decision }: { order: Order; decision: 'accept' | 'reject' }) => api(`/delivery/orders/${order.id}/${decision}`, token, { method: 'POST', body: '{}' }), onSuccess: async (_data, variables) => { setNotice(variables.decision === 'accept' ? `${variables.order.publicId} accepted. We’ll notify you when the pharmacy has it ready for pickup.` : `${variables.order.publicId} declined.`); setError(''); if (variables.decision === 'accept') { setSelectedOrderId(variables.order.id); setTab('deliveries'); setShowOffers(false); } await cache.invalidateQueries({ queryKey: ['delivery-orders', token] }); }, onError: (cause) => setError(cause instanceof Error ? cause.message : 'This assignment could not be updated.') });
  const supportMutation = useMutation({
    mutationFn: () => {
      const body = new FormData();
      body.append('category', supportCategory);
      body.append('message', supportMessage.trim());
      if (supportOrderId) body.append('orderId', supportOrderId);
      supportAttachments.forEach((attachment) => body.append('attachments', {
        uri: attachment.uri,
        name: attachment.name,
        type: attachment.type,
      } as unknown as Blob));
      return api('/delivery/support', token, { method: 'POST', body });
    },
    onSuccess: async () => {
      setNotice('Support request submitted.');
      setSupportMessage('');
      setSupportOrderId('');
      setSupportAttachments([]);
      setError('');
      await cache.invalidateQueries({ queryKey: ['delivery-support', token] });
    },
    onError: (cause) => setError(cause instanceof Error ? cause.message : 'Could not save support request'),
  });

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
    if (decision === 'accept' && activeDeliveryOrder && activeDeliveryOrder.id !== order.id) {
      setTab('deliveries');
      setSelectedOrderId(activeDeliveryOrder.id);
      setError('');
      return;
    }
    if (decision === 'reject') { Alert.alert('Decline assignment', `Decline ${order.publicId}? Dispatch can assign it to another available partner.`, [{ text: 'Keep assignment', style: 'cancel' }, { text: 'Decline', style: 'destructive', onPress: () => assignmentMutation.mutate({ order, decision }) }]); return; }
    assignmentMutation.mutate({ order, decision });
  }
  async function updateStatus(order: Order, status: 'IN_DELIVERY' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'FAILED_DELIVERY') {
    if (status === 'OUT_FOR_DELIVERY') { startDeliveryMutation.mutate(order); return; }
    if (status === 'IN_DELIVERY') { arrivalMutation.mutate(order); return; }
    if (status === 'DELIVERED') { setVerificationOrderId(order.id); setVerificationCodeInput(''); setVerificationError(''); return; }
    if (status === 'FAILED_DELIVERY') {
      setFailureReasonOrderId(order.id);
      return;
    }
    setError(''); setNotice(''); statusMutation.mutate({ order, status });
  }
  function closeVerification() {
    setVerificationOrderId('');
    setVerificationCodeInput('');
    setVerificationError('');
  }
  function closeHandover() {
    setHandoverOrderId('');
    setHandoverIntegrityChecked(false);
    setHandoverTempInput('');
    setHandoverError('');
  }
  function returnDamagedPackage(order: Order) {
    Alert.alert('Return package to pharmacy', 'Confirm the package has physically been handed back to pharmacy staff. Pharmacy review is required before another dispatch.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Confirm handover', onPress: () => { void api(`/delivery/orders/${order.id}/return`, token, { method: 'POST', body: '{}' }).then(async () => { setNotice('Return recorded. Pharmacy review is required before dispatch.'); setError(''); await cache.invalidateQueries({ queryKey: ['delivery-orders', token] }); }).catch((cause) => setError(cause instanceof Error ? cause.message : 'Could not record package return.')); } },
    ]);
  }
  async function startTracking(order: Order) {
    setError('');
    try { const foreground = await Location.requestForegroundPermissionsAsync(); if (foreground.status !== 'granted') throw new Error('Allow location while using the app to share an active delivery location.'); const background = await Location.requestBackgroundPermissionsAsync(); if (background.status !== 'granted') throw new Error('Allow background location to share your location while the app is minimized.'); if (Platform.OS === 'android' && Number(Platform.Version) >= 33) { const permission = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS); if (permission !== PermissionsAndroid.RESULTS.GRANTED) throw new Error('Allow notifications so Android can show the active location service.'); } await SecureStore.setItemAsync('active-delivery-id', order.id); if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK)) await Location.stopLocationUpdatesAsync(LOCATION_TASK); await Location.startLocationUpdatesAsync(LOCATION_TASK, { accuracy: Location.Accuracy.Balanced, timeInterval: locationIntervalMs, distanceInterval: locationDistanceMeters, pausesUpdatesAutomatically: true, foregroundService: { notificationTitle: 'ZIVIPLUS delivery active', notificationBody: `Sharing location for ${order.publicId}`, killServiceOnDestroy: true } }); setTrackingOrderId(order.id); setLocationStatus(`Sharing location for ${order.publicId}`); setNotice(''); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not start location tracking'); }
  }
  async function resendCustomerDeliveryCode(order: Order) {
    if (resendingDeliveryCode) return;
    setResendingDeliveryCode(true);
    setVerificationError('');
    try {
      await api(`/delivery/orders/${order.id}/delivery-code`, token, { method: 'POST', body: '{}' });
      Alert.alert('Code sent', 'A new delivery code was sent to the customer.');
    } catch (cause) {
      setVerificationError(cause instanceof Error ? cause.message : 'Could not resend the delivery code.');
    } finally {
      setResendingDeliveryCode(false);
    }
  }
  function openMaps(address: string) { if (!address.trim()) { setError('This location is unavailable.'); return; } void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`).catch(() => setError('Could not open a maps app on this device.')); }
  const selected = orders.find((order) => order.id === selectedOrderId) || null;
  const handoverOrder = orders.find((order) => order.id === handoverOrderId) || null;
  const selectedNextAction = selected && ['READY', 'READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'DELIVERY_ACCEPTED'].includes(selected.status) && selected.deliveryAssignments?.[0]?.status === 'ACCEPTED'
    ? { title: 'Confirm arrival at pharmacy', busy: arrivalMutation.isPending, onPress: () => arrivalMutation.mutate(selected) }
    : selected && ['READY', 'READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'DELIVERY_ACCEPTED'].includes(selected.status) && selected.deliveryAssignments?.[0]?.status === 'ARRIVED_AT_PHARMACY'
      ? { title: 'Inspect & confirm package handover', busy: pickupMutation.isPending, onPress: () => openHandover(selected) }
      : selected?.status === 'PICKED_UP'
        ? { title: 'Start delivery', busy: startDeliveryMutation.isPending, onPress: () => startDeliveryMutation.mutate(selected) }
        : selected && ['OUT_FOR_DELIVERY', 'IN_DELIVERY'].includes(selected.status)
          ? { title: 'Verify handoff code', busy: statusMutation.isPending, onPress: () => updateStatus(selected, 'DELIVERED') }
          : null;
  const verificationOrder = orders.find((order) => order.id === verificationOrderId) || null;
  const inbox = visibleNotifications.filter(item =>
    notificationScope === 'All' || (notificationScope === 'Read') === !!item.readAt);
  const today = new Date().toDateString();
  const inboxGroup = (item: DeliveryNotification) => new Date(item.createdAt).toDateString() === today ? 'Today' : 'Earlier';
  const unreadCount = visibleNotifications.filter((item) => !item.readAt).length;
  const peakEarningDay = earningsChart.reduce((peak, entry) => entry.amount > peak.amount ? entry : peak, { date: new Date(), amount: 0 });
  const avatarSource = selectedProfilePhoto
    ? { uri: selectedProfilePhoto.uri }
    : profile?.profilePhotoUrl
      ? { uri: `${apiBase}${profile.profilePhotoUrl}?v=${encodeURIComponent(profile.profilePhotoUpdatedAt || '')}`, headers: { authorization: `Bearer ${token}` } }
      : undefined;

  if (splash) return <Animated.View style={[styles.splash, darkMode && styles.darkScreen, { opacity: splashOpacity }]}><StatusBar barStyle={darkMode ? 'light-content' : 'dark-content'} /><Animated.View style={{ transform: [{ translateX: introX }, { translateY: introBounce }] }}><Image source={transparentMascot} style={styles.splashImage} resizeMode="contain" /></Animated.View><Animated.View style={{ opacity: brandOpacity, alignItems: 'center' }}><Text style={styles.brand}>ZIVIPLUS</Text></Animated.View><View style={styles.splashLoader}><ActivityIndicator color={C.green} size="small" /></View></Animated.View>;
  if (!token) return (
    <SafeAreaView style={[styles.auth, darkMode && styles.darkScreen]}>
      <StatusBar barStyle={darkMode ? 'light-content' : 'dark-content'} />
      <KeyboardAvoidingView style={styles.keyboardContainer} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={[styles.authContent, authMode === 'login' && styles.authContentCentered, darkMode && styles.darkContent]} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}>
          <View style={[styles.authPanel, darkMode && styles.darkCard]}>
          <Image source={transparentMascot} style={styles.authLogo} resizeMode="contain" />
          <Text style={styles.authTitle}>{authMode === 'login' ? 'Welcome Back' : 'Partner registration'}</Text>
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
              <Text style={styles.fieldLabel}>Password *</Text>
              <View style={styles.passwordInputRow}>
                <TextInput secureTextEntry={!showPassword} autoComplete="new-password" accessibilityLabel="Password" placeholder="At least 8 characters" value={password} onChangeText={setPassword} style={[styles.input, styles.passwordInput]} />
                <Pressable style={styles.passwordToggle} accessibilityRole="button" accessibilityLabel={showPassword ? 'Hide password' : 'Show password'} onPress={() => setShowPassword((shown) => !shown)}><Text style={styles.link}>{showPassword ? 'Hide' : 'Show'}</Text></Pressable>
              </View>
              <Text style={[styles.fieldError, styles.passwordFeedback, !(password && registrationErrors.password) && styles.passwordFeedbackEmpty]}>{password && registrationErrors.password ? registrationErrors.password : ' '}</Text>
              <Text style={styles.fieldLabel}>Confirm password *</Text>
              <View style={styles.passwordInputRow}>
                <TextInput secureTextEntry={!showPassword} autoComplete="new-password" accessibilityLabel="Confirm password" placeholder="Re-enter your password" value={confirmPassword} onChangeText={setConfirmPassword} style={[styles.input, styles.passwordInput]} />
                <Pressable style={styles.passwordToggle} accessibilityRole="button" accessibilityLabel={showPassword ? 'Hide confirmation' : 'Show confirmation'} onPress={() => setShowPassword((shown) => !shown)}><Text style={styles.link}>{showPassword ? 'Hide' : 'Show'}</Text></Pressable>
              </View>
              <Text style={[styles.fieldError, styles.passwordFeedback, !(confirmPassword && registrationErrors.confirmPassword) && styles.passwordFeedbackEmpty]}>{confirmPassword && registrationErrors.confirmPassword ? registrationErrors.confirmPassword : ' '}</Text>
            </View>
          )}
          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
          <Pressable accessibilityRole="button" disabled={authBusy || (authMode === 'register' ? !personalDetailsValid : !email.trim() || !password)} style={[styles.primary, (authBusy || (authMode === 'register' ? !personalDetailsValid : !email.trim() || !password)) && styles.disabled]} onPress={() => void signIn()}>
            <Text style={styles.primaryText}>{authBusy ? 'Processing…' : authMode === 'login' ? 'Sign in' : 'Create account'}</Text>
          </Pressable>
          <View style={[styles.authSwitch, styles.authSwitchCompact]}>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={styles.authSwitchPrompt}>{authMode === 'login' ? 'Need an account?' : 'Already approved?'}</Text>
            <Pressable accessibilityRole="button" onPress={() => { setAuthMode(authMode === 'login' ? 'register' : 'login'); setError(''); setNotice(''); setPassword(''); setConfirmPassword(''); }} style={[styles.authSwitchButton, styles.authSwitchActionButton]}>
              <Text style={[styles.authSwitchAction, styles.authSwitchActionText]}>{authMode === 'login' ? 'Apply as partner' : 'Back to sign in'}</Text>
            </Pressable>
          </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );

  const registrationSetupForm = registrationSetup ? (
    <View style={styles.registrationGateCard}>
      <View style={[styles.authContent, styles.registrationAuthContent]}>
        <Image source={transparentMascot} style={[styles.authLogo, styles.registrationAuthLogo]} resizeMode="contain" />
        <Text style={[styles.authTitle, styles.registrationAuthTitle]}>Complete your profile</Text>
        <View
          accessible
          accessibilityLabel={`Step ${registrationStep + 1} of 3: ${['Home address', 'Delivery details', 'Identity verification'][registrationStep]}`}
          style={[styles.registrationProgress, darkMode && styles.registrationProgressDark]}
        >
          <View style={styles.registrationProgressHeading}>
            <Text style={[styles.registrationProgressCaption, darkMode && styles.registrationProgressCaptionDark]}>STEP {registrationStep + 1} OF 3</Text>
            <Text style={[styles.registrationProgressTitle, darkMode && styles.registrationProgressTitleDark]}>{['Home address', 'Delivery details', 'Identity verification'][registrationStep]}</Text>
          </View>
          <View style={[styles.registrationProgressTrack, darkMode && styles.registrationProgressTrackDark]}>
            <View style={[styles.registrationProgressFill, darkMode && styles.registrationProgressFillDark, { width: `${((registrationStep + 1) / 3) * 100}%` }]} />
          </View>
        </View>
        <View style={styles.registrationForm}>
          {registrationStep === 0 && <>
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
          </>}
          {registrationStep === 1 && <>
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
          <RegistrationDocumentCard title="Driving licence photo *" helper="Take a photo or choose from your gallery · max 5 MB" selection={registrationDocuments.drivingLicense} error={registrationDocuments.drivingLicense ? '' : registrationErrors.drivingLicenseFile} onPress={() => chooseRegistrationDocument('drivingLicense')} />
          <Text style={[styles.fieldLabel, styles.registrationFieldLabel]}>PAN number *</Text>
          <TextInput autoCapitalize="characters" maxLength={10} accessibilityLabel="PAN number" placeholder="ABCDE1234F" value={registration.panNumber} onChangeText={(value) => changeRegistration('panNumber', value.toUpperCase())} style={[styles.input, styles.registrationInput]} />
          {registration.panNumber && registrationErrors.panNumber ? <Text style={styles.fieldError}>{registrationErrors.panNumber}</Text> : null}
          <RegistrationDocumentCard title="PAN card photo *" helper="Take a photo or choose from your gallery · max 5 MB" selection={registrationDocuments.pan} error={registrationDocuments.pan ? '' : registrationErrors.panDocumentFile} onPress={() => chooseRegistrationDocument('pan')} />
          </>}
          {registrationStep === 2 && <>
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
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: registration.ageConfirmed }} onPress={() => changeRegistration('ageConfirmed', !registration.ageConfirmed)} style={styles.ageConfirmation}>
            <View style={[registration.ageConfirmed ? styles.checkboxChecked : styles.checkbox, registration.ageConfirmed && styles.checkboxMarkCentered]}>{registration.ageConfirmed && <Text style={styles.checkboxTick}>✓</Text>}</View>
            <Text style={styles.body}>I confirm that I am at least 18 years old. *</Text>
          </Pressable>
          {!registration.ageConfirmed ? <Text style={styles.hint}>{registrationErrors.ageConfirmed}</Text> : null}
          </>}
        </View>
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        {notice ? <Text style={styles.success} accessibilityLiveRegion="polite">{notice}</Text> : null}
        <View style={styles.registrationStepActions}>
          {registrationStep > 0 && <Pressable accessibilityRole="button" style={styles.secondary} onPress={() => { Keyboard.dismiss(); setError(''); setRegistrationStep((step) => (step - 1) as 0 | 1); }}><Text style={styles.secondaryText}>Back</Text></Pressable>}
          <View style={styles.registrationStepPrimary}>
            <Primary
              title={registrationStep === 2 ? 'Submit for review' : 'Continue'}
              busy={authBusy}
              disabled={registrationStep === 2 && !completionDetailsValid}
              onPress={advanceRegistrationStep}
            />
          </View>
        </View>
        <Pressable style={styles.secondary} onPress={() => void signOut()}><Text style={styles.secondaryText}>Sign out</Text></Pressable>
      </View>
    </View>
  ) : null;

  if (nursingMode && token) return <NurseWorkspace token={token} onSignOut={() => void signOut()} darkMode={darkMode} initialNotice={notice} />;

  const pickupCount = assignedOrders.filter((order) => order.status === 'READY').length;
  const readyQueueCount = assignedOrders.filter((order) => ['READY', 'READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'DELIVERY_ACCEPTED'].includes(order.status)).length;
  const inProgressQueueCount = assignedOrders.filter((order) => ['PICKED_UP', 'OUT_FOR_DELIVERY', 'IN_DELIVERY'].includes(order.status)).length;
  const activeCount = orders.filter((order) => ['DELIVERY_ACCEPTED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'IN_DELIVERY'].includes(order.status)).length;
  const completedToday = orders.filter((order) => order.status === 'DELIVERED' && order.updatedAt && new Date(order.updatedAt).toDateString() === new Date().toDateString()).length;
  const issueCount = orders.filter((order) => order.status === 'FAILED_DELIVERY').length;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const dashboardStats = [
    { label: 'Ready for pickup', shortLabel: 'Pickup', value: ordersQuery.isLoading && !orders.length ? '—' : String(pickupCount) },
    { label: 'Out for delivery', shortLabel: 'Active', value: ordersQuery.isLoading && !orders.length ? '—' : String(activeCount), highlight: activeCount > 0 },
    { label: 'Completed today', shortLabel: 'Done today', value: ordersQuery.isLoading && !orders.length ? '—' : String(completedToday) },
    { label: 'Needs attention', shortLabel: 'Issues', value: ordersQuery.isLoading && !orders.length ? '—' : String(issueCount), warning: issueCount > 0 },
  ];

  return <SafeAreaView style={[styles.safe, darkMode && styles.darkScreen]}>
    <StatusBar barStyle={darkMode ? 'light-content' : 'dark-content'} />
    <KeyboardAvoidingView style={[styles.app, darkMode && styles.darkScreen]} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={[styles.topbar, Platform.OS === 'android' && styles.androidTopbar, darkMode && styles.darkSurface]}>
        <View style={styles.brandSmall}>
          <View style={[styles.logoTile, styles.deliveryLogoTile]}><Image source={transparentMascot} style={styles.deliveryTopLogo} resizeMode="contain" /></View>
          <View><Text style={[styles.brandSmallText, Platform.OS === 'android' && styles.androidBrandTitle]}>ZIVIPLUS</Text><Text style={[styles.brandSmallSub, Platform.OS === 'android' && styles.androidBrandSubtitle]}>DELIVERY PARTNER</Text></View>
        </View>
        <View style={[styles.topActions, Platform.OS === 'android' && styles.androidTopActions]}>
          {profile && <View style={[styles.headerAvailability, profile.available && networkConnected !== false && styles.headerAvailabilityOnline]}>
            <View style={[styles.headerAvailabilityDot, profile.available && networkConnected !== false && styles.headerAvailabilityDotOnline]} />
            <Text style={[styles.headerAvailabilityText, profile.available && networkConnected !== false && styles.headerAvailabilityTextOnline]}>{networkConnected === false ? 'No internet' : profile.available ? 'Online' : 'Offline'}</Text>
          </View>}
          <Pressable style={[styles.notificationBell, styles.headerActionAccessible, darkMode && styles.darkNotificationBell, (notificationMenuOpen || tab === 'notifications') && styles.notificationBellActive, darkMode && (notificationMenuOpen || tab === 'notifications') && styles.darkNotificationBellActive]} android_ripple={{ color: darkMode ? 'rgba(100,216,207,0.12)' : 'rgba(8,125,131,0.12)' }} onPress={() => {
            const open = !notificationMenuOpen;
            setNotificationMenuOpen(open);
            if (open) void notificationsQuery.refetch();
          }} accessibilityRole="button" accessibilityLabel={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'} accessibilityState={{ expanded: notificationMenuOpen }} disabled={registrationSetup}>
            <View style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center' }}><MobileIcon name="bell" color={(notificationMenuOpen || tab === 'notifications') ? (darkMode ? '#64d8cf' : C.green) : (darkMode ? '#aaa' : '#52645a')} size={18} /></View>
            {unreadCount > 0 && <View style={styles.notificationDot}><Text style={styles.notificationDotText}>{unreadCount > 99 ? '99+' : unreadCount}</Text></View>}
          </Pressable>
          <Pressable style={[styles.avatar, styles.headerActionAccessible]} android_ripple={{ color: 'rgba(23,100,71,0.16)' }} onPress={() => {
            if (profileMenuOpen) closeProfileMenu();
            else {
              setNotificationMenuOpen(false);
              setSelectedOrderId('');
              setProfileMenuOpen(true);
            }
          }} accessibilityRole="button" accessibilityLabel="Profile menu" accessibilityState={{ expanded: profileMenuOpen }} disabled={registrationSetup}>
            {avatarSource && !profilePhotoLoadFailed ? <Image source={avatarSource} style={styles.avatarImage} resizeMode="cover" onError={() => setProfilePhotoLoadFailed(true)} /> : <Text style={styles.avatarText}>{initials(profile?.name)}</Text>}
            <View style={[styles.headerOnlineDot, profile?.active && profile.available && styles.headerOnlineDotActive]} />
          </Pressable>
        </View>
      </View>
      <Modal visible={notificationMenuOpen && !registrationSetup} transparent animationType="fade" onRequestClose={() => setNotificationMenuOpen(false)}>
        <View style={styles.notificationOverlay}>
          <Pressable style={styles.notificationScrim} accessibilityRole="button" accessibilityLabel="Close notifications" onPress={() => setNotificationMenuOpen(false)} />
          <View style={[styles.notificationDialog, darkMode && styles.darkCard]} accessibilityLabel="Recent notifications">
            <View style={styles.notificationMenuHandle} />
            <View style={styles.notificationMenuHeader}>
              <View style={styles.notificationMenuHeading}>
                <View style={styles.notificationMenuIcon}><MobileIcon name="bell" size={20} color={C.green} /></View>
                <View><Text style={[styles.notificationMenuTitle, darkMode && styles.darkText]}>Notifications</Text><Text style={[styles.notificationMenuSubtitle, darkMode && styles.darkMuted]}>Latest delivery updates</Text></View>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Close notifications" style={styles.notificationMenuClose} onPress={() => setNotificationMenuOpen(false)}><Text style={[styles.notificationMenuCloseText, darkMode && styles.darkText]}>×</Text></Pressable>
            </View>
            <View style={styles.notificationMenuSummary}><Text style={[styles.notificationMenuSectionTitle, darkMode && styles.darkText]}>Recent</Text><Text style={[styles.notificationMenuCount, darkMode && styles.notificationMenuCountDark]}>{unreadCount ? `${unreadCount} unread` : 'All caught up'}</Text></View>
            <ScrollView style={styles.notificationMenuList} contentContainerStyle={styles.notificationMenuListContent} showsVerticalScrollIndicator={false}>
            {notificationsQuery.isError && !notificationsQuery.data ? <View style={styles.notificationMenuEmpty}>
              <Text style={[styles.body, darkMode && styles.darkMuted]}>Notifications couldn’t be loaded.</Text>
              <Pressable accessibilityRole="button" style={styles.secondary} onPress={() => void notificationsQuery.refetch()}><Text style={styles.secondaryText}>Try again</Text></Pressable>
            </View> : visibleNotifications.slice(0, 4).length ? visibleNotifications.slice(0, 4).map((item) => <View key={item.id} style={[styles.notificationPreview, !item.readAt && styles.notificationPreviewUnread]}>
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
                <View style={styles.notificationPreviewTitleRow}>{!item.readAt && <View style={styles.notificationPreviewDot} />}<Text style={[styles.notificationPreviewTitle, darkMode && styles.darkText]}>{item.title}</Text></View>
                <Text style={[styles.notificationPreviewMessage, darkMode && styles.darkMuted]}>{item.message}</Text>
              </Pressable>
              <View style={styles.notificationPreviewFooter}><Text style={[styles.notificationPreviewTime, darkMode && styles.darkMuted]}>{dateTime(item.createdAt)}</Text><Pressable accessibilityRole="button" accessibilityLabel={`Clear notification: ${item.title}`} style={styles.notificationClearButton} disabled={clearNotificationMutation.isPending} onPress={() => clearNotificationMutation.mutate(item.id)}><Text style={styles.link}>Clear</Text></Pressable></View>
            </View>) : <View style={styles.notificationMenuEmpty}>
              {notificationsQuery.isFetching ? <ActivityIndicator color={C.green} /> : <>
                <View style={[styles.notificationSuccessIcon, darkMode && styles.profileMenuOptionIconDark]}><MobileIcon name="check" color={darkMode ? '#64d8cf' : C.green} size={18} /></View>
                <Text style={[styles.body, darkMode && styles.darkMuted]}>You’re all caught up.</Text>
              </>}
            </View>}
            </ScrollView>
            {!!notificationsQuery.data?.data.length && <Pressable
              accessibilityRole="button"
              style={[styles.notificationClear, clearAllNotificationsMutation.isPending && styles.disabled]}
              disabled={clearAllNotificationsMutation.isPending}
              onPress={() => clearAllNotificationsMutation.mutate()}
            >
              <Text style={styles.link}>{clearAllNotificationsMutation.isPending ? 'Clearing…' : 'Clear all notifications'}</Text>
            </Pressable>}
            <Pressable accessibilityRole="button" style={styles.notificationMore} onPress={() => {
              setNotificationMenuOpen(false);
              setTab('notifications');
              setSelectedOrderId('');
            }}><Text style={styles.notificationMoreText}>View all notifications  ›</Text></Pressable>
          </View>
        </View>
      </Modal>
      <Modal visible={!!earningDetails} transparent animationType="fade" onRequestClose={() => setEarningDetails(null)}>
        <View style={styles.earningDetailsOverlay}>
          <Pressable style={styles.earningDetailsScrim} accessibilityRole="button" accessibilityLabel="Close delivery credit details" onPress={() => setEarningDetails(null)} />
          {earningDetails && <View style={[styles.earningDetailsSheet, darkMode && styles.darkCard]}>
            <View style={styles.earningDetailsHeader}>
              <View style={[styles.payoutHistoryIcon, darkMode && styles.payoutHistoryIconDark]}><Text style={[styles.payoutHistoryIconText, darkMode && styles.payoutHistoryAmountDark]}>↓</Text></View>
              <View style={styles.earningDetailsHeaderCopy}>
                <Text style={[styles.earningDetailsTitle, darkMode && styles.darkText]}>Delivery credit</Text>
                <Text style={[styles.earningDetailsSubtitle, darkMode && styles.darkMuted]} numberOfLines={1}>{earningDetails.orderReference}</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Close details" style={[styles.earningDetailsClose, darkMode && styles.earningDetailsCloseDark]} onPress={() => setEarningDetails(null)}>
                <Text style={[styles.earningDetailsCloseText, darkMode && styles.darkText]}>×</Text>
              </Pressable>
            </View>
            <View style={[styles.earningDetailsSummary, darkMode && styles.earningDetailsSummaryDark]}>
              <Text style={[styles.earningDetailsAmount, darkMode && styles.darkText]}>{money(earningDetails.currency, earningDetails.amount)}</Text>
              <Text style={[styles.status, darkMode && styles.darkStatus]}>{label(earningDetails.status)}</Text>
            </View>
            <View style={[styles.settlementNote, darkMode && styles.settlementNoteDark]}>
              <Text style={[styles.settlementNoteTitle, darkMode && styles.darkText]}>{earningDetails.status === 'DISPUTED' ? 'Credit under review' : earningDetails.settledAt ? 'Payment recorded' : 'Awaiting settlement'}</Text>
              <Text style={[styles.body, darkMode && styles.darkMuted]}>{earningDetails.status === 'DISPUTED' ? 'Your credit dispute is recorded. Check support for updates.' : earningDetails.settledAt ? 'This credit has a recorded settlement date. The reference is shown below when available.' : 'This delivery credit is recorded. A payout reference will appear here when a payout is confirmed.'}</Text>
            </View>
            <ScrollView style={styles.earningDetailsScroll} contentContainerStyle={styles.earningDetailsRows} showsVerticalScrollIndicator>
              {[
                { label: 'Payout reference', value: earningDetails.payoutReference || 'Not available yet' },
                { label: 'Credited', value: dateTime(earningDetails.createdAt) },
                { label: 'Settled', value: earningDetails.settledAt ? dateTime(earningDetails.settledAt) : 'Not settled' },
                { label: 'Pickup pharmacy', value: earningDetails.orderDetails?.pickupPharmacy || 'Not recorded' },
                { label: 'Drop-off distance', value: 'Not recorded in the ledger' },
                { label: 'Delivery charge', value: earningDetails.orderDetails?.deliveryCharge != null ? money(earningDetails.currency, earningDetails.orderDetails.deliveryCharge) : 'Not itemized separately' },
                { label: 'Tip / bonus', value: 'Not itemized in the ledger' },
                ...(earningDetails.settlementReference ? [{ label: 'Settlement reference', value: earningDetails.settlementReference }] : []),
                ...(earningDetails.note ? [{ label: 'Ledger note', value: earningDetails.note }] : []),
                { label: 'Record ID', value: earningDetails.id },
              ].map((item) => <View key={item.label} style={[styles.earningDetailsRow, darkMode && styles.earningDetailsRowDark]}>
                <Text style={[styles.earningDetailsLabel, darkMode && styles.darkMuted]}>{item.label}</Text>
                <Text style={[styles.earningDetailsValue, darkMode && styles.darkText]}>{item.value}</Text>
              </View>)}
            </ScrollView>
            <View style={styles.earningDetailsActions}>
              {earningDetails.status !== 'DISPUTED' && <Pressable accessibilityRole="button" style={styles.earningDetailsDisputeButton} onPress={() => {
                setDisputeTarget({ earningId: earningDetails.id, reference: earningDetails.orderReference });
                setDisputeDescription('');
                setEarningDetails(null);
              }}><Text style={styles.earningDetailsDisputeText}>Report issue</Text></Pressable>}
              <Pressable accessibilityRole="button" style={[styles.earningDetailsCloseButton, darkMode && styles.earningDetailsCloseButtonDark]} onPress={() => setEarningDetails(null)}>
                <Text style={[styles.earningDetailsCloseButtonText, darkMode && styles.darkText]}>Close</Text>
              </Pressable>
            </View>
          </View>}
        </View>
      </Modal>
      <Modal visible={!!handoverOrder && !registrationSetup} transparent animationType="fade" statusBarTranslucent onRequestClose={closeHandover}>
        <View style={styles.verificationOverlay}>
          <Pressable style={styles.verificationScrim} accessibilityRole="button" accessibilityLabel="Close handover inspection" onPress={closeHandover} />
          <KeyboardAvoidingView style={styles.verificationKeyboard} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
            <ScrollView contentContainerStyle={styles.verificationScrollContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              {handoverOrder && <View style={[styles.verificationSheet, darkMode && styles.darkCard]}>
                <View style={styles.verificationHeader}>
                  <View style={styles.verificationHeaderCopy}>
                    <Text style={[styles.sectionTitle, darkMode && styles.darkText]}>Inspect package</Text>
                    <Text style={[styles.body, darkMode && styles.darkMuted]}>{handoverOrder.publicId}</Text>
                  </View>
                  <Pressable accessibilityRole="button" accessibilityLabel="Close handover inspection" style={[styles.earningDetailsClose, darkMode && styles.earningDetailsCloseDark]} onPress={closeHandover}>
                    <Text style={[styles.earningDetailsCloseText, darkMode && styles.darkText]}>×</Text>
                  </Pressable>
                </View>
                <View style={[styles.handoverStep, darkMode && styles.handoverStepDark]}>
                  <Text style={[styles.handoverStepNumber, darkMode && styles.handoverStepNumberDark]}>1</Text>
                  <View style={{ flex: 1 }}><Text style={[styles.cardTitle, darkMode && styles.darkText]}>Check package condition</Text><Text style={[styles.body, darkMode && styles.darkMuted]}>Inspect the seal and follow any handling instructions before confirming pickup.</Text></View>
                </View>
                {handoverOrder.handlingInstructions ? <View style={[styles.handoverInstruction, darkMode && styles.handoverInstructionDark]}><Text style={[styles.fieldLabel, darkMode && styles.darkMuted]}>HANDLING INSTRUCTIONS</Text><Text style={[styles.body, darkMode && styles.darkText]}>{handoverOrder.handlingInstructions}</Text></View> : null}
                {handoverOrder.requiresTemperatureControl ? (
                  <>
                    <Text style={[styles.fieldLabel, darkMode && styles.darkMuted]}>TEMPERATURE CHECK</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><MobileIcon name="thermometer" color="#087d83" /><Text style={[styles.body, { color: '#087d83', fontWeight: '700' }]}>Cold Chain Item · Temperature monitored</Text></View>
                    <Text style={styles.fieldLabel}>Handover temperature (°C)</Text>
                    <TextInput
                      value={handoverTempInput}
                      onChangeText={(value) => { setHandoverTempInput(value); setHandoverError(''); }}
                      keyboardType="numeric"
                      placeholder="e.g. 4.0"
                      placeholderTextColor={darkMode ? '#888' : undefined}
                      style={[styles.input, darkMode && styles.darkInput]}
                    />
                  </>
                ) : null}
                <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: handoverIntegrityChecked }} onPress={() => { setHandoverIntegrityChecked((checked) => !checked); setHandoverError(''); }} style={[styles.handoverIntegrity, darkMode && styles.handoverIntegrityDark]}>
                  <View style={[handoverIntegrityChecked ? styles.checkboxChecked : styles.checkbox, handoverIntegrityChecked && styles.checkboxMarkCentered]}>{handoverIntegrityChecked && <Text style={styles.checkboxTick}>✓</Text>}</View>
                  <Text style={[styles.body, darkMode && styles.darkMuted, { flex: 1, fontWeight: '700' }]}>Package seal is intact and undamaged</Text>
                </Pressable>
                {handoverError ? <Text style={styles.error} accessibilityRole="alert">{handoverError}</Text> : null}
                <Primary
                  title="Confirm handover"
                  busy={pickupMutation.isPending}
                  onPress={() => {
                    if (!handoverIntegrityChecked) {
                      setHandoverError('Confirm the package seal is intact before pickup.');
                      return;
                    }
                    let temperature: number | undefined;
                    if (handoverTempInput.trim()) {
                      const parsed = Number(handoverTempInput);
                      if (!Number.isFinite(parsed) || parsed < -50 || parsed > 50) {
                        setHandoverError('Enter a temperature between -50°C and 50°C.');
                        return;
                      }
                      temperature = parsed;
                    }
                    if (handoverOrder) pickupMutation.mutate({ order: handoverOrder, temperature });
                  }}
                />
                <Pressable accessibilityRole="button" style={styles.secondary} onPress={closeHandover}>
                  <Text style={styles.secondaryText}>Cancel</Text>
                </Pressable>
              </View>}
            </ScrollView>
          </KeyboardAvoidingView>
        </View>
      </Modal>
      <Modal visible={!!verificationOrderId && !registrationSetup} transparent animationType="fade" onRequestClose={closeVerification}>
        <View style={styles.verificationOverlay}>
          <Pressable style={styles.verificationScrim} accessibilityRole="button" accessibilityLabel="Close delivery code entry" onPress={closeVerification} />
          <KeyboardAvoidingView style={styles.verificationKeyboard} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
            <ScrollView contentContainerStyle={styles.verificationScrollContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <View style={[styles.verificationSheet, darkMode && styles.darkCard]}>
                <View style={styles.verificationHeader}>
                  <View style={styles.verificationHeaderCopy}>
                    <Text style={[styles.sectionTitle, darkMode && styles.darkText]}>Complete delivery</Text>
                    <Text style={[styles.body, darkMode && styles.darkMuted]}>{verificationOrder ? verificationOrder.publicId : 'Delivery order'}</Text>
                  </View>
                  <Pressable accessibilityRole="button" accessibilityLabel="Close delivery code entry" style={[styles.earningDetailsClose, darkMode && styles.earningDetailsCloseDark]} onPress={closeVerification}>
                    <Text style={[styles.earningDetailsCloseText, darkMode && styles.darkText]}>×</Text>
                  </Pressable>
                </View>
                <Text style={[styles.body, darkMode && styles.darkMuted]}>Ask the customer for their six-digit delivery code.</Text>
                <TextInput
                  accessibilityLabel="Customer delivery code"
                  autoComplete="one-time-code"
                  autoFocus
                  keyboardType="number-pad"
                  maxLength={6}
                  onChangeText={(value) => {
                    setVerificationCodeInput(value.replace(/\D/g, '').slice(0, 6));
                    setVerificationError('');
                  }}
                  placeholder="••••••"
                  placeholderTextColor={darkMode ? '#888' : undefined}
                  returnKeyType="done"
                  style={[styles.input, styles.verificationCodeInput, darkMode && styles.darkInput]}
                  textContentType="oneTimeCode"
                  value={verificationCodeInput}
                />
                {verificationError ? <Text style={styles.error} accessibilityRole="alert">{verificationError}</Text> : null}
                <Pressable
                  accessibilityRole="button"
                  disabled={resendingDeliveryCode || statusMutation.isPending || !verificationOrder}
                  style={[styles.secondary, (resendingDeliveryCode || statusMutation.isPending || !verificationOrder) && styles.disabled]}
                  onPress={() => verificationOrder && void resendCustomerDeliveryCode(verificationOrder)}
                >
                  <Text style={styles.secondaryText}>{resendingDeliveryCode ? 'Sending code…' : 'Resend code to customer'}</Text>
                </Pressable>
                <Primary
                  title="Verify code and complete"
                  busy={statusMutation.isPending}
                  disabled={verificationCodeInput.length !== 6 || !verificationOrder}
                  onPress={() => {
                    if (!verificationOrder) {
                      setVerificationError('This delivery could not be found. Refresh your assignments and try again.');
                      return;
                    }
                    if (!/^\d{6}$/.test(verificationCodeInput)) {
                      setVerificationError('Enter the six-digit customer delivery code.');
                      return;
                    }
                    statusMutation.mutate({ order: verificationOrder, status: 'DELIVERED', verificationCode: verificationCodeInput });
                  }}
                />
                <Pressable accessibilityRole="button" style={styles.secondary} onPress={closeVerification}>
                  <Text style={styles.secondaryText}>Cancel</Text>
                </Pressable>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </View>
      </Modal>
      <ScrollView key={[tab, selected?.id, tab === 'profile' && settingsPage, tab === 'home' && showOffers, registrationSetup && registrationStep].join('/')} contentContainerStyle={[styles.content, Platform.OS === 'android' && styles.androidContent, darkMode && styles.darkContent, { paddingBottom: 24 }]} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}>
        <SlowConnectionNotice />
        {networkConnected === false && !registrationSetup && <View style={styles.offlineNotice} accessibilityRole="alert">
          <Text style={styles.offlineNoticeTitle}>You’re offline</Text>
          <Text style={styles.offlineNoticeText}>Showing the latest information available. Reconnect to accept offers or update deliveries.</Text>
        </View>}
        {registrationSetup && tab !== 'profile' ? (
          <View style={styles.lockedFeature} accessibilityRole="alert">
            <View style={styles.lockedFeatureIcon}><MobileIcon name="lock" color={C.green} size={34} /></View>
            <Text style={styles.lockedFeatureTitle}>Feature locked</Text>
            <Text style={styles.body}>Complete your profile for verification.</Text>
            <Pressable style={styles.primary} onPress={() => setTab('profile')}><Text style={styles.primaryText}>Go to profile</Text></Pressable>
            <View style={styles.lockWatermark} accessibilityElementsHidden><MobileIcon name="lock" color="rgba(23, 100, 71, 0.055)" size={180} /></View>
          </View>
        ) : (
          <Animated.View style={[styles.pageSections, { opacity: screenOpacity, transform: [{ translateY: screenOffset }] }]}>
            {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
            {notice ? <Text style={styles.success} accessibilityLiveRegion="polite">{notice}</Text> : null}
            {!selected && <>
            {tab === 'home' && !showOffers && <View style={[styles.homeDashboard, darkMode && styles.homeDashboardDark]}>
              <View>
                <Text style={[styles.homeName, darkMode && styles.homeNameDark]}>{greeting},</Text>
                <Text style={[styles.homeGreeting, darkMode && styles.homeGreetingDark]}>Welcome back{profile?.name ? `, ${profile.name}` : ''}</Text>
              </View>
              <View style={[styles.availability, styles.homeAvailability, darkMode && styles.homeAvailabilityDark]}>
                <Image source={transparentMascot} style={styles.partnerMascot} resizeMode="contain" accessible={false} />
                <View style={styles.availabilityCopy}>
                  <Text style={[styles.availabilityTitle, darkMode && styles.darkText]}>{profile?.available ? 'You’re online' : 'You’re offline'}</Text>
                  <Text style={styles.body}>{profile?.available ? hasOngoingDelivery ? 'Complete your active delivery before going offline' : 'Available for delivery offers' : 'Allow notifications and location, then turn on device Location to go online'}</Text>
                </View>
                <Switch accessibilityLabel={profile?.available ? hasOngoingDelivery ? 'Complete active delivery before going offline' : 'Go offline' : 'Go online'} accessibilityState={{ checked: !!profile?.available, disabled: availabilityMutation.isPending || !profile?.active || (!!profile?.available && hasOngoingDelivery) }} value={!!profile?.available} disabled={availabilityMutation.isPending || !profile?.active || (!!profile?.available && hasOngoingDelivery)} onValueChange={(val) => availabilityMutation.mutate(val)} thumbColor="#fff" trackColor={{ false: '#a8c0c4', true: '#087d83' }} />
              </View>
              <Pressable accessibilityRole="button" onPress={() => setTab('earnings')} style={styles.monthRow}>
                <NavigationIcon name="earnings" color={darkMode ? '#64d8cf' : C.green} />
                <View style={styles.availabilityCopy}><Text style={styles.body}>This month</Text><Text style={styles.cardTitle}>Earnings</Text></View>
                <Text style={styles.cardTitle}>{earningsQuery.data ? money(earningsQuery.data.currency, earningsQuery.data.month) : '—'}</Text>
                <Text style={styles.secondaryText}>›</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: showHomeOverview }} onPress={() => setShowHomeOverview(value => !value)} style={styles.homeOverviewToggle}><Text style={[styles.sectionTitle, darkMode && styles.darkText]}>Today’s overview</Text><Text style={styles.link}>{showHomeOverview ? 'Hide ↑' : 'Show ↓'}</Text></Pressable>
              {showHomeOverview && <View style={[styles.statGrid, styles.homeStatGrid]}>
                {dashboardStats.map((item) => <View key={item.label} accessible accessibilityLabel={`${item.value}: ${item.label}`} style={[styles.stat, styles.homeStat, darkMode && styles.homeStatDark, item.highlight && (darkMode ? styles.statHighlightedDark : styles.statHighlighted), item.warning && (darkMode ? styles.statWarningDark : styles.statWarning)]}>
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[styles.homeStatValue, item.highlight && styles.statValueHighlighted, item.warning && styles.statValueWarning]}>{item.value}</Text>
                  <Text numberOfLines={1} style={[styles.statLabel, styles.homeStatLabel, darkMode && styles.darkMuted]}>{item.shortLabel}</Text>
                </View>)}
              </View>}
              {!primaryActiveOrder && <>
                <View style={styles.sectionHead}><Text style={[styles.sectionTitle, styles.homeSectionTitle, darkMode && styles.darkText]}>Delivery offers</Text><Pressable accessibilityRole="button" accessibilityLabel="View all delivery offers" onPress={() => setShowOffers(true)}><Text style={[styles.offerCount, styles.homeOfferCount, darkMode && styles.homeOfferCountDark]}>{availableOrders.length} available ›</Text></Pressable></View>
                {ordersQuery.isLoading && !orders.length ? <View style={styles.loadingInline}><ActivityIndicator color={C.green} /></View> : availableOrders.length ? availableOrders.slice(0, 2).map((order) => <OrderCard darkMode={darkMode} key={order.id} order={order} tracking={trackingOrderId === order.id} onMaps={openMaps} onStatus={updateStatus} onPickup={openHandover} onDecision={decideAssignment} onTrack={startTracking} onDetails={() => setSelectedOrderId(order.id)} hasActiveDelivery={!!activeDeliveryOrder && activeDeliveryOrder.id !== order.id} activeDeliveryPublicId={activeDeliveryOrder?.publicId} busy={statusMutation.isPending || assignmentMutation.isPending || arrivalMutation.isPending || pickupMutation.isPending || !profile?.available} />) : <OfferEmptyState darkMode={darkMode} online={!!profile?.available} onRetry={() => void ordersQuery.refetch()} />}
              </>}
              <View style={[styles.sectionHead, styles.homeActiveHeading]}><Text style={[styles.sectionTitle, styles.homeSectionTitle, darkMode && styles.darkText]}>Active delivery</Text><Pressable accessibilityRole="button" onPress={() => setTab('deliveries')}><Text style={[styles.link, styles.homeLink]}>See all ({activeOrders.length})</Text></Pressable></View>
              {ordersQuery.isLoading && !orders.length ? <View style={styles.empty}><ActivityIndicator color={C.green} /></View> : primaryActiveOrder ? <OrderCard darkMode={darkMode} order={primaryActiveOrder} tracking={trackingOrderId === primaryActiveOrder.id} onMaps={openMaps} onStatus={updateStatus} onPickup={openHandover} onDecision={decideAssignment} onTrack={startTracking} onDetails={() => setSelectedOrderId(primaryActiveOrder.id)} hasActiveDelivery={false} activeDeliveryPublicId={primaryActiveOrder.publicId} busy={statusMutation.isPending || assignmentMutation.isPending || arrivalMutation.isPending || pickupMutation.isPending} /> : <View style={[styles.homeEmptyDelivery, darkMode && styles.darkCard]}><View style={styles.homeEmptyIcon}><MobileIcon name="check" size={22} color={C.green} /></View><View style={styles.homeEmptyCopy}><Text style={[styles.cardTitle, darkMode && styles.darkText]}>No active delivery</Text><Text style={[styles.body, darkMode && styles.darkMuted]}>Your next assignment will appear here.</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Refresh deliveries" onPress={() => void ordersQuery.refetch()} style={styles.homeEmptyRefresh}><Text style={styles.refreshGlyph}>↻</Text></Pressable></View>}
              {!!recentHistoryOrders.length && <View style={styles.recentSection}>
                <View style={styles.sectionHead}><Text style={[styles.sectionTitle, darkMode && styles.darkText]}>Recent activity</Text><Pressable accessibilityRole="button" onPress={() => setTab('history')}><Text style={styles.link}>View history  ›</Text></Pressable></View>
                <RecentDeliveryRow order={recentHistoryOrders[0]} darkMode={darkMode} onPress={() => { setTab('history'); setSelectedOrderId(recentHistoryOrders[0].id); }} />
              </View>}
            </View>}
            {tab === 'home' && showOffers && <>
              <Pressable accessibilityRole="button" style={styles.backLink} onPress={() => setShowOffers(false)}><Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={styles.secondaryText}>‹  Home</Text></Pressable>
              <Text style={styles.title}>Delivery offers</Text>
              <View style={styles.tintPanel}><Text style={styles.cardTitle}>{profile?.available ? 'Available for offers' : 'You’re offline'}</Text></View>
              {ordersQuery.isLoading && !orders.length ? <View style={styles.loadingInline}><ActivityIndicator color={C.green} /></View> : availableOrders.length ? availableOrders.map((order) => <OrderCard darkMode={darkMode} key={order.id} order={order} tracking={trackingOrderId === order.id} onMaps={openMaps} onStatus={updateStatus} onPickup={openHandover} onDecision={decideAssignment} onTrack={startTracking} onDetails={() => setSelectedOrderId(order.id)} hasActiveDelivery={!!activeDeliveryOrder && activeDeliveryOrder.id !== order.id} activeDeliveryPublicId={activeDeliveryOrder?.publicId} busy={statusMutation.isPending || assignmentMutation.isPending || arrivalMutation.isPending || pickupMutation.isPending || !profile?.available} />) : <OfferEmptyState darkMode={darkMode} online={!!profile?.available} onRetry={() => void ordersQuery.refetch()} />}
            </>}
            {tab === 'deliveries' && <>
              <View style={styles.headingRow}>
                <View><Text style={[styles.title, styles.deliveryTitle, darkMode && styles.darkText]}>My deliveries</Text><Text style={[styles.deliverySubtitle, darkMode && styles.darkMuted]}>Your current delivery assignments</Text></View>
                <Pressable accessibilityRole="button" accessibilityLabel="Refresh deliveries" onPress={() => void ordersQuery.refetch()} style={[styles.refresh, styles.refreshAccessible]}><Text style={styles.refreshGlyph}>↻</Text></Pressable>
              </View>
              <View style={styles.deliverySegments}>
                {([['ALL', 'All'], ['READY', 'Ready'], ['IN_DELIVERY', 'In delivery']] as const).map(([value, title]) => (
                  <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: filter === value }}
                    style={[styles.deliverySegment, filter === value && styles.deliverySegmentOn]}
                    onPress={() => { setFilter(value); setDeliveryVisibleCount(listPageSize); }}>
                    <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[filter === value ? styles.filterTextActive : styles.secondaryText, styles.compactFilterLabel]}>{title}</Text>
                  </Pressable>
                ))}
              </View>
              {visibleAssignments.slice(0, deliveryVisibleCount).map(order => (
                <OrderCard key={order.id} order={order} darkMode={darkMode} tracking={trackingOrderId === order.id}
                  onMaps={openMaps} onStatus={updateStatus} onPickup={openHandover} onDecision={decideAssignment}
                  onTrack={startTracking} onDetails={() => setSelectedOrderId(order.id)}
                  hasActiveDelivery={!!activeDeliveryOrder && activeDeliveryOrder.id !== order.id}
                  activeDeliveryPublicId={activeDeliveryOrder?.publicId}
                  busy={statusMutation.isPending || assignmentMutation.isPending || arrivalMutation.isPending || pickupMutation.isPending} />
              ))}
              {visibleAssignments.length > deliveryVisibleCount && <Pressable accessibilityRole="button" style={styles.showMore} onPress={() => setDeliveryVisibleCount(count => count + listPageSize)}><Text style={styles.link}>Show more deliveries</Text></Pressable>}
              {ordersQuery.isLoading && !visibleAssignments.length && <ActivityIndicator color={C.green} />}
              {!ordersQuery.isLoading && !visibleAssignments.length && <DeliveryEmptyState darkMode={darkMode} title={filter === 'ALL' ? 'No active deliveries' : 'No deliveries in this stage'} onBrowse={() => { setShowOffers(true); setTab('home'); }} />}
              {!ordersQuery.isLoading && !visibleAssignments.length && filter === 'ALL' && !!recentHistoryOrders.length && <View style={styles.recentSection}>
                <View style={styles.sectionHead}><Text style={[styles.sectionTitle, darkMode && styles.darkText]}>Recent deliveries</Text><Pressable accessibilityRole="button" onPress={() => setTab('history')}><Text style={styles.link}>See all  ›</Text></Pressable></View>
                {recentHistoryOrders.map((order) => <RecentDeliveryRow key={order.id} order={order} darkMode={darkMode} onPress={() => { setTab('history'); setSelectedOrderId(order.id); }} />)}
              </View>}
            </>}
            {tab === 'history' && <>
              <View style={[styles.historyHeading, styles.historyHero, darkMode && styles.historyHeroDark]}>
                <Text style={[styles.title, styles.historyTitle, darkMode && styles.darkText]}>Delivery History</Text>
                <Text style={[styles.historySubtitle, darkMode && styles.darkMuted]}>Review your completed and attempted deliveries.</Text>
              </View>
              <View style={[styles.filterRow, styles.historyFilterRow]}>
                {([
                  { scope: 'ALL', label: `All (${historyOrders.length})` },
                  { scope: 'COMPLETED', label: 'Completed' },
                  { scope: 'THIS_WEEK', label: 'This Week' },
                ] as const).map((item) => <Pressable key={item.scope} accessibilityRole="button" accessibilityState={{ selected: historyScope === item.scope }} style={[historyScope === item.scope ? styles.filterActive : styles.filter, styles.historyFilter]} onPress={() => { setHistoryScope(item.scope); setHistoryVisibleCount(listPageSize); }}>
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[historyScope === item.scope ? styles.filterTextActive : styles.filterText, styles.compactFilterLabel]}>{item.label}</Text>
                </Pressable>)}
              </View>
              <View style={[styles.historySearchCard, darkMode && styles.historySearchCardDark]}><Text style={[styles.historySearchMark, darkMode && styles.historySearchMarkDark]}>⌕</Text><TextInput value={historyQuery} onChangeText={(value) => { setHistoryQuery(value); setHistoryVisibleCount(listPageSize); }} placeholder="Search delivery ID" placeholderTextColor={darkMode ? '#a8c0c4' : undefined} style={[styles.input, styles.historySearchInput, styles.historySearchInputFramed, darkMode && styles.darkInput]} accessibilityLabel="Search by delivery ID" /></View>
              {currentFilterOrders.length ? currentFilterOrders.slice(0, historyVisibleCount).map((order) => {
              const assignments = order.deliveryAssignments || [];
              const hasLiveAssignment = assignments.some((assignment) => assignment.active !== false && ['ASSIGNED', 'ACCEPTED', 'ARRIVED_AT_PHARMACY', 'PICKED_UP'].includes(assignment.status));
              const ignored = !hasLiveAssignment && assignments.some((assignment) => assignment.status === 'REJECTED');
              const earningRecord = earningsQuery.data?.records.find((record) => record.orderId === order.id || record.orderReference === order.publicId);
              return <OrderCard darkMode={darkMode} key={order.id} order={order} tracking={trackingOrderId === order.id} onMaps={openMaps} onStatus={updateStatus} onPickup={openHandover} onDecision={decideAssignment} onTrack={startTracking} onDetails={() => setSelectedOrderId(order.id)} hasActiveDelivery={!!activeDeliveryOrder && activeDeliveryOrder.id !== order.id} activeDeliveryPublicId={activeDeliveryOrder?.publicId} busy={statusMutation.isPending} history ignored={ignored} earningRecord={earningRecord} />;
              }) : <Empty title="No deliveries match these filters" onRetry={() => void ordersQuery.refetch()} />}
              {currentFilterOrders.length > historyVisibleCount && <Pressable accessibilityRole="button" style={styles.showMore} onPress={() => setHistoryVisibleCount((count) => count + listPageSize)}><Text style={styles.link}>Show more history</Text></Pressable>}
            </>}
            {tab === 'earnings' && <>
              <View style={styles.headingRow}>
                <View style={styles.earningsHeading}>
                  <Text style={[styles.title, styles.earningsTitle, darkMode && styles.darkText]}>Earnings & payouts</Text>
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel="Refresh earnings" disabled={earningsQuery.isFetching} onPress={() => void earningsQuery.refetch()} style={styles.refresh}>
                  {earningsQuery.isFetching ? <ActivityIndicator color={C.green} size="small" /> : <Text style={styles.refreshGlyph}>↻</Text>}
                </Pressable>
              </View>
              {earningsQuery.data?.ledgerConfigured && <View style={styles.earningsSummaryCard}>
                <View style={styles.earningsSummaryTop}>
                  <Text style={styles.earningsSummaryLabel}>Total settled</Text>
                  <Text style={styles.earningsSummaryBadge}>{earningsQuery.data.payoutsConfigured ? 'Payouts enabled' : 'Ledger active'}</Text>
                </View>
                <Text style={styles.earningsSummaryAmount}>{money(earningsQuery.data.currency, earningsQuery.data.totalSettled)}</Text>
                <View style={styles.earningsSummaryDivider} />
                <View style={styles.earningsSummaryMetrics}>
                  <View style={styles.earningsSummaryMetric}><Text style={styles.earningsSummaryMetricLabel}>Pending</Text><Text style={styles.earningsSummaryMetricValue}>{money(earningsQuery.data.currency, earningsQuery.data.pendingSettlement)}</Text></View>
                  <View style={styles.earningsSummaryMetric}><Text style={styles.earningsSummaryMetricLabel}>Processing</Text><Text style={styles.earningsSummaryMetricValue}>{money(earningsQuery.data.currency, earningsQuery.data.inProcessing)}</Text></View>
                  <View style={styles.earningsSummaryMetric}><Text style={styles.earningsSummaryMetricLabel}>This month</Text><Text style={[styles.earningsSummaryMetricValue, styles.earningsSummaryMonth]}>{money(earningsQuery.data.currency, earningsQuery.data.month)}</Text></View>
                </View>
              </View>}
              {earningsQuery.data?.ledgerConfigured && <View style={[styles.card, styles.earningsChartCard, darkMode && styles.darkCard]}>
                <View style={styles.earningsChartHeader}>
                  <View><Text style={[styles.sectionTitle, darkMode && styles.darkText]}>Credit activity</Text><Text style={[styles.earningsChartCaption, darkMode && styles.darkMuted]}>{peakEarningDay.amount > 0 ? `${peakEarningDay.date.toLocaleDateString(undefined, { weekday: 'short' })} peak · ${money(earningsQuery.data.currency, peakEarningDay.amount)} credited` : 'No credits in this period'}</Text></View>
                  <View style={styles.filterRow}>
                    {([7, 30] as const).map((days) => <Pressable key={days} style={earningsChartDays === days ? styles.filterActive : styles.filter} onPress={() => setEarningsChartDays(days)}><Text style={earningsChartDays === days ? styles.filterTextActive : styles.filterText}>{days} days</Text></Pressable>)}
                  </View>
                </View>
                {peakEarningDay.amount > 0 ? <ScrollView horizontal scrollEnabled={earningsChartDays === 30} showsHorizontalScrollIndicator={earningsChartDays === 30} contentContainerStyle={[styles.chartStrip, earningsChartDays === 7 && styles.weekStrip]}>
                  {earningsChart.map(({ date, amount }) => {
                    const maxAmount = Math.max(1, ...earningsChart.map((entry) => entry.amount));
                    const chartLabel = earningsChartDays === 7
                      ? date.toLocaleDateString(undefined, { weekday: 'short' })
                      : String(date.getDate());
                    return <View key={date.toISOString()} style={[styles.chartDay, earningsChartDays === 7 && styles.weekDay]}>
                      <Text style={[styles.muted, darkMode && styles.darkMuted]} numberOfLines={1}>{amount ? money(earningsQuery.data.currency, amount) : '—'}</Text>
                      <View style={{ width: 20, height: 60, justifyContent: 'flex-end', borderRadius: 5, backgroundColor: C.soft, overflow: 'hidden' }}>
                        <View style={{ height: Math.max(0, amount / maxAmount * 56), borderRadius: 5, backgroundColor: C.green }} />
                      </View>
                      <Text style={[styles.muted, darkMode && styles.darkMuted]}>{chartLabel}</Text>
                    </View>;
                  })}
                </ScrollView> : <View style={[styles.chartEmpty, darkMode && styles.darkCard]}>
                  <Text style={[styles.chartEmptyTitle, darkMode && styles.darkText]}>No credits in the last {earningsChartDays} days</Text>
                  <Text style={[styles.body, darkMode && styles.darkMuted]}>New delivery credits for this period will appear here when recorded.</Text>
                </View>}
              </View>}
              {earningsQuery.isLoading ? (
                <View style={[styles.earningsUnavailable, darkMode && styles.darkCard]}>
                  <ActivityIndicator color={C.green} />
                </View>
              ) : earningsQuery.isError && !earningsQuery.data ? (
                <View style={[styles.earningsUnavailable, darkMode && styles.darkCard]}>
                  <Text style={styles.earningsEmptyIcon}>!</Text>
                  <Text style={styles.cardTitle}>Earnings couldn’t be loaded</Text>
                  <Text style={styles.body}>{earningsQuery.error instanceof Error ? earningsQuery.error.message : 'Check your connection and try again.'}</Text>
                  <Pressable style={styles.secondary} onPress={() => void earningsQuery.refetch()}><Text style={styles.secondaryText}>Try again</Text></Pressable>
                </View>
              ) : earningsQuery.data?.ledgerConfigured ? (
                <>
                  {earningsRecords.length ? (
                    <>
                      <View style={[styles.payoutHistoryList, { marginTop: 8 }]}>
                        <Text style={styles.sectionTitle}>Delivery credits</Text>
                        {earningsRecords.slice(0, earningVisibleCount).map((record) => (
                          <Pressable
                            key={record.id}
                            accessibilityRole="button"
                            accessibilityLabel={`${label(record.status)} ${record.currency} ${numericAmount(record.amount)?.toFixed(2) ?? '—'}, order ${record.orderReference}`}
                            style={[styles.payoutHistoryRow, darkMode && styles.payoutHistoryRowDark]}
                            onPress={() => setEarningDetails(record)}
                          >
                            <View style={[styles.payoutHistoryIcon, darkMode && styles.payoutHistoryIconDark]}><Text style={[styles.payoutHistoryIconText, darkMode && styles.payoutHistoryAmountDark]}>↓</Text></View>
                            <View style={styles.payoutHistoryCopy}>
                              <Text style={[styles.payoutHistoryTitle, darkMode && styles.darkText]}>{record.orderReference}</Text>
                              <Text style={[styles.payoutHistoryReference, darkMode && styles.darkMuted]} numberOfLines={1}>{record.payoutReference ? `Payout · ${record.payoutReference}` : 'Delivery credit'} · {new Date(record.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</Text>
                            </View>
                            <View style={styles.payoutHistoryAmountWrap}>
                              <Text style={[styles.payoutHistoryAmount, darkMode && styles.payoutHistoryAmountDark]}>{money(record.currency, record.amount)}</Text>
                              <Text style={[styles.payoutHistoryStatus, darkMode && styles.darkMuted]}>{label(record.status)}</Text>
                            </View>
                          </Pressable>
                        ))}
                      </View>
                      {earningsRecords.length > earningVisibleCount && <Pressable accessibilityRole="button" style={styles.showMore} onPress={() => setEarningVisibleCount((count) => count + listPageSize)}><Text style={styles.link}>Show more earnings</Text></Pressable>}
                    </>
                  ) : (
                    <Empty title="No delivery credits yet" onRetry={() => void earningsQuery.refetch()} />
                  )}

                  {earningsQuery.data.payouts?.length ? (
                    <View style={styles.payoutHistoryList}>
                      <Text style={styles.sectionTitle}>Confirmed payouts</Text>
                      {earningsQuery.data.payouts.slice(0, payoutVisibleCount).map((payout) => (
                        <Pressable
                          key={payout.id}
                          accessibilityRole="button"
                          accessibilityLabel={`${label(payout.status)} ${payout.currency} ${numericAmount(payout.amount)?.toFixed(2) ?? '—'}, reference ${payout.payoutReference}`}
                          style={[styles.payoutHistoryRow, darkMode && styles.payoutHistoryRowDark]}
                          onPress={() => Alert.alert('Payout details', [
                            `Reference: ${payout.payoutReference}`,
                            `Amount: ${payout.currency} ${numericAmount(payout.amount)?.toFixed(2) ?? '—'}`,
                            `Status: ${label(payout.status)}`,
                            `Settlement reference: ${payout.settlementReference || '—'}`,
                            `Created: ${dateTime(payout.createdAt)}`,
                            `Paid: ${payout.paidAt ? dateTime(payout.paidAt) : 'Not paid'}`,
                          ].join('\n'), [
                            { text: 'Dispute payout', onPress: () => { setDisputeTarget({ payoutId: payout.id, reference: payout.payoutReference }); setDisputeDescription(''); } },
                            { text: 'Close', style: 'cancel' },
                          ])}
                        >
                          <View style={[styles.payoutHistoryIcon, darkMode && styles.payoutHistoryIconDark]}><Text style={[styles.payoutHistoryIconText, darkMode && styles.payoutHistoryAmountDark]}>↓</Text></View>
                          <View style={styles.payoutHistoryCopy}>
                            <Text style={[styles.payoutHistoryTitle, darkMode && styles.darkText]}>{payout.status === 'SETTLED' ? 'Payout received' : 'Payout'}</Text>
                            <Text style={[styles.payoutHistoryReference, darkMode && styles.darkMuted]} numberOfLines={1}>{payout.payoutReference}</Text>
                            <Text style={[styles.payoutHistoryDate, darkMode && styles.darkMuted]}>{new Date(payout.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</Text>
                          </View>
                          <View style={styles.payoutHistoryAmountWrap}>
                            <Text style={[styles.payoutHistoryAmount, darkMode && styles.payoutHistoryAmountDark]}>{money(payout.currency, payout.amount)}</Text>
                            <Text style={[styles.payoutHistoryStatus, darkMode && styles.darkMuted]}>{label(payout.status)}</Text>
                          </View>
                        </Pressable>
                      ))}
                      {earningsQuery.data.payouts.length > payoutVisibleCount && <Pressable accessibilityRole="button" style={styles.showMore} onPress={() => setPayoutVisibleCount((count) => count + listPageSize)}><Text style={styles.link}>Show more payouts</Text></Pressable>}
                    </View>
                  ) : earningsQuery.data.payoutsConfigured ? (
                    <View style={styles.monthRow}><NavigationIcon name="earnings" color={darkMode ? '#64d8cf' : C.green} /><View><Text style={styles.cardTitle}>Confirmed payouts</Text><Text style={styles.body}>No payouts yet</Text></View></View>
                  ) : null}

                  {earningsQuery.data.disputes?.length ? (
                    <View style={{ gap: 8, marginTop: 8 }}>
                      <Text style={styles.sectionTitle}>Disputes & resolutions</Text>
                      {earningsQuery.data.disputes.slice(0, disputeVisibleCount).map((dispute) => (
                        <View key={dispute.id} style={[styles.card, darkMode && styles.darkCard]}>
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
                      {earningsQuery.data.disputes.length > disputeVisibleCount && <Pressable accessibilityRole="button" style={styles.showMore} onPress={() => setDisputeVisibleCount((count) => count + listPageSize)}><Text style={styles.link}>Show more disputes</Text></Pressable>}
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
                        ['Missing bonus', 'MISSING_BONUS'],
                        ['Incorrect distance', 'INCORRECT_DISTANCE'],
                        ['Delayed settlement', 'DELAYED_SETTLEMENT'],
                      ].map(([lbl, val]) => (
                        <Pressable
                          key={val}
                          style={disputeReason === val ? styles.filterActive : styles.filter}
                          onPress={() => setDisputeReason(val as 'INCORRECT_AMOUNT' | 'MISSING_BONUS' | 'INCORRECT_DISTANCE' | 'DELAYED_SETTLEMENT')}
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
                    <Text style={styles.cardTitle}>Earnings tracking isn’t enabled yet</Text>
                    <Pressable style={styles.secondary} onPress={() => { setSupportReturnTab('earnings'); setSupportCategory('EARNINGS_DISCREPANCY'); setTab('support'); }}><Text style={styles.secondaryText}>Ask about earnings</Text></Pressable>
                  </View>
                </View>
              )}
            </>}
            {tab === 'support' && <>
              <Pressable accessibilityRole="button" style={styles.backLink} onPress={() => setTab(supportReturnTab)}><Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={styles.secondaryText}>‹  {({ home: 'Home', deliveries: 'Deliveries', history: 'History', earnings: 'Earnings', support: 'Profile', notifications: 'Notifications', profile: 'Profile' } as const)[supportReturnTab]}</Text></Pressable>
              <Text style={styles.title}>{supportOrderId ? 'Help with this delivery' : 'Help & support'}</Text>
              {supportOrderId ? <View style={[styles.supportContext, darkMode && styles.darkCard]}>
                <View style={styles.supportContextIcon}><Text style={styles.supportContextIconText}>?</Text></View>
                <View style={{ flex: 1 }}><Text style={[styles.cardTitle, darkMode && styles.darkText]}>{assignedOrders.find((order) => order.id === supportOrderId)?.publicId || 'Related delivery'}</Text><Text style={[styles.body, darkMode && styles.darkMuted]}>Your request will be linked to this delivery.</Text></View>
              </View> : <View style={styles.tintPanel}><Text style={styles.cardTitle}>Need a hand?</Text><Text style={styles.body}>Get help with a delivery, your account, or a payment.</Text></View>}
              <View style={[styles.supportForm, darkMode && styles.darkCard]}>
                <Text style={styles.sectionTitle}>Create support request</Text>
                {supportOrderId && <View style={styles.supportShortcuts}>
                  {([['Delivery issue', 'DELIVERY_PROBLEM'], ['Package issue', 'PACKAGE_DAMAGED_OR_MISSING'], ['Earnings', 'EARNINGS_DISCREPANCY']] as const).map(([title, category]) => <Pressable key={category} accessibilityRole="button" style={[styles.supportShortcut, supportCategory === category && styles.supportShortcutActive, darkMode && styles.supportShortcutDark]} onPress={() => setSupportCategory(category)}><Text style={[styles.supportShortcutText, supportCategory === category && styles.supportShortcutTextActive]}>{title}</Text></Pressable>)}
                </View>}
                <Text style={styles.fieldLabel}>Category</Text>
                <Pressable accessibilityRole="button" accessibilityLabel={`Issue type: ${supportCategories.find((item) => item.value === supportCategory)?.label || 'Other'}`} style={styles.supportSelect} onPress={() => Alert.alert('Issue type', 'Choose the type of support you need.', [
                  ...supportCategories.map((item) => ({ text: item.label, onPress: () => setSupportCategory(item.value) })),
                  { text: 'Cancel', style: 'cancel' as const },
                ])}>
                  <Text style={styles.supportSelectText}>{supportCategories.find((item) => item.value === supportCategory)?.label || 'Choose an issue type'}</Text>
                  <Text style={styles.supportSelectArrow}>⌄</Text>
                </Pressable>
                <Text style={styles.fieldLabel}>Related delivery</Text>
                <Pressable accessibilityRole="button" accessibilityState={{ expanded: supportOrderPickerOpen }} style={styles.supportSelect} onPress={() => setSupportOrderPickerOpen((open) => !open)}>
                  <Text style={styles.supportSelectText}>{supportOrderId ? assignedOrders.find((order) => order.id === supportOrderId)?.publicId || supportOrderId : 'No related delivery'}</Text>
                  <Text style={styles.supportSelectArrow}>{supportOrderPickerOpen ? '⌃' : '⌄'}</Text>
                </Pressable>
                {supportOrderPickerOpen && <ScrollView nestedScrollEnabled style={{ maxHeight: 180, borderWidth: 1, borderColor: C.border, borderRadius: 8 }}>
                  <Pressable accessibilityRole="button" style={styles.supportOrderOption} onPress={() => { setSupportOrderId(''); setSupportOrderPickerOpen(false); }}>
                    <Text style={styles.supportSelectText}>No related delivery</Text>
                  </Pressable>
                  {assignedOrders.map((order) => <Pressable key={order.id} accessibilityRole="button" style={styles.supportOrderOption} onPress={() => { setSupportOrderId(order.id); setSupportOrderPickerOpen(false); }}>
                    <Text style={styles.supportSelectText}>{order.publicId}</Text>
                    <Text style={styles.muted}>{label(order.status)}</Text>
                  </Pressable>)}
                </ScrollView>}
                <Text style={styles.fieldLabel}>Details</Text>
                <TextInput value={supportMessage} onChangeText={setSupportMessage} placeholder="Tell us what happened" placeholderTextColor={darkMode ? '#888' : undefined} multiline maxLength={2000} style={[styles.input, styles.supportDetails, darkMode && styles.darkInput]} accessibilityLabel="Support request details" />
                <Text style={styles.fieldLabel}>Attachments · PDF, JPG, or PNG · up to 5 MB each</Text>
                <Pressable accessibilityRole="button" style={styles.secondary} disabled={supportAttachments.length >= 3} onPress={() => void chooseSupportAttachments()}>
                  <Text style={styles.secondaryText}>Add attachments ({supportAttachments.length}/3)</Text>
                </Pressable>
                {supportAttachments.map((attachment, index) => <View key={`${attachment.uri}-${index}`} style={styles.supportAttachment}>
                  <Text style={styles.body} numberOfLines={1}>{attachment.name} · {(attachment.size / (1024 * 1024)).toFixed(1)} MB</Text>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${attachment.name}`} onPress={() => setSupportAttachments((current) => current.filter((_, itemIndex) => itemIndex !== index))}><Text style={styles.link}>Remove</Text></Pressable>
                </View>)}
                <Primary title="Submit support request" busy={supportMutation.isPending} disabled={supportMessage.trim().length < 5} onPress={() => {
                  if (supportMessage.trim().length < 5) {
                    setError('Add at least five characters describing the issue.');
                    return;
                  }
                  supportMutation.mutate();
                }} />
              </View>
              <Text style={styles.sectionTitle}>Your requests · {supportQuery.data?.length || 0}</Text>
              {supportQuery.isError && !supportQuery.data ? <View style={[styles.empty, darkMode && styles.darkCard]}>
                <Text style={styles.cardTitle}>Support requests couldn’t be loaded</Text>
                <Text style={styles.body}>{supportQuery.error instanceof Error ? supportQuery.error.message : 'Check your connection and try again.'}</Text>
                <Pressable style={styles.secondary} onPress={() => void supportQuery.refetch()}><Text style={styles.secondaryText}>Try again</Text></Pressable>
              </View> : supportQuery.isLoading ? <View style={styles.empty}><ActivityIndicator color={C.green} /></View> : supportQuery.data?.length ? <>
                <TextInput value={supportSearch} onChangeText={(value) => { setSupportSearch(value); setSupportPage(1); }} placeholder="Search topic, message, ID, or delivery" placeholderTextColor={darkMode ? '#888' : undefined} style={[styles.input, darkMode && styles.darkInput]} accessibilityLabel="Search support requests" />
                <View style={styles.filterRow}>{([
                  ['ALL', 'All'],
                  ['OPEN', 'Open'],
                  ['IN_PROGRESS', 'In progress'],
                  ['RESOLVED', 'Resolved'],
                ] as const).map(([statusFilter, statusLabel]) => <Pressable key={statusFilter} style={supportStatusFilter === statusFilter ? styles.filterActive : styles.filter} onPress={() => { setSupportStatusFilter(statusFilter); setSupportPage(1); }}><Text style={supportStatusFilter === statusFilter ? styles.filterTextActive : styles.filterText}>{statusLabel}</Text></Pressable>)}</View>
                {filteredSupportTickets.length > 0 && <Text style={styles.muted}>Showing {(currentSupportPage - 1) * 4 + 1}–{Math.min(currentSupportPage * 4, filteredSupportTickets.length)} of {filteredSupportTickets.length}</Text>}
                {visibleSupportTickets.length ? visibleSupportTickets.map((ticket) =>                 <View key={ticket.id} style={[styles.supportTicket, darkMode && styles.darkCard]}>
                <View style={styles.supportTicketHeader}>
                  <Pressable accessibilityRole="button" accessibilityState={{ expanded: expandedSupportTicketId === ticket.id }} style={{ flex: 1 }} onPress={() => setExpandedSupportTicketId((current) => current === ticket.id ? '' : ticket.id)}>
                    <Text style={styles.cardTitle}>{label(ticket.category)}</Text>
                    <Text style={styles.muted}>#{ticket.id.slice(0, 8).toUpperCase()} · {dateTime(ticket.createdAt)}</Text>
                  </Pressable>
                  <Text style={[styles.supportStatus, ticket.status !== 'OPEN' && styles.supportStatusResolved]}>{label(ticket.status)}</Text>
                </View>
                <Text style={styles.body}>{text(ticket.message, 'No details provided.')}</Text>
                <View style={styles.supportTicketHeader}>
                  <Text style={styles.muted}>{ticket.resourceId ? `Delivery · ${orders.find((order) => order.id === ticket.resourceId)?.publicId || ticket.resourceId}` : 'No delivery linked'}</Text>
                  <Pressable accessibilityRole="button" onPress={() => setExpandedSupportTicketId((current) => current === ticket.id ? '' : ticket.id)}><Text style={styles.link}>{expandedSupportTicketId === ticket.id ? 'Hide details' : 'View details'}</Text></Pressable>
                </View>
                {expandedSupportTicketId === ticket.id && <>
                  {ticket.response ? <View style={styles.supportResponse}><Text style={styles.supportResponseLabel}>Support response</Text><Text style={styles.body}>{ticket.response}</Text></View> : null}
                  <Text style={styles.muted}>Request ID · {ticket.id}</Text>
                  {!!ticket.attachments?.length && <View style={{ gap: 6 }}>
                    <Text style={styles.fieldLabel}>Attachments</Text>
                    {ticket.attachments.map((attachment) => <Pressable key={attachment.id} accessibilityRole="button" style={styles.secondary} onPress={() => void downloadSupportAttachment(ticket, attachment)}>
                      <Text style={styles.secondaryText}>{attachment.fileName} · {(attachment.size / (1024 * 1024)).toFixed(1)} MB</Text>
                    </Pressable>)}
                  </View>}
                </>}
              </View>) : <View style={styles.empty}>
                  <Text style={styles.body}>{supportSearch ? `No requests match “${supportSearch}”.` : `No ${supportStatusFilter === 'IN_PROGRESS' ? 'in progress' : supportStatusFilter.toLowerCase()} requests found.`}</Text>
                  <Pressable style={styles.secondary} onPress={() => { setSupportSearch(''); setSupportStatusFilter('ALL'); setSupportPage(1); }}><Text style={styles.secondaryText}>Clear filters</Text></Pressable>
                </View>}
                {supportPageCount > 1 && <View style={styles.buttonRow}>
                  <Pressable disabled={currentSupportPage === 1} style={[styles.secondary, currentSupportPage === 1 && styles.disabled]} onPress={() => setSupportPage((page) => Math.max(1, page - 1))}><Text style={styles.secondaryText}>Previous</Text></Pressable>
                  <Pressable disabled={currentSupportPage === supportPageCount} style={[styles.secondary, currentSupportPage === supportPageCount && styles.disabled]} onPress={() => setSupportPage((page) => Math.min(supportPageCount, page + 1))}><Text style={styles.secondaryText}>Next</Text></Pressable>
                </View>}
              </> : <Empty title="No support requests yet" onRetry={() => void supportQuery.refetch()} />}
            </>}
            {tab === 'notifications' && <>
              <Text style={[styles.title, darkMode && styles.darkText]}>Notifications</Text>
              <View style={styles.notificationPageHeading}>
                <Text style={styles.subtitle}>{unreadCount} unread</Text>
                <View style={styles.notificationPageActions}>
                  {!!notificationsQuery.data?.data.length && <Pressable
                    accessibilityRole="button"
                    disabled={clearAllNotificationsMutation.isPending}
                    style={[styles.notificationClear, clearAllNotificationsMutation.isPending && styles.disabled]}
                    onPress={() => clearAllNotificationsMutation.mutate()}
                  >
                    <Text style={styles.link}>{clearAllNotificationsMutation.isPending ? 'Clearing…' : 'Clear all notifications'}</Text>
                  </Pressable>}
                  <Pressable accessibilityRole="button" accessibilityLabel="Refresh notifications" disabled={notificationsQuery.isFetching} onPress={() => void notificationsQuery.refetch()} style={styles.refresh}>
                    {notificationsQuery.isFetching ? <ActivityIndicator color={C.green} size="small" /> : <Text style={styles.refreshGlyph}>↻</Text>}
                  </Pressable>
                </View>
              </View>
              <View style={styles.deliverySegments}>
                {(['All', 'Unread', 'Read'] as const).map(scope => <Pressable key={scope} accessibilityRole="button" accessibilityState={{ selected: scope === notificationScope }}
                  style={[styles.deliverySegment, scope === notificationScope && styles.deliverySegmentOn]} onPress={() => { setNotificationScope(scope); setNotificationVisibleCount(listPageSize); }}>
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[scope === notificationScope ? styles.filterTextActive : styles.secondaryText, styles.compactFilterLabel]}>{scope}</Text>
                </Pressable>)}
              </View>
              {notificationsQuery.isError && !notificationsQuery.data ? (
                <View style={styles.empty}>
                  <Text style={styles.cardTitle}>Notifications couldn’t be loaded</Text>
                  <Text style={styles.body}>{notificationsQuery.error instanceof Error ? notificationsQuery.error.message : 'Check your connection and try again.'}</Text>
                  <Pressable accessibilityRole="button" style={styles.secondary} onPress={() => void notificationsQuery.refetch()}><Text style={styles.secondaryText}>Try again</Text></Pressable>
                </View>
              ) : notificationsQuery.isLoading ? (
                <View style={[styles.empty, darkMode && styles.darkCard]}><ActivityIndicator color={C.green} /></View>
              ) : inbox.length ? inbox.slice(0, notificationVisibleCount).map((item, index) => <React.Fragment key={item.id}>
                {(!index || inboxGroup(inbox[index - 1]) !== inboxGroup(item)) && <Text style={styles.sectionTitle}>{inboxGroup(item)}</Text>}
                <View style={[styles.card, darkMode && styles.darkCard, !item.readAt && styles.notificationUnread]}>
                <View style={styles.notificationCardHeader}>
                  <Text style={styles.eyebrow}>{dateTime(item.createdAt)}</Text>
                  <Text style={[styles.notificationReadState, !item.readAt && styles.notificationUnreadState]}>{item.readAt ? 'Read' : 'Unread'}</Text>
                </View>
                <Pressable accessibilityRole="button" onPress={() => void markDeliveryNotificationRead(item)}>
                  <Text style={styles.cardTitle}>{item.title}</Text>
                  <Text style={styles.body}>{item.message}</Text>
                </Pressable>
                {item.resourceType === 'Order' && item.resourceId && <Pressable accessibilityRole="button" style={styles.secondary} onPress={() => {
                  setTab('deliveries');
                  setSelectedOrderId(item.resourceId!);
                  void markDeliveryNotificationRead(item);
                  void ordersQuery.refetch();
                }}><Text style={styles.secondaryText}>View delivery</Text></Pressable>}
                <Pressable accessibilityRole="button" accessibilityLabel={`Clear notification: ${item.title}`} disabled={clearNotificationMutation.isPending} style={styles.secondary} onPress={() => clearNotificationMutation.mutate(item.id)}><Text style={styles.secondaryText}>Clear notification</Text></Pressable>
              </View></React.Fragment>) : <Empty title={notificationScope === 'All' ? 'You’re all caught up' : `No ${notificationScope.toLowerCase()} notifications`} onRetry={() => void notificationsQuery.refetch()} />}
              {inbox.length > notificationVisibleCount && <Pressable accessibilityRole="button" style={styles.showMore} onPress={() => setNotificationVisibleCount((count) => count + listPageSize)}><Text style={styles.link}>Show more notifications</Text></Pressable>}
            </>}
            {tab === 'profile' && registrationSetup && (registrationSubmitted || profile?.registrationRequired === false) && <>
              <Text style={styles.title}>{profile?.registrationStatus === 'APPROVED' ? 'Application approved' : profile?.registrationStatus === 'REJECTED' ? 'Application declined' : 'Application submitted'}</Text>
              <View style={[styles.card, darkMode && styles.darkCard]}>
                <Image source={transparentMascot} style={styles.partnerMascot} resizeMode="contain" accessible={false} />
                <Text style={styles.cardTitle}>{profile?.registrationStatus === 'APPROVED' ? 'You can start delivering' : profile?.registrationStatus === 'REJECTED' ? 'Your application was declined' : 'Awaiting admin review'}</Text>
                <Text style={styles.body}>{profile?.registrationStatus === 'APPROVED'
                  ? 'Sign in again to access delivery offers and availability.'
                  : profile?.registrationStatus === 'REJECTED'
                    ? 'Contact ZIVIPLUS support for help with your application.'
                    : 'Your application and documents have been received. Your delivery features will unlock after approval. You do not need to submit again.'}</Text>
                {profileQuery.isError && <Text style={styles.error} accessibilityRole="alert">Your application is saved, but we could not refresh its review status. Check your connection and try again.</Text>}
                <Pressable accessibilityRole="button" style={styles.secondary} disabled={profileQuery.isFetching} onPress={() => void profileQuery.refetch()}>
                  <Text style={styles.secondaryText}>{profileQuery.isFetching ? 'Checking status…' : 'Refresh application status'}</Text>
                </Pressable>
                <Pressable accessibilityRole="button" style={styles.secondary} onPress={() => void signOut()}>
                  <Text style={styles.secondaryText}>{profile?.registrationStatus === 'APPROVED' ? 'Sign in to continue' : 'Sign out'}</Text>
                </Pressable>
              </View>
            </>}
            {tab === 'profile' && registrationSetup && !registrationSubmitted && profile?.registrationRequired !== false && <>
              {registrationSetupForm}
            </>}
            {tab === 'profile' && !registrationSetup && !profile && <View style={styles.empty}>
              {profileQuery.isLoading ? <ActivityIndicator color={C.green} /> : <Text style={styles.cardTitle}>Profile unavailable</Text>}
              <Text style={styles.body}>{profileQuery.isLoading ? 'Loading your account details…' : 'We could not load your account details. Try again.'}</Text>
              {!profileQuery.isLoading ? <Pressable accessibilityRole="button" style={styles.secondary} onPress={() => void profileQuery.refetch()}><Text style={styles.secondaryText}>Retry</Text></Pressable> : null}
            </View>}
            {tab === 'profile' && !registrationSetup && profile && <>
              <Pressable accessibilityRole="button" style={styles.backLink} onPress={() => settingsPage === 'overview' ? setTab('home') : setSettingsPage('overview')}>
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={styles.secondaryText}>‹  {settingsPage === 'overview' ? 'Home' : 'Profile'}</Text>
              </Pressable>
              <Text style={styles.title}>{{ overview: 'Profile', personal: 'Personal information', vehicle: 'Vehicle & location', appearance: 'Appearance' }[settingsPage]}</Text>
              {settingsPage === 'appearance' && <AppearancePanel mode={themeMode} dark={darkMode} onChange={mode => void setDeliveryTheme(mode)} />}
              {(settingsPage === 'overview' || settingsPage === 'personal') && <>
              <View style={[styles.card, darkMode && styles.darkCard]}>
                <View style={styles.profileHead}>
                  <View style={[styles.avatar, styles.avatarLarge]}>
                    {avatarSource && !profilePhotoLoadFailed ? <Image source={avatarSource} style={styles.avatarImage} resizeMode="cover" onError={() => setProfilePhotoLoadFailed(true)} /> : <Text style={styles.avatarText}>{initials(profile?.name)}</Text>}
                  </View>
                  <View style={styles.profileHeadingText}>
                    <Text style={styles.cardTitle}>{profile?.name || 'Delivery partner'}</Text>
                    <Text style={[styles.profileAccountBadge, darkMode && styles.profileAccountBadgeDark]}>{profile?.active ? 'Active account' : 'Account unavailable'} · {profile?.available ? 'Online' : 'Offline'}</Text>
                  </View>
                </View>
                {settingsPage === 'personal' && <>
                <View style={styles.profilePhotoFooter}>
                  <Text style={[styles.hint, styles.profilePhotoHint]}>JPG, PNG, or WebP · max 5 MB.</Text>
                  <Pressable accessibilityRole="button" style={styles.secondary} disabled={profilePhotoBusy} onPress={() => void chooseProfilePhoto()}><Text style={styles.secondaryText}>{avatarSource ? 'Replace photo' : 'Choose photo'}</Text></Pressable>
                </View>
                {selectedProfilePhoto ? <Primary title="Save photo" busy={profilePhotoBusy} onPress={() => void saveProfilePhoto()} /> : null}
                {selectedProfilePhoto || profile?.profilePhotoUrl ? <Pressable accessibilityRole="button" style={styles.secondary} disabled={profilePhotoBusy} onPress={() => void removeProfilePhoto()}><Text style={styles.secondaryText}>Remove photo</Text></Pressable> : null}
                </>}
              </View>
              </>}
              {settingsPage === 'overview' && <>
                <Text style={styles.sectionTitle}>Settings</Text>
                <View style={styles.settingsList}>
                  <SettingsRow dark={darkMode} title="Personal information" onPress={() => setSettingsPage('personal')} />
                  <SettingsRow dark={darkMode} title="Vehicle & location" onPress={() => setSettingsPage('vehicle')} />
                  <SettingsRow dark={darkMode} title="Help & support" onPress={() => { setSupportReturnTab('profile'); setTab('support'); }} />
                  <SettingsRow dark={darkMode} title="Delivery web portal" onPress={() => void Linking.openURL(deliveryWebUrl)} />
                </View>
                <View style={styles.settingsList}><SettingsRow dark={darkMode} title="Sign out" destructive onPress={() => void signOut()} /></View>
              </>}
              {settingsPage === 'personal' && <>
              <View style={[styles.card, darkMode && styles.darkCard]}>
                <Text style={styles.sectionTitle}>Personal information</Text>
                <Text style={styles.fieldLabel}>Full name *</Text>
                <TextInput accessibilityLabel="Full name" autoCapitalize="words" maxLength={120} value={profileDraft.name} onChangeText={(value) => setProfileDraft((draft) => ({ ...draft, name: value }))} placeholderTextColor={darkMode ? '#888' : undefined} style={[styles.input, darkMode && styles.darkInput]} />
                {profileDraft.name && profileErrors.name ? <Text style={styles.fieldError}>{profileErrors.name}</Text> : null}
                <Text style={styles.fieldLabel}>Phone number *</Text>
                <TextInput accessibilityLabel="Phone number" keyboardType="phone-pad" value={profileDraft.phone} onChangeText={(value) => setProfileDraft((draft) => ({ ...draft, phone: value }))} placeholderTextColor={darkMode ? '#888' : undefined} style={[styles.input, darkMode && styles.darkInput]} />
                {profileDraft.phone && profileErrors.phone ? <Text style={styles.fieldError}>{profileErrors.phone}</Text> : null}
                <Text style={styles.fieldLabel}>Email address</Text>
                <TextInput accessibilityLabel="Email address (read-only)" value={profile?.email || ''} editable={false} style={[styles.input, styles.readOnlyInput, darkMode && styles.darkInput]} />
                <Text style={styles.hint}>Email is read-only. Contact support if it needs to be changed.</Text>
              </View>
              <View style={[styles.card, darkMode && styles.darkCard]}>
                <Text style={styles.sectionTitle}>Address</Text>
                <Text style={styles.fieldLabel}>Address line *</Text>
                <TextInput accessibilityLabel="Address line" autoCapitalize="words" value={profileDraft.addressLine1} onChangeText={(value) => setProfileDraft((draft) => ({ ...draft, addressLine1: value }))} placeholderTextColor={darkMode ? '#888' : undefined} style={[styles.input, darkMode && styles.darkInput]} />
                {profileDraft.addressLine1 && profileErrors.addressLine1 ? <Text style={styles.fieldError}>{profileErrors.addressLine1}</Text> : null}
                <Text style={styles.fieldLabel}>Area *</Text>
                <TextInput accessibilityLabel="Area" autoCapitalize="words" value={profileDraft.area} onChangeText={(value) => setProfileDraft((draft) => ({ ...draft, area: value }))} placeholderTextColor={darkMode ? '#888' : undefined} style={[styles.input, darkMode && styles.darkInput]} />
                {profileDraft.area && profileErrors.area ? <Text style={styles.fieldError}>{profileErrors.area}</Text> : null}
                <Text style={styles.fieldLabel}>City *</Text>
                <TextInput accessibilityLabel="City" autoCapitalize="words" value={profileDraft.city} onChangeText={(value) => setProfileDraft((draft) => ({ ...draft, city: value }))} placeholderTextColor={darkMode ? '#888' : undefined} style={[styles.input, darkMode && styles.darkInput]} />
                {profileDraft.city && profileErrors.city ? <Text style={styles.fieldError}>{profileErrors.city}</Text> : null}
                <Text style={styles.fieldLabel}>State *</Text>
                <TextInput accessibilityLabel="State" autoCapitalize="words" value={profileDraft.state} onChangeText={(value) => setProfileDraft((draft) => ({ ...draft, state: value }))} placeholderTextColor={darkMode ? '#888' : undefined} style={[styles.input, darkMode && styles.darkInput]} />
                {profileDraft.state && profileErrors.state ? <Text style={styles.fieldError}>{profileErrors.state}</Text> : null}
                <Text style={styles.fieldLabel}>6-digit PIN code *</Text>
                <TextInput accessibilityLabel="PIN code" keyboardType="number-pad" maxLength={6} value={profileDraft.postalCode} onChangeText={(value) => setProfileDraft((draft) => ({ ...draft, postalCode: value.replace(/\D/g, '').slice(0, 6) }))} placeholderTextColor={darkMode ? '#888' : undefined} style={[styles.input, darkMode && styles.darkInput]} />
                {profileDraft.postalCode && profileErrors.postalCode ? <Text style={styles.fieldError}>{profileErrors.postalCode}</Text> : null}
              </View>
              </>}
              {settingsPage === 'vehicle' && <View style={[styles.card, darkMode && styles.darkCard]}>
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
              </View>}
              {(settingsPage === 'vehicle' || settingsPage === 'personal') && <>
              {!profileValid ? <Text style={styles.hint}>Complete required fields.</Text> : null}
              <Primary title="Save profile changes" busy={profileUpdateMutation.isPending} disabled={!profileValid} onPress={() => profileUpdateMutation.mutate()} />
              </>}
            </>}

            </>}
            {/* Selected Order Details */}
            {selected && (
              <View style={[styles.card, darkMode && styles.darkCard]}>
                <View style={styles.sectionHead}>
                  <View>
                    <Text style={styles.title}>Delivery details</Text>
                    <Text style={styles.body}>{selected.publicId} · {label(selected.status)}</Text>
                  </View>
                  <Pressable onPress={() => { setSelectedOrderId(''); setFailureReasonOrderId(''); setVerificationOrderId(''); setHandoverOrderId(''); }}>
                    <Text style={styles.link}>Close</Text>
                  </Pressable>
                </View>
                <DeliveryProgress dark={darkMode} status={selected.status} accepted={selected.deliveryAssignments?.some((assignment) => ['ACCEPTED', 'ARRIVED_AT_PHARMACY', 'PICKED_UP'].includes(assignment.status)) || ['DELIVERY_ACCEPTED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'IN_DELIVERY', 'DELIVERED', 'FAILED_DELIVERY'].includes(selected.status)} />
                <View style={[styles.detailStatusPanel, darkMode && styles.detailStatusPanelDark]}>
                  <Text style={[styles.fieldLabel, darkMode && styles.darkMuted]}>CURRENT STATUS</Text>
                  <Text style={[styles.cardTitle, darkMode && styles.darkText]}>{label(selected.status)}</Text>
                  <Text style={[styles.body, darkMode && styles.darkMuted]}>{selectedNextAction ? `Next step: ${selectedNextAction.title}` : 'Delivery activity and route details are shown below.'}</Text>
                </View>
                <Text style={styles.sectionTitle}>Pickup &amp; drop-off</Text>
                <OrderInfo order={selected} onMaps={openMaps} detailed />
                <Pressable accessibilityRole="button" style={[styles.detailHelp, darkMode && styles.detailHelpDark]} onPress={() => { setSupportReturnTab(tab); setSupportOrderId(selected.id); setSupportCategory('DELIVERY_PROBLEM'); setSupportOrderPickerOpen(false); setSelectedOrderId(''); setTab('support'); }}>
                  <View style={styles.detailHelpIcon}><Text style={styles.supportContextIconText}>?</Text></View>
                  <View style={{ flex: 1 }}><Text style={[styles.cardTitle, darkMode && styles.darkText]}>Quick Help</Text><Text style={[styles.body, darkMode && styles.darkMuted]}>Get help with this delivery</Text></View>
                  <Text style={styles.link}>›</Text>
                </Pressable>
                {['APPROVED', 'PREPARING', 'READY', 'READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'DELIVERY_ACCEPTED'].includes(selected.status) && (selected.deliveryAssignments?.[0]?.status === 'ASSIGNED' || !selected.deliveryAssignments?.length) && (
                  <>
                    {activeDeliveryOrder && activeDeliveryOrder.id !== selected.id
                      ? <Primary title={`Open ${activeDeliveryOrder.publicId} to complete`} busy={false} onPress={() => decideAssignment(selected, 'accept')} />
                      : <SlideToAccept disabled={assignmentMutation.isPending || !profile?.available} darkMode={darkMode} onAccept={() => decideAssignment(selected, 'accept')} />}
                    <Pressable disabled={assignmentMutation.isPending} style={styles.secondary} onPress={() => decideAssignment(selected, 'reject')}>
                      <Text style={styles.secondaryText}>Decline assignment</Text>
                    </Pressable>
                  </>
                )}
                {['APPROVED', 'PREPARING'].includes(selected.status) && selected.deliveryAssignments?.[0]?.status === 'ACCEPTED' && (
                  <Text style={styles.hint}>Waiting for pharmacy preparation.</Text>
                )}
                {['READY', 'READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'DELIVERY_ACCEPTED'].includes(selected.status) && selected.deliveryAssignments?.[0]?.status === 'ACCEPTED' && (
                  <Text style={styles.hint}>Confirm arrival when you reach the pharmacy.</Text>
                )}

                {['READY', 'READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'DELIVERY_ACCEPTED'].includes(selected.status) && selected.deliveryAssignments?.[0]?.status === 'ARRIVED_AT_PHARMACY' && (
                  <Text style={styles.hint}>Inspect the package with the pharmacy before pickup.</Text>
                )}
                {selected.status === 'PICKED_UP' && (
                  <Text style={styles.hint}>Start the delivery when you leave the pharmacy.</Text>
                )}

                {['OUT_FOR_DELIVERY', 'IN_DELIVERY'].includes(selected.status) && (
                  <>
                    <Pressable style={[styles.secondary, trackingOrderId === selected.id && styles.trackingActiveButton]} disabled={trackingOrderId === selected.id} onPress={() => startTracking(selected)}>
                      <Text style={[styles.secondaryText, trackingOrderId === selected.id && styles.trackingActiveText]}>{trackingOrderId === selected.id ? 'Location sharing active' : 'Share location for this delivery'}</Text>
                    </Pressable>
                    {trackingOrderId === selected.id && <Pressable style={styles.secondary} onPress={() => void stopTracking()}><Text style={styles.secondaryText}>Stop location sharing</Text></Pressable>}
                    <Pressable style={styles.secondary} onPress={() => updateStatus(selected, 'FAILED_DELIVERY')}>
                      <Text style={styles.secondaryText}>Report delivery issue</Text>
                    </Pressable>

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
          </Animated.View>
        )}
      </ScrollView>
      {selectedNextAction && !registrationSetup && <View style={[styles.detailActionBar, darkMode && styles.detailActionBarDark]}>
        <Primary title={selectedNextAction.title} busy={selectedNextAction.busy} onPress={selectedNextAction.onPress} />
      </View>}
      <View style={[styles.partnerTabBar, darkMode && styles.darkBottomNav]}>
        {(['home', 'deliveries', 'history', 'earnings'] as const).map((item) => (
          <PartnerTabButton
            key={item}
            item={item}
            label={({ home: 'Home', deliveries: 'Deliveries', history: 'History', earnings: 'Earnings' } as const)[item]}
            icon={({ home: 'home', deliveries: 'delivery', history: 'history', earnings: 'earnings' } as const)[item]}
            active={tab === item}
            darkMode={darkMode}
            registrationSetup={registrationSetup}
            offerCount={item === 'deliveries' ? availableOrders.length : 0}
            onPress={() => {
              setShowOffers(false);
              setSettingsPage('overview');
              setTab(item);
              setSelectedOrderId('');
              if (item === 'deliveries') setDeliveryVisibleCount(listPageSize);
              if (item === 'history') setHistoryVisibleCount(listPageSize);
              if (item === 'earnings') {
                setEarningVisibleCount(listPageSize);
                setPayoutVisibleCount(listPageSize);
                setDisputeVisibleCount(listPageSize);
              }
            }}
          />
        ))}
      </View>
      {profileMenuOpen && !registrationSetup && <Modal visible transparent animationType={Platform.OS === 'android' ? 'slide' : 'fade'} onRequestClose={closeProfileMenu}>
        <View style={[styles.profileMenuOverlay, Platform.OS === 'android' && styles.androidProfileMenuOverlay]}>
        <Pressable style={styles.profileMenuScrim} accessibilityRole="button" accessibilityLabel="Close profile menu" onPress={closeProfileMenu} />
        <ScrollView style={[styles.profileMenuPanel, darkMode && styles.profileMenuPanelDark, Platform.OS === 'android' && styles.androidProfileMenuPanel]} contentContainerStyle={[styles.profileMenuPanelContent, Platform.OS === 'android' && styles.androidProfileMenuPanelContent]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" accessibilityLabel="Profile menu">
          <View style={styles.profileMenuHeader}>
            <View style={[styles.profileMenuAvatar, darkMode && styles.profileMenuAvatarDark]}>
              {avatarSource && !profilePhotoLoadFailed ? <Image source={avatarSource} style={styles.profileMenuAvatarImage} resizeMode="cover" onError={() => setProfilePhotoLoadFailed(true)} /> : <Text style={[styles.profileMenuAvatarText, darkMode && styles.profileMenuAvatarTextDark]}>{initials(profile?.name)}</Text>}
              <View style={[styles.profileMenuOnlineDot, profile?.active && profile.available && styles.profileMenuOnlineDotActive]} />
            </View>
            <View style={styles.profileMenuUser}>
              <Text numberOfLines={1} style={[styles.profileMenuName, darkMode && styles.profileMenuNameDark]}>{profile?.name || 'Delivery partner'}</Text>
              {profile?.email ? <Text numberOfLines={1} style={[styles.profileMenuEmail, darkMode && styles.profileMenuEmailDark]}>{profile.email}</Text> : null}
              <View style={[styles.profileMenuStatusPill, darkMode && styles.profileMenuStatusPillDark]}>
                <View style={[styles.profileMenuStatusDot, profile?.active && profile.available && styles.profileMenuStatusDotOnline]} />
                <Text style={[styles.profileMenuStatus, darkMode && styles.profileMenuStatusDark]}>{profile ? `${profile.active ? 'Active account' : 'Account unavailable'} · ${profile.available ? 'Online' : 'Offline'}` : 'Profile details loading'}</Text>
              </View>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close profile menu" style={[styles.profileMenuClose, darkMode && styles.profileMenuCloseDark]} onPress={closeProfileMenu}>
              <Text style={[styles.profileMenuCloseText, darkMode && styles.profileMenuCloseTextDark]}>×</Text>
            </Pressable>
          </View>

          <View style={[styles.profileMenuDivider, darkMode && styles.profileMenuDividerDark]} />
          <Pressable accessibilityRole="button" style={styles.profileMenuOption} android_ripple={{ color: darkMode ? 'rgba(100,216,207,0.12)' : 'rgba(8,125,131,0.10)' }} onPress={() => navigateFromProfileMenu('support')}>
            <View style={[styles.profileMenuOptionIcon, darkMode && styles.profileMenuOptionIconDark]}><Text style={[styles.profileMenuRowIcon, darkMode && styles.profileMenuRowIconDark]}>?</Text></View>
            <View style={styles.profileMenuOptionCopy}>
              <Text style={[styles.profileMenuOptionTitle, darkMode && styles.profileMenuOptionTitleDark]}>Help & support</Text>
            </View>
            <Text style={[styles.profileMenuChevron, darkMode && styles.profileMenuChevronDark]}>›</Text>
          </Pressable>
          <Pressable accessibilityRole="button" style={styles.profileMenuOption} android_ripple={{ color: darkMode ? 'rgba(100,216,207,0.12)' : 'rgba(8,125,131,0.10)' }} onPress={() => navigateFromProfileMenu('profile')}>
            <View style={[styles.profileMenuOptionIcon, darkMode && styles.profileMenuOptionIconDark]}><Text style={[styles.profileMenuRowIcon, darkMode && styles.profileMenuRowIconDark]}>⚙</Text></View>
            <View style={styles.profileMenuOptionCopy}>
              <Text style={[styles.profileMenuOptionTitle, darkMode && styles.profileMenuOptionTitleDark]}>Profile settings</Text>
            </View>
            <Text style={[styles.profileMenuChevron, darkMode && styles.profileMenuChevronDark]}>›</Text>
          </Pressable>
          <View style={[styles.profileMenuAppearance, darkMode && styles.profileMenuAppearanceDark]}>
            <View style={[styles.profileMenuOptionIcon, darkMode && styles.profileMenuOptionIconDark]}><Text style={[styles.profileMenuRowIcon, darkMode && styles.profileMenuRowIconDark]}>◐</Text></View>
            <View style={styles.profileMenuOptionCopy}>
              <Text style={[styles.profileMenuOptionTitle, darkMode && styles.profileMenuOptionTitleDark]}>Appearance</Text>
            </View>
            <View style={[styles.profileMenuAppearanceToggle, darkMode && styles.profileMenuAppearanceToggleDark]}>
              {(['light', 'dark'] as const).map((mode) => {
                const selected = themeMode === mode || (themeMode === 'system' && (mode === 'dark') === darkMode);
                return <Pressable key={mode} accessibilityRole="radio" accessibilityState={{ checked: selected }} style={[styles.profileMenuAppearanceButton, selected && (darkMode ? styles.profileMenuAppearanceButtonActiveDark : styles.profileMenuAppearanceButtonActive)]} onPress={() => void setDeliveryTheme(mode)}>
                  <Text style={[styles.profileMenuAppearanceButtonText, darkMode && styles.profileMenuAppearanceButtonTextDark, selected && (darkMode ? styles.profileMenuAppearanceButtonTextActiveDark : styles.profileMenuAppearanceButtonTextActive)]}>{mode === 'light' ? 'Light' : 'Dark'}</Text>
                </Pressable>;
              })}
            </View>
          </View>
          <View style={[styles.profileMenuDivider, darkMode && styles.profileMenuDividerDark]} />
          <Pressable accessibilityRole="button" style={styles.profileMenuOption} android_ripple={{ color: darkMode ? 'rgba(100,216,207,0.12)' : 'rgba(8,125,131,0.10)' }} onPress={() => { closeProfileMenu(); void signOut(); }}>
            <View style={[styles.profileMenuOptionIcon, darkMode && styles.profileMenuOptionIconDark]}><Text style={[styles.profileMenuRowIcon, darkMode && styles.profileMenuRowIconDark]}>↪</Text></View>
            <View style={styles.profileMenuOptionCopy}>
              <Text style={[styles.profileMenuOptionTitle, darkMode && styles.profileMenuOptionTitleDark]}>Sign out</Text>
            </View>
          </Pressable>
        </ScrollView>
        </View>
      </Modal>}
    </KeyboardAvoidingView></SafeAreaView>;
}

type NursingVisit = {
  id: string;
  serviceType: string;
  scheduledAt: string;
  durationMinutes: number;
  status: 'REQUESTED' | 'CONFIRMED' | 'ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  customerNotes?: string | null;
  addressSnapshot?: { line1?: string; area?: string; city?: string; postalCode?: string };
  customer: { name?: string | null; phone: string };
};
type NurseProfile = { id: string; name: string; phone: string; email?: string; specialties: string[]; serviceAreas: string[] };

function NurseWorkspace({ token, onSignOut, darkMode, initialNotice }: { token: string; onSignOut: () => void; darkMode: boolean; initialNotice: string }) {
  const cache = useQueryClient();
  const [section, setSection] = useState<'visits' | 'history'>('visits');
  const [notice, setNotice] = useState(initialNotice);
  const profileQuery = useQuery({ queryKey: ['nursing-profile', token], queryFn: () => api<NurseProfile>('/nursing/profile', token), refetchInterval: 15_000 });
  const visitsQuery = useQuery({ queryKey: ['nursing-bookings', token], queryFn: () => api<NursingVisit[]>('/nursing/bookings', token), refetchInterval: 15_000 });
  const updateVisitMutation = useMutation({
    mutationFn: ({ visit, status }: { visit: NursingVisit; status: 'IN_PROGRESS' | 'COMPLETED' }) => api(`/nursing/bookings/${visit.id}/status`, token, { method: 'PATCH', body: JSON.stringify({ status }) }),
    onSuccess: async (_result, variables) => {
      setNotice(variables.status === 'IN_PROGRESS' ? 'Visit started.' : 'Visit completed.');
      await cache.invalidateQueries({ queryKey: ['nursing-bookings', token] });
    },
  });
  const visits = visitsQuery.data || [];
  const activeVisits = visits.filter((visit) => !['COMPLETED', 'CANCELLED'].includes(visit.status));
  const history = visits.filter((visit) => ['COMPLETED', 'CANCELLED'].includes(visit.status));
  const visibleVisits = section === 'visits' ? activeVisits : history;
  const address = (visit: NursingVisit) => [visit.addressSnapshot?.line1, visit.addressSnapshot?.area, visit.addressSnapshot?.city, visit.addressSnapshot?.postalCode].filter(Boolean).join(', ');
  return <SafeAreaView style={[styles.safe, darkMode && styles.darkScreen]}>
    <StatusBar barStyle={darkMode ? 'light-content' : 'dark-content'} />
    <View style={[styles.topbar, darkMode && styles.darkSurface]}>
      <View style={styles.brandSmall}><View style={[styles.logoTile, darkMode && styles.darkLogoTile]}><Image source={darkMode ? transparentMascot : mascot} style={styles.topLogo} resizeMode="contain" /></View><View><Text style={styles.brandSmallText}>ZIVIPLUS</Text><Text style={styles.brandSmallSub}>HOME NURSING</Text></View></View>
      <Pressable accessibilityRole="button" onPress={onSignOut} style={styles.secondary}><Text style={styles.secondaryText}>Sign out</Text></Pressable>
    </View>
    <ScrollView contentContainerStyle={[styles.content, darkMode && styles.darkContent]}>
      <View style={[styles.dashboardHero, darkMode && styles.darkHero]}><Text style={[styles.title, darkMode && styles.darkText]}>Your care visits</Text></View>
      {visitsQuery.error ? <Text style={styles.error} accessibilityRole="alert">{visitsQuery.error instanceof Error ? visitsQuery.error.message : 'Could not load your visits.'}</Text> : null}
      {updateVisitMutation.error ? <Text style={styles.error} accessibilityRole="alert">{updateVisitMutation.error instanceof Error ? updateVisitMutation.error.message : 'Could not update visit.'}</Text> : null}
      {notice ? <Text style={styles.success} accessibilityLiveRegion="polite">{notice}</Text> : null}
      <View style={[styles.card, darkMode && styles.darkCard]}>
        <Text style={styles.sectionTitle}>Your service areas</Text>
        <Info label="Specialties" value={profileQuery.data?.specialties.join(' · ') || 'Nursing care'} />
        <Info label="Service areas" value={profileQuery.data?.serviceAreas.join(' · ') || 'Assigned areas'} />
        <Info label="Active visits" value={String(activeVisits.length)} />
      </View>
      <View style={styles.headingRow}><Text style={styles.sectionTitle}>{section === 'visits' ? 'Assigned visits' : 'Visit history'}</Text><Pressable accessibilityRole="button" accessibilityLabel="Refresh visits" onPress={() => { void profileQuery.refetch(); void visitsQuery.refetch(); }} style={styles.refresh}><Text style={styles.refreshGlyph}>↻</Text></Pressable></View>
      {visitsQuery.isLoading ? <View style={styles.empty}><ActivityIndicator color={C.green} /></View> : visibleVisits.length ? visibleVisits.map((visit) => <View key={visit.id} style={[styles.card, darkMode && styles.darkCard]}>
        <View style={styles.cardTop}><Text style={styles.cardTitle}>{visit.serviceType.replaceAll('_', ' ')}</Text><Text style={styles.status}>{visit.status.replaceAll('_', ' ')}</Text></View>
        <Text style={styles.body}>{new Date(visit.scheduledAt).toLocaleString()} · {visit.durationMinutes} min</Text>
        <View style={styles.route}><View style={styles.routeDot}><Text style={styles.routeNumber}>1</Text></View><View style={styles.routeInfo}><Text style={styles.cardTitle}>{visit.customer.name || 'Customer'}</Text><Pressable accessibilityRole="button" onPress={() => void Linking.openURL(`tel:${visit.customer.phone}`)}><Text style={styles.link}>Call · {visit.customer.phone}</Text></Pressable><Text style={styles.body}>{address(visit) || 'Address unavailable'}</Text><Pressable accessibilityRole="button" onPress={() => { const value = address(visit); if (value) void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(value)}`); }}><Text style={styles.link}>Open directions ↗</Text></Pressable></View></View>
        {visit.customerNotes ? <Text style={styles.warning}>{visit.customerNotes}</Text> : null}
        {section === 'visits' && visit.status === 'ASSIGNED' ? <Primary title="Start visit" busy={updateVisitMutation.isPending} onPress={() => updateVisitMutation.mutate({ visit, status: 'IN_PROGRESS' })} /> : null}
        {section === 'visits' && visit.status === 'IN_PROGRESS' ? <Primary title="Complete visit" busy={updateVisitMutation.isPending} onPress={() => updateVisitMutation.mutate({ visit, status: 'COMPLETED' })} /> : null}
      </View>) : <Empty title={section === 'visits' ? 'No active visits' : 'No visit history'} onRetry={() => void visitsQuery.refetch()} />}
    </ScrollView>
    <View style={[styles.bottomNav, styles.bottomNavAccessible, styles.nurseBottomNav, Platform.OS === 'android' && styles.androidBottomNavAccessible, darkMode && styles.darkBottomNav]}>
      {(['visits', 'history'] as const).map((item) => <Pressable key={item} accessibilityRole="button" accessibilityState={{ selected: section === item }} style={[styles.navButton, styles.navButtonAccessible]} android_ripple={{ color: darkMode ? 'rgba(100,216,207,0.12)' : 'rgba(8,125,131,0.12)' }} onPress={() => setSection(item)}><View style={[styles.navIconWrap, section === item && Platform.OS === 'android' && styles.androidNavIconIndicator, section === item && Platform.OS === 'android' && darkMode && styles.androidNavIconIndicatorDark]}><NavigationIcon name={item === 'visits' ? 'visit' : 'history'} color={section === item ? (darkMode ? '#64d8cf' : C.green) : darkMode ? '#999' : '#718990'} /></View><Text style={[styles.navLabel, section === item && (darkMode ? styles.darkNavActive : styles.navActive)]}>{item === 'visits' ? 'Visits' : 'History'}</Text></Pressable>)}
    </View>
  </SafeAreaView>;
}

const C = {
  green: mobileDesignTokens.colors.deliveryAccent,
  dark: mobileDesignTokens.colors.deliveryDeep,
  soft: mobileDesignTokens.colors.deliverySoft,
  ink: mobileDesignTokens.colors.ink,
  muted: mobileDesignTokens.colors.muted,
  border: mobileDesignTokens.colors.border,
  bg: mobileDesignTokens.colors.background,
};
function MobileIcon({ name, size = 16, color = C.green }: { name: 'bell' | 'check' | 'lock' | 'thermometer'; size?: number; color?: string }) {
  const dark = useContext(DarkModeContext);
  const iconColor = dark && color.toLowerCase() === C.green ? '#64d8cf' : color;
  if (name === 'check') return <View style={{ width: size * 0.55, height: size * 0.3, borderLeftWidth: 2, borderBottomWidth: 2, borderColor: iconColor, transform: [{ rotate: '-45deg' }], marginTop: -size * 0.08 }} />;
  if (name === 'lock') return <View style={{ width: size * 0.7, height: size * 0.55, borderWidth: Math.max(1.5, size * 0.08), borderColor: iconColor, borderRadius: size * 0.08, marginTop: size * 0.3 }}>
    <View style={{ position: 'absolute', width: size * 0.38, height: size * 0.42, borderWidth: Math.max(1.5, size * 0.08), borderColor: iconColor, borderTopLeftRadius: size * 0.2, borderTopRightRadius: size * 0.2, borderBottomWidth: 0, top: -size * 0.45, left: size * 0.08 }} />
  </View>;
  if (name === 'thermometer') return <View style={{ width: size * 0.3, height: size * 0.9, borderWidth: 1.6, borderColor: iconColor, borderRadius: size * 0.2, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 2 }}>
    <View style={{ width: size * 0.14, height: size * 0.42, backgroundColor: iconColor, borderRadius: size * 0.1 }} />
  </View>;
  const stroke = Math.max(1.5, size * 0.09);
  return <View style={{ width: size, height: size, position: 'relative' }}>
    <View style={{ position: 'absolute', left: size * 0.44, top: size * 0.08, width: size * 0.12, height: size * 0.12, backgroundColor: iconColor, borderRadius: size * 0.06 }} />
    <View style={{ position: 'absolute', left: size * 0.25, top: size * 0.22, width: size * 0.5, height: size * 0.48, borderWidth: stroke, borderBottomWidth: 0, borderColor: iconColor, borderTopLeftRadius: size * 0.3, borderTopRightRadius: size * 0.3 }} />
    <View style={{ position: 'absolute', left: size * 0.15, top: size * 0.68, width: size * 0.7, height: stroke, backgroundColor: iconColor, borderRadius: stroke }} />
    <View style={{ position: 'absolute', left: size * 0.43, top: size * 0.82, width: size * 0.14, height: size * 0.12, backgroundColor: iconColor, borderRadius: size * 0.07 }} />
  </View>;
}
function SlideToAccept({ onAccept, disabled, darkMode }: { onAccept: () => void; disabled: boolean; darkMode: boolean }) {
  const translateX = useRef(new Animated.Value(0)).current;
  const travelDistance = useRef(0);
  const onAcceptRef = useRef(onAccept);
  const accepted = useRef(false);

  useEffect(() => { onAcceptRef.current = onAccept; }, [onAccept]);
  useEffect(() => {
    if (disabled) return;
    accepted.current = false;
    translateX.stopAnimation();
    translateX.setValue(0);
  }, [disabled, translateX]);

  const panResponder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => !disabled,
    onMoveShouldSetPanResponder: (_event, gesture) => !disabled && Math.abs(gesture.dx) > 3 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
    onPanResponderMove: (_event, gesture) => translateX.setValue(Math.max(0, Math.min(gesture.dx, travelDistance.current))),
    onPanResponderRelease: (_event, gesture) => {
      const max = travelDistance.current;
      if (!disabled && max > 0 && gesture.dx >= max * 0.78 && !accepted.current) {
        accepted.current = true;
        Animated.spring(translateX, { toValue: max, speed: 24, bounciness: 3, useNativeDriver: true }).start(({ finished }) => {
          if (finished) onAcceptRef.current();
        });
      } else {
        accepted.current = false;
        Animated.spring(translateX, { toValue: 0, speed: 24, bounciness: 6, useNativeDriver: true }).start();
      }
    },
    onPanResponderTerminate: () => {
      accepted.current = false;
      Animated.spring(translateX, { toValue: 0, speed: 24, bounciness: 6, useNativeDriver: true }).start();
    },
    onPanResponderTerminationRequest: () => false,
  }), [disabled, translateX]);

  const acceptFromAccessibility = () => {
    if (!disabled) onAcceptRef.current();
  };

  return <View
    accessible
    accessibilityRole="button"
    accessibilityLabel="Slide to accept delivery"
    accessibilityHint="Swipe the handle to the right, or double-tap to accept."
    accessibilityState={{ disabled }}
    onAccessibilityTap={acceptFromAccessibility}
    onLayout={(event) => { travelDistance.current = Math.max(0, event.nativeEvent.layout.width - 52); }}
    style={[styles.slideAcceptTrack, darkMode && styles.slideAcceptTrackDark, disabled && styles.slideAcceptDisabled]}
  >
    <Text pointerEvents="none" style={[styles.slideAcceptText, darkMode && styles.slideAcceptTextDark]}>Slide to accept</Text>
    <Animated.View {...panResponder.panHandlers} style={[styles.slideAcceptThumb, { transform: [{ translateX }] }]}>
      <Text style={styles.slideAcceptArrow}>›</Text>
    </Animated.View>
  </View>;
}
function NavigationIcon({ name, color, size = 20 }: { name: 'home' | 'delivery' | 'history' | 'earnings' | 'visit'; color: string; size?: number }) {
  const stroke = Math.max(1.6, size * 0.085);
  if (name === 'home') return <View style={{ width: size, height: size, position: 'relative' }}>
    <View style={{ position: 'absolute', left: 2, top: 5, width: 11, height: stroke, borderRadius: stroke, backgroundColor: color, transform: [{ rotate: '-42deg' }] }} />
    <View style={{ position: 'absolute', right: 2, top: 5, width: 11, height: stroke, borderRadius: stroke, backgroundColor: color, transform: [{ rotate: '42deg' }] }} />
    <View style={{ position: 'absolute', left: 4, top: 9, width: 12, height: 9, borderWidth: stroke, borderBottomWidth: 0, borderColor: color, borderTopLeftRadius: 2, borderTopRightRadius: 2 }} />
    <View style={{ position: 'absolute', left: 8, top: 13, width: 4, height: 5, borderWidth: stroke, borderBottomWidth: 0, borderColor: color, borderTopLeftRadius: 2, borderTopRightRadius: 2 }} />
  </View>;
  if (name === 'delivery') return <View style={{ width: size, height: size, position: 'relative' }}>
    <View style={{ position: 'absolute', left: 2, top: 4, width: 16, height: 14, borderWidth: stroke, borderColor: color, borderRadius: 2 }} />
    <View style={{ position: 'absolute', left: 3, top: 8, width: 14, height: stroke, backgroundColor: color }} />
    <View style={{ position: 'absolute', left: 9, top: 5, width: stroke, height: 12, backgroundColor: color }} />
  </View>;
  if (name === 'history') return <View style={{ width: size, height: size, position: 'relative' }}>
    <View style={{ position: 'absolute', left: 2, top: 2, width: 16, height: 16, borderWidth: stroke, borderColor: color, borderRadius: size / 2 }} />
    <View style={{ position: 'absolute', left: 9, top: 5, width: stroke, height: 5, borderRadius: stroke, backgroundColor: color }} />
    <View style={{ position: 'absolute', left: 9, top: 9, width: 5, height: stroke, borderRadius: stroke, backgroundColor: color }} />
  </View>;
  if (name === 'earnings') return <View style={{ width: size, height: size, position: 'relative' }}>
    <View style={{ position: 'absolute', left: 1, top: 4, width: 18, height: 13, borderWidth: stroke, borderColor: color, borderRadius: 3 }} />
    <View style={{ position: 'absolute', right: 1, top: 7, width: 8, height: 7, borderWidth: stroke, borderColor: color, borderTopLeftRadius: 2, borderBottomLeftRadius: 2 }} />
    <View style={{ position: 'absolute', right: 3, top: 10, width: 2, height: 2, borderRadius: 1, backgroundColor: color }} />
  </View>;
  return <View style={{ width: size, height: size, position: 'relative' }}>
    <View style={{ position: 'absolute', left: 3, top: 3, width: 14, height: 15, borderWidth: stroke, borderColor: color, borderRadius: 2 }} />
    <View style={{ position: 'absolute', left: 7, top: 2, width: 6, height: 3, borderWidth: stroke, borderColor: color, borderRadius: 2 }} />
    <View style={{ position: 'absolute', left: 6, top: 8, width: 8, height: stroke, borderRadius: stroke, backgroundColor: color }} />
    <View style={{ position: 'absolute', left: 6, top: 12, width: 6, height: stroke, borderRadius: stroke, backgroundColor: color }} />
  </View>;
}
function PartnerTabButton({
  item,
  label,
  icon,
  active,
  darkMode,
  registrationSetup,
  offerCount,
  onPress,
}: {
  item: 'home' | 'deliveries' | 'history' | 'earnings';
  label: string;
  icon: 'home' | 'delivery' | 'history' | 'earnings';
  active: boolean;
  darkMode: boolean;
  registrationSetup: boolean;
  offerCount: number;
  onPress: () => void;
}) {
  const activeScale = useRef(new Animated.Value(active ? 1.06 : 1)).current;
  const pressScale = useRef(new Animated.Value(1)).current;
  const scale = useMemo(() => Animated.multiply(activeScale, pressScale), [activeScale, pressScale]);

  useEffect(() => {
    Animated.spring(activeScale, {
      toValue: active ? 1.06 : 1,
      friction: 6.5,
      tension: 120,
      useNativeDriver: true,
    }).start();
  }, [active, activeScale]);

  return (
    <Pressable
      style={[styles.navButton, styles.navButtonAccessible]}
      android_ripple={{ color: darkMode ? 'rgba(100,216,207,0.12)' : 'rgba(8,125,131,0.12)' }}
      accessibilityRole="button"
      accessibilityLabel={`${label} tab${offerCount > 0 ? `, ${offerCount} new offers` : ''}${registrationSetup ? ', locked' : ''}`}
      accessibilityState={{ selected: active, disabled: registrationSetup }}
      onPress={onPress}
      onPressIn={() => Animated.timing(pressScale, {
        toValue: 0.92,
        duration: 90,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start()}
      onPressOut={() => Animated.spring(pressScale, {
        toValue: 1,
        friction: 6,
        tension: 120,
        useNativeDriver: true,
      }).start()}
    >
      <Animated.View style={[styles.partnerTabInner, { transform: [{ scale }] }]}>
        <View style={[styles.navIconWrap, active && styles.androidNavIconIndicator, darkMode && active && styles.androidNavIconIndicatorDark]}>
          <NavigationIcon name={icon} color={active ? (darkMode ? '#64d8cf' : C.green) : darkMode ? '#999' : '#718990'} />
          {offerCount > 0 && <View accessible={false} style={[styles.navOfferCount, darkMode && styles.navOfferCountDark]}>
            <Text accessible={false} style={[styles.navOfferCountText, darkMode && styles.navOfferCountTextDark]}>{offerCount > 99 ? '99+' : offerCount}</Text>
          </View>}
        </View>
        <View style={styles.navLabelRow}>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[styles.navLabel, styles.navLabelAccessible, darkMode && styles.darkMuted, active && (darkMode ? styles.darkNavActive : styles.navActive)]}>{label}</Text>
          {registrationSetup && <MobileIcon name="lock" size={11} color={active ? (darkMode ? '#f5f5f5' : C.green) : C.muted} />}
        </View>
      </Animated.View>
    </Pressable>
  );
}
function Empty({ title, onRetry }: { title: string; onRetry: () => void }) { return <View style={styles.empty}><View style={{ width: 28, height: 28, alignItems: 'center', justifyContent: 'center' }}><MobileIcon name="check" size={22} /></View><Text style={styles.cardTitle}>{title}</Text><Pressable style={styles.secondary} onPress={onRetry}><Text style={styles.secondaryText}>Refresh</Text></Pressable></View>; }
function RecentDeliveryRow({ order, darkMode, onPress }: { order: Order; darkMode: boolean; onPress: () => void }) {
  const pickup = order.pharmacyAssignments?.[0]?.pharmacy?.name || 'Pharmacy pickup';
  const destination = order.address?.area || order.address?.city || order.customer?.name || 'Customer drop-off';
  const date = new Date(order.updatedAt || order.createdAt || '');
  return <Pressable accessibilityRole="button" accessibilityLabel={`View ${order.publicId} delivery details`} onPress={onPress} style={[styles.recentDeliveryRow, darkMode && styles.recentDeliveryRowDark]}>
    <View style={[styles.recentDeliveryIcon, darkMode && styles.recentDeliveryIconDark]}><NavigationIcon name="delivery" color={darkMode ? '#8de8dd' : C.green} size={20} /></View>
    <View style={styles.recentDeliveryCopy}><Text style={[styles.recentDeliveryId, darkMode && styles.darkText]} numberOfLines={1}>{order.publicId}</Text><Text style={[styles.recentDeliveryRoute, darkMode && styles.darkMuted]} numberOfLines={1}>{pickup} → {destination}</Text></View>
    <View style={styles.recentDeliveryMeta}><Text style={[styles.recentDeliveryStatus, darkMode && styles.recentDeliveryStatusDark]}>{order.status === 'DELIVERED' ? 'Delivered' : label(order.status)}</Text>{!Number.isNaN(date.getTime()) && <Text style={[styles.recentDeliveryDate, darkMode && styles.darkMuted]}>{date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</Text>}</View>
  </Pressable>;
}
function OfferEmptyState({ darkMode, online, onRetry }: { darkMode: boolean; online: boolean; onRetry: () => void }) { return <View style={[styles.offerWaitingCard, darkMode && styles.offerWaitingCardDark]}>
  <View style={styles.offerWaitingTop}><Text style={[styles.offerWaitingBadge, darkMode && styles.offerWaitingBadgeDark]}>{online ? 'READY FOR OFFERS' : 'OFFLINE'}</Text><Text style={[styles.offerWaitingHint, darkMode && styles.darkMuted]}>{online ? 'We’re checking nearby requests' : 'Go online to receive offers'}</Text></View>
  <View style={styles.offerWaitingMain}><View style={[styles.offerWaitingIcon, darkMode && styles.offerWaitingIconDark]}><NavigationIcon name="delivery" size={26} color={darkMode ? '#64d8cf' : C.green} /></View><View style={styles.offerWaitingCopy}><Text style={[styles.offerWaitingTitle, darkMode && styles.darkText]}>No new offers right now</Text><Text style={[styles.offerWaitingBody, darkMode && styles.darkMuted]}>New pharmacy pickups will appear here when available.</Text></View></View>
  <Pressable accessibilityRole="button" onPress={onRetry} style={styles.offerWaitingAction}><Text style={styles.offerWaitingActionText}>Check for offers  ↗</Text></Pressable>
</View>; }
function DeliveryEmptyState({ darkMode, title, onBrowse }: { darkMode: boolean; title: string; onBrowse: () => void }) { return <View style={[styles.deliveryEmptyCard, darkMode && styles.darkCard]}>
  <View style={[styles.deliveryEmptyArt, darkMode && styles.deliveryEmptyArtDark]}><Image source={transparentMascot} resizeMode="contain" style={styles.deliveryEmptyMascot} accessible={false} /></View>
  <Text style={[styles.deliveryEmptyTitle, darkMode && styles.darkText]}>{title}</Text>
  <Text style={[styles.deliveryEmptyBody, darkMode && styles.darkMuted]}>When you accept a delivery offer, its pickup and drop-off details will appear here.</Text>
  <Pressable accessibilityRole="button" style={[styles.primary, styles.deliveryEmptyPrimary]} onPress={onBrowse}><Text style={styles.primaryText}>Browse delivery offers</Text></Pressable>
</View>; }
function Primary({ title, busy, disabled = false, onPress }: { title: string; busy: boolean; disabled?: boolean; onPress: () => void }) { return <Pressable disabled={busy || disabled} android_ripple={{ color: 'rgba(255,255,255,0.18)' }} style={[styles.primary, (busy || disabled) && styles.disabled]} onPress={onPress}><Text style={styles.primaryText}>{busy ? 'Updating…' : title}</Text></Pressable>; }
function Info({ label, value }: { label: string; value: string }) { return <View style={styles.info}><Text style={styles.infoLabel}>{label}</Text><Text style={styles.infoValue}>{value}</Text></View>; }

function OrderInfo({ order, onMaps, detailed = false }: { order: Order; onMaps: (address: string) => void; detailed?: boolean }) {
  const pickup = order.pharmacyAssignments?.[0]?.pharmacy;
  const pickupAddress = [pickup?.name, pickup?.addressLine1, pickup?.area, pickup?.city, pickup?.state, pickup?.postalCode].filter(Boolean).join(', ');
  const dropoff = [order.address?.line1, order.address?.area, order.address?.city].filter(Boolean).join(', ');
  const phone = order.customer?.phone;
  const assignmentStatus = order.deliveryAssignments?.[0]?.status;
  const assignmentLabel = assignmentStatus === 'REJECTED' ? 'Offer declined'
    : assignmentStatus === 'ASSIGNED' ? 'Offer received'
      : order.deliveryAssignments?.length ? 'Accepted' : 'Available';
  return <>
    {order.requiresTemperatureControl ? (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><MobileIcon name="thermometer" color="#087d83" /><Text style={[styles.body, { color: '#087d83', fontWeight: '700' }]}>Temperature-Controlled Item</Text></View>
    ) : null}
    {order.handlingInstructions ? (
      <Text style={styles.warning}>Handling: {order.handlingInstructions}</Text>
    ) : null}
    {order.handoverTemperature !== null && order.handoverTemperature !== undefined ? (
      <Text style={[styles.body, { color: '#087d83' }]}>Handover recorded temp: {order.handoverTemperature}°C</Text>
    ) : null}
    <View style={[styles.route, styles.stopPanel]}><View style={styles.routeDot}><Text style={styles.routeNumber}>1</Text></View><View style={styles.routeInfo}><Text style={styles.routeLabel}>PICKUP</Text><Text style={styles.cardTitle}>{pickup?.name || 'Partner pharmacy'}</Text><Text style={styles.body}>{pickupAddress || 'Pickup details unavailable'}</Text><Pressable accessibilityRole="button" style={styles.stopMapAction} onPress={() => onMaps(pickupAddress)}><Text style={styles.link}>Open in maps ↗</Text></Pressable></View></View>
    <View style={[styles.route, styles.stopPanel]}><View style={styles.routeDot}><Text style={styles.routeNumber}>2</Text></View><View style={styles.routeInfo}><Text style={styles.routeLabel}>DROP-OFF</Text><Text style={styles.cardTitle}>{order.customer?.name || 'Customer'}</Text>{detailed && phone && <Pressable accessibilityRole="button" style={styles.stopMapAction} onPress={() => void Linking.openURL(`tel:${phone}`)}><Text style={styles.link}>Call customer · {phone}</Text></Pressable>}<Text style={styles.body}>{dropoff || 'Delivery address unavailable'}</Text><Pressable accessibilityRole="button" style={styles.stopMapAction} onPress={() => onMaps(dropoff)}><Text style={styles.link}>Open in maps ↗</Text></Pressable></View></View>
    {detailed && <Text style={styles.body}>{assignmentLabel} {new Date(order.deliveryAssignments?.[0]?.assignedAt || order.createdAt || Date.now()).toLocaleString()}{'\n'}Order reference · {order.publicId}</Text>}
  </>;
}

function OrderCard({ order, onMaps, onStatus, onPickup, onDecision, onTrack, onDetails, busy, history = false, ignored = false, tracking = false, hasActiveDelivery = false, activeDeliveryPublicId, darkMode = false, earningRecord }: { order: Order; onMaps: (address: string) => void; onStatus: (order: Order, status: 'IN_DELIVERY' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'FAILED_DELIVERY') => void; onPickup: (order: Order) => void; onDecision: (order: Order, decision: 'accept' | 'reject') => void; onTrack: (order: Order) => void; onDetails: () => void; busy: boolean; history?: boolean; ignored?: boolean; tracking?: boolean; hasActiveDelivery?: boolean; activeDeliveryPublicId?: string; darkMode?: boolean; earningRecord?: EarningsRecord }) {
  const [expandedOrder, setExpandedOrder] = useState('');
  const pickup = order.pharmacyAssignments?.[0]?.pharmacy;
  const dropoff = [order.address?.line1, order.address?.area, order.address?.city].filter(Boolean).join(', ');
  const pickupAddress = [pickup?.name, pickup?.addressLine1, pickup?.area, pickup?.city, pickup?.state, pickup?.postalCode].filter(Boolean).join(', ');
  const hasAssignment = !!order.deliveryAssignments?.length;
  const assignmentStatus = order.deliveryAssignments?.find((assignment) => assignment.active !== false && assignment.status !== 'EXPIRED' && assignment.status !== 'REJECTED')?.status || order.deliveryAssignments?.[0]?.status || 'UNASSIGNED';
  const openPoolRequest = ['READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'READY'].includes(order.status) && assignmentStatus !== 'ACCEPTED';
  const earnedAmount = earningRecord?.amount ?? order.deliveryCharge ?? order.deliveryFee;
  const settlementStatus = earningRecord?.status === 'PENDING_MANUAL_SETTLEMENT' ? 'Settlement pending'
    : earningRecord?.status === 'DISPUTED' ? 'Under audit'
      : earningRecord ? label(earningRecord.status) : ignored ? 'Offer declined' : order.status === 'DELIVERED' ? 'Delivery completed' : label(order.status);
  if (history) return <View style={[styles.card, styles.historyOrderCard, darkMode && styles.darkCard, ignored && styles.historyIgnoredCard]}>
    <View style={styles.cardTop}>
      <View style={styles.historyOrderHeading}>
        <Text style={[styles.cardTitle, darkMode && styles.darkText]}>{text(order.publicId, 'Order unavailable')}</Text>
        <Text style={[styles.historyAcceptedText, darkMode && styles.darkMuted]}>{dateTime(order.deliveryAssignments?.[0]?.assignedAt || order.updatedAt || order.createdAt)}</Text>
      </View>
      <View style={styles.historyStatusRow}>
        {earningRecord?.status === 'DISPUTED' && <Text style={[styles.historyDisputeBadge, darkMode && styles.historyDisputeBadgeDark]}>Dispute review</Text>}
        <Text style={[styles.status, styles.historyStatus, darkMode && styles.darkStatus]}>{ignored ? 'Ignored' : order.status === 'DELIVERED' ? 'Delivered' : label(order.status)}</Text>
        {earnedAmount != null ? <Text style={[styles.historyAmount, darkMode && styles.darkText]}>{money(earningRecord?.currency || 'INR', earnedAmount)}</Text> : null}
      </View>
    </View>
    <View style={styles.historyRouteLine}>
      <View style={[styles.routeDot, darkMode && styles.darkNested]}><Text style={styles.routeNumber}>1</Text></View>
      <Text style={[styles.historyRouteText, darkMode && styles.darkText]} numberOfLines={1}>{pickup?.name || 'Pickup pharmacy'}{pickup?.area ? `, ${pickup.area}` : ''}</Text>
    </View>
    <View style={styles.historyRouteLine}>
      <View style={[styles.routeDot, darkMode && styles.darkNested]}><Text style={styles.routeNumber}>2</Text></View>
      <Text style={[styles.historyRouteText, darkMode && styles.darkText]} numberOfLines={1}>{order.customer?.name || 'Customer'}{dropoff ? ` · ${dropoff}` : ''}</Text>
    </View>
    <View style={styles.historyFooter}>
      <Pressable accessibilityRole="button" style={styles.secondary} onPress={onDetails}><Text style={styles.secondaryText}>View summary</Text></Pressable>
      <Text style={[styles.historySettlement, darkMode && styles.darkMuted]}>{settlementStatus}</Text>
    </View>
  </View>;
  const fee = order.deliveryCharge ?? order.deliveryFee;
  const transit = ['PICKED_UP', 'OUT_FOR_DELIVERY', 'IN_DELIVERY'].includes(order.status);
  const nextAddress = transit ? dropoff : [pickup?.name, pickup?.addressLine1, pickup?.area, pickup?.city].filter(Boolean).join(', ');
  if (expandedOrder !== order.id) return (
    <View style={[styles.deliveryPaper, openPoolRequest && styles.offerPaper, darkMode && styles.darkCard]}>
      <View style={styles.summaryHeading}>
        <View style={styles.summaryBadgeRow}><View style={styles.summaryPackageIcon}><NavigationIcon name="delivery" color={C.green} /></View><Text style={[styles.status, openPoolRequest && styles.offerBadge]}>{openPoolRequest ? 'Awaiting pickup' : label(order.status)}</Text></View>
        <Text style={[styles.body, darkMode && styles.darkMuted]}>{order.publicId}</Text>
      </View>
      <View style={styles.summaryBody}>
        <View style={styles.routeSummary} accessibilityLabel="Delivery route">
          <View style={styles.routeRail} accessible={false}><View style={styles.routeMarker} /><View style={styles.routeConnector} /><View style={styles.routeEnd} /></View>
          <View style={styles.routeStops}>
            <View><Text style={[styles.summaryStopTitle, darkMode && styles.darkText]}>Pharmacy (pickup)</Text><Text numberOfLines={2} style={[styles.summaryStopDetail, darkMode && styles.darkMuted]}>{pickupAddress || 'Pickup details unavailable'}</Text></View>
            <View><Text style={[styles.summaryStopTitle, darkMode && styles.darkText]}>Customer (drop-off)</Text><Text numberOfLines={2} style={[styles.summaryStopDetail, darkMode && styles.darkMuted]}>{dropoff || 'Address unavailable'}</Text></View>
          </View>
        </View>
        {order.deliveryDistanceKm != null && <View style={styles.summaryDistance}><Text style={[styles.summaryDistanceValue, darkMode && styles.darkText]}>{`${order.deliveryDistanceKm} km`}</Text><Text style={[styles.summaryDistanceLabel, darkMode && styles.darkMuted]}>Distance</Text></View>}
      </View>
      {order.requiresTemperatureControl && <Text style={styles.warning}>Temperature-controlled package</Text>}
      {openPoolRequest && <Text style={[styles.summaryFee, darkMode && styles.darkMuted]}>Delivery fee · {fee == null ? '—' : money('INR', fee)}</Text>}
      <View style={styles.summaryActions}>
        {openPoolRequest ? <>
          <Pressable accessibilityRole="button" disabled={busy} style={styles.secondary} onPress={() => onDecision(order, 'reject')}><Text style={styles.secondaryText}>Skip</Text></Pressable>
          {hasActiveDelivery
            ? <Pressable accessibilityRole="button" style={[styles.primary, styles.summaryAction]} onPress={() => onDecision(order, 'accept')}><Text style={styles.primaryText}>{`Open ${activeDeliveryPublicId || 'active delivery'} to continue`}</Text></Pressable>
            : <View style={styles.summaryAccept}><SlideToAccept disabled={busy} darkMode={darkMode} onAccept={() => onDecision(order, 'accept')} /></View>}
        </> : <>
          {!hasAssignment && <Pressable accessibilityRole="button" accessibilityState={{ expanded: false }} style={[styles.secondary, styles.summaryAction]} onPress={() => setExpandedOrder(order.id)}><Text style={styles.secondaryText}>Details</Text></Pressable>}
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: false }} style={[styles.primary, styles.summaryAction]} onPress={() => transit || !nextAddress ? setExpandedOrder(order.id) : onMaps(nextAddress)}>
            <Text style={styles.primaryText}>{transit ? 'Continue delivery' : nextAddress ? 'Open maps' : 'View delivery'}</Text>
          </Pressable>
        </>}
      </View>
    </View>
  );
  return <View style={[styles.card, styles.deliveryPaper, openPoolRequest && styles.offerPaper, darkMode && styles.darkCard]}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: true }} style={styles.collapseDelivery} onPress={() => setExpandedOrder('')}><Text style={styles.link}>Hide details ↑</Text></Pressable>
    <View style={styles.cardTop}>
      <View>
        <Text style={[styles.routeLabel, darkMode && styles.darkMuted]}>{openPoolRequest ? 'DELIVERY OFFER' : 'DELIVERY'}</Text>
        <Text style={[styles.cardTitle, darkMode && styles.darkText]}>{text(order.publicId, 'Order unavailable')}</Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {order.requiresTemperatureControl ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}><MobileIcon name="thermometer" size={12} color="#087d83" /><Text style={{ fontSize: 9, color: '#087d83', fontWeight: '700' }}>Cold</Text></View> : null}
        <Text style={[styles.status, history && styles.historyStatus]}>{ignored ? 'Ignored' : history && order.status === 'DELIVERED' ? 'Delivered' : label(order.status)}</Text>
      </View>
    </View>
    {!history && <View style={[styles.orderMetaRow, darkMode && styles.darkNested]}>
      <View style={styles.orderMetaCell}><Text style={[styles.orderMetaLabel, darkMode && styles.darkMuted]}>PHARMACY</Text><Text numberOfLines={1} style={[styles.orderMetaValue, darkMode && styles.darkText]}>{pickup?.name || 'Partner pharmacy'}</Text></View>
      <View style={styles.orderMetaCell}><Text style={[styles.orderMetaLabel, darkMode && styles.darkMuted]}>FEE</Text><Text style={[styles.orderMetaValue, darkMode && styles.darkText]}>{order.deliveryCharge == null && order.deliveryFee == null ? '—' : money('INR', order.deliveryCharge ?? order.deliveryFee)}</Text></View>
      <View style={styles.orderMetaCell}><Text style={[styles.orderMetaLabel, darkMode && styles.darkMuted]}>DISTANCE</Text><Text style={[styles.orderMetaValue, darkMode && styles.darkText]}>{order.deliveryDistanceKm != null ? `${order.deliveryDistanceKm} km` : '—'}</Text></View>
    </View>}
    {order.handlingInstructions ? (
      <Text style={styles.warning}>Handling: {order.handlingInstructions}</Text>
    ) : null}
    <Text style={[styles.body, history && styles.historyAcceptedText, darkMode && styles.darkMuted]}>{history ? `${ignored ? 'Offer declined' : 'Accepted'} ${dateTime(order.deliveryAssignments?.[0]?.assignedAt || order.updatedAt || order.createdAt)}` : `${ignored ? 'Offer declined' : assignmentStatus === 'ASSIGNED' ? 'Offer received' : hasAssignment ? 'Accepted' : 'Available'} ${dateTime(order.deliveryAssignments?.[0]?.assignedAt || order.createdAt)}`}</Text>
    <OrderInfo order={order} onMaps={onMaps} />
    {!history && hasAssignment && !['FAILED_DELIVERY', 'CANCELLED'].includes(order.status) && <View style={styles.progressRow} accessibilityLabel="Delivery progress">
      {(['Assigned', 'Picked up', 'Out for delivery', 'Delivered'] as const).map((step, index) => {
        const currentStep = ['OUT_FOR_DELIVERY', 'IN_DELIVERY'].includes(order.status) ? 2 : order.status === 'PICKED_UP' ? 1 : order.status === 'DELIVERED' ? 3 : 0;
        return <View key={step} style={styles.progressStep} accessibilityState={{ selected: index === currentStep }}>
          <View style={[styles.progressDot, index <= currentStep && styles.progressDotActive]} />
          <Text numberOfLines={1} style={[styles.progressLabel, index <= currentStep && styles.progressLabelActive]}>{step}</Text>
        </View>;
      })}
    </View>}
    <View style={styles.buttonRow}>
      {!hasAssignment && order.status !== 'READY' && <Pressable style={styles.secondary} onPress={onDetails}>
        <Text style={styles.secondaryText}>{history ? 'View summary' : 'View details'}</Text>
      </Pressable>}
      {!history && openPoolRequest && (
        <>
          <Pressable disabled={busy} style={styles.secondary} onPress={() => onDecision(order, 'reject')}>
            <Text style={styles.secondaryText}>Decline</Text>
          </Pressable>
          {hasActiveDelivery
            ? <Primary title={`Open ${activeDeliveryPublicId || 'active delivery'} to complete`} busy={false} onPress={() => onDecision(order, 'accept')} />
            : <SlideToAccept disabled={busy} darkMode={darkMode} onAccept={() => onDecision(order, 'accept')} />}
        </>
      )}
      {!history && ['READY', 'READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'DELIVERY_ACCEPTED'].includes(order.status) && assignmentStatus === 'ACCEPTED' && (
        <Primary title="Confirm arrival at pharmacy" busy={busy} onPress={() => onStatus(order, 'IN_DELIVERY')} />
      )}
      {!history && ['READY', 'READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'DELIVERY_ACCEPTED'].includes(order.status) && assignmentStatus === 'ARRIVED_AT_PHARMACY' && (
        <Primary title="Inspect & confirm handover" busy={busy} onPress={() => onPickup(order)} />
      )}
      {!history && order.status === 'PICKED_UP' && (
        <Primary title="Start delivery" busy={busy} onPress={() => onStatus(order, 'OUT_FOR_DELIVERY')} />
      )}
      {!history && ['OUT_FOR_DELIVERY', 'IN_DELIVERY'].includes(order.status) && (
        <>
          <Pressable style={[styles.secondary, tracking && styles.trackingActiveButton]} disabled={tracking} onPress={() => onTrack(order)}>
            <Text style={[styles.secondaryText, tracking && styles.trackingActiveText]}>{tracking ? 'Location sharing active' : 'Share location'}</Text>
          </Pressable>
          <Primary title="Verify handoff code" busy={busy} onPress={() => onStatus(order, 'DELIVERED')} />
        </>
      )}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  darkScreen: { backgroundColor: '#091c26' },
  darkContent: { backgroundColor: '#091c26' },
  darkSurface: { backgroundColor: '#091c26', borderColor: '#28505a' },
  darkHero: { backgroundColor: '#122c35', borderColor: '#28505a' },
  darkCard: { backgroundColor: '#122c35', borderColor: '#28505a' },
  darkNotificationBell: { backgroundColor: '#122c35', borderColor: '#28505a' },
  darkNotificationBellActive: { backgroundColor: '#1a4549', borderColor: '#3b7780' },
  darkNested: { backgroundColor: '#1a4549', borderColor: '#28505a' },
  darkInput: { borderColor: '#28505a', backgroundColor: '#0d2530', color: '#edf9fb' },
  darkButton: { borderColor: '#28505a', backgroundColor: '#0d2530' },
  darkButtonText: { color: '#f5f5f5' },
  darkBottomNav: { borderColor: '#28505a', backgroundColor: 'rgba(9,28,38,0.97)' },
  darkNavActive: { color: '#64d8cf', fontWeight: '800' },
  darkText: { color: '#edf9fb' },
  darkMuted: { color: '#a8c0c4' },
  androidContent: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 104, gap: 16 },
  authPanel: { width: '100%', gap: 12, padding: 22, borderWidth: 1, borderColor: C.border, borderRadius: 24, backgroundColor: '#fff', elevation: Platform.OS === 'android' ? 2 : 0 },
  androidBrandTitle: { fontSize: 18 },
  androidBrandSubtitle: { fontSize: 9, letterSpacing: 1.1 },
  androidTopActions: { gap: 6 },
  headerAvailability: { minHeight: 34, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, borderRadius: 18, backgroundColor: '#e8f3f5' },
  headerAvailabilityOnline: { backgroundColor: '#ddf3f2' },
  headerAvailabilityDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#96aeb3' },
  headerAvailabilityDotOnline: { backgroundColor: '#16b9aa' },
  headerAvailabilityText: { color: '#617a82', fontSize: 10, fontWeight: '700' },
  headerAvailabilityTextOnline: { color: C.green },
  dashboardMeta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  availabilityTitleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 5 },
  availabilityEarnings: { color: C.green, fontSize: 12, fontWeight: '700' },
  activeStopSection: { gap: 6 },
  activeStopHeading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  activeStopBadge: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 8, backgroundColor: C.green, color: '#fff', fontSize: 10, fontWeight: '800' },
  activeStopBadgeDark: { backgroundColor: '#1a4549' },
  activeStopStatus: { fontSize: 11 },
  activeStopReference: { color: C.ink, fontSize: 17, fontWeight: '800' },
  statTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  statIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' },
  statIconHighlighted: { backgroundColor: '#ddf3f2' },
  statIconWarning: { backgroundColor: '#fff2c9' },
  statIconText: { color: C.green, fontSize: 16, fontWeight: '700' },
  statHighlighted: { borderWidth: 1, borderColor: '#a5d9d8', padding: 13 },
  statHighlightedDark: { borderWidth: 1, borderColor: '#2d6870', backgroundColor: '#122c35' },
  statWarning: { borderWidth: 1, borderColor: '#f1d36c', padding: 13, backgroundColor: '#fffaf0' },
  statWarningDark: { borderWidth: 1, borderColor: '#665019', backgroundColor: '#251f12' },
  statValueHighlighted: { color: C.green },
  statValueWarning: { color: '#9a4c18' },
  safe: { flex: 1, backgroundColor: '#fff' }, app: { flex: 1, backgroundColor: C.bg }, splash: { flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', padding: 24 }, splashImage: { width: 190, height: 150 }, splashLoader: { position: 'absolute', bottom: 48, alignItems: 'center', gap: 8 }, brand: { marginTop: 11, color: C.green, fontSize: 31, fontWeight: '900', letterSpacing: 3 }, tagline: { marginTop: 4, color: '#617a82', fontSize: 13, fontWeight: '600' },
  auth: { flex: 1, backgroundColor: C.bg }, keyboardContainer: { flex: 1 }, authContent: { width: '100%', maxWidth: 480, alignSelf: 'center', flexGrow: 1, justifyContent: 'flex-start', paddingHorizontal: 24, paddingTop: 30, paddingBottom: 36, gap: 12 }, authContentCentered: { justifyContent: 'center', paddingTop: 24 }, authLogo: { alignSelf: 'center', width: 92, height: 82, marginBottom: 5 }, eyebrow: { color: C.green, fontSize: 9, fontWeight: '800', letterSpacing: 1.35 }, authEyebrow: { alignSelf: 'stretch', textAlign: 'center' }, authTitle: { color: C.ink, textAlign: 'center', fontSize: 26, fontWeight: '800' }, authSubtitle: { marginTop: -7, marginBottom: 10, color: C.muted, textAlign: 'center', fontSize: 12 }, fieldLabel: { color: '#617a82', fontSize: 11, fontWeight: '700' }, input: { minHeight: 46, paddingHorizontal: 12, borderWidth: 1, borderColor: '#d9e8eb', borderRadius: 8, backgroundColor: '#fff', color: C.ink }, authFoot: { marginTop: 4, color: '#788d93', textAlign: 'center', fontSize: 10 }, authSwitch: { alignItems: 'center', gap: 7, marginTop: 4 }, authSwitchPrompt: { color: C.muted, fontSize: 10 }, authSwitchButton: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 18, borderWidth: 1, borderColor: C.green, borderRadius: 8, backgroundColor: C.soft }, authSwitchAction: { color: C.green, fontSize: 11, fontWeight: '800' },
  topbar: { height: 58, paddingHorizontal: 17, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#fff', borderBottomWidth: StyleSheet.hairlineWidth, borderColor: C.border }, androidTopbar: { height: 64, elevation: 2, borderBottomWidth: 0 }, brandSmall: { flexDirection: 'row', alignItems: 'center', gap: 9 }, logoTile: { width: 39, height: 39, borderRadius: 10, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' }, topLogo: { width: 40, height: 40 }, brandSmallText: { color: C.ink, fontSize: 16, fontWeight: '900', letterSpacing: .1 }, brandSmallSub: { marginTop: 2, color: '#718990', fontSize: 7, fontWeight: '800', letterSpacing: 1.15 }, topActions: { flexDirection: 'row', alignItems: 'center', gap: 10 }, notificationBell: { position: 'relative', width: 36, height: 36, borderRadius: 18, backgroundColor: '#fff', borderWidth: 1, borderColor: '#d9e8eb', alignItems: 'center', justifyContent: 'center' }, notificationBellActive: { backgroundColor: C.soft, borderColor: C.green }, bellIcon: { fontSize: 16, color: '#617a82' }, bellIconActive: { color: C.green }, notificationDot: { position: 'absolute', top: -3, right: -3, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: '#e74c3c', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 }, notificationDotText: { color: '#fff', fontSize: 8, fontWeight: '800', lineHeight: 10 }, avatar: { position: 'relative', overflow: 'visible', width: 36, height: 36, borderRadius: 20, backgroundColor: C.soft, borderWidth: 1, borderColor: '#d9ebdf', alignItems: 'center', justifyContent: 'center' }, avatarActive: { backgroundColor: C.green, borderColor: C.green }, avatarText: { color: C.green, fontWeight: '800', fontSize: 13 }, avatarTextActive: { color: '#fff' }, headerOnlineDot: { position: 'absolute', right: -1, bottom: -1, width: 11, height: 11, borderWidth: 2, borderColor: '#fff', borderRadius: 6, backgroundColor: '#96aeb3' }, headerOnlineDotActive: { backgroundColor: '#16b9aa' },   content: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 104, gap: 10 }, pageSections: { gap: 10 }, headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, earningsHeading: { flex: 1, gap: 2 }, title: { marginTop: 4, color: C.ink, fontSize: 24, fontWeight: '800' }, subtitle: { marginTop: 4, color: C.muted, fontSize: 11, lineHeight: 17 }, refresh: { width: 38, height: 38, borderRadius: 9, backgroundColor: '#fff', borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center' }, link: { color: C.green, fontSize: 11, fontWeight: '700' },
  refreshGlyph: { color: C.green, fontSize: 20, fontWeight: '700', lineHeight: 24, textAlign: 'center' },
  darkLogoTile: { backgroundColor: '#000' },
  deliveryLogoTile: { width: 44, height: 44, borderRadius: 0, backgroundColor: 'transparent' },
  deliveryTopLogo: { width: 44, height: 44 },
  offlineBadge: { minHeight: 30, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, borderRadius: 15, backgroundColor: '#fbefee' },
  offlineDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#c16b5b' },
  offlineBadgeText: { color: '#b64640', fontSize: 10, fontWeight: '700' },
  offlineNotice: { gap: 4, padding: 12, borderWidth: 1, borderColor: '#f0d7a4', borderRadius: 9, backgroundColor: '#fff8e6' },
  offlineNoticeTitle: { color: '#72591d', fontSize: 12, fontWeight: '800' },
  offlineNoticeText: { color: '#72591d', fontSize: 11, lineHeight: 16 },
  trackingActiveNotice: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 11, borderRadius: 8, backgroundColor: C.soft },
  trackingActiveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#16b9aa' },
  trackingActiveButton: { backgroundColor: C.soft, borderColor: '#cde3d5' },
  trackingActiveText: { color: C.green, fontSize: 11, fontWeight: '700' },
  earningsNotEnabled: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 16, borderWidth: 1, borderColor: C.border, borderRadius: 12, backgroundColor: '#fff' },
  earningsNotEnabledCopy: { flex: 1, alignItems: 'flex-start', gap: 8 },
  earningsSummaryCard: { gap: 8, padding: 16, borderRadius: 16, backgroundColor: C.green },
  earningsSummaryTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  earningsSummaryLabel: { color: '#64d8cf', fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  earningsSummaryBadge: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.16)', color: '#e5f4eb', fontSize: 10, fontWeight: '700' },
  earningsSummaryAmount: { color: '#fff', fontSize: 29, fontWeight: '800' },
  earningsSummaryDivider: { height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.22)' },
  earningsSummaryMetrics: { flexDirection: 'row', gap: 8 },
  earningsSummaryMetric: { flex: 1, gap: 5, paddingRight: 6 },
  earningsSummaryMetricLabel: { color: '#64d8cf', fontSize: 10, fontWeight: '700' },
  earningsSummaryMetricValue: { color: '#fff', fontSize: 13, fontWeight: '800' },
  earningsSummaryMonth: { color: '#a2e5db' },
  earningsChartHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  earningsChartCaption: { color: C.green, fontSize: 11, fontWeight: '600' },
  payoutHistoryList: { gap: 4, marginTop: 4 },
  payoutHistoryRow: { minHeight: 58, marginTop: 5, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, paddingVertical: 8, borderWidth: 1, borderBottomWidth: 1, borderColor: '#d9e8eb', borderRadius: 15, backgroundColor: '#fff' },
  payoutHistoryRowDark: { borderColor: '#28505a', backgroundColor: '#122c35' },
  payoutHistoryIcon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: C.soft },
  payoutHistoryIconDark: { backgroundColor: '#1a4549' },
  payoutHistoryIconText: { color: C.green, fontSize: 20, fontWeight: '800' },
  payoutHistoryCopy: { flex: 1, gap: 3 },
  payoutHistoryTitle: { color: C.ink, fontSize: 14, fontWeight: '700' },
  payoutHistoryReference: { color: C.muted, fontSize: 11 },
  payoutHistoryDate: { color: C.muted, fontSize: 10 },
  payoutHistoryAmountWrap: { alignItems: 'flex-end', gap: 4 },
  payoutHistoryAmount: { color: C.green, fontSize: 14, fontWeight: '800' },
  payoutHistoryAmountDark: { color: '#8bd3aa' },
  payoutHistoryStatus: { color: C.muted, fontSize: 10 },
  earningDetailsOverlay: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  earningDetailsScrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.58)' },
  earningDetailsSheet: { width: '100%', maxWidth: 400, maxHeight: '86%', gap: 14, padding: 18, borderWidth: 1, borderColor: C.border, borderRadius: 24, backgroundColor: '#fff', elevation: 24, shadowColor: '#000', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.24, shadowRadius: 24 },
  verificationOverlay: { flex: 1 },
  verificationScrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.58)' },
  verificationKeyboard: { flex: 1, justifyContent: 'center', paddingHorizontal: 18 },
  verificationScrollContent: { flexGrow: 1, justifyContent: 'center', paddingVertical: 24 },
  verificationSheet: { width: '100%', maxWidth: 400, alignSelf: 'center', gap: 14, padding: 20, borderWidth: 1, borderColor: C.border, borderRadius: 24, backgroundColor: '#fff', elevation: 24, shadowColor: '#000', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.24, shadowRadius: 24 },
  verificationHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  verificationHeaderCopy: { flex: 1, gap: 3 },
  verificationCodeInput: { minHeight: 58, textAlign: 'center', fontSize: 24, fontWeight: '800', letterSpacing: 8 },
  earningDetailsHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  earningDetailsHeaderCopy: { flex: 1, gap: 3 },
  earningDetailsTitle: { color: C.ink, fontSize: 18, fontWeight: '800' },
  earningDetailsSubtitle: { color: C.muted, fontSize: 12 },
  earningDetailsClose: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: C.soft },
  earningDetailsCloseDark: { backgroundColor: '#252525' },
  earningDetailsCloseText: { color: C.green, fontSize: 22, lineHeight: 25 },
  earningDetailsSummary: { minHeight: 70, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingHorizontal: 14, borderRadius: 16, backgroundColor: '#eff8f9' },
  earningDetailsSummaryDark: { backgroundColor: '#1a4549' },
  earningDetailsAmount: { color: C.ink, fontSize: 24, fontWeight: '800' },
  earningDetailsScroll: { flexShrink: 1, maxHeight: 320 },
  earningDetailsRows: { paddingBottom: 4 },
  earningDetailsRow: { minHeight: 43, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: C.border },
  earningDetailsRowDark: { borderColor: '#292f2b' },
  earningDetailsLabel: { width: '36%', color: C.muted, fontSize: 11 },
  earningDetailsValue: { flex: 1, flexShrink: 1, minWidth: 0, color: C.ink, fontSize: 12, fontWeight: '600', textAlign: 'right' },
  earningDetailsActions: { flexDirection: 'row', gap: 10, marginTop: 2 },
  earningDetailsDisputeButton: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, borderRadius: 14, backgroundColor: C.green },
  earningDetailsDisputeText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  earningDetailsCloseButton: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, borderWidth: 1, borderColor: C.border, borderRadius: 14, backgroundColor: C.soft },
  earningDetailsCloseButtonDark: { borderColor: '#28505a', backgroundColor: '#171f1a' },
  earningDetailsCloseButtonText: { color: C.green, fontSize: 13, fontWeight: '700' },
  notificationOverlay: { flex: 1, justifyContent: 'flex-end' },
  notificationScrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(24,35,30,0.42)' },
  notificationDialog: { width: '100%', maxHeight: '82%', paddingHorizontal: 20, paddingTop: 10, paddingBottom: 22, borderTopLeftRadius: 26, borderTopRightRadius: 26, backgroundColor: '#fff', elevation: 24, shadowColor: '#172d23', shadowOffset: { width: 0, height: -8 }, shadowOpacity: 0.2, shadowRadius: 20 },
  notificationMenuHandle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: '#d9e8eb', marginBottom: 18 },
  notificationMenuHeading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  notificationMenuIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' },
  notificationMenuTitle: { color: C.ink, fontSize: 19, fontWeight: '800' },
  notificationMenuSubtitle: { color: C.muted, fontSize: 12, marginTop: 2 },
  notificationMenuClose: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f2f8fa' },
  notificationMenuCloseText: { color: C.ink, fontSize: 24, lineHeight: 27 },
  notificationMenuSummary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 22, marginBottom: 12 },
  notificationMenuSectionTitle: { color: C.ink, fontSize: 15, fontWeight: '800' },
  notificationMenuCount: { color: C.green, fontSize: 11, fontWeight: '700', backgroundColor: C.soft, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, overflow: 'hidden' },
  notificationMenuCountDark: { color: '#64d8cf', backgroundColor: '#1a4549' },
  notificationMenuList: { flexShrink: 1 }, notificationMenuListContent: { gap: 10, paddingBottom: 4 },
  notificationSuccessIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' },
  historyHeading: { gap: 2, marginBottom: 5 },
  historyOrderHeading: { flex: 1, gap: 4 },
  historyStatusRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  historyDisputeBadge: { paddingHorizontal: 8, paddingVertical: 5, borderRadius: 14, backgroundColor: '#fff2c9', color: '#8a4c13', fontSize: 10, fontWeight: '700' },
  historyDisputeBadgeDark: { backgroundColor: '#332a16', color: '#ffe08a' },
  historyAmount: { color: C.ink, fontSize: 14, fontWeight: '800' },
  historyRouteLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  historyRouteText: { flex: 1, color: C.ink, fontSize: 13, fontWeight: '600' },
  historyFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 2 },
  historySettlement: { color: C.muted, fontSize: 11, fontWeight: '600' },
  historyIgnoredCard: { borderWidth: 1, borderColor: '#f1d36c' },
  darkStatus: { color: '#64d8cf', backgroundColor: '#1a4549' },
  profileTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 2 },
  profileBack: { minHeight: 36, paddingHorizontal: 12, borderWidth: 1, borderColor: C.border, borderRadius: 12, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  profileBackText: { color: C.ink, fontSize: 11, fontWeight: '700' },
  profilePhotoFooter: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingTop: 4 },
  profilePhotoHint: { flex: 1 },
  profileSupportRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  profileSupportCopy: { flex: 1, gap: 2 },
  profileSupportButton: { minWidth: 76, minHeight: 44, paddingHorizontal: 14, borderRadius: 14, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' },
  profileAccountBadge: { alignSelf: 'flex-start', marginTop: 6, paddingHorizontal: 9, paddingVertical: 6, borderRadius: 16, backgroundColor: '#ddf3f2', color: C.green, fontSize: 10, fontWeight: '700' },
  profileAccountBadgeDark: { backgroundColor: '#1a4549', color: '#64d8cf' },
  historySearchInput: { minHeight: 40 },
  historyOrderCard: { gap: 12, padding: 16, borderWidth: 1, borderColor: '#e2ece5', borderRadius: 18, backgroundColor: '#fff' },
  historyStatus: { backgroundColor: '#ddf3f2' },
  historyAcceptedText: { fontSize: 10 },
  profileMenuOverlay: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  androidProfileMenuOverlay: { alignItems: 'stretch', justifyContent: 'flex-end', paddingHorizontal: 0 },
  profileMenuScrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(9,28,38,0.46)' },
  profileMenuPanel: { width: '100%', maxWidth: 360, maxHeight: '86%', borderWidth: 1, borderColor: C.border, borderRadius: 24, backgroundColor: '#fff', elevation: 22, shadowColor: '#173a2b', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.22, shadowRadius: 20 },
  androidProfileMenuPanel: { width: '100%', maxWidth: '100%', maxHeight: '90%', borderWidth: 0, borderTopWidth: StyleSheet.hairlineWidth, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderBottomLeftRadius: 0, borderBottomRightRadius: 0, elevation: 24 },
  profileMenuPanelDark: { borderColor: '#28505a', backgroundColor: '#122c35' },
  profileMenuPanelContent: { padding: 16, gap: 12 },
  androidProfileMenuPanelContent: { paddingBottom: 28 },
  profileMenuHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 },
  profileMenuAvatar: { position: 'relative', width: Platform.OS === 'android' ? 64 : 56, height: Platform.OS === 'android' ? 64 : 56, borderRadius: 32, overflow: 'visible', backgroundColor: C.soft, borderWidth: 1, borderColor: '#a5d9d8', alignItems: 'center', justifyContent: 'center' },
  profileMenuAvatarDark: { backgroundColor: '#1a4549', borderColor: '#3b7780' },
  profileMenuAvatarImage: { width: '100%', height: '100%', borderRadius: 28 },
  profileMenuAvatarText: { color: C.green, fontSize: 21, fontWeight: '800' },
  profileMenuAvatarTextDark: { color: '#64d8cf' },
  profileMenuOnlineDot: { position: 'absolute', right: -1, bottom: -1, width: 12, height: 12, borderWidth: 2, borderColor: '#fff', borderRadius: 6, backgroundColor: '#96aeb3' },
  profileMenuOnlineDotActive: { backgroundColor: '#16b9aa' },
  profileMenuUser: { flex: 1, gap: 3 },
  profileMenuName: { color: C.ink, fontSize: Platform.OS === 'android' ? 18 : 16, fontWeight: '800' },
  profileMenuNameDark: { color: '#f5f5f5' },
  profileMenuEmail: { color: C.green, fontSize: Platform.OS === 'android' ? 13 : 10, fontWeight: '600' },
  profileMenuEmailDark: { color: '#64d8cf' },
  profileMenuStatusPill: { alignSelf: 'flex-start', minHeight: 21, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, borderRadius: 11, backgroundColor: C.soft },
  profileMenuStatusPillDark: { backgroundColor: '#1a4549' },
  profileMenuStatusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#96aeb3' },
  profileMenuStatusDotOnline: { backgroundColor: '#16b9aa' },
  profileMenuStatus: { color: C.green, fontSize: Platform.OS === 'android' ? 11 : 9, fontWeight: '600' },
  profileMenuStatusDark: { color: '#a8c0c4' },
  profileMenuClose: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' },
  profileMenuCloseDark: { backgroundColor: '#1a4549' },
  profileMenuCloseText: { color: C.green, fontSize: 21, lineHeight: 24 },
  profileMenuCloseTextDark: { color: '#edf9fb' },
  profileMenuDivider: { height: StyleSheet.hairlineWidth, backgroundColor: C.border },
  profileMenuDividerDark: { backgroundColor: '#28505a' },
  profileMenuOption: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 5 },
  profileMenuOptionIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' },
  profileMenuOptionIconDark: { backgroundColor: '#1a4549' },
  profileMenuRowIcon: { width: 22, color: C.green, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  profileMenuRowIconDark: { color: '#64d8cf' },
  profileMenuOptionCopy: { flex: 1, gap: 3 },
  profileMenuOptionTitle: { color: C.ink, fontSize: Platform.OS === 'android' ? 15 : 12, fontWeight: '700' },
  profileMenuOptionTitleDark: { color: '#edf9fb' },
  profileMenuChevron: { color: C.muted, fontSize: 19 },
  profileMenuChevronDark: { color: '#a8c0c4' },
  profileMenuAppearance: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 5, paddingVertical: 7, borderRadius: 14, backgroundColor: '#eff8f9' },
  profileMenuAppearanceDark: { backgroundColor: '#122c35' },
  profileMenuAppearanceToggle: { flexDirection: 'row', gap: 3, padding: 3, borderWidth: 1, borderColor: C.border, borderRadius: 13, backgroundColor: '#fff' },
  profileMenuAppearanceToggleDark: { borderColor: '#28505a', backgroundColor: '#0d2530' },
  profileMenuAppearanceButton: { minHeight: 27, paddingHorizontal: 7, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  profileMenuAppearanceButtonActive: { backgroundColor: C.soft },
  profileMenuAppearanceButtonActiveDark: { backgroundColor: '#1a4549' },
  profileMenuAppearanceButtonText: { color: C.muted, fontSize: 8, fontWeight: '600' },
  profileMenuAppearanceButtonTextDark: { color: '#a8c0c4' },
  profileMenuAppearanceButtonTextActive: { color: C.green },
  profileMenuAppearanceButtonTextActiveDark: { color: '#edf9fb' },
  notificationMenuHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  notificationPreview: { padding: 14, borderWidth: 1, borderColor: C.border, borderRadius: 16, backgroundColor: '#fff' },
  notificationPreviewContent: { gap: 6 },
  notificationPreviewTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  notificationPreviewDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.green },
  notificationPreviewTitle: { flex: 1, color: C.ink, fontSize: 14, fontWeight: '800' },
  notificationPreviewMessage: { color: C.muted, fontSize: 13, lineHeight: 19 },
  notificationPreviewFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 10 },
  notificationPreviewTime: { flex: 1, color: C.muted, fontSize: 11 },
  notificationClearButton: { minHeight: 38, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: C.soft },
  notificationPreviewUnread: { borderColor: '#a5d9d8', backgroundColor: '#f7fbfc' },
  notificationMenuEmpty: { minHeight: 116, alignItems: 'center', justifyContent: 'center', gap: 8 },
  notificationMore: { minHeight: 50, marginTop: 12, borderRadius: 14, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' },
  notificationMoreText: { color: '#fff', fontSize: 14, fontWeight: '800' },
  notificationClear: { minHeight: 44, marginTop: 12, paddingHorizontal: 10, borderWidth: 1, borderColor: C.border, borderRadius: 12, backgroundColor: '#f2f8fa', alignItems: 'center', justifyContent: 'center' },
  notificationPageHeading: { flexDirection: 'column', alignItems: 'stretch', gap: 8 },
  notificationPageActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 8 },
  notificationCardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  notificationUnread: { borderLeftWidth: 4, borderLeftColor: C.green, backgroundColor: '#fbfdfd' },
  notificationReadState: { color: C.muted, fontSize: 9, fontWeight: '700' },
  notificationUnreadState: { color: C.green },
  supportOrderOption: { minHeight: 44, paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: C.border, justifyContent: 'center', gap: 3 },
  supportAttachment: { minHeight: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  supportForm: { gap: 10, padding: 14, borderWidth: 1, borderColor: C.border, borderRadius: 10, backgroundColor: '#fff' },
  supportSelect: { minHeight: 44, paddingHorizontal: 12, borderWidth: 1, borderColor: '#d9e8eb', borderRadius: 8, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  supportSelectText: { color: '#30515a', fontSize: 11 },
  supportSelectArrow: { color: '#617a82', fontSize: 18 },
  supportDetails: { minHeight: 92, textAlignVertical: 'top', paddingTop: 12 },
  supportTicket: { gap: 10, padding: 14, borderWidth: 1, borderColor: C.border, borderRadius: 10, backgroundColor: '#fff' },
  supportTicketHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  orderMetaRow: { flexDirection: 'row', gap: 8, paddingVertical: 8, borderTopWidth: 1, borderBottomWidth: 1, borderColor: '#edf1ee' }, orderMetaCell: { flex: 1, gap: 3 }, orderMetaLabel: { color: '#91a6aa', fontSize: 8, fontWeight: '800', letterSpacing: .6 }, orderMetaValue: { color: C.ink, fontSize: 11, fontWeight: '700' },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 }, progressStep: { flex: 1, alignItems: 'center', gap: 4 }, progressDot: { width: 8, height: 8, borderRadius: 4, borderWidth: 1, borderColor: '#cbd5ce', backgroundColor: '#fff' }, progressDotActive: { borderColor: C.green, backgroundColor: C.green }, progressLabel: { color: C.muted, fontSize: 8, textAlign: 'center' }, progressLabelActive: { color: C.green, fontWeight: '700' },
  supportStatus: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 15, backgroundColor: '#fff5d8', color: '#72591d', fontSize: 9, fontWeight: '700' },
  supportStatusResolved: { backgroundColor: C.soft, color: C.green },
  supportResponse: { gap: 4, padding: 10, borderRadius: 8, backgroundColor: '#f2f8fa' },
  supportResponseLabel: { color: C.green, fontSize: 10, fontWeight: '700' },
  earningsUnavailable: { minHeight: 180, padding: 22, borderWidth: 1, borderColor: C.border, borderRadius: 10, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', gap: 10 },
  earningsEmptyIcon: { width: 38, height: 38, borderRadius: 19, overflow: 'hidden', backgroundColor: C.soft, color: C.green, textAlign: 'center', textAlignVertical: 'center', fontSize: 18, fontWeight: '700' },
  dashboardHero: { gap: 8, padding: Platform.OS === 'android' ? 18 : 15, borderWidth: Platform.OS === 'android' ? 0 : 1, borderColor: '#d9e8eb', borderRadius: Platform.OS === 'android' ? 20 : 13, backgroundColor: Platform.OS === 'android' ? '#fff' : '#eff8f9', elevation: Platform.OS === 'android' ? 1 : 0 },
  dashboardTitle: { marginTop: 3, fontSize: 21, lineHeight: 27 },
  headerActionAccessible: { width: 44, height: 44 },
  refreshAccessible: { width: 44, height: 44 },
  bottomNavAccessible: { height: 72, minHeight: 72, paddingHorizontal: 8, paddingTop: 5, paddingBottom: 5, borderWidth: 1, borderColor: '#d9e8eb', borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.98)', shadowColor: '#075c65', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.12, shadowRadius: 18, elevation: 14, position: 'absolute', left: 16, right: 16, bottom: Platform.OS === 'ios' ? 24 : 14 },
  androidBottomNavAccessible: { height: 74, minHeight: 74, paddingHorizontal: 8, paddingTop: 5, paddingBottom: 5, borderWidth: 1, borderColor: '#d9e8eb', borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.98)', shadowColor: '#075c65', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.12, shadowRadius: 14, elevation: 8, left: 14, right: 14, bottom: 10 },
  androidNavIconIndicator: { minWidth: 44, minHeight: 30, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 16, backgroundColor: '#ddf3f2', alignItems: 'center', justifyContent: 'center' },
  androidNavIconIndicatorDark: { backgroundColor: '#1a4549' },
  nurseBottomNav: { left: undefined, right: undefined, width: 220, alignSelf: 'center' },
  navButtonAccessible: { minHeight: 54, justifyContent: 'center', gap: 3, borderRadius: 18 },
  partnerTabInner: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center', gap: mobileDesignTokens.layout.tabItemGap },
  navIconAccessible: { fontSize: 20 },
  navIconWrap: { position: 'relative', alignItems: 'center', justifyContent: 'center' },
  navOfferCount: { position: 'absolute', top: -6, right: -10, minWidth: 17, height: 17, paddingHorizontal: 3, borderRadius: 9, borderWidth: 1, borderColor: '#fff', backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' },
  navOfferCountDark: { borderColor: '#122c35', backgroundColor: '#64d8cf' },
  navOfferCountText: { color: '#fff', fontSize: 8, lineHeight: 10, fontWeight: '900' },
  navOfferCountTextDark: { color: '#091c26' },
  slideAcceptTrack: { width: '100%', height: 56, padding: 4, position: 'relative', justifyContent: 'center', borderWidth: 1, borderColor: '#a5d9d8', borderRadius: 15, backgroundColor: '#eff8f9', overflow: 'hidden' },
  slideAcceptTrackDark: { borderColor: '#3b7780', backgroundColor: '#122c35' },
  slideAcceptDisabled: { opacity: 0.55 },
  slideAcceptText: { alignSelf: 'center', color: C.green, fontSize: 13, fontWeight: '700' },
  slideAcceptTextDark: { color: '#64d8cf' },
  slideAcceptThumb: { position: 'absolute', left: 4, width: 44, height: 44, borderRadius: 13, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center', elevation: 2 },
  slideAcceptArrow: { color: '#fff', fontSize: 26, fontWeight: '500', lineHeight: 28 },
  handoverIntegrity: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderWidth: 1, borderColor: C.border, borderRadius: 8, backgroundColor: C.bg },
  handoverIntegrityDark: { borderColor: '#383838', backgroundColor: '#171717' },
  navLabelRow: { width: '100%', minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3 },
  navLabelAccessible: { flexShrink: 1, textAlign: 'center', fontSize: 10 },
  compactFilterLabel: { minWidth: 0, flexShrink: 1, textAlign: 'center', fontSize: 11 },
  showMore: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
  dashboardWelcome: { flex: 1, minWidth: 0 },
  dashboardDate: { color: '#617a82', fontSize: 11, fontWeight: '700' },
  availabilityOnline: { borderColor: '#cbe9e6', backgroundColor: '#f7fbfc' },
  availabilityCopy: { flex: 1, minWidth: 0 },
  offerCount: { paddingHorizontal: 9, paddingVertical: 6, borderRadius: 15, backgroundColor: C.soft, color: C.green, fontSize: 10, fontWeight: '700' },
  loadingInline: { minHeight: 72, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  offerEmpty: { minHeight: 52, justifyContent: 'center', gap: 5 },
  availability: { minHeight: Platform.OS === 'android' ? 76 : 68, paddingHorizontal: 16, paddingVertical: 14, borderWidth: Platform.OS === 'android' ? 0 : 1, borderColor: C.border, borderRadius: Platform.OS === 'android' ? 16 : 10, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', elevation: Platform.OS === 'android' ? 1 : 0 }, availabilityLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingRight: 8 }, dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#96aeb3' }, dotOnline: { backgroundColor: '#16b9aa' }, availabilityTitle: { color: C.ink, fontSize: Platform.OS === 'android' ? 16 : 13, fontWeight: '700' }, availabilityText: { marginTop: 4, color: C.muted, fontSize: Platform.OS === 'android' ? 13 : 11, lineHeight: Platform.OS === 'android' ? 18 : 16 }, statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, stat: { width: '48%', minHeight: Platform.OS === 'android' ? 100 : 88, padding: 14, borderWidth: Platform.OS === 'android' ? 0 : 1, borderColor: C.border, borderRadius: Platform.OS === 'android' ? 16 : 10, backgroundColor: '#fff', elevation: Platform.OS === 'android' ? 1 : 0 }, statValue: { color: C.ink, fontSize: 23, fontWeight: '800' }, statLabel: { marginTop: 4, color: C.muted, fontSize: Platform.OS === 'android' ? 12 : 10, lineHeight: Platform.OS === 'android' ? 17 : 15 }, sectionHead: { marginTop: 8, marginBottom: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, sectionTitle: { marginTop: 4, color: C.ink, fontSize: Platform.OS === 'android' ? 18 : 16, fontWeight: '700' },
  card: { gap: Platform.OS === 'android' ? 14 : 10, padding: Platform.OS === 'android' ? 16 : 14, borderWidth: Platform.OS === 'android' ? 0 : 1, borderColor: C.border, borderRadius: Platform.OS === 'android' ? 16 : 11, backgroundColor: '#fff', elevation: Platform.OS === 'android' ? 1 : 0 }, cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }, cardTitle: { color: C.ink, fontSize: Platform.OS === 'android' ? 16 : 14, fontWeight: '700' }, body: { color: '#617a82', fontSize: Platform.OS === 'android' ? 14 : 11, lineHeight: Platform.OS === 'android' ? 20 : 17 }, status: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, backgroundColor: C.soft, color: C.green, fontSize: Platform.OS === 'android' ? 12 : 10, fontWeight: '700' }, route: { flexDirection: 'row', gap: 12, paddingTop: 6 }, routeDot: { width: 24, height: 24, borderRadius: 12, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' }, routeNumber: { color: C.green, fontSize: 11, fontWeight: '800' }, routeInfo: { flex: 1, gap: 5 }, routeLabel: { color: '#91a6aa', fontSize: Platform.OS === 'android' ? 10 : 8, fontWeight: '800', letterSpacing: 1 }, buttonRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, primary: { minHeight: 52, paddingHorizontal: 16, paddingVertical: 12, borderRadius: Platform.OS === 'android' ? 14 : 8, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center', elevation: Platform.OS === 'android' ? 2 : 0 }, primaryText: { color: '#fff', fontSize: Platform.OS === 'android' ? 14 : 11, fontWeight: '700', textAlign: 'center' }, disabled: { opacity: .55 }, secondary: { minHeight: 52, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1, borderColor: '#d9e8eb', borderRadius: Platform.OS === 'android' ? 14 : 8, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' }, secondaryText: { color: '#087d83', fontSize: Platform.OS === 'android' ? 14 : 11, fontWeight: '700' },
  filterRow: { flexDirection: 'row', gap: 8 }, filter: { minHeight: Platform.OS === 'android' ? 40 : undefined, justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderColor: '#d9e8eb', borderRadius: 24, backgroundColor: '#fff' }, filterActive: { minHeight: Platform.OS === 'android' ? 40 : undefined, justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderColor: C.green, borderRadius: 24, backgroundColor: C.green, elevation: Platform.OS === 'android' ? 1 : 0 }, filterText: { color: '#617a82', fontSize: Platform.OS === 'android' ? 12 : 9, fontWeight: '600' }, filterTextActive: { color: '#fff', fontSize: Platform.OS === 'android' ? 12 : 9, fontWeight: '700' }, empty: { minHeight: 170, padding: 20, borderWidth: Platform.OS === 'android' ? 0 : 1, borderColor: C.border, borderRadius: Platform.OS === 'android' ? 16 : 10, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', gap: 10, elevation: Platform.OS === 'android' ? 1 : 0 }, emptyIcon: { color: C.green, fontSize: 21 }, bottomGap: { marginBottom: 5 },
  profileHead: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 13, borderBottomWidth: 1, borderColor: '#edf1ee' }, avatarLarge: { width: 52, height: 52, borderRadius: 26 }, info: { paddingVertical: 10, borderBottomWidth: 1, borderColor: '#f0f3f1', flexDirection: 'row', justifyContent: 'space-between', gap: 8 }, infoLabel: { color: '#788d93', fontSize: 10 }, infoValue: { flexShrink: 1, color: '#30515a', fontSize: 10, fontWeight: '600', textAlign: 'right' }, warning: { padding: 11, borderRadius: 8, backgroundColor: '#fff5d8', color: '#72591d', fontSize: 10, lineHeight: 16 }, error: { padding: 11, borderRadius: 8, backgroundColor: '#fbefee', color: '#b64640', fontSize: 10, lineHeight: 16 }, success: { padding: 11, borderRadius: 8, backgroundColor: '#ddf3f2', color: C.green, fontSize: 10 }, muted: { color: C.muted, fontSize: 10 }, bottomNav: { minHeight: 59, paddingHorizontal: 3, paddingTop: 6, paddingBottom: 4, borderTopWidth: 1, borderColor: C.border, backgroundColor: '#fff', flexDirection: 'row', justifyContent: 'space-around' }, navButton: { minWidth: 0, flex: 1, alignItems: 'center', gap: 2 }, navLabel: { color: '#718990', fontSize: 7 }, navActive: { color: C.green, fontWeight: '800' },
  registrationForm: { gap: 8 }, passwordInputRow: { minHeight: 46, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#d9e8eb', borderRadius: 8, backgroundColor: '#fff' }, passwordInput: { flex: 1, minHeight: 44, paddingHorizontal: 12, borderWidth: 0, borderRadius: 8, backgroundColor: 'transparent' }, passwordToggle: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 }, fieldError: { color: '#b64640', fontSize: 10 }, passwordFeedback: { minHeight: 12, lineHeight: 12 }, passwordFeedbackEmpty: { color: 'transparent' }, passwordHint: { minHeight: 12, color: C.muted, fontSize: 10, lineHeight: 12 }, fieldSuccess: { color: C.green, fontSize: 10 }, hint: { color: C.muted, fontSize: 10, lineHeight: 15 }, choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 }, choice: { paddingHorizontal: 10, paddingVertical: 8, borderWidth: 1, borderColor: '#d9e8eb', borderRadius: 20, backgroundColor: '#fff' }, choiceActive: { paddingHorizontal: 10, paddingVertical: 8, borderWidth: 1, borderColor: C.green, borderRadius: 20, backgroundColor: C.green }, choiceText: { color: '#617a82', fontSize: 9, fontWeight: '600' }, choiceTextActive: { color: '#fff', fontSize: 9, fontWeight: '700' }, ageConfirmation: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderWidth: 1, borderColor: C.border, borderRadius: 8, backgroundColor: C.bg }, checkbox: { width: 18, height: 18, borderWidth: 1, borderColor: '#96aeb3', borderRadius: 4, backgroundColor: '#fff' }, checkboxChecked: { width: 18, height: 18, borderWidth: 1, borderColor: C.green, borderRadius: 4, backgroundColor: C.green }, readOnlyInput: { backgroundColor: '#f2f8fa', color: C.muted }, avatarImage: { width: '100%', height: '100%', borderRadius: 26 }, profileHeadingText: { flex: 1, gap: 2 },
  checkboxMarkCentered: { alignItems: 'center', justifyContent: 'center' },
  checkboxTick: { color: '#fff', fontSize: 14, fontWeight: '900', lineHeight: 16, textAlign: 'center' },
  documentField: { gap: 5 },
  documentCard: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 7, borderWidth: 1, borderStyle: 'dashed', borderColor: '#b8d9da', borderRadius: 9, backgroundColor: '#f7fbfc' },
  documentCardSelected: { borderStyle: 'solid', borderColor: '#a5d9d8', backgroundColor: '#eff8f9' },
  documentIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#d9e8eb', borderRadius: 8, backgroundColor: '#fff' },
  documentIconText: { color: C.green, fontSize: 20, fontWeight: '600' },
  documentPreview: { width: 42, height: 42, borderRadius: 7, backgroundColor: '#ddf3f2' },
  documentCopy: { flex: 1, gap: 2 },
  documentTitle: { color: C.ink, fontSize: 10, fontWeight: '700' },
  documentHelper: { color: C.muted, fontSize: 8, lineHeight: 11 },
  documentAction: { color: C.green, fontSize: 8, fontWeight: '800' },
  registrationGateCard: { width: '100%', borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: '#fff', overflow: 'hidden' },
  registrationAuthContent: { paddingHorizontal: 18, paddingTop: 18, paddingBottom: 24, gap: 8 },
  registrationAuthLogo: { width: 62, height: 54, marginBottom: 0 },
  registrationAuthTitle: { fontSize: 22 },
  registrationProgress: { gap: 8, padding: 12, borderWidth: 1, borderColor: '#d9e8eb', borderRadius: mobileDesignTokens.layout.controlRadius, backgroundColor: '#f2f8fa' },
  registrationProgressDark: { borderColor: '#28505a', backgroundColor: '#122c35' },
  registrationProgressHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  registrationProgressCaption: { color: C.green, fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  registrationProgressCaptionDark: { color: '#64d8cf' },
  registrationProgressTitle: { flexShrink: 1, color: C.ink, fontSize: 12, fontWeight: '700', textAlign: 'right' },
  registrationProgressTitleDark: { color: '#edf9fb' },
  registrationProgressTrack: { height: 5, borderRadius: 3, overflow: 'hidden', backgroundColor: '#d9e8eb' },
  registrationProgressTrackDark: { backgroundColor: '#28505a' },
  registrationProgressFill: { height: '100%', borderRadius: 3, backgroundColor: C.green },
  registrationProgressFillDark: { backgroundColor: '#64d8cf' },
  registrationStepActions: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  registrationStepPrimary: { flex: 1 },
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
  monthRow: { minHeight: 66, padding: 14, gap: 12, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: C.border, borderRadius: 16, backgroundColor: '#fff' },
  deliveryPaper: { padding: 16, gap: 14, borderWidth: 1, borderColor: C.border, borderRadius: 20, elevation: 0, backgroundColor: '#fff' },
  backLink: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center', paddingHorizontal: 4 },
  stopPanel: { padding: 14, borderWidth: 1, borderColor: C.border, borderRadius: 16, backgroundColor: '#fff' },
  stopMapAction: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center' },
  tintPanel: { padding: 16, gap: 4, borderRadius: 16, backgroundColor: C.soft },
  settingsList: { borderWidth: 1, borderColor: C.border, borderRadius: 16, overflow: 'hidden' },
  summaryHeading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  summaryBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  summaryPackageIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: C.soft },
  summaryBody: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  summaryDistance: { width: 86, minHeight: 82, borderLeftWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center', gap: 3 },
  summaryDistanceValue: { color: C.ink, fontSize: 15, fontWeight: '800' },
  summaryDistanceLabel: { color: C.muted, fontSize: 11 },
  summaryStopTitle: { color: C.ink, fontSize: 14, fontWeight: '700' },
  summaryStopDetail: { color: C.muted, fontSize: 11, marginTop: 2 },
  summaryFee: { color: C.muted, fontSize: 11 },
  summaryActions: { flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderColor: C.border, paddingTop: 12 }, summaryAccept: { flex: 1 },
  summaryAction: { flex: 1, minHeight: 44, paddingHorizontal: 8, paddingVertical: 8 },
  routeSummary: { flex: 1, flexDirection: 'row', gap: 12 },
  routeRail: { width: 14, alignItems: 'center', paddingTop: 5, paddingBottom: 22 },
  routeMarker: { width: 12, height: 12, borderRadius: 6, borderWidth: 3, borderColor: '#087d83' },
  routeConnector: { flex: 1, width: 2, backgroundColor: '#8cc6c5' },
  routeEnd: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#087d83' },
  routeStops: { flex: 1, gap: 12 },
  offerBadge: { color: '#2b7770', backgroundColor: '#d5efec' },
  expandDelivery: { flexGrow: 1 },
  collapseDelivery: { alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center' },
  offerPaper: { borderColor: '#cbe9e6', backgroundColor: '#eff9f8' },
  partnerMascot: { width: 52, height: 52, marginRight: 10 },
  deliverySegments: { flexDirection: 'row', padding: 3, backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: C.border },
  deliverySegment: { flex: 1, minHeight: 46, paddingHorizontal: 4, justifyContent: 'center', alignItems: 'center', borderRadius: 11 },
  deliverySegmentOn: { backgroundColor: C.green },
  chartStrip: { gap: 8, paddingVertical: 8 },
  chartEmpty: { minHeight: 112, marginTop: 10, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', gap: 4, borderRadius: 14, backgroundColor: '#f3f9f9' },
  chartEmptyTitle: { color: C.ink, fontSize: 13, fontWeight: '700' },
  weekStrip: { width: '100%', gap: 2 },
  chartDay: { width: 46, alignItems: 'center', justifyContent: 'flex-end', gap: 5 },
  weekDay: { width: undefined, minWidth: 0, flex: 1 },
  partnerTabBar: { backgroundColor: '#fff', borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.border, flexDirection: 'row', paddingHorizontal: 8, paddingTop: 5, paddingBottom: Platform.OS === 'android' ? 16 : 6 },
  homeDashboard: { marginHorizontal: -16, marginTop: -10, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 20, gap: 12, backgroundColor: '#f2f8fa' },
  homeDashboardDark: { backgroundColor: '#091c26' },
  homeWelcome: { minHeight: 100, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 4, paddingVertical: 4 },
  homeWelcomeCopy: { flex: 1, minWidth: 0, gap: 2 },
  homeEyebrow: { color: '#087d83', fontSize: 9, fontWeight: '800', letterSpacing: 1.1 },
  homeEyebrowDark: { color: '#64d8cf' },
  homeGreeting: { marginTop: 5, color: '#617a82', fontSize: 13, fontWeight: '600' },
  homeGreetingDark: { color: '#a8c0c4' },
  homeName: { color: '#153540', fontSize: 24, lineHeight: 30, fontWeight: '800' },
  homeNameDark: { color: '#edf9fb' },
  homeMascot: { width: 88, height: 88 },
  homeAvailability: { minHeight: 78, paddingHorizontal: 16, paddingVertical: 13, borderWidth: 1, borderColor: '#cbe9e6', borderRadius: 18, backgroundColor: '#e8f7f6' },
  homeAvailabilityOnline: { borderColor: '#64d8cf', backgroundColor: '#e1f6f3' },
  homeAvailabilityDark: { borderColor: '#28505a', backgroundColor: '#122c35' },
  homeDot: { width: 12, height: 12, borderRadius: 6 },
  homeDotOnline: { backgroundColor: '#64d8cf' },
  homeAvailabilityTitle: { fontSize: 15 },
  homeAvailabilityEarnings: { marginTop: 3, color: '#087d83', fontSize: 12, fontWeight: '700' },
  homeStatGrid: { flexWrap: 'nowrap', gap: 6 },
  homeStat: { width: undefined, flex: 1, minWidth: 0, minHeight: 72, paddingHorizontal: 8, paddingVertical: 10, borderRadius: mobileDesignTokens.layout.controlRadius, borderColor: '#d9e8eb', backgroundColor: '#fff' },
  homeStatValue: { color: C.ink, fontSize: 20, fontWeight: '800' },
  homeStatLabel: { fontSize: 9, lineHeight: 12, marginTop: 2 },
  homeStatDark: { borderColor: '#28505a', backgroundColor: '#122c35' },
  homeOffersCard: { padding: 14, borderRadius: 19, borderColor: '#d9e8eb', backgroundColor: '#fff' },
  homeOffersCardDark: { borderColor: '#28505a', backgroundColor: '#122c35' },
  offerWaitingCard: { gap: 14, padding: 16, borderWidth: 1, borderColor: '#cbe9e6', borderRadius: 20, backgroundColor: '#eff9f8' },
  offerWaitingCardDark: { borderColor: '#335c61', backgroundColor: '#182f34' },
  offerWaitingTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  offerWaitingBadge: { overflow: 'hidden', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, backgroundColor: '#d5efec', color: '#2b7770', fontSize: 10, fontWeight: '800', letterSpacing: 0.4 },
  offerWaitingBadgeDark: { backgroundColor: '#28545a', color: '#a2e5db' },
  offerWaitingHint: { flex: 1, color: '#617a82', fontSize: 10, textAlign: 'right' },
  offerWaitingMain: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  offerWaitingIcon: { width: 48, height: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ddf3f2' },
  offerWaitingIconDark: { backgroundColor: '#28505a' },
  offerWaitingCopy: { flex: 1, gap: 3 },
  offerWaitingTitle: { color: C.ink, fontSize: 16, fontWeight: '800' },
  offerWaitingBody: { color: '#617a82', fontSize: 12, lineHeight: 17 },
  offerWaitingAction: { minHeight: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: C.green },
  offerWaitingActionText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  homeEmptyDelivery: { minHeight: 92, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 15, borderWidth: 1, borderColor: '#cbe9e6', borderRadius: 19, backgroundColor: '#fff' },
  homeEmptyIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: C.soft },
  homeEmptyCopy: { flex: 1, gap: 3 },
  homeEmptyRefresh: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: C.soft },
  homeOverviewToggle: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  recentSection: { gap: 9, marginTop: 3 },
  recentDeliveryRow: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 13, paddingVertical: 10, borderWidth: 1, borderColor: '#d9e8eb', borderRadius: 17, backgroundColor: '#fff' },
  recentDeliveryRowDark: { borderColor: '#28505a', backgroundColor: '#122c35' },
  recentDeliveryIcon: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: C.soft },
  recentDeliveryIconDark: { backgroundColor: '#1a4549' },
  recentDeliveryCopy: { flex: 1, minWidth: 0, gap: 4 },
  recentDeliveryId: { color: C.ink, fontSize: 14, fontWeight: '800' },
  recentDeliveryRoute: { color: C.muted, fontSize: 11 },
  recentDeliveryMeta: { alignItems: 'flex-end', gap: 5 },
  recentDeliveryStatus: { overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, backgroundColor: C.soft, color: C.green, fontSize: 10, fontWeight: '700' },
  recentDeliveryStatusDark: { backgroundColor: '#1a4549', color: '#8de8dd' },
  recentDeliveryDate: { color: C.muted, fontSize: 10 },
  deliveryEmptyCard: { alignItems: 'center', gap: 9, padding: 20, borderWidth: 1, borderColor: '#d9e8eb', borderRadius: 22, backgroundColor: '#fff' },
  deliveryEmptyArt: { width: 88, height: 88, alignItems: 'center', justifyContent: 'center', borderRadius: 44, backgroundColor: '#ddf3f2' },
  deliveryEmptyArtDark: { backgroundColor: '#28505a' },
  deliveryEmptyMascot: { width: 76, height: 76 },
  deliveryEmptyTitle: { color: C.ink, fontSize: 20, fontWeight: '800', textAlign: 'center' },
  deliveryEmptyBody: { maxWidth: 300, color: C.muted, fontSize: 13, lineHeight: 19, textAlign: 'center' },
  deliveryEmptyPrimary: { alignSelf: 'stretch', marginTop: 5 },
  homeSectionTitle: { fontSize: 17 },
  homeOfferCount: { backgroundColor: '#ddf3f2', color: '#087d83' },
  homeOfferCountDark: { backgroundColor: '#1a4549', color: '#64d8cf' },
  homeActiveHeading: { marginTop: 0, marginBottom: -2 },
  homeLink: { fontSize: 12 },
  deliveryTitle: { fontSize: 24 },
  deliverySubtitle: { marginTop: 3, color: C.muted, fontSize: 12, lineHeight: 17 },
  deliveryStopCard: { gap: 12, padding: 14, borderWidth: 1, borderColor: '#cbe9e6', borderRadius: 20, backgroundColor: '#eff8f9' },
  deliveryStopCardDark: { borderColor: '#28505a', backgroundColor: '#0d2530' },
  historyHero: { gap: 3, marginBottom: 1, paddingHorizontal: 2 },
  historyHeroDark: { backgroundColor: 'transparent' },
  historyTitle: { fontSize: 24 },
  historySubtitle: { color: C.muted, fontSize: 12, lineHeight: 17 },
  historyFilterRow: { flexWrap: 'wrap', gap: 7 },
  historyFilter: { flex: 1, minHeight: 40, alignItems: 'center', paddingHorizontal: 8 },
  historySearchCard: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 13, paddingRight: 5, borderWidth: 1, borderColor: '#d9e8eb', borderRadius: 15, backgroundColor: '#fff' },
  historySearchCardDark: { borderColor: '#28505a', backgroundColor: '#122c35' },
  historySearchMark: { color: '#617a82', fontSize: 23, lineHeight: 27 },
  historySearchMarkDark: { color: '#a8c0c4' },
  historySearchInputFramed: { flex: 1, minHeight: 42, paddingHorizontal: 4, borderWidth: 0, backgroundColor: 'transparent' },
  earningsTitle: { fontSize: 24 },
  earningsSubtitle: { marginTop: 3, color: C.muted, fontSize: 12, lineHeight: 17 },
  earningsPageHeading: { marginBottom: 4 },
  earningsChartCard: { padding: 14, borderRadius: 20, borderColor: '#d9e8eb' },
  navSelected: { backgroundColor: '#ddf3f2' },
  navSelectedDark: { backgroundColor: '#1a4549' },
  detailStatusPanel: { gap: 4, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: '#cbe9e6', backgroundColor: '#eff8f9' },
  detailStatusPanelDark: { borderColor: '#28505a', backgroundColor: '#1a4549' },
  detailHelp: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderWidth: 1, borderColor: C.border, borderRadius: 16, backgroundColor: '#fff' },
  detailHelpDark: { borderColor: '#28505a', backgroundColor: '#122c35' },
  detailHelpIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' },
  detailActionBar: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 8, borderTopWidth: 1, borderColor: C.border, backgroundColor: '#fff' },
  detailActionBarDark: { borderColor: '#28505a', backgroundColor: '#091c26' },
  supportContext: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderWidth: 1, borderColor: '#cbe9e6', borderRadius: 16, backgroundColor: '#fff' },
  supportContextIcon: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: C.soft },
  supportContextIconText: { color: C.green, fontSize: 20, fontWeight: '800' },
  supportShortcuts: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 4 },
  supportShortcut: { minHeight: 40, paddingHorizontal: 11, justifyContent: 'center', borderWidth: 1, borderColor: C.border, borderRadius: 20, backgroundColor: '#fff' },
  supportShortcutActive: { borderColor: C.green, backgroundColor: C.soft },
  supportShortcutDark: { borderColor: '#28505a' },
  supportShortcutText: { color: '#617a82', fontSize: 11, fontWeight: '700' },
  supportShortcutTextActive: { color: C.green },
  handoverStep: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13, borderRadius: 16, backgroundColor: '#eff8f9' },
  handoverStepDark: { backgroundColor: '#1a4549' },
  handoverStepNumber: { width: 30, height: 30, borderRadius: 15, overflow: 'hidden', textAlign: 'center', textAlignVertical: 'center', backgroundColor: C.green, color: '#fff', fontSize: 14, fontWeight: '800' },
  handoverStepNumberDark: { backgroundColor: '#087d83' },
  handoverInstruction: { gap: 5, padding: 13, borderRadius: 14, backgroundColor: '#fff7e8', borderWidth: 1, borderColor: '#f0dcb6' },
  handoverInstructionDark: { backgroundColor: '#302b22', borderColor: '#5e4a2e' },
  settlementNote: { gap: 5, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: '#cbe9e6', backgroundColor: '#eff8f9' },
  settlementNoteDark: { borderColor: '#28505a', backgroundColor: '#1a4549' },
  settlementNoteTitle: { color: C.ink, fontSize: 14, fontWeight: '800' },
});

function SlowConnectionNotice() {
  const slow = useSyncExternalStore(subscribeToSlowRequests, hasSlowRequest);
  if (!slow) return null;
  return <View style={{ paddingHorizontal: 12, paddingVertical: 6, backgroundColor: "#fff8e6" }}>
    <Text accessibilityLiveRegion="polite" style={{ color: "#72591d", fontSize: 12 }}>This is taking longer than usual.</Text>
  </View>;
}
