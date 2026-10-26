import React from 'react';
import type { Order, NavItem } from '../types';
import {
  Receipt,
  RotateCcw,
} from '../components/Icons';

export interface PaymentsProps {
  orders: Order[];
  onReorder: (order: Order) => void;
  onNavigate: (nav: NavItem) => void;
}

export const Payments: React.FC<PaymentsProps> = ({
  orders,
  onReorder,
  onNavigate,
}) => {
  const paidOrders = orders.filter(
    (o) => o.estimates?.[0] && ['CONFIRMED', 'PREPARING', 'READY', 'IN_DELIVERY', 'DELIVERED'].includes(o.status)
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
      </div>

      {paidOrders.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 20px', background: '#fff', borderRadius: 16, border: '1px solid #D9E2DC' }}>
          <div style={{ width: 56, height: 56, borderRadius: '50%', background: '#EBF5EE', color: '#146C43', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
            <Receipt size={28} />
          </div>
          <h3 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 600, color: '#202824' }}>No Invoices or Receipts Yet</h3>
          <p style={{ margin: '0 auto 20px', maxWidth: 440, fontSize: 13.5, color: '#66716B', lineHeight: 1.5 }}>
            When you approve a pharmacy price estimate and confirm an order, your official tax invoices, payment receipts, and billing history will appear here.
          </p>
          <button type="button" className="btn-primary" style={{ width: 'auto', margin: '0 auto' }} onClick={() => onNavigate('medicines')}>
            Browse Medicines to Order
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {paidOrders.map((paidOrd) => (
            <div key={paidOrd.id} style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Receipt size={20} color="var(--color-primary)" />
                    <strong style={{ fontSize: 16 }}>Invoice for {paidOrd.publicId}</strong>
                    <span style={{ fontSize: 11, background: '#ecfdf5', color: '#047857', padding: '2px 8px', borderRadius: 6, fontWeight: 700 }}>
                      {paidOrd.paymentStatus || 'PAID'}
                    </span>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--color-text-secondary)', marginTop: 4 }}>
                    Dispensed by: <strong>{paidOrd.pharmacyAssignments?.[0]?.pharmacy?.name || 'Local Partner Pharmacy'}</strong> · Ref: {paidOrd.paymentRef || 'TXN-99214'}
                  </div>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Amount Paid</span>
                  <div style={{ fontSize: 20, fontWeight: 600, color: 'var(--color-primary)' }}>
                    ₹{paidOrd.estimates[0]?.total}
                  </div>
                </div>
              </div>

              <div style={{ background: '#f9fbf9', borderRadius: 10, padding: 14, fontSize: 13, marginBottom: 14 }}>
                {paidOrd.estimates[0]?.items?.map((it, idx) => (
                  <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}>
                    <span>{it.description} (Qty: {it.quantity})</span>
                    <strong>₹{it.lineTotal}</strong>
                  </div>
                ))}
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderTop: '1px solid var(--color-border)', marginTop: 6, paddingTop: 6 }}>
                  <span>Delivery Fee:</span>
                  <span style={{ color: 'var(--color-primary)', fontWeight: 700 }}>FREE</span>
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
        </div>
      )}
    </div>
  );
};

export default Payments;

