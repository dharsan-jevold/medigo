import { useEffect, useState } from 'react';
import { InlineIcon } from '../components/InlineIcon';
import { formatOrderStatus } from '../services/order-statuses';
import { OrdersPanel, type AdminOrderListItem } from './AdminOrdersPage';

export type AdminDashboardMetrics = {
  ordersToday: number;
  awaiting: number;
  inDelivery: number;
  delivered: number;
  total: number;
  statusCounts: Array<{ status: string; count: number }>;
};
type TopMedicine = { name: string; units: number; orders: number };
type AdminServiceArea = { id: string; name: string; city: string; locality: string; postalCode: string };

function localDateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function AdminOverview({
  metrics,
  workflowCounts,
  pharmacies,
  deliveryPartners,
  navigate,
  openOrders,
  loadTopMedicines,
  serviceAreas,
}: {
  metrics?: AdminDashboardMetrics;
  workflowCounts: { prescriptionRequests: number; pharmacyQuotations: number; deliveryAssignments: number } | null;
  pharmacies: number;
  deliveryPartners: number;
  navigate: (page: string) => void;
  openOrders: (status?: string, dateRange?: { from: string; to: string }) => void;
  loadTopMedicines: (from: string, to: string, areaIds: string[]) => Promise<TopMedicine[]>;
  serviceAreas: AdminServiceArea[];
}) {
  const today = new Date();
  const defaultTo = localDateString(today);
  const defaultFromDate = new Date(today); defaultFromDate.setDate(defaultFromDate.getDate() - 29);
  const [from, setFrom] = useState(localDateString(defaultFromDate));
  const [to, setTo] = useState(defaultTo);
  const [selectedAreaIds, setSelectedAreaIds] = useState<string[]>([]);
  const [topMedicines, setTopMedicines] = useState<TopMedicine[]>([]);
  const [medicinePage, setMedicinePage] = useState(1);
  const [medicineLoading, setMedicineLoading] = useState(false);
  const [medicineError, setMedicineError] = useState('');
  useEffect(() => {
    if (!from || !to || from > to) { setTopMedicines([]); return; }
    let active = true;
    setMedicineLoading(true); setMedicineError('');
    void loadTopMedicines(from, to, selectedAreaIds).then((rows) => { if (active) setTopMedicines(rows); }).catch((error: unknown) => {
      if (active) setMedicineError(error instanceof Error ? error.message : 'Could not load medicine sales.');
    }).finally(() => { if (active) setMedicineLoading(false); });
    return () => { active = false; };
  }, [from, to, selectedAreaIds, loadTopMedicines]);
  useEffect(() => { setMedicinePage(1); }, [from, to, selectedAreaIds]);
  const medicinePageSize = 5;
  const medicinePageCount = Math.max(1, Math.ceil(topMedicines.length / medicinePageSize));
  const visibleMedicines = topMedicines.slice((medicinePage - 1) * medicinePageSize, medicinePage * medicinePageSize);
  const selectedAreaNames = serviceAreas.filter((serviceArea) => selectedAreaIds.includes(serviceArea.id)).map((serviceArea) => serviceArea.name);
  const todayRange = { from: localDateString(today), to: localDateString(today) };
  const monthStart = new Date(today);
  monthStart.setDate(monthStart.getDate() - 29);
  const monthRange = { from: localDateString(monthStart), to: localDateString(today) };
  const orderMetrics = [
    { label: 'Orders today', value: metrics?.ordersToday, detail: 'Created today', tone: 'green', icon: 'package' as const, status: '', range: todayRange },
    { label: 'Awaiting action', value: metrics?.awaiting, detail: 'Needs review · last 30 days', tone: 'amber', icon: 'clock' as const, status: 'AWAITING_ACTION', range: monthRange },
    { label: 'In delivery', value: metrics?.inDelivery, detail: 'Last 30 days', tone: 'blue', icon: 'truck' as const, status: 'IN_DELIVERY', range: monthRange },
    { label: 'Delivered', value: metrics?.delivered, detail: 'Last 30 days', tone: 'neutral', icon: 'check' as const, status: 'DELIVERED', range: monthRange },
  ];
  const workspaces = [
    { label: 'Pharmacies', value: pharmacies, detail: 'In the ZIVIPLUS network', page: 'Pharmacy table', action: 'View pharmacy table' },
    { label: 'Delivery partners', value: deliveryPartners, detail: 'Available partner records', page: 'Delivery partner table', action: 'View partner table' },
  ];
  const statuses = [...(metrics?.statusCounts || [])].sort((a, b) => b.count - a.count);
  return <>
    <p className="admin-dashboard-subtitle">A focused view of order activity, delivery progress, and medicine demand.</p>
    <div className="admin-metrics" aria-label="Order summary">
      {orderMetrics.map((item) => <button type="button" className={'admin-metric ' + item.tone} data-has-orders={(item.value ?? 0) > 0} key={item.label} onClick={() => openOrders(item.status, item.range)} aria-label={`View ${item.value ?? 0} ${item.label.toLowerCase()} orders`}>
        <div><span>{item.label}</span><span className="admin-metric-icon"><InlineIcon name={item.icon} size={18} /></span></div>
        <strong>{item.value ?? '\u2014'}</strong>
        <small>{item.detail}</small>
      </button>)}
    </div>
    <section className="admin-operations admin-work-queue" aria-label="Admin work queue">
      <header><div><h2>Work queue</h2><p>Items waiting for your review or approval.</p></div></header>
      <div className="admin-operation-grid">
        <button type="button" className="admin-operation-card" data-has-work={(workflowCounts?.prescriptionRequests ?? 0) > 0} onClick={() => navigate('Prescription Requests')}>
          <span className="admin-operation-count">{workflowCounts?.prescriptionRequests.toLocaleString() ?? '—'}</span>
          <span className="admin-operation-copy"><strong>Manual assignments</strong><small>Monitor pharmacy searches and manage older requests.</small></span>
          <span className="admin-operation-action">View requests<b aria-hidden="true">&rarr;</b></span>
        </button>
        <button type="button" className="admin-operation-card" data-has-work={(workflowCounts?.pharmacyQuotations ?? 0) > 0} onClick={() => navigate('Pharmacy Quotations')}>
          <span className="admin-operation-count">{workflowCounts?.pharmacyQuotations.toLocaleString() ?? '—'}</span>
          <span className="admin-operation-copy"><strong>Awaiting customer</strong><small>Track quotes sent to customers.</small></span>
          <span className="admin-operation-action">View quotations<b aria-hidden="true">&rarr;</b></span>
        </button>
      </div>
    </section>
    <div className="admin-insights-grid">
    <section className="admin-status-panel admin-insight-status" aria-label="Order status breakdown">
      <header><div><h2>Order status</h2><p>{statuses[0] ? `Most common: ${formatOrderStatus(statuses[0].status)} (${statuses[0].count}) · last 30 days` : 'Breakdown for the last 30 days'}</p></div><span>{metrics?.total ?? '\u2014'} orders</span></header>
      {statuses.length ? <div className="admin-status-list">{statuses.map((item) => {
        const percentage = metrics?.total ? Math.round(item.count / metrics.total * 100) : 0;
        return <button type="button" className="admin-status-row" key={item.status} onClick={() => openOrders(`EXACT:${item.status}`, monthRange)} aria-label={`View ${item.count} ${formatOrderStatus(item.status)} orders`}>
          <div className="admin-status-label"><span>{formatOrderStatus(item.status)}</span><strong>{item.count}</strong></div>
          <div className="admin-status-track"><i className={'status-' + item.status.toLowerCase().replaceAll('_', '-')} style={{ width: `${percentage}%` }} /></div>
        </button>;
      })}</div> : <p className="admin-status-empty">No order activity in this period.</p>}
    </section>
    <section className="admin-medicine-panel admin-insight-medicines" aria-label="Top sold medicines">
      <header><div><h2>Medicine overview</h2><p>Top sold medicines from delivered orders</p></div></header>
      <div className="admin-medicine-filters">
        <label>Date from<input type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} /></label>
        <label>Date to<input type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} /></label>
        <div className="admin-medicine-area admin-area-picker">
          <span>Areas</span>
          <details>
            <summary title={selectedAreaNames.join(', ') || 'All areas'}>{selectedAreaNames.length ? selectedAreaNames.join(', ') : 'All areas'}</summary>
            <div className="admin-area-options">
              <label><input type="checkbox" checked={selectedAreaIds.length === 0} onChange={() => setSelectedAreaIds([])} /> All areas</label>
              {serviceAreas.map((serviceArea) => <label key={serviceArea.id} title={`${serviceArea.city} \u00b7 ${serviceArea.locality} \u00b7 ${serviceArea.postalCode}`}>
                <input type="checkbox" checked={selectedAreaIds.includes(serviceArea.id)} onChange={(event) => setSelectedAreaIds((current) => event.target.checked ? [...current, serviceArea.id] : current.filter((id) => id !== serviceArea.id))} />
                <span>{serviceArea.name} <small>{serviceArea.locality}, {serviceArea.city} &middot; {serviceArea.postalCode}</small></span>
              </label>)}
              {!serviceAreas.length && <p>No registered areas found.</p>}
            </div>
          </details>
        </div>
      </div>
      {medicineError ? <p className="admin-status-empty">{medicineError}</p> : medicineLoading ? <p className="admin-status-empty">Loading medicine sales…</p> : topMedicines.length ? <>
        <ol className="admin-medicine-list">{visibleMedicines.map((medicine) => <li key={medicine.name}><span><strong>{medicine.name}</strong><small>{medicine.orders} delivered {medicine.orders === 1 ? 'order' : 'orders'}</small></span><b>{medicine.units}<small> units</small></b></li>)}</ol>
        <div className="admin-medicine-pagination" aria-label="Medicine list pagination"><span>{(medicinePage - 1) * medicinePageSize + 1}–{Math.min(medicinePage * medicinePageSize, topMedicines.length)} of {topMedicines.length}</span><div><button type="button" disabled={medicinePage <= 1} onClick={() => setMedicinePage((current) => Math.max(1, current - 1))}>Previous</button><span>Page {medicinePage} of {medicinePageCount}</span><button type="button" disabled={medicinePage >= medicinePageCount} onClick={() => setMedicinePage((current) => Math.min(medicinePageCount, current + 1))}>Next</button></div></div>
      </> : <p className="admin-status-empty">No delivered medicine sales for this selection.</p>}
    </section>
    </div>
    <section className="admin-operations" aria-label="Operational areas">
      <header><div><h2>Operations</h2></div></header>
      <div className="admin-operation-grid">
        {workspaces.map((item) => <button className="admin-operation-card" key={item.page} onClick={() => navigate(item.page)}>
          <span className="admin-operation-count">{item.value}</span>
          <span className="admin-operation-copy"><strong>{item.label}</strong><small>{item.detail}</small></span>
          <span className="admin-operation-action">{item.action}<b aria-hidden="true">&rarr;</b></span>
        </button>)}
      </div>
    </section>
  </>;
}

export default function AdminDashboardPage({
  metrics,
  workflowCounts,
  pharmacies,
  deliveryPartners,
  navigate,
  openOrders,
  loadTopMedicines,
  serviceAreas,
  orders,
  total,
  openOrder,
}: {
  metrics?: AdminDashboardMetrics;
  workflowCounts: { prescriptionRequests: number; pharmacyQuotations: number; deliveryAssignments: number } | null;
  pharmacies: number;
  deliveryPartners: number;
  navigate: (page: string) => void;
  openOrders: (status?: string, dateRange?: { from: string; to: string }) => void;
  loadTopMedicines: (from: string, to: string, areaIds: string[]) => Promise<TopMedicine[]>;
  serviceAreas: AdminServiceArea[];
  orders: AdminOrderListItem[];
  total: number;
  openOrder: (id: string) => void;
}) {
  return <>
    <AdminOverview metrics={metrics} workflowCounts={workflowCounts} pharmacies={pharmacies} deliveryPartners={deliveryPartners} navigate={navigate} openOrders={openOrders} loadTopMedicines={loadTopMedicines} serviceAreas={serviceAreas} />
    <OrdersPanel
      orders={orders.slice(0, 5)}
      openOrder={openOrder}
      total={total}
      page={1}
      title="Recent orders"
      showFilters={false}
      showResultCount={false}
      headerAction={{ label: 'View all orders', onClick: () => navigate('Order list') }}
    />
    <button className="quiet" onClick={() => navigate('Reports')}>View reports</button>
  </>;
}
