import { PrescriptionRoute, isSearching, routeStatus } from '../../../shared-assets/PrescriptionRoute';
import { confirmAction } from "../../../shared-assets/confirm-action";
import { Fragment, useEffect, useRef, useState, type FormEvent } from 'react';
import { formatOrderStatus, orderStatuses } from '../services/order-statuses';
import { InlineIcon } from '../components/InlineIcon';
import CodeSlots from '../components/CodeSlots';
import { AdminSuccessToast } from '../components/AdminSuccessToast';
import { exportPharmacyFinancialsExcel, exportPharmacyFinancialsPdf } from '../utils/pharmacyFinancialExport';
import { useModalAccessibility } from '../components/useModalAccessibility';

type Request = <T>(path: string, options?: RequestInit) => Promise<T>;
type PharmacySettlementMethod = 'BANK_TRANSFER' | 'CASH';
type AdminNotification = { id: string; type: string; title: string; message: string; resourceType?: string | null; resourceId?: string | null; readAt?: string | null; createdAt: string };
type QuotedMedicine = { quantity?: string | number | null; unitPrice?: string | number | null; retailPrice?: string | number | null };
type PharmacyEstimate = { items?: QuotedMedicine[] | null; retailTotal?: string | number | null; total?: string | number | null };

function pharmacyRetailSubtotal(order: { retailPrice?: string | number | null }, estimate?: PharmacyEstimate) {
  const items = estimate?.items ?? [];
  const itemSubtotal = items.reduce((sum, item) => {
    const quantity = Number(item.quantity) || 0;
    const unitPrice = Number(item.retailPrice ?? item.unitPrice) || 0;
    return sum + quantity * unitPrice;
  }, 0);
  if (items.length && itemSubtotal > 0) return itemSubtotal;
  return Number(estimate?.retailTotal ?? order.retailPrice ?? estimate?.total ?? 0);
}

function formatINR(value: string | number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function financialMethodLabel(method: string | null | undefined) {
  const labels: Record<string, string> = {
    BANK_TRANSFER: 'Bank transfer',
    CASH: 'Cash',
    ONLINE: 'Online',
    COD: 'Cash on delivery',
  };
  return method ? labels[method] || method.replaceAll('_', ' ') : '—';
}

type DirectoryRecord = {
  id: string;
  name: string;
  legalName?: string | null;
  ownerName?: string | null;
  area?: string;
  licenseRef?: string | null;
  licenseExpiresAt?: string | null;
  licenseVerifiedAt?: string | null;
  licenseType?: string | null;
  pharmacistName?: string | null;
  pharmacistRegistrationRef?: string | null;
  phone?: string;
  contactEmail?: string | null;
  addressLine1?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  panNumber?: string | null;
  gstin?: string | null;
  openingTime?: string | null;
  closingTime?: string | null;
  identityDocumentType?: string | null;
  identityDocumentRef?: string | null;
  drivingLicenseRef?: string | null;
  drivingLicenseVerifiedAt?: string | null;
  hasIdentityDocumentUpload?: boolean;
  hasPanDocumentUpload?: boolean;
  hasDrivingLicenseUpload?: boolean;
  ageConfirmed?: boolean;
  vehicleType?: string | null;
  active: boolean;
  user?: { email: string; active?: boolean } | null;
  _count?: { assignments?: number };
};
type Medicine = { id: string; name: string; strength: string; dosageForm: string; category?: string | null; genericName?: string | null; packSize?: string | null; requiresPrescription?: boolean; active: boolean };
type Customer = {
  id: string;
  name: string;
  phone: string;
  users?: Array<{ email: string; active: boolean }>;
  orders?: Array<{ id: string; publicId: string; status: string; createdAt: string }>;
  _count?: { orders: number };
};
type DeliveryPerformanceData = {
  partners: Array<{ id: string; name: string; active: boolean; available: boolean; offers: number; accepted: number; acceptanceRate: number | null; completedOrders: number; failedOrders: number; failedAttempts: number; averageAssignmentToDeliveryMinutes: number | null }>;
  unclaimedOrders: Array<{ id: string; publicId: string; status: string; createdAt: string; deliveryReadyAt?: string; address: { area: string; postalCode: string | null } | null; eligiblePartners: Array<{ id: string; name: string }> }>;
};
type DeliveryEarningsDispute = {
  id: string;
  reason: string;
  description: string;
  status: string;
  resolutionNotes?: string | null;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string | null;
  partner: { id: string; name: string; phone: string };
  earning?: { amount: string; order?: { publicId: string } } | null;
  payout?: { payoutReference: string; amount: string; status: string } | null;
};
type DeliveryPartnerActivityRecord = {
  id: string;
  name: string;
  phone: string;
  contactEmail: string | null;
  active: boolean;
  available: boolean;
  vehicleType: string | null;
  area: string | null;
  city: string | null;
  user: { email: string; active: boolean } | null;
  _count: { assignments: number; supportTickets: number };
};
type ServiceAreaChoice = { id: string; name: string; active?: boolean };
type ServiceAreaRecord = {
  id: string; name: string; city: string; locality: string; postalCode: string; active: boolean;
  pharmacies: Array<{ pharmacy: ServiceAreaChoice }>;
  deliveryPartners: Array<{ deliveryPartner: ServiceAreaChoice }>;
};
type ServiceZoneRecord = {
  id: string; name: string; anchorPostalCode: string; active: boolean; postalCodes: string[];
  serviceAreas: ServiceAreaRecord[]; isLegacy?: boolean;
};
type NearbyPostalCode = {
  postalCode: string; locality: string; city: string; state: string; distanceKm: number; isOrigin: boolean; alreadyConfigured: boolean;
};
type RefundRecord = {
  id: string; publicId: string; status: string; paymentStatus: string | null; paymentMethod: string | null;
  paymentRef: string | null; refundStatus: string | null; refundAmount: string | number | null;
  refundReference: string | null; refundNote: string | null; finalTotal: string | number | null;
  createdAt: string; updatedAt: string; customer: { name: string | null; phone: string };
  statusHistory: Array<{ note: string | null; createdAt: string }>;
};
const adminCancelableOrderStatuses = new Set([
  'PRESCRIPTION_SUBMITTED', 'ADMIN_REVIEW', 'PHARMACY_ASSIGNED', 'AWAITING_PHARMACY_QUOTATION',
  'QUOTATION_RECEIVED', 'ADMIN_APPROVED_QUOTATION', 'AWAITING_CUSTOMER_APPROVAL', 'CUSTOMER_APPROVED',
  'PAYMENT_PENDING', 'PAYMENT_SUCCESSFUL', 'PREPARING', 'READY_FOR_PICKUP',
  'WAITING_FOR_DELIVERY_PARTNER', 'DELIVERY_ACCEPTED', 'PAYMENT_FAILED', 'NEW',
  'NEEDS_DETAILS', 'ASSIGNED', 'REVIEWING', 'ESTIMATED', 'APPROVED', 'READY', 'FAILED_DELIVERY',
]);

const inputClass = 'admin-input';
const maxNearbyPinBatch = 100;
function identityDocumentPattern(type: string) {
  if (type === 'AADHAAR') return '[2-9][0-9]{11}';
  if (type === 'VOTER_ID') return '[A-Za-z]{3}[0-9]{7}';
  if (type === 'PASSPORT') return '[A-Za-z][0-9]{7}';
  return '';
}
const drivingLicensePattern = '[A-Za-z]{2}[- ]?[0-9]{2}([- ]?[0-9]{4})?[- ]?[0-9]{6,11}';
const apiUrl = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:3000/api' : '/api');

export default function AdminOperations({
  page,
  request,
  openOrder,
  navigate,
  openNotification,
  onWorkflowCountsChange,
}: {
  page: string;
  request: Request;
  openOrder: (id: string) => void;
  navigate: (page: string, params?: Record<string, string>) => void;
  openNotification: (notification: AdminNotification) => Promise<void>;
  onWorkflowCountsChange: () => Promise<void>;
}) {
  if (page === 'Prescriptions' || page === 'Prescription Requests' || page === 'Pharmacy Quotations') {
    const activeTab = new URLSearchParams(window.location.search).get('tab');
    return (
      <PrescriptionManagement
        request={request}
        openOrder={openOrder}
        navigate={navigate}
        onWorkflowCountsChange={onWorkflowCountsChange}
        view={page === 'Pharmacy Quotations' ? 'quotations' : 'requests'}
        initialTab={page === 'Pharmacy Quotations'
          ? activeTab === 'DELIVERY' || activeTab === 'QUOTATION' ? activeTab : 'SENT'
          : 'ALL'}
      />
    );
  }
  if (['Transactions', 'Pharmacy Settlements', 'Delivery Settlements', 'Refunds', 'Refunds & Cancellations'].includes(page)) {
    return <FinancialManagement request={request} openOrder={openOrder} view={page === 'Refunds & Cancellations' ? 'Refunds' : page} />;
  }
  if (page === 'Service Areas') return <ServiceAreaManagement request={request} />;
  if (page === 'Notification history') return <NotificationHistory request={request} openNotification={openNotification} />;
  if (page === 'Pharmacies' || page === 'Delivery partners') {
    return <PartnerOperationsHome page={page} navigate={navigate} />;
  }
  if (page === 'Pharmacy table' || page === 'Delivery partner table' || page === 'Add pharmacy' || page === 'Add delivery partner') {
    const directoryPage = page === 'Add pharmacy' ? 'Pharmacy table' : page === 'Add delivery partner' ? 'Delivery partner table' : page;
    return <NetworkDirectory key={page} page={directoryPage} isCreatePage={page.startsWith('Add ')} request={request} navigate={navigate} />;
  }
  if (page === 'Medicines') return <MedicineCatalog request={request} navigate={navigate} />;
  if (page === 'Add medicine') return <AddMedicinePage request={request} navigate={navigate} />;
  if (page === 'Customers') return <CustomerDirectory request={request} openOrder={openOrder} />;
  if (page === 'Delivery partner activity') return <DeliveryPartnerActivity request={request} navigate={navigate} />;
  if (page === 'Delivery disputes') return <DeliveryDisputes request={request} />;
  if (page === 'Delivery partner performance') return <DeliveryPartnerPerformance request={request} navigate={navigate} />;
  if (page === 'Delivery assignments') return <DeliveryAssignments request={request} onWorkflowCountsChange={onWorkflowCountsChange} />;
  return null;
}

function ServiceAreaAssignmentPicker({
  title,
  records,
  selectedIds,
  onToggle,
  activeOnly = false,
  recommendedIds = [],
}: {
  title: string;
  records: Array<{ id: string; name: string; active?: boolean }>;
  selectedIds: string[];
  onToggle: (id: string) => void;
  activeOnly?: boolean;
  recommendedIds?: string[];
}) {
  const recommended = new Set(recommendedIds);
  const orderedRecords = [...records].sort((left, right) => Number(recommended.has(right.id)) - Number(recommended.has(left.id))
    || left.name.localeCompare(right.name));
  return <fieldset className="service-area-assignment">
    <legend>{title}</legend>
    {orderedRecords.length ? <div className="service-area-assignment-list">{orderedRecords.map((record) => <label key={record.id}>
      <input type="checkbox" checked={selectedIds.includes(record.id)} disabled={activeOnly && record.active === false} onChange={() => onToggle(record.id)} />
      <span>{record.name}{recommended.has(record.id) ? ' · registered for selected PIN' : ''}{record.active === false ? ' · inactive' : ''}</span>
    </label>)}</div> : <p className="muted">No records available.</p>}
  </fieldset>;
}

function ServiceAreaManagement({ request }: { request: Request }) {
  const [areas, setAreas] = useState<ServiceAreaRecord[]>([]);
  const [zones, setZones] = useState<ServiceZoneRecord[]>([]);
  const [pharmacies, setPharmacies] = useState<DirectoryRecord[]>([]);
  const [partners, setPartners] = useState<DirectoryRecord[]>([]);
  const [draft, setDraft] = useState<{ id?: string; name: string; active: boolean; pharmacyIds: string[]; deliveryPartnerIds: string[] } | null>(null);
  const [lookupPostalCode, setLookupPostalCode] = useState('');
  const [nearbyPostalCodes, setNearbyPostalCodes] = useState<NearbyPostalCode[]>([]);
  const [selectedNearbyPostalCodes, setSelectedNearbyPostalCodes] = useState<string[]>([]);
  const nearbyQueryRef = useRef(0);
  const [nearbyPharmacyIds, setNearbyPharmacyIds] = useState<string[]>([]);
  const [nearbyDeliveryPartnerIds, setNearbyDeliveryPartnerIds] = useState<string[]>([]);
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [nearbyError, setNearbyError] = useState('');
  const [nearbyNotice, setNearbyNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [deletingZoneId, setDeletingZoneId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [areaRows, zoneRows, pharmacyRows, partnerRows] = await Promise.all([
        request<ServiceAreaRecord[]>('/admin/service-areas'),
        request<ServiceZoneRecord[]>('/admin/service-zones'),
        request<DirectoryRecord[]>('/admin/pharmacies'),
        request<DirectoryRecord[]>('/admin/delivery-partners'),
      ]);
      setAreas(areaRows);
      setZones(zoneRows);
      setPharmacies(pharmacyRows);
      setPartners(partnerRows);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load service areas.');
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { void load(); }, [request]);

  function startCreate() {
    setError('');
    setNotice('');
    nearbyQueryRef.current += 1;
    setLookupPostalCode('');
    setNearbyPostalCodes([]);
    setSelectedNearbyPostalCodes([]);
    setNearbyPharmacyIds([]);
    setNearbyDeliveryPartnerIds([]);
    setNearbyError('');
    setNearbyNotice('');
    setDraft({ name: '', active: true, pharmacyIds: [], deliveryPartnerIds: [] });
  }
  function startEdit(zone: ServiceZoneRecord) {
    setError('');
    setNotice('');
    nearbyQueryRef.current += 1;
    setDraft({id:zone.id,name:zone.name,active:zone.active,
      pharmacyIds:[...new Set(zone.serviceAreas.flatMap(area=>area.pharmacies.map(({pharmacy})=>pharmacy.id)))],
      deliveryPartnerIds:[...new Set(zone.serviceAreas.flatMap(area=>area.deliveryPartners.map(({deliveryPartner})=>deliveryPartner.id)))]});
    setLookupPostalCode(zone.anchorPostalCode);
    setSelectedNearbyPostalCodes(zone.postalCodes);
    setNearbyError('');
    setNearbyNotice('');
    void findNearbyPostalCodes(zone.anchorPostalCode,zone.id,zone.postalCodes);
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || busy) return;
    if (nearbyLoading) return;
    setError('');
    setNotice('');
    if (!draft.name.trim()) {
      setError('Enter a zone name.');
      return;
    }
    if (!selectedNearbyPostalCodes.length || !nearbyPharmacyIds.length || !nearbyDeliveryPartnerIds.length) {
      setError(!selectedNearbyPostalCodes.length
        ? 'Select at least one PIN code for this zone.'
        : 'Select at least one pharmacy and one delivery partner.');
      return;
    }
    setBusy(true);
    try {
      if (!draft.id) {
        const postalCodes = nearbyPostalCodes
          .filter((candidate) => selectedNearbyPostalCodes.includes(candidate.postalCode) && !candidate.alreadyConfigured)
          .map((candidate) => candidate.postalCode);
        const created = await request<ServiceZoneRecord>('/admin/service-areas/extend-nearby', {
          method: 'POST',
          body: JSON.stringify({
            zoneName: draft.name,
            originPostalCode: lookupPostalCode,
            postalCodes,
            pharmacyIds: nearbyPharmacyIds,
            deliveryPartnerIds: nearbyDeliveryPartnerIds,
          }),
        });
        setNotice(`${created.name} created with ${created.postalCodes.length} PIN code${created.postalCodes.length === 1 ? '' : 's'}.`);
      } else {
        const saved = await request<ServiceZoneRecord>(`/admin/service-zones/${draft.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name: draft.name,
            active: draft.active,
            postalCodes: selectedNearbyPostalCodes,
            pharmacyIds: nearbyPharmacyIds,
            deliveryPartnerIds: nearbyDeliveryPartnerIds,
          }),
        });
        setNotice(`${saved.name} updated with ${saved.postalCodes.length} PIN code${saved.postalCodes.length === 1 ? '' : 's'}.`);
      }
      setDraft(null);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save service zone.');
    } finally {
      setBusy(false);
    }
  }
  async function toggleActive(zone: ServiceZoneRecord) {
    setError('');
    setNotice('');
    try {
      await request(`/admin/service-zones/${zone.id}`, { method: 'PATCH', body: JSON.stringify({ active: !zone.active }) });
      setNotice(`${zone.name} ${zone.active ? 'deactivated' : 'activated'}.`);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update service zone.');
    }
  }
  async function deleteZone(zone: ServiceZoneRecord) {
    if (deletingZoneId) return;
    const target = 'service zone';
    const pinCount = `${zone.postalCodes.length} PIN code${zone.postalCodes.length === 1 ? '' : 's'}`;
    if (!(await confirmAction(
      `Delete ${target} "${zone.name}"? This permanently removes coverage for ${pinCount}, along with all pharmacy and delivery-partner assignments. This cannot be undone.`,
      { title: `Delete ${target}?`, confirmLabel: 'Delete', variant: 'danger' },
    ))) return;
    setError('');
    setNotice('');
    setDeletingZoneId(zone.id);
    try {
      await request(`/admin/service-zones/${encodeURIComponent(zone.id)}`, { method: 'DELETE' });
      setDraft((current) => current?.id === zone.id ? null : current);
      setNotice(`${zone.name} deleted; coverage for ${pinCount} and its assignments were removed.`);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : `Could not delete ${target}.`);
    } finally {
      setDeletingZoneId('');
    }
  }
  function toggleNearbyAssignment(field: 'pharmacyIds' | 'deliveryPartnerIds', id: string) {
    const update = field === 'pharmacyIds' ? setNearbyPharmacyIds : setNearbyDeliveryPartnerIds;
    update((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  }
  async function findNearbyPostalCodes(postalCode: string, zoneId?: string, currentPostalCodes: string[] = []) {
    const queryId = ++nearbyQueryRef.current;
    setNearbyError('');
    setNearbyNotice('');
    setNearbyPostalCodes([]);
    if (!zoneId) {
      setSelectedNearbyPostalCodes([]);
      setNearbyPharmacyIds([]);
      setNearbyDeliveryPartnerIds([]);
    }
    setNearbyLoading(true);
    try {
      const zoneQuery = zoneId ? `&zoneId=${encodeURIComponent(zoneId)}` : '';
      const result = await request<{ data: NearbyPostalCode[] }>(`/admin/service-areas/nearby-pincodes?postalCode=${encodeURIComponent(postalCode)}${zoneQuery}`);
      if (queryId !== nearbyQueryRef.current) return;
      setNearbyPostalCodes(result.data);
      const origin = result.data.find((candidate) => candidate.isOrigin);
      const selectedPins = zoneId
        ? currentPostalCodes.filter((currentPostalCode) => result.data.some((candidate) => candidate.postalCode === currentPostalCode && !candidate.alreadyConfigured))
        : origin && !origin.alreadyConfigured ? [origin.postalCode] : [];
      setSelectedNearbyPostalCodes(selectedPins);
      if (zoneId) return;
      const sourceAreas = areas.filter((area) => area.active && selectedPins.includes(area.postalCode));
      setNearbyPharmacyIds([...new Set(sourceAreas.flatMap((area) => area.pharmacies
        .filter(({ pharmacy }) => pharmacy.active !== false)
        .map(({ pharmacy }) => pharmacy.id)))]);
      const registeredPartnerIds = partners
        .filter((partner) => partner.active && selectedPins.includes(partner.postalCode || ''))
        .map((partner) => partner.id);
      const assignedPartnerIds = sourceAreas.flatMap((area) => area.deliveryPartners
        .filter(({ deliveryPartner }) => deliveryPartner.active !== false)
        .map(({ deliveryPartner }) => deliveryPartner.id));
      setNearbyDeliveryPartnerIds([...new Set([...registeredPartnerIds, ...assignedPartnerIds])]);
      if (origin?.locality) {
        setDraft((current) => current && !current.id && !current.name.trim()
          ? { ...current, name: `${origin.locality} Zone`.slice(0, 120) }
          : current);
      }
      if (!result.data.some((candidate) => !candidate.isOrigin)) setNearbyNotice('No additional PIN codes were found within 10 km.');
    } catch (cause) {
      if (queryId === nearbyQueryRef.current) {
        setNearbyError(cause instanceof Error ? cause.message : 'Could not find nearby PIN codes.');
      }
    } finally {
      if (queryId === nearbyQueryRef.current) setNearbyLoading(false);
    }
  }
  const selectedPinCodes = new Set(selectedNearbyPostalCodes);
  const recommendedDeliveryPartnerIds = [...new Set([
    ...partners
      .filter((partner) => partner.active && selectedPinCodes.has(partner.postalCode || ''))
      .map((partner) => partner.id),
    ...areas
      .filter((area) => area.active && selectedPinCodes.has(area.postalCode))
      .flatMap((area) => area.deliveryPartners
        .filter(({ deliveryPartner }) => deliveryPartner.active !== false)
        .map(({ deliveryPartner }) => deliveryPartner.id)),
  ])];
  const zoneEditor = draft && <form className="admin-editor onboarding-form partner-edit-simple service-area-form" onSubmit={(event) => void save(event)}>
    <header className="onboarding-header">
      <div><p className="eyebrow">SERVICE AREA MANAGEMENT</p><h3>{draft.id ? 'Edit service zone' : 'Create service zone'}</h3><p className="muted">Update the coverage area and assigned service partners below.</p></div>
      <button type="button" className="onboarding-close admin-close-button" aria-label="Close service zone editor" onClick={() => setDraft(null)}>×</button>
    </header>
    <div className="onboarding-form-body">
      <section className="onboarding-step-panel">
        <div className="onboarding-section-heading"><span>01</span><div><h4>Zone details</h4><p>Set the zone name, anchor PIN, and availability.</p></div></div>
        <div className="onboarding-fields">
          <label>Zone name<input className={inputClass} required minLength={2} maxLength={120} value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></label>
          <label>Starting PIN code<input
              className={inputClass}
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={lookupPostalCode}
              readOnly={Boolean(draft.id)}
              onChange={(event) => {
                const postalCode = event.target.value.replace(/\D/g, '').slice(0, 6);
                setLookupPostalCode(postalCode);
                setError('');
                setNearbyError('');
                setNearbyNotice('');
                setNearbyPostalCodes([]);
                setSelectedNearbyPostalCodes([]);
                setNearbyPharmacyIds([]);
                setNearbyDeliveryPartnerIds([]);
                if (/^\d{6}$/.test(postalCode)) {
                  void findNearbyPostalCodes(postalCode);
                } else {
                  nearbyQueryRef.current += 1;
                  setNearbyLoading(false);
                }
              }}
          /></label>
          {draft.id && <label className="onboarding-checkbox"><input type="checkbox" checked={draft.active} onChange={(event) => setDraft({ ...draft, active: event.target.checked })} /><span>Zone is active</span></label>}
        </div>
      </section>
      <section className="onboarding-step-panel">
        <div className="onboarding-section-heading"><span>02</span><div><h4>PIN code coverage</h4><p>Manage the PINs served by this zone. PINs already assigned to another zone cannot be selected.</p></div></div>
        {nearbyLoading && <p className="muted" role="status">Finding nearby PIN codes…</p>}
        {nearbyError && <p className="error" role="alert">{nearbyError}</p>}
        {nearbyNotice && <p className="muted" role="status">{nearbyNotice}</p>}
        {nearbyPostalCodes.length > 0 && <>
          <p className="muted" aria-live="polite">
            {selectedNearbyPostalCodes.length} PIN codes in this zone. Choose more nearby PINs or remove ones you don’t serve.
          </p>
          <div className="service-area-nearby-list">
            {nearbyPostalCodes.map((candidate) => <label className={candidate.alreadyConfigured ? 'service-area-nearby-option configured' : 'service-area-nearby-option'} key={candidate.postalCode}>
              <input
                type="checkbox"
                checked={candidate.alreadyConfigured || selectedNearbyPostalCodes.includes(candidate.postalCode)}
                disabled={candidate.alreadyConfigured || busy
                  || (!selectedNearbyPostalCodes.includes(candidate.postalCode) && selectedNearbyPostalCodes.length >= maxNearbyPinBatch)}
                onChange={() => setSelectedNearbyPostalCodes((current) => current.includes(candidate.postalCode)
                  ? current.filter((postalCode) => postalCode !== candidate.postalCode)
                  : [...current, candidate.postalCode])}
              />
              <span className="service-area-nearby-location">
                <strong>{candidate.postalCode} · {candidate.isOrigin ? 'Starting PIN' : `${candidate.distanceKm.toFixed(1)} km`}</strong>
                <small>Area: {candidate.locality} · City: {candidate.city}</small>
              </span>
              <span className="service-area-nearby-distance">{candidate.alreadyConfigured ? 'In another zone' : candidate.isOrigin ? 'Starting area' : 'Nearby'}</span>
            </label>)}
          </div>
        </>}
        <p className="service-area-nearby-attribution">Distances are approximate straight-line measurements from GeoNames PIN-code centroids, not road distances or postal boundaries. Verify coverage before adding. Location data: <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">GeoNames</a>, licensed under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>.</p>
      </section>
      {nearbyPostalCodes.length > 0 && <section className="onboarding-step-panel">
        <div className="onboarding-section-heading"><span>03</span><div><h4>Service partners</h4><p>Choose the pharmacies and delivery partners assigned to this zone.</p></div></div>
        <div className="service-area-assignment-grid">
          <ServiceAreaAssignmentPicker
            title="Pharmacies for this zone"
            records={pharmacies}
            selectedIds={nearbyPharmacyIds}
            onToggle={(id) => toggleNearbyAssignment('pharmacyIds', id)}
            activeOnly
          />
          <ServiceAreaAssignmentPicker
            title="Delivery partners for this zone"
            records={partners}
            selectedIds={nearbyDeliveryPartnerIds}
            onToggle={(id) => toggleNearbyAssignment('deliveryPartnerIds', id)}
            activeOnly
            recommendedIds={recommendedDeliveryPartnerIds}
          />
        </div>
      </section>}
    </div>
    <footer className="onboarding-footer">
      <button type="button" className="quiet" onClick={() => setDraft(null)}>Cancel</button>
      <div className="onboarding-footer-actions">
        <button type="submit" className="primary" disabled={busy || nearbyLoading || selectedNearbyPostalCodes.length === 0}>
          {busy ? 'Saving…' : draft.id ? 'Save zone changes' : `Create zone with ${selectedNearbyPostalCodes.length || 0} PIN codes`}
        </button>
      </div>
    </footer>
  </form>;
  return <section className="workspace service-area-management">
    {error && <p className="error" role="alert">{error}</p>}
    {notice && <AdminSuccessToast message={notice} onDismiss={() => setNotice('')} />}
    {!draft && <div className="service-area-toolbar"><span>{zones.length} service zones configured</span><button type="button" className="primary" onClick={startCreate}>Create service zone</button></div>}
    {draft && !draft.id && zoneEditor}
    {loading ? <p className="muted" role="status">Loading service zones…</p> : zones.length ? <div className="service-area-list">{zones.map((zone) => {
      const zoneAreas = zone.serviceAreas.filter((area) => zone.postalCodes.includes(area.postalCode));
      const pharmacyIds = [...new Set(zoneAreas.flatMap((area) => area.pharmacies.map(({ pharmacy }) => pharmacy.id)))];
      const deliveryPartnerIds = [...new Set(zoneAreas.flatMap((area) => area.deliveryPartners.map(({ deliveryPartner }) => deliveryPartner.id)))];
      const cities = [...new Set(zoneAreas.map((area) => area.city))];
      return <Fragment key={zone.id}>
        {draft?.id === zone.id ? zoneEditor : <article className="service-area-card panel">
        <div className="service-area-card-heading">
          <div>
            <span className="service-area-location">{zone.postalCodes.length} PIN codes · Anchor {zone.anchorPostalCode}</span>
            <h3>{zone.name}</h3>
            <p>{cities.join(', ') || 'No city details available'}</p>
          </div>
          <span className={`service-area-state${zone.active ? ' active' : ''}`}>{zone.active ? 'Active' : 'Inactive'}</span>
        </div>
        <div className="service-area-zone-pins">
          {zoneAreas.map((area) => <span key={area.id}><strong>{area.postalCode}</strong><small>Area: {area.locality} · City: {area.city}</small></span>)}
        </div>
        <div className="service-area-assigned-summary">
          <span><strong>{pharmacyIds.length}</strong> pharmacies</span><span><strong>{deliveryPartnerIds.length}</strong> delivery partners</span>
        </div>
        <div className="service-area-card-actions">
          <button type="button" className="quiet" onClick={() => startEdit(zone)}>Edit zone</button>
          <button type="button" className="quiet" onClick={() => void toggleActive(zone)}>{zone.active ? 'Deactivate' : 'Activate'}</button>
          <button type="button" className="quiet service-area-delete" disabled={Boolean(deletingZoneId)} onClick={() => void deleteZone(zone)}>
            {deletingZoneId === zone.id ? 'Deleting…' : 'Delete zone'}
          </button>
        </div>
        </article>}
      </Fragment>;
    })}</div> : <p className="panel muted empty">No service zones have been configured yet.</p>}
  </section>;
}

function RefundCancellationManagement({ request }: { request: Request }) {
  const [orders, setOrders] = useState<RefundRecord[]>([]);
  const [drafts, setDrafts] = useState<Record<string, { amount: string; reference: string; note: string }>>({});
  const [cancellationReasons, setCancellationReasons] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<'all' | 'open' | 'cancelled'>('all');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const rows = await request<RefundRecord[]>('/admin/refunds');
      setOrders(rows);
      setDrafts(Object.fromEntries(rows.map((order) => [order.id, {
        amount: order.refundAmount == null ? String(order.finalTotal ?? '') : String(order.refundAmount),
        reference: order.refundReference || '',
        note: order.refundNote || '',
      }])));
      setCancellationReasons((current) => Object.fromEntries(rows.map((order) => [order.id, current[order.id] || ''])));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load cancellation and refund records.');
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { void load(); }, [request]);
  async function cancelOrder(order: RefundRecord) {
    const reason = cancellationReasons[order.id]?.trim() || '';
    if (reason.length < 5) {
      setError('Enter a cancellation reason with at least 5 characters.');
      return;
    }
    setBusyId(order.id);
    setError('');
    setNotice('');
    try {
      await request(`/admin/orders/${order.id}/cancel`, { method: 'POST', body: JSON.stringify({ reason }) });
      setNotice(`Order ${order.publicId} cancelled. The customer was notified.`);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not cancel order.');
    } finally {
      setBusyId('');
    }
  }
  async function update(order: RefundRecord, status: 'PENDING' | 'REFUNDED' | 'REJECTED') {
    const draft = drafts[order.id];
    if (!draft || busyId) return;
    if (!draft.note.trim() || draft.note.trim().length < 3) {
      setError('Add a short note explaining this refund decision.');
      return;
    }
    if (status !== 'REJECTED' && (!Number(draft.amount) || Number(draft.amount) <= 0)) {
      setError('Enter a refund amount greater than zero.');
      return;
    }
    if (status === 'REFUNDED' && !draft.reference.trim()) {
      setError('Enter the external payment-provider reference before recording completion.');
      return;
    }
    setBusyId(order.id);
    setError('');
    setNotice('');
    try {
      await request(`/admin/orders/${order.id}/refund`, {
        method: 'PATCH',
        body: JSON.stringify({ status, amount: Number(draft.amount) || 0, reference: draft.reference, note: draft.note }),
      });
      setNotice(status === 'REFUNDED'
        ? `Refund completion recorded for order ${order.publicId}. Payment movement was not initiated by this tool.`
        : status === 'PENDING' ? `Refund marked pending for order ${order.publicId}.` : `Refund request rejected for order ${order.publicId}.`);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update refund record.');
    } finally {
      setBusyId('');
    }
  }
  const cancelledStatuses = new Set(['CANCELLED', 'CUSTOMER_REJECTED', 'ADMIN_REJECTED', 'REFUND_PENDING', 'REFUNDED']);
  const openOrders = orders.filter((order) => adminCancelableOrderStatuses.has(order.status));
  const cancelledOrders = orders.filter((order) => cancelledStatuses.has(order.status));
  const visibleOrders = filter === 'open' ? openOrders : filter === 'cancelled' ? cancelledOrders : orders;
  return <section className="workspace refund-cancellation-management">
    <header className="support-section-heading">
      <p>Cancel eligible orders and track manual refunds for cancelled orders. Process payments separately through your payment provider.</p>
    </header>
    {error && <p className="error" role="alert">{error}</p>}
    {notice && <AdminSuccessToast message={notice} onDismiss={() => setNotice('')} />}
    {!loading && <div className="refund-summary" aria-label="Refund and cancellation summary">
      <article><span>Orders eligible to cancel</span><strong>{openOrders.length}</strong></article>
      <article><span>Refunds pending</span><strong>{orders.filter((order) => order.refundStatus === 'PENDING' || order.status === 'REFUND_PENDING').length}</strong></article>
      <article><span>Refunds completed</span><strong>{orders.filter((order) => order.refundStatus === 'REFUNDED' || order.status === 'REFUNDED').length}</strong></article>
    </div>}
    {!loading && orders.length > 0 && <div className="refund-filter-tabs" role="tablist" aria-label="Filter orders">
      {([
        ['all', 'All', orders.length],
        ['open', 'Open orders', openOrders.length],
        ['cancelled', 'Cancelled / rejected', cancelledOrders.length],
      ] as const).map(([value, label, count], index, tabs) => <button
        key={value}
        id={`refund-tab-${value}`}
        type="button"
        role="tab"
        aria-selected={filter === value}
        aria-controls="refund-tab-panel"
        tabIndex={filter === value ? 0 : -1}
        className={filter === value ? 'active' : ''}
        onClick={() => setFilter(value)}
        onKeyDown={(event) => {
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
          event.preventDefault();
          const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
          const nextValue = tabs[nextIndex][0];
          setFilter(nextValue);
          document.getElementById(`refund-tab-${nextValue}`)?.focus();
        }}
      >{label}<span>{count}</span></button>)}
    </div>}
    {loading ? <p className="muted" role="status">Loading cancellation records…</p> : visibleOrders.length ? <div id="refund-tab-panel" role="tabpanel" aria-labelledby={`refund-tab-${filter}`} className="refund-order-list">{visibleOrders.map((order) => {
      const draft = drafts[order.id] || { amount: '', reference: '', note: '' };
      const isPaid = order.paymentStatus === 'PAID';
      const canCancel = adminCancelableOrderStatuses.has(order.status);
      const statusLabel = order.status.replaceAll('_', ' ');
      return <article className="refund-order-card panel" key={order.id}>
        <header><div><span className="service-area-location">ORDER {order.publicId}</span><h3>{order.customer.name || 'Customer'}</h3><p>{order.customer.phone}</p></div><span className={`refund-order-status ${order.status.toLowerCase().replaceAll('_', '-')}`}>{statusLabel}</span></header>
        <div className="refund-order-details">
          <div><span>{canCancel ? 'Last updated' : 'Cancelled / updated'}</span><strong>{new Date(order.updatedAt).toLocaleString()}</strong></div>
          <div><span>Payment</span><strong>{order.paymentMethod || 'Unknown'} · {order.paymentStatus || 'Unknown'}</strong></div>
          <div><span>Order total</span><strong>{formatINR(order.finalTotal ?? 0)}</strong></div>
          <div><span>Refund tracking</span><strong>{order.refundStatus || (isPaid ? 'Needs review' : 'No paid online transaction')}</strong></div>
          {order.statusHistory[0]?.note && <div className="refund-order-note"><span>{canCancel ? 'Latest order update' : 'Cancellation note'}</span><strong>{order.statusHistory[0].note}</strong></div>}
          {order.refundReference && <div><span>External refund reference</span><strong>{order.refundReference}</strong></div>}
        </div>
        {canCancel && <div className="refund-cancellation-action">
          <label>Cancellation reason<input className={inputClass} minLength={5} maxLength={500} value={cancellationReasons[order.id] || ''} onChange={(event) => setCancellationReasons((rows) => ({ ...rows, [order.id]: event.target.value }))} placeholder="Why is this order being cancelled?" /></label>
          <button type="button" className="quiet" disabled={busyId === order.id} onClick={() => void cancelOrder(order)}>{busyId === order.id ? 'Saving…' : 'Cancel order'}</button>
        </div>}
        {!canCancel && isPaid && <>
        <div className="refund-update-fields">
          <label>Refund amount (₹)<input className={inputClass} type="number" min="0" max={Number(order.finalTotal) || undefined} step="0.01" value={draft.amount} onChange={(event) => setDrafts((rows) => ({ ...rows, [order.id]: { ...draft, amount: event.target.value } }))} /></label>
          <label>Payment provider reference<input className={inputClass} maxLength={120} value={draft.reference} onChange={(event) => setDrafts((rows) => ({ ...rows, [order.id]: { ...draft, reference: event.target.value } }))} placeholder="Required to record completed refund" /></label>
          <label className="wide">Admin note<textarea className={inputClass} required minLength={3} maxLength={1000} value={draft.note} onChange={(event) => setDrafts((rows) => ({ ...rows, [order.id]: { ...draft, note: event.target.value } }))} placeholder="Decision rationale or manual processing details" /></label>
        </div>
        {!isPaid && <p className="muted">Only orders with confirmed online payment can have a refund recorded.</p>}
        <div className="refund-order-actions">
          <button type="button" disabled={!isPaid || busyId === order.id} onClick={() => void update(order, 'PENDING')}>Mark pending</button>
          <button type="button" disabled={!isPaid || busyId === order.id} onClick={() => void update(order, 'REJECTED')}>Reject refund</button>
          <button type="button" className="primary" disabled={!isPaid || busyId === order.id} onClick={() => void update(order, 'REFUNDED')}>{busyId === order.id ? 'Saving…' : 'Record refund complete'}</button>
        </div>
        </>}
        {!canCancel && !isPaid && <p className="refund-ineligible-note">No confirmed online payment is available to refund for this order.</p>}
      </article>;
    })}</div> : <p className="panel muted empty">{filter === 'open' ? 'No orders are currently eligible for cancellation.' : filter === 'cancelled' ? 'No cancelled or rejected orders are available for refund review.' : 'No orders are available for cancellation or refund review.'}</p>}
  </section>;
}

function NotificationHistory({ request, openNotification }: { request: Request; openNotification: (notification: AdminNotification) => Promise<void> }) {
  const pageSize = 50;
  const [page, setPage] = useState(1);
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    void request<{ data: AdminNotification[]; total: number }>(`/admin/notifications?page=${page}&limit=${pageSize}`)
      .then((result) => {
        if (!active) return;
        setNotifications(result.data);
        setTotal(result.total);
      })
      .catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Could not load notification history');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [page, request]);

  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  return <section className="workspace notification-history-page">
    {error && <p className="error" role="alert">{error}</p>}
    {loading && <p className="muted" role="status">Loading notification history...</p>}
    {!loading && !error && !notifications.length && <p className="muted empty">No notifications have been received yet.</p>}
    {!!notifications.length && <div className="notification-history-list">
      {notifications.map((notification) => <button
        type="button"
        className={`notification-history-entry${notification.readAt ? '' : ' unread'}`}
        key={notification.id}
        onClick={() => void openNotification(notification)}
      >
        <span className="notification-history-entry-heading">
          <strong>{notification.title}</strong>
          <span className={`notification-history-state${notification.readAt ? '' : ' unread'}`}>{notification.readAt ? 'Read' : 'Unread'}</span>
        </span>
        <span className="notification-history-message">{notification.message}</span>
        <time>{new Date(notification.createdAt).toLocaleString()}</time>
      </button>)}
    </div>}
    {!loading && total > pageSize && <nav className="admin-pagination" aria-label="Notification history pages">
      <span className="muted">Page {page} of {pageCount} · {total} notifications</span>
      <div className="actions">
        <button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</button>
        <button type="button" disabled={page >= pageCount} onClick={() => setPage((current) => current + 1)}>Next</button>
      </div>
    </nav>}
  </section>;
}

function PartnerOperationsHome({ page, navigate }: { page: 'Pharmacies' | 'Delivery partners'; navigate: (page: string) => void }) {
  const pharmacy = page === 'Pharmacies';
  const accessPage = pharmacy ? 'Manage pharmacy access' : 'Manage delivery access';
  const tablePage = pharmacy ? 'Pharmacy table' : 'Delivery partner table';
  const entity = pharmacy ? 'pharmacy' : 'delivery partner';
  return <section className="workspace">
    <div className="admin-partner-operation-cards admin-master-workflow-cards">
      <button type="button" className="admin-partner-operation-card" onClick={() => navigate(accessPage)}>
        <span className="admin-partner-operation-copy"><strong>Manage access</strong><small>Review and manage {entity} access requests.</small></span>
        <span className="admin-partner-operation-action">Open access management <span aria-hidden="true">→</span></span>
      </button>
      <button type="button" className="admin-partner-operation-card" onClick={() => navigate(tablePage)}>
        <span className="admin-partner-operation-copy"><strong>{pharmacy ? 'Pharmacy table' : 'Delivery partner table'}</strong><small>Browse, search, and update {entity} records.</small></span>
        <span className="admin-partner-operation-action">Open {entity} table <span aria-hidden="true">→</span></span>
      </button>
    </div>
  </section>;
}

function DeliveryPartnerActivity({ request, navigate }: { request: Request; navigate: (page: string) => void }) {
  const params = new URLSearchParams(window.location.search);
  const partnerId = params.get('partnerId') || '';
  const notificationType = params.get('notificationType') || '';
  const occurredAt = params.get('occurredAt') || '';
  const [partner, setPartner] = useState<DeliveryPartnerActivityRecord | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!partnerId) {
      setError('The notification does not include a delivery partner reference.');
      setLoading(false);
      return;
    }
    void request<DeliveryPartnerActivityRecord>(`/admin/delivery-partners/${encodeURIComponent(partnerId)}/activity`)
      .then(setPartner)
      .catch((cause) => setError(cause instanceof Error ? cause.message : 'Could not load delivery partner activity'))
      .finally(() => setLoading(false));
  }, [partnerId, request]);

  const eventLabel = notificationType === 'DELIVERY_PARTNER_SIGNED_OUT' ? 'Signed out' : 'Partner notification';
  return <section className="workspace">
    <button type="button" className="support-query-back" onClick={() => navigate('Delivery partners')}>← Back to delivery operations</button>
    <header className="support-section-heading">
      <p>{eventLabel}{occurredAt ? ` · ${new Date(occurredAt).toLocaleString()}` : ''}</p>
    </header>
    {error && <p className="error" role="alert">{error}</p>}
    {loading && <p className="muted" role="status">Loading partner details...</p>}
    {!loading && partner && <article className="support-ticket-card">
      <header className="support-ticket-header">
        <div><span className="support-ticket-kicker">PARTNER PROFILE</span><h2>{partner.name}</h2></div>
        <span className={`support-ticket-status ${partner.active ? 'resolved' : 'open'}`}>{partner.active ? 'Active account' : 'Inactive account'}</span>
      </header>
      <div className="support-ticket-details">
        <div><span>Phone</span><strong>{partner.phone}</strong></div>
        <div><span>Partner ID</span><strong>{partner.id}</strong></div>
        <div><span>Contact email</span><strong>{partner.contactEmail || partner.user?.email || 'Not provided'}</strong></div>
        <div><span>Vehicle</span><strong>{partner.vehicleType || 'Not provided'}</strong></div>
        <div><span>Area</span><strong>{[partner.area, partner.city].filter(Boolean).join(', ') || 'Not provided'}</strong></div>
        <div><span>Login status</span><strong>{partner.user ? partner.user.active ? 'Enabled' : 'Disabled' : 'No login account'}</strong></div>
        <div><span>Availability</span><strong>{partner.available ? 'Available' : 'Unavailable'}</strong></div>
        <div><span>Assigned orders</span><strong>{partner._count.assignments}</strong></div>
        <div><span>Support tickets</span><strong>{partner._count.supportTickets}</strong></div>
      </div>
    </article>}
  </section>;
}

function DeliveryDisputes({ request }: { request: Request }) {
  const [disputes, setDisputes] = useState<DeliveryEarningsDispute[]>([]);
  const [selectedId, setSelectedId] = useState(() => new URLSearchParams(window.location.search).get('disputeId') || '');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');

  async function load() {
    setLoading(true);
    try {
      setDisputes(await request<DeliveryEarningsDispute[]>('/admin/earnings/disputes'));
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load earnings disputes');
    } finally {
      setLoading(false);
    }
  }
  function clearSelectedDispute() {
    const params = new URLSearchParams(window.location.search);
    params.delete('disputeId');
    const query = params.toString();
    window.history.replaceState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}`);
    setSelectedId('');
  }
  async function update(dispute: DeliveryEarningsDispute, status: 'UNDER_REVIEW' | 'RESOLVED' | 'REJECTED') {
    const resolutionNotes = notes[dispute.id]?.trim() || dispute.resolutionNotes?.trim() || '';
    if (resolutionNotes.length < 3) {
      setError('Enter resolution notes with at least 3 characters before updating this dispute.');
      return;
    }
    setBusyId(dispute.id);
    setError('');
    try {
      await request(`/admin/earnings/disputes/${dispute.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, resolutionNotes }),
      });
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update earnings dispute');
    } finally {
      setBusyId('');
    }
  }
  useEffect(() => {
    void load();
    const restoreSelectedDispute = () => {
      setSelectedId(new URLSearchParams(window.location.search).get('disputeId') || '');
    };
    window.addEventListener('popstate', restoreSelectedDispute);
    return () => {
      window.removeEventListener('popstate', restoreSelectedDispute);
    };
  }, []);

  const visibleDisputes = selectedId ? disputes.filter((dispute) => dispute.id === selectedId) : disputes;
  return <section className="workspace">
    {selectedId && <button type="button" className="support-query-back" onClick={clearSelectedDispute}>← Back to delivery disputes</button>}
    {error && <p className="error" role="alert">{error}</p>}
    {loading && <p className="muted" role="status">Loading earnings disputes...</p>}
    {!loading && visibleDisputes.map((dispute) => <article className="support-ticket-card" key={dispute.id}>
      <header className="support-ticket-header">
        <div><span className="support-ticket-kicker">EARNINGS DISPUTE · {dispute.reason.replaceAll('_', ' ')}</span><h2>{dispute.partner.name}</h2></div>
        <span className={`support-ticket-status ${dispute.status.toLowerCase().replaceAll('_', '-')}`}>{dispute.status.replaceAll('_', ' ')}</span>
      </header>
      <div className="support-ticket-details">
        <div><span>Partner phone</span><strong>{dispute.partner.phone}</strong></div>
        <div><span>Partner ID</span><strong>{dispute.partner.id}</strong></div>
        <div><span>Dispute ID</span><strong>{dispute.id}</strong></div>
        <div><span>Submitted</span><strong>{new Date(dispute.createdAt).toLocaleString()}</strong></div>
        {dispute.earning && <div><span>Disputed earning</span><strong>{dispute.earning.amount}{dispute.earning.order?.publicId ? ` · Order ${dispute.earning.order.publicId}` : ''}</strong></div>}
        {dispute.payout && <div><span>Payout</span><strong>{dispute.payout.payoutReference} · {dispute.payout.amount} · {dispute.payout.status}</strong></div>}
        {dispute.resolvedAt && <div><span>Resolved</span><strong>{new Date(dispute.resolvedAt).toLocaleString()}</strong></div>}
      </div>
      <div className="support-ticket-message"><span>Partner's description</span><p>{dispute.description}</p></div>
      {dispute.status !== 'RESOLVED' && dispute.status !== 'REJECTED' ? <div className="support-ticket-reply">
        <label htmlFor={`dispute-notes-${dispute.id}`}>Resolution notes</label>
        <textarea id={`dispute-notes-${dispute.id}`} value={notes[dispute.id] ?? dispute.resolutionNotes ?? ''} onChange={(event) => setNotes((current) => ({ ...current, [dispute.id]: event.target.value }))} maxLength={2000} placeholder="Add notes before updating the dispute..." />
        <div className="actions">
          <button disabled={busyId === dispute.id} onClick={() => void update(dispute, 'UNDER_REVIEW')}>Mark under review</button>
          <button disabled={busyId === dispute.id} onClick={() => void update(dispute, 'REJECTED')}>Reject</button>
          <button className="primary" disabled={busyId === dispute.id} onClick={() => void update(dispute, 'RESOLVED')}>Resolve dispute</button>
        </div>
      </div> : dispute.resolutionNotes && <div className="support-ticket-message previous-response"><span>Resolution notes</span><p>{dispute.resolutionNotes}</p></div>}
    </article>)}
    {!loading && selectedId && visibleDisputes.length === 0 && <p className="panel">This earnings dispute could not be found.</p>}
    {!loading && !selectedId && visibleDisputes.length === 0 && <p className="panel">No delivery earnings disputes.</p>}
  </section>;
}

function NetworkDirectory({ page, isCreatePage, request, navigate }: { page: string; isCreatePage: boolean; request: Request; navigate: (page: string, params?: Record<string, string>) => void }) {
  const pharmacy = page === 'Pharmacy table';
  const endpoint = pharmacy ? '/admin/pharmacies' : '/admin/delivery-partners';
  const [records, setRecords] = useState<DirectoryRecord[]>([]);
  const [query, setQuery] = useState('');
  const [editor, setEditor] = useState<DirectoryRecord | 'new' | null>(() => isCreatePage ? 'new' : null);
  const [formStep, setFormStep] = useState(0);
  const [error, setError] = useState('');
  const [duplicateNotice, setDuplicateNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpStatus, setOtpStatus] = useState<'idle' | 'error' | 'success'>('idle');
  const [currentEmail, setCurrentEmail] = useState('');
  const duplicateNoticeRef = useRef<HTMLElement>(null);
  useModalAccessibility(Boolean(duplicateNotice), () => setDuplicateNotice(''), duplicateNoticeRef);
  const [emailVerification, setEmailVerification] = useState<{ email: string; token: string; sent: boolean }>({ email: '', token: '', sent: false });
  const [registrationDocuments, setRegistrationDocuments] = useState<{ identity: File | null; pan: File | null; drivingLicense: File | null }>({ identity: null, pan: null, drivingLicense: null });
  const [identityDocumentType, setIdentityDocumentType] = useState('');
  const openedPartnerId = useRef('');
  const isNew = editor === 'new';
  const isSimpleProfileEdit = !isNew;
  const steps = pharmacy
    ? [
        { title: 'Business', caption: 'Name and contacts' },
        { title: 'Location', caption: 'Outlet address' },
        { title: 'Compliance', caption: 'Licenses and tax' },
        { title: 'Hours', caption: 'Operating schedule' },
        ...(isNew ? [{ title: 'Access', caption: 'Optional portal login' }] : []),
      ]
    : [
        { title: 'Contact', caption: 'Personal details' },
        { title: 'Location', caption: 'Home address' },
        { title: 'Identity', caption: 'ID verification details' },
        { title: 'Vehicle', caption: 'Delivery requirements' },
        ...(isNew ? [{ title: 'Access', caption: 'Optional portal login' }] : []),
      ];

  function openEditor(record: DirectoryRecord | 'new') {
    setError('');
    setFormStep(0);
    setOtpCode('');
    setCurrentEmail(record === 'new' ? '' : record.contactEmail || '');
    setEmailVerification({ email: '', token: '', sent: false });
    setRegistrationDocuments({ identity: null, pan: null, drivingLicense: null });
    setIdentityDocumentType(record === 'new' ? '' : record.identityDocumentType || '');
    setEditor(record);
  }

  function reportDirectoryError(cause: unknown, fallback: string) {
    const message = cause instanceof Error ? cause.message : fallback;
    if (/already\s+(?:exists|uses)/i.test(message) && /email|phone|mobile|account|application/i.test(message)) {
      setError('');
      setDuplicateNotice(message);
      return;
    }
    setError(message);
  }

  function selectRegistrationDocument(field: keyof typeof registrationDocuments, input: HTMLInputElement) {
    const file = input.files?.[0] || null;
    if (file && !['application/pdf', 'image/jpeg', 'image/png'].includes(file.type)) {
      setError('Documents must be a PDF, JPG, or PNG file.'); input.value = ''; return;
    }
    if (file && file.size > 5 * 1024 * 1024) {
      setError('Each document must be 5 MB or smaller.'); input.value = ''; return;
    }
    setError('');
    setRegistrationDocuments((current) => ({ ...current, [field]: file }));
  }

  async function openPartnerDocument(partnerId: string, documentType: 'identity' | 'pan' | 'driving-license') {
    const preview = window.open('about:blank', '_blank');
    try {
      const token = localStorage.getItem('medigo-admin-token') || sessionStorage.getItem('medigo-admin-token') || localStorage.getItem('medigo-token') || sessionStorage.getItem('medigo-token');
      const response = await fetch(`${apiUrl}/admin/delivery-partners/${encodeURIComponent(partnerId)}/documents/${documentType}`, { headers: token ? { authorization: `Bearer ${token}` } : {} });
      if (!response.ok) throw new Error('Could not open uploaded document.');
      const url = URL.createObjectURL(await response.blob());
      if (preview) { preview.opener = null; preview.location.href = url; }
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (cause) {
      preview?.close();
      setError(cause instanceof Error ? cause.message : 'Could not open uploaded document.');
    }
  }

  async function checkDeliveryPhone(phone: string) {
    const normalizedInput = phone.trim();
    if (pharmacy || !normalizedInput || !/^\+?[0-9 ()-]{7,20}$/.test(normalizedInput) || normalizedInput.replace(/\D/g, '').length < 8) return true;
    try {
      const result = await request<{ available: boolean; message?: string }>(`/admin/delivery-partners/phone-availability?phone=${encodeURIComponent(normalizedInput)}`);
      if (result.available) return true;
      setDuplicateNotice(result.message || 'This mobile number is already registered.');
      return false;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not check mobile number availability.');
      return false;
    }
  }

  function contactEmailValue(form: HTMLFormElement) {
    return String(new FormData(form).get('contactEmail') ?? '').trim().toLowerCase();
  }

  function requiresEmailVerification(form: HTMLFormElement) {
    const email = contactEmailValue(form);
    return editor === 'new' || (editor !== null && email !== (editor.contactEmail || '').trim().toLowerCase());
  }

  function emailIsVerified(form: HTMLFormElement) {
    const email = contactEmailValue(form);
    return !requiresEmailVerification(form) || (emailVerification.email === email && Boolean(emailVerification.token));
  }

  const emailVerificationRequired = isNew || (typeof editor === 'object' && editor !== null && currentEmail !== (editor.contactEmail || '').trim().toLowerCase());

  async function sendEmailOtp(form: HTMLFormElement) {
    const email = contactEmailValue(form);
    if (!email) {
      setError('Enter a contact email before requesting an OTP.');
      return;
    }
    setOtpBusy(true);
    setError('');
    try {
      await request('/admin/email-verification/send', { method: 'POST', body: JSON.stringify({ email }) });
      setEmailVerification({ email, token: '', sent: true });
      setOtpCode('');
      setOtpStatus('idle');
    } catch (cause) {
      reportDirectoryError(cause, 'Could not send email verification code');
    } finally {
      setOtpBusy(false);
    }
  }

  async function verifyEmailOtp(form: HTMLFormElement) {
    const email = contactEmailValue(form);
    setOtpBusy(true);
    setError('');
    try {
      const result = await request<{ verificationToken: string }>('/admin/email-verification/verify', {
        method: 'POST',
        body: JSON.stringify({ email, otp: otpCode }),
      });
      setOtpStatus('success');
      setEmailVerification({ email, token: result.verificationToken, sent: true });
    } catch (cause) {
      setOtpStatus('error');
      reportDirectoryError(cause, 'Could not verify email address');
    } finally {
      setOtpBusy(false);
    }
  }

  function validateStep(form: HTMLFormElement, step: number) {
    const panel = form.querySelector<HTMLElement>(`[data-onboarding-step="${step}"]`);
    if (!panel) return true;
    const invalidField = Array.from(panel.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select'))
      .find((field) => !field.checkValidity());
    if (!invalidField) return true;
    invalidField.reportValidity();
    return false;
  }

  async function load() {
    setBusy(true);
    setError('');
    try {
      const partnerId = new URLSearchParams(window.location.search).get('partnerId') || '';
      const search = query.trim() || (!pharmacy ? partnerId : '');
      const suffix = !pharmacy && search ? `?q=${encodeURIComponent(search)}` : '';
      const loadedRecords = await request<DirectoryRecord[]>(`${endpoint}${suffix}`);
      setRecords(loadedRecords);
      if (!pharmacy && partnerId && openedPartnerId.current !== partnerId) {
        openedPartnerId.current = partnerId;
        const partner = loadedRecords.find((record) => record.id === partnerId);
        if (partner) openEditor(partner);
        else setError('The delivery partner from this notification could not be found.');
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : `Could not load ${page.toLowerCase()}`);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 250);
    return () => window.clearTimeout(timer);
  }, [query, endpoint]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor) return;
    const form = event.currentTarget;
    for (let step = 0; step < steps.length; step += 1) {
      if (!validateStep(form, step)) {
        setFormStep(step);
        return;
      }
      if (step === 0 && !emailIsVerified(form)) {
        setFormStep(0);
        setError('Verify the contact email with the OTP before continuing.');
        return;
      }
    }
    if (!pharmacy && isNew && Object.values(registrationDocuments).some((file) => !file)) {
      setFormStep(2);
      setError('Upload the identity document, PAN card, and driving licence before creating the partner.');
      return;
    }
    const values = new FormData(event.currentTarget);
    const value = (name: string) => String(values.get(name) ?? '').trim();
    const loginEmail = value('email');
    const loginPassword = String(values.get('password') ?? '');
    const createLogin = isNew && Boolean(loginEmail);
    if (isNew && Boolean(loginEmail) !== Boolean(loginPassword)) {
      setError('Provide both a login email and an initial password to create a portal account.');
      return;
    }
    if (createLogin && loginPassword.length < 8) {
      setError('Enter an initial password when creating a login account.');
      return;
    }
    const payload = pharmacy
      ? {
          name: value('name'),
          legalName: value('legalName'),
          ownerName: value('ownerName'),
          phone: value('phone'),
          ...(requiresEmailVerification(form) ? { emailVerificationToken: emailVerification.token } : {}),
          contactEmail: value('contactEmail'),
          addressLine1: value('addressLine1'),
          area: value('area'),
          city: value('city'),
          state: value('state'),
          postalCode: value('postalCode'),
          licenseType: value('licenseType'),
          licenseRef: value('licenseRef'),
          licenseExpiresAt: value('licenseExpiresAt') || undefined,
          pharmacistName: value('pharmacistName'),
          pharmacistRegistrationRef: value('pharmacistRegistrationRef'),
          panNumber: value('panNumber'),
          gstin: value('gstin') || undefined,
          openingTime: value('openingTime'),
          closingTime: value('closingTime'),
          ...(createLogin ? { email: loginEmail, password: loginPassword } : {}),
        }
      : {
          name: value('name'),
          phone: value('phone'),
          ...(requiresEmailVerification(form) ? { emailVerificationToken: emailVerification.token } : {}),
          contactEmail: value('contactEmail'),
          addressLine1: value('addressLine1'),
          area: value('area'),
          city: value('city'),
          state: value('state'),
          postalCode: value('postalCode'),
          identityDocumentType: value('identityDocumentType'),
          identityDocumentRef: value('identityDocumentRef'),
          panNumber: value('panNumber'),
          drivingLicenseRef: value('drivingLicenseRef') || undefined,
          drivingLicenseVerified: values.get('drivingLicenseVerified') === 'on',
          ageConfirmed: values.get('ageConfirmed') === 'on',
          vehicleType: value('vehicleType'),
          ...(createLogin ? { email: loginEmail, password: loginPassword } : {}),
        };
    setSaving(true);
    setError('');
    try {
      const id = isNew ? '' : `/${editor.id}`;
      const result = await request<{ id: string; notificationDelivery?: { email: string; errors?: string[] } }>(`${endpoint}${id}`, { method: isNew ? 'POST' : 'PATCH', body: JSON.stringify(payload) });
      if (!pharmacy && isNew) {
        const documents = [['identity', registrationDocuments.identity], ['pan', registrationDocuments.pan], ['driving-license', registrationDocuments.drivingLicense]] as const;
        for (const [type, file] of documents) {
          if (!file) throw new Error('Partner profile was created, but a required document is missing.');
          const data = new FormData(); data.append('document', file);
          await request(`/admin/delivery-partners/${encodeURIComponent(result.id)}/documents/${type}`, { method: 'POST', body: data });
        }
      }
      setEditor(null);
      await load();
      if (result.notificationDelivery?.errors?.length) {
        setError(`Profile saved, but notification delivery needs attention: ${result.notificationDelivery.errors.join(' ')}`);
      }
      if (isNew) navigate(page);
    } catch (cause) {
      reportDirectoryError(cause, `Could not save ${page.toLowerCase()}`);
    } finally {
      setSaving(false);
    }
  }

  async function continueForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (formStep === 0 && !emailIsVerified(event.currentTarget)) {
      setError('Verify the contact email with the OTP before continuing.');
      return;
    }
    if (validateStep(event.currentTarget, formStep)) {
      if (!pharmacy && isNew && formStep === 0) {
        const phone = String(new FormData(event.currentTarget).get('phone') ?? '');
        if (!await checkDeliveryPhone(phone)) return;
      }
      setError('');
      setFormStep((current) => Math.min(current + 1, steps.length - 1));
    }
  }

  async function toggleActive(record: DirectoryRecord) {
    setError('');
    try {
      await request(`${endpoint}/${record.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ active: !record.active }),
      });
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update status');
    }
  }

  async function verifyPharmacyLicense(record: DirectoryRecord) {
    if (!(await confirmAction(`Confirm that you checked ${record.name}'s pharmacy license with an official source?`))) return;
    setError('');
    try {
      await request(`/admin/pharmacies/${encodeURIComponent(record.id)}/verify-license`, { method: 'POST' });
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not verify pharmacy license');
    }
  }

  return (
    <section className={isCreatePage ? `partner-create-page partner-create-page--compact${pharmacy ? ' partner-create-page--pharmacy' : ''}` : 'panel admin-panel'}>
      {isCreatePage ? <header className="partner-create-page-heading partner-create-page-heading--simple">
        <button type="button" className="quiet" onClick={() => navigate(page)}>← Back to {page.toLowerCase()}</button>
      </header> : <div className="admin-toolbar">
        <input className={inputClass} aria-label={`Search ${page.toLowerCase()}`} placeholder="Search by name or phone" value={query} onChange={(event) => setQuery(event.target.value)} />
        <button className="primary" onClick={() => navigate(pharmacy ? 'Add pharmacy' : 'Add delivery partner')}>Add {pharmacy ? 'pharmacy' : 'partner'}</button>
      </div>}
      {error && <p className="error">{error}</p>}
      {editor && (
        <div className={isCreatePage ? 'partner-create-layout' : undefined}>
        <form className={`admin-editor onboarding-form${isSimpleProfileEdit ? ' partner-edit-simple' : ''}`} noValidate onSubmit={(event) => isSimpleProfileEdit || formStep >= steps.length - 1 ? void save(event) : continueForm(event)}>
          {!isCreatePage && <header className="onboarding-header">
            <div>
              <p className="eyebrow">{editor === 'new' ? 'NEW NETWORK PROFILE' : 'PROFILE DETAILS'}</p>
              <h3>{editor === 'new' ? 'Add' : 'Edit'} {pharmacy ? 'pharmacy' : 'delivery partner'}</h3>
              <p className="muted">{isSimpleProfileEdit ? `Update the ${pharmacy ? 'pharmacy' : 'delivery partner'} details below, then save your changes.` : `Complete each section to create the profile. You can revisit completed sections before saving.`}</p>
            </div>
            <button type="button" className="onboarding-close admin-close-button" aria-label="Close form" onClick={() => { setEditor(null); setError(''); if (isCreatePage) navigate(page); }}>×</button>
          </header>}
          {!isSimpleProfileEdit && <nav className="onboarding-steps" aria-label="Profile form progress">
            {steps.map((step, index) => (
              <button type="button" className={'onboarding-step' + (formStep === index ? ' active' : '') + (formStep > index ? ' complete' : '')} key={step.title} aria-label={`${step.title}, step ${index + 1} of ${steps.length}${formStep === index ? ', current step' : formStep > index ? ', completed' : ''}`} aria-current={formStep === index ? 'step' : undefined} disabled={index > formStep} onClick={() => setFormStep(index)}>
                <span className="onboarding-step-number">{formStep > index ? <InlineIcon name="check" size={14} /> : index + 1}</span>
                <span><strong>{step.title}</strong><small>{step.caption}</small></span>
              </button>
            ))}
          </nav>}
          {!isSimpleProfileEdit && !isCreatePage && <div className="onboarding-progress" role="progressbar" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={formStep + 1}>
            <span style={{ width: `${((formStep + 1) / steps.length) * 100}%` }} />
          </div>}
          <div className="onboarding-form-body">
            {!isSimpleProfileEdit && !isCreatePage && <p className="onboarding-note"><span className="onboarding-secure-icon" aria-hidden="true"><InlineIcon name="check" size={14} /></span> Sensitive identity numbers are encrypted before storage. New delivery partner applications require PDF, JPG, or PNG document scans up to 5 MB each. Payout details can be added later if needed.</p>}
            {pharmacy ? <>
              <section className="onboarding-step-panel" data-onboarding-step="0" hidden={!isSimpleProfileEdit && formStep !== 0}>
                <div className="onboarding-section-heading"><span>01</span><div><h4>Business and contact</h4><p>Tell us how this pharmacy will appear in the ZIVIPLUS network.</p></div></div>
                <div className="onboarding-fields">
                  <label>Outlet name<input className={inputClass} name="name" required maxLength={160} defaultValue={editor === 'new' ? '' : editor.name} /></label>
                  <label>Legal business name<input className={inputClass} name="legalName" required maxLength={160} defaultValue={editor === 'new' ? '' : editor.legalName || ''} /></label>
                  <label>Owner / authorized contact<input className={inputClass} name="ownerName" required maxLength={120} defaultValue={editor === 'new' ? '' : editor.ownerName || ''} /></label>
                  <label>Contact phone<input className={inputClass} name="phone" type="tel" required autoComplete="tel" placeholder="+91 98765 43210" defaultValue={editor === 'new' ? '' : editor.phone || ''} onChange={() => setDuplicateNotice('')} onBlur={(event) => { if (!pharmacy && isNew) void checkDeliveryPhone(event.currentTarget.value); }} /></label>
                  <label className="wide">Business email<input className={inputClass} name="contactEmail" type="email" required autoComplete="off" placeholder="name@pharmacy.com" defaultValue={editor === 'new' ? '' : editor.contactEmail || ''} onChange={(event) => { const email = event.currentTarget.value.trim().toLowerCase(); setCurrentEmail(email); setEmailVerification((current) => current.email === email ? current : { email: '', token: '', sent: false }); setOtpCode(''); }} /></label>
                  {emailVerificationRequired && <div className="onboarding-email-verification">
                    <button type="button" disabled={otpBusy} onClick={(event) => { const form = event.currentTarget.form; if (form) void sendEmailOtp(form); }}>{otpBusy ? 'Sending…' : emailVerification.sent ? 'Resend email code' : 'Send code to email'}</button>
                    {emailVerification.sent && <>
                      <div style={{ display: 'grid', gap: 6 }}>
                        <span style={{ fontSize: 13, fontWeight: 600 }}>6-digit verification code</span>
                        <CodeSlots
                          length={6}
                          value={otpCode}
                          status={otpStatus}
                          disabled={otpBusy}
                          ariaLabel="6-digit verification code"
                          slotSize={42}
                          gap={6}
                          radius={10}
                          onChange={(code) => {
                            setOtpCode(code);
                            if (otpStatus !== 'idle') setOtpStatus('idle');
                          }}
                        />
                      </div>
                      {emailVerification.token ? <p className="onboarding-email-verified">Email verified</p> : <button type="button" disabled={otpBusy || otpCode.length !== 6} onClick={(event) => { const form = event.currentTarget.form; if (form) void verifyEmailOtp(form); }}>{otpBusy ? 'Verifying…' : 'Verify email'}</button>}
                    </>}
                  </div>}
                </div>
              </section>
              <section className="onboarding-step-panel" data-onboarding-step="1" hidden={!isSimpleProfileEdit && formStep !== 1}>
                <div className="onboarding-section-heading"><span>02</span><div><h4>Pharmacy location</h4><p>Provide the outlet address used for customer orders and delivery.</p></div></div>
                <div className="onboarding-fields">
                  <label className="wide">Street address<input className={inputClass} name="addressLine1" required maxLength={200} autoComplete="street-address" defaultValue={editor === 'new' ? '' : editor.addressLine1 || ''} /></label>
                  <label>Area<input className={inputClass} name="area" required maxLength={100} defaultValue={editor === 'new' ? '' : editor.area || ''} /></label>
                  <label>City<input className={inputClass} name="city" required maxLength={100} defaultValue={editor === 'new' ? '' : editor.city || ''} /></label>
                  <label>State<input className={inputClass} name="state" required maxLength={100} defaultValue={editor === 'new' ? '' : editor.state || ''} /></label>
                  <label>PIN code<input className={inputClass} name="postalCode" required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="postal-code" placeholder="6-digit PIN" defaultValue={editor === 'new' ? '' : editor.postalCode || ''} /></label>
                </div>
              </section>
              <section className="onboarding-step-panel" data-onboarding-step="2" hidden={!isSimpleProfileEdit && formStep !== 2}>
                <div className="onboarding-section-heading"><span>03</span><div><h4>License and tax information</h4><p>Enter the pharmacy license and registered pharmacist details for verification.</p></div></div>
                <div className="onboarding-fields">
                  <label>Drug license type<select className={inputClass} name="licenseType" required defaultValue={editor === 'new' ? '' : editor.licenseType || ''}><option value="" disabled>Select license type</option><option value="RETAIL">Retail</option><option value="WHOLESALE">Wholesale</option><option value="RETAIL_AND_WHOLESALE">Retail and wholesale</option><option value="OTHER">Other</option></select></label>
                  <label>Drug license number<input className={inputClass} name="licenseRef" required maxLength={100} defaultValue={editor === 'new' ? '' : editor.licenseRef || ''} /></label>
                  <label>License expiry date <span className="onboarding-optional">Optional</span><input className={inputClass} name="licenseExpiresAt" type="date" defaultValue={editor === 'new' || !editor.licenseExpiresAt ? '' : editor.licenseExpiresAt.slice(0, 10)} /></label>
                  <label>Pharmacist in charge<input className={inputClass} name="pharmacistName" required maxLength={120} defaultValue={editor === 'new' ? '' : editor.pharmacistName || ''} /></label>
                  <label>Pharmacist registration number<input className={inputClass} name="pharmacistRegistrationRef" required maxLength={100} defaultValue={editor === 'new' ? '' : editor.pharmacistRegistrationRef || ''} /></label>
                  <label>PAN<input className={inputClass} name="panNumber" type="password" required pattern="[A-Za-z]{5}[0-9]{4}[A-Za-z]" maxLength={10} autoComplete="off" placeholder="ABCDE1234F" defaultValue={editor === 'new' ? '' : editor.panNumber || ''} /></label>
                  <label>GSTIN <span className="onboarding-optional">Optional</span><input className={inputClass} name="gstin" pattern="[A-Za-z0-9]{15}" maxLength={15} placeholder="15-character GSTIN" defaultValue={editor === 'new' ? '' : editor.gstin || ''} /></label>
                </div>
              </section>
              <section className="onboarding-step-panel" data-onboarding-step="3" hidden={!isSimpleProfileEdit && formStep !== 3}>
                <div className="onboarding-section-heading"><span>04</span><div><h4>Operating hours</h4><p>Set the pharmacy’s usual opening and closing time.</p></div></div>
                <div className="onboarding-fields onboarding-hours">
                  <label>Opening time<input className={inputClass} name="openingTime" type="time" required defaultValue={editor === 'new' ? '' : editor.openingTime || ''} /></label>
                  <span className="onboarding-time-separator">to</span>
                  <label>Closing time<input className={inputClass} name="closingTime" type="time" required defaultValue={editor === 'new' ? '' : editor.closingTime || ''} /></label>
                </div>
              </section>
            </> : <>
              <section className="onboarding-step-panel" data-onboarding-step="0" hidden={!isSimpleProfileEdit && formStep !== 0}>
                <div className="onboarding-section-heading"><span>01</span><div><h4>Personal and contact details</h4><p>Enter the delivery partner’s legal name and primary contact information.</p></div></div>
                <div className="onboarding-fields">
                  <label>Full name<input className={inputClass} name="name" required maxLength={120} autoComplete="name" defaultValue={editor === 'new' ? '' : editor.name} /></label>
                  <label>Phone<input className={inputClass} name="phone" type="tel" required autoComplete="tel" placeholder="+91 98765 43210" defaultValue={editor === 'new' ? '' : editor.phone || ''} /></label>
                  <label className="wide">Contact email<input className={inputClass} name="contactEmail" type="email" required autoComplete="email" placeholder="name@example.com" defaultValue={editor === 'new' ? '' : editor.contactEmail || ''} onChange={(event) => { const email = event.currentTarget.value.trim().toLowerCase(); setCurrentEmail(email); setEmailVerification((current) => current.email === email ? current : { email: '', token: '', sent: false }); setOtpCode(''); }} /></label>
                  {emailVerificationRequired && <div className="onboarding-email-verification">
                    <button type="button" disabled={otpBusy} onClick={(event) => { const form = event.currentTarget.form; if (form) void sendEmailOtp(form); }}>{otpBusy ? 'Sending…' : emailVerification.sent ? 'Resend email code' : 'Send code to email'}</button>
                    {emailVerification.sent && <>
                      <div style={{ display: 'grid', gap: 6 }}>
                        <span style={{ fontSize: 13, fontWeight: 600 }}>6-digit verification code</span>
                        <CodeSlots
                          length={6}
                          value={otpCode}
                          status={otpStatus}
                          disabled={otpBusy}
                          ariaLabel="6-digit verification code"
                          slotSize={42}
                          gap={6}
                          radius={10}
                          onChange={(code) => {
                            setOtpCode(code);
                            if (otpStatus !== 'idle') setOtpStatus('idle');
                          }}
                        />
                      </div>
                      {emailVerification.token ? <p className="onboarding-email-verified">Email verified</p> : <button type="button" disabled={otpBusy || otpCode.length !== 6} onClick={(event) => { const form = event.currentTarget.form; if (form) void verifyEmailOtp(form); }}>{otpBusy ? 'Verifying…' : 'Verify email'}</button>}
                    </>}
                  </div>}
                </div>
              </section>
              <section className="onboarding-step-panel" data-onboarding-step="1" hidden={!isSimpleProfileEdit && formStep !== 1}>
                <div className="onboarding-section-heading"><span>02</span><div><h4>Home address</h4><p>Collect the partner’s current address for account records.</p></div></div>
                <div className="onboarding-fields">
                  <label className="wide">Street address<input className={inputClass} name="addressLine1" required maxLength={200} autoComplete="street-address" defaultValue={editor === 'new' ? '' : editor.addressLine1 || ''} /></label>
                  <label>Area<input className={inputClass} name="area" required maxLength={100} defaultValue={editor === 'new' ? '' : editor.area || ''} /></label>
                  <label>City<input className={inputClass} name="city" required maxLength={100} defaultValue={editor === 'new' ? '' : editor.city || ''} /></label>
                  <label>State<input className={inputClass} name="state" required maxLength={100} defaultValue={editor === 'new' ? '' : editor.state || ''} /></label>
                  <label>PIN code<input className={inputClass} name="postalCode" required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="postal-code" placeholder="6-digit PIN" defaultValue={editor === 'new' ? '' : editor.postalCode || ''} /></label>
                </div>
              </section>
              <section className="onboarding-step-panel" data-onboarding-step="2" hidden={!isSimpleProfileEdit && formStep !== 2}>
                <div className="onboarding-section-heading"><span>03</span><div><h4>Identity and tax details</h4><p>Document numbers are protected and encrypted before they are stored.</p></div></div>
                <div className="onboarding-fields">
                  <label>Identity document<select className={inputClass} name="identityDocumentType" required value={identityDocumentType} onChange={(event) => setIdentityDocumentType(event.target.value)}><option value="" disabled>Select document</option><option value="AADHAAR">Aadhaar</option><option value="VOTER_ID">Voter ID</option><option value="PASSPORT">Passport</option></select></label>
                  <label>Identity document number<input className={inputClass} name="identityDocumentRef" type="text" required minLength={isNew ? identityDocumentType === 'AADHAAR' ? 12 : identityDocumentType === 'PASSPORT' ? 8 : 10 : 5} maxLength={isNew ? identityDocumentType === 'AADHAAR' ? 12 : identityDocumentType === 'PASSPORT' ? 8 : 10 : 24} pattern={isNew ? identityDocumentPattern(identityDocumentType) || undefined : undefined} title={identityDocumentType === 'AADHAAR' ? 'Enter a 12-digit Aadhaar number.' : identityDocumentType === 'VOTER_ID' ? 'Enter 3 letters followed by 7 digits.' : 'Enter 1 letter followed by 7 digits.'} autoComplete="off" placeholder={identityDocumentType === 'AADHAAR' ? '12 digits' : identityDocumentType === 'VOTER_ID' ? 'ABC1234567' : identityDocumentType === 'PASSPORT' ? 'A1234567' : ''} defaultValue={editor === 'new' ? '' : editor.identityDocumentRef || ''} onChange={(event) => { event.currentTarget.value = event.currentTarget.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, isNew ? identityDocumentType === 'AADHAAR' ? 12 : identityDocumentType === 'PASSPORT' ? 8 : 10 : 24); }} />{!isNew && editor !== null && typeof editor === 'object' && editor.identityDocumentRef && <small>Existing number is prefilled. Review it or replace it if needed.</small>}</label>
                  <label>PAN<input className={inputClass} name="panNumber" type="text" required pattern="[A-Za-z]{5}[0-9]{4}[A-Za-z]" maxLength={10} autoComplete="off" placeholder="ABCDE1234F" defaultValue={editor === 'new' ? '' : editor.panNumber || ''} />{!isNew && editor !== null && typeof editor === 'object' && editor.panNumber && <small>Existing PAN is prefilled. Review it or replace it if needed.</small>}</label>
                  {isNew && <>
                    <label className="wide">Identity document scan <span className="onboarding-optional">PDF, JPG, or PNG · up to 5 MB</span><input className={inputClass} type="file" accept="application/pdf,image/jpeg,image/png" required onChange={(event) => selectRegistrationDocument('identity', event.currentTarget)} />{registrationDocuments.identity && <small>{registrationDocuments.identity.name}</small>}</label>
                    <label className="wide">PAN card scan <span className="onboarding-optional">PDF, JPG, or PNG · up to 5 MB</span><input className={inputClass} type="file" accept="application/pdf,image/jpeg,image/png" required onChange={(event) => selectRegistrationDocument('pan', event.currentTarget)} />{registrationDocuments.pan && <small>{registrationDocuments.pan.name}</small>}</label>
                  </>}
                  {!isNew && editor !== null && typeof editor === 'object' && <div className="wide actions">
                    {editor.hasIdentityDocumentUpload && <button type="button" onClick={() => void openPartnerDocument(editor.id, 'identity')}>Open identity scan</button>}
                    {editor.hasPanDocumentUpload && <button type="button" onClick={() => void openPartnerDocument(editor.id, 'pan')}>Open PAN scan</button>}
                  </div>}
                </div>
              </section>
              <section className="onboarding-step-panel" data-onboarding-step="3" hidden={!isSimpleProfileEdit && formStep !== 3}>
                <div className="onboarding-section-heading"><span>04</span><div><h4>Vehicle and eligibility</h4><p>Confirm the delivery vehicle and required licence.</p></div></div>
                <div className="onboarding-fields">
                  <label>Vehicle type<select className={inputClass} name="vehicleType" required defaultValue={editor === 'new' ? '' : editor.vehicleType || ''}><option value="" disabled>Select vehicle type</option>{editor !== 'new' && editor.vehicleType === 'CYCLE' && <option value="CYCLE">Legacy cycle (choose a replacement)</option>}<option value="TWO_WHEELER">Two-wheeler</option><option value="E_BIKE">E-bike</option></select></label>
                  <label>Driving licence number<input className={inputClass} name="drivingLicenseRef" type="text" maxLength={24} pattern={isNew ? drivingLicensePattern : undefined} title="Use a 2-letter state code, 2-digit RTO code, and licence number (example: TN0120110123456)." placeholder="e.g. TN0120110123456" autoComplete="off" required defaultValue={editor === 'new' ? '' : editor.drivingLicenseRef || ''} onChange={(event) => {
                    const confirmation = event.currentTarget.form?.elements.namedItem('drivingLicenseVerified');
                    if (editor !== 'new' && confirmation instanceof HTMLInputElement && event.currentTarget.value.toUpperCase() !== (editor.drivingLicenseRef || '').toUpperCase()) {
                      confirmation.required = true;
                      confirmation.checked = false;
                    }
                  }} />{!isNew && editor !== null && typeof editor === 'object' && editor.drivingLicenseRef && <small>Existing licence number is prefilled. Review it or replace it if needed.</small>}</label>
                  {isNew && <label className="wide">Driving licence scan <span className="onboarding-optional">PDF, JPG, or PNG · up to 5 MB</span><input className={inputClass} type="file" accept="application/pdf,image/jpeg,image/png" required onChange={(event) => selectRegistrationDocument('drivingLicense', event.currentTarget)} />{registrationDocuments.drivingLicense && <small>{registrationDocuments.drivingLicense.name}</small>}</label>}
                  {!isNew && editor !== null && typeof editor === 'object' && editor.hasDrivingLicenseUpload && <div className="wide"><button type="button" onClick={() => void openPartnerDocument(editor.id, 'driving-license')}>Open driving licence scan</button></div>}
                  <label className="onboarding-checkbox"><input name="drivingLicenseVerified" type="checkbox" required={isNew} defaultChecked={false} /><span>I have manually checked this licence against an official or authorized source.</span></label>
                  <label className="onboarding-checkbox"><input name="ageConfirmed" type="checkbox" required defaultChecked={editor !== 'new' && editor.ageConfirmed === true} /><span>Confirm that this delivery partner is at least 18 years old</span></label>
                </div>
              </section>
            </>}
            {isNew && (
              <section className="onboarding-step-panel" data-onboarding-step={steps.length - 1} hidden={formStep !== steps.length - 1}>
                <div className="onboarding-section-heading"><span>{String(steps.length).padStart(2, '0')}</span><div><h4>Portal access</h4><p>Create sign-in credentials now, or leave these fields blank to add them later.</p></div></div>
                <div className="onboarding-fields">
                  <label className="wide">Portal login email <span className="onboarding-optional">Optional</span><input className={inputClass} name="email" type="email" autoComplete="email" placeholder="partner@example.com" /></label>
                  <label className="wide">Initial password <span className="onboarding-optional">Required with login email · at least 8 characters</span><input className={inputClass} name="password" type="password" minLength={8} maxLength={72} autoComplete="new-password" /></label>
                </div>
              </section>
            )}
          </div>
          <footer className="onboarding-footer">
            <button type="button" className="quiet" onClick={() => { setEditor(null); setError(''); if (isCreatePage) navigate(page); }}>Cancel</button>
            <div className="onboarding-footer-actions">
              {isSimpleProfileEdit
                ? <button type="submit" className="primary" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
                : <>
              {formStep > 0 && <button type="button" onClick={() => { setError(''); setFormStep((current) => Math.max(0, current - 1)); }}>Back</button>}
              {formStep < steps.length - 1
                ? <button type="submit" className="primary">Continue <span aria-hidden="true">→</span></button>
                : <button type="submit" className="primary" disabled={saving}>{saving ? 'Saving…' : isNew ? 'Create profile' : 'Save changes'}</button>}
                  </>}
            </div>
          </footer>
        </form>
        </div>
      )}
      {!isCreatePage && <div className="table-wrap"><table className={pharmacy ? 'pharmacy-directory-table' : 'partner-directory-table'}><thead><tr><th>Name</th><th>{pharmacy ? 'Area' : 'Phone'}</th><th>{pharmacy ? 'License' : 'Login'}</th>{pharmacy && <th>Compliance</th>}<th>Status</th><th>Actions</th></tr></thead><tbody>
        {records.map((record) => {
          const expiry = record.licenseExpiresAt ? new Date(record.licenseExpiresAt) : null;
          const isExpired = expiry !== null && expiry.getTime() < Date.now();
          const expiringSoon = expiry !== null && !isExpired && expiry.getTime() <= Date.now() + 90 * 24 * 60 * 60 * 1000;
          const complianceStatus = isExpired ? 'Expired' : expiringSoon ? 'Expires within 90 days' : expiry ? 'Expiry recorded' : 'Expiry not recorded';
          return <tr key={record.id}>
            <td>{record.name}</td>
            <td>{pharmacy ? record.area : record.phone}</td>
            <td>{pharmacy ? record.licenseRef || '—' : record.user?.email || 'No login'}</td>
            {pharmacy && <td><span className={`status${isExpired ? ' overdue' : ''}`}>{record.licenseVerifiedAt ? 'Verified' : 'Verification needed'}</span><small style={{ display: 'block' }}>{complianceStatus}{expiry ? ` · ${expiry.toLocaleDateString()}` : ''}</small></td>}
            <td><span className="status">{record.active ? 'Active' : 'Inactive'}</span></td>
            <td><div className="actions">{!pharmacy && <button type="button" onClick={() => navigate('Delivery partner performance', { partnerId: record.id })}>Performance</button>}<button onClick={() => openEditor(record)}>Edit</button>{pharmacy && !record.licenseVerifiedAt && <button onClick={() => void verifyPharmacyLicense(record)}>Verify license</button>}<button onClick={() => void toggleActive(record)}>{record.active ? 'Deactivate' : 'Activate'}</button></div></td>
          </tr>;
        })}
      </tbody></table>{!busy && records.length === 0 && <p className="muted empty">No {page.toLowerCase()} found.</p>}{busy && <p className="muted">Loading…</p>}</div>}
      {duplicateNotice && <div className="registration-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setDuplicateNotice(''); }}>
        <section ref={duplicateNoticeRef} className="registration-dialog" role="alertdialog" aria-modal="true" aria-labelledby="registration-dialog-title" aria-describedby="registration-dialog-message" tabIndex={-1}>
          <span className="registration-dialog-icon" aria-hidden="true">!</span>
          <p className="eyebrow">REGISTRATION CHECK</p>
          <h2 id="registration-dialog-title">This contact is already in use</h2>
          <p id="registration-dialog-message">{duplicateNotice}</p>
          <button type="button" className="primary" autoFocus onClick={() => setDuplicateNotice('')}>Got it</button>
        </section>
      </div>}
    </section>
  );
}

function AddMedicinePage({
  request,
  navigate,
}: {
  request: Request;
  navigate: (page: string) => void;
}) {
  const [name, setName] = useState('');
  const [strength, setStrength] = useState('');
  const [dosageForm, setDosageForm] = useState('');
  const [category, setCategory] = useState('Other Medicines');
  const [genericName, setGenericName] = useState('');
  const [packSize, setPackSize] = useState('');
  const [requiresPrescription, setRequiresPrescription] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    const trimmedStrength = strength.trim();
    const trimmedDosageForm = dosageForm.trim();

    if (!trimmedName || !trimmedStrength || !trimmedDosageForm) {
      setError('Please fill in all required fields.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await request('/admin/medicines', {
        method: 'POST',
        body: JSON.stringify({
          name: trimmedName,
          strength: trimmedStrength,
          dosageForm: trimmedDosageForm,
          category,
          genericName: genericName.trim() || undefined,
          packSize: packSize.trim() || undefined,
          requiresPrescription,
        }),
      });
      navigate('Medicines');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save medicine');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="panel admin-panel">
      {error && <p className="error">{error}</p>}
      <form className="admin-editor" onSubmit={save} style={{ margin: 0 }}>
        <h3>Add medicine</h3>
        <label>
          Medicine Name
          <input
            className={inputClass}
            name="name"
            required
            minLength={2}
            maxLength={160}
            placeholder="e.g. Amoxicillin"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
        </label>
        <label>
          Strength
          <input
            className={inputClass}
            name="strength"
            required
            maxLength={60}
            placeholder="e.g. 500 mg"
            value={strength}
            onChange={(e) => setStrength(e.target.value)}
          />
        </label>
        <label>
          Dosage Form
          <input
            className={inputClass}
            name="dosageForm"
            required
            minLength={2}
            maxLength={80}
            placeholder="e.g. Capsule"
            value={dosageForm}
            onChange={(e) => setDosageForm(e.target.value)}
          />
        </label>
        <label>
          Category
          <select className={inputClass} value={category} onChange={(event) => setCategory(event.target.value)}>
            <option>Fever &amp; Pain Relief</option>
            <option>Cold &amp; Cough</option>
            <option>Digestive Care</option>
            <option>First Aid</option>
            <option>Vitamins &amp; Supplements</option>
            <option>Personal Care</option>
            <option>Cardiac Care</option>
            <option>Other Medicines</option>
          </select>
        </label>
        <label>
          Generic name / active ingredient
          <input className={inputClass} maxLength={160} placeholder="e.g. Amoxicillin Trihydrate" value={genericName} onChange={(event) => setGenericName(event.target.value)} />
        </label>
        <label>
          Pack size
          <input className={inputClass} maxLength={100} placeholder="e.g. Strip of 10" value={packSize} onChange={(event) => setPackSize(event.target.value)} />
        </label>
        <label className="onboarding-checkbox">
          <input type="checkbox" checked={requiresPrescription} onChange={(event) => setRequiresPrescription(event.target.checked)} />
          <span>Prescription required</span>
        </label>
        <div className="actions">
          <button type="submit" className="primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
          <button type="button" onClick={() => navigate('Medicines')}>
            Cancel
          </button>
        </div>
      </form>
    </section>
  );
}

function MedicineCatalog({ request, navigate }: { request: Request; navigate: (page: string) => void }) {
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [query, setQuery] = useState('');
  const [editor, setEditor] = useState<Medicine | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'deleted'>('active');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function load() {
    setError('');
    try {
      const suffix = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : '';
      setMedicines(await request<Medicine[]>(`/admin/medicines${suffix}`));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load medicine catalog');
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor) return;
    const values = new FormData(event.currentTarget);
    const payload = {
      name: values.get('name'),
      strength: values.get('strength'),
      dosageForm: values.get('dosageForm'),
      category: values.get('category'),
      genericName: String(values.get('genericName') ?? '').trim() || undefined,
      packSize: String(values.get('packSize') ?? '').trim() || undefined,
      requiresPrescription: values.get('requiresPrescription') === 'on',
    };
    setSaving(true);
    setError('');
    try {
      await request(`/admin/medicines/${editor.id}`, { method: 'PATCH', body: JSON.stringify(payload) });
      setEditor(null);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save medicine');
    } finally {
      setSaving(false);
    }
  }

  async function softDelete(medicine: Medicine) {
    if (!(await confirmAction(`Are you sure you want to remove "${medicine.name}"? This will soft delete and deactivate it.`))) return;
    setError('');
    try {
      await request(`/admin/medicines/${medicine.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ active: false }),
      });
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not soft delete medicine');
    }
  }

  async function toggleActive(medicine: Medicine) {
    setError('');
    try {
      await request(`/admin/medicines/${medicine.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ active: !medicine.active }),
      });
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update medicine');
    }
  }

  const filteredMedicines = medicines.filter((m) => {
    if (statusFilter === 'active') return m.active;
    if (statusFilter === 'deleted') return !m.active;
    return true;
  });

  return <section className="panel admin-panel">
    <div className="admin-toolbar">
      <input className={inputClass} aria-label="Search medicines" placeholder="Search name, strength, or form" value={query} onChange={(event) => setQuery(event.target.value)} />
      <div className="orders-filter-tabs" style={{ display: 'inline-flex', gap: 6, margin: '0 8px' }}>
        <button type="button" className={statusFilter === 'active' ? 'active' : ''} onClick={() => setStatusFilter('active')}>Active ({medicines.filter((m) => m.active).length})</button>
        <button type="button" className={statusFilter === 'deleted' ? 'active' : ''} onClick={() => setStatusFilter('deleted')}>Deleted / Inactive ({medicines.filter((m) => !m.active).length})</button>
        <button type="button" className={statusFilter === 'all' ? 'active' : ''} onClick={() => setStatusFilter('all')}>All ({medicines.length})</button>
      </div>
      <button className="primary" onClick={() => navigate('Add medicine')}>Add medicine</button>
    </div>
    {error && <p className="error">{error}</p>}
    {editor && <form className="admin-editor" onSubmit={save}>
      <h3>Edit medicine</h3>
      <label>Medicine Name<input className={inputClass} name="name" required minLength={2} maxLength={160} defaultValue={editor.name} /></label>
      <label>Strength<input className={inputClass} name="strength" required maxLength={60} defaultValue={editor.strength} /></label>
      <label>Dosage form<input className={inputClass} name="dosageForm" required minLength={2} maxLength={80} defaultValue={editor.dosageForm} /></label>
      <label>Category<select className={inputClass} name="category" defaultValue={editor.category || 'Other Medicines'}>{editor.category && !['Fever & Pain Relief', 'Cold & Cough', 'Digestive Care', 'First Aid', 'Vitamins & Supplements', 'Personal Care', 'Cardiac Care', 'Other Medicines'].includes(editor.category) && <option>{editor.category}</option>}<option>Fever &amp; Pain Relief</option><option>Cold &amp; Cough</option><option>Digestive Care</option><option>First Aid</option><option>Vitamins &amp; Supplements</option><option>Personal Care</option><option>Cardiac Care</option><option>Other Medicines</option></select></label>
      <label>Generic name / active ingredient<input className={inputClass} name="genericName" maxLength={160} defaultValue={editor.genericName || ''} /></label>
      <label>Pack size<input className={inputClass} name="packSize" maxLength={100} defaultValue={editor.packSize || ''} /></label>
      <label className="onboarding-checkbox"><input type="checkbox" name="requiresPrescription" defaultChecked={editor.requiresPrescription || false} /><span>Prescription required</span></label>
      <div className="actions"><button className="primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button><button type="button" onClick={() => setEditor(null)}>Cancel</button></div>
    </form>}
    <div className="table-wrap"><table className="admin-responsive-table medicine-catalog-table"><thead><tr><th>Medicine</th><th>Strength</th><th>Dosage form</th><th>Status</th><th>Actions</th></tr></thead><tbody>
      {filteredMedicines.map((medicine) => <tr key={medicine.id}><td>{medicine.name}</td><td>{medicine.strength}</td><td>{medicine.dosageForm}</td><td><span className={`status ${medicine.active ? 'active' : 'cancelled'}`}>{medicine.active ? 'Active' : 'Soft Deleted'}</span></td><td><div className="actions"><button onClick={() => setEditor(medicine)}>Edit</button>{medicine.active ? <button onClick={() => void softDelete(medicine)}>Soft Delete</button> : <button onClick={() => void toggleActive(medicine)}>Restore</button>}</div></td></tr>)}
    </tbody></table>{filteredMedicines.length === 0 && <p className="muted empty">No {statusFilter === 'deleted' ? 'soft-deleted' : statusFilter === 'active' ? 'active' : ''} medicines found.</p>}</div>
  </section>;
}

function CustomerDirectory({ request, openOrder }: { request: Request; openOrder: (id: string) => void }) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Customer | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    setBusy(true);
    setError('');
    try {
      const suffix = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : '';
      setCustomers(await request<Customer[]>(`/admin/customers${suffix}`));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load customers');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  async function showCustomer(id: string) {
    setError('');
    try {
      const result = await request<{ customer: Customer }>(`/admin/customers/${id}`);
      setSelected(result.customer);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load customer details');
    }
  }

  return <section className="panel admin-panel">
    {selected ? <>
      <div className="customer-detail-toolbar">
        <button className="customer-back-button" onClick={() => setSelected(null)}>← <span>All customers</span></button>
      </div>
      <div className="customer-profile-card">
        <div className="customer-profile-avatar" aria-hidden="true">
          {(selected.name || 'Customer').trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('')}
        </div>
        <div className="customer-profile-main">
          <span className="customer-profile-eyebrow">CUSTOMER PROFILE</span>
          <h2>{selected.name || 'Customer'}</h2>
          <div className="customer-contact-list">
            <span><i aria-hidden="true"><InlineIcon name="phone" size={15} /></i>{selected.phone || 'No phone number'}</span>
            <span><i aria-hidden="true"><InlineIcon name="mail" size={15} /></i>{selected.users?.map((user) => user.email).join(', ') || 'No email account'}</span>
          </div>
        </div>
        <div className="customer-order-count">
          <strong>{selected._count?.orders ?? selected.orders?.length ?? 0}</strong>
          <span>Total orders</span>
        </div>
      </div>

      <section className="customer-order-section">
        <header className="customer-order-heading">
          <div><h3>Recent orders</h3><p>Order history for this customer</p></div>
          {!!selected.orders?.length && <span>{selected.orders.length} {selected.orders.length === 1 ? 'order' : 'orders'}</span>}
        </header>
        {(selected.orders || []).map((order) => <article className="customer-order-row" key={order.id}>
          <div className="customer-order-icon" aria-hidden="true">↗</div>
          <div className="customer-order-main">
            <strong>{order.publicId}</strong>
            <span>{new Date(order.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</span>
          </div>
          <span className="customer-order-status">{formatOrderStatus(order.status)}</span>
          <button className="customer-order-open" onClick={() => openOrder(order.id)}>View order <span aria-hidden="true">→</span></button>
        </article>)}
        {!selected.orders?.length && <div className="customer-empty-orders">
          <span className="customer-empty-icon" aria-hidden="true">▤</span>
          <strong>No orders yet</strong>
          <p>When this customer places an order, it will appear here.</p>
        </div>}
      </section>
    </> : <>
      <div className="admin-toolbar"><input className={inputClass} aria-label="Search customers" placeholder="Search name, phone, ID, or email" value={query} onChange={(event) => setQuery(event.target.value)} /></div>
      {error && <p className="error">{error}</p>}
      <div className="table-wrap"><table className="admin-responsive-table customer-directory-table"><thead><tr><th>Customer</th><th>Phone</th><th>Email</th><th>Orders</th><th>Actions</th></tr></thead><tbody>
        {customers.map((customer) => <tr key={customer.id}><td>{customer.name || 'Customer'}</td><td>{customer.phone}</td><td>{customer.users?.map((user) => user.email).join(', ') || '—'}</td><td>{customer._count?.orders ?? customer.orders?.length ?? 0}</td><td><button onClick={() => void showCustomer(customer.id)}>View</button></td></tr>)}
      </tbody></table>{busy && <p className="muted">Loading…</p>}{!busy && customers.length === 0 && <p className="muted empty">No customers found.</p>}</div>
    </>}
  </section>;
}

function DeliveryPartnerPerformance({ request, navigate }: { request: Request; navigate: (page: string) => void }) {
  const [data, setData] = useState<DeliveryPerformanceData | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const partnerId = new URLSearchParams(window.location.search).get('partnerId') || '';

  async function load() {
    setBusy(true);
    setError('');
    try {
      setData(await request<DeliveryPerformanceData>('/admin/delivery-performance'));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load partner performance');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { void load(); }, []);

  const partner = data?.partners.find((item) => item.id === partnerId);

  const metrics = partner ? [
    { label: 'Offers', value: partner.offers },
    { label: 'Accepted', value: partner.accepted },
    { label: 'Acceptance rate', value: partner.acceptanceRate === null ? '—' : `${partner.acceptanceRate}%` },
    { label: 'Completed', value: partner.completedOrders },
    { label: 'Failed orders', value: partner.failedOrders },
    { label: 'Failed attempts', value: partner.failedAttempts },
    { label: 'Avg. assignment to delivery', value: partner.averageAssignmentToDeliveryMinutes === null ? '—' : `${partner.averageAssignmentToDeliveryMinutes} min` },
  ] : [];

  return <section className="workspace delivery-partner-performance">
    <button type="button" className="support-query-back" onClick={() => navigate('Delivery partner table')}>← Back to delivery partners</button>
    {error && <p className="error" role="alert">{error}</p>}
    {busy && <p className="muted" role="status">Loading partner performance…</p>}
    {!busy && !error && !partner && <p className="muted empty">This delivery partner could not be found.</p>}
    {partner && <section className="panel admin-panel">
      <header className="delivery-partner-performance-heading">
        <div><p className="eyebrow">DELIVERY PARTNER</p><h2>{partner.name}</h2><p className="muted">Performance from the partner’s latest 200 assignment offers.</p></div>
        <span className={`status${partner.active ? '' : ' inactive'}`}>{partner.active ? partner.available ? 'Available' : 'Unavailable' : 'Inactive'}</span>
      </header>
      <div className="delivery-partner-performance-metrics">
        {metrics.map((metric) => <article key={metric.label}><span>{metric.label}</span><strong>{metric.value}</strong></article>)}
      </div>
      {partner.offers === 0 && <p className="muted delivery-partner-performance-note">No assignment offers are recorded for this partner yet.</p>}
    </section>}
  </section>;
}

function DeliveryAssignments({ request, onWorkflowCountsChange }: { request: Request; onWorkflowCountsChange: () => Promise<void> }) {
  const [orders, setOrders] = useState<DeliveryPerformanceData['unclaimedOrders']>([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const [assigningOrderId, setAssigningOrderId] = useState<string | null>(null);
  const [selectedPartners, setSelectedPartners] = useState<Record<string, string>>({});
  const [cancellationReasons, setCancellationReasons] = useState<Record<string, string>>({});
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(null);

  async function load() {
    setBusy(true);
    setError('');
    try {
      const data = await request<DeliveryPerformanceData>('/admin/delivery-performance');
      setOrders(data.unclaimedOrders);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load delivery assignments');
    } finally {
      setBusy(false);
    }
  }

  async function sendPriorityOffer(order: DeliveryPerformanceData['unclaimedOrders'][number]) {
    const partnerId = selectedPartners[order.id];
    if (!partnerId) return;
    setAssigningOrderId(order.id);
    setError('');
    setSuccess('');
    try {
      const result = await request<{ partnerName: string; pushSent: boolean }>(`/admin/orders/${order.id}/assign-delivery`, {
        method: 'POST',
        body: JSON.stringify({ partnerId }),
      });
      setSuccess(`Priority offer sent to ${result.partnerName} for ${order.publicId}. The partner must accept it.${result.pushSent ? '' : ' Push was unavailable; the in-app alert is recorded.'}`);
      setSelectedPartners((current) => {
        const next = { ...current };
        delete next[order.id];
        return next;
      });
      await load();
      await onWorkflowCountsChange();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not send the priority delivery offer');
    } finally {
      setAssigningOrderId(null);
    }
  }

  async function cancelOrder(order: DeliveryPerformanceData['unclaimedOrders'][number]) {
    const reason = cancellationReasons[order.id]?.trim() || '';
    if (reason.length < 5) {
      setError('Enter a cancellation reason with at least 5 characters.');
      return;
    }
    setCancellingOrderId(order.id);
    setError('');
    setSuccess('');
    try {
      await request(`/admin/orders/${order.id}/cancel`, { method: 'POST', body: JSON.stringify({ reason }) });
      setSuccess(`Order ${order.publicId} cancelled. The customer was notified.`);
      await load();
      await onWorkflowCountsChange();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not cancel order');
    } finally {
      setCancellingOrderId(null);
    }
  }

  useEffect(() => { void load(); }, []);

  return <section className="panel admin-panel">
    <div className="admin-toolbar"><div><h2>Ready orders without an active delivery assignment</h2><p className="muted">Send a priority offer to an active, available partner serving the PIN code. The partner must accept; if unanswered, normal dispatch resumes after 30 seconds.</p></div><span className="muted">{orders.length} waiting</span></div>
    {error && <p className="error">{error}</p>}
    {success && <AdminSuccessToast message={success} onDismiss={() => setSuccess('')} />}
    <div className="table-wrap"><table className="admin-responsive-table delivery-assignment-table"><thead><tr><th>Order</th><th>Status</th><th>Area</th><th>PIN code</th><th>Ready since</th><th>Time ready</th><th>Delivery action</th></tr></thead><tbody>
      {orders.map((order) => {
        const deliveryReadyAt = order.deliveryReadyAt || order.createdAt;
        const ageMinutes = Math.max(0, Math.floor((Date.now() - new Date(deliveryReadyAt).getTime()) / 60_000));
        const age = ageMinutes < 60 ? `${ageMinutes} min` : `${Math.floor(ageMinutes / 60)}h ${ageMinutes % 60}m`;
        const partnerId = selectedPartners[order.id] || '';
        return <tr key={order.id}><td>{order.publicId}</td><td>{formatOrderStatus(order.status)}</td><td>{order.address?.area || '—'}</td><td>{order.address?.postalCode || '—'}</td><td>{new Date(deliveryReadyAt).toLocaleString()}</td><td>{age}</td><td>
          <div className="admin-toolbar">
            <select className={inputClass} aria-label={`Select delivery partner for ${order.publicId}`} value={partnerId} disabled={busy || assigningOrderId !== null || order.eligiblePartners.length === 0} onChange={(event) => setSelectedPartners((current) => ({ ...current, [order.id]: event.target.value }))}>
              <option value="">{order.eligiblePartners.length ? 'Select partner' : 'No eligible partner'}</option>
              {order.eligiblePartners.map((partner) => <option key={partner.id} value={partner.id}>{partner.name}</option>)}
            </select>
            <input className={inputClass} aria-label={`Cancellation reason for ${order.publicId}`} minLength={5} maxLength={500} placeholder="Reason to cancel" value={cancellationReasons[order.id] || ''} onChange={(event) => setCancellationReasons((current) => ({ ...current, [order.id]: event.target.value }))} />
            <button type="button" className="primary" disabled={!partnerId || busy || assigningOrderId !== null} onClick={() => void sendPriorityOffer(order)}>
              {assigningOrderId === order.id ? 'Sending…' : 'Send offer'}
            </button>
            <button type="button" className="quiet" disabled={busy || assigningOrderId !== null || cancellingOrderId !== null || (cancellationReasons[order.id] || '').trim().length < 5} onClick={() => void cancelOrder(order)}>
              {cancellingOrderId === order.id ? 'Cancelling...' : 'Cancel order'}
            </button>
          </div>
        </td></tr>;
      })}
    </tbody></table>{busy && orders.length === 0 ? <p className="muted empty">Loading delivery assignments…</p> : !busy && orders.length === 0 && <p className="muted empty">No ready orders are waiting for a delivery assignment.</p>}</div>
  </section>;
}

function PrescriptionManagement({
  request,
  openOrder,
  navigate,
  onWorkflowCountsChange,
  view,
  initialTab = 'ALL',
}: {
  request: Request;
  openOrder: (id: string) => void;
  navigate: (page: string) => void;
  onWorkflowCountsChange: () => Promise<void>;
  view: 'requests' | 'quotations';
  initialTab?: 'ALL' | 'SEARCHING' | 'UNASSIGNED' | 'ASSIGNED' | 'SENT' | 'QUOTATION' | 'DELIVERY';
}) {
  const [requests, setRequests] = useState<any[]>([]);
  const [pharmacies, setPharmacies] = useState<any[]>([]);
  const [serviceAreas, setServiceAreas] = useState<ServiceAreaRecord[]>([]);
  const [tab, setTab] = useState<'ALL' | 'SEARCHING' | 'UNASSIGNED' | 'ASSIGNED' | 'SENT' | 'QUOTATION' | 'DELIVERY'>(initialTab);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selectedPharmacyIds, setSelectedPharmacyIds] = useState<Record<string, string>>({});
  const [pricingInputs, setPricingInputs] = useState<Record<string, { margin: string; delivery: string }>>({});

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  async function loadData() {
    setLoading(true);
    setError('');
    try {
      const [orderRes, pharmRes, areaRows] = await Promise.all([
        request<{ data: any[]; total: number }>('/orders?limit=100').catch(() => ({ data: [], total: 0 })),
        request<any[]>('/admin/pharmacies').catch(() => request<any[]>('/pharmacies')).catch(() => []),
        request<ServiceAreaRecord[]>('/admin/service-areas'),
      ]);
      const list = Array.isArray(orderRes)
        ? orderRes
        : (Array.isArray(orderRes?.data) ? orderRes.data : []);
      setRequests(list);
      setPharmacies(Array.isArray(pharmRes) ? pharmRes : []);
      setServiceAreas(areaRows);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load prescription requests');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadData(); }, []);

  async function downloadPrescription(orderId: string, fileId: string, filename: string) {
    try {
      const token = localStorage.getItem('medigo-admin-token') || sessionStorage.getItem('medigo-admin-token') || localStorage.getItem('medigo-token') || sessionStorage.getItem('medigo-token');
      const response = await fetch(`${apiUrl}/orders/${orderId}/prescriptions/${fileId}`, {
        headers: token ? { authorization: `Bearer ${token}` } : {},
      });
      if (!response.ok) throw new Error('Prescription download was denied');
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.click();
      URL.revokeObjectURL(url);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not download prescription');
    }
  }

  const isReqUnassigned = (r: any) => {
    if (r.pharmacyRouting) return false;
    if (['PRESCRIPTION_SUBMITTED', 'ADMIN_REVIEW', 'NEW'].includes(r.status)) return true;
    if (r.status === 'NEEDS_DETAILS' && !r.assignedPharmacyId && (!r.pharmacyAssignments || r.pharmacyAssignments.length === 0)) return true;
    return false;
  };

  const isReqAssigned = (r: any) => {
    if (isSearching(r)) return false;
    if (['PHARMACY_ASSIGNED', 'AWAITING_PHARMACY_QUOTATION', 'ASSIGNED', 'REVIEWING'].includes(r.status)) return true;
    if (r.status === 'NEEDS_DETAILS' && (r.assignedPharmacyId || (r.pharmacyAssignments && r.pharmacyAssignments.length > 0))) return true;
    return false;
  };

  const quotationStatuses = ['QUOTATION_RECEIVED', 'ESTIMATED'];
  const sentStatuses = ['ADMIN_APPROVED_QUOTATION', 'AWAITING_CUSTOMER_APPROVAL'];
  const deliveryStatuses = ['CUSTOMER_APPROVED', 'APPROVED', 'PAYMENT_PENDING', 'PAYMENT_FAILED', 'PAYMENT_SUCCESSFUL', 'PREPARING', 'READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'READY', 'DELIVERY_ACCEPTED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'IN_DELIVERY', 'DELIVERED', 'FAILED_DELIVERY'];

  const requestList = Array.isArray(requests) ? requests : [];
  const tabs = view === 'requests'
    ? [
      { id: 'ALL' as const, label: 'All requests', count: requestList.length },
      { id: 'SEARCHING' as const, label: 'Finding a pharmacy', count: requestList.filter(isSearching).length },
      { id: 'ASSIGNED' as const, label: 'Pharmacy review', count: requestList.filter(isReqAssigned).length },
      { id: 'UNASSIGNED' as const, label: 'Manual assignment', count: requestList.filter(isReqUnassigned).length },
    ]
    : [
      { id: 'SENT' as const, label: 'Awaiting customer', count: requestList.filter(r => sentStatuses.includes(r.status)).length },
      { id: 'QUOTATION' as const, label: 'Legacy pricing', count: requestList.filter(r => quotationStatuses.includes(r.status)).length },
      { id: 'DELIVERY' as const, label: 'Approved & In Fulfillment', count: requestList.filter(r => deliveryStatuses.includes(r.status)).length },
    ];
  const filtered = requestList.filter((r) => {
    if (tab === 'SEARCHING') return isSearching(r);
    if (tab === 'UNASSIGNED') return isReqUnassigned(r);
    if (tab === 'ASSIGNED') return isReqAssigned(r);
    if (tab === 'SENT') return sentStatuses.includes(r.status);
    if (tab === 'QUOTATION') return quotationStatuses.includes(r.status);
    if (tab === 'DELIVERY') return deliveryStatuses.includes(r.status);
    return true;
  });

  async function assignPharmacy(orderId: string) {
    const pharmacyId = selectedPharmacyIds[orderId];
    if (!pharmacyId) {
      setError('Please select a registered partner pharmacy first.');
      return;
    }
    const order = requests.find((item) => item.id === orderId);
    const isEligible = serviceAreas.some((area) => area.active
      && area.postalCode === order?.address?.postalCode
      && area.pharmacies.some(({ pharmacy }) => pharmacy.id === pharmacyId));
    if (!isEligible) {
      setError("Select a pharmacy assigned to this order's service-area PIN.");
      return;
    }
    setError('');
    try {
      await request(`/orders/${orderId}/assign-pharmacy`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ pharmacyId }),
      });
      setNotice('Pharmacy assigned successfully.');
      await loadData();
      await onWorkflowCountsChange();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Failed to assign pharmacy');
    }
  }

  async function approvePricing(order: any) {
    const estimate = order.estimates?.[0];
    const pharmacySubtotal = pharmacyRetailSubtotal(order, estimate);
    const partnerSettlement = Number(order.partnerPrice ?? estimate?.partnerTotal ?? pharmacySubtotal);
    const inputs = pricingInputs[order.id] || {
      margin: order.platformMargin != null
        ? String(order.platformMargin)
        : Math.max(0, pharmacySubtotal - partnerSettlement).toFixed(2),
      delivery: String(order.deliveryCharge ?? 40),
    };
    const margin = Number(inputs.margin) || 0;
    const delivery = Number(inputs.delivery) || 0;
    const customerTotal = partnerSettlement + margin + delivery;

    setError('');
    try {
      await request(`/orders/${order.id}/admin-pricing`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          platformMargin: margin,
          deliveryCharge: delivery,
          customerMedicinePrice: partnerSettlement + margin,
          finalCustomerPayable: customerTotal,
          customerTotal,
        }),
      });
      setNotice('Quotation approved and sent to customer.');
      await loadData();
      await onWorkflowCountsChange();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Failed to approve quotation pricing');
    }
  }

  return <section className="workspace admin-prescription-workspace">
    {error && <p className="error" role="alert">{error}</p>}
    {notice && <AdminSuccessToast message={notice} onDismiss={() => setNotice('')} />}

    <div className="admin-prescription-tabs" role="group" aria-label={view === 'quotations' ? 'Quotation workflow filters' : 'Prescription request filters'}>
      {tabs.map(t => <button
        key={t.id}
        type="button"
        className={`category-tab-btn ${tab === t.id ? 'active' : ''}`}
        aria-pressed={tab === t.id}
        onClick={() => {
          setTab(t.id);
          if (view === 'quotations') {
            const params = new URLSearchParams(window.location.search);
            if (t.id === 'DELIVERY' || t.id === 'QUOTATION') params.set('tab', t.id);
            else params.delete('tab');
            const query = params.toString();
            window.history.replaceState(window.history.state, '', `${window.location.pathname}${query ? `?${query}` : ''}`);
          }
        }}
      >
        <span>{t.label}</span><strong>{t.count}</strong>
      </button>)}
    </div>

    {loading && <p className="muted">Loading requests…</p>}
    {!loading && !filtered.length && <p className="muted empty admin-prescription-empty">
      {tab === 'SEARCHING' ? 'No requests are waiting for a pharmacy.' : tab === 'UNASSIGNED' ? 'No requests need manual assignment.' : tab === 'ASSIGNED' ? 'No requests are currently assigned to a pharmacy.' : tab === 'SENT' ? 'No quotes are waiting for a customer decision.' : tab === 'QUOTATION' ? 'No pharmacy quotations are waiting for review.' : tab === 'DELIVERY' ? 'No approved orders are in fulfillment.' : 'No prescription requests found.'}
    </p>}

    <div className="admin-prescription-list">
      {filtered.map((req) => {
        const isUnassigned = isReqUnassigned(req);
        const isQuotation = quotationStatuses.includes(req.status);
        const estimate = req.estimates?.[0];
        const eligiblePharmacies = pharmacies.filter((pharmacy) => pharmacy.active !== false
          && serviceAreas.some((area) => area.active
            && area.postalCode === req.address?.postalCode
            && area.pharmacies.some(({ pharmacy: assignedPharmacy }) => assignedPharmacy.id === pharmacy.id)));
        const assignedPharmacyName = req.pharmacyAssignments?.[0]?.pharmacy?.name || (req.assignedPharmacyId ? pharmacies.find(p => p.id === req.assignedPharmacyId)?.name : null) || 'Assigned Pharmacy';
        const pharmacySubtotal = pharmacyRetailSubtotal(req, estimate);
        const partnerSettlement = Number(req.partnerPrice ?? estimate?.partnerTotal ?? pharmacySubtotal);
        const partnerDiscount = Math.max(0, pharmacySubtotal - partnerSettlement);
        const discountPercent = Number(req.partnerDiscountPercent ?? 0);
        const pricing = pricingInputs[req.id] || {
          margin: Number(req.platformMargin ?? partnerDiscount).toFixed(2),
          delivery: String(req.deliveryCharge ?? 40),
        };
        const customerTotalVal = partnerSettlement + (Number(pricing.margin) || 0) + (Number(pricing.delivery) || 0);
        const customerTotal = Number(req.finalTotal ?? (Number(req.customerMedicinePrice ?? (partnerSettlement + Number(req.platformMargin ?? 0))) + Number(req.deliveryCharge ?? 0)));
        const deliveryPartnerName = req.deliveryAssignments?.[0]?.partner?.name;

        return <div key={req.id} className="admin-prescription-request">
          <div className="admin-prescription-request-header">
            <div className="admin-prescription-request-identity">
              <div className="admin-prescription-request-title">
                <strong>{req.publicId || req.id}</strong>
                <span className={`status-badge status-${req.status}`}>{routeStatus(req) || formatOrderStatus(req.status)}</span>
              </div>
              <div className="admin-prescription-request-meta">
                <span><small>Customer</small><strong>{req.customer?.name || req.customer?.phone || 'Customer'}</strong></span>
                {isQuotation && <span><small>Pharmacy</small><strong>{assignedPharmacyName}</strong></span>}
                {!isQuotation && <span><small>Phone</small><strong>{req.customer?.phone || '—'}</strong></span>}
                <span><small>Submitted</small><strong>{new Date(req.createdAt).toLocaleString()}</strong></span>
              </div>
            </div>
            <button type="button" className="admin-prescription-details quiet" onClick={() => openOrder(req.id)}>
              View details <span aria-hidden="true">→</span>
            </button>
          </div>

          {tab === 'SENT' && <div className="admin-fulfillment-summary">
            <div><span>Pharmacy</span><strong>{assignedPharmacyName}</strong></div>
            <div><span>Medicines</span><strong>{formatINR(req.customerMedicinePrice ?? pharmacySubtotal)}</strong></div>
            {estimate?.status === 'SENT_TO_CUSTOMER' && <div><span>Platform fee</span><strong>{formatINR(req.platformMargin)}</strong></div>}
            <div><span>Delivery fee</span><strong>{formatINR(req.deliveryCharge)}</strong></div>
            <div className="admin-fulfillment-total"><span>Customer total</span><strong>{formatINR(customerTotal)}</strong></div>
            <div><span>Pharmacy share after delivery</span><strong>{formatINR(partnerSettlement)}</strong></div>
          </div>}

          {tab === 'DELIVERY' && <div className="admin-fulfillment-summary">
            <div className="admin-fulfillment-total">
              <span>Customer total</span>
              <strong>{formatINR(customerTotal)}</strong>
            </div>
            <div><span>Delivery partner</span><strong>{deliveryPartnerName || (['AWAITING_CUSTOMER_APPROVAL', 'ADMIN_APPROVED_QUOTATION', 'CUSTOMER_APPROVED', 'PAYMENT_PENDING', 'PAYMENT_FAILED'].includes(req.status) ? 'Pending customer payment' : 'Not assigned')}</strong></div>
          </div>}

          <PrescriptionRoute order={req} />
          {req.pharmacyRouting && req.specialInstructions && <p>{req.specialInstructions}</p>}
          {!req.pharmacyRouting && !isQuotation && req.preferredPharmacy && <div className="admin-prescription-preference">
            <InlineIcon name="star" size={15} /> <strong>Preferred Medical Shop:</strong> {req.preferredPharmacy}
            {req.specialInstructions && <span>· <em>{req.specialInstructions}</em></span>}
          </div>}

          {!isQuotation && <div className="admin-prescription-address">
            <span className="admin-prescription-address-label">Delivery address</span>
            <strong>{[req.address?.line1, req.address?.area, req.address?.city].filter(Boolean).join(', ') || 'Address not specified'}</strong>
            {req.address?.postalCode && <span className="admin-prescription-pin">PIN {req.address.postalCode}</span>}
          </div>}

          {!isQuotation && req.files && req.files.length > 0 && <div className="admin-prescription-files">
            <span>Prescription</span>
            {req.files.map((f: any) => <button key={f.id} type="button" className="admin-prescription-file" onClick={() => void downloadPrescription(req.id, f.id, f.originalName || 'Prescription.pdf')}>
              <span className="admin-prescription-file-icon"><InlineIcon name="file" size={15} /></span>
              <span className="admin-prescription-file-name">{f.originalName || 'Prescription document'}</span>
              <span className="admin-prescription-file-action">Download</span>
            </button>)}
          </div>}

          {/* ACTION 1: ASSIGN PHARMACY PARTNER */}
          {isUnassigned && <div className="admin-prescription-assignment">
            <div className="admin-prescription-assignment-copy">
              <span className="admin-prescription-assignment-step">Next step</span>
              <strong>Assign a pharmacy</strong>
              <small>{eligiblePharmacies.length
                ? `${eligiblePharmacies.length} eligible ${eligiblePharmacies.length === 1 ? 'pharmacy' : 'pharmacies'} for PIN ${req.address?.postalCode || '—'}`
                : `No active pharmacies assigned to PIN ${req.address?.postalCode || '—'}`}</small>
            </div>
            <select
              className="admin-input"
              aria-label={`Assign pharmacy for order ${req.publicId || req.id}`}
              value={eligiblePharmacies.some((pharmacy) => pharmacy.id === selectedPharmacyIds[req.id]) ? selectedPharmacyIds[req.id] : ''}
              onChange={(e) => setSelectedPharmacyIds(prev => ({ ...prev, [req.id]: e.target.value }))}
            >
              <option value="">Choose a pharmacy</option>
              {eligiblePharmacies.map(p => <option key={p.id} value={p.id}>
                {p.name} ({p.area || 'Partner'})
              </option>)}
            </select>
            <button type="button" className="primary admin-prescription-assign-button" disabled={!eligiblePharmacies.some((pharmacy) => pharmacy.id === selectedPharmacyIds[req.id])} onClick={() => void assignPharmacy(req.id)}>
              Assign pharmacy <span aria-hidden="true">→</span>
            </button>
          </div>}

          {/* ACTION 2: PHARMACY QUOTATION REVIEW & FINAL PRICE MANAGEMENT */}
          {isQuotation && <div className="admin-ops-quotation" style={{ borderRadius: 10, padding: 18, marginTop: 12 }}>
            <div className="admin-ops-quotation-heading" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div className="admin-ops-quotation-title">
                <h4 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>Pharmacy quotation</h4>
                <span>Received from {assignedPharmacyName}</span>
              </div>
              <span className="admin-ops-quotation-tag" style={{ fontSize: 12, padding: '3px 8px', borderRadius: 6, fontWeight: 700 }}>
                Pharmacy Quotation
              </span>
            </div>

            {/* Itemized Medicine Breakdown from Pharmacy */}
            <div className="admin-ops-quotation-items" style={{ borderRadius: 8, padding: 14, marginBottom: 14 }}>
              <table className="admin-ops-quotation-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ textAlign: 'left' }}>
                    <th style={{ padding: '8px 10px' }}>Medicine Name</th>
                    <th style={{ padding: '8px 10px', textAlign: 'center' }}>Quantity</th>
                    <th style={{ padding: '8px 10px', textAlign: 'right' }}>Unit Price</th>
                    <th style={{ padding: '8px 10px', textAlign: 'right' }}>Total Price</th>
                  </tr>
                </thead>
                <tbody>
                  {((estimate?.items && estimate.items.length > 0 ? estimate.items : req.items) || []).map((it: any, idx: number) => {
                    const q = Number(it.quantity) || 1;
                    const u = Number(it.unitPrice) || Number(it.retailPrice) || 0;
                    const line = Number(it.lineTotal) || (q * u);
                    return (
                      <tr key={it.id || idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '8px 10px', fontWeight: 600 }}>{it.description}</td>
                        <td style={{ padding: '8px 10px', textAlign: 'center' }}>{q}</td>
                        <td style={{ padding: '8px 10px', textAlign: 'right' }}>₹{u.toFixed(2)}</td>
                        <td style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 700 }}>₹{line.toFixed(2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="admin-ops-quotation-mobile-list">
                {((estimate?.items && estimate.items.length > 0 ? estimate.items : req.items) || []).map((item: any, index: number) => {
                  const quantity = Number(item.quantity) || 1;
                  const unitPrice = Number(item.unitPrice) || Number(item.retailPrice) || 0;
                  const lineTotal = Number(item.lineTotal) || quantity * unitPrice;
                  return <article className="admin-ops-quotation-mobile-item" key={item.id || index}>
                    <div className="admin-ops-quotation-mobile-title">
                      <strong>{item.description}</strong><span>Qty {quantity}</span>
                    </div>
                    <div className="admin-ops-quotation-mobile-prices">
                      <span>Unit price<strong>₹{unitPrice.toFixed(2)}</strong></span>
                      <span>Retail total<strong>₹{lineTotal.toFixed(2)}</strong></span>
                    </div>
                  </article>;
                })}
              </div>

              <div className="admin-ops-quotation-summary" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, paddingTop: 10, borderTop: '1px solid #e2e8f0', flexWrap: 'wrap', gap: 8 }}>
                <div className="admin-ops-quotation-notes" style={{ fontSize: 12.5 }}>
                  <strong>Pharmacy Notes:</strong> {estimate?.note || req.customerNotes || req.specialInstructions || 'Stock availability confirmed.'}
                </div>
                <div className="admin-ops-quotation-total" style={{ fontSize: 14, fontWeight: 700 }}>
                  Pharmacy price: <span className="admin-ops-quotation-price" style={{ fontSize: 16 }}>₹{pharmacySubtotal.toFixed(2)}</span>
                  <span className="admin-ops-quotation-subtext" style={{ display: 'block', marginTop: 4, fontSize: 12 }}>
                    ZIVIPLUS discount ({discountPercent.toFixed(2)}%): −₹{partnerDiscount.toFixed(2)} · Pharmacy settlement: ₹{partnerSettlement.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            {/* Editable Final Pricing Section */}
            <div className="admin-ops-final-pricing" style={{ borderRadius: 8, padding: 16, display: 'flex', gap: 16, alignItems: 'flex-end', flexWrap: 'wrap' }}>
              <div>
                <span className="muted" style={{ fontSize: 12, display: 'block', marginBottom: 2 }}>Pharmacy Subtotal (after discount)</span>
                <strong className="admin-ops-final-price-value" style={{ fontSize: 17 }}>₹{partnerSettlement.toFixed(2)}</strong>
              </div>
              <label style={{ fontSize: 12.5, fontWeight: 600 }}>
                Platform margin (₹):
                <input
                  className="admin-input"
                  style={{ width: 110, display: 'block', marginTop: 4 }}
                  type="number"
                  min="0"
                  step="0.01"
                  value={pricing.margin}
                  placeholder="0"
                  onChange={(e) => {
                    const margin = e.target.value;
                    if (/^\d*(?:\.\d{0,2})?$/.test(margin)) {
                      setPricingInputs(prev => ({ ...prev, [req.id]: { ...pricing, margin } }));
                    }
                  }}
                />
              </label>
              <label style={{ fontSize: 12.5, fontWeight: 600 }}>
                Delivery Charge (₹):
                <input
                  className="admin-input"
                  style={{ width: 110, display: 'block', marginTop: 4 }}
                  type="number"
                  min="0"
                  step="1"
                  value={pricing.delivery}
                  placeholder="0"
                  onChange={(e) => setPricingInputs(prev => ({ ...prev, [req.id]: { ...pricing, delivery: e.target.value } }))}
                />
              </label>
              <div className="admin-ops-customer-total" style={{ padding: '8px 16px', borderRadius: 8 }}>
                <span style={{ fontSize: 11, fontWeight: 600 }}>Customer total (delivery included):</span>
                <strong style={{ display: 'block', fontSize: 19 }}>₹{customerTotalVal.toFixed(2)}</strong>
              </div>
              <button type="button" className="admin-ops-approve-quotation primary" style={{ padding: '9px 22px', fontWeight: 700, borderRadius: 8 }} onClick={() => void approvePricing(req)}>
                Save and Approve Final Quotation
              </button>
            </div>
          </div>}
        </div>;
      })}
    </div>
  </section>;
}

function FinancialManagement({ request, openOrder, view }: {
  request: Request;
  openOrder: (id: string) => void;
  view: string;
}) {
  return <section className="workspace financial-workspace">
    {view === 'Transactions' ? <TransactionManagement request={request} openOrder={openOrder} />
      : view === 'Delivery Settlements' ? <DeliverySettlementManagement request={request} />
        : view === 'Refunds' ? <RefundCancellationManagement request={request} />
          : <PharmacySettlementManagement request={request} openOrder={openOrder} />}
  </section>;
}

function PharmacySettlementManagement({ request, openOrder }: { request: Request; openOrder: (id: string) => void }) {
  const [directoryData, setDirectoryData] = useState<{ summary: any; pharmacies: any[] } | null>(null);
  const [dirSearch, setDirSearch] = useState('');
  const [dirStatus, setDirStatus] = useState('ALL');
  const [dirLoading, setDirLoading] = useState(true);

  const [selectedPharmacyId, setSelectedPharmacyId] = useState<string | null>(null);
  const [pharmacyDetail, setPharmacyDetail] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'orders' | 'history' | 'bills'>('orders');
  const [detailFilters, setDetailFilters] = useState({
    status: 'ALL',
    method: 'ALL',
    from: '',
    to: '',
    search: '',
  });

  const [orderSettlementModal, setOrderSettlementModal] = useState<{
    id: string;
    publicId: string;
    customerName: string;
    amount: number;
  } | null>(null);
  const [orderSettlementForm, setOrderSettlementForm] = useState<{
    method: PharmacySettlementMethod;
    reference: string;
    notes: string;
  }>({ method: 'BANK_TRANSFER', reference: '', notes: '' });
  const [settlingOrderId, setSettlingOrderId] = useState('');
  const [billModal, setBillModal] = useState<any>(null);
  const [settlingBillId, setSettlingBillId] = useState('');
  const [showSettlementModal, setShowSettlementModal] = useState(false);
  const [payoutSubmitting, setPayoutSubmitting] = useState(false);
  const [payoutForm, setPayoutForm] = useState<{
    amountPaid: string;
    method: PharmacySettlementMethod;
    reference: string;
    notes: string;
    balanceReminderAt: string;
    balanceReminderNote: string;
  }>({
    amountPaid: '',
    method: 'BANK_TRANSFER',
    reference: '',
    notes: '',
    balanceReminderAt: '',
    balanceReminderNote: '',
  });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const orderSettlementModalRef = useRef<HTMLElement>(null);
  const billModalRef = useRef<HTMLElement>(null);
  const settlementModalRef = useRef<HTMLElement>(null);
  useModalAccessibility(Boolean(orderSettlementModal), () => setOrderSettlementModal(null), orderSettlementModalRef, Boolean(settlingOrderId));
  useModalAccessibility(Boolean(billModal), () => setBillModal(null), billModalRef, Boolean(settlingBillId));
  useModalAccessibility(showSettlementModal, () => setShowSettlementModal(false), settlementModalRef, payoutSubmitting);

  const settlementToast = notice && <AdminSuccessToast title="Settlement recorded" message={notice} onDismiss={() => setNotice('')} />;

  async function loadDirectory(searchVal = dirSearch, statusVal = dirStatus) {
    setDirLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (searchVal.trim()) params.set('search', searchVal.trim());
      if (statusVal !== 'ALL') params.set('status', statusVal);
      const query = params.toString();
      const res = await request<{ summary: any; pharmacies: any[] }>(
        `/admin/financials/pharmacies${query ? `?${query}` : ''}`
      );
      setDirectoryData(res);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load pharmacy financials');
    } finally {
      setDirLoading(false);
    }
  }

  async function loadPharmacyDetail(pharmacyId: string, filters = detailFilters) {
    setDetailLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (filters.status !== 'ALL') params.set('status', filters.status);
      if (filters.method !== 'ALL') params.set('method', filters.method);
      if (filters.from) params.set('from', filters.from);
      if (filters.to) params.set('to', filters.to);
      if (filters.search.trim()) params.set('search', filters.search.trim());
      const query = params.toString();
      const res = await request<any>(
        `/admin/financials/pharmacies/${pharmacyId}${query ? `?${query}` : ''}`
      );
      setPharmacyDetail(res);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load individual pharmacy financials');
    } finally {
      setDetailLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadDirectory(dirSearch, dirStatus);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [dirSearch, dirStatus]);

  useEffect(() => {
    if (!selectedPharmacyId) return;
    const timer = window.setTimeout(() => {
      void loadPharmacyDetail(selectedPharmacyId, detailFilters);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [selectedPharmacyId, detailFilters]);

  useEffect(() => {
    const restoreDirectory = (event: PopStateEvent) => {
      if (!event.state?.pharmacyDetail) setSelectedPharmacyId(null);
    };
    window.addEventListener('popstate', restoreDirectory);
    return () => window.removeEventListener('popstate', restoreDirectory);
  }, []);

  useEffect(() => {
    if (!orderSettlementModal && !billModal) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !settlingOrderId && !settlingBillId) {
        setOrderSettlementModal(null);
        setBillModal(null);
      }
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [orderSettlementModal, billModal, settlingOrderId, settlingBillId]);

  function openPharmacy(pharmacyId: string) {
    setError('');
    setNotice('');
    setActiveTab('orders');
    setDetailFilters({ status: 'ALL', method: 'ALL', from: '', to: '', search: '' });
    window.history.pushState(
      { ...(window.history.state || {}), pharmacyDetail: pharmacyId },
      '',
      `${window.location.pathname}${window.location.search}${window.location.hash}`
    );
    setSelectedPharmacyId(pharmacyId);
  }

  function openOrderSettlement(ord: any, amount: number) {
    setError('');
    setOrderSettlementForm({ method: 'BANK_TRANSFER', reference: '', notes: '' });
    setOrderSettlementModal({
      id: ord.id,
      publicId: ord.publicId || ord.id,
      customerName: ord.customer?.name || ord.customer?.phone || 'Customer',
      amount,
    });
  }

  function openBill(bill: any) {
    setError('');
    setOrderSettlementForm({ method: 'BANK_TRANSFER', reference: '', notes: '' });
    setBillModal(bill);
  }

  async function settleBill(bill: any) {
    const method = orderSettlementForm.method;
    const settlementReference = orderSettlementForm.reference.trim();
    if (method !== 'CASH' && (!settlementReference || settlementReference.length < 3)) {
      setError('Enter the bank transfer reference to settle this bill.');
      return;
    }
    setSettlingBillId(bill.id);
    setError('');
    setNotice('');
    try {
      await request(`/admin/pharmacy-bills/${bill.id}/settle`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          method,
          settlementReference: settlementReference || undefined,
          notes: orderSettlementForm.notes.trim() || undefined,
        }),
      });
      setNotice(`Bill ${bill.billNumber} was marked as settled.`);
      setBillModal(null);
      setOrderSettlementForm({ method: 'BANK_TRANSFER', reference: '', notes: '' });
      if (selectedPharmacyId) {
        await Promise.all([
          loadPharmacyDetail(selectedPharmacyId, detailFilters),
          loadDirectory(dirSearch, dirStatus),
        ]);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Failed to settle pharmacy bill');
    } finally {
      setSettlingBillId('');
    }
  }

  async function settlePharmacy(orderId: string) {
    const method = orderSettlementForm.method;
    const settlementReference = orderSettlementForm.reference.trim();
    if (method !== 'CASH' && (!settlementReference || settlementReference.length < 3)) {
      setError('Enter the bank transfer reference to record this settlement.');
      return;
    }
    setSettlingOrderId(orderId);
    setError('');
    setNotice('');
    try {
      await request(`/admin/orders/${orderId}/settle-pharmacy`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          method,
          settlementReference: settlementReference || undefined,
          notes: orderSettlementForm.notes.trim() || undefined,
        }),
      });
      setNotice(`Pharmacy payment recorded for order ${orderSettlementModal?.publicId || orderId}.`);
      setOrderSettlementModal(null);
      setOrderSettlementForm({ method: 'BANK_TRANSFER', reference: '', notes: '' });
      if (selectedPharmacyId) {
        await Promise.all([
          loadPharmacyDetail(selectedPharmacyId, detailFilters),
          loadDirectory(dirSearch, dirStatus),
        ]);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Failed to record pharmacy settlement');
    } finally {
      setSettlingOrderId('');
    }
  }

  function openSettlementModal(currentDue: number) {
    setError('');
    setPayoutForm({
      amountPaid: currentDue > 0 ? currentDue.toFixed(2) : '',
      method: 'BANK_TRANSFER',
      reference: '',
      notes: '',
      balanceReminderAt: '',
      balanceReminderNote: '',
    });
    setShowSettlementModal(true);
  }

  async function submitPharmacyPayout(e: FormEvent) {
    e.preventDefault();
    if (!selectedPharmacyId) return;
    const amount = Number(payoutForm.amountPaid);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Enter a valid payment amount greater than zero.');
      return;
    }
    if (payoutForm.method !== 'CASH' && (!payoutForm.reference.trim() || payoutForm.reference.trim().length < 3)) {
      setError('Enter the bank transfer / UTR reference (at least 3 characters).');
      return;
    }
    setPayoutSubmitting(true);
    setError('');
    setNotice('');
    try {
      await request(`/admin/financials/pharmacies/${selectedPharmacyId}/settlements`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          amountPaid: amount,
          method: payoutForm.method,
          settlementReference: payoutForm.reference.trim() || undefined,
          notes: payoutForm.notes.trim() || undefined,
          balanceReminderAt: payoutForm.balanceReminderAt ? new Date(`${payoutForm.balanceReminderAt}T09:00:00`).toISOString() : undefined,
          balanceReminderNote: payoutForm.balanceReminderNote.trim() || undefined,
        }),
      });
      setShowSettlementModal(false);
      setNotice(`Settlement payment of ${formatINR(amount)} recorded and reflected in the pharmacy portal.`);
      await Promise.all([
        loadPharmacyDetail(selectedPharmacyId, detailFilters),
        loadDirectory(dirSearch, dirStatus),
      ]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Failed to record pharmacy settlement');
    } finally {
      setPayoutSubmitting(false);
    }
  }

  // LEVEL 2: Individual Pharmacy Financials
  if (selectedPharmacyId) {
    const pharmacy = pharmacyDetail?.pharmacy;
    const summary = pharmacyDetail?.summary || {
      totalOrders: 0,
      totalAmount: 0,
      settledAmount: 0,
      dueAmount: 0,
      pendingAmount: 0,
      platformMargin: 0,
      totalDeliveryCharges: 0,
      totalCustomerRevenue: 0,
      settledCount: 0,
      dueCount: 0,
      pendingCount: 0,
    };
    const allOrdersList = pharmacyDetail?.orders || [];
    const ordersList = allOrdersList.filter((order: any) => !order.pharmacyBillId && order.pharmacySettlementStatus !== 'SETTLED');
    const billsList = pharmacyDetail?.bills || [];
    const historyList = pharmacyDetail?.settlementHistory || [];
    const hasActiveFilters = Boolean(
      detailFilters.status !== 'ALL' ||
      detailFilters.method !== 'ALL' ||
      detailFilters.from ||
      detailFilters.to ||
      detailFilters.search.trim()
    );

    const handleExportExcel = () => {
      if (!pharmacy) return;
      exportPharmacyFinancialsExcel({
        pharmacy,
        summary,
        orders: allOrdersList,
        settlementHistory: historyList,
        filters: detailFilters,
      });
    };

    const handleExportPdf = () => {
      if (!pharmacy) return;
      exportPharmacyFinancialsPdf({
        pharmacy,
        summary,
        orders: allOrdersList,
        settlementHistory: historyList,
        filters: detailFilters,
      });
    };

    return (
      <section className="workspace">
        {error && <p className="error" role="alert">{error}</p>}
        {settlementToast}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: 20 }}>{pharmacy?.name || 'Pharmacy'}</h2>
              {pharmacy && (
                <small className="muted">
                  {pharmacy.name}
                  {[pharmacy.area, pharmacy.city].filter(Boolean).length > 0 ? ` · ${[pharmacy.area, pharmacy.city].filter(Boolean).join(', ')}` : ''}
                  {pharmacy.phone ? ` · ${pharmacy.phone}` : ''}
                  {pharmacy.active ? ' · Active' : ' · Inactive'}
                </small>
              )}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="primary"
              disabled={!pharmacy || detailLoading}
              onClick={() => openSettlementModal(Number(summary.currentBalanceDue ?? summary.dueAmount ?? 0))}
            >
              Settlement
            </button>
            <button
              type="button"
              className="quiet"
              aria-label="Export Excel (.xlsx)"
              title="Export Excel (.xlsx)"
              style={{ width: 46, height: 46, padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
              disabled={!pharmacy || detailLoading}
              onClick={handleExportExcel}
            >
              <InlineIcon name="excel" size={22} />
            </button>
            <button
              type="button"
              className="quiet"
              aria-label="Export PDF (.pdf)"
              title="Export PDF (.pdf)"
              style={{ width: 46, height: 46, padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
              disabled={!pharmacy || detailLoading}
              onClick={handleExportPdf}
            >
              <InlineIcon name="pdf" size={22} />
            </button>
          </div>
        </div>

        {pharmacyDetail?.activeReminder && (
          <div
            role="status"
            style={{
              marginBottom: 16,
              padding: '12px 16px',
              borderRadius: 10,
              background: '#fffbeb',
              border: '1px solid #fde68a',
              color: '#92400e',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <div>
              <strong>Balance Payment Reminder:</strong> Remaining balance{' '}
              <strong>{formatINR(pharmacyDetail.activeReminder.balanceRemaining)}</strong> scheduled for{' '}
              <strong>{new Date(pharmacyDetail.activeReminder.balanceReminderAt).toLocaleDateString()}</strong>
              {pharmacyDetail.activeReminder.balanceReminderNote
                ? ` — ${pharmacyDetail.activeReminder.balanceReminderNote}`
                : ''}
            </div>
            <button
              type="button"
              className="primary"
              onClick={() => openSettlementModal(Number(summary.currentBalanceDue ?? summary.dueAmount ?? 0))}
            >
              Pay Balance
            </button>
          </div>
        )}

        <div className="admin-metrics financial-pharmacy-detail-metrics">
          <article className="admin-metric neutral">
            <div><span>Total pharmacy share</span><i aria-hidden="true" /></div>
            <strong>{formatINR(summary.totalAmount)}</strong>
            <small>{summary.totalOrders} orders · paid and unpaid</small>
          </article>
          <article className="admin-metric green">
            <div><span>Paid to pharmacy</span><i aria-hidden="true" /></div>
            <strong>{formatINR(summary.settledAmount)}</strong>
            <small>{summary.settledCount} completed settlements</small>
          </article>
          <article className="admin-metric amber">
            <div><span>Ready to pay</span><i aria-hidden="true" /></div>
            <strong>{formatINR(summary.dueAmount)}</strong>
            <small>{summary.dueCount} delivered and payable now</small>
          </article>
          <article className="admin-metric neutral">
            <div><span>Unpaid total</span><i aria-hidden="true" /></div>
            <strong>{formatINR(summary.pendingAmount)}</strong>
            <small>{summary.pendingCount} unsettled orders</small>
          </article>
        </div>
        <p className="financial-pharmacy-summary-note">
          Total pharmacy share includes paid and unpaid orders. Ready to pay is included in the unpaid total. Ziviplus revenue ({formatINR(summary.platformMargin)}) is separate and is not owed to the pharmacy.
        </p>

        <section className="financial-panel financial-pharmacy-filter-panel">
          <div className="financial-ledger-filters financial-pharmacy-detail-filters" aria-label="Filter pharmacy financials">
            <label>
              Settlement Status
              <select
                className="admin-input"
                value={detailFilters.status}
                onChange={(e) => setDetailFilters((prev) => ({ ...prev, status: e.target.value }))}
              >
                <option value="ALL">All statuses</option>
                <option value="DUE">Ready to pay (Delivered &amp; payable)</option>
                <option value="PENDING">Unpaid total (All unsettled)</option>
                <option value="SETTLED">Paid to pharmacy</option>
              </select>
            </label>
            <label>
              Payment Method (History)
              <select
                className="admin-input"
                value={detailFilters.method}
                onChange={(e) => setDetailFilters((prev) => ({ ...prev, method: e.target.value }))}
              >
                <option value="ALL">All methods</option>
                <option value="BANK_TRANSFER">Bank transfer</option>
                <option value="CASH">Cash</option>
              </select>
            </label>
            <label>
              From
              <input
                type="date"
                className="admin-input"
                value={detailFilters.from}
                max={detailFilters.to || undefined}
                onChange={(e) => setDetailFilters((prev) => ({ ...prev, from: e.target.value }))}
              />
            </label>
            <label>
              To
              <input
                type="date"
                className="admin-input"
                value={detailFilters.to}
                min={detailFilters.from || undefined}
                onChange={(e) => setDetailFilters((prev) => ({ ...prev, to: e.target.value }))}
              />
            </label>
            <label className="financial-ledger-search">
              Search
              <input
                type="search"
                className="admin-input"
                maxLength={120}
                placeholder="Order ID, customer, UTR / reference..."
                value={detailFilters.search}
                onChange={(e) => setDetailFilters((prev) => ({ ...prev, search: e.target.value }))}
              />
            </label>
            <button
              type="button"
              className="quiet financial-ledger-clear"
              disabled={!hasActiveFilters}
              onClick={() => setDetailFilters({ status: 'ALL', method: 'ALL', from: '', to: '', search: '' })}
            >
              Clear filters
            </button>
          </div>
        </section>

        <div className="financial-pharmacy-detail-tabs">
          <button
            type="button"
            className={activeTab === 'orders' ? 'primary' : 'quiet'}
            onClick={() => setActiveTab('orders')}
          >
            Unbilled Orders ({ordersList.length})
          </button>
          <button
            type="button"
            className={activeTab === 'bills' ? 'primary' : 'quiet'}
            onClick={() => setActiveTab('bills')}
          >
            Bills ({billsList.length})
          </button>
          <button
            type="button"
            className={activeTab === 'history' ? 'primary' : 'quiet'}
            onClick={() => setActiveTab('history')}
          >
            Settlement History ({historyList.length})
          </button>
        </div>

        {activeTab === 'orders' ? (
          <section className="financial-panel">
            <header className="financial-panel-heading">
              <div>
                <h2>Orders &amp; settlements — {pharmacy?.name || 'Pharmacy'}</h2>
                <p className="financial-pharmacy-settlement-help">Settle eligible orders by bank transfer or cash.</p>
              </div>
            </header>

            {detailLoading && !pharmacyDetail ? (
              <p className="muted empty">Loading pharmacy orders…</p>
            ) : ordersList.length === 0 ? (
              <p className="muted empty">No orders match the selected filters for this pharmacy.</p>
            ) : (
              <div className="table-wrap financial-table-wrap">
                <table className="financial-table financial-pharmacy-orders-table">
                  <thead>
                    <tr>
                      <th>Order</th>
                      <th>Customer</th>
                      <th>Order status</th>
                      <th>Pharmacy due</th>
                      <th>Ziviplus revenue</th>
                      <th>Customer total</th>
                      <th>Settlement</th>
                      <th>Settlement action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ordersList.map((ord: any) => {
                      const partnerP = Number(ord.partnerPrice || 0);
                      const pharmacyDue = Number(ord.pharmacySettlementAmount ?? ord.partnerPrice ?? 0);
                      const marginP = Number(ord.platformRevenue ?? ord.platformMargin ?? 0);
                      const delivP = Number(ord.deliveryCharge || 0);
                      const totalP = Number(ord.finalTotal || (partnerP + marginP + delivP));
                      const isSettled = ord.pharmacySettlementStatus === 'SETTLED';
                      const isPayableNow = !isSettled && ord.status === 'DELIVERED' && ['PAID', 'COD_PENDING'].includes(ord.paymentStatus || '');

                      return (
                        <tr key={ord.id}>
                          <td data-label="Order">
                            <button type="button" className="text-button" onClick={() => openOrder(ord.id)}>
                              {ord.publicId || ord.id}
                            </button>
                            <span className="financial-cell-note">{new Date(ord.createdAt).toLocaleDateString()}</span>
                          </td>
                          <td data-label="Customer">{ord.customer?.name || ord.customer?.phone || 'Customer'}</td>
                          <td data-label="Order status">
                            <span>{formatOrderStatus(ord.status)}</span>
                            <span className="financial-cell-note">{ord.paymentStatus || 'PENDING'}</span>
                          </td>
                          <td data-label="Pharmacy due"><strong>{formatINR(pharmacyDue)}</strong></td>
                          <td data-label="Ziviplus revenue">{formatINR(marginP)}</td>
                          <td data-label="Customer total"><strong>{formatINR(totalP)}</strong></td>
                          <td data-label="Settlement">
                            <span className={`financial-status ${isSettled ? 'paid' : 'pending'}`}>
                              {isSettled ? 'Paid' : isPayableNow ? 'Ready to pay' : 'Not ready'}
                            </span>
                          </td>
                          <td data-label="Settlement action">
                            {isSettled ? <span className="financial-pharmacy-no-action" aria-label="No action needed">—</span>
                              : isPayableNow ? <button type="button" className="primary financial-settle-button" onClick={() => openOrderSettlement(ord, pharmacyDue)}>Settle</button>
                                : <span className="financial-cell-note">Ready after delivery and payment</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ) : activeTab === 'bills' ? (
          <section className="financial-panel">
            <header className="financial-panel-heading">
              <div>
                <h2>Pharmacy bills</h2>
                <p>Each bill groups its orders and is settled once as a single payment.</p>
              </div>
            </header>
            {detailLoading && !pharmacyDetail ? (
              <p className="muted empty">Loading pharmacy bills...</p>
            ) : billsList.length ? (
              <div className="table-wrap financial-table-wrap">
                <table className="financial-table financial-pharmacy-bills-table">
                  <thead><tr><th>Bill</th><th>Orders</th><th>Total</th><th>Status</th><th>Created</th><th>Action</th></tr></thead>
                  <tbody>
                    {billsList.map((bill: any) => (
                      <tr key={bill.id}>
                        <td><strong>{bill.billNumber}</strong></td>
                        <td>{bill.orders?.length || 0} orders</td>
                        <td><strong>{formatINR(bill.totalAmount)}</strong></td>
                        <td><span className={`financial-status ${bill.status === 'SETTLED' ? 'paid' : 'pending'}`}>{bill.status === 'SETTLED' ? 'Paid' : 'Awaiting payment'}</span></td>
                        <td>{new Date(bill.createdAt).toLocaleDateString()}</td>
                        <td><button type="button" className="quiet financial-open-bill-button" onClick={() => openBill(bill)}>Open bill</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="muted empty">No bills have been submitted by this pharmacy.</p>
            )}
          </section>
        ) : (
          <section className="financial-panel">
            <header className="financial-panel-heading">
              <div>
                <h2>Settlement history — {pharmacy?.name || 'Pharmacy'}</h2>
                <p>Recorded payment method, reference, notes, and timestamp for each settlement made to this pharmacy.</p>
              </div>
            </header>
            {historyList.length ? (
              <div className="table-wrap financial-table-wrap">
                <table className="financial-table financial-pharmacy-history-table">
                  <thead>
                    <tr>
                      <th>Type / Order</th>
                      <th>Amount Paid</th>
                      <th>Balance After</th>
                      <th>Method</th>
                      <th>Reference / receipt</th>
                      <th>Reminder</th>
                      <th>Recorded</th>
                      <th>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historyList.map((record: any) => (
                      <tr key={record.id}>
                        <td data-label="Type / Order">
                          {record.order ? (
                            <>
                              <button className="text-button" type="button" onClick={() => openOrder(record.order.id)}>
                                {record.order.publicId}
                              </button>
                              <span className="financial-cell-note">{record.order?.customer?.name || 'Order settlement'}</span>
                            </>
                          ) : (
                            <>
                              <strong>Pharmacy Settlement</strong>
                              <span className="financial-cell-note">
                                Due snapshot: {formatINR(record.totalDueSnapshot || 0)}
                              </span>
                            </>
                          )}
                        </td>
                        <td data-label="Amount Paid"><strong>{formatINR(record.amount)}</strong></td>
                        <td data-label="Balance After">
                          {record.balanceRemaining != null ? formatINR(record.balanceRemaining) : '—'}
                        </td>
                        <td data-label="Method">{financialMethodLabel(record.method || 'BANK_TRANSFER')}</td>
                        <td data-label="Reference / receipt">{record.reference || '—'}</td>
                        <td data-label="Reminder">
                          {record.balanceReminderAt ? (
                            <>
                              <span>{new Date(record.balanceReminderAt).toLocaleDateString()}</span>
                              {record.balanceReminderNote && (
                                <span className="financial-cell-note">{record.balanceReminderNote}</span>
                              )}
                            </>
                          ) : '—'}
                        </td>
                        <td data-label="Recorded">{new Date(record.createdAt).toLocaleString()}</td>
                        <td data-label="Notes">{record.notes || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="muted empty">No settlement history records match the selected filters.</p>
            )}
          </section>
        )}

        {orderSettlementModal && (
          <div className="financial-settlement-modal-backdrop" onMouseDown={(event) => {
            if (event.target === event.currentTarget && !settlingOrderId) setOrderSettlementModal(null);
          }}>
            <section ref={orderSettlementModalRef} className="financial-settlement-modal" role="dialog" aria-modal="true" aria-labelledby="financial-settle-order-title" tabIndex={-1}>
              <header className="financial-settlement-modal-heading">
                <div>
                  <p className="financial-overview-eyebrow">PHARMACY PAYMENT</p>
                  <h2 id="financial-settle-order-title">Settle order</h2>
                  <p>{pharmacy?.name || 'Pharmacy'} · Order {orderSettlementModal.publicId}</p>
                </div>
                <button type="button" className="quiet" disabled={Boolean(settlingOrderId)} onClick={() => setOrderSettlementModal(null)}>Close</button>
              </header>
              <div className="financial-settlement-modal-summary">
                <span><small>Customer</small><strong>{orderSettlementModal.customerName}</strong></span>
                <span><small>Pharmacy amount due</small><strong>{formatINR(orderSettlementModal.amount)}</strong></span>
              </div>
              <p className="financial-settlement-modal-help">Complete payment outside ZIVIPLUS, then record the method and reference here.</p>
              {error && <p className="error" role="alert">{error}</p>}
              <form className="financial-settlement-modal-form" onSubmit={(event) => {
                event.preventDefault();
                void settlePharmacy(orderSettlementModal.id);
              }}>
                <label>Payment method
                  <select className="admin-input" value={orderSettlementForm.method} onChange={(event) => setOrderSettlementForm((current) => ({ ...current, method: event.target.value as PharmacySettlementMethod, reference: '' }))}>
                    <option value="BANK_TRANSFER">Bank transfer</option>
                    <option value="CASH">Cash</option>
                  </select>
                </label>
                <label>{orderSettlementForm.method === 'CASH' ? 'Cash receipt number (optional)' : 'Bank / UTR reference'}
                  <input className="admin-input" autoFocus={orderSettlementForm.method === 'BANK_TRANSFER'} maxLength={120} required={orderSettlementForm.method !== 'CASH'} value={orderSettlementForm.reference} onChange={(event) => setOrderSettlementForm((current) => ({ ...current, reference: event.target.value }))} placeholder={orderSettlementForm.method === 'CASH' ? 'Optional receipt number' : 'Enter bank transfer reference'} />
                </label>
                <label>{orderSettlementForm.method === 'CASH' ? 'Cash handover note (optional)' : 'Notes (optional)'}
                  <textarea className="admin-input" rows={3} maxLength={500} value={orderSettlementForm.notes} onChange={(event) => setOrderSettlementForm((current) => ({ ...current, notes: event.target.value }))} placeholder={orderSettlementForm.method === 'CASH' ? 'Received by or receipt details' : 'Add a note if needed'} />
                </label>
                <footer className="financial-settlement-modal-actions">
                  <button type="button" className="quiet" disabled={Boolean(settlingOrderId)} onClick={() => setOrderSettlementModal(null)}>Cancel</button>
                  <button type="submit" className="primary" disabled={Boolean(settlingOrderId) || (orderSettlementForm.method !== 'CASH' && orderSettlementForm.reference.trim().length < 3)}>{settlingOrderId ? 'Recording…' : 'Record settlement'}</button>
                </footer>
              </form>
            </section>
          </div>
        )}

        {billModal && (
          <div className="financial-settlement-modal-backdrop" onMouseDown={(event) => {
            if (event.target === event.currentTarget && !settlingBillId) setBillModal(null);
          }}>
            <section ref={billModalRef} className="financial-settlement-modal financial-bill-modal" role="dialog" aria-modal="true" aria-labelledby="financial-bill-title" tabIndex={-1}>
              <header className="financial-settlement-modal-heading">
                <div>
                  <p className="financial-overview-eyebrow">PHARMACY BILL</p>
                  <h2 id="financial-bill-title">{billModal.billNumber}</h2>
                  <p>{pharmacy?.name || 'Pharmacy'} · Created {new Date(billModal.createdAt).toLocaleString()}</p>
                </div>
                <button type="button" className="quiet" disabled={Boolean(settlingBillId)} onClick={() => setBillModal(null)}>Close</button>
              </header>
              <div className="financial-bill-order-list">
                <table className="financial-table">
                  <thead><tr><th>Order</th><th>Order details</th><th>Payment</th><th>Amount</th></tr></thead>
                  <tbody>
                    {(billModal.orders || []).map((order: any) => (
                      <tr key={order.id}>
                        <td><button type="button" className="text-button" onClick={() => { setBillModal(null); openOrder(order.id); }}>{order.publicId}</button></td>
                        <td>{order.items?.length ? order.items.map((item: any) => `${item.description} × ${item.quantity}`).join(', ') : formatOrderStatus(order.status)}</td>
                        <td>{order.paymentStatus || 'PAID'}</td>
                        <td><strong>{formatINR(order.pharmacySettlementAmount ?? order.partnerPrice ?? 0)}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="financial-settlement-modal-summary">
                <span><small>Orders in bill</small><strong>{billModal.orders?.length || 0}</strong></span>
                <span><small>Bill total</small><strong>{formatINR(billModal.totalAmount)}</strong></span>
              </div>
              {billModal.status === 'SETTLED' ? (
                <div className="financial-bill-paid-note">
                  <strong>Bill settled</strong>
                  <span>{financialMethodLabel(billModal.method || 'BANK_TRANSFER')}{billModal.reference ? ` · ${billModal.reference}` : ''}{billModal.settledAt ? ` · ${new Date(billModal.settledAt).toLocaleString()}` : ''}</span>
                </div>
              ) : (
                <>
                  <p className="financial-settlement-modal-help">Record the single payment for this bill. All listed orders will be settled together and removed from individual settlement.</p>
                  {error && <p className="error" role="alert">{error}</p>}
                  <form className="financial-settlement-modal-form" onSubmit={(event) => {
                    event.preventDefault();
                    void settleBill(billModal);
                  }}>
                    <label>Payment method
                      <select className="admin-input" value={orderSettlementForm.method} onChange={(event) => setOrderSettlementForm((current) => ({ ...current, method: event.target.value as PharmacySettlementMethod, reference: '' }))}>
                        <option value="BANK_TRANSFER">Bank transfer</option>
                        <option value="CASH">Cash</option>
                      </select>
                    </label>
                    <label>{orderSettlementForm.method === 'CASH' ? 'Cash receipt number (optional)' : 'Bank / UTR reference'}
                      <input className="admin-input" maxLength={120} required={orderSettlementForm.method !== 'CASH'} value={orderSettlementForm.reference} onChange={(event) => setOrderSettlementForm((current) => ({ ...current, reference: event.target.value }))} placeholder={orderSettlementForm.method === 'CASH' ? 'Optional receipt number' : 'Enter bank transfer reference'} />
                    </label>
                    <label>Notes (optional)
                      <textarea className="admin-input" rows={2} maxLength={500} value={orderSettlementForm.notes} onChange={(event) => setOrderSettlementForm((current) => ({ ...current, notes: event.target.value }))} placeholder="Add a note if needed" />
                    </label>
                    <footer className="financial-settlement-modal-actions">
                      <button type="button" className="quiet" disabled={Boolean(settlingBillId)} onClick={() => setBillModal(null)}>Cancel</button>
                      <button type="submit" className="primary" disabled={Boolean(settlingBillId) || (orderSettlementForm.method !== 'CASH' && orderSettlementForm.reference.trim().length < 3)}>{settlingBillId ? 'Recording...' : `Settle ${formatINR(billModal.totalAmount)}`}</button>
                    </footer>
                  </form>
                </>
              )}
            </section>
          </div>
        )}

        {showSettlementModal && (() => {
          const modalTotalDue = Number(summary.currentBalanceDue ?? summary.dueAmount ?? 0);
          const payingVal = Number(payoutForm.amountPaid || 0);
          const modalBalance = Number(Math.max(0, modalTotalDue - (Number.isFinite(payingVal) ? payingVal : 0)).toFixed(2));
          return (
            <div
              className="financial-payout-modal-backdrop"
              onClick={() => setShowSettlementModal(false)}
            >
              <section
                ref={settlementModalRef}
                className="financial-payout-modal"
                role="dialog"
                aria-modal="true"
                aria-label="Record Pharmacy Settlement"
                onClick={(e) => e.stopPropagation()}
                tabIndex={-1}
              >
                <header className="financial-payout-modal-heading">
                  <div>
                    <h3 style={{ margin: 0 }}>Record Settlement — {pharmacy?.name}</h3>
                    <small className="muted">Record full or partial payment and schedule a balance reminder if needed.</small>
                  </div>
                  <button type="button" className="quiet" onClick={() => setShowSettlementModal(false)}>Close</button>
                </header>

                <form className="financial-payout-modal-form" onSubmit={(e) => void submitPharmacyPayout(e)}>
                  <div className="financial-payout-modal-summary">
                    <div>
                      <span className="muted">Total Due</span>
                      <strong>{formatINR(modalTotalDue)}</strong>
                    </div>
                    <div>
                      <span className="muted">Balance After Payment</span>
                      <strong className={modalBalance > 0 ? 'is-due' : 'is-paid'}>
                        {formatINR(modalBalance)}
                      </strong>
                    </div>
                  </div>

                  <label className="financial-payout-field">
                    Amount Going to Pay (₹) *
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      className="admin-input"
                      value={payoutForm.amountPaid}
                      onChange={(e) => setPayoutForm((p) => ({ ...p, amountPaid: e.target.value }))}
                      placeholder="Enter payment amount"
                    />
                  </label>

                  <div className="financial-payout-modal-grid">
                    <label className="financial-payout-field">
                      Payment Method
                      <select
                        className="admin-input"
                        value={payoutForm.method}
                        onChange={(e) => setPayoutForm((p) => ({ ...p, method: e.target.value as PharmacySettlementMethod, reference: '' }))}
                      >
                        <option value="BANK_TRANSFER">Bank transfer</option>
                        <option value="CASH">Cash</option>
                      </select>
                    </label>

                    <label className="financial-payout-field">
                      {payoutForm.method === 'CASH' ? 'Cash Receipt (optional)' : 'Bank / UTR Reference *'}
                      <input
                        className="admin-input"
                        required={payoutForm.method !== 'CASH'}
                        maxLength={120}
                        value={payoutForm.reference}
                        onChange={(e) => setPayoutForm((p) => ({ ...p, reference: e.target.value }))}
                        placeholder={payoutForm.method === 'CASH' ? 'Receipt no.' : 'UTR / transaction ref'}
                      />
                    </label>
                  </div>

                  {modalBalance > 0 && (
                    <div className="financial-payout-reminder">
                      <strong className="financial-payout-reminder-title">
                        Reminder to Pay Remaining Balance ({formatINR(modalBalance)})
                      </strong>
                      <div className="financial-payout-modal-grid">
                        <label className="financial-payout-field">
                          Reminder Date
                          <input
                            type="date"
                            className="admin-input"
                            min={new Date().toISOString().slice(0, 10)}
                            value={payoutForm.balanceReminderAt}
                            onChange={(e) => setPayoutForm((p) => ({ ...p, balanceReminderAt: e.target.value }))}
                          />
                        </label>
                        <label className="financial-payout-field">
                          Reminder Note
                          <input
                            className="admin-input"
                            maxLength={300}
                            value={payoutForm.balanceReminderNote}
                            onChange={(e) => setPayoutForm((p) => ({ ...p, balanceReminderNote: e.target.value }))}
                            placeholder="e.g. Settle next Friday"
                          />
                        </label>
                      </div>
                    </div>
                  )}

                  <label className="financial-payout-field">
                    Note (optional)
                    <textarea
                      rows={2}
                      className="admin-input"
                      maxLength={500}
                      value={payoutForm.notes}
                      onChange={(e) => setPayoutForm((p) => ({ ...p, notes: e.target.value }))}
                      placeholder="Optional settlement note (visible to pharmacy)"
                    />
                  </label>

                  <div className="financial-payout-modal-actions">
                    <button type="button" className="quiet" onClick={() => setShowSettlementModal(false)}>Cancel</button>
                    <button type="submit" className="primary" disabled={payoutSubmitting}>
                      {payoutSubmitting ? 'Recording…' : 'Confirm Settlement'}
                    </button>
                  </div>
                </form>
              </section>
            </div>
          );
        })()}
      </section>
    );
  }

  // LEVEL 1: Available Pharmacies List
  const dirSummary = directoryData?.summary || {
    totalPharmacies: 0,
    activePharmacies: 0,
    totalAmount: 0,
    settledAmount: 0,
    dueAmount: 0,
    pendingAmount: 0,
    platformMargin: 0,
  };
  const pharmaciesList = directoryData?.pharmacies || [];

  return (
    <section className="workspace">
      {error && <p className="error" role="alert">{error}</p>}
      {settlementToast}

      <div className="admin-metrics" style={{ marginBottom: 24 }}>
        <article className="admin-metric neutral">
          <div><span>Total pharmacy share</span><i aria-hidden="true" /></div>
          <strong>{formatINR(dirSummary.totalAmount)}</strong>
          <small>{dirSummary.totalPharmacies} pharmacies · {dirSummary.activePharmacies} active</small>
        </article>
        <article className="admin-metric green">
          <div><span>Paid to pharmacies</span><i aria-hidden="true" /></div>
          <strong>{formatINR(dirSummary.settledAmount)}</strong>
          <small>Completed settlements across pharmacies</small>
        </article>
        <article className="admin-metric amber">
          <div><span>Ready to pay</span><i aria-hidden="true" /></div>
          <strong>{formatINR(dirSummary.dueAmount)}</strong>
          <small>Delivered and payable orders</small>
        </article>
        <article className="admin-metric neutral">
          <div><span>Unpaid total</span><i aria-hidden="true" /></div>
          <strong>{formatINR(dirSummary.pendingAmount)}</strong>
          <small>All unsettled balances</small>
        </article>
      </div>
      <p className="financial-pharmacy-summary-note">
        Total pharmacy share includes paid and unpaid orders. Ready to pay is included in the unpaid total. Ziviplus revenue ({formatINR(dirSummary.platformMargin)}) is separate and is not owed to pharmacies.
      </p>

      <section className="financial-panel financial-pharmacy-directory-panel">
        <header className="financial-panel-heading">
          <div>
            <h2>Pharmacies — Financial Directory</h2>
            <p>Select a pharmacy below to view its individual financial ledger, settlement history, due/pending balances, filters, and Excel/PDF exports.</p>
          </div>
        </header>

        <div className="financial-ledger-filters" style={{ marginBottom: 16 }}>
          <label className="financial-ledger-search">
            Search pharmacy
            <input
              type="search"
              className="admin-input"
              maxLength={120}
              placeholder="Pharmacy name, area, city, or phone..."
              value={dirSearch}
              onChange={(e) => setDirSearch(e.target.value)}
            />
          </label>
          <label>
            Filter
            <select
              className="admin-input"
              value={dirStatus}
              onChange={(e) => setDirStatus(e.target.value)}
            >
              <option value="ALL">All pharmacies</option>
              <option value="HAS_DUE">Has due (ready to pay)</option>
              <option value="HAS_PENDING">Has pending amount</option>
              <option value="SETTLED">Fully settled</option>
              <option value="ACTIVE">Active pharmacies only</option>
            </select>
          </label>
          {(dirSearch || dirStatus !== 'ALL') && (
            <button
              type="button"
              className="quiet financial-ledger-clear"
              onClick={() => {
                setDirSearch('');
                setDirStatus('ALL');
              }}
            >
              Clear filters
            </button>
          )}
        </div>

        {dirLoading && !directoryData ? (
          <p className="muted empty">Loading pharmacies…</p>
        ) : pharmaciesList.length === 0 ? (
          <p className="muted empty">No pharmacies match your filter criteria.</p>
        ) : (
          <div className="table-wrap financial-table-wrap">
            <table className="financial-table financial-pharmacy-directory-table">
              <thead>
                <tr>
                  <th>Pharmacy</th>
                  <th>Status</th>
                  <th>Orders</th>
                  <th>Total Amount</th>
                  <th>Paid</th>
                  <th>Ready to pay</th>
                  <th>Unpaid total</th>
                  <th>Last Settlement</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {pharmaciesList.map((pharm: any) => (
                  <tr
                    key={pharm.id}
                    onClick={() => openPharmacy(pharm.id)}
                    style={{ cursor: 'pointer' }}
                  >
                    <td data-label="Pharmacy">
                      <strong>{pharm.name}</strong>
                      <span className="financial-cell-note">
                        {[pharm.area, pharm.city].filter(Boolean).join(', ') || pharm.phone || '—'}
                      </span>
                    </td>
                    <td data-label="Status">
                      <span className={`financial-status ${pharm.active ? 'paid' : 'pending'}`}>
                        {pharm.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td data-label="Orders">
                      {pharm.ordersCount}
                      <span className="financial-cell-note">
                        {pharm.settledCount} settled · {pharm.pendingCount} unsettled
                      </span>
                    </td>
                    <td data-label="Total Amount"><strong>{formatINR(pharm.totalAmount)}</strong></td>
                    <td data-label="Paid">{formatINR(pharm.settledAmount)}</td>
                    <td data-label="Ready to pay">
                      <strong style={{ color: pharm.dueAmount > 0 ? '#b45309' : undefined }}>
                        {formatINR(pharm.dueAmount)}
                      </strong>
                    </td>
                    <td data-label="Unpaid total">{formatINR(pharm.pendingAmount)}</td>
                    <td data-label="Last Settlement">
                      {pharm.lastSettlementAt ? new Date(pharm.lastSettlementAt).toLocaleDateString() : '—'}
                    </td>
                    <td data-label="Action" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="primary"
                        onClick={() => openPharmacy(pharm.id)}
                      >
                        Open Financials &rarr;
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  );
}

function TransactionManagement({ request, openOrder }: { request: Request; openOrder: (id: string) => void }) {
  const [result, setResult] = useState<{
    data: Array<{
      id: string;
      type: 'CUSTOMER_PAYMENT' | 'PHARMACY_SETTLEMENT' | 'DELIVERY_PAYOUT' | 'REFUND';
      partyType: string;
      partyName: string;
      orderId: string | null;
      orderPublicId: string | null;
      payoutReference: string | null;
      status: string;
      amount: number;
      currency: string;
      reference: string | null;
      method: string | null;
      date: string;
    }>;
    total: number;
    page: number;
    pageSize: number;
    pageCount: number;
    truncated: boolean;
    summary: {
      customer: { count: number; amount: number };
      pharmacy: { count: number; amount: number };
      deliveryPartner: { count: number; amount: number };
      refunds: { count: number; amount: number };
    };
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ type: 'ALL', status: '', search: '', from: '', to: '', page: 1 });
  useEffect(() => {
    let active = true;
    const query = new URLSearchParams({
      type: filters.type,
      page: String(filters.page),
      limit: '25',
    });
    if (filters.status) query.set('status', filters.status);
    if (filters.search.trim()) query.set('search', filters.search.trim());
    if (filters.from) query.set('from', filters.from);
    if (filters.to) query.set('to', filters.to);
    setLoading(true);
    setError('');
    request<typeof result>(`/admin/transactions?${query.toString()}`)
      .then((response) => { if (active) setResult(response); })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'Could not load financial transactions.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [request, filters]);
  const updateFilter = (key: 'type' | 'status' | 'search' | 'from' | 'to', value: string) => {
    setFilters((current) => ({ ...current, [key]: value, page: 1 }));
  };
  const clearFilters = () => setFilters({ type: 'ALL', status: '', search: '', from: '', to: '', page: 1 });
  const filtered = Boolean(filters.type !== 'ALL' || filters.status || filters.search || filters.from || filters.to);
  const summaryCards = result ? [
    { key: 'customer', label: 'Paid customer payments', details: result.summary.customer, currency: 'INR' },
    { key: 'pharmacy', label: 'Pharmacy settlements', details: result.summary.pharmacy, currency: 'INR' },
    { key: 'delivery', label: 'Delivery payouts', details: result.summary.deliveryPartner, currency: 'INR' },
    { key: 'refunds', label: 'Completed refunds', details: result.summary.refunds, currency: 'INR' },
  ] : [];
  return <section className="financial-ledger">
    <section className="financial-ledger-summary" aria-label="Financial transaction totals">
      {summaryCards.map((card) => <article className="financial-ledger-card" key={card.key}>
        <span>{card.label}</span>
        <strong>{formatINR(card.details.amount)}</strong>
        <small>{card.details.count.toLocaleString()} recorded</small>
      </article>)}
    </section>
    <section className="financial-panel">
      <header className="financial-panel-heading"><div><h2>Transactions</h2><p>Read-only activity across customer payments, pharmacy settlements, delivery payouts, and refunds. Customer rows show each order’s latest stored payment state, not every gateway attempt. Record transfers from the separate settlement pages.</p></div></header>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="financial-ledger-filters">
        <label>Transaction type<select className="admin-input" value={filters.type} onChange={(event) => updateFilter('type', event.target.value)}>
          <option value="ALL">All types</option><option value="CUSTOMER">Customer</option><option value="PHARMACY">Pharmacy</option><option value="DELIVERY_PARTNER">Delivery partner</option><option value="REFUND">Refund</option>
        </select></label>
        <label>Status<select className="admin-input" value={filters.status} onChange={(event) => updateFilter('status', event.target.value)}>
          <option value="">All statuses</option><option value="PAID">Paid</option><option value="COD_PENDING">COD pending</option><option value="PENDING">Pending</option><option value="PROCESSING">Processing</option><option value="FAILED">Failed</option><option value="REFUNDED">Refunded</option><option value="REJECTED">Rejected</option>
        </select></label>
        <label className="financial-ledger-search">Search<input className="admin-input" type="search" maxLength={120} value={filters.search} onChange={(event) => updateFilter('search', event.target.value)} placeholder="Party, order, payout or reference" /></label>
        <label>From<input className="admin-input" type="date" value={filters.from} max={filters.to || undefined} onChange={(event) => updateFilter('from', event.target.value)} /></label>
        <label>To<input className="admin-input" type="date" value={filters.to} min={filters.from || undefined} onChange={(event) => updateFilter('to', event.target.value)} /></label>
        <button type="button" className="quiet financial-ledger-clear" onClick={clearFilters} disabled={!filtered}>Clear filters</button>
      </div>
      <div className="financial-ledger-meta">
        <span>{loading ? 'Updating transactions…' : `${(result?.total || 0).toLocaleString()} matching records`}</span>
        <span className="financial-history-note">Summary totals follow the selected date range.</span>
      </div>
      {result?.truncated && <p className="financial-history-note" role="status">Showing the most recent 5,000 matching records. Add filters to narrow the results.</p>}
      {loading ? <p className="muted empty">Loading transactions…</p> : result?.data.length ? <div className="table-wrap financial-table-wrap"><table className="financial-table financial-ledger-table">
        <thead><tr><th>Date</th><th>Type</th><th>Party</th><th>Order / payout</th><th>Status</th><th>Amount</th><th>Reference / method</th></tr></thead>
        <tbody>{result.data.map((transaction) => <tr key={transaction.id}>
          <td data-label="Date">{new Date(transaction.date).toLocaleString()}</td>
          <td data-label="Type">{transaction.type.replaceAll('_', ' ').toLowerCase().replace(/(^| )\w/g, (letter) => letter.toUpperCase())}</td>
          <td data-label="Party"><strong>{transaction.partyName}</strong><span className="financial-cell-note">{transaction.partyType}</span></td>
          <td data-label="Order / payout">{transaction.orderId ? <button type="button" className="text-button" onClick={() => transaction.orderId && openOrder(transaction.orderId)}>{transaction.orderPublicId || 'View order'}</button> : transaction.payoutReference || '—'}</td>
          <td data-label="Status"><span className={`financial-status ${['PAID', 'REFUNDED'].includes(transaction.status) ? 'paid' : ['FAILED', 'REJECTED'].includes(transaction.status) ? 'failed' : 'pending'}`}>{transaction.status.replaceAll('_', ' ')}</span></td>
          <td data-label="Amount"><strong>{transaction.currency === 'INR' ? formatINR(transaction.amount) : `${transaction.currency} ${Number(transaction.amount).toFixed(2)}`}</strong></td>
          <td data-label="Reference / method">{transaction.reference || '—'}{transaction.method && <span className="financial-cell-note">{financialMethodLabel(transaction.method)}</span>}</td>
        </tr>)}</tbody>
      </table></div> : <p className="muted empty">No transactions match these filters.</p>}
      {result && result.pageCount > 1 && <div className="financial-ledger-pagination">
        <span className="muted">Page <strong>{result.page}</strong> of {result.pageCount}{result.truncated ? '+' : ''}</span>
        <div className="actions"><button type="button" disabled={loading || result.page <= 1} onClick={() => setFilters((current) => ({ ...current, page: current.page - 1 }))}>Previous</button><button type="button" disabled={loading || result.page >= result.pageCount} onClick={() => setFilters((current) => ({ ...current, page: current.page + 1 }))}>Next</button></div>
      </div>}
    </section>
  </section>;
}

function DeliverySettlementManagement({ request }: { request: Request }) {
  type SettlementMethod = 'BANK_TRANSFER' | 'CASH';
  type PendingEarning = {
    partner: { id: string; name: string; phone?: string | null };
    currency: string;
    amount: number;
    earningsCount: number;
  };
  type Payout = {
    id: string;
    payoutReference: string;
    partner?: { name?: string; phone?: string | null };
    amount: number;
    status: string;
    method?: SettlementMethod;
    settlementReference?: string | null;
    failureReason?: string | null;
    createdAt: string;
    _count?: { earnings: number };
  };
  type PayoutSummary = {
    paid: { amount: number; count: number };
    inProgress: { amount: number; count: number };
    due: { amount: number; count: number; partners: number };
  };
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [pendingEarnings, setPendingEarnings] = useState<PendingEarning[]>([]);
  const [summary, setSummary] = useState<PayoutSummary | null>(null);
  const [selectedEarning, setSelectedEarning] = useState<PendingEarning | null>(null);
  const [settlementMethod, setSettlementMethod] = useState<SettlementMethod>('BANK_TRANSFER');
  const [settlementReference, setSettlementReference] = useState('');
  const [settlementNotes, setSettlementNotes] = useState('');
  const [methods, setMethods] = useState<Record<string, SettlementMethod>>({});
  const [references, setReferences] = useState<Record<string, string>>({});
  const [failureReasons, setFailureReasons] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState('');
  const payoutModalRef = useRef<HTMLElement>(null);
  useModalAccessibility(Boolean(selectedEarning), () => setSelectedEarning(null), payoutModalRef, Boolean(busyId));
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function load() {
    setLoading(true);
    setLoadError(false);
    setError('');
    try {
      const [payoutRows, earningRows, payoutSummary] = await Promise.all([
        request<Payout[]>('/admin/payouts'),
        request<PendingEarning[]>('/admin/earnings/pending'),
        request<PayoutSummary>('/admin/payouts/summary'),
      ]);
      setPayouts(payoutRows);
      setPendingEarnings(earningRows);
      setSummary(payoutSummary);
    } catch (cause) {
      setLoadError(true);
      setError(cause instanceof Error ? cause.message : 'Could not load delivery settlements.');
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { void load(); }, [request]);

  function openSettlement(earning: PendingEarning) {
    setError('');
    setNotice('');
    setSettlementMethod('BANK_TRANSFER');
    setSettlementReference('');
    setSettlementNotes('');
    setSelectedEarning(earning);
  }

  async function recordPayout(event: FormEvent) {
    event.preventDefault();
    if (!selectedEarning) return;
    const reference = settlementReference.trim();
    if (settlementMethod === 'BANK_TRANSFER' && reference.length < 3) {
      setError('Enter the bank transfer reference before recording this payout.');
      return;
    }

    setBusyId(selectedEarning.partner.id);
    setError('');
    setNotice('');
    let payout: Payout | null = null;
    try {
      payout = await request<Payout>('/admin/payouts', {
        method: 'POST',
        body: JSON.stringify({
          partnerId: selectedEarning.partner.id,
          notes: settlementNotes.trim() || undefined,
        }),
      });
      await request(`/admin/payouts/${payout.id}/settle`, {
        method: 'POST',
        body: JSON.stringify({
          method: settlementMethod,
          settlementReference: reference || undefined,
          notes: settlementNotes.trim() || undefined,
        }),
      });
      setSelectedEarning(null);
      await load();
      setNotice(`Payout ${payout.payoutReference} recorded as paid.`);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Could not record delivery payout.';
      if (payout) {
        setSelectedEarning(null);
        await load();
        setError(`Payout ${payout.payoutReference} was created but could not be recorded as paid: ${message} You can retry from payout history.`);
      } else {
        setError(message);
      }
    } finally {
      setBusyId('');
    }
  }

  async function updatePayout(id: string, action: 'process' | 'settle' | 'fail') {
    const method = methods[id] || 'BANK_TRANSFER';
    const body = action === 'settle'
      ? { method, settlementReference: references[id]?.trim() || undefined }
      : action === 'fail' ? { reason: failureReasons[id]?.trim() } : {};
    if (action === 'settle' && method === 'BANK_TRANSFER' && (!body.settlementReference || body.settlementReference.length < 3)) {
      setError('Enter the bank transfer reference before marking this payout paid.');
      return;
    }
    if (action === 'fail' && (!body.reason || body.reason.length < 3)) {
      setError('Enter a reason before marking this payout failed.');
      return;
    }
    setBusyId(id);
    setError('');
    setNotice('');
    try {
      await request(`/admin/payouts/${id}/${action}`, { method: 'POST', body: JSON.stringify(body) });
      setNotice(action === 'settle' ? 'Delivery payout recorded as paid.' : action === 'process' ? 'Payout marked as processing.' : 'Payout marked as failed.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update payout.');
    } finally {
      setBusyId('');
    }
  }

  return <section className="financial-panel delivery-settlements-workspace">
    <header className="financial-panel-heading"><div><h2>Delivery partner payouts</h2></div></header>
    {error && <p className="error" role="alert">{error}</p>}
    {notice && <AdminSuccessToast title="Payout updated" message={notice} onDismiss={() => setNotice('')} />}
    <div className="admin-metrics financial-pharmacy-detail-metrics delivery-settlement-metrics" aria-label="Delivery settlement totals" aria-busy={loading}>
      <article className="admin-metric neutral">
        <div><span>Paid to partners</span><i aria-hidden="true" /></div>
        <strong>{loading || loadError || !summary ? '—' : formatINR(summary.paid.amount)}</strong>
        <small>{loading || loadError || !summary ? 'Loading total' : `${summary.paid.count} payouts paid · all time`}</small>
      </article>
      <article className="admin-metric blue">
        <div><span>Payouts in progress</span><i aria-hidden="true" /></div>
        <strong>{loading || loadError || !summary ? '—' : formatINR(summary.inProgress.amount)}</strong>
        <small>{loading || loadError || !summary ? 'Loading total' : `${summary.inProgress.count} batches awaiting completion`}</small>
      </article>
      <article className="admin-metric amber">
        <div><span>Not yet paid</span><i aria-hidden="true" /></div>
        <strong>{loading || loadError || !summary ? '—' : formatINR(summary.due.amount)}</strong>
        <small>{loading || loadError || !summary ? 'Loading total' : `${summary.due.count} ${summary.due.count === 1 ? 'delivery credit' : 'delivery credits'} not yet included in a payout · ${summary.due.partners} ${summary.due.partners === 1 ? 'partner' : 'partners'}`}</small>
      </article>
    </div>
    <section className="financial-panel">
      <header className="financial-panel-heading">
        <div>
          <h3>Pending delivery settlements</h3>
        </div>
      </header>
      {loading ? <p className="muted empty">Loading pending delivery earnings…</p> : loadError ? <p className="muted empty">Pending delivery amounts are unavailable until they load successfully.</p> : pendingEarnings.length ? <div className="table-wrap financial-table-wrap"><table className="financial-table delivery-pending-table">
        <thead><tr><th>Delivery partner</th><th>Pending deliveries</th><th>Amount due</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>{pendingEarnings.map((earning) => <tr key={`${earning.partner.id}-${earning.currency}`}>
          <td data-label="Delivery partner"><strong>{earning.partner.name}</strong><span className="financial-cell-note">{earning.partner.phone || '—'}</span></td>
          <td data-label="Pending deliveries">{earning.earningsCount.toLocaleString()}</td>
          <td data-label="Amount due"><strong>{formatINR(earning.amount)}</strong></td>
          <td data-label="Status"><span className="financial-status pending">Due</span></td>
          <td data-label="Action"><button type="button" className="primary" disabled={Boolean(busyId)} onClick={() => openSettlement(earning)}>Record payout</button></td>
        </tr>)}</tbody>
      </table></div> : <p className="muted empty">No delivery settlements are currently due.</p>}
    </section>
    {selectedEarning && <div className="financial-settlement-modal-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !busyId) setSelectedEarning(null);
    }}>
      <section ref={payoutModalRef} className="financial-settlement-modal" role="dialog" aria-modal="true" aria-labelledby="delivery-settlement-title" tabIndex={-1}>
        <header className="financial-settlement-modal-heading">
          <div>
            <p className="financial-overview-eyebrow">DELIVERY PARTNER PAYMENT</p>
            <h2 id="delivery-settlement-title">Record payout</h2>
            <p>{selectedEarning.partner.name} · {selectedEarning.earningsCount.toLocaleString()} deliveries</p>
          </div>
          <button type="button" className="quiet" disabled={Boolean(busyId)} onClick={() => setSelectedEarning(null)}>Close</button>
        </header>
        <div className="financial-settlement-modal-summary">
          <span><small>Amount due</small><strong>{formatINR(selectedEarning.amount)}</strong></span>
          <span><small>Payout status</small><strong>Due</strong></span>
        </div>
        <p className="financial-settlement-modal-help">Complete the payment outside ZIVIPLUS, then choose the method and record its reference if available.</p>
        {error && <p className="error" role="alert">{error}</p>}
        <form className="financial-settlement-modal-form" onSubmit={(event) => void recordPayout(event)}>
          <label>Payment method
            <select className="admin-input" value={settlementMethod} onChange={(event) => {
              setSettlementMethod(event.target.value as SettlementMethod);
              setSettlementReference('');
            }}>
              <option value="BANK_TRANSFER">Bank transfer</option>
              <option value="CASH">Cash</option>
            </select>
          </label>
          <label>{settlementMethod === 'CASH' ? 'Cash receipt number (optional)' : 'Bank / UTR reference'}
            <input className="admin-input" autoFocus={settlementMethod === 'BANK_TRANSFER'} required={settlementMethod === 'BANK_TRANSFER'} minLength={settlementMethod === 'BANK_TRANSFER' ? 3 : undefined} maxLength={100} value={settlementReference} onChange={(event) => setSettlementReference(event.target.value)} placeholder={settlementMethod === 'CASH' ? 'Optional receipt number' : 'Enter transfer reference'} />
          </label>
          <label>{settlementMethod === 'CASH' ? 'Cash handover note (optional)' : 'Notes (optional)'}
            <textarea className="admin-input" rows={3} maxLength={500} value={settlementNotes} onChange={(event) => setSettlementNotes(event.target.value)} placeholder={settlementMethod === 'CASH' ? 'Received by or receipt details' : 'Add a note if needed'} />
          </label>
          <footer className="financial-settlement-modal-actions">
            <button type="button" className="quiet" disabled={Boolean(busyId)} onClick={() => setSelectedEarning(null)}>Cancel</button>
            <button type="submit" className="primary" disabled={Boolean(busyId) || (settlementMethod === 'BANK_TRANSFER' && settlementReference.trim().length < 3)}>{busyId ? 'Recording…' : 'Record payout as paid'}</button>
          </footer>
        </form>
      </section>
    </div>}
    {loading ? <p className="muted empty">Loading payouts…</p> : loadError ? <p className="muted empty">Payout history is unavailable until it loads successfully.</p> : payouts.length ? <div className="table-wrap financial-table-wrap"><table className="financial-table delivery-payout-history-table">
      <thead><tr><th>Payout</th><th>Partner</th><th>Amount</th><th>Status</th><th>Payment / reference</th><th>Created</th><th>Actions</th></tr></thead>
      <tbody>{payouts.map((payout) => <tr key={payout.id}>
        <td data-label="Payout">{payout.payoutReference}<small className="financial-cell-note">{payout._count?.earnings || 0} delivery earnings</small></td>
        <td data-label="Partner">{payout.partner?.name || 'Delivery partner'}<small className="financial-cell-note">{payout.partner?.phone || ''}</small></td>
        <td data-label="Amount"><strong>₹{Number(payout.amount).toFixed(2)}</strong></td>
        <td data-label="Status"><span className={`financial-status ${payout.status === 'PAID' ? 'paid' : payout.status === 'FAILED' ? 'failed' : 'pending'}`}>{payout.status}</span></td>
        <td data-label="Payment / reference">{payout.status === 'PAID' ? financialMethodLabel(payout.method || 'BANK_TRANSFER') : '—'}<small className="financial-cell-note">{payout.settlementReference || payout.failureReason || '—'}</small></td>
        <td data-label="Created">{new Date(payout.createdAt).toLocaleDateString()}</td>
        <td data-label="Actions"><div className="financial-payout-actions">
          {!['PAID','FAILED'].includes(payout.status) && <>
            {payout.status !== 'PROCESSING' && <button type="button" disabled={busyId === payout.id} onClick={() => void updatePayout(payout.id, 'process')}>Mark processing</button>}
            <select aria-label={`Payment method for ${payout.payoutReference}`} value={methods[payout.id] || 'BANK_TRANSFER'} onChange={(event) => {
              setMethods((current) => ({ ...current, [payout.id]: event.target.value as SettlementMethod }));
              setReferences((current) => ({ ...current, [payout.id]: '' }));
            }}>
              <option value="BANK_TRANSFER">Bank transfer</option>
              <option value="CASH">Cash</option>
            </select>
            <input aria-label={`${methods[payout.id] === 'CASH' ? 'Cash receipt' : 'Transfer reference'} for ${payout.payoutReference}`} placeholder={methods[payout.id] === 'CASH' ? 'Cash receipt (optional)' : 'Bank / UTR reference'} value={references[payout.id] || ''} onChange={(event) => setReferences((current) => ({ ...current, [payout.id]: event.target.value }))} />
            <button type="button" className="primary" disabled={busyId === payout.id || ((methods[payout.id] || 'BANK_TRANSFER') === 'BANK_TRANSFER' && (references[payout.id]?.trim().length || 0) < 3)} onClick={() => void updatePayout(payout.id, 'settle')}>Record paid</button>
            <input aria-label={`Failure reason for ${payout.payoutReference}`} placeholder="Failure reason" value={failureReasons[payout.id] || ''} onChange={(event) => setFailureReasons((current) => ({ ...current, [payout.id]: event.target.value }))} />
            <button type="button" disabled={busyId === payout.id || !failureReasons[payout.id]?.trim()} onClick={() => void updatePayout(payout.id, 'fail')}>Mark failed</button>
          </>}
        </div></td>
      </tr>)}</tbody>
    </table></div> : <p className="muted empty">No delivery payouts have been created.</p>}
  </section>;
}
