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
  logoUrl?: string;
  addressLine1?: string;
  city?: string;
  state?: string;
  postalCode?: string;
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
  customerTotal?: string | number;
  status?: string;
  platformMargin?: string | number;
  deliveryCharge?: string | number;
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
export type TrackingRoute = {
  origin: { latitude: number; longitude: number };
  destination: { latitude: number; longitude: number };
  path: Array<{ latitude: number; longitude: number }>;
  distanceMeters: number;
  durationSeconds: number;
  originType: 'DELIVERY_PARTNER' | 'PHARMACY';
  locationRecordedAt: string | null;
};
export type OrderItem = { id: string; description: string; quantity: number; prescribedQuantity?: number; availability?: string; strength?: string; form?: string };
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
  refundStatus?: string | null;
  refundAmount?: string | number | null;
  refundReference?: string | null;
  items: OrderItem[];
  files?: PrescriptionFileRef[];
  estimates: Estimate[];
  statusHistory?: StatusHistory[];
  pharmacyAssignments?: Array<{ pharmacy: Pharmacy }>;
  deliveryAssignments?: DeliveryAssignment[];
  customer?: { name?: string; phone?: string } | null;
  address?: Address;
  decisions?: Array<{ id?: string; decision: string; estimateId: string }>;
  isSample?: boolean;
  clarificationRequired?: boolean;
  clarificationReason?: string;
  prescriptionIssueDate?: string | null;
  prescriptionExpiryDate?: string | null;
  issueDateUnconfirmed?: boolean;
  prescriptionVerificationStatus?: string | null;
  pharmacyRouting?: string | null;
  acceptsAlternatives?: boolean;
  preferredPharmacy?: string | null;
  specialInstructions?: string | null;
  retailPrice?: string | number | null;
  partnerDiscountPercent?: string | number | null;
  partnerPrice?: string | number | null;
  platformMargin?: string | number | null;
  deliveryCharge?: string | number | null;
  customerMedicinePrice?: string | number | null;
  finalTotal?: string | number | null;
  customerPayable?: string | number | null;
  rejectionReason?: string | null;
  pharmacySettlementAmount?: string | number | null;
  pharmacySettlementStatus?: string | null;
  platformRevenue?: string | number | null;
  assignedPharmacyId?: string | null;
  assignedDeliveryPartnerId?: string | null;
  trackingActive?: boolean;
};

export const REQUIRED_STATUSES = [
  'Prescription Uploaded',
  'Awaiting Pharmacy Review',
  'Pharmacy Reviewing',
  'Verification Required',
  'Estimate Ready',
  'Awaiting Customer Confirmation',
  'Confirmed',
  'Payment Pending',
  'Paid',
  'Rejected',
  'Expired',
  'Pending Pharmacy Review',
  'Accepted by Pharmacy',
  'Rejected by Pharmacy',
  'Estimate Sent',
  'Estimate Accepted',
  'Estimate Rejected',
  'Awaiting Payment',
  'Payment Failed',
  'Payment Successful',
  'Preparing Order',
  'Out for Delivery',
  'Delivery Completed',
  'Delivered',
  'Cancelled',
  'Delivery Failed',
] as const;

export type RequiredStatus = typeof REQUIRED_STATUSES[number];

export function formatRequiredStatus(
  status: string,
  paymentStatus?: string | null,
  decision?: string | null,
  notes?: string | null,
  verificationStatus?: string | null
): RequiredStatus {
  const normStatus = (status || '').toUpperCase().trim();
  const normPayment = (paymentStatus || '').toUpperCase().trim();
  const normDecision = (decision || '').toUpperCase().trim();
  const normNotes = (notes || '').toLowerCase();
  const normVerification = (verificationStatus || '').toUpperCase().trim();

  if (normStatus === 'CANCELLED') {
    return normNotes.includes('expired') ? 'Expired' : 'Cancelled';
  }

  if (
    normVerification === 'REJECTED' ||
    normStatus === 'PHARMACY_UNAVAILABLE' ||
    normStatus === 'UNAVAILABLE' ||
    normStatus === 'ADMIN_REJECTED' ||
    normStatus === 'REJECTED BY PHARMACY'
  ) {
    return 'Rejected';
  }
  if (normVerification === 'VERIFICATION_REQUIRED' || normStatus === 'NEEDS_DETAILS' || normStatus === 'VERIFICATION REQUIRED') {
    return 'Verification Required';
  }

  if (normStatus === 'AWAITING_CUSTOMER_APPROVAL' || normStatus === 'ADMIN_APPROVED_QUOTATION' || normStatus === 'ESTIMATED' || normStatus === 'ESTIMATE SENT' || normStatus === 'ESTIMATE READY') {
    return 'Estimate Ready';
  }
  if (normStatus === 'PRESCRIPTION_SUBMITTED' || normStatus === 'ADMIN_REVIEW' || normStatus === 'NEW' || normStatus === 'PRESCRIPTION UPLOADED') {
    return 'Prescription Uploaded';
  }
  if (normStatus === 'PHARMACY_ASSIGNED' || normStatus === 'AWAITING_PHARMACY_QUOTATION' || normStatus === 'ASSIGNED' || normStatus === 'PENDING PHARMACY REVIEW' || normStatus === 'AWAITING PHARMACY REVIEW') {
    return 'Awaiting Pharmacy Review';
  }
  if (normStatus === 'QUOTATION_RECEIVED' || normStatus === 'REVIEWING' || normStatus === 'ACCEPTED BY PHARMACY' || normStatus === 'PHARMACY REVIEWING') {
    return 'Pharmacy Reviewing';
  }
  if (normStatus === 'NEEDS_DETAILS') {
    return 'Verification Required';
  }
  if (
    normStatus === 'CUSTOMER_APPROVED' ||
    normStatus === 'APPROVED' ||
    normStatus === 'ESTIMATE ACCEPTED' ||
    normStatus === 'AWAITING PAYMENT' ||
    normStatus === 'AWAITING_PAYMENT' ||
    normStatus === 'PAYMENT PENDING' ||
    normStatus === 'PAYMENT_PENDING' ||
    normStatus === 'PAYMENT_FAILED'
  ) {
    if (normPayment === 'PAID') {
      return 'Paid';
    }
    if (normPayment === 'COD_PENDING') {
      return 'Confirmed';
    }
    if (normStatus === 'PAYMENT_FAILED' || normPayment === 'FAILED') {
      return 'Payment Failed';
    }
    return 'Payment Pending';
  }
  if (normStatus === 'PAYMENT_SUCCESSFUL') {
    return 'Payment Successful';
  }
  if (normStatus === 'PREPARING' || normStatus === 'PREPARING ORDER') {
    return 'Preparing Order';
  }
  if (normStatus === 'READY_FOR_PICKUP' || normStatus === 'READY' || normStatus === 'WAITING_FOR_DELIVERY_PARTNER' || normStatus === 'DELIVERY_ACCEPTED') {
    return 'Confirmed';
  }
  if (normStatus === 'IN_DELIVERY' || normStatus === 'OUT FOR DELIVERY' || normStatus === 'OUT_FOR_DELIVERY' || normStatus === 'PICKED_UP') {
    return 'Out for Delivery';
  }
  if (normStatus === 'DELIVERED') {
    return 'Delivery Completed';
  }
  if (normStatus === 'FAILED_DELIVERY') {
    return 'Delivery Failed';
  }
  if (normStatus === 'CUSTOMER_REJECTED') {
    if (normNotes.includes('expired')) {
      return 'Expired';
    }
    if (normStatus === 'CUSTOMER_REJECTED' || normDecision === 'CANCELLED' || normDecision === 'REJECT' || normNotes.includes('estimate') || normNotes.includes('declined') || normNotes.includes('rejected')) {
      return 'Estimate Rejected';
    }
    return 'Cancelled';
  }
  return 'Awaiting Pharmacy Review';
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

export type CartItem = { medicine: Medicine; quantity: number; prescribedQuantity?: number };

const PRE_FINAL_QUOTE_STATUSES = new Set([
  'NEW',
  'PRESCRIPTION_SUBMITTED',
  'ADMIN_REVIEW',
  'NEEDS_DETAILS',
  'ASSIGNED',
  'PHARMACY_ASSIGNED',
  'AWAITING_PHARMACY_QUOTATION',
  'REVIEWING',
  'QUOTATION_RECEIVED',
  'ADMIN_REJECTED',
  'PHARMACY_UNAVAILABLE',
  'UNAVAILABLE',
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
  'REFUND_PENDING',
  'REFUNDED',
]);

export function isPaymentConfirmed(order: Order | null | undefined): boolean {
  if (!order) return false;
  const status = (order.status || '').toUpperCase().trim();
  const paymentStatus = (order.paymentStatus || '').toUpperCase().trim();
  if (['CANCELLED', 'CUSTOMER_REJECTED', 'ADMIN_REJECTED', 'PHARMACY_UNAVAILABLE', 'UNAVAILABLE'].includes(status)) {
    return false;
  }
  if (PAYMENT_CONFIRMED_STATUSES.has(status)) {
    return true;
  }
  if (paymentStatus === 'PAID' || paymentStatus === 'COD_PENDING') {
    return true;
  }
  return order.trackingActive === true;
}

export function hasAdminFinalQuotation(order: Order | null | undefined): boolean {
  if (!order) return false;
  const status = (order.status || '').toUpperCase().trim();
  if (PRE_FINAL_QUOTE_STATUSES.has(status)) return false;
  const latestEstimateStatus = (order.estimates?.[0]?.status || '').toUpperCase().trim();
  if (['QUOTATION_SUBMITTED', 'SUBMITTED_BY_PHARMACY', 'PENDING'].includes(latestEstimateStatus)) {
    return false;
  }
  if (
    ['ESTIMATED', 'ESTIMATE_READY', 'AWAITING_CUSTOMER_APPROVAL', 'ADMIN_APPROVED_QUOTATION', 'CUSTOMER_APPROVED', 'APPROVED', 'AWAITING_PAYMENT', 'PAYMENT_PENDING', 'PAYMENT_FAILED'].includes(status) ||
    isPaymentConfirmed(order)
  ) {
    return true;
  }
  return Boolean(order.estimates && order.estimates.length > 0 && ['ADMIN_APPROVED', 'CUSTOMER_APPROVED', 'APPROVED'].includes(latestEstimateStatus));
}

export function isAwaitingCustomerQuotationReview(order: Order | null | undefined): boolean {
  if (!order || !hasAdminFinalQuotation(order)) return false;
  if ((order.prescriptionVerificationStatus || '').toUpperCase() === 'REJECTED') return false;
  const status = (order.status || '').toUpperCase().trim();
  return ['ESTIMATED', 'ESTIMATE_READY', 'AWAITING_CUSTOMER_APPROVAL', 'ADMIN_APPROVED_QUOTATION'].includes(status);
}

export function needsCustomerPayment(order: Order | null | undefined): boolean {
  if (!order || !hasAdminFinalQuotation(order) || isPaymentConfirmed(order)) return false;
  const verification = (order.prescriptionVerificationStatus || '').toUpperCase();
  if (verification === 'REJECTED' || verification === 'VERIFICATION_REQUIRED') return false;
  const status = (order.status || '').toUpperCase().trim();
  return ['CUSTOMER_APPROVED', 'APPROVED', 'AWAITING_PAYMENT', 'PAYMENT_PENDING', 'PAYMENT_FAILED'].includes(status);
}

export function isOrderTrackable(order: Order | null | undefined): boolean {
  if (!order) return false;
  if (order.trackingActive === false) return false;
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

export type NavItem =
  | 'dashboard'
  | 'pharmacies'
  | 'pharmacy-detail'
  | 'medicines'
  | 'upload-rx'
  | 'prescription-success'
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
