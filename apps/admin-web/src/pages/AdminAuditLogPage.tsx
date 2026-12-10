import { useCallback, useEffect, useRef, useState } from 'react';

type Request = <T>(path: string, options?: RequestInit) => Promise<T>;
type AuditEvent = { id: string; actorId: string | null; action: string; resourceType: string; resourceId: string | null; createdAt: string };
type AuditResponse = { data: AuditEvent[]; total: number; page: number; pageSize: number };

const pageSize = 25;

export default function AdminAuditLogPage({ request }: { request: Request }) {
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [total, setTotal] = useState(0);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const requestSequence = useRef(0);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const firstResult = total ? (page - 1) * pageSize + 1 : 0;
  const lastResult = Math.min(page * pageSize, total);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const load = useCallback(async () => {
    const sequence = ++requestSequence.current;
    setBusy(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(pageSize) });
      if (search) params.set('search', search);
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      const result = await request<AuditResponse>(`/admin/audit?${params.toString()}`);
      if (sequence === requestSequence.current) {
        setEvents(result.data);
        setTotal(result.total);
      }
    } catch (cause) {
      if (sequence === requestSequence.current) {
        setError(cause instanceof Error ? cause.message : 'Could not load audit log');
      }
    } finally {
      if (sequence === requestSequence.current) setBusy(false);
    }
  }, [request, search, from, to, page]);

  useEffect(() => {
    void load();
    return () => { requestSequence.current += 1; };
  }, [load]);

  function clearFilters() {
    setSearchInput('');
    setSearch('');
    setFrom('');
    setTo('');
    setPage(1);
  }

  return <section className="panel admin-panel admin-audit-log">
    <div className="admin-audit-filters">
      <label className="admin-audit-search">Search
        <input
          className="admin-input"
          type="search"
          aria-label="Search audit actions, actors, or resources"
          placeholder="Action, actor ID, or resource ID"
          maxLength={120}
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
        />
      </label>
      <div className="admin-audit-date-filters">
        <label>From
          <input className="admin-input" type="date" aria-label="Audit events from date" max={to || undefined} value={from} onChange={(event) => { setFrom(event.target.value); setPage(1); }} />
        </label>
        <label>To
          <input className="admin-input" type="date" aria-label="Audit events to date" min={from || undefined} value={to} onChange={(event) => { setTo(event.target.value); setPage(1); }} />
        </label>
      </div>
      <button type="button" className="quiet admin-audit-clear" onClick={clearFilters} disabled={!searchInput && !from && !to}>Clear filters</button>
    </div>
    <p className="muted admin-audit-result-count" aria-live="polite">
      {total ? `Showing ${firstResult}–${lastResult} of ${total} events` : '0 events'}
    </p>
    {error && <div className="admin-retry-state" role="alert"><p>{error}</p><button type="button" onClick={() => void load()} disabled={busy}>Retry</button></div>}
    <div className="table-wrap">
      <table className="admin-responsive-table audit-log-table"><thead><tr><th>Action</th><th>Resource</th><th>Resource ID</th><th>Actor ID</th><th>Time</th></tr></thead><tbody>
        {events.map((event) => <tr key={event.id}><td>{event.action.replaceAll('_', ' ')}</td><td>{event.resourceType}</td><td>{event.resourceId || '—'}</td><td>{event.actorId || 'System'}</td><td>{new Date(event.createdAt).toLocaleString()}</td></tr>)}
      </tbody></table>
      {busy && <p className="muted" role="status">Loading audit events…</p>}
      {!busy && !error && events.length === 0 && <div className="muted empty" role="status">
        <strong>{search || from || to ? "No matching audit events" : "No audit events yet"}</strong>
        <p>{search ? <>No events match “{search}”. Try another keyword.</> : from || to ? "Try a different date range." : "Recorded actions will appear here."}</p>
        {(search || from || to) && <button type="button" className="quiet" onClick={clearFilters}>Clear filters</button>}
      </div>}
    </div>
    <div className="admin-pagination admin-audit-pagination">
      <span className="muted">Page <strong>{page}</strong> of {pageCount}</span>
      <div className="actions">
        <button type="button" disabled={busy || page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</button>
        <button type="button" disabled={busy || page >= pageCount} onClick={() => setPage((current) => current + 1)}>Next</button>
      </div>
    </div>
  </section>;
}
