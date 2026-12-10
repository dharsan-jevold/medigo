import React from 'react';
import type { CartItem, Pharmacy, Address, Medicine, NavItem } from '../types';
import {
  ShoppingBag,
  Building2,
  MapPin,
  FileText,
  FileUp,
  ArrowRight,
  RotateCcw,
  ShieldCheck,
  Check,
  CheckCircle2,
  Clock,
  Pill,
} from '../components/Icons';

export interface CartProps {
  medicineCart: CartItem[];
  selectedPharmacy: Pharmacy;
  selectedAddress: Address | null;
  prescriptionFile: File | null;
  busy?: boolean;
  prescriptionNotes?: string;
  onSetPrescriptionNotes?: (notes: string) => void;
  onSubmitRequest?: () => Promise<void> | void;
  submittedOrder?: { publicId: string; id: string; status: string } | null;
  onDismissSubmittedOrder?: () => void;
  onUpdateCartQuantity: (medicine: Medicine, delta: number) => void;
  onUpdatePrescribedQuantity?: (medicine: Medicine, prescribedQty: number) => void;
  onClearCart: () => void;
  onNavigate: (nav: NavItem, param?: string) => void;
  onOpenAddressManager: () => void;
}

export const Cart: React.FC<CartProps> = ({
  medicineCart,
  selectedPharmacy,
  selectedAddress,
  prescriptionFile,
  busy = false,
  prescriptionNotes = '',
  onSetPrescriptionNotes,
  onSubmitRequest,
  submittedOrder,
  onDismissSubmittedOrder,
  onUpdateCartQuantity,
  onUpdatePrescribedQuantity,
  onClearCart,
  onNavigate,
  onOpenAddressManager,
}) => {

  const totalItemsCount = medicineCart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div style={{ width: '100%', margin: 0 }}>
      {/* Page Header */}
      <div className="page-header-row">
        <div>
          <h1 className="page-heading">Medicine Cart</h1>
          <p className="page-subheading">
            Review your selected medicines, fulfilling pharmacy, and delivery destination before checkout.
          </p>
        </div>
        {medicineCart.length > 0 && (
          <span className="status-badge status-pill-success" style={{ fontSize: 13, padding: '6px 14px', borderRadius: 20, fontWeight: 700 }}>
            {totalItemsCount} {totalItemsCount === 1 ? 'Item' : 'Items'} in Cart
          </span>
        )}
      </div>

      {medicineCart.length === 0 ? (
        /* Empty Cart State */
        <div className="empty-state-card" style={{ padding: '64px 20px' }}>
          <div className="empty-state-icon empty-state-icon-lg">
            <ShoppingBag size={32} />
          </div>
          <h2 className="empty-state-title" style={{ fontSize: 20, fontWeight: 700 }}>
            Your Cart is Empty
          </h2>
          <p className="empty-state-desc" style={{ margin: '0 auto 24px', fontSize: 14 }}>
            You haven't added any medicines yet. Choose medicines from our verified neighborhood pharmacy catalog or upload your prescription slip.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 14, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-primary"
              style={{ width: 'auto', padding: '10px 22px', display: 'inline-flex', alignItems: 'center', gap: 8 }}
              onClick={() => onNavigate('upload-rx')}
            >
              <FileUp size={16} />
              <span>Upload Prescription</span>
            </button>
            <button
              type="button"
              className="btn-outline"
              style={{ width: 'auto', padding: '10px 24px', display: 'inline-flex', alignItems: 'center', gap: 8 }}
              onClick={() => onNavigate('pharmacies')}
            >
              <Building2 size={16} />
              <span>Partner Shops</span>
            </button>
          </div>
        </div>
      ) : (
        /* Populated Cart Content */
        <div className="portal-checkout-split" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 360px', gap: 24, alignItems: 'start' }}>
          {/* Left Column: Cart items table & attached prescription */}
          <div>
            {/* 1. Cart Items Table */}
            <div style={{ backgroundColor: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 14, padding: 20, marginBottom: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: 'var(--color-text-primary)' }}>
                  Selected Medications ({medicineCart.length})
                </h3>
                <button
                  type="button"
                  style={{ background: 'none', border: 'none', color: 'var(--color-danger)', fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}
                  onClick={onClearCart}
                >
                  Clear All
                </button>
              </div>

              <div className="medigo-banner medigo-banner--info medigo-banner--compact" style={{ display: 'block', padding: '10px 14px', marginBottom: 16 }}>
                <strong>Requested Quantity Flexibility:</strong> Need fewer tablets than your doctor wrote (e.g., 5 of 10 prescribed)? You can adjust your requested quantity below. Both prescribed and requested quantities will be sent for pharmacy review.
              </div>

              <div className="mobile-table-scroll">
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--color-border)', color: 'var(--color-text-muted)' }}>
                    <th style={{ padding: '8px 0' }}>Medicine &amp; Quantities</th>
                    <th style={{ padding: '8px 0', textAlign: 'center' }}>Pack Size</th>
                    <th style={{ padding: '8px 0', textAlign: 'center' }}>Requested Qty</th>
                    <th style={{ padding: '8px 0', textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {medicineCart.map((item) => (
                    <tr key={item.medicine.id} style={{ borderBottom: '1px solid var(--color-border-subtle)' }}>
                      <td style={{ padding: '12px 0' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
                          <strong style={{ fontSize: 14, color: 'var(--color-text-primary)' }}>{item.medicine.name}</strong>
                          {item.medicine.requiresPrescription && (
                            <span className="status-badge status-pill-danger" style={{ fontSize: 10, padding: '1px 6px', borderRadius: 4, fontWeight: 600 }}>
                              Rx Required
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                          Strength: {item.medicine.strength || 'Standard'} · {item.medicine.dosageForm}
                        </div>
                        {item.medicine.genericName && (
                          <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)' }}>
                            Generic: {item.medicine.genericName}
                          </div>
                        )}
                        <div style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Prescribed on Rx:</span>
                          <input
                            type="number"
                            min={1}
                            max={1000}
                            value={item.prescribedQuantity || item.quantity}
                            onChange={(e) => onUpdatePrescribedQuantity?.(item.medicine, Math.max(1, parseInt(e.target.value, 10) || 1))}
                            className="form-input"
                            style={{ width: 48, padding: '2px 4px', fontSize: 11.5, borderRadius: 4, textAlign: 'center' }}
                            title="Prescribed quantity on doctor prescription"
                          />
                          <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Requested: <strong>{item.quantity}</strong></span>
                          {item.prescribedQuantity && item.prescribedQuantity !== item.quantity && (
                            <span className="status-badge status-pill-amber" style={{ fontSize: 10, padding: '1px 5px', borderRadius: 4, fontWeight: 600 }}>
                              Partial Request ({item.quantity} of {item.prescribedQuantity})
                            </span>
                          )}
                        </div>
                      </td>
                      <td style={{ padding: '12px 0', textAlign: 'center', color: 'var(--color-text-secondary)' }}>
                        {item.medicine.packSize || 'Standard'}
                      </td>
                      <td style={{ padding: '12px 0', textAlign: 'center' }}>
                        <div className="qty-stepper" style={{ margin: '0 auto' }}>
                          <button
                            type="button"
                            className="qty-stepper-btn"
                            onClick={() => onUpdateCartQuantity(item.medicine, -1)}
                            aria-label="Decrease quantity"
                          >
                            –
                          </button>
                          <span className="qty-stepper-count">{item.quantity}</span>
                          <button
                            type="button"
                            className="qty-stepper-btn"
                            onClick={() => onUpdateCartQuantity(item.medicine, 1)}
                            aria-label="Increase quantity"
                          >
                            +
                          </button>
                        </div>
                      </td>
                      <td style={{ padding: '12px 0', textAlign: 'right' }}>
                        <button
                          type="button"
                          style={{ background: 'none', border: 'none', color: 'var(--color-danger)', cursor: 'pointer', fontSize: 12.5, fontWeight: 600 }}
                          onClick={() => onUpdateCartQuantity(item.medicine, -item.quantity)}
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>


            </div>

            {/* 2. Prescription Slip Section */}
            {prescriptionFile ? (
              <div style={{ backgroundColor: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 14, padding: 18, marginBottom: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--color-primary)', letterSpacing: 0.5 }}>ATTACHED PRESCRIPTION</span>
                  <button
                    type="button"
                    style={{ background: 'none', border: 'none', color: 'var(--color-primary)', fontWeight: 700, fontSize: 12.5, cursor: 'pointer' }}
                    onClick={() => onNavigate('upload-rx')}
                  >
                    Replace File
                  </button>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ width: 42, height: 42, borderRadius: 10, backgroundColor: 'var(--color-primary-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-primary)' }}>
                    <FileText size={22} />
                  </div>
                  <div>
                    <strong style={{ fontSize: 14 }}>{prescriptionFile.name}</strong>
                    <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                      {(prescriptionFile.size / 1024).toFixed(1)} KB · Pharmacist verification attached
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="medigo-banner medigo-banner--dashed-success" style={{ justifyContent: 'space-between', marginBottom: 20 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div className="medigo-banner-icon">
                    <FileUp size={20} />
                  </div>
                  <div>
                    <strong className="medigo-banner-title" style={{ fontSize: 13.5 }}>Have a doctor's prescription slip?</strong>
                    <p style={{ margin: '2px 0 0', fontSize: 12.5, opacity: 0.9 }}>
                      Attaching your Rx helps the pharmacist fulfill restricted and Rx-required medications.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-outline"
                  style={{ padding: '8px 16px', fontSize: 12.5, whiteSpace: 'nowrap' }}
                  onClick={() => onNavigate('upload-rx')}
                >
                  Upload Rx
                </button>
              </div>
            )}
          </div>

          {/* Right Column: Pharmacy, Delivery Address, and Checkout Actions */}
          <div>
            {/* Fulfillment Pharmacy Card */}
            <div style={{ backgroundColor: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 14, padding: 18, marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--color-primary)', letterSpacing: 0.5 }}>FULFILLMENT STORE</span>
                <button
                  type="button"
                  style={{ background: 'none', border: 'none', color: 'var(--color-primary)', fontWeight: 700, fontSize: 12, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  onClick={() => onNavigate('pharmacies')}
                >
                  <RotateCcw size={12} />
                  <span>Change</span>
                </button>
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                <div style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: 'var(--color-primary-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-primary)', flexShrink: 0 }}>
                  <Building2 size={20} />
                </div>
                <div>
                  <strong style={{ fontSize: 14, color: 'var(--color-text-primary)' }}>{selectedPharmacy.name}</strong>
                  <div style={{ fontSize: 12.5, color: 'var(--color-text-secondary)', marginTop: 2 }}>{selectedPharmacy.area}, Chennai</div>
                  <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)', marginTop: 2 }}>
                    Verified Licensed Partner · Hours: {selectedPharmacy.operatingHours || '8:00 AM – 11:00 PM'}
                  </div>
                </div>
              </div>
            </div>

            {/* Delivery Destination Card */}
            <div style={{ backgroundColor: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 14, padding: 18, marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--color-primary)', letterSpacing: 0.5 }}>DELIVERING TO</span>
                <button
                  type="button"
                  style={{ background: 'none', border: 'none', color: 'var(--color-primary)', fontWeight: 700, fontSize: 12, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  onClick={onOpenAddressManager}
                >
                  <RotateCcw size={12} />
                  <span>Change</span>
                </button>
              </div>
              {selectedAddress ? (
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                  <MapPin size={18} color="var(--color-primary)" style={{ flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <strong style={{ fontSize: 13.5 }}>{selectedAddress.label}</strong>
                    {selectedAddress.receiverName ? <span style={{ fontSize: 12.5, color: 'var(--color-text-secondary)' }}> · {selectedAddress.receiverName}</span> : null}
                    <div style={{ fontSize: 12.5, color: 'var(--color-text-secondary)', marginTop: 2 }}>
                      {selectedAddress.line1}, {selectedAddress.area}, {selectedAddress.city} {selectedAddress.postalCode}
                    </div>
                  </div>
                </div>
              ) : (
                <button type="button" className="btn-outline" style={{ width: '100%', fontSize: 12.5 }} onClick={onOpenAddressManager}>
                  + Set Delivery Address
                </button>
              )}
            </div>

            {/* Summary & Submit Request Action */}
            <div style={{ backgroundColor: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 14, padding: 20 }}>
              <h4 style={{ margin: '0 0 10px', fontSize: 14, fontWeight: 700, color: 'var(--color-text-primary)' }}>
                Request &amp; Final Quotation Process
              </h4>
              <p style={{ margin: '0 0 14px', fontSize: 12.5, color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
                Submitting your request sends your selected items and preferred store ({selectedPharmacy.name}) to ZIVIPLUS Admin for verification and pharmacy assignment. Once Admin prepares and approves your final quotation, you can review it before paying.
              </p>

              <div className="medigo-banner medigo-banner--success medigo-banner--compact" style={{ display: 'block', padding: '10px 12px', marginBottom: 16 }}>
                <span style={{ fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <ShieldCheck size={15} />
                  <span>No payment required now</span>
                </span>
                <p style={{ margin: '3px 0 0', fontSize: 11.5, lineHeight: 1.4, opacity: 0.9 }}>
                  You only pay after ZIVIPLUS Admin sends your final quotation and you choose to approve it.
                </p>
              </div>

              {/* Special Instructions for Dispensing Pharmacist */}
              <div style={{ marginBottom: 14 }}>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary)', marginBottom: 5 }}>
                  Optional Instructions for Pharmacist
                </label>
                <textarea
                  className="form-input"
                  rows={2}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    fontSize: 12.5,
                    borderRadius: 8,
                    resize: 'vertical',
                    fontFamily: 'inherit',
                  }}
                  placeholder="e.g. Please deliver by evening; generic substitute acceptable..."
                  value={prescriptionNotes}
                  onChange={(e) => onSetPrescriptionNotes?.(e.target.value)}
                />
              </div>

              <button
                type="button"
                className="btn-primary"
                disabled={busy || (!medicineCart.length && !prescriptionFile) || !selectedAddress}
                style={{
                  width: '100%',
                  padding: '13px 20px',
                  fontSize: 14.5,
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  marginBottom: 10,
                  opacity: busy || (!medicineCart.length && !prescriptionFile) || !selectedAddress ? 0.65 : 1,
                  cursor: busy || (!medicineCart.length && !prescriptionFile) || !selectedAddress ? 'not-allowed' : 'pointer',
                }}
                onClick={() => {
                  if (onSubmitRequest) void onSubmitRequest();
                  else onNavigate('request-review');
                }}
              >
                <span>{busy ? 'Submitting Request…' : 'Submit Medicine Request'}</span>
                <ArrowRight size={16} />
              </button>

              <button
                type="button"
                className="btn-outline"
                style={{ width: '100%', padding: '10px 16px', fontSize: 13 }}
                onClick={() => onNavigate('pharmacies')}
              >
                View Partner Shops
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal upon Successful Request Submission */}
      {submittedOrder && (
        <div className="modal-backdrop" style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 20 }}>
          <div style={{ backgroundColor: 'var(--color-card)', borderRadius: 16, maxWidth: 480, width: '100%', padding: 28, boxShadow: '0 20px 40px rgba(0,0,0,0.15)', textAlign: 'center' }}>
            <div className="status-badge status-pill-success" style={{ width: 64, height: 64, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
              <CheckCircle2 size={36} />
            </div>

            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-success-text)', letterSpacing: 0.5, textTransform: 'uppercase' }}>
              Request Sent Successfully
            </span>
            <h2 style={{ margin: '6px 0 8px', fontSize: 20, fontWeight: 700, color: 'var(--color-text-primary)' }}>
              Medicine Request Submitted
            </h2>
            <p style={{ margin: '0 0 16px', fontSize: 13.5, color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
              Your medicine request has been submitted to ZIVIPLUS Admin for verification and partner pharmacy assignment.
            </p>

            <div className="themed-surface-box" style={{ padding: 16, marginBottom: 20, textAlign: 'left' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Request / Order ID:</span>
                <strong style={{ fontSize: 15, color: 'var(--color-text-primary)', fontFamily: 'monospace', letterSpacing: 0.5 }}>{submittedOrder.publicId}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Status:</span>
                <span className="status-badge status-pill-amber" style={{ fontSize: 12, fontWeight: 700, padding: '3px 10px', borderRadius: 20 }}>
                  Pending Admin Review
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Preferred Pharmacy:</span>
                <strong style={{ fontSize: 13, color: 'var(--color-text-primary)' }}>{selectedPharmacy.name}</strong>
              </div>
            </div>

            <div className="medigo-banner medigo-banner--success medigo-banner--compact" style={{ display: 'block', padding: '12px 14px', marginBottom: 22, textAlign: 'left' }}>
              <strong className="medigo-banner-title" style={{ fontSize: 12.5, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Clock size={15} />
                <span>What happens next?</span>
              </strong>
              <ol style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 12, lineHeight: 1.5 }}>
                <li>ZIVIPLUS Admin reviews your request and assigns an authorized partner pharmacy.</li>
                <li>The pharmacy submits its quote to Admin, who prepares and sends your final quotation.</li>
                <li>Once Admin submits the final quotation, you can accept or reject it—and live tracking activates after payment confirmation.</li>
              </ol>
            </div>

            <div style={{ display: 'flex', gap: 12 }}>
              <button
                type="button"
                className="btn-outline"
                style={{ flex: 1, padding: '11px 16px', fontSize: 13.5 }}
                onClick={() => {
                  onDismissSubmittedOrder?.();
                  onNavigate('dashboard');
                }}
              >
                Dashboard
              </button>
              <button
                type="button"
                className="btn-primary"
                style={{ flex: 2, padding: '11px 18px', fontSize: 13.5, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                onClick={() => {
                  onDismissSubmittedOrder?.();
                  onNavigate('request-detail', submittedOrder.publicId);
                }}
              >
                <span>View Request Details</span>
                <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Cart;
