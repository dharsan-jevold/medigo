import React from 'react';
import { isPaymentConfirmed, type Order, type NavItem } from '../types';
import {
  Receipt,
  RotateCcw,
} from '../components/Icons';
import AnimatedContent from '../components/AnimatedContent';

export interface PaymentsProps {
  orders: Order[];
  loading?: boolean;
  selectedOrderId?: string;
  onReorder: (order: Order) => void;
  onNavigate: (nav: NavItem) => void;
}

export const Payments: React.FC<PaymentsProps> = ({
  orders,
  loading = false,
  selectedOrderId,
  onReorder,
  onNavigate,
}) => {
  const paidOrders = orders.filter((o) =>
    Boolean(o.estimates?.[0]) && (isPaymentConfirmed(o) || o.refundStatus === 'REFUNDED' || o.status === 'REFUNDED') &&
    (!selectedOrderId || o.id === selectedOrderId || o.publicId === selectedOrderId)
  );

  return (
    <div>
      <div className="page-header-row">
        <div>
          <h1 className="page-heading">Payments & Invoices</h1>
          <p className="page-subheading">
            Official tax invoices, digital pharmacy receipts, and completed payment records.
          </p>
        </div>
        {selectedOrderId && (
          <button type="button" className="btn-outline" onClick={() => onNavigate('payments')}>
            View All Receipts
          </button>
        )}
      </div>

      {loading ? (
        <div className="empty-state-card">
          <div className="empty-state-icon">
            <Receipt size={28} />
          </div>
          <h3 className="empty-state-title">Loading Payment Record…</h3>
          <p className="empty-state-desc">
            Fetching your latest payment receipts and invoice details.
          </p>
        </div>
      ) : paidOrders.length === 0 ? (
        <div className="empty-state-card">
          <div className="empty-state-icon">
            <Receipt size={28} />
          </div>
          <h3 className="empty-state-title">{selectedOrderId ? 'Payment Record Unavailable' : 'No Invoices or Receipts Yet'}</h3>
          <p className="empty-state-desc">
            {selectedOrderId ? 'This payment link is invalid, expired, or the record is unavailable to your account.' : 'When you approve a pharmacy price estimate and confirm an order, your official tax invoices, payment receipts, and billing history will appear here.'}
          </p>
          <button type="button" className="btn-primary" style={{ width: 'auto', margin: '0 auto' }} onClick={() => onNavigate('upload-rx')}>
            Upload Prescription to Order
          </button>
        </div>
      ) : (
        <AnimatedContent
          key={`payments-${paidOrders.length > 0 ? 'has' : 'none'}`}
          distance={22}
          duration={0.5}
          stagger={0.07}
          trigger="mount"
          style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
        >
          {paidOrders.map((paidOrd) => (
            <div key={paidOrd.id} className="invoice-card" style={{ backgroundColor: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 14, padding: 20 }}>
              <div className="invoice-card-top-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Receipt size={20} color="var(--color-primary)" />
                    <strong style={{ fontSize: 16 }}>Invoice for {paidOrd.publicId}</strong>
                    <span className="status-badge status-pill-success" style={{ fontSize: 11, padding: '2px 8px', borderRadius: 6, fontWeight: 700 }}>
                      {paidOrd.refundStatus === 'REFUNDED' || paidOrd.status === 'REFUNDED' ? 'REFUNDED' : paidOrd.paymentStatus === 'COD_PENDING' ? 'COD CONFIRMED' : paidOrd.paymentStatus || 'PAID'}
                    </span>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--color-text-secondary)', marginTop: 4 }}>
                    Dispensed by: <strong>{paidOrd.pharmacyAssignments?.[0]?.pharmacy?.name || 'Local Partner Pharmacy'}</strong>
                    {paidOrd.paymentRef ? ` · Ref: ${paidOrd.paymentRef}` : paidOrd.paymentMethod ? ` · Method: ${paidOrd.paymentMethod}` : ''}
                  </div>
                </div>

                <div className="invoice-card-price-block" style={{ textAlign: 'right' }}>
                  <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Amount Paid</span>
                  <div style={{ fontSize: 20, fontWeight: 600, color: 'var(--color-primary)' }}>
                    ₹{Number(paidOrd.finalTotal || paidOrd.customerPayable || paidOrd.estimates[0]?.customerTotal || paidOrd.estimates[0]?.total || 0).toFixed(2)}
                  </div>
                </div>
              </div>

              {(paidOrd.refundStatus === 'REFUNDED' || paidOrd.status === 'REFUNDED') && (
                <div className="invoice-items-panel" style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border-subtle)', borderRadius: 10, padding: 14, marginBottom: 14 }}>
                  <strong>Refund completed</strong>
                  <div>Refunded amount: ₹{Number(paidOrd.refundAmount || 0).toFixed(2)}</div>
                  {paidOrd.refundReference && <div>Refund reference: {paidOrd.refundReference}</div>}
                </div>
              )}

              <div className="invoice-items-panel" style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border-subtle)', borderRadius: 10, padding: 14, fontSize: 13, marginBottom: 14 }}>
                {paidOrd.estimates[0]?.items?.map((it, idx) => (
                  <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}>
                    <span>{it.description} (Qty: {it.quantity})</span>
                    <strong>₹{it.lineTotal}</strong>
                  </div>
                ))}
                {Number(paidOrd.platformMargin || 0) > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderTop: '1px solid var(--color-border)', marginTop: 6, paddingTop: 6 }}>
                    <span>ZIVIPLUS Handling &amp; Care:</span>
                    <span>₹{Number(paidOrd.platformMargin).toFixed(2)}</span>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderTop: '1px solid var(--color-border)', marginTop: 6, paddingTop: 6 }}>
                  <span>Delivery Fee:</span>
                  <span style={{ color: 'var(--color-primary)', fontWeight: 700 }}>
                    {Number(paidOrd.deliveryCharge ?? paidOrd.estimates[0]?.deliveryCharge ?? 0) > 0
                      ? `₹${Number(paidOrd.deliveryCharge ?? paidOrd.estimates[0]?.deliveryCharge).toFixed(2)}`
                      : 'FREE'}
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn-outline" style={{ padding: '8px 16px', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }} onClick={() => window.print()}>
                  <Receipt size={14} />
                  <span>Print Tax Invoice</span>
                </button>
                <button type="button" className="btn-primary" style={{ padding: '8px 18px', width: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6 }} onClick={() => onReorder(paidOrd)}>
                  <RotateCcw size={14} />
                  <span>Reorder Items</span>
                </button>
              </div>
            </div>
          ))}
        </AnimatedContent>
      )}
    </div>
  );
};

export default Payments;

