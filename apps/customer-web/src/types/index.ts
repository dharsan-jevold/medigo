export type Session = {
  accessToken: string;
  user: { id: string; email: string; role: string; name?: string; phone?: string };
};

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
  image?: string;
};

export type Pharmacy = {
  id: string;
  name: string;
  area: string;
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
  latitude?: number | string;
  longitude?: number | string;
  isDefault: boolean;
};

export type EstimateItem = {
  id: string;
  description: string;
  quantity: number;
  unitPrice: string;
  lineTotal: string;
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
};

export type DeliveryLocation = { latitude: string | number; longitude: string | number; recordedAt: string };
export type DeliveryPartner = { id: string; name: string; phone: string; vehicle?: string };
export type DeliveryAssignment = { partner: DeliveryPartner; locations?: DeliveryLocation[]; status?: string };
export type OrderItem = { id: string; description: string; quantity: number; availability?: string; strength?: string; form?: string };
export type StatusHistory = { toStatus: string; createdAt: string; note?: string };
export type PrescriptionFileRef = { id: string; originalName: string; mimeType: string; size: number; createdAt: string; url?: string };

export type Order = {
  id: string;
  publicId: string;
  status: string;
  createdAt: string;
  customerNotes?: string;
  paymentMethod?: string;
  paymentStatus?: string;
  paymentRef?: string;
  items: OrderItem[];
  files?: PrescriptionFileRef[];
  estimates: Estimate[];
  statusHistory?: StatusHistory[];
  pharmacyAssignments?: Array<{ pharmacy: Pharmacy }>;
  deliveryAssignments?: DeliveryAssignment[];
  address?: Address;
  decisions?: Array<{ id?: string; decision: string; estimateId: string }>;
  isSample?: boolean;
  clarificationRequired?: boolean;
  clarificationReason?: string;
};

export const REQUIRED_STATUSES = [
  'Pending Pharmacy Review',
  'Accepted by Pharmacy',
  'Rejected by Pharmacy',
  'Estimate Sent',
  'Estimate Accepted',
  'Estimate Rejected',
  'Awaiting Payment',
  'Payment Successful',
  'Preparing Order',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
] as const;

export type RequiredStatus = typeof REQUIRED_STATUSES[number];

export function formatRequiredStatus(
  status: string,
  paymentStatus?: string | null,
  decision?: string | null,
  notes?: string | null
): RequiredStatus {
  const normStatus = (status || '').toUpperCase().trim();
  const normPayment = (paymentStatus || '').toUpperCase().trim();
  const normDecision = (decision || '').toUpperCase().trim();
  const normNotes = (notes || '').toLowerCase();

  if (normStatus === 'NEW' || normStatus === 'ASSIGNED' || normStatus === 'PENDING PHARMACY REVIEW') {
    return 'Pending Pharmacy Review';
  }
  if (normStatus === 'REVIEWING' || normStatus === 'ACCEPTED BY PHARMACY') {
    return 'Accepted by Pharmacy';
  }
  if (
    normStatus === 'UNAVAILABLE' ||
    normStatus === 'REJECTED BY PHARMACY' ||
    (normStatus === 'CANCELLED' && (normNotes.includes('pharmacy') || normNotes.includes('unavailable') || normNotes.includes('stock')))
  ) {
    return 'Rejected by Pharmacy';
  }
  if (normStatus === 'ESTIMATED' || normStatus === 'ESTIMATE SENT') {
    return 'Estimate Sent';
  }
  if (normStatus === 'APPROVED' || normStatus === 'ESTIMATE ACCEPTED' || normStatus === 'AWAITING PAYMENT') {
    if (normPayment === 'PAID') {
      return 'Payment Successful';
    }
    return 'Awaiting Payment';
  }
  if (normStatus === 'CANCELLED') {
    if (normDecision === 'CANCELLED' || normNotes.includes('estimate') || normNotes.includes('declined')) {
      return 'Estimate Rejected';
    }
    return 'Cancelled';
  }
  if (normStatus === 'PREPARING' || normStatus === 'READY' || normStatus === 'PREPARING ORDER') {
    return 'Preparing Order';
  }
  if (normStatus === 'IN_DELIVERY' || normStatus === 'OUT FOR DELIVERY') {
    return 'Out for Delivery';
  }
  if (normStatus === 'DELIVERED') {
    return 'Delivered';
  }
  return 'Pending Pharmacy Review';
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

export type CartItem = { medicine: Medicine; quantity: number };

export type NavItem =
  | 'dashboard'
  | 'pharmacies'
  | 'pharmacy-detail'
  | 'medicines'
  | 'upload-rx'
  | 'requests'
  | 'request-detail'
  | 'orders'
  | 'addresses'
  | 'payments'
  | 'notifications'
  | 'support'
  | 'profile'
  | 'estimate-review'
  | 'request-review'
  | 'cart'
  | 'checkout'
  | 'order-tracking'
  | 'login'
  | 'register';


