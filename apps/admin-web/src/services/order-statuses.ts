export const orderStatuses = [
  'READY',
  'NEW',
  'ASSIGNED',
  'ESTIMATED',
  'IN_DELIVERY',
  'DELIVERED',
  'FAILED_DELIVERY',
] as const;

export function formatOrderStatus(status: string) {
  return status.replaceAll('_', ' ');
}
