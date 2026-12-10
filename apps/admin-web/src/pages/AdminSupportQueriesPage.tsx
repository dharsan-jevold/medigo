import { useEffect, useState } from 'react';
import { InlineIcon } from '../components/InlineIcon';

type Request = <T>(path: string, options?: RequestInit) => Promise<T>;
type DeliverySupportTicket = {
  id: string;
  category: string;
  message: string;
  status: string;
  response?: string | null;
  respondedAt?: string | null;
  resolvedAt?: string | null;
  updatedAt: string;
  createdAt: string;
  partner: { id: string; name: string; phone: string; user?: { email: string } | null };
  resourceId?: string | null;
  attachments?: Array<{ id: string; fileName: string; mimeType: string; size: number }>;
};
type CustomerSupportQuery = {
  id: string;
  category: string;
  message: string;
  status: string;
  feedback?: string | null;
  feedbackSentAt?: string | null;
  resolvedAt?: string | null;
  createdAt: string;
  orderId?: string | null;
  customer: { id: string; name: string | null; phone: string; users?: Array<{ email: string }> };
};

export default function AdminSupportQueriesPage({ request, apiUrl }: { request: Request; apiUrl: string }) {
  const [customers, setCustomers] = useState<CustomerSupportQuery[]>([]);
  const [partners, setPartners] = useState<DeliverySupportTicket[]>([]);
  const [section, setSection] = useState<'customers' | 'partners' | null>(() => {
    const params = new URLSearchParams(window.location.search);
    const selectedSection = params.get('section');
    return selectedSection === 'customers' || selectedSection === 'partners' ? selectedSection : null;
  });
  const [queryId, setQueryId] = useState(() => new URLSearchParams(window.location.search).get('queryId') || '');
  const [statusGroup, setStatusGroup] = useState<'unresolved' | 'resolved'>(() => new URLSearchParams(window.location.search).get('statusGroup') === 'resolved' ? 'resolved' : 'unresolved');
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
      const token = localStorage.getItem('medigo-admin-token') || sessionStorage.getItem('medigo-admin-token') || localStorage.getItem('medigo-token') || sessionStorage.getItem('medigo-token');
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
    const params = new URLSearchParams({ section: nextSection, statusGroup: nextStatusGroup });
    window.history.pushState({ ...window.history.state, supportSection: nextSection }, '', `${window.location.pathname}?${params}`);
    setSection(nextSection);
    setStatusGroup(nextStatusGroup);
  }
  function selectStatusGroup(nextStatusGroup: 'unresolved' | 'resolved') {
    if (!section) return;
    const params = new URLSearchParams(window.location.search);
    params.set('section', section);
    params.set('statusGroup', nextStatusGroup);
    window.history.pushState({ ...window.history.state, supportSection: section }, '', `${window.location.pathname}?${params}`);
    setStatusGroup(nextStatusGroup);
  }
  function backToSections() {
    if (window.history.state?.supportSection) {
      window.history.back();
      return;
    }
    window.history.replaceState(null, '', window.location.pathname);
    setSection(null);
    setQueryId('');
    setStatusGroup('unresolved');
  }
  function clearSelectedQuery() {
    const params = new URLSearchParams(window.location.search);
    params.delete('queryId');
    window.history.replaceState(null, '', `${window.location.pathname}?${params}`);
    setQueryId('');
    void load('');
  }
  useEffect(() => {
    void load();
    const restoreSectionFromLocation = () => {
      const params = new URLSearchParams(window.location.search);
      const selectedSection = params.get('section');
      const selectedQueryId = params.get('queryId') || '';
      setSection(selectedSection === 'customers' || selectedSection === 'partners' ? selectedSection : null);
      setQueryId(selectedQueryId);
      setStatusGroup(params.get('statusGroup') === 'resolved' ? 'resolved' : 'unresolved');
      void load(selectedQueryId);
    };
    window.addEventListener('popstate', restoreSectionFromLocation);
    return () => {
      window.removeEventListener('popstate', restoreSectionFromLocation);
    };
  }, []);
  const matchesStatusGroup = (status: string) => (status.toUpperCase() === 'RESOLVED') === (statusGroup === 'resolved');
  const visibleCustomers = [...customers].filter((query) => (queryId ? query.id === queryId : matchesStatusGroup(query.status))).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const visiblePartners = [...partners].filter((ticket) => (queryId ? ticket.id === queryId : matchesStatusGroup(ticket.status))).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return <section className="workspace">
    {!section && <h1 className="admin-page-title">Support queries</h1>}
    {error && <div className="admin-retry-state" role="alert"><p>{error}</p><button type="button" onClick={() => void load()} disabled={loading}>Retry</button></div>}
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
    </header>}
    {section && !queryId && <div className="support-status-tabs" role="tablist" aria-label="Filter support queries by resolution status">
      {([
        ['unresolved', 'Unresolved', (section === 'customers' ? customers : partners).filter((query) => query.status.toUpperCase() !== 'RESOLVED').length],
        ['resolved', 'Resolved', (section === 'customers' ? customers : partners).filter((query) => query.status.toUpperCase() === 'RESOLVED').length],
      ] as const).map(([value, label, count], index, tabs) => <button
        key={value}
        id={`support-tab-${value}`}
        type="button"
        role="tab"
        aria-selected={statusGroup === value}
        aria-controls="support-tab-panel"
        tabIndex={statusGroup === value ? 0 : -1}
        className={statusGroup === value ? 'active' : ''}
        onClick={() => selectStatusGroup(value)}
        onKeyDown={(event) => {
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
          event.preventDefault();
          const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
          const nextValue = tabs[nextIndex][0];
          selectStatusGroup(nextValue);
          document.getElementById(`support-tab-${nextValue}`)?.focus();
        }}
      >{label} <span>{count}</span></button>)}
    </div>}
    {!loading && section === 'customers' && (visibleCustomers.length ? <div id="support-tab-panel" role="tabpanel" aria-labelledby={`support-tab-${statusGroup}`} className="support-ticket-list">{visibleCustomers.map((query) => <article className="support-ticket-card" key={query.id}>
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
    </article>)}</div> : <div className="panel">{queryId ? 'Query not found.' : `No ${statusGroup} queries.`}</div>)}
    {!loading && section === 'partners' && (visiblePartners.length ? <div id="support-tab-panel" role="tabpanel" aria-labelledby={`support-tab-${statusGroup}`} className="support-ticket-list">{visiblePartners.map((ticket) => <article className="support-ticket-card" key={ticket.id}>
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
    </article>)}</div> : <div className="panel">{queryId ? 'Query not found.' : `No ${statusGroup} queries.`}</div>)}
  </section>;
}
