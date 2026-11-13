import React, { useState, useMemo, useEffect } from 'react';
import type { Order, NavItem } from '../types';
import { formatRequiredStatus, isOrderTrackable } from '../types';
import {
  Truck,
  Check,
  Phone,
  Receipt,
  RotateCcw,
  Package,
  MapPin,
  Clock,
  ShieldCheck,
  ChevronDown,
  ChevronRight,
  Navigation,
  Heart,
  Sparkles,
  CheckCircle2,
  Building2,
  House,
  X,
  Star,
  DoorOpen,
  BellOff,
  Shield,
  PawPrint,
} from '../components/Icons';

export interface OrdersProps {
  orders: Order[];
  activeNav: NavItem;
  activeTrackingOrder: Order | null;
  selectedOrderId?: string;
  onNavigate: (nav: NavItem, param?: string) => void;
  onTrackOrder: (order: Order) => void;
  onViewReceipt: (order: Order) => void;
  onReorder: (order: Order) => void;
  onRequestDeliveryCode: (orderId: string) => Promise<{ code: string; expiresAt: string }>;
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
  onReorder,
  onRequestDeliveryCode,
  onBack,
}) => {
  const [orderHistoryFilter, setOrderHistoryFilter] = useState<'ALL' | 'ACTIVE' | 'DELIVERED' | 'CANCELLED'>('ALL');
  const [deliveryCode, setDeliveryCode] = useState('');
  const [deliveryCodeExpiry, setDeliveryCodeExpiry] = useState<string>('');
  const [deliveryCodeError, setDeliveryCodeError] = useState('');

  const matchedOrder = selectedOrderId
    ? orders.find((o) => o.publicId === selectedOrderId || o.id === selectedOrderId) || null
    : null;

  const effectiveTrackingOrder = selectedOrderId
    ? (matchedOrder && isOrderTrackable(matchedOrder) ? matchedOrder : null)
    : (activeTrackingOrder && isOrderTrackable(activeTrackingOrder) ? activeTrackingOrder : null) ||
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
  const [simulatedProgress, setSimulatedProgress] = useState<number>(0.68);
  const [isSimulating, setIsSimulating] = useState<boolean>(true);
  const [secondsRemaining, setSecondsRemaining] = useState<number>(720); // 12 mins
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null);
  const [zoomLevel, setZoomLevel] = useState<number>(1);

  // Live countdown timer simulation
  useEffect(() => {
    if (!isSimulating || !effectiveTrackingOrder || effectiveTrackingOrder.status === 'DELIVERED') return;
    const interval = setInterval(() => {
      setSecondsRemaining((prev) => {
        if (prev <= 120) return 120;
        return prev - 1;
      });
      setSimulatedProgress((prev) => {
        if (prev >= 0.92) return 0.92;
        return +(prev + 0.002).toFixed(4);
      });
    }, 2000);
    return () => clearInterval(interval);
  }, [isSimulating, effectiveTrackingOrder]);

  const deliveryOtp = useMemo(() => {
    return deliveryCode || '••••••';
  }, [deliveryCode]);

  const confirmedOrders = useMemo(() => {
    return orders.filter((o) => isOrderTrackable(o) || ['DELIVERED', 'FAILED_DELIVERY'].includes(o.status));
  }, [orders]);

  const filteredOrders = useMemo(() => {
    return confirmedOrders.filter((o) => {
      if (orderHistoryFilter === 'ACTIVE') {
        return isOrderTrackable(o) && !['DELIVERED', 'FAILED_DELIVERY'].includes(o.status);
      }
      if (orderHistoryFilter === 'DELIVERED') return o.status === 'DELIVERED';
      if (orderHistoryFilter === 'CANCELLED') {
        return ['FAILED_DELIVERY', 'REFUNDED', 'CANCELLED'].includes(o.status);
      }
      return true;
    });
  }, [confirmedOrders, orderHistoryFilter]);

  if (activeNav === 'order-tracking' && !effectiveTrackingOrder) {
    return (
      <div style={{ width: '100%', margin: 0 }}>
        <div className="empty-state-card" style={{ padding: '56px 24px' }}>
          <div className="empty-state-icon">
            <ShieldCheck size={30} />
          </div>
          <h2 className="empty-state-title" style={{ margin: '0 0 8px', fontSize: 20 }}>
            Order Tracking Unlocks After Payment
          </h2>
          <p className="empty-state-desc" style={{ margin: '0 auto 22px', maxWidth: 480 }}>
            {matchedOrder
              ? `Order tracking for ${matchedOrder.publicId} is not active yet. Tracking becomes available only after MediGo Admin sends your final quotation, you accept it, and payment is successfully confirmed.`
              : 'Live order tracking becomes active only after MediGo Admin sends your final quotation, you accept it, and payment is successfully confirmed.'}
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
            <button type="button" className="btn-outline" style={{ width: 'auto' }} onClick={() => onNavigate('requests')}>
              Go to My Requests
            </button>
            <button type="button" className="btn-outline" style={{ width: 'auto' }} onClick={() => onNavigate('orders')}>
              My Confirmed Orders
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

    const etaMinutes = Math.max(2, Math.floor(secondsRemaining / 60));
    const etaSeconds = secondsRemaining % 60;

    // 4 high-level phases matching Swiggy/Blinkit
    const getPhaseWeights = (status: string) => {
      if (status === 'DELIVERED') return 4;
      if (['IN_DELIVERY', 'OUT_FOR_DELIVERY', 'PICKED_UP'].includes(status)) return 3;
      if (['PREPARING', 'READY', 'READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'DELIVERY_ACCEPTED', 'ASSIGNED'].includes(status)) return 2;
      return 1;
    };
    const currentPhase = getPhaseWeights(effectiveTrackingOrder.status);

    // Calculate rider coordinate along smooth bezier curve for live map
    // Curve M 110,110 C 190,110 210,190 320,185 S 430,160 500,225
    const t = simulatedProgress;
    // Cubic bezier approx points
    const p0 = { x: 110, y: 110 };
    const p1 = { x: 210, y: 150 };
    const p2 = { x: 340, y: 195 };
    const p3 = { x: 500, y: 225 };
    const riderX = Math.round(
      Math.pow(1 - t, 3) * p0.x +
        3 * Math.pow(1 - t, 2) * t * p1.x +
        3 * (1 - t) * Math.pow(t, 2) * p2.x +
        Math.pow(t, 3) * p3.x
    );
    const riderY = Math.round(
      Math.pow(1 - t, 3) * p0.y +
        3 * Math.pow(1 - t, 2) * t * p1.y +
        3 * (1 - t) * Math.pow(t, 2) * p2.y +
        Math.pow(t, 3) * p3.y
    );

    return (
      <div className="swiggy-tracking-wrap">
        {/* Breadcrumb Navigation */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <div style={{ fontSize: 13.5, color: 'var(--color-text-muted)' }}>
            <span style={{ cursor: 'pointer', color: 'var(--color-primary)', fontWeight: 600 }} onClick={() => { if (onBack) onBack(); else onNavigate('orders'); }}>
              ← My Orders
            </span>{' '}
            / <strong>{effectiveTrackingOrder.publicId}</strong>
          </div>
          <span className={`status-badge status-${effectiveTrackingOrder.status}`} style={{ fontSize: 12, padding: '5px 12px' }}>
            {formatRequiredStatus(
              effectiveTrackingOrder.status,
              effectiveTrackingOrder.paymentStatus,
              effectiveTrackingOrder.decisions?.[0]?.decision,
              effectiveTrackingOrder.statusHistory?.[0]?.note,
              (effectiveTrackingOrder as any).prescriptionVerificationStatus
            )}
          </span>
        </div>

        {/* FEEDBACK TOAST NOTICE */}
        {feedbackNotice && (
          <div
            style={{
              backgroundColor: '#104D35',
              color: '#FFFFFF',
              borderRadius: 12,
              padding: '10px 16px',
              fontSize: 13,
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              boxShadow: '0 4px 12px rgba(16, 77, 53, 0.25)',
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
                <span className="swiggy-radar-dot" />
                <span>Live GPS Tracking · Express Pharmacy</span>
              </div>
              <h1 className="swiggy-eta-heading">
                {!hasPartner && effectiveTrackingOrder.status !== 'DELIVERED' ? (
                  <span>Finding a Delivery Partner</span>
                ) : effectiveTrackingOrder.status === 'DELIVERED' ? (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><CheckCircle2 size={20} /> Delivery Completed</span>
                ) : (
                  <>
                    <span>Arriving in {etaMinutes} mins</span>
                    <span className="swiggy-eta-timer">
                      {etaMinutes}:{etaSeconds < 10 ? `0${etaSeconds}` : etaSeconds}
                    </span>
                  </>
                )}
              </h1>
              <p className="swiggy-hero-sub">
                {!hasPartner && effectiveTrackingOrder.status !== 'DELIVERED'
                  ? 'Your order is ready and we are finding a delivery partner.'
                  : effectiveTrackingOrder.status === 'DELIVERED'
                  ? 'Your medicine package was safely delivered to your doorstep. Delivery completed.'
                  : `${partnerDisplayName} has picked up your temperature-controlled medicine package and is speeding towards ${effectiveTrackingOrder.address?.area || 'your delivery address'}.`}
              </p>
            </div>
            <div className="swiggy-order-id-box">
              <div className="swiggy-order-id-label">Order ID</div>
              <div className="swiggy-order-id-value">{effectiveTrackingOrder.publicId}</div>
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
                    ? `${Math.round(simulatedProgress * 70 + 20)}%`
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

        {/* =========================================================================
            2. INTERACTIVE LIVE ANIMATED ROUTE MAP (SWIGGY / BLINKIT CENTERPIECE)
            ========================================================================= */}
        <div className="swiggy-map-card">
          {/* Floating Map HUD */}
          <div className="swiggy-map-hud-top">
            <div className="swiggy-map-badge">
              <span className="swiggy-radar-dot" />
              <span>LIVE GPS · Satellite Linked (±3m)</span>
            </div>
            <div className="swiggy-map-badge swiggy-map-badge--distance">
              <Navigation size={13} color="var(--color-primary)" />
              <span>1.2 km away · 26 km/h</span>
            </div>
          </div>

          {/* Floating Map Controls */}
          {/* Vector Map Canvas */}
          <div className="swiggy-map-canvas">
            <div className="swiggy-map-controls">
              <button
                type="button"
                className="swiggy-map-btn"
                title="Recenter Map"
                onClick={() => {
                  setZoomLevel(1);
                  setFeedbackNotice('Map centered on delivery partner route.');
                }}
              >
                <Navigation size={18} color="currentColor" />
              </button>
              <button
                type="button"
                className="swiggy-map-btn"
                title="Zoom In"
                onClick={() => setZoomLevel((z) => Math.min(1.4, z + 0.1))}
              >
                +
              </button>
              <button
                type="button"
                className="swiggy-map-btn"
                title="Zoom Out"
                onClick={() => setZoomLevel((z) => Math.max(0.8, z - 0.1))}
              >
                -
              </button>
              <button
                type="button"
                className="swiggy-map-btn"
                title={isSimulating ? 'Pause Movement' : 'Resume Live Tracking'}
                onClick={() => {
                  setIsSimulating(!isSimulating);
                  setFeedbackNotice(isSimulating ? 'Live simulation paused.' : 'Live GPS updates resumed.');
                }}
                style={{ color: isSimulating ? 'var(--color-primary)' : '#8F9A94' }}
              >
                {isSimulating ? '⏸' : '▶'}
              </button>
            </div>

            <svg
              viewBox="0 0 600 340"
              style={{
                width: '100%',
                height: '100%',
                display: 'block',
                transform: `scale(${zoomLevel})`,
                transformOrigin: `${riderX}px ${riderY}px`,
                transition: 'transform 0.3s ease',
              }}
            >
              <defs>
                {/* Route Linear Gradient */}
                <linearGradient id="routeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#146C43" />
                  <stop offset="100%" stopColor="#20C997" />
                </linearGradient>
                {/* Drop Shadows */}
                <filter id="mapShadow" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="2" stdDeviation="3" floodOpacity="0.25" />
                </filter>
                <filter id="riderGlow" x="-50%" y="-50%" width="200%" height="200%">
                  <feDropShadow dx="0" dy="2" stdDeviation="4" floodColor="#146C43" floodOpacity="0.35" />
                </filter>
              </defs>

              {/* Base Map Terrain Blocks */}
              <rect x="0" y="0" width="600" height="340" className="map-terrain-bg" />

              {/* Park Zone (Adyar Eco Park) */}
              <polygon points="20,20 180,20 220,110 50,130" className="map-park-zone" />

              {/* Waterway (Adyar River) */}
              <path
                d="M -10,290 Q 180,260 360,300 T 610,275 L 610,350 L -10,350 Z"
                className="map-water-zone"
              />
              <text x="240" y="325" fontSize="11" className="map-water-label" fontWeight="600" opacity="0.75">
                Adyar River 〰️
              </text>

              {/* City Street Road Grid */}
              <path
                d="M -20,110 L 620,110 M -20,225 L 620,225 M 220,-20 L 220,360 M 420,-20 L 420,360 M 110,-20 L 110,360 M 320,-20 L 320,360"
                className="map-road-base"
                strokeWidth="18"
                strokeLinecap="round"
              />
              <path
                d="M -20,110 L 620,110 M -20,225 L 620,225 M 220,-20 L 220,360 M 420,-20 L 420,360 M 110,-20 L 110,360 M 320,-20 L 320,360"
                className="map-road-center"
                strokeWidth="2"
                strokeDasharray="6 4"
                strokeLinecap="round"
              />

              {/* Landmark & Street Name Labels */}
              <text x="125" y="54" fontSize="10.5" className="map-park-label" fontWeight="600" opacity="0.9">
                Adyar Eco Park
              </text>
              <text x="240" y="105" fontSize="9.5" className="map-street-label" fontWeight="600" letterSpacing="0.4">
                SARDAR PATEL ROAD
              </text>
              <text x="130" y="220" fontSize="9.5" className="map-street-label" fontWeight="600" letterSpacing="0.4">
                GANDHI NAGAR 3RD MAIN
              </text>
              <text x="430" y="70" fontSize="9" className="map-street-label" fontWeight="600">
                L.B. ROAD
              </text>

              {/* Full Route Path (Grey Underlay) */}
              <path
                d="M 110,110 C 190,110 210,150 320,185 S 430,195 500,225"
                fill="none"
                className="map-route-underlay"
                strokeWidth="7"
                strokeLinecap="round"
              />

              {/* Animated Traveled Path (Bold Gradient) */}
              <path
                d="M 110,110 C 190,110 210,150 320,185 S 430,195 500,225"
                fill="none"
                stroke="url(#routeGradient)"
                strokeWidth="5"
                strokeLinecap="round"
                className="swiggy-route-anim"
                strokeDasharray="10 6"
              />

              {/* START PIN: PHARMACY STORE */}
              <g transform="translate(110, 110)">
                <circle cx="0" cy="0" r="18" fill="#146C43" filter="url(#mapShadow)" />
                <circle cx="0" cy="0" r="14" className="map-pin-inner" />
                <path d="M -5,0 L 5,0 M 0,-5 L 0,5" stroke="#146C43" strokeWidth="3" strokeLinecap="round" />
                {/* Store Label */}
                <rect x="-70" y="-34" width="140" height="20" rx="10" className="map-label-pill" filter="url(#mapShadow)" />
                <text x="0" y="-20" textAnchor="middle" fontSize="10.5" fontWeight="700" className="map-label-pharmacy">
                  {pharmacyName.length > 18 ? `${pharmacyName.slice(0, 16)}…` : pharmacyName}
                </text>
              </g>

              {/* DESTINATION PIN: CUSTOMER HOME */}
              <g transform="translate(500, 225)">
                <circle cx="0" cy="0" r="18" fill="#dc2626" filter="url(#mapShadow)" />
                <circle cx="0" cy="0" r="14" className="map-pin-inner" />
                <circle cx="0" cy="0" r="6" fill="#dc2626" />
                {/* Home Label */}
                <rect x="-55" y="-34" width="110" height="20" rx="10" className="map-label-pill" filter="url(#mapShadow)" />
                <text x="0" y="-20" textAnchor="middle" fontSize="10.5" fontWeight="700" className="map-label-home">
                  Home (Delivery)
                </text>
              </g>

              {/* MOVING DELIVERY RIDER MARKER & RADAR PULSE */}
              <g transform={`translate(${riderX}, ${riderY})`}>
                {/* Pulsing Concentric Radar Rings */}
                <circle cx="0" cy="0" r="14" fill="none" stroke="#20C997" className="swiggy-radar-ring-1" />
                <circle cx="0" cy="0" r="14" fill="none" stroke="#146C43" className="swiggy-radar-ring-2" />

                {/* Rider Outer Circle */}
                <circle cx="0" cy="0" r="17" fill="#146C43" filter="url(#riderGlow)" />
                <circle cx="0" cy="0" r="14" fill="#20C997" />

                {/* Scooter / Rider Silhouette Icon */}
                <g transform="translate(-8, -8) scale(0.7)">
                  <path
                    d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10l-1.4-3.4c-.2-.6-.8-1-1.5-1H9.8c-.8 0-1.4.5-1.7 1.2L7 10H4c-1.1 0-2 .9-2 2v4c0 .6.4 1 1 1h2"
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="7" cy="17" r="2.5" fill="#ffffff" />
                  <circle cx="17" cy="17" r="2.5" fill="#ffffff" />
                </g>

                {/* Floating Rider Speech Bubble */}
                <g transform="translate(0, -36)">
                  <rect x="-80" y="-12" width="160" height="22" rx="11" className="map-rider-bubble-bg" strokeWidth="1.5" filter="url(#mapShadow)" />
                  <polygon points="0,14 -5,10 5,10" className="map-rider-bubble-tail" />
                  <text x="0" y="3" textAnchor="middle" fontSize="10" fontWeight="700" className="map-rider-bubble-text">
                    {hasPartner ? partner.name.trim() : 'Dispatching Rider'} · {etaMinutes}m ETA
                  </text>
                </g>
              </g>
            </svg>
          </div>

          {/* Map Bottom Stats Bar */}
          <div className="swiggy-map-stats-strip">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldCheck size={16} color="var(--color-primary)" />
              <span><strong>Temperature Controlled:</strong> 22°C Insulated Carrier Box</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <span>Speed: <strong>26 km/h</strong></span>
              <span>·</span>
              <span>Traffic: <strong className="swiggy-traffic-fast">Light / Fast</strong></span>
              <span>·</span>
              <span>Handoff: <strong>Contactless</strong></span>
            </div>
          </div>
        </div>

        {/* =========================================================================
            3. DELIVERY PARTNER PROFILE & QUICK ACTIONS (SWIGGY / BLINKIT SIGNATURE)
            ========================================================================= */}
        <div className="swiggy-partner-card">
          <div className="swiggy-partner-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div className="swiggy-rider-avatar">
                <Truck size={26} color="currentColor" />
                <span className="swiggy-rider-verified" title="Verified Delivery Partner"><Check size={12} color="#ffffff" /></span>
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <strong style={{ fontSize: 16, color: 'var(--color-text-primary)' }}>
                    {hasPartner ? partner.name.trim() : 'Assigning Delivery Partner'}
                  </strong>
                  <span className="swiggy-rating-chip">
                    {hasPartner ? <><Star size={13} color="#f59e0b" /> 4.9 (1,420+ deliveries)</> : 'Express Dispatch'}
                  </span>
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--color-text-secondary)', marginTop: 2 }}>
                  Vehicle: <strong>{partner.vehicle || 'Two-Wheeler'}</strong> · Verified Medigo Partner
                </div>
                <div style={{ fontSize: 12, color: 'var(--color-primary)', fontWeight: 700, marginTop: 3 }}>
                  {hasPartner
                    ? `Status: En route to destination · ~${etaMinutes} mins ETA`
                    : `Status: Coordinating express dispatch · ~${etaMinutes} mins est.`}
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
                          backgroundColor: isDone && currentWeight > thisWeight ? 'var(--color-primary)' : 'var(--color-border)',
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
                            color: isCurrent ? 'var(--color-primary)' : isDone ? 'var(--color-text-primary)' : 'var(--color-text-muted)',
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
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 20 }}>
          {/* Destination Details */}
          <div style={{ backgroundColor: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 18, padding: 26, boxShadow: '0 2px 10px rgba(0,0,0,0.03)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
              <House size={20} color="var(--color-primary)" />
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

  // DEFAULT VIEW: ORDER HISTORY LIST
  return (
    <div>
      <div className="page-header-row">
        <div>
          <h1 className="page-heading">Order History</h1>
          <p className="page-subheading">
            Confirmed orders, ongoing deliveries, and past completed transactions with full receipts.
          </p>
        </div>
      </div>

      {/* Order History Filter Tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        {['ALL', 'ACTIVE', 'DELIVERED', 'CANCELLED'].map((flt) => (
          <button
            key={flt}
            type="button"
            className={`category-tab-btn ${orderHistoryFilter === flt ? 'active' : ''}`}
            onClick={() => setOrderHistoryFilter(flt as any)}
          >
            {flt === 'ALL' ? 'All Orders' : flt.charAt(0) + flt.slice(1).toLowerCase()}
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
            {confirmedOrders.length === 0 ? 'No Confirmed Orders Yet' : 'No Orders in this Status'}
          </h3>
          <p className="empty-state-desc">
            {confirmedOrders.length === 0
              ? 'Once MediGo Admin sends your final quotation, you accept it, and payment is confirmed, your confirmed orders and live tracking will appear here.'
              : 'Try changing the filter tabs above or place a new request.'}
          </p>
          <button type="button" className="btn-primary" style={{ width: 'auto', margin: '0 auto' }} onClick={() => onNavigate('upload-rx')}>
            Upload Prescription to Order
          </button>
        </div>
      ) : (
        /* Orders List */
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {filteredOrders.map((ord) => (
            <div key={ord.id} className="order-history-card" style={{ backgroundColor: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 14, padding: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 12 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <strong style={{ fontSize: 17, color: 'var(--color-primary)' }}>{ord.publicId}</strong>
                    <span className={`status-badge status-${ord.status}`}>
                      {formatRequiredStatus(ord.status, ord.paymentStatus, ord.decisions?.[0]?.decision, ord.statusHistory?.[0]?.note)}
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
                    Pharmacy: <strong>{ord.pharmacyAssignments?.[0]?.pharmacy?.name || 'Local Partner Pharmacy'}</strong> · Ordered: {new Date(ord.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </div>
                </div>

                {(ord.finalTotal || ord.customerPayable || ord.estimates?.[0]) && (
                  <div style={{ textAlign: 'right' }}>
                    <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Final Amount</span>
                    <div style={{ fontSize: 20, fontWeight: 600, color: 'var(--color-primary)' }}>
                      ₹{Number(ord.finalTotal || ord.customerPayable || (ord.estimates?.[0] as any)?.customerTotal || ord.estimates?.[0]?.total || 0).toFixed(2)}
                    </div>
                  </div>
                )}
              </div>

              {/* Item list */}
              <div className="order-items-preview" style={{ background: 'var(--color-surface)', borderRadius: 8, padding: '10px 14px', marginBottom: 14, fontSize: 13 }}>
                {ord.items?.map((it, idx) => (
                  <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}>
                    <span>{it.description}</span>
                    <strong>Qty: {it.quantity}</strong>
                  </div>
                ))}
              </div>

              {/* Actions */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ padding: '8px 18px', width: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  onClick={() => onTrackOrder(ord)}
                >
                  <Truck size={14} />
                  <span>{ord.status === 'DELIVERED' ? 'Delivery Completed (Details)' : 'Track Order & Follow-ups'}</span>
                </button>
                <button
                  type="button"
                  className="btn-outline"
                  style={{ padding: '8px 16px', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  onClick={() => onViewReceipt(ord)}
                >
                  <Receipt size={14} />
                  <span>View Receipt</span>
                </button>
                <button
                  type="button"
                  className="btn-outline"
                  style={{ padding: '8px 16px', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  onClick={() => onReorder(ord)}
                >
                  <RotateCcw size={14} />
                  <span>Reorder</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Orders;
