import React, { useState, useMemo } from 'react';
import deliveryTruckExact from '../assets/delivery-truck-exact.png';
import type { Order, Pharmacy, Address, CartItem, NavItem } from '../types';
import {
  formatRequiredStatus,
  hasAdminFinalQuotation,
  isAwaitingCustomerQuotationReview,
  needsCustomerPayment,
  isOrderTrackable,
  isPaymentConfirmed,
  type RequiredStatus,
} from '../types';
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
  isAuthenticated?: boolean;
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
  onProceedToPayment?: (order: Order) => void;
  onDecideEstimate: (orderId: string, estimateId: string, decision: 'APPROVED' | 'CANCELLED') => void;
  onToggleAlternative: (itemId: string) => void;
  onSetPaymentMethod: (method: 'COD' | 'ONLINE') => void;
  onSetCheckoutNotes: (notes: string) => void;
  onConfirmCheckout: (e?: React.FormEvent | React.MouseEvent) => void;
  onCancelRequest: (orderId: string) => void;
  onTrackOrder: (order: Order) => void;
  onAskSupport: (order: Order) => void;
  onBack?: () => void;
}

function getStatusPillClass(displayStatus: string): string {
  if (
    displayStatus === 'Estimate Ready' ||
    displayStatus === 'Estimate Sent' ||
    displayStatus === 'Verification Required' ||
    displayStatus === 'Awaiting Pharmacy Review' ||
    displayStatus === 'Pending Pharmacy Review'
  ) {
    return 'status-pill-amber';
  }
  if (displayStatus === 'Payment Pending' || displayStatus === 'Awaiting Payment') {
    return 'status-pill-indigo';
  }
  if (displayStatus === 'Pharmacy Reviewing' || displayStatus === 'Accepted by Pharmacy') {
    return 'status-pill-blue';
  }
  if (
    displayStatus === 'Rejected' ||
    displayStatus === 'Rejected by Pharmacy' ||
    displayStatus === 'Estimate Rejected' ||
    displayStatus === 'Expired' ||
    displayStatus === 'Cancelled' ||
    displayStatus === 'Payment Failed'
  ) {
    return 'status-pill-danger';
  }
  return 'status-pill-success';
}

export const Requests: React.FC<RequestsProps> = ({
  orders,
  isAuthenticated = false,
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
  onProceedToPayment,
  onDecideEstimate,
  onToggleAlternative,
  onSetPaymentMethod,
  onSetCheckoutNotes,
  onConfirmCheckout,
  onCancelRequest,
  onTrackOrder,
  onAskSupport,
  onBack,
}) => {
  const [requestFilter, setRequestFilter] = useState<'ALL' | 'PENDING' | 'ESTIMATED' | 'AWAITING_PAYMENT' | 'PREPARING' | 'DELIVERED' | 'CANCELLED'>('ALL');

  const quotationReadyCount = useMemo(() => {
    return orders.filter((o) => isAwaitingCustomerQuotationReview(o)).length;
  }, [orders]);

  const awaitingPaymentCount = useMemo(() => {
    return orders.filter((o) => needsCustomerPayment(o)).length;
  }, [orders]);

  const filteredRequests = useMemo(() => {
    return orders.filter((o) => {
      const displayStatus = formatRequiredStatus(
        o.status,
        o.paymentStatus,
        o.decisions?.[0]?.decision,
        o.statusHistory?.[0]?.note,
        (o as any).prescriptionVerificationStatus
      );
      if (requestFilter === 'PENDING') {
        return (
          !hasAdminFinalQuotation(o) &&
          !['Cancelled', 'Estimate Rejected', 'Rejected by Pharmacy', 'Rejected', 'Expired', 'Delivery Failed'].includes(displayStatus) &&
          !['CANCELLED', 'CUSTOMER_REJECTED', 'ADMIN_REJECTED', 'PHARMACY_UNAVAILABLE', 'UNAVAILABLE', 'FAILED_DELIVERY'].includes(o.status)
        );
      }
      if (requestFilter === 'ESTIMATED') return isAwaitingCustomerQuotationReview(o);
      if (requestFilter === 'AWAITING_PAYMENT') return needsCustomerPayment(o);
      if (requestFilter === 'PREPARING') return isOrderTrackable(o) && !['DELIVERED', 'FAILED_DELIVERY'].includes(o.status);
      if (requestFilter === 'DELIVERED') return o.status === 'DELIVERED';
      if (requestFilter === 'CANCELLED') {
        return (
          ['Cancelled', 'Estimate Rejected', 'Rejected by Pharmacy', 'Rejected', 'Expired', 'Delivery Failed'].includes(displayStatus) ||
          ['CANCELLED', 'CUSTOMER_REJECTED', 'ADMIN_REJECTED', 'PHARMACY_UNAVAILABLE', 'UNAVAILABLE', 'FAILED_DELIVERY'].includes(o.status)
        );
      }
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
        <div className="themed-card" style={{ padding: 18, marginBottom: 16 }}>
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
        <div className="themed-card" style={{ padding: 18, marginBottom: 16 }}>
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
        <div className="themed-card" style={{ padding: 18, marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Requested Medications</h3>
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
                  <tr key={item.medicine.id} style={{ borderBottom: '1px solid var(--color-border-subtle)' }}>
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
          <div className="themed-card" style={{ padding: 18, marginBottom: 16 }}>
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
        <div className="themed-surface-box" style={{ borderRadius: 14, padding: 18, marginBottom: 20 }}>
          <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
            <strong>Submission creates a request, not a direct purchase.</strong> The pharmacy will inspect availability, confirm your prescription, and issue a binding itemized estimate. You only pay after you review and accept the estimate.
          </p>

          <div style={{ display: 'flex', gap: 12 }}>
            <button
              type="button"
              className="btn-outline"
              onClick={() => {
                if (onBack) {
                  onBack();
                } else if (typeof window !== 'undefined' && window.history.length > 1) {
                  window.history.back();
                } else {
                  onNavigate(prescriptionFile ? 'upload-rx' : 'pharmacies');
                }
              }}
            >
              Back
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
    const matchedRequestOrder = selectedRequestId
      ? orders.find((o) => o.publicId === selectedRequestId || o.id === selectedRequestId) || null
      : null;
    const effectiveOrder =
      matchedRequestOrder ||
      (activeNav === 'estimate-review'
        ? (activeEstimateOrder && (isAwaitingCustomerQuotationReview(activeEstimateOrder) || needsCustomerPayment(activeEstimateOrder))
            ? activeEstimateOrder
            : orders.find((o) => isAwaitingCustomerQuotationReview(o) || needsCustomerPayment(o)) || null)
        : selectedRequestId
          ? null
          : activeEstimateOrder || (!isAuthenticated ? SAMPLE_ORDERS[0] : null));

    if (!effectiveOrder) {
      return (
        <div style={{ width: '100%', margin: 0 }}>
          <div className="empty-state-card" style={{ padding: '56px 20px' }}>
            <h2 className="empty-state-title" style={{ margin: '0 0 8px', fontSize: 18 }}>Request Not Found</h2>
            <p className="empty-state-desc" style={{ margin: '0 auto 20px', maxWidth: 420 }}>
              No medicine request was found for this view yet.
            </p>
            <button type="button" className="btn-primary" style={{ width: 'auto' }} onClick={() => onNavigate('requests')}>
              Back to My Requests
            </button>
          </div>
        </div>
      );
    }

    const displayStatus = formatRequiredStatus(
      effectiveOrder.status,
      effectiveOrder.paymentStatus,
      effectiveOrder.decisions?.[0]?.decision,
      effectiveOrder.statusHistory?.[0]?.note,
      (effectiveOrder as any).prescriptionVerificationStatus
    );

    const pharmacy = effectiveOrder.pharmacyAssignments?.[0]?.pharmacy || selectedPharmacy;
    const adminQuoteReady = hasAdminFinalQuotation(effectiveOrder);
    const hasEstimate = adminQuoteReady && Boolean(effectiveOrder.estimates && effectiveOrder.estimates.length > 0);
    const currentEstimate = hasEstimate ? effectiveOrder.estimates[0] : null;

    // Separate delivery charge item from medicine items if present
    const deliveryChargeItem = currentEstimate?.items?.find((i) =>
      i.description.toLowerCase().includes('delivery')
    );
    const medicineEstimateItems = adminQuoteReady
      ? ((currentEstimate?.items && currentEstimate.items.length > 0)
          ? currentEstimate.items.filter((i) => !i.description.toLowerCase().includes('delivery'))
          : (effectiveOrder.items || []).map((it) => ({
              id: it.id,
              description: it.description,
              quantity: it.quantity,
              unitPrice: typeof (it as any).unitPrice === 'number' ? (it as any).unitPrice : typeof (it as any).retailPrice === 'number' ? (it as any).retailPrice : '0.00',
              lineTotal: typeof (it as any).lineTotal === 'number' ? String((it as any).lineTotal) : undefined,
              supplyStatus: 'Confirmed In Stock',
            })))
      : [];

    const deliveryFeeNumber = adminQuoteReady
      ? (deliveryChargeItem
          ? Number(deliveryChargeItem.unitPrice) || 0
          : (effectiveOrder.deliveryCharge !== undefined && effectiveOrder.deliveryCharge !== null
              ? Number(effectiveOrder.deliveryCharge)
              : Number((currentEstimate as any)?.deliveryCharge || 0)))
      : 0;
    const platformMarginNumber = adminQuoteReady
      ? Number(effectiveOrder.platformMargin ?? (currentEstimate as any)?.platformMargin ?? 0)
      : 0;
    const medicineSubtotal = adminQuoteReady
      ? (medicineEstimateItems.reduce(
          (sum, item) => sum + (Number((item as any).lineTotal) || Number(item.unitPrice) * item.quantity || 0),
          0
        ) || Number(effectiveOrder.retailPrice) || Number(effectiveOrder.partnerPrice) || 0)
      : 0;
    const totalAmount = adminQuoteReady
      ? (effectiveOrder.finalTotal
          ? String(effectiveOrder.finalTotal)
          : effectiveOrder.customerPayable
          ? String(effectiveOrder.customerPayable)
          : currentEstimate?.customerTotal
          ? String(currentEstimate.customerTotal)
          : currentEstimate?.total
          ? String(currentEstimate.total)
          : (medicineSubtotal + platformMarginNumber + deliveryFeeNumber).toFixed(2))
      : '0.00';

    return (
      <div style={{ width: '100%', margin: 0 }}>
        <div style={{ marginBottom: 14, fontSize: 13, color: 'var(--color-text-muted)' }}>
          <span style={{ cursor: 'pointer', color: 'var(--color-primary)' }} onClick={() => { if (onBack) onBack(); else onNavigate('requests'); }}>My Requests</span> / <span>{effectiveOrder.publicId}</span> / <strong>{displayStatus}</strong>
        </div>

        {/* Page Header */}
        <div className="page-header-row">
          <div>
            <h1 className="page-heading">
              {adminQuoteReady && (displayStatus === 'Estimate Ready' || displayStatus === 'Estimate Sent') ? 'Final Quotation Review' : `Request Details · ${effectiveOrder.publicId}`}
            </h1>
            <p className="page-subheading">
              {adminQuoteReady && (displayStatus === 'Estimate Ready' || displayStatus === 'Estimate Sent')
                ? `Itemized quotation prepared by ${pharmacy.name} and approved by MediGo Admin.`
                : displayStatus === 'Prescription Uploaded'
                ? `Prescription submitted to Admin. Awaiting administrative review and partner pharmacy assignment.`
                : displayStatus === 'Awaiting Pharmacy Review' || displayStatus === 'Pending Pharmacy Review' || displayStatus === 'Pharmacy Reviewing' || displayStatus === 'Accepted by Pharmacy'
                ? `Your prescription request is under pharmacy & MediGo Admin review. You will be notified once the final quotation is ready.`
                : displayStatus === 'Verification Required'
                ? `Prescription requires verification before quotation can proceed.`
                : displayStatus === 'Payment Pending' || displayStatus === 'Awaiting Payment' || displayStatus === 'Payment Failed'
                ? `Final quotation accepted. Complete payment to confirm your order with ${pharmacy.name} and unlock live tracking.`
                : `Medicine request fulfillment status with ${pharmacy.name}.`}
            </p>
          </div>
          <span
            className={`status-badge status-${effectiveOrder.status} ${getStatusPillClass(displayStatus)}`}
            style={{
              fontSize: 13,
              padding: '6px 14px',
            }}
          >
            {displayStatus}
          </span>
        </div>

        {/* Prescription Issue & Expiry Date Overview Box */}
        {(effectiveOrder as any).prescriptionIssueDate && (
          <div className="themed-card" style={{ borderRadius: 12, padding: '14px 18px', marginBottom: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <span style={{ fontSize: 11, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: 700 }}>Prescription Issue Date</span>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text-primary)', marginTop: 2 }}>
                  {new Date((effectiveOrder as any).prescriptionIssueDate).toLocaleDateString('en-IN', { dateStyle: 'medium' })}
                </div>
              </div>
              {(effectiveOrder as any).prescriptionExpiryDate && (
                <div>
                  <span style={{ fontSize: 11, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: 700 }}>Prescription Validity</span>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-success-text)', marginTop: 2 }}>
                    Valid until {new Date((effectiveOrder as any).prescriptionExpiryDate).toLocaleDateString('en-IN', { dateStyle: 'medium' })} (3 months)
                  </div>
                </div>
              )}
            </div>
            {!hasEstimate && effectiveOrder.status !== 'CANCELLED' && (effectiveOrder as any).issueDateUnconfirmed && (
              <div style={{ marginTop: 8, fontSize: 12, color: 'var(--color-warning)', fontWeight: 600 }}>
                <AlertTriangle size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} /> Issue date was flagged as missing/unclear on upload — pharmacy verification in progress
              </div>
            )}
          </div>
        )}

        {effectiveOrder.status === 'CANCELLED' && (
          <div className="medigo-banner medigo-banner--danger">
            <div className="medigo-banner-icon">
              <X size={22} />
            </div>
            <div>
              <strong className="medigo-banner-title">Order Cancelled</strong>
              <p className="medigo-banner-body">
                This medicine order was cancelled and will not proceed.
                {effectiveOrder.statusHistory?.[0]?.note ? ` ${effectiveOrder.statusHistory[0].note}` : ''}
              </p>
            </div>
          </div>
        )}

        {/* Verification Required Banner */}
        {effectiveOrder.status !== 'CANCELLED' && !hasEstimate && (displayStatus === 'Verification Required' || (effectiveOrder as any).prescriptionVerificationStatus === 'VERIFICATION_REQUIRED') && (
          <div className="medigo-banner medigo-banner--warning">
            <div className="medigo-banner-icon">
              <Clock size={22} />
            </div>
            <div>
              <strong className="medigo-banner-title">Prescription Verification Required</strong>
              <p className="medigo-banner-body">
                Your prescription requires manual healthcare verification by licensed pharmacy staff before proceeding. {(effectiveOrder as any).rejectionReason ? `Pharmacist note: "${(effectiveOrder as any).rejectionReason}".` : 'Issue date, doctor details, or document clarity are being verified.'} Payment cannot be made until verification is complete.
              </p>
            </div>
          </div>
        )}

        {/* Rejected Banner */}
        {(displayStatus === 'Rejected' || displayStatus === 'Rejected by Pharmacy' || (effectiveOrder as any).prescriptionVerificationStatus === 'REJECTED') && (
          <div className="medigo-banner medigo-banner--danger">
            <div className="medigo-banner-icon">
              <X size={22} />
            </div>
            <div>
              <strong className="medigo-banner-title">Prescription / Request Rejected</strong>
              <p className="medigo-banner-body">
                {(effectiveOrder as any).rejectionReason ? `Reason: "${(effectiveOrder as any).rejectionReason}".` : (effectiveOrder.statusHistory?.[0]?.note ? `Reason: "${effectiveOrder.statusHistory[0].note}".` : 'The document was determined not to be a valid medical prescription (e.g. ordinary handwritten note, shopping list, or expired prescription).')} Rejected prescriptions cannot proceed to payment.
              </p>
            </div>
          </div>
        )}

        {/* Expired Banner */}
        {displayStatus === 'Expired' && (
          <div className="medigo-banner medigo-banner--danger">
            <div className="medigo-banner-icon">
              <Clock size={22} />
            </div>
            <div>
              <strong className="medigo-banner-title">Prescription Expired</strong>
              <p className="medigo-banner-body">
                This prescription has expired. Prescriptions older than 3 months cannot be uploaded or fulfilled. Please obtain a fresh prescription from your doctor.
              </p>
            </div>
          </div>
        )}

        {/* Informational Status Banner */}
        {(displayStatus === 'Awaiting Pharmacy Review' || displayStatus === 'Pending Pharmacy Review') && (
          <div className="medigo-banner medigo-banner--warning">
            <div className="medigo-banner-icon">
              <Clock size={22} />
            </div>
            <div>
              <strong className="medigo-banner-title">Awaiting Pharmacy Review</strong>
              <p className="medigo-banner-body">
                Your request has been routed to <strong>{pharmacy.name}</strong>. The licensed pharmacist is verifying inventory and calculating itemized prices and delivery charges. You will be notified as soon as the quote is ready. Payment is not available until you review and accept the estimate.
              </p>
            </div>
          </div>
        )}

        {(displayStatus === 'Pharmacy Reviewing' || displayStatus === 'Accepted by Pharmacy') && (
          <div className="medigo-banner medigo-banner--info">
            <div className="medigo-banner-icon">
              <CheckCircle2 size={22} />
            </div>
            <div>
              <strong className="medigo-banner-title">Under Review</strong>
              <p className="medigo-banner-body">
                Your prescription request is currently under review by <strong>{pharmacy.name}</strong> and MediGo Admin. You will be notified as soon as the final quotation is ready. Payment and tracking remain locked until you approve the final quotation.
              </p>
            </div>
          </div>
        )}

        {displayStatus === 'Estimate Rejected' && (
          <div className="medigo-banner medigo-banner--danger">
            <div className="medigo-banner-icon">
              <X size={22} />
            </div>
            <div>
              <strong className="medigo-banner-title">Estimate Rejected</strong>
              <p className="medigo-banner-body">
                You declined the final quotation for this request. No charge has been made.
              </p>
            </div>
          </div>
        )}

        {needsCustomerPayment(effectiveOrder) && (
          <div className={`medigo-banner ${displayStatus === 'Payment Failed' ? 'medigo-banner--danger' : 'medigo-banner--indigo'}`}>
            <div className="medigo-banner-icon">
              <CreditCard size={22} />
            </div>
            <div style={{ flex: 1 }}>
              <strong className="medigo-banner-title">
                {displayStatus === 'Payment Failed'
                  ? 'Payment Failed · Retry Required'
                  : effectiveOrder.status === 'PAYMENT_PENDING'
                  ? 'Payment Pending · Tracking Locked Until Confirmed'
                  : 'Quotation Approved · Payment Pending'}
              </strong>
              <p className="medigo-banner-body">
                {displayStatus === 'Payment Failed'
                  ? `Your previous payment attempt for ₹${Number(totalAmount).toFixed(2)} failed. Order tracking stays locked until payment is confirmed.`
                  : effectiveOrder.status === 'PAYMENT_PENDING'
                  ? `Your payment of ₹${Number(totalAmount).toFixed(2)} is pending confirmation. Complete payment so ${pharmacy.name} can confirm your order and activate live tracking.`
                  : `You have approved the final quotation of ₹${Number(totalAmount).toFixed(2)}. Complete payment now to confirm your order and activate live tracking.`}
              </p>
            </div>
            <button
              type="button"
              className="btn-primary"
              style={{ width: 'auto', padding: '10px 20px', whiteSpace: 'nowrap' }}
              onClick={() => (onProceedToPayment ? onProceedToPayment(effectiveOrder) : onReviewEstimate(effectiveOrder))}
            >
              <span>{displayStatus === 'Payment Failed' ? 'Retry Payment' : 'Proceed to Payment'}</span>
              <ArrowRight size={14} />
            </button>
          </div>
        )}

        {/* Fulfilling Pharmacy & Delivery Destination Row */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16, marginBottom: 20 }}>
          {/* Pharmacy Info Card */}
          <div className="themed-card" style={{ padding: 18 }}>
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
          <div className="themed-card" style={{ padding: 18 }}>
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
                  {effectiveOrder.address ? `${effectiveOrder.address.line1}, ${effectiveOrder.address.area}, ${effectiveOrder.address.city} ${effectiveOrder.address.postalCode || ''}` : 'Address unavailable'}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Attached Prescription Slip (if present) */}
        {effectiveOrder.files && effectiveOrder.files.length > 0 && (
          <div className="themed-card" style={{ padding: 18, marginBottom: 20 }}>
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

        {/* CASE A: Pharmacist Estimate / Admin Final Quotation is Ready or Approved */}
        {adminQuoteReady && (isAwaitingCustomerQuotationReview(effectiveOrder) || needsCustomerPayment(effectiveOrder)) && (currentEstimate || medicineEstimateItems.length > 0) ? (
          <>
            {/* Pharmacist Dispensing Notes */}
            {currentEstimate?.note && (
              <div className="medigo-banner medigo-banner--advice medigo-banner--compact" style={{ padding: 16, marginBottom: 20, fontSize: 13, lineHeight: 1.5 }}>
                <MessageCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong className="medigo-banner-title" style={{ fontSize: 13 }}>Pharmacist Advice &amp; Stock Availability Note:</strong>
                  <p style={{ margin: '4px 0 0' }}>{currentEstimate.note}</p>
                </div>
              </div>
            )}

            {/* Itemized Medicine Breakdown Table */}
            <div className="themed-card" style={{ padding: 20, marginBottom: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Itemized Quotation from {pharmacy.name}</h3>
                <span style={{ fontSize: 12, color: 'var(--color-primary)', fontWeight: 600 }}>Approved by MediGo Admin</span>
              </div>

              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr className="medigo-table-head-row">
                    <th style={{ padding: '10px 12px' }}>Medicine / Item</th>
                    <th style={{ padding: '10px 12px', textAlign: 'center' }}>Supply Status</th>
                    <th style={{ padding: '10px 12px', textAlign: 'center' }}>Confirmed Qty</th>
                    <th style={{ padding: '10px 12px', textAlign: 'right' }}>Unit Price</th>
                    <th style={{ padding: '10px 12px', textAlign: 'right' }}>Line Total</th>
                  </tr>
                </thead>
                <tbody>
                  {medicineEstimateItems.map((item, idx) => {
                    const isAlternative = (item as any).isAlternative || (item as any).supplyStatus === 'Alternative Proposed';
                    const isUnavailable = (item as any).supplyStatus === 'Unavailable';

                    return (
                      <tr
                        key={(item as any).id || idx}
                        className={`medigo-table-row ${isUnavailable ? 'medigo-table-row--danger' : isAlternative ? 'medigo-table-row--warning' : ''}`}
                      >
                        <td style={{ padding: '12px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <strong>{item.description}</strong>
                            {isAlternative && (
                              <span className="status-badge status-pill-amber" style={{ fontSize: 10, padding: '1px 6px', borderRadius: 4, fontWeight: 600 }}>
                                Proposed Substitute
                              </span>
                            )}
                            {isUnavailable && (
                              <span className="status-badge status-pill-danger" style={{ fontSize: 10, padding: '1px 6px', borderRadius: 4, fontWeight: 600 }}>
                                Out of Stock
                              </span>
                            )}
                          </div>
                          {(item as any).genericDetail && (
                            <div style={{ fontSize: 11.5, color: 'var(--color-text-secondary)', marginTop: 2 }}>{(item as any).genericDetail}</div>
                          )}
                        </td>
                        <td style={{ padding: '12px', textAlign: 'center' }}>
                          <span
                            className={isUnavailable ? 'supply-status--danger' : isAlternative ? 'supply-status--warning' : 'supply-status--ok'}
                            style={{ fontSize: 11, fontWeight: 700 }}
                          >
                            {(item as any).supplyStatus || 'Confirmed In Stock'}
                          </span>
                        </td>
                        <td style={{ padding: '12px', textAlign: 'center', fontWeight: 600 }}>{item.quantity}</td>
                        <td style={{ padding: '12px', textAlign: 'right' }}>₹{Number(item.unitPrice).toFixed(2)}</td>
                        <td style={{ padding: '12px', textAlign: 'right', fontWeight: 700 }}>₹{(Number((item as any).lineTotal) || (Number(item.unitPrice) * item.quantity)).toFixed(2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Price Breakdown Card including Platform Margin and Delivery Charges */}
            <div className="themed-card" style={{ padding: 20, marginBottom: 24 }}>
              <h3 style={{ margin: '0 0 14px', fontSize: 15, fontWeight: 700 }}>Final Quotation Summary</h3>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, marginBottom: 8 }}>
                <span>Dispensing Pharmacy:</span>
                <span style={{ fontWeight: 600 }}>{pharmacy.name}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, marginBottom: 8 }}>
                <span>Medicines Subtotal:</span>
                <span style={{ fontWeight: 600 }}>₹{medicineSubtotal.toFixed(2)}</span>
              </div>
              {platformMarginNumber > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, marginBottom: 8 }}>
                  <span>MediGo additional amount:</span>
                  <span style={{ fontWeight: 600 }}>₹{platformMarginNumber.toFixed(2)}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, marginBottom: 8 }}>
                <span>Delivery Charge:</span>
                <span style={{ color: deliveryFeeNumber > 0 ? 'var(--color-text-primary)' : 'var(--color-primary)', fontWeight: 600 }}>
                  {deliveryFeeNumber > 0 ? `₹${deliveryFeeNumber.toFixed(2)}` : 'FREE'}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, marginBottom: 12 }}>
                <span>Secure Packaging &amp; Pharmacist Review:</span>
                <span style={{ color: 'var(--color-text-muted)' }}>Included</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 18, fontWeight: 700, borderTop: '2px solid var(--color-border)', paddingTop: 12 }}>
                <span>Final Payable Amount:</span>
                <span style={{ color: 'var(--color-primary)' }}>₹{Number(totalAmount).toFixed(2)}</span>
              </div>
            </div>

            {/* Primary Action Buttons: Reject Quotation vs Accept & Pay / Proceed to Payment */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
              <button
                type="button"
                className="btn-outline"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                onClick={() => onAskSupport(effectiveOrder)}
              >
                <MessageCircle size={15} />
                <span>Ask Support for Clarification</span>
              </button>

              <div style={{ display: 'flex', gap: 12 }}>
                {needsCustomerPayment(effectiveOrder) ? (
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
                    onClick={() => (onProceedToPayment ? onProceedToPayment(effectiveOrder) : onReviewEstimate(effectiveOrder))}
                  >
                    <span>{displayStatus === 'Payment Failed' ? `Retry Payment (₹${Number(totalAmount).toFixed(2)})` : `Proceed to Payment (₹${Number(totalAmount).toFixed(2)})`}</span>
                    <ArrowRight size={16} />
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      className="btn-danger-outline"
                      style={{
                        padding: '11px 22px',
                        borderRadius: 10,
                        fontSize: 13.5,
                      }}
                      disabled={busy}
                      onClick={() => onDecideEstimate(effectiveOrder.id, currentEstimate?.id || 'approved-quote', 'CANCELLED')}
                    >
                      Reject Quotation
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
                      onClick={() => onDecideEstimate(effectiveOrder.id, currentEstimate?.id || 'approved-quote', 'APPROVED')}
                    >
                      <span>Accept &amp; Pay (₹{Number(totalAmount).toFixed(2)})</span>
                      <ArrowRight size={16} />
                    </button>
                  </>
                )}
              </div>
            </div>
          </>
        ) : (
          /* CASE B: Request is Pending Review, Accepted, or Closed (No Binding Estimate yet) */
          <>
            {/* Requested Medicines Section */}
            <div className="themed-card" style={{ padding: 20, marginBottom: 20 }}>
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
                    <tr key={idx} style={{ borderBottom: '1px solid var(--color-border-subtle)' }}>
                      <td style={{ padding: '12px 0', fontWeight: 600 }}>{it.description}</td>
                      <td style={{ padding: '12px 0', textAlign: 'center' }}>× {it.quantity}</td>
                      <td style={{ padding: '12px 0', textAlign: 'right', color: 'var(--color-text-muted)', fontSize: 12 }}>
                        {isOrderTrackable(effectiveOrder)
                          ? 'Confirmed'
                          : displayStatus === 'Accepted by Pharmacy' || displayStatus === 'Pharmacy Reviewing'
                          ? 'Under review…'
                          : 'Awaiting review'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Workflow Explanatory Notice */}
            <div className="medigo-banner medigo-banner--success" style={{ borderRadius: 12, padding: 16, marginBottom: 20, gap: 12 }}>
              <ShieldCheck size={24} style={{ flexShrink: 0 }} />
              <div style={{ fontSize: 12.5, lineHeight: 1.5 }}>
                <strong>Admin-Controlled Delivery Workflow:</strong> Prescriptions are submitted directly to MediGo Admin and assigned to a qualified partner pharmacy. Once finalized by Admin, you can review the quotation and choose whether to proceed to payment and unlock live tracking.
              </div>
            </div>

            {/* Action Buttons for Pending / Active Requests */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <button
                type="button"
                className="btn-outline"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                onClick={() => { if (onBack) onBack(); else onNavigate('requests'); }}
              >
                <span>← Back to My Requests</span>
              </button>

              <div style={{ display: 'flex', gap: 10 }}>
                {!isPaymentConfirmed(effectiveOrder) && !['CANCELLED', 'CUSTOMER_REJECTED', 'ADMIN_REJECTED', 'PHARMACY_UNAVAILABLE', 'UNAVAILABLE', 'FAILED_DELIVERY', 'DELIVERED'].includes(effectiveOrder.status) && (
                  <button
                    type="button"
                    className="btn-danger-outline"
                    style={{
                      padding: '9px 18px',
                      borderRadius: 8,
                      fontSize: 13,
                    }}
                    onClick={() => onCancelRequest(effectiveOrder.id)}
                  >
                    Cancel Request
                  </button>
                )}

                {needsCustomerPayment(effectiveOrder) && (
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ width: 'auto', padding: '10px 24px', fontSize: 14 }}
                    onClick={() => (onProceedToPayment ? onProceedToPayment(effectiveOrder) : onReviewEstimate(effectiveOrder))}
                  >
                    <span>{displayStatus === 'Payment Failed' ? 'Retry Payment' : 'Proceed to Payment'}</span>
                    <ArrowRight size={14} />
                  </button>
                )}

                {isOrderTrackable(effectiveOrder) && (
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ width: 'auto', padding: '10px 22px', fontSize: 13.5, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    onClick={() => onTrackOrder(effectiveOrder)}
                  >
                    <img src={deliveryTruckExact} alt="Track" style={{ width: 18, height: 12, objectFit: "contain" }} />
                    <span>Track Live Delivery &amp; Follow-ups</span>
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
      (activeEstimateOrder && needsCustomerPayment(activeEstimateOrder) ? activeEstimateOrder : null) ||
      orders.find((o) => needsCustomerPayment(o)) ||
      null;

    if (!effectiveOrder) {
      return (
        <div style={{ width: '100%', margin: 0 }}>
          <div className="empty-state-card" style={{ padding: '56px 20px' }}>
            <h2 className="empty-state-title" style={{ margin: '0 0 8px', fontSize: 18 }}>No Order Ready for Payment</h2>
            <p className="empty-state-desc" style={{ margin: '0 auto 20px', maxWidth: 420 }}>
              Payment becomes available only after MediGo Admin sends your final quotation and you accept it.
            </p>
            <button type="button" className="btn-primary" style={{ width: 'auto' }} onClick={() => onNavigate('requests')}>
              Back to My Requests
            </button>
          </div>
        </div>
      );
    }

    const checkoutDeliveryFee = Number(
      effectiveOrder.deliveryCharge ?? (effectiveOrder.estimates?.[0] as any)?.deliveryCharge ?? 0
    );
    const checkoutTotal =
      effectiveOrder.finalTotal ? String(Number(effectiveOrder.finalTotal).toFixed(2)) :
      effectiveOrder.customerPayable ? String(Number(effectiveOrder.customerPayable).toFixed(2)) :
      effectiveOrder.estimates?.[0]?.customerTotal ? String(Number(effectiveOrder.estimates[0].customerTotal).toFixed(2)) :
      effectiveOrder.estimates?.[0]?.total ? String(Number(effectiveOrder.estimates[0].total).toFixed(2)) :
      '0.00';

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
              <div className="themed-card" style={{ padding: 20, marginBottom: 18 }}>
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
                  <span>
                    {selectedAddress
                      ? `${selectedAddress.line1}, ${selectedAddress.area}, ${selectedAddress.city} ${selectedAddress.postalCode || ''}`
                      : 'No delivery address selected'}
                  </span>
                  {selectedAddress?.receiverPhone && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <Phone size={12} /> {selectedAddress.receiverPhone}
                    </span>
                  )}
                </div>
              </div>

              {/* Payment Method Selection */}
              <div className="themed-card" style={{ padding: 20, marginBottom: 18 }}>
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
              <div className="themed-card" style={{ padding: 20 }}>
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
              <div className="themed-card" style={{ padding: 20, boxShadow: '0 2px 8px rgba(0,0,0,0.03)' }}>
                <h3 style={{ margin: '0 0 14px', fontSize: 15, fontWeight: 600 }}>Approved Medicine Order Summary</h3>
                <div style={{ fontSize: 13, background: 'var(--color-surface)', padding: 14, borderRadius: 10, marginBottom: 18 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}>
                    <span>Approved Pharmacy Items</span>
                    <strong>₹{checkoutTotal}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderTop: '1px solid var(--color-border)', marginTop: 6, paddingTop: 6 }}>
                    <span>Delivery Fee</span>
                    <strong style={{ color: 'var(--color-primary)' }}>
                      {checkoutDeliveryFee > 0 ? `₹${checkoutDeliveryFee.toFixed(2)}` : '₹0.00'}
                    </strong>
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
                  onClick={() => { if (onBack) onBack(); else onNavigate('requests'); }}
                  style={{ width: '100%', marginTop: 10, padding: '10px', fontSize: 13 }}
                >
                  Cancel
                </button>

                <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px dashed var(--color-border)', display: 'flex', flexDirection: 'column', gap: 8, fontSize: 11.5, color: 'var(--color-text-muted)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <ShieldCheck size={14} color="var(--color-primary)" />
                    <span>State Licensed Pharmacy Dispensing</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Package size={14} color="var(--color-primary)" />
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
        <button type="button" className="btn-primary" style={{ width: 'auto' }} onClick={() => onNavigate('upload-rx')}>
          + New Medicine Request
        </button>
      </div>

      {/* Filter Tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20, overflowX: 'auto', paddingBottom: 4 }}>
        {[
          { key: 'ALL', label: 'All Requests' },
          { key: 'PENDING', label: 'Pending Review' },
          { key: 'ESTIMATED', label: `Quotation Ready (${quotationReadyCount})` },
          { key: 'AWAITING_PAYMENT', label: awaitingPaymentCount > 0 ? `Awaiting Payment (${awaitingPaymentCount})` : 'Awaiting Payment' },
          { key: 'PREPARING', label: 'Preparing / Active' },
          { key: 'DELIVERED', label: 'Delivery Completed' },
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
        <div className="empty-state-card">
          <div className="empty-state-icon">
            <Clock size={28} />
          </div>
          <h3 className="empty-state-title">
            {orders.length === 0 ? 'No Medicine Requests Yet' : 'No Requests in this Category'}
          </h3>
          <p className="empty-state-desc">
            {orders.length === 0
              ? 'When you submit a prescription or choose medicines from a neighborhood pharmacy, your quote requests and pharmacist estimates will appear here.'
              : 'Try selecting a different filter tab above or start a new medicine request.'}
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
            <button type="button" className="btn-primary" style={{ width: 'auto' }} onClick={() => onNavigate('upload-rx')}>
              Upload Prescription
            </button>
            <button type="button" className="btn-outline" style={{ width: 'auto' }} onClick={() => onNavigate('pharmacies')}>
              Partner Shops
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
              reqOrd.statusHistory?.[0]?.note,
              (reqOrd as any).prescriptionVerificationStatus
            );
            const isEstimateReady = isAwaitingCustomerQuotationReview(reqOrd);
            const isAwaitingPayment = needsCustomerPayment(reqOrd);
            const canTrack = isOrderTrackable(reqOrd);
            const canCancel =
              !isPaymentConfirmed(reqOrd) &&
              !['CANCELLED', 'CUSTOMER_REJECTED', 'ADMIN_REJECTED', 'PHARMACY_UNAVAILABLE', 'UNAVAILABLE', 'FAILED_DELIVERY', 'DELIVERED'].includes(reqOrd.status);

            return (
              <div
                key={reqOrd.id}
                className={`request-list-card ${isEstimateReady ? 'estimate-ready' : ''}`}
                style={{
                  backgroundColor: 'var(--color-card)',
                  border: isEstimateReady ? '2px solid #f59e0b' : '1px solid var(--color-border)',
                  borderRadius: 14,
                  padding: 20,
                  boxShadow: isEstimateReady ? '0 4px 14px rgba(245, 158, 11, 0.12)' : 'var(--shadow-sm)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 12 }}>
                  <div>
                    <div className="request-card-header-identity" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 4 }}>
                      <strong style={{ fontSize: 17, color: 'var(--color-primary)', whiteSpace: 'nowrap' }}>{reqOrd.publicId}</strong>
                      <span className={`status-badge status-${reqOrd.status} ${getStatusPillClass(cardDisplayStatus)}`}>
                        {cardDisplayStatus}
                      </span>
                      {reqOrd.files && reqOrd.files.length > 0 && (
                        <span
                          className="status-badge status-pill-success"
                          style={{ fontSize: 11, padding: '2px 8px', borderRadius: 6, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                        >
                          <FileText size={12} /> Rx Attached
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--color-text-secondary)' }}>
                      Fulfilling Pharmacy: <strong>{reqOrd.pharmacyAssignments?.[0]?.pharmacy?.name || 'Local Partner Pharmacy'}</strong> · Submitted: {new Date(reqOrd.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                    </div>
                  </div>

                  {hasAdminFinalQuotation(reqOrd) && (reqOrd.finalTotal || reqOrd.customerPayable || reqOrd.estimates?.[0]) && (
                    <div style={{ textAlign: 'right' }}>
                      <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Estimated Payable</span>
                      <div style={{ fontSize: 20, fontWeight: 600, color: 'var(--color-primary)' }}>
                        ₹{Number(reqOrd.finalTotal || reqOrd.customerPayable || reqOrd.estimates?.[0]?.customerTotal || reqOrd.estimates?.[0]?.total || 0).toFixed(2)}
                      </div>
                    </div>
                  )}
                </div>

                {/* Clarification Callout if needed */}
                {reqOrd.clarificationRequired && (
                  <div className="medigo-banner medigo-banner--danger medigo-banner--compact" style={{ borderRadius: 8, padding: 10, marginBottom: 12, gap: 6 }}>
                    <AlertTriangle size={15} />
                    <span><strong>Pharmacist Notice:</strong> {reqOrd.clarificationReason}</span>
                  </div>
                )}

                {/* Items Preview */}
                <div className="request-items-preview" style={{ background: 'var(--color-surface)', borderRadius: 8, padding: '10px 14px', marginBottom: 14, fontSize: 13 }}>
                  {reqOrd.items?.map((it, idx) => (
                    <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}>
                      <span>{it.description}</span>
                      <strong>Qty: {it.quantity}</strong>
                    </div>
                  ))}
                </div>

                {/* Action Buttons */}
                <div className="request-card-actions" style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
                  {isEstimateReady ? (
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ padding: '8px 20px', width: 'auto', backgroundColor: '#d97706', borderColor: '#d97706', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                      onClick={() => onReviewEstimate(reqOrd)}
                    >
                      <span>Review Quotation &amp; Decide</span>
                      <ArrowRight size={14} />
                    </button>
                  ) : isAwaitingPayment ? (
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ padding: '8px 20px', width: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                      onClick={() => (onProceedToPayment ? onProceedToPayment(reqOrd) : onReviewEstimate(reqOrd))}
                    >
                      <span>{cardDisplayStatus === 'Payment Failed' ? 'Retry Payment' : 'Proceed to Payment'}</span>
                      <ArrowRight size={14} />
                    </button>
                  ) : canTrack ? (
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ padding: '8px 18px', width: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                      onClick={() => onTrackOrder(reqOrd)}
                    >
                      <img src={deliveryTruckExact} alt="Track" style={{ width: 16, height: 10, objectFit: "contain" }} />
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

                  {canCancel && (
                    <button
                      type="button"
                      className="btn-danger-outline"
                      style={{ padding: '8px 14px', borderRadius: 8, fontSize: 12.5 }}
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
