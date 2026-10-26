export const ORDER_STATUSES = [
  'NEW', 'NEEDS_DETAILS', 'ASSIGNED', 'REVIEWING', 'ESTIMATED', 'APPROVED',
  'PREPARING', 'READY', 'IN_DELIVERY', 'DELIVERED', 'CANCELLED', 'UNAVAILABLE', 'FAILED_DELIVERY'
] as const;
export type OrderStatus = typeof ORDER_STATUSES[number];
export type UserRole = 'ADMIN' | 'PHARMACY' | 'DELIVERY' | 'CUSTOMER';
export const TERMINAL_STATUSES: readonly OrderStatus[] = ['DELIVERED', 'CANCELLED', 'UNAVAILABLE'];

export const REQUIRED_WORKFLOW_STATUSES = [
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

  if (normStatus === 'NEW' || normStatus === 'ASSIGNED' || normStatus === 'PENDING PHARMACY REVIEW') {
    return 'Pending Pharmacy Review';
  }
  if (normStatus === 'REVIEWING' || normStatus === 'ACCEPTED BY PHARMACY') {
    return 'Accepted by Pharmacy';
  }
  if (
    normStatus === 'UNAVAILABLE' ||
    normStatus === 'REJECTED BY PHARMACY' ||
    (normStatus === 'CANCELLED' && (normNotes.includes('pharmacy') || normNotes.includes('stock') || normNotes.includes('unavailable')))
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

export const PAYOUT_STATUSES = ['PENDING', 'PROCESSING', 'PAID', 'FAILED', 'DISPUTED'] as const;
export type PayoutStatus = typeof PAYOUT_STATUSES[number];

export const DISPUTE_STATUSES = ['OPEN', 'UNDER_REVIEW', 'RESOLVED', 'REJECTED'] as const;
export type DisputeStatus = typeof DISPUTE_STATUSES[number];

export const DISPUTE_REASONS = ['INCORRECT_AMOUNT', 'MISSING_PAYOUT', 'DELAYED_SETTLEMENT', 'OTHER'] as const;
export type DisputeReason = typeof DISPUTE_REASONS[number];

