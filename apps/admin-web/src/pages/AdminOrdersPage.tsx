import { isSearching, routeStatus } from '../../../shared-assets/PrescriptionRoute';
import { useEffect, useRef, useState } from 'react';
import { formatOrderStatus, orderStatuses } from '../services/order-statuses';

export type AdminOrderFilters = { query: string; status: string; from: string; to: string; page: number; pageSize: number; total: number };
export type AdminOrderListItem = {
  id: string;
  publicId: string;
  status: string;
  pharmacyRouting?: string | null;
  assignedPharmacyId?: string | null;
  createdAt: string;
  customer?: { name?: string; phone?: string };
  items?: Array<{ description: string }>;
  files?: Array<{ id: string }>;
  pharmacyAssignments?: Array<{ pharmacy: { name: string } }>;
};

function MobileOrderStatusMenu({ value, onChange }: { value: string; onChange: (status: string) => void }) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const options = [{ value: '', label: 'All statuses' }, ...orderStatuses.map((status) => ({ value: status, label: formatOrderStatus(status) }))];
  const selectedLabel = options.find((option) => option.value === value)?.label || 'All statuses';

  useEffect(() => {
    if (!open) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  return <div className={`order-status-mobile${open ? ' is-open' : ''}`} ref={menuRef}>
    <button
      type="button"
      className="order-status-mobile-trigger"
      aria-label={`Filter by status: ${selectedLabel}`}
      aria-expanded={open}
      onClick={() => setOpen((current) => !current)}
    >
      <span>{selectedLabel}</span><span className="order-status-mobile-chevron" aria-hidden="true" />
    </button>
    {open && <div className="order-status-mobile-menu" role="group" aria-label="Order status options">
      {options.map((option) => <button
        key={option.value || 'all'}
        type="button"
        className="order-status-mobile-option"
        aria-pressed={value === option.value}
        onClick={() => {
          onChange(option.value);
          setOpen(false);
        }}
      >
        {option.label}
      </button>)}
    </div>}
  </div>;
}

export function OrdersPanel({
  orders,
  openOrder,
  total = orders.length,
  page = 1,
  filters,
  onFiltersChange,
  showFilters = true,
  showCustomerDetails = true,
  showStatusTabs = false,
  showStatusFilter = true,
  title,
  showResultCount = true,
  headerAction,
}: {
  orders: AdminOrderListItem[];
  openOrder: (id: string) => void;
  total?: number;
  page?: number;
  filters?: AdminOrderFilters;
  onFiltersChange?: (filters: Partial<AdminOrderFilters>) => void;
  showFilters?: boolean;
  showCustomerDetails?: boolean;
  showStatusTabs?: boolean;
  showStatusFilter?: boolean;
  title?: string;
  showResultCount?: boolean;
  headerAction?: { label: string; onClick: () => void };
}) {
  const [search, setSearch] = useState(filters?.query || '');
  useEffect(() => setSearch(filters?.query || ''), [filters?.query]);
  useEffect(() => {
    if (!onFiltersChange || search === (filters?.query || '')) return;
    const timer = window.setTimeout(() => onFiltersChange({ query: search, page: 1 }), 300);
    return () => window.clearTimeout(timer);
  }, [search, filters?.query, onFiltersChange]);
  const hasActiveFilters = Boolean(search.trim() || filters?.query || filters?.status || filters?.from || filters?.to);
  const heading = title || (!showCustomerDetails || (page === 1 && showFilters) ? 'Orders' : 'Recent orders');

  return <section className={`panel admin-orders-panel${showStatusTabs ? ' admin-orders-page' : ''}`}>
    {!showStatusTabs && (title || headerAction || !showResultCount) ? <div className="admin-orders-heading">
      <h2>{heading}</h2>
      {showResultCount && <span className="muted">{total} results</span>}
      {headerAction && <button type="button" className="admin-orders-view-all" onClick={headerAction.onClick}>{headerAction.label}<span aria-hidden="true"> →</span></button>}
    </div> : !showStatusTabs && <h2>{heading} <span className="muted">{total} results</span></h2>}
    {showFilters && <div className="admin-toolbar order-toolbar">
      <input className="admin-input" aria-label="Search orders" placeholder="Search order ID or customer name" value={search} onChange={(event) => setSearch(event.target.value)} />
      {showStatusTabs && onFiltersChange && <div className="order-date-filters">
        <label>From<input className="admin-input" aria-label="Orders from date" type="date" max={filters?.to || undefined} value={filters?.from || ''} onChange={(event) => onFiltersChange({ from: event.target.value, page: 1 })} /></label>
        <label>To<input className="admin-input" aria-label="Orders to date" type="date" min={filters?.from || undefined} value={filters?.to || ''} onChange={(event) => onFiltersChange({ to: event.target.value, page: 1 })} /></label>
      </div>}
      {showStatusTabs && onFiltersChange && <button
        type="button"
        className={`order-clear-filters${hasActiveFilters ? ' has-active-filters' : ''}`}
        onClick={() => {
          setSearch('');
          onFiltersChange({ query: '', status: '', from: '', to: '', page: 1 });
        }}
      >Clear filters</button>}
      {!showStatusTabs && showStatusFilter && <div className="order-status-control">
        <label htmlFor="admin-order-status-filter">Status</label>
        <select id="admin-order-status-filter" className="admin-input" aria-label="Filter by status" value={filters?.status || ''} onChange={(event) => onFiltersChange?.({ status: event.target.value, page: 1 })}>
          <option value="">All statuses</option>
          {orderStatuses.map((status) => <option key={status} value={status}>{formatOrderStatus(status)}</option>)}
        </select>
        <MobileOrderStatusMenu value={filters?.status || ''} onChange={(status) => onFiltersChange?.({ status, page: 1 })} />
      </div>}
    </div>}
    {showFilters && showStatusTabs && <div className="order-status-filters" role="group" aria-label="Filter orders by status">
      <button type="button" className={!filters?.status ? 'active' : ''} aria-pressed={!filters?.status} onClick={() => onFiltersChange?.({ status: '', page: 1 })}>All statuses</button>
      <button type="button" className={filters?.status === 'AWAITING_ACTION' ? 'active' : ''} aria-pressed={filters?.status === 'AWAITING_ACTION'} onClick={() => onFiltersChange?.({ status: 'AWAITING_ACTION', page: 1 })}>Awaiting action</button>
      {filters?.status.startsWith('EXACT:') && <button type="button" className="active" aria-pressed="true">{formatOrderStatus(filters.status.slice('EXACT:'.length))}</button>}
      {orderStatuses.map((status) => <button type="button" key={status} className={filters?.status === status ? 'active' : ''} aria-pressed={filters?.status === status} onClick={() => onFiltersChange?.({ status, page: 1 })}>{formatOrderStatus(status)}</button>)}
    </div>}
    {(filters?.from || filters?.to) && <div className="orders-date-scope" aria-live="polite"><span>Created {filters.from || 'any time'} through {filters.to || 'today'}</span><button type="button" onClick={() => onFiltersChange?.({ from: '', to: '', page: 1 })}>Clear date filter</button></div>}
    {showStatusTabs && <p className="muted order-list-result-count" aria-live="polite">{total.toLocaleString()} orders</p>}
    <div className="table-wrap"><table className="admin-responsive-table order-list-table"><thead><tr><th>Order</th><th>{showCustomerDetails ? 'Customer' : 'Order details'}</th>{showCustomerDetails && <th>Pharmacy</th>}<th>Status</th><th>Age</th><th>Created</th></tr></thead><tbody>{orders.map((order) => {
        const ageHours = Math.floor((Date.now() - new Date(order.createdAt).getTime()) / 3_600_000);
        const isAwaiting = ['NEW', 'NEEDS_DETAILS', 'ASSIGNED', 'REVIEWING', 'ESTIMATED', 'PRESCRIPTION_SUBMITTED', 'ADMIN_REVIEW', 'PHARMACY_ASSIGNED', 'AWAITING_PHARMACY_QUOTATION', 'QUOTATION_RECEIVED', 'ADMIN_APPROVED_QUOTATION', 'AWAITING_CUSTOMER_APPROVAL'].includes(order.status);
        const age = ageHours < 24 ? `${Math.max(0, ageHours)}h` : `${Math.floor(ageHours / 24)}d`;
        const orderSummary = order.items?.length
          ? `${order.items[0].description}${order.items.length > 1 ? ` +${order.items.length - 1} more` : ''}`
          : order.files?.length ? 'Prescription attached' : 'Order details unavailable';
        return <tr key={order.id}>
          <td data-label="Order"><button type="button" className="text-button" aria-label={`Open order ${order.publicId}`} onClick={() => openOrder(order.id)}>{order.publicId}</button></td>
          <td data-label={showCustomerDetails ? 'Customer' : 'Details'}>{showCustomerDetails ? order.customer?.name || order.customer?.phone || 'Customer' : orderSummary}</td>
          {showCustomerDetails && <td data-label="Pharmacy">{order.pharmacyAssignments?.[0]?.pharmacy?.name || (isSearching(order) ? 'Awaiting acceptance' : 'Unassigned')}</td>}
          <td data-label="Status"><span className="status">{routeStatus(order) || formatOrderStatus(order.status)}</span></td>
          <td data-label="Age"><span className={isAwaiting && ageHours >= 24 ? 'overdue' : ''}>{age}</span></td>
          <td data-label="Created">{new Date(order.createdAt).toLocaleDateString()}</td>
        </tr>;
      })}</tbody></table>{orders.length === 0 && <p className="muted empty">No orders found.</p>}</div>
    {onFiltersChange && (() => {
      const pageSize = filters?.pageSize || 25;
      const pageCount = Math.max(1, Math.ceil(total / pageSize));
      return <div className="admin-pagination">
        <span className="muted admin-pagination-page">Page <strong>{page}</strong> of {pageCount}</span>
        <div className="admin-page-controls"><label className="admin-page-size">Rows per page<select className="admin-input" aria-label="Rows per page" value={pageSize} onChange={(event) => onFiltersChange({ pageSize: Number(event.target.value), page: 1 })}><option value={10}>10</option><option value={25}>25</option><option value={50}>50</option></select></label><div className="actions"><button disabled={page <= 1} onClick={() => onFiltersChange({ page: page - 1 })}>Previous</button><button disabled={page >= pageCount} onClick={() => onFiltersChange({ page: page + 1 })}>Next</button></div></div>
      </div>;
    })()}
  </section>;
}

export default function AdminOrdersPage({
  navigate,
  counts,
}: {
  navigate: (page: string) => void;
  counts: { prescriptionRequests: number; pharmacyQuotations: number; deliveryAssignments: number } | null;
}) {
  const sections = [
    { title: 'Prescription requests', description: 'Follow pharmacy searches, stock checks and fallback requests.', page: 'Prescription Requests', action: 'Monitor requests' },
    { title: 'Pharmacy quotations', description: 'Track quotes awaiting a customer decision.', page: 'Pharmacy Quotations', count: counts?.pharmacyQuotations, action: 'View quotations' },
    { title: 'Order list', description: 'Search orders, review status, and open order details.', page: 'Order list', action: 'Browse orders' },
    { title: 'Delivery assignments', description: 'Review ready orders waiting for a delivery partner and send a priority offer.', page: 'Delivery assignments', count: counts?.deliveryAssignments, action: 'Open assignment queue' },
  ];
  return <section className="workspace">
    <div className="admin-partner-operation-cards orders-home-cards">
      {sections.map((section) => <button key={section.page} type="button" className="admin-partner-operation-card orders-home-card" onClick={() => navigate(section.page)}>
        <span className="admin-partner-operation-copy"><span className="orders-home-card-heading"><strong>{section.title}</strong>{section.count !== undefined && <span className={`orders-pending-count${section.count > 0 ? ' has-pending' : ''}`} aria-label={`${section.count} pending`}><b>{section.count}</b><span>pending</span></span>}</span><small>{section.description}</small></span>
        <span className="admin-partner-operation-action">{section.action} <span aria-hidden="true">→</span></span>
      </button>)}
    </div>
  </section>;
}
