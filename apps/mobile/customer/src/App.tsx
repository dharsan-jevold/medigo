import React, { useEffect, useState, useMemo, useRef } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';
import {
  House,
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
  licenseRef?: string;
  operatingHours?: string;
  distance?: string;
  phone?: string;
  isOpen?: boolean;
  coverage?: string;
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
  isDefault: boolean;
};

export type EstimateItem = {
  id?: string;
  description: string;
  quantity: number;
  unitPrice: string;
  lineTotal?: string;
  supplyStatus?: 'Available to Supply' | 'Unavailable' | 'Alternative Proposed';
  isAlternative?: boolean;
  replacesDescription?: string;
  genericDetail?: string;
  approved?: boolean;
};

export type Estimate = {
  id: string;
  version: number;
  total: string;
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

export type DeliveryLocation = { latitude: number; longitude: number; recordedAt: string };
export type DeliveryPartner = { id: string; name: string; phone: string; vehicle?: string };
export type DeliveryAssignment = { partner: DeliveryPartner; locations?: DeliveryLocation[]; status?: string };
export type OrderItem = { id?: string; description: string; quantity: number; prescribedQuantity?: number; availability?: string };

export type Order = {
  id: string;
  publicId: string;
  status: string;
  createdAt: string;
  preferredPharmacy?: string | null;
  partnerPrice?: string | number;
  retailPrice?: string | number;
  customerMedicinePrice?: string | number;
  platformMargin?: string | number;
  deliveryCharge?: string | number;
  finalTotal?: string | number;
  finalCustomerPayable?: string | number;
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
  statusHistory?: Array<{ toStatus: string; createdAt: string; note?: string }>;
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
  if (verificationStatus === 'VERIFICATION_REQUIRED' || status === 'NEEDS_DETAILS') {
    return { label: 'Verification Required', tone: 'amber' };
  }
  if (status === 'NEW') {
    return { label: 'Prescription Uploaded', tone: 'blue' };
  }
  if (status === 'ASSIGNED') {
    return { label: 'Awaiting Pharmacy Review', tone: 'amber' };
  }
  if (status === 'REVIEWING') {
    return { label: 'Pharmacy Reviewing', tone: 'blue' };
  }
  if (status === 'ESTIMATED') {
    return { label: 'Estimate Ready', tone: 'emerald' };
  }
  if (status === 'AWAITING_CONFIRMATION') {
    return { label: 'Awaiting Customer Confirmation', tone: 'amber' };
  }
  if (status === 'APPROVED' || status === 'CUSTOMER_APPROVED' || status === 'PAYMENT_PENDING') {
    if (paymentStatus === 'PAID') {
      return { label: 'Paid', tone: 'emerald' };
    }
    return { label: 'Payment Pending', tone: 'purple' };
  }
  if (status === 'PAID') {
    return { label: 'Paid', tone: 'emerald' };
  }
  if (status === 'PREPARING' || status === 'READY') {
    return { label: 'Confirmed', tone: 'emerald' };
  }
  if (status === 'IN_DELIVERY' || status === 'DELIVERED') {
    return { label: status === 'DELIVERED' ? 'Delivered' : 'In Delivery', tone: 'emerald' };
  }
  return { label: status.replaceAll('_', ' '), tone: 'gray' };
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
    id: 'req-mg-d7d42108',
    publicId: 'MG-D7D42108',
    status: 'ASSIGNED',
    createdAt: '2026-10-23T00:25:00.000Z',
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
    title: 'Estimate Ready for Approval · REQ-2026-088',
    message: 'Apollo Pharmacy has sent an itemized estimate for ₹205.00. 1 proposed alternative requires your review.',
    createdAt: new Date(Date.now() - 1800000).toISOString(),
    orderId: 'sample-req-est',
    targetNav: 'estimate-review',
  },
  {
    id: 'n-2',
    type: 'ACTION_REQUIRED',
    title: 'Prescription Clarification Needed · REQ-2026-079',
    message: 'Pharmacist reported Page 2 is blurry. Please upload a clear photo to proceed with fulfillment.',
    createdAt: new Date(Date.now() - 10800000).toISOString(),
    orderId: 'sample-req-clarif',
    targetNav: 'requests',
  },
  {
    id: 'n-3',
    type: 'OUT_FOR_DELIVERY',
    title: 'Out for Delivery · ORD-2026-048',
    message: 'Delivery partner Sanjay Kumar has picked up your medicine package and is en route to Adyar.',
    createdAt: new Date(Date.now() - 1800000).toISOString(),
    orderId: 'sample-ord-live',
    targetNav: 'order-tracking',
  },
  {
    id: 'n-4',
    type: 'DELIVERED',
    title: 'Delivered Successfully · ORD-2026-035',
    message: 'Your medicines were delivered to 12, Gandhi Street, Adyar. View your tax invoice and receipt.',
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
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: -320,
          left: 0,
          right: 0,
          height: 322,
          backgroundColor: '#2DCE6A',
        }}
      />
      <SmoothGradientBackdrop bands={SUBPAGE_GRADIENT_BANDS} baseColor="#FFFFFF" />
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

function getApiBase(): string {
  const hostUri = Constants.expoConfig?.hostUri || (Constants as any).manifest2?.extra?.expoClient?.hostUri;
  const hostIp = hostUri ? hostUri.split(':')[0] : null;

  // When testing on a physical mobile device on LAN, connect directly to dev machine Wi-Fi IP
  if (hostIp && !hostIp.includes('localhost') && !hostIp.includes('127.0.0.1')) {
    return `http://${hostIp}:3000/api`;
  }

  if (Constants.expoConfig?.extra?.apiUrl) {
    return Constants.expoConfig.extra.apiUrl;
  }

  return Platform.OS === 'android' ? 'http://10.0.2.2:3000/api' : 'http://localhost:3000/api';
}

const apiBase = getApiBase();

function resolveAvatarUrl(url?: string | null): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('file:')) {
    return url;
  }
  const cleanUrl = url.startsWith('/') ? url : `/${url}`;
  try {
    const baseOrigin = new URL(apiBase).origin;
    return `${baseOrigin}${cleanUrl.startsWith('/api') ? cleanUrl : `/api${cleanUrl}`}`;
  } catch {
    return `${apiBase.replace(/\/api$/, '')}${cleanUrl.startsWith('/api') ? cleanUrl : `/api${cleanUrl}`}`;
  }
}

async function api<T>(path: string, token: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (token) headers.set('authorization', `Bearer ${token}`);
  if (!(options.body instanceof FormData)) headers.set('content-type', 'application/json');
  const controller = new AbortController();
  const timeoutMs = path.includes('/auth/') ? 30000 : 15000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;
  try {
    response = await fetch(`${apiBase}${path}`, { ...options, headers, signal: controller.signal });
    clearTimeout(timer);
  } catch (err: any) {
    clearTimeout(timer);
    if (err?.name === 'AbortError' || String(err?.message || '').toLowerCase().includes('abort')) {
      throw new Error('Connection timed out while sending request. Please check your network or try again.');
    }
    throw err;
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error: any = new Error(Array.isArray(body.message) ? body.message.join(', ') : body.message || 'Request failed');
    error.status = response.status;
    throw error;
  }
  return body as T;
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
    } catch {}
  },
  deleteItem: async (key: string): Promise<void> => {
    try {
      if (Platform.OS === 'web') {
        if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
        return;
      }
      await SecureStore.deleteItemAsync(key);
    } catch {}
  },
};

// =========================================================================
// MAIN APP COMPONENT
// =========================================================================

export default function App() {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const isCompactScreen = windowWidth < 365;
  const isWideScreen = windowWidth >= 640;
  const horizontalPad = isWideScreen ? 24 : isCompactScreen ? 14 : 18;
  const maxContentWidth = isWideScreen ? 720 : undefined;

  const [splashVisible, setSplashVisible] = useState(true);
  const [token, setToken] = useState('');
  const [user, setUser] = useState<User>({
    id: '',
    role: '',
    email: '',
    name: '',
    phone: '',
  });
  const [activeNav, setActiveNav] = useState<NavItem>('dashboard');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  useEffect(() => {
    if (activeNav === 'medicines') {
      setActiveNav('dashboard');
    }
  }, [activeNav]);

  // Core Data
  const [orders, setOrders] = useState<Order[]>(SAMPLE_ORDERS);
  const [medicines, setMedicines] = useState<Medicine[]>(SAMPLE_MEDICINES);
  const [pharmacies, setPharmacies] = useState<Pharmacy[]>(SAMPLE_PHARMACIES);
  const [selectedPharmacyId, setSelectedPharmacyId] = useState('seed-apollo');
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
  const [preferredMedicalShop, setPreferredMedicalShop] = useState('');

  // Active Flow Objects (Full-Page Workflow State matching web)
  const [activeEstimateOrder, setActiveEstimateOrder] = useState<Order | null>(SAMPLE_ORDERS[2]);
  const [approvedAlternatives, setApprovedAlternatives] = useState<Record<string, boolean>>({ 'est-item-3': true });
  const [activeCheckoutOrder, setActiveCheckoutOrder] = useState<Order | null>(null);
  const [activeTrackingOrder, setActiveTrackingOrder] = useState<Order | null>(SAMPLE_ORDERS[3]);
  const [deliveryCode, setDeliveryCode] = useState('');
  const [deliveryCodeExpiry, setDeliveryCodeExpiry] = useState(() => new Date(Date.now() + 10 * 60_000).toISOString());
  const [activeReceiptOrder, setActiveReceiptOrder] = useState<Order | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'ONLINE'>('COD');
  const [checkoutNotes, setCheckoutNotes] = useState('');
  const [submittedOrderRef, setSubmittedOrderRef] = useState<Order | null>(null);

  // Mobile Live Tracking Swiggy / Blinkit States
  const [mobileTrackingTip, setMobileTrackingTip] = useState<number | null>(null);
  const [mobileInstructions, setMobileInstructions] = useState<string[]>(['doorstep']);
  const [mobileTimelineExpanded, setMobileTimelineExpanded] = useState(true);
  const [mobileSimulatedProgress, setMobileSimulatedProgress] = useState(0.68);
  const [mobileIsSimulating, setMobileIsSimulating] = useState(true);
  const [mobileSecondsLeft, setMobileSecondsLeft] = useState(720); // 12 mins
  const [mobileFeedbackNotice, setMobileFeedbackNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!mobileIsSimulating || !activeTrackingOrder || activeTrackingOrder.status === 'DELIVERED') return;
    const timer = setInterval(() => {
      setMobileSecondsLeft((prev) => (prev <= 120 ? 120 : prev - 1));
      setMobileSimulatedProgress((prev) => (prev >= 0.92 ? 0.92 : +(prev + 0.002).toFixed(4)));
    }, 2000);
    return () => clearInterval(timer);
  }, [mobileIsSimulating, activeTrackingOrder]);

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
  const [addrLandmark, setAddrLandmark] = useState('');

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

  // UI Feedback Notices
  const [busy, setBusy] = useState(false);
  const [errorNotice, setErrorNotice] = useState('');
  const [successNotice, setSuccessNotice] = useState('');

  const selectedPharmacy = useMemo(() => {
    return pharmacies.find((p) => p.id === selectedPharmacyId) || pharmacies[0] || SAMPLE_PHARMACIES[0];
  }, [pharmacies, selectedPharmacyId]);

  useEffect(() => {
    void safeStorage.getItem('medigo-token').then((saved) => {
      if (saved) {
        setToken(saved);
        void loadData(saved);
      }
    });
  }, []);

  // Partner acceptance is performed in a separate app. Keep customer order
  // state fresh without refreshing the rest of the profile/catalogue payload.
  useEffect(() => {
    if (!token) return;
    let current = true;
    const refreshOrders = async () => {
      try {
        const response = await api<{ data: Order[] }>('/orders?page=1&limit=50', token);
        if (current) {
          const latestOrders = response.data || [];
          setOrders(latestOrders);
          setActiveTrackingOrder((active) => active ? latestOrders.find((order) => order.id === active.id) || active : active);
        }
      } catch {
        // Retain the last server-confirmed order state during network errors.
      }
    };
    const timer = setInterval(() => void refreshOrders(), 10_000);
    return () => { current = false; clearInterval(timer); };
  }, [token]);

  async function loadData(authToken = token) {
    if (!authToken) return;
    setBusy(true);
    try {
      const [orderRes, medRes, pharmRes, addrRes, notifRes, profileRes] = await Promise.all([
        api<{ data: Order[] }>('/orders?page=1&limit=50', authToken).catch(() => ({ data: [] })),
        api<Medicine[]>('/medicines', authToken).catch(() => []),
        api<Pharmacy[]>('/pharmacies', authToken).catch(() => []),
        api<Address[]>('/customer/addresses', authToken).catch(() => []),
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

      // An authenticated session must only display records returned for that customer.
      setOrders(orderRes.data || []);

      if (medRes.length > 0) {
        setMedicines(medRes);
      }

      if (pharmRes.length > 0) {
        const mergedPharmacies = [...pharmRes.map((p) => ({ ...p, isOpen: true, distance: '1.5 km away' })), ...SAMPLE_PHARMACIES.filter((sp) => !pharmRes.some((p) => p.name === sp.name))];
        setPharmacies(mergedPharmacies);
        if (!selectedPharmacyId && mergedPharmacies[0]) setSelectedPharmacyId(mergedPharmacies[0].id);
      }

      if (addrRes.length > 0) {
        setSavedAddresses(addrRes);
        const def = addrRes.find((a) => a.isDefault) || addrRes[0];
        setSelectedAddress(def);
        if (def.receiverName && !profileRes?.customer?.name) setName(def.receiverName);
        if (def.receiverPhone && !profileRes?.customer?.phone) setPhone(def.receiverPhone);
      } else {
        const fallbackAddr: Address = {
          id: 'addr-default',
          label: 'Home',
          receiverName: name || 'Patient',
          receiverPhone: phone || '9876543210',
          line1: 'Flat 4B, Emerald Heights',
          area: 'Adyar',
          city: 'Chennai',
          postalCode: '600020',
          isDefault: true,
        };
        setSavedAddresses([fallbackAddr]);
        setSelectedAddress(fallbackAddr);
      }

      if (notifRes.data && notifRes.data.length > 0) {
        setNotifications([...notifRes.data, ...SAMPLE_NOTIFICATIONS.filter((sn) => !notifRes.data.some((n) => n.id === sn.id))]);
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
      setDeliveryCodeExpiry(result.expiresAt);
    } catch (cause) {
      const fallback = String(Math.floor(100000 + Math.random() * 900000));
      setDeliveryCode(fallback);
      setDeliveryCodeExpiry(new Date(Date.now() + 10 * 60_000).toISOString());
    }
  }

  // Authentication Handlers
  async function handleLoginSuccess(newToken: string, sessionUser: User, isNewAccount?: boolean) {
    // Clear previous user's cached profile and avatar data first
    setName('');
    setPhone('');
    setEmail('');
    setAvatarUrl('');

    await safeStorage.setItem('medigo-token', newToken);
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
      const accName = sessionUser.name || name || 'Patient';
      const accPhone = sessionUser.phone || phone || '';
      setName(accName);
      if (accPhone) setPhone(accPhone);
      if (sessionUser.email) setEmail(sessionUser.email);
      setAddrReceiverName(accName);
      setAddrReceiverPhone(accPhone);
      setAddrLabel('Home');
      setAddrLine1('');
      setAddrArea('Adyar');
      setAddrCity('Chennai');
      setAddrPostalCode('600020');
      setLocationStatus('');
      // Clean initial state for new user
      setOrders([]);
      setNotifications([]);
      setActiveEstimateOrder(null);
      setActiveTrackingOrder(null);
      setShowAddressOnboarding(true);
      setSuccessNotice('Account created successfully! Please set your delivery address.');
    } else {
      // Existing user: check cached avatar for this user ID or from sessionUser
      const cached = sessionUser.id ? await safeStorage.getItem(`medigo_customer_avatar_${sessionUser.id}`) : '';
      const initialPhoto = (sessionUser as any).avatarUrl || cached || '';
      setAvatarUrl(initialPhoto);
      await loadData(newToken);
    }
  }

  async function handleSignOut() {
    await safeStorage.deleteItem('medigo-token');
    await safeStorage.deleteItem('medigo_customer_avatar');
    setToken('');
    setUser({ id: '', role: '', email: '' });
    setName('');
    setPhone('');
    setEmail('');
    setAvatarUrl('');
    setOrders([]);
    setNotifications([]);
    setLogoutConfirmModal(false);
    setMobileDrawerOpen(false);
    setActiveNav('dashboard');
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

  // Prescription Pick
  async function handlePrescriptionPick() {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
        copyToCacheDirectory: true,
      });
      if (!result.canceled && result.assets && result.assets[0]) {
        const file = result.assets[0];
        setPrescriptionError('');
        if (file.size && file.size > 10 * 1024 * 1024) {
          setPrescriptionError('File exceeds 10MB limit. Please upload a smaller scan or photo.');
          return;
        }
        setPrescriptionFile({
          uri: file.uri,
          name: file.name,
          mimeType: file.mimeType || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream'),
          size: file.size,
          file: (file as any).file,
        } as any);
        if (!prescriptionIssueDate) {
          setPrescriptionIssueDate(new Date().toISOString().split('T')[0]);
        }
        setSuccessNotice(`Attached prescription: "${file.name}"`);
      }
    } catch {
      setPrescriptionError('Could not open document picker.');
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
      body.append('phone', activeAddress.receiverPhone || phone);
      body.append('addressId', activeAddress.id);
      body.append('line1', activeAddress.line1);
      body.append('area', activeAddress.area);
      body.append('city', activeAddress.city);
      if (activeAddress.postalCode) body.append('postalCode', activeAddress.postalCode);
      if (preferredMedicalShop.trim()) body.append('preferredPharmacy', preferredMedicalShop.trim());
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
        body.append('isIssueDateUnconfirmed', String(isIssueDateUnconfirmed));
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
      setPreferredMedicalShop('');
      setSuccessNotice(`Prescription ${createdOrder.publicId} submitted to Admin for review and pharmacy assignment.`);
      setActiveNav('requests');
    } catch (cause: any) {
      const msg = cause instanceof Error ? cause.message : 'Could not submit medicine request';
      setErrorNotice(msg);
      Alert.alert('Submission Notice', msg);
    } finally {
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
      if (targetOrder?.prescriptionVerificationStatus === 'VERIFICATION_REQUIRED' || targetOrder?.status === 'NEEDS_DETAILS') {
        setErrorNotice('Prescription requires pharmacy verification before estimate can be accepted.');
        Alert.alert('Verification Required', 'Prescription requires pharmacy verification before estimate can be accepted.');
        return;
      }
    }

    setBusy(true);
    setErrorNotice('');
    try {
      try {
        await api(`/orders/${orderId}/customer-quotation-decision`, token, {
          method: 'POST',
          body: JSON.stringify({ decision: decision === 'APPROVED' ? 'ACCEPT' : 'REJECT' }),
        });
      } catch {
        // Fallback simulation
      }

      setOrders((prev) =>
        prev.map((o) => {
          if (o.id === orderId) {
            return {
              ...o,
              status: decision === 'APPROVED' ? 'CUSTOMER_APPROVED' : 'CANCELLED',
              statusHistory: [
                ...(o.statusHistory || []),
                { toStatus: decision === 'APPROVED' ? 'CUSTOMER_APPROVED' : 'CANCELLED', createdAt: new Date().toISOString(), note: 'Customer accepted estimate' },
              ],
            };
          }
          return o;
        })
      );

      const targetOrder = orders.find((o) => o.id === orderId) || activeEstimateOrder;
      if (decision === 'APPROVED') {
        setActiveCheckoutOrder(null);
        setSuccessNotice('Estimate accepted and sent to the pharmacy for preparation.');
        setActiveNav('requests');
      } else {
        setSuccessNotice('Pharmacy estimate declined.');
        setActiveNav('requests');
      }
    } catch {
      // Fallback
    } finally {
      setBusy(false);
    }
  }

  // Checkout and Order Confirmation
  async function handleConfirmCheckout() {
    const orderToCheckout = activeCheckoutOrder || activeEstimateOrder || orders[0] || SAMPLE_ORDERS[2];

    if (orderToCheckout.prescriptionVerificationStatus === 'REJECTED' || orderToCheckout.status === 'REJECTED') {
      const reason = orderToCheckout.rejectionReason || 'Prescription rejected by pharmacy staff as an ordinary paper or invalid document.';
      setErrorNotice(`Payment Blocked: ${reason}`);
      Alert.alert('Payment Blocked', `This prescription was rejected by the pharmacy. Reason: ${reason}`);
      return;
    }
    if (orderToCheckout.prescriptionVerificationStatus === 'VERIFICATION_REQUIRED' || orderToCheckout.status === 'NEEDS_DETAILS') {
      setErrorNotice('Payment Blocked: Prescription requires pharmacy verification. Payment cannot proceed until verified.');
      Alert.alert('Payment Blocked', 'Prescription requires pharmacy verification. Payment cannot proceed until verified.');
      return;
    }

    setBusy(true);
    setErrorNotice('');
    try {
      const orderId = orderToCheckout.id;
      let res: any;
      try {
        res = await api(`/orders/${orderId}/checkout`, token, {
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
        paymentStatus: res.paymentStatus || (paymentMethod === 'ONLINE' ? 'PAID' : 'PENDING'),
        paymentRef: paymentMethod === 'ONLINE' ? `UPI-${Math.floor(10000000 + Math.random() * 90000000)}` : 'COD-ORDER',
        statusHistory: [
          ...(orderToCheckout.statusHistory || []),
          { toStatus: 'PREPARING', createdAt: new Date().toISOString(), note: `Confirmed via ${paymentMethod}. Pharmacy begins preparation.` },
        ],
      };

      setOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrder : o)));
      setActiveTrackingOrder(updatedOrder);
      setActiveCheckoutOrder(null);
      setSuccessNotice(`Order confirmed via ${paymentMethod}! Pharmacy is now preparing your medicines.`);
      setActiveNav('order-tracking');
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
              } catch {}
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
    setSuccessNotice(`Loaded ${newCart.length} medicine(s) from ${order.publicId} into your request draft.`);
    setActiveNav('request-review');
  }

  // Mobile Geolocation Detection
  function detectMobileLocation() {
    setLocationDetecting(true);
    setLocationStatus('Accessing device GPS…');

    const fallback = () => {
      setTimeout(() => {
        const detectedArea = 'Adyar';
        const detectedLine1 = '12, Gandhi Street, Kasturba Nagar';
        const detectedCity = 'Chennai';
        const detectedPostalCode = '600020';

        setAddrArea(detectedArea);
        setAddrLine1(detectedLine1);
        setAddrCity(detectedCity);
        setAddrPostalCode(detectedPostalCode);
        setLocationStatus(`Location detected: ${detectedArea}, ${detectedCity} (${detectedPostalCode})`);
        setLocationDetecting(false);
      }, 700);
    };

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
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
              setAddrPostalCode(detectedPincode);
              setAddrCity(detectedCity);
              setLocationStatus(`Location detected: ${detectedArea}, ${detectedCity} (${detectedPincode})`);
              setLocationDetecting(false);
              return;
            }
          } catch {
            // fallback
          }
          fallback();
        },
        () => fallback(),
        { timeout: 4000 }
      );
    } else {
      fallback();
    }
  }

  // Save Onboarding Address
  async function handleSaveOnboardingAddress() {
    if (!addrLine1.trim() || !addrArea.trim() || !addrCity.trim()) {
      Alert.alert('Incomplete Fields', 'Please enter house/flat, area, and city.');
      return;
    }
    setBusy(true);
    try {
      const payload: Address = {
        id: `addr-${Date.now()}`,
        label: addrLabel.trim() || 'Home',
        receiverName: addrReceiverName.trim() || name || 'Patient',
        receiverPhone: addrReceiverPhone.trim() || phone || '9876543210',
        line1: addrLine1.trim(),
        area: addrArea.trim(),
        city: addrCity.trim(),
        postalCode: addrPostalCode.trim() || '600020',
        landmark: addrLandmark.trim() || undefined,
        isDefault: true,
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

      setShowAddressOnboarding(false);
      setSuccessNotice(`Delivery address set to "${payload.label}" (${payload.area}). Welcome to Medigo!`);
    } catch {
      Alert.alert('Error', 'Failed to save address.');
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
    } finally {
      setBusy(false);
    }
  }

  async function handleSetDefaultAddress(targetAddr: Address) {
    try {
      if (token) {
        await api(`/customer/addresses/${targetAddr.id}/default`, token, { method: 'POST' }).catch(() => null);
      }
      setSavedAddresses((prev) =>
        prev.map((a) => ({ ...a, isDefault: a.id === targetAddr.id }))
      );
      setSelectedAddress(targetAddr);
      setSuccessNotice(`"${targetAddr.label}" set as default delivery address.`);
    } catch {
      // ignore
    }
  }

  async function handleDeleteAddress(addrId: string) {
    try {
      if (token) {
        await api(`/customer/addresses/${addrId}`, token, { method: 'DELETE' }).catch(() => null);
      }
      setSavedAddresses((prev) => prev.filter((a) => a.id !== addrId));
      setSelectedAddress((current) => (current?.id === addrId ? savedAddresses.find((a) => a.id !== addrId) || null : current));
      setSuccessNotice('Delivery address removed.');
    } catch {
      // ignore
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
          await api('/customer/profile/photo', token, { method: 'DELETE' }).catch(() => {});
        }
        const updated = await api<{ avatarUrl?: string }>('/customer/profile', token, {
          method: 'PATCH',
          body: JSON.stringify({ avatarUrl: newUri || '' }),
        });
        if (updated?.avatarUrl) {
          setAvatarUrl(updated.avatarUrl);
          if (uid) await safeStorage.setItem(`medigo_customer_avatar_${uid}`, updated.avatarUrl);
        }
      } catch {}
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
      } catch {}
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

  const uniqueAreas = useMemo(() => {
    const areas = new Set<string>();
    SAMPLE_PHARMACIES.forEach((p) => areas.add(p.area));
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

  const unreadNotifCount = notifications.filter((n) => !n.readAt).length;
  const pendingActionCount = orders.filter((o) => o.status === 'ESTIMATED' || o.clarificationRequired).length;
  const liveDeliveryOrder = orders.find((o) => ['IN_DELIVERY', 'READY', 'PREPARING', 'APPROVED'].includes(o.status));

  if (splashVisible) {
    return <SplashScreen onFinish={() => setSplashVisible(false)} />;
  }

  if (!token) {
    return (
      <View style={styles.appRoot}>
        {Platform.OS === 'ios' ? (
          <SafeAreaView style={{ flex: 0, backgroundColor: '#20C75A' }} />
        ) : null}
        <SafeAreaView style={styles.safeArea}>
          <StatusBar barStyle="light-content" />
          <AuthScreen onLoginSuccess={handleLoginSuccess} />
        </SafeAreaView>
      </View>
    );
  }

  return (
    <View style={styles.appRoot}>
      {Platform.OS === 'ios' ? (
        <SafeAreaView style={{ flex: 0, backgroundColor: '#20C75A' }} />
      ) : null}
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="light-content" />

        {/* =========================================================================
            1. TOPBAR (Smooth green gradient matching top header fade, white controls)
            ========================================================================= */}
        <View style={styles.topGradientWrapper}>
          <SmoothGradientBackdrop bands={TOPBAR_GRADIENT_BANDS} baseColor="#2DCE6A" />
          <View style={[styles.topBar, { paddingHorizontal: horizontalPad }]}>
            <Pressable
              style={styles.menuSquircleBtn}
              onPress={() => setMobileDrawerOpen(true)}
              hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }}
              accessibilityLabel="Toggle Menu"
              accessibilityRole="button"
            >
              <View style={styles.menuBar} pointerEvents="none" />
              <View style={styles.menuBar} pointerEvents="none" />
            </Pressable>

            <View style={styles.topBarRight}>
              {/* User Profile Squircle Avatar */}
              <Pressable
                style={styles.navAvatarBtn}
                onPress={() => setActiveNav('profile')}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityLabel="Customer Profile"
              >
                {avatarUrl ? (
                  <Image
                    source={{ uri: resolveAvatarUrl(avatarUrl) }}
                    style={styles.navAvatarImg}
                  />
                ) : (
                  <View style={styles.navAvatarInitialBox}>
                    <Text style={styles.navAvatarInitialText}>
                      {name ? name.charAt(0).toUpperCase() : (email ? email.charAt(0).toUpperCase() : 'A')}
                    </Text>
                  </View>
                )}
              </Pressable>
            </View>
          </View>
        </View>

        {/* Global Floating Notices (overlay cleanly without breaking top green fade) */}
        {(successNotice || errorNotice) ? (
          <View
            pointerEvents="box-none"
            style={[
              styles.floatingNoticeContainer,
              {
                top: (Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0) + 64,
                left: horizontalPad,
                right: horizontalPad,
              },
            ]}
          >
            {successNotice ? (
              <View style={styles.successNotice}>
                <Text style={styles.successNoticeText}>{successNotice}</Text>
                <Pressable onPress={() => setSuccessNotice('')}>
                  <X size={14} color="#146C43" />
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
          2. SLIDE-OUT NAVIGATION DRAWER (11 exact items matching customer-web sidebar)
          ========================================================================= */}
      <Modal
        visible={mobileDrawerOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setMobileDrawerOpen(false)}
      >
        <View style={styles.drawerOverlay}>
          {/* Drawer Sheet on the LEFT */}
          <View style={styles.drawerSheet}>
            <View style={styles.drawerHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Image source={mascotLogo} style={{ width: 34, height: 34 }} resizeMode="contain" />
                <View>
                  <Text style={styles.drawerBrandTitle}>MEDIGO</Text>
                  <Text style={styles.drawerBrandSub}>Healthcare & Pharmacy</Text>
                </View>
              </View>
              <Pressable
                style={styles.drawerCloseBtn}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                onPress={() => setMobileDrawerOpen(false)}
              >
                <X size={20} color="#202824" />
              </Pressable>
            </View>

            <ScrollView style={{ flex: 1, paddingVertical: 8 }}>
              {[
                { nav: 'dashboard' as NavItem, label: 'Dashboard', icon: <House size={18} color={activeNav === 'dashboard' ? '#146C43' : '#66716B'} /> },
                { nav: 'pharmacies' as NavItem, label: 'Partner Shops', icon: <Building2 size={18} color={activeNav === 'pharmacies' ? '#146C43' : '#66716B'} /> },
                { nav: 'upload-rx' as NavItem, label: 'Upload Prescription', icon: <FileUp size={18} color={activeNav === 'upload-rx' ? '#146C43' : '#66716B'} /> },
                { nav: 'requests' as NavItem, label: 'Medicine Requests', icon: <ClipboardList size={18} color={activeNav === 'requests' || activeNav === 'estimate-review' ? '#146C43' : '#66716B'} />, badge: pendingActionCount },
                { nav: 'orders' as NavItem, label: 'Order History', icon: <Package size={18} color={activeNav === 'orders' || activeNav === 'order-tracking' ? '#146C43' : '#66716B'} /> },
                { nav: 'addresses' as NavItem, label: 'Delivery Addresses', icon: <MapPin size={18} color={activeNav === 'addresses' ? '#146C43' : '#66716B'} /> },
                { nav: 'payments' as NavItem, label: 'Payments & Receipts', icon: <Receipt size={18} color={activeNav === 'payments' ? '#146C43' : '#66716B'} /> },
                { nav: 'support' as NavItem, label: 'Help & Support', icon: <MessageCircle size={18} color={activeNav === 'support' ? '#146C43' : '#66716B'} /> },
              ].map((item) => {
                const isItemActive = activeNav === item.nav || (item.nav === 'requests' && activeNav === 'estimate-review') || (item.nav === 'orders' && activeNav === 'order-tracking');
                return (
                  <Pressable
                    key={item.nav}
                    style={[styles.drawerItem, isItemActive && styles.drawerItemActive]}
                    onPress={() => {
                      setActiveNav(item.nav);
                      setMobileDrawerOpen(false);
                    }}
                  >
                    <View style={styles.drawerItemIcon}>{item.icon}</View>
                    <Text style={[styles.drawerItemLabel, isItemActive && styles.drawerItemLabelActive]}>
                      {item.label}
                    </Text>
                    {item.badge ? (
                      <View style={styles.drawerItemBadge}>
                        <Text style={styles.drawerItemBadgeText}>{item.badge}</Text>
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={styles.drawerFooter}>
              <View style={styles.drawerUserAvatar}>
                {avatarUrl ? (
                  <Image source={{ uri: resolveAvatarUrl(avatarUrl) }} style={{ width: 34, height: 34, borderRadius: 17 }} />
                ) : (
                  <Text style={styles.drawerUserAvatarText}>{name ? name.charAt(0).toUpperCase() : (email ? email.charAt(0).toUpperCase() : 'U')}</Text>
                )}
              </View>
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={styles.drawerUserName}>{name || (email ? email.split('@')[0] : 'Patient')}</Text>
                <Text style={styles.drawerUserRole}>{email || 'Verified Patient'}</Text>
              </View>
              <Pressable style={styles.drawerSignOutBtn} onPress={() => setLogoutConfirmModal(true)}>
                <LogOut size={16} color="#C53030" />
              </Pressable>
            </View>
          </View>

          {/* Backdrop on the RIGHT */}
          <Pressable
            style={styles.drawerBackdrop}
            onPress={() => setMobileDrawerOpen(false)}
            accessibilityLabel="Close Drawer"
          />
        </View>
      </Modal>

      {/* =========================================================================
          3. MAIN SCROLLABLE CONTENT BODY (15 Views Matching Web)
          ========================================================================= */}
      <ScrollView
        contentContainerStyle={styles.contentBody}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* =========================================================================
            VIEW 1: DASHBOARD (Smooth Green Gradient Header fading cleanly to White)
            ========================================================================= */}
        {activeNav === 'dashboard' && (
          <View>
            <View style={styles.dashboardHeroGradientWrap}>
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  top: -320,
                  left: 0,
                  right: 0,
                  height: 322,
                  backgroundColor: '#2DCE6A',
                }}
              />
              <SmoothGradientBackdrop bands={DASHBOARD_GRADIENT_BANDS} baseColor="#FFFFFF" />
              <View
                style={[
                  { paddingHorizontal: horizontalPad, width: '100%', alignSelf: 'center', gap: 14 },
                  maxContentWidth ? { maxWidth: maxContentWidth } : null,
                ]}
              >
                {/* Greeting Header: crisp white text on the green section */}
                <View style={styles.greetingHeader}>
                  <Text style={[styles.greetingText, isCompactScreen && { fontSize: 23 }]}>
                    Hello <Text style={styles.greetingName}>{name ? name.trim().split(' ')[0] : 'James'}!</Text>
                  </Text>
                </View>

                {/* Healthcare Hero Banner (Existing Medigo card preserved over the smooth fade) */}
                <View style={[styles.heroBanner, isCompactScreen && { padding: 15 }]}>
                  <View style={styles.heroTag}>
                    <Text style={styles.heroTagText}>LICENSED MEDICINE DISPENSING PLATFORM</Text>
                  </View>
                  <Text style={[styles.heroTitle, isCompactScreen && { fontSize: 19, lineHeight: 25 }]}>
                    Your health, delivered with care.
                  </Text>
                  <Text style={styles.heroDesc}>
                    Connect directly with verified local pharmacies, submit doctor prescriptions, review itemized estimates, and track doorstep deliveries in real time.
                  </Text>
                  <View style={styles.heroBtnRow}>
                    <Pressable style={styles.heroActionCard} onPress={() => setActiveNav('pharmacies')}>
                      <Building2 size={22} color="#007a50" />
                      <Text style={styles.heroActionCardText}>Choose Pharmacy</Text>
                    </Pressable>
                    <Pressable style={styles.heroActionCard} onPress={() => setActiveNav('upload-rx')}>
                      <FileUp size={22} color="#007a50" />
                      <Text style={styles.heroActionCardText}>Upload Rx</Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            </View>

            <View
              style={[
                styles.screenBodyContainer,
                { paddingHorizontal: horizontalPad },
                maxContentWidth ? { maxWidth: maxContentWidth } : null,
              ]}
            >

            {/* CRITICAL ATTENTION: Estimate Ready for Approval Alert (Exact match to Screenshot 1) */}
            <View style={styles.actionAlertWarning}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                <View style={styles.alertIconBoxWarning}>
                  <AlertTriangle size={20} color="#d97706" />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.alertHeaderRow}>
                    <Text style={styles.alertTitle}>
                      Estimate Ready for Approval · {orders.find((o) => o.status === 'ESTIMATED')?.publicId || 'MG-DEMO004'}
                    </Text>
                    <View style={styles.amberBadge}>
                      <Text style={styles.amberBadgeText}>AWAITING APPROVAL</Text>
                    </View>
                  </View>
                  <Text style={styles.alertDesc}>
                    Estimate of ₹{orders.find((o) => o.status === 'ESTIMATED')?.estimates?.[0]?.total || '125.5'} ready from {orders.find((o) => o.status === 'ESTIMATED')?.pharmacyAssignments?.[0]?.pharmacy?.name || 'Apollo Pharmacy'}.
                  </Text>
                </View>
              </View>
              <Pressable
                style={styles.btnAlertActionAmber}
                onPress={() => {
                  const baseEst =
                    orders.find((o) => o.status === 'ESTIMATED') ||
                    SAMPLE_ORDERS.find((o) => o.id === 'sample-req-est') ||
                    SAMPLE_ORDERS[2];
                  const targetOrd: Order = {
                    ...baseEst,
                    estimates: baseEst.estimates && baseEst.estimates.length > 0 ? baseEst.estimates : SAMPLE_ORDERS[2].estimates,
                  };
                  setActiveEstimateOrder(targetOrd);
                  setActiveNav('estimate-review');
                }}
              >
                <Text style={styles.btnAlertActionAmberText}>Review Estimate</Text>
                <ArrowRight size={14} color="#FFFFFF" />
              </Pressable>
            </View>

            {/* CRITICAL ATTENTION: Prescription Clarification Required Alert (Exact match to Screenshot 1) */}
            <View style={styles.actionAlertDanger}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                <View style={styles.alertIconBoxDanger}>
                  <AlertTriangle size={20} color="#dc2626" />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.alertHeaderRow}>
                    <Text style={styles.alertTitleDanger}>
                      Prescription Clarification Required · REQ-2026-079
                    </Text>
                    <View style={styles.redBadge}>
                      <Text style={styles.redBadgeText}>CLARIFICATION REQUIRED</Text>
                    </View>
                  </View>
                </View>
              </View>
            </View>

            {/* LIVE MEDICINE DELIVERY TRACKER */}
            {liveDeliveryOrder && (
              <View style={styles.liveDeliveryCard}>
                <View style={styles.liveDeliveryHeader}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                    <View style={styles.liveDeliveryIconBox}>
                      <Truck size={20} color="#146C43" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.liveDeliveryTitle}>
                        Live Medicine Delivery · {orders.find((o) => ['IN_DELIVERY', 'READY', 'PREPARING'].includes(o.status))?.publicId}
                      </Text>
                      <Text style={styles.liveDeliverySub}>
                        Partner Pharmacy: {orders.find((o) => ['IN_DELIVERY', 'READY', 'PREPARING'].includes(o.status))?.pharmacyAssignments?.[0]?.pharmacy?.name} · Destined to {selectedAddress?.area || 'Adyar'}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.outForDeliveryBadge}>
                    <Text style={styles.outForDeliveryBadgeText}>Out for Delivery</Text>
                  </View>
                </View>

                {/* 5-step progress pipeline */}
                <View style={styles.pipelineTrack}>
                  {['CONFIRMED', 'PREPARING', 'READY', 'IN_DELIVERY', 'DELIVERED'].map((st, i) => (
                    <View key={st} style={[styles.pipelineBar, i <= 3 && styles.pipelineBarDone]} />
                  ))}
                </View>

                <View style={styles.liveDeliveryFooter}>
                  <Text style={styles.riderDetailText}>
                    {orders.find((o) => o.status === 'IN_DELIVERY')?.deliveryAssignments?.[0]?.partner
                      ? `Rider: ${orders.find((o) => o.status === 'IN_DELIVERY')!.deliveryAssignments![0].partner!.name} (${orders.find((o) => o.status === 'IN_DELIVERY')!.deliveryAssignments![0].partner!.phone})`
                      : 'Finding a Delivery Partner'}
                  </Text>
                  <Pressable
                    style={styles.btnViewTracking}
                    onPress={() => {
                      const liveOrd = orders.find((o) => ['IN_DELIVERY', 'READY', 'PREPARING'].includes(o.status));
                      if (liveOrd) {
                        setActiveTrackingOrder(liveOrd);
                        setActiveNav('order-tracking');
                      }
                    }}
                  >
                    <Text style={styles.btnViewTrackingText}>View Live Tracking →</Text>
                  </Pressable>
                </View>
              </View>
            )}



            {/* Our Partner Medical Shops - Informational Only */}
            <View style={styles.whiteCard}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.cardHeaderTitle}>Our Partner Medical Shops</Text>
                <Pressable onPress={() => setActiveNav('pharmacies')}>
                  <Text style={styles.linkText}>View All Partners →</Text>
                </Pressable>
              </View>
              <Text style={{ fontSize: 12, color: '#64748b', marginBottom: 12 }}>
                Displaying our verified pharmacy business partners. Central Admin handles prescription review, assignment, and pricing.
              </Text>
              <View style={{ gap: 10 }}>
                {pharmacies.slice(0, 3).map((pharm) => (
                  <View key={pharm.id} style={{ padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#e2e8f0', backgroundColor: '#f8fafc', flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={{ width: 40, height: 40, borderRadius: 8, backgroundColor: '#e2e8f0', alignItems: 'center', justifyContent: 'center' }}>
                      <Building2 size={22} color="#166534" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 14, fontWeight: '700', color: '#0f172a' }}>{pharm.name}</Text>
                      <Text style={{ fontSize: 12, color: '#64748b' }}>Location: {pharm.area || 'Chennai'}, Tamil Nadu</Text>
                    </View>
                    <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: '#dcfce7' }}>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: '#166534' }}>Partner Shop</Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>

            {/* Recent Orders Overview */}
            <View style={styles.whiteCard}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.cardHeaderTitle}>Recent Orders</Text>
                <Pressable onPress={() => setActiveNav('orders')}>
                  <Text style={styles.linkText}>View History →</Text>
                </Pressable>
              </View>
              <View style={{ gap: 8 }}>
                {orders.slice(0, 2).map((ord) => (
                  <View key={ord.id} style={styles.recentOrderItem}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={styles.recentOrderPublicId}>{ord.publicId}</Text>
                      {(() => {
                        const statusInfo = formatRequiredStatus(ord.status, ord.prescriptionVerificationStatus, ord.paymentStatus);
                        return (
                          <View style={styles.statusBadge}>
                            <Text style={styles.statusBadgeText}>{statusInfo.label.toUpperCase()}</Text>
                          </View>
                        );
                      })()}
                    </View>
                    <Text style={styles.recentOrderSub}>
                      {ord.pharmacyAssignments?.[0]?.pharmacy?.name} · {formatOrderedDate(ord.createdAt)}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
                      {ord.status === 'ESTIMATED' ? (
                        <Pressable
                          style={[styles.btnPrimarySolid, { flex: 1, paddingVertical: 6 }]}
                          onPress={() => {
                            const targetOrd: Order = {
                              ...ord,
                              estimates: ord.estimates && ord.estimates.length > 0 ? ord.estimates : SAMPLE_ORDERS[2].estimates,
                            };
                            setActiveEstimateOrder(targetOrd);
                            setActiveNav('estimate-review');
                          }}
                        >
                          <Text style={[styles.btnPrimarySolidText, { fontSize: 11.5 }]}>Review Estimate</Text>
                        </Pressable>
                      ) : ['IN_DELIVERY', 'READY', 'PREPARING'].includes(ord.status) ? (
                        <Pressable
                          style={[styles.btnPrimarySolid, { flex: 1, paddingVertical: 6 }]}
                          onPress={() => {
                            setActiveTrackingOrder(ord);
                            setActiveNav('order-tracking');
                          }}
                        >
                          <Truck size={12} color="#FFFFFF" />
                          <Text style={[styles.btnPrimarySolidText, { fontSize: 11.5 }]}>Track</Text>
                        </Pressable>
                      ) : (
                        <Pressable
                          style={[styles.btnSecondary, { flex: 1, paddingVertical: 6 }]}
                          onPress={() => {
                            setActiveReceiptOrder(ord);
                            setActiveNav('payments');
                          }}
                        >
                          <Receipt size={12} color="#146C43" />
                          <Text style={[styles.btnSecondaryText, { fontSize: 11.5, color: '#146C43' }]}>Receipt</Text>
                        </Pressable>
                      )}
                    </View>
                  </View>
                ))}
              </View>
            </View>

            {/* Patient Support Helpline Card */}
            <View style={[styles.whiteCard, { backgroundColor: '#F4FAF6', borderColor: '#CDE6D6' }]}>
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#EBF5EE', alignItems: 'center', justifyContent: 'center' }}>
                  <Phone size={18} color="#146C43" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 11, fontWeight: '800', color: '#146C43', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    PATIENT SUPPORT HELPLINE
                  </Text>
                  <Text style={{ fontSize: 15, fontWeight: '900', color: '#104D35' }}>1800-MEDIGO (1800-633-446)</Text>
                  <Text style={{ fontSize: 11.5, color: '#66716B', marginTop: 2 }}>
                    Connect with a licensed pharmacist for dosage or substitution guidance. Free service for Medigo patients.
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
              title="Our Partner Medical Shops"
              subtitle="Our network of verified licensed partner pharmacies across Chennai. Informational directory only — Central Admin reviews prescriptions, assigns fulfillment pharmacies, and configures customer pricing."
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

            {/* Location context card */}
            <View style={styles.locationContextCard}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                <View style={styles.locationIconBox}>
                  <MapPin size={22} color="#166534" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.deliveringToTitle}>
                    Delivering to: {selectedAddress ? `${selectedAddress.label} · ${selectedAddress.line1}, ${selectedAddress.area}, ${selectedAddress.city}` : 'Home · 12, Gandhi Street, Adyar, Chennai'}
                  </Text>
                  <Text style={styles.deliveringToSub}>
                    Partner medical shops in <Text style={{ fontWeight: '800' }}>{selectedAddress?.area || 'Adyar'}</Text> and surrounding localities provide standard and express courier dispatch.
                  </Text>
                </View>
              </View>
              <Pressable
                style={styles.btnChangeLocation}
                onPress={() => setAddressManagerModal(true)}
              >
                <Text style={styles.btnChangeLocationText}>Change Location</Text>
              </Pressable>
            </View>

            {/* Search Input */}
            <View style={styles.searchBar}>
              <Search size={16} color="#66716B" />
              <TextInput
                style={styles.searchInput}
                placeholder="Search partner shop by name or locality…"
                placeholderTextColor="#8F9A94"
                value={pharmacySearchQuery}
                onChangeText={setPharmacySearchQuery}
              />
            </View>

            {/* Area Filter Pills */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
              {uniqueAreas.map((area) => {
                const isActive = pharmacyAreaFilter === area;
                return (
                  <Pressable
                    key={area}
                    style={[styles.areaFilterPill, isActive && styles.areaFilterPillActive]}
                    onPress={() => setPharmacyAreaFilter(area)}
                  >
                    <Text style={[styles.areaFilterPillText, isActive && styles.areaFilterPillTextActive]}>
                      {area === 'All' ? 'All Areas' : area}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Partner Pharmacy Informational Cards */}
            <View style={{ gap: 16 }}>
              {filteredPharmacies.map((pharm) => {
                const isExpress = selectedAddress && selectedAddress.area.toLowerCase() === pharm.area.toLowerCase();

                return (
                  <View key={pharm.id} style={styles.pharmacyCardModern}>
                    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                      <View style={styles.pharmacyIconBox}>
                        <Building2 size={24} color="#146C43" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.pharmacyCardName}>{pharm.name}</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 3, flexWrap: 'wrap' }}>
                          <View style={styles.verifiedLicenseBadge}>
                            <ShieldCheck size={12} color="#047857" />
                            <Text style={styles.verifiedLicenseBadgeText}>
                              Verified License · {pharm.licenseRef || 'DL-TN/2024/091'}
                            </Text>
                          </View>
                          <Text style={styles.pharmacyDistanceText}>{pharm.distance || '1.2 km away'}</Text>
                        </View>
                      </View>
                    </View>

                    {/* Metadata details box */}
                    <View style={styles.pharmacyMetaBox}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <MapPin size={13} color="#146C43" />
                        <Text style={styles.pharmacyMetaLineText}>
                          <Text style={{ fontWeight: '700' }}>Address / Location:</Text> {pharm.area}, Chennai, Tamil Nadu
                        </Text>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Clock size={13} color="#66716B" />
                        <Text style={styles.pharmacyMetaLineText}>
                          <Text style={{ fontWeight: '700' }}>Hours:</Text> {pharm.operatingHours || '8:00 AM – 11:00 PM'}
                        </Text>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Truck size={13} color={isExpress ? '#15803d' : '#66716B'} />
                        <Text style={[styles.pharmacyMetaLineText, { color: isExpress ? '#15803d' : '#66716B', fontWeight: isExpress ? '700' : '500' }]}>
                          {isExpress ? 'Express 30-min Delivery to your address' : 'Standard Delivery'}
                        </Text>
                      </View>
                    </View>

                    {/* Informational Partner Footer - No selection / ordering actions */}
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#f1f5f9' }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <ShieldCheck size={14} color="#166534" />
                        <Text style={{ fontSize: 12, fontWeight: '700', color: '#166534' }}>Registered Network Partner</Text>
                      </View>
                      <Text style={{ fontSize: 11.5, color: '#64748b' }}>Informational Partner Only</Text>
                    </View>
                  </View>
                );
              })}
            </View>
            </View>
          </View>
        )}



        {/* =========================================================================
            VIEW 4: UPLOAD PRESCRIPTION
            ========================================================================= */}
        {activeNav === 'upload-rx' && (
          <View>
            <ScreenGradientHeader
              title="Upload Doctor's Prescription"
              subtitle="Attach a clear digital scan, photo, or PDF prescription for licensed pharmacist verification."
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

            {/* Delivery Address & Location Selection */}
            <View style={styles.whiteCard}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.reviewSectionTag}>1. DELIVERY ADDRESS &amp; LOCATION</Text>
                <Pressable onPress={() => setAddressManagerModal(true)}>
                  <Text style={styles.linkText}>Change Location</Text>
                </Pressable>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={[styles.pharmacyIconBoxSelected, { backgroundColor: '#EBF5EE' }]}>
                  <MapPin size={20} color="#146C43" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.addressLineName}>
                    {(selectedAddress || savedAddresses[0] || DEFAULT_ADDRESSES[0])?.label || 'Home'} · {(selectedAddress || savedAddresses[0] || DEFAULT_ADDRESSES[0])?.receiverName || name || 'Patient'}
                  </Text>
                  <Text style={styles.metaLineText}>
                    {(selectedAddress || savedAddresses[0] || DEFAULT_ADDRESSES[0])?.line1}, {(selectedAddress || savedAddresses[0] || DEFAULT_ADDRESSES[0])?.area}, {(selectedAddress || savedAddresses[0] || DEFAULT_ADDRESSES[0])?.city} {(selectedAddress || savedAddresses[0] || DEFAULT_ADDRESSES[0])?.postalCode}
                  </Text>
                  <Text style={styles.metaLineText}>Phone: {(selectedAddress || savedAddresses[0] || DEFAULT_ADDRESSES[0])?.receiverPhone || phone || '9876543210'}</Text>
                </View>
              </View>
            </View>

            {/* Regulatory Acceptance Notice - Requirement 2 */}
            <View style={[styles.prescriptionNoticeBox, { backgroundColor: '#FEF3C7', borderColor: '#F59E0B' }]}>
              <AlertTriangle size={18} color="#B45309" />
              <Text style={[styles.prescriptionNoticeText, { color: '#92400E', fontWeight: '600' }]}>
                Please upload a valid medical prescription issued by a qualified healthcare professional. Ordinary handwritten papers, personal notes, and unrelated documents are not accepted.
              </Text>
            </View>

            {/* Verification Notice */}
            <View style={styles.prescriptionNoticeBox}>
              <ShieldCheck size={18} color="#166534" />
              <Text style={styles.prescriptionNoticeText}>
                <Text style={{ fontWeight: '800' }}>Manual Pharmacist Verification:</Text> No automated AI or OCR extracts details. The original document is transmitted directly to your selected pharmacy for manual verification of medicines, strengths, and statutory compliance.
              </Text>
            </View>

            {/* Dropzone */}
            <Pressable style={styles.prescriptionDropzone} onPress={handlePrescriptionPick}>
              <FileUp size={44} color="#146C43" />
              <Text style={styles.dropzoneTitle}>Tap to select doctor prescription</Text>
              <Text style={styles.dropzoneSubtitle}>Supports PDF, JPG, PNG or WebP files (up to 10 MB)</Text>
              <View style={styles.btnSelectFileFileUp}>
                <FileUp size={15} color="#FFFFFF" />
                <Text style={styles.btnSelectFileFileUpText}>Select File from Device</Text>
              </View>
            </Pressable>

            {prescriptionError ? (
              <View style={styles.errorNotice}>
                <Text style={styles.errorNoticeText}>{prescriptionError}</Text>
              </View>
            ) : null}

            {/* Attachment Preview Card */}
            {prescriptionFile && (
              <View style={styles.attachmentPreviewCard}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                  <View style={styles.attachmentIconBox}>
                    <FileText size={24} color="#146C43" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.attachmentFileName} numberOfLines={1}>{prescriptionFile.name}</Text>
                    <Text style={styles.attachmentFileSize}>
                      {((prescriptionFile.size || 0) / 1024).toFixed(1)} KB · Ready for Manual Pharmacist Review
                    </Text>
                  </View>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Pressable onPress={() => setPrescriptionPreviewModal(true)}>
                    <Text style={{ color: '#146C43', fontWeight: '800', fontSize: 13 }}>Preview</Text>
                  </Pressable>
                  <Pressable onPress={handlePrescriptionPick}>
                    <Text style={{ color: '#146C43', fontWeight: '800', fontSize: 13 }}>Replace</Text>
                  </Pressable>
                  <Pressable onPress={removePrescription}>
                    <Text style={styles.removeFileLink}>Remove</Text>
                  </Pressable>
                </View>
              </View>
            )}

            {/* Preferred Medical Shop & Special Instructions Section */}
            <View style={styles.whiteCard}>
              <Text style={styles.reviewSectionTag}>2. PREFERRED MEDICAL SHOP &amp; SPECIAL INSTRUCTIONS (OPTIONAL)</Text>
              <Text style={{ fontSize: 11.5, color: '#66716B', marginVertical: 4 }}>
                Do you have a preferred medical shop or any special instructions?
              </Text>
              <View style={{ gap: 6, marginTop: 6 }}>
                <Text style={styles.fieldLabel}>Preferred Medical Shop (Optional)</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="Enter your preferred medical shop name..."
                  placeholderTextColor="#8F9A94"
                  value={preferredMedicalShop}
                  onChangeText={setPreferredMedicalShop}
                />
                <Text style={{ fontSize: 11.5, color: '#6B7280' }}>
                  Example: ABC Medicals.
                </Text>
              </View>

              <View style={{ gap: 6, marginTop: 10 }}>
                <Text style={styles.fieldLabel}>Special Dispensing Notes (Optional)</Text>
                <TextInput
                  style={styles.textInputArea}
                  multiline
                  numberOfLines={3}
                  placeholder="e.g. Please deliver for 30 days; call me if specific brand is out of stock…"
                  placeholderTextColor="#8F9A94"
                  value={prescriptionNotes}
                  onChangeText={setPrescriptionNotes}
                />
              </View>
            </View>

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginTop: 10 }}>
              <Pressable style={[styles.btnSecondary, { flex: 1 }]} onPress={() => setActiveNav('dashboard')}>
                <Text style={styles.btnSecondaryText}>Cancel</Text>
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
                  <Text style={styles.btnPrimarySolidText}>Submit Prescription</Text>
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
              subtitle="Please review your selected pharmacy, requested medicines, and delivery destination before submitting for pharmacist inspection."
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

            {/* Central Prescription Routing Card */}
            <View style={styles.whiteCard}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.reviewSectionTag}>PRESCRIPTION ROUTING</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={[styles.pharmacyIconBoxSelected, { backgroundColor: '#EBF5EE' }]}>
                  <ShieldCheck size={20} color="#146C43" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.pharmacyTitleName}>Central Admin Review &amp; Assignment</Text>
                  <Text style={styles.metaLineText}>Your request will be submitted directly to Medigo Central Admin for verification and assignment to an authorized partner pharmacy.</Text>
                  {preferredMedicalShop ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
                      <Star size={13} color="#166534" />
                      <Text style={[styles.metaLineText, { color: '#166534', fontWeight: '700' }]}>Preferred Medical Shop: {preferredMedicalShop}</Text>
                    </View>
                  ) : null}
                </View>
              </View>
            </View>

            {/* Delivery Destination Card */}
            <View style={styles.whiteCard}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.reviewSectionTag}>DELIVERY DESTINATION</Text>
                <Pressable onPress={() => setAddressManagerModal(true)}>
                  <Text style={styles.linkText}>Change Address</Text>
                </Pressable>
              </View>
              <Text style={styles.addressLineName}>{(selectedAddress || savedAddresses[0] || DEFAULT_ADDRESSES[0])?.label || 'Home'} · {(selectedAddress || savedAddresses[0] || DEFAULT_ADDRESSES[0])?.receiverName || name || 'Patient'}</Text>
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
                              Partial Quantity: Requesting {item.quantity} of {prescribed} prescribed. Flagged for pharmacy review.
                            </Text>
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
              ) : (
                <Text style={styles.emptyCartNotice}>
                  No specific catalogue medicines selected. This request will be fulfilled based strictly on your attached prescription.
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
                      <Text style={styles.linkText}>Replace File</Text>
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
                      {((prescriptionFile.size || 0) / 1024).toFixed(1)} KB · Issue Date: {prescriptionIssueDate || 'Today'}
                    </Text>
                    <Text style={[styles.metaLineText, { fontSize: 11 }]}>
                      Expiry: {calculatePrescriptionExpiry(prescriptionIssueDate) || '3 months from issue'}
                    </Text>
                  </View>
                  <Pressable
                    style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6, backgroundColor: '#EBF5EE', borderWidth: 1, borderColor: '#A3D9B8' }}
                    onPress={() => setPrescriptionPreviewModal(true)}
                  >
                    <Text style={{ color: '#146C43', fontWeight: '800', fontSize: 12 }}>Preview</Text>
                  </Pressable>
                </View>
                {isIssueDateUnconfirmed && (
                  <View style={{ marginTop: 8, padding: 6, backgroundColor: '#FEF3C7', borderRadius: 6 }}>
                    <Text style={{ fontSize: 11, color: '#92400E', fontWeight: '700' }}>
                      Flagged: Issue date unconfirmed. Requires pharmacy verification.
                    </Text>
                  </View>
                )}
                <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 8 }}>
                  <Pressable onPress={() => setActiveNav('upload-rx')}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#146C43' }}>Edit Prescription Details →</Text>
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
                    <Text style={styles.rxPromptTitle}>Have a doctor's prescription slip?</Text>
                    <Text style={styles.rxPromptSub}>
                      Attaching your Rx helps the pharmacist fulfill restricted and Rx-required medications.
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
                    onPress={() => setActiveNav('upload-rx')}
                  >
                    <Text style={styles.btnSelectRxFullText}>Upload Rx Screen →</Text>
                  </Pressable>
                </View>
              </View>
            )}

            {/* Submission Explanatory Notice */}
            <View style={styles.submissionNoticeBox}>
              <Text style={styles.submissionNoticeText}>
                <Text style={{ fontWeight: '800' }}>Submitted directly to Admin Backend.</Text> Medigo Central Admin reviews your prescription, assigns an authorized partner pharmacy, and approves final customer pricing before payment.
              </Text>
            </View>

            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Pressable style={[styles.btnSecondary, { flex: 1 }]} onPress={() => setActiveNav('dashboard')}>
                <Text style={styles.btnSecondaryText}>Back to Dashboard</Text>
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
                    <Text style={styles.btnPrimarySolidText}>Submit Prescription</Text>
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
              subtitle="Track requests awaiting pharmacy review and estimates."
              horizontalPad={horizontalPad}
              compact={isCompactScreen}
              maxContentWidth={maxContentWidth}
              rightSlot={
                <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                  <Pressable
                    style={styles.headerActionGlassBtn}
                    onPress={() => setActiveNav('upload-rx')}
                  >
                    <Text style={styles.headerActionGlassBtnText}>Upload Rx</Text>
                  </Pressable>
                  <Pressable
                    style={styles.headerActionWhiteBtn}
                    onPress={() => setActiveNav('upload-rx')}
                  >
                    <Text style={styles.headerActionWhiteBtnText}>+ New Request</Text>
                  </Pressable>
                </View>
              }
            />
            <View
              style={[
                styles.screenBodyContainer,
                { paddingHorizontal: horizontalPad },
                maxContentWidth ? { maxWidth: maxContentWidth } : null,
              ]}
            >

            {/* Filter Tabs (Exact match to Screenshot 3: All Requests, Action Required (1), Under Pharmacy Review) */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
              {[
                { key: 'ALL' as const, label: 'All Requests' },
                { key: 'ACTION' as const, label: 'Action Required (1)' },
                { key: 'REVIEWING' as const, label: 'Under Pharmacy Review' },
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
                  if (requestFilter === 'ACTION') return o.status === 'ESTIMATED' || o.clarificationRequired;
                  if (requestFilter === 'REVIEWING') return ['NEW', 'REVIEWING', 'ASSIGNED'].includes(o.status);
                  if (requestFilter === 'ESTIMATED') return o.status === 'ESTIMATED';
                  if (requestFilter === 'COMPLETED') return ['APPROVED', 'PREPARING', 'READY', 'IN_DELIVERY', 'DELIVERED'].includes(o.status);
                  if (requestFilter === 'CANCELLED') return ['CANCELLED', 'UNAVAILABLE'].includes(o.status);
                  return true;
                })
                .map((reqOrd) => {
                  const isEstimated = reqOrd.status === 'ESTIMATED';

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
                                {statusInfo.label.toUpperCase()}
                              </Text>
                            </View>
                          );
                        })()}
                      </View>
                      <Text style={styles.requestCardSub}>
                        Fulfilling Pharmacy: <Text style={{ fontWeight: '700' }}>{reqOrd.pharmacyAssignments?.[0]?.pharmacy?.name || 'Apollo Pharmacy'}</Text> • Submitted: {formatSubmittedDate(reqOrd.createdAt)}
                      </Text>

                      {/* Rejection Banner - Requirement 2 */}
                      {(reqOrd.prescriptionVerificationStatus === 'REJECTED' || reqOrd.status === 'REJECTED') && (
                        <View style={[styles.clarificationAlertBox, { backgroundColor: '#FEF2F2', borderColor: '#FCA5A5', marginTop: 8 }]}>
                          <AlertTriangle size={16} color="#DC2626" />
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.clarificationAlertText, { color: '#B91C1C', fontWeight: '800' }]}>
                              Prescription Rejected by Pharmacy
                            </Text>
                            <Text style={{ fontSize: 12, color: '#7F1D1D', marginTop: 2 }}>
                              Reason: {reqOrd.rejectionReason || 'Uploaded document was determined to be an ordinary paper, shopping list, or invalid prescription. Prescriptions must be issued by a registered medical practitioner.'}
                            </Text>
                            <Text style={{ fontSize: 11, color: '#991B1B', marginTop: 4, fontWeight: '700' }}>
                              Payment and checkout are blocked.
                            </Text>
                          </View>
                        </View>
                      )}

                      {/* Verification Required Banner - Requirement 2 */}
                      {(reqOrd.prescriptionVerificationStatus === 'VERIFICATION_REQUIRED' || reqOrd.status === 'NEEDS_DETAILS') && (
                        <View style={[styles.clarificationAlertBox, { backgroundColor: '#FEF3C7', borderColor: '#FCD34D', marginTop: 8 }]}>
                          <AlertTriangle size={16} color="#D97706" />
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.clarificationAlertText, { color: '#92400E', fontWeight: '800' }]}>
                              Pharmacy Verification Required
                            </Text>
                            <Text style={{ fontSize: 12, color: '#78350F', marginTop: 2 }}>
                              Pharmacist is manually inspecting prescription authenticity and doctor issue date before issuing estimate. Payment cannot proceed until verified.
                            </Text>
                          </View>
                        </View>
                      )}

                      {/* Prescription Issue & Expiry Metadata */}
                      {reqOrd.prescriptionIssueDate && (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }}>
                          <Clock size={13} color="#6B7280" />
                          <Text style={{ fontSize: 11.5, color: '#4B5563' }}>
                            Issue Date: <Text style={{ fontWeight: '700' }}>{reqOrd.prescriptionIssueDate}</Text> · Expiry: <Text style={{ fontWeight: '700' }}>{reqOrd.prescriptionExpiryDate || calculatePrescriptionExpiry(reqOrd.prescriptionIssueDate)}</Text>
                          </Text>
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

                      {isEstimated && reqOrd.prescriptionVerificationStatus !== 'REJECTED' && reqOrd.prescriptionVerificationStatus !== 'VERIFICATION_REQUIRED' && (
                        <Pressable
                          style={[styles.btnPrimarySolid, { marginBottom: 8 }]}
                          onPress={() => {
                            const targetOrd: Order = {
                              ...reqOrd,
                              estimates: reqOrd.estimates && reqOrd.estimates.length > 0 ? reqOrd.estimates : SAMPLE_ORDERS[2].estimates,
                            };
                            setActiveEstimateOrder(targetOrd);
                            setActiveNav('estimate-review');
                          }}
                        >
                          <Text style={styles.btnPrimarySolidText}>Review Estimate (₹{reqOrd.estimates?.[0]?.total || '125.50'})</Text>
                          <ArrowRight size={14} color="#FFFFFF" />
                        </Pressable>
                      )}

                      {/* Action buttons (Exact match to Screenshot 3: Ask Support + Cancel Request side by side) */}
                      <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                        <Pressable
                          style={styles.btnAskSupportOutline}
                          onPress={() => setActiveNav('support')}
                        >
                          <Text style={styles.btnAskSupportOutlineText}>Ask Support</Text>
                        </Pressable>
                        <Pressable
                          style={styles.btnCancelRequestOutline}
                          onPress={() => handleCancelRequest(reqOrd.id)}
                        >
                          <Text style={styles.btnCancelRequestOutlineText}>Cancel Request</Text>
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
            VIEW 7: PHARMACY ESTIMATE REVIEW
            ========================================================================= */}
        {activeNav === 'estimate-review' && activeEstimateOrder && (
          <View>
            <ScreenGradientHeader
              title="Pharmacy Estimate Review"
              subtitle={`Itemized binding pricing and proposed substitutes prepared by ${activeEstimateOrder.pharmacyAssignments?.[0]?.pharmacy?.name || 'Apollo Pharmacy'}.`}
              horizontalPad={horizontalPad}
              compact={isCompactScreen}
              maxContentWidth={maxContentWidth}
              topSlot={
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <Pressable onPress={() => setActiveNav('requests')}>
                    <Text style={styles.headerLinkWhite}>My Requests</Text>
                  </Pressable>
                  <Text style={styles.headerCrumbSep}>/</Text>
                  <Text style={styles.headerCrumbSep}>{activeEstimateOrder.publicId}</Text>
                  <Text style={styles.headerCrumbSep}>/</Text>
                  <Text style={styles.headerCrumbCurrent}>Estimate Review</Text>
                </View>
              }
              badgeSlot={
                <View style={styles.amberBadge}>
                  <Text style={styles.amberBadgeText}>Awaiting Approval</Text>
                </View>
              }
            />
            <View
              style={[
                styles.screenBodyContainer,
                { paddingHorizontal: horizontalPad },
                maxContentWidth ? { maxWidth: maxContentWidth } : null,
              ]}
            >

            {/* Metadata 3-col info */}
            <View style={styles.estimateMetaCardsContainer}>
              <View style={styles.estimateMetaCardItem}>
                <Text style={styles.estimateMetaCardLabel}>Fulfilling Pharmacy</Text>
                <Text style={styles.estimateMetaCardVal}>{activeEstimateOrder.pharmacyAssignments?.[0]?.pharmacy?.name}</Text>
                <Text style={styles.estimateMetaCardSub}>{activeEstimateOrder.pharmacyAssignments?.[0]?.pharmacy?.area} · Verified DL</Text>
              </View>
              <View style={styles.estimateMetaCardItem}>
                <Text style={styles.estimateMetaCardLabel}>Estimate Reference</Text>
                <Text style={styles.estimateMetaCardVal}>{(activeEstimateOrder.estimates?.[0]?.id || 'est-v1') || 'EST-v1'}</Text>
                <Text style={styles.estimateMetaCardSub}>Version 1 · Currency: INR (₹)</Text>
              </View>
              <View style={styles.estimateMetaCardItem}>
                <Text style={styles.estimateMetaCardLabel}>Valid Until</Text>
                <Text style={[styles.estimateMetaCardVal, { color: '#b45309' }]}>24 Hours from Issue</Text>
                <Text style={styles.estimateMetaCardSub}>Price locked upon approval</Text>
              </View>
            </View>

            {/* Pharmacist Dispensing Notes */}
            {activeEstimateOrder.estimates?.[0]?.note && (
              <View style={styles.pharmacistAdviceBox}>
                <MessageCircle size={18} color="#854d0e" />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: '#854d0e' }}>Pharmacist Advice & Clinical Note:</Text>
                  <Text style={{ fontSize: 12.5, color: '#854d0e', marginTop: 2 }}>{activeEstimateOrder.estimates?.[0]?.note}</Text>
                </View>
              </View>
            )}

            {/* Itemized Medicine Breakdown */}
            <View style={styles.whiteCard}>
              <Text style={{ fontSize: 15, fontWeight: '800', color: '#202824', marginBottom: 12 }}>
                Itemized Medicine Quotes & Alternatives
              </Text>

              <View style={{ gap: 10 }}>
                {(activeEstimateOrder.estimates?.[0]?.items || SAMPLE_ORDERS[2].estimates[0].items)?.map((item, idx) => {
                  const isAlternative = item.isAlternative || item.supplyStatus === 'Alternative Proposed';
                  const isUnavailable = item.supplyStatus === 'Unavailable';
                  const isApproved = approvedAlternatives[item.id || ''] !== false;

                  return (
                    <View
                      key={item.id || idx}
                      style={[
                        styles.estimateItemCard,
                        isUnavailable && { backgroundColor: '#fef2f2', borderColor: '#fecaca' },
                        isAlternative && { backgroundColor: '#fffbeb', borderColor: '#fef08a' },
                      ]}
                    >
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.estimateItemTitle}>{item.description}</Text>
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
                        <Text style={styles.estimateItemTotalAmount}>₹{item.lineTotal}</Text>
                      </View>

                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#f1f5f9' }}>
                        <Text style={{ fontSize: 12, color: '#66716B' }}>
                          Qty: <Text style={{ fontWeight: '700' }}>{item.quantity}</Text> · Unit: ₹{item.unitPrice}
                        </Text>

                        {!isUnavailable ? (
                          <Pressable
                            style={[styles.btnDecisionToggle, isApproved ? styles.btnDecisionApproved : styles.btnDecisionDeclined]}
                            onPress={() => setApprovedAlternatives((prev) => ({ ...prev, [item.id || '']: !isApproved }))}
                          >
                            {isApproved ? <Check size={12} color="#166534" /> : <X size={12} color="#991b1b" />}
                            <Text style={[styles.btnDecisionToggleText, isApproved ? { color: '#166534' } : { color: '#991b1b' }]}>
                              {isApproved ? 'Accept' : 'Decline'}
                            </Text>
                          </Pressable>
                        ) : (
                          <Text style={{ fontSize: 11, color: '#8F9A94', fontWeight: '700' }}>Excluded</Text>
                        )}
                      </View>
                    </View>
                  );
                })}
              </View>
            </View>

            {/* Payment & Estimate Summary */}
            {(() => {
              const est = activeEstimateOrder.estimates?.[0];
              const medicineSubtotal = Number(activeEstimateOrder.retailPrice ?? est?.retailTotal ?? est?.total ?? activeEstimateOrder.partnerPrice ?? 350);
              const platformMargin = Number(activeEstimateOrder.platformMargin ?? 0);
              const deliveryCharge = Number(activeEstimateOrder.deliveryCharge ?? 0);
              const finalPayable = Number(activeEstimateOrder.finalTotal ?? activeEstimateOrder.finalCustomerPayable ?? (medicineSubtotal + platformMargin + deliveryCharge));
              const customerMedicinePrice = Number(activeEstimateOrder.customerMedicinePrice ?? (medicineSubtotal + platformMargin));

              return (
                <View style={styles.whiteCard}>
                  <Text style={{ fontSize: 15, fontWeight: '800', color: '#202824', marginBottom: 10 }}>Final Quotation Summary</Text>
                  <View style={styles.billLine}>
                    <Text style={styles.billLineLabel}>Medicines Subtotal:</Text>
                    <Text style={styles.billLineVal}>₹{medicineSubtotal.toFixed(2)}</Text>
                  </View>
                  <View style={styles.billLine}>
                    <Text style={styles.billLineLabel}>Delivery Charge:</Text>
                    <Text style={styles.billLineVal}>₹{deliveryCharge.toFixed(2)}</Text>
                  </View>
                  <View style={styles.billLine}>
                    <Text style={styles.billLineLabel}>MediGo additional amount:</Text>
                    <Text style={styles.billLineVal}>₹{(customerMedicinePrice - medicineSubtotal).toFixed(2)}</Text>
                  </View>
                  <View style={[styles.billLine, { borderTopWidth: 2, borderTopColor: '#D9E2DC', paddingTop: 8, marginTop: 4 }]}>
                    <Text style={styles.billTotalLabel}>Final Payable Amount:</Text>
                    <Text style={styles.billTotalVal}>₹{finalPayable.toFixed(2)}</Text>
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
                <Text style={styles.btnPrimarySolidText}>
                  Accept &amp; Send to Pharmacy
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
                  <Text style={[styles.btnSecondaryText, { color: '#146C43' }]}>Ask Pharmacist</Text>
                </Pressable>
                <Pressable
                  style={[styles.btnDangerOutline, { flex: 1 }]}
                  onPress={() => decideEstimate(activeEstimateOrder.id, (activeEstimateOrder.estimates?.[0]?.id || 'est-v1'), 'CANCELLED')}
                >
                  <Text style={styles.btnDangerOutlineText}>Reject Quotation</Text>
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
          const orderToCheck = activeCheckoutOrder || activeEstimateOrder || orders[0] || SAMPLE_ORDERS[2];
          const isRejectedOrder = orderToCheck?.prescriptionVerificationStatus === 'REJECTED' || orderToCheck?.status === 'REJECTED';
          const isVerificationRequiredOrder = orderToCheck?.prescriptionVerificationStatus === 'VERIFICATION_REQUIRED' || orderToCheck?.status === 'NEEDS_DETAILS';

          return (
          <View>
            <ScreenGradientHeader
              title="Checkout & Payment"
              subtitle="Review approved medications and select your preferred payment method to begin medicine packaging."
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
                    Reason: {orderToCheck?.rejectionReason || 'The uploaded file is an ordinary handwritten paper or invalid prescription.'}
                  </Text>
                  <Text style={{ fontSize: 11, color: '#991B1B', marginTop: 4, fontWeight: '700' }}>
                    Payment cannot proceed for rejected prescriptions.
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
                    Pharmacy staff must establish the authenticity of this prescription before payment can be processed.
                  </Text>
                </View>
              </View>
            )}

            {/* Approved Items Summary */}
            <View style={styles.whiteCard}>
              <Text style={{ fontSize: 15, fontWeight: '800', color: '#202824', marginBottom: 10 }}>Approved Medicine Order Summary</Text>
              <View style={styles.requestItemsBox}>
                <View style={styles.requestItemLine}>
                  <Text style={styles.requestItemLineDesc}>Paracetamol 500 mg (Strip of 10)</Text>
                  <Text style={styles.requestItemLineQty}>₹20.00</Text>
                </View>
                <View style={styles.requestItemLine}>
                  <Text style={styles.requestItemLineDesc}>Amoxyclav 625 mg (Generic Co-Amoxiclav)</Text>
                  <Text style={styles.requestItemLineQty}>₹185.00</Text>
                </View>
                <View style={[styles.requestItemLine, { borderTopWidth: 1, borderTopColor: '#D9E2DC', paddingTop: 6 }]}>
                  <Text style={{ fontSize: 12.5, color: '#66716B' }}>Delivery Fee:</Text>
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#146C43' }}>FREE</Text>
                </View>
                <View style={[styles.requestItemLine, { paddingTop: 4 }]}>
                  <Text style={{ fontSize: 14, fontWeight: '900', color: '#202824' }}>Total Payable:</Text>
                  <Text style={{ fontSize: 16, fontWeight: '900', color: '#146C43' }}>₹205.00</Text>
                </View>
              </View>
            </View>

            {/* Delivery Destination */}
            <View style={styles.whiteCard}>
              <Text style={styles.reviewSectionTag}>DELIVERY DESTINATION</Text>
              <Text style={styles.addressLineName}>{selectedAddress?.label} · {selectedAddress?.receiverName || name}</Text>
              <Text style={styles.metaLineText}>{selectedAddress?.line1}, {selectedAddress?.area}, {selectedAddress?.city} {selectedAddress?.postalCode}</Text>
              <Text style={styles.metaLineText}>Phone: {selectedAddress?.receiverPhone || phone}</Text>
            </View>

            {/* Payment Method Selection */}
            <View style={styles.whiteCard}>
              <Text style={{ fontSize: 15, fontWeight: '800', color: '#202824', marginBottom: 12 }}>Select Payment Method</Text>
              <Pressable
                style={[styles.paymentMethodCard, paymentMethod === 'COD' && styles.paymentMethodCardActive]}
                onPress={() => setPaymentMethod('COD')}
              >
                <View style={styles.radioDot}>
                  {paymentMethod === 'COD' && <View style={styles.radioDotInner} />}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.paymentMethodTitle}>Cash on Delivery (COD)</Text>
                  <Text style={styles.paymentMethodSub}>Pay with cash or UPI QR code at your doorstep upon handover.</Text>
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
                  <Text style={styles.paymentMethodTitle}>Online Payment (UPI / Cards)</Text>
                  <Text style={styles.paymentMethodSub}>Instant checkout via Google Pay, PhonePe, Cards or NetBanking.</Text>
                </View>
              </Pressable>
            </View>

            {/* Delivery Notes */}
            <View style={{ gap: 6 }}>
              <Text style={styles.fieldLabel}>Delivery Instructions (Optional)</Text>
              <TextInput
                style={styles.textInput}
                placeholder="e.g. Leave package with front desk security…"
                placeholderTextColor="#8F9A94"
                value={checkoutNotes}
                onChangeText={setCheckoutNotes}
              />
            </View>

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
              <Pressable style={[styles.btnSecondary, { flex: 1 }]} onPress={() => setActiveNav('requests')}>
                <Text style={styles.btnSecondaryText}>Cancel</Text>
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
                <Text style={styles.btnPrimarySolidText}>Pay & Confirm (₹205.00) →</Text>
              </Pressable>
            </View>
            </View>
          </View>
          );
        })()}

        {/* =========================================================================
            VIEW 9: LIVE DELIVERY TRACKING
            ========================================================================= */}
        {activeNav === 'order-tracking' && activeTrackingOrder && (() => {
          const partner = activeTrackingOrder.deliveryAssignments?.[0]?.partner || { name: '', phone: '', vehicle: '' };
          const pharmacyName = activeTrackingOrder.pharmacyAssignments?.[0]?.pharmacy?.name || 'Apollo Pharmacy (Adyar Express)';
          const customerAddress = activeTrackingOrder.address
            ? `${activeTrackingOrder.address.line1}, ${activeTrackingOrder.address.area}, ${activeTrackingOrder.address.city}`
            : '12, Gandhi Street, Adyar, Chennai';
          const customerName = activeTrackingOrder.address?.receiverName || 'Priya Raman';

          const etaMinutes = Math.max(2, Math.floor(mobileSecondsLeft / 60));
          const etaSecs = mobileSecondsLeft % 60;

          const getPhaseWeights = (status: string) => {
            if (status === 'DELIVERED') return 4;
            if (['IN_DELIVERY', 'PICKED_UP'].includes(status)) return 3;
            if (['PREPARING', 'READY', 'ASSIGNED'].includes(status)) return 2;
            return 1;
          };
          const currentPhase = getPhaseWeights(activeTrackingOrder.status);

          const digits = (activeTrackingOrder.publicId || '').replace(/\D/g, '');
          const deliveryOtp = deliveryCode || (digits + '753799').slice(-6);

          // Rider simulated coordinates scaled dynamically to screen width
          const mapCanvasWidth = Math.max(240, (maxContentWidth || windowWidth) - horizontalPad * 2 - 38);
          const riderLeft = Math.round(40 + mobileSimulatedProgress * Math.max(100, mapCanvasWidth - 135));
          const riderTop = Math.round(35 + mobileSimulatedProgress * 75);

          return (
            <View>
              <View style={styles.screenGradientHeaderWrap}>
                <View
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    top: -320,
                    left: 0,
                    right: 0,
                    height: 322,
                    backgroundColor: '#2DCE6A',
                  }}
                />
                <SmoothGradientBackdrop bands={SUBPAGE_GRADIENT_BANDS} baseColor="#FFFFFF" />
                <View
                  style={[
                    { paddingHorizontal: horizontalPad, width: '100%', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
                    maxContentWidth ? { maxWidth: maxContentWidth } : null,
                  ]}
                >
                  <Pressable
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
                    onPress={() => setActiveNav('orders')}
                  >
                    <Text style={styles.headerLinkWhite}>← My Orders</Text>
                    <Text style={styles.headerCrumbSep}>/</Text>
                    <Text style={styles.headerCrumbCurrent}>{activeTrackingOrder.publicId}</Text>
                  </Pressable>
                  <View style={styles.headerGlassBadge}>
                    <Text style={styles.headerGlassBadgeText}>{activeTrackingOrder.status.replaceAll('_', ' ')}</Text>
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
                    <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: '#16A34A' }} />
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#0F172A', letterSpacing: 0.5 }}>
                      LIVE GPS · 15-MIN EXPRESS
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

                <View>
                  <Text style={{ fontSize: 28, fontWeight: '900', color: '#0F172A', letterSpacing: -0.4 }}>
                    {!partner.name && activeTrackingOrder.status !== 'DELIVERED'
                      ? 'Finding a Delivery Partner'
                      : activeTrackingOrder.status === 'DELIVERED'
                      ? 'Delivered'
                      : `Arriving in ${etaMinutes} mins`}
                  </Text>
                  <Text style={{ fontSize: 13.5, color: '#475569', marginTop: 6, lineHeight: 20 }}>
                    {!partner.name && activeTrackingOrder.status !== 'DELIVERED'
                      ? 'Your order is ready and we are finding a delivery partner.'
                      : activeTrackingOrder.status === 'DELIVERED'
                      ? 'Your medicine package was safely delivered to your doorstep.'
                      : `${partner.name} is on the way to ${activeTrackingOrder.address?.area || 'your delivery address'} with your insulated medicine package.`}
                  </Text>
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
                            ? `${Math.round(mobileSimulatedProgress * 65 + 25)}%`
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

              {/* =========================================================================
                  2. MOBILE LIVE VECTOR MAP CANVAS (SWIGGY / BLINKIT STYLE)
                  ========================================================================= */}
              <View style={styles.whiteCard}>
                <View
                  style={{
                    height: 240,
                    backgroundColor: '#F2F6F4',
                    borderRadius: 14,
                    overflow: 'hidden',
                    position: 'relative',
                    borderWidth: 1,
                    borderColor: '#D9E2DC',
                  }}
                >
                  {/* Floating Map HUD Top */}
                  <View
                    style={{
                      position: 'absolute',
                      top: 10,
                      left: 10,
                      right: 10,
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      zIndex: 10,
                    }}
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                        backgroundColor: 'rgba(255,255,255,0.92)',
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderRadius: 14,
                        shadowColor: '#000',
                        shadowOffset: { width: 0, height: 1 },
                        shadowOpacity: 0.1,
                        shadowRadius: 3,
                        elevation: 2,
                      }}
                    >
                      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#146C43' }} />
                      <Text style={{ fontSize: 10.5, fontWeight: '800', color: '#146C43' }}>LIVE GPS · SATELLITE</Text>
                    </View>
                    <View
                      style={{
                        backgroundColor: 'rgba(255,255,255,0.92)',
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderRadius: 14,
                        shadowColor: '#000',
                        shadowOffset: { width: 0, height: 1 },
                        shadowOpacity: 0.1,
                        shadowRadius: 3,
                        elevation: 2,
                      }}
                    >
                      <Text style={{ fontSize: 10.5, fontWeight: '800', color: '#202824' }}>1.2 km away · 26 km/h</Text>
                    </View>
                  </View>

                  {/* Road Grid Lines */}
                  {/* Horizontal Roads */}
                  <View style={{ position: 'absolute', top: 50, left: 0, right: 0, height: 18, backgroundColor: '#FFFFFF', borderTopWidth: 1, borderBottomWidth: 1, borderColor: '#E2EBE5' }} />
                  <View style={{ position: 'absolute', top: 130, left: 0, right: 0, height: 18, backgroundColor: '#FFFFFF', borderTopWidth: 1, borderBottomWidth: 1, borderColor: '#E2EBE5' }} />
                  {/* Vertical Roads */}
                  <View style={{ position: 'absolute', left: 70, top: 0, bottom: 0, width: 18, backgroundColor: '#FFFFFF', borderLeftWidth: 1, borderRightWidth: 1, borderColor: '#E2EBE5' }} />
                  <View style={{ position: 'absolute', left: 190, top: 0, bottom: 0, width: 18, backgroundColor: '#FFFFFF', borderLeftWidth: 1, borderRightWidth: 1, borderColor: '#E2EBE5' }} />

                  {/* Park Block (Adyar Eco Park) */}
                  <View style={{ position: 'absolute', left: 10, top: 75, width: 50, height: 48, backgroundColor: '#E8F5EC', borderRadius: 8, padding: 4 }}>
                    <Text style={{ fontSize: 8.5, color: '#4A7C59', fontWeight: '700' }}>Park</Text>
                  </View>

                  {/* Waterway (Adyar River) */}
                  <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 32, backgroundColor: '#E0F2FE', opacity: 0.9, justifyContent: 'center', paddingLeft: 14 }}>
                    <Text style={{ fontSize: 9, color: '#0284C7', fontWeight: '700' }}>Adyar River 〰️</Text>
                  </View>

                  {/* Street Labels */}
                  <Text style={{ position: 'absolute', top: 53, left: 95, fontSize: 8.5, color: '#8F9A94', fontWeight: '700', letterSpacing: 0.3 }}>
                    SARDAR PATEL RD
                  </Text>
                  <Text style={{ position: 'absolute', top: 133, left: 85, fontSize: 8.5, color: '#8F9A94', fontWeight: '700', letterSpacing: 0.3 }}>
                    GANDHI NAGAR 3RD MAIN
                  </Text>

                  {/* Start Node: Pharmacy */}
                  <View style={{ position: 'absolute', top: 40, left: 24, alignItems: 'center' }}>
                    <View style={{ backgroundColor: '#FFFFFF', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, borderWidth: 1, borderColor: '#146C43', marginBottom: 2 }}>
                      <Text style={{ fontSize: 8.5, fontWeight: '800', color: '#146C43' }}>Apollo</Text>
                    </View>
                    <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: '#146C43', alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ color: '#fff', fontSize: 10, fontWeight: '900' }}>+</Text>
                    </View>
                  </View>

                  {/* Destination Node: Customer Home */}
                  <View style={{ position: 'absolute', top: 110, right: 26, alignItems: 'center' }}>
                    <View style={{ backgroundColor: '#FFFFFF', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, borderWidth: 1, borderColor: '#DC2626', marginBottom: 2 }}>
                      <Text style={{ fontSize: 8.5, fontWeight: '800', color: '#DC2626' }}>Home</Text>
                    </View>
                    <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: '#DC2626', alignItems: 'center', justifyContent: 'center' }}>
                      <House size={10} color="#FFFFFF" />
                    </View>
                  </View>

                  {/* Moving Rider Marker & Tooltip */}
                  <View style={{ position: 'absolute', top: riderTop, left: riderLeft, alignItems: 'center' }}>
                    {/* Tooltip speech bubble */}
                    <View
                      style={{
                        backgroundColor: '#FFFFFF',
                        borderWidth: 1.5,
                        borderColor: '#146C43',
                        borderRadius: 10,
                        paddingHorizontal: 8,
                        paddingVertical: 3,
                        marginBottom: 4,
                        shadowColor: '#000',
                        shadowOffset: { width: 0, height: 2 },
                        shadowOpacity: 0.15,
                        shadowRadius: 3,
                        elevation: 3,
                      }}
                    >
                      <Text style={{ fontSize: 9.5, fontWeight: '800', color: '#146C43' }}>
                        {partner.name} · {etaMinutes}m
                      </Text>
                    </View>

                    {/* Concentric Radar Rings & Rider Avatar */}
                    <View
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 16,
                        backgroundColor: 'rgba(32, 201, 151, 0.25)',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <View
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: 12,
                          backgroundColor: '#146C43',
                          alignItems: 'center',
                          justifyContent: 'center',
                          borderWidth: 2,
                          borderColor: '#FFFFFF',
                        }}
                      >
                        <Truck size={12} color="#FFFFFF" />
                      </View>
                    </View>
                  </View>

                  {/* Map Bottom HUD Controls */}
                  <View style={{ position: 'absolute', bottom: 36, right: 10, flexDirection: 'row', gap: 6 }}>
                    <Pressable
                      style={{
                        backgroundColor: '#FFFFFF',
                        borderRadius: 14,
                        paddingHorizontal: 8,
                        paddingVertical: 4,
                        borderWidth: 1,
                        borderColor: '#D9E2DC',
                      }}
                      onPress={() => {
                        setMobileIsSimulating(!mobileIsSimulating);
                        setMobileFeedbackNotice(mobileIsSimulating ? 'Simulation paused.' : 'Live GPS tracking resumed.');
                      }}
                    >
                      <Text style={{ fontSize: 10, fontWeight: '700', color: '#146C43' }}>
                        {mobileIsSimulating ? '⏸ Pause' : '▶ Play'}
                      </Text>
                    </Pressable>
                  </View>
                </View>

                {/* Map Bottom Stats Bar */}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderColor: '#E7EEEA' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <ShieldCheck size={14} color="#146C43" />
                    <Text style={{ fontSize: 11.5, color: '#66716B' }}>
                      <Text style={{ fontWeight: '700', color: '#202824' }}>Box Temp: 22°C</Text> · Sealed
                    </Text>
                  </View>
                  <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#146C43' }}>Medigo Express Handoff</Text>
                </View>
              </View>



              {/* =========================================================================
                  3. DELIVERY PARTNER PROFILE & ACTIONS (SWIGGY / BLINKIT STYLE)
                  ========================================================================= */}
              <View style={styles.whiteCard}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 14, borderBottomWidth: 1, borderColor: '#E7EEEA' }}>
                  <View style={styles.riderAvatar}>
                    <Truck size={22} color="#146C43" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={styles.riderNameTitle}>{partner.name}</Text>
                      <View style={{ backgroundColor: '#E8F5EC', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                          <Star size={12} color="#146C43" />
                          <Text style={{ fontSize: 10.5, fontWeight: '800', color: '#146C43' }}>4.9 (1.4k+)</Text>
                        </View>
                      </View>
                    </View>
                    <Text style={styles.metaLineText}>Vehicle: {partner.vehicle || 'Two-Wheeler'} · Verified Partner</Text>
                    <Text style={[styles.metaLineText, { color: '#146C43', fontWeight: '700', marginTop: 2 }]}>
                      Status: En route to destination · ~{etaMinutes} mins ETA
                    </Text>
                  </View>
                </View>

                {/* Call Rider Button (Preserving link) */}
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

                {/* Quick Delivery Instructions (Iconic Blinkit/Swiggy Feature) */}
                <View style={{ marginTop: 14 }}>
                  <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#202824', marginBottom: 8 }}>
                    Quick Instructions for {partner.name}:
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
                    <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#202824' }}>Tip your rider</Text>
                    <Text style={{ fontSize: 11, color: '#8F9A94' }}>100% goes to {partner.name}</Text>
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
                          <Text style={{ fontSize: 11.5, fontWeight: '800', color: isSelected ? '#FFFFFF' : '#202824' }}>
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
                  <Text style={{ fontSize: 15, fontWeight: '800', color: '#202824' }}>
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
                  Show this code to your delivery partner when your order arrives. It expires after 10 minutes.
                </Text>

                {deliveryCodeExpiry ? (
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
                    {deliveryOtp}
                  </Text>
                  <Pressable
                    style={{
                      backgroundColor: '#146C43',
                      borderRadius: 10,
                      paddingVertical: 9,
                      paddingHorizontal: 14,
                    }}
                    onPress={() => void requestDeliveryCode(activeTrackingOrder.id)}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' }}>
                      Refresh Delivery Code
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
                    <Text style={{ fontSize: 15, fontWeight: '800', color: '#202824' }}>
                      Delivery Timeline Milestones (7/7)
                    </Text>
                    <Text style={{ fontSize: 11.5, color: '#66716B', marginTop: 2 }}>
                      Multi-point verified fulfillment audit trail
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
                      { key: 'CONFIRMED', label: '1. Order Confirmed', desc: 'Customer estimate approved and payment recorded.' },
                      { key: 'PREPARING', label: '2. Pharmacy Preparing Order', desc: 'Licensed pharmacist inspecting, packing & sealing package.' },
                      { key: 'READY', label: '3. Ready for Pickup', desc: 'Package sealed with safety lock, awaiting delivery partner.' },
                      { key: 'ASSIGNED', label: '4. Delivery Partner Assigned', desc: 'A delivery partner accepted this order.' },
                      { key: 'PICKED_UP', label: '5. Package Picked Up', desc: 'Delivery partner has collected sealed medicines package.' },
                      { key: 'IN_DELIVERY', label: '6. Out for Delivery', desc: 'Partner is currently en route to your delivery address.' },
                      { key: 'DELIVERED', label: '7. Delivered', desc: 'Delivered safely to destination.' },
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
                      const currentWeight =
                        activeTrackingOrder.status === 'DELIVERED'
                          ? 7
                          : activeTrackingOrder.status === 'IN_DELIVERY'
                          ? 6
                          : activeTrackingOrder.status === 'PREPARING'
                          ? 2
                          : activeTrackingOrder.status === 'READY'
                          ? (activeTrackingOrder.deliveryAssignments?.length ? 4 : 3)
                          : 1;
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
                          <View style={{ flex: 1 }}>
                            <Text
                              style={[
                                styles.stepLabel,
                                isCurrent && { color: '#146C43', fontWeight: '800' },
                                isDone && { color: '#202824', fontWeight: '700' },
                              ]}
                            >
                              {step.label}
                            </Text>
                            <Text style={{ fontSize: 11.5, color: '#66716B', marginTop: 2 }}>{step.desc}</Text>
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
                    <Text style={{ fontSize: 13, fontWeight: '800', color: '#202824' }}>Delivering To:</Text>
                  </View>
                  <Text style={{ fontSize: 13.5, fontWeight: '700', color: '#202824' }}>{customerName}</Text>
                  <Text style={{ fontSize: 12, color: '#66716B', lineHeight: 16 }}>{customerAddress}</Text>

                  <View style={{ height: 1, backgroundColor: '#E7EEEA', marginVertical: 4 }} />

                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Building2 size={16} color="#146C43" />
                      <Text style={{ fontSize: 12.5, color: '#66716B' }}>
                        Pharmacy: <Text style={{ fontWeight: '700', color: '#202824' }}>{pharmacyName}</Text>
                      </Text>
                    </View>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#146C43' }}>
                      Paid ₹{activeTrackingOrder.estimates?.[0]?.total || '131.00'}
                    </Text>
                  </View>
                </View>
              </View>

              {/* =========================================================================
                  7. ACTION BUTTONS (PRESERVING ALL FEATURES EXACTLY)
                  ========================================================================= */}
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Pressable style={[styles.btnSecondary, { flex: 1 }]} onPress={() => setActiveNav('orders')}>
                  <Text style={styles.btnSecondaryText}>Back to Orders</Text>
                </Pressable>
                <Pressable
                  style={[styles.btnSecondary, { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }]}
                  onPress={() => setActiveReceiptOrder(activeTrackingOrder)}
                >
                  <Receipt size={14} color="#202824" />
                  <Text style={styles.btnSecondaryText}>Receipt</Text>
                </Pressable>
                <Pressable
                  style={[styles.btnPrimarySolid, { flex: 1.2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }]}
                  onPress={() => handleReorder(activeTrackingOrder)}
                >
                  <RotateCcw size={14} color="#FFFFFF" />
                  <Text style={styles.btnPrimarySolidText}>Reorder</Text>
                </Pressable>
              </View>
            </View>
            </View>
          );
        })()}

        {/* =========================================================================
            VIEW 10: ORDER HISTORY (EXACT MATCH TO IMAGE 3 REFERENCE)
            ========================================================================= */}
        {activeNav === 'orders' && (
          <View>
            <ScreenGradientHeader
              title="Order History"
              subtitle="Confirmed orders, ongoing deliveries, and past completed transactions."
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

            {/* Orders List (Exact match to Image 3) */}
            <View style={{ gap: 14 }}>
              {orders
                .filter((o) => {
                  if (orderHistoryFilter === 'ACTIVE') return ['CONFIRMED', 'PREPARING', 'READY', 'IN_DELIVERY'].includes(o.status);
                  if (orderHistoryFilter === 'DELIVERED') return o.status === 'DELIVERED';
                  if (orderHistoryFilter === 'CANCELLED') return o.status === 'CANCELLED';
                  return true;
                })
                .map((ord) => (
                  <View key={ord.id} style={styles.whiteCard}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <Text style={styles.requestCardPublicId}>{ord.publicId}</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        {(() => {
                          const statusInfo = formatRequiredStatus(ord.status, ord.prescriptionVerificationStatus, ord.paymentStatus);
                          return (
                            <View style={styles.statusBadgeCapsule}>
                              <Text style={styles.statusBadgeCapsuleText}>{statusInfo.label.toUpperCase()}</Text>
                            </View>
                          );
                        })()}
                        <View style={styles.badgeCashOnDelivery}>
                          <Text style={styles.textCashOnDelivery}>CASH ON DELIVERY</Text>
                        </View>
                      </View>
                    </View>
                    <Text style={styles.requestCardSub}>
                      Pharmacy: <Text style={{ fontWeight: '700' }}>{ord.pharmacyAssignments?.[0]?.pharmacy?.name || 'Apollo Pharmacy'}</Text> • Ordered: {formatOrderedDate(ord.createdAt)}
                    </Text>

                    {/* Item list */}
                    <View style={styles.requestItemsBox}>
                      {ord.items?.map((it, idx) => (
                        <View key={idx} style={styles.requestItemLine}>
                          <Text style={styles.requestItemLineDesc}>{it.description}</Text>
                          <Text style={styles.requestItemLineQty}>Qty: {it.quantity}</Text>
                        </View>
                      ))}
                    </View>

                    {/* Actions (Exact match to Screenshot 4: View Receipt + Reorder side by side) */}
                    <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
                      <Pressable
                        style={styles.btnOrderActionOutline}
                        onPress={() => {
                          setActiveReceiptOrder(ord);
                          setActiveNav('payments');
                        }}
                      >
                        <Receipt size={14} color="#1e293b" />
                        <Text style={styles.btnOrderActionOutlineText}>View Receipt</Text>
                      </Pressable>
                      <Pressable
                        style={styles.btnOrderActionOutline}
                        onPress={() => {
                          setSuccessNotice(`Reordering items from ${ord.publicId}...`);
                          setActiveNav('upload-rx');
                        }}
                      >
                        <RotateCcw size={14} color="#1e293b" />
                        <Text style={styles.btnOrderActionOutlineText}>Reorder</Text>
                      </Pressable>
                    </View>
                  </View>
                ))}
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
              subtitle="Manage destination locations for medicine order delivery and express pharmacy zone checking."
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
              subtitle="Official tax invoices, digital pharmacy receipts, and completed payment records."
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
                          <Text style={{ fontSize: 15, fontWeight: '800', color: '#202824' }}>Invoice for {paidOrd.publicId}</Text>
                          <View style={styles.defaultBadge}>
                            <Text style={styles.defaultBadgeText}>{paidOrd.paymentStatus || 'PAID'}</Text>
                          </View>
                        </View>
                        <Text style={styles.metaLineText}>
                          Dispensed by: {paidOrd.pharmacyAssignments?.[0]?.pharmacy?.name} · Ref: {paidOrd.paymentRef || 'TXN-99214'}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={{ fontSize: 11, color: '#8F9A94' }}>Amount Paid</Text>
                        <Text style={styles.estimatedPayableAmount}>₹{paidOrd.estimates[0]?.total}</Text>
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

                    <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 10 }}>
                      <Pressable style={styles.btnSecondary} onPress={() => Alert.alert('Tax Invoice', `Invoice PDF for ${paidOrd.publicId} is downloaded.`)}>
                        <Text style={styles.btnSecondaryText}>Print Tax Invoice</Text>
                      </Pressable>
                      <Pressable style={styles.btnPrimarySolid} onPress={() => handleReorder(paidOrd)}>
                        <RotateCcw size={14} color="#FFFFFF" />
                        <Text style={styles.btnPrimarySolidText}>Reorder Items</Text>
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
              title="Notification Center"
              subtitle="Updates on your medicine quote requests, pharmacist reviews, prescription notices, and driver dispatches."
              horizontalPad={horizontalPad}
              compact={isCompactScreen}
              maxContentWidth={maxContentWidth}
              rightSlot={
                <Pressable
                  style={styles.headerActionGlassBtn}
                  onPress={() => {
                    setNotifications((prev) => prev.map((n) => ({ ...n, readAt: new Date().toISOString() })));
                    setSuccessNotice('All notifications marked as read.');
                  }}
                >
                  <Text style={styles.headerActionGlassBtnText}>Mark All Read</Text>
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

            <View style={{ gap: 10 }}>
              {notifications.map((notif) => (
                <Pressable
                  key={notif.id}
                  style={[styles.whiteCard, !notif.readAt && { borderLeftWidth: 4, borderLeftColor: '#146C43' }]}
                  onPress={() => {
                    if (notif.targetNav) setActiveNav(notif.targetNav);
                    else if (notif.orderId) {
                      const ord = orders.find((o) => o.id === notif.orderId);
                      if (ord?.status === 'ESTIMATED') {
                        setActiveEstimateOrder(ord);
                        setActiveNav('estimate-review');
                      } else if (ord) {
                        setActiveTrackingOrder(ord);
                        setActiveNav('order-tracking');
                      }
                    }
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#202824' }}>{notif.title}</Text>
                    <Text style={{ fontSize: 11, color: '#8F9A94' }}>
                      {new Date(notif.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 12.5, color: '#66716B', marginTop: 4, lineHeight: 17 }}>{notif.message}</Text>
                </Pressable>
              ))}
            </View>
            </View>
          </View>
        )}

        {/* =========================================================================
            VIEW 14: HELP & PATIENT SUPPORT
            ========================================================================= */}
        {activeNav === 'support' && (
          <View>
            <ScreenGradientHeader
              title="Patient Help & Support Center"
              subtitle="Have questions about prescription clarity, medicine quotes, or delivery status? Reach our dedicated healthcare team."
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
                <Text style={{ fontSize: 13, fontWeight: '800', color: '#202824', marginTop: 4 }}>Toll-Free Helpline</Text>
                <Text style={{ fontSize: 14, fontWeight: '900', color: '#146C43' }}>1800-MEDIGO</Text>
                <Text style={{ fontSize: 10.5, color: '#8F9A94' }}>6:00 AM – 11:00 PM</Text>
              </Pressable>

              <Pressable
                style={[styles.whiteCard, { flex: 1, backgroundColor: '#f0fdf4', borderColor: '#bbf7d0' }]}
                onPress={() => Linking.openURL('https://wa.me/919876543210')}
              >
                <MessageCircle size={22} color="#166534" />
                <Text style={{ fontSize: 13, fontWeight: '800', color: '#166534', marginTop: 4 }}>WhatsApp Care Chat</Text>
                <Text style={{ fontSize: 14, fontWeight: '900', color: '#16a34a' }}>+91 98765 43210</Text>
                <Text style={{ fontSize: 10.5, color: '#4ade80' }}>Instant Pharmacist</Text>
              </Pressable>
            </View>

            {/* Support Form */}
            <View style={styles.whiteCard}>
              <Text style={{ fontSize: 15, fontWeight: '800', color: '#202824', marginBottom: 12 }}>Submit Support Inquiry</Text>

              {supportSuccessNotice && (
                <View style={styles.successNotice}>
                  <Text style={styles.successNoticeText}>Your inquiry was received. A support pharmacist will respond shortly.</Text>
                </View>
              )}

              <View style={{ gap: 6, marginBottom: 10 }}>
                <Text style={styles.fieldLabel}>Category</Text>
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
                <Text style={styles.fieldLabel}>Message Details</Text>
                <TextInput
                  style={styles.textInputArea}
                  multiline
                  numberOfLines={4}
                  placeholder="Please describe your question or order concern in detail…"
                  placeholderTextColor="#8F9A94"
                  value={supportMessage}
                  onChangeText={setSupportMessage}
                />
              </View>

              <Pressable style={styles.btnPrimarySolid} disabled={busy} onPress={submitSupportTicket}>
                <Text style={styles.btnPrimarySolidText}>{busy ? 'Sending Inquiry…' : 'Send Message to Support'}</Text>
              </Pressable>
            </View>

            {/* FAQs */}
            <View style={styles.whiteCard}>
              <Text style={{ fontSize: 15, fontWeight: '800', color: '#202824', marginBottom: 10 }}>Frequently Asked Questions</Text>
              <View style={{ gap: 8 }}>
                <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#202824' }}>Why does my request show "Under Pharmacy Review"?</Text>
                <Text style={{ fontSize: 11.5, color: '#66716B' }}>Licensed pharmacists inspect prescription validity and batch stock before generating an itemized binding estimate.</Text>
                <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#202824', marginTop: 4 }}>Can I reject or substitute a suggested alternative?</Text>
                <Text style={{ fontSize: 11.5, color: '#66716B' }}>Yes! You have full independent control to approve or decline every proposed substitute directly on the Estimate Review screen.</Text>
                <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#202824', marginTop: 4 }}>When do I pay for my medicines?</Text>
                <Text style={{ fontSize: 11.5, color: '#66716B' }}>You only pay after you review and accept the pharmacy estimate. No charges are made when submitting requests.</Text>
              </View>
            </View>
            </View>
          </View>
        )}

        {/* =========================================================================
            VIEW 15: CUSTOMER PROFILE & SETTINGS (EXACT MATCH TO IMAGE 5 REFERENCE)
            ========================================================================= */}
        {activeNav === 'profile' && (
          <View>
            <ScreenGradientHeader
              title="Customer Profile & Settings"
              subtitle="Manage your personal information, contact credentials, and account security."
              horizontalPad={horizontalPad}
              compact={isCompactScreen}
              maxContentWidth={maxContentWidth}
            />
            <View
              style={[
                styles.screenBodyContainer,
                { paddingHorizontal: horizontalPad, gap: 16 },
                maxContentWidth ? { maxWidth: maxContentWidth } : null,
              ]}
            >

            {/* Profile Card */}
            <View style={styles.whiteCard}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 18 }}>
                <Pressable
                  style={styles.profileAvatarLargeContainer}
                  onPress={() => setAvatarPickerModal(true)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityLabel="Change Profile Photo"
                >
                  {avatarUrl ? (
                    <Image source={{ uri: resolveAvatarUrl(avatarUrl) }} style={styles.profileAvatarLargeImg} />
                  ) : (
                    <View style={styles.profileAvatarLarge}>
                      <Text style={styles.profileAvatarLargeText}>{name ? name.charAt(0).toUpperCase() : (email ? email.charAt(0).toUpperCase() : 'U')}</Text>
                    </View>
                  )}
                  <View style={styles.avatarEditBadge}>
                    <Camera size={11} color="#FFFFFF" />
                  </View>
                </Pressable>
                <View style={{ flex: 1 }}>
                  <Text style={styles.profileNameTitle}>{name || (email ? email.split('@')[0] : 'Patient')}</Text>
                  <Text style={styles.profileRoleSubtitle}>Verified Medigo Patient Account</Text>
                  <Pressable
                    style={styles.btnChangeAvatarPill}
                    onPress={() => setAvatarPickerModal(true)}
                  >
                    <Text style={styles.btnChangeAvatarPillText}>Change Photo</Text>
                  </Pressable>
                </View>
              </View>

              <View style={{ gap: 12 }}>
                <View style={{ gap: 6 }}>
                  <Text style={styles.fieldLabel}>Full Name</Text>
                  <TextInput
                    style={styles.textInput}
                    value={name}
                    onChangeText={setName}
                  />
                </View>

                <View style={{ gap: 6 }}>
                  <Text style={styles.fieldLabel}>Registered Phone</Text>
                  <TextInput
                    style={styles.textInput}
                    value={phone}
                    onChangeText={setPhone}
                    keyboardType="phone-pad"
                  />
                </View>

                <View style={{ gap: 6 }}>
                  <Text style={styles.fieldLabel}>Email Address</Text>
                  <TextInput
                    style={[styles.textInput, { backgroundColor: '#F5F7F6', color: '#66716B' }]}
                    editable={false}
                    value={email}
                  />
                </View>

                <Pressable
                  style={styles.btnSaveProfile}
                  onPress={handleSaveProfileChanges}
                >
                  <Text style={styles.btnSaveProfileText}>Save Profile Changes</Text>
                </Pressable>
              </View>
            </View>

            {/* 2. SAVED DELIVERY ADDRESSES SECTION (Exact match to Customer Web) */}
            <View style={styles.whiteCard}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={{ fontSize: 16, fontWeight: '800', color: '#202824', marginBottom: 3 }}>Saved Delivery Addresses</Text>
                  <Text style={{ fontSize: 12, color: '#66716B', lineHeight: 16 }}>
                    Manage destination locations for medicine order delivery and express pharmacy zone checking.
                  </Text>
                </View>
                <Pressable
                  style={styles.btnSmallAdd}
                  onPress={() => setAddressFormModal(true)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Plus size={14} color="#146C43" />
                  <Text style={styles.btnSmallAddText}>+ Add New</Text>
                </Pressable>
              </View>

              {savedAddresses.length === 0 ? (
                <View style={{ padding: 20, backgroundColor: '#F9FBF9', borderRadius: 12, borderWidth: 1, borderColor: '#D9E2DC', borderStyle: 'dashed', alignItems: 'center' }}>
                  <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#EBF5EE', alignItems: 'center', justifyContent: 'center', marginBottom: 10 }}>
                    <MapPin size={22} color="#146C43" />
                  </View>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: '#202824', marginBottom: 4 }}>No Addresses Saved</Text>
                  <Text style={{ fontSize: 12, color: '#66716B', textAlign: 'center', marginBottom: 12 }}>
                    Add your delivery address to enable express doorstep delivery from verified local pharmacies.
                  </Text>
                  <Pressable
                    style={styles.btnPrimarySolid}
                    onPress={() => setAddressFormModal(true)}
                  >
                    <Text style={styles.btnPrimarySolidText}>+ Add Delivery Address</Text>
                  </Pressable>
                </View>
              ) : (
                <View style={{ gap: 12 }}>
                  {savedAddresses.map((addr) => {
                    const isCurrent = selectedAddress?.id === addr.id;
                    return (
                      <View
                        key={addr.id}
                        style={[
                          styles.addressCardInner,
                          isCurrent && { borderColor: '#146C43', borderWidth: 2 }
                        ]}
                      >
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <MapPin size={15} color="#146C43" />
                            <Text style={styles.addressLineName}>{addr.label}</Text>
                          </View>
                          {addr.isDefault && (
                            <View style={styles.defaultBadge}>
                              <Text style={styles.defaultBadgeText}>Default Address</Text>
                            </View>
                          )}
                        </View>
                        <Text style={styles.metaLineText}>Recipient: {addr.receiverName || name} ({addr.receiverPhone || phone})</Text>
                        <Text style={styles.metaLineText}>{addr.line1}, {addr.area}, {addr.city} {addr.postalCode}</Text>

                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F0F2F1' }}>
                          <View style={{ flexDirection: 'row', gap: 8 }}>
                            {!isCurrent ? (
                              <Pressable
                                style={styles.btnSmallSecondary}
                                onPress={() => {
                                  setSelectedAddress(addr);
                                  setSuccessNotice(`Active delivery address switched to "${addr.label}" (${addr.area}).`);
                                }}
                              >
                                <Text style={styles.btnSmallSecondaryText}>Set Active</Text>
                              </Pressable>
                            ) : (
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                <Check size={13} color="#146C43" />
                                <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#146C43' }}>Active</Text>
                              </View>
                            )}

                            {!addr.isDefault && (
                              <Pressable
                                style={styles.btnSmallSecondary}
                                onPress={() => handleSetDefaultAddress(addr)}
                              >
                                <Text style={styles.btnSmallSecondaryText}>Set Default</Text>
                              </Pressable>
                            )}
                          </View>

                          <Pressable
                            style={{ padding: 6 }}
                            onPress={() => handleDeleteAddress(addr.id)}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          >
                            <Trash2 size={16} color="#DC2626" />
                          </Pressable>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>

            {/* 3. Sign Out Card */}
            <View style={styles.signOutCardRow}>
              <View>
                <Text style={styles.signOutCardTitle}>Sign Out of Account</Text>
                <Text style={styles.signOutCardSub}>Sign out on this device.</Text>
              </View>
              <Pressable
                style={styles.btnSignOutOutline}
                onPress={() => setLogoutConfirmModal(true)}
              >
                <Text style={styles.btnSignOutOutlineText}>Sign Out</Text>
              </Pressable>
            </View>
            </View>
          </View>
        )}
      </ScrollView>

      {/* =========================================================================
          4. BOTTOM NAVIGATION BAR (Exact match to Screenshots: Active tab in black outline box)
          ========================================================================= */}
      <View style={[styles.bottomNav, isCompactScreen && { paddingHorizontal: 4 }]}>
        {[
          { nav: 'dashboard' as NavItem, label: 'Home', icon: (c: string) => <House size={isCompactScreen ? 18 : 20} color={c} /> },
          { nav: 'pharmacies' as NavItem, label: 'Pharmacies', icon: (c: string) => <Building2 size={isCompactScreen ? 18 : 20} color={c} /> },
          { nav: 'requests' as NavItem, label: 'Requests', icon: (c: string) => <ClipboardList size={isCompactScreen ? 18 : 20} color={c} /> },
          { nav: 'orders' as NavItem, label: 'Orders', icon: (c: string) => <Package size={isCompactScreen ? 18 : 20} color={c} /> },
          { nav: 'profile' as NavItem, label: 'Profile', icon: (c: string) => <UserRound size={isCompactScreen ? 18 : 20} color={c} /> },
        ].map((tab) => {
          const isActive =
            activeNav === tab.nav ||
            (tab.nav === 'requests' && activeNav === 'estimate-review') ||
            (tab.nav === 'orders' && activeNav === 'order-tracking');
          return (
            <Pressable
              key={tab.nav}
              style={[
                styles.bottomNavBtn,
                isCompactScreen && { paddingHorizontal: 4 },
                isActive && styles.bottomNavBtnActive,
                isActive && isCompactScreen && { paddingHorizontal: 7 },
              ]}
              onPress={() => setActiveNav(tab.nav)}
            >
              {tab.icon(isActive ? '#007a50' : '#64748b')}
              <Text
                numberOfLines={1}
                style={[
                  styles.bottomNavLabel,
                  isCompactScreen && { fontSize: 10 },
                  isActive && styles.bottomNavLabelActive,
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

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
                <X size={20} color="#202824" />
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
                      'Patient name and issue date are legible',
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
                <X size={20} color="#202824" />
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
                        <Text style={{ fontSize: 14, fontWeight: '800', color: '#202824' }}>{addr.label}</Text>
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
                <X size={20} color="#202824" />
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
                <X size={20} color="#202824" />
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

              <Text style={{ fontSize: 13, fontWeight: '700', color: '#202824', marginBottom: 12 }}>Or choose a preset avatar:</Text>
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

      {/* Address Onboarding Modal (After Registration / Location Asking Flow) */}
      <Modal visible={showAddressOnboarding} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { maxHeight: '92%' }]}>
            <View style={{ alignItems: 'center', padding: 18, borderBottomWidth: 1, borderBottomColor: '#D9E2DC' }}>
              <View style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: '#EBF5EE', alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
                <MapPin size={24} color="#146C43" />
              </View>
              <Text style={{ fontSize: 18, fontWeight: '900', color: '#104D35' }}>Set Delivery Address</Text>
              <Text style={{ fontSize: 12.5, color: '#66716B', textAlign: 'center', marginTop: 4, paddingHorizontal: 10 }}>
                Add where you'd like your medicines delivered so we can connect you with licensed local pharmacies.
              </Text>
            </View>

            <ScrollView style={{ padding: 16 }}>
              {/* Option 1: Use My Location (GPS Auto-Detection) */}
              <Pressable
                style={styles.btnUseLocation}
                disabled={locationDetecting}
                onPress={detectMobileLocation}
              >
                <Navigation size={18} color="#146C43" />
                <Text style={styles.btnUseLocationText}>
                  {locationDetecting ? 'Detecting GPS Location…' : 'Use My Current Location'}
                </Text>
              </Pressable>

              {locationStatus ? (
                <View style={styles.locationBanner}>
                  <CheckCircle2 size={16} color="#166534" />
                  <Text style={styles.locationBannerText}>{locationStatus}</Text>
                </View>
              ) : null}

              {/* Option 2: Written Column / Manual Address Fields */}
              <View style={{ gap: 10 }}>
                <View style={{ gap: 4 }}>
                  <Text style={styles.fieldLabel}>Address Label</Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. Home, Office, Clinic"
                    value={addrLabel}
                    onChangeText={setAddrLabel}
                  />
                </View>

                <View style={{ gap: 4 }}>
                  <Text style={styles.fieldLabel}>House / Flat / Street Name *</Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. Flat 4B, Emerald Residency"
                    value={addrLine1}
                    onChangeText={setAddrLine1}
                  />
                </View>

                <View style={{ gap: 4 }}>
                  <Text style={styles.fieldLabel}>Locality / Area *</Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. Adyar"
                    value={addrArea}
                    onChangeText={setAddrArea}
                  />
                  {/* Quick Area Pills */}
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexDirection: 'row', marginTop: 6 }}>
                    <View style={{ flexDirection: 'row', gap: 6, paddingVertical: 2 }}>
                      {['Adyar', 'Besant Nagar', 'Mylapore', 'T. Nagar', 'Anna Nagar', 'Velachery', 'Guindy'].map((areaName) => (
                        <Pressable
                          key={areaName}
                          style={[
                            styles.areaQuickPill,
                            addrArea.toLowerCase() === areaName.toLowerCase() && styles.areaQuickPillActive,
                          ]}
                          onPress={() => setAddrArea(areaName)}
                        >
                          <Text
                            style={[
                              styles.areaQuickPillText,
                              addrArea.toLowerCase() === areaName.toLowerCase() && styles.areaQuickPillTextActive,
                            ]}
                          >
                            {areaName}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  </ScrollView>
                </View>

                <View style={{ gap: 4 }}>
                  <Text style={styles.fieldLabel}>Street Name / Landmark (Optional)</Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. Near Apollo Pharmacy, 1st Cross Rd"
                    value={addrLandmark}
                    onChangeText={setAddrLandmark}
                  />
                </View>

                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={styles.fieldLabel}>City</Text>
                    <TextInput style={styles.textInput} value={addrCity} onChangeText={setAddrCity} />
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={styles.fieldLabel}>PIN Code</Text>
                    <TextInput
                      style={styles.textInput}
                      value={addrPostalCode}
                      onChangeText={setAddrPostalCode}
                      keyboardType="numeric"
                    />
                  </View>
                </View>

                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={styles.fieldLabel}>Receiver Name</Text>
                    <TextInput style={styles.textInput} value={addrReceiverName} onChangeText={setAddrReceiverName} />
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={styles.fieldLabel}>Receiver Mobile</Text>
                    <TextInput
                      style={styles.textInput}
                      value={addrReceiverPhone}
                      onChangeText={setAddrReceiverPhone}
                      keyboardType="phone-pad"
                    />
                  </View>
                </View>

                <Pressable
                  style={[styles.btnPrimarySolid, { marginTop: 12, marginBottom: 24 }]}
                  disabled={busy}
                  onPress={handleSaveOnboardingAddress}
                >
                  <Text style={styles.btnPrimarySolidText}>
                    {busy ? 'Saving Address…' : 'Save Address & Continue to Dashboard →'}
                  </Text>
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Logout Confirmation Modal */}
      <Modal visible={logoutConfirmModal} animationType="fade" transparent>
        <View style={styles.modalOverlayCenter}>
          <View style={styles.confirmBox}>
            <Text style={styles.confirmTitle}>Sign Out Confirmation</Text>
            <Text style={styles.confirmDesc}>Are you sure you want to sign out of your Medigo patient account?</Text>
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
      </SafeAreaView>
    </View>
  );
}

// =========================================================================
// STARTUP ANIMATED SPLASH SCREEN (Matching customer-web splash)
// =========================================================================

function SplashScreen({ onFinish }: { onFinish: () => void }) {
  const { width } = Dimensions.get('window');
  const scooterX = useRef(new Animated.Value(-width * 0.9)).current;
  const splashOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.timing(scooterX, {
        toValue: 0,
        duration: 900,
        useNativeDriver: true,
      }),
      Animated.delay(800),
      Animated.timing(splashOpacity, {
        toValue: 0,
        duration: 350,
        useNativeDriver: true,
      }),
    ]).start(() => onFinish());
  }, []);

  return (
    <Animated.View style={[styles.splashContainer, { opacity: splashOpacity }]}>
      <StatusBar barStyle="light-content" />
      <View
        pointerEvents="none"
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '38%' }}
      >
        <SmoothGradientBackdrop bands={AUTH_GRADIENT_BANDS} baseColor="#FFFFFF" />
      </View>
      <Animated.View style={{ transform: [{ translateX: scooterX }] }}>
        <Image source={mascotLogo} style={styles.splashMascot} resizeMode="contain" />
      </Animated.View>
      <Text style={styles.splashBrand}>MEDIGO</Text>
      <Text style={styles.splashTagline}>Your Health, Delivered with Care.</Text>
    </Animated.View>
  );
}

// =========================================================================
// AUTHENTICATION SCREEN
// =========================================================================

function AuthScreen({ onLoginSuccess }: { onLoginSuccess: (token: string, user: User, isNewAccount?: boolean) => void }) {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const isCompactScreen = windowWidth < 365;
  const horizontalPad = windowWidth >= 640 ? 28 : isCompactScreen ? 14 : 20;
  const headerTopPad = Math.max(18, Math.min(34, Math.round(windowHeight * 0.03)));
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
            onLoginSuccess(signupRes.accessToken, registeredUser, false);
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

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.authContainer}>
      <ScrollView
        contentContainerStyle={styles.authScroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Top Green-to-White Gradient Header Banner with Medigo Logo & White Text */}
        <View
          style={[
            styles.authGradientHeader,
            {
              paddingTop:
                (Platform.OS === 'android' ? StatusBar.currentHeight || 28 : 0) + headerTopPad,
              paddingHorizontal: horizontalPad,
            },
          ]}
        >
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: -320,
              left: 0,
              right: 0,
              height: 322,
              backgroundColor: '#20C75A',
            }}
          />
          <SmoothGradientBackdrop bands={AUTH_GRADIENT_BANDS} baseColor="#FFFFFF" />
          <View style={styles.authLogoBadge}>
            <Image source={mascotLogo} style={styles.authLogo} resizeMode="contain" />
          </View>
          <Text style={[styles.authBrandTitle, isCompactScreen && { fontSize: 22 }]}>MEDIGO</Text>
          <Text style={styles.authBrandSub}>Medicine Delivery &amp; Prescription Care</Text>
        </View>

        <View style={{ paddingHorizontal: horizontalPad, paddingBottom: 28, backgroundColor: '#FFFFFF' }}>
          <View style={[styles.authCenterCard, isCompactScreen && { padding: 16 }]}>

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
              <Text style={[styles.authToggleText, mode === 'login' && styles.authToggleTextActive]}>Sign In</Text>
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
              <Text style={[styles.authToggleText, mode === 'register' && styles.authToggleTextActive]}>Create Account</Text>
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
                  Use an inbox you can access. Local-only addresses such as @medigo.local cannot receive verification codes.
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

              <Pressable style={[styles.btnPrimarySolid, { marginTop: 4 }]} disabled={busy} onPress={handleAuth}>
                <Text style={styles.btnPrimarySolidText}>
                  {busy ? 'Signing in…' : 'Sign In to Medigo'}
                </Text>
              </Pressable>
            </View>
          )}

          <View style={{ marginTop: 14, alignItems: 'center' }}>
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
          </View>
        </View>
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
    backgroundColor: '#FFFFFF',
  },
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  contentBody: {
    paddingTop: 0,
    paddingBottom: 95,
    backgroundColor: '#FFFFFF',
    flexGrow: 1,
  },
  topGradientWrapper: {
    position: 'relative',
    backgroundColor: '#20C75A',
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0,
  },
  dashboardHeroGradientWrap: {
    position: 'relative',
    paddingTop: 2,
    paddingBottom: 16,
    backgroundColor: '#FFFFFF',
  },
  screenGradientHeaderWrap: {
    position: 'relative',
    paddingTop: 6,
    paddingBottom: 38,
    marginBottom: -10,
    backgroundColor: '#FFFFFF',
  },
  screenBodyContainer: {
    width: '100%',
    alignSelf: 'center',
    gap: 14,
    paddingTop: 2,
    backgroundColor: '#FFFFFF',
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
    color: '#FFFFFF',
    letterSpacing: -0.3,
    textShadowColor: 'rgba(0, 60, 22, 0.16)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  screenGradientSubheading: {
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.94)',
    lineHeight: 18,
    marginTop: 2,
    textShadowColor: 'rgba(0, 60, 22, 0.12)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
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
  headerLinkWhite: {
    fontSize: 13,
    color: '#FFFFFF',
    fontWeight: '800',
  },
  headerCrumbSep: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.82)',
    fontWeight: '600',
  },
  headerCrumbCurrent: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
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
  pageHeading: { fontSize: 22, fontWeight: '900', color: '#202824', letterSpacing: -0.3, marginBottom: 4 },
  pageSubheading: { fontSize: 13, color: '#66716B', lineHeight: 18, marginBottom: 12 },

  // TopBar (Header) - Seamless emerald gradient with crisp white controls
  topBar: {
    height: 60,
    backgroundColor: 'transparent',
    borderBottomWidth: 0,
    elevation: 0,
    shadowOpacity: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
  },
  menuSquircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.42)',
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
  },
  menuBar: {
    width: 18,
    height: 2.2,
    backgroundColor: '#FFFFFF',
    borderRadius: 2,
  },
  navSearchBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navAvatarBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.85)',
  },
  navAvatarImg: {
    width: 38,
    height: 38,
    borderRadius: 12,
  },
  navAvatarInitialBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navAvatarInitialText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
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
    color: '#146C43',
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
    color: '#202824',
  },
  greetingHeader: {
    paddingTop: 4,
    paddingBottom: 2,
  },
  greetingText: {
    fontSize: 27,
    fontWeight: '500',
    color: '#FFFFFF',
    letterSpacing: -0.3,
    textShadowColor: 'rgba(0, 60, 22, 0.16)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  greetingName: {
    fontWeight: '900',
    color: '#FFFFFF',
  },
  topBarLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  hamburgerBtn: {
    padding: 6,
    marginRight: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBarLogo: { width: 32, height: 32 },
  topBarTitle: { fontSize: 13, fontWeight: '800', color: '#202824', maxWidth: 130, lineHeight: 15 },
  topBarRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  locationChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
    maxWidth: 135,
  },
  locationChipDot: { color: '#146C43', fontSize: 13, fontWeight: '900' },
  locationChipText: { fontSize: 11.5, fontWeight: '600', color: '#065f46' },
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
  userAvatarName: { fontSize: 11, fontWeight: '700', color: '#202824' },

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
  deliveringToTitle: { fontSize: 13, fontWeight: '800', color: '#166534', lineHeight: 17 },
  deliveringToSub: { fontSize: 11.5, color: '#15803d', marginTop: 2, lineHeight: 16 },
  btnChangeLocation: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D9E2DC',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  btnChangeLocationText: { fontSize: 12, fontWeight: '700', color: '#202824' },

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
  searchInput: { flex: 1, fontSize: 13, color: '#202824' },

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
  pharmacyCardName: { fontSize: 16, fontWeight: '800', color: '#202824' },
  verifiedLicenseBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ecfdf5',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  verifiedLicenseBadgeText: { fontSize: 10.5, fontWeight: '700', color: '#047857' },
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
  btnUploadRxOutlineText: { fontSize: 12.5, fontWeight: '700', color: '#146C43' },
  btnSelectThisPharmacy: {
    width: '100%',
    borderWidth: 1,
    borderColor: '#146C43',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  btnSelectThisPharmacyText: { fontSize: 13, fontWeight: '800', color: '#146C43' },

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
  requestCardPublicId: { fontSize: 16, fontWeight: '900', color: '#146C43' },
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
  badgeRxAttachedText: { fontSize: 10.5, fontWeight: '700', color: '#047857' },
  requestCardSub: { fontSize: 11.5, color: '#66716B', marginTop: 2 },
  estimatedPayableAmount: { fontSize: 18, fontWeight: '900', color: '#146C43' },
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
  requestItemLineDesc: { fontSize: 12.5, color: '#202824', flex: 1 },
  requestItemLineQty: { fontSize: 12.5, fontWeight: '800', color: '#202824' },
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
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  btnCancelRequestOutlineText: { color: '#C53030', fontSize: 12, fontWeight: '700' },
  btnAskSupportOutline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#D9E2DC',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  btnAskSupportOutlineText: { color: '#146C43', fontSize: 12, fontWeight: '700' },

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
  profileNameTitle: { fontSize: 18, fontWeight: '800', color: '#202824' },
  profileRoleSubtitle: { fontSize: 12.5, color: '#8F9A94', marginTop: 2 },
  btnSaveProfile: {
    backgroundColor: '#146C43',
    borderRadius: 8,
    paddingVertical: 11,
    paddingHorizontal: 18,
    alignSelf: 'flex-start',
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
  drawerSheet: { width: 280, backgroundColor: '#FFFFFF', height: '100%', borderRightWidth: 1, borderRightColor: '#D9E2DC' },
  drawerHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#D9E2DC' },
  drawerBrandTitle: { fontSize: 16, fontWeight: '900', color: '#146C43', letterSpacing: 1 },
  drawerBrandSub: { fontSize: 11, color: '#66716B' },
  drawerCloseBtn: { padding: 4 },
  drawerItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 16, gap: 12 },
  drawerItemActive: { backgroundColor: '#EBF5EE', borderLeftWidth: 3, borderLeftColor: '#146C43' },
  drawerItemIcon: { width: 22, alignItems: 'center' },
  drawerItemLabel: { fontSize: 13, fontWeight: '600', color: '#202824', flex: 1 },
  drawerItemLabelActive: { color: '#146C43', fontWeight: '800' },
  drawerItemBadge: { backgroundColor: '#C53030', borderRadius: 10, paddingHorizontal: 6, paddingVertical: 2 },
  drawerItemBadgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  drawerFooter: { flexDirection: 'row', alignItems: 'center', padding: 16, borderTopWidth: 1, borderTopColor: '#D9E2DC', backgroundColor: '#F5F7F6' },
  drawerUserAvatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#146C43', alignItems: 'center', justifyContent: 'center' },
  drawerUserAvatarText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  drawerUserName: { fontSize: 12.5, fontWeight: '700', color: '#202824' },
  drawerUserRole: { fontSize: 10.5, color: '#66716B' },
  drawerSignOutBtn: { padding: 6 },

  // Hero Card
  heroBanner: {
    backgroundColor: '#007a50',
    borderRadius: 22,
    padding: 18,
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)',
    shadowColor: '#094D30',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
    elevation: 5,
  },
  heroTag: { alignSelf: 'flex-start', backgroundColor: 'rgba(255, 255, 255, 0.2)', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 },
  heroTagText: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '700', letterSpacing: 0.6 },
  heroTitle: { color: '#FFFFFF', fontSize: 22, fontWeight: '700', lineHeight: 28 },
  heroDesc: { color: 'rgba(255, 255, 255, 0.92)', fontSize: 12.5, lineHeight: 18 },
  heroBtnRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
  heroBtnLight: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#146C43', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 9 },
  heroBtnLightText: { color: '#146C43', fontSize: 12.5, fontWeight: '800' },
  heroBtnGhost: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#146C43', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 9 },
  heroBtnGhostText: { color: '#146C43', fontSize: 12.5, fontWeight: '800' },

  // Alerts
  actionAlertWarning: { backgroundColor: '#fffdf0', borderWidth: 1, borderColor: '#fde68a', borderRadius: 16, padding: 14 },
  alertIconBoxWarning: { width: 38, height: 38, borderRadius: 10, backgroundColor: '#fef3c7', alignItems: 'center', justifyContent: 'center' },
  actionAlertDanger: { backgroundColor: '#fff5f5', borderWidth: 1, borderColor: '#fecaca', borderRadius: 16, padding: 14 },
  alertIconBoxDanger: { width: 38, height: 38, borderRadius: 10, backgroundColor: '#fee2e2', alignItems: 'center', justifyContent: 'center' },
  alertHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 4 },
  alertTitle: { fontSize: 13, fontWeight: '800', color: '#202824', flex: 1 },
  amberBadge: { backgroundColor: '#fef3c7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  amberBadgeText: { color: '#b45309', fontSize: 9.5, fontWeight: '700' },
  redBadge: { backgroundColor: '#fee2e2', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  redBadgeText: { color: '#b91c1c', fontSize: 9.5, fontWeight: '700' },
  alertDesc: { fontSize: 11.5, color: '#4A5568', marginTop: 4, lineHeight: 16 },
  btnAlertActionAmber: { backgroundColor: '#d97706', borderRadius: 10, paddingVertical: 12, paddingHorizontal: 16, marginTop: 12, alignItems: 'center', justifyContent: 'center' },
  btnAlertActionAmberText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' },
  btnAlertActionRed: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#C53030', borderRadius: 8, paddingVertical: 8, paddingHorizontal: 12, marginTop: 10 },
  btnAlertActionRedText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },

  // Live Delivery
  liveDeliveryCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D9E2DC', borderRadius: 14, padding: 14 },
  liveDeliveryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  liveDeliveryIconBox: { width: 34, height: 34, borderRadius: 8, backgroundColor: '#EBF5EE', alignItems: 'center', justifyContent: 'center' },
  liveDeliveryTitle: { fontSize: 13.5, fontWeight: '800', color: '#202824' },
  liveDeliverySub: { fontSize: 11, color: '#66716B', marginTop: 2 },
  outForDeliveryBadge: { backgroundColor: '#E6F6EC', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1, borderColor: '#B8E4C7' },
  outForDeliveryBadgeText: { color: '#146C43', fontSize: 10, fontWeight: '800' },
  pipelineTrack: { flexDirection: 'row', gap: 4, marginVertical: 12 },
  pipelineBar: { flex: 1, height: 4, backgroundColor: '#D9E2DC', borderRadius: 2 },
  pipelineBarDone: { backgroundColor: '#146C43' },
  liveDeliveryFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 4 },
  riderDetailText: { fontSize: 11, color: '#202824' },
  btnViewTracking: { borderWidth: 1, borderColor: '#146C43', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  btnViewTrackingText: { color: '#146C43', fontSize: 11, fontWeight: '800' },

  // White Card
  whiteCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D9E2DC', borderRadius: 16, padding: 18 },
  cardHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  cardHeaderTitle: { fontSize: 14, fontWeight: '800', color: '#202824' },
  linkText: { fontSize: 12, fontWeight: '700', color: '#146C43' },
  pharmacyDetailsBox: { backgroundColor: '#F5F7F6', borderRadius: 8, padding: 10, gap: 3 },
  pharmacyTitleName: { fontSize: 14, fontWeight: '800', color: '#104D35' },
  licenseBadge: { backgroundColor: '#EBF5EE', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  licenseBadgeText: { fontSize: 9.5, fontWeight: '800', color: '#146C43' },
  metaLineText: { fontSize: 11.5, color: '#66716B', marginTop: 2 },

  // Recent Orders
  recentOrderItem: { backgroundColor: '#F5F7F6', borderRadius: 8, padding: 10, gap: 2 },
  recentOrderPublicId: { fontSize: 13, fontWeight: '800', color: '#104D35' },
  statusBadge: { backgroundColor: '#EBF5EE', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  statusBadgeText: { fontSize: 9.5, fontWeight: '800', color: '#146C43' },
  recentOrderSub: { fontSize: 11, color: '#66716B' },

  // Categories Grid
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  categoryCardItem: { width: '48%', backgroundColor: '#F5F7F6', borderWidth: 1, borderColor: '#D9E2DC', borderRadius: 10, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 8 },
  categoryIconWrap: { width: 30, height: 30, borderRadius: 6, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  categoryCardLabel: { fontSize: 11.5, fontWeight: '700', color: '#202824', flex: 1 },

  // Inputs
  textInput: { height: 42, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D9E2DC', borderRadius: 8, paddingHorizontal: 12, fontSize: 13, color: '#202824' },
  textInputArea: { height: 80, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D9E2DC', borderRadius: 8, padding: 10, fontSize: 13, textAlignVertical: 'top', color: '#202824' },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: '#202824' },

  // Medicine Catalogue
  btnTopReviewDraft: { backgroundColor: '#146C43', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  btnTopReviewDraftText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  medicineCardModern: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D9E2DC', borderRadius: 12, padding: 14, gap: 4 },
  medCategoryTag: { backgroundColor: '#f4f9f6', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, alignSelf: 'flex-start' },
  medCategoryTagText: { fontSize: 11, color: '#146C43', fontWeight: '700' },
  rxBadge: { backgroundColor: '#fee2e2', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  rxBadgeText: { color: '#991b1b', fontSize: 10, fontWeight: '800' },
  medicineNameTitle: { fontSize: 15.5, fontWeight: '800', color: '#202824', marginTop: 2 },
  medicineStrengthText: { fontSize: 12, color: '#66716B' },
  medicineGenericText: { fontSize: 11, color: '#8F9A94' },
  medicinePriceTag: { fontSize: 16, fontWeight: '900', color: '#146C43', marginTop: 4 },
  medicineCardBottomRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#f5f8f5' },
  qtyStepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F0F6F2', borderRadius: 8, borderWidth: 1, borderColor: '#D9E2DC' },
  qtyStepperBtn: { paddingHorizontal: 10, paddingVertical: 6 },
  qtyStepperBtnText: { fontSize: 14, fontWeight: '800', color: '#146C43' },
  qtyStepperCount: { fontSize: 13, fontWeight: '800', paddingHorizontal: 6, color: '#146C43' },
  btnAddDraftBtn: { borderWidth: 1, borderColor: '#146C43', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 7 },
  btnAddDraftBtnText: { color: '#146C43', fontSize: 12, fontWeight: '800' },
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
  prescriptionNoticeText: { fontSize: 12, color: '#166534', flex: 1, lineHeight: 16 },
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
  dropzoneTitle: { fontSize: 15, fontWeight: '800', color: '#202824' },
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
  attachmentFileName: { fontSize: 13, fontWeight: '800', color: '#202824' },
  attachmentFileSize: { fontSize: 11, color: '#15803d', marginTop: 2 },
  removeFileLink: { fontSize: 12, fontWeight: '700', color: '#C53030' },

  // Request Review
  reviewSectionTag: { fontSize: 11, fontWeight: '800', color: '#146C43', letterSpacing: 0.5 },
  requestReviewItemRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingVertical: 4 },
  requestReviewItemName: { fontSize: 13, fontWeight: '700', color: '#202824' },
  requestReviewItemSub: { fontSize: 11, color: '#8F9A94' },
  emptyCartNotice: { fontSize: 12, color: '#8F9A94', fontStyle: 'italic' },
  submissionNoticeBox: { backgroundColor: '#f9fbf9', borderWidth: 1, borderColor: '#D9E2DC', borderRadius: 10, padding: 12 },
  submissionNoticeText: { fontSize: 12, color: '#66716B', lineHeight: 16 },

  // Estimate Review
  estimateMetaCardsContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  estimateMetaCardItem: { flex: 1, minWidth: 96, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D9E2DC', borderRadius: 10, padding: 10 },
  estimateMetaCardLabel: { fontSize: 10, color: '#8F9A94' },
  estimateMetaCardVal: { fontSize: 12.5, fontWeight: '800', color: '#202824', marginTop: 2 },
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
  estimateItemTitle: { fontSize: 13, fontWeight: '800', color: '#202824' },
  estimateItemGeneric: { fontSize: 11, color: '#66716B', marginTop: 2 },
  estimateItemTotalAmount: { fontSize: 14, fontWeight: '900', color: '#146C43' },
  alternativeBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#fef3c7', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2, alignSelf: 'flex-start', marginTop: 2 },
  alternativeBadgeText: { fontSize: 10, fontWeight: '800', color: '#92400e' },
  unavailableBadge: { backgroundColor: '#fee2e2', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2, alignSelf: 'flex-start', marginTop: 2 },
  unavailableBadgeText: { fontSize: 10, fontWeight: '800', color: '#991b1b' },
  btnDecisionToggle: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, borderWidth: 1 },
  btnDecisionApproved: { backgroundColor: '#f0fdf4', borderColor: '#86efac' },
  btnDecisionDeclined: { backgroundColor: '#fee2e2', borderColor: '#fca5a5' },
  btnDecisionToggleText: { fontSize: 11, fontWeight: '800' },
  btnDangerOutline: { borderWidth: 1, borderColor: '#C53030', backgroundColor: '#FFFFFF', borderRadius: 8, paddingVertical: 9, paddingHorizontal: 12, alignItems: 'center' },
  btnDangerOutlineText: { color: '#C53030', fontSize: 12, fontWeight: '800' },

  // Bill
  billLine: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  billLineLabel: { fontSize: 12, color: '#66716B' },
  billLineVal: { fontSize: 12, fontWeight: '700', color: '#202824' },
  billTotalLabel: { fontSize: 13.5, fontWeight: '800', color: '#202824' },
  billTotalVal: { fontSize: 16, fontWeight: '900', color: '#146C43' },

  // Checkout Payment
  paymentMethodCard: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderWidth: 1, borderColor: '#D9E2DC', borderRadius: 8, marginTop: 8 },
  paymentMethodCardActive: { borderColor: '#146C43', backgroundColor: '#F0FDF4' },
  radioDot: { width: 16, height: 16, borderRadius: 8, borderWidth: 1.8, borderColor: '#146C43', alignItems: 'center', justifyContent: 'center' },
  radioDotInner: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#146C43' },
  paymentMethodTitle: { fontSize: 13, fontWeight: '800', color: '#202824' },
  paymentMethodSub: { fontSize: 11, color: '#66716B', marginTop: 2 },

  // Tracking
  riderAvatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#EBF5EE', alignItems: 'center', justifyContent: 'center' },
  riderNameTitle: { fontSize: 14, fontWeight: '800', color: '#202824' },
  btnCallRider: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#146C43', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  btnCallRiderText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  stepCircle: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.6, borderColor: '#D9E2DC', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', zIndex: 1 },
  stepCircleDone: { backgroundColor: '#146C43', borderColor: '#146C43' },
  stepNum: { fontSize: 11, color: '#66716B', fontWeight: '700' },
  stepLabel: { fontSize: 13, color: '#66716B' },

  // Addresses
  addressLineName: { fontSize: 14, fontWeight: '800', color: '#202824', marginTop: 2 },
  defaultBadge: { backgroundColor: '#EBF5EE', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  defaultBadgeText: { fontSize: 10, fontWeight: '800', color: '#146C43' },
  btnSmallAdd: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderColor: '#146C43', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6 },
  btnSmallAddText: { color: '#146C43', fontSize: 12, fontWeight: '800' },
  addressPickCard: { padding: 12, borderWidth: 1, borderColor: '#D9E2DC', borderRadius: 10, backgroundColor: '#FFFFFF' },
  addressPickCardActive: { borderColor: '#146C43', backgroundColor: '#F0FDF4' },

  // Support
  categoryDropdownRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  categoryDropdownChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6, borderWidth: 1, borderColor: '#D9E2DC', backgroundColor: '#FFFFFF' },
  categoryDropdownChipActive: { backgroundColor: '#EBF5EE', borderColor: '#146C43' },
  categoryDropdownChipText: { fontSize: 11, fontWeight: '700', color: '#66716B' },
  categoryDropdownChipTextActive: { color: '#146C43' },

  // Common Buttons
  btnPrimarySolid: { backgroundColor: '#146C43', borderRadius: 8, paddingVertical: 10, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 },
  btnPrimarySolidText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  btnSecondary: { borderWidth: 1, borderColor: '#D9E2DC', borderRadius: 8, paddingVertical: 9, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  btnSecondaryText: { color: '#202824', fontSize: 12.5, fontWeight: '700' },
  btnDanger: { backgroundColor: '#C53030', borderRadius: 8, paddingVertical: 10, paddingHorizontal: 14, alignItems: 'center' },
  btnDangerText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },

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
  successNoticeText: { color: '#104D35', fontSize: 12, fontWeight: '700', flex: 1 },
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

  // Bottom Navigation Bar (Fixed 64px, exactly matching medigo-bottom-nav)
  bottomNav: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 64,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#D9E2DC',
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  bottomNavBtn: { alignItems: 'center', justifyContent: 'center', paddingVertical: 5, paddingHorizontal: 8, gap: 3 },
  bottomNavLabel: { fontSize: 11, color: '#64748b', fontWeight: '500' },
  bottomNavLabelActive: { color: '#007a50', fontWeight: '700' },

  // Modals
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modalOverlayCenter: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalSheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 18, borderTopRightRadius: 18, maxHeight: '85%', paddingBottom: 24 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#D9E2DC' },
  modalHeaderTitle: { fontSize: 15, fontWeight: '800', color: '#202824' },
  confirmBox: { width: '85%', backgroundColor: '#FFFFFF', borderRadius: 14, padding: 20 },
  confirmTitle: { fontSize: 16, fontWeight: '800', color: '#202824' },
  confirmDesc: { fontSize: 13, color: '#66716B', marginTop: 6, lineHeight: 18 },

  // Splash
  splashContainer: { flex: 1, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  splashMascot: { width: 140, height: 140, marginBottom: 16 },
  splashBrand: { fontSize: 28, fontWeight: '900', color: '#146C43', letterSpacing: 2 },
  splashTagline: { fontSize: 13, color: '#66716B', marginTop: 4 },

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
    color: '#146C43',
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
    color: '#166534',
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
  authToggleTextActive: { color: '#146C43' },
  authRegBanner: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, backgroundColor: '#F8FAF9', borderRadius: 10, borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 2 },
  authRegBadge: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#E8F5ED', alignItems: 'center', justifyContent: 'center' },
  authRegBadgeText: { fontSize: 11, fontWeight: '800', color: '#146C43' },
  authRegBannerTitle: { fontSize: 13, fontWeight: '800', color: '#182C28' },
  authRegBannerSub: { fontSize: 10.5, color: '#64748B' },
  authHintText: { fontSize: 10.5, color: '#64748B', lineHeight: 14 },
  authSuccessText: { fontSize: 11.5, fontWeight: '700', color: '#146C43' },
  authBtnSecondary: { height: 42, paddingHorizontal: 14, borderRadius: 8, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#D9E2DC', alignItems: 'center', justifyContent: 'center' },
  authBtnSecondaryText: { fontSize: 12, fontWeight: '700', color: '#202824' },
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
    color: '#155E42',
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
    color: '#155E42',
  },
  authVerifyDesc: {
    fontSize: 11,
    color: '#4B5563',
    lineHeight: 15,
  },
  authToggleCodeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#155E42',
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
    color: '#155E42',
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
    color: '#166534',
  },
  rxPromptSub: {
    fontSize: 12,
    color: '#4B6357',
    marginTop: 2,
    lineHeight: 16,
  },
  btnSelectRxOutline: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#146C43',
    borderRadius: 8,
    paddingVertical: 9,
    paddingHorizontal: 12,
  },
  btnSelectRxOutlineText: {
    color: '#146C43',
    fontSize: 12.5,
    fontWeight: '800',
  },
  btnSelectRxFull: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#146C43',
    borderRadius: 8,
    paddingVertical: 9,
    paddingHorizontal: 12,
  },
  btnSelectRxFullText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
});
