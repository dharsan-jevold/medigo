export const orderStatuses = [
  'PRESCRIPTION_SUBMITTED',
  'NEEDS_DETAILS',
  'PHARMACY_ASSIGNED',
  'ESTIMATED',
  'CUSTOMER_APPROVED',
  'PREPARING',
  'READY',
  'IN_DELIVERY',
  'DELIVERED',
  'FAILED_DELIVERY',
  'PHARMACY_UNAVAILABLE',
  'CANCELLED',
] as const;

const rawOrderStatuses = [
  'NEW', 'NEEDS_DETAILS', 'ASSIGNED', 'REVIEWING', 'ESTIMATED', 'APPROVED', 'PREPARING', 'READY', 'IN_DELIVERY',
  'DELIVERED', 'CANCELLED', 'UNAVAILABLE', 'FAILED_DELIVERY', 'PRESCRIPTION_SUBMITTED', 'ADMIN_REVIEW', 'PHARMACY_ASSIGNED',
  'AWAITING_PHARMACY_QUOTATION', 'QUOTATION_RECEIVED', 'ADMIN_APPROVED_QUOTATION', 'AWAITING_CUSTOMER_APPROVAL',
  'CUSTOMER_APPROVED', 'PAYMENT_PENDING', 'PAYMENT_SUCCESSFUL', 'READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER',
  'DELIVERY_ACCEPTED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'CUSTOMER_REJECTED', 'ADMIN_REJECTED', 'PHARMACY_UNAVAILABLE',
  'PAYMENT_FAILED', 'REFUND_PENDING', 'REFUNDED',
];

const statusGroups: Record<(typeof orderStatuses)[number] | 'AWAITING_ACTION', readonly string[]> = {
  PRESCRIPTION_SUBMITTED: ['PRESCRIPTION_SUBMITTED', 'NEW', 'ADMIN_REVIEW'],
  NEEDS_DETAILS: ['NEEDS_DETAILS'],
  PHARMACY_ASSIGNED: ['PHARMACY_ASSIGNED', 'AWAITING_PHARMACY_QUOTATION', 'ASSIGNED', 'REVIEWING'],
  ESTIMATED: ['ESTIMATED', 'QUOTATION_RECEIVED', 'ADMIN_APPROVED_QUOTATION', 'AWAITING_CUSTOMER_APPROVAL'],
  CUSTOMER_APPROVED: ['CUSTOMER_APPROVED', 'APPROVED', 'PAYMENT_PENDING', 'PAYMENT_FAILED'],
  PREPARING: ['PREPARING', 'PAYMENT_SUCCESSFUL'],
  READY: ['READY', 'READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'DELIVERY_ACCEPTED'],
  IN_DELIVERY: ['IN_DELIVERY', 'PICKED_UP', 'OUT_FOR_DELIVERY'],
  DELIVERED: ['DELIVERED'],
  FAILED_DELIVERY: ['FAILED_DELIVERY'],
  PHARMACY_UNAVAILABLE: ['PHARMACY_UNAVAILABLE', 'UNAVAILABLE', 'ADMIN_REJECTED', 'CUSTOMER_REJECTED'],
  CANCELLED: ['CANCELLED'],
  AWAITING_ACTION: ['NEW', 'NEEDS_DETAILS', 'ASSIGNED', 'REVIEWING', 'ESTIMATED', 'PRESCRIPTION_SUBMITTED', 'ADMIN_REVIEW', 'PHARMACY_ASSIGNED', 'AWAITING_PHARMACY_QUOTATION', 'QUOTATION_RECEIVED', 'ADMIN_APPROVED_QUOTATION', 'AWAITING_CUSTOMER_APPROVAL'],
};

export function statusesForFilter(status: string) {
  if (status.startsWith('EXACT:')) {
    const exactStatus = status.slice('EXACT:'.length);
    return rawOrderStatuses.includes(exactStatus) ? [exactStatus] : undefined;
  }
  return statusGroups[status as keyof typeof statusGroups] || (Object.values(statusGroups).some((group) => group.includes(status)) ? [status] : undefined);
}

export function isOrderStatusFilter(status: string) {
  if (status.startsWith('EXACT:')) return rawOrderStatuses.includes(status.slice('EXACT:'.length));
  return Boolean(statusGroups[status as keyof typeof statusGroups]) || rawOrderStatuses.includes(status);
}

export function formatOrderStatus(status: string) {
  const labels: Record<string, string> = {
    PRESCRIPTION_SUBMITTED: 'Prescription Submitted',
    NEEDS_DETAILS: 'Needs Details',
    ADMIN_REVIEW: 'Admin Review',
    PHARMACY_ASSIGNED: 'Assigned to Pharmacy',
    AWAITING_PHARMACY_QUOTATION: 'Awaiting Pharmacy Quotation',
    QUOTATION_RECEIVED: 'Quotation Received',
    ADMIN_APPROVED_QUOTATION: 'Admin Approved Quotation',
    AWAITING_CUSTOMER_APPROVAL: 'Awaiting Customer Approval',
    CUSTOMER_APPROVED: 'Customer Approved',
    PAYMENT_PENDING: 'Payment Pending',
    PAYMENT_SUCCESSFUL: 'Payment Successful',
    PREPARING: 'Preparing',
    READY_FOR_PICKUP: 'Ready for Pickup',
    WAITING_FOR_DELIVERY_PARTNER: 'Waiting for Delivery Partner',
    DELIVERY_ACCEPTED: 'Delivery Accepted',
    PICKED_UP: 'Picked Up',
    OUT_FOR_DELIVERY: 'Out for Delivery',
    DELIVERED: 'Delivery Completed',
    CUSTOMER_REJECTED: 'Customer Rejected',
    ADMIN_REJECTED: 'Admin Rejected',
    PHARMACY_UNAVAILABLE: 'Pharmacy Unavailable',
    PAYMENT_FAILED: 'Payment Failed',
    CANCELLED: 'Cancelled',
    REFUND_PENDING: 'Refund Pending',
    REFUNDED: 'Refunded',
    NEW: 'New Request',
    ASSIGNED: 'Assigned',
    REVIEWING: 'Reviewing',
    ESTIMATED: 'Estimated',
    APPROVED: 'Approved',
    READY: 'Ready for Delivery',
    IN_DELIVERY: 'In Delivery',
    FAILED_DELIVERY: 'Delivery Failed',
    UNAVAILABLE: 'Unavailable',
  };
  return labels[status] || status.replaceAll('_', ' ');
}
