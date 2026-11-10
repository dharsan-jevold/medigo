export const ORDER_STATUSES = [
  'NEW', 'NEEDS_DETAILS', 'ASSIGNED', 'REVIEWING', 'ESTIMATED', 'APPROVED',
  'PREPARING', 'READY', 'IN_DELIVERY', 'DELIVERED', 'CANCELLED', 'UNAVAILABLE', 'FAILED_DELIVERY',
  'PRESCRIPTION_SUBMITTED', 'ADMIN_REVIEW', 'PHARMACY_ASSIGNED', 'AWAITING_PHARMACY_QUOTATION',
  'QUOTATION_RECEIVED', 'ADMIN_APPROVED_QUOTATION', 'AWAITING_CUSTOMER_APPROVAL', 'CUSTOMER_APPROVED',
  'PAYMENT_PENDING', 'PAYMENT_SUCCESSFUL', 'READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER',
  'DELIVERY_ACCEPTED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'CUSTOMER_REJECTED', 'ADMIN_REJECTED',
  'PHARMACY_UNAVAILABLE', 'PAYMENT_FAILED', 'REFUND_PENDING', 'REFUNDED'
] as const;
export type OrderStatus = typeof ORDER_STATUSES[number];
export type UserRole = 'ADMIN' | 'PHARMACY' | 'DELIVERY' | 'CUSTOMER';
export const TERMINAL_STATUSES: readonly OrderStatus[] = [
  'DELIVERED', 'CANCELLED', 'UNAVAILABLE', 'CUSTOMER_REJECTED', 'ADMIN_REJECTED', 'PHARMACY_UNAVAILABLE', 'REFUNDED'
];

export const REQUIRED_WORKFLOW_STATUSES = [
  'Prescription Submitted',
  'Admin Review',
  'Assigned to Pharmacy',
  'Awaiting Pharmacy Quotation',
  'Reviewing',
  'Verification Required',
  'Quotation Received',
  'Admin Approved Quotation',
  'Awaiting Customer Approval',
  'Customer Approved',
  'Payment Pending',
  'Payment Successful',
  'Preparing Order',
  'Ready for Pickup',
  'Waiting for Delivery Partner',
  'Delivery Accepted',
  'Picked Up',
  'Out for Delivery',
  'Delivery Completed',
  'Delivered',
  'Customer Rejected',
  'Admin Rejected',
  'Pharmacy Unavailable',
  'Payment Failed',
  'Cancelled',
  'Refund Pending',
  'Refunded',
  'Pending Pharmacy Review',
  'Accepted by Pharmacy',
  'Rejected by Pharmacy',
  'Estimate Sent',
  'Estimate Accepted',
  'Estimate Rejected',
  'Awaiting Payment',
] as const;
export type RequiredWorkflowStatus = typeof REQUIRED_WORKFLOW_STATUSES[number];

export function formatWorkflowStatus(
  status: string,
  paymentStatus?: string | null,
  decision?: string | null,
  notes?: string | null
): RequiredWorkflowStatus {
  const normStatus = (status || '').toUpperCase().trim();
  const normPayment = (paymentStatus || '').toUpperCase().trim();
  const normDecision = (decision || '').toUpperCase().trim();
  const normNotes = (notes || '').toLowerCase();

  // Updated client workflow statuses
  if (normStatus === 'PRESCRIPTION_SUBMITTED' || normStatus === 'NEW') {
    return 'Prescription Submitted';
  }
  if (normStatus === 'ADMIN_REVIEW') {
    return 'Admin Review';
  }
  if (normStatus === 'PHARMACY_ASSIGNED') {
    return 'Assigned to Pharmacy';
  }
  if (normStatus === 'AWAITING_PHARMACY_QUOTATION') {
    return 'Awaiting Pharmacy Quotation';
  }
  if (normStatus === 'NEEDS_DETAILS') {
    return 'Verification Required';
  }
  if (normStatus === 'QUOTATION_RECEIVED') {
    return 'Quotation Received';
  }
  if (normStatus === 'ADMIN_APPROVED_QUOTATION') {
    return 'Admin Approved Quotation';
  }
  if (normStatus === 'AWAITING_CUSTOMER_APPROVAL') {
    return 'Awaiting Customer Approval';
  }
  if (normStatus === 'CUSTOMER_APPROVED') {
    if (normPayment === 'PAID' || normPayment === 'COD_PENDING') {
      return 'Payment Successful';
    }
    return 'Customer Approved';
  }
  if (normStatus === 'PAYMENT_PENDING') {
    return 'Payment Pending';
  }
  if (normStatus === 'PAYMENT_SUCCESSFUL') {
    return 'Payment Successful';
  }
  if (normStatus === 'PREPARING') {
    return 'Preparing Order';
  }
  if (normStatus === 'READY_FOR_PICKUP') {
    return 'Ready for Pickup';
  }
  if (normStatus === 'WAITING_FOR_DELIVERY_PARTNER') {
    return 'Waiting for Delivery Partner';
  }
  if (normStatus === 'DELIVERY_ACCEPTED') {
    return 'Delivery Accepted';
  }
  if (normStatus === 'PICKED_UP') {
    return 'Picked Up';
  }
  if (normStatus === 'OUT_FOR_DELIVERY' || normStatus === 'IN_DELIVERY') {
    return 'Out for Delivery';
  }
  if (normStatus === 'DELIVERED') {
    return 'Delivery Completed';
  }
  if (normStatus === 'CUSTOMER_REJECTED') {
    return 'Customer Rejected';
  }
  if (normStatus === 'ADMIN_REJECTED') {
    return 'Admin Rejected';
  }
  if (normStatus === 'PHARMACY_UNAVAILABLE') {
    return 'Pharmacy Unavailable';
  }
  if (normStatus === 'PAYMENT_FAILED') {
    return 'Payment Failed';
  }
  if (normStatus === 'REFUND_PENDING') {
    return 'Refund Pending';
  }
  if (normStatus === 'REFUNDED') {
    return 'Refunded';
  }

  // Backward compatibility with previous statuses
  if (normStatus === 'ASSIGNED' || normStatus === 'PENDING PHARMACY REVIEW') {
    return 'Pending Pharmacy Review';
  }
  if (normStatus === 'REVIEWING') {
    return 'Reviewing';
  }
  if (normStatus === 'ACCEPTED BY PHARMACY') {
    return 'Accepted by Pharmacy';
  }
  if (normStatus === 'UNAVAILABLE' || normStatus === 'REJECTED BY PHARMACY') {
    return 'Rejected by Pharmacy';
  }
  if (normStatus === 'ESTIMATED' || normStatus === 'ESTIMATE SENT') {
    return 'Estimate Sent';
  }
  if (normStatus === 'APPROVED' || normStatus === 'ESTIMATE ACCEPTED' || normStatus === 'AWAITING PAYMENT') {
    if (normPayment === 'PAID' || normPayment === 'COD_PENDING') {
      return 'Payment Successful';
    }
    return 'Awaiting Payment';
  }
  if (normStatus === 'CANCELLED') {
    if (normDecision === 'CANCELLED' && (normNotes.includes('estimate') || normNotes.includes('declined'))) {
      return 'Estimate Rejected';
    }
    return 'Cancelled';
  }
  if (normStatus === 'READY') {
    return 'Ready for Pickup';
  }

  return 'Prescription Submitted';
}

export const PAYOUT_STATUSES = ['PENDING', 'PROCESSING', 'PAID', 'FAILED', 'DISPUTED'] as const;
export type PayoutStatus = typeof PAYOUT_STATUSES[number];

export const DISPUTE_STATUSES = ['OPEN', 'UNDER_REVIEW', 'RESOLVED', 'REJECTED'] as const;
export type DisputeStatus = typeof DISPUTE_STATUSES[number];

export const DISPUTE_REASONS = ['INCORRECT_AMOUNT', 'MISSING_PAYOUT', 'DELAYED_SETTLEMENT', 'OTHER'] as const;
export type DisputeReason = typeof DISPUTE_REASONS[number];

export interface PharmacyQuotationItem {
  description: string;
  quantity: number;
  retailPrice: number;
  discountPercent: number;
  partnerPrice: number;
  availability: 'IN_STOCK' | 'OUT_OF_STOCK' | 'PARTIAL';
}

export interface PharmacyQuotationPayload {
  items: PharmacyQuotationItem[];
  normalRetailPrice: number;
  partnerDiscountPercent: number;
  partnerQuotation: number;
  note?: string;
}

export interface AdminPricingPayload {
  platformMargin: number;
  deliveryCharge: number;
  customerMedicinePrice?: number;
  finalCustomerPayable: number;
  note?: string;
}

export interface PaymentVerificationPayload {
  method: 'UPI' | 'CARD' | 'NET_BANKING' | 'COD' | 'WALLET';
  transactionRef?: string;
  amount: number;
  paymentProvider?: string;
}
