export const orderStatuses = [
  'ASSIGNED',
  'REVIEWING',
  'ESTIMATED',
  'APPROVED',
  'PREPARING',
  'READY',
  'IN_DELIVERY',
  'DELIVERED',
  'UNAVAILABLE',
  'CANCELLED',
  'FAILED_DELIVERY',
] as const;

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

export function formatOrderStatus(
  status: string,
  paymentStatus?: string | null,
  note?: string | null
): string {
  const normStatus = (status || '').toUpperCase().trim();
  const normPayment = (paymentStatus || '').toUpperCase().trim();
  const normNote = (note || '').toLowerCase();

  switch (normStatus) {
    case 'ASSIGNED':
    case 'NEW':
      return 'Pending Pharmacy Review';
    case 'REVIEWING':
      return 'Accepted by Pharmacy';
    case 'UNAVAILABLE':
      return 'Rejected by Pharmacy';
    case 'ESTIMATED':
      return 'Estimate Sent';
    case 'APPROVED':
      return normPayment === 'PAID' ? 'Payment Successful' : 'Estimate Accepted';
    case 'PREPARING':
    case 'READY':
      return normPayment === 'PAID' ? 'Payment Successful · Preparing Order' : 'Preparing Order';
    case 'IN_DELIVERY':
      return 'Out for Delivery';
    case 'DELIVERED':
      return 'Delivered';
    case 'CANCELLED':
      if (normNote.includes('estimate') || normNote.includes('declined')) {
        return 'Estimate Rejected';
      }
      return 'Cancelled';
    default:
      return status.replaceAll('_', ' ');
  }
}
