import './prescription-route.css';

type RoutedOrder = {
  status: string;
  pharmacyRouting?: string | null;
  acceptsAlternatives?: boolean;
  rejectionReason?: string | null;
  preferredPharmacy?: string | null;
  assignedPharmacyId?: string | null;
  pharmacyAssignments?: Array<{ pharmacy?: { name: string } }>;
  statusHistory?: Array<{ fromStatus?: string | null; toStatus?: string }>;
};

export function isSearching(order: RoutedOrder) {
  return Boolean(order.pharmacyRouting && !order.assignedPharmacyId && !order.pharmacyAssignments?.length
    && ['PRESCRIPTION_SUBMITTED', 'NEEDS_DETAILS'].includes(order.status));
}

export function routeStatus(order: RoutedOrder) {
  if (!order.pharmacyRouting) return;
  if (['PHARMACY_UNAVAILABLE', 'UNAVAILABLE'].includes(order.status) && order.rejectionReason === 'Out of stock') return 'Out of stock';
  if (isSearching(order)) {
    const retry = order.pharmacyRouting === 'PREFERRED' || order.statusHistory?.some(event =>
      event.fromStatus && ['PRESCRIPTION_SUBMITTED', 'NEEDS_DETAILS'].includes(event.toStatus || ''));
    return retry ? 'Checking other pharmacies' : 'Finding a pharmacy';
  }
  if (order.status === 'PHARMACY_ASSIGNED') return 'Checking stock';
  if (order.status === 'QUOTATION_RECEIVED') return 'Pricing in review';
}

export function MedicinePreference({ order }: { order: Pick<RoutedOrder, 'acceptsAlternatives'> }) {
  return <span className="rx-medicine-choice">{order.acceptsAlternatives ? 'Alternatives for review' : 'Exact medicines only'}</span>;
}

export function PrescriptionRoute({ order }: { order: RoutedOrder }) {
  if (!order.pharmacyRouting) return null;
  const pharmacy = order.pharmacyAssignments?.[0]?.pharmacy?.name;
  const first = order.preferredPharmacy;
  const policy = order.pharmacyRouting === 'ONLY' ? 'Selected pharmacy only'
    : order.pharmacyRouting === 'PREFERRED' ? 'Try others if out of stock' : 'Any eligible pharmacy';
  return <div className="rx-route-summary">
    <div>
      <strong>{isSearching(order) ? routeStatus(order) : pharmacy || first || policy}</strong>
      {(pharmacy || first || isSearching(order)) && <span>
        {first && first !== pharmacy ? `First choice · ${first} · ` : ''}{policy}
      </span>}
    </div>
    <MedicinePreference order={order} />
  </div>;
}
