import { useEffect, useRef, useState, type FormEvent } from 'react';
import { formatOrderStatus, orderStatuses } from '../services/order-statuses';

type Request = <T>(path: string, options?: RequestInit) => Promise<T>;
type AdminNotification = { id: string; type: string; title: string; message: string; resourceType?: string | null; resourceId?: string | null; readAt?: string | null; createdAt: string };
type DirectoryRecord = {
  id: string;
  name: string;
  legalName?: string | null;
  ownerName?: string | null;
  area?: string;
  licenseRef?: string | null;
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
type DeliverySupportTicket = { id: string; category: string; message: string; status: string; response?: string | null; respondedAt?: string | null; resolvedAt?: string | null; updatedAt: string; createdAt: string; partner: { id: string; name: string; phone: string; user?: { email: string } | null }; resourceId?: string | null };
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
}: {
  page: string;
  request: Request;
  openOrder: (id: string) => void;
  navigate: (page: string) => void;
  openNotification: (notification: AdminNotification) => Promise<void>;
}) {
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
  if (page === 'Reports') return <Reports request={request} />;
  if (page === 'Audit log') return <AuditLog request={request} />;
  if (page === 'Support queries') return <SupportQueries request={request} />;
  return null;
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
      <span className="eyebrow">ADMIN NOTIFICATIONS</span>
      <h2>Notification history</h2>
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
      <span className="eyebrow">{pharmacy ? 'PHARMACY OPERATIONS' : 'DELIVERY OPERATIONS'}</span>
      <h2>{pharmacy ? 'Pharmacies' : 'Delivery partners'}</h2>
      <p>Choose an operation to manage {pharmacy ? 'pharmacies' : 'delivery partners'}.</p>
    </header>
    <div className="admin-partner-operation-cards">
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
      <span className="eyebrow">DELIVERY ACTIVITY</span>
      <h2>{loading ? 'Loading delivery partner...' : partner?.name || 'Delivery partner activity'}</h2>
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
        <span className="support-query-card-copy"><strong>Customer queries</strong><small>Help & Support requests from customers</small></span>
        <span className="support-query-card-count">{customers.length}</span>
        <span className="support-query-card-action">View customer queries <span aria-hidden="true">→</span></span>
      </button>
      <button type="button" className="support-query-card" onClick={() => openSection('partners')} disabled={loading}>
        <span className="support-query-card-copy"><strong>Delivery partner queries</strong><small>Support tickets raised by delivery partners</small></span>
        <span className="support-query-card-count">{partners.length}</span>
        <span className="support-query-card-action">View delivery partner queries <span aria-hidden="true">→</span></span>
      </button>
    </div>}
    {section && <button type="button" className="support-query-back" onClick={queryId ? clearSelectedQuery : backToSections}>{queryId ? `← Back to ${section === 'customers' ? 'customer' : 'delivery partner'} queries` : '← Back to query types'}</button>}
    {section && <header className="support-section-heading">
      <span className="eyebrow">SUPPORT QUERIES</span>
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
      <span className="eyebrow">DELIVERY OPERATIONS</span>
      <h2>{selectedId ? 'Earnings dispute' : 'Delivery earnings disputes'}</h2>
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

function NetworkDirectory({ page, isCreatePage, request, navigate }: { page: string; isCreatePage: boolean; request: Request; navigate: (page: string) => void }) {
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
        <form className="admin-editor onboarding-form" noValidate onSubmit={(event) => formStep < steps.length - 1 ? continueForm(event) : void save(event)}>
          <header className="onboarding-header">
            <div>
              <p className="eyebrow">{editor === 'new' ? 'NEW NETWORK PROFILE' : 'PROFILE DETAILS'}</p>
              <h3>{editor === 'new' ? 'Add' : 'Edit'} {pharmacy ? 'pharmacy' : 'delivery partner'}</h3>
              <p className="muted">Complete each section to {editor === 'new' ? 'create the profile' : 'update the profile'}. You can revisit completed sections before saving.</p>
            </div>
            <button type="button" className="onboarding-close" aria-label="Close form" onClick={() => { setEditor(null); setError(''); if (isCreatePage) navigate(page); }}>×</button>
          </header>
          <nav className="onboarding-steps" aria-label="Profile form progress">
            {steps.map((step, index) => (
              <button type="button" className={'onboarding-step' + (formStep === index ? ' active' : '') + (formStep > index ? ' complete' : '')} key={step.title} aria-current={formStep === index ? 'step' : undefined} disabled={index > formStep} onClick={() => setFormStep(index)}>
                <span className="onboarding-step-number">{formStep > index ? '✓' : index + 1}</span>
                <span><strong>{step.title}</strong><small>{step.caption}</small></span>
              </button>
            ))}
          </nav>
          <div className="onboarding-progress" role="progressbar" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={formStep + 1}>
            <span style={{ width: `${((formStep + 1) / steps.length) * 100}%` }} />
          </div>
          <div className="onboarding-form-body">
            <p className="onboarding-note"><span className="onboarding-secure-icon" aria-hidden="true">✓</span> Sensitive identity numbers are encrypted before storage. New delivery partner applications require PDF, JPG, or PNG document scans up to 5 MB each. Payout details can be added later if needed.</p>
            {pharmacy ? <>
              <section className="onboarding-step-panel" data-onboarding-step="0" hidden={formStep !== 0}>
                <div className="onboarding-section-heading"><span>01</span><div><h4>Business and contact</h4><p>Tell us how this pharmacy will appear in the MediGo network.</p></div></div>
                <div className="onboarding-fields">
                  <label>Outlet name<input className={inputClass} name="name" required maxLength={160} defaultValue={editor === 'new' ? '' : editor.name} /></label>
                  <label>Legal business name<input className={inputClass} name="legalName" required maxLength={160} defaultValue={editor === 'new' ? '' : editor.legalName || ''} /></label>
                  <label>Owner / authorized contact<input className={inputClass} name="ownerName" required maxLength={120} defaultValue={editor === 'new' ? '' : editor.ownerName || ''} /></label>
                  <label>Contact phone<input className={inputClass} name="phone" type="tel" required autoComplete="tel" placeholder="+91 98765 43210" defaultValue={editor === 'new' ? '' : editor.phone || ''} onChange={() => setDuplicateNotice('')} onBlur={(event) => { if (!pharmacy && isNew) void checkDeliveryPhone(event.currentTarget.value); }} /></label>
                  <label className="wide">Business email<input className={inputClass} name="contactEmail" type="email" required autoComplete="email" placeholder="name@pharmacy.com" defaultValue={editor === 'new' ? '' : editor.contactEmail || ''} onChange={(event) => { const email = event.currentTarget.value.trim().toLowerCase(); setCurrentEmail(email); setEmailVerification((current) => current.email === email ? current : { email: '', token: '', sent: false }); setOtpCode(''); }} /></label>
                  {emailVerificationRequired && <div className="onboarding-email-verification">
                    <button type="button" disabled={otpBusy} onClick={(event) => { const form = event.currentTarget.form; if (form) void sendEmailOtp(form); }}>{otpBusy ? 'Sending…' : emailVerification.sent ? 'Resend email code' : 'Send code to email'}</button>
                    {emailVerification.sent && <>
                      <label>6-digit verification code<input className={inputClass} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={otpCode} onChange={(event) => setOtpCode(event.currentTarget.value)} /></label>
                      {emailVerification.token ? <p className="onboarding-email-verified">Email verified</p> : <button type="button" disabled={otpBusy || otpCode.length !== 6} onClick={(event) => { const form = event.currentTarget.form; if (form) void verifyEmailOtp(form); }}>{otpBusy ? 'Verifying…' : 'Verify email'}</button>}
                    </>}
                  </div>}
                </div>
              </section>
              <section className="onboarding-step-panel" data-onboarding-step="1" hidden={formStep !== 1}>
                <div className="onboarding-section-heading"><span>02</span><div><h4>Pharmacy location</h4><p>Provide the outlet address used for customer orders and delivery.</p></div></div>
                <div className="onboarding-fields">
                  <label className="wide">Street address<input className={inputClass} name="addressLine1" required maxLength={200} autoComplete="street-address" defaultValue={editor === 'new' ? '' : editor.addressLine1 || ''} /></label>
                  <label>Area<input className={inputClass} name="area" required maxLength={100} defaultValue={editor === 'new' ? '' : editor.area || ''} /></label>
                  <label>City<input className={inputClass} name="city" required maxLength={100} defaultValue={editor === 'new' ? '' : editor.city || ''} /></label>
                  <label>State<input className={inputClass} name="state" required maxLength={100} defaultValue={editor === 'new' ? '' : editor.state || ''} /></label>
                  <label>PIN code<input className={inputClass} name="postalCode" required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="postal-code" placeholder="6-digit PIN" defaultValue={editor === 'new' ? '' : editor.postalCode || ''} /></label>
                </div>
              </section>
              <section className="onboarding-step-panel" data-onboarding-step="2" hidden={formStep !== 2}>
                <div className="onboarding-section-heading"><span>03</span><div><h4>License and tax information</h4><p>Enter the pharmacy license and registered pharmacist details for verification.</p></div></div>
                <div className="onboarding-fields">
                  <label>Drug license type<select className={inputClass} name="licenseType" required defaultValue={editor === 'new' ? '' : editor.licenseType || ''}><option value="" disabled>Select license type</option><option value="RETAIL">Retail</option><option value="WHOLESALE">Wholesale</option><option value="RETAIL_AND_WHOLESALE">Retail and wholesale</option><option value="OTHER">Other</option></select></label>
                  <label>Drug license number<input className={inputClass} name="licenseRef" required maxLength={100} defaultValue={editor === 'new' ? '' : editor.licenseRef || ''} /></label>
                  <label>Pharmacist in charge<input className={inputClass} name="pharmacistName" required maxLength={120} defaultValue={editor === 'new' ? '' : editor.pharmacistName || ''} /></label>
                  <label>Pharmacist registration number<input className={inputClass} name="pharmacistRegistrationRef" required maxLength={100} defaultValue={editor === 'new' ? '' : editor.pharmacistRegistrationRef || ''} /></label>
                  <label>PAN<input className={inputClass} name="panNumber" type="password" required pattern="[A-Za-z]{5}[0-9]{4}[A-Za-z]" maxLength={10} autoComplete="off" placeholder="ABCDE1234F" defaultValue={editor === 'new' ? '' : editor.panNumber || ''} /></label>
                  <label>GSTIN <span className="onboarding-optional">Optional</span><input className={inputClass} name="gstin" pattern="[A-Za-z0-9]{15}" maxLength={15} placeholder="15-character GSTIN" defaultValue={editor === 'new' ? '' : editor.gstin || ''} /></label>
                </div>
              </section>
              <section className="onboarding-step-panel" data-onboarding-step="3" hidden={formStep !== 3}>
                <div className="onboarding-section-heading"><span>04</span><div><h4>Operating hours</h4><p>Set the pharmacy’s usual opening and closing time.</p></div></div>
                <div className="onboarding-fields onboarding-hours">
                  <label>Opening time<input className={inputClass} name="openingTime" type="time" required defaultValue={editor === 'new' ? '' : editor.openingTime || ''} /></label>
                  <span className="onboarding-time-separator">to</span>
                  <label>Closing time<input className={inputClass} name="closingTime" type="time" required defaultValue={editor === 'new' ? '' : editor.closingTime || ''} /></label>
                </div>
              </section>
            </> : <>
              <section className="onboarding-step-panel" data-onboarding-step="0" hidden={formStep !== 0}>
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
              <section className="onboarding-step-panel" data-onboarding-step="1" hidden={formStep !== 1}>
                <div className="onboarding-section-heading"><span>02</span><div><h4>Home address</h4><p>Collect the partner’s current address for account records.</p></div></div>
                <div className="onboarding-fields">
                  <label className="wide">Street address<input className={inputClass} name="addressLine1" required maxLength={200} autoComplete="street-address" defaultValue={editor === 'new' ? '' : editor.addressLine1 || ''} /></label>
                  <label>Area<input className={inputClass} name="area" required maxLength={100} defaultValue={editor === 'new' ? '' : editor.area || ''} /></label>
                  <label>City<input className={inputClass} name="city" required maxLength={100} defaultValue={editor === 'new' ? '' : editor.city || ''} /></label>
                  <label>State<input className={inputClass} name="state" required maxLength={100} defaultValue={editor === 'new' ? '' : editor.state || ''} /></label>
                  <label>PIN code<input className={inputClass} name="postalCode" required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="postal-code" placeholder="6-digit PIN" defaultValue={editor === 'new' ? '' : editor.postalCode || ''} /></label>
                </div>
              </section>
              <section className="onboarding-step-panel" data-onboarding-step="2" hidden={formStep !== 2}>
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
              <section className="onboarding-step-panel" data-onboarding-step="3" hidden={formStep !== 3}>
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
              {formStep > 0 && <button type="button" onClick={() => { setError(''); setFormStep((current) => Math.max(0, current - 1)); }}>Back</button>}
              {formStep < steps.length - 1
                ? <button type="submit" className="primary">Continue <span aria-hidden="true">→</span></button>
                : <button type="submit" className="primary" disabled={saving}>{saving ? 'Saving…' : isNew ? 'Create profile' : 'Save changes'}</button>}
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
            <span className="partner-aside-icon" aria-hidden="true">✓</span>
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
      {!isCreatePage && <div className="table-wrap"><table><thead><tr><th>Name</th><th>{pharmacy ? 'Area' : 'Phone'}</th><th>{pharmacy ? 'License' : 'Login'}</th><th>Status</th><th>Actions</th></tr></thead><tbody>
        {records.map((record) => <tr key={record.id}>
          <td>{record.name}</td>
          <td>{pharmacy ? record.area : record.phone}</td>
          <td>{pharmacy ? record.licenseRef || '—' : record.user?.email || 'No login'}</td>
          <td><span className="status">{record.active ? 'Active' : 'Inactive'}</span></td>
          <td><div className="actions"><button onClick={() => openEditor(record)}>Edit</button><button onClick={() => void toggleActive(record)}>{record.active ? 'Deactivate' : 'Activate'}</button></div></td>
        </tr>)}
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

  return <section className="panel admin-panel">
    <div className="admin-toolbar"><input className={inputClass} aria-label="Search medicines" placeholder="Search name, strength, or form" value={query} onChange={(event) => setQuery(event.target.value)} /><button className="primary" onClick={() => navigate('Add medicine')}>Add medicine</button></div>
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
    <div className="table-wrap"><table><thead><tr><th>Medicine</th><th>Strength</th><th>Dosage form</th><th>Status</th><th>Actions</th></tr></thead><tbody>
      {medicines.map((medicine) => <tr key={medicine.id}><td>{medicine.name}</td><td>{medicine.strength}</td><td>{medicine.dosageForm}</td><td><span className="status">{medicine.active ? 'Active' : 'Inactive'}</span></td><td><div className="actions"><button onClick={() => setEditor(medicine)}>Edit</button><button onClick={() => void toggleActive(medicine)}>{medicine.active ? 'Deactivate' : 'Activate'}</button></div></td></tr>)}
    </tbody></table>{medicines.length === 0 && <p className="muted empty">No medicines found.</p>}</div>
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
      <button className="quiet" onClick={() => setSelected(null)}>← All customers</button>
      <h2>{selected.name}</h2>
      <p className="muted">{selected.phone} · {selected.users?.map((user) => user.email).join(', ') || 'No email account'} · {selected._count?.orders ?? selected.orders?.length ?? 0} orders</p>
      <h3>Recent orders</h3>
      {(selected.orders || []).map((order) => <div className="list-row" key={order.id}><span>{order.publicId} · {order.status.replaceAll('_', ' ')} · {new Date(order.createdAt).toLocaleDateString()}</span><button className="text-button" onClick={() => openOrder(order.id)}>View order</button></div>)}
      {!selected.orders?.length && <p className="muted">No orders for this customer.</p>}
    </> : <>
      <div className="admin-toolbar"><input className={inputClass} aria-label="Search customers" placeholder="Search name, phone, ID, or email" value={query} onChange={(event) => setQuery(event.target.value)} /></div>
      {error && <p className="error">{error}</p>}
      <div className="table-wrap"><table><thead><tr><th>Customer</th><th>Phone</th><th>Email</th><th>Orders</th><th></th></tr></thead><tbody>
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

  return <div>
    <section className="panel admin-panel reports-panel">
      <div className="reports-heading">
        <div><span className="eyebrow">OPERATIONS ANALYTICS</span><h2>Fulfillment overview</h2><p className="muted">Order volume and current delivery progress for your selected period.</p></div>
        <form className="admin-toolbar report-filters" onSubmit={load}>
          <label>From<input className={inputClass} type="date" required value={from} onChange={(event) => setFrom(event.target.value)} /></label>
          <label>To<input className={inputClass} type="date" required value={to} onChange={(event) => setTo(event.target.value)} /></label>
          <button className="primary" disabled={busy}>{busy ? 'Loading…' : 'Apply range'}</button>
        </form>
      </div>
      {error && <p className="error">{error}</p>}
      {metrics && <>
        <div className="metrics">
          {[
            ['Total orders', metrics.total],
            ['Awaiting action', metrics.awaiting],
            ['In delivery', metrics.inDelivery],
            ['Delivered', metrics.delivered],
          ].map(([label, value]) => <article className="metric" key={String(label)}><span>{label}</span><strong>{value}</strong></article>)}
        </div>
        <div className="report-grid">
          <section className="chart-card">
            <div className="chart-heading"><div><h3>Orders by status</h3><p>Current order distribution</p></div><span className="chart-total">{metrics.total} total</span></div>
            {metrics.statusCounts.length ? <div className="status-chart" role="list" aria-label="Order counts by status">
              {[...metrics.statusCounts].sort((a, b) => b.count - a.count).map((item) => {
                const width = Math.max(3, (item.count / maxStatusCount) * 100);
                return <div className="status-chart-row" key={item.status} role="listitem" aria-label={`${formatOrderStatus(item.status)}: ${item.count} orders`}>
                  <div className="status-chart-label"><span>{formatOrderStatus(item.status)}</span><strong>{item.count}</strong></div>
                  <div className="status-track"><span className={`status-fill status-fill-${item.status.toLowerCase().replaceAll('_', '-')}`} style={{ width: `${width}%` }} /></div>
                </div>;
              })}
            </div> : <p className="chart-empty">No status data for this period.</p>}
          </section>
          <section className="chart-card volume-card">
            <div className="chart-heading"><div><h3>Daily order volume</h3><p>Orders created during the selected period</p></div><span className="chart-total">{metrics.daily.length} active days</span></div>
            {metrics.daily.length ? <div className="volume-chart-scroll">
              <div className="volume-chart" role="list" aria-label="Daily order volume bar chart">
                {metrics.daily.map((item) => {
                  const height = Math.max(5, (item.count / maxDailyCount) * 100);
                  const label = new Date(`${item.day}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
                  return <div className="volume-bar-column" key={item.day} role="listitem" aria-label={`${label}: ${item.count} orders`}>
                    <span className="volume-bar-value">{item.count}</span>
                    <div className="volume-bar-track"><span className="volume-bar" style={{ height: `${height}%` }} /></div>
                    <time>{label}</time>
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
    <div className="table-wrap"><table><thead><tr><th>Action</th><th>Resource</th><th>Resource ID</th><th>Actor ID</th><th>Time</th></tr></thead><tbody>
      {events.map((event) => <tr key={event.id}><td>{event.action.replaceAll('_', ' ')}</td><td>{event.resourceType}</td><td>{event.resourceId || '—'}</td><td>{event.actorId || 'System'}</td><td>{new Date(event.createdAt).toLocaleString()}</td></tr>)}
    </tbody></table>{busy && <p className="muted">Loading…</p>}{!busy && events.length === 0 && <p className="muted empty">No audit events found.</p>}</div>
  </section>;
}
