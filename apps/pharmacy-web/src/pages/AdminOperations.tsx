import { useEffect, useState, type FormEvent } from 'react';
import { formatOrderStatus, orderStatuses } from '../services/order-statuses';

type Request = <T>(path: string, options?: RequestInit) => Promise<T>;
type DirectoryRecord = {
  id: string;
  name: string;
  area?: string;
  licenseRef?: string | null;
  phone?: string;
  active: boolean;
  user?: { email: string; active?: boolean } | null;
  _count?: { assignments?: number };
};
type Medicine = { id: string; name: string; strength: string; dosageForm: string; active: boolean };
type Customer = {
  id: string;
  name: string;
  phone: string;
  users?: Array<{ email: string; active: boolean }>;
  orders?: Array<{ id: string; publicId: string; status: string; createdAt: string }>;
  _count?: { orders: number };
};
type AuditEvent = { id: string; actorId: string | null; action: string; resourceType: string; resourceId: string | null; createdAt: string };
type AuditResult = { data: AuditEvent[]; total: number; page: number; pageSize: number };
type Metrics = {
  total: number;
  awaiting: number;
  inDelivery: number;
  delivered: number;
  statusCounts: Array<{ status: string; count: number }>;
  daily: Array<{ day: string; count: number }>;
};

const inputClass = 'admin-input';

export default function AdminOperations({
  page,
  request,
  openOrder,
}: {
  page: string;
  request: Request;
  openOrder: (id: string) => void;
}) {
  if (page === 'Pharmacies' || page === 'Delivery partners') {
    return <NetworkDirectory key={page} page={page} request={request} />;
  }
  if (page === 'Medicines') return <MedicineCatalog request={request} />;
  if (page === 'Customers') return <CustomerDirectory request={request} openOrder={openOrder} />;
  if (page === 'Reports') return <Reports request={request} />;
  if (page === 'Audit log') return <AuditLog request={request} />;
  return null;
}

function NetworkDirectory({ page, request }: { page: string; request: Request }) {
  const pharmacy = page === 'Pharmacies';
  const endpoint = pharmacy ? '/admin/pharmacies' : '/admin/delivery-partners';
  const [records, setRecords] = useState<DirectoryRecord[]>([]);
  const [query, setQuery] = useState('');
  const [editor, setEditor] = useState<DirectoryRecord | 'new' | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);

  async function load() {
    setBusy(true);
    setError('');
    try {
      const suffix = !pharmacy && query.trim() ? `?q=${encodeURIComponent(query.trim())}` : '';
      setRecords(await request<DirectoryRecord[]>(`${endpoint}${suffix}`));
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
    const values = new FormData(event.currentTarget);
    const createLogin = editor === 'new' && Boolean(values.get('email'));
    if (createLogin && !values.get('password')) {
      setError('Enter an initial password when creating a login account.');
      return;
    }
    const payload = pharmacy
      ? {
          name: values.get('name'),
          area: values.get('area'),
          licenseRef: values.get('licenseRef') || undefined,
          ...(createLogin ? { email: values.get('email'), password: values.get('password') } : {}),
        }
      : {
          name: values.get('name'),
          phone: values.get('phone'),
          ...(createLogin ? { email: values.get('email'), password: values.get('password') } : {}),
        };
    setSaving(true);
    setError('');
    try {
      const id = typeof editor === 'object' && editor ? `/${editor.id}` : '';
      await request(`${endpoint}${id}`, { method: id ? 'PATCH' : 'POST', body: JSON.stringify(payload) });
      setEditor(null);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : `Could not save ${page.toLowerCase()}`);
    } finally {
      setSaving(false);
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
    <section className="panel admin-panel">
      <div className="admin-toolbar">
        <input className={inputClass} aria-label={`Search ${page.toLowerCase()}`} placeholder="Search by name or phone" value={query} onChange={(event) => setQuery(event.target.value)} />
        <button className="primary" onClick={() => setEditor('new')}>Add {pharmacy ? 'pharmacy' : 'partner'}</button>
        <button onClick={() => void load()} disabled={busy}>Refresh</button>
      </div>
      {error && <p className="error">{error}</p>}
      {editor && (
        <form className="admin-editor" onSubmit={save}>
          <h3>{editor === 'new' ? 'Add' : 'Edit'} {pharmacy ? 'pharmacy' : 'delivery partner'}</h3>
          <label>Name<input className={inputClass} name="name" required maxLength={160} defaultValue={typeof editor === 'object' ? editor.name : ''} /></label>
          {pharmacy ? <>
            <label>Area<input className={inputClass} name="area" required maxLength={100} defaultValue={typeof editor === 'object' ? editor.area : ''} /></label>
            <label>License reference<input className={inputClass} name="licenseRef" maxLength={100} defaultValue={typeof editor === 'object' ? editor.licenseRef || '' : ''} /></label>
            {editor === 'new' && <>
              <label>Login email (optional)<input className={inputClass} name="email" type="email" /></label>
              <label>Initial password (required when adding login)<input className={inputClass} name="password" type="password" minLength={8} /></label>
            </>}
          </> : <>
            <label>Phone<input className={inputClass} name="phone" type="tel" required defaultValue={typeof editor === 'object' ? editor.phone : ''} /></label>
            {editor === 'new' && <>
              <label>Login email (optional)<input className={inputClass} name="email" type="email" /></label>
              <label>Initial password (required when adding login)<input className={inputClass} name="password" type="password" minLength={8} /></label>
            </>}
          </>}
          <div className="actions"><button className="primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button><button type="button" onClick={() => setEditor(null)}>Cancel</button></div>
        </form>
      )}
      <div className="table-wrap"><table><thead><tr><th>Name</th><th>{pharmacy ? 'Area' : 'Phone'}</th><th>{pharmacy ? 'License' : 'Login'}</th><th>Status</th><th>Actions</th></tr></thead><tbody>
        {records.map((record) => <tr key={record.id}>
          <td>{record.name}</td>
          <td>{pharmacy ? record.area : record.phone}</td>
          <td>{pharmacy ? record.licenseRef || '—' : record.user?.email || 'No login'}</td>
          <td><span className="status">{record.active ? 'Active' : 'Inactive'}</span></td>
          <td><div className="actions"><button onClick={() => setEditor(record)}>Edit</button><button onClick={() => void toggleActive(record)}>{record.active ? 'Deactivate' : 'Activate'}</button></div></td>
        </tr>)}
      </tbody></table>{!busy && records.length === 0 && <p className="muted empty">No {page.toLowerCase()} found.</p>}{busy && <p className="muted">Loading…</p>}</div>
    </section>
  );
}

function MedicineCatalog({ request }: { request: Request }) {
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [query, setQuery] = useState('');
  const [editor, setEditor] = useState<Medicine | 'new' | null>(null);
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
    const values = new FormData(event.currentTarget);
    const payload = {
      name: values.get('name'),
      strength: values.get('strength'),
      dosageForm: values.get('dosageForm'),
    };
    setSaving(true);
    setError('');
    try {
      const id = typeof editor === 'object' && editor ? `/${editor.id}` : '';
      await request(`/admin/medicines${id}`, { method: id ? 'PATCH' : 'POST', body: JSON.stringify(payload) });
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
    <div className="admin-toolbar"><input className={inputClass} aria-label="Search medicines" placeholder="Search name, strength, or form" value={query} onChange={(event) => setQuery(event.target.value)} /><button className="primary" onClick={() => setEditor('new')}>Add medicine</button><button onClick={() => void load()}>Refresh</button></div>
    {error && <p className="error">{error}</p>}
    {editor && <form className="admin-editor" onSubmit={save}>
      <h3>{editor === 'new' ? 'Add medicine' : 'Edit medicine'}</h3>
      <label>Name<input className={inputClass} name="name" required minLength={2} maxLength={160} defaultValue={typeof editor === 'object' ? editor.name : ''} /></label>
      <label>Strength<input className={inputClass} name="strength" required maxLength={60} defaultValue={typeof editor === 'object' ? editor.strength : ''} /></label>
      <label>Dosage form<input className={inputClass} name="dosageForm" required minLength={2} maxLength={80} defaultValue={typeof editor === 'object' ? editor.dosageForm : ''} /></label>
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
      <div className="admin-toolbar"><input className={inputClass} aria-label="Search customers" placeholder="Search name, phone, ID, or email" value={query} onChange={(event) => setQuery(event.target.value)} /><button onClick={() => void load()} disabled={busy}>Refresh</button></div>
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
      const result = await request<AuditResult>('/admin/audit');
      setEvents(result.data);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load audit log');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { void load(); }, []);

  return <section className="panel admin-panel">
    <div className="admin-toolbar"><p className="muted">Latest 100 recorded admin and order actions</p><button onClick={() => void load()} disabled={busy}>Refresh</button></div>
    {error && <p className="error">{error}</p>}
    <div className="table-wrap"><table><thead><tr><th>Action</th><th>Resource</th><th>Resource ID</th><th>Actor ID</th><th>Time</th></tr></thead><tbody>
      {events.map((event) => <tr key={event.id}><td>{event.action.replaceAll('_', ' ')}</td><td>{event.resourceType}</td><td>{event.resourceId || '—'}</td><td>{event.actorId || 'System'}</td><td>{new Date(event.createdAt).toLocaleString()}</td></tr>)}
    </tbody></table>{busy && <p className="muted">Loading…</p>}{!busy && events.length === 0 && <p className="muted empty">No audit events found.</p>}</div>
  </section>;
}
