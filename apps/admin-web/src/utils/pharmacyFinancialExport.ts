import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface PharmacyFinancialExportInput {
  pharmacy: {
    id: string;
    name: string;
    legalName?: string | null;
    area?: string | null;
    city?: string | null;
    phone?: string | null;
    contactEmail?: string | null;
  };
  summary: {
    totalOrders: number;
    totalAmount: number;
    settledAmount: number;
    dueAmount: number;
    pendingAmount: number;
    platformMargin: number;
    totalCustomerRevenue: number;
    totalDeliveryCharges: number;
    settledCount: number;
    dueCount: number;
    pendingCount: number;
  };
  orders: Array<{
    id: string;
    publicId?: string | null;
    status: string;
    paymentStatus?: string | null;
    partnerPrice?: number | string | null;
    pharmacySettlementAmount?: number | string | null;
    pharmacySettlementStatus?: string | null;
    platformMargin?: number | string | null;
    deliveryCharge?: number | string | null;
    finalTotal?: number | string | null;
    createdAt: string;
    customer?: { name?: string | null; phone?: string | null } | null;
  }>;
  settlementHistory: Array<{
    id: string;
    kind?: 'PHARMACY_PAYOUT' | 'ORDER_SETTLEMENT';
    amount: number | string;
    balanceRemaining?: number | string | null;
    balanceReminderAt?: string | null;
    method?: string | null;
    reference?: string | null;
    notes?: string | null;
    createdAt: string;
    order?: {
      id: string;
      publicId?: string | null;
      customer?: { name?: string | null } | null;
    } | null;
  }>;
  filters: {
    status: string;
    method: string;
    from: string;
    to: string;
    search: string;
  };
}

function slugifyName(value: string) {
  return (value || 'pharmacy')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'pharmacy';
}

function formatAmount(value: number | string | null | undefined) {
  return Number(value || 0).toFixed(2);
}

function formatMethod(method?: string | null) {
  return method === 'CASH' ? 'Cash' : 'Bank transfer';
}

function describeFilters(filters: PharmacyFinancialExportInput['filters']) {
  const parts: string[] = [];
  if (filters.status && filters.status !== 'ALL') parts.push(`Status: ${filters.status}`);
  if (filters.method && filters.method !== 'ALL') parts.push(`Method: ${formatMethod(filters.method)}`);
  if (filters.from) parts.push(`From: ${filters.from}`);
  if (filters.to) parts.push(`To: ${filters.to}`);
  if (filters.search.trim()) parts.push(`Search: "${filters.search.trim()}"`);
  return parts.length ? parts.join(' | ') : 'None (All records)';
}

export function exportPharmacyFinancialsExcel(data: PharmacyFinancialExportInput) {
  const { pharmacy, summary, orders, settlementHistory, filters } = data;
  const wb = XLSX.utils.book_new();

  const summaryRows = [
    ['ZIVIPLUS Pharmacy Financial Statement'],
    ['Pharmacy Name', pharmacy.name],
    ['Location', [pharmacy.area, pharmacy.city].filter(Boolean).join(', ') || '-'],
    ['Phone', pharmacy.phone || '-'],
    ['Email', pharmacy.contactEmail || '-'],
    ['Generated At', new Date().toLocaleString()],
    ['Active Filters', describeFilters(filters)],
    [],
    ['Metric', 'Value (INR)', 'Order Count'],
    ['Total pharmacy share (paid + unpaid)', Number(summary.totalAmount || 0), summary.totalOrders],
    ['Paid to pharmacies', Number(summary.settledAmount || 0), summary.settledCount],
    ['Ready to pay (included in unpaid total)', Number(summary.dueAmount || 0), summary.dueCount],
    ['Unpaid total (includes ready to pay)', Number(summary.pendingAmount || 0), summary.pendingCount],
    ['Platform margin (not pharmacy payout)', Number(summary.platformMargin || 0), summary.totalOrders],
    ['Customer Order Total', Number(summary.totalCustomerRevenue || 0), summary.totalOrders],
  ];
  const summarySheet = XLSX.utils.aoa_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, summarySheet, 'Summary');

  const orderRows = orders.map((ord) => {
    const due = Number(ord.pharmacySettlementAmount ?? ord.partnerPrice ?? 0);
    const margin = Number(ord.platformMargin || 0);
    const delivery = Number(ord.deliveryCharge || 0);
    const total = Number(ord.finalTotal || due + margin + delivery);
    return {
      Date: new Date(ord.createdAt).toLocaleString(),
      'Order ID': ord.publicId || ord.id,
      Customer: ord.customer?.name || ord.customer?.phone || 'Customer',
      'Order Status': ord.status,
      'Payment Status': ord.paymentStatus || '-',
      'Pharmacy Amount (INR)': Number(due.toFixed(2)),
      'Platform Margin (INR)': Number(margin.toFixed(2)),
      'Delivery Fee (INR)': Number(delivery.toFixed(2)),
      'Customer Total (INR)': Number(total.toFixed(2)),
      'Settlement Status': ord.pharmacySettlementStatus === 'SETTLED' ? 'Settled' : 'Pending',
    };
  });
  const ordersSheet = XLSX.utils.json_to_sheet(
    orderRows.length
      ? orderRows
      : [{ Message: 'No orders matched the active filters.' }]
  );
  XLSX.utils.book_append_sheet(wb, ordersSheet, 'Orders');

  const historyRows = settlementHistory.map((rec) => ({
    'Recorded At': new Date(rec.createdAt).toLocaleString(),
    Type: rec.kind === 'PHARMACY_PAYOUT' ? 'Pharmacy Payout' : 'Order Settlement',
    'Order ID': rec.order?.publicId || rec.order?.id || 'Lump-sum / Partial',
    Customer: rec.order?.customer?.name || '-',
    'Amount (INR)': Number(Number(rec.amount || 0).toFixed(2)),
    'Balance After (INR)': rec.balanceRemaining != null ? Number(Number(rec.balanceRemaining).toFixed(2)) : '-',
    Method: formatMethod(rec.method),
    'Reference / Receipt': rec.reference || '-',
    Reminder: rec.balanceReminderAt ? new Date(rec.balanceReminderAt).toLocaleDateString() : '-',
    Notes: rec.notes || '-',
  }));
  const historySheet = XLSX.utils.json_to_sheet(
    historyRows.length
      ? historyRows
      : [{ Message: 'No settlement history records matched the active filters.' }]
  );
  XLSX.utils.book_append_sheet(wb, historySheet, 'Settlement History');

  const dateTag = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `ziviplus-${slugifyName(pharmacy.name)}-financials-${dateTag}.xlsx`);
}

export function exportPharmacyFinancialsPdf(data: PharmacyFinancialExportInput) {
  const { pharmacy, summary, orders, settlementHistory, filters } = data;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });

  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text(`ZIVIPLUS · Pharmacy Financial Statement`, 40, 42);

  doc.setFontSize(11);
  doc.setTextColor(51, 65, 85);
  const location = [pharmacy.area, pharmacy.city].filter(Boolean).join(', ');
  doc.text(`Pharmacy: ${pharmacy.name}${location ? ` (${location})` : ''}`, 40, 62);
  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Generated: ${new Date().toLocaleString()}   |   Filters: ${describeFilters(filters)}`, 40, 78);

  autoTable(doc, {
    startY: 92,
    head: [['Total pharmacy share', 'Paid', 'Ready to pay', 'Unpaid total', 'Platform margin', 'Orders']],
    body: [[
      `INR ${formatAmount(summary.totalAmount)}`,
      `INR ${formatAmount(summary.settledAmount)} (${summary.settledCount})`,
      `INR ${formatAmount(summary.dueAmount)} (${summary.dueCount})`,
      `INR ${formatAmount(summary.pendingAmount)} (${summary.pendingCount})`,
      `INR ${formatAmount(summary.platformMargin)}`,
      String(summary.totalOrders),
    ]],
    theme: 'grid',
    headStyles: { fillColor: [15, 118, 110], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9.5, fontStyle: 'bold', textColor: [15, 23, 42] },
    margin: { left: 40, right: 40 },
  });

  const summaryTableEndY = (doc as any).lastAutoTable?.finalY || 140;
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Ready to pay is included in unpaid total; platform margin is separate from pharmacy payouts.', 40, summaryTableEndY + 12);
  const ordersStartY = summaryTableEndY + 28;
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(`Orders (${orders.length})`, 40, ordersStartY);

  autoTable(doc, {
    startY: ordersStartY + 8,
    head: [['Date', 'Order ID', 'Customer', 'Order Status', 'Payment', 'Pharmacy Amount', 'Margin', 'Customer Total', 'Settlement']],
    body: orders.length
      ? orders.map((ord) => {
          const due = Number(ord.pharmacySettlementAmount ?? ord.partnerPrice ?? 0);
          const margin = Number(ord.platformMargin || 0);
          const deliv = Number(ord.deliveryCharge || 0);
          const total = Number(ord.finalTotal || due + margin + deliv);
          return [
            new Date(ord.createdAt).toLocaleDateString(),
            ord.publicId || ord.id,
            ord.customer?.name || ord.customer?.phone || 'Customer',
            ord.status,
            ord.paymentStatus || '-',
            `INR ${due.toFixed(2)}`,
            `INR ${margin.toFixed(2)}`,
            `INR ${total.toFixed(2)}`,
            ord.pharmacySettlementStatus === 'SETTLED' ? 'Settled' : 'Pending',
          ];
        })
      : [['—', 'No orders matched the active filters', '', '', '', '', '', '', '']],
    theme: 'striped',
    headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 },
    margin: { left: 40, right: 40 },
  });

  const historyStartY = ((doc as any).lastAutoTable?.finalY || 260) + 20;
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(`Settlement History (${settlementHistory.length})`, 40, historyStartY);

  autoTable(doc, {
    startY: historyStartY + 8,
    head: [['Recorded At', 'Type', 'Order ID', 'Amount', 'Balance After', 'Method', 'Reference / Receipt', 'Reminder', 'Notes']],
    body: settlementHistory.length
      ? settlementHistory.map((rec) => [
          new Date(rec.createdAt).toLocaleString(),
          rec.kind === 'PHARMACY_PAYOUT' ? 'Payout' : 'Order',
          rec.order?.publicId || rec.order?.id || 'Pharmacy Payout',
          `INR ${formatAmount(rec.amount)}`,
          rec.balanceRemaining != null ? `INR ${formatAmount(rec.balanceRemaining)}` : '-',
          formatMethod(rec.method),
          rec.reference || '-',
          rec.balanceReminderAt ? new Date(rec.balanceReminderAt).toLocaleDateString() : '-',
          rec.notes || '-',
        ])
      : [['—', '', 'No settlement history records matched the active filters', '', '', '', '', '', '']],
    theme: 'striped',
    headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 },
    margin: { left: 40, right: 40 },
  });

  const dateTag = new Date().toISOString().slice(0, 10);
  doc.save(`ziviplus-${slugifyName(pharmacy.name)}-financials-${dateTag}.pdf`);
}

