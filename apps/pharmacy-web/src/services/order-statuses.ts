export const orderStatuses = [
  'PHARMACY_ASSIGNED',
  'AWAITING_PHARMACY_QUOTATION',
  'REVIEWING',
  'NEEDS_DETAILS',
  'QUOTATION_RECEIVED',
  'ADMIN_APPROVED_QUOTATION',
  'AWAITING_CUSTOMER_APPROVAL',
  'CUSTOMER_APPROVED',
  'PAYMENT_PENDING',
  'PAYMENT_SUCCESSFUL',
  'PAYMENT_FAILED',
  'PREPARING',
  'READY_FOR_PICKUP',
  'WAITING_FOR_DELIVERY_PARTNER',
  'DELIVERY_ACCEPTED',
  'PICKED_UP',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'PHARMACY_UNAVAILABLE',
  'CUSTOMER_REJECTED',
  'ADMIN_REJECTED',
  'ASSIGNED',
  'ESTIMATED',
  'APPROVED',
  'READY',
  'IN_DELIVERY',
  'UNAVAILABLE',
  'CANCELLED',
  'FAILED_DELIVERY',
] as const;

export const REQUIRED_WORKFLOW_STATUSES = [
  'PRESCRIPTION_SUBMITTED',
  'ADMIN_REVIEW',
  'PHARMACY_ASSIGNED',
  'AWAITING_PHARMACY_QUOTATION',
  'REVIEWING',
  'NEEDS_DETAILS',
  'QUOTATION_RECEIVED',
  'ADMIN_APPROVED_QUOTATION',
  'AWAITING_CUSTOMER_APPROVAL',
  'CUSTOMER_APPROVED',
  'PAYMENT_PENDING',
  'PAYMENT_SUCCESSFUL',
  'PREPARING',
  'READY_FOR_PICKUP',
  'WAITING_FOR_DELIVERY_PARTNER',
  'DELIVERY_ACCEPTED',
  'PICKED_UP',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'PHARMACY_UNAVAILABLE',
  'ADMIN_REJECTED',
  'CUSTOMER_REJECTED',
  'CANCELLED',
] as const;

export type PharmacyWorkflowFilter =
  | 'ALL'
  | 'NEW_REQUESTS'
  | 'REVIEWING'
  | 'VERIFICATION_REQUIRED'
  | 'ESTIMATE_SENT'
  | 'AWAITING_CUSTOMER_APPROVAL'
  | 'PREPARING_MEDICINES'
  | 'READY_FOR_PICKUP'
  | 'COMPLETED'
  | 'REJECTED_CANCELLED';

export interface PharmacyWorkflowFilterOption {
  value: PharmacyWorkflowFilter;
  label: string;
  description: string;
}

export const PHARMACY_WORKFLOW_FILTERS: readonly PharmacyWorkflowFilterOption[] = [
  {
    value: 'ALL',
    label: 'All Requests',
    description: 'Show all requests assigned to the logged-in pharmacy.',
  },
  {
    value: 'NEW_REQUESTS',
    label: 'Awaiting Quote',
    description: 'Newly received orders ready for prescription review and quotation.',
  },
  {
    value: 'REVIEWING',
    label: 'Reviewing',
    description: 'Pharmacy is checking medicine availability, quantities and prescriptions.',
  },
  {
    value: 'VERIFICATION_REQUIRED',
    label: 'Verification Required',
    description: 'Requests needing prescription or medicine clarification.',
  },
  {
    value: 'ESTIMATE_SENT',
    label: 'Estimate Sent',
    description: 'Pharmacy has submitted an itemized price estimate.',
  },
  {
    value: 'AWAITING_CUSTOMER_APPROVAL',
    label: 'Awaiting Customer Approval',
    description: 'Waiting for the customer to accept or reject the estimate.',
  },
  {
    value: 'PREPARING_MEDICINES',
    label: 'Preparing Medicines',
    description: 'Customer accepted the estimate and payment is confirmed.',
  },
  {
    value: 'READY_FOR_PICKUP',
    label: 'Ready for Pickup',
    description: 'Medicines are packed and ready for delivery partner collection.',
  },
  {
    value: 'COMPLETED',
    label: 'Completed',
    description: 'Successfully delivered orders.',
  },
  {
    value: 'REJECTED_CANCELLED',
    label: 'Rejected / Cancelled',
    description: 'Requests rejected by the pharmacy or cancelled by the customer/admin.',
  },
];

export interface PharmacyWorkflowCounts {
  ALL: number;
  NEW_REQUESTS: number;
  REVIEWING: number;
  VERIFICATION_REQUIRED: number;
  ESTIMATE_SENT: number;
  AWAITING_CUSTOMER_APPROVAL: number;
  PREPARING_MEDICINES: number;
  READY_FOR_PICKUP: number;
  COMPLETED: number;
  REJECTED_CANCELLED: number;
  breakdown?: {
    rejected: number;
    cancelled: number;
    inTransit: number;
    failedDelivery: number;
  };
}

export function isPharmacyRejectedOrder(order: {
  status: string;
  prescriptionVerificationStatus?: string | null;
}): boolean {
  const s = (order.status || '').toUpperCase().trim();
  if (s === 'CANCELLED') return false;
  return (
    ['PHARMACY_UNAVAILABLE', 'UNAVAILABLE', 'ADMIN_REJECTED', 'CUSTOMER_REJECTED'].includes(s) ||
    (order.prescriptionVerificationStatus || '').toUpperCase().trim() === 'REJECTED'
  );
}

export function classifyPharmacyOrderBucket(order: {
  status: string;
  prescriptionVerificationStatus?: string | null;
  paymentStatus?: string | null;
}): Exclude<PharmacyWorkflowFilter, 'ALL'> | 'IN_TRANSIT' | 'FAILED_DELIVERY' | 'OTHER' {
  const s = (order.status || '').toUpperCase().trim();
  const rx = (order.prescriptionVerificationStatus || '').toUpperCase().trim();
  const pay = (order.paymentStatus || '').toUpperCase().trim();

  if (s === 'CANCELLED' || isPharmacyRejectedOrder(order)) return 'REJECTED_CANCELLED';
  if (s === 'DELIVERED') return 'COMPLETED';
  if (['READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'READY', 'DELIVERY_ACCEPTED'].includes(s)) {
    return 'READY_FOR_PICKUP';
  }
  if (['PICKED_UP', 'OUT_FOR_DELIVERY', 'IN_DELIVERY'].includes(s)) return 'IN_TRANSIT';
  if (s === 'FAILED_DELIVERY') return 'FAILED_DELIVERY';

  const paymentConfirmed = pay === 'PAID' || pay === 'COD_PENDING';
  if (['PAYMENT_SUCCESSFUL', 'PREPARING'].includes(s) || (['CUSTOMER_APPROVED', 'APPROVED'].includes(s) && paymentConfirmed)) {
    return 'PREPARING_MEDICINES';
  }
  if (
    ['ADMIN_APPROVED_QUOTATION', 'AWAITING_CUSTOMER_APPROVAL', 'ESTIMATED', 'PAYMENT_PENDING', 'PAYMENT_FAILED'].includes(s) ||
    (['CUSTOMER_APPROVED', 'APPROVED'].includes(s) && !paymentConfirmed)
  ) {
    return 'AWAITING_CUSTOMER_APPROVAL';
  }
  if (s === 'QUOTATION_RECEIVED') return 'ESTIMATE_SENT';
  if (
    s === 'NEEDS_DETAILS' ||
    (['PHARMACY_ASSIGNED', 'AWAITING_PHARMACY_QUOTATION', 'ASSIGNED', 'REVIEWING', 'NEW'].includes(s) && rx === 'VERIFICATION_REQUIRED')
  ) {
    return 'VERIFICATION_REQUIRED';
  }
  if (s === 'REVIEWING') return 'REVIEWING';
  if (['PHARMACY_ASSIGNED', 'AWAITING_PHARMACY_QUOTATION', 'ASSIGNED', 'NEW'].includes(s)) {
    return 'NEW_REQUESTS';
  }
  return 'OTHER';
}

export function formatPharmacyStatusBadge(order: {
  status: string;
  paymentStatus?: string | null;
  prescriptionVerificationStatus?: string | null;
}): {
  label: string;
  className: 'green' | 'amber' | 'blue' | 'slate' | 'red' | 'purple';
  outcomeCategory?: 'REJECTED' | 'CANCELLED';
} {
  const s = (order.status || '').toUpperCase().trim();
  const rx = (order.prescriptionVerificationStatus || '').toUpperCase().trim();
  const pay = (order.paymentStatus || '').toUpperCase().trim();
  const paymentConfirmed = pay === 'PAID' || pay === 'COD_PENDING';

  // Rejected statuses remain distinct from Cancelled internally and in UI badges
  if (s === 'CANCELLED') {
    return { label: 'Cancelled', className: 'slate', outcomeCategory: 'CANCELLED' };
  }
  if (s === 'PHARMACY_UNAVAILABLE' || s === 'UNAVAILABLE' || rx === 'REJECTED') {
    return { label: 'Rejected by Pharmacy', className: 'red', outcomeCategory: 'REJECTED' };
  }
  if (s === 'ADMIN_REJECTED') {
    return { label: 'Rejected by Admin', className: 'red', outcomeCategory: 'REJECTED' };
  }
  if (s === 'CUSTOMER_REJECTED') {
    return { label: 'Rejected by Customer', className: 'red', outcomeCategory: 'REJECTED' };
  }

  if (s === 'NEEDS_DETAILS' || rx === 'VERIFICATION_REQUIRED') {
    return { label: 'Verification Required', className: 'amber' };
  }
  if (s === 'REVIEWING') {
    return { label: 'Reviewing', className: 'amber' };
  }
  if (['PHARMACY_ASSIGNED', 'AWAITING_PHARMACY_QUOTATION', 'ASSIGNED', 'NEW'].includes(s)) {
    return { label: 'New Request', className: 'blue' };
  }
  if (s === 'QUOTATION_RECEIVED') {
    return { label: 'Estimate Sent', className: 'purple' };
  }
  if (['ADMIN_APPROVED_QUOTATION', 'AWAITING_CUSTOMER_APPROVAL', 'ESTIMATED'].includes(s)) {
    return { label: 'Awaiting Customer Approval', className: 'amber' };
  }
  if (s === 'PAYMENT_PENDING') {
    return { label: 'Awaiting Payment', className: 'amber' };
  }
  if (s === 'PAYMENT_FAILED') {
    return { label: 'Payment Retry Pending', className: 'red' };
  }
  if (['CUSTOMER_APPROVED', 'APPROVED'].includes(s)) {
    return paymentConfirmed
      ? { label: 'Preparing Medicines', className: 'blue' }
      : { label: 'Awaiting Payment', className: 'amber' };
  }
  if (s === 'PAYMENT_SUCCESSFUL' || s === 'PREPARING') {
    return { label: 'Preparing Medicines', className: 'blue' };
  }
  if (s === 'DELIVERY_ACCEPTED') {
    return { label: 'Partner Assigned · Pickup', className: 'green' };
  }
  if (['READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'READY'].includes(s)) {
    return { label: 'Ready for Pickup', className: 'green' };
  }
  if (['PICKED_UP', 'OUT_FOR_DELIVERY', 'IN_DELIVERY'].includes(s)) {
    return { label: 'Out for Delivery', className: 'blue' };
  }
  if (s === 'DELIVERED') {
    return { label: 'Completed', className: 'green' };
  }
  if (s === 'FAILED_DELIVERY') {
    return { label: 'Delivery Issue', className: 'red' };
  }
  return { label: s.replaceAll('_', ' '), className: 'slate' };
}

export function formatOrderStatus(
  status: string,
  paymentStatus?: string | null,
  note?: string | null,
  verificationStatus?: string | null
): string {
  const normStatus = (status || '').toUpperCase().trim();
  const normPayment = (paymentStatus || '').toUpperCase().trim();
  const normNote = (note || '').toLowerCase();
  const normVerification = (verificationStatus || '').toUpperCase().trim();

  if (normStatus === 'CANCELLED') {
    if (normNote.includes('expired')) return 'Expired';
    if (normNote.includes('declined') && !normNote.includes('cancelled')) return 'Declined by Customer';
    return 'Cancelled';
  }
  if (normVerification === 'REJECTED' || normStatus === 'UNAVAILABLE' || normStatus === 'PHARMACY_UNAVAILABLE') {
    return 'Rejected by Pharmacy';
  }
  if (normStatus === 'ADMIN_REJECTED') {
    return 'Rejected by Admin';
  }
  if (normStatus === 'CUSTOMER_REJECTED') {
    return 'Rejected by Customer';
  }
  if (normVerification === 'VERIFICATION_REQUIRED' || normStatus === 'NEEDS_DETAILS') {
    return 'Verification Required';
  }

  const map: Record<string, string> = {
    PRESCRIPTION_SUBMITTED: 'Prescription Submitted',
    ADMIN_REVIEW: 'Admin Review',
    PHARMACY_ASSIGNED: 'New Request · Assigned to Pharmacy',
    AWAITING_PHARMACY_QUOTATION: 'New Request · Awaiting Quotation',
    QUOTATION_RECEIVED: 'Estimate Sent (In Admin Review)',
    ADMIN_APPROVED_QUOTATION: 'Awaiting Customer Approval',
    AWAITING_CUSTOMER_APPROVAL: 'Awaiting Customer Approval',
    CUSTOMER_APPROVED: normPayment === 'PAID' || normPayment === 'COD_PENDING' ? 'Payment Confirmed · Prep' : 'Customer Approved (Awaiting Payment)',
    PAYMENT_PENDING: 'Awaiting Customer Payment',
    PAYMENT_SUCCESSFUL: 'Preparing Medicines (Paid)',
    PREPARING: 'Preparing Medicines',
    READY_FOR_PICKUP: 'Ready for Pickup',
    WAITING_FOR_DELIVERY_PARTNER: 'Ready for Pickup · Finding Courier',
    DELIVERY_ACCEPTED: 'Ready for Pickup · Courier Assigned',
    PICKED_UP: 'Picked Up by Courier',
    OUT_FOR_DELIVERY: 'Out for Delivery',
    DELIVERED: 'Completed (Delivered)',
    PAYMENT_FAILED: 'Payment Failed',
    FAILED_DELIVERY: 'Delivery Issue Reported',
    NEW: 'New Request',
    ASSIGNED: 'New Request · Assigned to Pharmacy',
    REVIEWING: 'Reviewing',
    ESTIMATED: 'Awaiting Customer Approval',
    APPROVED: normPayment === 'PAID' || normPayment === 'COD_PENDING' ? 'Preparing Medicines' : 'Awaiting Payment',
    READY: 'Ready for Pickup',
    IN_DELIVERY: 'Out for Delivery',
  };

  if (map[normStatus]) return map[normStatus];
  return status.replaceAll('_', ' ');
}
