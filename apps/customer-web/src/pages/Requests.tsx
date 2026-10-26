import React, { useState, useMemo } from 'react';
import type { Order, Pharmacy, Address, CartItem, NavItem } from '../types';
import { formatRequiredStatus, type RequiredStatus } from '../types';
import { SAMPLE_ORDERS } from '../data/sampleData';
import {
  FileText,
  AlertTriangle,
  ArrowRight,
  Truck,
  MessageCircle,
  Building2,
  MapPin,
  RotateCcw,
  Check,
  CheckCircle2,
  X,
  CreditCard,
  Package,
  Phone,
  Clock,
  ShieldCheck,
} from '../components/Icons';

export interface RequestsProps {
  orders: Order[];
  activeNav: NavItem;
  selectedPharmacy: Pharmacy;
  selectedAddress: Address | null;
  medicineCart: CartItem[];
  prescriptionFile: File | null;
  activeEstimateOrder: Order | null;
  selectedRequestId?: string;
  approvedAlternatives: Record<string, boolean>;
  paymentMethod: 'COD' | 'ONLINE';
  checkoutNotes: string;
  busy: boolean;
  onNavigate: (nav: NavItem, param?: string) => void;
  onOpenAddressManager: () => void;
  onUpdateCartQuantity: (medicine: any, delta: number) => void;
  onSubmitMedicineRequest: () => void;
  onReviewEstimate: (order: Order) => void;
  onDecideEstimate: (orderId: string, estimateId: string, decision: 'APPROVED' | 'CANCELLED') => void;
  onToggleAlternative: (itemId: string) => void;
  onSetPaymentMethod: (method: 'COD' | 'ONLINE') => void;
  onSetCheckoutNotes: (notes: string) => void;
  onConfirmCheckout: (e?: React.FormEvent | React.MouseEvent) => void;
  onCancelRequest: (orderId: string) => void;
  onTrackOrder: (order: Order) => void;
  onAskSupport: (order: Order) => void;
}

export const Requests: React.FC<RequestsProps> = ({
  orders,
  activeNav,
  selectedPharmacy,
  selectedAddress,
  medicineCart,
  prescriptionFile,
  activeEstimateOrder,
  selectedRequestId,
  approvedAlternatives,
  paymentMethod,
  checkoutNotes,
  busy,
  onNavigate,
  onOpenAddressManager,
  onUpdateCartQuantity,
  onSubmitMedicineRequest,
  onReviewEstimate,
  onDecideEstimate,
  onToggleAlternative,
  onSetPaymentMethod,
  onSetCheckoutNotes,
  onConfirmCheckout,
  onCancelRequest,
  onTrackOrder,
  onAskSupport,
}) => {
  const [requestFilter, setRequestFilter] = useState<'ALL' | 'PENDING' | 'ESTIMATED' | 'AWAITING_PAYMENT' | 'PREPARING' | 'DELIVERED' | 'CANCELLED'>('ALL');

  const pendingActionCount = useMemo(() => {
    return orders.filter((o) => o.status === 'ESTIMATED' || o.clarificationRequired).length;
  }, [orders]);

  const filteredRequests = useMemo(() => {
    return orders.filter((o) => {
      const displayStatus = formatRequiredStatus(
        o.status,
        o.paymentStatus,
        o.decisions?.[0]?.decision,
        o.statusHistory?.[0]?.note
      );
      if (requestFilter === 'PENDING') return displayStatus === 'Pending Pharmacy Review' || displayStatus === 'Accepted by Pharmacy';
      if (requestFilter === 'ESTIMATED') return displayStatus === 'Estimate Sent';
      if (requestFilter === 'AWAITING_PAYMENT') return displayStatus === 'Awaiting Payment' || displayStatus === 'Estimate Accepted';
      if (requestFilter === 'PREPARING') return displayStatus === 'Preparing Order' || displayStatus === 'Payment Successful' || displayStatus === 'Out for Delivery';
      if (requestFilter === 'DELIVERED') return displayStatus === 'Delivered';
      if (requestFilter === 'CANCELLED') return displayStatus === 'Cancelled' || displayStatus === 'Estimate Rejected' || displayStatus === 'Rejected by Pharmacy';
      return true;
    });
  }, [orders, requestFilter]);


  // VIEW: REQUEST REVIEW (DRAFT SUBMISSION)
  if (activeNav === 'request-review') {
    return (
      <div style={{ width: '100%', margin: 0 }}>
        <div className="page-header-row">
          <div>
            <h1 className="page-heading">Review Medicine Request</h1>
            <p className="page-subheading">
              Please review your selected pharmacy, requested medicines, and delivery destination before submitting for pharmacist inspection.
            </p>
          </div>
        </div>

        {/* 1. Selected Pharmacy Card */}
        <div style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 18, marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-primary)', letterSpacing: 0.5 }}>FULFILLING PHARMACY</span>
            <button
              type="button"
              style={{ background: 'none', border: 'none', color: 'var(--color-primary)', fontWeight: 700, fontSize: 12.5, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}
              onClick={() => onNavigate('pharmacies')}
            >
              <RotateCcw size={12} />
              <span>Change Pharmacy</span>
            </button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: 'var(--color-primary-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-primary)' }}>
              <Building2 size={20} />
            </div>
            <div>
              <strong style={{ fontSize: 15 }}>{selectedPharmacy.name}</strong> · <span style={{ color: 'var(--color-text-secondary)', fontSize: 13 }}>{selectedPharmacy.area}, Chennai</span>
              <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Verified State Licensed Partner · Operating Hours: {selectedPharmacy.operatingHours}</div>
            </div>
          </div>
        </div>

        {/* 2. Delivery Address Card */}
        <div style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 18, marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-primary)', letterSpacing: 0.5 }}>DELIVERY DESTINATION</span>
            <button
              type="button"
              style={{ background: 'none', border: 'none', color: 'var(--color-primary)', fontWeight: 700, fontSize: 12.5, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}
              onClick={onOpenAddressManager}
            >
              <RotateCcw size={12} />
              <span>Change Address</span>
            </button>
          </div>
          {selectedAddress ? (
            <div>
              <strong style={{ fontSize: 14 }}>{selectedAddress.label}</strong>
              {(selectedAddress.receiverName || selectedAddress.receiverPhone) ? (
                <> · {selectedAddress.receiverName || ''}{selectedAddress.receiverPhone ? ` (${selectedAddress.receiverPhone})` : ''}</>
              ) : null}
              <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--color-text-secondary)' }}>
                {selectedAddress.line1}, {selectedAddress.area}, {selectedAddress.city} {selectedAddress.postalCode}
              </p>
            </div>
          ) : (
            <button type="button" className="btn-outline" onClick={onOpenAddressManager}>
              + Set Delivery Address
            </button>
          )}
        </div>

        {/* 3. Requested Items Table */}
        <div style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 18, marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Requested Medications</h3>
            <button
              type="button"
              style={{ background: 'none', border: 'none', color: 'var(--color-primary)', fontWeight: 700, fontSize: 12.5, cursor: 'pointer' }}
              onClick={() => onNavigate('medicines')}
            >
              + Add More Medicines
            </button>
          </div>

          {medicineCart.length > 0 ? (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--color-border)', color: 'var(--color-text-muted)' }}>
                  <th style={{ padding: '8px 0' }}>Medicine</th>
                  <th style={{ padding: '8px 0', textAlign: 'center' }}>Quantity</th>
                  <th style={{ padding: '8px 0', textAlign: 'right' }}>Est. Price</th>
                  <th style={{ padding: '8px 0', textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {medicineCart.map((item) => (
                  <tr key={item.medicine.id} style={{ borderBottom: '1px solid #f5f8f5' }}>
                    <td style={{ padding: '10px 0' }}>
                      <strong>{item.medicine.name}</strong> ({item.medicine.strength || 'Standard'})
                      <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>{item.medicine.dosageForm}</div>
                    </td>
                    <td style={{ padding: '10px 0', textAlign: 'center' }}>
                      <div className="qty-stepper" style={{ margin: '0 auto' }}>
                        <button type="button" className="qty-stepper-btn" onClick={() => onUpdateCartQuantity(item.medicine, -1)}>–</button>
                        <span className="qty-stepper-count">{item.quantity}</span>
                        <button type="button" className="qty-stepper-btn" onClick={() => onUpdateCartQuantity(item.medicine, 1)}>+</button>
                      </div>
                    </td>
                    <td style={{ padding: '10px 0', textAlign: 'right', fontWeight: 700 }}>
                      ₹{((typeof item.medicine.price === 'number' ? item.medicine.price : Number(item.medicine.price || 0)) * item.quantity).toFixed(2)}
                    </td>
                    <td style={{ padding: '10px 0', textAlign: 'right' }}>
                      <button
                        type="button"
                        style={{ background: 'none', border: 'none', color: 'var(--color-danger)', cursor: 'pointer', fontSize: 12 }}
                        onClick={() => onUpdateCartQuantity(item.medicine, -item.quantity)}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p style={{ margin: 0, fontSize: 13, color: 'var(--color-text-muted)' }}>
              No specific catalogue medicines selected. This request will be fulfilled based strictly on your attached prescription.
            </p>
          )}
        </div>

        {/* 4. Attached Prescription */}
        {prescriptionFile && (
          <div style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 18, marginBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-primary)', letterSpacing: 0.5 }}>ATTACHED PRESCRIPTION</span>
              <button
                type="button"
                style={{ background: 'none', border: 'none', color: 'var(--color-primary)', fontWeight: 700, fontSize: 12.5, cursor: 'pointer' }}
                onClick={() => onNavigate('upload-rx')}
              >
                Replace File
              </button>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: 'var(--color-primary-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-primary)' }}>
                <FileText size={20} />
              </div>
              <div>
                <strong>{prescriptionFile.name}</strong>
                <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{(prescriptionFile.size / 1024).toFixed(1)} KB · Pharmacist review verified</div>
              </div>
            </div>
          </div>
        )}

        {/* Submission Notice & Action */}
        <div style={{ backgroundColor: '#f9fbf9', border: '1px solid var(--color-border)', borderRadius: 14, padding: 18, marginBottom: 20 }}>
          <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
            <strong>Submission creates a request, not a direct purchase.</strong> The pharmacy will inspect availability, confirm your prescription, and issue a binding itemized estimate. You only pay after you review and accept the estimate.
          </p>

          <div style={{ display: 'flex', gap: 12 }}>
            <button type="button" className="btn-outline" onClick={() => onNavigate('medicines')}>
              Back to Catalogue
            </button>
            <button
              type="button"
              className="btn-primary"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              disabled={busy || (!medicineCart.length && !prescriptionFile) || !selectedAddress}
              onClick={onSubmitMedicineRequest}
            >
              <span>{busy ? 'Submitting to Pharmacy…' : 'Submit Medicine Request'}</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // VIEW: ESTIMATE REVIEW OR REQUEST DETAIL (/requests/:requestId)
  if (activeNav === 'estimate-review' || activeNav === 'request-detail') {
    const effectiveOrder =
      (selectedRequestId ? orders.find((o) => o.publicId === selectedRequestId || o.id === selectedRequestId) : null) ||
      activeEstimateOrder ||
      orders.find((o) => o.status === 'ESTIMATED') ||
      orders[0] ||
      SAMPLE_ORDERS[0];

    const displayStatus = formatRequiredStatus(
      effectiveOrder.status,
      effectiveOrder.paymentStatus,
      effectiveOrder.decisions?.[0]?.decision,
      effectiveOrder.statusHistory?.[0]?.note
    );

    const pharmacy = effectiveOrder.pharmacyAssignments?.[0]?.pharmacy || selectedPharmacy;
    const hasEstimate = Boolean(effectiveOrder.estimates && effectiveOrder.estimates.length > 0);
    const currentEstimate = hasEstimate ? effectiveOrder.estimates[0] : null;

    // Separate delivery charge item from medicine items if present
    const deliveryChargeItem = currentEstimate?.items?.find((i) =>
      i.description.toLowerCase().includes('delivery')
    );
    const medicineEstimateItems = currentEstimate?.items?.filter(
      (i) => !i.description.toLowerCase().includes('delivery')
    ) || [];

    const deliveryFeeNumber = deliveryChargeItem ? Number(deliveryChargeItem.unitPrice) || 0 : 0;
    const medicineSubtotal = medicineEstimateItems.reduce(
      (sum, item) => sum + (Number(item.lineTotal) || Number(item.unitPrice) * item.quantity || 0),
      0
    );
    const totalAmount = currentEstimate?.total ? String(currentEstimate.total) : (medicineSubtotal + deliveryFeeNumber).toFixed(2);

    return (
      <div style={{ width: '100%', margin: 0 }}>
        <div style={{ marginBottom: 14, fontSize: 13, color: 'var(--color-text-muted)' }}>
          <span style={{ cursor: 'pointer', color: 'var(--color-primary)' }} onClick={() => onNavigate('requests')}>My Requests</span> / <span>{effectiveOrder.publicId}</span> / <strong>{displayStatus}</strong>
        </div>

        {/* Page Header */}
        <div className="page-header-row">
          <div>
            <h1 className="page-heading">
              {displayStatus === 'Estimate Sent' ? 'Pharmacy Quotation Review' : `Request Details · ${effectiveOrder.publicId}`}
            </h1>
            <p className="page-subheading">
              {displayStatus === 'Estimate Sent'
                ? `Itemized price estimate and confirmed quantities prepared by ${pharmacy.name}.`
                : displayStatus === 'Pending Pharmacy Review'
                ? `Your medicine request has been sent to ${pharmacy.name} for pharmacist review.`
                : displayStatus === 'Accepted by Pharmacy'
                ? `${pharmacy.name} accepted your request and is verifying medicine availability.`
                : displayStatus === 'Awaiting Payment'
                ? `Quotation accepted. Complete checkout to begin medicine packaging.`
                : `Medicine request fulfillment status with ${pharmacy.name}.`}
            </p>
          </div>
          <span
            className={`status-badge status-${effectiveOrder.status}`}
            style={{
              fontSize: 13,
              padding: '6px 14px',
              backgroundColor:
                displayStatus === 'Estimate Sent' ? '#fef3c7' :
                displayStatus === 'Awaiting Payment' ? '#e0e7ff' :
                displayStatus === 'Accepted by Pharmacy' ? '#dbeafe' :
                displayStatus === 'Pending Pharmacy Review' ? '#fef3c7' :
                displayStatus === 'Rejected by Pharmacy' || displayStatus === 'Estimate Rejected' ? '#fee2e2' : '#dcfce7',
              color:
                displayStatus === 'Estimate Sent' ? '#92400e' :
                displayStatus === 'Awaiting Payment' ? '#3730a3' :
                displayStatus === 'Accepted by Pharmacy' ? '#1e40af' :
                displayStatus === 'Pending Pharmacy Review' ? '#92400e' :
                displayStatus === 'Rejected by Pharmacy' || displayStatus === 'Estimate Rejected' ? '#991b1b' : '#166534',
            }}
          >
            {displayStatus}
          </span>
        </div>

        {/* Informational Status Banner */}
        {displayStatus === 'Pending Pharmacy Review' && (
          <div style={{ backgroundColor: '#fffbeb', border: '1px solid #fde68a', borderRadius: 14, padding: 18, marginBottom: 20, display: 'flex', gap: 14, alignItems: 'center' }}>
            <div style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: '#fef3c7', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#b45309', flexShrink: 0 }}>
              <Clock size={22} />
            </div>
            <div>
              <strong style={{ fontSize: 14.5, color: '#92400e' }}>Awaiting Pharmacy Review</strong>
              <p style={{ margin: '3px 0 0', fontSize: 13, color: '#78350f', lineHeight: 1.45 }}>
                Your request has been routed to <strong>{pharmacy.name}</strong>. The licensed pharmacist is verifying inventory and calculating itemized prices and delivery charges. You will be notified as soon as the quote is ready. Payment is not available until you review and accept the estimate.
              </p>
            </div>
          </div>
        )}

        {displayStatus === 'Accepted by Pharmacy' && (
          <div style={{ backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 14, padding: 18, marginBottom: 20, display: 'flex', gap: 14, alignItems: 'center' }}>
            <div style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: '#dbeafe', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#1d4ed8', flexShrink: 0 }}>
              <CheckCircle2 size={22} />
            </div>
            <div>
              <strong style={{ fontSize: 14.5, color: '#1e40af' }}>Request Accepted by Pharmacy</strong>
              <p style={{ margin: '3px 0 0', fontSize: 13, color: '#1e3a8a', lineHeight: 1.45 }}>
                <strong>{pharmacy.name}</strong> accepted your request and is currently checking medicine batch availability and preparing your quotation.
              </p>
            </div>
          </div>
        )}

        {displayStatus === 'Rejected by Pharmacy' && (
          <div style={{ backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: 14, padding: 18, marginBottom: 20, display: 'flex', gap: 14, alignItems: 'center' }}>
            <div style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: '#fee2e2', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#b91c1c', flexShrink: 0 }}>
              <X size={22} />
            </div>
            <div>
              <strong style={{ fontSize: 14.5, color: '#991b1b' }}>Request Rejected by Pharmacy</strong>
              <p style={{ margin: '3px 0 0', fontSize: 13, color: '#7f1d1d', lineHeight: 1.45 }}>
                The pharmacy was unable to fulfill your medicine request. {effectiveOrder.statusHistory?.[0]?.note ? `Reason: "${effectiveOrder.statusHistory[0].note}"` : 'Items may be currently out of stock.'}
              </p>
            </div>
          </div>
        )}

        {displayStatus === 'Estimate Rejected' && (
          <div style={{ backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: 14, padding: 18, marginBottom: 20, display: 'flex', gap: 14, alignItems: 'center' }}>
            <div style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: '#fee2e2', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#b91c1c', flexShrink: 0 }}>
              <X size={22} />
            </div>
            <div>
              <strong style={{ fontSize: 14.5, color: '#991b1b' }}>Estimate Rejected</strong>
              <p style={{ margin: '3px 0 0', fontSize: 13, color: '#7f1d1d', lineHeight: 1.45 }}>
                You declined the pharmacy quotation for this request. No charge has been made.
              </p>
            </div>
          </div>
        )}

        {displayStatus === 'Awaiting Payment' && (
          <div style={{ backgroundColor: '#eef2ff', border: '1px solid #c7d2fe', borderRadius: 14, padding: 18, marginBottom: 20, display: 'flex', gap: 14, alignItems: 'center' }}>
            <div style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: '#e0e7ff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#4338ca', flexShrink: 0 }}>
              <CreditCard size={22} />
            </div>
            <div style={{ flex: 1 }}>
              <strong style={{ fontSize: 14.5, color: '#3730a3' }}>Estimate Accepted · Awaiting Payment</strong>
              <p style={{ margin: '3px 0 0', fontSize: 13, color: '#312e81', lineHeight: 1.45 }}>
                You have approved the pharmacy estimate of ₹{totalAmount}. Complete payment now to allow the pharmacy to prepare and dispatch your medicines.
              </p>
            </div>
            <button
              type="button"
              className="btn-primary"
              style={{ width: 'auto', padding: '10px 20px', whiteSpace: 'nowrap' }}
              onClick={() => onReviewEstimate(effectiveOrder)}
            >
              <span>Proceed to Payment</span>
              <ArrowRight size={14} />
            </button>
          </div>
        )}

        {/* Fulfilling Pharmacy & Delivery Destination Row */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16, marginBottom: 20 }}>
          {/* Pharmacy Info Card */}
          <div style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 18 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--color-primary)', letterSpacing: 0.5, marginBottom: 6 }}>
              FULFILLING PHARMACY
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
              <div style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: 'var(--color-primary-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-primary)', flexShrink: 0 }}>
                <Building2 size={20} />
              </div>
              <div>
                <strong style={{ fontSize: 14.5, color: 'var(--color-text-primary)' }}>{pharmacy.name}</strong>
                <div style={{ fontSize: 12.5, color: 'var(--color-text-secondary)', marginTop: 2 }}>{pharmacy.area}, Chennai</div>
                <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)', marginTop: 2 }}>
                  Verified Licensed Partner · Hours: {pharmacy.operatingHours || '8:00 AM – 11:00 PM'}
                </div>
              </div>
            </div>
          </div>

          {/* Delivery Address Card */}
          <div style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 18 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--color-primary)', letterSpacing: 0.5, marginBottom: 6 }}>
              DELIVERING TO
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
              <MapPin size={18} color="var(--color-primary)" style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <strong style={{ fontSize: 13.5 }}>{effectiveOrder.address?.label || 'Home'}</strong>
                {effectiveOrder.address?.receiverName && (
                  <span style={{ fontSize: 12.5, color: 'var(--color-text-secondary)' }}> · {effectiveOrder.address.receiverName}</span>
                )}
                <div style={{ fontSize: 12.5, color: 'var(--color-text-secondary)', marginTop: 2 }}>
                  {effectiveOrder.address ? `${effectiveOrder.address.line1}, ${effectiveOrder.address.area}, ${effectiveOrder.address.city} ${effectiveOrder.address.postalCode || ''}` : 'Adyar, Chennai'}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Attached Prescription Slip (if present) */}
        {effectiveOrder.files && effectiveOrder.files.length > 0 && (
          <div style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 18, marginBottom: 20 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--color-primary)', letterSpacing: 0.5, display: 'block', marginBottom: 8 }}>
              ATTACHED PRESCRIPTION DOCUMENT
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: 'var(--color-primary-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-primary)' }}>
                <FileText size={20} />
              </div>
              <div>
                <strong style={{ fontSize: 13.5 }}>{effectiveOrder.files[0].originalName}</strong>
                <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                  {(effectiveOrder.files[0].size / 1024).toFixed(1)} KB · Pharmacist verified
                </div>
              </div>
            </div>
          </div>
        )}

        {/* CASE A: Pharmacist Estimate is Ready ('Estimate Sent') */}
        {displayStatus === 'Estimate Sent' && currentEstimate ? (
          <>
            {/* Pharmacist Dispensing Notes */}
            {currentEstimate.note && (
              <div style={{ backgroundColor: '#fefce8', border: '1px solid #fef08a', borderRadius: 12, padding: 16, marginBottom: 20, fontSize: 13, color: '#854d0e', lineHeight: 1.5, display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                <MessageCircle size={18} color="#854d0e" style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong>Pharmacist Advice &amp; Quotation Note:</strong>
                  <p style={{ margin: '4px 0 0' }}>{currentEstimate.note}</p>
                </div>
              </div>
            )}

            {/* Itemized Medicine Breakdown Table */}
            <div style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 20, marginBottom: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Itemized Quotation from Pharmacist</h3>
                <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Binding 24-hour rate</span>
              </div>

              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ textAlign: 'left', borderBottom: '1.5px solid var(--color-border)', color: 'var(--color-text-muted)', backgroundColor: '#f9fbf9' }}>
                    <th style={{ padding: '10px 12px' }}>Medicine / Item</th>
                    <th style={{ padding: '10px 12px', textAlign: 'center' }}>Supply Status</th>
                    <th style={{ padding: '10px 12px', textAlign: 'center' }}>Confirmed Qty</th>
                    <th style={{ padding: '10px 12px', textAlign: 'right' }}>Unit Price</th>
                    <th style={{ padding: '10px 12px', textAlign: 'right' }}>Line Total</th>
                  </tr>
                </thead>
                <tbody>
                  {medicineEstimateItems.map((item, idx) => {
                    const isAlternative = item.isAlternative || item.supplyStatus === 'Alternative Proposed';
                    const isUnavailable = item.supplyStatus === 'Unavailable';

                    return (
                      <tr key={item.id || idx} style={{ borderBottom: '1px solid #f5f8f5', backgroundColor: isUnavailable ? '#fef2f2' : isAlternative ? '#fffbeb' : undefined }}>
                        <td style={{ padding: '12px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <strong>{item.description}</strong>
                            {isAlternative && (
                              <span style={{ fontSize: 10, background: '#fef3c7', color: '#92400e', padding: '1px 6px', borderRadius: 4, fontWeight: 600 }}>
                                Proposed Substitute
                              </span>
                            )}
                            {isUnavailable && (
                              <span style={{ fontSize: 10, background: '#fee2e2', color: '#991b1b', padding: '1px 6px', borderRadius: 4, fontWeight: 600 }}>
                                Out of Stock
                              </span>
                            )}
                          </div>
                          {item.genericDetail && (
                            <div style={{ fontSize: 11.5, color: 'var(--color-text-secondary)', marginTop: 2 }}>{item.genericDetail}</div>
                          )}
                        </td>
                        <td style={{ padding: '12px', textAlign: 'center' }}>
                          <span style={{ fontSize: 11, fontWeight: 700, color: isUnavailable ? '#991b1b' : isAlternative ? '#b45309' : '#15803d' }}>
                            {item.supplyStatus || 'Confirmed In Stock'}
                          </span>
                        </td>
                        <td style={{ padding: '12px', textAlign: 'center', fontWeight: 600 }}>{item.quantity}</td>
                        <td style={{ padding: '12px', textAlign: 'right' }}>₹{item.unitPrice}</td>
                        <td style={{ padding: '12px', textAlign: 'right', fontWeight: 700 }}>₹{item.lineTotal || (Number(item.unitPrice) * item.quantity).toFixed(2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Price Breakdown Card including Delivery Charges */}
            <div style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 20, marginBottom: 24 }}>
              <h3 style={{ margin: '0 0 14px', fontSize: 15, fontWeight: 700 }}>Payment &amp; Estimate Summary</h3>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, marginBottom: 8 }}>
                <span>Medicines Subtotal:</span>
                <span style={{ fontWeight: 600 }}>₹{medicineSubtotal.toFixed(2)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, marginBottom: 8 }}>
                <span>Applicable Delivery Charges:</span>
                <span style={{ color: deliveryFeeNumber > 0 ? 'var(--color-text-primary)' : 'var(--color-primary)', fontWeight: 600 }}>
                  {deliveryFeeNumber > 0 ? `₹${deliveryFeeNumber.toFixed(2)}` : 'FREE (Express Neighborhood Delivery)'}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, marginBottom: 12 }}>
                <span>Applicable Taxes &amp; Secure Packaging:</span>
                <span style={{ color: 'var(--color-text-muted)' }}>Included</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 18, fontWeight: 700, borderTop: '2px solid var(--color-border)', paddingTop: 12 }}>
                <span>Total Estimated Amount:</span>
                <span style={{ color: 'var(--color-primary)' }}>₹{totalAmount}</span>
              </div>
            </div>

            {/* Primary Action Buttons: Reject vs Accept & Proceed to Payment */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
              <button
                type="button"
                className="btn-outline"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                onClick={() => onAskSupport(effectiveOrder)}
              >
                <MessageCircle size={15} />
                <span>Ask Pharmacist for Clarification</span>
              </button>

              <div style={{ display: 'flex', gap: 12 }}>
                <button
                  type="button"
                  style={{
                    padding: '11px 22px',
                    borderRadius: 10,
                    border: '1px solid var(--color-danger)',
                    backgroundColor: '#fff',
                    color: 'var(--color-danger)',
                    fontWeight: 700,
                    fontSize: 13.5,
                    cursor: 'pointer',
                  }}
                  disabled={busy}
                  onClick={() => onDecideEstimate(effectiveOrder.id, currentEstimate.id, 'CANCELLED')}
                >
                  Reject Estimate
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  style={{
                    width: 'auto',
                    padding: '12px 28px',
                    fontSize: 14.5,
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                  disabled={busy}
                  onClick={() => onDecideEstimate(effectiveOrder.id, currentEstimate.id, 'APPROVED')}
                >
                  <span>Accept Estimate &amp; Proceed to Payment</span>
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          </>
        ) : (
          /* CASE B: Request is Pending Review, Accepted, or Closed (No Binding Estimate yet) */
          <>
            {/* Requested Medicines Section */}
            <div style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 20, marginBottom: 20 }}>
              <h3 style={{ margin: '0 0 14px', fontSize: 16, fontWeight: 700 }}>Requested Medicines ({effectiveOrder.items?.length || 0})</h3>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--color-border)', color: 'var(--color-text-muted)' }}>
                    <th style={{ padding: '8px 0' }}>Medicine Description</th>
                    <th style={{ padding: '8px 0', textAlign: 'center' }}>Requested Quantity</th>
                    <th style={{ padding: '8px 0', textAlign: 'right' }}>Pharmacist Review</th>
                  </tr>
                </thead>
                <tbody>
                  {effectiveOrder.items?.map((it, idx) => (
                    <tr key={idx} style={{ borderBottom: '1px solid #f8faf9' }}>
                      <td style={{ padding: '12px 0', fontWeight: 600 }}>{it.description}</td>
                      <td style={{ padding: '12px 0', textAlign: 'center' }}>× {it.quantity}</td>
                      <td style={{ padding: '12px 0', textAlign: 'right', color: 'var(--color-text-muted)', fontSize: 12 }}>
                        {displayStatus === 'Accepted by Pharmacy' ? 'Checking stock…' : 'Awaiting review'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Workflow Explanatory Notice */}
            <div style={{ backgroundColor: '#f0fdf4', border: '1px solid #86efac', borderRadius: 12, padding: 16, marginBottom: 20, display: 'flex', gap: 12, alignItems: 'center' }}>
              <ShieldCheck size={24} color="#166534" style={{ flexShrink: 0 }} />
              <div style={{ fontSize: 12.5, color: '#166534', lineHeight: 1.5 }}>
                <strong>Binding Quotation Workflow:</strong> The pharmacist at <strong>{pharmacy.name}</strong> will calculate current stock prices and available quantities. Once they submit the estimate, you will receive an itemized breakdown. You can accept or reject the estimate, and payment is only collected after estimate approval.
              </div>
            </div>

            {/* Action Buttons for Pending / Active Requests */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <button
                type="button"
                className="btn-outline"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                onClick={() => onNavigate('requests')}
              >
                <span>← Back to My Requests</span>
              </button>

              <div style={{ display: 'flex', gap: 10 }}>
                {['Pending Pharmacy Review', 'Accepted by Pharmacy'].includes(displayStatus) && (
                  <button
                    type="button"
                    style={{
                      padding: '9px 18px',
                      borderRadius: 8,
                      border: '1px solid var(--color-danger)',
                      background: '#fff',
                      color: 'var(--color-danger)',
                      fontWeight: 700,
                      fontSize: 13,
                      cursor: 'pointer',
                    }}
                    onClick={() => onCancelRequest(effectiveOrder.id)}
                  >
                    Cancel Request
                  </button>
                )}

                {displayStatus === 'Awaiting Payment' && (
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ width: 'auto', padding: '10px 24px', fontSize: 14 }}
                    onClick={() => onReviewEstimate(effectiveOrder)}
                  >
                    <span>Proceed to Payment</span>
                    <ArrowRight size={14} />
                  </button>
                )}

                {['Preparing Order', 'Payment Successful', 'Out for Delivery'].includes(displayStatus) && (
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ width: 'auto', padding: '10px 22px', fontSize: 13.5, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    onClick={() => onTrackOrder(effectiveOrder)}
                  >
                    <Truck size={15} />
                    <span>Track Live Delivery</span>
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    );
  }

  // VIEW: CHECKOUT & PAYMENT
  if (activeNav === 'checkout') {
    const effectiveOrder =
      activeEstimateOrder ||
      orders.find((o) => o.status === 'APPROVED' || o.status === 'ESTIMATED') ||
      orders[0] ||
      SAMPLE_ORDERS[0];

    const checkoutTotal = effectiveOrder.estimates?.[0]?.total || '205.00';

    return (
      <div style={{ width: '100%', margin: 0 }}>
        <div className="page-header-row">
          <div>
            <h1 className="page-heading">Checkout &amp; Payment</h1>
            <p className="page-subheading">
              Review approved medications and select your preferred payment method to begin medicine packaging.
            </p>
          </div>
        </div>

        <form onSubmit={onConfirmCheckout}>
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 380px', gap: 24, alignItems: 'start' }}>
            {/* Left Column: Delivery destination, payment method, special notes */}
            <div>
              {/* Delivery Address Review */}
              <div style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 20, marginBottom: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--color-primary)', letterSpacing: 0.5 }}>DELIVERY DESTINATION</span>
                  <button
                    type="button"
                    style={{ background: 'none', border: 'none', color: 'var(--color-primary)', fontWeight: 700, fontSize: 12.5, cursor: 'pointer' }}
                    onClick={onOpenAddressManager}
                  >
                    Change Address
                  </button>
                </div>
                <strong style={{ fontSize: 15 }}>
                  {selectedAddress?.label || 'Home'}
                  {selectedAddress?.receiverName ? ` · ${selectedAddress.receiverName}` : ''}
                </strong>
                <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
                  <span>{selectedAddress?.line1 || '12, Gandhi Street'}, {selectedAddress?.area || 'Adyar'}, {selectedAddress?.city || 'Chennai'} {selectedAddress?.postalCode || '600020'}</span>
                  {selectedAddress?.receiverPhone && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <Phone size={12} /> {selectedAddress.receiverPhone}
                    </span>
                  )}
                </div>
              </div>

              {/* Payment Method Selection */}
              <div style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 20, marginBottom: 18 }}>
                <h3 style={{ margin: '0 0 14px', fontSize: 15, fontWeight: 600 }}>Select Payment Method</h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                  <div
                    className={`payment-card ${paymentMethod === 'COD' ? 'selected' : ''}`}
                    onClick={() => onSetPaymentMethod('COD')}
                  >
                    <input type="radio" checked={paymentMethod === 'COD'} onChange={() => onSetPaymentMethod('COD')} />
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Package size={16} color="var(--color-primary)" />
                        <strong>Cash on Delivery (COD)</strong>
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--color-text-secondary)', marginTop: 2 }}>
                        Pay with cash or UPI QR code at your doorstep upon medicine handover.
                      </div>
                    </div>
                  </div>

                  <div
                    className={`payment-card ${paymentMethod === 'ONLINE' ? 'selected' : ''}`}
                    onClick={() => onSetPaymentMethod('ONLINE')}
                  >
                    <input type="radio" checked={paymentMethod === 'ONLINE'} onChange={() => onSetPaymentMethod('ONLINE')} />
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <CreditCard size={16} color="var(--color-primary)" />
                        <strong>Online Payment (UPI / Cards)</strong>
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--color-text-secondary)', marginTop: 2 }}>
                        Instant checkout via Google Pay, PhonePe, Cards or NetBanking.
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Special Delivery Instructions */}
              <div style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 20 }}>
                <label className="form-label" style={{ fontWeight: 600, marginBottom: 6 }}>Delivery Instructions (Optional)</label>
                <input
                  className="form-input"
                  placeholder="e.g. Leave package with front desk security / Ring bell twice…"
                  value={checkoutNotes}
                  onChange={(e) => onSetCheckoutNotes(e.target.value)}
                />
              </div>
            </div>

            {/* Right Column: Order Summary & Confirmation Box (Sticky) */}
            <div style={{ position: 'sticky', top: 20 }}>
              <div style={{ backgroundColor: '#ffffff', border: '1px solid var(--color-border)', borderRadius: 14, padding: 20, boxShadow: '0 2px 8px rgba(0,0,0,0.03)' }}>
                <h3 style={{ margin: '0 0 14px', fontSize: 15, fontWeight: 600 }}>Approved Medicine Order Summary</h3>
                <div style={{ fontSize: 13, background: '#f9fbf9', padding: 14, borderRadius: 10, marginBottom: 18 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}>
                    <span>Approved Pharmacy Items</span>
                    <strong>₹{checkoutTotal}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderTop: '1px solid var(--color-border)', marginTop: 6, paddingTop: 6 }}>
                    <span>Express Delivery Fee</span>
                    <strong style={{ color: 'var(--color-primary)' }}>FREE</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', fontSize: 17, fontWeight: 700, color: 'var(--color-primary)', borderTop: '2px solid var(--color-border)', marginTop: 8 }}>
                    <span>Total Payable:</span>
                    <span>₹{checkoutTotal}</span>
                  </div>
                </div>

                <button
                  type="submit"
                  className="btn-primary"
                  disabled={busy}
                  onClick={(e) => onConfirmCheckout(e)}
                  style={{ width: '100%', padding: '13px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontSize: 14.5, cursor: busy ? 'not-allowed' : 'pointer' }}
                >
                  <span>{busy ? 'Confirming Order…' : `Pay & Confirm Order (₹${checkoutTotal})`}</span>
                  <ArrowRight size={15} />
                </button>

                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => onNavigate('requests')}
                  style={{ width: '100%', marginTop: 10, padding: '10px', fontSize: 13 }}
                >
                  Cancel
                </button>

                <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px dashed #E2E8F0', display: 'flex', flexDirection: 'column', gap: 8, fontSize: 11.5, color: '#64748B' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <ShieldCheck size={14} color="#146C43" />
                    <span>State Licensed Pharmacy Dispensing</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Package size={14} color="#146C43" />
                    <span>Tamper-Proof Medicine Safety Seal</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </form>
      </div>
    );
  }

  // DEFAULT VIEW: MY MEDICINE REQUESTS LIST
  return (
    <div>
      <div className="page-header-row">
        <div>
          <h1 className="page-heading">My Medicine Requests</h1>
          <p className="page-subheading">
            Track requests awaiting pharmacy review, estimates ready for your approval, and prescription updates.
          </p>
        </div>
        <button type="button" className="btn-primary" style={{ width: 'auto' }} onClick={() => onNavigate('medicines')}>
          + New Medicine Request
        </button>
      </div>

      {/* Filter Tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20, overflowX: 'auto', paddingBottom: 4 }}>
        {[
          { key: 'ALL', label: 'All Requests' },
          { key: 'PENDING', label: 'Pending Review' },
          { key: 'ESTIMATED', label: `Quotation Ready (${pendingActionCount})` },
          { key: 'AWAITING_PAYMENT', label: 'Awaiting Payment' },
          { key: 'PREPARING', label: 'Preparing / Active' },
          { key: 'DELIVERED', label: 'Delivered' },
          { key: 'CANCELLED', label: 'Cancelled / Rejected' },
        ].map((flt) => (
          <button
            key={flt.key}
            type="button"
            className={`category-tab-btn ${requestFilter === flt.key ? 'active' : ''}`}
            onClick={() => setRequestFilter(flt.key as any)}
          >
            {flt.label}
          </button>
        ))}
      </div>

      {/* Empty State for Clean New User Accounts */}
      {filteredRequests.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 20px', background: '#fff', borderRadius: 16, border: '1px solid #D9E2DC' }}>
          <div style={{ width: 56, height: 56, borderRadius: '50%', background: '#EBF5EE', color: '#146C43', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
            <Clock size={28} />
          </div>
          <h3 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 600, color: '#202824' }}>
            {orders.length === 0 ? 'No Medicine Requests Yet' : 'No Requests in this Category'}
          </h3>
          <p style={{ margin: '0 auto 20px', maxWidth: 440, fontSize: 13.5, color: '#66716B', lineHeight: 1.5 }}>
            {orders.length === 0
              ? 'When you submit a prescription or choose medicines from a neighborhood pharmacy, your quote requests and pharmacist estimates will appear here.'
              : 'Try selecting a different filter tab above or start a new medicine request.'}
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
            <button type="button" className="btn-primary" style={{ width: 'auto' }} onClick={() => onNavigate('medicines')}>
              Browse Medicines
            </button>
            <button type="button" className="btn-outline" style={{ width: 'auto' }} onClick={() => onNavigate('upload-rx')}>
              Upload Prescription
            </button>
          </div>
        </div>
      ) : (
        /* Requests List */
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {filteredRequests.map((reqOrd) => {
            const cardDisplayStatus = formatRequiredStatus(
              reqOrd.status,
              reqOrd.paymentStatus,
              reqOrd.decisions?.[0]?.decision,
              reqOrd.statusHistory?.[0]?.note
            );

            return (
              <div
                key={reqOrd.id}
                style={{
                  backgroundColor: '#ffffff',
                  border: cardDisplayStatus === 'Estimate Sent' ? '2px solid #f59e0b' : '1px solid var(--color-border)',
                  borderRadius: 14,
                  padding: 20,
                  boxShadow: cardDisplayStatus === 'Estimate Sent' ? '0 4px 14px rgba(245, 158, 11, 0.12)' : 'var(--shadow-sm)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 12 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
                      <strong style={{ fontSize: 17, color: 'var(--color-primary)' }}>{reqOrd.publicId}</strong>
                      <span
                        className={`status-badge status-${reqOrd.status}`}
                        style={{
                          backgroundColor:
                            cardDisplayStatus === 'Estimate Sent' ? '#fef3c7' :
                            cardDisplayStatus === 'Awaiting Payment' ? '#e0e7ff' :
                            cardDisplayStatus === 'Pending Pharmacy Review' ? '#fef3c7' :
                            cardDisplayStatus === 'Accepted by Pharmacy' ? '#dbeafe' :
                            cardDisplayStatus === 'Rejected by Pharmacy' || cardDisplayStatus === 'Estimate Rejected' ? '#fee2e2' : '#dcfce7',
                          color:
                            cardDisplayStatus === 'Estimate Sent' ? '#92400e' :
                            cardDisplayStatus === 'Awaiting Payment' ? '#3730a3' :
                            cardDisplayStatus === 'Pending Pharmacy Review' ? '#92400e' :
                            cardDisplayStatus === 'Accepted by Pharmacy' ? '#1e40af' :
                            cardDisplayStatus === 'Rejected by Pharmacy' || cardDisplayStatus === 'Estimate Rejected' ? '#991b1b' : '#166534',
                        }}
                      >
                        {cardDisplayStatus}
                      </span>
                      {reqOrd.files && reqOrd.files.length > 0 && (
                        <span style={{ fontSize: 11, background: '#ecfdf5', color: '#047857', padding: '2px 8px', borderRadius: 6, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <FileText size={12} /> Rx Attached
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--color-text-secondary)' }}>
                      Fulfilling Pharmacy: <strong>{reqOrd.pharmacyAssignments?.[0]?.pharmacy?.name || 'Local Partner Pharmacy'}</strong> · Submitted: {new Date(reqOrd.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                    </div>
                  </div>

                  {reqOrd.estimates?.[0] && (
                    <div style={{ textAlign: 'right' }}>
                      <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Estimated Payable</span>
                      <div style={{ fontSize: 20, fontWeight: 600, color: 'var(--color-primary)' }}>
                        ₹{reqOrd.estimates[0].total}
                      </div>
                    </div>
                  )}
                </div>

                {/* Clarification Callout if needed */}
                {reqOrd.clarificationRequired && (
                  <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: 10, marginBottom: 12, fontSize: 12.5, color: '#991b1b', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <AlertTriangle size={15} color="#991b1b" />
                    <span><strong>Pharmacist Notice:</strong> {reqOrd.clarificationReason}</span>
                  </div>
                )}

                {/* Items Preview */}
                <div style={{ background: '#f9fbf9', borderRadius: 8, padding: '10px 14px', marginBottom: 14, fontSize: 13 }}>
                  {reqOrd.items?.map((it, idx) => (
                    <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}>
                      <span>{it.description}</span>
                      <strong>Qty: {it.quantity}</strong>
                    </div>
                  ))}
                </div>

                {/* Action Buttons */}
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                  {cardDisplayStatus === 'Estimate Sent' ? (
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ padding: '8px 20px', width: 'auto', backgroundColor: '#d97706', borderColor: '#d97706', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                      onClick={() => onReviewEstimate(reqOrd)}
                    >
                      <span>Review Quotation &amp; Decide</span>
                      <ArrowRight size={14} />
                    </button>
                  ) : cardDisplayStatus === 'Awaiting Payment' ? (
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ padding: '8px 20px', width: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                      onClick={() => onReviewEstimate(reqOrd)}
                    >
                      <span>Proceed to Payment</span>
                      <ArrowRight size={14} />
                    </button>
                  ) : ['Out for Delivery', 'Preparing Order', 'Payment Successful'].includes(cardDisplayStatus) ? (
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ padding: '8px 18px', width: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                      onClick={() => onTrackOrder(reqOrd)}
                    >
                      <Truck size={14} />
                      <span>Track Delivery</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn-outline"
                      style={{ padding: '8px 16px', fontSize: 12.5, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                      onClick={() => onNavigate('request-detail', reqOrd.publicId)}
                    >
                      <span>View Request Details</span>
                    </button>
                  )}

                  {['Pending Pharmacy Review', 'Accepted by Pharmacy', 'Estimate Sent'].includes(cardDisplayStatus) && (
                    <button
                      type="button"
                      style={{ padding: '8px 14px', borderRadius: 8, border: '1px solid var(--color-danger)', background: '#fff', color: 'var(--color-danger)', fontWeight: 700, fontSize: 12.5, cursor: 'pointer' }}
                      onClick={() => onCancelRequest(reqOrd.id)}
                    >
                      Cancel Request
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

    </div>
  );
};

export default Requests;

