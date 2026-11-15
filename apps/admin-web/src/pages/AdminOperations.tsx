import { useEffect, useRef, useState, type FormEvent } from 'react';
import { formatOrderStatus, orderStatuses } from '../services/order-statuses';
import { InlineIcon } from '../components/InlineIcon';

type Request = <T>(path: string, options?: RequestInit) => Promise<T>;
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
type AuditEvent = { id: string; actorId: string | null; action: string; resourceType: string; resourceId: string | null; createdAt: string };
type DeliveryPerformanceData = {
  partners: Array<{ id: string; name: string; active: boolean; available: boolean; offers: number; accepted: number; acceptanceRate: number | null; completedOrders: number; failedOrders: number; failedAttempts: number; averageAssignmentToDeliveryMinutes: number | null }>;
  unclaimedOrders: Array<{ id: string; publicId: string; status: string; createdAt: string; deliveryReadyAt?: string; address: { area: string; postalCode: string | null } | null; eligiblePartners: Array<{ id: string; name: string }> }>;
};
type DeliverySupportTicket = { id: string; category: string; message: string; status: string; response?: string | null; respondedAt?: string | null; resolvedAt?: string | null; updatedAt: string; createdAt: string; partner: { id: string; name: string; phone: string; user?: { email: string } | null }; resourceId?: string | null; attachments?: Array<{ id: string; fileName: string; mimeType: string; size: number }> };
type CustomerSupportQuery = { id: string; category: string; message: string; status: string; feedback?: string | null; feedbackSentAt?: string | null; resolvedAt?: string | null; createdAt: string; orderId?: string | null; customer: { id: string; name: string | null; phone: string; users?: Array<{ email: string }> } };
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
type Metrics = {
  total: number;
  awaiting: number;
  inDelivery: number;
  delivered: number;
  statusCounts: Array<{ status: string; count: number }>;
  daily: Array<{ day: string; count: number }>;
};
type ServiceAreaChoice = { id: string; name: string; active?: boolean };
type ServiceAreaRecord = {
  id: string; name: string; city: string; locality: string; postalCode: string; active: boolean;
  pharmacies: Array<{ pharmacy: ServiceAreaChoice }>;
  deliveryPartners: Array<{ deliveryPartner: ServiceAreaChoice }>;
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
    const activeTab = new URLSearchParams(window.location.hash.split('?')[1] || '').get('tab');
    return (
      <PrescriptionManagement
        request={request}
        openOrder={openOrder}
        navigate={navigate}
        onWorkflowCountsChange={onWorkflowCountsChange}
        view={page === 'Pharmacy Quotations' ? 'quotations' : 'requests'}
        initialTab={page === 'Pharmacy Quotations'
          ? activeTab === 'DELIVERY' ? 'DELIVERY' : 'QUOTATION'
          : 'UNASSIGNED'}
      />
    );
  }
  if (page === 'Financials') return <FinancialsHome navigate={navigate} />;
  if (['Transactions', 'Pharmacy Settlements', 'Delivery Settlements', 'Refunds', 'Refunds & Cancellations'].includes(page)) {
    return <FinancialManagement request={request} openOrder={openOrder} navigate={navigate} view={page === 'Refunds & Cancellations' ? 'Refunds' : page} />;
  }
  if (page === 'Service Areas') return <ServiceAreaManagement request={request} />;
  if (page === 'Notification history') return <NotificationHistory request={request} openNotification={openNotification} />;
  if (page === 'Masters') return <MastersHome navigate={navigate} />;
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
  if (page === 'Reports') return <Reports request={request} />;
  if (page === 'Audit log') return <AuditLog request={request} />;
  if (page === 'Delivery partner performance') return <DeliveryPartnerPerformance request={request} navigate={navigate} />;
  if (page === 'Delivery assignments') return <DeliveryAssignments request={request} onWorkflowCountsChange={onWorkflowCountsChange} />;
  if (page === 'Support queries') return <SupportQueries request={request} />;
  return null;
}

function ServiceAreaManagement({ request }: { request: Request }) {
  const [areas, setAreas] = useState<ServiceAreaRecord[]>([]);
  const [pharmacies, setPharmacies] = useState<DirectoryRecord[]>([]);
  const [partners, setPartners] = useState<DirectoryRecord[]>([]);
  const [draft, setDraft] = useState<{ id?: string; name: string; city: string; locality: string; postalCode: string; active: boolean; pharmacyIds: string[]; deliveryPartnerIds: string[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [areaRows, pharmacyRows, partnerRows] = await Promise.all([
        request<ServiceAreaRecord[]>('/admin/service-areas'),
        request<DirectoryRecord[]>('/admin/pharmacies'),
        request<DirectoryRecord[]>('/admin/delivery-partners'),
      ]);
      setAreas(areaRows);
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
    setDraft({ name: '', city: '', locality: '', postalCode: '', active: true, pharmacyIds: [], deliveryPartnerIds: [] });
  }
  function startEdit(area: ServiceAreaRecord) {
    setError('');
    setNotice('');
    setDraft({
      id: area.id, name: area.name, city: area.city, locality: area.locality, postalCode: area.postalCode, active: area.active,
      pharmacyIds: area.pharmacies.map(({ pharmacy }) => pharmacy.id),
      deliveryPartnerIds: area.deliveryPartners.map(({ deliveryPartner }) => deliveryPartner.id),
    });
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const { id, ...body } = draft;
      const saved = await request<ServiceAreaRecord>(id ? `/admin/service-areas/${id}` : '/admin/service-areas', {
        method: id ? 'PATCH' : 'POST',
        body: JSON.stringify(body),
      });
      setNotice(`${saved.name} service area ${id ? 'updated' : 'created'}.`);
      setDraft(null);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save service area.');
    } finally {
      setBusy(false);
    }
  }
  async function toggleActive(area: ServiceAreaRecord) {
    setError('');
    setNotice('');
    try {
      await request(`/admin/service-areas/${area.id}`, { method: 'PATCH', body: JSON.stringify({ active: !area.active }) });
      setNotice(`${area.name} ${area.active ? 'deactivated' : 'activated'}.`);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update service area.');
    }
  }
  function toggleAssignment(field: 'pharmacyIds' | 'deliveryPartnerIds', id: string) {
    setDraft((current) => {
      if (!current) return current;
      const ids = current[field];
      return { ...current, [field]: ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id] };
    });
  }
  function assignmentPicker(title: string, field: 'pharmacyIds' | 'deliveryPartnerIds', records: Array<{ id: string; name: string; active?: boolean }>) {
    return <fieldset className="service-area-assignment">
      <legend>{title}</legend>
      {records.length ? <div className="service-area-assignment-list">{records.map((record) => <label key={record.id}>
        <input type="checkbox" checked={draft?.[field].includes(record.id) || false} onChange={() => toggleAssignment(field, record.id)} />
        <span>{record.name}{record.active === false ? ' · inactive' : ''}</span>
      </label>)}</div> : <p className="muted">No records available.</p>}
    </fieldset>;
  }
  return <section className="workspace service-area-management">
    <header className="support-section-heading">
      <p>Define coverage by city, locality, and PIN code, then link it to pharmacies and delivery partners.</p>
    </header>
    {error && <p className="error" role="alert">{error}</p>}
    {notice && <p className="success" role="status">{notice}</p>}
    {!draft && <div className="service-area-toolbar"><span>{areas.length} service areas configured</span><button type="button" className="primary" onClick={startCreate}>Add service area</button></div>}
    {draft && <form className="service-area-form panel" onSubmit={(event) => void save(event)}>
      <header><div><h3>{draft.id ? 'Edit service area' : 'Create service area'}</h3><p>Choose the network members serving this location.</p></div><button type="button" className="quiet" onClick={() => setDraft(null)}>Close</button></header>
      <div className="service-area-fields">
        <label>Area name<input className={inputClass} required minLength={2} maxLength={120} value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></label>
        <label>City<input className={inputClass} required minLength={2} maxLength={100} value={draft.city} onChange={(event) => setDraft({ ...draft, city: event.target.value })} /></label>
        <label>Locality<input className={inputClass} required minLength={2} maxLength={100} value={draft.locality} onChange={(event) => setDraft({ ...draft, locality: event.target.value })} /></label>
        <label>PIN code<input className={inputClass} required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={draft.postalCode} onChange={(event) => setDraft({ ...draft, postalCode: event.target.value.replace(/\D/g, '').slice(0, 6) })} /></label>
      </div>
      <div className="service-area-assignment-grid">
        {assignmentPicker('Pharmacies', 'pharmacyIds', pharmacies)}
        {assignmentPicker('Delivery partners', 'deliveryPartnerIds', partners)}
      </div>
      <div className="actions"><button type="button" className="quiet" onClick={() => setDraft(null)}>Cancel</button><button className="primary" disabled={busy}>{busy ? 'Saving…' : draft.id ? 'Save changes' : 'Create service area'}</button></div>
    </form>}
    {loading ? <p className="muted" role="status">Loading service areas…</p> : areas.length ? <div className="service-area-list">{areas.map((area) => <article className="service-area-card panel" key={area.id}>
      <div className="service-area-card-heading"><div><span className="service-area-location">{area.city} · {area.postalCode}</span><h3>{area.name}</h3><p>{area.locality}</p></div><span className={`service-area-state${area.active ? ' active' : ''}`}>{area.active ? 'Active' : 'Inactive'}</span></div>
      <div className="service-area-assigned-summary">
        <span><strong>{area.pharmacies.length}</strong> pharmacies</span><span><strong>{area.deliveryPartners.length}</strong> delivery partners</span>
      </div>
      <div className="service-area-card-actions"><button type="button" className="quiet" onClick={() => startEdit(area)}>Edit coverage</button><button type="button" className="quiet" onClick={() => void toggleActive(area)}>{area.active ? 'Deactivate' : 'Activate'}</button></div>
    </article>)}</div> : <p className="panel muted empty">No service areas have been configured yet.</p>}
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
    {notice && <p className="success" role="status">{notice}</p>}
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
      ] as const).map(([value, label, count]) => <button key={value} type="button" role="tab" aria-selected={filter === value} className={filter === value ? 'active' : ''} onClick={() => setFilter(value)}>{label}<span>{count}</span></button>)}
    </div>}
    {loading ? <p className="muted" role="status">Loading cancellation records…</p> : visibleOrders.length ? <div className="refund-order-list">{visibleOrders.map((order) => {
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

function MastersHome({ navigate }: { navigate: (page: string) => void }) {
  const masters = [
    { title: 'Customers', description: 'Browse and manage customer records.', action: 'Open customers', page: 'Customers' },
    { title: 'Pharmacies', description: 'Manage pharmacy access and pharmacy records.', action: 'Open pharmacies', page: 'Pharmacies' },
    { title: 'Delivery partners', description: 'Manage delivery partner access and records.', action: 'Open delivery partners', page: 'Delivery partners' },
    { title: 'Service Areas', description: 'Define city, locality, and PIN coverage for the care network.', action: 'Manage service areas', page: 'Service Areas' },
  ];
  return <section className="workspace">
    <header className="support-section-heading">
      <p>Choose a directory to manage.</p>
    </header>
    <div className="admin-partner-operation-cards admin-master-cards">
      {masters.map((master) => <button key={master.page} type="button" className="admin-partner-operation-card" onClick={() => navigate(master.page)}>
        <span className="admin-partner-operation-copy"><strong>{master.title}</strong><small>{master.description}</small></span>
        <span className="admin-partner-operation-action">{master.action} <span aria-hidden="true">→</span></span>
      </button>)}
    </div>
  </section>;
}

function FinancialsHome({ navigate }: { navigate: (page: string) => void }) {
  const sections = [
    { title: 'Transactions', description: 'Review payment activity and order transaction records.', action: 'View transactions', page: 'Transactions' },
    { title: 'Pharmacy settlements', description: 'Record and review payments owed to pharmacies.', action: 'Manage settlements', page: 'Pharmacy Settlements' },
    { title: 'Delivery settlements', description: 'Review delivery earnings and payout batches.', action: 'Manage payouts', page: 'Delivery Settlements' },
    { title: 'Refunds and cancellations', description: 'Review cancelled orders and record refund outcomes.', action: 'Review refunds', page: 'Refunds' },
  ];
  return <section className="workspace">
    <header className="support-section-heading"><p>Choose a financial workflow to continue.</p></header>
    <div className="admin-partner-operation-cards financial-workflow-cards">
      {sections.map((section) => <button key={section.page} type="button" className="admin-partner-operation-card" onClick={() => navigate(section.page)}>
        <span className="admin-partner-operation-copy"><strong>{section.title}</strong><small>{section.description}</small></span>
        <span className="admin-partner-operation-action">{section.action} <span aria-hidden="true">→</span></span>
      </button>)}
    </div>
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
    <header className="support-section-heading">
      <p>Browse previous admin notifications and open the related record.</p>
    </header>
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
    <header className="support-section-heading">
      <p>Choose an operation to manage {pharmacy ? 'pharmacies' : 'delivery partners'}.</p>
    </header>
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
  const params = new URLSearchParams(window.location.hash.split('?')[1] || '');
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

function SupportQueries({ request }: { request: Request }) {
  const [customers, setCustomers] = useState<CustomerSupportQuery[]>([]);
  const [partners, setPartners] = useState<DeliverySupportTicket[]>([]);
  const [section, setSection] = useState<'customers' | 'partners' | null>(() => {
    const params = new URLSearchParams(window.location.hash.split('?')[1] || '');
    const selectedSection = params.get('section');
    return selectedSection === 'customers' || selectedSection === 'partners' ? selectedSection : null;
  });
  const [queryId, setQueryId] = useState(() => new URLSearchParams(window.location.hash.split('?')[1] || '').get('queryId') || '');
  const [statusGroup, setStatusGroup] = useState<'unresolved' | 'resolved'>(() => new URLSearchParams(window.location.hash.split('?')[1] || '').get('statusGroup') === 'resolved' ? 'resolved' : 'unresolved');
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const load = async (requestedQueryId = queryId) => {
    setLoading(true);
    try {
      const queryParam = requestedQueryId ? `?id=${encodeURIComponent(requestedQueryId)}` : '';
      const [customerQueries, partnerQueries] = await Promise.all([
        request<CustomerSupportQuery[]>(`/admin/customer-support${queryParam}`),
        request<DeliverySupportTicket[]>(`/admin/delivery-support${queryParam}`),
      ]);
      setCustomers(customerQueries);
      setPartners(partnerQueries);
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load support queries');
    } finally {
      setLoading(false);
    }
  };
  async function updateCustomerQuery(query: CustomerSupportQuery, status: 'OPEN' | 'RESOLVED') {
    setBusyId(query.id);
    setError('');
    try {
      const feedback = responses[query.id]?.trim();
      await request(`/admin/customer-support/${query.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ status, ...(feedback ? { feedback } : {}) }),
      });
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update customer support query');
    } finally {
      setBusyId('');
    }
  }
  async function update(ticket: DeliverySupportTicket, status: 'IN_PROGRESS' | 'RESOLVED') {
    setBusyId(ticket.id);
    setError('');
    try {
      const response = responses[ticket.id]?.trim();
      await request(`/admin/delivery-support/${ticket.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ status, ...(response ? { response } : {}) }),
      });
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update support ticket');
    } finally {
      setBusyId('');
    }
  }
  async function openPartnerSupportAttachment(ticket: DeliverySupportTicket, attachment: NonNullable<DeliverySupportTicket['attachments']>[number]) {
    const preview = window.open('about:blank', '_blank');
    try {
      const token = localStorage.getItem('medigo-token') || sessionStorage.getItem('medigo-token');
      const response = await fetch(
        `${apiUrl}/admin/delivery-support/${encodeURIComponent(ticket.id)}/attachments/${encodeURIComponent(attachment.id)}`,
        { headers: token ? { authorization: `Bearer ${token}` } : {} },
      );
      if (!response.ok) throw new Error('Could not open this support attachment.');
      const url = URL.createObjectURL(await response.blob());
      if (preview) { preview.opener = null; preview.location.href = url; }
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (cause) {
      preview?.close();
      setError(cause instanceof Error ? cause.message : 'Could not open this support attachment.');
    }
  }
  function openSection(nextSection: 'customers' | 'partners', nextStatusGroup: 'unresolved' | 'resolved' = 'unresolved') {
    const hash = `#support-queries?section=${nextSection}&statusGroup=${nextStatusGroup}`;
    window.history.pushState({ ...window.history.state, supportSection: nextSection }, '', hash);
    setSection(nextSection);
    setStatusGroup(nextStatusGroup);
  }
  function selectStatusGroup(nextStatusGroup: 'unresolved' | 'resolved') {
    if (!section) return;
    const hash = `#support-queries?section=${section}&statusGroup=${nextStatusGroup}`;
    window.history.pushState({ ...window.history.state, supportSection: section }, '', hash);
    setStatusGroup(nextStatusGroup);
  }
  function backToSections() {
    if (window.history.state?.supportSection) {
      window.history.back();
      return;
    }
    window.history.replaceState(null, '', '#support-queries');
    setSection(null);
    setQueryId('');
    setStatusGroup('unresolved');
  }
  function clearSelectedQuery() {
    const hash = `#support-queries?section=${section}&statusGroup=${statusGroup}`;
    window.history.replaceState(null, '', hash);
    setQueryId('');
    void load('');
  }
  useEffect(() => {
    void load();
    const restoreSectionFromLocation = () => {
      const params = new URLSearchParams(window.location.hash.split('?')[1] || '');
      const selectedSection = params.get('section');
      const selectedQueryId = params.get('queryId') || '';
      setSection(selectedSection === 'customers' || selectedSection === 'partners' ? selectedSection : null);
      setQueryId(selectedQueryId);
      setStatusGroup(params.get('statusGroup') === 'resolved' ? 'resolved' : 'unresolved');
      void load(selectedQueryId);
    };
    window.addEventListener('popstate', restoreSectionFromLocation);
    window.addEventListener('hashchange', restoreSectionFromLocation);
    return () => {
      window.removeEventListener('popstate', restoreSectionFromLocation);
      window.removeEventListener('hashchange', restoreSectionFromLocation);
    };
  }, []);
  const matchesStatusGroup = (status: string) => (status.toUpperCase() === 'RESOLVED') === (statusGroup === 'resolved');
  const visibleCustomers = [...customers].filter((query) => (queryId ? query.id === queryId : matchesStatusGroup(query.status))).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const visiblePartners = [...partners].filter((ticket) => (queryId ? ticket.id === queryId : matchesStatusGroup(ticket.status))).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return <section className="workspace">
    {error && <p className="error" role="alert">{error}</p>}
    {loading && <p className="muted" role="status">Loading support queries...</p>}
    {!section && <div className="support-query-cards">
      <button type="button" className="support-query-card" onClick={() => openSection('customers')} disabled={loading}>
        <span className="support-query-card-top"><span className="support-query-card-icon"><InlineIcon name="mail" size={19} /></span><span className="support-query-card-copy"><strong>Customer queries</strong><small>Help &amp; support requests from customers</small></span>
        <span className="support-query-card-count">{customers.length}</span></span>
        <span className="support-query-card-action">View customer queries <span aria-hidden="true">→</span></span>
      </button>
      <button type="button" className="support-query-card" onClick={() => openSection('partners')} disabled={loading}>
        <span className="support-query-card-top"><span className="support-query-card-icon"><InlineIcon name="truck" size={19} /></span><span className="support-query-card-copy"><strong>Delivery partner queries</strong><small>Support tickets raised by delivery partners</small></span>
        <span className="support-query-card-count">{partners.length}</span></span>
        <span className="support-query-card-action">View delivery partner queries <span aria-hidden="true">→</span></span>
      </button>
    </div>}
    {section && <button type="button" className="support-query-back" onClick={queryId ? clearSelectedQuery : backToSections}>{queryId ? `← Back to ${section === 'customers' ? 'customer' : 'delivery partner'} queries` : '← Back to query types'}</button>}
    {section && <header className="support-section-heading">
      <h2>{section === 'customers' ? 'Customer queries' : 'Delivery partner queries'}</h2>
      <p>{section === 'customers' ? 'Requests submitted from the customer Help & Support page.' : 'Requests submitted by delivery partners, with response and resolution controls.'}</p>
    </header>}
    {section && !queryId && <div className="support-status-tabs" role="tablist" aria-label="Filter support queries by resolution status">
      <button type="button" role="tab" aria-selected={statusGroup === 'unresolved'} className={statusGroup === 'unresolved' ? 'active' : ''} onClick={() => selectStatusGroup('unresolved')}>Unresolved <span>{(section === 'customers' ? customers : partners).filter((query) => query.status.toUpperCase() !== 'RESOLVED').length}</span></button>
      <button type="button" role="tab" aria-selected={statusGroup === 'resolved'} className={statusGroup === 'resolved' ? 'active' : ''} onClick={() => selectStatusGroup('resolved')}>Resolved <span>{(section === 'customers' ? customers : partners).filter((query) => query.status.toUpperCase() === 'RESOLVED').length}</span></button>
    </div>}
    {!loading && section === 'customers' && (visibleCustomers.length ? <div className="support-ticket-list">{visibleCustomers.map((query) => <article className="support-ticket-card" key={query.id}>
      <header className="support-ticket-header">
        <div><span className="support-ticket-kicker">CUSTOMER QUERY</span><h2>{query.category.replaceAll('_', ' ')}</h2></div>
        <span className={`support-ticket-status ${query.status.toLowerCase().replaceAll('_', '-')}`}>{query.status.replaceAll('_', ' ')}</span>
      </header>
      <div className="support-ticket-details">
        <div><span>Customer</span><strong>{query.customer.name || 'Name not provided'}</strong></div>
        <div><span>Phone</span><strong>{query.customer.phone}</strong></div>
        <div><span>Submitted</span><strong>{new Date(query.createdAt).toLocaleString()}</strong></div>
        <div><span>Order reference</span><strong>{query.orderId || 'Not linked to an order'}</strong></div>
        <div><span>Query ID</span><strong>{query.id}</strong></div>
        <div><span>Customer ID</span><strong>{query.customer.id}</strong></div>
        {query.customer.users?.map((user) => <div key={user.email}><span>Email</span><strong>{user.email}</strong></div>)}
      </div>
      <div className="support-ticket-message"><span>Message</span><p>{query.message}</p></div>
      {query.feedback && <div className="support-ticket-message previous-response"><span>Feedback sent{query.feedbackSentAt ? ` · ${new Date(query.feedbackSentAt).toLocaleString()}` : ''}</span><p>{query.feedback}</p></div>}
      <div className="support-ticket-reply">
        <label htmlFor={`customer-support-feedback-${query.id}`}>Feedback to customer</label>
        <textarea id={`customer-support-feedback-${query.id}`} value={responses[query.id] ?? query.feedback ?? ''} onChange={(event) => setResponses((current) => ({ ...current, [query.id]: event.target.value }))} maxLength={500} placeholder="Write feedback for the customer..." />
        <div className="actions">
          <button disabled={busyId === query.id} onClick={() => void updateCustomerQuery(query, query.status === 'RESOLVED' ? 'RESOLVED' : 'OPEN')}>Save feedback</button>
          {query.status === 'RESOLVED'
            ? <button className="primary" disabled={busyId === query.id} onClick={() => void updateCustomerQuery(query, 'OPEN')}>Reopen query</button>
            : <button className="primary" disabled={busyId === query.id} onClick={() => void updateCustomerQuery(query, 'RESOLVED')}>Resolve query</button>}
        </div>
      </div>
    </article>)}</div> : <div className="panel">{queryId ? 'Customer support query not found.' : `No ${statusGroup} customer support queries.`}</div>)}
    {!loading && section === 'partners' && (visiblePartners.length ? <div className="support-ticket-list">{visiblePartners.map((ticket) => <article className="support-ticket-card" key={ticket.id}>
      <header className="support-ticket-header">
        <div><span className="support-ticket-kicker">DELIVERY PARTNER QUERY</span><h2>{ticket.category.replaceAll('_', ' ')}</h2></div>
        <span className={`support-ticket-status ${ticket.status.toLowerCase().replaceAll('_', '-')}`}>{ticket.status.replaceAll('_', ' ')}</span>
      </header>
      <div className="support-ticket-details">
        <div><span>Delivery partner</span><strong>{ticket.partner.name || 'Name not provided'}</strong></div>
        <div><span>Phone</span><strong>{ticket.partner.phone}</strong></div>
        {ticket.partner.user?.email && <div><span>Email</span><strong>{ticket.partner.user.email}</strong></div>}
        <div><span>Submitted</span><strong>{new Date(ticket.createdAt).toLocaleString()}</strong></div>
        <div><span>Order reference</span><strong>{ticket.resourceId || 'Not linked to an order'}</strong></div>
        <div><span>Query ID</span><strong>{ticket.id}</strong></div>
        <div><span>Partner ID</span><strong>{ticket.partner.id}</strong></div>
        {ticket.respondedAt && <div><span>Responded</span><strong>{new Date(ticket.respondedAt).toLocaleString()}</strong></div>}
        {ticket.resolvedAt && <div><span>Resolved</span><strong>{new Date(ticket.resolvedAt).toLocaleString()}</strong></div>}
        <div><span>Last updated</span><strong>{new Date(ticket.updatedAt).toLocaleString()}</strong></div>
      </div>
      <div className="support-ticket-message"><span>Message</span><p>{ticket.message}</p></div>
      {!!ticket.attachments?.length && <div className="support-ticket-message">
        <span>Attachments</span>
        <div className="support-ticket-attachments">
          {ticket.attachments.map((attachment) => <button key={attachment.id} type="button" onClick={() => void openPartnerSupportAttachment(ticket, attachment)}>
            {attachment.fileName} <small>({(attachment.size / (1024 * 1024)).toFixed(1)} MB)</small>
          </button>)}
        </div>
      </div>}
      {ticket.response && <div className="support-ticket-message previous-response"><span>Previous response</span><p>{ticket.response}</p></div>}
      {ticket.status !== 'RESOLVED' && <div className="support-ticket-reply">
        <label htmlFor={`support-response-${ticket.id}`}>Your response</label>
        <textarea id={`support-response-${ticket.id}`} value={responses[ticket.id] ?? ticket.response ?? ''} onChange={(event) => setResponses((current) => ({ ...current, [ticket.id]: event.target.value }))} maxLength={2000} placeholder="Write a response to the delivery partner..." />
        <div className="actions"><button disabled={busyId === ticket.id} onClick={() => void update(ticket, 'IN_PROGRESS')}>Save response</button><button className="primary" disabled={busyId === ticket.id} onClick={() => void update(ticket, 'RESOLVED')}>Resolve ticket</button></div>
      </div>}
    </article>)}</div> : <div className="panel">{queryId ? 'Delivery partner support query not found.' : `No ${statusGroup} delivery partner support queries.`}</div>)}
  </section>;
}

function DeliveryDisputes({ request }: { request: Request }) {
  const [disputes, setDisputes] = useState<DeliveryEarningsDispute[]>([]);
  const [selectedId, setSelectedId] = useState(() => new URLSearchParams(window.location.hash.split('?')[1] || '').get('disputeId') || '');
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
    window.history.replaceState(null, '', '#delivery-disputes');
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
      setSelectedId(new URLSearchParams(window.location.hash.split('?')[1] || '').get('disputeId') || '');
    };
    window.addEventListener('popstate', restoreSelectedDispute);
    window.addEventListener('hashchange', restoreSelectedDispute);
    return () => {
      window.removeEventListener('popstate', restoreSelectedDispute);
      window.removeEventListener('hashchange', restoreSelectedDispute);
    };
  }, []);

  const visibleDisputes = selectedId ? disputes.filter((dispute) => dispute.id === selectedId) : disputes;
  return <section className="workspace">
    <header className="support-section-heading">
      <p>Review the partner's dispute and record its resolution.</p>
    </header>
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
  const [currentEmail, setCurrentEmail] = useState('');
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
      const token = localStorage.getItem('medigo-token') || sessionStorage.getItem('medigo-token');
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
      setEmailVerification({ email, token: result.verificationToken, sent: true });
    } catch (cause) {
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
      const partnerId = new URLSearchParams(window.location.hash.split('?')[1] || '').get('partnerId') || '';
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
    if (!window.confirm(`Confirm that you checked ${record.name}'s pharmacy license with an official source?`)) return;
    setError('');
    try {
      await request(`/admin/pharmacies/${encodeURIComponent(record.id)}/verify-license`, { method: 'POST' });
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not verify pharmacy license');
    }
  }

  return (
    <section className={isCreatePage ? 'partner-create-page' : 'panel admin-panel'}>
      {isCreatePage ? <header className="partner-create-page-heading">
    <button type="button" className="quiet" onClick={() => navigate(page)}>← Back to {page.toLowerCase()}</button>
    <span className="eyebrow">PARTNER NETWORK</span>
    <h2>Create a {pharmacy ? 'pharmacy' : 'delivery partner'} profile</h2>
    <p>Enter the required details and verify the mobile number to add a new partner.</p>
      </header> : <div className="admin-toolbar">
    <input className={inputClass} aria-label={`Search ${page.toLowerCase()}`} placeholder="Search by name or phone" value={query} onChange={(event) => setQuery(event.target.value)} />
    <button className="primary" onClick={() => navigate(pharmacy ? 'Add pharmacy' : 'Add delivery partner')}>Add {pharmacy ? 'pharmacy' : 'partner'}</button>
      </div>}
      {error && <p className="error">{error}</p>}
      {editor && (
        <div className={isCreatePage ? 'partner-create-layout' : undefined}>
        <form className={`admin-editor onboarding-form${isSimpleProfileEdit ? ' partner-edit-simple' : ''}`} noValidate onSubmit={(event) => isSimpleProfileEdit || formStep >= steps.length - 1 ? void save(event) : continueForm(event)}>
          <header className="onboarding-header">
            <div>
              <p className="eyebrow">{editor === 'new' ? 'NEW NETWORK PROFILE' : 'PROFILE DETAILS'}</p>
              <h3>{editor === 'new' ? 'Add' : 'Edit'} {pharmacy ? 'pharmacy' : 'delivery partner'}</h3>
              <p className="muted">{isSimpleProfileEdit ? `Update the ${pharmacy ? 'pharmacy' : 'delivery partner'} details below, then save your changes.` : `Complete each section to create the profile. You can revisit completed sections before saving.`}</p>
            </div>
            <button type="button" className="onboarding-close" aria-label="Close form" onClick={() => { setEditor(null); setError(''); if (isCreatePage) navigate(page); }}>×</button>
          </header>
          {!isSimpleProfileEdit && <nav className="onboarding-steps" aria-label="Profile form progress">
            {steps.map((step, index) => (
              <button type="button" className={'onboarding-step' + (formStep === index ? ' active' : '') + (formStep > index ? ' complete' : '')} key={step.title} aria-current={formStep === index ? 'step' : undefined} disabled={index > formStep} onClick={() => setFormStep(index)}>
                <span className="onboarding-step-number">{formStep > index ? <InlineIcon name="check" size={14} /> : index + 1}</span>
                <span><strong>{step.title}</strong><small>{step.caption}</small></span>
              </button>
            ))}
          </nav>}
          {!isSimpleProfileEdit && <div className="onboarding-progress" role="progressbar" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={formStep + 1}>
            <span style={{ width: `${((formStep + 1) / steps.length) * 100}%` }} />
          </div>}
          <div className="onboarding-form-body">
            {!isSimpleProfileEdit && <p className="onboarding-note"><span className="onboarding-secure-icon" aria-hidden="true"><InlineIcon name="check" size={14} /></span> Sensitive identity numbers are encrypted before storage. New delivery partner applications require PDF, JPG, or PNG document scans up to 5 MB each. Payout details can be added later if needed.</p>}
            {pharmacy ? <>
              <section className="onboarding-step-panel" data-onboarding-step="0" hidden={!isSimpleProfileEdit && formStep !== 0}>
                <div className="onboarding-section-heading"><span>01</span><div><h4>Business and contact</h4><p>Tell us how this pharmacy will appear in the MediGo network.</p></div></div>
                <div className="onboarding-fields">
                  <label>Outlet name<input className={inputClass} name="name" required maxLength={160} defaultValue={editor === 'new' ? '' : editor.name} /></label>
                  <label>Legal business name<input className={inputClass} name="legalName" required maxLength={160} defaultValue={editor === 'new' ? '' : editor.legalName || ''} /></label>
                  <label>Owner / authorized contact<input className={inputClass} name="ownerName" required maxLength={120} defaultValue={editor === 'new' ? '' : editor.ownerName || ''} /></label>
                  <label>Contact phone<input className={inputClass} name="phone" type="tel" required autoComplete="tel" placeholder="+91 98765 43210" defaultValue={editor === 'new' ? '' : editor.phone || ''} onChange={() => setDuplicateNotice('')} onBlur={(event) => { if (!pharmacy && isNew) void checkDeliveryPhone(event.currentTarget.value); }} /></label>
                  <label className="wide">Business email<input className={inputClass} name="contactEmail" type="email" required autoComplete="off" placeholder="name@pharmacy.com" defaultValue={editor === 'new' ? '' : editor.contactEmail || ''} onChange={(event) => { const email = event.currentTarget.value.trim().toLowerCase(); setCurrentEmail(email); setEmailVerification((current) => current.email === email ? current : { email: '', token: '', sent: false }); setOtpCode(''); }} /></label>
                  {emailVerificationRequired && <div className="onboarding-email-verification">
                    <button type="button" disabled={otpBusy} onClick={(event) => { const form = event.currentTarget.form; if (form) void sendEmailOtp(form); }}>{otpBusy ? 'Sending…' : emailVerification.sent ? 'Resend email code' : 'Send code to email'}</button>
                    {emailVerification.sent && <>
                      <label>6-digit verification code<input className={inputClass} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={otpCode} onChange={(event) => setOtpCode(event.currentTarget.value)} /></label>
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
                      <label>6-digit verification code<input className={inputClass} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={otpCode} onChange={(event) => setOtpCode(event.currentTarget.value)} /></label>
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
        {isCreatePage && <aside className="partner-create-aside">
          <section className="partner-aside-card partner-current-step" aria-live="polite">
            <span className="partner-aside-kicker">YOU'RE ON</span>
            <span className="partner-aside-step">{String(formStep + 1).padStart(2, '0')} <span>/{String(steps.length).padStart(2, '0')}</span></span>
            <h3>{steps[formStep].title}</h3>
            <p>{steps[formStep].caption}. Complete this section, then continue to the next step.</p>
            <div className="partner-aside-progress"><span style={{ width: `${((formStep + 1) / steps.length) * 100}%` }} /></div>
            <small>{Math.round(((formStep + 1) / steps.length) * 100)}% complete</small>
          </section>
          <section className="partner-aside-card">
            <span className="partner-aside-icon" aria-hidden="true"><InlineIcon name="check" size={16} /></span>
            <h3>Before you begin</h3>
            <ul>
              <li>Check the contact email inbox for a verification code.</li>
              <li>Have your business or identity details ready to enter.</li>
              <li>Bank and payout information is not required.</li>
            </ul>
          </section>
          <section className="partner-aside-secure">
            <span aria-hidden="true">●</span>
            <p><strong>Your information is protected</strong><br />Sensitive identity numbers are encrypted before storage. Only document references are collected here.</p>
          </section>
        </aside>}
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
        <section className="registration-dialog" role="alertdialog" aria-modal="true" aria-labelledby="registration-dialog-title" aria-describedby="registration-dialog-message">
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
    if (!window.confirm(`Are you sure you want to remove "${medicine.name}"? This will soft delete and deactivate it.`)) return;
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

function Reports({ request }: { request: Request }) {
  const today = new Date();
  const prior = new Date(today);
  prior.setDate(prior.getDate() - 29);
  const [from, setFrom] = useState(prior.toISOString().slice(0, 10));
  const [to, setTo] = useState(today.toISOString().slice(0, 10));
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function load(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    setBusy(true);
    setError('');
    try {
      setMetrics(await request<Metrics>(`/admin/metrics?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load report');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { void load(); }, []);

  const maxStatusCount = (metrics?.statusCounts || []).reduce((max, item) => Math.max(max, item.count), 1);
  const maxDailyCount = (metrics?.daily || []).reduce((max, item) => Math.max(max, item.count), 1);
  const reportMetrics = metrics ? [
    { label: 'Total orders', value: metrics.total, detail: 'Orders in this period', icon: 'file' as const, tone: 'total' },
    { label: 'Awaiting action', value: metrics.awaiting, detail: 'Needs operational review', icon: 'alert' as const, tone: 'awaiting' },
    { label: 'In delivery', value: metrics.inDelivery, detail: 'Currently out for delivery', icon: 'report' as const, tone: 'delivery' },
    { label: 'Delivered', value: metrics.delivered, detail: 'Successfully completed', icon: 'check' as const, tone: 'delivered' },
  ] : [];

  return <div>
    <section className="panel admin-panel reports-panel">
      <div className="reports-heading">
        <div className="reports-title">
          <span className="reports-title-icon"><InlineIcon name="report" size={19} /></span>
          <div><p className="reports-eyebrow">FULFILLMENT ANALYTICS</p><h2>Fulfillment overview</h2><p className="muted">Order volume and delivery progress for your selected period.</p></div>
        </div>
        <form className="admin-toolbar report-filters" onSubmit={load}>
          <label>From<input className={inputClass} type="date" required value={from} onChange={(event) => setFrom(event.target.value)} /></label>
          <label>To<input className={inputClass} type="date" required value={to} onChange={(event) => setTo(event.target.value)} /></label>
          <button className="primary report-apply-button" disabled={busy}>{busy ? 'Updating…' : 'Apply range'}</button>
        </form>
      </div>
      {error && <p className="error">{error}</p>}
      {metrics && <>
        <div className="metrics report-metrics" aria-label="Fulfillment summary">
          {reportMetrics.map((item) => <article className={`metric report-metric report-metric-${item.tone}`} key={item.label}>
            <div className="report-metric-heading"><span>{item.label}</span><i className="report-metric-icon"><InlineIcon name={item.icon} size={16} /></i></div>
            <strong>{item.value}</strong>
            <small>{item.detail}</small>
          </article>)}
        </div>
        <div className="report-grid">
          <section className="chart-card">
            <div className="chart-heading"><div><h3>Orders by status</h3><p>Current order distribution</p></div><span className="chart-total">{metrics.total} total</span></div>
            {metrics.statusCounts.length ? <div className="status-chart" role="list" aria-label="Order counts by status">
              {[...metrics.statusCounts].sort((a, b) => b.count - a.count).map((item) => {
                const width = Math.max(3, (item.count / maxStatusCount) * 100);
                const share = metrics.total ? Math.round((item.count / metrics.total) * 100) : 0;
                return <div className="status-chart-row" key={item.status} role="listitem" aria-label={`${formatOrderStatus(item.status)}: ${item.count} orders`}>
                  <div className="status-chart-label"><span>{formatOrderStatus(item.status)}</span><strong>{item.count}<small>{share}%</small></strong></div>
                  <div className="status-track"><span className={`status-fill status-fill-${item.status.toLowerCase().replaceAll('_', '-')}`} style={{ width: `${width}%` }} /></div>
                </div>;
              })}
            </div> : <p className="chart-empty">No status data for this period.</p>}
          </section>
          <section className="chart-card volume-card">
            <div className="chart-heading"><div><h3>Daily order volume</h3><p>Orders created during the selected period</p></div><span className="chart-total">{metrics.daily.length} active days</span></div>
            {metrics.daily.length ? <div className="volume-chart-scroll">
              <div
                className="volume-chart"
                role="list"
                aria-label="Orders per day"
                style={{
                  gridTemplateColumns: `repeat(${metrics.daily.length}, minmax(52px, 1fr))`,
                  minWidth: metrics.daily.length > 12 ? `${metrics.daily.length * 52}px` : '100%',
                }}
              >
                {metrics.daily.map((item) => {
                  const height = Math.max(4, (item.count / (maxDailyCount * 1.15)) * 100);
                  const day = new Date(`${item.day}T12:00:00`);
                  const label = day.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
                  return <div className="volume-bar-column" key={item.day} role="listitem" aria-label={`${label}: ${item.count} orders`}>
                    <div className="volume-bar-track">
                      <span className="volume-bar-value" style={{ bottom: `calc(${height}% + 7px)` }}>{item.count}</span>
                      <span className="volume-bar" style={{ height: `${height}%` }} title={`${label}: ${item.count} ${item.count === 1 ? 'order' : 'orders'}`} />
                    </div>
                    <time dateTime={item.day}>{label}</time>
                  </div>;
                })}
              </div>
            </div> : <p className="chart-empty">No orders were created during this period.</p>}
          </section>
        </div>
      </>}
    </section>
  </div>;
}

function AuditLog({ request }: { request: Request }) {
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    setBusy(true);
    setError('');
    try {
      setEvents(await request<AuditEvent[]>('/admin/audit'));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load audit log');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { void load(); }, []);

  return <section className="panel admin-panel">
    <div className="admin-toolbar"><p className="muted">Latest 100 recorded admin and order actions</p></div>
    {error && <p className="error">{error}</p>}
    <div className="table-wrap"><table className="admin-responsive-table audit-log-table"><thead><tr><th>Action</th><th>Resource</th><th>Resource ID</th><th>Actor ID</th><th>Time</th></tr></thead><tbody>
      {events.map((event) => <tr key={event.id}><td>{event.action.replaceAll('_', ' ')}</td><td>{event.resourceType}</td><td>{event.resourceId || '—'}</td><td>{event.actorId || 'System'}</td><td>{new Date(event.createdAt).toLocaleString()}</td></tr>)}
    </tbody></table>{busy && <p className="muted">Loading…</p>}{!busy && events.length === 0 && <p className="muted empty">No audit events found.</p>}</div>
  </section>;
}

function DeliveryPartnerPerformance({ request, navigate }: { request: Request; navigate: (page: string) => void }) {
  const [data, setData] = useState<DeliveryPerformanceData | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const partnerId = new URLSearchParams(window.location.hash.split('?')[1] || '').get('partnerId') || '';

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
    {success && <p className="success">{success}</p>}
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
  initialTab = 'UNASSIGNED',
}: {
  request: Request;
  openOrder: (id: string) => void;
  navigate: (page: string) => void;
  onWorkflowCountsChange: () => Promise<void>;
  view: 'requests' | 'quotations';
  initialTab?: 'ALL' | 'UNASSIGNED' | 'ASSIGNED' | 'QUOTATION' | 'DELIVERY';
}) {
  const [requests, setRequests] = useState<any[]>([]);
  const [pharmacies, setPharmacies] = useState<any[]>([]);
  const [serviceAreas, setServiceAreas] = useState<ServiceAreaRecord[]>([]);
  const [tab, setTab] = useState<'ALL' | 'UNASSIGNED' | 'ASSIGNED' | 'QUOTATION' | 'DELIVERY'>(initialTab);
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
      const token = localStorage.getItem('medigo-token') || sessionStorage.getItem('medigo-token');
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
    if (['PRESCRIPTION_SUBMITTED', 'ADMIN_REVIEW', 'NEW'].includes(r.status)) return true;
    if (r.status === 'NEEDS_DETAILS' && !r.assignedPharmacyId && (!r.pharmacyAssignments || r.pharmacyAssignments.length === 0)) return true;
    return false;
  };

  const isReqAssigned = (r: any) => {
    if (['PHARMACY_ASSIGNED', 'AWAITING_PHARMACY_QUOTATION', 'ASSIGNED', 'REVIEWING'].includes(r.status)) return true;
    if (r.status === 'NEEDS_DETAILS' && (r.assignedPharmacyId || (r.pharmacyAssignments && r.pharmacyAssignments.length > 0))) return true;
    return false;
  };

  const quotationStatuses = ['QUOTATION_RECEIVED', 'ESTIMATED'];
  const deliveryStatuses = ['ADMIN_APPROVED_QUOTATION', 'AWAITING_CUSTOMER_APPROVAL', 'CUSTOMER_APPROVED', 'APPROVED', 'PAYMENT_PENDING', 'PAYMENT_FAILED', 'PAYMENT_SUCCESSFUL', 'PREPARING', 'READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'READY', 'DELIVERY_ACCEPTED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'IN_DELIVERY', 'DELIVERED', 'FAILED_DELIVERY'];

  const requestList = Array.isArray(requests) ? requests : [];
  const tabs = view === 'requests'
    ? [
      { id: 'UNASSIGNED' as const, label: 'New / Under Review', count: requestList.filter(r => isReqUnassigned(r)).length },
      { id: 'ASSIGNED' as const, label: 'Assigned to Pharmacy', count: requestList.filter(r => isReqAssigned(r)).length },
      { id: 'ALL' as const, label: 'All Requests', count: requestList.length },
    ]
    : [
      { id: 'QUOTATION' as const, label: 'Pharmacy Quotations', count: requestList.filter(r => quotationStatuses.includes(r.status)).length },
      { id: 'DELIVERY' as const, label: 'Approved & In Fulfillment', count: requestList.filter(r => deliveryStatuses.includes(r.status)).length },
    ];
  const filtered = requestList.filter((r) => {
    if (tab === 'UNASSIGNED') return isReqUnassigned(r);
    if (tab === 'ASSIGNED') return isReqAssigned(r);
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
    {notice && <p className="success admin-workflow-feedback" role="status">{notice}</p>}

    <div className="admin-prescription-tabs" role="group" aria-label={view === 'quotations' ? 'Quotation workflow filters' : 'Prescription request filters'}>
      {tabs.map(t => <button
        key={t.id}
        type="button"
        className={`category-tab-btn ${tab === t.id ? 'active' : ''}`}
        aria-pressed={tab === t.id}
        onClick={() => {
          setTab(t.id);
          if (view === 'quotations') {
            const params = new URLSearchParams(window.location.hash.split('?')[1] || '');
            if (t.id === 'DELIVERY') params.set('tab', 'DELIVERY');
            else params.delete('tab');
            const query = params.toString();
            const hash = `#pharmacy-quotations${query ? `?${query}` : ''}`;
            window.history.replaceState(window.history.state, '', hash);
          }
        }}
      >
        <span>{t.label}</span><strong>{t.count}</strong>
      </button>)}
    </div>

    {loading && <p className="muted">Loading requests…</p>}
    {!loading && !filtered.length && <p className="muted empty admin-prescription-empty">
      {tab === 'UNASSIGNED' ? 'No new prescription requests need review.' : tab === 'ASSIGNED' ? 'No requests are currently assigned to a pharmacy.' : tab === 'QUOTATION' ? 'No pharmacy quotations are waiting for review.' : tab === 'DELIVERY' ? 'No approved orders are in fulfillment.' : 'No prescription requests found.'}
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
                <span className={`status-badge status-${req.status}`}>{formatOrderStatus(req.status)}</span>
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

          {tab === 'DELIVERY' && <div className="admin-fulfillment-summary">
            <div className="admin-fulfillment-total">
              <span>Customer total</span>
              <strong>{formatINR(customerTotal)}</strong>
            </div>
            <div><span>Delivery partner</span><strong>{deliveryPartnerName || (['AWAITING_CUSTOMER_APPROVAL', 'ADMIN_APPROVED_QUOTATION', 'CUSTOMER_APPROVED', 'PAYMENT_PENDING', 'PAYMENT_FAILED'].includes(req.status) ? 'Pending customer payment' : 'Not assigned')}</strong></div>
          </div>}

          {!isQuotation && req.preferredPharmacy && <div className="admin-prescription-preference">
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
                    MediGo discount ({discountPercent.toFixed(2)}%): −₹{partnerDiscount.toFixed(2)} · Pharmacy settlement: ₹{partnerSettlement.toFixed(2)}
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

function FinancialManagement({ request, openOrder, navigate, view }: {
  request: Request;
  openOrder: (id: string) => void;
  navigate: (page: string) => void;
  view: string;
}) {
  const sections = [
    { page: 'Financials', label: 'Overview' },
    { page: 'Transactions', label: 'Transactions' },
    { page: 'Pharmacy Settlements', label: 'Pharmacy settlements' },
    { page: 'Delivery Settlements', label: 'Delivery settlements' },
    { page: 'Refunds', label: 'Refunds' },
  ];
  return <section className="workspace financial-workspace">
    <nav className="financial-section-tabs" aria-label="Financial sections">
      {sections.map((section) => <button key={section.page} type="button" className={view === section.page ? 'active' : ''} aria-current={view === section.page ? 'page' : undefined} onClick={() => navigate(section.page)}>{section.label}</button>)}
    </nav>
    {view === 'Transactions' ? <TransactionManagement request={request} openOrder={openOrder} />
      : view === 'Delivery Settlements' ? <DeliverySettlementManagement request={request} />
        : view === 'Refunds' ? <RefundCancellationManagement request={request} />
          : <PharmacySettlementManagement request={request} openOrder={openOrder} />}
  </section>;
}

function PharmacySettlementManagement({ request, openOrder }: { request: Request; openOrder: (id: string) => void }) {
  const [financials, setFinancials] = useState<any>(null);
  const [settlementRecords, setSettlementRecords] = useState<any[]>([]);
  const [settlementReferences, setSettlementReferences] = useState<Record<string, string>>({});
  const [settlementNotes, setSettlementNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function loadData() {
    setLoading(true);
    setError('');
    try {
      const [finRes, settlementRows] = await Promise.all([
        request<any>('/admin/financials'),
        request<any[]>('/admin/pharmacy-settlements'),
      ]);
      setFinancials(finRes);
      setSettlementRecords(settlementRows);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load financials');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadData(); }, []);

  async function settlePharmacy(orderId: string) {
    const settlementReference = settlementReferences[orderId]?.trim();
    if (!settlementReference || settlementReference.length < 3) {
      setError('Enter the bank transfer or payment reference to record this settlement.');
      return;
    }
    setError('');
    try {
      await request(`/admin/orders/${orderId}/settle-pharmacy`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ settlementReference, notes: settlementNotes[orderId] || undefined }),
      });
      setNotice(`Pharmacy settlement recorded for order ${orderId}.`);
      setSettlementReferences((current) => ({ ...current, [orderId]: '' }));
      setSettlementNotes((current) => ({ ...current, [orderId]: '' }));
      await loadData();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Failed to record pharmacy settlement');
    }
  }

  const summary = financials?.summary || {
    totalMargin: 0,
    totalPlatformRevenue: 0,
    totalPartnerPrice: 0,
    totalCustomerRevenue: 0,
    totalDeliveryCharges: 0,
    settledAmount: 0,
    pendingSettlementAmount: 0,
  };
  const customerMedicineSales = Number(summary.totalPartnerPrice || 0) + Number(summary.totalMargin || 0);

  const settlementsList = financials?.orders || [];

  return <section className="workspace">
    {error && <p className="error" role="alert">{error}</p>}
    {notice && <p className="success" role="status">{notice}</p>}

    <div className="admin-metrics" style={{ marginBottom: 24 }}>
      <article className="admin-metric green">
        <div><span>Platform margin</span><i aria-hidden="true" /></div>
        <strong>₹{Number(summary.totalMargin || 0).toFixed(2)}</strong>
        <small>Before operating costs; not net profit</small>
      </article>
      <article className="admin-metric neutral">
        <div><span>Total Order Value</span><i aria-hidden="true" /></div>
        <strong>₹{Number(summary.totalCustomerRevenue || 0).toFixed(2)}</strong>
        <small>Customer totals across orders, including delivery</small>
      </article>
      <article className="admin-metric neutral">
        <div><span>Medicine Total</span><i aria-hidden="true" /></div>
        <strong>₹{customerMedicineSales.toFixed(2)}</strong>
        <small>Customer medicine amounts, excluding delivery</small>
      </article>
      <article className="admin-metric amber">
        <div><span>Pharmacy Payments</span><i aria-hidden="true" /></div>
        <strong>₹{Number(summary.pendingSettlementAmount || 0).toFixed(2)}</strong>
        <small>Still to pay · Already paid: ₹{Number(summary.settledAmount || 0).toFixed(2)}</small>
      </article>
    </div>

    <section className="financial-panel">
      <header className="financial-panel-heading"><div><h2>Pharmacy settlements</h2><p>Enter the bank or transfer reference after sending payment. This records the settlement; it does not initiate a transfer.</p></div></header>

      {settlementsList.length === 0 ? (
        <p className="muted empty">No orders requiring settlement found.</p>
      ) : (
        <div className="table-wrap financial-table-wrap"><table className="financial-table">
          <thead><tr><th>Order</th><th>Pharmacy</th><th>Pharmacy due</th><th>Platform margin</th><th>Delivery fee</th><th>Customer total</th><th>Status</th><th>Settlement action</th></tr></thead>
          <tbody>
            {settlementsList.map((ord: any) => {
              const partnerP = Number(ord.partnerPrice || 0);
              const marginP = Number(ord.platformMargin || 0);
              const delivP = Number(ord.deliveryCharge || 0);
              const totalP = Number(ord.finalTotal || (partnerP + marginP + delivP));
              const isSettled = ord.pharmacySettlementStatus === 'SETTLED';

              return <tr key={ord.id}>
                <td data-label="Order"><button type="button" className="text-button" onClick={() => openOrder(ord.id)}>{ord.publicId || ord.id}</button></td>
                <td data-label="Pharmacy">{ord.pharmacy?.name || 'Assigned Pharmacy'}</td>
                <td data-label="Pharmacy due"><strong>₹{partnerP.toFixed(2)}</strong></td>
                <td data-label="Platform margin">₹{marginP.toFixed(2)}</td>
                <td data-label="Delivery fee">₹{delivP.toFixed(2)}</td>
                <td data-label="Customer total"><strong>₹{totalP.toFixed(2)}</strong></td>
                <td data-label="Status"><span className={`financial-status ${isSettled ? 'paid' : 'pending'}`}>{isSettled ? 'Settled' : 'Pending'}</span></td>
                <td data-label="Settlement action">{!isSettled && <div className="financial-settlement-fields">
                  <input aria-label={`Settlement reference for ${ord.publicId}`} value={settlementReferences[ord.id] || ''} placeholder="Bank / UTR reference" onChange={(event) => setSettlementReferences((current) => ({ ...current, [ord.id]: event.target.value }))} />
                  <input aria-label={`Settlement notes for ${ord.publicId}`} value={settlementNotes[ord.id] || ''} placeholder="Optional note" onChange={(event) => setSettlementNotes((current) => ({ ...current, [ord.id]: event.target.value }))} />
                  <button type="button" className="primary" disabled={!settlementReferences[ord.id]?.trim()} onClick={() => void settlePharmacy(ord.id)}>Record payment</button>
                </div>}</td>
              </tr>;
            })}
          </tbody>
        </table></div>
      )}
    </section>

    <section className="financial-panel">
      <header className="financial-panel-heading"><div><h2>Settlement history</h2><p>Recorded pharmacy payments with their references and timestamps.</p></div></header>
      {settlementRecords.length ? <div className="table-wrap financial-table-wrap"><table className="financial-table"><thead><tr><th>Order</th><th>Pharmacy</th><th>Amount</th><th>Reference</th><th>Recorded</th><th>Notes</th></tr></thead><tbody>
        {settlementRecords.map((record) => <tr key={record.id}><td data-label="Order"><button className="text-button" type="button" onClick={() => openOrder(record.order.id)}>{record.order.publicId}</button></td><td data-label="Pharmacy">{record.order.pharmacyAssignments?.[0]?.pharmacy?.name || 'Pharmacy'}</td><td data-label="Amount"><strong>₹{Number(record.amount).toFixed(2)}</strong></td><td data-label="Reference">{record.reference}</td><td data-label="Recorded">{new Date(record.createdAt).toLocaleString()}</td><td data-label="Notes">{record.notes || '—'}</td></tr>)}
      </tbody></table></div> : <p className="muted empty">No pharmacy settlements have been recorded.</p>}
    </section>
  </section>;
}

function TransactionManagement({ request, openOrder }: { request: Request; openOrder: (id: string) => void }) {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    request<any[]>('/admin/transactions')
      .then(setTransactions)
      .catch((cause) => setError(cause instanceof Error ? cause.message : 'Could not load payment records.'))
      .finally(() => setLoading(false));
  }, [request]);
  return <section className="financial-panel">
    <header className="financial-panel-heading"><div><h2>Customer payment records</h2><p>Latest recorded payment outcome per order. This is not a gateway-level attempt ledger.</p></div><span className="financial-history-note">Up to 250 recent orders</span></header>
    {error && <p className="error" role="alert">{error}</p>}
    {loading ? <p className="muted empty">Loading payment records…</p> : transactions.length ? <div className="table-wrap financial-table-wrap"><table className="financial-table">
      <thead><tr><th>Order</th><th>Customer</th><th>Payment status</th><th>Method</th><th>Amount</th><th>Payment reference</th><th>Recorded</th></tr></thead>
      <tbody>{transactions.map((transaction) => {
        const event = transaction.statusHistory?.[0];
        return <tr key={transaction.id}>
          <td data-label="Order"><button type="button" className="text-button" onClick={() => openOrder(transaction.id)}>{transaction.publicId}</button></td>
          <td data-label="Customer">{transaction.customer?.name || transaction.customer?.phone || 'Customer'}</td>
          <td data-label="Payment status"><span className={`financial-status ${transaction.paymentStatus === 'PAID' ? 'paid' : transaction.paymentStatus === 'FAILED' ? 'failed' : 'pending'}`}>{transaction.paymentStatus || 'Unknown'}</span></td>
          <td data-label="Method">{transaction.paymentMethod || '—'}</td>
          <td data-label="Amount"><strong>₹{Number(transaction.finalTotal || 0).toFixed(2)}</strong></td>
          <td data-label="Payment reference">{transaction.paymentRef || '—'}</td>
          <td data-label="Recorded">{event ? new Date(event.createdAt).toLocaleString() : new Date(transaction.updatedAt).toLocaleString()}</td>
        </tr>;
      })}</tbody>
    </table></div> : <p className="muted empty">No payment records found.</p>}
  </section>;
}

function DeliverySettlementManagement({ request }: { request: Request }) {
  const [payouts, setPayouts] = useState<any[]>([]);
  const [partners, setPartners] = useState<any[]>([]);
  const [pendingEarnings, setPendingEarnings] = useState<any[]>([]);
  const [partnerId, setPartnerId] = useState('');
  const [notes, setNotes] = useState('');
  const [references, setReferences] = useState<Record<string, string>>({});
  const [failureReasons, setFailureReasons] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [payoutRows, partnerRows, earningRows] = await Promise.all([
        request<any[]>('/admin/payouts'),
        request<any[]>('/admin/delivery-partners'),
        request<any[]>('/admin/earnings/pending'),
      ]);
      setPayouts(payoutRows);
      setPartners(partnerRows);
      setPendingEarnings(earningRows);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load delivery settlements.');
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { void load(); }, [request]);

  async function createPayout() {
    if (!partnerId) {
      setError('Choose a delivery partner with pending earnings.');
      return;
    }
    setBusyId('create');
    setError('');
    setNotice('');
    try {
      const payout = await request<any>('/admin/payouts', { method: 'POST', body: JSON.stringify({ partnerId, notes }) });
      setNotice(`Payout batch ${payout.payoutReference} created for ${partnerId}. No transfer was initiated.`);
      setNotes('');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create payout batch.');
    } finally {
      setBusyId('');
    }
  }

  async function updatePayout(id: string, action: 'process' | 'settle' | 'fail') {
    const body = action === 'settle'
      ? { settlementReference: references[id]?.trim() }
      : action === 'fail' ? { reason: failureReasons[id]?.trim() } : {};
    if (action === 'settle' && (!body.settlementReference || body.settlementReference.length < 3)) {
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

  const availablePartners = pendingEarnings.filter((row) => row.partner);
  return <section className="financial-panel">
    <header className="financial-panel-heading"><div><h2>Delivery partner payouts</h2><p>Create a batch from pending delivery earnings, then record its transfer reference after paying manually.</p></div></header>
    {error && <p className="error" role="alert">{error}</p>}
    {notice && <p className="success" role="status">{notice}</p>}
    <div className="financial-payout-create">
      <label>Partner with pending earnings<select className="admin-input" value={partnerId} onChange={(event) => setPartnerId(event.target.value)}><option value="">Select delivery partner</option>{availablePartners.map((row) => <option key={row.partner.id} value={row.partner.id}>{row.partner.name} · ₹{Number(row.amount).toFixed(2)} ({row.earningsCount} deliveries)</option>)}</select></label>
      <label>Batch note <input className="admin-input" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Optional payout period or note" /></label>
      <button type="button" className="primary" disabled={!partnerId || busyId === 'create'} onClick={() => void createPayout()}>{busyId === 'create' ? 'Creating…' : 'Create payout batch'}</button>
    </div>
    <p className="financial-history-note">Creating a batch reserves pending earnings. It does not send money; record the actual transfer reference when completed.</p>
    {loading ? <p className="muted empty">Loading payouts…</p> : payouts.length ? <div className="table-wrap financial-table-wrap"><table className="financial-table">
      <thead><tr><th>Payout</th><th>Partner</th><th>Amount</th><th>Status</th><th>Reference</th><th>Created</th><th>Actions</th></tr></thead>
      <tbody>{payouts.map((payout) => <tr key={payout.id}>
        <td data-label="Payout">{payout.payoutReference}<small className="financial-cell-note">{payout._count?.earnings || 0} delivery earnings</small></td>
        <td data-label="Partner">{payout.partner?.name || 'Delivery partner'}<small className="financial-cell-note">{payout.partner?.phone || ''}</small></td>
        <td data-label="Amount"><strong>₹{Number(payout.amount).toFixed(2)}</strong></td>
        <td data-label="Status"><span className={`financial-status ${payout.status === 'PAID' ? 'paid' : payout.status === 'FAILED' ? 'failed' : 'pending'}`}>{payout.status}</span></td>
        <td data-label="Reference">{payout.settlementReference || payout.failureReason || '—'}</td>
        <td data-label="Created">{new Date(payout.createdAt).toLocaleDateString()}</td>
        <td data-label="Actions"><div className="financial-payout-actions">
          {!['PAID','FAILED'].includes(payout.status) && <>
            {payout.status !== 'PROCESSING' && <button type="button" disabled={busyId === payout.id} onClick={() => void updatePayout(payout.id, 'process')}>Mark processing</button>}
            <input aria-label={`Transfer reference for ${payout.payoutReference}`} placeholder="Bank / UTR reference" value={references[payout.id] || ''} onChange={(event) => setReferences((current) => ({ ...current, [payout.id]: event.target.value }))} />
            <button type="button" className="primary" disabled={busyId === payout.id || !references[payout.id]?.trim()} onClick={() => void updatePayout(payout.id, 'settle')}>Record paid</button>
            <input aria-label={`Failure reason for ${payout.payoutReference}`} placeholder="Failure reason" value={failureReasons[payout.id] || ''} onChange={(event) => setFailureReasons((current) => ({ ...current, [payout.id]: event.target.value }))} />
            <button type="button" disabled={busyId === payout.id || !failureReasons[payout.id]?.trim()} onClick={() => void updatePayout(payout.id, 'fail')}>Mark failed</button>
          </>}
        </div></td>
      </tr>)}</tbody>
    </table></div> : <p className="muted empty">No delivery payouts have been created.</p>}
  </section>;
}
