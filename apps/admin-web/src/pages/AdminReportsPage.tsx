import { useEffect, useState, type FormEvent } from 'react';
import { InlineIcon } from '../components/InlineIcon';
import { formatOrderStatus } from '../services/order-statuses';

type Request = <T>(path: string, options?: RequestInit) => Promise<T>;
type ReportMetrics = {
  total: number;
  awaiting: number;
  inDelivery: number;
  delivered: number;
  statusCounts: Array<{ status: string; count: number }>;
  daily: Array<{ day: string; count: number }>;
};
const inputClass = 'admin-input';

export default function AdminReportsPage({ request }: { request: Request }) {
  const today = new Date();
  const prior = new Date(today);
  prior.setDate(prior.getDate() - 29);
  const [from, setFrom] = useState(prior.toISOString().slice(0, 10));
  const [to, setTo] = useState(today.toISOString().slice(0, 10));
  const [metrics, setMetrics] = useState<ReportMetrics | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function load(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    setBusy(true);
    setError('');
    try {
      setMetrics(await request<ReportMetrics>(`/admin/metrics?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`));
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
