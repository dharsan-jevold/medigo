import { PrescriptionPreferences, RouteSummary, routingStatus } from './PrescriptionPreferences';
import { useSyncExternalStore } from "react";
import { hasSlowRequest, subscribeToSlowRequests } from "../../../shared-assets/request-state";
import { requestErrorMessage, requestFetch } from "../../../shared-assets/request-state";
import React, { useEffect, useState, useMemo, useRef, useCallback, useContext } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  AppState,
  BackHandler,
  Dimensions,
  Easing,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable as RNPressable,
  Switch,
  StatusBar as NativeStatusBar,
  StyleSheet,
  Text as RNText,
  View as RNView,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaProvider, initialWindowMetrics, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AnimatedView, CUSTOMER_GREEN, DarkMode, View, Text, TextInput, ScrollView, Pressable, StatusBar } from './components/Appearance';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import * as SecureStore from 'expo-secure-store';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import Constants from 'expo-constants';
import { CustomerTrackingMap } from './components/CustomerTrackingMap';
import { OrderConfirmationAnimation } from './components/OrderConfirmationAnimation';
import { FloatingBottomNav } from './components/FloatingBottomNav';
import { MedigoAnimatedMascot } from './components/MedigoAnimatedMascot';
import { SplashScreen, preloadSplashAssets } from './components/SplashScreen';
import {
  House,
  Storefront,
  CloudRx,
  Building2,
  Pill,
  Search,
  FileText,
  FileUp,
  ClipboardList,
  Package,
  MapPin,
  CreditCard,
  Bell,
  MessageCircle,
  Settings,
  UserRound,
  AlertTriangle,
  CheckCircle2,
  Check,
  Truck,
  Clock,
  ArrowRight,
  ChevronRight,
  ChevronDown,
  Plus,
  Minus,
  X,
  ShieldCheck,
  Phone,
  RotateCcw,
  Receipt,
  Menu,
  MedicalCross,
  LogOut,
  ShoppingBag,
  Thermometer,
  Wind,
  Activity,
  Heart,
  Bandage,
  Sparkles,
  Eye,
  EyeOff,
  Navigation,
  Trash2,
  Camera,
  Mail,
  PawPrint,
  BellOff,
  Star,
} from './components/Icons';

const mascotLogo = require('../assets/medigo-mascot.png');
const navIconHome = require('../assets/icons/nav-home.png');
const navIconPharmacy = require('../assets/icons/nav-pharmacy.png');
const navIconUpload = require('../assets/icons/nav-upload.png');
const navIconOrders = require('../assets/icons/nav-orders.png');
const navIconProfile = require('../assets/icons/nav-profile.png');
const pharmacyShopIcon = require('../assets/icons/pharmacy-shop.png');
const homeBanner1 = require('../assets/banner/banner-1.jpg');
const homeBanner2 = require('../assets/banner/banner-2.jpg');
const homeBanner3 = require('../assets/banner/banner-3.jpg');
const homeBanner4 = require('../assets/banner/banner-4.jpg');
const BANNER_PHOTOS = [homeBanner1, homeBanner2, homeBanner3, homeBanner4];
const homePills3D = require('../assets/home-pills-3d.png');
const recentOrderTabletsImg = require('../assets/recent-order-tablets.png');
const howStepUploadIcon = require('../assets/icons/how-upload.png');
const howStepPharmacyIcon = require('../assets/icons/how-pharmacy.png');
const howStepEstimateIcon = require('../assets/icons/how-estimate.png');
const howStepPaymentIcon = require('../assets/icons/how-payment.png');
const howStepDeliveryIcon = require('../assets/icons/how-delivery.png');
const trackingScooter = require('../assets/tracking-scooter.png');
const cartoonRiderImg = require('../assets/cartoon-rider-transparent.png');
const cartoonDeliveryGuyImg = require('../assets/cartoon-delivery-guy-transparent.png');
const deliveryTruckExact = require('../assets/icons/delivery-truck-exact.png');
const welcomeSceneImg = require('../assets/welcome-scene.png');

function Calendar({ size = 14, color = '#64748B' }: { size?: number; color?: string }) {
  const s = size;
  return (
    <View
      style={{
        width: s,
        height: s,
        borderWidth: 1.4,
        borderColor: color,
        borderRadius: 3,
        padding: 1.5,
        justifyContent: 'space-between',
      }}
    >
      <View style={{ height: 2, backgroundColor: color, borderRadius: 1 }} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', flex: 1, paddingTop: 1 }}>
        <View style={{ width: 1.5, height: 1.5, backgroundColor: color, borderRadius: 1 }} />
        <View style={{ width: 1.5, height: 1.5, backgroundColor: color, borderRadius: 1 }} />
        <View style={{ width: 1.5, height: 1.5, backgroundColor: color, borderRadius: 1 }} />
      </View>
    </View>
  );
}

function RecentOrderMedicineImage() {
  return (
    <View style={styles.recentOrderMedicineImage} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Image
        source={recentOrderTabletsImg}
        style={{ width: 46, height: 46 }}
        resizeMode="contain"
      />
    </View>
  );
}

function UploadRxBanner({ onPress }: { onPress: () => void }) {
  return (
    <RNPressable
      style={styles.homeUploadBanner}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="ZIVIPLUS Care. Verified pharmacists and doorstep delivery. Upload Rx"
    >
      <RNView style={styles.homeUploadBannerAccent} pointerEvents="none" />
      <RNView style={styles.homeUploadBannerContent}>
        <RNText style={styles.homeUploadBannerTitle} numberOfLines={1}>
          ZIVIPLUS Care
        </RNText>
        <RNText style={styles.homeUploadBannerSubtitle}>
          Verified pharmacists &amp; doorstep{'\n'}delivery!
        </RNText>
        <RNView style={styles.homeUploadBannerButton}>
          <RNView style={{ width: 17, height: 17, alignItems: 'center', justifyContent: 'center' }}>
            <RNView style={{ width: 6, height: 2.2, backgroundColor: '#18422B', borderTopLeftRadius: 1, borderTopRightRadius: 1, marginBottom: -0.5 }} />
            <RNView style={{ width: 15, height: 11, borderWidth: 1.7, borderColor: '#18422B', borderRadius: 3, alignItems: 'center', justifyContent: 'center' }}>
              <RNView style={{ width: 5, height: 5, borderRadius: 2.5, borderWidth: 1.5, borderColor: '#18422B' }} />
            </RNView>
          </RNView>
          <RNText style={styles.homeUploadBannerButtonText}>Upload Rx</RNText>
          <RNView style={{ width: 15, height: 15, alignItems: 'center', justifyContent: 'center' }}>
            <RNView style={{ width: 11, height: 1.7, backgroundColor: '#18422B', borderRadius: 1 }} />
            <RNView
              style={{
                position: 'absolute',
                right: 2,
                width: 6,
                height: 6,
                borderTopWidth: 1.7,
                borderRightWidth: 1.7,
                borderColor: '#18422B',
                transform: [{ rotate: '45deg' }],
              }}
            />
          </RNView>
        </RNView>
      </RNView>
      <RNView style={styles.homeUploadBannerMotionArea}>
        <MedigoAnimatedMascot
          width={140}
          speedLineColor="#1a603e"
        />
      </RNView>
    </RNPressable>
  );
}

// =========================================================================
// TYPES & DATA MODELS (Exact match to CustomerPortal.tsx)
// =========================================================================

export type Medicine = {
  id: string;
  name: string;
  strength: string;
  dosageForm: string;
  category?: string;
  genericName?: string;
  packSize?: string;
  requiresPrescription?: boolean;
  price?: string | number;
};

export type Pharmacy = {
  id: string;
  name: string;
  area: string;
  address?: string;
  addressLine1?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  licenseRef?: string;
  operatingHours?: string;
  distance?: string;
  phone?: string;
  isOpen?: boolean;
  coverage?: string;
  logoUrl?: string;
  latitude?: string | number | null;
  longitude?: string | number | null;
};

export type Address = {
  id: string;
  label: string;
  receiverName?: string;
  receiverPhone?: string;
  line1: string;
  street?: string;
  area: string;
  city: string;
  state?: string;
  postalCode?: string;
  landmark?: string;
  latitude?: string | number | null;
  longitude?: string | number | null;
  isDefault: boolean;
};

export type EstimateItem = {
  id?: string;
  description: string;
  quantity: number;
  unitPrice: string;
  lineTotal?: string;
  supplyStatus?: 'Available to Supply' | 'Unavailable' | 'Alternative Proposed';
  availability?: string;
  isAlternative?: boolean;
  replacesDescription?: string;
  genericDetail?: string;
  approved?: boolean;
};

export type Estimate = {
  id: string;
  version: number;
  status?: string;
  total: string;
  customerTotal?: string | number | null;
  items: EstimateItem[];
  expiresAt?: string;
  createdAt?: string;
  note?: string;
  deliveryFee?: string;
  taxAmount?: string;
  partnerTotal?: string | number;
  retailTotal?: string | number;
  subtotal?: string | number;
};

export type DeliveryLocation = { latitude: string | number; longitude: string | number; recordedAt: string };
export type DeliveryPartner = { id: string; name: string; phone: string; vehicle?: string };
export type DeliveryAssignment = { partner: DeliveryPartner; locations?: DeliveryLocation[]; status?: string };
export type TrackingRoute = {
  origin: { latitude: number; longitude: number };
  destination: { latitude: number; longitude: number };
  path: Array<{ latitude: number; longitude: number }>;
  distanceMeters: number;
  durationSeconds: number;
  originType: 'DELIVERY_PARTNER' | 'PHARMACY';
  locationRecordedAt: string | null;
};
export type OrderItem = { id?: string; description: string; quantity: number; prescribedQuantity?: number; availability?: string };

export type Order = {
  id: string;
  publicId: string;
  status: string;
  createdAt: string;
  preferredPharmacy?: string | null;
  assignedPharmacyId?: string | null;
  pharmacyRouting?: string | null;
  acceptsAlternatives?: boolean;
  partnerPrice?: string | number;
  retailPrice?: string | number;
  customerMedicinePrice?: string | number;
  platformMargin?: string | number;
  deliveryCharge?: string | number;
  finalTotal?: string | number;
  finalCustomerPayable?: string | number;
  customerPayable?: string | number;
  prescriptionIssueDate?: string;
  prescriptionExpiryDate?: string;
  issueDateUnconfirmed?: boolean;
  prescriptionVerificationStatus?: string;
  rejectionReason?: string;
  customerNotes?: string;
  paymentMethod?: string;
  paymentStatus?: string;
  paymentRef?: string;
  items: OrderItem[];
  files?: Array<{ id: string; originalName: string; mimeType: string; size: number; createdAt: string }>;
  estimates: Estimate[];
  statusHistory?: Array<{ fromStatus?: string | null; toStatus: string; createdAt: string; note?: string }>;
  pharmacyAssignments?: Array<{ pharmacy: Pharmacy }>;
  deliveryAssignments?: DeliveryAssignment[];
  address?: Address;
  isSample?: boolean;
  clarificationRequired?: boolean;
  clarificationReason?: string;
};

export function formatRequiredStatus(
  status: string,
  verificationStatus?: string | null,
  paymentStatus?: string | null
): { label: string; tone: 'blue' | 'amber' | 'emerald' | 'rose' | 'gray' | 'purple' } {
  if (status === 'REJECTED' || verificationStatus === 'REJECTED') {
    return { label: 'Rejected', tone: 'rose' };
  }
  if (status === 'EXPIRED') {
    return { label: 'Expired', tone: 'rose' };
  }
  if (
    verificationStatus === 'REJECTED' ||
    ['PHARMACY_UNAVAILABLE', 'UNAVAILABLE', 'ADMIN_REJECTED', 'REJECTED'].includes(status)
  ) {
    return { label: 'Rejected', tone: 'rose' };
  }
  if (['CANCELLED', 'CUSTOMER_REJECTED'].includes(status)) {
    return { label: status === 'CUSTOMER_REJECTED' ? 'Estimate Rejected' : 'Cancelled', tone: 'rose' };
  }
  if (['AWAITING_CUSTOMER_APPROVAL', 'ADMIN_APPROVED_QUOTATION', 'ESTIMATED', 'ESTIMATE_READY'].includes(status)) {
    return { label: 'Estimate Ready', tone: 'emerald' };
  }
  if (verificationStatus === 'VERIFICATION_REQUIRED' || status === 'NEEDS_DETAILS') {
    return { label: 'Verification Required', tone: 'amber' };
  }
  if (['NEW', 'PRESCRIPTION_SUBMITTED', 'ADMIN_REVIEW'].includes(status)) {
    return { label: 'Prescription Uploaded', tone: 'blue' };
  }
  if (['ASSIGNED', 'PHARMACY_ASSIGNED', 'AWAITING_PHARMACY_QUOTATION'].includes(status)) {
    return { label: 'Awaiting Pharmacy Review', tone: 'amber' };
  }
  if (['REVIEWING', 'QUOTATION_RECEIVED'].includes(status)) {
    return { label: 'Pharmacy Reviewing', tone: 'blue' };
  }
  if (status === 'AWAITING_CONFIRMATION') {
    return { label: 'Awaiting Customer Confirmation', tone: 'amber' };
  }
  if (['APPROVED', 'CUSTOMER_APPROVED', 'AWAITING_PAYMENT', 'PAYMENT_PENDING', 'PAYMENT_FAILED'].includes(status)) {
    if (paymentStatus === 'PAID') {
      return { label: 'Paid', tone: 'emerald' };
    }
    if (paymentStatus === 'COD_PENDING') {
      return { label: 'Payment Pending', tone: 'purple' };
    }
    if (status === 'PAYMENT_FAILED' || paymentStatus === 'FAILED') {
      return { label: 'Payment Failed', tone: 'rose' };
    }
    return { label: 'Payment Pending', tone: 'purple' };
  }
  if (status === 'PAID' || status === 'PAYMENT_SUCCESSFUL') {
    return { label: 'Paid', tone: 'emerald' };
  }
  if (['CONFIRMED', 'PREPARING', 'READY', 'READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'DELIVERY_ACCEPTED'].includes(status)) {
    return { label: status === 'PREPARING' ? 'Preparing Order' : 'Confirmed', tone: 'emerald' };
  }
  if (['IN_DELIVERY', 'OUT_FOR_DELIVERY', 'PICKED_UP'].includes(status)) {
    return { label: 'Out for Delivery', tone: 'emerald' };
  }
  if (status === 'DELIVERED') {
    return { label: 'Delivered', tone: 'emerald' };
  }
  if (status === 'FAILED_DELIVERY') {
    return { label: 'Delivery Failed', tone: 'rose' };
  }
  return { label: status.replaceAll('_', ' '), tone: 'gray' };
}

const QUOTATION_READY_STATUSES = new Set([
  'ESTIMATED',
  'ESTIMATE_READY',
  'AWAITING_CUSTOMER_APPROVAL',
  'ADMIN_APPROVED_QUOTATION',
]);

const PAYMENT_CONFIRMED_STATUSES = new Set([
  'PAYMENT_SUCCESSFUL',
  'CONFIRMED',
  'PREPARING',
  'READY',
  'READY_FOR_PICKUP',
  'WAITING_FOR_DELIVERY_PARTNER',
  'DELIVERY_ACCEPTED',
  'PICKED_UP',
  'OUT_FOR_DELIVERY',
  'IN_DELIVERY',
  'DELIVERED',
  'FAILED_DELIVERY',
]);

function isPaymentConfirmed(order?: Order | null): boolean {
  if (!order) return false;
  const status = (order.status || '').toUpperCase().trim();
  const paymentStatus = (order.paymentStatus || '').toUpperCase().trim();
  if (['CANCELLED', 'CUSTOMER_REJECTED', 'ADMIN_REJECTED', 'PHARMACY_UNAVAILABLE', 'UNAVAILABLE'].includes(status)) {
    return false;
  }
  if (PAYMENT_CONFIRMED_STATUSES.has(status)) return true;
  if (paymentStatus === 'PAID' || paymentStatus === 'COD_PENDING') return true;
  return Boolean((order as any).trackingActive === true);
}

function isQuotationReady(order?: Order | null): boolean {
  if (!order) return false;
  if (isPaymentConfirmed(order)) return false;
  const status = (order.status || '').toUpperCase().trim();
  const verification = (order.prescriptionVerificationStatus || '').toUpperCase().trim();
  if (verification === 'REJECTED') return false;
  return QUOTATION_READY_STATUSES.has(status);
}

function needsCustomerPayment(order?: Order | null): boolean {
  if (!order) return false;
  if (isPaymentConfirmed(order)) return false;
  const status = (order.status || '').toUpperCase().trim();
  return ['CUSTOMER_APPROVED', 'APPROVED', 'AWAITING_PAYMENT', 'PAYMENT_PENDING', 'PAYMENT_FAILED'].includes(status);
}

function isOrderTrackable(order?: Order | null): boolean {
  if (!order) return false;
  if ((order as any).trackingActive === false) return false;
  const status = (order.status || '').toUpperCase().trim();
  if (
    [
      'DELIVERED',
      'CANCELLED',
      'REFUNDED',
      'FAILED_DELIVERY',
      'CUSTOMER_REJECTED',
      'ADMIN_REJECTED',
      'UNAVAILABLE',
      'PHARMACY_UNAVAILABLE',
    ].includes(status)
  ) {
    return false;
  }
  return isPaymentConfirmed(order);
}

function isOrderCancellable(order?: Order | null): boolean {
  if (!order) return false;
  const status = (order.status || '').toUpperCase().trim();
  return !['DELIVERED', 'CANCELLED', 'CUSTOMER_REJECTED', 'ADMIN_REJECTED', 'PHARMACY_UNAVAILABLE', 'UNAVAILABLE', 'OUT_FOR_DELIVERY', 'IN_DELIVERY', 'PICKED_UP'].includes(status);
}

function getOrderTimestampMs(order?: Order | null): number {
  if (!order?.createdAt) return 0;
  const ms = new Date(order.createdAt).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

function sortOrdersByNewest(list: Order[]): Order[] {
  return list
    .map((order, index) => ({ order, index, ts: getOrderTimestampMs(order) }))
    .sort((a, b) => (b.ts !== a.ts ? b.ts - a.ts : a.index - b.index))
    .map((entry) => entry.order);
}

function getOrderMilestoneProgress(order?: Order | null): number {
  if (!order) return 1;
  const st = (order.status || '').toUpperCase().trim();
  const latestAssign = order.deliveryAssignments?.[0];
  const assignSt = (latestAssign?.status || '').toUpperCase().trim();

  // 7. Delivered
  if (
    st === 'DELIVERED' ||
    st === 'COMPLETED' ||
    assignSt === 'DELIVERED' ||
    assignSt === 'COMPLETED'
  ) {
    return 7;
  }

  // 6. Out for Delivery
  if (
    st === 'OUT_FOR_DELIVERY' ||
    st === 'IN_DELIVERY' ||
    ['OUT_FOR_DELIVERY', 'IN_DELIVERY', 'IN_TRANSIT', 'STARTED', 'ARRIVED_AT_CUSTOMER'].includes(assignSt)
  ) {
    return 6;
  }

  // 5. Package Picked Up
  if (st === 'PICKED_UP' || assignSt === 'PICKED_UP') {
    return 5;
  }

  // 4. Delivery Partner Assigned / Accepted
  const hasAssignedPartner = Boolean(
    ['ASSIGNED', 'ACCEPTED', 'ARRIVED_AT_PHARMACY'].includes(assignSt) ||
      ((assignSt === '' || !['REJECTED', 'EXPIRED', 'CANCELLED'].includes(assignSt)) &&
        (latestAssign?.partner?.id || latestAssign?.partner?.name)),
  );
  if (
    st === 'DELIVERY_ACCEPTED' ||
    (['READY', 'READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'PREPARING'].includes(st) &&
      hasAssignedPartner &&
      ['ACCEPTED', 'ARRIVED_AT_PHARMACY', 'ASSIGNED', ''].includes(assignSt) &&
      st !== 'PREPARING') ||
    (st === 'PREPARING' && ['ACCEPTED', 'ARRIVED_AT_PHARMACY'].includes(assignSt))
  ) {
    return 4;
  }

  // 3. Ready for Pickup
  if (['READY', 'READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER'].includes(st)) {
    return 3;
  }

  // 2. Pharmacy Preparing Order
  if (st === 'PREPARING') {
    return 2;
  }

  // 1. Order Confirmed
  return 1;
}

function getDeliveryPhaseStep(order?: Order | null): 1 | 2 | 3 | 4 {
  const milestone = getOrderMilestoneProgress(order);
  if (milestone >= 7) return 4;
  if (milestone >= 5) return 3;
  if (milestone >= 2) return 2;
  return 1;
}

function formatShortDate(dateStr?: string): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr.split('T')[0];
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function getOrderPayableTotal(order?: Order | null): number {
  if (!order) return 0;
  const est = order.estimates?.[0];
  const raw =
    order.finalTotal ??
    order.customerPayable ??
    est?.customerTotal ??
    est?.total ??
    order.finalCustomerPayable ??
    est?.retailTotal ??
    order.customerMedicinePrice ??
    order.retailPrice ??
    order.partnerPrice ??
    0;
  const n = Number(raw);
  return Number.isFinite(n) ? n : 0;
}

function QuotationFees({ order }: { order: Order }) {
  const platform = Number(order.platformMargin ?? 0);
  const delivery = Number(order.deliveryCharge ?? 0);
  const medicines = getOrderPayableTotal(order) - platform - delivery;
  if (!platform && !delivery) return null;
  return <View style={{ gap: 6, marginVertical: 10 }}>
    <View style={styles.requestItemLine}><Text>Medicines</Text><Text>₹{medicines.toFixed(2)}</Text></View>
    <View style={styles.requestItemLine}><Text>Platform fee</Text><Text>₹{platform.toFixed(2)}</Text></View>
    <View style={styles.requestItemLine}><Text>Delivery fee</Text><Text>₹{delivery.toFixed(2)}</Text></View>
  </View>;
}

export function calculatePrescriptionExpiry(issueDateStr: string): string {
  if (!issueDateStr) return '';
  const d = new Date(issueDateStr);
  if (isNaN(d.getTime())) return '';
  d.setMonth(d.getMonth() + 3);
  return d.toISOString().split('T')[0];
}

export function isPrescriptionExpiredDate(issueDateStr: string): boolean {
  if (!issueDateStr) return false;
  const d = new Date(issueDateStr);
  if (isNaN(d.getTime())) return false;
  d.setMonth(d.getMonth() + 3);
  d.setHours(23, 59, 59, 999);
  return new Date().getTime() > d.getTime();
}

export type CustomerNotification = {
  id: string;
  type: string;
  title: string;
  message: string;
  createdAt: string;
  readAt?: string | null;
  orderId?: string | null;
  targetNav?: NavItem;
};

export type NavItem =
  | 'dashboard'
  | 'pharmacies'
  | 'medicines'
  | 'upload-rx'
  | 'requests'
  | 'orders'
  | 'addresses'
  | 'payments'
  | 'notifications'
  | 'support'
  | 'profile'
  | 'estimate-review'
  | 'request-review'
  | 'checkout'
  | 'order-tracking';

export type User = { id: string; role: string; email: string; name?: string; phone?: string };
export type Upload = { uri: string; name: string; mimeType: string; size?: number };
export type SelectedMedicineItem = { medicine: Medicine; quantity: number; prescribedQuantity?: number };

export const CATEGORIES = [
  'All',
  'Fever & Pain Relief',
  'Cold & Cough',
  'Digestive Care',
  'First Aid',
  'Vitamins & Supplements',
  'Personal Care',
  'Cardiac Care',
  'Other Medicines',
];

export const AVATAR_PRESETS = [
  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=200&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=200&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
];

// =========================================================================
// REALISTIC SEED DATA (Exact match to CustomerPortal.tsx)
// =========================================================================

export const SAMPLE_PHARMACIES: Pharmacy[] = [
  {
    id: 'seed-apollo',
    name: 'Apollo Pharmacy',
    area: 'Adyar',
    address: 'Adyar, Chennai, Tamil Nadu',
    licenseRef: 'DL-TN/2024',
    operatingHours: '8:00 AM – 11:00 PM',
    distance: '1.5 km away',
    phone: '+91 44 2441 0022',
    isOpen: true,
    coverage: 'Express 30-min Delivery to your address',
  },
  {
    id: 'seed-wellness',
    name: 'Wellness Forever',
    area: 'Besant Nagar',
    address: 'Besant Nagar, Chennai, Tamil Nadu',
    licenseRef: 'DL-TN/2024',
    operatingHours: '8:00 AM – 11:00 PM',
    distance: '1.5 km away',
    phone: '+91 44 2491 5533',
    isOpen: true,
    coverage: 'Standard 45–60 min Delivery',
  },
  {
    id: 'seed-medplus',
    name: 'MedPlus Health Store',
    area: 'Mylapore',
    address: 'Mylapore, Chennai, Tamil Nadu',
    licenseRef: 'DL-TN/2024/205',
    operatingHours: '8:00 AM – 10:30 PM',
    distance: '4.5 km away',
    phone: '+91 44 2464 8899',
    isOpen: true,
    coverage: 'Standard 50-min Delivery to Mylapore & RA Puram',
  },
];

export const SAMPLE_MEDICINES: Medicine[] = [
  { id: 'med-1', name: 'Paracetamol', strength: '500 mg', dosageForm: 'Tablet', category: 'Fever & Pain Relief', genericName: 'Acetaminophen', packSize: 'Strip of 10', requiresPrescription: false, price: '20.00' },
  { id: 'med-2', name: 'Ibuprofen', strength: '200 mg', dosageForm: 'Tablet', category: 'Fever & Pain Relief', genericName: 'Ibuprofen', packSize: 'Strip of 10', requiresPrescription: false, price: '32.50' },
  { id: 'med-3', name: 'Cetirizine', strength: '10 mg', dosageForm: 'Tablet', category: 'Cold & Cough', genericName: 'Cetirizine HCl', packSize: 'Strip of 10', requiresPrescription: false, price: '28.00' },
  { id: 'med-4', name: 'Saline nasal spray', strength: '0.65%', dosageForm: 'Nasal spray', category: 'Cold & Cough', genericName: 'Sodium Chloride', packSize: 'Bottle of 30 ml', requiresPrescription: false, price: '75.00' },
  { id: 'med-5', name: 'Omeprazole', strength: '20 mg', dosageForm: 'Capsule', category: 'Digestive Care', genericName: 'Omeprazole', packSize: 'Strip of 15', requiresPrescription: false, price: '65.00' },
  { id: 'med-6', name: 'ORS', strength: '21 g', dosageForm: 'Powder sachet', category: 'Digestive Care', genericName: 'Oral Rehydration Salts', packSize: 'Box of 5 Sachets', requiresPrescription: false, price: '45.00' },
  { id: 'med-7', name: 'Antiseptic Solution', strength: '100 ml', dosageForm: 'Liquid', category: 'First Aid', genericName: 'Chlorhexidine & Cetrimide', packSize: 'Bottle of 100 ml', requiresPrescription: false, price: '60.00' },
  { id: 'med-8', name: 'Adhesive Bandages', strength: 'Standard', dosageForm: 'Strips', category: 'First Aid', genericName: 'Elastic Adhesive', packSize: 'Pack of 20', requiresPrescription: false, price: '50.00' },
  { id: 'med-9', name: 'Vitamin C', strength: '500 mg', dosageForm: 'Tablet', category: 'Vitamins & Supplements', genericName: 'Ascorbic Acid', packSize: 'Bottle of 60', requiresPrescription: false, price: '120.00' },
  { id: 'med-10', name: 'Vitamin D3', strength: '60000 IU', dosageForm: 'Capsule', category: 'Vitamins & Supplements', genericName: 'Cholecalciferol', packSize: 'Pack of 4', requiresPrescription: false, price: '95.00' },
  { id: 'med-11', name: 'Hand Sanitizer', strength: '70% Alcohol', dosageForm: 'Gel', category: 'Personal Care', genericName: 'Ethyl Alcohol', packSize: 'Bottle of 200 ml', requiresPrescription: false, price: '85.00' },
  { id: 'med-12', name: 'Amoxicillin', strength: '500 mg', dosageForm: 'Capsule', category: 'Other Medicines', genericName: 'Amoxicillin Trihydrate', packSize: 'Strip of 10', requiresPrescription: true, price: '85.00' },
  { id: 'med-13', name: 'Azithromycin', strength: '500 mg', dosageForm: 'Tablet', category: 'Other Medicines', genericName: 'Azithromycin', packSize: 'Strip of 3', requiresPrescription: true, price: '110.00' },
  { id: 'med-14', name: 'Metformin', strength: '500 mg', dosageForm: 'Tablet', category: 'Other Medicines', genericName: 'Metformin Hydrochloride', packSize: 'Strip of 10', requiresPrescription: true, price: '35.00' },
];

export const SAMPLE_ORDERS: Order[] = [
  // Exact match to Screenshots: MG-D7D42108, MG-F2BD47D8, MG-DEMO004, REQ-2026-079
  {
    id: 'req-mg-ea95781e',
    publicId: 'MG-EA95781E',
    status: 'DELIVERED',
    createdAt: '2026-11-19T10:30:00.000Z',
    customerNotes: '',
    paymentMethod: 'COD',
    paymentStatus: 'PENDING',
    isSample: true,
    pharmacyAssignments: [{ pharmacy: SAMPLE_PHARMACIES[0] }],
    address: {
      id: 'addr-default',
      label: 'Home',
      receiverName: 'Priya Raman',
      receiverPhone: '9876543210',
      line1: 'Flat 4B, Emerald Heights',
      area: 'Adyar',
      city: 'Chennai',
      postalCode: '600020',
      isDefault: true,
    },
    items: [
      { id: 'item-ibup', description: 'Ibuprofen 200 mg - Tablet', quantity: 1, availability: 'AVAILABLE' },
    ],
    files: [],
    estimates: [],
    statusHistory: [
      { toStatus: 'NEW', createdAt: '2026-10-23T00:10:00.000Z' },
      { toStatus: 'ASSIGNED', createdAt: '2026-10-23T00:25:00.000Z' },
    ],
  },
  {
    id: 'req-mg-f2bd47d8',
    publicId: 'MG-F2BD47D8',
    status: 'ASSIGNED',
    createdAt: '2026-10-22T17:34:00.000Z',
    customerNotes: '',
    paymentMethod: 'COD',
    paymentStatus: 'PENDING',
    isSample: true,
    pharmacyAssignments: [{ pharmacy: SAMPLE_PHARMACIES[0] }],
    address: {
      id: 'addr-default',
      label: 'Home',
      receiverName: 'Priya Raman',
      receiverPhone: '9876543210',
      line1: 'Flat 4B, Emerald Heights',
      area: 'Adyar',
      city: 'Chennai',
      postalCode: '600020',
      isDefault: true,
    },
    items: [
      { id: 'item-cet', description: 'Cetirizine 10 mg - Tablet', quantity: 1, availability: 'AVAILABLE' },
      { id: 'item-sal', description: 'Saline nasal spray 0.65% - Nasal spray', quantity: 1, availability: 'AVAILABLE' },
    ],
    files: [],
    estimates: [],
    statusHistory: [
      { toStatus: 'NEW', createdAt: '2026-10-22T17:20:00.000Z' },
      { toStatus: 'ASSIGNED', createdAt: '2026-10-22T17:34:00.000Z' },
    ],
  },
  {
    id: 'sample-req-est',
    publicId: 'MG-DEMO004',
    status: 'ESTIMATED',
    createdAt: '2026-10-22T22:13:00.000Z',
    prescriptionIssueDate: '2026-10-15',
    prescriptionExpiryDate: '2027-01-15',
    prescriptionVerificationStatus: 'VERIFIED',
    customerNotes: 'Please verify antibiotic dosage with doctor slip.',
    isSample: true,
    pharmacyAssignments: [{ pharmacy: SAMPLE_PHARMACIES[0] }],
    address: {
      id: 'addr-default',
      label: 'Home',
      receiverName: 'Priya Raman',
      receiverPhone: '9876543210',
      line1: 'Flat 4B, Emerald Heights',
      area: 'Adyar',
      city: 'Chennai',
      postalCode: '600020',
      isDefault: true,
    },
    items: [
      { id: 'item-1', description: 'Paracetamol 500 mg', quantity: 1, availability: 'AVAILABLE' },
      { id: 'item-2', description: 'Augmentin 625 Duo', quantity: 1, availability: 'UNAVAILABLE' },
    ],
    files: [
      {
        id: 'file-1',
        originalName: 'Dr_Ramesh_Prescription_Oct2026.pdf',
        mimeType: 'application/pdf',
        size: 348120,
        createdAt: '2026-10-22T22:00:00.000Z',
      },
    ],
    estimates: [
      {
        id: 'est-v1',
        version: 1,
        total: '125.50',
        deliveryFee: '0.00',
        taxAmount: '12.50',
        createdAt: '2026-10-22T22:10:00.000Z',
        expiresAt: new Date(Date.now() + 82800000).toISOString(),
        note: 'Prescription verified. Augmentin 625 Duo is currently out of stock; proposed clinically identical Amoxyclav 625 mg (Sun Pharma). All batches certified fresh.',
        items: [
          {
            id: 'est-item-1',
            description: 'Paracetamol 500 mg (Strip of 10 Tablets)',
            quantity: 1,
            unitPrice: '20.00',
            lineTotal: '20.00',
            supplyStatus: 'Available to Supply',
            approved: true,
          },
          {
            id: 'est-item-2',
            description: 'Augmentin 625 Duo (Strip of 10 Tablets)',
            quantity: 1,
            unitPrice: '0.00',
            lineTotal: '0.00',
            supplyStatus: 'Unavailable',
            genericDetail: 'Out of stock at Adyar branch',
            approved: false,
          },
          {
            id: 'est-item-3',
            description: 'Amoxyclav 625 mg (Generic Co-Amoxiclav, Sun Pharma)',
            quantity: 1,
            unitPrice: '185.00',
            lineTotal: '185.00',
            supplyStatus: 'Alternative Proposed',
            isAlternative: true,
            replacesDescription: 'Augmentin 625 Duo',
            genericDetail: 'Active Ingredients: Amoxicillin 500mg + Clavulanic Acid 125mg',
            approved: true,
          },
        ],
      },
    ],
    statusHistory: [
      { toStatus: 'NEW', createdAt: '2026-10-22T21:30:00.000Z', note: 'Request submitted by customer' },
      { toStatus: 'REVIEWING', createdAt: '2026-10-22T21:45:00.000Z', note: 'Pharmacist inspecting inventory' },
      { toStatus: 'ESTIMATED', createdAt: '2026-10-22T22:13:00.000Z', note: 'Itemized estimate v1 issued' },
    ],
  },

  // 2. One request awaiting pharmacy review
  {
    id: 'sample-req-rev',
    publicId: 'REQ-2026-081',
    status: 'REVIEWING',
    createdAt: '2026-10-22T21:13:00.000Z',
    customerNotes: 'Need delivery before 6 PM please.',
    isSample: true,
    pharmacyAssignments: [{ pharmacy: SAMPLE_PHARMACIES[1] }],
    address: {
      id: 'addr-default',
      label: 'Home',
      receiverName: 'Priya Raman',
      receiverPhone: '9876543210',
      line1: 'Flat 4B, Emerald Heights',
      area: 'Adyar',
      city: 'Chennai',
      postalCode: '600020',
      isDefault: true,
    },
    items: [
      { id: 'item-3', description: 'Saline Nasal Spray 0.65%', quantity: 2 },
      { id: 'item-4', description: 'Cetirizine 10 mg', quantity: 1 },
    ],
    estimates: [],
    statusHistory: [
      { toStatus: 'NEW', createdAt: '2026-10-22T20:30:00.000Z' },
      { toStatus: 'REVIEWING', createdAt: '2026-10-22T21:13:00.000Z', note: 'Checking warehouse stock' },
    ],
  },

  // 3. One request requiring prescription clarification
  {
    id: 'sample-req-clarif',
    publicId: 'REQ-2026-079',
    status: 'NEEDS_DETAILS',
    createdAt: '2026-10-22T19:30:00.000Z',
    clarificationRequired: true,
    clarificationReason: 'Page 2 of prescription is blurry. Pharmacist cannot verify the dosage for Metformin.',
    isSample: true,
    pharmacyAssignments: [{ pharmacy: SAMPLE_PHARMACIES[0] }],
    address: {
      id: 'addr-default',
      label: 'Home',
      receiverName: 'Priya Raman',
      receiverPhone: '9876543210',
      line1: 'Flat 4B, Emerald Heights',
      area: 'Adyar',
      city: 'Chennai',
      postalCode: '600020',
      isDefault: true,
    },
    items: [{ id: 'item-5', description: 'Metformin 500 mg', quantity: 1 }],
    files: [
      {
        id: 'file-clarif',
        originalName: 'Rx_Scan_Blurry_Page2.jpg',
        mimeType: 'image/jpeg',
        size: 512000,
        createdAt: '2026-10-22T19:30:00.000Z',
      },
    ],
    estimates: [],
    statusHistory: [
      { toStatus: 'NEW', createdAt: '2026-10-22T19:30:00.000Z' },
      { toStatus: 'NEEDS_DETAILS', createdAt: '2026-10-22T20:00:00.000Z', note: 'Requested clearer prescription upload' },
    ],
  },

  // 4. One order out for delivery (Live GPS / ETA)
  {
    id: 'sample-ord-live',
    publicId: 'ORD-2026-048',
    status: 'IN_DELIVERY',
    createdAt: '2026-10-22T17:13:00.000Z',
    paymentMethod: 'COD',
    paymentStatus: 'PENDING',
    isSample: true,
    pharmacyAssignments: [{ pharmacy: SAMPLE_PHARMACIES[0] }],
    deliveryAssignments: [
      {
        partner: { id: 'rider-1', name: 'Sanjay Kumar', phone: '+91 98401 44320', vehicle: 'Two-Wheeler (TN-07-CD-4921)' },
        status: 'IN_DELIVERY',
        locations: [{ latitude: 13.0035, longitude: 80.2541, recordedAt: new Date().toISOString() }],
      },
    ],
    address: {
      id: 'addr-default',
      label: 'Home',
      receiverName: 'Priya Raman',
      receiverPhone: '9876543210',
      line1: 'Flat 4B, Emerald Heights',
      area: 'Adyar',
      city: 'Chennai',
      postalCode: '600020',
      isDefault: true,
    },
    items: [
      { id: 'item-6', description: 'Antiseptic Solution 100 ml', quantity: 1 },
      { id: 'item-7', description: 'Adhesive Bandages Pack of 20', quantity: 2 },
      { id: 'item-8', description: 'Vitamin C 500 mg', quantity: 1 },
    ],
    estimates: [
      {
        id: 'est-v2',
        version: 1,
        total: '310.00',
        deliveryFee: '0.00',
        items: [
          { id: 'ei-1', description: 'Antiseptic Solution 100 ml', quantity: 1, unitPrice: '60.00', lineTotal: '60.00' },
          { id: 'ei-2', description: 'Adhesive Bandages Pack of 20', quantity: 2, unitPrice: '50.00', lineTotal: '100.00' },
          { id: 'ei-3', description: 'Vitamin C 500 mg (Bottle of 60)', quantity: 1, unitPrice: '120.00', lineTotal: '120.00' },
        ],
      },
    ],
    statusHistory: [
      { toStatus: 'CONFIRMED', createdAt: '2026-10-22T17:15:00.000Z' },
      { toStatus: 'PREPARING', createdAt: '2026-10-22T17:30:00.000Z', note: 'Pharmacist packed & sealed' },
      { toStatus: 'READY', createdAt: '2026-10-22T17:50:00.000Z', note: 'Handed to partner' },
      { toStatus: 'IN_DELIVERY', createdAt: '2026-10-22T18:05:00.000Z', note: 'Rider Sanjay en route' },
    ],
  },

  // 5. One confirmed order being prepared
  {
    id: 'sample-ord-prep',
    publicId: 'ORD-2026-052',
    status: 'PREPARING',
    createdAt: '2026-10-22T16:00:00.000Z',
    paymentMethod: 'ONLINE',
    paymentStatus: 'PAID',
    paymentRef: 'UPI-99214488',
    isSample: true,
    pharmacyAssignments: [{ pharmacy: SAMPLE_PHARMACIES[0] }],
    address: {
      id: 'addr-default',
      label: 'Home',
      receiverName: 'Priya Raman',
      receiverPhone: '9876543210',
      line1: 'Flat 4B, Emerald Heights',
      area: 'Adyar',
      city: 'Chennai',
      postalCode: '600020',
      isDefault: true,
    },
    items: [
      { id: 'item-9', description: 'Omeprazole 20 mg (Strip of 15)', quantity: 2 },
      { id: 'item-10', description: 'ORS Sachets (Box of 5)', quantity: 1 },
    ],
    estimates: [
      {
        id: 'est-v3',
        version: 1,
        total: '175.00',
        deliveryFee: '0.00',
        items: [
          { id: 'ei-4', description: 'Omeprazole 20 mg', quantity: 2, unitPrice: '65.00', lineTotal: '130.00' },
          { id: 'ei-5', description: 'ORS Sachets', quantity: 1, unitPrice: '45.00', lineTotal: '45.00' },
        ],
      },
    ],
    statusHistory: [
      { toStatus: 'CONFIRMED', createdAt: '2026-10-22T16:05:00.000Z' },
      { toStatus: 'PREPARING', createdAt: '2026-10-22T16:20:00.000Z', note: 'Licensed pharmacist inspecting batch expiry' },
    ],
  },

  // 6. One delivered order with receipt
  {
    id: 'sample-ord-deliv',
    publicId: 'ORD-2026-035',
    status: 'DELIVERED',
    createdAt: '2026-10-20T11:00:00.000Z',
    paymentMethod: 'ONLINE',
    paymentStatus: 'PAID',
    paymentRef: 'PAY-MED-22019',
    isSample: true,
    pharmacyAssignments: [{ pharmacy: SAMPLE_PHARMACIES[0] }],
    deliveryAssignments: [{ partner: { id: 'r2', name: 'Ramesh Patel', phone: '+91 98401 55431' }, status: 'DELIVERED' }],
    address: {
      id: 'addr-default',
      label: 'Home',
      receiverName: 'Priya Raman',
      receiverPhone: '9876543210',
      line1: 'Flat 4B, Emerald Heights',
      area: 'Adyar',
      city: 'Chennai',
      postalCode: '600020',
      isDefault: true,
    },
    items: [
      { id: 'item-11', description: 'Vitamin D3 60000 IU (Pack of 4)', quantity: 2 },
      { id: 'item-12', description: 'Hand Sanitizer 70% Gel (200 ml)', quantity: 1 },
    ],
    estimates: [
      {
        id: 'est-v4',
        version: 1,
        total: '275.00',
        deliveryFee: '0.00',
        items: [
          { id: 'ei-6', description: 'Vitamin D3 60000 IU (Pack of 4)', quantity: 2, unitPrice: '95.00', lineTotal: '190.00' },
          { id: 'ei-7', description: 'Hand Sanitizer 70% Gel (200 ml)', quantity: 1, unitPrice: '85.00', lineTotal: '85.00' },
        ],
      },
    ],
    statusHistory: [
      { toStatus: 'CONFIRMED', createdAt: '2026-10-20T11:05:00.000Z' },
      { toStatus: 'PREPARING', createdAt: '2026-10-20T11:20:00.000Z' },
      { toStatus: 'READY', createdAt: '2026-10-20T11:45:00.000Z' },
      { toStatus: 'IN_DELIVERY', createdAt: '2026-10-20T12:00:00.000Z' },
      { toStatus: 'DELIVERED', createdAt: '2026-10-20T12:25:00.000Z', note: 'Delivered at front door' },
    ],
  },
];

export const SAMPLE_NOTIFICATIONS: CustomerNotification[] = [
  {
    id: 'n-1',
    type: 'ESTIMATE_READY',
    title: 'Quote Ready · ₹205.00',
    message: 'Apollo Pharmacy sent your quote.',
    createdAt: new Date(Date.now() - 1800000).toISOString(),
    orderId: 'sample-req-est',
    targetNav: 'estimate-review',
  },
  {
    id: 'n-2',
    type: 'ACTION_REQUIRED',
    title: 'Action Needed',
    message: 'Upload a clearer prescription photo.',
    createdAt: new Date(Date.now() - 10800000).toISOString(),
    orderId: 'sample-req-clarif',
    targetNav: 'requests',
  },
  {
    id: 'n-3',
    type: 'OUT_FOR_DELIVERY',
    title: 'Out for Delivery',
    message: 'Rider is on the way.',
    createdAt: new Date(Date.now() - 1800000).toISOString(),
    orderId: 'sample-ord-live',
    targetNav: 'order-tracking',
  },
  {
    id: 'n-4',
    type: 'DELIVERED',
    title: 'Order Delivered',
    message: 'Your medicines arrived safely.',
    createdAt: new Date(Date.now() - 86400000 * 2 + 7200000).toISOString(),
    orderId: 'sample-ord-deliv',
    targetNav: 'payments',
  },
];

export const DEFAULT_ADDRESSES: Address[] = [
  {
    id: 'addr-default',
    label: 'Home',
    receiverName: 'Priya Raman',
    receiverPhone: '9876543210',
    line1: 'Flat 4B, Emerald Heights',
    area: 'Adyar',
    city: 'Chennai',
    postalCode: '600020',
    isDefault: true,
  },
  {
    id: 'addr-work',
    label: 'Office',
    receiverName: 'Priya Raman',
    receiverPhone: '9876543210',
    line1: 'Olympia Tech Park, Guindy',
    area: 'Guindy',
    city: 'Chennai',
    postalCode: '600032',
    isDefault: false,
  },
];

// Helper date formatters matching web screenshot
function formatSubmittedDate(dateStr: string) {
  try {
    const d = new Date(dateStr);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const day = d.getDate();
    const month = months[d.getMonth()];
    const year = d.getFullYear();
    let hours = d.getHours();
    const minutes = d.getMinutes().toString().padStart(2, '0');
    const ampm = hours >= 12 ? 'pm' : 'am';
    hours = hours % 12;
    hours = hours ? hours : 12;
    return `${day} ${month} ${year}, ${hours}:${minutes} ${ampm}`;
  } catch {
    return dateStr;
  }
}

function formatOrderedDate(dateStr: string) {
  try {
    const d = new Date(dateStr);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const day = d.getDate();
    const month = months[d.getMonth()];
    const year = d.getFullYear();
    return `${day} ${month} ${year}`;
  } catch {
    return dateStr;
  }
}

function formatMobileNotification(n: CustomerNotification, orderList: Order[] = []) {
  const type = (n.type || '').toUpperCase();
  const rawTitle = (n.title || '').trim();
  const rawMsg = (n.message || '').trim();
  const combined = `${rawTitle} ${rawMsg}`;
  const isQuotation =
    type === 'QUOTATION_RECEIVED' ||
    type === 'ESTIMATE_READY' ||
    /quotation|estimate ready/i.test(rawTitle);

  const ord = n.orderId ? orderList.find((o) => o.id === n.orderId) : undefined;
  const pharmacyName = ord?.pharmacyAssignments?.[0]?.pharmacy?.name || '';
  const amtMatch = combined.match(/₹\s*([0-9]+(?:\.[0-9]{1,2})?)/);
  const amtText = amtMatch ? `₹${amtMatch[1]}` : '';
  const codeMatch = combined.match(/\b(MG-[A-Z0-9]+|REQ-[A-Z0-9-]+|ORD-[A-Z0-9-]+)\b/i);
  const orderCode = ord?.publicId || codeMatch?.[1] || '';

  if (isQuotation) {
    return {
      isQuotation: true,
      title: amtText ? `Quote Ready · ${amtText}` : 'Quote Ready',
      message: pharmacyName
        ? `${pharmacyName} sent your quote.`
        : orderCode
          ? `Quote ready for ${orderCode}.`
          : 'Your pharmacy quote is ready.',
    };
  }
  if (type === 'PRESCRIPTION_SUBMITTED') {
    return {
      isQuotation: false,
      title: 'Request Sent',
      message: pharmacyName ? `Sent to ${pharmacyName}.` : orderCode ? `Sent ${orderCode} for review.` : 'Sent to pharmacy for review.',
    };
  }
  if (type === 'PHARMACY_ASSIGNED') {
    return {
      isQuotation: false,
      title: 'Pharmacy Checking Stock',
      message: pharmacyName ? `${pharmacyName} is reviewing.` : 'Pharmacist is reviewing your Rx.',
    };
  }
  if (type === 'PHARMACY_SEARCH') {
    return {
      isQuotation: false,
      title: 'Finding Pharmacy',
      message: 'Checking another pharmacy nearby.',
    };
  }
  if (type === 'ORDER_PAYMENT_PENDING') {
    return {
      isQuotation: false,
      title: 'Payment Pending',
      message: 'Complete payment to confirm.',
    };
  }
  if (type === 'ORDER_PAYMENT_FAILED') {
    return {
      isQuotation: false,
      title: 'Payment Failed',
      message: 'Tap to retry payment.',
    };
  }
  if (type === 'PAYMENT_SUCCESSFUL' || type === 'ORDER_PAID' || type === 'ORDER_CONFIRMED') {
    return {
      isQuotation: false,
      title: 'Order Confirmed',
      message: orderCode ? `${orderCode} confirmed.` : 'Payment received.',
    };
  }
  if (type === 'ORDER_PREPARING') {
    return {
      isQuotation: false,
      title: 'Preparing Medicines',
      message: pharmacyName ? `${pharmacyName} is packing.` : 'Pharmacy is packing your order.',
    };
  }
  if (type === 'ORDER_READY_FOR_PICKUP') {
    return {
      isQuotation: false,
      title: 'Ready for Pickup',
      message: 'Waiting for delivery rider.',
    };
  }
  if (type === 'ORDER_RIDER_ASSIGNED') {
    return {
      isQuotation: false,
      title: 'Rider Assigned',
      message: 'Rider will pick up soon.',
    };
  }
  if (type === 'ORDER_PICKED_UP') {
    return {
      isQuotation: false,
      title: 'Order Picked Up',
      message: 'Rider has your medicines.',
    };
  }
  if (type === 'ORDER_OUT_FOR_DELIVERY' || type === 'OUT_FOR_DELIVERY' || type === 'ORDER_IN_DELIVERY') {
    return {
      isQuotation: false,
      title: 'Out for Delivery',
      message: 'Rider is on the way.',
    };
  }
  if (type === 'ORDER_DELIVERED' || type === 'DELIVERED') {
    return {
      isQuotation: false,
      title: 'Order Delivered',
      message: 'Your medicines arrived safely.',
    };
  }
  if (type === 'ACTION_REQUIRED' || type === 'ORDER_NEEDS_DETAILS') {
    return {
      isQuotation: false,
      title: 'Action Needed',
      message: 'Upload a clearer prescription photo.',
    };
  }
  if (type === 'ORDER_CANCELLED' || type === 'ORDER_REJECTED' || type === 'ORDER_PHARMACY_UNAVAILABLE') {
    return {
      isQuotation: false,
      title: 'Request Closed',
      message: 'Tap to view order details.',
    };
  }

  const firstSentence = rawMsg.split(/(?<=[.!?])\s+/)[0] || rawMsg;
  const shortTitle = rawTitle.replace(/\s*[·\-–]\s*(MG|REQ|ORD)-[A-Z0-9-]+/gi, '').trim() || 'Order Update';
  return {
    isQuotation: false,
    title: shortTitle.slice(0, 34),
    message: firstSentence.slice(0, 62) || 'Tap to view details.',
  };
}

// =========================================================================
// SMOOTH GREEN-TO-WHITE GRADIENT HEADER SYSTEM (Pure RN, All DPIs)
// =========================================================================

type GradientStop = { color: string; at: number };

const CUSTOMER_FULL_STOPS: GradientStop[] = [
  { color: '#20C75A', at: 0 },
  { color: '#42D879', at: 0.35 },
  { color: '#A5EFC0', at: 0.72 },
  { color: '#FFFFFF', at: 1 },
];

const DASHBOARD_HEADER_STOPS: GradientStop[] = [
  { color: '#2DCE6A', at: 0 },
  { color: '#42D879', at: 0.32 },
  { color: '#A5EFC0', at: 0.70 },
  { color: '#FFFFFF', at: 1 },
];

const SUBPAGE_HEADER_STOPS: GradientStop[] = [
  { color: '#2DCE6A', at: 0 },
  { color: '#42D879', at: 0.44 },
  { color: '#A5EFC0', at: 0.78 },
  { color: '#FFFFFF', at: 1 },
];

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
  );
}

function buildGradientBands(stops: GradientStop[], steps = 64): string[] {
  const parsed = stops.map((s) => ({ rgb: hexToRgb(s.color), at: s.at }));
  const result: string[] = [];
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    let left = parsed[0];
    let right = parsed[parsed.length - 1];
    for (let j = 0; j < parsed.length - 1; j++) {
      if (t >= parsed[j].at && t <= parsed[j + 1].at) {
        left = parsed[j];
        right = parsed[j + 1];
        break;
      }
    }
    const span = Math.max(0.0001, right.at - left.at);
    const localT = Math.max(0, Math.min(1, (t - left.at) / span));
    const r = left.rgb[0] + (right.rgb[0] - left.rgb[0]) * localT;
    const g = left.rgb[1] + (right.rgb[1] - left.rgb[1]) * localT;
    const b = left.rgb[2] + (right.rgb[2] - left.rgb[2]) * localT;
    result.push(rgbToHex(r, g, b));
  }
  return result;
}

const TOPBAR_GRADIENT_BANDS = buildGradientBands(
  [
    { color: '#20C75A', at: 0 },
    { color: '#2DCE6A', at: 1 },
  ],
  24
);
const DASHBOARD_GRADIENT_BANDS = buildGradientBands(DASHBOARD_HEADER_STOPS, 72);
const SUBPAGE_GRADIENT_BANDS = buildGradientBands(SUBPAGE_HEADER_STOPS, 64);
const AUTH_GRADIENT_BANDS = buildGradientBands(CUSTOMER_FULL_STOPS, 72);

function SmoothGradientBackdrop({
  bands,
  baseColor = '#FFFFFF',
}: {
  bands: string[];
  baseColor?: string;
}) {
  const count = bands.length;
  const sliceHeightPct = 100 / count + 0.55;
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: baseColor, overflow: 'hidden' }]}
    >
      {bands.map((color, idx) => (
        <View
          key={idx}
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: `${(idx * 100) / count}%`,
            height: `${sliceHeightPct}%`,
            backgroundColor: color,
          }}
        />
      ))}
    </View>
  );
}

function ScreenGradientHeader({
  title,
  subtitle,
  horizontalPad,
  compact,
  maxContentWidth,
  rightSlot,
  topSlot,
  badgeSlot,
}: {
  title: string;
  subtitle?: string;
  horizontalPad: number;
  compact?: boolean;
  maxContentWidth?: number;
  rightSlot?: React.ReactNode;
  topSlot?: React.ReactNode;
  badgeSlot?: React.ReactNode;
}) {
  return (
    <View style={styles.screenGradientHeaderWrap}>
      <View
        style={[
          { paddingHorizontal: horizontalPad, width: '100%', alignSelf: 'center' },
          maxContentWidth ? { maxWidth: maxContentWidth } : null,
        ]}
      >
        {topSlot ? <View style={{ marginBottom: 8 }}>{topSlot}</View> : null}
        <View style={styles.screenHeaderTitleRow}>
          <View style={{ flex: 1, minWidth: 160 }}>
            <Text style={[styles.screenGradientHeading, compact && { fontSize: 19.5 }]}>
              {title}
            </Text>
          </View>
          {rightSlot}
          {badgeSlot}
        </View>
        {subtitle ? (
          <Text style={[styles.screenGradientSubheading, compact && { fontSize: 12.2 }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

// =========================================================================
// API REQUEST HELPER
// =========================================================================

const CANDIDATE_API_BASES = Platform.OS === 'android'
  ? ['http://127.0.0.1:3000/api', 'http://10.85.52.184:3000/api', 'http://10.0.2.2:3000/api', 'http://localhost:3000/api']
  : ['http://localhost:3000/api', 'http://127.0.0.1:3000/api'];

let currentApiBase = (() => {
  const hostUri = Constants.expoConfig?.hostUri || (Constants as any).manifest2?.extra?.expoClient?.hostUri;
  const hostIp = hostUri ? hostUri.split(':')[0] : null;

  if (hostIp && !hostIp.includes('localhost') && !hostIp.includes('127.0.0.1')) {
    return `http://${hostIp}:3000/api`;
  }

  return CANDIDATE_API_BASES[0];
})();

function getApiBase(): string {
  return currentApiBase;
}

function resolveAvatarUrl(url?: string | null): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('file:')) {
    return url;
  }
  const cleanUrl = url.startsWith('/') ? url : `/${url}`;
  try {
    const baseOrigin = new URL(currentApiBase).origin;
    return `${baseOrigin}${cleanUrl.startsWith('/api') ? cleanUrl : `/api${cleanUrl}`}`;
  } catch {
    return `${currentApiBase.replace(/\/api$/, '')}${cleanUrl.startsWith('/api') ? cleanUrl : `/api${cleanUrl}`}`;
  }
}

async function api<T>(path: string, token: string, options: RequestInit = {}): Promise<T> {
  const isFormData = options.body instanceof FormData;
  const timeoutMs = path.includes('/auth/') ? 12000 : path.endsWith('/tracking-route') ? 25000 : isFormData ? 30000 : 12000;

  const attempt = async (base: string): Promise<T> => {
    if (isFormData && Platform.OS !== 'web') {
      return new Promise<T>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open((options.method || 'POST').toUpperCase(), `${base}${path}`);
        xhr.timeout = timeoutMs;
        if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
        xhr.setRequestHeader('Accept', 'application/json');
        xhr.onload = () => {
          let parsed: any = {};
          try {
            parsed = xhr.responseText ? JSON.parse(xhr.responseText) : {};
          } catch {
            parsed = {};
          }
          if (xhr.status >= 200 && xhr.status < 300) {
            currentApiBase = base;
            resolve(parsed as T);
          } else {
            const error: any = new Error(requestErrorMessage(xhr.status, parsed?.message));
            error.status = xhr.status;
            reject(error);
          }
        };
        xhr.onerror = () => reject(new Error('Could not reach ZIVIPLUS. Check your connection and try again.'));
        xhr.ontimeout = () => reject(new Error('This request timed out. Check your connection and try again.'));
        xhr.send(options.body as any);
      });
    }

    const headers = new Headers(options.headers);
    if (token) headers.set('authorization', `Bearer ${token}`);
    if (!isFormData) headers.set('content-type', 'application/json');
    const response = await requestFetch(`${base}${path}`, { ...options, headers }, timeoutMs);
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error: any = new Error(requestErrorMessage(response.status, body.message));
      error.status = response.status;
      throw error;
    }
    currentApiBase = base;
    return body as T;
  };

  try {
    return await attempt(currentApiBase);
  } catch (firstErr: any) {
    if (firstErr?.status) throw firstErr;
    for (const base of CANDIDATE_API_BASES) {
      if (base === currentApiBase) continue;
      try {
        return await attempt(base);
      } catch (err: any) {
        if (err?.status) throw err;
      }
    }
    throw firstErr;
  }
}

const safeStorage = {
  getItem: async (key: string): Promise<string | null> => {
    try {
      if (Platform.OS === 'web') return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
      return await SecureStore.getItemAsync(key);
    } catch {
      return null;
    }
  },
  setItem: async (key: string, val: string): Promise<void> => {
    try {
      if (Platform.OS === 'web') {
        if (typeof localStorage !== 'undefined') localStorage.setItem(key, val);
        return;
      }
      await SecureStore.setItemAsync(key, val);
    } catch { }
  },
  deleteItem: async (key: string): Promise<void> => {
    try {
      if (Platform.OS === 'web') {
        if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
        return;
      }
      await SecureStore.deleteItemAsync(key);
    } catch { }
  },
};

// =========================================================================
// MAIN APP COMPONENT
// =========================================================================

interface HomeBannerCarouselProps {
  onPress: () => void;
  isCompactScreen: boolean;
}

function HomeBannerCarousel({ onPress, isCompactScreen }: HomeBannerCarouselProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const activeIdxRef = useRef(0);
  activeIdxRef.current = activeIdx;

  const [cardWidth, setCardWidth] = useState(
    Dimensions.get('window').width - 32
  );
  const cardWidthRef = useRef(cardWidth);
  cardWidthRef.current = cardWidth;

  const TOTAL_SLIDES = 1 + BANNER_PHOTOS.length;

  const opacities = useRef(
    Array.from({ length: TOTAL_SLIDES }, (_, i) => new Animated.Value(i === 0 ? 1 : 0))
  ).current;

  const translateXs = useRef(
    Array.from({ length: TOTAL_SLIDES }, (_, i) => new Animated.Value(i === 0 ? 0 : 500))
  ).current;

  const goToSlide = useCallback((nextIdx: number, direction: 'forward' | 'backward' = 'forward') => {
    const currentIdx = activeIdxRef.current;
    if (currentIdx === nextIdx) return;
    activeIdxRef.current = nextIdx;

    const w = cardWidthRef.current || 360;
    const enterX = direction === 'forward' ? w : -w;
    const exitX = direction === 'forward' ? -w : w;

    // Position the next slide at entering edge (right for forward, left for backward)
    translateXs[nextIdx].setValue(enterX);

    Animated.parallel([
      Animated.timing(opacities[currentIdx], {
        toValue: 0,
        duration: 500,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(opacities[nextIdx], {
        toValue: 1,
        duration: 500,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateXs[currentIdx], {
        toValue: exitX,
        duration: 500,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateXs[nextIdx], {
        toValue: 0,
        duration: 500,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();

    setActiveIdx(nextIdx);
  }, [opacities, translateXs]);

  useEffect(() => {
    const timer = setInterval(() => {
      // Horizontal slide right to left: next slide enters from right, current exits to left
      goToSlide((activeIdxRef.current + 1) % TOTAL_SLIDES, 'forward');
    }, 4500);

    return () => clearInterval(timer);
  }, [activeIdx, goToSlide, TOTAL_SLIDES]);

  const touchStartX = useRef(0);
  const touchStartY = useRef(0);
  const isSwiping = useRef(false);

  const handleTouchStart = (e: any) => {
    touchStartX.current = e.nativeEvent.pageX;
    touchStartY.current = e.nativeEvent.pageY;
    isSwiping.current = false;
  };

  const handleTouchMove = (e: any) => {
    const dx = e.nativeEvent.pageX - touchStartX.current;
    if (Math.abs(dx) > 12) {
      isSwiping.current = true;
    }
  };

  const handleTouchEnd = (e: any) => {
    const dx = e.nativeEvent.pageX - touchStartX.current;
    const dy = e.nativeEvent.pageY - touchStartY.current;
    if (Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy)) {
      isSwiping.current = true;
      setTimeout(() => {
        isSwiping.current = false;
      }, 350);
      if (dx < 0) {
        // Swiping left -> next slide enters from right
        goToSlide((activeIdxRef.current + 1) % TOTAL_SLIDES, 'forward');
      } else {
        // Swiping right -> prev slide enters from left
        goToSlide((activeIdxRef.current - 1 + TOTAL_SLIDES) % TOTAL_SLIDES, 'backward');
      }
    } else {
      setTimeout(() => {
        isSwiping.current = false;
      }, 100);
    }
  };

  const handlePress = () => {
    if (!isSwiping.current) {
      onPress();
    }
  };

  const dark = useContext(DarkMode);
  return (
    <View style={{ gap: 10 }}>
      <Pressable
        style={[styles.homeBlueCard, { paddingVertical: 0, paddingHorizontal: 0 }]}
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w > 0) {
            setCardWidth(w);
            cardWidthRef.current = w;
          }
        }}
        onPress={handlePress}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        accessibilityRole="button"
        accessibilityLabel="Browse Partner Pharmacies Carousel"
      >
      {/* Slide 0: Original Blue Hero Banner with 3D Pills + Headline */}
      <AnimatedView
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: '#0284C7',
            opacity: opacities[0],
            transform: [{ translateX: translateXs[0] }],
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 20,
          },
        ]}
        pointerEvents="none"
      >
        <View style={styles.homeBlueCardAccent} pointerEvents="none" />
        <View style={styles.homeBlueCardAccent2} pointerEvents="none" />
        <View style={styles.homeCardLeftCol}>
          <Text style={[styles.homeBlueCardTitle, isCompactScreen && { fontSize: 22, lineHeight: 28 }]}>
            Medicine{'\n'}at your home
          </Text>
        </View>
        <Image
          source={homePills3D}
          style={[styles.homeBlueCardImg, isCompactScreen && { width: 104, height: 104 }]}
          resizeMode="contain"
        />
      </AnimatedView>

      {/* Slides 1..4: Pharmacy Illustrations (Wide 2:1 Responsive, No Distortion, No Text) */}
      {BANNER_PHOTOS.map((imgSrc, i) => {
        const slideIdx = i + 1;
        return (
          <AnimatedView
            key={i}
            style={[
              StyleSheet.absoluteFill,
              {
                opacity: opacities[slideIdx],
                transform: [{ translateX: translateXs[slideIdx] }],
                overflow: 'hidden',
              },
            ]}
            pointerEvents="none"
          >
            <Image
              source={imgSrc}
              style={{
                width: '100%',
                height: '100%',
              }}
              resizeMode="cover"
            />
          </AnimatedView>
        );
      })}

      </Pressable>

      {/* Indicator Dots cleanly below carousel */}
      <View style={styles.bannerDotsContainer} pointerEvents="box-none">
        {Array.from({ length: TOTAL_SLIDES }).map((_, dotIdx) => {
          const isActive = activeIdx === dotIdx;
          return (
            <Pressable
              key={dotIdx}
              hitSlop={{ top: 12, bottom: 12, left: 8, right: 8 }}
              style={[
                styles.bannerDot,
                isActive
                  ? styles.bannerDotActive
                  : [styles.bannerDotInactive, dark && styles.bannerDotInactiveDark],
              ]}
              onPress={(e) => {
                e?.stopPropagation?.();
                isSwiping.current = true;
                setTimeout(() => {
                  isSwiping.current = false;
                }, 350);
                const dir = dotIdx >= activeIdx ? 'forward' : 'backward';
                goToSlide(dotIdx, dir);
              }}
            />
          );
        })}
      </View>
    </View>
  );
}

const TOP_BAR_MIN_HEIGHT = 60;

export default function App() {
  const [dark, setDark] = useState(false);
  const [initialToken, setInitialToken] = useState('');
  const [storageReady, setStorageReady] = useState(false);
  const [splashVisible, setSplashVisible] = useState(true);

  const handleSplashFinish = useCallback(() => {
    setSplashVisible(false);
  }, []);

  const handleDarkChange = useCallback((value: boolean) => {
    setDark(value);
    void safeStorage.setItem('medigo-dark-mode', String(value));
  }, []);

  useEffect(() => {
    preloadSplashAssets();
    // Yield ~150ms so SplashScreen renders and decodes its tiny PNG layers uncontested before mounting heavy Home assets
    const minFrameYield = new Promise<void>((resolve) => setTimeout(resolve, 150));
    void Promise.all([
      safeStorage.getItem('medigo-dark-mode').catch(() => null),
      safeStorage.getItem('medigo-token').catch(() => ''),
      safeStorage.getItem('medigo-google-refresh').catch(() => null),
      minFrameYield,
    ]).then(async ([savedDark, savedToken, googleRefresh]) => {
      setDark(savedDark === 'true');
      if (googleRefresh) {
        try {
          const session = await api<{accessToken:string;refreshToken:string}>('/auth/google/refresh','',{method:'POST',body:JSON.stringify({refreshToken:googleRefresh})});
          await safeStorage.setItem('medigo-token',session.accessToken);
          await safeStorage.setItem('medigo-google-refresh',session.refreshToken);
          setInitialToken(session.accessToken);
        } catch (cause) {
          if ((cause as {status?:number}).status === 401) {
            await safeStorage.deleteItem('medigo-token');
            await safeStorage.deleteItem('medigo-google-refresh');
            setInitialToken('');
          } else setInitialToken(savedToken || '');
        }
      } else setInitialToken(savedToken || '');
      setStorageReady(true);
    });
  }, []);

  useEffect(() => {
    if (!splashVisible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, [splashVisible]);

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <RNView style={{ flex: 1 }}>
        <RNView style={{ flex: 1, zIndex: 1, elevation: 0 }}>
          {storageReady ? (
            <DarkMode.Provider value={dark}>
              <CustomerApp
                dark={dark}
                initialToken={initialToken}
                splashVisible={splashVisible}
                onDarkChange={handleDarkChange}
              />
            </DarkMode.Provider>
          ) : null}
        </RNView>
        {splashVisible ? (
          <RNView
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              zIndex: 99999,
              elevation: 999,
            }}
          >
            <SplashScreen onFinish={handleSplashFinish} />
          </RNView>
        ) : null}
      </RNView>
    </SafeAreaProvider>
  );
}

function CustomerApp({
  dark,
  initialToken,
  splashVisible,
  onDarkChange,
}: {
  dark: boolean;
  initialToken: string;
  splashVisible: boolean;
  onDarkChange: (value: boolean) => void;
}) {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const topSafeInset = Math.max(
    insets.top,
    Platform.OS === 'android' ? NativeStatusBar.currentHeight || 28 : 44,
  );
  const bottomSafeInset = insets.bottom;
  const isCompactScreen = windowWidth < 365;
  const isWideScreen = windowWidth >= 640;
  const horizontalPad = isWideScreen ? 24 : isCompactScreen ? 14 : 18;
  const maxContentWidth = isWideScreen ? 720 : undefined;
  const [topBarHeight, setTopBarHeight] = useState(topSafeInset + TOP_BAR_MIN_HEIGHT);

  const [token, setToken] = useState(initialToken);
  useEffect(() => {
    let active = true;
    let refreshing = false;
    const refresh = async () => {
      if (refreshing) return;
      const refreshToken = await safeStorage.getItem('medigo-google-refresh');
      if (!refreshToken) return;
      refreshing = true;
      try {
        const session = await api<{accessToken:string;refreshToken:string}>('/auth/google/refresh','',{method:'POST',body:JSON.stringify({refreshToken})});
        if (!active || await safeStorage.getItem('medigo-google-refresh') !== refreshToken) return;
        await safeStorage.setItem('medigo-token',session.accessToken);
        await safeStorage.setItem('medigo-google-refresh',session.refreshToken);
        setToken(session.accessToken);
      } catch (cause) {
        if ((cause as {status?:number}).status === 401 && active && await safeStorage.getItem('medigo-google-refresh') === refreshToken) {
          await safeStorage.deleteItem('medigo-google-refresh');
          await safeStorage.deleteItem('medigo-token');
          setToken('');
        }
      } finally { refreshing = false; }
    };
    const timer = setInterval(() => void refresh(),7*60*60*1000);
    const listener = AppState.addEventListener('change',state => { if (state === 'active') void refresh(); });
    return () => { active = false; clearInterval(timer); listener.remove(); };
  }, []);
  const [user, setUser] = useState<User>({
    id: '',
    role: '',
    email: '',
    name: '',
    phone: '',
  });
  const [activeNav, setActiveNav] = useState<NavItem>('dashboard');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [editProfileModal, setEditProfileModal] = useState(false);
  const [dismissedMenuBanner, setDismissedMenuBanner] = useState(false);

  // Top & Bottom Navigation Bar Hide/Show On Scroll Animation
  const mainScrollRef = useRef<any>(null);
  const navTranslateY = useRef(new Animated.Value(0)).current;
  const bottomNavTranslateY = useRef(new Animated.Value(0)).current;
  const brandOpacity = useRef(new Animated.Value(1)).current;
  const brandTranslateY = useRef(new Animated.Value(0)).current;
  const lastScrollY = useRef(0);
  const scrollDirection = useRef<'up' | 'down' | null>(null);
  const directionAnchorY = useRef(0);
  const isNavHidden = useRef(false);
  const isBrandVisible = useRef(true);
  const navVisibilityAnim = useRef<Animated.CompositeAnimation | null>(null);
  const brandVisibilityAnim = useRef<Animated.CompositeAnimation | null>(null);

  // Smooth Tab / Screen Switching Transition
  const prevNavRef = useRef<NavItem>(activeNav);
  const tabTransitionOpacity = useRef(new Animated.Value(1)).current;
  const tabTransitionTranslateX = useRef(new Animated.Value(0)).current;
  const tabTransitionAnim = useRef<Animated.CompositeAnimation | null>(null);

  const animateNavVisibility = useCallback(
    (hide: boolean) => {
      if (isNavHidden.current === hide) return;
      isNavHidden.current = hide;
      navVisibilityAnim.current?.stop();

      const anim = Animated.parallel([
        Animated.timing(navTranslateY, {
          toValue: hide ? -(topBarHeight + 24) : 0,
          duration: 220,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(bottomNavTranslateY, {
          toValue: hide ? 130 + bottomSafeInset : 0,
          duration: 220,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]);

      navVisibilityAnim.current = anim;
      anim.start(({ finished }) => {
        if (finished && navVisibilityAnim.current === anim) {
          navVisibilityAnim.current = null;
        }
      });
    },
    [bottomNavTranslateY, bottomSafeInset, navTranslateY, topBarHeight],
  );

  const animateBrandVisibility = useCallback(
    (visible: boolean) => {
      if (isBrandVisible.current === visible) return;
      isBrandVisible.current = visible;
      brandVisibilityAnim.current?.stop();

      const anim = Animated.parallel([
        Animated.timing(brandOpacity, {
          toValue: visible ? 1 : 0,
          duration: visible ? 200 : 150,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(brandTranslateY, {
          toValue: visible ? 0 : -14,
          duration: visible ? 200 : 150,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]);

      brandVisibilityAnim.current = anim;
      anim.start(({ finished }) => {
        if (finished && brandVisibilityAnim.current === anim) {
          brandVisibilityAnim.current = null;
        }
      });
    },
    [brandOpacity, brandTranslateY],
  );

  useEffect(() => {
    navVisibilityAnim.current?.stop();
    navVisibilityAnim.current = null;
    brandVisibilityAnim.current?.stop();
    brandVisibilityAnim.current = null;
    isNavHidden.current = false;
    isBrandVisible.current = true;
    navTranslateY.setValue(0);
    bottomNavTranslateY.setValue(0);
    brandOpacity.setValue(1);
    brandTranslateY.setValue(0);
    lastScrollY.current = 0;
    scrollDirection.current = null;
    directionAnchorY.current = 0;
    mainScrollRef.current?.scrollTo?.({ y: 0, animated: false });
  }, [activeNav, bottomNavTranslateY, brandOpacity, brandTranslateY, navTranslateY]);

  useEffect(() => {
    const prevNav = prevNavRef.current;
    if (prevNav === activeNav) return;
    prevNavRef.current = activeNav;

    const TAB_INDEX: Partial<Record<NavItem, number>> = {
      dashboard: 0,
      pharmacies: 1,
      'upload-rx': 2,
      'request-review': 2,
      orders: 3,
      'order-tracking': 3,
      requests: 3,
      'estimate-review': 3,
      checkout: 3,
      profile: 4,
    };
    const prevIdx = TAB_INDEX[prevNav];
    const nextIdx = TAB_INDEX[activeNav];
    const initialShift =
      prevIdx !== undefined && nextIdx !== undefined && prevIdx !== nextIdx
        ? nextIdx > prevIdx
          ? 18
          : -18
        : 0;

    tabTransitionAnim.current?.stop();
    tabTransitionOpacity.setValue(0.18);
    tabTransitionTranslateX.setValue(initialShift);

    const anim = Animated.parallel([
      Animated.timing(tabTransitionOpacity, {
        toValue: 1,
        duration: 210,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(tabTransitionTranslateX, {
        toValue: 0,
        duration: 230,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);

    tabTransitionAnim.current = anim;
    anim.start(({ finished }) => {
      if (finished && tabTransitionAnim.current === anim) {
        tabTransitionAnim.current = null;
      }
    });

    return () => {
      anim.stop();
    };
  }, [activeNav, tabTransitionOpacity, tabTransitionTranslateX]);

  const handleScroll = (event: any) => {
    const rawY = event?.nativeEvent?.contentOffset?.y ?? 0;
    const contentHeight = event?.nativeEvent?.contentSize?.height ?? 0;
    const layoutHeight = event?.nativeEvent?.layoutMeasurement?.height ?? 0;
    const maxScrollY =
      contentHeight > 0 && layoutHeight > 0
        ? Math.max(0, contentHeight - layoutHeight)
        : Number.POSITIVE_INFINITY;

    // Clamp to scrollable bounds so top/bottom overscroll bounce never flickers header elements
    const currentY = Math.max(0, Math.min(rawY, maxScrollY));

    // Only at the top of the page should MEDIGO logo & tagline reappear alongside the buttons
    if (currentY <= 8) {
      lastScrollY.current = currentY;
      scrollDirection.current = null;
      directionAnchorY.current = currentY;
      animateBrandVisibility(true);
      animateNavVisibility(false);
      return;
    }

    // Keep MEDIGO logo and tagline hidden whenever scrolled away from the top to avoid content overlap
    if (currentY > 12) {
      animateBrandVisibility(false);
    }

    const delta = currentY - lastScrollY.current;
    // Defer lastScrollY update on sub-pixel movement so slow drags still accumulate offset
    if (Math.abs(delta) < 0.5) {
      return;
    }
    const prevY = lastScrollY.current;
    lastScrollY.current = currentY;

    if (delta > 0) {
      if (scrollDirection.current !== 'down') {
        scrollDirection.current = 'down';
        directionAnchorY.current = prevY;
      }
      // Hide menu and notification buttons based on cumulative downward offset regardless of speed
      if (currentY - directionAnchorY.current >= 10) {
        animateNavVisibility(true);
      }
    } else {
      if (scrollDirection.current !== 'up') {
        scrollDirection.current = 'up';
        directionAnchorY.current = prevY;
      }
      // Reappear only the menu & notification buttons (and bottom bar) on upward scroll; logo stays hidden until top
      if (directionAnchorY.current - currentY >= 8) {
        animateNavVisibility(false);
      }
    }
  };

  // Core Data
  // Orders are customer data. Never seed the signed-in experience with demo orders.
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoaded, setOrdersLoaded] = useState(false);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const postSetupNavRef = useRef<NavItem | null>(null);
  const [medicines, setMedicines] = useState<Medicine[]>(SAMPLE_MEDICINES);
  const [savedAddresses, setSavedAddresses] = useState<Address[]>(DEFAULT_ADDRESSES);
  const [selectedAddress, setSelectedAddress] = useState<Address | null>(DEFAULT_ADDRESSES[0]);
  const [notifications, setNotifications] = useState<CustomerNotification[]>(SAMPLE_NOTIFICATIONS);

  // Search & Filter State
  const [pharmacySearchQuery, setPharmacySearchQuery] = useState('');
  const [pharmacyAreaFilter, setPharmacyAreaFilter] = useState('All');
  const [requestFilter, setRequestFilter] = useState<'ALL' | 'ACTION' | 'REVIEWING' | 'ESTIMATED' | 'COMPLETED' | 'CANCELLED'>('ALL');
  const [orderHistoryFilter, setOrderHistoryFilter] = useState<'ALL' | 'ACTIVE' | 'DELIVERED' | 'CANCELLED'>('ALL');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [medicineSearchQuery, setMedicineSearchQuery] = useState('');

  // Cart & Prescription State
  const [medicineCart, setMedicineCart] = useState<SelectedMedicineItem[]>([]);
  const [prescriptionFile, setPrescriptionFile] = useState<Upload | null>(null);
  const [prescriptionNotes, setPrescriptionNotes] = useState('');
  const [prescriptionError, setPrescriptionError] = useState('');
  const [prescriptionIssueDate, setPrescriptionIssueDate] = useState('');
  const [isIssueDateUnconfirmed, setIsIssueDateUnconfirmed] = useState(false);
  const [prescriptionPreviewModal, setPrescriptionPreviewModal] = useState(false);
  const [requestedShopId, setRequestedShopId] = useState('');
  const [strictPharmacy, setStrictPharmacy] = useState(false);
  const [acceptsAlternatives, setAcceptsAlternatives] = useState(false);
  const [eligibleShops, setEligibleShops] = useState<Pharmacy[]>([]);
  const [pharmacyLoadFailed, setPharmacyLoadFailed] = useState(false);
  const submittingRequest = useRef(false);
  const requestKey = useRef('');
  const deliveryPin = (selectedAddress || savedAddresses[0] || DEFAULT_ADDRESSES[0])?.postalCode;
  useEffect(() => {
    let cancelled = false;
    setEligibleShops([]);
    setPharmacyLoadFailed(false);
    setPharmacyAreaFilter('All');
    if (token && token !== 'guest-demo-token' && deliveryPin) {
      const fetchShops = (attempt: number) => {
        api<Pharmacy[]>(`/pharmacies?postalCode=${encodeURIComponent(deliveryPin)}`, token)
          .then((shops) => {
            if (!cancelled) {
              setEligibleShops(shops);
              setPharmacyLoadFailed(false);
            }
          })
          .catch(() => {
            if (cancelled) return;
            if (attempt === 0) {
              setTimeout(() => {
                if (!cancelled) fetchShops(1);
              }, 1500);
            } else {
              setPharmacyLoadFailed(true);
            }
          });
      };
      fetchShops(0);
    }
    return () => { cancelled = true; };
  }, [token, deliveryPin]);
  const activeShopList = token && token !== 'guest-demo-token' ? eligibleShops : SAMPLE_PHARMACIES;
  const selectedShopObj = requestedShopId
    ? activeShopList.find(shop => shop.id === requestedShopId) || null
    : null;
  const preferredMedicalShop = selectedShopObj?.name || '';
  const selectShop = (id: string) => {
    setRequestedShopId(id);
    setStrictPharmacy(false);
  };
  const routingFields = (
    <PrescriptionPreferences
      shops={activeShopList}
      selectedId={requestedShopId}
      selectedName={preferredMedicalShop}
      strict={strictPharmacy}
      alternatives={acceptsAlternatives}
      onSelect={selectShop}
      onStrict={setStrictPharmacy}
      onAlternatives={setAcceptsAlternatives}
      onChangePharmacy={() => setActiveNav('pharmacies')}
    />
  );
  const reviewRoutingFields = (
    <PrescriptionPreferences
      shops={activeShopList}
      selectedId={requestedShopId}
      selectedName={preferredMedicalShop}
      strict={strictPharmacy}
      alternatives={acceptsAlternatives}
      onSelect={selectShop}
      onStrict={setStrictPharmacy}
      onAlternatives={setAcceptsAlternatives}
      onChangePharmacy={() => setActiveNav('pharmacies')}
      showSummaryHeader
    />
  );

  const [activeEstimateOrder, setActiveEstimateOrder] = useState<Order | null>(null);
  const [activeCheckoutOrder, setActiveCheckoutOrder] = useState<Order | null>(null);
  const [activeTrackingOrder, setActiveTrackingOrder] = useState<Order | null>(null);
  const [lastTrackedOrderId, setLastTrackedOrderId] = useState<string | null>(null);
  const [deliveryCode, setDeliveryCode] = useState('');
  const [deliveryCodeOrderId, setDeliveryCodeOrderId] = useState('');
  const [deliveryCodeExpiry, setDeliveryCodeExpiry] = useState('');
  const [activeReceiptOrder, setActiveReceiptOrder] = useState<Order | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'ONLINE'>('COD');
  const [checkoutNotes, setCheckoutNotes] = useState('');
  const [submittedOrderRef, setSubmittedOrderRef] = useState<Order | null>(null);

  // Mobile Live Tracking Swiggy / Blinkit States
  const [mobileTrackingTip, setMobileTrackingTip] = useState<number | null>(null);
  const [mobileInstructions, setMobileInstructions] = useState<string[]>(['doorstep']);
  const [mobileTimelineExpanded, setMobileTimelineExpanded] = useState(true);
  const [mobileFeedbackNotice, setMobileFeedbackNotice] = useState<string | null>(null);

  // Address Modals
  const [addressManagerModal, setAddressManagerModal] = useState(false);
  const [addressFormModal, setAddressFormModal] = useState(false);
  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrReceiverName, setAddrReceiverName] = useState('');
  const [addrReceiverPhone, setAddrReceiverPhone] = useState('');
  const [addrLine1, setAddrLine1] = useState('Flat 4B, Emerald Heights');
  const [addrArea, setAddrArea] = useState('Adyar');
  const [addrCity, setAddrCity] = useState('Chennai');
  const [addrPostalCode, setAddrPostalCode] = useState('600020');
  const [addrIsDefault, setAddrIsDefault] = useState(true);
  const [showAddressOnboarding, setShowAddressOnboarding] = useState(false);
  const [locationDetecting, setLocationDetecting] = useState(false);
  const [locationStatus, setLocationStatus] = useState('');
  const [addrStreet, setAddrStreet] = useState('');
  const [addrState, setAddrState] = useState('');
  const [addrLandmark, setAddrLandmark] = useState('');
  const [addrLatitude, setAddrLatitude] = useState<number | null>(null);
  const [addrLongitude, setAddrLongitude] = useState<number | null>(null);
  const [addressOnboardingError, setAddressOnboardingError] = useState('');

  // Support State
  const [supportCategory, setSupportCategory] = useState('Estimate Clarification');
  const [supportMessage, setSupportMessage] = useState('');
  const [supportOrderId, setSupportOrderId] = useState<string | null>(null);
  const [supportSuccessNotice, setSupportSuccessNotice] = useState(false);

  // Profile Form State
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string>('');
  const [avatarPickerModal, setAvatarPickerModal] = useState(false);
  const [logoutConfirmModal, setLogoutConfirmModal] = useState(false);
  const [quotationModalNotif, setQuotationModalNotif] = useState<CustomerNotification | null>(null);
  const [topPopupNotif, setTopPopupNotif] = useState<CustomerNotification | null>(null);
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const notifsSeededRef = useRef(false);
  const seenQuoteOrderKeysRef = useRef<Set<string>>(new Set());

  const realSavedAddresses = savedAddresses.filter((a) => a.id !== 'addr-default' && a.id !== 'addr-work');
  const hasValidCustomerPhone = phone.replace(/[^0-9]/g, '').length >= 10;
  const hasCompleteOrderingProfile = !token || token === 'guest-demo-token' || (realSavedAddresses.length > 0 && hasValidCustomerPhone);

  function openCompleteAccountSetup(opts?: { customerName?: string; customerPhone?: string; addr?: Address | null; errorMsg?: string }) {
    const addr = opts?.addr;
    setAddrReceiverName(opts?.customerName ?? name ?? addr?.receiverName ?? '');
    setAddrReceiverPhone(opts?.customerPhone ?? phone ?? addr?.receiverPhone ?? '');
    setAddrLabel(addr?.label || 'Home');
    setAddrLine1(addr?.line1 || '');
    setAddrStreet(addr?.street || '');
    setAddrArea(addr?.area || '');
    setAddrCity(addr?.city || '');
    setAddrState(addr?.state || '');
    setAddrPostalCode(addr?.postalCode || '');
    setAddrLandmark(addr?.landmark || '');
    setAddrLatitude(addr?.latitude != null ? Number(addr.latitude) : null);
    setAddrLongitude(addr?.longitude != null ? Number(addr.longitude) : null);
    setLocationStatus('');
    setAddressOnboardingError(opts?.errorMsg || '');
    setShowAddressOnboarding(true);
  }

  useEffect(() => {
    setErrorNotice('');
    if (activeNav === 'medicines') {
      setActiveNav('dashboard');
      return;
    }
    if (
      profileLoaded &&
      token &&
      token !== 'guest-demo-token' &&
      (['pharmacies', 'upload-rx', 'request-review'] as NavItem[]).includes(activeNav) &&
      !hasCompleteOrderingProfile
    ) {
      postSetupNavRef.current = activeNav;
      openCompleteAccountSetup({
        addr: realSavedAddresses[0] || null,
        errorMsg: !hasValidCustomerPhone
          ? 'Please enter your mobile number and delivery address before ordering.'
          : 'Please add your delivery address before ordering.',
      });
      setActiveNav('dashboard');
    }
  }, [activeNav, profileLoaded, token, hasValidCustomerPhone, realSavedAddresses.length]);

  // Full-screen 60 FPS Order Confirmation Animation State
  const [orderConfirmationOrder, setOrderConfirmationOrder] = useState<Order | null>(null);
  const confirmedOrderIdsRef = useRef<Set<string>>(new Set());

  const handleOrderConfirmationComplete = useCallback(() => {
    setOrderConfirmationOrder(null);
    // Remove checkout / payment screens from back history so user cannot navigate back to payment
    navHistoryRef.current = navHistoryRef.current.filter((item) => item !== 'checkout');
    if (!navHistoryRef.current.includes('dashboard')) {
      navHistoryRef.current.unshift('dashboard');
    }
    setActiveNav('order-tracking');
  }, []);

  // Android Hardware Back Button & Gesture Navigation Handler
  const navHistoryRef = useRef<NavItem[]>(['dashboard']);
  const isNavigatingBackRef = useRef(false);

  useEffect(() => {
    if (isNavigatingBackRef.current) {
      isNavigatingBackRef.current = false;
      return;
    }
    const current = activeNav;
    const hist = navHistoryRef.current;
    if (hist.length === 0 || hist[hist.length - 1] !== current) {
      hist.push(current);
    }
  }, [activeNav]);

  useEffect(() => {
    const handleHardwareBackPress = () => {
      console.log('[BackHandler] hardwareBackPress fired, activeNav =', activeNav, 'history =', JSON.stringify(navHistoryRef.current));
      // 0. If splash screen or order confirmation animation is running, prevent back navigation completely
      if (splashVisible || orderConfirmationOrder) {
        return true;
      }
      // 1. Dismiss any open modal / drawer first
      if (quotationModalNotif) {
        dismissQuotationModal(quotationModalNotif);
        return true;
      }
      if (logoutConfirmModal) {
        setLogoutConfirmModal(false);
        return true;
      }
      if (mobileDrawerOpen) {
        setMobileDrawerOpen(false);
        return true;
      }
      if (editProfileModal) {
        setEditProfileModal(false);
        return true;
      }
      if (avatarPickerModal) {
        setAvatarPickerModal(false);
        return true;
      }
      if (addressManagerModal) {
        setAddressManagerModal(false);
        return true;
      }
      if (addressFormModal) {
        setAddressFormModal(false);
        return true;
      }
      if (prescriptionPreviewModal) {
        setPrescriptionPreviewModal(false);
        return true;
      }

      // 2. If user is NOT on Home screen ('dashboard'), navigate to previous screen
      if (activeNav !== 'dashboard') {
        const hist = navHistoryRef.current;
        while (hist.length > 0 && hist[hist.length - 1] === activeNav) {
          hist.pop();
        }
        const previousScreen = hist.length > 0 ? hist[hist.length - 1] : 'dashboard';
        isNavigatingBackRef.current = true;
        setActiveNav(previousScreen);
        return true;
      }

      // 3. User is on Home screen ('dashboard'): Show Exit Confirmation Dialog ONLY here
      Alert.alert(
        'Exit ZIVIPLUS',
        'Are you sure you want to exit the app?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Exit',
            style: 'destructive',
            onPress: () => BackHandler.exitApp(),
          },
        ],
        { cancelable: true }
      );
      return true;
    };

    const backSubscription = BackHandler.addEventListener('hardwareBackPress', handleHardwareBackPress);
    return () => backSubscription.remove();
  }, [
    splashVisible,
    activeNav,
    quotationModalNotif,
    orderConfirmationOrder,
    logoutConfirmModal,
    mobileDrawerOpen,
    editProfileModal,
    avatarPickerModal,
    addressManagerModal,
    addressFormModal,
    prescriptionPreviewModal,
  ]);

  // UI Feedback Notices
  const [busy, setBusy] = useState(false);
  const [errorNotice, setErrorNotice] = useState('');
  const [successNotice, setSuccessNotice] = useState('');

  useEffect(() => {
    if (!successNotice) return;

    const timer = setTimeout(() => setSuccessNotice(''), 5_000);
    return () => clearTimeout(timer);
  }, [successNotice]);

  useEffect(() => {
    if (!errorNotice) return;

    const timer = setTimeout(() => setErrorNotice(''), 5_500);
    return () => clearTimeout(timer);
  }, [errorNotice]);

  const topPopupAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!topPopupNotif) return;
    topPopupAnim.setValue(0);
    Animated.spring(topPopupAnim, {
      toValue: 1,
      damping: 18,
      stiffness: 220,
      useNativeDriver: true,
    }).start();
    const timer = setTimeout(() => setTopPopupNotif(null), 5_500);
    return () => clearTimeout(timer);
  }, [topPopupNotif, topPopupAnim]);

  function markNotificationRead(notif: CustomerNotification) {
    const nowIso = new Date().toISOString();
    setNotifications((prev) => prev.map((n) => (n.id === notif.id ? { ...n, readAt: n.readAt || nowIso } : n)));
    if (token && !notif.id.startsWith('n-') && !notif.id.startsWith('quote-local-')) {
      void api(`/customer/notifications/${notif.id}/read`, token, { method: 'PATCH', body: '{}' }).catch(() => {});
    }
  }

  function dismissQuotationModal(notif: CustomerNotification) {
    setQuotationModalNotif(null);
    markNotificationRead(notif);
  }

  function openNotificationTarget(notif: CustomerNotification, ordersPool: Order[] = orders) {
    markNotificationRead(notif);
    setTopPopupNotif(null);
    setQuotationModalNotif(null);
    if (notif.targetNav) {
      if (notif.orderId) {
        const ord = ordersPool.find((o) => o.id === notif.orderId);
        if (ord && notif.targetNav === 'estimate-review') setActiveEstimateOrder(ord);
        else if (ord && notif.targetNav === 'checkout') setActiveCheckoutOrder(ord);
        else if (ord && notif.targetNav === 'order-tracking') setActiveTrackingOrder(ord);
      }
      setActiveNav(notif.targetNav);
      return;
    }
    if (notif.orderId) {
      const ord = ordersPool.find((o) => o.id === notif.orderId);
      if (ord && isQuotationReady(ord)) {
        setActiveEstimateOrder(ord);
        setActiveNav('estimate-review');
      } else if (ord && needsCustomerPayment(ord)) {
        setActiveCheckoutOrder(ord);
        setActiveNav('checkout');
      } else if (ord) {
        setActiveTrackingOrder(ord);
        setActiveNav('order-tracking');
      } else {
        setActiveNav('requests');
      }
      return;
    }
    if (formatMobileNotification(notif, ordersPool).isQuotation) {
      setActiveNav('requests');
    } else {
      setActiveNav('notifications');
    }
  }

  function processIncomingNotifications(incoming: CustomerNotification[], latestOrders: Order[] = orders, isInitialSeed = false) {
    if (!notifsSeededRef.current || isInitialSeed) {
      incoming.forEach((n) => seenNotifIdsRef.current.add(n.id));
      latestOrders.forEach((o) => {
        if (isQuotationReady(o)) {
          seenQuoteOrderKeysRef.current.add(`${o.id}:${o.estimates?.[0]?.id || getOrderPayableTotal(o)}`);
        }
      });
      notifsSeededRef.current = true;
      const unreadQuote = incoming.find((n) => !n.readAt && formatMobileNotification(n, latestOrders).isQuotation);
      if (unreadQuote) {
        setQuotationModalNotif((cur) => cur || unreadQuote);
      }
      return;
    }

    const unseenUnread = incoming.filter((n) => !n.readAt && !seenNotifIdsRef.current.has(n.id));
    incoming.forEach((n) => seenNotifIdsRef.current.add(n.id));

    const quoteNotif = unseenUnread.find((n) => formatMobileNotification(n, latestOrders).isQuotation);
    if (quoteNotif) {
      setQuotationModalNotif(quoteNotif);
    } else {
      const newlyQuotedOrder = latestOrders.find((o) => {
        if (!isQuotationReady(o)) return false;
        const key = `${o.id}:${o.estimates?.[0]?.id || getOrderPayableTotal(o)}`;
        if (seenQuoteOrderKeysRef.current.has(key)) return false;
        return true;
      });
      if (newlyQuotedOrder) {
        const key = `${newlyQuotedOrder.id}:${newlyQuotedOrder.estimates?.[0]?.id || getOrderPayableTotal(newlyQuotedOrder)}`;
        seenQuoteOrderKeysRef.current.add(key);
        const amt = getOrderPayableTotal(newlyQuotedOrder);
        setQuotationModalNotif({
          id: `quote-local-${key}`,
          type: 'QUOTATION_RECEIVED',
          title: amt > 0 ? `Quote Ready · ₹${amt.toFixed(2)}` : 'Quote Ready',
          message: newlyQuotedOrder.pharmacyAssignments?.[0]?.pharmacy?.name
            ? `${newlyQuotedOrder.pharmacyAssignments[0].pharmacy.name} sent your quote.`
            : `Quote ready for ${newlyQuotedOrder.publicId}.`,
          createdAt: new Date().toISOString(),
          orderId: newlyQuotedOrder.id,
          targetNav: 'estimate-review',
        });
      }
    }

    latestOrders.forEach((o) => {
      if (isQuotationReady(o)) {
        seenQuoteOrderKeysRef.current.add(`${o.id}:${o.estimates?.[0]?.id || getOrderPayableTotal(o)}`);
      }
    });

    const regularNotif = unseenUnread.find((n) => !formatMobileNotification(n, latestOrders).isQuotation);
    if (regularNotif) {
      setTopPopupNotif(regularNotif);
    }
  }


  useEffect(() => {
    if (initialToken) {
      void loadData(initialToken);
    }
  }, []);

  // Partner acceptance is performed in a separate app. Keep customer order
  // state fresh without refreshing the rest of the profile/catalogue payload.
  useEffect(() => {
    if (!token) return;
    let current = true;
    let refreshing = false;
    const refreshOrders = async () => {
      if (refreshing) return;
      refreshing = true;
      try {
        const [orderRes, notifRes] = await Promise.all([
          api<{ data: Order[] }>('/orders?page=1&limit=50', token).catch(() => null),
          api<{ data: CustomerNotification[]; unreadCount: number }>('/customer/notifications', token).catch(() => null),
        ]);
        let latestOrders = orders;
        if (current && orderRes?.data) {
          latestOrders = sortOrdersByNewest(orderRes.data);
          setOrders(latestOrders);
          setOrdersLoaded(true);
          setActiveTrackingOrder((active) => active ? latestOrders.find((order) => order.id === active.id) || active : active);
          setActiveEstimateOrder((active) => active ? latestOrders.find((order) => order.id === active.id) || active : active);
          setActiveCheckoutOrder((active) => active ? latestOrders.find((order) => order.id === active.id) || active : active);
        }
        if (current && notifRes?.data) {
          setNotifications(notifRes.data);
          processIncomingNotifications(notifRes.data, latestOrders, false);
        } else if (current && orderRes?.data) {
          processIncomingNotifications([], latestOrders, false);
        }
      } catch {
        // Retain the last server-confirmed order state during network errors.
      } finally {
        refreshing = false;
      }
    };
    void refreshOrders();
    const timer = setInterval(() => void refreshOrders(), 5_000);
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void refreshOrders();
      }
    });
    return () => {
      current = false;
      clearInterval(timer);
      appStateSub.remove();
    };
  }, [token]);

  async function loadData(authToken = token) {
    if (!authToken) return;
    setBusy(true);
    try {
      const [orderRes, medRes, addrRes, notifRes, profileRes] = await Promise.all([
        api<{ data: Order[] }>('/orders?page=1&limit=50', authToken).catch(() => null),
        api<Medicine[]>('/medicines', authToken).catch(() => []),
        api<Address[]>('/customer/addresses', authToken).catch(() => null),
        api<{ data: CustomerNotification[]; unreadCount: number }>('/customer/notifications', authToken).catch(() => ({ data: [], unreadCount: 0 })),
        api<{ customer: { id: string; name: string; phone: string; email?: string; avatarUrl?: string | null }; id?: string; userId?: string; email?: string; avatarUrl?: string | null }>('/customer/profile', authToken).catch(() => null),
      ]);

      if (profileRes) {
        const currentUid = profileRes.userId || profileRes.id || profileRes.customer?.id || user.id;
        if (currentUid) {
          setUser((prev) => ({ ...prev, id: currentUid }));
        }
        const photo = profileRes.avatarUrl || profileRes.customer?.avatarUrl || '';
        setAvatarUrl(photo);
        if (currentUid) {
          if (photo) {
            void safeStorage.setItem(`medigo_customer_avatar_${currentUid}`, photo);
          } else {
            void safeStorage.deleteItem(`medigo_customer_avatar_${currentUid}`);
          }
        }
        void safeStorage.deleteItem('medigo_customer_avatar');
        if (profileRes.customer?.name) setName(profileRes.customer.name);
        if (profileRes.customer?.phone) setPhone(profileRes.customer.phone);
        const actualEmail = profileRes.email || profileRes.customer?.email;
        if (actualEmail) setEmail(actualEmail);
      }

      // Only classify an account as new after the backend confirms its order history.
      let loadedOrdersList: Order[] = [];
      if (orderRes) {
        loadedOrdersList = sortOrdersByNewest(orderRes.data || []);
        setOrders(loadedOrdersList);
        setOrdersLoaded(true);
        setActiveTrackingOrder((active) => active ? loadedOrdersList.find((order) => order.id === active.id) || active : active);
        setActiveEstimateOrder((active) => active ? loadedOrdersList.find((order) => order.id === active.id) || active : active);
        setActiveCheckoutOrder((active) => active ? loadedOrdersList.find((order) => order.id === active.id) || active : active);
      }

      if (medRes.length > 0) {
        setMedicines(medRes);
      }

      if (addrRes && addrRes.length > 0) {
        setSavedAddresses(addrRes);
        const def = addrRes.find((a) => a.isDefault) || addrRes[0];
        setSelectedAddress(def);
        if (def.receiverName && !profileRes?.customer?.name) setName(def.receiverName);
        const serverPhone = (profileRes?.customer?.phone || '').trim();
        const serverHasPhone = serverPhone.replace(/[^0-9]/g, '').length >= 10;
        if (profileRes && !serverHasPhone) {
          openCompleteAccountSetup({
            customerName: profileRes.customer?.name || def.receiverName || name || '',
            customerPhone: serverPhone || def.receiverPhone || '',
            addr: def,
            errorMsg: 'Please add your mobile number to complete your account.',
          });
        } else {
          setShowAddressOnboarding(false);
        }
      } else if (addrRes && addrRes.length === 0) {
        setSavedAddresses([]);
        setSelectedAddress(null);
        openCompleteAccountSetup({
          customerName: profileRes?.customer?.name || name || '',
          customerPhone: profileRes?.customer?.phone || phone || '',
          addr: null,
        });
      }

      if (profileRes || addrRes !== null) {
        setProfileLoaded(true);
      }

      if (notifRes.data) {
        setNotifications(notifRes.data);
        processIncomingNotifications(notifRes.data, loadedOrdersList, true);
      }
    } catch {
      // Offline fallback using rich seed data
    } finally {
      setBusy(false);
    }
  }

  async function requestDeliveryCode(orderId: string) {
    try {
      const result = await api<{ code: string; expiresAt: string }>(`/customer/orders/${orderId}/delivery-code`, token, { method: 'POST', body: JSON.stringify({}) });
      setDeliveryCode(result.code);
      setDeliveryCodeOrderId(orderId);
      setDeliveryCodeExpiry(result.expiresAt);
    } catch (cause) {
      setDeliveryCode('');
      setDeliveryCodeOrderId('');
      setDeliveryCodeExpiry('');
      const msg = cause instanceof Error ? cause.message : 'Could not get the delivery code. Try again.';
      if (/phone/i.test(msg)) {
        postSetupNavRef.current = 'order-tracking';
        openCompleteAccountSetup({
          addr: realSavedAddresses[0] || null,
          errorMsg: 'Add your mobile number first to receive your delivery code.',
        });
        return;
      }
      setErrorNotice(msg);
    }
  }

  // Authentication Handlers
  async function handleLoginSuccess(newToken: string, sessionUser: User, isNewAccount?: boolean, refreshToken?: string) {
    // Clear previous user's cached profile and avatar data first
    setName('');
    setPhone('');
    setEmail('');
    setAvatarUrl('');
    setQuotationModalNotif(null);
    setTopPopupNotif(null);
    setProfileLoaded(false);
    postSetupNavRef.current = null;
    seenNotifIdsRef.current.clear();
    seenQuoteOrderKeysRef.current.clear();
    notifsSeededRef.current = false;

    await safeStorage.setItem('medigo-token', newToken);
    if (refreshToken) await safeStorage.setItem('medigo-google-refresh',refreshToken);
    else await safeStorage.deleteItem('medigo-google-refresh');
    setToken(newToken);
    setUser(sessionUser);
    if (sessionUser.name) setName(sessionUser.name);
    if (sessionUser.phone) setPhone(sessionUser.phone);
    if (sessionUser.email) setEmail(sessionUser.email);

    if (isNewAccount) {
      // New account: MUST show blank/default avatar and wipe prior cache
      setAvatarUrl('');
      if (sessionUser.id) {
        await safeStorage.deleteItem(`medigo_customer_avatar_${sessionUser.id}`);
      }
      await safeStorage.deleteItem('medigo_customer_avatar');
      const accName = sessionUser.name || name || 'User';
      const accPhone = sessionUser.phone || phone || '';
      setName(accName);
      if (accPhone) setPhone(accPhone);
      if (sessionUser.email) setEmail(sessionUser.email);
      setAddrReceiverName(accName);
      setAddrReceiverPhone(accPhone);
      setAddrLabel('Home');
      setAddrLine1('');
      setAddrStreet('');
      setAddrArea('');
      setAddrCity('');
      setAddrState('');
      setAddrPostalCode('');
      setAddrLandmark('');
      setAddrLatitude(null);
      setAddrLongitude(null);
      setLocationStatus('');
      setAddressOnboardingError('');
      // Clean initial state for new user
      setSavedAddresses([]);
      setSelectedAddress(null);
      setOrders([]);
      setOrdersLoaded(true);
      setProfileLoaded(true);
      setNotifications([]);
      setActiveEstimateOrder(null);
      setActiveTrackingOrder(null);
      setLastTrackedOrderId(null);
      setShowAddressOnboarding(true);
      void api<Medicine[]>('/medicines', newToken).then(items => {
        if (items.length) setMedicines(items);
      }).catch(() => {});
    } else {
      // Existing user: check cached avatar for this user ID or from sessionUser
      const cached = sessionUser.id ? await safeStorage.getItem(`medigo_customer_avatar_${sessionUser.id}`) : '';
      const initialPhoto = (sessionUser as any).avatarUrl || cached || '';
      setAvatarUrl(initialPhoto);
      await loadData(newToken);
    }
  }

  async function handleSignOut() {
    if (token) void api('/auth/logout',token,{method:'POST',body:'{}'}).catch(() => {});
    setLogoutConfirmModal(false);
    setMobileDrawerOpen(false);
    setQuotationModalNotif(null);
    setTopPopupNotif(null);
    setProfileLoaded(false);
    postSetupNavRef.current = null;
    seenNotifIdsRef.current.clear();
    seenQuoteOrderKeysRef.current.clear();
    notifsSeededRef.current = false;
    setToken('');
    setUser({ id: '', role: '', email: '' });
    setName('');
    setPhone('');
    setEmail('');
    setAvatarUrl('');
    setOrders([]);
    setOrdersLoaded(false);
    setProfileLoaded(false);
    postSetupNavRef.current = null;
    setNotifications([]);
    setActiveTrackingOrder(null);
    setLastTrackedOrderId(null);
    setShowAddressOnboarding(false);
    setActiveNav('dashboard');
    try {
      await safeStorage.deleteItem('medigo-token');
      await safeStorage.deleteItem('medigo-google-refresh');
      await safeStorage.deleteItem('medigo_customer_avatar');
    } catch (e) {
      console.warn('Sign out storage clear error:', e);
    }
  }

  function confirmSignOut() {
    setMobileDrawerOpen(false);
    setLogoutConfirmModal(true);
  }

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

  function getCartItemQuantity(medId: string) {
    return medicineCart.find((i) => i.medicine.id === medId)?.quantity || 0;
  }

  function updateCartPrescribedQuantity(medId: string, delta: number) {
    setMedicineCart((prev) =>
      prev.map((i) => {
        if (i.medicine.id !== medId) return i;
        const current = i.prescribedQuantity ?? i.quantity;
        const next = Math.max(1, current + delta);
        return { ...i, prescribedQuantity: next };
      })
    );
  }

  const cartTotalAmount = medicineCart.reduce((sum, item) => {
    const p = typeof item.medicine.price === 'number' ? item.medicine.price : Number(item.medicine.price || 0);
    return sum + p * item.quantity;
  }, 0);

  function attachPickedPrescriptionAsset(asset: {
    uri: string;
    name?: string | null;
    mimeType?: string | null;
    fileSize?: number;
    size?: number;
    file?: any;
  }) {
    const fileName = asset.name || `prescription_${Date.now()}.jpg`;
    const fileSize = asset.size ?? asset.fileSize;
    setPrescriptionError('');
    if (fileSize && fileSize > 10 * 1024 * 1024) {
      setPrescriptionError('File exceeds 10MB limit. Please upload a smaller scan or photo.');
      return;
    }
    const inferredMime =
      asset.mimeType ||
      (fileName.toLowerCase().endsWith('.pdf')
        ? 'application/pdf'
        : fileName.toLowerCase().endsWith('.png')
          ? 'image/png'
          : fileName.toLowerCase().endsWith('.webp')
            ? 'image/webp'
            : 'image/jpeg');
    setPrescriptionFile({
      uri: asset.uri,
      name: fileName,
      mimeType: inferredMime,
      size: fileSize,
      file: asset.file,
    } as any);
    if (!prescriptionIssueDate) {
      setPrescriptionIssueDate(new Date().toISOString().split('T')[0]);
    }
    setSuccessNotice(`Attached prescription: "${fileName}"`);
  }

  // Prescription Pick (PDF / Document)
  async function handlePrescriptionPick() {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
        copyToCacheDirectory: true,
      });
      if (!result.canceled && result.assets && result.assets[0]) {
        attachPickedPrescriptionAsset(result.assets[0]);
      }
    } catch {
      setPrescriptionError('Could not open document picker.');
    }
  }

  async function handlePrescriptionCamera() {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setPrescriptionError('Camera permission is needed to take a photo of your prescription.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.85,
        allowsEditing: false,
      });
      if (!result.canceled && result.assets && result.assets[0]) {
        const photo = result.assets[0];
        attachPickedPrescriptionAsset({
          uri: photo.uri,
          name: photo.fileName || `rx_camera_${Date.now()}.jpg`,
          mimeType: photo.mimeType || 'image/jpeg',
          fileSize: photo.fileSize,
          file: (photo as any).file,
        });
      }
    } catch {
      void handlePrescriptionPick();
    }
  }

  async function handlePrescriptionGallery() {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setPrescriptionError('Gallery permission is needed to choose a prescription photo.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85,
        allowsEditing: false,
      });
      if (!result.canceled && result.assets && result.assets[0]) {
        const img = result.assets[0];
        attachPickedPrescriptionAsset({
          uri: img.uri,
          name: img.fileName || `rx_gallery_${Date.now()}.jpg`,
          mimeType: img.mimeType || 'image/jpeg',
          fileSize: img.fileSize,
          file: (img as any).file,
        });
      }
    } catch {
      void handlePrescriptionPick();
    }
  }

  function removePrescription() {
    setPrescriptionFile(null);
    setPrescriptionError('');
    setPrescriptionIssueDate('');
    setIsIssueDateUnconfirmed(false);
  }

  // Request Submission
  async function submitMedicineRequest() {
    if (token && token !== 'guest-demo-token' && !hasCompleteOrderingProfile) {
      postSetupNavRef.current = activeNav === 'request-review' ? 'request-review' : 'upload-rx';
      openCompleteAccountSetup({
        addr: realSavedAddresses[0] || null,
        errorMsg: !hasValidCustomerPhone
          ? 'Please enter your mobile number and delivery address before ordering.'
          : 'Please add your delivery address before ordering.',
      });
      return;
    }

    const activeAddress = selectedAddress || savedAddresses[0] || DEFAULT_ADDRESSES[0];
    if (!medicineCart.length && !prescriptionFile) {
      setErrorNotice('Please select at least one medicine or attach a prescription document.');
      return;
    }
    if (!activeAddress) {
      setErrorNotice('Please specify a delivery address.');
      setAddressManagerModal(true);
      return;
    }

    if (prescriptionFile && !prescriptionIssueDate) {
      setPrescriptionIssueDate(new Date().toISOString().split('T')[0]);
      setIsIssueDateUnconfirmed(true);
    }

    const candidatePhone = (activeAddress.receiverPhone || phone || savedAddresses.find((a) => a.receiverPhone)?.receiverPhone || '').trim();
    if (candidatePhone && !/^\+?[0-9 ()-]{7,20}$/.test(candidatePhone)) {
      setErrorNotice('Please enter a valid 10-digit mobile number.');
      return;
    }

    if (token && token !== 'guest-demo-token' && requestedShopId && !preferredMedicalShop) {
      setErrorNotice('Choose a pharmacy serving your delivery address.');
      return;
    }
    if (submittingRequest.current) return;
    submittingRequest.current = true;
    setBusy(true);
    setErrorNotice('');
    try {
      const itemsPayload = medicineCart.map((i) => ({
        medicineId: i.medicine.id,
        description: `${i.medicine.name} ${i.medicine.strength}`,
        quantity: i.quantity,
        prescribedQuantity: i.prescribedQuantity ?? i.quantity,
      }));

      const body = new FormData();
      if (candidatePhone) body.append('phone', candidatePhone);
      body.append('addressId', activeAddress.id);
      body.append('line1', activeAddress.line1);
      body.append('area', activeAddress.area);
      body.append('city', activeAddress.city);
      if (activeAddress.postalCode) body.append('postalCode', activeAddress.postalCode);
      if (requestedShopId) body.append('pharmacyId', requestedShopId);
      body.append('pharmacyRouting', requestedShopId ? (strictPharmacy ? 'ONLY' : 'PREFERRED') : 'ANY');
      body.append('acceptsAlternatives', String(acceptsAlternatives));
      requestKey.current ||= `mobile-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      body.append('idempotencyKey', requestKey.current);
      body.append('items', JSON.stringify(itemsPayload));
      if (prescriptionNotes.trim()) body.append('notes', prescriptionNotes.trim());
      if (prescriptionFile) {
        if (Platform.OS === 'web' && (prescriptionFile as any).file instanceof File) {
          body.append('prescription', (prescriptionFile as any).file);
        } else if (Platform.OS === 'web' && prescriptionFile.uri) {
          try {
            const blob = await fetch(prescriptionFile.uri).then((r) => r.blob());
            body.append('prescription', blob, prescriptionFile.name);
          } catch {
            body.append('prescription', {
              uri: prescriptionFile.uri,
              name: prescriptionFile.name,
              type: prescriptionFile.mimeType,
            } as any);
          }
        } else {
          body.append('prescription', {
            uri: prescriptionFile.uri,
            name: prescriptionFile.name,
            type: prescriptionFile.mimeType,
          } as any);
        }
        body.append('prescriptionIssueDate', prescriptionIssueDate || new Date().toISOString().split('T')[0]);
        body.append('isIssueDateUnconfirmed', String(!prescriptionIssueDate || isIssueDateUnconfirmed));
      }

      let createdOrder: Order;
      if (!token || token === 'guest-demo-token') {
        createdOrder = {
          id: `req-${Date.now()}`,
          publicId: `REQ-2026-${Math.floor(100 + Math.random() * 900)}`,
          status: 'PRESCRIPTION_SUBMITTED',
          createdAt: new Date().toISOString(),
          prescriptionIssueDate: prescriptionIssueDate || undefined,
          prescriptionExpiryDate: prescriptionIssueDate ? calculatePrescriptionExpiry(prescriptionIssueDate) : undefined,
          issueDateUnconfirmed: isIssueDateUnconfirmed,
          prescriptionVerificationStatus: isIssueDateUnconfirmed ? 'VERIFICATION_REQUIRED' : 'PENDING',
          customerNotes: prescriptionNotes,
          preferredPharmacy: preferredMedicalShop.trim() || undefined,
          pharmacyAssignments: [],
          address: activeAddress,
          items: itemsPayload.length > 0
            ? itemsPayload.map((it, idx) => ({ id: `it-${idx}`, description: it.description, quantity: it.quantity, prescribedQuantity: it.prescribedQuantity }))
            : [{ id: 'it-0', description: 'Prescription attached - awaiting pharmacist review', quantity: 1, prescribedQuantity: 1 }],
          files: prescriptionFile
            ? [{ id: 'f-new', originalName: prescriptionFile.name, mimeType: prescriptionFile.mimeType, size: prescriptionFile.size || 204800, createdAt: new Date().toISOString() }]
            : [],
          estimates: [],
        };
      } else {
        createdOrder = await api<Order>('/customer/orders', token, { method: 'POST', body });
      }

      setOrders((prev) => [createdOrder, ...prev]);
      setSubmittedOrderRef(createdOrder);
      setMedicineCart([]);
      removePrescription();
      setPrescriptionNotes('');
      selectShop('');
      setAcceptsAlternatives(false);
      requestKey.current = '';
      setSuccessNotice(`Prescription ${createdOrder.publicId} sent for pharmacy review.`);
      setActiveNav('requests');
    } catch (cause: any) {
      const msg = cause instanceof Error ? cause.message : 'Could not submit medicine request';
      setErrorNotice(msg);
      Alert.alert('Submission Notice', msg);
    } finally {
      submittingRequest.current = false;
      setBusy(false);
    }
  }

  // Estimate Decision
  async function decideEstimate(orderId: string, estimateId: string, decision: 'APPROVED' | 'CANCELLED') {
    const targetOrder = orders.find((o) => o.id === orderId) || activeEstimateOrder;
    if (decision === 'APPROVED') {
      if (targetOrder?.prescriptionVerificationStatus === 'REJECTED' || targetOrder?.status === 'REJECTED') {
        const reason = targetOrder?.rejectionReason || 'Uploaded prescription was rejected by pharmacy.';
        setErrorNotice(`Prescription was rejected: ${reason}. Cannot approve estimate.`);
        Alert.alert('Prescription Rejected', `Prescription was rejected by pharmacy: ${reason}. Cannot approve estimate.`);
        return;
      }
      if (!isQuotationReady(targetOrder) && (targetOrder?.prescriptionVerificationStatus === 'VERIFICATION_REQUIRED' || targetOrder?.status === 'NEEDS_DETAILS')) {
        setErrorNotice('Prescription requires pharmacy verification before estimate can be accepted.');
        Alert.alert('Verification Required', 'Prescription requires pharmacy verification before estimate can be accepted.');
        return;
      }
    }

    setBusy(true);
    setErrorNotice('');
    try {
      let serverOrder: Order | null = null;
      if (token) {
        try {
          const response = await api<{ order?: Order }>(`/orders/${orderId}/customer-quotation-decision`, token, {
            method: 'POST',
            body: JSON.stringify({ decision: decision === 'APPROVED' ? 'ACCEPT' : 'REJECT' }),
          });
          if (response?.order) serverOrder = response.order;
        } catch (err: any) {
          if (String(err?.message || '').toLowerCase().includes('approval state')) {
            const legacy = await api<Order>(`/orders/${orderId}/decision`, token, {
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
                { toStatus: nextStatus, createdAt: new Date().toISOString(), note: decision === 'APPROVED' ? 'Customer accepted quotation' : 'Customer declined quotation' },
              ],
            };
          }
          return o;
        })
      );

      const resolvedOrder = serverOrder || targetOrder;
      if (decision === 'APPROVED' && resolvedOrder) {
        const approvedOrder: Order = {
          ...resolvedOrder,
          status: nextStatus,
          prescriptionVerificationStatus: 'VERIFIED',
        };
        setActiveCheckoutOrder(approvedOrder);
        setSuccessNotice('Quotation approved! Complete payment to confirm your order.');
        setActiveNav('checkout');
      } else {
        setActiveCheckoutOrder(null);
        setSuccessNotice('Pharmacy quotation declined.');
        setActiveNav('requests');
      }
    } catch (cause: any) {
      const msg = cause instanceof Error ? cause.message : 'Could not submit your decision.';
      setErrorNotice(msg);
      Alert.alert('Quotation Decision Error', msg);
    } finally {
      setBusy(false);
    }
  }

  // Checkout and Order Confirmation
  async function handleConfirmCheckout() {
    const orderToCheckout = activeCheckoutOrder || activeEstimateOrder || orders.find((o) => needsCustomerPayment(o)) || orders[0];
    if (!orderToCheckout) return;

    if (orderToCheckout.prescriptionVerificationStatus === 'REJECTED' || orderToCheckout.status === 'REJECTED') {
      const reason = orderToCheckout.rejectionReason || 'Prescription rejected by pharmacy staff as an ordinary paper or invalid document.';
      setErrorNotice(`Payment Blocked: ${reason}`);
      Alert.alert('Payment Blocked', `This prescription was rejected by the pharmacy. Reason: ${reason}`);
      return;
    }
    if (!isPaymentConfirmed(orderToCheckout) && !needsCustomerPayment(orderToCheckout) && !isQuotationReady(orderToCheckout) && (orderToCheckout.prescriptionVerificationStatus === 'VERIFICATION_REQUIRED' || orderToCheckout.status === 'NEEDS_DETAILS')) {
      setErrorNotice('Payment Blocked: Prescription requires pharmacy verification. Payment cannot proceed until verified.');
      Alert.alert('Payment Blocked', 'Prescription requires pharmacy verification. Payment cannot proceed until verified.');
      return;
    }

    setBusy(true);
    setErrorNotice('');
    try {
      const orderId = orderToCheckout.id;
      const generatedOnlineRef = `UPI-${Math.floor(10000000 + Math.random() * 90000000)}`;
      let res: any = null;
      if (token && token !== 'guest-demo-token') {
        res = await api(`/orders/${orderId}/checkout`, token, {
          method: 'POST',
          body: JSON.stringify({
            paymentMethod,
            paymentOutcome: 'SUCCESS',
            ...(paymentMethod === 'ONLINE' ? { paymentRef: generatedOnlineRef } : {}),
            note: checkoutNotes.trim() || undefined,
          }),
        });
      } else {
        res = {
          success: true,
          status: paymentMethod === 'ONLINE' ? 'PAYMENT_SUCCESSFUL' : 'PREPARING',
          paymentStatus: paymentMethod === 'ONLINE' ? 'PAID' : 'COD_PENDING',
          paymentRef: paymentMethod === 'ONLINE' ? generatedOnlineRef : null,
        };
      }

      const nextStatus = res?.order?.status || res?.status || (paymentMethod === 'ONLINE' ? 'PAYMENT_SUCCESSFUL' : 'PREPARING');
      const nextPaymentStatus = paymentMethod === 'COD'
        ? 'COD_PENDING'
        : (res?.paymentStatus || res?.order?.paymentStatus || 'PAID');
      const nextPaymentRef = paymentMethod === 'COD'
        ? undefined
        : (res?.paymentRef ?? res?.order?.paymentRef ?? generatedOnlineRef);

      const updatedOrder: Order = {
        ...orderToCheckout,
        ...(res?.order || {}),
        status: nextStatus,
        paymentMethod,
        paymentStatus: nextPaymentStatus,
        paymentRef: nextPaymentRef,
        statusHistory: [
          ...(orderToCheckout.statusHistory || []),
          { toStatus: nextStatus, createdAt: new Date().toISOString(), note: `Confirmed via ${paymentMethod}. Pharmacy begins preparation.` },
        ],
      };

      setOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrder : o)));
      setActiveTrackingOrder(updatedOrder);
      setActiveCheckoutOrder(null);
      setActiveEstimateOrder(null);
      setSuccessNotice(`Order confirmed via ${paymentMethod}! Pharmacy is now preparing your medicines.`);

      // Trigger full-screen 60 FPS order confirmation animation (once per successful payment)
      if (!confirmedOrderIdsRef.current.has(orderId)) {
        confirmedOrderIdsRef.current.add(orderId);
        setOrderConfirmationOrder(updatedOrder);
      } else {
        setActiveNav('order-tracking');
      }
    } catch (cause: any) {
      const msg = cause instanceof Error ? cause.message : 'Could not complete checkout';
      setErrorNotice(msg);
      Alert.alert('Checkout Error', msg);
    } finally {
      setBusy(false);
    }
  }

  // Cancel Request
  async function handleCancelRequest(orderId: string) {
    Alert.alert(
      'Cancel Request',
      'Are you sure you want to cancel this medicine request?',
      [
        { text: 'Keep Request', style: 'cancel' },
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              try {
                await api(`/orders/${orderId}/cancel`, token, {
                  method: 'POST',
                  body: JSON.stringify({ reason: 'Customer requested cancellation' }),
                });
              } catch { }
              setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status: 'CANCELLED' } : o)));
              setSuccessNotice('Request cancelled.');
            } finally {
              setBusy(false);
            }
          },
        },
      ]
    );
  }

  // Reorder Handler
  function handleReorder(order: Order) {
    if (!order.items || order.items.length === 0) return;
    const newCart: SelectedMedicineItem[] = [];
    for (const it of order.items) {
      const match = medicines.find((m) => m.name.toLowerCase() === it.description.toLowerCase() || it.description.toLowerCase().includes(m.name.toLowerCase()));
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
    if (token && token !== 'guest-demo-token' && !hasCompleteOrderingProfile) {
      postSetupNavRef.current = 'request-review';
      openCompleteAccountSetup({
        addr: realSavedAddresses[0] || null,
        errorMsg: 'Please enter your mobile number and delivery address before ordering.',
      });
      return;
    }
    setSuccessNotice(`Loaded ${newCart.length} medicine(s) from ${order.publicId} into your request draft.`);
    setActiveNav('request-review');
  }

  // Mobile Geolocation Detection using device GPS & location permission
  async function detectMobileLocation() {
    setLocationDetecting(true);
    setAddressOnboardingError('');
    setLocationStatus('Requesting location permission…');
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        setLocationStatus('Location permission denied. You can enter your delivery address manually below.');
        return;
      }

      setLocationStatus('Detecting your GPS location…');
      let pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      }).catch(() => null);

      if (!pos) {
        pos = await Location.getLastKnownPositionAsync().catch(() => null);
      }

      if (!pos) {
        setLocationStatus('Unable to get GPS signal. Please enter your delivery address manually below.');
        return;
      }

      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      setAddrLatitude(lat);
      setAddrLongitude(lng);

      let houseNo = '';
      let streetName = '';
      let areaName = '';
      let cityName = '';
      let stateName = '';
      let pinCode = '';

      try {
        const geocoded = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
        const g = geocoded?.[0];
        if (g) {
          houseNo = g.streetNumber || (g.name && g.name !== g.street ? g.name : '') || '';
          streetName = g.street || '';
          areaName = g.district || g.subregion || '';
          cityName = g.city || g.subregion || '';
          stateName = g.region || '';
          pinCode = g.postalCode || '';
        }
      } catch {
        // Fallback to OpenStreetMap Nominatim reverse geocoding
      }

      if (!areaName || !cityName || !pinCode) {
        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`, {
            headers: { Accept: 'application/json' },
          });
          if (res.ok) {
            const data = await res.json();
            const addr = data.address || {};
            houseNo = houseNo || addr.house_number || '';
            streetName = streetName || addr.road || addr.pedestrian || addr.residential || '';
            areaName = areaName || addr.suburb || addr.neighbourhood || addr.city_district || '';
            cityName = cityName || addr.city || addr.town || addr.village || addr.state_district || '';
            stateName = stateName || addr.state || '';
            pinCode = pinCode || addr.postcode || '';
          }
        } catch {
          // Retain whatever native geocoder detected
        }
      }

      if (houseNo) setAddrLine1(houseNo);
      if (streetName) setAddrStreet(streetName);
      if (areaName) setAddrArea(areaName);
      if (cityName) setAddrCity(cityName);
      if (stateName) setAddrState(stateName);
      if (pinCode) setAddrPostalCode(pinCode.replace(/[^0-9]/g, '').slice(0, 6) || pinCode);

      const summary = [areaName, cityName, pinCode].filter(Boolean).join(', ');
      setLocationStatus(
        summary
          ? `Location detected: ${summary}. Review or edit details below.`
          : 'GPS coordinates detected. Please confirm your house, street, area, and PIN code below.'
      );
    } catch {
      setLocationStatus('Could not detect GPS location automatically. Please enter your address manually below.');
    } finally {
      setLocationDetecting(false);
    }
  }

  // Save Onboarding Profile (Name & Phone) + Address & Navigate to Home/Pending Route
  async function handleSaveOnboardingAddress() {
    const fullName = (addrReceiverName || name || '').trim();
    const cleanPhone = addrReceiverPhone.replace(/[^0-9]/g, '');
    const house = addrLine1.trim();
    const street = addrStreet.trim();
    const area = addrArea.trim();
    const city = addrCity.trim();
    const stateVal = addrState.trim();
    const pin = addrPostalCode.trim();
    const existingAddr = realSavedAddresses.find((a) => a.isDefault) || realSavedAddresses[0] || null;

    if (fullName.length < 2) {
      setAddressOnboardingError('Please enter your full name.');
      return;
    }
    if (cleanPhone.length < 10 || cleanPhone.length > 15) {
      setAddressOnboardingError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!house || (!street && !existingAddr) || !area || !city || !stateVal || !/^\d{6}$/.test(pin)) {
      setAddressOnboardingError('Please enter house number, street, area, city, state, and 6-digit PIN code.');
      return;
    }

    setAddressOnboardingError('');
    setBusy(true);
    try {
      await api('/customer/profile', token, {
        method: 'PATCH',
        body: JSON.stringify({
          name: fullName,
          phone: cleanPhone,
        }),
      });
      setName(fullName);
      setPhone(cleanPhone);
      setUser((prev) => ({ ...prev, name: fullName, phone: cleanPhone }));

      const combinedLine1 = house && street ? (house.includes(street) ? house : `${house}, ${street}`) : house || street;
      const payload = {
        label: addrLabel.trim() || 'Home',
        receiverName: fullName,
        receiverPhone: cleanPhone,
        line1: combinedLine1,
        street: street || undefined,
        area,
        city,
        state: stateVal,
        postalCode: pin,
        landmark: addrLandmark.trim() || undefined,
        latitude: addrLatitude ?? undefined,
        longitude: addrLongitude ?? undefined,
        isDefault: true,
      };

      const savedAddr = existingAddr
        ? await api<Address>(`/customer/addresses/${existingAddr.id}`, token, {
            method: 'PATCH',
            body: JSON.stringify(payload),
          })
        : await api<Address>('/customer/addresses', token, {
            method: 'POST',
            body: JSON.stringify(payload),
          });
      setSelectedAddress(savedAddr);
      setSavedAddresses((prev) => [
        savedAddr,
        ...prev.filter((a) => a.id !== savedAddr.id && a.id !== 'addr-default' && a.id !== 'addr-work'),
      ]);

      setProfileLoaded(true);
      setShowAddressOnboarding(false);
      const nextNav = postSetupNavRef.current || 'dashboard';
      postSetupNavRef.current = null;
      setActiveNav(nextNav);
      setSuccessNotice('Phone number and delivery address saved!');
    } catch (cause) {
      setAddressOnboardingError(cause instanceof Error ? cause.message : 'Failed to save your details. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  // Save Address Handler
  async function handleSaveNewAddress() {
    if (!addrLine1.trim() || !addrArea.trim() || !addrCity.trim()) {
      Alert.alert('Incomplete Fields', 'Please enter street address, area, and city.');
      return;
    }
    setBusy(true);
    try {
      const payload: Address = {
        id: `addr-${Date.now()}`,
        label: addrLabel,
        receiverName: addrReceiverName.trim() || name,
        receiverPhone: addrReceiverPhone.trim() || phone,
        line1: addrLine1.trim(),
        area: addrArea.trim(),
        city: addrCity.trim(),
        postalCode: addrPostalCode.trim() || '600020',
        isDefault: addrIsDefault,
      };

      try {
        const created = await api<Address>('/customer/addresses', token, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setSelectedAddress(created);
        setSavedAddresses((prev) => [created, ...prev.filter((a) => a.id !== created.id)]);
      } catch {
        setSelectedAddress(payload);
        setSavedAddresses((prev) => [payload, ...prev.filter((a) => a.id !== payload.id)]);
      }

      setAddressFormModal(false);
      setSuccessNotice(`Delivery address "${addrLabel}" saved.`);
    } catch (cause) {
      setErrorNotice(cause instanceof Error ? cause.message : 'Could not save the address. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSetDefaultAddress(targetAddr: Address) {
    try {
      if (token) {
        await api(`/customer/addresses/${targetAddr.id}/default`, token, { method: 'POST' });
      }
      setSavedAddresses((prev) =>
        prev.map((a) => ({ ...a, isDefault: a.id === targetAddr.id }))
      );
      setSelectedAddress(targetAddr);
      setSuccessNotice(`"${targetAddr.label}" set as default delivery address.`);
    } catch (cause) {
      setErrorNotice(cause instanceof Error ? cause.message : 'Could not set the default address. Try again.');
    }
  }

  async function handleDeleteAddress(addrId: string) {
    try {
      if (token) {
        await api(`/customer/addresses/${addrId}`, token, { method: 'DELETE' });
      }
      setSavedAddresses((prev) => prev.filter((a) => a.id !== addrId));
      setSelectedAddress((current) => (current?.id === addrId ? savedAddresses.find((a) => a.id !== addrId) || null : current));
      setSuccessNotice('Delivery address removed.');
    } catch (cause) {
      setErrorNotice(cause instanceof Error ? cause.message : 'Could not remove the address. Try again.');
    }
  }

  async function handleSaveProfileChanges() {
    setBusy(true);
    try {
      if (token) {
        await api('/customer/profile', token, {
          method: 'PATCH',
          body: JSON.stringify({
            name: name.trim(),
            phone: phone.trim(),
            avatarUrl: avatarUrl || '',
          }),
        });
      }
      setSuccessNotice('Profile details updated.');
    } catch (cause: any) {
      setErrorNotice(cause instanceof Error ? cause.message : 'Could not update profile changes.');
    } finally {
      setBusy(false);
    }
  }

  async function handlePickAvatarFromDevice() {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['image/jpeg', 'image/png', 'image/webp'],
        copyToCacheDirectory: true,
      });
      if (!result.canceled && result.assets?.[0]?.uri) {
        const asset = result.assets[0];
        setBusy(true);
        try {
          if (token) {
            const form = new FormData();
            form.append('photo', {
              uri: asset.uri,
              name: asset.name || 'avatar.jpg',
              type: asset.mimeType || 'image/jpeg',
            } as any);
            const res = await api<{ avatarUrl?: string; profilePhotoUrl?: string }>('/customer/profile/photo', token, {
              method: 'POST',
              body: form,
            });
            const persistentUrl = res.avatarUrl || res.profilePhotoUrl;
            if (persistentUrl) {
              await applyUserAvatar(persistentUrl);
              setAvatarPickerModal(false);
              setSuccessNotice('Profile photo updated.');
              return;
            }
          }
        } catch {
          // If multipart upload fails, fallback to applyUserAvatar with asset.uri
        } finally {
          setBusy(false);
        }
        await applyUserAvatar(asset.uri);
        setAvatarPickerModal(false);
        setSuccessNotice('Profile photo updated.');
      }
    } catch (err: any) {
      setErrorNotice(err.message || 'Failed to select image.');
    }
  }

  async function applyUserAvatar(newUri: string) {
    setAvatarUrl(newUri);
    const uid = user.id;
    if (uid) {
      if (newUri) {
        await safeStorage.setItem(`medigo_customer_avatar_${uid}`, newUri);
      } else {
        await safeStorage.deleteItem(`medigo_customer_avatar_${uid}`);
      }
    }
    await safeStorage.deleteItem('medigo_customer_avatar');
    if (token) {
      try {
        if (!newUri) {
          await api('/customer/profile/photo', token, { method: 'DELETE' }).catch(() => { });
        }
        const updated = await api<{ avatarUrl?: string }>('/customer/profile', token, {
          method: 'PATCH',
          body: JSON.stringify({ avatarUrl: newUri || '' }),
        });
        if (updated?.avatarUrl) {
          setAvatarUrl(updated.avatarUrl);
          if (uid) await safeStorage.setItem(`medigo_customer_avatar_${uid}`, updated.avatarUrl);
        }
      } catch { }
    }
  }

  async function handleSelectAvatarPreset(uri: string) {
    await applyUserAvatar(uri);
    setAvatarPickerModal(false);
    setSuccessNotice('Profile photo updated.');
  }

  async function handleRemoveAvatar() {
    await applyUserAvatar('');
    setAvatarPickerModal(false);
    setSuccessNotice('Profile photo reset to initial.');
  }

  // Support Submission
  async function submitSupportTicket() {
    if (!supportMessage.trim()) return;
    setBusy(true);
    try {
      try {
        await api('/customer/support', token, {
          method: 'POST',
          body: JSON.stringify({ category: supportCategory, message: supportMessage.trim(), orderId: supportOrderId }),
        });
      } catch { }
      setSupportSuccessNotice(true);
      setSupportMessage('');
      setSuccessNotice('Your inquiry was received. A support pharmacist will respond shortly.');
      setTimeout(() => setSupportSuccessNotice(false), 5000);
    } finally {
      setBusy(false);
    }
  }

  // Filtered lists
  const filteredMedicines = useMemo(() => {
    return medicines.filter((m) => {
      const matchesCategory = selectedCategory === 'All' || m.category?.toLowerCase() === selectedCategory.toLowerCase();
      const q = medicineSearchQuery.toLowerCase().trim();
      const matchesSearch = !q || m.name.toLowerCase().includes(q) || m.genericName?.toLowerCase().includes(q) || m.strength.toLowerCase().includes(q);
      return matchesCategory && matchesSearch;
    });
  }, [medicines, selectedCategory, medicineSearchQuery]);

  const pharmacies = token ? eligibleShops : SAMPLE_PHARMACIES;
  const uniqueAreas = useMemo(() => {
    const areas = new Set<string>();
    pharmacies.forEach((p) => areas.add(p.area));
    return ['All', ...Array.from(areas)];
  }, [pharmacies]);

  const filteredPharmacies = useMemo(() => {
    return pharmacies.filter((p) => {
      const matchesArea = pharmacyAreaFilter === 'All' || p.area.toLowerCase() === pharmacyAreaFilter.toLowerCase();
      const q = pharmacySearchQuery.toLowerCase().trim();
      const matchesQuery = !q || p.name.toLowerCase().includes(q) || p.area.toLowerCase().includes(q);
      return matchesArea && matchesQuery;
    });
  }, [pharmacies, pharmacyAreaFilter, pharmacySearchQuery]);

  const sortedOrders = useMemo(() => sortOrdersByNewest(orders), [orders]);
  const unreadNotifCount = notifications.filter((n) => !n.readAt).length;
  const quotationReadyCount = sortedOrders.filter((o) => isQuotationReady(o)).length;
  const pendingActionCount = sortedOrders.filter((o) => isQuotationReady(o) || needsCustomerPayment(o) || o.clarificationRequired).length;
  const liveDeliveryOrder = useMemo(() => {
    const isActivePaidOrder = (o: Order) => {
      const st = (o.status || '').toUpperCase().trim();
      const assignSt = (o.deliveryAssignments?.[0]?.status || '').toUpperCase().trim();
      if (
        [
          'DELIVERED',
          'COMPLETED',
          'CANCELLED',
          'FAILED_DELIVERY',
          'REFUNDED',
          'REFUND_PENDING',
          'CUSTOMER_REJECTED',
          'ADMIN_REJECTED',
          'PHARMACY_UNAVAILABLE',
          'UNAVAILABLE',
        ].includes(st) ||
        ['DELIVERED', 'COMPLETED'].includes(assignSt)
      ) {
        return false;
      }
      return isPaymentConfirmed(o);
    };
    return sortedOrders.find(isActivePaidOrder);
  }, [sortedOrders]);

  useEffect(() => {
    if (liveDeliveryOrder?.id) {
      setLastTrackedOrderId(liveDeliveryOrder.id);
    }
  }, [liveDeliveryOrder?.id]);

  const targetTrackingOrder = useMemo(() => {
    if (liveDeliveryOrder) return liveDeliveryOrder;
    if (lastTrackedOrderId) {
      const completedTracked = sortedOrders.find(
        (o) =>
          o.id === lastTrackedOrderId &&
          ['DELIVERED', 'COMPLETED'].includes((o.status || '').toUpperCase().trim()),
      );
      if (completedTracked) return completedTracked;
    }
    return undefined;
  }, [liveDeliveryOrder, lastTrackedOrderId, sortedOrders]);

  const trackedOrderPollId =
    activeNav === 'order-tracking'
      ? activeTrackingOrder?.id || targetTrackingOrder?.id
      : activeNav === 'dashboard'
        ? targetTrackingOrder?.id
        : undefined;

  useEffect(() => {
    if (!token || !trackedOrderPollId) return;
    let current = true;
    let fetching = false;
    const syncTrackedOrder = async () => {
      if (fetching) return;
      fetching = true;
      try {
        const latestOrder = await api<Order>(`/orders/${trackedOrderPollId}`, token);
        if (!current || !latestOrder?.id) return;
        setOrders((prev) => {
          const idx = prev.findIndex((o) => o.id === latestOrder.id);
          if (idx === -1) return prev;
          const existing = prev[idx];
          const existingAssign = existing.deliveryAssignments?.[0];
          const latestAssign = latestOrder.deliveryAssignments?.[0];
          if (
            existing.status === latestOrder.status &&
            existing.paymentStatus === latestOrder.paymentStatus &&
            (existing.statusHistory?.length || 0) === (latestOrder.statusHistory?.length || 0) &&
            (existing.deliveryAssignments?.length || 0) === (latestOrder.deliveryAssignments?.length || 0) &&
            (existingAssign?.status || '') === (latestAssign?.status || '') &&
            (existingAssign?.partner?.name || '') === (latestAssign?.partner?.name || '') &&
            (existingAssign?.locations?.[0]?.recordedAt || '') === (latestAssign?.locations?.[0]?.recordedAt || '')
          ) {
            return prev;
          }
          const next = [...prev];
          next[idx] = latestOrder;
          return next;
        });
        setActiveTrackingOrder((active) => (active?.id === latestOrder.id ? latestOrder : active));
      } catch {
        // Retain last verified server snapshot during transient errors.
      } finally {
        fetching = false;
      }
    };
    void syncTrackedOrder();
    const timer = setInterval(() => void syncTrackedOrder(), 2_500);
    return () => {
      current = false;
      clearInterval(timer);
    };
  }, [token, trackedOrderPollId]);

  const estimateReadyOrder = sortedOrders.find((o) => isQuotationReady(o));
  const clarificationOrder = sortedOrders.find((o) => o.clarificationRequired);
  const deliveryProgressStep = useMemo(() => getDeliveryPhaseStep(targetTrackingOrder), [targetTrackingOrder]);

  const renderMainContent = () => {
  if (!token) {
    return (
      <DarkMode.Provider value={false}>
        <RNView style={styles.welcomeRoot}>
          {Platform.OS === 'ios' ? (
            <RNView style={{ flex: 0, backgroundColor: '#DCECE3' }} />
          ) : null}
          <RNView style={styles.welcomeRoot}>
            {!splashVisible && <NativeStatusBar barStyle="dark-content" />}
            <AuthScreen onLoginSuccess={handleLoginSuccess} />
          </RNView>
        </RNView>
      </DarkMode.Provider>
    );
  }

  if (showAddressOnboarding) {
    const setupTopPad = (Platform.OS === 'android' ? NativeStatusBar.currentHeight || 28 : 20) + 12;
    return (
      <View style={styles.appRoot}>
        {!splashVisible && <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />}
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.appRoot}
        >
          <ScrollView
            style={styles.appRoot}
            contentContainerStyle={{
              paddingTop: setupTopPad,
              paddingHorizontal: horizontalPad,
              paddingBottom: 36,
              alignItems: 'center',
            }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View style={{ width: '100%', maxWidth: maxContentWidth || 540, gap: 16 }}>
              <View style={styles.onboardingHeaderCard}>
                <View style={styles.onboardingPinCircle}>
                  <MapPin size={28} color={CUSTOMER_GREEN} />
                </View>
                <Text style={styles.onboardingTitle}>Complete Your Details</Text>
                <Text style={styles.onboardingSubtitle}>
                  Add your mobile number and delivery address before ordering medicines.
                </Text>
              </View>

              <Pressable
                style={[styles.onboardingDetectBtn, locationDetecting && { opacity: 0.7 }]}
                disabled={locationDetecting}
                onPress={() => void detectMobileLocation()}
                accessibilityRole="button"
                accessibilityLabel="Detect My Location"
              >
                <Navigation size={20} color={CUSTOMER_GREEN} />
                <Text style={styles.onboardingDetectBtnText}>
                  {locationDetecting ? 'Detecting Location…' : 'Detect My Location'}
                </Text>
              </Pressable>

              {locationStatus ? (
                <View style={styles.locationBanner}>
                  <CheckCircle2 size={18} color={CUSTOMER_GREEN} />
                  <Text style={styles.onboardingStatusText}>{locationStatus}</Text>
                </View>
              ) : null}

              {addressOnboardingError ? (
                <View style={styles.onboardingErrorBox}>
                  <Text style={styles.onboardingErrorText}>{addressOnboardingError}</Text>
                </View>
              ) : null}

              <View style={styles.onboardingFormCard}>
                <View style={{ gap: 6 }}>
                  <Text style={styles.onboardingLabel}>Full Name *</Text>
                  <TextInput
                    style={styles.onboardingInput}
                    placeholder="Enter your full name"
                    value={addrReceiverName}
                    onChangeText={(val) => {
                      setAddrReceiverName(val);
                      if (addressOnboardingError) setAddressOnboardingError('');
                    }}
                  />
                </View>

                <View style={{ gap: 6 }}>
                  <Text style={styles.onboardingLabel}>Mobile Number *</Text>
                  <TextInput
                    style={styles.onboardingInput}
                    placeholder="e.g. 9876543210"
                    keyboardType="phone-pad"
                    maxLength={15}
                    value={addrReceiverPhone}
                    onChangeText={(val) => {
                      setAddrReceiverPhone(val.replace(/[^0-9+]/g, ''));
                      if (addressOnboardingError) setAddressOnboardingError('');
                    }}
                  />
                </View>

                <View style={{ gap: 6 }}>
                  <Text style={styles.onboardingLabel}>Address Label (e.g. Home, Parents)</Text>
                  <View style={{ flexDirection: 'row', gap: 8, marginBottom: 2 }}>
                    {['Home', 'Parents', 'Office'].map((tag) => {
                      const active = (addrLabel || 'Home').toLowerCase() === tag.toLowerCase();
                      return (
                        <Pressable
                          key={tag}
                          style={[styles.onboardingLabelChip, active && styles.onboardingLabelChipActive]}
                          onPress={() => setAddrLabel(tag)}
                        >
                          <Text style={[styles.onboardingLabelChipText, active && styles.onboardingLabelChipTextActive]}>
                            {tag}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <TextInput
                    style={styles.onboardingInput}
                    placeholder="Home"
                    value={addrLabel}
                    onChangeText={setAddrLabel}
                  />
                </View>

                <View style={{ gap: 6 }}>
                  <Text style={styles.onboardingLabel}>House / Flat Number *</Text>
                  <TextInput
                    style={styles.onboardingInput}
                    placeholder="e.g. No. 14 / Flat 2B"
                    value={addrLine1}
                    onChangeText={(val) => {
                      setAddrLine1(val);
                      if (addressOnboardingError) setAddressOnboardingError('');
                    }}
                  />
                </View>

                <View style={{ gap: 6 }}>
                  <Text style={styles.onboardingLabel}>Street Name *</Text>
                  <TextInput
                    style={styles.onboardingInput}
                    placeholder="e.g. 2nd Main Road, Gandhi Nagar"
                    value={addrStreet}
                    onChangeText={(val) => {
                      setAddrStreet(val);
                      if (addressOnboardingError) setAddressOnboardingError('');
                    }}
                  />
                </View>

                <View style={{ gap: 6 }}>
                  <Text style={styles.onboardingLabel}>Area / Locality *</Text>
                  <TextInput
                    style={styles.onboardingInput}
                    placeholder="e.g. Adyar"
                    value={addrArea}
                    onChangeText={(val) => {
                      setAddrArea(val);
                      if (addressOnboardingError) setAddressOnboardingError('');
                    }}
                  />
                </View>

                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1, gap: 6 }}>
                    <Text style={styles.onboardingLabel}>City *</Text>
                    <TextInput
                      style={styles.onboardingInput}
                      placeholder="e.g. Chennai"
                      value={addrCity}
                      onChangeText={(val) => {
                        setAddrCity(val);
                        if (addressOnboardingError) setAddressOnboardingError('');
                      }}
                    />
                  </View>
                  <View style={{ flex: 1, gap: 6 }}>
                    <Text style={styles.onboardingLabel}>State *</Text>
                    <TextInput
                      style={styles.onboardingInput}
                      placeholder="e.g. Tamil Nadu"
                      value={addrState}
                      onChangeText={(val) => {
                        setAddrState(val);
                        if (addressOnboardingError) setAddressOnboardingError('');
                      }}
                    />
                  </View>
                </View>

                <View style={{ gap: 6 }}>
                  <Text style={styles.onboardingLabel}>PIN Code *</Text>
                  <TextInput
                    style={styles.onboardingInput}
                    placeholder="e.g. 600020"
                    keyboardType="numeric"
                    maxLength={6}
                    value={addrPostalCode}
                    onChangeText={(val) => {
                      setAddrPostalCode(val.replace(/[^0-9]/g, ''));
                      if (addressOnboardingError) setAddressOnboardingError('');
                    }}
                  />
                </View>

                <View style={{ gap: 6 }}>
                  <Text style={styles.onboardingLabel}>Landmark (Optional)</Text>
                  <TextInput
                    style={styles.onboardingInput}
                    placeholder="e.g. Near Apollo Pharmacy / Bus Stop"
                    value={addrLandmark}
                    onChangeText={setAddrLandmark}
                  />
                </View>
              </View>

              <Pressable
                style={[styles.onboardingSaveBtn, busy && { opacity: 0.7 }]}
                disabled={busy}
                onPress={() => void handleSaveOnboardingAddress()}
                accessibilityRole="button"
                accessibilityLabel="Save and Continue"
              >
                <Text style={styles.onboardingSaveBtnText}>
                  {busy ? 'Saving Address…' : 'Save & Continue'}
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    );
  }

  return (
    <View style={[styles.appRoot, dark && { backgroundColor: '#000000' }]}>
      <View style={styles.appShell}>
        {!splashVisible && <StatusBar barStyle="dark-content" />}

        {/* Solid safe-area scrim prevents scrolled cards from colliding with system status icons */}
        {topSafeInset > 0 ? (
          <RNView
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: topSafeInset,
              backgroundColor: dark ? '#000000' : '#F6F8FA',
              zIndex: 9998,
            }}
          />
        ) : null}

        {/* Dynamic-Island Top Notification Pill Banner (Non-quotation notifications) */}
        {topPopupNotif ? (() => {
          const formatted = formatMobileNotification(topPopupNotif, orders);
          const slideY = topPopupAnim.interpolate({
            inputRange: [0, 1],
            outputRange: [-54, 0],
          });
          return (
            <Animated.View
              pointerEvents="box-none"
              style={{
                position: 'absolute',
                top: Math.max(topSafeInset + 6, 12),
                left: 12,
                right: 12,
                zIndex: 10050,
                alignItems: 'center',
                opacity: topPopupAnim,
                transform: [{ translateY: slideY }],
              }}
            >
              <RNPressable
                accessibilityRole="button"
                accessibilityLabel={`${formatted.title}. ${formatted.message}`}
                onPress={() => openNotificationTarget(topPopupNotif)}
                style={{
                  width: '100%',
                  maxWidth: 420,
                  backgroundColor: dark ? '#0B120E' : '#FFFFFF',
                  borderRadius: 999,
                  borderWidth: 2,
                  borderColor: '#3FC026',
                  paddingVertical: 8,
                  paddingLeft: 9,
                  paddingRight: 10,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 11,
                  shadowColor: '#0F172A',
                  shadowOffset: { width: 0, height: 8 },
                  shadowOpacity: dark ? 0.28 : 0.14,
                  shadowRadius: 16,
                  elevation: 14,
                }}
              >
                <RNView
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    backgroundColor: dark ? '#FFFFFF' : '#ECFDF5',
                    borderWidth: dark ? 0 : 1,
                    borderColor: '#BBF7D0',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Image source={mascotLogo} style={{ width: 26, height: 26 }} resizeMode="contain" />
                </RNView>
                <RNView style={{ flex: 1, gap: 1 }}>
                  <RNText numberOfLines={1} style={{ fontSize: 14, fontWeight: '800', color: dark ? '#FFFFFF' : '#0F172A' }}>
                    {formatted.title}
                  </RNText>
                  <RNText numberOfLines={1} style={{ fontSize: 12, color: dark ? '#CBD5E1' : '#64748B' }}>
                    {formatted.message}
                  </RNText>
                </RNView>
                <RNPressable
                  accessibilityRole="button"
                  onPress={() => openNotificationTarget(topPopupNotif)}
                  style={{
                    backgroundColor: dark ? 'rgba(63, 192, 38, 0.24)' : '#3FC026',
                    borderWidth: 1,
                    borderColor: dark ? 'rgba(63, 192, 38, 0.55)' : '#3FC026',
                    borderRadius: 999,
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                  }}
                >
                  <RNText numberOfLines={1} style={{ fontSize: 12, fontWeight: '800', color: '#FFFFFF' }}>
                    View order
                  </RNText>
                </RNPressable>
              </RNPressable>
            </Animated.View>
          );
        })() : null}

        {/* Global floating status notices sit below the top navigation. */}
        {(successNotice || errorNotice) ? (
          <View
            pointerEvents="box-none"
            style={[
              styles.floatingNoticeContainer,
              {
                top: topBarHeight + 4,
                left: horizontalPad,
                right: horizontalPad,
              },
            ]}
          >
            {successNotice ? (
              <View style={styles.successNotice}>
                <Text style={styles.successNoticeText}>{successNotice}</Text>
                <Pressable onPress={() => setSuccessNotice('')}>
                  <X size={14} color="#166534" />
                </Pressable>
              </View>
            ) : null}

            {errorNotice ? (
              <View style={styles.errorNotice}>
                <Text style={styles.errorNoticeText}>{errorNotice}</Text>
                <Pressable onPress={() => setErrorNotice('')}>
                  <X size={14} color="#C53030" />
                </Pressable>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* =========================================================================
          2. TOP-LEFT MENU SHEET (Clean Rounded Sheet matching Reference Image 4)
          ========================================================================= */}
        <Modal
          visible={mobileDrawerOpen}
          animationType="slide"
          transparent
          onRequestClose={() => setMobileDrawerOpen(false)}
        >
          <View style={styles.menuSheetOverlay}>
            <Pressable
              style={styles.menuSheetBackdropTop}
              onPress={() => setMobileDrawerOpen(false)}
              accessibilityLabel="Close Menu"
            />
            <View style={styles.menuSheetContainer}>
              {/* Top Row: Close (×) & Help (?) */}
              <View style={styles.menuSheetTopBar}>
                <Pressable
                  style={styles.menuSheetIconCircle}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  onPress={() => setMobileDrawerOpen(false)}
                  accessibilityLabel="Close menu"
                >
                  <X size={20} color="#475569" />
                </Pressable>
                <Pressable
                  style={styles.menuSheetHelpBtn}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  onPress={() => {
                    setMobileDrawerOpen(false);
                    setActiveNav('support');
                  }}
                  accessibilityLabel="Help and Support"
                >
                  <Text style={styles.menuSheetHelpText}>?</Text>
                </Pressable>
              </View>

              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, paddingBottom: 8 }}>
                {/* Bold Heading */}
                <Text style={styles.menuSheetHeading}>Menu</Text>

                {/* User Greeting Row -> Opens Profile */}
                <Pressable
                  style={styles.menuSheetUserRow}
                  onPress={() => {
                    setMobileDrawerOpen(false);
                    setActiveNav('profile');
                  }}
                >
                  <View style={styles.menuSheetAvatarWrap}>
                    {avatarUrl ? (
                      <Image source={{ uri: resolveAvatarUrl(avatarUrl) }} style={styles.menuSheetAvatarImg} />
                    ) : (
                      <Text style={styles.menuSheetAvatarInitial}>
                        {name ? name.charAt(0).toUpperCase() : (email ? email.charAt(0).toUpperCase() : 'U')}
                      </Text>
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={styles.menuSheetUserHi}>
                      Hi, {(name || (email ? email.split('@')[0] : 'User')).split(' ')[0]}
                    </Text>
                    <Text style={styles.menuSheetUserSub}>View your profile</Text>
                  </View>
                  <ChevronRight size={18} color="#64748B" />
                </Pressable>

                {/* Featured Dark-Green Medigo Card */}
                {!dismissedMenuBanner ? (
                  <View style={styles.menuSheetPromoCard}>
                    <View style={styles.menuSheetPromoArc1} pointerEvents="none" />
                    <View style={styles.menuSheetPromoArc2} pointerEvents="none" />
                    <Image
                      source={mascotLogo}
                      style={styles.menuSheetPromoWatermark}
                      resizeMode="contain"
                    />
                    <Pressable
                      style={styles.menuSheetPromoDismiss}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      onPress={() => setDismissedMenuBanner(true)}
                    >
                      <X size={15} color="rgba(255,255,255,0.75)" />
                    </Pressable>
                    <Text style={styles.menuSheetPromoTitle}>ZIVIPLUS Care</Text>
                    <Text style={styles.menuSheetPromoSub}>Verified pharmacists &amp; doorstep delivery!</Text>
                    <Pressable
                      style={styles.menuSheetPromoBtn}
                      onPress={() => {
                        setMobileDrawerOpen(false);
                        setActiveNav('pharmacies');
                      }}
                    >
                      <Text style={styles.menuSheetPromoBtnText}>Upload Rx</Text>
                    </Pressable>
                  </View>
                ) : null}

                {/* Medigo Navigation Rows */}
                <View style={styles.menuSheetList}>
                  {[
                    {
                      key: 'addresses',
                      label: 'Delivery addresses',
                      icon: <MapPin size={19} color="#1E293B" />,
                      onPress: () => {
                        setMobileDrawerOpen(false);
                        setActiveNav('addresses');
                      },
                    },
                    {
                      key: 'orders',
                      label: 'My orders',
                      icon: <Package size={19} color="#1E293B" />,
                      onPress: () => {
                        setMobileDrawerOpen(false);
                        setActiveNav('orders');
                      },
                    },
                    {
                      key: 'requests',
                      label: 'Prescription requests',
                      icon: <ClipboardList size={19} color="#1E293B" />,
                      badge: pendingActionCount,
                      onPress: () => {
                        setMobileDrawerOpen(false);
                        setActiveNav('requests');
                      },
                    },
                    {
                      key: 'pharmacies',
                      label: 'Partner pharmacies',
                      icon: (
                        <Image
                          source={pharmacyShopIcon}
                          style={{ width: 22, height: 22 }}
                          resizeMode="contain"
                        />
                      ),
                      onPress: () => {
                        setMobileDrawerOpen(false);
                        setActiveNav('pharmacies');
                      },
                    },
                    {
                      key: 'payments',
                      label: 'Payments & receipts',
                      icon: <Receipt size={19} color="#1E293B" />,
                      onPress: () => {
                        setMobileDrawerOpen(false);
                        setActiveNav('payments');
                      },
                    },
                    {
                      key: 'support',
                      label: 'Help & support',
                      icon: <MessageCircle size={19} color="#1E293B" />,
                      onPress: () => {
                        setMobileDrawerOpen(false);
                        setActiveNav('support');
                      },
                    },
                    {
                      key: 'signout',
                      label: 'Sign out',
                      icon: <LogOut size={19} color="#DC2626" />,
                      danger: true,
                      onPress: () => {
                        setMobileDrawerOpen(false);
                        confirmSignOut();
                      },
                    },
                  ].map((item, idx, arr) => (
                    <Pressable
                      key={item.key}
                      style={[
                        styles.menuSheetRow,
                        idx < arr.length - 1 && styles.menuSheetRowBorder,
                      ]}
                      onPress={item.onPress}
                    >
                      <View style={styles.menuSheetRowIcon}>{item.icon}</View>
                      <Text style={[styles.menuSheetRowLabel, item.danger && { color: '#DC2626' }]}>
                        {item.label}
                      </Text>
                      {item.badge ? (
                        <View style={styles.drawerItemBadge}>
                          <Text style={styles.drawerItemBadgeText}>{item.badge}</Text>
                        </View>
                      ) : null}
                      <ChevronRight size={17} color="#94A3B8" />
                    </Pressable>
                  ))}
                </View>
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* =========================================================================
          3. MAIN SCROLLABLE CONTENT BODY (15 Views Matching Web)
          ========================================================================= */}
        <ScrollView
          {...({ ref: mainScrollRef } as any)}
          contentContainerStyle={[
            styles.contentBody,
            { paddingTop: topBarHeight, paddingBottom: 156 + bottomSafeInset },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          onScroll={handleScroll}
          scrollEventThrottle={16}
        >
          <SlowConnectionNotice />
          <Animated.View
            style={{
              opacity: tabTransitionOpacity,
              transform: [{ translateX: tabTransitionTranslateX }],
            }}
          >
          {/* =========================================================================
            VIEW 1: DASHBOARD (Smooth Green Gradient Header fading cleanly to White)
            ========================================================================= */}
          {activeNav === 'dashboard' && (
            <View>
              <View style={styles.dashboardHeroGradientWrap}>
                <View
                  style={[
                    { paddingHorizontal: horizontalPad, width: '100%', alignSelf: 'center', gap: 16 },
                    maxContentWidth ? { maxWidth: maxContentWidth } : null,
                  ]}
                >
                  <View style={styles.dashboardGreetingRow}>
                    <Text style={styles.dashboardGreeting}>Hello, {name.trim().split(/\s+/)[0] || 'there'}</Text>
                    <View style={styles.dashboardVerifiedBadge}>
                      <ShieldCheck size={14} color="#146C43" />
                      <Text style={styles.dashboardVerifiedText}>Verified</Text>
                    </View>
                  </View>

                  {/* Card 1: Automatic Photo Carousel in Large Banner Box */}
                  <HomeBannerCarousel
                    onPress={() => setActiveNav('pharmacies')}
                    isCompactScreen={isCompactScreen}
                  />

                  {/* Card 2: Medigo Care prescription upload banner */}
                  <UploadRxBanner onPress={() => setActiveNav('pharmacies')} />

                  {ordersLoaded && orders.length === 0 ? (
                    <View style={styles.howItWorksCard}>
                      <View style={styles.howItWorksHeader}>
                        <View style={styles.howItWorksHeaderIcon}>
                          <ClipboardList size={17} color="#FFFFFF" />
                        </View>
                        <View style={styles.howItWorksHeaderCopy}>
                          <Text style={styles.howItWorksTitle}>How ZIVIPLUS Works</Text>
                          <Text style={styles.howItWorksSubtitle}>Get your medicines in 5 simple steps</Text>
                        </View>
                      </View>

                      <View style={styles.howItWorksSteps}>
                        {[
                          { label: 'Upload\nRx', icon: howStepUploadIcon },
                          { label: 'Pharmacy\nReview', icon: howStepPharmacyIcon },
                          { label: 'Approve\nEstimate', icon: howStepEstimateIcon },
                          { label: 'Make\nPayment', icon: howStepPaymentIcon },
                          { label: 'Medicine\nDelivery', icon: howStepDeliveryIcon },
                        ].map(({ label, icon }, index) => (
                          <React.Fragment key={label}>
                            <View style={styles.howItWorksStep}>
                              <View
                                style={[
                                  styles.howItWorksStepIcon,
                                  dark && styles.howItWorksStepIconDark,
                                ]}
                              >
                                <Image
                                  source={icon}
                                  style={styles.howItWorksStepImg}
                                  resizeMode="contain"
                                />
                              </View>
                              <Text style={styles.howItWorksStepLabel}>{label}</Text>
                            </View>
                            {index < 4 ? (
                              <RNView style={styles.howItWorksArrowWrap}>
                                <ArrowRight size={11} color={CUSTOMER_GREEN} />
                              </RNView>
                            ) : null}
                          </React.Fragment>
                        ))}
                      </View>
                    </View>
                  ) : null}

                  {/* Card 3: Track Your Delivery Card (4-Step Timeline + Rider Mascot) */}
                  {targetTrackingOrder ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Track your delivery ${targetTrackingOrder.publicId}`}
                      style={styles.deliveryTrackCard}
                      onPress={() => {
                        setActiveTrackingOrder(targetTrackingOrder);
                        setActiveNav('order-tracking');
                      }}
                    >
                      <View style={styles.deliveryTrackTopRow}>
                        <Image
                          source={trackingScooter}
                          style={styles.deliveryTrackMascot}
                          resizeMode="contain"
                        />
                        <View style={styles.deliveryTrackHeaderText}>
                          <Text numberOfLines={1} style={styles.deliveryTrackTitle}>
                            Track Your Delivery
                          </Text>
                          <Text numberOfLines={1} style={styles.deliveryTrackSub}>
                            Order #{targetTrackingOrder.publicId}
                          </Text>
                        </View>
                        <View style={[styles.deliveryTrackActionBtn, dark && styles.deliveryTrackActionBtnDark]}>
                          <ChevronRight size={19} color={CUSTOMER_GREEN} />
                        </View>
                      </View>

                      {/* 4-Step Horizontal Delivery Stepper: Confirmed -> Packed -> Out for Delivery -> Delivered */}
                      <View style={styles.deliveryStepperWrap}>
                        <View style={styles.deliveryStepperTrackRow}>
                          {/* Step 1: Confirmed */}
                          <View style={[styles.deliveryStepCircleDone, dark && { backgroundColor: CUSTOMER_GREEN }]}>
                            <Check size={12} color="#FFFFFF" />
                          </View>

                          <View style={[styles.deliveryStepBar, deliveryProgressStep >= 2 ? styles.deliveryStepBarDone : (dark ? styles.deliveryStepBarPendingDark : styles.deliveryStepBarPending)]} />

                          {/* Step 2: Packed */}
                          {deliveryProgressStep >= 2 ? (
                            <View style={[styles.deliveryStepCircleDone, dark && { backgroundColor: CUSTOMER_GREEN }]}>
                              <Check size={12} color="#FFFFFF" />
                            </View>
                          ) : (
                            <View style={[styles.deliveryStepCirclePending, dark && styles.deliveryStepCirclePendingDark]} />
                          )}

                          <View style={[styles.deliveryStepBar, deliveryProgressStep >= 3 ? styles.deliveryStepBarDone : (dark ? styles.deliveryStepBarPendingDark : styles.deliveryStepBarPending)]} />

                          {/* Step 3: Out for Delivery */}
                          {deliveryProgressStep >= 4 ? (
                            <View style={[styles.deliveryStepCircleDone, dark && { backgroundColor: CUSTOMER_GREEN }]}>
                              <Check size={12} color="#FFFFFF" />
                            </View>
                          ) : deliveryProgressStep >= 3 ? (
                            <View style={[styles.deliveryStepCircleActiveOuter, dark && { borderColor: CUSTOMER_GREEN, backgroundColor: '#1B1B1B' }]}>
                              <View style={[styles.deliveryStepCircleActiveInner, dark && { backgroundColor: CUSTOMER_GREEN }]} />
                            </View>
                          ) : (
                            <View style={[styles.deliveryStepCirclePending, dark && styles.deliveryStepCirclePendingDark]} />
                          )}

                          <View style={[styles.deliveryStepBar, deliveryProgressStep >= 4 ? styles.deliveryStepBarDone : (dark ? styles.deliveryStepBarPendingDark : styles.deliveryStepBarPending)]} />

                          {/* Step 4: Delivered */}
                          {deliveryProgressStep >= 4 ? (
                            <View style={[styles.deliveryStepCircleDone, dark && { backgroundColor: CUSTOMER_GREEN }]}>
                              <Check size={12} color="#FFFFFF" />
                            </View>
                          ) : (
                            <View style={[styles.deliveryStepCirclePending, dark && styles.deliveryStepCirclePendingDark]} />
                          )}
                        </View>

                        <View style={styles.deliveryStepperLabelsRow}>
                          <Text style={[styles.deliveryStepLabel, dark && { color: '#D1D5DB' }]}>Confirmed</Text>
                          <Text style={[styles.deliveryStepLabel, dark && { color: '#D1D5DB' }]}>Packed</Text>
                          <Text
                            style={[
                              styles.deliveryStepLabel,
                              deliveryProgressStep >= 3 && deliveryProgressStep < 4 && styles.deliveryStepLabelActive,
                            ]}
                          >
                            Out for{'\n'}Delivery
                          </Text>
                          <Text style={[styles.deliveryStepLabel, deliveryProgressStep >= 4 && styles.deliveryStepLabelActive, dark && deliveryProgressStep < 4 && { color: '#9CA3AF' }]}>Delivered</Text>
                        </View>
                      </View>
                    </Pressable>
                  ) : null}
                </View>
              </View>

              <View
                style={[
                  styles.screenBodyContainer,
                  { paddingHorizontal: horizontalPad },
                  maxContentWidth ? { maxWidth: maxContentWidth } : null,
                ]}
              >

                {estimateReadyOrder && !isPaymentConfirmed(estimateReadyOrder) ? <View style={[styles.actionAlertWarning, dark && styles.actionAlertWarningDark]}>
                  <View style={styles.alertCardTopRow}>
                    <View style={[styles.alertIconBoxWarning, dark && styles.alertIconBoxWarningDark]}>
                      <AlertTriangle size={20} color="#EAB308" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.alertTitle}>Estimate ready for approval</Text>
                      <Text style={styles.alertTitleOrderId}>{estimateReadyOrder.publicId}</Text>
                      <Text style={styles.alertDesc}>
                        {estimateReadyOrder.pharmacyAssignments?.[0]?.pharmacy?.name || 'Your pharmacy'} has sent a quotation
                        {getOrderPayableTotal(estimateReadyOrder) > 0 ? ` of ₹${getOrderPayableTotal(estimateReadyOrder).toFixed(2)}` : ''}.
                      </Text>
                    </View>
                  </View>
                  <Pressable
                    style={styles.btnAlertActionAmber}
                    onPress={() => {
                      setActiveEstimateOrder(estimateReadyOrder);
                      setActiveNav('estimate-review');
                    }}
                  >
                    <Text style={styles.btnAlertActionAmberText}>Review Estimate</Text>
                    <ArrowRight size={16} color="#FFFFFF" />
                  </Pressable>
                </View> : null}

                {clarificationOrder ? <View style={styles.actionAlertDanger}>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                    <View style={styles.alertIconBoxDanger}>
                      <AlertTriangle size={20} color="#dc2626" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={styles.alertHeaderRow}>
                        <Text style={styles.alertTitleDanger}>
                          Prescription clarification needed · {clarificationOrder.publicId}
                        </Text>
                        <View style={styles.redBadge}>
                          <Text style={styles.redBadgeText}>CLARIFICATION REQUIRED</Text>
                        </View>
                      </View>
                      <Text style={styles.alertDesc}>
                        {clarificationOrder.clarificationReason || 'Your pharmacy needs more information to continue this request.'}
                      </Text>
                    </View>
                  </View>
                  <Pressable
                    style={styles.btnAlertActionRed}
                    onPress={() => setActiveNav('requests')}
                  >
                    <Text style={styles.btnAlertActionRedText}>View request</Text>
                    <ArrowRight size={14} color="#FFFFFF" />
                  </Pressable>
                </View>
                  : null}



                {/* Recent Orders Section for customers with existing order history */}
                {sortedOrders.length > 0 ? <View style={styles.recentOrdersSection}>
                  <View style={styles.recentOrdersHeaderRow}>
                    <View style={styles.recentOrdersTitleGroup}>
                      <RotateCcw size={18} color="#0F172A" />
                      <Text style={styles.recentOrdersHeading}>Recent Orders</Text>
                    </View>
                    <Pressable onPress={() => setActiveNav('orders')} hitSlop={10}>
                      <Text style={styles.recentOrdersViewAll}>View All →</Text>
                    </Pressable>
                  </View>

                  <View style={{ gap: 10 }}>
                    {sortedOrders.slice(0, 2).map((ord) => {
                      const isQuoteReady = isQuotationReady(ord);
                      const needsPay = needsCustomerPayment(ord);
                      const isDelivered = getOrderMilestoneProgress(ord) === 7;
                      const statusLabel = isDelivered
                        ? 'Delivered'
                        : isQuoteReady
                        ? 'Quotation Ready'
                        : needsPay
                        ? 'Payment Due'
                        : ['IN_DELIVERY', 'OUT_FOR_DELIVERY', 'PICKED_UP'].includes((ord.status || '').toUpperCase())
                        ? 'In Delivery'
                        : (ord.status || 'Active').replace(/_/g, ' ');

                      return (
                        <Pressable
                          key={ord.id}
                          style={styles.recentOrderCard}
                          onPress={() => {
                            if (isQuoteReady) {
                              setActiveEstimateOrder(ord);
                              setActiveNav('estimate-review');
                            } else if (needsPay) {
                              setActiveCheckoutOrder(ord);
                              setActiveNav('checkout');
                            } else if (isOrderTrackable(ord) || isDelivered) {
                              setActiveTrackingOrder(ord);
                              setActiveNav('order-tracking');
                            } else {
                              setActiveReceiptOrder(ord);
                              setActiveNav('orders');
                            }
                          }}
                        >
                          {/* Left: 3D Medicine Pills/Bottle Image */}
                          <RecentOrderMedicineImage />

                          {/* Center: Order ID & Date */}
                          <View style={styles.recentOrderDetails}>
                            <Text numberOfLines={1} style={styles.recentOrderItemPublicId}>
                              #{ord.publicId}
                            </Text>
                            <View style={styles.recentOrderDateRow}>
                              <Calendar size={13} color="#64748B" />
                              <Text numberOfLines={1} style={styles.recentOrderDateText}>
                                {formatOrderedDate(ord.createdAt)}
                              </Text>
                            </View>
                          </View>

                          {/* Right: Status Pill Badge */}
                          <View style={styles.recentOrderStatusBadge}>
                            <View style={styles.recentOrderStatusCheckCircle}>
                              <Check size={11} color="#FFFFFF" />
                            </View>
                            <Text numberOfLines={1} ellipsizeMode="tail" style={styles.recentOrderStatusText}>
                              {statusLabel}
                            </Text>
                          </View>
                        </Pressable>
                      );
                    })}

                  </View>
                </View> : null}

                <View style={[styles.homeFeatureLinks, windowWidth >= 720 && styles.homeFeatureLinksWide]}>
                  <Pressable
                    style={styles.homeFeatureLinkCard}
                    onPress={() => setActiveNav('pharmacies')}
                    accessibilityRole="button"
                    accessibilityLabel="Verified Pharmacies. Safe and genuine medicines."
                  >
                    <View style={styles.homeFeatureIconWrap}>
                      <Image source={require('../assets/icons/home-verified-shield.png')} style={styles.homeFeatureIconImage} resizeMode="contain" />
                    </View>
                    <View style={styles.homeFeatureDivider} />
                    <View style={styles.homeFeatureCopy}>
                      <Text style={styles.homeFeatureTitle}>Verified Pharmacies</Text>
                      <Text style={styles.homeFeatureSubtitle}>Safe &amp; genuine medicines</Text>
                    </View>
                    <View style={styles.homeFeatureChevron} />
                    <Image pointerEvents="none" source={require('../assets/icons/home-feature-sweep.png')} style={styles.homeFeatureAccent} resizeMode="stretch" />
                  </Pressable>

                  <Pressable
                    style={styles.homeFeatureLinkCard}
                    onPress={() => setActiveNav('support')}
                    accessibilityRole="button"
                    accessibilityLabel="Help and Support. Get assistance easily."
                  >
                    <View style={styles.homeFeatureIconWrap}>
                      <Image source={require('../assets/icons/home-support-headset.png')} style={styles.homeFeatureIconImage} resizeMode="contain" />
                    </View>
                    <View style={styles.homeFeatureDivider} />
                    <View style={styles.homeFeatureCopy}>
                      <Text style={styles.homeFeatureTitle}>Help &amp; Support</Text>
                      <Text style={styles.homeFeatureSubtitle}>Get assistance easily</Text>
                    </View>
                    <View style={styles.homeFeatureChevron} />
                    <Image pointerEvents="none" source={require('../assets/icons/home-feature-sweep.png')} style={styles.homeFeatureAccent} resizeMode="stretch" />
                  </Pressable>
                </View>

                {/* User Support Helpline Card */}
                <View style={[styles.whiteCard, { backgroundColor: '#F4FAF6', borderColor: '#CDE6D6' }]}>
                  <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                    <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#EBF5EE', alignItems: 'center', justifyContent: 'center' }}>
                      <Phone size={18} color="#146C43" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 11, fontWeight: '800', color: '#146C43', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                        USER SUPPORT HELPLINE
                      </Text>
                      <Text style={{ fontSize: 15, fontWeight: '900', color: '#104D35' }}>1800-ZIVIPLUS</Text>
                      <Text style={{ fontSize: 11.5, color: '#66716B', marginTop: 2 }}>
                        Free pharmacist helpline for dosage and order help.
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            </View>
          )}

          {/* =========================================================================
            VIEW 2: OUR PARTNER MEDICAL SHOPS (INFORMATIONAL ONLY)
            ========================================================================= */}
          {activeNav === 'pharmacies' && (
            <View>
              <ScreenGradientHeader
                title="Partner Pharmacies"
                subtitle=""
                horizontalPad={horizontalPad}
                compact={isCompactScreen}
                maxContentWidth={maxContentWidth}
              />
              <View
                style={[
                  styles.screenBodyContainer,
                  { paddingHorizontal: horizontalPad, gap: 10 },
                  maxContentWidth ? { maxWidth: maxContentWidth } : null,
                ]}
              >

                {/* Compact Location Strip */}
                <View style={[styles.locationContextCard, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8, paddingHorizontal: 11 }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                    <View style={[styles.locationIconBox, dark && { backgroundColor: '#1B1B1B', borderWidth: 1, borderColor: CUSTOMER_GREEN }, { width: 30, height: 30, alignItems: 'center', justifyContent: 'center', padding: 0 }]}>
                      <MapPin size={15} color="#166534" />
                    </View>
                    <Text numberOfLines={1} style={[styles.deliveringToTitle, { flex: 1, fontSize: 13 }]}>
                      {selectedAddress ? `${selectedAddress.label} · ${selectedAddress.area}, ${selectedAddress.city}` : 'Home · Adyar, Chennai'}
                    </Text>
                  </View>
                  <Pressable
                    style={[styles.btnChangeLocation, { marginTop: 0, paddingVertical: 5, paddingHorizontal: 10 }]}
                    onPress={() => setAddressManagerModal(true)}
                  >
                    <Text style={styles.btnChangeLocationText}>Change</Text>
                  </Pressable>
                </View>

                {/* Search Input */}
                <View style={styles.searchBar}>
                  <Search size={15} color="#66716B" />
                  <TextInput
                    style={[styles.searchInput, { paddingVertical: 0 }]}
                    placeholder="Search pharmacies…"
                    placeholderTextColor="#8F9A94"
                    value={pharmacySearchQuery}
                    onChangeText={setPharmacySearchQuery}
                  />
                </View>

                {/* Area Filter Pills */}
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7, paddingVertical: 1 }}>
                  {uniqueAreas.map((area) => {
                    const isActive = pharmacyAreaFilter === area;
                    return (
                      <Pressable
                        key={area}
                        style={[styles.areaFilterPill, { paddingVertical: 6, paddingHorizontal: 12 }, isActive && styles.areaFilterPillActive]}
                        onPress={() => setPharmacyAreaFilter(area)}
                      >
                        <Text style={[styles.areaFilterPillText, { fontSize: 12 }, isActive && styles.areaFilterPillTextActive]}>
                          {area === 'All' ? 'All Areas' : area}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                <Pressable
                  style={[styles.whiteCard, { borderColor: '#86EFAC', backgroundColor: '#F0FDF4' }]}
                  accessibilityRole="button"
                  onPress={() => { selectShop(''); setActiveNav('upload-rx'); }}
                >
                  <Text style={[styles.fieldLabel, { color: '#166534' }]}>Use Any Available Pharmacy</Text>
                  <Text style={styles.metaLineText}>First available pharmacy handles your Rx.</Text>
                </Pressable>
                {!filteredPharmacies.length && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingVertical: 6 }}>
                    <Text style={[styles.metaLineText, { flex: 1 }]}>
                      {pharmacyLoadFailed ? 'Could not refresh pharmacies right now.' : 'No matching pharmacies for this address.'}
                    </Text>
                    {pharmacyLoadFailed && token && token !== 'guest-demo-token' && deliveryPin ? (
                      <Pressable
                        onPress={() => {
                          setPharmacyLoadFailed(false);
                          api<Pharmacy[]>(`/pharmacies?postalCode=${encodeURIComponent(deliveryPin)}`, token)
                            .then((shops) => setEligibleShops(shops))
                            .catch(() => setPharmacyLoadFailed(true));
                        }}
                        style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#3FC026' }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '700', color: '#166534' }}>Retry</Text>
                      </Pressable>
                    ) : null}
                  </View>
                )}
                {/* Compact Partner Pharmacy Cards */}
                <View style={{ gap: 10 }}>
                  {filteredPharmacies.map((pharm) => {
                    const isExpress = selectedAddress && selectedAddress.area.toLowerCase() === pharm.area.toLowerCase();
                    const fullAddr = [pharm.addressLine1, pharm.area, pharm.city || 'Chennai', pharm.postalCode].filter(Boolean).join(', ');

                    return (
                      <View key={pharm.id} style={[styles.pharmacyCardModern, { padding: 13, gap: 8 }]}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                          <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: '#E8F5EE', borderWidth: 1, borderColor: '#D1FAE5', alignItems: 'center', justifyContent: 'center' }}>
                            <Image source={pharmacyShopIcon} style={{ width: 20, height: 20 }} resizeMode="contain" />
                          </View>
                          <View style={{ flex: 1 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                              <Text numberOfLines={1} style={[styles.pharmacyCardName, { fontSize: 15, flex: 1 }]}>{pharm.name}</Text>
                              <Text style={[styles.pharmacyDistanceText, { fontSize: 11.5 }]}>{pharm.distance || ''}</Text>
                            </View>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 }}>
                              <View style={[styles.verifiedLicenseBadge, { paddingVertical: 2, paddingHorizontal: 6 }]}>
                                <ShieldCheck size={11} color="#047857" />
                                <Text style={[styles.verifiedLicenseBadgeText, { fontSize: 10.5 }]}>Verified</Text>
                              </View>
                              <Text numberOfLines={2} style={{ fontSize: 11.5, color: '#66716B', flex: 1 }}>
                                {fullAddr}
                              </Text>
                            </View>
                          </View>
                        </View>

                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 7, borderTopWidth: 1, borderTopColor: '#F1F5F9' }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                            <Clock size={12} color="#66716B" />
                            <Text style={{ fontSize: 11.5, color: '#526059', fontWeight: '500' }}>
                              {pharm.operatingHours || '8:00 AM – 10:00 PM'}
                            </Text>
                          </View>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            <Image source={deliveryTruckExact} style={{ width: 16, height: 10 }} resizeMode="contain" />
                            <Text style={{ fontSize: 11.5, color: isExpress ? '#15803d' : '#526059', fontWeight: isExpress ? '700' : '600' }}>
                              {pharm.coverage || (token && deliveryPin ? `Serves PIN ${deliveryPin}` : 'Available')}
                            </Text>
                          </View>
                        </View>
                        {(!token || token === 'guest-demo-token' || eligibleShops.some(shop => shop.id === pharm.id)) && (
                          <Pressable
                            accessibilityRole="button"
                            onPress={() => { selectShop(pharm.id); setActiveNav('upload-rx'); }}
                            style={{
                              backgroundColor: '#3FC026',
                              borderRadius: 10,
                              minHeight: 42,
                              alignItems: 'center',
                              justifyContent: 'center',
                              paddingVertical: 10,
                              paddingHorizontal: 14,
                            }}
                          >
                            <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 14 }}>Choose Pharmacy</Text>
                          </Pressable>
                        )}
                      </View>
                    );
                  })}
                </View>
              </View>
            </View>
          )}



          {/* =========================================================================
            VIEW 4: UPLOAD PRESCRIPTION (Compact & Streamlined)
            ========================================================================= */}
          {activeNav === 'upload-rx' && (
            <View>
              <ScreenGradientHeader
                title="Upload Prescription"
                subtitle=""
                horizontalPad={horizontalPad}
                compact={isCompactScreen}
                maxContentWidth={maxContentWidth}
              />
              <View
                style={[
                  styles.screenBodyContainer,
                  { paddingHorizontal: horizontalPad, gap: 11 },
                  maxContentWidth ? { maxWidth: maxContentWidth } : null,
                ]}
              >

                {/* Selected Pharmacy Top Header Card */}
                <View style={[styles.whiteCard, { paddingVertical: 11, paddingHorizontal: 13, backgroundColor: '#F0FDF4', borderColor: '#86EFAC' }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={[styles.pharmacyIconBoxSelected, { width: 34, height: 34, backgroundColor: '#DCFCE7', alignItems: 'center', justifyContent: 'center', padding: 0 }]}>
                      <Building2 size={17} color="#166534" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={[styles.addressLineName, { color: '#14532D' }]}>
                        {selectedShopObj ? selectedShopObj.name : 'Any Available Partner Pharmacy'}
                      </Text>
                      <Text numberOfLines={1} style={[styles.metaLineText, { color: '#166534' }]}>
                        {selectedShopObj
                          ? `${selectedShopObj.area} · ${selectedShopObj.operatingHours || '8:00 AM – 10:00 PM'}`
                          : `First eligible pharmacy for ${deliveryPin ? `PIN ${deliveryPin}` : 'your address'}`}
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setActiveNav('pharmacies')}
                      style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#3FC026' }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: '#166534' }}>Change Pharmacy</Text>
                    </Pressable>
                  </View>
                </View>

                {/* Compact Delivery Address Strip */}
                <View style={[styles.whiteCard, { paddingVertical: 11, paddingHorizontal: 13 }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={[styles.pharmacyIconBoxSelected, { width: 34, height: 34, backgroundColor: '#EBF5EE', alignItems: 'center', justifyContent: 'center', padding: 0 }]}>
                      <MapPin size={17} color="#146C43" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={styles.addressLineName}>
                        {(selectedAddress || savedAddresses[0] || DEFAULT_ADDRESSES[0])?.label || 'Home'} · {(selectedAddress || savedAddresses[0] || DEFAULT_ADDRESSES[0])?.receiverName || name || 'User'}
                      </Text>
                      <Text numberOfLines={1} style={styles.metaLineText}>
                        {(selectedAddress || savedAddresses[0] || DEFAULT_ADDRESSES[0])?.line1}, {(selectedAddress || savedAddresses[0] || DEFAULT_ADDRESSES[0])?.area}, {(selectedAddress || savedAddresses[0] || DEFAULT_ADDRESSES[0])?.city}
                      </Text>
                    </View>
                    <Pressable onPress={() => setAddressManagerModal(true)}>
                      <Text style={styles.linkText}>Change</Text>
                    </Pressable>
                  </View>
                </View>

                {/* Compact Upload Dropzone (Camera, Gallery & PDF) */}
                <View style={[styles.prescriptionDropzone, { paddingVertical: 16, paddingHorizontal: 14, gap: 10 }]}>
                  <FileUp size={28} color="#146C43" />
                  <Text style={[styles.dropzoneTitle, { fontSize: 14.5 }]}>Upload Prescription</Text>
                  <Text style={styles.dropzoneSubtitle}>Photo, gallery, or PDF (max 10 MB)</Text>
                  <View style={{ flexDirection: 'row', gap: 8, width: '100%', alignItems: 'center' }}>
                    <Pressable
                      accessibilityRole="button"
                      style={[
                        styles.btnSelectFileFileUp,
                        {
                          flex: 1,
                          minHeight: 42,
                          marginTop: 0,
                          justifyContent: 'center',
                          borderRadius: 11,
                          paddingVertical: 10,
                          paddingHorizontal: 8,
                        },
                      ]}
                      onPress={handlePrescriptionCamera}
                    >
                      <Camera size={14} color="#FFFFFF" />
                      <Text numberOfLines={1} style={styles.btnSelectFileFileUpText}>Camera</Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      style={{
                        flex: 1,
                        minHeight: 42,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        borderRadius: 11,
                        borderWidth: 1.5,
                        borderColor: '#3FC026',
                        backgroundColor: '#FFFFFF',
                        paddingVertical: 10,
                        paddingHorizontal: 8,
                      }}
                      onPress={handlePrescriptionGallery}
                    >
                      <Eye size={14} color="#166534" />
                      <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: '700', color: '#166534' }}>Gallery</Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      style={{
                        flex: 1,
                        minHeight: 42,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        borderRadius: 11,
                        borderWidth: 1.5,
                        borderColor: '#3FC026',
                        backgroundColor: '#F0FDF4',
                        paddingVertical: 10,
                        paddingHorizontal: 8,
                      }}
                      onPress={handlePrescriptionPick}
                    >
                      <FileText size={14} color="#166534" />
                      <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: '700', color: '#166534' }}>PDF</Text>
                    </Pressable>
                  </View>
                </View>

                {prescriptionError ? (
                  <View style={styles.errorNotice}>
                    <Text style={styles.errorNoticeText}>{prescriptionError}</Text>
                  </View>
                ) : null}

                {/* Attachment Preview Card */}
                {prescriptionFile && (
                  <View style={styles.attachmentPreviewCard}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                      <View style={styles.attachmentIconBox}>
                        <FileText size={20} color="#146C43" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.attachmentFileName} numberOfLines={1}>{prescriptionFile.name}</Text>
                        <Text style={styles.attachmentFileSize}>
                          {((prescriptionFile.size || 0) / 1024).toFixed(1)} KB · Ready for review
                        </Text>
                      </View>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <Pressable onPress={() => setPrescriptionPreviewModal(true)}>
                        <Text style={{ color: '#000000', fontWeight: '800', fontSize: 12.5 }}>Preview</Text>
                      </Pressable>
                      <Pressable onPress={handlePrescriptionPick}>
                        <Text style={{ color: '#000000', fontWeight: '800', fontSize: 12.5 }}>Replace</Text>
                      </Pressable>
                      <Pressable onPress={removePrescription}>
                        <Text style={styles.removeFileLink}>Remove</Text>
                      </Pressable>
                    </View>
                  </View>
                )}

                {/* Medicine Preferences & Notes Card */}
                <View style={[styles.whiteCard, { paddingVertical: 12, paddingHorizontal: 14, gap: 10 }]}>
                  <View style={{ gap: 4 }}>
                    {routingFields}
                  </View>

                  <View style={{ gap: 4 }}>
                    <Text style={styles.fieldLabel}>Notes (Optional)</Text>
                    <TextInput
                      style={[styles.textInputArea, { minHeight: 56 }]}
                      multiline
                      numberOfLines={2}
                      placeholder="Any notes for the pharmacy..."
                      placeholderTextColor="#8F9A94"
                      value={prescriptionNotes}
                      onChangeText={setPrescriptionNotes}
                    />
                  </View>
                </View>

                <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                  <Pressable style={[styles.btnSecondary, { flex: 1 }]} onPress={() => setActiveNav('pharmacies')}>
                    <Text numberOfLines={1} style={styles.btnSecondaryText}>Back</Text>
                  </Pressable>
                  <Pressable
                    style={[
                      styles.btnPrimarySolid,
                      { flex: 2 },
                      (!prescriptionFile || busy) && { opacity: 0.5 },
                    ]}
                    disabled={!prescriptionFile || busy}
                    onPress={() => {
                      void submitMedicineRequest();
                    }}
                  >
                    {busy ? (
                      <ActivityIndicator color="#FFFFFF" size="small" />
                    ) : (
                      <Text numberOfLines={1} style={styles.btnPrimarySolidText}>Submit Request</Text>
                    )}
                  </Pressable>
                </View>
              </View>
            </View>
          )}

          {/* =========================================================================
            VIEW 5: REVIEW MEDICINE REQUEST
            ========================================================================= */}
          {activeNav === 'request-review' && (
            <View>
              <ScreenGradientHeader
                title="Review Medicine Request"
                subtitle=""
                horizontalPad={horizontalPad}
                compact={isCompactScreen}
                maxContentWidth={maxContentWidth}
              />
              <View
                style={[
                  styles.screenBodyContainer,
                  { paddingHorizontal: horizontalPad },
                  maxContentWidth ? { maxWidth: maxContentWidth } : null,
                ]}
              >

                <View style={styles.whiteCard}>
                  {reviewRoutingFields}
                </View>

                {/* Delivery Destination Card */}
                <View style={styles.whiteCard}>
                  <View style={styles.cardHeaderRow}>
                    <Text style={styles.reviewSectionTag}>DELIVERY DESTINATION</Text>
                    <Pressable onPress={() => setAddressManagerModal(true)}>
                      <Text style={styles.linkText}>Change Address</Text>
                    </Pressable>
                  </View>
                  <Text style={styles.addressLineName}>{(selectedAddress || savedAddresses[0] || DEFAULT_ADDRESSES[0])?.label || 'Home'} · {(selectedAddress || savedAddresses[0] || DEFAULT_ADDRESSES[0])?.receiverName || name || 'User'}</Text>
                  <Text style={styles.metaLineText}>
                    {selectedAddress?.line1}, {selectedAddress?.area}, {selectedAddress?.city} {selectedAddress?.postalCode}
                  </Text>
                  <Text style={styles.metaLineText}>Phone: {(selectedAddress || savedAddresses[0] || DEFAULT_ADDRESSES[0])?.receiverPhone || phone || '9876543210'}</Text>
                </View>

                {/* Requested Medications List - Requirement 5 Prescribed vs Requested */}
                <View style={styles.whiteCard}>
                  <View style={styles.cardHeaderRow}>
                    <Text style={styles.cardHeaderTitle}>Requested Medications & Quantities</Text>
                  </View>

                  {medicineCart.length > 0 ? (
                    <View style={{ gap: 12 }}>
                      {medicineCart.map((item) => {
                        const prescribed = item.prescribedQuantity ?? item.quantity;
                        const isPartial = item.quantity < prescribed;

                        return (
                          <View key={item.medicine.id} style={[styles.requestReviewItemRow, { flexDirection: 'column', alignItems: 'stretch' }]}>
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                              <View style={{ flex: 1 }}>
                                <Text style={styles.requestReviewItemName}>{item.medicine.name} ({item.medicine.strength})</Text>
                                <Text style={styles.requestReviewItemSub}>{item.medicine.dosageForm} · {item.medicine.packSize || 'Pack'}</Text>
                              </View>
                              <Pressable onPress={() => updateCartQuantity(item.medicine, -item.quantity)}>
                                <X size={16} color="#C53030" />
                              </Pressable>
                            </View>

                            {/* Prescribed vs Requested Steppers */}
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, paddingVertical: 6, paddingHorizontal: 10, backgroundColor: '#F9FAFB', borderRadius: 8 }}>
                              <View>
                                <Text style={{ fontSize: 11, color: '#6B7280' }}>Prescribed Qty:</Text>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                                  <Pressable
                                    style={{ width: 22, height: 22, borderRadius: 4, backgroundColor: '#E5E7EB', alignItems: 'center', justifyContent: 'center' }}
                                    onPress={() => updateCartPrescribedQuantity(item.medicine.id, -1)}
                                  >
                                    <Text style={{ fontSize: 12, fontWeight: '700' }}>–</Text>
                                  </Pressable>
                                  <Text style={{ fontSize: 13, fontWeight: '800', color: '#1F2937' }}>{prescribed}</Text>
                                  <Pressable
                                    style={{ width: 22, height: 22, borderRadius: 4, backgroundColor: '#E5E7EB', alignItems: 'center', justifyContent: 'center' }}
                                    onPress={() => updateCartPrescribedQuantity(item.medicine.id, 1)}
                                  >
                                    <Text style={{ fontSize: 12, fontWeight: '700' }}>+</Text>
                                  </Pressable>
                                </View>
                              </View>

                              <View>
                                <Text style={{ fontSize: 11, color: '#6B7280', textAlign: 'right' }}>Requested Qty:</Text>
                                <View style={[styles.qtyStepper, { marginTop: 2 }]}>
                                  <Pressable style={styles.qtyStepperBtn} onPress={() => updateCartQuantity(item.medicine, -1)}>
                                    <Text style={styles.qtyStepperBtnText}>–</Text>
                                  </Pressable>
                                  <Text style={styles.qtyStepperCount}>{item.quantity}</Text>
                                  <Pressable style={styles.qtyStepperBtn} onPress={() => updateCartQuantity(item.medicine, 1)}>
                                    <Text style={styles.qtyStepperBtnText}>+</Text>
                                  </Pressable>
                                </View>
                              </View>
                            </View>

                            {isPartial && (
                              <View style={{ marginTop: 6, padding: 6, backgroundColor: '#EFF6FF', borderRadius: 6, borderWidth: 1, borderColor: '#BFDBFE' }}>
                                <Text style={{ fontSize: 11, color: '#1D4ED8', fontWeight: '600' }}>
                                  Requesting {item.quantity} of {prescribed} (for pharmacy review).
                                </Text>
                              </View>
                            )}
                          </View>
                        );
                      })}
                    </View>
                  ) : (
                    <Text style={styles.emptyCartNotice}>
                      Prescription only. Pharmacy will list items from your slip.
                    </Text>
                  )}
                </View>

                {/* Attached Prescription Card or Upload Prescription Prompt */}
                {prescriptionFile ? (
                  <View style={styles.whiteCard}>
                    <View style={styles.cardHeaderRow}>
                      <Text style={styles.reviewSectionTag}>ATTACHED PRESCRIPTION</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                        <Pressable onPress={handlePrescriptionPick}>
                          <Text style={styles.linkText}>Replace</Text>
                        </Pressable>
                        <Pressable onPress={removePrescription}>
                          <Text style={styles.removeFileLink}>Remove</Text>
                        </Pressable>
                      </View>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <View style={styles.attachmentIconBox}>
                        <FileText size={22} color="#146C43" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.attachmentFileName} numberOfLines={1}>{prescriptionFile.name}</Text>
                        <Text style={styles.attachmentFileSize}>
                          {((prescriptionFile.size || 0) / 1024).toFixed(1)} KB · Attached
                        </Text>
                      </View>
                      <Pressable
                        style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6, backgroundColor: '#EBF5EE', borderWidth: 1, borderColor: '#A3D9B8' }}
                        onPress={() => setPrescriptionPreviewModal(true)}
                      >
                        <Text style={{ color: '#146C43', fontWeight: '800', fontSize: 12 }}>Preview</Text>
                      </Pressable>
                    </View>
                    <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 8 }}>
                      <Pressable onPress={() => setActiveNav('upload-rx')}>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: '#146C43' }}>Edit Prescription →</Text>
                      </Pressable>
                    </View>
                  </View>
                ) : (
                  <View style={styles.dashedRxPromptCard}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <View style={styles.rxPromptIconBox}>
                        <FileUp size={22} color="#166534" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rxPromptTitle}>Have a prescription?</Text>
                        <Text style={styles.rxPromptSub}>
                          Attach your doctor&apos;s slip for review.
                        </Text>
                      </View>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                      <Pressable
                        style={styles.btnSelectRxOutline}
                        onPress={handlePrescriptionPick}
                      >
                        <FileUp size={14} color="#146C43" />
                        <Text style={styles.btnSelectRxOutlineText}>Select PDF / Image</Text>
                      </Pressable>
                      <Pressable
                        style={styles.btnSelectRxFull}
                        onPress={() => setActiveNav('pharmacies')}
                      >
                        <Text style={styles.btnSelectRxFullText}>Choose Pharmacy →</Text>
                      </Pressable>
                    </View>
                  </View>
                )}

                {/* Submission Explanatory Notice */}
                <View style={styles.submissionNoticeBox}>
                  <Text style={styles.submissionNoticeText}>
                    Pay only after you approve the pharmacy quote.
                  </Text>
                </View>

                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Pressable style={[styles.btnSecondary, { flex: 1 }]} onPress={() => setActiveNav('dashboard')}>
                    <Text numberOfLines={1} style={styles.btnSecondaryText}>Back</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.btnPrimarySolid, { flex: 2 }]}
                    disabled={busy || (!medicineCart.length && !prescriptionFile)}
                    onPress={submitMedicineRequest}
                  >
                    {busy ? (
                      <ActivityIndicator color="#FFFFFF" size="small" />
                    ) : (
                      <>
                        <Text numberOfLines={1} style={styles.btnPrimarySolidText}>Submit Request</Text>
                        <ArrowRight size={14} color="#FFFFFF" />
                      </>
                    )}
                  </Pressable>
                </View>
              </View>
            </View>
          )}

          {/* =========================================================================
            VIEW 6: MY MEDICINE REQUESTS (EXACT MATCH TO IMAGES 2 & 4 REFERENCE)
            ========================================================================= */}
          {activeNav === 'requests' && (
            <View>
              <ScreenGradientHeader
                title="My Medicine Requests"
                subtitle=""
                horizontalPad={horizontalPad}
                compact={isCompactScreen}
                maxContentWidth={maxContentWidth}
                rightSlot={
                  <Pressable
                    style={styles.headerActionWhiteBtn}
                    onPress={() => setActiveNav('pharmacies')}
                  >
                    <Text style={styles.headerActionWhiteBtnText}>+ New Request</Text>
                  </Pressable>
                }
              />
              <View
                style={[
                  styles.screenBodyContainer,
                  { paddingHorizontal: horizontalPad },
                  maxContentWidth ? { maxWidth: maxContentWidth } : null,
                ]}
              >

                {/* Filter Tabs */}
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
                  {[
                    { key: 'ALL' as const, label: 'All' },
                    { key: 'ESTIMATED' as const, label: `Quotes (${quotationReadyCount})` },
                    { key: 'ACTION' as const, label: `Action (${pendingActionCount})` },
                    { key: 'REVIEWING' as const, label: 'Pending' },
                  ].map((flt) => {
                    const isActive = requestFilter === flt.key;
                    return (
                      <Pressable
                        key={flt.key}
                        style={[styles.areaFilterPill, isActive && styles.areaFilterPillActive]}
                        onPress={() => setRequestFilter(flt.key)}
                      >
                        <Text style={[styles.areaFilterPillText, isActive && styles.areaFilterPillTextActive]}>
                          {flt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                {/* Requests List */}
                <View style={{ gap: 14 }}>
                  {orders
                    .filter((o) => {
                      if (requestFilter === 'ACTION') return isQuotationReady(o) || needsCustomerPayment(o) || o.clarificationRequired;
                      if (requestFilter === 'REVIEWING') return ['NEW', 'PRESCRIPTION_SUBMITTED', 'ADMIN_REVIEW', 'REVIEWING', 'ASSIGNED', 'PHARMACY_ASSIGNED', 'AWAITING_PHARMACY_QUOTATION', 'QUOTATION_RECEIVED', 'NEEDS_DETAILS'].includes(o.status);
                      if (requestFilter === 'ESTIMATED') return isQuotationReady(o);
                      if (requestFilter === 'COMPLETED') return ['APPROVED', 'CONFIRMED', 'PREPARING', 'READY', 'READY_FOR_PICKUP', 'IN_DELIVERY', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(o.status);
                      if (requestFilter === 'CANCELLED') return ['CANCELLED', 'CUSTOMER_REJECTED', 'ADMIN_REJECTED', 'UNAVAILABLE', 'PHARMACY_UNAVAILABLE'].includes(o.status);
                      return true;
                    })
                    .map((reqOrd) => {
                      const isEstimated = isQuotationReady(reqOrd);
                      const needsPay = needsCustomerPayment(reqOrd);
                      const payableAmt = getOrderPayableTotal(reqOrd);

                      return (
                        <View
                          key={reqOrd.id}
                          style={[styles.requestCardModern, isEstimated && styles.requestCardModernEstimated]}
                        >
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                            <Text style={styles.requestCardPublicId}>{reqOrd.publicId}</Text>
                            {(() => {
                              const statusInfo = formatRequiredStatus(
                                reqOrd.status,
                                reqOrd.prescriptionVerificationStatus,
                                reqOrd.paymentStatus
                              );
                              const toneColors: Record<string, { bg: string; text: string }> = {
                                rose: { bg: '#FEE2E2', text: '#991B1B' },
                                amber: { bg: '#FEF3C7', text: '#92400E' },
                                emerald: { bg: '#DCFCE7', text: '#166534' },
                                blue: { bg: '#DBEAFE', text: '#1E40AF' },
                                purple: { bg: '#F3E8FF', text: '#6B21A8' },
                                gray: { bg: '#F3F4F6', text: '#4B5563' },
                              };
                              const colors = toneColors[statusInfo.tone] || toneColors.gray;
                              return (
                                <View style={[styles.statusBadgeCapsule, { backgroundColor: colors.bg }]}>
                                  <Text style={[styles.statusBadgeCapsuleText, { color: colors.text }]}>
                                    {(routingStatus(reqOrd) || statusInfo.label).toUpperCase()}
                                  </Text>
                                </View>
                              );
                            })()}
                          </View>
                          <Text style={styles.requestCardSub}>
                            {!reqOrd.pharmacyRouting && reqOrd.pharmacyAssignments?.[0]?.pharmacy?.name && <Text>{reqOrd.pharmacyAssignments[0].pharmacy.name} · </Text>}
                            Submitted {formatSubmittedDate(reqOrd.createdAt)}
                          </Text>
                          <RouteSummary order={reqOrd} />

                          {/* Rejection Banner - Requirement 2 */}
                          {(reqOrd.prescriptionVerificationStatus === 'REJECTED' || reqOrd.status === 'REJECTED') && (
                            <View style={[styles.clarificationAlertBox, { backgroundColor: '#FEF2F2', borderColor: '#FCA5A5', marginTop: 8 }]}>
                              <AlertTriangle size={16} color="#DC2626" />
                              <View style={{ flex: 1 }}>
                                <Text style={[styles.clarificationAlertText, { color: '#B91C1C', fontWeight: '800' }]}>
                                  {routingStatus(reqOrd) === 'Out of stock' ? 'Medicines unavailable' : 'Request declined'}
                                </Text>
                                <Text style={{ fontSize: 12, color: '#7F1D1D', marginTop: 2 }}>
                                  {routingStatus(reqOrd) === 'Out of stock'
                                    ? reqOrd.pharmacyRouting === 'ONLY' ? 'Selected pharmacy is out of stock.' : 'No nearby pharmacy had stock.'
                                    : reqOrd.rejectionReason || 'Check your notifications for details.'}
                                </Text>
                              </View>
                            </View>
                          )}

                          {/* Verification Required Banner */}
                          {!routingStatus(reqOrd) && (reqOrd.prescriptionVerificationStatus === 'VERIFICATION_REQUIRED' || reqOrd.status === 'NEEDS_DETAILS') && (
                            <View style={[styles.clarificationAlertBox, { backgroundColor: '#FEF3C7', borderColor: '#FCD34D', marginTop: 8 }]}>
                              <AlertTriangle size={16} color="#D97706" />
                              <View style={{ flex: 1 }}>
                                <Text style={[styles.clarificationAlertText, { color: '#92400E', fontWeight: '800' }]}>
                                  Verification Pending
                                </Text>
                                <Text style={{ fontSize: 12, color: '#78350F', marginTop: 2 }}>
                                  Pharmacist is checking your slip.
                                </Text>
                              </View>
                            </View>
                          )}

                          {/* Clarification Callout if needed */}
                          {reqOrd.clarificationRequired && (
                            <View style={styles.clarificationAlertBox}>
                              <AlertTriangle size={15} color="#991b1b" />
                              <Text style={styles.clarificationAlertText}>
                                <Text style={{ fontWeight: '800' }}>Pharmacist Notice:</Text> {reqOrd.clarificationReason}
                              </Text>
                            </View>
                          )}

                          {/* Item list box (Prescribed vs Requested) */}
                          <View style={styles.requestItemsBox}>
                            {reqOrd.items?.map((it, idx) => (
                              <View key={idx} style={styles.requestItemLine}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                                  <Pill size={15} color="#059669" />
                                  <Text style={styles.requestItemLineDesc}>{it.description}</Text>
                                </View>
                                <Text style={styles.requestItemLineQty}>
                                  Qty: {it.quantity}{it.prescribedQuantity && it.prescribedQuantity !== it.quantity ? ` (Prescribed: ${it.prescribedQuantity})` : ''}
                                </Text>
                              </View>
                            ))}
                          </View>

                          {isEstimated && (
                            <View style={{ marginBottom: 8, gap: 8 }}>
                              {payableAmt > 0 && (
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#ECFDF5', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: '#A7F3D0' }}>
                                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#065F46' }}>Estimated Payable</Text>
                                  <Text style={{ fontSize: 15, fontWeight: '900', color: '#047857' }}>₹{payableAmt.toFixed(2)}</Text>
                                </View>
                              )}
                              <Pressable
                                style={styles.btnPrimarySolid}
                                onPress={() => {
                                  setActiveEstimateOrder(reqOrd);
                                  setActiveNav('estimate-review');
                                }}
                              >
                                <Text numberOfLines={1} style={styles.btnPrimarySolidText}>
                                  Review Quote{payableAmt > 0 ? ` · ₹${Math.round(payableAmt)}` : ''}
                                </Text>
                                <ArrowRight size={14} color="#FFFFFF" />
                              </Pressable>
                            </View>
                          )}

                          {!isEstimated && needsPay && (
                            <Pressable
                              style={[styles.btnPrimarySolid, { marginBottom: 8 }]}
                              onPress={() => {
                                setActiveCheckoutOrder(reqOrd);
                                setActiveNav('checkout');
                              }}
                            >
                              <Text numberOfLines={1} style={styles.btnPrimarySolidText}>
                                Pay Now{payableAmt > 0 ? ` · ₹${Math.round(payableAmt)}` : ''}
                              </Text>
                              <ArrowRight size={14} color="#FFFFFF" />
                            </Pressable>
                          )}

                          {!isEstimated && !needsPay && isOrderTrackable(reqOrd) && (
                            <Pressable
                              style={[styles.btnPrimarySolid, { marginBottom: 8 }]}
                              onPress={() => {
                                setActiveTrackingOrder(reqOrd);
                                setActiveNav('order-tracking');
                              }}
                            >
                              <Image source={deliveryTruckExact} style={{ width: 18, height: 12 }} resizeMode="contain" />
                              <Text numberOfLines={1} style={styles.btnPrimarySolidText}>
                                {reqOrd.status === 'DELIVERED' ? 'Order Status' : 'Track Delivery'}
                              </Text>
                              <ArrowRight size={14} color="#FFFFFF" />
                            </Pressable>
                          )}

                          {/* Action buttons */}
                          <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                            <Pressable
                              style={[styles.btnAskSupportOutline, { flex: 1, justifyContent: 'center' }]}
                              onPress={() => setActiveNav('support')}
                            >
                              <Text numberOfLines={1} style={styles.btnAskSupportOutlineText}>Ask Support</Text>
                            </Pressable>
                            {isOrderCancellable(reqOrd) ? (
                              <Pressable
                                style={[styles.btnCancelRequestOutline, { flex: 1, alignItems: 'center', justifyContent: 'center' }]}
                                onPress={() => handleCancelRequest(reqOrd.id)}
                              >
                                <Text numberOfLines={1} style={styles.btnCancelRequestOutlineText}>Cancel</Text>
                              </Pressable>
                            ) : isOrderTrackable(reqOrd) ? (
                              <Pressable
                                style={[styles.btnAskSupportOutline, { flex: 1, justifyContent: 'center' }]}
                                onPress={() => {
                                  setActiveReceiptOrder(reqOrd);
                                  setActiveNav('payments');
                                }}
                              >
                                <Text numberOfLines={1} style={styles.btnAskSupportOutlineText}>Receipt</Text>
                              </Pressable>
                            ) : null}
                          </View>
                        </View>
                      );
                    })}
                </View>
              </View>
            </View>
          )}

          {/* =========================================================================
            VIEW 7: PHARMACY ESTIMATE REVIEW
            ========================================================================= */}
          {activeNav === 'estimate-review' && activeEstimateOrder && (
            <View>
              <ScreenGradientHeader
                title="Review Estimate"
                subtitle={`Order ${activeEstimateOrder.publicId}`}
                horizontalPad={horizontalPad}
                compact={isCompactScreen}
                maxContentWidth={maxContentWidth}
                badgeSlot={
                  <View style={styles.amberBadge}>
                    <Text style={styles.amberBadgeText}>Awaiting Approval</Text>
                  </View>
                }
              />
              <View
                style={[
                  styles.screenBodyContainer,
                  { paddingHorizontal: horizontalPad, paddingBottom: 72 },
                  maxContentWidth ? { maxWidth: maxContentWidth } : null,
                ]}
              >

                {/* Compact pharmacy information */}
                <View style={styles.estimateMetaCardsContainer}>
                  <View style={[styles.estimateMetaCardItem, { flexBasis: '100%' }]}>
                    <Text style={styles.estimateMetaCardLabel}>Fulfilling Pharmacy</Text>
                    <Text style={styles.estimateMetaCardVal}>{activeEstimateOrder.pharmacyAssignments?.[0]?.pharmacy?.name || 'Partner Pharmacy'}</Text>
                    <Text style={styles.estimateMetaCardSub}>{activeEstimateOrder.pharmacyAssignments?.[0]?.pharmacy?.area || 'Verified pharmacy'}</Text>
                  </View>
                </View>

                {/* Pharmacist Dispensing Notes */}
                {activeEstimateOrder.estimates?.[0]?.note && (
                  <View style={styles.pharmacistAdviceBox}>
                    <MessageCircle size={18} color="#854d0e" />
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13, fontWeight: '800', color: '#854d0e' }}>Pharmacist note</Text>
                      <Text style={{ fontSize: 12.5, color: '#854d0e', marginTop: 2 }}>{activeEstimateOrder.estimates?.[0]?.note}</Text>
                    </View>
                  </View>
                )}

                {/* Itemized Medicine Breakdown */}
                <View style={styles.whiteCard}>
                  <Text style={{ fontSize: 15, fontWeight: '800', color: '#111827', marginBottom: 12 }}>
                    Medicines and alternatives
                  </Text>

                  <View style={{ gap: 10 }}>
                    {(activeEstimateOrder.estimates?.[0]?.items && activeEstimateOrder.estimates[0].items.length > 0
                      ? activeEstimateOrder.estimates[0].items
                      : (activeEstimateOrder.items || []).map((it, i) => ({
                        id: it.id || `ord-item-${i}`,
                        description: it.description,
                        quantity: it.quantity,
                        unitPrice: String(getOrderPayableTotal(activeEstimateOrder) / Math.max(1, it.quantity || 1)),
                        lineTotal: String(getOrderPayableTotal(activeEstimateOrder)),
                        supplyStatus: 'Available to Supply' as const,
                      }))
                    ).map((item: EstimateItem, idx: number) => {
                      const isAlternative = item.availability === 'ALTERNATIVE' || item.description.startsWith('Alternative: ') || item.isAlternative || item.supplyStatus === 'Alternative Proposed';
                      const isUnavailable = item.supplyStatus === 'Unavailable';
                      const unitNum = Number(item.unitPrice || 0);
                      const qtyNum = Number(item.quantity || 1);
                      const lineTotalNum = Number(item.lineTotal ?? unitNum * qtyNum);

                      return (
                        <View
                          key={item.id || idx}
                          style={[
                            styles.estimateItemCard,
                            isUnavailable && { backgroundColor: '#fef2f2', borderColor: '#fecaca' },
                            isAlternative && { backgroundColor: '#fffbeb', borderColor: '#fef08a' },
                          ]}
                        >
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                            <View style={{ flex: 1, minWidth: 0 }}>
                              <Text style={styles.estimateItemTitle}>{item.description.replace(/^Alternative: /, '')}</Text>
                              {isAlternative && (
                                <View style={styles.alternativeBadge}>
                                  <RotateCcw size={10} color="#92400e" />
                                  <Text style={styles.alternativeBadgeText}>Proposed Alternative</Text>
                                </View>
                              )}
                              {isUnavailable && (
                                <View style={styles.unavailableBadge}>
                                  <Text style={styles.unavailableBadgeText}>Out of Stock</Text>
                                </View>
                              )}
                              {item.genericDetail && (
                                <Text style={styles.estimateItemGeneric}>{item.genericDetail}</Text>
                              )}
                            </View>
                            <Text style={styles.estimateItemTotalAmount}>₹{Number.isFinite(lineTotalNum) ? lineTotalNum.toFixed(2) : '0.00'}</Text>
                          </View>

                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 6, paddingTop: 6, borderTopWidth: 1, borderTopColor: '#f1f5f9' }}>
                            <Text style={{ fontSize: 12, color: '#66716B' }}>
                              Qty: <Text style={{ fontWeight: '700' }}>{qtyNum}</Text> · Unit: ₹{Number.isFinite(unitNum) ? unitNum.toFixed(2) : '0.00'}
                            </Text>

                            {isUnavailable && <Text style={styles.metaLineText}>Excluded</Text>}
                          </View>
                        </View>
                      );
                    })}
                  </View>
                </View>

                {/* Final payable amount */}
                {(() => {
                  const finalPayable = getOrderPayableTotal(activeEstimateOrder);
                  return (
                    <View style={styles.whiteCard}>
                      <QuotationFees order={activeEstimateOrder} />
                      <Text style={{ fontSize: 14, fontWeight: '700', color: '#66716B', marginBottom: 4 }}>Final payable amount</Text>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <Text style={{ fontSize: 22, fontWeight: '900', color: '#146C43' }}>{'\u20b9'}{finalPayable.toFixed(2)}</Text>
                        <Text style={{ fontSize: 12, color: '#66716B', flexShrink: 1, textAlign: 'right' }}>Fees included</Text>
                      </View>
                    </View>
                  );
                })()}

                {/* Actions: Accept & Pay / Reject Quotation */}
                <View style={{ gap: 10 }}>
                  <Pressable
                    style={styles.btnPrimarySolid}
                    onPress={() => decideEstimate(activeEstimateOrder.id, (activeEstimateOrder.estimates?.[0]?.id || 'est-v1'), 'APPROVED')}
                  >
                    <Text numberOfLines={1} style={styles.btnPrimarySolidText}>
                      Accept &amp; Pay
                    </Text>
                    <ArrowRight size={14} color="#FFFFFF" />
                  </Pressable>

                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <Pressable
                      style={[styles.btnSecondary, { flex: 1 }]}
                      onPress={() => {
                        setSupportCategory('Estimate Clarification');
                        setSupportOrderId(activeEstimateOrder.id);
                        setSupportMessage(`Hello, regarding quotation for request ${activeEstimateOrder.publicId}: `);
                        setActiveNav('support');
                      }}
                    >
                      <Text numberOfLines={1} style={styles.btnSecondaryText}>Ask Pharmacist</Text>
                    </Pressable>
                    <Pressable
                      style={[styles.btnDangerOutline, { flex: 1 }]}
                      onPress={() => decideEstimate(activeEstimateOrder.id, (activeEstimateOrder.estimates?.[0]?.id || 'est-v1'), 'CANCELLED')}
                    >
                      <Text numberOfLines={1} style={styles.btnDangerOutlineText}>Reject</Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            </View>
          )}

          {/* =========================================================================
            VIEW 8: CHECKOUT & PAYMENT
            ========================================================================= */}
          {activeNav === 'checkout' && (() => {
            const orderToCheck = activeCheckoutOrder || activeEstimateOrder || orders[0];
            if (!orderToCheck) return null;
            const isRejectedOrder = orderToCheck?.prescriptionVerificationStatus === 'REJECTED' || orderToCheck?.status === 'REJECTED';
            const isVerificationRequiredOrder = orderToCheck?.prescriptionVerificationStatus === 'VERIFICATION_REQUIRED' || orderToCheck?.status === 'NEEDS_DETAILS';

            return (
              <View>
                <ScreenGradientHeader
                  title="Checkout & Payment"
                  subtitle=""
                  horizontalPad={horizontalPad}
                  compact={isCompactScreen}
                  maxContentWidth={maxContentWidth}
                />
                <View
                  style={[
                    styles.screenBodyContainer,
                    { paddingHorizontal: horizontalPad },
                    maxContentWidth ? { maxWidth: maxContentWidth } : null,
                  ]}
                >

                  {/* Rejection Payment Guard Banner */}
                  {isRejectedOrder && (
                    <View style={[styles.clarificationAlertBox, { backgroundColor: '#FEF2F2', borderColor: '#FCA5A5' }]}>
                      <AlertTriangle size={18} color="#DC2626" />
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 13, fontWeight: '800', color: '#B91C1C' }}>Payment Blocked — Prescription Rejected</Text>
                        <Text style={{ fontSize: 12, color: '#7F1D1D', marginTop: 2 }}>
                          Reason: {orderToCheck?.rejectionReason || 'Invalid or unclear prescription file.'}
                        </Text>
                      </View>
                    </View>
                  )}

                  {/* Verification Required Payment Guard Banner */}
                  {isVerificationRequiredOrder && (
                    <View style={[styles.clarificationAlertBox, { backgroundColor: '#FEF3C7', borderColor: '#FCD34D' }]}>
                      <AlertTriangle size={18} color="#D97706" />
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 13, fontWeight: '800', color: '#92400E' }}>Payment Blocked — Verification Required</Text>
                        <Text style={{ fontSize: 12, color: '#78350F', marginTop: 2 }}>
                          Pharmacist verification required before payment.
                        </Text>
                      </View>
                    </View>
                  )}

                  {/* Approved Items Summary */}
                  <View style={styles.whiteCard}>
                    <Text style={{ fontSize: 15, fontWeight: '800', color: '#111827', marginBottom: 10 }}>Order summary</Text>
                    <View style={styles.requestItemsBox}>
                      {(orderToCheck.estimates?.[0]?.items?.length
                        ? orderToCheck.estimates[0].items
                        : (orderToCheck.items || []).map((item) => ({ description: item.description, quantity: item.quantity, lineTotal: undefined })))
                        .map((item, index) => (
                          <View key={'id' in item ? item.id || index : index} style={styles.requestItemLine}>
                            <Text style={styles.requestItemLineDesc}>{item.description} {'\u00b7'} Qty: {item.quantity || 1}</Text>
                            {'lineTotal' in item && item.lineTotal != null ? (
                              <Text style={styles.requestItemLineQty}>{'\u20b9'}{Number(item.lineTotal).toFixed(2)}</Text>
                            ) : null}
                          </View>
                        ))}
                      <QuotationFees order={orderToCheck} />
                      <View style={[styles.requestItemLine, { borderTopWidth: 1, borderTopColor: '#D9E2DC', paddingTop: 8, marginTop: 4 }]}>
                        <Text style={{ fontSize: 14, fontWeight: '900', color: '#111827' }}>Final payable amount:</Text>
                        <Text style={{ fontSize: 17, fontWeight: '900', color: '#146C43' }}>{'\u20b9'}{getOrderPayableTotal(orderToCheck).toFixed(2)}</Text>
                      </View>
                    </View>
                  </View>

                  {/* Delivery Destination */}
                  <View style={styles.whiteCard}>
                    <Text style={styles.reviewSectionTag}>DELIVER TO</Text>
                    <Text style={styles.addressLineName}>{selectedAddress?.label} · {selectedAddress?.receiverName || name}</Text>
                    <Text style={styles.metaLineText}>{selectedAddress?.line1}, {selectedAddress?.area}, {selectedAddress?.city} {selectedAddress?.postalCode}</Text>
                    {selectedAddress?.receiverPhone || phone ? (
                      <Text style={styles.metaLineText}>Phone: {selectedAddress?.receiverPhone || phone}</Text>
                    ) : null}
                  </View>

                  {/* Payment Method Selection */}
                  <View style={styles.whiteCard}>
                    <Text style={{ fontSize: 15, fontWeight: '800', color: '#111827', marginBottom: 12 }}>Payment Method</Text>
                    <Pressable
                      style={[styles.paymentMethodCard, paymentMethod === 'COD' && styles.paymentMethodCardActive]}
                      onPress={() => setPaymentMethod('COD')}
                    >
                      <View style={styles.radioDot}>
                        {paymentMethod === 'COD' && <View style={styles.radioDotInner} />}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.paymentMethodTitle}>Cash on Delivery</Text>
                        <Text style={styles.paymentMethodSub}>Pay at doorstep.</Text>
                      </View>
                    </Pressable>

                    <Pressable
                      style={[styles.paymentMethodCard, paymentMethod === 'ONLINE' && styles.paymentMethodCardActive]}
                      onPress={() => setPaymentMethod('ONLINE')}
                    >
                      <View style={styles.radioDot}>
                        {paymentMethod === 'ONLINE' && <View style={styles.radioDotInner} />}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.paymentMethodTitle}>Online Payment</Text>
                        <Text style={styles.paymentMethodSub}>UPI or Card.</Text>
                      </View>
                    </Pressable>
                  </View>

                  {/* Delivery Notes */}
                  <View style={{ gap: 6 }}>
                    <Text style={styles.fieldLabel}>Notes (Optional)</Text>
                    <TextInput
                      style={styles.textInput}
                      placeholder="Any delivery note..."
                      placeholderTextColor="#8F9A94"
                      value={checkoutNotes}
                      onChangeText={setCheckoutNotes}
                    />
                  </View>

                  <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                    <Pressable style={[styles.btnSecondary, { flex: 1 }]} onPress={() => setActiveNav('requests')}>
                      <Text numberOfLines={1} style={styles.btnSecondaryText}>Cancel</Text>
                    </Pressable>
                    <Pressable
                      style={[
                        styles.btnPrimarySolid,
                        { flex: 2 },
                        (isRejectedOrder || isVerificationRequiredOrder) && { opacity: 0.5 },
                      ]}
                      disabled={isRejectedOrder || isVerificationRequiredOrder}
                      onPress={handleConfirmCheckout}
                    >
                      <Text numberOfLines={1} adjustsFontSizeToFit style={styles.btnPrimarySolidText}>
                        {(() => {
                          const total = getOrderPayableTotal(orderToCheck);
                          const amt = Number.isInteger(total) ? String(total) : total.toFixed(2);
                          return paymentMethod === 'ONLINE' ? `Pay \u20b9${amt}` : `Confirm COD · \u20b9${amt}`;
                        })()}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            );
          })()}

          {/* =========================================================================
            VIEW 9: LIVE DELIVERY TRACKING
            ========================================================================= */}
          {activeNav === 'order-tracking' && (() => {
            const resolvedActiveOrder = activeTrackingOrder
              ? sortedOrders.find((o) => o.id === activeTrackingOrder.id) || activeTrackingOrder
              : undefined;
            const trackedOrder: Order | undefined =
              resolvedActiveOrder ||
              targetTrackingOrder ||
              liveDeliveryOrder ||
              sortedOrders.find((o) => isOrderTrackable(o) || getOrderMilestoneProgress(o) === 7) ||
              sortedOrders[0];
            if (!trackedOrder) {
              return (
                <View style={{ padding: 32, alignItems: 'center', gap: 14 }}>
                  <Package size={48} color="#94A3B8" />
                  <Text style={{ fontSize: 17, fontWeight: '800', color: '#1E293B' }}>No Active Deliveries</Text>
                  <Text style={{ fontSize: 13, color: '#64748B', textAlign: 'center', maxWidth: 280 }}>
                    You do not have any deliveries currently in progress.
                  </Text>
                  <Pressable style={styles.heroPrimaryButton} onPress={() => setActiveNav('orders')}>
                    <Text style={styles.heroPrimaryButtonText}>View Order History</Text>
                  </Pressable>
                </View>
              );
            }
            return ((activeTrackingOrder: Order) => {
              const partner = activeTrackingOrder.deliveryAssignments?.[0]?.partner || { name: '', phone: '', vehicle: '' };
              const pharmacyName = activeTrackingOrder.pharmacyAssignments?.[0]?.pharmacy?.name || activeTrackingOrder.preferredPharmacy || 'Partner Pharmacy';
              const customerAddress = activeTrackingOrder.address
                ? `${activeTrackingOrder.address.line1}, ${activeTrackingOrder.address.area}, ${activeTrackingOrder.address.city}`
                : '12, Gandhi Street, Adyar, Chennai';
              const customerName = activeTrackingOrder.address?.receiverName || 'Priya Raman';

              const milestoneWeight = getOrderMilestoneProgress(activeTrackingOrder);
              const currentPhase = getDeliveryPhaseStep(activeTrackingOrder);
              const isDeliveredOrder = milestoneWeight === 7;
              const isOutForDeliveryOrder = milestoneWeight >= 5 && milestoneWeight < 7;

              const hasDeliveryCode = deliveryCodeOrderId === activeTrackingOrder.id && Boolean(deliveryCode);
              const deliveryOtp = hasDeliveryCode ? deliveryCode : '';

              return (
                <View>
                  <View style={styles.screenGradientHeaderWrap}>
                    <View
                      style={[
                        { paddingHorizontal: horizontalPad, width: '100%', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
                        maxContentWidth ? { maxWidth: maxContentWidth } : null,
                      ]}
                    >
                      <Text style={[styles.screenGradientHeading, isCompactScreen && { fontSize: 19.5 }]}>
                        Order {activeTrackingOrder.publicId}
                      </Text>
                      <View style={styles.headerStatusBadgeDark}>
                        <Text style={styles.headerStatusBadgeDarkText}>{activeTrackingOrder.status.replaceAll('_', ' ')}</Text>
                      </View>
                    </View>
                  </View>
                  <View
                    style={[
                      styles.screenBodyContainer,
                      { paddingHorizontal: horizontalPad, gap: 18 },
                      maxContentWidth ? { maxWidth: maxContentWidth } : null,
                    ]}
                  >

                    {/* Mobile Toast Notice */}
                    {mobileFeedbackNotice && (
                      <View
                        style={{
                          backgroundColor: '#104D35',
                          borderRadius: 12,
                          paddingHorizontal: 16,
                          paddingVertical: 12,
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                        }}
                      >
                        <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '700', flex: 1 }}>{mobileFeedbackNotice}</Text>
                        <Pressable onPress={() => setMobileFeedbackNotice(null)} style={{ padding: 4 }}>
                          <X size={14} color="#FFFFFF" />
                        </Pressable>
                      </View>
                    )}

                    {/* =========================================================================
                  1. SWIGGY / BLINKIT HERO LIVE STATUS BANNER
                  ========================================================================= */}
                    <View
                      style={{
                        backgroundColor: '#FFFFFF',
                        borderRadius: 20,
                        padding: 22,
                        gap: 16,
                        borderWidth: 1,
                        borderColor: '#E2E8F0',
                        shadowColor: '#000000',
                        shadowOffset: { width: 0, height: 4 },
                        shadowOpacity: 0.06,
                        shadowRadius: 10,
                        elevation: 3,
                      }}
                    >
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 6,
                            backgroundColor: '#F8FAFC',
                            paddingHorizontal: 12,
                            paddingVertical: 6,
                            borderRadius: 14,
                            borderWidth: 1,
                            borderColor: '#E2E8F0',
                          }}
                        >
                          <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: '#64748B' }} />
                          <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#0F172A', letterSpacing: 0.5 }}>
                            DELIVERY STATUS
                          </Text>
                        </View>
                        <View
                          style={{
                            backgroundColor: '#F8FAFC',
                            paddingHorizontal: 12,
                            paddingVertical: 6,
                            borderRadius: 10,
                            borderWidth: 1,
                            borderColor: '#E2E8F0',
                          }}
                        >
                          <Text style={{ fontSize: 12, color: '#0F172A', fontWeight: '700' }}>
                            #{activeTrackingOrder.publicId}
                          </Text>
                        </View>
                      </View>

                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 24, fontWeight: '900', color: '#0F172A', letterSpacing: -0.4 }}>
                            {isDeliveredOrder
                              ? 'Delivered'
                              : !partner.name
                                ? 'Finding a Delivery Partner'
                                : isOutForDeliveryOrder
                                  ? 'Order is on the way'
                                  : 'Order is being prepared'}
                          </Text>
                        </View>
                        <Image
                          source={cartoonDeliveryGuyImg}
                          style={{ width: 92, height: 92 }}
                          resizeMode="contain"
                        />
                      </View>

                      {/* 4-Step Blinkit / Swiggy Phase Line */}
                      <View style={{ marginTop: 10 }}>
                        <View style={{ height: 4, backgroundColor: '#E2E8F0', borderRadius: 2, position: 'relative' }}>
                          <View
                            style={{
                              position: 'absolute',
                              left: 0,
                              top: 0,
                              bottom: 0,
                              width:
                                currentPhase === 4
                                  ? '100%'
                                  : currentPhase === 3
                                    ? '70%'
                                    : currentPhase === 2
                                      ? '35%'
                                      : '10%',
                              backgroundColor: '#146C43',
                              borderRadius: 2,
                            }}
                          />
                        </View>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
                          {[
                            { num: 1, label: 'Placed', done: currentPhase >= 1, active: currentPhase === 1 },
                            { num: 2, label: 'Packed', done: currentPhase >= 2, active: currentPhase === 2 },
                            { num: 3, label: 'On Way', done: currentPhase >= 3, active: currentPhase === 3 },
                            { num: 4, label: 'Delivered', done: currentPhase >= 4, active: currentPhase === 4 },
                          ].map((st) => (
                            <View key={st.num} style={{ alignItems: 'center', gap: 4 }}>
                              <View
                                style={{
                                  width: 22,
                                  height: 22,
                                  borderRadius: 11,
                                  backgroundColor: st.done ? '#146C43' : st.active ? '#FFFFFF' : '#F8FAFC',
                                  borderWidth: st.active ? 2 : st.done ? 0 : 1.5,
                                  borderColor: st.active ? '#146C43' : '#CBD5E1',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                }}
                              >
                                {st.done ? (
                                  <Check size={12} color="#FFFFFF" />
                                ) : (
                                  <Text
                                    style={{
                                      fontSize: 10,
                                      color: st.active ? '#146C43' : '#94A3B8',
                                      fontWeight: '700',
                                    }}
                                  >
                                    {st.num}
                                  </Text>
                                )}
                              </View>
                              <Text
                                style={{
                                  fontSize: 11,
                                  fontWeight: st.active ? '800' : '600',
                                  color: st.active ? '#0F172A' : '#64748B',
                                }}
                              >
                                {st.label}
                              </Text>
                            </View>
                          ))}
                        </View>
                      </View>
                    </View>

                    <CustomerTrackingMap
                      order={activeTrackingOrder}
                      mapsConfigured={Platform.OS !== 'web' && Boolean(Platform.OS === 'android' ? Constants.expoConfig?.extra?.androidMapsApiKey : Constants.expoConfig?.extra?.iosMapsApiKey)}
                      onRequestRoute={(orderId) => api<TrackingRoute>(`/orders/${orderId}/tracking-route`, token)}
                    />
                    {/* =========================================================================
                  3. DELIVERY PARTNER PROFILE & ACTIONS (SWIGGY / BLINKIT STYLE)
                  ========================================================================= */}
                    <View style={styles.whiteCard}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 14, borderBottomWidth: 1, borderColor: '#E7EEEA' }}>
                        <View style={[styles.riderAvatar, { backgroundColor: '#ECFDF5', overflow: 'hidden' }]}>
                          <Image source={cartoonDeliveryGuyImg} style={{ width: 48, height: 48 }} resizeMode="contain" />
                        </View>
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <Text style={styles.riderNameTitle}>{partner.name || 'Assigning Delivery Partner'}</Text>
                            <View style={{ backgroundColor: '#E8F5EC', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8 }}>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                                <Text style={{ fontSize: 10.5, fontWeight: '800', color: '#146C43' }}>
                                  {partner.name ? 'Assigned' : 'Dispatching'}
                                </Text>
                              </View>
                            </View>
                          </View>
                          {partner.vehicle ? <Text style={styles.metaLineText}>Vehicle: {partner.vehicle}</Text> : null}
                          <Text style={[styles.metaLineText, { color: '#146C43', fontWeight: '700', marginTop: 2 }]}>
                            Status: {isOutForDeliveryOrder
                              ? 'On the way'
                              : isDeliveredOrder
                                ? 'Delivered'
                                : activeTrackingOrder.status.replaceAll('_', ' ').toLowerCase()}
                          </Text>
                        </View>
                      </View>

                      {/* Call Rider Button (only when phone is available) */}
                      {partner.phone ? (
                        <Pressable
                          style={{
                            backgroundColor: '#146C43',
                            borderRadius: 12,
                            paddingVertical: 11,
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 8,
                            marginTop: 12,
                          }}
                          onPress={() => Linking.openURL(`tel:${partner.phone}`)}
                        >
                          <Phone size={14} color="#FFFFFF" />
                          <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '800' }}>
                            Call Rider ({partner.phone})
                          </Text>
                        </Pressable>
                      ) : null}

                      {/* Quick Delivery Instructions */}
                      <View style={{ marginTop: 14 }}>
                        <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#111827', marginBottom: 8 }}>
                          {partner.name ? `Instructions for ${partner.name}` : 'Delivery Instructions'}
                        </Text>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                          {[
                            { id: 'doorstep', label: 'Leave at doorstep', Icon: House },
                            { id: 'no-bell', label: 'Do not ring bell', Icon: BellOff },
                            { id: 'guard', label: 'Leave with guard', Icon: ShieldCheck },
                            { id: 'call-gate', label: 'Call at gate', Icon: Phone },
                            { id: 'pet', label: 'Pet at home', Icon: PawPrint },
                          ].map((item) => {
                            const isSelected = mobileInstructions.includes(item.id);
                            const InstructionIcon = item.Icon;
                            return (
                              <Pressable
                                key={item.id}
                                style={{
                                  backgroundColor: isSelected ? '#E8F5EC' : '#F5F7F6',
                                  borderWidth: 1,
                                  borderColor: isSelected ? '#146C43' : '#D9E2DC',
                                  paddingHorizontal: 12,
                                  paddingVertical: 7,
                                  borderRadius: 16,
                                  flexDirection: 'row',
                                  alignItems: 'center',
                                  gap: 4,
                                }}
                                onPress={() => {
                                  if (isSelected) {
                                    setMobileInstructions(mobileInstructions.filter((id) => id !== item.id));
                                    setMobileFeedbackNotice(`Removed: "${item.label}".`);
                                  } else {
                                    setMobileInstructions([...mobileInstructions, item.id]);
                                    setMobileFeedbackNotice(`"${item.label}" instruction delivered to ${partner.name}!`);
                                  }
                                }}
                              >
                                <InstructionIcon size={13} color={isSelected ? '#146C43' : '#66716B'} />
                                <Text style={{ fontSize: 11.5, fontWeight: '700', color: isSelected ? '#146C43' : '#66716B' }}>
                                  {item.label}
                                </Text>
                                {isSelected && <Check size={11} color="#146C43" />}
                              </Pressable>
                            );
                          })}
                        </ScrollView>
                      </View>

                      {/* Tip Delivery Partner */}
                      <View style={{ marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderColor: '#E7EEEA', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <View>
                          <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#111827' }}>Tip Rider</Text>
                          <Text style={{ fontSize: 11, color: '#8F9A94' }}>{partner.name ? `100% goes to ${partner.name}` : '100% goes to rider'}</Text>
                        </View>
                        <View style={{ flexDirection: 'row', gap: 6 }}>
                          {[20, 30, 50, 100].map((amt) => {
                            const isSelected = mobileTrackingTip === amt;
                            return (
                              <Pressable
                                key={amt}
                                style={{
                                  backgroundColor: isSelected ? '#146C43' : '#FFFFFF',
                                  borderWidth: 1,
                                  borderColor: isSelected ? '#146C43' : '#D9E2DC',
                                  paddingHorizontal: 10,
                                  paddingVertical: 6,
                                  borderRadius: 8,
                                }}
                                onPress={() => {
                                  if (isSelected) {
                                    setMobileTrackingTip(null);
                                    setMobileFeedbackNotice('Tip removed.');
                                  } else {
                                    setMobileTrackingTip(amt);
                                    setMobileFeedbackNotice(`₹${amt} tip added for ${partner.name}!`);
                                  }
                                }}
                              >
                                <Text style={{ fontSize: 11.5, fontWeight: '800', color: isSelected ? '#FFFFFF' : '#111827' }}>
                                  ₹{amt}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>
                    </View>

                    {/* =========================================================================
                  4. DELIVERY HANDOFF VERIFICATION CARD
                  ========================================================================= */}
                    <View
                      style={{
                        backgroundColor: '#FFFFFF',
                        borderWidth: 1,
                        borderColor: '#D9E2DC',
                        borderRadius: 16,
                        padding: 16,
                        gap: 10,
                        shadowColor: '#000000',
                        shadowOffset: { width: 0, height: 1 },
                        shadowOpacity: 0.05,
                        shadowRadius: 3,
                        elevation: 1,
                      }}
                    >
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                        <Text style={{ fontSize: 15, fontWeight: '800', color: '#111827' }}>
                          Delivery Handoff Code
                        </Text>
                        <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#D1D5DB', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            <ShieldCheck size={13} color="#000000" />
                            <Text style={{ fontSize: 10.5, fontWeight: '800', color: '#000000' }}>Tamper Seal #MD-9982</Text>
                          </View>
                        </View>
                      </View>

                      <Text style={{ fontSize: 12.5, color: '#64748B', lineHeight: 18 }}>
                        Give this code to the rider on arrival.
                      </Text>

                      {hasDeliveryCode && deliveryCodeExpiry ? (
                        <Text style={{ fontSize: 11.5, color: '#8F9A94' }}>
                          Expires {new Date(deliveryCodeExpiry).toLocaleTimeString()}
                        </Text>
                      ) : null}

                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, flexWrap: 'wrap', gap: 12 }}>
                        <Text
                          style={{
                            fontSize: 26,
                            fontWeight: '800',
                            letterSpacing: 6,
                            color: '#146C43',
                            fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
                          }}
                        >
                          {deliveryOtp || '------'}
                        </Text>
                        <Pressable
                          style={{
                            backgroundColor: '#3FC026',
                            borderRadius: 11,
                            minHeight: 42,
                            paddingVertical: 10,
                            paddingHorizontal: 14,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                          onPress={() => void requestDeliveryCode(activeTrackingOrder.id)}
                        >
                          <Text numberOfLines={1} style={{ color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' }}>
                            {deliveryOtp ? 'Refresh Code' : 'Get Code'}
                          </Text>
                        </Pressable>
                      </View>
                    </View>

                    {/* =========================================================================
                  5. DETAILED 7-MILESTONE TIMELINE (PRESERVING ALL 7 MILESTONES)
                  ========================================================================= */}
                    <View style={styles.whiteCard}>
                      <Pressable
                        style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
                        onPress={() => setMobileTimelineExpanded(!mobileTimelineExpanded)}
                      >
                        <View>
                          <Text style={{ fontSize: 15, fontWeight: '800', color: '#111827' }}>
                            Order Progress
                          </Text>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <Text style={{ fontSize: 12, color: '#146C43', fontWeight: '700' }}>
                            {mobileTimelineExpanded ? 'Hide' : 'Show'}
                          </Text>
                          <ChevronDown size={14} color="#146C43" />
                        </View>
                      </Pressable>

                      {mobileTimelineExpanded && (
                        <View style={{ marginTop: 16 }}>
                          {[
                            { key: 'CONFIRMED', label: '1. Order Confirmed' },
                            { key: 'PREPARING', label: '2. Preparing' },
                            { key: 'READY', label: '3. Ready for Pickup' },
                            { key: 'ASSIGNED', label: '4. Rider Assigned' },
                            { key: 'PICKED_UP', label: '5. Picked Up' },
                            { key: 'IN_DELIVERY', label: '6. On the Way' },
                            { key: 'DELIVERED', label: '7. Delivered' },
                          ].map((step, idx) => {
                            const stepWeights: Record<string, number> = {
                              CONFIRMED: 1,
                              PREPARING: 2,
                              READY: 3,
                              ASSIGNED: 4,
                              PICKED_UP: 5,
                              IN_DELIVERY: 6,
                              DELIVERED: 7,
                            };
                            const currentWeight = milestoneWeight;
                            const thisWeight = stepWeights[step.key] || 1;
                            const isDone = currentWeight >= thisWeight;
                            const isCurrent = currentWeight === thisWeight;

                            return (
                              <View key={step.key} style={{ flexDirection: 'row', gap: 14, position: 'relative', paddingBottom: idx < 6 ? 20 : 0 }}>
                                {idx < 6 && (
                                  <View
                                    style={{
                                      position: 'absolute',
                                      left: 13,
                                      top: 26,
                                      bottom: 0,
                                      width: 2,
                                      backgroundColor: isDone && currentWeight > thisWeight ? '#146C43' : '#D9E2DC',
                                    }}
                                  />
                                )}
                                <View style={[styles.stepCircle, isDone && styles.stepCircleDone]}>
                                  {isDone ? <Check size={12} color="#FFFFFF" /> : <Text style={styles.stepNum}>{idx + 1}</Text>}
                                </View>
                                <View style={{ flex: 1, justifyContent: 'center' }}>
                                  <Text
                                    style={[
                                      styles.stepLabel,
                                      isCurrent && { color: '#146C43', fontWeight: '800' },
                                      isDone && { color: '#111827', fontWeight: '700' },
                                    ]}
                                  >
                                    {step.label}
                                  </Text>
                                </View>
                              </View>
                            );
                          })}
                        </View>
                      )}
                    </View>

                    {/* =========================================================================
                  6. ORDER PACKAGE DETAILS & DELIVERY DESTINATION
                  ========================================================================= */}
                    <View style={styles.whiteCard}>
                      <View style={{ gap: 10 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <House size={16} color="#146C43" />
                          <Text style={{ fontSize: 13, fontWeight: '800', color: '#111827' }}>Delivering To:</Text>
                        </View>
                        <Text style={{ fontSize: 13.5, fontWeight: '700', color: '#111827' }}>{customerName}</Text>
                        <Text style={{ fontSize: 12, color: '#66716B', lineHeight: 16 }}>{customerAddress}</Text>

                        <View style={{ height: 1, backgroundColor: '#E7EEEA', marginVertical: 4 }} />

                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <Image source={pharmacyShopIcon} style={{ width: 18, height: 18 }} resizeMode="contain" />
                            <Text style={{ fontSize: 12.5, color: '#66716B' }}>
                              Pharmacy: <Text style={{ fontWeight: '700', color: '#111827' }}>{pharmacyName}</Text>
                            </Text>
                          </View>
                          <View style={{ alignItems: 'flex-end', flexShrink: 1 }}>
                            <Text style={{ fontSize: 12, fontWeight: '800', color: '#146C43', textAlign: 'right' }}>
                              {activeTrackingOrder.paymentMethod === 'COD' ? 'Cash on Delivery' : 'Online Payment'} {'\u00b7'} {'\u20b9'}{getOrderPayableTotal(activeTrackingOrder).toFixed(2)}
                            </Text>
                            <Text style={{ fontSize: 11, fontWeight: '700', color: activeTrackingOrder.paymentStatus === 'COD_PENDING' ? '#A16207' : '#66716B' }}>
                              {activeTrackingOrder.paymentStatus === 'COD_PENDING' ? 'Payment Pending' : activeTrackingOrder.paymentStatus === 'PAID' ? 'Paid' : activeTrackingOrder.paymentStatus || 'Payment Pending'}
                            </Text>
                          </View>
                        </View>
                      </View>
                    </View>

                    {/* =========================================================================
                  7. ACTION BUTTONS (PRESERVING ALL FEATURES EXACTLY)
                  ========================================================================= */}
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <Pressable style={[styles.btnSecondary, { flex: 1 }]} onPress={() => setActiveNav('orders')}>
                        <Text numberOfLines={1} style={styles.btnSecondaryText}>Orders</Text>
                      </Pressable>
                      <Pressable
                        style={[styles.btnSecondary, { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }]}
                        onPress={() => setActiveReceiptOrder(activeTrackingOrder)}
                      >
                        <Receipt size={14} color="#111827" />
                        <Text numberOfLines={1} style={styles.btnSecondaryText}>Receipt</Text>
                      </Pressable>
                      <Pressable
                        style={[styles.btnPrimarySolid, { flex: 1.15, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }]}
                        onPress={() => handleReorder(activeTrackingOrder)}
                      >
                        <RotateCcw size={14} color="#FFFFFF" />
                        <Text numberOfLines={1} style={styles.btnPrimarySolidText}>Reorder</Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              );
            })(trackedOrder);
          })()}

          {/* =========================================================================
            VIEW 10: ORDER HISTORY (EXACT MATCH TO IMAGE 3 REFERENCE)
            ========================================================================= */}
          {activeNav === 'orders' && (
            <View>
              <ScreenGradientHeader
                title="Order History"
                subtitle=""
                horizontalPad={horizontalPad}
                compact={isCompactScreen}
                maxContentWidth={maxContentWidth}
              />
              <View
                style={[
                  styles.screenBodyContainer,
                  { paddingHorizontal: horizontalPad },
                  maxContentWidth ? { maxWidth: maxContentWidth } : null,
                ]}
              >

                {/* Filter Tabs (Exact match to Image 3: All Orders, Active, Delivered, Cancelled) */}
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
                  {['ALL', 'ACTIVE', 'DELIVERED', 'CANCELLED'].map((flt) => {
                    const isActive = orderHistoryFilter === flt;
                    return (
                      <Pressable
                        key={flt}
                        style={[styles.areaFilterPill, isActive && styles.areaFilterPillActive]}
                        onPress={() => setOrderHistoryFilter(flt as any)}
                      >
                        <Text style={[styles.areaFilterPillText, isActive && styles.areaFilterPillTextActive]}>
                          {flt === 'ALL' ? 'All Orders' : flt.charAt(0) + flt.slice(1).toLowerCase()}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                {/* Orders List */}
                <View style={{ gap: 14 }}>
                  {sortedOrders
                    .filter((o) => {
                      const normStatus = (o.status || '').toUpperCase().trim();
                      if (orderHistoryFilter === 'ACTIVE') return ['CONFIRMED', 'PAYMENT_SUCCESSFUL', 'PREPARING', 'READY', 'READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'DELIVERY_ACCEPTED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'IN_DELIVERY'].includes(normStatus) || isQuotationReady(o) || needsCustomerPayment(o);
                      if (orderHistoryFilter === 'DELIVERED') return getOrderMilestoneProgress(o) === 7;
                      if (orderHistoryFilter === 'CANCELLED') return ['CANCELLED', 'CUSTOMER_REJECTED', 'ADMIN_REJECTED', 'UNAVAILABLE', 'PHARMACY_UNAVAILABLE'].includes(normStatus);
                      return true;
                    })
                    .map((ord) => {
                      const isQuoteReady = isQuotationReady(ord);
                      const needsPay = needsCustomerPayment(ord);
                      const isDeliveredOrderCard = getOrderMilestoneProgress(ord) === 7;
                      const payableAmt = getOrderPayableTotal(ord);
                      const totalQty = ord.items?.reduce((sum, it) => sum + (it.quantity || 1), 0) || ord.items?.length || 1;
                      const pharmacyName = ord.pharmacyAssignments?.[0]?.pharmacy?.name || ord.preferredPharmacy || 'Partner pharmacy';
                      const statusInfo = formatRequiredStatus(ord.status, ord.prescriptionVerificationStatus, ord.paymentStatus);

                      return (
                        <View
                          key={ord.id}
                          style={[
                            styles.orderCardExact,
                            isQuoteReady && styles.orderCardExactQuoteReady,
                          ]}
                        >
                          {/* Row 1: Header (Green Order ID + Pill Status Badge - Exact Image 3) */}
                          <View style={styles.orderCardHeaderRow}>
                            <Text style={styles.orderCardPublicId}>{ord.publicId}</Text>
                            {isQuoteReady ? (
                              <View style={styles.orderBadgeQuoteReady}>
                                <Text style={styles.orderBadgeQuoteReadyText}>QUOTATION READY</Text>
                              </View>
                            ) : isDeliveredOrderCard ? (
                              <View style={styles.orderBadgeDelivered}>
                                <Text style={styles.orderBadgeDeliveredText}>DELIVERED</Text>
                              </View>
                            ) : (
                              <View
                                style={[
                                  styles.orderBadgeGeneric,
                                  {
                                    backgroundColor:
                                      statusInfo.tone === 'rose'
                                        ? '#FEE2E2'
                                        : statusInfo.tone === 'amber'
                                        ? '#FEF3C7'
                                        : statusInfo.tone === 'emerald'
                                        ? '#DCFCE7'
                                        : '#F1F5F9',
                                  },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.orderBadgeGenericText,
                                    {
                                      color:
                                        statusInfo.tone === 'rose'
                                          ? '#991B1B'
                                          : statusInfo.tone === 'amber'
                                          ? '#92400E'
                                          : statusInfo.tone === 'emerald'
                                          ? '#166534'
                                          : '#475569',
                                    },
                                  ]}
                                >
                                  {(routingStatus(ord) || statusInfo.label).toUpperCase()}
                                </Text>
                              </View>
                            )}
                          </View>

                          {/* Row 2: Subtitle */}
                          <Text style={styles.orderCardSub}>
                            {!ord.pharmacyRouting && <Text style={{ fontWeight: '700', color: '#1E293B' }}>{pharmacyName} · </Text>}Ordered {formatOrderedDate(ord.createdAt)}
                          </Text>
                          <RouteSummary order={ord} />

                          {/* Row 3: Items Box (Light soft background with summary & Qty pill - Exact Image 3) */}
                          <View style={styles.orderCardItemsBox}>
                            <Text numberOfLines={1} style={styles.orderCardItemsDesc}>
                              {isQuoteReady
                                ? `Pharmacist verified Rx · ${ord.items?.length || 3} medicines quoted`
                                : isDeliveredOrderCard
                                ? (ord.paymentMethod === 'COD' && ord.paymentStatus !== 'PAID'
                                  ? 'Delivered safely - Cash on Delivery - Payment Pending'
                                  : `Delivered safely - Paid via ${ord.paymentMethod === 'ONLINE' ? 'UPI' : 'Cash'}`)
                                : ord.items?.length
                                ? ord.items.map((it) => it.description).join(', ')
                                : 'Prescription medicines quoted'}
                            </Text>
                            <View style={styles.orderCardQtyPill}>
                              <Text style={styles.orderCardQtyText}>Qty: {totalQty}</Text>
                            </View>
                          </View>

                          {/* Row 4: ZiviPlus Green Action Button */}
                          {isQuoteReady && (
                            <Pressable
                              style={styles.btnOrderReviewQuote}
                              onPress={() => {
                                setActiveEstimateOrder(ord);
                                setActiveNav('estimate-review');
                              }}
                            >
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1 }}>
                                <Sparkles size={15} color="#FFFFFF" />
                                <Text numberOfLines={1} style={styles.btnOrderReviewQuoteText}>
                                  Review Quote{payableAmt > 0 ? ` · ₹${Math.round(payableAmt)}` : ''}
                                </Text>
                              </View>
                              <ArrowRight size={15} color="#FFFFFF" />
                            </Pressable>
                          )}

                          {!isQuoteReady && needsPay && (
                            <Pressable
                              style={styles.btnOrderReviewQuote}
                              onPress={() => {
                                setActiveCheckoutOrder(ord);
                                setActiveNav('checkout');
                              }}
                            >
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1 }}>
                                <CreditCard size={15} color="#FFFFFF" />
                                <Text numberOfLines={1} style={styles.btnOrderReviewQuoteText}>
                                  Pay Now{payableAmt > 0 ? ` · ₹${Math.round(payableAmt)}` : ''}
                                </Text>
                              </View>
                              <ArrowRight size={15} color="#FFFFFF" />
                            </Pressable>
                          )}

                          {!isQuoteReady && !needsPay && isOrderTrackable(ord) && (
                            <Pressable
                              style={styles.btnOrderTrackDelivery}
                              onPress={() => {
                                setActiveTrackingOrder(ord);
                                setActiveNav('order-tracking');
                              }}
                            >
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1 }}>
                                <Image source={deliveryTruckExact} style={{ width: 18, height: 12 }} resizeMode="contain" />
                                <Text numberOfLines={1} style={styles.btnOrderTrackDeliveryText}>Track Delivery</Text>
                              </View>
                              <ArrowRight size={15} color="#FFFFFF" />
                            </Pressable>
                          )}

                          {/* Row 5: Secondary Actions (Receipt | Reorder) */}
                          <View style={styles.orderCardSecondaryRow}>
                            <Pressable
                              style={styles.btnOrderSecondary}
                              onPress={() => {
                                setActiveReceiptOrder(ord);
                                setActiveNav('payments');
                              }}
                            >
                              <Receipt size={14} color="#64748B" />
                              <Text numberOfLines={1} style={styles.btnOrderSecondaryText}>Receipt</Text>
                            </Pressable>
                            <Pressable
                              style={styles.btnOrderSecondary}
                              onPress={() => {
                                setSuccessNotice(`Reordering items from ${ord.publicId}...`);
                                setActiveNav('pharmacies');
                              }}
                            >
                              <RotateCcw size={14} color="#0D9488" />
                              <Text numberOfLines={1} style={styles.btnOrderSecondaryText}>Reorder</Text>
                            </Pressable>
                          </View>
                        </View>
                      );
                    })}
                </View>
              </View>
            </View>
          )}

          {/* =========================================================================
            VIEW 11: SAVED DELIVERY ADDRESSES
            ========================================================================= */}
          {activeNav === 'addresses' && (
            <View>
              <ScreenGradientHeader
                title="Saved Delivery Addresses"
                subtitle=""
                horizontalPad={horizontalPad}
                compact={isCompactScreen}
                maxContentWidth={maxContentWidth}
                rightSlot={
                  <Pressable style={styles.headerActionWhiteBtn} onPress={() => setAddressFormModal(true)}>
                    <Plus size={14} color="#0E8A42" />
                    <Text style={styles.headerActionWhiteBtnText}>Add New</Text>
                  </Pressable>
                }
              />
              <View
                style={[
                  styles.screenBodyContainer,
                  { paddingHorizontal: horizontalPad },
                  maxContentWidth ? { maxWidth: maxContentWidth } : null,
                ]}
              >

                <View style={{ gap: 12 }}>
                  {savedAddresses.map((addr) => {
                    const isCurrent = selectedAddress?.id === addr.id;
                    return (
                      <View
                        key={addr.id}
                        style={[styles.whiteCard, isCurrent && { borderColor: '#146C43', borderWidth: 2 }]}
                      >
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Text style={styles.addressLineName}>{addr.label}</Text>
                          {addr.isDefault && (
                            <View style={styles.defaultBadge}>
                              <Text style={styles.defaultBadgeText}>Default Address</Text>
                            </View>
                          )}
                        </View>
                        <Text style={styles.metaLineText}>Recipient: {addr.receiverName || name} ({addr.receiverPhone || phone})</Text>
                        <Text style={styles.metaLineText}>{addr.line1}, {addr.area}, {addr.city} {addr.postalCode}</Text>

                        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 10 }}>
                          {!isCurrent ? (
                            <Pressable
                              style={styles.btnSecondary}
                              onPress={() => {
                                setSelectedAddress(addr);
                                setSuccessNotice(`Active delivery address switched to "${addr.label}" (${addr.area}).`);
                              }}
                            >
                              <Text style={styles.btnSecondaryText}>Set as Active</Text>
                            </Pressable>
                          ) : (
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                              <Check size={14} color="#146C43" />
                              <Text style={{ fontSize: 12, fontWeight: '800', color: '#146C43' }}>Active Destination</Text>
                            </View>
                          )}
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>
            </View>
          )}

          {/* =========================================================================
            VIEW 12: PAYMENTS & INVOICES
            ========================================================================= */}
          {activeNav === 'payments' && (
            <View>
              <ScreenGradientHeader
                title="Payments & Invoices"
                subtitle=""
                horizontalPad={horizontalPad}
                compact={isCompactScreen}
                maxContentWidth={maxContentWidth}
              />
              <View
                style={[
                  styles.screenBodyContainer,
                  { paddingHorizontal: horizontalPad },
                  maxContentWidth ? { maxWidth: maxContentWidth } : null,
                ]}
              >

                <View style={{ gap: 14 }}>
                  {orders
                    .filter((o) => o.estimates?.[0] && ['CONFIRMED', 'PREPARING', 'READY', 'IN_DELIVERY', 'DELIVERED'].includes(o.status))
                    .map((paidOrd) => (
                      <View key={paidOrd.id} style={styles.whiteCard}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                          <View style={{ flex: 1 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                              <Receipt size={18} color="#146C43" />
                              <Text style={{ fontSize: 15, fontWeight: '800', color: '#111827' }}>Invoice for {paidOrd.publicId}</Text>
                              <View style={styles.defaultBadge}>
                                <Text style={styles.defaultBadgeText}>{paidOrd.paymentStatus === 'COD_PENDING' ? 'Payment Pending' : paidOrd.paymentStatus || 'PAID'}</Text>
                              </View>
                            </View>
                            <Text style={styles.metaLineText}>
                              Dispensed by: {paidOrd.pharmacyAssignments?.[0]?.pharmacy?.name} · Ref: {paidOrd.paymentRef || 'TXN-99214'}
                            </Text>
                          </View>
                          <View style={{ alignItems: 'flex-end' }}>
                            <Text style={{ fontSize: 11, color: '#8F9A94' }}>{paidOrd.paymentStatus === 'COD_PENDING' ? 'Amount Due' : 'Amount Paid'}</Text>
                            <Text style={styles.estimatedPayableAmount}>{'\u20b9'}{getOrderPayableTotal(paidOrd).toFixed(2)}</Text>
                          </View>
                        </View>

                        <View style={styles.requestItemsBox}>
                          {paidOrd.estimates[0]?.items?.map((it, idx) => (
                            <View key={idx} style={styles.requestItemLine}>
                              <Text style={styles.requestItemLineDesc}>{it.description} (Qty: {it.quantity})</Text>
                              <Text style={styles.requestItemLineQty}>₹{it.lineTotal}</Text>
                            </View>
                          ))}
                          <View style={[styles.requestItemLine, { borderTopWidth: 1, borderTopColor: '#D9E2DC', paddingTop: 6 }]}>
                            <Text style={{ fontSize: 12.5, color: '#66716B' }}>Delivery Fee:</Text>
                            <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#146C43' }}>FREE</Text>
                          </View>
                        </View>

                        <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                          <Pressable style={[styles.btnSecondary, { flex: 1 }]} onPress={() => Alert.alert('Tax Invoice', `Invoice PDF for ${paidOrd.publicId} saved.`)}>
                            <Text numberOfLines={1} style={styles.btnSecondaryText}>Invoice</Text>
                          </Pressable>
                          <Pressable style={[styles.btnPrimarySolid, { flex: 1 }]} onPress={() => handleReorder(paidOrd)}>
                            <RotateCcw size={14} color="#FFFFFF" />
                            <Text numberOfLines={1} style={styles.btnPrimarySolidText}>Reorder</Text>
                          </Pressable>
                        </View>
                      </View>
                    ))}
                </View>
              </View>
            </View>
          )}

          {/* =========================================================================
            VIEW 13: NOTIFICATIONS
            ========================================================================= */}
          {activeNav === 'notifications' && (
            <View>
              <ScreenGradientHeader
                title="Notifications"
                subtitle=""
                horizontalPad={horizontalPad}
                compact={isCompactScreen}
                maxContentWidth={maxContentWidth}
                rightSlot={
                  notifications.length > 0 ? (
                    <Pressable
                      style={styles.headerActionWhiteBtn}
                      onPress={() => {
                        const nowIso = new Date().toISOString();
                        setNotifications((prev) => prev.map((n) => ({ ...n, readAt: n.readAt || nowIso })));
                        if (token) {
                          void api('/customer/notifications/read-all', token, { method: 'POST', body: '{}' }).catch(() => {});
                        }
                        setSuccessNotice('Marked all as read.');
                      }}
                    >
                      <Text style={styles.headerActionWhiteBtnText}>Mark All Read</Text>
                    </Pressable>
                  ) : undefined
                }
              />
              <View
                style={[
                  styles.screenBodyContainer,
                  { paddingHorizontal: horizontalPad },
                  maxContentWidth ? { maxWidth: maxContentWidth } : null,
                ]}
              >
                {notifications.length === 0 ? (
                  <View style={styles.whiteCard}>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: '#0F172A' }}>No notifications yet</Text>
                    <Text style={{ fontSize: 12.5, color: '#64748B', marginTop: 4 }}>
                      Order and quote updates will appear here.
                    </Text>
                  </View>
                ) : (
                  <View style={{ gap: 10 }}>
                    {notifications.map((notif) => {
                      const formatted = formatMobileNotification(notif, orders);
                      return (
                        <Pressable
                          key={notif.id}
                          style={[
                            styles.whiteCard,
                            { padding: 14 },
                            !notif.readAt && { borderLeftWidth: 4, borderLeftColor: '#3FC026' },
                          ]}
                          onPress={() => openNotificationTarget(notif)}
                        >
                          <View style={styles.notificationCardHeader}>
                            <Text style={styles.notificationCardTitle}>{formatted.title}</Text>
                            <Text style={styles.notificationCardTime}>
                              {new Date(notif.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </Text>
                          </View>
                          <Text style={{ fontSize: 12.5, color: '#64748B', marginTop: 4, lineHeight: 17 }}>
                            {formatted.message}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                )}
              </View>
            </View>
          )}

          {/* =========================================================================
            VIEW 14: HELP & USER SUPPORT
            ========================================================================= */}
          {activeNav === 'support' && (
            <View>
              <ScreenGradientHeader
                title="User Help & Support Center"
                subtitle=""
                horizontalPad={horizontalPad}
                compact={isCompactScreen}
                maxContentWidth={maxContentWidth}
              />
              <View
                style={[
                  styles.screenBodyContainer,
                  { paddingHorizontal: horizontalPad },
                  maxContentWidth ? { maxWidth: maxContentWidth } : null,
                ]}
              >

                {/* Instant contact channels */}
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Pressable
                    style={[styles.whiteCard, { flex: 1, backgroundColor: '#f0f6f2', borderColor: '#dbe8df' }]}
                    onPress={() => Linking.openURL('tel:1800633446')}
                  >
                    <Phone size={22} color="#146C43" />
                    <Text style={{ fontSize: 13, fontWeight: '800', color: '#111827', marginTop: 4 }}>Helpline</Text>
                    <Text style={{ fontSize: 14, fontWeight: '900', color: '#146C43' }}>1800-ZIVIPLUS</Text>
                    <Text style={{ fontSize: 10.5, color: '#8F9A94' }}>6:00 AM – 11:00 PM</Text>
                  </Pressable>

                  <Pressable
                    style={[styles.whiteCard, { flex: 1, backgroundColor: '#f0fdf4', borderColor: '#bbf7d0' }]}
                    onPress={() => Linking.openURL('https://wa.me/919876543210')}
                  >
                    <MessageCircle size={22} color="#166534" />
                    <Text style={{ fontSize: 13, fontWeight: '800', color: '#166534', marginTop: 4 }}>WhatsApp Chat</Text>
                    <Text style={{ fontSize: 14, fontWeight: '900', color: '#16a34a' }}>+91 98765 43210</Text>
                    <Text style={{ fontSize: 10.5, color: '#4ade80' }}>Pharmacist chat</Text>
                  </Pressable>
                </View>

                {/* Support Form */}
                <View style={styles.whiteCard}>
                  <Text style={{ fontSize: 15, fontWeight: '800', color: '#111827', marginBottom: 12 }}>Need Help?</Text>

                  {supportSuccessNotice && (
                    <View style={styles.successNotice}>
                      <Text style={styles.successNoticeText}>Message sent. Our team will reply soon.</Text>
                    </View>
                  )}

                  <View style={{ gap: 6, marginBottom: 10 }}>
                    <Text style={styles.fieldLabel}>Topic</Text>
                    <View style={styles.categoryDropdownRow}>
                      {['Estimate Clarification', 'Prescription Help', 'Order Tracking', 'Payment Issue'].map((cat) => (
                        <Pressable
                          key={cat}
                          style={[styles.categoryDropdownChip, supportCategory === cat && styles.categoryDropdownChipActive]}
                          onPress={() => setSupportCategory(cat)}
                        >
                          <Text style={[styles.categoryDropdownChipText, supportCategory === cat && styles.categoryDropdownChipTextActive]}>
                            {cat}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>

                  <View style={{ gap: 6, marginBottom: 12 }}>
                    <Text style={styles.fieldLabel}>Message</Text>
                    <TextInput
                      style={styles.textInputArea}
                      multiline
                      numberOfLines={4}
                      placeholder="Write your question..."
                      placeholderTextColor="#8F9A94"
                      value={supportMessage}
                      onChangeText={setSupportMessage}
                    />
                  </View>

                  <Pressable style={styles.btnPrimarySolid} disabled={busy} onPress={submitSupportTicket}>
                    <Text style={styles.btnPrimarySolidText}>{busy ? 'Sending…' : 'Send Message'}</Text>
                  </Pressable>
                </View>

                {/* FAQs */}
                <View style={styles.whiteCard}>
                  <Text style={{ fontSize: 15, fontWeight: '800', color: '#111827', marginBottom: 10 }}>Common Questions</Text>
                  <View style={{ gap: 8 }}>
                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#111827' }}>Why is my request under review?</Text>
                    <Text style={{ fontSize: 11.5, color: '#66716B' }}>Pharmacists check your slip and stock first.</Text>
                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#111827', marginTop: 4 }}>Can I change alternatives?</Text>
                    <Text style={{ fontSize: 11.5, color: '#66716B' }}>Yes, approve or decline substitutes in your quote.</Text>
                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#111827', marginTop: 4 }}>When do I pay?</Text>
                    <Text style={{ fontSize: 11.5, color: '#66716B' }}>After you approve the quote.</Text>
                  </View>
                </View>
              </View>
            </View>
          )}

          {/* =========================================================================
            VIEW 15: CUSTOMER PROFILE (Modern Centered Card + Grouped Pill Rows)
            ========================================================================= */}
          {activeNav === 'profile' && (
            <View
              style={[
                styles.profileScreenWrap,
                { paddingHorizontal: horizontalPad },
                maxContentWidth ? { maxWidth: maxContentWidth, alignSelf: 'center', width: '100%' } : null,
              ]}
            >
              {/* Bold "Profile" Title */}
              <View style={styles.profileTopHeader}>
                <Text style={styles.profilePageTitle}>Profile</Text>
              </View>

              {/* Centered Profile Hero Card */}
              <View style={styles.profileHeroCard}>
                <Pressable
                  style={styles.profileHeroAvatarWrap}
                  onPress={() => setAvatarPickerModal(true)}
                  accessibilityLabel="Change Profile Photo"
                >
                  {avatarUrl ? (
                    <Image source={{ uri: resolveAvatarUrl(avatarUrl) }} style={styles.profileHeroAvatarImg} />
                  ) : (
                    <View style={styles.profileHeroAvatarFallback}>
                      <Text style={styles.profileHeroAvatarInitial}>
                        {name ? name.charAt(0).toUpperCase() : (email ? email.charAt(0).toUpperCase() : 'U')}
                      </Text>
                    </View>
                  )}
                  <View style={styles.profileHeroCameraBadge}>
                    <Camera size={11} color="#FFFFFF" />
                  </View>
                </Pressable>

                <Text numberOfLines={1} style={styles.profileHeroName}>
                  {name || (email ? email.split('@')[0] : 'ZIVIPLUS User')}
                </Text>
                <Text numberOfLines={1} style={styles.profileHeroEmail}>
                  {email || 'user@ziviplus.app'}
                </Text>

                <View style={styles.profileHeroMetaRow}>
                  <Text style={styles.profileHeroMetaText}>ZIVIPLUS User</Text>
                  <Text style={styles.profileHeroMetaDot}>·</Text>
                  <MapPin size={12} color="#D97706" />
                  <Text numberOfLines={1} style={styles.profileHeroMetaText}>
                    {selectedAddress ? `${selectedAddress.area}, ${selectedAddress.city}` : 'Chennai, India'}
                  </Text>
                </View>

                <Pressable
                  style={styles.profileEditPillBtn}
                  onPress={() => setEditProfileModal(true)}
                >
                  <Settings size={14} color="#FFFFFF" />
                  <Text style={styles.profileEditPillBtnText}>Edit Profile</Text>
                </Pressable>
              </View>

              <View style={styles.profileGroupList}>
                <Text accessibilityRole="header" style={styles.profilePillLabel}>Settings</Text>
                <View style={styles.profilePillRow}>
                  <Settings size={20} />
                  <Text style={[styles.profilePillLabel, { flex: 1 }]}>Dark mode</Text>
                  <Switch accessibilityLabel="Dark mode" value={dark} onValueChange={onDarkChange} />
                </View>
              </View>

              {/* Group 1: Medigo Orders & Delivery */}
              <View style={styles.profileGroupList}>
                {[
                  {
                    key: 'addresses',
                    label: 'Delivery Addresses',
                    sub: selectedAddress ? `${selectedAddress.label} · ${selectedAddress.area}` : `${savedAddresses.length} saved`,
                    icon: <MapPin size={18} color="#1E293B" />,
                    onPress: () => setActiveNav('addresses'),
                  },
                  {
                    key: 'orders',
                    label: 'My Orders',
                    sub: `${orders.length} total`,
                    icon: <Package size={18} color="#1E293B" />,
                    onPress: () => setActiveNav('orders'),
                  },
                  {
                    key: 'requests',
                    label: 'Prescription Requests',
                    badge: pendingActionCount,
                    icon: <ClipboardList size={18} color="#1E293B" />,
                    onPress: () => setActiveNav('requests'),
                  },
                ].map((row) => (
                  <Pressable
                    key={row.key}
                    style={styles.profilePillRow}
                    onPress={row.onPress}
                  >
                    <View style={styles.profilePillIcon}>{row.icon}</View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.profilePillLabel}>{row.label}</Text>
                      {row.sub ? <Text numberOfLines={1} style={styles.profilePillSub}>{row.sub}</Text> : null}
                    </View>
                    {row.badge ? (
                      <View style={styles.drawerItemBadge}>
                        <Text style={styles.drawerItemBadgeText}>{row.badge}</Text>
                      </View>
                    ) : null}
                    <ChevronRight size={17} color="#94A3B8" />
                  </Pressable>
                ))}
              </View>

              {/* Group 2: Billing, Support & Account */}
              <View style={styles.profileGroupList}>
                {[
                  {
                    key: 'payments',
                    label: 'Payments & Receipts',
                    icon: <Receipt size={18} color="#1E293B" />,
                    onPress: () => setActiveNav('payments'),
                  },
                  {
                    key: 'notifications',
                    label: 'Notifications',
                    badge: unreadNotifCount,
                    icon: <Bell size={18} color="#1E293B" />,
                    onPress: () => setActiveNav('notifications'),
                  },
                  {
                    key: 'support',
                    label: 'Help & Support',
                    icon: <MessageCircle size={18} color="#1E293B" />,
                    onPress: () => setActiveNav('support'),
                  },
                  {
                    key: 'signout',
                    label: 'Sign Out',
                    danger: true,
                    icon: <LogOut size={18} color="#DC2626" />,
                    onPress: confirmSignOut,
                  },
                ].map((row) => (
                  <Pressable
                    key={row.key}
                    style={styles.profilePillRow}
                    onPress={row.onPress}
                  >
                    <View style={styles.profilePillIcon}>{row.icon}</View>
                    <Text style={[styles.profilePillLabel, { flex: 1 }, row.danger && { color: '#DC2626' }]}>
                      {row.label}
                    </Text>
                    {row.badge ? (
                      <View style={styles.drawerItemBadge}>
                        <Text style={styles.drawerItemBadgeText}>{row.badge}</Text>
                      </View>
                    ) : null}
                    <ChevronRight size={17} color={row.danger ? '#FCA5A5' : '#94A3B8'} />
                  </Pressable>
                ))}
              </View>

              {/* Edit Profile Modal */}
              <Modal
                visible={editProfileModal}
                animationType="slide"
                transparent
                onRequestClose={() => setEditProfileModal(false)}
              >
                <KeyboardAvoidingView
                  style={styles.editProfileModalOverlay}
                  behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                >
                  <View style={styles.editProfileModalCard}>
                    <View style={styles.editProfileModalHeader}>
                      <Text style={styles.editProfileModalTitle}>Edit Profile</Text>
                      <Pressable onPress={() => setEditProfileModal(false)}>
                        <X size={20} color="#475569" />
                      </Pressable>
                    </View>

                    <View style={{ gap: 12 }}>
                      <View style={{ alignItems: 'center', marginBottom: 4 }}>
                        <Pressable
                          style={styles.profileHeroAvatarWrap}
                          onPress={() => {
                            setEditProfileModal(false);
                            setAvatarPickerModal(true);
                          }}
                        >
                          {avatarUrl ? (
                            <Image source={{ uri: resolveAvatarUrl(avatarUrl) }} style={styles.profileHeroAvatarImg} />
                          ) : (
                            <View style={styles.profileHeroAvatarFallback}>
                              <Text style={styles.profileHeroAvatarInitial}>
                                {name ? name.charAt(0).toUpperCase() : (email ? email.charAt(0).toUpperCase() : 'U')}
                              </Text>
                            </View>
                          )}
                          <View style={styles.profileHeroCameraBadge}>
                            <Camera size={11} color="#FFFFFF" />
                          </View>
                        </Pressable>
                        <Text style={{ fontSize: 11.5, color: '#146C43', fontWeight: '700', marginTop: 6 }}>
                          Tap photo to change avatar
                        </Text>
                      </View>

                      <View style={{ gap: 5 }}>
                        <Text style={styles.fieldLabel}>Full Name</Text>
                        <TextInput
                          style={styles.textInput}
                          value={name}
                          onChangeText={setName}
                          placeholder="Your full name"
                        />
                      </View>

                      <View style={{ gap: 5 }}>
                        <Text style={styles.fieldLabel}>Registered Phone</Text>
                        <TextInput
                          style={styles.textInput}
                          value={phone}
                          onChangeText={setPhone}
                          keyboardType="phone-pad"
                          placeholder="+91..."
                        />
                      </View>

                      <View style={{ gap: 5 }}>
                        <Text style={styles.fieldLabel}>Email Address</Text>
                        <TextInput
                          style={[styles.textInput, { backgroundColor: '#F5F7F6', color: '#66716B' }]}
                          editable={false}
                          value={email}
                        />
                      </View>

                      <Pressable
                        style={[styles.btnSaveProfile, { marginTop: 4 }]}
                        onPress={async () => {
                          await handleSaveProfileChanges();
                          setEditProfileModal(false);
                        }}
                      >
                        <Text style={styles.btnSaveProfileText}>Save Profile Changes</Text>
                      </Pressable>
                    </View>
                  </View>
                </KeyboardAvoidingView>
              </Modal>
            </View>
          )}
          </Animated.View>
        </ScrollView>

        {/* =========================================================================
          3B. FLOATING TOP ACTION BUTTONS (Smooth Disappear on Scroll Down, Reappear on Scroll Up)
          ========================================================================= */}
        <AnimatedView
          pointerEvents="box-none"
          onLayout={({ nativeEvent }) => setTopBarHeight(nativeEvent.layout.height)}
          style={[
            styles.topNavFloatWrap,
            { paddingTop: topSafeInset, transform: [{ translateY: navTranslateY }] },
          ]}
        >
          <View pointerEvents="box-none" style={[styles.topBar, { paddingHorizontal: horizontalPad }]}>
            {/* Left: Floating 2-bar Black Squircle Menu Button */}
            <Pressable
              style={[styles.menuSquircleBtn, dark && styles.darkNavigationSurface]}
              onPress={() => setMobileDrawerOpen(true)}
              hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }}
              accessibilityLabel="Open navigation menu"
              accessibilityRole="button"
            >
              <RNView pointerEvents="none" style={[styles.menuBar, dark && styles.darkMenuStroke]} />
              <RNView pointerEvents="none" style={[styles.menuBar, dark && styles.darkMenuStroke]} />
            </Pressable>

            <Animated.View
              pointerEvents="none"
              style={[
                styles.topBarBrand,
                {
                  opacity: brandOpacity,
                  transform: [{ translateY: brandTranslateY }],
                },
              ]}
              accessibilityLabel="ZIVIPLUS Healthcare and Pharmacy"
            >
              <RNText style={[styles.topBarBrandName, { color: dark ? '#FFFFFF' : CUSTOMER_GREEN }]}>ZIVIPLUS</RNText>
              <Text numberOfLines={1} style={styles.topBarBrandSubtitle}>HEALTHCARE &amp; PHARMACY</Text>
            </Animated.View>

            {/* Right: Floating Notifications Squircle Button */}
            <View pointerEvents="box-none" style={styles.topBarActions}>
              <Pressable
                style={[styles.topBarNotifSquircle, dark && styles.darkNavigationSurface]}
                onPress={() => setActiveNav('notifications')}
                hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }}
                accessibilityLabel={`Notifications${unreadNotifCount ? `, ${unreadNotifCount} unread` : ''}`}
                accessibilityRole="button"
              >
                <Bell size={20} color={dark ? '#FFFFFF' : '#1E293B'} />
                {unreadNotifCount > 0 ? (
                  <View pointerEvents="none" style={styles.notificationDotGreen} />
                ) : null}
              </Pressable>
            </View>
          </View>
        </AnimatedView>

        {/* =========================================================================
          4. FLOATING PILL BOTTOM NAVIGATION BAR
          ========================================================================= */}
        <FloatingBottomNav
          activeNav={activeNav}
          dark={dark}
          isCompactScreen={isCompactScreen}
          bottomSafeInset={bottomSafeInset}
          translateY={bottomNavTranslateY}
          quotationReadyCount={quotationReadyCount}
          onSelectTab={(tab) => {
            const targetNav = tab === 'upload-rx' ? 'pharmacies' : tab;
            if (targetNav === activeNav) {
              mainScrollRef.current?.scrollTo?.({ y: 0, animated: true });
              return;
            }
            setActiveNav(targetNav);
          }}
        />

        {/* =========================================================================
          MODALS
          ========================================================================= */}

        {/* Prescription Document Preview Modal */}
        <Modal visible={prescriptionPreviewModal} animationType="slide" transparent>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalSheet, { maxHeight: '90%' }]}>
              <View style={styles.modalHeader}>
                <View>
                  <Text style={styles.modalHeaderTitle}>Prescription Document Preview</Text>
                  <Text style={{ fontSize: 11.5, color: '#6B7280' }}>
                    Document check prior to pharmacy transmission
                  </Text>
                </View>
                <Pressable onPress={() => setPrescriptionPreviewModal(false)}>
                  <X size={20} color="#111827" />
                </Pressable>
              </View>
              <ScrollView style={{ padding: 16 }}>
                {prescriptionFile && (
                  <View style={{ gap: 14, alignItems: 'center' }}>
                    {prescriptionFile.mimeType.startsWith('image/') ? (
                      <Image
                        source={{ uri: prescriptionFile.uri }}
                        style={{ width: '100%', height: 320, borderRadius: 10, backgroundColor: '#F3F4F6' }}
                        resizeMode="contain"
                      />
                    ) : (
                      <View
                        style={{
                          width: '100%',
                          padding: 30,
                          backgroundColor: '#F9FAFB',
                          borderRadius: 10,
                          borderWidth: 1,
                          borderColor: '#E5E7EB',
                          alignItems: 'center',
                          gap: 12,
                        }}
                      >
                        <FileText size={48} color="#146C43" />
                        <Text style={{ fontSize: 14, fontWeight: '700', color: '#1F2937', textAlign: 'center' }}>
                          {prescriptionFile.name}
                        </Text>
                        <Text style={{ fontSize: 12, color: '#6B7280' }}>
                          Format: {prescriptionFile.mimeType} · {((prescriptionFile.size || 0) / 1024).toFixed(1)} KB
                        </Text>
                        <Text style={{ fontSize: 11.5, color: '#4B5563', textAlign: 'center', lineHeight: 16 }}>
                          Original PDF documents are securely forwarded directly to your chosen licensed pharmacy for manual pharmacist verification.
                        </Text>
                      </View>
                    )}

                    <View style={{ width: '100%', padding: 12, backgroundColor: '#F0FDF4', borderRadius: 8, borderWidth: 1, borderColor: '#BBF7D0', gap: 6 }}>
                      <Text style={{ fontSize: 12, fontWeight: '800', color: '#166534' }}>Document Checklist for Acceptance:</Text>
                      {[
                        'Issued by a qualified, registered medical practitioner',
                        "Shows doctor's clinic/hospital header and registration number",
                        'User name and issue date are legible',
                        'Issued within the statutory 3-month validity period',
                      ].map((item) => <View key={item} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                        <Check size={13} color="#166534" />
                        <Text style={{ fontSize: 11.5, color: '#166534' }}>{item}</Text>
                      </View>)}
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 }}>
                        <X size={13} color="#B91C1C" />
                        <Text style={{ fontSize: 11.5, color: '#B91C1C', fontWeight: '700' }}>
                          Note: Ordinary handwritten notes, personal lists, or shopping slips will be rejected by pharmacy staff.
                        </Text>
                      </View>
                    </View>

                    <Pressable
                      style={[styles.btnPrimarySolid, { width: '100%' }]}
                      onPress={() => setPrescriptionPreviewModal(false)}
                    >
                      <Text style={styles.btnPrimarySolidText}>Close Preview</Text>
                    </Pressable>
                  </View>
                )}
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* Address Switcher Modal */}
        <Modal visible={addressManagerModal} animationType="slide" transparent>
          <View style={styles.modalOverlay}>
            <View style={styles.modalSheet}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalHeaderTitle}>Select Delivery Destination</Text>
                <Pressable onPress={() => setAddressManagerModal(false)}>
                  <X size={20} color="#111827" />
                </Pressable>
              </View>
              <ScrollView style={{ padding: 16 }}>
                <View style={{ gap: 10, marginBottom: 16 }}>
                  {savedAddresses.map((addr) => {
                    const isCur = selectedAddress?.id === addr.id;
                    return (
                      <Pressable
                        key={addr.id}
                        style={[styles.addressPickCard, isCur && styles.addressPickCardActive]}
                        onPress={() => {
                          setSelectedAddress(addr);
                          setAddressManagerModal(false);
                          setSuccessNotice(`Active address set to "${addr.label}" (${addr.area}).`);
                        }}
                      >
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                          <Text style={{ fontSize: 14, fontWeight: '800', color: '#111827' }}>{addr.label}</Text>
                          {isCur && (
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                              <Check size={12} color="#146C43" />
                              <Text style={{ fontSize: 12, fontWeight: '800', color: '#146C43' }}>Active</Text>
                            </View>
                          )}
                        </View>
                        <Text style={{ fontSize: 12, color: '#66716B', marginTop: 2 }}>
                          {addr.line1}, {addr.area}, {addr.city}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Pressable
                  style={styles.btnSecondary}
                  onPress={() => {
                    setAddressManagerModal(false);
                    setAddressFormModal(true);
                  }}
                >
                  <Text style={styles.btnSecondaryText}>+ Add New Delivery Address</Text>
                </Pressable>
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* Address Form Modal */}
        <Modal visible={addressFormModal} animationType="slide" transparent>
          <View style={styles.modalOverlay}>
            <View style={styles.modalSheet}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalHeaderTitle}>Add Delivery Address</Text>
                <Pressable onPress={() => setAddressFormModal(false)}>
                  <X size={20} color="#111827" />
                </Pressable>
              </View>
              <ScrollView style={{ padding: 16 }}>
                <View style={{ gap: 10 }}>
                  <View style={{ gap: 4 }}>
                    <Text style={styles.fieldLabel}>Label (e.g. Home, Office, Parents)</Text>
                    <TextInput style={styles.textInput} value={addrLabel} onChangeText={setAddrLabel} />
                  </View>
                  <View style={{ gap: 4 }}>
                    <Text style={styles.fieldLabel}>Recipient Name</Text>
                    <TextInput style={styles.textInput} value={addrReceiverName} onChangeText={setAddrReceiverName} />
                  </View>
                  <View style={{ gap: 4 }}>
                    <Text style={styles.fieldLabel}>Recipient Phone</Text>
                    <TextInput style={styles.textInput} value={addrReceiverPhone} onChangeText={setAddrReceiverPhone} keyboardType="phone-pad" />
                  </View>
                  <View style={{ gap: 4 }}>
                    <Text style={styles.fieldLabel}>House / Flat / Street Details</Text>
                    <TextInput style={styles.textInput} value={addrLine1} onChangeText={setAddrLine1} />
                  </View>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text style={styles.fieldLabel}>Area / Locality</Text>
                      <TextInput style={styles.textInput} value={addrArea} onChangeText={setAddrArea} />
                    </View>
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text style={styles.fieldLabel}>City</Text>
                      <TextInput style={styles.textInput} value={addrCity} onChangeText={setAddrCity} />
                    </View>
                  </View>
                  <View style={{ gap: 4 }}>
                    <Text style={styles.fieldLabel}>PIN Code</Text>
                    <TextInput style={styles.textInput} value={addrPostalCode} onChangeText={setAddrPostalCode} keyboardType="numeric" />
                  </View>
                  <Pressable
                    style={[styles.btnPrimarySolid, { marginTop: 10 }]}
                    disabled={busy}
                    onPress={handleSaveNewAddress}
                  >
                    <Text style={styles.btnPrimarySolidText}>{busy ? 'Saving…' : 'Save Address'}</Text>
                  </Pressable>
                </View>
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* Avatar Picker Modal */}
        <Modal
          visible={avatarPickerModal}
          animationType="slide"
          transparent
          onRequestClose={() => setAvatarPickerModal(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={[styles.modalSheet, { maxHeight: '85%' }]}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalHeaderTitle}>Change Profile Photo</Text>
                <Pressable
                  onPress={() => setAvatarPickerModal(false)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <X size={20} color="#111827" />
                </Pressable>
              </View>

              <ScrollView style={{ padding: 16 }}>
                {/* Device Upload Button */}
                <Pressable
                  style={[styles.btnPrimarySolid, { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 16 }]}
                  onPress={handlePickAvatarFromDevice}
                >
                  <FileUp size={16} color="#FFFFFF" />
                  <Text style={styles.btnPrimarySolidText}>Upload from Device / Gallery</Text>
                </Pressable>

                <Text style={{ fontSize: 13, fontWeight: '700', color: '#111827', marginBottom: 12 }}>Or choose a preset avatar:</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, justifyContent: 'center', marginBottom: 16 }}>
                  {AVATAR_PRESETS.map((presetUri, idx) => (
                    <Pressable
                      key={idx}
                      onPress={() => handleSelectAvatarPreset(presetUri)}
                      style={{
                        borderWidth: avatarUrl === presetUri ? 3 : 1.5,
                        borderColor: avatarUrl === presetUri ? '#146C43' : '#D9E2DC',
                        borderRadius: 30,
                        padding: 2,
                      }}
                    >
                      <Image source={{ uri: presetUri }} style={{ width: 56, height: 56, borderRadius: 28 }} />
                    </Pressable>
                  ))}
                </View>

                {/* Reset to Initial Option */}
                <Pressable
                  style={[styles.btnSecondary, { alignItems: 'center', justifyContent: 'center', marginTop: 4 }]}
                  onPress={handleRemoveAvatar}
                >
                  <Text style={styles.btnSecondaryText}>Remove Photo (Use Name Initial)</Text>
                </Pressable>
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* Quotation Received Bottom Sheet Modal (Slides up from bottom + ZIVIPLUS Theme) */}
        <Modal
          visible={Boolean(quotationModalNotif)}
          animationType="slide"
          transparent
          onRequestClose={() => {
            if (quotationModalNotif) dismissQuotationModal(quotationModalNotif);
          }}
        >
          <RNView
            style={{
              flex: 1,
              backgroundColor: 'rgba(15, 23, 42, 0.45)',
              justifyContent: 'flex-end',
              alignItems: 'center',
              paddingHorizontal: 14,
              paddingBottom: Math.max(16, bottomSafeInset + 10),
            }}
          >
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => {
                if (quotationModalNotif) dismissQuotationModal(quotationModalNotif);
              }}
            />
            {quotationModalNotif ? (() => {
              const formatted = formatMobileNotification(quotationModalNotif, orders);
              return (
                <RNView
                  style={{
                    width: '100%',
                    maxWidth: 420,
                    backgroundColor: dark ? '#181C19' : '#FFFFFF',
                    borderRadius: 28,
                    paddingHorizontal: 20,
                    paddingTop: 20,
                    paddingBottom: 22,
                    borderWidth: dark ? 1 : 0,
                    borderColor: '#27302A',
                    shadowColor: '#0F172A',
                    shadowOffset: { width: 0, height: -4 },
                    shadowOpacity: 0.22,
                    shadowRadius: 24,
                    elevation: 14,
                  }}
                >
                  {/* Top Row: Heading + Circular Grey Close Button */}
                  <RNView
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: 16,
                    }}
                  >
                    <RNText
                      style={{
                        fontSize: 21,
                        fontWeight: '800',
                        color: dark ? '#FFFFFF' : '#0F172A',
                        letterSpacing: -0.3,
                      }}
                    >
                      Notifications
                    </RNText>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Dismiss quotation notification"
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      onPress={() => dismissQuotationModal(quotationModalNotif)}
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 17,
                        backgroundColor: dark ? '#27272A' : '#F1F5F9',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <X size={16} color={dark ? '#E4E4E7' : '#475569'} />
                    </Pressable>
                  </RNView>

                  {/* Layered Notification Card */}
                  <RNView>
                    <RNView
                      style={{
                        backgroundColor: dark ? '#222824' : '#FFFFFF',
                        borderRadius: 18,
                        padding: 14,
                        borderWidth: 1,
                        borderColor: dark ? '#334139' : '#E2E8F0',
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 12,
                        shadowColor: '#0F172A',
                        shadowOffset: { width: 0, height: 4 },
                        shadowOpacity: 0.08,
                        shadowRadius: 12,
                        elevation: 4,
                        zIndex: 2,
                      }}
                    >
                      <RNView
                        style={{
                          width: 48,
                          height: 48,
                          borderRadius: 13,
                          backgroundColor: dark ? 'rgba(63, 192, 38, 0.16)' : '#ECFDF5',
                          borderWidth: 1,
                          borderColor: dark ? 'rgba(63, 192, 38, 0.35)' : '#BBF7D0',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Image source={mascotLogo} style={{ width: 32, height: 32 }} resizeMode="contain" />
                      </RNView>
                      <RNView style={{ flex: 1, gap: 3 }}>
                        <RNText
                          numberOfLines={1}
                          style={{
                            fontSize: 15,
                            fontWeight: '800',
                            color: dark ? '#FFFFFF' : '#0F172A',
                          }}
                        >
                          {formatted.title}
                        </RNText>
                        <RNText
                          numberOfLines={2}
                          style={{
                            fontSize: 13,
                            color: dark ? '#A1A1AA' : '#64748B',
                            lineHeight: 18,
                          }}
                        >
                          {formatted.message}
                        </RNText>
                      </RNView>
                    </RNView>
                    <RNView
                      pointerEvents="none"
                      style={{
                        marginHorizontal: 14,
                        height: 9,
                        marginTop: -4,
                        borderBottomLeftRadius: 14,
                        borderBottomRightRadius: 14,
                        backgroundColor: dark ? '#1B201D' : '#F8FAFC',
                        borderWidth: 1,
                        borderTopWidth: 0,
                        borderColor: dark ? '#2D3731' : '#E2E8F0',
                      }}
                    />
                  </RNView>

                  {/* Full-width ZIVIPLUS Pill CTA */}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Review Quote"
                    onPress={() => openNotificationTarget(quotationModalNotif)}
                    style={{
                      marginTop: 18,
                      backgroundColor: '#3FC026',
                      borderRadius: 999,
                      height: 50,
                      alignItems: 'center',
                      justifyContent: 'center',
                      shadowColor: '#3FC026',
                      shadowOffset: { width: 0, height: 6 },
                      shadowOpacity: 0.28,
                      shadowRadius: 12,
                      elevation: 5,
                    }}
                  >
                    <RNText style={{ color: '#FFFFFF', fontSize: 15.5, fontWeight: '800' }}>
                      Review Quote
                    </RNText>
                  </Pressable>
                </RNView>
              );
            })() : null}
          </RNView>
        </Modal>

        {/* Logout Confirmation Modal */}
        <Modal visible={logoutConfirmModal} animationType="fade" transparent>
          <View style={styles.modalOverlayCenter}>
            <View style={styles.confirmBox}>
              <Text style={styles.confirmTitle}>Sign Out Confirmation</Text>
              <Text style={styles.confirmDesc}>Are you sure you want to sign out of your ZIVIPLUS user account?</Text>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
                <Pressable style={[styles.btnSecondary, { flex: 1 }]} onPress={() => setLogoutConfirmModal(false)}>
                  <Text style={styles.btnSecondaryText}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={[styles.btnDanger, { flex: 1 }]}
                  onPress={() => void handleSignOut()}
                >
                  <Text style={styles.btnDangerText}>Confirm Sign Out</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>

        {/* Full-screen 60 FPS Order Confirmation Animation */}
        {orderConfirmationOrder && (
          <OrderConfirmationAnimation
            orderId={orderConfirmationOrder.id}
            publicId={orderConfirmationOrder.publicId}
            onComplete={handleOrderConfirmationComplete}
          />
        )}
      </View>
    </View>
  );
  };

  return renderMainContent();
}

// =========================================================================
// AUTHENTICATION SCREEN
// =========================================================================

function AuthScreen({ onLoginSuccess }: { onLoginSuccess: (token: string, user: User, isNewAccount?: boolean, refreshToken?: string) => void }) {
  const googleWebClientId = Constants.expoConfig?.extra?.googleWebClientId as string | undefined;
  useEffect(() => {
    if (googleWebClientId && Platform.OS !== 'web') GoogleSignin.configure({ webClientId: googleWebClientId });
  }, [googleWebClientId]);
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const isCompactScreen = windowWidth < 365;
  const horizontalPad = windowWidth >= 640 ? 28 : isCompactScreen ? 14 : 20;
  const headerTopPad = Math.max(18, Math.min(34, Math.round(windowHeight * 0.03)));
  const [authStep, setAuthStep] = useState<'welcome' | 'form'>('welcome');

  useEffect(() => {
    if (authStep !== 'form') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setError('');
      setNotice('');
      setAuthStep('welcome');
      return true;
    });
    return () => sub.remove();
  }, [authStep]);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [name, setName] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [registrationEmailSent, setRegistrationEmailSent] = useState('');
  const [registrationOtp, setRegistrationOtp] = useState('');
  const [emailVerificationToken, setEmailVerificationToken] = useState('');
  const [showOtpSection, setShowOtpSection] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [verifyingCode, setVerifyingCode] = useState(false);

  async function handleGoogleSignIn() {
    if (!googleWebClientId) { setError('Google Sign-In is not configured.'); setAuthStep('form'); return; }
    setBusy(true);
    setError('');
    try {
      await GoogleSignin.hasPlayServices({showPlayServicesUpdateDialog:true});
      const selected = await GoogleSignin.signIn();
      if (selected.type !== 'success') return;
      const idToken = selected.data.idToken;
      if (!idToken) throw new Error('Google did not return an ID token. Check the Web Client ID.');
      const session = await api<{accessToken:string;refreshToken:string;user:User}>('/auth/google','',{method:'POST',body:JSON.stringify({idToken})});
      await onLoginSuccess(session.accessToken,session.user,false,session.refreshToken);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Google Sign-In failed.');
      setAuthStep('form');
    } finally { setBusy(false); }
  }

  const normalizedEmail = email.trim().toLowerCase();
  const cleanPhone = phoneInput.replace(/[^0-9]/g, '');

  const registrationErrors = {
    name: name.trim().length >= 2 ? '' : 'Enter your full name.',
    phone: cleanPhone.length >= 10 ? '' : 'Enter a valid 10-digit mobile number.',
    email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
      ? 'Enter a valid email address.'
      : /(?:^|\.)local$|^localhost$/i.test(normalizedEmail.split('@')[1] || '')
        ? 'Use an inbox you can access, such as Gmail.'
        : '',
    password: password.length >= 8 ? '' : 'Use at least 8 characters.',
    confirmPassword: confirmPassword && confirmPassword === password ? '' : 'Passwords must match.',
    verification: emailVerificationToken ? '' : 'Verify your email address.',
  };

  const personalDetailsValid = ['name', 'phone', 'email', 'password', 'confirmPassword', 'verification'].every(
    (field) => !registrationErrors[field as keyof typeof registrationErrors]
  );

  async function sendRegistrationCode() {
    if (registrationErrors.email) {
      setError(registrationErrors.email);
      return;
    }
    setSendingCode(true);
    setShowOtpSection(true);
    setError('');
    setNotice('');
    try {
      await api('/auth/email-verification/send', '', {
        method: 'POST',
        body: JSON.stringify({ email: normalizedEmail }),
      });
      setRegistrationEmailSent(normalizedEmail);
      setEmailVerificationToken('');
      setNotice(`Verification code sent to ${normalizedEmail}. Check your email inbox.`);
    } catch (cause) {
      // Keep section visible so user who already received the email can still enter and verify code
      setRegistrationEmailSent(normalizedEmail);
      setError(cause instanceof Error ? cause.message : 'Could not send verification code.');
    } finally {
      setSendingCode(false);
    }
  }

  async function verifyRegistrationCode() {
    if (!normalizedEmail || registrationErrors.email) {
      setError('Please enter a valid email address first.');
      return;
    }
    if (!registrationOtp || registrationOtp.trim().length !== 6) {
      setError('Please enter the 6-digit verification code sent to your email.');
      return;
    }
    setVerifyingCode(true);
    setError('');
    try {
      const result = await api<{ verificationToken: string }>('/auth/email-verification/verify', '', {
        method: 'POST',
        body: JSON.stringify({ email: normalizedEmail, otp: registrationOtp.trim() }),
      });
      setEmailVerificationToken(result.verificationToken);
      setRegistrationEmailSent(normalizedEmail);
      setNotice('Email address verified successfully!');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not verify the code. Please check and try again.');
    } finally {
      setVerifyingCode(false);
    }
  }

  async function handleAuth() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (mode === 'register') {
        if (!personalDetailsValid) {
          if (registrationErrors.name) setError(registrationErrors.name);
          else if (registrationErrors.phone) setError(registrationErrors.phone);
          else if (registrationErrors.email) setError(registrationErrors.email);
          else if (!emailVerificationToken) setError('Please verify your email address before creating your account.');
          else if (registrationErrors.password) setError(registrationErrors.password);
          else if (registrationErrors.confirmPassword) setError(registrationErrors.confirmPassword);
          else setError('Please complete all required fields and verify your email.');
          setBusy(false);
          return;
        }

        const payload = {
          email: normalizedEmail,
          password,
          name: name.trim(),
          phone: `+91${cleanPhone.slice(-10)}`,
          role: 'CUSTOMER',
          emailVerificationToken,
        };

        try {
          const signupRes = await api<{ accessToken?: string; user?: User; alreadyRegistered?: boolean; message?: string }>('/auth/signup', '', {
            method: 'POST',
            body: JSON.stringify(payload),
          });

          if (signupRes?.accessToken) {
            const registeredUser: User = {
              ...(signupRes.user || {}),
              id: signupRes.user?.id || `cust-${Date.now()}`,
              role: 'CUSTOMER',
              name: signupRes.user?.name || name.trim(),
              phone: signupRes.user?.phone || `+91${cleanPhone.slice(-10)}`,
              email: normalizedEmail,
            };
            onLoginSuccess(signupRes.accessToken, registeredUser, true);
            return;
          }

          // Auto sign in right after registration
          const res = await api<{ accessToken: string; user: User }>('/auth/login', '', {
            method: 'POST',
            body: JSON.stringify({ email: normalizedEmail, password }),
          });

          const registeredUser: User = {
            ...res.user,
            name: name.trim(),
            phone: `+91${cleanPhone.slice(-10)}`,
            email: normalizedEmail,
          };

          onLoginSuccess(res.accessToken, registeredUser, true);
        } catch (apiErr: any) {
          const msg = apiErr.message || '';
          if (
            apiErr.status === 400 ||
            apiErr.status === 409 ||
            msg.toLowerCase().includes('already exists') ||
            msg.toLowerCase().includes('registered') ||
            msg.toLowerCase().includes('duplicate')
          ) {
            try {
              const res = await api<{ accessToken: string; user: User }>('/auth/login', '', {
                method: 'POST',
                body: JSON.stringify({ email: normalizedEmail, password }),
              });
              const loggedInUser: User = {
                ...res.user,
                email: normalizedEmail,
                name: name.trim() || res.user?.name,
                phone: `+91${cleanPhone.slice(-10)}`,
              };
              onLoginSuccess(res.accessToken, loggedInUser, false);
              return;
            } catch {
              setMode('login');
              setError('An account with this email already exists. Please sign in with your password.');
              setBusy(false);
              return;
            }
          }
          setError(msg || 'Registration failed.');
        }
      } else {
        // mode === 'login'
        if (!email.trim() || !password) {
          setError('Please enter your email and password.');
          setBusy(false);
          return;
        }

        try {
          const res = await api<{ accessToken: string; user: User }>('/auth/login', '', {
            method: 'POST',
            body: JSON.stringify({ email: normalizedEmail, password }),
          });

          let loggedInUser: User = { ...res.user, email: normalizedEmail };
          try {
            const prof = await api<{ customer: { name: string; phone: string } }>('/customer/profile', res.accessToken);
            if (prof?.customer) {
              if (prof.customer.name) loggedInUser.name = prof.customer.name;
              if (prof.customer.phone) loggedInUser.phone = prof.customer.phone;
            }
          } catch {
            // ignore
          }

          onLoginSuccess(res.accessToken, loggedInUser, false);
        } catch (apiErr: any) {
          setError(apiErr.message || 'Invalid email or password.');
          setBusy(false);
        }
      }
    } finally {
      setBusy(false);
    }
  }

  if (authStep === 'welcome') {
    const topSafePad = (Platform.OS === 'android' ? NativeStatusBar.currentHeight || 28 : 20) + 18;
    const domeSize = Math.round(windowWidth * 2.5);
    const sceneHeight = Math.min(Math.round(windowWidth * (352 / 469)), Math.round(windowHeight * 0.34));
    return (
      <RNView style={styles.welcomeRoot}>
        <NativeStatusBar barStyle="dark-content" />
        {/* Top Pastel Mint Brand & Full-Bleed 3D Pharmacy/Rider Illustration */}
        <RNView style={[styles.welcomeTopSection, { paddingTop: topSafePad }]}>
          <RNView style={styles.welcomeBrandHeader}>
            <RNView style={styles.welcomeLogoCircle}>
              <Image source={mascotLogo} style={styles.welcomeLogoImg} resizeMode="contain" />
            </RNView>
            <RNText style={styles.welcomeBrandTitle}>ZIVIPLUS</RNText>
            <RNText style={styles.welcomeBrandSub}>Fast &amp; Safe Medicine Delivery</RNText>
          </RNView>

          <RNView style={[styles.welcomeSceneWrap, { height: sceneHeight }]}>
            <Image
              source={welcomeSceneImg}
              style={{ width: windowWidth, height: sceneHeight }}
              resizeMode="cover"
            />
          </RNView>
        </RNView>

        {/* Bottom Curved Dome White Sheet matching uploaded reference */}
        <RNView style={styles.welcomeSheetOuter}>
          <RNView style={styles.welcomeDomeMask} pointerEvents="none">
            <RNView
              style={[
                styles.welcomeDomeCircle,
                {
                  width: domeSize,
                  height: domeSize,
                  borderRadius: domeSize / 2,
                },
              ]}
            />
          </RNView>
          <RNView style={styles.welcomeBottomSheet}>
            <RNText style={styles.welcomeHeading}>WELCOME</RNText>
            <RNText style={styles.welcomeSubtitle}>
              Get your medicines delivered to your doorstep{'\n'}Fast, reliable, and convenient
            </RNText>

            <RNView style={styles.welcomeBtnStack}>
              <RNPressable style={styles.welcomeBtnOutline} disabled={busy} onPress={() => void handleGoogleSignIn()} accessibilityRole="button" accessibilityLabel="Continue with Google">
                <RNText style={styles.welcomeBtnOutlineText}>{busy ? 'Signing in…' : 'Continue with Google'}</RNText>
              </RNPressable>
              <RNPressable
                style={styles.welcomeBtnBlack}
                onPress={() => {
                  setMode('login');
                  setError('');
                  setNotice('');
                  setAuthStep('form');
                }}
                accessibilityRole="button"
                accessibilityLabel="Login"
              >
                <RNText style={styles.welcomeBtnBlackText}>Login</RNText>
              </RNPressable>

              <RNPressable
                style={styles.welcomeBtnOutline}
                onPress={() => {
                  setMode('register');
                  setError('');
                  setNotice('');
                  setAuthStep('form');
                }}
                accessibilityRole="button"
                accessibilityLabel="Sign Up"
              >
                <RNText style={styles.welcomeBtnOutlineText}>Sign Up</RNText>
              </RNPressable>
            </RNView>
          </RNView>
        </RNView>
      </RNView>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.welcomeRoot}>
      <NativeStatusBar barStyle="dark-content" />
      <ScrollView
        contentContainerStyle={styles.authScrollMint}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Top Pastel Mint Header matching Welcome screen */}
        <RNView
          style={[
            styles.authMintHeader,
            {
              paddingTop: (Platform.OS === 'android' ? NativeStatusBar.currentHeight || 28 : 16) + 12,
              paddingHorizontal: horizontalPad,
            },
          ]}
        >

          <RNView style={styles.welcomeLogoCircleSm}>
            <Image source={mascotLogo} style={styles.welcomeLogoImgSm} resizeMode="contain" />
          </RNView>
          <RNText style={[styles.welcomeBrandTitle, { fontSize: 27, marginTop: 10 }]}>ZIVIPLUS</RNText>
          <RNText style={styles.welcomeBrandSub}>Fast &amp; Safe Medicine Delivery</RNText>
        </RNView>

        <RNView style={styles.welcomeDomeMask} pointerEvents="none">
          <RNView
            style={[
              styles.welcomeDomeCircle,
              {
                width: Math.round(windowWidth * 2.5),
                height: Math.round(windowWidth * 2.5),
                borderRadius: Math.round(windowWidth * 1.25),
              },
            ]}
          />
        </RNView>
        <RNView style={[styles.authCurvedSheet, { paddingHorizontal: horizontalPad }]}>
          <RNView style={[styles.authCenterCard, isCompactScreen && { padding: 14 }]}>

            <View style={styles.authToggleRow}>
              <Pressable
                style={[styles.authToggleBtn, mode === 'login' && styles.authToggleBtnActive]}
                onPress={() => {
                  setMode('login');
                  setError('');
                  setNotice('');
                  setPassword('');
                  setConfirmPassword('');
                }}
              >
                <Text style={[styles.authToggleText, mode === 'login' && styles.authToggleTextActive]}>Login</Text>
              </Pressable>
              <Pressable
                style={[styles.authToggleBtn, mode === 'register' && styles.authToggleBtnActive]}
                onPress={() => {
                  setMode('register');
                  setError('');
                  setNotice('');
                  setEmail('');
                  setPassword('');
                  setConfirmPassword('');
                }}
              >
                <Text style={[styles.authToggleText, mode === 'register' && styles.authToggleTextActive]}>Sign Up</Text>
              </Pressable>
            </View>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}
            {notice ? (
              <View style={{ backgroundColor: '#E8F5ED', padding: 10, borderRadius: 8, borderWidth: 1, borderColor: '#A7F3D0' }}>
                <Text style={{ fontSize: 12, color: '#146C43', fontWeight: '700' }}>{notice}</Text>
              </View>
            ) : null}

            {mode === 'register' ? (
              <View style={{ gap: 10 }}>
                {/* Personal Details Section Banner matching reference photo */}
                <View style={styles.authRegBanner}>
                  <View style={styles.authRegBadge}>
                    <Text style={styles.authRegBadgeText}>01</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.authRegBannerTitle}>Personal details</Text>
                    <Text style={styles.authRegBannerSub}>Your name and contact information</Text>
                  </View>
                </View>

                <View style={{ gap: 4 }}>
                  <Text style={styles.fieldLabel}>Full name *</Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="Your full name"
                    value={name}
                    onChangeText={setName}
                  />
                  {name && registrationErrors.name ? (
                    <Text style={{ fontSize: 10.5, color: '#DC2626' }}>{registrationErrors.name}</Text>
                  ) : null}
                </View>

                <View style={{ gap: 4 }}>
                  <Text style={styles.fieldLabel}>Mobile number *</Text>
                  <TextInput
                    style={styles.textInput}
                    keyboardType="phone-pad"
                    placeholder="+91..."
                    value={phoneInput}
                    onChangeText={setPhoneInput}
                  />
                  {phoneInput && registrationErrors.phone ? (
                    <Text style={{ fontSize: 10.5, color: '#DC2626' }}>{registrationErrors.phone}</Text>
                  ) : null}
                </View>

                <View style={{ gap: 4 }}>
                  <Text style={styles.fieldLabel}>Email address *</Text>
                  <TextInput
                    style={styles.textInput}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    placeholder="you@example.com"
                    value={email}
                    onChangeText={(val) => {
                      setEmail(val);
                      setEmailVerificationToken('');
                      setRegistrationEmailSent('');
                      setRegistrationOtp('');
                    }}
                  />
                  {email && registrationErrors.email ? (
                    <Text style={{ fontSize: 10.5, color: '#DC2626' }}>{registrationErrors.email}</Text>
                  ) : null}
                  <Text style={styles.authHintText}>
                    Use an inbox you can access. Local-only .local addresses cannot receive verification codes.
                  </Text>
                </View>

                {/* Dedicated Email Verification Section */}
                {emailVerificationToken ? (
                  <View style={styles.authVerifyCardVerified}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <CheckCircle2 size={16} color="#146C43" />
                      <Text style={{ fontSize: 13, fontWeight: '800', color: '#146C43' }}>Email Verified</Text>
                    </View>
                    <Text style={{ fontSize: 11, color: '#374151', marginTop: 2 }}>{normalizedEmail}</Text>
                    <Text style={{ fontSize: 10.5, color: '#64748B', marginTop: 1 }}>
                      Email confirmed. Set your password and complete registration.
                    </Text>
                  </View>
                ) : (
                  <View style={styles.authVerifyCard}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Mail size={15} color="#155E42" />
                        <Text style={styles.authVerifyTitle}>Email Verification Code *</Text>
                      </View>
                      {registrationEmailSent ? (
                        <View style={styles.authVerifySentBadge}>
                          <Text style={styles.authVerifySentBadgeText}>Code sent</Text>
                        </View>
                      ) : null}
                    </View>

                    <Text style={styles.authVerifyDesc}>
                      Click &ldquo;Send code&rdquo; to receive a 6-digit OTP in your inbox, then enter it below.
                    </Text>

                    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                      <Pressable
                        style={[styles.authBtnSecondary, (sendingCode || busy || !!registrationErrors.email || !email.trim()) && { opacity: 0.5 }]}
                        disabled={sendingCode || busy || !!registrationErrors.email || !email.trim()}
                        onPress={() => void sendRegistrationCode()}
                      >
                        <Text style={styles.authBtnSecondaryText}>
                          {sendingCode ? 'Sending code…' : registrationEmailSent ? 'Resend verification code' : 'Send verification code'}
                        </Text>
                      </Pressable>

                      {!showOtpSection && !registrationEmailSent ? (
                        <Pressable onPress={() => setShowOtpSection(true)} style={{ paddingVertical: 6 }}>
                          <Text style={styles.authToggleCodeText}>Already have code? Enter</Text>
                        </Pressable>
                      ) : null}
                    </View>

                    {(showOtpSection || registrationEmailSent) ? (
                      <View style={styles.authOtpInputWrap}>
                        <Text style={styles.fieldLabel}>Enter 6-digit code *</Text>
                        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                          <TextInput
                            style={[styles.textInput, styles.authOtpInput, { flex: 1 }]}
                            keyboardType="number-pad"
                            maxLength={6}
                            placeholder="123456"
                            value={registrationOtp}
                            onChangeText={(v) => setRegistrationOtp(v.replace(/\D/g, '').slice(0, 6))}
                          />
                          <Pressable
                            style={[styles.authBtnVerify, (verifyingCode || busy || registrationOtp.trim().length !== 6) && { opacity: 0.5 }]}
                            disabled={verifyingCode || busy || registrationOtp.trim().length !== 6}
                            onPress={() => void verifyRegistrationCode()}
                          >
                            <Text style={styles.authBtnVerifyText}>
                              {verifyingCode ? 'Verifying…' : 'Verify Code'}
                            </Text>
                          </Pressable>
                        </View>
                        <Text style={styles.authHintText}>
                          Check your inbox (and spam/junk folder). Code expires in 5 minutes.
                        </Text>
                      </View>
                    ) : null}
                  </View>
                )}

                <View style={{ gap: 4 }}>
                  <Text style={styles.fieldLabel}>Password *</Text>
                  <View style={{ position: 'relative', justifyContent: 'center' }}>
                    <TextInput
                      style={[styles.textInput, { paddingRight: 44 }]}
                      secureTextEntry={!showPassword}
                      placeholder="At least 8 characters"
                      value={password}
                      onChangeText={setPassword}
                    />
                    <Pressable
                      style={{ position: 'absolute', right: 12, padding: 4 }}
                      onPress={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? <EyeOff size={18} color="#8F9A94" /> : <Eye size={18} color="#8F9A94" />}
                    </Pressable>
                  </View>
                  {password && registrationErrors.password ? (
                    <Text style={{ fontSize: 10.5, color: '#DC2626' }}>{registrationErrors.password}</Text>
                  ) : (
                    <Text style={styles.authHintText}>Use at least 8 characters.</Text>
                  )}
                </View>

                <View style={{ gap: 4 }}>
                  <Text style={styles.fieldLabel}>Confirm password *</Text>
                  <View style={{ position: 'relative', justifyContent: 'center' }}>
                    <TextInput
                      style={[styles.textInput, { paddingRight: 44 }]}
                      secureTextEntry={!showConfirmPassword}
                      placeholder="Re-enter your password"
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                    />
                    <Pressable
                      style={{ position: 'absolute', right: 12, padding: 4 }}
                      onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                    >
                      {showConfirmPassword ? <EyeOff size={18} color="#8F9A94" /> : <Eye size={18} color="#8F9A94" />}
                    </Pressable>
                  </View>
                  {confirmPassword && registrationErrors.confirmPassword ? (
                    <Text style={{ fontSize: 10.5, color: '#DC2626' }}>{registrationErrors.confirmPassword}</Text>
                  ) : (
                    <Text style={styles.authHintText}>Re-enter your password to confirm.</Text>
                  )}
                </View>

                {!emailVerificationToken ? (
                  <Text style={styles.authHintText}>
                    Verify your email to create your account. You can complete your address and delivery details after signing in.
                  </Text>
                ) : null}

                <Pressable
                  style={[styles.btnPrimarySolid, { marginTop: 6 }, (!personalDetailsValid || busy) && { opacity: 0.6 }]}
                  disabled={busy || !personalDetailsValid}
                  onPress={handleAuth}
                >
                  <Text style={styles.btnPrimarySolidText}>
                    {busy ? 'Creating account…' : 'SUBMIT REGISTRATION'}
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View style={{ gap: 10 }}>
                <View style={{ gap: 4 }}>
                  <Text style={styles.fieldLabel}>Email Address</Text>
                  <TextInput
                    style={styles.textInput}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    placeholder="you@example.com"
                    value={email}
                    onChangeText={setEmail}
                  />
                </View>

                <View style={{ gap: 4 }}>
                  <Text style={styles.fieldLabel}>Password</Text>
                  <View style={{ position: 'relative', justifyContent: 'center' }}>
                    <TextInput
                      style={[styles.textInput, { paddingRight: 44 }]}
                      secureTextEntry={!showPassword}
                      placeholder="••••••••"
                      value={password}
                      onChangeText={setPassword}
                    />
                    <Pressable
                      style={{ position: 'absolute', right: 12, padding: 4 }}
                      onPress={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? <EyeOff size={18} color="#8F9A94" /> : <Eye size={18} color="#8F9A94" />}
                    </Pressable>
                  </View>
                </View>

                <Pressable style={[styles.welcomeBtnBlack, { marginTop: 8 }]} disabled={busy} onPress={handleAuth}>
                  <Text style={styles.welcomeBtnBlackText}>
                    {busy ? 'Signing in…' : 'Login'}
                  </Text>
                </Pressable>
              </View>
            )}

            <View style={{ marginTop: 14, alignItems: 'center' }}>
              <Pressable style={styles.welcomeBtnOutline} disabled={busy} onPress={() => void handleGoogleSignIn()} accessibilityRole="button" accessibilityLabel="Continue with Google">
                <Text style={styles.welcomeBtnOutlineText}>Continue with Google</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setMode(mode === 'login' ? 'register' : 'login');
                  setError('');
                  setNotice('');
                  setPassword('');
                  setConfirmPassword('');
                }}
              >
                <Text style={{ fontSize: 13, color: '#66716B' }}>
                  {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
                  <Text style={{ fontWeight: '700', color: '#146C43', textDecorationLine: 'underline' }}>
                    {mode === 'login' ? 'Create one now' : 'Sign In here'}
                  </Text>
                </Text>
              </Pressable>
            </View>
          </RNView>
        </RNView>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// =========================================================================
// STYLESHEET (Exact Match to Web Design Tokens & Reference Screenshots)
// =========================================================================

const styles = StyleSheet.create({
  appRoot: {
    flex: 1,
    backgroundColor: '#F6F8FA',
  },
  appShell: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: '#F6F8FA',
  },
  contentBody: {
    paddingBottom: 156,
    backgroundColor: '#F6F8FA',
    flexGrow: 1,
  },
  topNavFloatWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 9999,
    backgroundColor: 'transparent',
    borderBottomWidth: 0,
    shadowColor: 'transparent',
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  dashboardHeroGradientWrap: {
    paddingTop: 12,
    paddingBottom: 6,
    backgroundColor: '#F6F8FA',
  },
  screenGradientHeaderWrap: {
    paddingTop: 12,
    paddingBottom: 10,
    backgroundColor: '#F6F8FA',
  },
  screenBodyContainer: {
    width: '100%',
    alignSelf: 'center',
    gap: 14,
    paddingTop: 4,
    backgroundColor: '#F6F8FA',
  },
  screenHeaderTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 4,
  },
  screenGradientHeading: {
    fontSize: 22,
    fontWeight: '900',
    color: '#111827',
    letterSpacing: -0.3,
  },
  screenGradientSubheading: {
    fontSize: 13,
    fontWeight: '400',
    color: '#66716B',
    lineHeight: 18,
    marginTop: 2,
  },
  headerActionWhiteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 8,
    shadowColor: '#0A4E27',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 2,
  },
  headerActionWhiteBtnText: {
    color: '#0E8A42',
    fontSize: 12.5,
    fontWeight: '800',
  },
  headerActionGlassBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.48)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  headerActionGlassBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },

  headerStatusBadgeDark: {
    backgroundColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  headerStatusBadgeDarkText: {
    color: '#0F172A',
    fontSize: 10.5,
    fontWeight: '800',
  },
  headerGlassBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.45)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  headerGlassBadgeText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '800',
  },

  // Page Header (fallback / nested)
  pageHeading: { fontSize: 22, fontWeight: '900', color: '#111827', letterSpacing: -0.3, marginBottom: 4 },
  pageSubheading: { fontSize: 13, color: '#66716B', lineHeight: 18, marginBottom: 12 },

  // TopBar
  topBar: {
    minHeight: TOP_BAR_MIN_HEIGHT,
    backgroundColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    zIndex: 9999,
    borderBottomWidth: 0,
    shadowColor: 'transparent',
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  darkNavigationSurface: {
    backgroundColor: '#141715',
    borderColor: '#252B27',
  },
  menuSquircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: 'rgba(229, 231, 235, 0.9)',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 5.5,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 8,
    zIndex: 10000,
  },
  darkMenuStroke: {
    backgroundColor: '#FFFFFF',
  },
  menuBar: {
    width: 17,
    height: 2.3,
    backgroundColor: '#000000',
    borderRadius: 2,
  },
  navSearchBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navAvatarBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 2,
  },
  navAvatarImg: {
    width: 44,
    height: 44,
    borderRadius: 14,
  },
  navAvatarInitialBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#E6F4EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navAvatarInitialText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#000000',
  },
  profileAvatarLargeContainer: {
    position: 'relative',
    width: 64,
    height: 64,
  },
  profileAvatarLargeImg: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#E5E7EB',
  },
  avatarEditBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    backgroundColor: '#146C43',
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnChangeAvatarPill: {
    marginTop: 6,
    alignSelf: 'flex-start',
    backgroundColor: '#EBF5EE',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#A3D9B8',
  },
  btnChangeAvatarPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#000000',
  },
  addressCardInner: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    padding: 14,
  },
  btnSmallSecondary: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: '#F3F5F4',
    borderWidth: 1,
    borderColor: '#D9E2DC',
  },
  btnSmallSecondaryText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#111827',
  },
  dashboardBrandRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dashboardBrand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dashboardBrandIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: '#146C43', alignItems: 'center', justifyContent: 'center' },
  dashboardBrandLogo: { width: 46, height: 46 },
  dashboardBrandName: { fontSize: 18, fontWeight: '900', letterSpacing: 1.1, color: '#111827' },
  dashboardBrandSubtitle: { fontSize: 8, fontWeight: '700', letterSpacing: 0.6, color: '#66716B', marginTop: 2 },
  dashboardGreetingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  dashboardGreeting: { flexShrink: 1, fontSize: 19, fontWeight: '800', color: '#111827', letterSpacing: -0.2 },
  dashboardVerifiedBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 6, borderRadius: 14, backgroundColor: '#EAF4ED' },
  dashboardVerifiedText: { fontSize: 10.5, fontWeight: '700', color: '#000000' },
  topBarBrand: { flex: 1, alignItems: 'center', justifyContent: 'center', minWidth: 0, paddingHorizontal: 2 },
  topBarBrandName: { fontSize: 21, fontWeight: '900', color: '#146C43', letterSpacing: 1.0, lineHeight: 24 },
  topBarBrandSubtitle: { fontSize: 8.5, fontWeight: '800', color: '#66716B', letterSpacing: 0.45, lineHeight: 11, textAlign: 'center', flexShrink: 1 },
  topBarLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  hamburgerBtn: {
    padding: 6,
    marginRight: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBarLogo: { width: 32, height: 32 },
  topBarTitle: { fontSize: 13, fontWeight: '800', color: '#111827', maxWidth: 130, lineHeight: 15 },
  topBarRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  topBarActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  topBarIconBtn: { width: 34, height: 38, alignItems: 'center', justifyContent: 'center' },
  notificationBadge: { position: 'absolute', top: 0, right: -1, minWidth: 15, height: 15, paddingHorizontal: 3, borderRadius: 8, backgroundColor: '#E5484D', alignItems: 'center', justifyContent: 'center' },
  notificationBadgeText: { color: '#FFFFFF', fontSize: 8, fontWeight: '800' },
  medicineServiceChip: { height: 32, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, borderRadius: 16, backgroundColor: '#EAF4ED', borderWidth: 1, borderColor: '#D5E4D9' },
  medicineServiceText: { color: '#000000', fontSize: 11, fontWeight: '800' },
  locationChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#F6F8FA',
    borderWidth: 1,
    borderColor: '#E3E9E5',
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 6,
    flex: 1,
    minWidth: 80,
  },
  locationChipDot: { color: '#000000', fontSize: 13, fontWeight: '900' },
  locationChipText: { fontSize: 10, fontWeight: '600', color: '#66716B' },
  locationChipSubtext: { fontSize: 11, fontWeight: '800', color: '#26332C', marginTop: 1 },
  notifBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  notifBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    backgroundColor: '#dc2626',
    borderRadius: 9,
    minWidth: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  notifBadgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800' },
  userAvatarPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F3F5F4',
    borderWidth: 1,
    borderColor: '#D9E2DC',
    borderRadius: 20,
    paddingVertical: 3,
    paddingLeft: 3,
    paddingRight: 8,
    maxWidth: 80,
  },
  userAvatarCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#006241',
    alignItems: 'center',
    justifyContent: 'center',
  },
  userAvatarText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  userAvatarName: { fontSize: 11, fontWeight: '700', color: '#111827' },

  // Location Context Card (Image 1 match)
  locationContextCard: {
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#86efac',
    borderRadius: 12,
    padding: 14,
    gap: 10,
  },
  locationIconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#dcfce7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deliveringToTitle: { fontSize: 13, fontWeight: '800', color: '#111827', lineHeight: 17 },
  deliveringToSub: { fontSize: 11.5, color: '#4B5563', marginTop: 2, lineHeight: 16 },
  btnChangeLocation: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D9E2DC',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  btnChangeLocationText: { fontSize: 12, fontWeight: '700', color: '#111827' },

  // Search Bar
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D9E2DC',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: { flex: 1, fontSize: 13, color: '#111827' },

  // Filter Pills (Image 1, 2, 3 match)
  areaFilterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D9E2DC',
  },
  areaFilterPillActive: { backgroundColor: '#146C43', borderColor: '#146C43' },
  areaFilterPillText: { fontSize: 12, fontWeight: '600', color: '#66716B' },
  areaFilterPillTextActive: { color: '#FFFFFF', fontWeight: '800' },

  // Pharmacy Card (Image 1 match)
  pharmacyCardModern: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D9E2DC',
    borderRadius: 14,
    padding: 16,
    gap: 12,
    position: 'relative',
  },
  pharmacyCardModernSelected: { borderColor: '#146C43', borderWidth: 1.8 },
  selectedPillTag: {
    position: 'absolute',
    top: -10,
    right: 14,
    backgroundColor: '#146C43',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    zIndex: 10,
  },
  selectedPillTagText: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '800', letterSpacing: 0.5 },
  pharmacyIconBox: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pharmacyIconBoxSelected: { backgroundColor: '#EBF5EE' },
  pharmacyCardName: { fontSize: 16, fontWeight: '800', color: '#111827' },
  verifiedLicenseBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ecfdf5',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  verifiedLicenseBadgeText: { fontSize: 10.5, fontWeight: '700', color: '#000000' },
  pharmacyDistanceText: { fontSize: 11, color: '#8F9A94' },
  pharmacyMetaBox: {
    backgroundColor: '#f9fbf9',
    borderRadius: 10,
    padding: 12,
    gap: 6,
  },
  pharmacyMetaLineText: { fontSize: 12, color: '#66716B' },
  btnUploadRxOutline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D9E2DC',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  btnUploadRxOutlineText: { fontSize: 12.5, fontWeight: '700', color: '#000000' },
  btnSelectThisPharmacy: {
    width: '100%',
    borderWidth: 1,
    borderColor: '#146C43',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  btnSelectThisPharmacyText: { fontSize: 13, fontWeight: '800', color: '#000000' },

  // Medicine Requests Screen (Image 2 & 4 match)
  btnNewMedicineRequest: {
    backgroundColor: '#146C43',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignSelf: 'flex-start',
    marginBottom: 4,
  },
  btnNewMedicineRequestText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  requestCardModern: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D9E2DC',
    borderRadius: 14,
    padding: 16,
    gap: 10,
  },
  requestCardModernEstimated: {
    borderWidth: 2,
    borderColor: '#f59e0b',
  },
  requestCardPublicId: { fontSize: 16, fontWeight: '900', color: '#000000' },
  statusBadgeCapsule: { borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 },
  statusBadgeCapsuleText: { fontSize: 10, fontWeight: '800' },
  badgeEstimated: { backgroundColor: '#FEF9E7', borderWidth: 1, borderColor: '#F6E3B4' },
  textEstimated: { color: '#B7791F', fontSize: 10, fontWeight: '800' },
  badgeReviewing: { backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#cbd5e1' },
  textReviewing: { color: '#475569', fontSize: 10, fontWeight: '800' },
  badgeNeedsDetails: { backgroundColor: '#FDE8E8', borderWidth: 1, borderColor: '#F8B4B4' },
  textNeedsDetails: { color: '#C53030', fontSize: 10, fontWeight: '800' },
  badgeRxAttached: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ecfdf5',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  badgeRxAttachedText: { fontSize: 10.5, fontWeight: '700', color: '#000000' },
  requestCardSub: { fontSize: 11.5, color: '#66716B', marginTop: 2 },
  estimatedPayableAmount: { fontSize: 18, fontWeight: '900', color: '#000000' },
  clarificationAlertBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 8,
    padding: 10,
  },
  clarificationAlertText: { fontSize: 11.5, color: '#991b1b', flex: 1, lineHeight: 16 },
  requestItemsBox: {
    backgroundColor: '#f9fbf9',
    borderRadius: 8,
    padding: 10,
    gap: 4,
  },
  requestItemLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  requestItemLineDesc: { fontSize: 12.5, color: '#111827', flex: 1 },
  requestItemLineQty: { fontSize: 12.5, fontWeight: '800', color: '#111827' },
  requestActionRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 4 },
  btnReviewEstimateDecide: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#d97706',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  btnReviewEstimateDecideText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  btnCancelRequestOutline: {
    borderWidth: 1,
    borderColor: '#C53030',
    backgroundColor: '#FFFFFF',
    borderRadius: 11,
    minHeight: 42,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnCancelRequestOutlineText: { color: '#C53030', fontSize: 12.5, fontWeight: '700' },
  btnAskSupportOutline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#D9E2DC',
    backgroundColor: '#FFFFFF',
    borderRadius: 11,
    minHeight: 42,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  btnAskSupportOutlineText: { color: '#000000', fontSize: 12.5, fontWeight: '700' },

  // Customer Profile & Settings (Image 5 match)
  profileAvatarLarge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#146C43',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileAvatarLargeText: { fontSize: 26, fontWeight: '900', color: '#FFFFFF' },
  profileNameTitle: { fontSize: 18, fontWeight: '800', color: '#111827' },
  profileRoleSubtitle: { fontSize: 12.5, color: '#8F9A94', marginTop: 2 },
  btnSaveProfile: {
    backgroundColor: '#3FC026',
    borderRadius: 12,
    minHeight: 44,
    paddingVertical: 11,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  btnSaveProfileText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  signOutCardRow: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D9E2DC',
    borderRadius: 14,
    padding: 18,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  signOutCardTitle: { fontSize: 14, fontWeight: '800', color: '#C53030' },
  signOutCardSub: { fontSize: 11.5, color: '#8F9A94', marginTop: 2 },
  btnSignOutOutline: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#F8B4B4',
    backgroundColor: '#FDE8E8',
  },
  btnSignOutOutlineText: { color: '#C53030', fontSize: 12.5, fontWeight: '800' },

  // Drawer
  drawerOverlay: { flex: 1, flexDirection: 'row' },
  drawerBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  drawerSheet: { width: 280, backgroundColor: '#FFFFFF', height: '100%', borderRightWidth: 1, borderRightColor: '#D9E2DC', paddingTop: 16 },
  drawerHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#D9E2DC' },
  drawerBrandTitle: { fontSize: 16, fontWeight: '900', color: '#000000', letterSpacing: 1 },
  drawerBrandSub: { fontSize: 11, color: '#66716B' },
  drawerCloseBtn: { padding: 4 },
  drawerMenuContent: { paddingVertical: 8 },
  drawerItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 16, gap: 12 },
  drawerItemActive: { backgroundColor: '#EBF5EE', borderLeftWidth: 3, borderLeftColor: '#146C43' },
  drawerItemIcon: { width: 22, alignItems: 'center' },
  drawerItemLabel: { fontSize: 13, fontWeight: '600', color: '#111827', flex: 1 },
  drawerItemLabelActive: { color: '#000000', fontWeight: '800' },
  drawerItemBadge: { backgroundColor: '#C53030', borderRadius: 10, paddingHorizontal: 6, paddingVertical: 2 },
  drawerItemBadgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  drawerFooter: { flexDirection: 'row', alignItems: 'center', padding: 16, borderTopWidth: 1, borderTopColor: '#D9E2DC', backgroundColor: '#F5F7F6' },
  drawerUserAvatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#146C43', alignItems: 'center', justifyContent: 'center' },
  drawerUserAvatarText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  drawerUserName: { fontSize: 12.5, fontWeight: '700', color: '#111827' },
  drawerUserRole: { fontSize: 10.5, color: '#66716B' },
  drawerSignOutBtn: { padding: 6 },

  // Hero Card
  heroBanner: {
    backgroundColor: '#EAF4ED',
    borderRadius: 20,
    padding: 17,
    gap: 10,
    borderWidth: 1,
    borderColor: '#D5E4D9',
  },
  heroTag: { alignSelf: 'flex-start', backgroundColor: '#D5EBDD', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 5 },
  heroTagText: { color: '#000000', fontSize: 9, fontWeight: '800', letterSpacing: 0.5 },
  heroTitle: { color: '#111827', fontSize: 22, fontWeight: '800', lineHeight: 28 },
  heroDesc: { color: '#526158', fontSize: 12.5, lineHeight: 18 },
  heroBtnRow: { flexDirection: 'row', gap: 9, marginTop: 3 },
  heroPrimaryButton: { flex: 1.3, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: '#146C43', borderRadius: 10, paddingHorizontal: 9, paddingVertical: 11 },
  heroPrimaryButtonText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  heroSecondaryButton: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#C9DCD0', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 11 },
  heroSecondaryButtonText: { color: '#000000', fontSize: 11.5, fontWeight: '800' },

  // Alerts
  actionAlertWarning: {
    backgroundColor: '#FFFDF0',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 20,
    padding: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  actionAlertWarningDark: {
    backgroundColor: '#141715',
    borderColor: '#252B27',
  },
  alertCardTopRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  alertIconBoxWarning: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertIconBoxWarningDark: {
    backgroundColor: '#2E2A14',
  },
  actionAlertDanger: { backgroundColor: '#fff5f5', borderWidth: 1, borderColor: '#fecaca', borderRadius: 16, padding: 14 },
  alertIconBoxDanger: { width: 38, height: 38, borderRadius: 10, backgroundColor: '#fee2e2', alignItems: 'center', justifyContent: 'center' },
  alertHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  alertTitleGroup: { flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1, minWidth: 180 },
  alertTitle: { fontSize: 15, fontWeight: '800', color: '#111827', lineHeight: 20 },
  alertTitleOrderId: { fontSize: 15, fontWeight: '800', color: '#111827', marginTop: 2, lineHeight: 20 },
  amberBadge: { backgroundColor: '#FCE8D5', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  amberBadgeText: { color: '#9A5B25', fontSize: 9.5, fontWeight: '700' },
  redBadge: { backgroundColor: '#fee2e2', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  redBadgeText: { color: '#b91c1c', fontSize: 9.5, fontWeight: '700' },
  alertDesc: { fontSize: 12.5, color: '#64748B', marginTop: 6, lineHeight: 18 },
  btnAlertActionAmber: {
    backgroundColor: '#4AB66A',
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 16,
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  btnAlertActionAmberText: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '700' },
  btnAlertActionRed: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#C53030', borderRadius: 8, paddingVertical: 8, paddingHorizontal: 12, marginTop: 10 },
  btnAlertActionRedText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },

  // Live Delivery
  liveDeliveryCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D9E2DC', borderRadius: 14, padding: 14 },
  liveDeliveryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  liveDeliveryIconBox: { width: 34, height: 34, borderRadius: 8, backgroundColor: '#EBF5EE', alignItems: 'center', justifyContent: 'center' },
  liveDeliveryTitle: { fontSize: 13.5, fontWeight: '800', color: '#111827' },
  liveDeliverySub: { fontSize: 11, color: '#66716B', marginTop: 2 },
  outForDeliveryBadge: { backgroundColor: '#E6F6EC', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1, borderColor: '#B8E4C7' },
  outForDeliveryBadgeText: { color: '#000000', fontSize: 10, fontWeight: '800' },
  pipelineTrack: { flexDirection: 'row', gap: 4, marginVertical: 12 },
  pipelineBar: { flex: 1, height: 4, backgroundColor: '#D9E2DC', borderRadius: 2 },
  pipelineBarDone: { backgroundColor: '#146C43' },
  liveDeliveryFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 4 },
  riderDetailText: { fontSize: 11, color: '#111827' },
  btnViewTracking: { borderWidth: 1, borderColor: '#146C43', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  btnViewTrackingText: { color: '#000000', fontSize: 11, fontWeight: '800' },

  // White Card
  whiteCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D9E2DC', borderRadius: 16, padding: 18 },
  notificationCardHeader: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  notificationCardTitle: { flex: 1, minWidth: 0, fontSize: 13.5, fontWeight: '800', color: '#111827' },
  notificationCardTime: { flexShrink: 0, fontSize: 11, color: '#8F9A94' },
  cardHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  cardHeaderTitle: { fontSize: 14, fontWeight: '800', color: '#111827' },
  linkText: { fontSize: 12, fontWeight: '700', color: '#000000' },
  pharmacyDetailsBox: { backgroundColor: '#F5F7F6', borderRadius: 8, padding: 10, gap: 3 },
  pharmacyTitleName: { fontSize: 14, fontWeight: '800', color: '#000000' },
  licenseBadge: { backgroundColor: '#EBF5EE', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  licenseBadgeText: { fontSize: 9.5, fontWeight: '800', color: '#000000' },
  metaLineText: { fontSize: 11.5, color: '#66716B', marginTop: 2 },

  // Recent Orders
  recentOrderItem: { backgroundColor: '#F5F7F6', borderRadius: 8, padding: 10, gap: 2 },
  recentOrderPublicId: { fontSize: 13, fontWeight: '800', color: '#000000' },
  statusBadge: { backgroundColor: '#EBF5EE', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  statusBadgeText: { fontSize: 9.5, fontWeight: '800', color: '#000000' },
  recentOrderSub: { fontSize: 11, color: '#66716B' },

  // Categories Grid
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  categoryCardItem: { width: '48%', backgroundColor: '#F5F7F6', borderWidth: 1, borderColor: '#D9E2DC', borderRadius: 10, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 8 },
  categoryIconWrap: { width: 30, height: 30, borderRadius: 6, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  categoryCardLabel: { fontSize: 11.5, fontWeight: '700', color: '#111827', flex: 1 },

  // Inputs
  textInput: { height: 42, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D9E2DC', borderRadius: 8, paddingHorizontal: 12, fontSize: 13, color: '#111827' },
  textInputArea: { height: 80, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D9E2DC', borderRadius: 8, padding: 10, fontSize: 13, textAlignVertical: 'top', color: '#111827' },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: '#111827' },

  // Medicine Catalogue
  btnTopReviewDraft: { backgroundColor: '#146C43', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  btnTopReviewDraftText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  medicineCardModern: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D9E2DC', borderRadius: 12, padding: 14, gap: 4 },
  medCategoryTag: { backgroundColor: '#f4f9f6', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, alignSelf: 'flex-start' },
  medCategoryTagText: { fontSize: 11, color: '#000000', fontWeight: '700' },
  rxBadge: { backgroundColor: '#fee2e2', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  rxBadgeText: { color: '#991b1b', fontSize: 10, fontWeight: '800' },
  medicineNameTitle: { fontSize: 15.5, fontWeight: '800', color: '#111827', marginTop: 2 },
  medicineStrengthText: { fontSize: 12, color: '#66716B' },
  medicineGenericText: { fontSize: 11, color: '#8F9A94' },
  medicinePriceTag: { fontSize: 16, fontWeight: '900', color: '#000000', marginTop: 4 },
  medicineCardBottomRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#f5f8f5' },
  qtyStepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F0F6F2', borderRadius: 8, borderWidth: 1, borderColor: '#D9E2DC' },
  qtyStepperBtn: { paddingHorizontal: 10, paddingVertical: 6 },
  qtyStepperBtnText: { fontSize: 14, fontWeight: '800', color: '#000000' },
  qtyStepperCount: { fontSize: 13, fontWeight: '800', paddingHorizontal: 6, color: '#000000' },
  btnAddDraftBtn: { borderWidth: 1, borderColor: '#146C43', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 7 },
  btnAddDraftBtnText: { color: '#000000', fontSize: 12, fontWeight: '800' },
  floatingDraftCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#146C43',
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },
  btnClearDraft: { paddingHorizontal: 10, paddingVertical: 7, borderWidth: 1, borderColor: '#D9E2DC', borderRadius: 6 },
  btnClearDraftText: { fontSize: 12, color: '#66716B', fontWeight: '700' },
  btnProceedReview: { backgroundColor: '#146C43', borderRadius: 6, paddingHorizontal: 14, paddingVertical: 8 },
  btnProceedReviewText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },

  // Upload Rx
  prescriptionNoticeBox: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#86efac',
    borderRadius: 12,
    padding: 12,
  },
  prescriptionNoticeText: { fontSize: 12, color: '#000000', flex: 1, lineHeight: 16 },
  prescriptionDropzone: {
    borderStyle: 'dashed',
    borderWidth: 2,
    borderColor: '#93c5aa',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
  },
  dropzoneTitle: { fontSize: 15, fontWeight: '800', color: '#111827' },
  dropzoneSubtitle: { fontSize: 12, color: '#8F9A94' },
  btnSelectFileFileUp: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#146C43',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 9,
    marginTop: 8,
  },
  btnSelectFileFileUpText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  attachmentPreviewCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D9E2DC',
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  attachmentIconBox: { width: 44, height: 44, borderRadius: 8, backgroundColor: '#EBF5EE', alignItems: 'center', justifyContent: 'center' },
  attachmentFileName: { fontSize: 13, fontWeight: '800', color: '#111827' },
  attachmentFileSize: { fontSize: 11, color: '#000000', marginTop: 2 },
  removeFileLink: { fontSize: 12, fontWeight: '700', color: '#C53030' },

  // Request Review
  reviewSectionTag: { fontSize: 11, fontWeight: '800', color: '#000000', letterSpacing: 0.5 },
  requestReviewItemRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingVertical: 4 },
  requestReviewItemName: { fontSize: 13, fontWeight: '700', color: '#111827' },
  requestReviewItemSub: { fontSize: 11, color: '#8F9A94' },
  emptyCartNotice: { fontSize: 12, color: '#8F9A94', fontStyle: 'italic' },
  submissionNoticeBox: { backgroundColor: '#f9fbf9', borderWidth: 1, borderColor: '#D9E2DC', borderRadius: 10, padding: 12 },
  submissionNoticeText: { fontSize: 12, color: '#66716B', lineHeight: 16 },

  // Estimate Review
  estimateMetaCardsContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  estimateMetaCardItem: { flex: 1, minWidth: 96, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D9E2DC', borderRadius: 10, padding: 10 },
  estimateMetaCardLabel: { fontSize: 10, color: '#8F9A94' },
  estimateMetaCardVal: { fontSize: 12.5, fontWeight: '800', color: '#111827', marginTop: 2 },
  estimateMetaCardSub: { fontSize: 10, color: '#66716B', marginTop: 1 },
  pharmacistAdviceBox: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: '#fefce8',
    borderWidth: 1,
    borderColor: '#fef08a',
    borderRadius: 12,
    padding: 12,
  },
  estimateItemCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D9E2DC', borderRadius: 10, padding: 10 },
  estimateItemTitle: { fontSize: 13, fontWeight: '800', color: '#111827' },
  estimateItemGeneric: { fontSize: 11, color: '#66716B', marginTop: 2 },
  estimateItemTotalAmount: { fontSize: 14, fontWeight: '900', color: '#000000' },
  alternativeBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#fef3c7', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2, alignSelf: 'flex-start', marginTop: 2 },
  alternativeBadgeText: { fontSize: 10, fontWeight: '800', color: '#92400e' },
  unavailableBadge: { backgroundColor: '#fee2e2', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2, alignSelf: 'flex-start', marginTop: 2 },
  unavailableBadgeText: { fontSize: 10, fontWeight: '800', color: '#991b1b' },
  btnDecisionToggle: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, borderWidth: 1 },
  btnDecisionApproved: { backgroundColor: '#f0fdf4', borderColor: '#86efac' },
  btnDecisionDeclined: { backgroundColor: '#fee2e2', borderColor: '#fca5a5' },
  btnDecisionToggleText: { fontSize: 11, fontWeight: '800' },
  btnDangerOutline: {
    borderWidth: 1,
    borderColor: '#C53030',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    minHeight: 44,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnDangerOutlineText: { color: '#C53030', fontSize: 12.5, fontWeight: '800' },

  // Bill
  billLine: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  billLineLabel: { fontSize: 12, color: '#66716B' },
  billLineVal: { fontSize: 12, fontWeight: '700', color: '#111827' },
  billTotalLabel: { fontSize: 13.5, fontWeight: '800', color: '#111827' },
  billTotalVal: { fontSize: 16, fontWeight: '900', color: '#000000' },

  // Checkout Payment
  paymentMethodCard: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderWidth: 1, borderColor: '#D9E2DC', borderRadius: 8, marginTop: 8 },
  paymentMethodCardActive: { borderColor: '#146C43', backgroundColor: '#F0FDF4' },
  radioDot: { width: 16, height: 16, borderRadius: 8, borderWidth: 1.8, borderColor: '#146C43', alignItems: 'center', justifyContent: 'center' },
  radioDotInner: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#146C43' },
  paymentMethodTitle: { fontSize: 13, fontWeight: '800', color: '#111827' },
  paymentMethodSub: { fontSize: 11, color: '#66716B', marginTop: 2 },

  // Tracking
  riderAvatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#EBF5EE', alignItems: 'center', justifyContent: 'center' },
  riderNameTitle: { fontSize: 14, fontWeight: '800', color: '#111827' },
  btnCallRider: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#146C43', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  btnCallRiderText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  stepCircle: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.6, borderColor: '#D9E2DC', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', zIndex: 1 },
  stepCircleDone: { backgroundColor: '#146C43', borderColor: '#146C43' },
  stepNum: { fontSize: 11, color: '#66716B', fontWeight: '700' },
  stepLabel: { fontSize: 13, color: '#66716B' },

  // Addresses
  addressLineName: { fontSize: 14, fontWeight: '800', color: '#111827', marginTop: 2 },
  defaultBadge: { backgroundColor: '#EBF5EE', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  defaultBadgeText: { fontSize: 10, fontWeight: '800', color: '#000000' },
  btnSmallAdd: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderColor: '#146C43', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6 },
  btnSmallAddText: { color: '#000000', fontSize: 12, fontWeight: '800' },
  addressPickCard: { padding: 12, borderWidth: 1, borderColor: '#D9E2DC', borderRadius: 10, backgroundColor: '#FFFFFF' },
  addressPickCardActive: { borderColor: '#146C43', backgroundColor: '#F0FDF4' },

  // Support
  categoryDropdownRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  categoryDropdownChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6, borderWidth: 1, borderColor: '#D9E2DC', backgroundColor: '#FFFFFF' },
  categoryDropdownChipActive: { backgroundColor: '#EBF5EE', borderColor: '#146C43' },
  categoryDropdownChipText: { fontSize: 11, fontWeight: '700', color: '#66716B' },
  categoryDropdownChipTextActive: { color: '#000000' },

  // Common Buttons
  btnPrimarySolid: {
    backgroundColor: '#3FC026',
    borderRadius: 12,
    minHeight: 44,
    paddingVertical: 11,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  btnPrimarySolidText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
  btnSecondary: {
    borderWidth: 1,
    borderColor: '#D9E2DC',
    borderRadius: 12,
    minHeight: 44,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  btnSecondaryText: { color: '#111827', fontSize: 13, fontWeight: '700' },
  btnDanger: {
    backgroundColor: '#C53030',
    borderRadius: 12,
    minHeight: 44,
    paddingVertical: 11,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnDangerText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },

  // Notices
  floatingNoticeContainer: {
    position: 'absolute',
    zIndex: 50,
    gap: 6,
  },
  successNotice: {
    backgroundColor: '#EBF5EE',
    borderLeftWidth: 4,
    borderLeftColor: '#146C43',
    padding: 10,
    borderRadius: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 5,
  },
  successNoticeText: { color: '#000000', fontSize: 12, fontWeight: '700', flex: 1 },
  errorNotice: {
    backgroundColor: '#FEE2E2',
    borderLeftWidth: 4,
    borderLeftColor: '#C53030',
    padding: 10,
    borderRadius: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 5,
  },
  errorNoticeText: { color: '#991B1B', fontSize: 12, fontWeight: '700', flex: 1 },
  errorText: { color: '#C53030', fontSize: 12, fontWeight: '700' },

  // Floating Pill Bottom Navigation Bar
  bottomNavFloatWrap: {
    position: 'absolute',
    bottom: 18,
    left: 14,
    right: 14,
    alignItems: 'center',
    zIndex: 50,
  },
  bottomNav: {
    width: '100%',
    maxWidth: 540,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingHorizontal: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
    elevation: 14,
  },
  darkBottomNavSurface: {
    backgroundColor: '#262626',
    borderColor: '#3A3A3A',
    shadowColor: '#000000',
  },
  bottomNavBtn: { flex: 1, flexBasis: 0, minWidth: 0, height: '100%', alignItems: 'center', justifyContent: 'center', gap: 4 },
  bottomNavIconSlot: { height: 24, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  bottomNavIconImg: { width: 28, height: 28 },
  bottomNavIconImgActive: { transform: [{ scale: 1.1 }], opacity: 1 },
  bottomNavIconImgInactive: { opacity: 0.82 },
  bottomNavBadge: {
    position: 'absolute',
    top: -4,
    right: -10,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#4AB66A',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  bottomNavBadgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '900' },
  bottomNavLabel: { fontSize: 11, lineHeight: 14, color: '#64748B', fontWeight: '600' },
  bottomNavLabelActive: { color: '#4AB66A', fontWeight: '700' },
  bottomNavUploadBtn: { flex: 1, flexBasis: 0, minWidth: 0, height: '100%', alignItems: 'center', overflow: 'visible' },
  bottomNavUploadImgWrap: {
    position: 'absolute',
    top: -18,
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#00C49A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
  bottomNavUploadImgWrapActive: {
    transform: [{ scale: 1.07 }],
  },
  bottomNavUploadImg: { width: 52, height: 52 },
  bottomNavUploadCircle: { width: 48, height: 48, marginTop: -25, borderRadius: 24, backgroundColor: '#146C43', borderWidth: 4, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', shadowColor: '#146C43', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.2, shadowRadius: 5, elevation: 5 },
  bottomNavUploadCircleActive: { backgroundColor: '#0E5434' },
  bottomNavUploadLabel: { position: 'absolute', bottom: 12, fontSize: 11, lineHeight: 14, color: '#64748B', fontWeight: '700' },

  // Modals
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modalOverlayCenter: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalSheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 18, borderTopRightRadius: 18, maxHeight: '85%', paddingBottom: 24 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#D9E2DC' },
  modalHeaderTitle: { fontSize: 15, fontWeight: '800', color: '#111827' },
  confirmBox: { width: '85%', backgroundColor: '#FFFFFF', borderRadius: 14, padding: 20 },
  confirmTitle: { fontSize: 16, fontWeight: '800', color: '#111827' },
  confirmDesc: { fontSize: 13, color: '#66716B', marginTop: 6, lineHeight: 18 },

  // Auth Screen
  authContainer: { flex: 1, backgroundColor: '#FFFFFF' },
  authScroll: { flexGrow: 1, backgroundColor: '#FFFFFF' },
  authGradientHeader: {
    position: 'relative',
    alignItems: 'center',
    paddingBottom: 38,
    marginBottom: -10,
    backgroundColor: '#FFFFFF',
  },
  authLogoBadge: {
    width: 68,
    height: 68,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 12,
    shadowColor: '#0A4E27',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 4,
  },
  btnUseLocation: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#EBF5EE',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#146C43',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  btnUseLocationText: {
    color: '#000000',
    fontWeight: '800',
    fontSize: 14,
  },
  locationBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  locationBannerText: {
    color: '#000000',
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  authCenterCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E5EDE8',
    gap: 12,
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    shadowColor: '#104D35',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  authLogo: { width: 58, height: 58, alignSelf: 'center' },
  authBrandTitle: {
    fontSize: 25,
    fontWeight: '900',
    color: '#FFFFFF',
    textAlign: 'center',
    letterSpacing: 1.2,
    textShadowColor: 'rgba(0, 60, 22, 0.16)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  authBrandSub: {
    fontSize: 12.5,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.94)',
    textAlign: 'center',
    marginTop: 2,
  },
  authToggleRow: { flexDirection: 'row', backgroundColor: '#F5F7F6', borderRadius: 8, padding: 3 },
  authToggleBtn: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 6 },
  authToggleBtnActive: { backgroundColor: '#FFFFFF' },
  authToggleText: { fontSize: 12.5, fontWeight: '700', color: '#66716B' },
  authToggleTextActive: { color: '#000000' },
  authRegBanner: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, backgroundColor: '#F8FAF9', borderRadius: 10, borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 2 },
  authRegBadge: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#E8F5ED', alignItems: 'center', justifyContent: 'center' },
  authRegBadgeText: { fontSize: 11, fontWeight: '800', color: '#000000' },
  authRegBannerTitle: { fontSize: 13, fontWeight: '800', color: '#182C28' },
  authRegBannerSub: { fontSize: 10.5, color: '#64748B' },
  authHintText: { fontSize: 10.5, color: '#64748B', lineHeight: 14 },
  authSuccessText: { fontSize: 11.5, fontWeight: '700', color: '#000000' },
  authBtnSecondary: { height: 42, paddingHorizontal: 14, borderRadius: 8, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#D9E2DC', alignItems: 'center', justifyContent: 'center' },
  authBtnSecondaryText: { fontSize: 12, fontWeight: '700', color: '#111827' },
  authVerifyCard: {
    backgroundColor: '#F8FAF9',
    borderWidth: 1.5,
    borderColor: '#D9E5DE',
    borderRadius: 12,
    padding: 12,
    gap: 10,
    marginTop: 4,
  },
  authVerifyCardVerified: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    borderRadius: 12,
    padding: 12,
    gap: 4,
    marginTop: 4,
  },
  authVerifyTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#000000',
  },
  authVerifySentBadge: {
    backgroundColor: '#E8F5ED',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  authVerifySentBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#000000',
  },
  authVerifyDesc: {
    fontSize: 11,
    color: '#4B5563',
    lineHeight: 15,
  },
  authToggleCodeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#000000',
    textDecorationLine: 'underline',
  },
  authOtpInputWrap: {
    gap: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    borderStyle: 'dashed',
  },
  authOtpInput: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 4,
    textAlign: 'center',
    backgroundColor: '#FFFFFF',
    color: '#000000',
  },
  authBtnVerify: {
    height: 42,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: '#155E42',
    alignItems: 'center',
    justifyContent: 'center',
  },
  authBtnVerifyText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  areaQuickPill: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 99,
    backgroundColor: '#F3F5F4',
    borderWidth: 1,
    borderColor: '#D9E2DC',
  },
  areaQuickPillActive: {
    backgroundColor: '#146C43',
    borderColor: '#146C43',
  },
  areaQuickPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4B5563',
  },
  areaQuickPillTextActive: {
    color: '#FFFFFF',
  },

  // Screenshot UI additions & overrides
  heroActionCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  heroActionCardText: {
    color: '#007a50',
    fontSize: 11.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  btnNewRequestTop: {
    backgroundColor: '#007a50',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  btnNewRequestTopText: {
    color: '#ffffff',
    fontSize: 12.5,
    fontWeight: '700',
  },
  badgeCashOnDelivery: {
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fde68a',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  textCashOnDelivery: {
    color: '#b45309',
    fontSize: 9.5,
    fontWeight: '700',
  },
  btnOrderActionOutline: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  btnOrderActionOutlineText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1e293b',
  },
  btnChooseMedicines: {
    flex: 1,
    backgroundColor: '#007a50',
    borderRadius: 8,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnChooseMedicinesText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  alertTitleDanger: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#991b1b',
    flex: 1,
  },
  bottomNavBtnActive: {
    borderWidth: 2,
    borderColor: '#0f172a',
    borderRadius: 12,
    paddingVertical: 4,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  dashedRxPromptCard: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#86EFAC',
    borderRadius: 14,
    padding: 16,
  },
  rxPromptIconBox: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rxPromptTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#000000',
  },
  rxPromptSub: {
    fontSize: 12,
    color: '#4B6357',
    marginTop: 2,
    lineHeight: 16,
  },
  btnSelectRxOutline: {
    flex: 1,
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#3FC026',
    borderRadius: 11,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  btnSelectRxOutlineText: {
    color: '#000000',
    fontSize: 12.5,
    fontWeight: '800',
  },
  btnSelectRxFull: {
    flex: 1,
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#3FC026',
    borderRadius: 11,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  btnSelectRxFullText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },

  // =========================================================================
  // NEW HOME PAGE 3-CARD HERO DESIGN (Matching Image 1 Reference)
  // =========================================================================
  homeCardLeftCol: {
    flex: 1,
    justifyContent: 'center',
    gap: 12,
    zIndex: 2,
  },
  bannerDotsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  bannerDot: {
    height: 7,
    borderRadius: 3.5,
  },
  bannerDotActive: {
    width: 14,
    backgroundColor: '#4AB66A',
  },
  bannerDotInactive: {
    width: 7,
    backgroundColor: '#D1D5DB',
  },
  bannerDotInactiveDark: {
    backgroundColor: '#374151',
  },
  homeBlueCard: {
    backgroundColor: '#0284C7',
    borderRadius: 22,
    width: '100%',
    aspectRatio: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    overflow: 'hidden',
    shadowColor: '#0369A1',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 16,
    elevation: 6,
  },
  homeBlueCardAccent: {
    position: 'absolute',
    right: -32,
    top: -42,
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: 'rgba(56, 189, 248, 0.45)',
  },
  homeBlueCardAccent2: {
    position: 'absolute',
    right: 36,
    bottom: -60,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(125, 211, 252, 0.28)',
  },
  homeBlueCardTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
    lineHeight: 30,
    letterSpacing: -0.4,
  },
  homeBlueCardPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
  },
  homeBlueCardPillText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  homeBlueCardImg: {
    width: 122,
    height: 122,
    zIndex: 2,
  },

  homeLavenderCard: {
    backgroundColor: '#E9DFFF',
    borderRadius: 22,
    paddingVertical: 18,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    overflow: 'hidden',
    minHeight: 142,
    shadowColor: '#5B21B6',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 3,
  },
  homeLavenderAccent: {
    position: 'absolute',
    right: -25,
    bottom: -40,
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: 'rgba(196, 181, 253, 0.45)',
  },
  homeLavenderTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1E1B4B',
    lineHeight: 28,
    letterSpacing: -0.3,
  },
  homePurpleUploadBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#5B21B6',
    borderRadius: 22,
    paddingHorizontal: 22,
    paddingVertical: 9,
    shadowColor: '#4C1D95',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 4,
  },
  homePurpleUploadBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  homeLavenderImg: {
    width: 108,
    height: 108,
    zIndex: 2,
  },

  homeUploadBanner: {
    minHeight: 168,
    borderRadius: 24,
    paddingVertical: 18,
    paddingLeft: 20,
    paddingRight: 10,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
    backgroundColor: '#52AB69',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 4,
  },
  homeUploadBannerDark: {
    backgroundColor: '#52AB69',
  },
  homeUploadBannerAccent: {
    position: 'absolute',
    right: -48,
    top: -48,
    bottom: -48,
    width: 255,
    borderRadius: 150,
    backgroundColor: 'rgba(255, 255, 255, 0.13)',
  },
  homeUploadBannerAccentDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.13)',
  },
  homeUploadBannerContent: {
    flex: 1,
    minWidth: 0,
    alignItems: 'flex-start',
    zIndex: 2,
  },
  homeUploadBannerTitle: {
    color: '#FFFFFF',
    fontSize: 23,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  homeUploadBannerSubtitle: {
    color: 'rgba(255, 255, 255, 0.94)',
    fontSize: 13.5,
    lineHeight: 19,
    fontWeight: '500',
    marginTop: 5,
    maxWidth: 215,
  },
  homeUploadBannerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    marginTop: 15,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  homeUploadBannerButtonText: {
    color: '#18422B',
    fontSize: 14.5,
    fontWeight: '800',
  },
  homeUploadBannerMotionArea: {
    width: 140,
    height: 114,
    marginLeft: 2,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
    zIndex: 1,
  },
  homeFeatureLinks: {
    flexDirection: 'column',
    gap: 12,
    marginBottom: 8,
  },
  homeFeatureLinksWide: {
    flexDirection: 'row',
  },
  homeFeatureLinkCard: {
    flex: 1,
    minHeight: 104,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 22,
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 9,
    elevation: 2,
  },
  homeFeatureIconWrap: {
    zIndex: 1,
    width: 50,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  homeFeatureIconImage: {
    width: 50,
    height: 56,
  },
  homeFeatureChevron: {
    width: 13,
    height: 13,
    borderTopWidth: 3,
    borderRightWidth: 3,
    borderColor: '#07850A',
    borderRadius: 1,
    transform: [{ rotate: '45deg' }],
    marginRight: 4,
    zIndex: 1,
  },
  homeFeatureDivider: {
    zIndex: 1,
    width: 2,
    height: 48,
    borderRadius: 1,
    backgroundColor: '#A7E8A1',
  },
  homeFeatureCopy: {
    zIndex: 1,
    flex: 1,
    minWidth: 0,
  },
  homeFeatureTitle: {
    color: '#111827',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  homeFeatureSubtitle: {
    color: '#4B5563',
    fontSize: 13,
    lineHeight: 17,
    marginTop: 3,
  },
  homeFeatureAccent: {
    position: 'absolute',
    top: -1,
    right: -1,
    bottom: -1,
    left: -1,
    zIndex: 0,
  },

  howItWorksCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingVertical: 13,
    paddingHorizontal: 14,
    shadowColor: '#111827',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  howItWorksHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  howItWorksHeaderIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#4AB66A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  howItWorksHeaderCopy: {
    flex: 1,
    minWidth: 0,
  },
  howItWorksTitle: {
    color: '#111111',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  howItWorksSubtitle: {
    color: '#4B5563',
    fontSize: 11.5,
    lineHeight: 16,
    marginTop: 1,
  },
  howItWorksSteps: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginTop: 13,
    gap: 2,
  },
  howItWorksStep: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
  },
  howItWorksStepIcon: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  howItWorksStepIconDark: {
    backgroundColor: 'rgba(74, 182, 106, 0.14)',
    borderColor: 'rgba(74, 182, 106, 0.35)',
  },
  howItWorksStepImg: {
    width: 34,
    height: 34,
  },
  howItWorksArrowWrap: {
    paddingTop: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  howItWorksStepLabel: {
    marginTop: 6,
    color: '#111111',
    fontSize: 10,
    lineHeight: 12.5,
    fontWeight: '700',
    textAlign: 'center',
  },

  onboardingHeaderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingVertical: 18,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  onboardingPinCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  onboardingTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#111827',
    textAlign: 'center',
  },
  onboardingSubtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: '#4B5563',
    textAlign: 'center',
    marginTop: 6,
  },
  onboardingDetectBtn: {
    minHeight: 54,
    borderRadius: 16,
    backgroundColor: '#ECFDF5',
    borderWidth: 1.5,
    borderColor: '#4AB66A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 16,
  },
  onboardingDetectBtnText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#111827',
  },
  onboardingStatusText: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 19,
    fontWeight: '600',
    color: '#111827',
  },
  onboardingErrorBox: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: 12,
    padding: 12,
  },
  onboardingErrorText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#B91C1C',
  },
  onboardingFormCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 16,
    gap: 14,
  },
  onboardingLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
  },
  onboardingLabelChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  onboardingLabelChipActive: {
    backgroundColor: '#4AB66A',
    borderColor: '#4AB66A',
  },
  onboardingLabelChipText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#111827',
  },
  onboardingLabelChipTextActive: {
    color: '#FFFFFF',
  },
  onboardingInput: {
    minHeight: 48,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15.5,
    color: '#111827',
  },
  onboardingSaveBtn: {
    minHeight: 54,
    borderRadius: 16,
    backgroundColor: '#4AB66A',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    marginTop: 4,
  },
  onboardingSaveBtnText: {
    color: '#FFFFFF',
    fontSize: 16.5,
    fontWeight: '800',
  },

  homeMintCard: {
    backgroundColor: '#C9F2E9',
    borderRadius: 22,
    paddingVertical: 16,
    paddingHorizontal: 18,
    overflow: 'hidden',
    shadowColor: '#0F766E',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 4,
  },
  homeMintAccent: {
    position: 'absolute',
    right: -30,
    top: -30,
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: 'rgba(255, 255, 255, 0.35)',
  },
  homeMintTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    zIndex: 2,
  },
  homeMintRiderWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  homeMintRiderImg: {
    width: 100,
    height: 100,
  },
  homeMintInfoCol: {
    flex: 1,
    gap: 5,
  },
  homeMintTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  homeMintStatusLine: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#1E293B',
  },
  homeMintEtaPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#22A06B',
    borderRadius: 14,
    paddingHorizontal: 11,
    paddingVertical: 4,
    marginVertical: 2,
  },
  homeMintEtaPillText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
  },
  homeMintRouteText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#334155',
  },
  homeMintFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    zIndex: 2,
  },
  homeMintViewStatusLink: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#334155',
    textDecorationLine: 'underline',
  },
  homeMintTrackBtn: {
    backgroundColor: '#0E8A5F',
    borderRadius: 22,
    paddingHorizontal: 20,
    paddingVertical: 9,
    shadowColor: '#065F46',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 6,
    elevation: 4,
  },
  homeMintTrackBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },

  // =========================================================================
  // NEW WELCOME & LOGIN PAGE DESIGN (Exact Match to Uploaded Reference)
  // =========================================================================
  welcomeRoot: {
    flex: 1,
    backgroundColor: '#DCECE3',
  },
  welcomeTopSection: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#DCECE3',
  },
  welcomeBrandHeader: {
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  welcomeLogoCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 9,
  },
  welcomeLogoImg: {
    width: 72,
    height: 72,
  },
  welcomeLogoCircleSm: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 6,
  },
  welcomeLogoImgSm: {
    width: 56,
    height: 56,
  },
  welcomeBrandTitle: {
    fontSize: 34,
    fontWeight: '900',
    color: '#000000',
    letterSpacing: 1.0,
    marginTop: 14,
  },
  welcomeBrandSub: {
    fontSize: 15,
    fontWeight: '500',
    color: '#1F2937',
    marginTop: 3,
  },
  welcomeSceneWrap: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'flex-end',
    overflow: 'hidden',
    marginBottom: -26,
  },
  welcomeSceneImg: {
    width: '100%',
    height: 260,
  },
  welcomeSheetOuter: {
    width: '100%',
    backgroundColor: 'transparent',
  },
  welcomeDomeMask: {
    width: '100%',
    height: 36,
    overflow: 'hidden',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  welcomeDomeCircle: {
    backgroundColor: '#FFFFFF',
  },
  welcomeBottomSheet: {
    backgroundColor: '#FFFFFF',
    marginTop: -1,
    paddingTop: 10,
    paddingBottom: 38,
    paddingHorizontal: 28,
    alignItems: 'center',
  },
  welcomeHeading: {
    fontSize: 31,
    fontWeight: '900',
    color: '#000000',
    letterSpacing: 0.6,
  },
  welcomeSubtitle: {
    fontSize: 14.5,
    color: '#1F2937',
    textAlign: 'center',
    lineHeight: 21,
    marginTop: 10,
    marginBottom: 26,
  },
  welcomeBtnStack: {
    width: '100%',
    maxWidth: 310,
    gap: 14,
  },
  welcomeBtnBlack: {
    width: '100%',
    height: 52,
    borderRadius: 26,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
    elevation: 4,
  },
  welcomeBtnBlackText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  welcomeBtnOutline: {
    width: '100%',
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.6,
    borderColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  welcomeBtnOutlineText: {
    color: '#000000',
    fontSize: 16,
    fontWeight: '700',
  },
  authScrollMint: {
    flexGrow: 1,
    backgroundColor: '#DCECE3',
  },
  authMintHeader: {
    alignItems: 'center',
    paddingBottom: 14,
    backgroundColor: '#DCECE3',
  },

  authCurvedSheet: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    marginTop: -1,
    paddingTop: 12,
    paddingBottom: 34,
  },

  // TopBar Notification Squircle (Floating translucent button at top-right)
  topBarNotifSquircle: {
    width: 44,
    height: 44,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: 'rgba(229, 231, 235, 0.9)',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 8,
    zIndex: 10000,
  },
  notificationBadgeCorner: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: '#E5484D',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  notificationDotGreen: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#4AB66A',
  },

  // Top-Left Menu Sheet (Image 4 Style)
  menuSheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(11, 22, 16, 0.55)',
    justifyContent: 'flex-end',
  },
  menuSheetBackdropTop: {
    height: 48,
    width: '100%',
  },
  menuSheetContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.14,
    shadowRadius: 18,
    elevation: 16,
  },
  menuSheetTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  menuSheetIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuSheetHelpBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.6,
    borderColor: '#64748B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuSheetHelpText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#475569',
  },
  menuSheetHeading: {
    fontSize: 28,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.5,
    marginBottom: 16,
  },
  menuSheetUserRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 6,
    marginBottom: 18,
  },
  menuSheetAvatarWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#E6F4EA',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#CDE6D6',
  },
  menuSheetAvatarImg: {
    width: 52,
    height: 52,
    borderRadius: 26,
  },
  menuSheetAvatarInitial: {
    fontSize: 20,
    fontWeight: '800',
    color: '#000000',
  },
  menuSheetUserHi: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  menuSheetUserSub: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
  },
  menuSheetPromoCard: {
    backgroundColor: '#163D2B',
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
    overflow: 'hidden',
    minHeight: 148,
    justifyContent: 'space-between',
  },
  menuSheetPromoArc1: {
    position: 'absolute',
    right: -24,
    top: -28,
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 18,
    borderColor: 'rgba(134, 239, 172, 0.14)',
  },
  menuSheetPromoArc2: {
    position: 'absolute',
    right: 36,
    bottom: -44,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(74, 222, 128, 0.12)',
  },
  menuSheetPromoWatermark: {
    position: 'absolute',
    right: 14,
    bottom: 10,
    width: 82,
    height: 82,
    opacity: 0.9,
  },
  menuSheetPromoDismiss: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 4,
  },
  menuSheetPromoTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  menuSheetPromoSub: {
    fontSize: 12.5,
    color: '#FFFFFF',
    opacity: 0.9,
    marginTop: 4,
    marginBottom: 16,
    maxWidth: '70%',
  },
  menuSheetPromoBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    paddingHorizontal: 20,
    paddingVertical: 9,
  },
  menuSheetPromoBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#111827',
  },
  menuSheetList: {
    backgroundColor: '#FFFFFF',
    flex: 1,
    justifyContent: 'space-between',
  },
  menuSheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    gap: 14,
  },
  menuSheetRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  menuSheetRowIcon: {
    width: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuSheetRowLabel: {
    flex: 1,
    fontSize: 15.5,
    fontWeight: '600',
    color: '#0F172A',
  },

  // Delivery Tracking Card (4-Step Timeline Reference Design)
  deliveryTrackCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingVertical: 14,
    paddingHorizontal: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  deliveryTrackTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  deliveryTrackHeaderText: {
    flex: 1,
    gap: 2,
  },
  deliveryTrackMascot: {
    width: 60,
    height: 48,
  },
  deliveryTrackTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#111827',
    letterSpacing: -0.2,
  },
  deliveryTrackSub: {
    fontSize: 12.5,
    fontWeight: '500',
    color: '#64748B',
  },
  deliveryTrackActionBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#E8F6EE',
    borderWidth: 1,
    borderColor: '#C6E8D5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deliveryTrackActionBtnDark: {
    backgroundColor: 'rgba(74, 182, 106, 0.16)',
    borderColor: 'rgba(74, 182, 106, 0.45)',
  },
  deliveryStepperWrap: {
    marginTop: 14,
    gap: 6,
  },
  deliveryStepperTrackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  deliveryStepCircleDone: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#4AB66A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deliveryStepCirclePending: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: '#D1D5DB',
    backgroundColor: '#FFFFFF',
  },
  deliveryStepCirclePendingDark: {
    borderColor: '#4B5563',
    backgroundColor: '#141715',
  },
  deliveryStepCircleActiveOuter: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2.5,
    borderColor: '#4AB66A',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deliveryStepCircleActiveInner: {
    width: 11,
    height: 11,
    borderRadius: 5.5,
    backgroundColor: '#4AB66A',
  },
  deliveryStepBar: {
    flex: 1,
    height: 2.5,
  },
  deliveryStepBarDone: {
    backgroundColor: '#4AB66A',
  },
  deliveryStepBarPending: {
    backgroundColor: '#E5E7EB',
  },
  deliveryStepBarPendingDark: {
    backgroundColor: '#2D3330',
  },
  deliveryStepperLabelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  deliveryStepLabel: {
    flex: 1,
    fontSize: 11,
    fontWeight: '500',
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 14,
  },
  deliveryStepLabelActive: {
    color: '#4AB66A',
    fontWeight: '700',
  },

  // Recent Orders Section (Reference Design)
  recentOrdersSection: {
    marginTop: 18,
    marginBottom: 6,
  },
  recentOrdersHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingHorizontal: 2,
  },
  recentOrdersTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  recentOrdersHeading: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  recentOrdersViewAll: {
    fontSize: 14,
    fontWeight: '700',
    color: '#000000',
  },
  recentOrderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 10,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  recentOrderMedicineImage: {
    width: 54,
    height: 50,
    position: 'relative',
    flexShrink: 0,
  },
  recentOrderMedicineBottle: {
    position: 'absolute',
    left: 6,
    bottom: 3,
    width: 29,
    height: 37,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 2,
    elevation: 2,
  },
  recentOrderMedicineCap: {
    position: 'absolute',
    left: 1,
    right: 1,
    top: -5,
    height: 9,
    borderRadius: 3,
    backgroundColor: '#1E3A8A',
    borderBottomWidth: 2,
    borderBottomColor: '#3B82F6',
  },
  recentOrderMedicinePlus: {
    color: '#2563EB',
    fontSize: 25,
    lineHeight: 29,
    fontWeight: '800',
    marginTop: 2,
  },
  recentOrderMedicineCapsule: {
    position: 'absolute',
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: '#2583E8',
    borderWidth: 1,
    borderColor: '#BBD9FF',
    shadowColor: '#1D4ED8',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 1,
  },
  recentOrderMedicineCapsuleOne: {
    right: 4,
    bottom: 5,
  },
  recentOrderMedicineCapsuleTwo: {
    right: 16,
    bottom: 0,
    backgroundColor: '#60A5FA',
  },
  recentOrderDetails: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  recentOrderItemPublicId: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  recentOrderDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  recentOrderDateText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#64748B',
  },
  recentOrderStatusBadge: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
    maxWidth: '48%',
  },
  recentOrderStatusCheckCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recentOrderStatusText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#000000',
    flexShrink: 1,
  },
  recentOrderEmpty: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 24,
    alignItems: 'center',
  },
  recentOrderEmptyText: {
    fontSize: 13.5,
    color: '#64748B',
    fontWeight: '500',
  },

  // Home Page Live Medicine Delivery Card (Exact Match to Image 4)
  liveDelivCard: {
    backgroundColor: '#ECFDF5',
    borderRadius: 24,
    paddingVertical: 18,
    paddingHorizontal: 16,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#A7F3D0',
    shadowColor: '#0F766E',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  liveDelivCircleAccent: {
    position: 'absolute',
    right: -25,
    bottom: -35,
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: 'rgba(52, 211, 153, 0.22)',
  },
  liveDelivTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    zIndex: 2,
  },
  liveDelivRiderCol: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveDelivRiderImg: {
    width: 105,
    height: 105,
  },
  liveDelivInfoCol: {
    flex: 1,
    gap: 4,
  },
  liveDelivHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  liveDelivTruckBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#047857',
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveDelivTitle: {
    fontSize: 16.5,
    fontWeight: '900',
    color: '#0F172A',
    flex: 1,
    letterSpacing: -0.2,
  },
  liveDelivIdEtaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
  },
  liveDelivOrderId: {
    fontSize: 15,
    fontWeight: '900',
    color: '#D97706',
  },
  liveDelivEtaPill: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#6EE7B7',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  liveDelivEtaText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#000000',
  },
  liveDelivRoute: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 16,
    marginTop: 2,
  },
  liveDelivStatusPillSolid: {
    backgroundColor: '#047857',
    borderRadius: 20,
    paddingVertical: 7,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 5,
  },
  liveDelivStatusPillSolidText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '900',
    letterSpacing: 0.6,
    textAlign: 'center',
  },
  liveDelivProgressTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    zIndex: 2,
  },
  liveDelivProgressSeg: {
    flex: 1,
    height: 6,
    borderRadius: 3,
  },
  liveDelivProgressSegActive: {
    backgroundColor: '#10B981',
  },
  liveDelivProgressSegPending: {
    backgroundColor: '#475569',
  },
  liveDelivDivider: {
    height: 1,
    backgroundColor: 'rgba(167, 243, 208, 0.7)',
    marginVertical: 12,
    zIndex: 2,
  },
  liveDelivFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    zIndex: 2,
  },
  liveDelivFooterLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  liveDelivFooterStatus: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#1E293B',
    flex: 1,
  },
  liveDelivTrackBtn: {
    backgroundColor: '#047857',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    shadowColor: '#166534',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 6,
    elevation: 3,
  },
  liveDelivTrackBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },

  // Order Card Design (Exact Match to Image 3)
  orderCardExact: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    gap: 10,
  },
  orderCardExactQuoteReady: {
    borderColor: '#FACC15',
    borderWidth: 1.5,
  },
  orderCardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  orderCardPublicId: {
    fontSize: 16,
    fontWeight: '800',
    color: '#064E3B',
  },
  orderBadgeQuoteReady: {
    backgroundColor: '#FEF9C3',
    borderWidth: 1,
    borderColor: '#FDE047',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  orderBadgeQuoteReadyText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#854D0E',
  },
  orderBadgeDelivered: {
    backgroundColor: '#D1FAE5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  orderBadgeDeliveredText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#000000',
  },
  orderBadgeGeneric: {
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  orderBadgeGenericText: {
    fontSize: 11,
    fontWeight: '800',
  },
  orderCardSub: {
    fontSize: 13,
    color: '#64748B',
  },
  orderCardItemsBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  orderCardItemsDesc: {
    fontSize: 13,
    fontWeight: '500',
    color: '#334155',
    flex: 1,
  },
  orderCardQtyPill: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  orderCardQtyText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
  btnOrderReviewQuote: {
    backgroundColor: '#3FC026',
    borderRadius: 12,
    minHeight: 44,
    paddingVertical: 11,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#3FC026',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 6,
    elevation: 2,
  },
  btnOrderReviewQuoteText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  btnOrderTrackDelivery: {
    backgroundColor: '#3FC026',
    borderRadius: 12,
    minHeight: 44,
    paddingVertical: 11,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  btnOrderTrackDeliveryText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  orderCardSecondaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 2,
  },
  btnOrderSecondary: {
    flex: 1,
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 11,
    paddingVertical: 10,
  },
  btnOrderSecondaryText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
  },

  // Profile Screen (Image 1 Style)
  profileScreenWrap: {
    paddingTop: 6,
    paddingBottom: 26,
    gap: 14,
  },
  profileTopHeader: {
    gap: 10,
    marginBottom: 2,
  },

  profilePageTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  profileHeroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    paddingVertical: 22,
    paddingHorizontal: 18,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EEF2F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  profileHeroAvatarWrap: {
    position: 'relative',
    width: 82,
    height: 82,
  },
  profileHeroAvatarImg: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: '#E2E8F0',
  },
  profileHeroAvatarFallback: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: '#E6F4EA',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#C6E7D1',
  },
  profileHeroAvatarInitial: {
    fontSize: 30,
    fontWeight: '900',
    color: '#000000',
  },
  profileHeroCameraBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#146C43',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileHeroName: {
    fontSize: 18.5,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 12,
  },
  profileHeroEmail: {
    fontSize: 12.5,
    color: '#64748B',
    marginTop: 3,
  },
  profileHeroMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginTop: 6,
    flexWrap: 'wrap',
  },
  profileHeroMetaText: {
    fontSize: 11.5,
    color: '#64748B',
    fontWeight: '500',
  },
  profileHeroMetaDot: {
    fontSize: 12,
    color: '#94A3B8',
  },
  profileEditPillBtn: {
    marginTop: 16,
    backgroundColor: '#F97316',
    borderRadius: 24,
    paddingHorizontal: 26,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    shadowColor: '#EA580C',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  profileEditPillBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  profileGroupList: {
    gap: 8,
  },
  profilePillRow: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: '#EEF2F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  profilePillIcon: {
    width: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profilePillLabel: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  profilePillSub: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 1,
  },
  editProfileModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  editProfileModalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 20,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 20,
    elevation: 10,
  },
  editProfileModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  editProfileModalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
});

function SlowConnectionNotice() {
  const slow = useSyncExternalStore(subscribeToSlowRequests, hasSlowRequest);
  if (!slow) return null;
  return <View style={{ paddingHorizontal: 12, paddingVertical: 6, backgroundColor: "#fff8e6" }}>
    <Text accessibilityLiveRegion="polite" style={{ color: "#72591d", fontSize: 12 }}>This is taking longer than usual.</Text>
  </View>;
}
