import { PrescriptionRoute, routeStatus } from '../../../shared-assets/PrescriptionRoute';
import React, { useState, useMemo, useEffect } from 'react';
import type { Order, NavItem, TrackingRoute } from '../types';
import { formatRequiredStatus, isOrderTrackable, isPaymentConfirmed, isAwaitingCustomerQuotationReview, needsCustomerPayment } from '../types';
import { CustomerTrackingMap } from '../components/CustomerTrackingMap';
import {
  Truck,
  Check,
  Phone,
  Receipt,
  RotateCcw,
  Package,
  ShieldCheck,
  ChevronDown,
  ChevronRight,
  Heart,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  Building2,
  House,
  X,
  DoorOpen,
  BellOff,
  Shield,
  PawPrint,
} from '../components/Icons';
import AnimatedContent from '../components/AnimatedContent';

export interface OrdersProps {
  orders: Order[];
  activeNav: NavItem;
  activeTrackingOrder: Order | null;
  selectedOrderId?: string;
  onNavigate: (nav: NavItem, param?: string) => void;
  onTrackOrder: (order: Order) => void;
  onViewReceipt: (order: Order) => void;
  onReviewEstimate: (order: Order) => void;
  onDecideEstimate: (orderId: string, estimateId: string, decision: 'APPROVED' | 'CANCELLED') => void;
  onProceedToPayment: (order: Order) => void;
  onCancelRequest: (orderId: string) => void;
  busy: boolean;
  onReorder: (order: Order) => void;
  onRequestDeliveryCode: (orderId: string) => Promise<{ code: string; expiresAt: string }>;
  onRequestTrackingRoute: (orderId: string) => Promise<TrackingRoute>;
  onBack?: () => void;
}

export const Orders: React.FC<OrdersProps> = ({
  orders,
  activeNav,
  activeTrackingOrder,
  selectedOrderId,
  onNavigate,
  onTrackOrder,
  onViewReceipt,
  onReviewEstimate,
  onDecideEstimate,
  onProceedToPayment,
  onCancelRequest,
  busy,
  onReorder,
  onRequestDeliveryCode,
  onRequestTrackingRoute,
  onBack,
}) => {
  const [orderHistoryFilter, setOrderHistoryFilter] = useState<'ALL' | 'PENDING' | 'QUOTES' | 'UNPAID' | 'ACTIVE' | 'DELIVERED' | 'CANCELLED'>('ALL');
  const [deliveryCode, setDeliveryCode] = useState('');
  const [deliveryCodeExpiry, setDeliveryCodeExpiry] = useState<string>('');
  const [deliveryCodeError, setDeliveryCodeError] = useState('');

  const matchedOrder = selectedOrderId
    ? orders.find((o) => o.publicId === selectedOrderId || o.id === selectedOrderId) || null
    : null;

  const effectiveTrackingOrder = selectedOrderId
    ? (matchedOrder && (isOrderTrackable(matchedOrder) || matchedOrder.status === 'DELIVERED') ? matchedOrder : null)
    : (activeTrackingOrder && (isOrderTrackable(activeTrackingOrder) || activeTrackingOrder.status === 'DELIVERED') ? activeTrackingOrder : null) ||
      orders.find((o) => isOrderTrackable(o)) ||
      null;

  async function requestDeliveryCode() {
    if (!effectiveTrackingOrder) return;
    setDeliveryCodeError('');
    try {
      const result = await onRequestDeliveryCode(effectiveTrackingOrder.id);
      setDeliveryCode(result.code);
      setDeliveryCodeExpiry(result.expiresAt);
    } catch (error) {
      setDeliveryCode('');
      setDeliveryCodeExpiry('');
      if (error instanceof Error) {
        setDeliveryCodeError(error.message);
      } else {
        setDeliveryCodeError('Unable to retrieve delivery verification code right now.');
      }
    }
  }

  useEffect(() => {
    setDeliveryCode('');
    setDeliveryCodeExpiry('');
    setDeliveryCodeError('');
    if (
      effectiveTrackingOrder &&
      ['IN_DELIVERY', 'OUT_FOR_DELIVERY', 'PICKED_UP'].includes(effectiveTrackingOrder.status)
    ) {
      void requestDeliveryCode();
    }
  }, [effectiveTrackingOrder?.id, effectiveTrackingOrder?.status]);

  // Swiggy / Blinkit Live Tracking Interactive States
  const [selectedTip, setSelectedTip] = useState<number | null>(null);
  const [activeInstructions, setActiveInstructions] = useState<string[]>(['doorstep']);
  const [timelineExpanded, setTimelineExpanded] = useState<boolean>(true);
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null);

  const deliveryOtp = useMemo(() => {
    return deliveryCode || '••••••';
  }, [deliveryCode]);

  const uniqueOrders = useMemo(() => {
    const seenIds = new Set<string>();
    const seenPublicIds = new Set<string>();
    return orders.filter((order) => {
      if (seenIds.has(order.id) || (order.publicId && seenPublicIds.has(order.publicId))) return false;
      seenIds.add(order.id);
      if (order.publicId) seenPublicIds.add(order.publicId);
      return true;
    });
  }, [orders]);

  const getOrderGroup = (order: Order): Exclude<typeof orderHistoryFilter, 'ALL'> => {
    if (order.status === 'DELIVERED') return 'DELIVERED';
    const displayStatus = formatRequiredStatus(
      order.status,
      order.paymentStatus,
      order.decisions?.[0]?.decision,
      order.statusHistory?.[0]?.note,
      order.prescriptionVerificationStatus
    );
    if (['CANCELLED', 'CUSTOMER_REJECTED', 'ADMIN_REJECTED', 'UNAVAILABLE', 'PHARMACY_UNAVAILABLE', 'FAILED_DELIVERY', 'REFUNDED', 'REFUND_PENDING'].includes(order.status) ||
        ['Cancelled', 'Rejected', 'Rejected by Pharmacy', 'Estimate Rejected', 'Expired', 'Delivery Failed'].includes(displayStatus)) return 'CANCELLED';
    if (isAwaitingCustomerQuotationReview(order)) return 'QUOTES';
    if (needsCustomerPayment(order)) return 'UNPAID';
    if (isPaymentConfirmed(order)) return 'ACTIVE';
    return 'PENDING';
  };

  const quotationReadyCount = uniqueOrders.filter((order) => getOrderGroup(order) === 'QUOTES').length;
  const filteredOrders = uniqueOrders.filter((order) => orderHistoryFilter === 'ALL' || getOrderGroup(order) === orderHistoryFilter);

  if (activeNav === 'order-tracking' && !effectiveTrackingOrder) {
    if (busy && orders.length === 0) {
      return (
        <div style={{ width: '100%', margin: 0 }}>
          <div className="empty-state-card" style={{ padding: '56px 24px' }}>
            <div className="empty-state-icon">
              <ShieldCheck size={30} />
            </div>
            <h2 className="empty-state-title" style={{ margin: '0 0 8px', fontSize: 20 }}>
              Loading Order Tracking…
            </h2>
            <p className="empty-state-desc" style={{ margin: '0 auto 22px', maxWidth: 480 }}>
              Fetching your latest order and delivery tracking details.
            </p>
          </div>
        </div>
      );
    }
    return (
      <div style={{ width: '100%', margin: 0 }}>
        <div className="empty-state-card" style={{ padding: '56px 24px' }}>
          <div className="empty-state-icon">
            <ShieldCheck size={30} />
          </div>
          <h2 className="empty-state-title" style={{ margin: '0 0 8px', fontSize: 20 }}>
            {selectedOrderId && !matchedOrder ? 'Order Tracking Unavailable' : 'Order Tracking Unlocks After Payment'}
          </h2>
          <p className="empty-state-desc" style={{ margin: '0 auto 22px', maxWidth: 480 }}>
            {matchedOrder
              ? `Order tracking for ${matchedOrder.publicId} is not active yet. Tracking becomes available only after the pharmacy sends your final quotation, you accept it, and payment is successfully confirmed.`
              : selectedOrderId
                ? 'This tracking link is invalid, expired, or the order is unavailable to your account.'
                : 'Live order tracking becomes active only after the pharmacy sends your final quotation, you accept it, and payment is successfully confirmed.'}
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
            {matchedOrder ? (
              <button
                type="button"
                className="btn-primary"
                style={{ width: 'auto' }}
                onClick={() => onNavigate('request-detail', matchedOrder.publicId)}
              >
                View Request Details
              </button>
            ) : null}
            <button type="button" className="btn-outline" style={{ width: 'auto' }} onClick={() => onNavigate('orders')}>
              My Orders
            </button>
          </div>
        </div>
      </div>
    );
  }

  // VIEW: LIVE DELIVERY TRACKING (SWIGGY / BLINKIT STYLE)
  if (activeNav === 'order-tracking' && effectiveTrackingOrder) {
    const partner = effectiveTrackingOrder.deliveryAssignments?.[0]?.partner || { name: '', phone: '', vehicle: '' };
    const hasPartner = Boolean(partner.name && partner.name.trim());
    const partnerDisplayName = hasPartner ? partner.name.trim() : 'your delivery partner';
    const pharmacyName = effectiveTrackingOrder.pharmacyAssignments?.[0]?.pharmacy?.name || 'Partner Pharmacy';
    const customerAddress = effectiveTrackingOrder.address
      ? `${effectiveTrackingOrder.address.line1}, ${effectiveTrackingOrder.address.area}, ${effectiveTrackingOrder.address.city} - ${effectiveTrackingOrder.address.postalCode || ''}`
      : 'Address unavailable';
    const customerName = effectiveTrackingOrder.address?.receiverName || effectiveTrackingOrder.customer?.name || 'Customer';

    // 4 high-level phases matching Swiggy/Blinkit
    const getPhaseWeights = (status: string) => {
      if (status === 'DELIVERED') return 4;
      if (['IN_DELIVERY', 'OUT_FOR_DELIVERY', 'PICKED_UP'].includes(status)) return 3;
      if (['PREPARING', 'READY', 'READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'DELIVERY_ACCEPTED', 'ASSIGNED'].includes(status)) return 2;
      return 1;
    };
    const currentPhase = getPhaseWeights(effectiveTrackingOrder.status);

    return (
      <div className="swiggy-tracking-wrap">
        {/* FEEDBACK TOAST NOTICE */}
        {feedbackNotice && (
          <div
            style={{
              backgroundColor: '#3FC026',
              color: '#FFFFFF',
              borderRadius: 12,
              padding: '10px 16px',
              fontSize: 13,
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              boxShadow: '0 4px 12px rgba(63, 192, 38, 0.25)',
              animation: 'toastSlideIn 0.25s ease',
            }}
          >
            <span>{feedbackNotice}</span>
            <button
              type="button"
              onClick={() => setFeedbackNotice(null)}
              style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer', fontSize: 16 }}
            >
              <X size={18} />
            </button>
          </div>
        )}



        {/* =========================================================================
            1. HERO LIVE TRACKING & ETA BANNER (SWIGGY / BLINKIT SIGNATURE)
            ========================================================================= */}
        <div className="swiggy-hero-banner">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <div className="swiggy-live-tag">
                <span className="swiggy-radar-dot swiggy-radar-dot--idle" />
                <span>Order status and GPS refresh when updates arrive</span>
              </div>
              <h1 className="swiggy-eta-heading">
                {!hasPartner && effectiveTrackingOrder.status !== 'DELIVERED' ? (
                  <span>Finding a Delivery Partner</span>
                ) : effectiveTrackingOrder.status === 'DELIVERED' ? (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><CheckCircle2 size={20} /> Delivery Completed</span>
                ) : (
                  <span>{['IN_DELIVERY', 'OUT_FOR_DELIVERY', 'PICKED_UP'].includes(effectiveTrackingOrder.status) ? 'Order is on the way' : 'Order is being prepared'}</span>
                )}
              </h1>
              <p className="swiggy-hero-sub">
                {!hasPartner && effectiveTrackingOrder.status !== 'DELIVERED'
                  ? 'Your order is being prepared while we find a delivery partner.'
                  : effectiveTrackingOrder.status === 'DELIVERED'
                  ? 'Your medicine package was safely delivered to your doorstep. Delivery completed.'
                  : `We’ll show ${partnerDisplayName}’s latest GPS location and road-route ETA when updates are available.`}
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span className={`status-badge status-${effectiveTrackingOrder.status}`} style={{ fontSize: 12, padding: '5px 12px' }}>
                {formatRequiredStatus(
                  effectiveTrackingOrder.status,
                  effectiveTrackingOrder.paymentStatus,
                  effectiveTrackingOrder.decisions?.[0]?.decision,
                  effectiveTrackingOrder.statusHistory?.[0]?.note,
                  (effectiveTrackingOrder as any).prescriptionVerificationStatus
                )}
              </span>
              <div className="swiggy-order-id-box">
                <div className="swiggy-order-id-label">Order ID</div>
                <div className="swiggy-order-id-value">{effectiveTrackingOrder.publicId}</div>
              </div>
            </div>
          </div>

          {/* Blinkit / Swiggy 4-Step Progress Bar */}
          <div className="swiggy-phases-bar">
            <div className="swiggy-phases-line-bg" />
            <div
              className="swiggy-phases-line-fill"
              style={{
                width:
                  currentPhase === 4
                    ? 'calc(100% - 40px)'
                    : currentPhase === 3
                  ? '70%'
                    : currentPhase === 2
                    ? '35%'
                    : '10%',
              }}
            />

            {[
              { num: 1, label: 'Order Placed', done: currentPhase >= 1, active: currentPhase === 1 },
              { num: 2, label: 'Packed & Sealed', done: currentPhase >= 2, active: currentPhase === 2 },
              { num: 3, label: 'On The Way', done: currentPhase >= 3, active: currentPhase === 3 },
              { num: 4, label: 'Delivery Completed', done: currentPhase >= 4, active: currentPhase === 4 },
            ].map((node) => (
              <div key={node.num} className={`swiggy-phase-node ${node.active ? 'active' : ''}`}>
                <div className={`swiggy-phase-circle ${node.done ? 'done' : ''} ${node.active ? 'active' : ''}`}>
                  {node.done && !node.active ? <Check size={14} color="#ffffff" /> : node.num}
                </div>
                <span className="swiggy-phase-label">{node.label}</span>
              </div>
            ))}
          </div>
        </div>

        <CustomerTrackingMap
          order={effectiveTrackingOrder}
          apiKey={import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ''}
          onRequestRoute={onRequestTrackingRoute}
        />
        {/* =========================================================================
            3. DELIVERY PARTNER PROFILE & QUICK ACTIONS (SWIGGY / BLINKIT SIGNATURE)
            ========================================================================= */}
        <div className="swiggy-partner-card">
          <div className="swiggy-partner-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div className="swiggy-rider-avatar">
                <Truck size={26} color="currentColor" />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <strong style={{ fontSize: 16, color: 'var(--color-text-primary)' }}>
                    {hasPartner ? partner.name.trim() : 'Assigning Delivery Partner'}
                  </strong>
                  <span className="swiggy-rating-chip">
                    {hasPartner ? 'Assigned to your order' : 'Express dispatch'}
                  </span>
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--color-text-secondary)', marginTop: 2 }}>
                  Vehicle: <strong>{partner.vehicle || 'Not provided'}</strong>
                </div>
                <div style={{ fontSize: 12, color: '#3FC026', fontWeight: 700, marginTop: 3 }}>
                  {['IN_DELIVERY', 'OUT_FOR_DELIVERY', 'PICKED_UP'].includes(effectiveTrackingOrder.status)
                    ? 'Status: On the way to your delivery address'
                    : `Status: ${effectiveTrackingOrder.status.replaceAll('_', ' ').toLowerCase()}`}
                </div>
              </div>
            </div>

            {/* Call Rider Button (Preserving link) */}
            <a href={partner.phone ? `tel:${partner.phone}` : 'tel:+914440008000'} className="swiggy-call-btn">
              <Phone size={15} />
              <span>{partner.phone ? `Call Rider (${partner.phone})` : 'Call Support (+91 44 4000 8000)'}</span>
            </a>
          </div>

          {/* Quick Delivery Instructions (Iconic Blinkit/Swiggy Feature) */}
          <div className="swiggy-instructions-row">
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text-primary)' }}>
              Quick Delivery Instructions for {partnerDisplayName}:
            </div>
            <div className="swiggy-instruction-chips">
              {[
                { id: 'doorstep', label: 'Leave at doorstep', Icon: DoorOpen },
                { id: 'no-bell', label: 'Do not ring bell', Icon: BellOff },
                { id: 'guard', label: 'Leave with security / guard', Icon: Shield },
                { id: 'call-gate', label: 'Call upon arriving at gate', Icon: Phone },
                { id: 'pet', label: 'Pet at home, be cautious', Icon: PawPrint },
              ].map((item) => {
                const isSelected = activeInstructions.includes(item.id);
                const InstructionIcon = item.Icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`swiggy-instruction-chip ${isSelected ? 'active' : ''}`}
                    onClick={() => {
                      if (isSelected) {
                        setActiveInstructions(activeInstructions.filter((id) => id !== item.id));
                        setFeedbackNotice(`Instruction removed: "${item.label}".`);
                      } else {
                        setActiveInstructions([...activeInstructions, item.id]);
                        setFeedbackNotice(`"${item.label}" instruction saved for ${partnerDisplayName}!`);
                      }
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><InstructionIcon size={14} />{item.label}</span>
                    {isSelected && <Check size={12} />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tip Delivery Partner (Iconic Swiggy/Blinkit Feature) */}
          <div className="swiggy-tip-row">
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text-primary)' }}>
                Tip your delivery hero:
              </div>
              <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                100% of the tip goes directly to {partnerDisplayName}.
              </div>
            </div>
            <div className="swiggy-tip-chips">
              {[20, 30, 50, 100].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  className={`swiggy-tip-btn ${selectedTip === amt ? 'active' : ''}`}
                  onClick={() => {
                    if (selectedTip === amt) {
                      setSelectedTip(null);
                      setFeedbackNotice('Tip removed.');
                    } else {
                      setSelectedTip(amt);
                      setFeedbackNotice(`₹${amt} tip added for ${partnerDisplayName}! Thank you for your kindness.`);
                    }
                  }}
                >
                  ₹{amt}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* =========================================================================
            4. DELIVERY HANDOFF VERIFICATION CARD
            ========================================================================= */}
        {['IN_DELIVERY', 'OUT_FOR_DELIVERY', 'PICKED_UP', 'DELIVERY_ACCEPTED', 'WAITING_FOR_DELIVERY_PARTNER', 'READY_FOR_PICKUP', 'READY', 'PREPARING', 'PAYMENT_SUCCESSFUL', 'CONFIRMED'].includes(effectiveTrackingOrder.status) && (() => {
          const isOtpActive = ['IN_DELIVERY', 'OUT_FOR_DELIVERY', 'PICKED_UP'].includes(effectiveTrackingOrder.status);
          return (
            <section className="swiggy-handoff-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
                <div style={{ flex: '1 1 320px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>
                    <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: 'var(--color-text-primary)' }}>
                      Delivery Handoff Code
                    </h3>
                    <div className="swiggy-seal-badge">
                      Tamper-Evident Medical Seal
                    </div>
                  </div>
                  <p style={{ margin: 0, fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
                    {isOtpActive
                      ? 'Show this code to your delivery partner when your order arrives. It expires after 10 minutes.'
                      : 'Your 6-digit handoff PIN will be generated here once the delivery partner picks up your order.'}
                  </p>
                  {isOtpActive && deliveryCodeExpiry ? (
                    <small style={{ display: 'block', marginTop: 4, color: 'var(--color-text-muted)', fontSize: 12.5 }}>
                      Expires {new Date(deliveryCodeExpiry).toLocaleTimeString()}
                    </small>
                  ) : null}
                  {deliveryCodeError ? (
                    <p role="alert" style={{ margin: '6px 0 0', color: 'var(--color-danger)', fontSize: 13 }}>
                      {deliveryCodeError}
                    </p>
                  ) : null}
                </div>
                {isOtpActive ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
                    <strong className="swiggy-otp-code">
                      {deliveryOtp}
                    </strong>
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ width: 'auto', padding: '9px 18px', fontSize: 13.5 }}
                      onClick={() => void requestDeliveryCode()}
                    >
                      Refresh Delivery Code
                    </button>
                  </div>
                ) : (
                  <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--color-text-muted)' }}>
                    Available upon pickup
                  </span>
                )}
              </div>
            </section>
          );
        })()}

        {/* =========================================================================
            5. DETAILED 7-MILESTONE TIMELINE (PRESERVING ORIGINAL 7 STAGES FULLY)
            ========================================================================= */}
        <div className="swiggy-timeline-card">
          <div className="swiggy-timeline-head" onClick={() => setTimelineExpanded(!timelineExpanded)}>
            <div>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: 'var(--color-text-primary)' }}>
                Delivery Timeline Milestones (7/7 Stages)
              </h3>
              <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--color-text-secondary)' }}>
                Detailed pharmaceutical compliance and multi-point handoff audit trail.
              </p>
            </div>
            <button
              type="button"
              className="btn-outline"
              style={{ padding: '6px 12px', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}
            >
              <span>{timelineExpanded ? 'Collapse' : 'Expand'}</span>
              <ChevronDown size={14} style={{ transform: timelineExpanded ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
            </button>
          </div>

          {timelineExpanded && (
            <div style={{ paddingTop: 8 }}>
              {[
                { key: 'CONFIRMED', label: '1. Order Confirmed', desc: 'Final quotation accepted and payment confirmed.', matchStatuses: ['PAYMENT_SUCCESSFUL', 'CONFIRMED'] },
                { key: 'PREPARING', label: '2. Pharmacy Preparing Order', desc: 'Licensed pharmacist inspecting, packing & sealing package.', matchStatuses: ['PREPARING'] },
                { key: 'READY', label: '3. Ready for Pickup', desc: 'Package sealed with safety lock, awaiting delivery partner.', matchStatuses: ['READY', 'READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER'] },
                { key: 'ASSIGNED', label: '4. Delivery Partner Assigned', desc: 'A delivery partner accepted this order.', matchStatuses: ['DELIVERY_ACCEPTED', 'ASSIGNED'] },
                { key: 'PICKED_UP', label: '5. Package Picked Up', desc: 'Delivery partner has collected sealed medicines package.', matchStatuses: ['PICKED_UP'] },
                { key: 'IN_DELIVERY', label: '6. Out for Delivery', desc: 'Partner is currently en route to your delivery address.', matchStatuses: ['IN_DELIVERY', 'OUT_FOR_DELIVERY'] },
                { key: 'DELIVERED', label: '7. Delivery Completed', desc: 'Delivered safely to destination. Delivery completed.', matchStatuses: ['DELIVERED'] },
              ].map((step, idx) => {
                const stepWeights: Record<string, number> = {
                  CONFIRMED: 1,
                  PREPARING: 2,
                  READY: 3,
                  ASSIGNED: 4,
                  PICKED_UP: 5,
                  IN_DELIVERY: 6,
                  DELIVERED: 7,
                };
                const currentWeight =
                  effectiveTrackingOrder.status === 'DELIVERED'
                    ? 7
                    : ['IN_DELIVERY', 'OUT_FOR_DELIVERY'].includes(effectiveTrackingOrder.status)
                    ? 6
                    : ['DELIVERY_ACCEPTED', 'PICKED_UP'].includes(effectiveTrackingOrder.status)
                    ? 5
                    : ['READY', 'READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER'].includes(effectiveTrackingOrder.status)
                    ? (effectiveTrackingOrder.deliveryAssignments?.length ? 4 : 3)
                    : ['PREPARING', 'PAYMENT_SUCCESSFUL'].includes(effectiveTrackingOrder.status)
                    ? 2
                    : 1;
                const thisWeight = stepWeights[step.key] || 1;
                const isDone = currentWeight >= thisWeight;
                const isCurrent = currentWeight === thisWeight;
                const historyEntry = effectiveTrackingOrder.statusHistory?.find((h) =>
                  step.matchStatuses.includes((h.toStatus || '').toUpperCase().trim())
                );
                const timestampLabel = historyEntry?.createdAt
                  ? new Date(historyEntry.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
                  : isDone
                  ? 'Completed'
                  : '';

                return (
                  <div key={step.key} style={{ display: 'flex', gap: 16, position: 'relative', paddingBottom: idx < 6 ? 22 : 0 }}>
                    {idx < 6 && (
                      <div
                        style={{
                          position: 'absolute',
                          left: 14,
                          top: 28,
                          bottom: 0,
                          width: 2,
                          backgroundColor: isDone && currentWeight > thisWeight ? '#3FC026' : 'var(--color-border)',
                        }}
                      />
                    )}
                    <div
                      className={`swiggy-milestone-circle ${isDone ? 'done' : ''} ${isCurrent ? 'current' : ''}`}
                    >
                      {isDone ? <Check size={14} /> : idx + 1}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                        <strong
                          style={{
                            fontSize: 14,
                            color: isCurrent ? '#3FC026' : isDone ? 'var(--color-text-primary)' : 'var(--color-text-muted)',
                          }}
                        >
                          {step.label}
                        </strong>
                        {isDone && timestampLabel && (
                          <span style={{ fontSize: 11.5, color: 'var(--color-text-muted)', fontWeight: 500 }}>
                            {timestampLabel}
                          </span>
                        )}
                      </div>
                      <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--color-text-secondary)' }}>{step.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* =========================================================================
            6. ORDER PACKAGE DETAILS & DELIVERY DESTINATION
            ========================================================================= */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: 20 }}>
          {/* Destination Details */}
          <div style={{ backgroundColor: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 18, padding: 26, boxShadow: '0 2px 10px rgba(0,0,0,0.03)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
              <House size={20} color="#3FC026" />
              <strong style={{ fontSize: 15 }}>Delivering To:</strong>
            </div>
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--color-text-primary)' }}>{customerName}</div>
            <div style={{ fontSize: 13.5, color: 'var(--color-text-secondary)', marginTop: 4, lineHeight: 1.5 }}>
              {customerAddress}
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--color-text-muted)', marginTop: 8 }}>
              Contact: {effectiveTrackingOrder.address?.receiverPhone || effectiveTrackingOrder.customer?.phone || '—'}
            </div>
          </div>

          {/* Pharmacy & Package Items */}
          <div style={{ backgroundColor: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 18, padding: 26, boxShadow: '0 2px 10px rgba(0,0,0,0.03)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
              <Building2 size={20} color="var(--color-primary)" />
              <strong style={{ fontSize: 15 }}>Fulfilling Pharmacy:</strong>
            </div>
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--color-text-primary)' }}>{pharmacyName}</div>
            <div style={{ fontSize: 13.5, color: 'var(--color-text-secondary)', marginTop: 4 }}>
              Items in this bag: <strong>{effectiveTrackingOrder.items?.length ?? 0} {(effectiveTrackingOrder.items?.length ?? 0) === 1 ? 'medicine' : 'medicines'}</strong>
            </div>
            <div style={{ fontSize: 13, color: 'var(--color-primary)', fontWeight: 700, marginTop: 10 }}>
              {effectiveTrackingOrder.paymentMethod === 'COD' ? 'Payable on Delivery' : 'Paid Amount'}: ₹{Number(
                effectiveTrackingOrder.finalTotal ??
                effectiveTrackingOrder.customerPayable ??
                effectiveTrackingOrder.estimates?.[0]?.customerTotal ??
                effectiveTrackingOrder.estimates?.[0]?.total ??
                0
              ).toFixed(2)} · {effectiveTrackingOrder.paymentMethod === 'COD' ? 'Cash on Delivery' : effectiveTrackingOrder.paymentMethod || 'Online Payment'}
            </div>
          </div>
        </div>

        {/* =========================================================================
            7. ACTION BUTTONS (PRESERVING ALL FEATURES EXACTLY)
            ========================================================================= */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14, marginTop: 10 }}>
          <button
            type="button"
            className="btn-outline"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '12px 22px', fontSize: 14 }}
            onClick={() => { if (onBack) onBack(); else onNavigate('orders'); }}
          >
            <span>← Back to Orders</span>
          </button>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-outline"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '12px 22px', fontSize: 14 }}
              onClick={() => window.print()}
            >
              <Receipt size={16} />
              <span>Print Order Receipt</span>
            </button>
            <button
              type="button"
              className="btn-primary"
              style={{ width: 'auto', display: 'inline-flex', alignItems: 'center', gap: 8, padding: '12px 24px', fontSize: 14 }}
              onClick={() => onReorder(effectiveTrackingOrder)}
            >
              <RotateCcw size={16} />
              <span>Reorder These Medicines</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // DEFAULT VIEW: ALL MEDICINE REQUESTS AND ORDERS
  return (
    <div>
      <div className="page-header-row">
        <div>
          <h1 className="page-heading">My Orders</h1>
          <p className="page-subheading">
            Follow your medicine requests, quotations, payments, and deliveries in one place.
          </p>
        </div>
        <button type="button" className="btn-primary requests-new-btn" onClick={() => onNavigate('upload-rx')}>
          + New Request
        </button>
      </div>

      {/* Order Filter Tabs */}
      <div className="orders-filter-row">
        {[
          { key: 'ALL', label: 'All Orders' },
          { key: 'PENDING', label: 'Pending' },
          { key: 'QUOTES', label: `Quotes (${quotationReadyCount})` },
          { key: 'UNPAID', label: 'Unpaid' },
          { key: 'ACTIVE', label: 'Active' },
          { key: 'DELIVERED', label: 'Delivered' },
          { key: 'CANCELLED', label: 'Cancelled' },
        ].map((flt) => (
          <button
            key={flt.key}
            type="button"
            className={`category-tab-btn ${orderHistoryFilter === flt.key ? 'active' : ''}`}
            onClick={() => setOrderHistoryFilter(flt.key as typeof orderHistoryFilter)}
          >
            {flt.label}
          </button>
        ))}
      </div>

      {/* Empty State for Clean New User Accounts */}
      {filteredOrders.length === 0 ? (
        <div className="empty-state-card">
          <div className="empty-state-icon">
            <Package size={28} />
          </div>
          <h3 className="empty-state-title">
            {uniqueOrders.length === 0 ? 'No Orders Yet' : 'No Orders in this Status'}
          </h3>
          <p className="empty-state-desc">
            {uniqueOrders.length === 0
              ? 'Upload your prescription to receive a quotation and begin your order.'
              : 'Try changing the filter tabs above or place a new request.'}
          </p>
          <button type="button" className="btn-primary" style={{ width: 'auto', margin: '0 auto' }} onClick={() => onNavigate('upload-rx')}>
            + New Request
          </button>
        </div>
      ) : (
        /* Orders List */
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {filteredOrders.map((ord) => (
            <AnimatedContent
              key={`${orderHistoryFilter}-${ord.id}`}
              distance={18}
              duration={0.46}
              ease="power2.out"
              threshold={0.02}
              trigger="scroll"
              once
            >
              <div className="order-history-card" style={{ backgroundColor: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 14, padding: 20 }}>
              <div className="order-card-top-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 12 }}>
                <div>
                  <div className="order-card-header-identity" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 4 }}>
                    <strong style={{ fontSize: 17, color: 'var(--color-primary)', whiteSpace: 'nowrap' }}>{ord.publicId}</strong>
                    <span className={`status-badge status-${ord.status}`}>
                      {routeStatus(ord) || formatRequiredStatus(ord.status, ord.paymentStatus, ord.decisions?.[0]?.decision, ord.statusHistory?.[0]?.note, (ord as any).prescriptionVerificationStatus)}
                    </span>
                    {ord.paymentStatus && (
                      <span
                        className={`order-payment-badge ${ord.paymentStatus === 'PAID' ? 'order-payment-badge--paid' : 'order-payment-badge--cod'}`}
                        style={{
                          fontSize: 11,
                          padding: '2px 8px',
                          borderRadius: 6,
                          fontWeight: 700,
                        }}
                      >
                        {ord.paymentStatus === 'PAID'
                          ? 'PAID ONLINE'
                          : ord.paymentStatus === 'COD_PENDING'
                          ? 'CASH ON DELIVERY'
                          : ord.paymentStatus}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--color-text-secondary)', marginTop: 4 }}>
                    {!ord.pharmacyRouting && ord.pharmacyAssignments?.[0]?.pharmacy?.name && <strong>{ord.pharmacyAssignments[0].pharmacy.name} · </strong>}Ordered: {new Date(ord.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </div>
                </div>

                {(ord.finalTotal || ord.customerPayable || ord.estimates?.[0]) && (
                  <div className="order-card-price-block" style={{ textAlign: 'right' }}>
                    <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Final Amount</span>
                    <div style={{ fontSize: 20, fontWeight: 600, color: 'var(--color-primary)' }}>
                      ₹{Number(ord.finalTotal || ord.customerPayable || (ord.estimates?.[0] as any)?.customerTotal || ord.estimates?.[0]?.total || 0).toFixed(2)}
                    </div>
                  </div>
                )}
              </div>

              <PrescriptionRoute order={ord} />
              {/* Item list */}
              <div className="order-items-preview" style={{ background: 'var(--color-surface)', borderRadius: 8, padding: '10px 14px', marginBottom: 14, fontSize: 13 }}>
                {ord.items?.map((it, idx) => (
                  <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}>
                    <span>{it.description}</span>
                    <strong>Qty: {it.quantity}</strong>
                  </div>
                ))}
              </div>

              {/* Actions for the current request or order stage */}
              <div className="order-card-actions" style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                {getOrderGroup(ord) === 'QUOTES' && (
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ padding: '8px 18px', width: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    onClick={() => onReviewEstimate(ord)}
                  >
                    <span>View Quote</span>
                  </button>
                )}
                {getOrderGroup(ord) === 'QUOTES' && (
                  <>
                    <button type="button" className="btn-primary" disabled={busy} style={{ padding: '8px 18px', width: 'auto' }} onClick={() => onDecideEstimate(ord.id, ord.estimates?.[0]?.id || 'approved-quote', 'APPROVED')}>Accept</button>
                    <button type="button" className="btn-danger-outline" disabled={busy} onClick={() => onDecideEstimate(ord.id, ord.estimates?.[0]?.id || 'approved-quote', 'CANCELLED')}>Reject</button>
                  </>
                )}
                {getOrderGroup(ord) === 'UNPAID' && (
                  <button type="button" className="btn-primary" style={{ padding: '8px 18px', width: 'auto' }} onClick={() => onProceedToPayment(ord)}>Pay Now</button>
                )}
                {getOrderGroup(ord) === 'ACTIVE' && isOrderTrackable(ord) && (
                  <button type="button" className="btn-primary" style={{ padding: '8px 18px', width: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6 }} onClick={() => onTrackOrder(ord)}>
                    <Truck size={14} /> Track Order
                  </button>
                )}
                {['PENDING', 'UNPAID', 'ACTIVE', 'CANCELLED'].includes(getOrderGroup(ord)) && (
                  <button type="button" className="btn-outline" style={{ padding: '8px 16px', fontSize: 13 }} onClick={() => onNavigate('request-detail', ord.publicId)}>View Details</button>
                )}
                {(getOrderGroup(ord) === 'ACTIVE' || getOrderGroup(ord) === 'DELIVERED') && Boolean(ord.estimates?.[0]) && isPaymentConfirmed(ord) && (
                  <button
                    type="button"
                    className="btn-outline"
                    style={{ padding: '8px 16px', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    onClick={() => onViewReceipt(ord)}
                  >
                    <Receipt size={14} />
                    <span>View Receipt</span>
                  </button>
                )}
                {getOrderGroup(ord) === 'DELIVERED' && (
                  <button
                    type="button"
                    className="btn-outline"
                    style={{ padding: '8px 16px', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    onClick={() => onReorder(ord)}
                  >
                    <RotateCcw size={14} />
                    <span>Reorder</span>
                  </button>
                )}
                {getOrderGroup(ord) === 'PENDING' && (
                  <button type="button" className="btn-danger-outline" disabled={busy} onClick={() => onCancelRequest(ord.id)}>Cancel</button>
                )}
              </div>
            </div>
            </AnimatedContent>
          ))}
        </div>
      )}
    </div>
  );
};

export default Orders;
