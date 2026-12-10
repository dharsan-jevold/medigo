import { useEffect, useState } from 'react';
import { InlineIcon } from '../components/InlineIcon';

type Request = <T>(path: string, options?: RequestInit) => Promise<T>;
type Period = 'TODAY' | 'LAST_7_DAYS' | 'LAST_30_DAYS' | 'THIS_MONTH' | 'LAST_MONTH' | 'THIS_FY' | 'CUSTOM';
type SummaryValue = { count: number; amount: number };
type FinancialTransaction = {
  id: string;
  type: string;
  partyName: string;
  orderPublicId: string | null;
  payoutReference: string | null;
  status: string;
  amount: number;
  currency: string;
  date: string;
  reference: string | null;
  method: string | null;
};
type TransactionResponse = {
  data: FinancialTransaction[];
  total: number;
  summary: {
    customer: SummaryValue;
    pharmacy: SummaryValue;
    deliveryPartner: SummaryValue;
    refunds: SummaryValue;
  };
};
type PharmacyDirectoryResponse = {
  summary: { dueAmount: number; pendingAmount: number };
  pharmacies: Array<{ id: string; name: string; dueAmount: number }>;
};
type PendingEarning = { partner?: { id: string; name: string }; amount: number; earningsCount: number };
type RefundRecord = {
  status: string;
  refundStatus?: string | null;
  refundAmount?: number | string | null;
};

const workflows = [
  {
    title: 'Transactions',
    action: 'Open transaction history',
    page: 'Transactions',
  },
  {
    title: 'Payment settlements',
    action: 'Manage settlements',
    page: 'Pharmacy Settlements',
  },
  {
    title: 'Delivery payouts',
    action: 'Manage delivery payouts',
    page: 'Delivery Settlements',
  },
  {
    title: 'Refunds & cancellations',
    action: 'Review refunds',
    page: 'Refunds',
  },
];

function localDateValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function periodRange(period: Period) {
  const to = new Date();
  const from = new Date(to);
  if (period === 'TODAY') { /* keep today's date */ }
  else if (period === 'LAST_7_DAYS') from.setDate(from.getDate() - 6);
  else if (period === 'LAST_30_DAYS') from.setDate(from.getDate() - 29);
  else if (period === 'THIS_MONTH') from.setDate(1);
  else if (period === 'LAST_MONTH') { from.setDate(1); from.setMonth(from.getMonth() - 1); to.setDate(0); }
  else if (period === 'THIS_FY') from.setFullYear(to.getMonth() >= 3 ? to.getFullYear() : to.getFullYear() - 1, 3, 1);
  return { from: localDateValue(from), to: localDateValue(to) };
}

function periodQuery(from: string, to: string) {
  const query = new URLSearchParams({ from, to, page: '1', limit: '20' });
  return `?${query.toString()}`;
}

function utcDateValue(date: Date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
}

function buildTrendBuckets(from: string, to: string) {
  const start = new Date(`${from}T00:00:00.000Z`);
  const end = new Date(`${to}T00:00:00.000Z`);
  const days = Math.max(1, Math.floor((end.getTime() - start.getTime()) / 86400000) + 1);
  const count = Math.min(6, days);
  return Array.from({ length: count }, (_, index) => {
    const first = Math.floor(index * days / count);
    const after = Math.floor((index + 1) * days / count);
    const fromDate = new Date(start.getTime() + first * 86400000);
    const toDate = new Date(start.getTime() + Math.max(first, after - 1) * 86400000);
    const labelDate = (date: Date) => date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
    return { from: utcDateValue(fromDate), to: utcDateValue(toDate), label: count === 1 ? labelDate(fromDate) : `${labelDate(fromDate)}–${labelDate(toDate)}` };
  });
}

function formatINR(value: number | string | null | undefined) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function formatChartINR(value: number) {
  if (value >= 100000) return `₹${(value / 100000).toFixed(value >= 1000000 ? 1 : 0)}L`;
  if (value >= 1000) return `₹${(value / 1000).toFixed(value >= 100000 ? 0 : 1)}K`;
  return `₹${Math.round(value)}`;
}

function transactionLabel(type: string) {
  const labels: Record<string, string> = {
    CUSTOMER_PAYMENT: 'Customer payment',
    PHARMACY_SETTLEMENT: 'Pharmacy settlement',
    DELIVERY_PAYOUT: 'Delivery payout',
    REFUND: 'Customer refund',
  };
  return labels[type] || type.replaceAll('_', ' ').toLowerCase().replace(/(^| )\w/g, (letter) => letter.toUpperCase());
}

const periodOptions: Array<{ value: Exclude<Period, 'CUSTOM'>; label: string }> = [
  { value: 'TODAY', label: 'Today' }, { value: 'LAST_7_DAYS', label: 'Last 7 Days' },
  { value: 'LAST_30_DAYS', label: 'Last 30 Days' }, { value: 'THIS_MONTH', label: 'This Month' },
  { value: 'LAST_MONTH', label: 'Last Month' }, { value: 'THIS_FY', label: 'This FY' },
];

export default function AdminFinancialsPage({ request, navigate, overview, onOverviewChange }: { request: Request; navigate: (page: string) => void; overview: boolean; onOverviewChange: (open: boolean) => void }) {
  const [period, setPeriod] = useState<Period>('THIS_MONTH');
  const [dateRange, setDateRange] = useState(() => periodRange('THIS_MONTH'));
  const [transactions, setTransactions] = useState<TransactionResponse | null>(null);
  const [trend, setTrend] = useState<Array<{ label: string; revenue: number; expenses: number }>>([]);
  const [trendLoading, setTrendLoading] = useState(true);
  const [pharmacyDirectory, setPharmacyDirectory] = useState<PharmacyDirectoryResponse | null>(null);
  const [pendingEarnings, setPendingEarnings] = useState<PendingEarning[] | null>(null);
  const [refunds, setRefunds] = useState<RefundRecord[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);
  const [reloadKey, setReloadKey] = useState(0);
  const [showChartData, setShowChartData] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrors([]);
    const results = Promise.allSettled([
      request<TransactionResponse>(`/admin/transactions${periodQuery(dateRange.from, dateRange.to)}`),
      request<PharmacyDirectoryResponse>('/admin/financials/pharmacies?status=HAS_DUE'),
      request<PendingEarning[]>('/admin/earnings/pending'),
      request<RefundRecord[]>('/admin/refunds'),
    ]);
    void results.then(([transactionResult, pharmacyResult, earningResult, refundResult]) => {
      if (!active) return;
      const nextErrors: string[] = [];
      if (transactionResult.status === 'fulfilled') setTransactions(transactionResult.value);
      else nextErrors.push('Payment and settlement totals could not be loaded.');
      if (pharmacyResult.status === 'fulfilled') setPharmacyDirectory(pharmacyResult.value);
      else nextErrors.push('Pharmacy amounts due could not be loaded.');
      if (earningResult.status === 'fulfilled') setPendingEarnings(earningResult.value);
      else nextErrors.push('Pending delivery earnings could not be loaded.');
      if (refundResult.status === 'fulfilled') setRefunds(refundResult.value);
      else nextErrors.push('Refund queue could not be loaded.');
      setErrors(nextErrors);
      setLoading(false);
    });
    return () => { active = false; };
  }, [request, dateRange, reloadKey]);

  useEffect(() => {
    if (!dateRange.from || !dateRange.to || dateRange.from > dateRange.to) {
      setTrend([]);
      setTrendLoading(false);
      return;
    }
    let active = true;
    setTrendLoading(true);
    const buckets = buildTrendBuckets(dateRange.from, dateRange.to);
    void Promise.allSettled(buckets.map((bucket) => request<TransactionResponse>(`/admin/transactions${periodQuery(bucket.from, bucket.to)}`)))
      .then((results) => {
        if (!active) return;
        setTrend(results.map((result, index) => {
          if (result.status !== 'fulfilled') return { label: buckets[index].label, revenue: 0, expenses: 0 };
          const totals = result.value.summary;
          return {
            label: buckets[index].label,
            revenue: totals.customer.amount,
            expenses: totals.pharmacy.amount + totals.deliveryPartner.amount + totals.refunds.amount,
          };
        }));
        setTrendLoading(false);
      });
    return () => { active = false; };
  }, [request, dateRange, reloadKey]);

  const summary = transactions?.summary;
  const pendingRefunds = refunds?.filter((refund) => refund.refundStatus === 'PENDING' || refund.status === 'REFUND_PENDING') ?? [];
  const pendingRefundAmount = refunds === null ? null : pendingRefunds.reduce((sum, refund) => sum + (Number(refund.refundAmount) || 0), 0);
  const pendingDeliveryAmount = pendingEarnings === null ? null : pendingEarnings.reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
  const pendingDeliveryCount = pendingEarnings === null ? null : pendingEarnings.reduce((sum, row) => sum + (Number(row.earningsCount) || 0), 0);
  const averagePaidOrder = summary?.customer.count ? summary.customer.amount / summary.customer.count : 0;
  const partnerPayouts = (summary?.pharmacy.amount || 0) + (summary?.deliveryPartner.amount || 0);
  const netCustomerCollections = (summary?.customer.amount || 0) - (summary?.refunds.amount || 0);
  const metricCards = [
    { label: 'Paid customer order value', amount: summary?.customer.amount, count: summary?.customer.count, note: 'Confirmed online customer payments', icon: 'check' as const, tone: 'green' },
    { label: 'Pharmacy settlements paid', amount: summary?.pharmacy.amount, count: summary?.pharmacy.count, note: 'Recorded transfers in this period', icon: 'file' as const, tone: 'orange' },
    { label: 'Delivery payouts paid', amount: summary?.deliveryPartner.amount, count: summary?.deliveryPartner.count, note: 'Paid payout batches in this period', icon: 'truck' as const, tone: 'blue' },
    { label: 'Customer refunds completed', amount: summary?.refunds.amount, count: summary?.refunds.count, note: 'Completed refund outcomes', icon: 'report' as const, tone: 'red' },
    { label: 'Pharmacy settlement due', amount: pharmacyDirectory?.summary.dueAmount, count: pharmacyDirectory?.pharmacies.length, note: 'Delivered orders awaiting settlement', icon: 'alert' as const, tone: 'amber' },
    { label: 'Delivery earnings pending', amount: pendingDeliveryAmount ?? undefined, count: pendingDeliveryCount ?? undefined, note: 'Credits not in a payout batch', icon: 'truck' as const, tone: 'cyan' },
    { label: 'Refunds awaiting action', amount: pendingRefundAmount ?? undefined, count: refunds === null ? undefined : pendingRefunds.length, note: 'Current requests awaiting review', icon: 'clock' as const, tone: 'rose' },
    { label: 'Pharmacy balances pending', amount: pharmacyDirectory?.summary.pendingAmount, count: pharmacyDirectory?.pharmacies.length, note: 'Unsettled pharmacy order balance', icon: 'alert' as const, tone: 'amber' },
    { label: 'Total partner payments', amount: summary ? partnerPayouts : undefined, count: (summary?.pharmacy.count || 0) + (summary?.deliveryPartner.count || 0), note: 'Pharmacy settlements + delivery payouts', icon: 'file' as const, tone: 'blue' },
    { label: 'Net customer collections', amount: summary ? netCustomerCollections : undefined, count: summary?.customer.count, note: 'Paid orders less completed refunds', icon: 'report' as const, tone: 'green' },
    { label: 'Total transactions', amount: transactions?.total, count: transactions?.total, note: 'Payment and refund records in this period', icon: 'grid' as const, tone: 'cyan', numeric: true },
    { label: 'Average paid order value', amount: summary ? averagePaidOrder : undefined, count: summary?.customer.count, note: 'Average of confirmed paid orders', icon: 'grid' as const, tone: 'blue' },
  ];
  const trendMaximum = Math.max(1, ...trend.flatMap((point) => [point.revenue, point.expenses]));
  const trendCoordinates = (key: 'revenue' | 'expenses') => trend.map((point, index) => ({
    x: trend.length < 2 ? 400 : 58 + index * (684 / (trend.length - 1)),
    y: 216 - point[key] / trendMaximum * 176,
  }));
  const trendLine = (key: 'revenue' | 'expenses') => trendCoordinates(key).map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' ');
  const workflowContext = (page: string) => {
    if (page === 'Pharmacy Settlements') {
      return pharmacyDirectory
        ? `${formatINR(pharmacyDirectory.summary.dueAmount)} currently due · ${pharmacyDirectory.pharmacies.length} pharmacies`
        : loading ? 'Loading pharmacy balances…' : 'Pharmacy balances unavailable';
    }
    if (page === 'Delivery Settlements') {
      return pendingDeliveryAmount === null
        ? loading ? 'Loading pending earnings…' : 'Pending earnings unavailable'
        : `${pendingDeliveryCount?.toLocaleString() ?? 0} credits · ${formatINR(pendingDeliveryAmount)} pending across ${pendingEarnings?.length ?? 0} partners`;
    }
    if (page === 'Refunds') {
      return pendingRefundAmount === null
        ? loading ? 'Loading refund queue…' : 'Refund queue unavailable'
        : `${pendingRefunds.length} pending refunds · ${formatINR(pendingRefundAmount)}`;
    }
    return null;
  };
  const customerActivities = transactions?.data.filter((entry) => entry.type === 'CUSTOMER_PAYMENT').slice(0, 5) ?? [];
  const partnerActivities = transactions?.data.filter((entry) => entry.type !== 'CUSTOMER_PAYMENT').slice(0, 5) ?? [];

  const renderActivityList = (rows: FinancialTransaction[]) => rows.length ? <div className="financial-overview-activity-list">
    {rows.map((entry) => <article className="financial-overview-activity-row" key={entry.id}>
      <span className={`financial-overview-activity-icon ${entry.type.toLowerCase()}`}><InlineIcon name={entry.type === 'CUSTOMER_PAYMENT' ? 'check' : entry.type === 'DELIVERY_PAYOUT' ? 'truck' : entry.type === 'REFUND' ? 'report' : 'file'} size={16} /></span>
      <div className="financial-overview-activity-copy"><strong>{entry.partyName}</strong><small>{transactionLabel(entry.type)}{entry.orderPublicId ? ` · ${entry.orderPublicId}` : entry.payoutReference ? ` · ${entry.payoutReference}` : ''}</small><time dateTime={entry.date}>{new Date(entry.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</time></div>
      <div className="financial-overview-activity-value"><strong>{entry.currency === 'INR' ? formatINR(entry.amount) : `${entry.currency} ${Number(entry.amount).toFixed(2)}`}</strong><span className={`financial-overview-activity-status ${['PAID', 'REFUNDED'].includes(entry.status) ? 'paid' : ['FAILED', 'REJECTED'].includes(entry.status) ? 'failed' : 'pending'}`}>{entry.status.replaceAll('_', ' ')}</span></div>
    </article>)}
  </div> : <p className="financial-overview-empty">No activity for this period.</p>;

  if (overview) {
    return <section className="workspace financial-overview">
      <header className="financial-overview-detail-heading">
        <div className="financial-overview-title-layout">
          <button type="button" className="financial-icon-back" aria-label="Back to Financials" onClick={() => onOverviewChange(false)}><span aria-hidden="true">&lt;</span></button>
          <div className="financial-overview-title"><p className="financial-overview-eyebrow">ZIVIPLUS ADMIN FINANCE</p><h2>Financials overview</h2><p>Customer payments, pharmacy settlements, delivery payouts, and refunds.</p></div>
        </div>
        <div className="financial-overview-range-controls">
          <label className="financial-overview-period">From<input type="date" className="admin-input" max={dateRange.to || undefined} value={dateRange.from} onChange={(event) => { setPeriod('CUSTOM'); setDateRange((range) => ({ ...range, from: event.target.value })); }} /></label>
          <label className="financial-overview-period">To<input type="date" className="admin-input" min={dateRange.from || undefined} value={dateRange.to} onChange={(event) => { setPeriod('CUSTOM'); setDateRange((range) => ({ ...range, to: event.target.value })); }} /></label>
        </div>
        <div className="financial-overview-presets">{periodOptions.map((option) => <button type="button" key={option.value} className={period === option.value ? 'active' : ''} aria-pressed={period === option.value} onClick={() => { setPeriod(option.value); setDateRange(periodRange(option.value)); }}>{option.label}</button>)}</div>
      </header>
      {errors.length > 0 && <div className="financial-overview-errors" role="alert">
        <div><strong>Some finance data is unavailable.</strong><span>{errors.join(' ')}</span></div>
        <button type="button" className="quiet" onClick={() => setReloadKey((key) => key + 1)}>Retry unavailable data</button>
      </div>}
      <section className="financial-overview-metrics" aria-label="Financial overview cards" aria-busy={loading}>
        {metricCards.map((card) => <article className={`financial-overview-metric ${card.tone}`} key={card.label}>
          <div className="financial-overview-metric-heading"><span>{card.label}</span><i><InlineIcon name={card.icon} size={20} /></i></div>
          <strong>{card.amount === undefined ? '—' : card.label === 'Total transactions' ? card.amount.toLocaleString() : formatINR(card.amount)}</strong>
          <small>{card.count === undefined ? 'Loading total' : `${card.count.toLocaleString()} records`} · {card.note}</small>
        </article>)}
      </section>
      <section className="financial-panel financial-overview-chart" aria-label="Customer collections and partner payments chart" aria-busy={trendLoading}>
        <header className="financial-overview-panel-heading">
          <div><h3>Customer Collections vs Partner Payments</h3><p>Customer payments compared with pharmacy settlements, delivery payouts, and refunds.</p></div>
          {trend.length > 0 && <button type="button" className="quiet financial-overview-data-toggle" aria-expanded={showChartData} aria-controls="financial-overview-chart-data" onClick={() => setShowChartData((visible) => !visible)}>
            {showChartData ? 'Hide chart data' : 'View chart data'}
          </button>}
        </header>
        <div className="financial-overview-chart-legend"><span className="revenue">Customer collections</span><span className="expenses">Partner payouts & refunds</span></div>
        {trendLoading ? <p className="financial-overview-chart-state" role="status">Loading chart…</p> : trend.length ? <svg className="financial-overview-line-chart" viewBox="0 0 800 270" role="img" aria-label={trend.map((point) => `${point.label}: customer collections ${formatINR(point.revenue)}, partner payouts and refunds ${formatINR(point.expenses)}`).join('; ')}>
          <defs><linearGradient id="financialRevenueFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#244aa5" stopOpacity=".65" /><stop offset="100%" stopColor="#244aa5" stopOpacity="0" /></linearGradient></defs>
          {[40, 84, 128, 172, 216].map((y) => <line key={y} x1="58" x2="750" y1={y} y2={y} className="gridline" />)}
          {[216, 172, 128, 84, 40].map((y, index) => {
            const value = trendMaximum * (4 - index) / 4;
            return <text key={`y-${y}`} x="50" y={y + 4} textAnchor="end" className="financial-overview-y-label">{formatChartINR(value)}</text>;
          })}
          <path d={`${trendLine('revenue')} L ${trendCoordinates('revenue')[trend.length - 1]?.x ?? 750} 216 L ${trendCoordinates('revenue')[0]?.x ?? 58} 216 Z`} className="revenue-area" />
          <path d={trendLine('revenue')} className="revenue-line" />
          <path d={trendLine('expenses')} className="expenses-line" />
          {trendCoordinates('revenue').map((point, index) => <circle key={`rev-${index}`} cx={point.x} cy={point.y} r="3.5" className="revenue-point"><title>{trend[index].label}: {formatINR(trend[index].revenue)}</title></circle>)}
          {trendCoordinates('expenses').map((point, index) => <circle key={`exp-${index}`} cx={point.x} cy={point.y} r="3" className="expenses-point"><title>{trend[index].label}: {formatINR(trend[index].expenses)}</title></circle>)}
          {trend.map((point, index) => <text key={point.label} x={trend.length < 2 ? 400 : 58 + index * (684 / (trend.length - 1))} y="250" textAnchor="middle" className="x-label">{point.label}</text>)}
        </svg> : <p className="financial-overview-chart-state">No financial totals for this period.</p>}
        {showChartData && trend.length > 0 && <div id="financial-overview-chart-data" className="table-wrap financial-overview-chart-table">
          <table>
            <caption>Financial totals for each chart period</caption>
            <thead><tr><th scope="col">Period</th><th scope="col">Customer collections</th><th scope="col">Partner payouts & refunds</th></tr></thead>
            <tbody>{trend.map((point) => <tr key={point.label}><th scope="row">{point.label}</th><td>{formatINR(point.revenue)}</td><td>{formatINR(point.expenses)}</td></tr>)}</tbody>
          </table>
        </div>}
      </section>
      <p className="financial-overview-note">Settled totals follow the selected period; pharmacy, delivery, and refund amounts show current queues. Customer order value reflects orders currently marked paid, not provider reconciliation or a general ledger.</p>
      <section id="financial-recent-activities" className="financial-overview-recent-grid" aria-label="Recent financial activity">
        {loading && !transactions ? <div className="financial-panel"><p className="financial-overview-empty" role="status">Loading financial activity…</p></div> : <>
          <section className="financial-panel financial-overview-activity">
            <header className="financial-overview-panel-heading"><div><h3>Customer payment activity</h3><p>Recent customer order payment records.</p></div><span className="financial-overview-panel-count">{customerActivities.length}</span></header>
            {renderActivityList(customerActivities)}
            <button type="button" className="text-button financial-overview-view-action" onClick={() => navigate('Transactions')}>View transaction history <span aria-hidden="true">→</span></button>
          </section>
          <section className="financial-panel financial-overview-activity">
            <header className="financial-overview-panel-heading"><div><h3>Partner payments & refunds</h3><p>Recorded pharmacy settlements, delivery payouts, and refunds.</p></div><span className="financial-overview-panel-count">{partnerActivities.length}</span></header>
            {renderActivityList(partnerActivities)}
            <button type="button" className="text-button financial-overview-view-action" onClick={() => navigate('Pharmacy Settlements')}>View partner settlements <span aria-hidden="true">→</span></button>
          </section>
        </>}
      </section>
    </section>;
  }

  return <section className="workspace financial-overview">
    {errors.length > 0 && <div className="financial-overview-errors" role="status">
      <strong>Some finance data is unavailable.</strong>
      <span>{errors.join(' ')}</span>
    </div>}

    <div className="admin-partner-operation-cards orders-home-cards financial-workflow-cards">
      <button type="button" className="admin-partner-operation-card orders-home-card" onClick={() => onOverviewChange(true)}>
        <span className="admin-partner-operation-copy"><span className="orders-home-card-heading"><strong>Financials overview</strong></span></span>
        <span className="admin-partner-operation-action">Open financial overview <span aria-hidden="true">→</span></span>
      </button>

      {workflows.map((workflow) => <button key={workflow.page} type="button" className="admin-partner-operation-card orders-home-card" onClick={() => navigate(workflow.page)}>
        <span className="admin-partner-operation-copy">
          <span className="orders-home-card-heading"><strong>{workflow.title}</strong></span>
          {workflowContext(workflow.page) && <small className="financial-overview-workflow-context">{workflowContext(workflow.page)}</small>}
        </span>
        <span className="admin-partner-operation-action">{workflow.action} <span aria-hidden="true">→</span></span>
      </button>)}
    </div>
  </section>;
}
