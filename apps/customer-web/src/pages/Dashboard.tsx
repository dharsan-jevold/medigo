import React from 'react';
import cartoonDeliveryGuyImg from '../assets/cartoon-delivery-guy-transparent.png';
import mascotImg from '../assets/landing-mascot.webp';
import supportRepImg from '../assets/dashboard-support-rep.webp';
import mobileIntroScreenImg from '../assets/mobile-intro-screen.webp';
import mobileHomeScreenImg from '../assets/mobile-home-screen.webp';
import heroScooterImg from '../assets/dashboard-hero-scooter.webp';
import heroBottlesImg from '../assets/landing-card-order.webp';
import heroCapsuleSpillImg from '../assets/landing-left-medicines.webp';
import pharmacyThumb1 from '../assets/pharmacy-thumb-1.webp';
import pharmacyThumb2 from '../assets/pharmacy-thumb-2.webp';
import pharmacyThumb3 from '../assets/pharmacy-thumb-3.webp';
import {
  formatRequiredStatus,
  isAwaitingCustomerQuotationReview,
  needsCustomerPayment,
  isOrderTrackable,
  type Order,
  type Pharmacy,
  type Address,
  type NavItem,
} from '../types';
import { SAMPLE_ORDERS } from '../data/sampleData';
import {
  Building2,
  Check,
  House,
  ShieldCheck,
  Truck,
  Package,
  MapPin,
  Phone,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  X,
  SocialBrandLinks,
} from '../components/Icons';
import AnimatedContent from '../components/AnimatedContent';

const PHARMACY_THUMBS = [pharmacyThumb1, pharmacyThumb2, pharmacyThumb3];
const ORDER_MEDICINE_THUMBS = [heroBottlesImg, heroCapsuleSpillImg];

const DELIVERY_STEPS = [
  { key: 'CONFIRMED', rank: 1, label: 'Confirmed', Icon: Check },
  { key: 'PREPARING', rank: 2, label: 'Preparing', Icon: Package },
  { key: 'READY', rank: 3, label: 'Ready', Icon: ShieldCheck },
  { key: 'IN_DELIVERY', rank: 4, label: 'On the Way', Icon: Truck },
  { key: 'DELIVERED', rank: 5, label: 'Delivered', Icon: House },
] as const;

/** Shared support headset glyph used in the helpline and assistance cards. */
function HeadsetIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 13v-2a8 8 0 0 1 16 0v2" />
      <path d="M4 13a2 2 0 0 0-2 2v1a2 2 0 0 0 2 2h1v-5H4Z" />
      <path d="M20 13h-1v5h1a2 2 0 0 0 2-2v-1a2 2 0 0 0-2-2Z" />
      <path d="M18 18a4 4 0 0 1-4 4h-2" />
      <circle cx="9.5" cy="12" r="0.8" fill="currentColor" stroke="none" />
      <circle cx="14.5" cy="12" r="0.8" fill="currentColor" stroke="none" />
      <path d="M10 15.2c.6.5 1.3.8 2 .8s1.4-.3 2-.8" />
    </svg>
  );
}

export interface DashboardProps {
  name?: string;
  orders?: Order[];
  isAuthenticated?: boolean;
  pharmacies?: Pharmacy[];
  selectedPharmacy?: Pharmacy;
  selectedAddress?: Address | null;
  onNavigate: (nav: NavItem, param?: string) => void;
  onSelectCategory?: (category: string) => void;
  onOpenAddressManager: () => void;
  onReviewEstimate: (order: Order) => void;
  onProceedToPayment?: (order: Order) => void;
  onTrackOrder: (order: Order) => void;
  onSetPreferredPharmacy?: (pharmacyName: string) => void;
  onCancelOrder?: (orderId: string, reason?: string) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  orders = [],
  isAuthenticated = false,
  pharmacies = [],
  selectedPharmacy,
  selectedAddress,
  onNavigate,
  onSelectCategory,
  onReviewEstimate,
  onProceedToPayment,
  onTrackOrder,
  onSetPreferredPharmacy,
  onCancelOrder,
}) => {
  const DISMISSED_ALERTS_KEY = 'medigo_dismissed_dashboard_alerts';

  const [appModalPlatform, setAppModalPlatform] = React.useState<'google-play' | 'app-store' | null>(null);
  const [footerTopic, setFooterTopic] = React.useState<string | null>(null);
  const androidDownloadUrl = (import.meta.env.VITE_ANDROID_APP_URL || '').trim();
  const iosDownloadUrl = (import.meta.env.VITE_IOS_APP_URL || '').trim();

  const renderPlayStoreBtn = (compact = false) => {
    const className = compact ? 'dashboard-store-btn is-footer-btn' : 'dashboard-store-btn';
    const content = (
      <>
        <svg width={compact ? 18 : 20} height={compact ? 18 : 20} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3.6 2.3a1.5 1.5 0 0 0-.4 1v17.4c0 .4.1.7.4 1l.1.1 9.8-9.8v-.2L3.7 2.2l-.1.1Z" fill="#00D2FF" />
          <path d="m16.7 15.2-3.2-3.2v-.2l3.2-3.2.1.1 3.9 2.2c1.1.6 1.1 1.6 0 2.2l-3.9 2.2-.1-.1Z" fill="#FFD500" />
          <path d="M16.8 15.1 13.4 11.8 3.6 21.7c.4.4 1 .4 1.8 0l11.4-6.6Z" fill="#FF3A44" />
          <path d="M16.8 8.9 5.4 2.3c-.8-.4-1.4-.4-1.8 0l9.8 9.8 3.4-3.2Z" fill="#00F076" />
        </svg>
        <span className="dashboard-store-text">
          <small>GET IT ON</small>
          <strong>Google Play</strong>
        </span>
      </>
    );

    return androidDownloadUrl ? (
      <a
        href={androidDownloadUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
      >
        {content}
      </a>
    ) : (
      <button
        type="button"
        className={className}
        onClick={() => setAppModalPlatform('google-play')}
      >
        {content}
      </button>
    );
  };

  const renderAppStoreBtn = (compact = false) => {
    const className = compact ? 'dashboard-store-btn is-footer-btn' : 'dashboard-store-btn';
    const content = (
      <>
        <svg width={compact ? 18 : 20} height={compact ? 18 : 20} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43Zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45Z" />
        </svg>
        <span className="dashboard-store-text">
          <small>Download on the</small>
          <strong>App Store</strong>
        </span>
      </>
    );

    return iosDownloadUrl ? (
      <a
        href={iosDownloadUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
      >
        {content}
      </a>
    ) : (
      <button
        type="button"
        className={className}
        onClick={() => setAppModalPlatform('app-store')}
      >
        {content}
      </button>
    );
  };

  const scrollToHowItWorks = () => {
    const el = document.getElementById('dashboard-how-works');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      setFooterTopic('How ZIVIPLUS Works');
    }
  };

  const [dismissedAlertOrderIds, setDismissedAlertOrderIds] = React.useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(DISMISSED_ALERTS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const handleCancelAlert = (order: Order) => {
    const keysToDismiss = [order.id, order.publicId].filter(Boolean) as string[];
    setDismissedAlertOrderIds((prev) => {
      const next = Array.from(new Set([...prev, ...keysToDismiss]));
      try {
        localStorage.setItem(DISMISSED_ALERTS_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
    if (onCancelOrder) {
      onCancelOrder(order.id, 'Cancelled by customer from dashboard');
    }
  };

  const isTerminalStatus = (status?: string) =>
    ['CANCELLED', 'CUSTOMER_REJECTED', 'ADMIN_REJECTED', 'DELIVERED', 'FAILED_DELIVERY', 'REFUNDED'].includes(
      (status || '').toUpperCase().trim()
    );

  const isAlertDismissed = (o: Order) =>
    dismissedAlertOrderIds.includes(o.id) || (Boolean(o.publicId) && dismissedAlertOrderIds.includes(o.publicId));

  const safePharmacies = Array.isArray(pharmacies) && pharmacies.length > 0 ? pharmacies : [];
  const safePharmacy =
    selectedPharmacy ||
    safePharmacies[0] || {
      id: 'seed-apollo',
      name: 'Apollo Pharmacy',
      area: 'Adyar',
      operatingHours: '8:00 AM – 11:00 PM',
      coverage: 'Express 30-min Delivery Available',
      licenseRef: 'State Licensed',
    };

  const safeOrders = Array.isArray(orders) ? orders : [];
  // Only show SAMPLE_ORDERS in unauthenticated guest preview; authenticated users always see their real DB orders
  const activeOrders = isAuthenticated ? safeOrders : (safeOrders.length > 0 ? safeOrders : SAMPLE_ORDERS);
  const isNewUser = activeOrders.length === 0;
  const preferredPharmacyId = selectedPharmacy?.id || safePharmacies[0]?.id;
  const displayedPharmacies = safePharmacies.slice(0, 4);

  const pendingEstimate = isAuthenticated
    ? activeOrders.find(
        (o) =>
          !isTerminalStatus(o.status) &&
          !isAlertDismissed(o) &&
          (isAwaitingCustomerQuotationReview(o) || needsCustomerPayment(o))
      ) || null
    : (!isAlertDismissed(SAMPLE_ORDERS[0])
        ? activeOrders.find(
            (o) =>
              !isTerminalStatus(o.status) &&
              !isAlertDismissed(o) &&
              (isAwaitingCustomerQuotationReview(o) || needsCustomerPayment(o))
          ) || (isAlertDismissed(SAMPLE_ORDERS[0]) ? null : SAMPLE_ORDERS[0])
        : null);

  const inDeliveryOrder = activeOrders.find((o) => isOrderTrackable(o) && o.status !== 'DELIVERED');
  const recentOrdersList = activeOrders.slice(0, 2);

  const deliveryStageLabel = (status: string, hasPartner: boolean) => {
    if (status === 'IN_DELIVERY' || status === 'OUT_FOR_DELIVERY' || status === 'PICKED_UP') {
      return 'Out for Delivery';
    }
    if (status === 'PREPARING') return 'Preparing Order';
    if (hasPartner) return 'Partner Assigned';
    return 'Confirmed';
  };

  return (
    <div className="dashboard-page-shell">
      {/* Big ZIVIPLUS 3D Scooter Hero Banner */}
      <AnimatedContent
        className="dashboard-hero-card dashboard-hero-big-banner"
        distance={20}
        duration={0.55}
        scale={0.99}
        ease="power3.out"
        trigger="mount"
      >
        <svg
          className="dashboard-hero-waves"
          viewBox="0 0 1440 460"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="ziviHeroWave1" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#6CE246" stopOpacity="0.42" />
              <stop offset="100%" stopColor="#43C522" stopOpacity="0.28" />
            </linearGradient>
            <linearGradient id="ziviHeroWave2" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#85F058" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#5AD932" stopOpacity="0.22" />
            </linearGradient>
          </defs>
          <path
            d="M0 115 C 65 210, 125 320, 40 460 L0 460 Z"
            fill="#037401"
            fillOpacity="0.28"
          />
          <path
            d="M120 460 C 310 315, 580 300, 860 328 C 1085 350, 1275 215, 1440 245 L1440 460 Z"
            fill="url(#ziviHeroWave1)"
          />
          <path
            d="M460 460 C 710 355, 920 355, 1140 312 C 1275 285, 1375 305, 1440 335 L1440 460 Z"
            fill="url(#ziviHeroWave2)"
          />
        </svg>

        <div className="dashboard-hero-watermark" aria-hidden="true">
          <svg viewBox="0 0 1200 220" preserveAspectRatio="xMidYMid meet">
            <text
              x="600"
              y="120"
              textAnchor="middle"
              dominantBaseline="central"
              textLength="1140"
              lengthAdjust="spacingAndGlyphs"
            >
              ZIVIPLUS
            </text>
          </svg>
        </div>

        <div className="dashboard-hero-stage">
          <div className="dashboard-hero-content">
            <h1 className="dashboard-hero-title">
              Your health,
              <br />
              delivered with care.
            </h1>
            <svg
              className="dashboard-hero-swoosh"
              viewBox="0 0 280 24"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M4 19 C 78 6, 174 4, 274 11 C 184 9, 86 13, 6 22 C 2 22.5, 1 20, 4 19 Z"
                fill="#FFFFFF"
                fillOpacity="0.95"
              />
            </svg>
          </div>

          <div className="dashboard-hero-scooter-wrap" aria-hidden="true">
            <div className="dashboard-hero-scooter-shadow" />
            <img
              src={heroScooterImg}
              alt="ZIVIPLUS green delivery scooter"
              className="dashboard-hero-scooter-img"
            />
          </div>

          <div className="dashboard-hero-cta-wrap">
            <button
              type="button"
              className="dashboard-hero-upload-pill"
              onClick={() => onNavigate('upload-rx')}
            >
              <span className="upload-pill-doc-icon" aria-hidden="true">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M14 3H7C5.89543 3 5 3.89543 5 5V19C5 20.1046 5.89543 21 7 21H17C18.1046 21 19 20.1046 19 19V8L14 3Z"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M14 3V8H19"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M12 11.5V16.5M9.5 14H14.5"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
              <span className="upload-pill-label">Upload Rx</span>
              <span className="upload-pill-arrow-circle" aria-hidden="true">
                <ArrowRight size={20} />
              </span>
            </button>
          </div>
        </div>
      </AnimatedContent>

      {/* TWO-COLUMN SPACIOUS DASHBOARD LAYOUT */}
      <div className="dashboard-two-column">
        {/* Left Column: Alerts, Delivery Tracking, Partner Pharmacies, New User Guide */}
        <div className="dashboard-left-col">
          {/* Estimate Approval / Payment Alert */}
          {pendingEstimate && (
            <AnimatedContent distance={18} duration={0.45} delay={0.06} trigger="mount">
              <div className="action-alert-card action-alert-warning">
                <div className="alert-card-left">
                  <div className="alert-card-icon-box warning">
                    <AlertTriangle size={22} />
                  </div>
                  <div>
                    <h3 className="alert-title">
                      {needsCustomerPayment(pendingEstimate)
                        ? `Payment Ready · ${pendingEstimate.publicId}`
                        : `Quote Ready · ${pendingEstimate.publicId}`}
                    </h3>
                    <p className="alert-desc">
                      ₹{Number(pendingEstimate.finalTotal || pendingEstimate.customerPayable || pendingEstimate.estimates?.[0]?.customerTotal || pendingEstimate.estimates?.[0]?.total || 0).toFixed(2)} · {pendingEstimate.pharmacyAssignments?.[0]?.pharmacy?.name || 'Partner Pharmacy'}
                    </p>
                  </div>
                </div>
                <div className="alert-card-actions">
                  <button
                    type="button"
                    className="btn-alert-cancel"
                    onClick={() => handleCancelAlert(pendingEstimate)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn-alert-action amber"
                    onClick={() => {
                      if (needsCustomerPayment(pendingEstimate)) {
                        if (onProceedToPayment) onProceedToPayment(pendingEstimate);
                        else onReviewEstimate(pendingEstimate);
                      } else {
                        onReviewEstimate(pendingEstimate);
                      }
                    }}
                  >
                    <span>
                      {pendingEstimate.status === 'PAYMENT_FAILED'
                        ? 'Retry Payment'
                        : needsCustomerPayment(pendingEstimate)
                        ? 'Pay Now'
                        : 'Review Quote'}
                    </span>
                    <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            </AnimatedContent>
          )}

          {/* SIMPLIFIED DELIVERY TRACKING CARD */}
          {inDeliveryOrder && (
            <AnimatedContent distance={18} duration={0.45} delay={0.08} trigger="mount">
              <div className="live-delivery-card">
                <div className="live-delivery-header">
                  <div className="live-delivery-title-group">
                    <div className="live-delivery-icon-box">
                      <Truck size={22} />
                    </div>
                    <div>
                      <h2 className="live-delivery-heading">Delivery Tracking</h2>
                      <p className="live-delivery-sub">
                        {inDeliveryOrder.publicId} ·{' '}
                        <strong>
                          {deliveryStageLabel(
                            inDeliveryOrder.status,
                            Boolean(inDeliveryOrder.deliveryAssignments?.[0]?.partner)
                          )}
                        </strong>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="dashboard-track-btn"
                    onClick={() => onTrackOrder(inDeliveryOrder)}
                  >
                    <span>View Tracking</span>
                    <ArrowRight size={15} />
                  </button>
                </div>

                {/* Connected circular step icons with status labels */}
                {(() => {
                  const ranks: Record<string, number> = {
                    CONFIRMED: 1,
                    PAYMENT_SUCCESSFUL: 1,
                    PREPARING: 2,
                    READY: 3,
                    READY_FOR_PICKUP: 3,
                    WAITING_FOR_DELIVERY_PARTNER: 3,
                    DELIVERY_ACCEPTED: 3,
                    PICKED_UP: 4,
                    OUT_FOR_DELIVERY: 4,
                    IN_DELIVERY: 4,
                    DELIVERED: 5,
                  };
                  const currentRank = ranks[inDeliveryOrder.status] || 1;
                  const fillPercent = ((Math.min(Math.max(currentRank, 1), 5) - 1) / 4) * 100;
                  return (
                    <div className="live-stepper" role="list" aria-label="Delivery progress">
                      <div className="live-stepper-track" aria-hidden="true">
                        <div className="live-stepper-fill" style={{ width: `${fillPercent}%` }} />
                      </div>
                      {DELIVERY_STEPS.map(({ key, rank, label, Icon }) => {
                        const isDone = currentRank >= rank;
                        const isCurrent = currentRank === rank;
                        return (
                          <div
                            key={key}
                            role="listitem"
                            className={`live-step-node${isDone ? ' is-done' : ''}${isCurrent ? ' is-current' : ''}`}
                          >
                            <div className="live-step-circle">
                              <Icon size={16} strokeWidth={2.2} />
                            </div>
                            <span className="live-step-label">{label}</span>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}

                <div className="live-delivery-footer">
                  <div className="live-rider-detail">
                    <MapPin size={15} color="var(--color-primary)" />
                    <span>
                      {inDeliveryOrder.deliveryAssignments?.[0]?.partner
                        ? `Delivery Partner: ${inDeliveryOrder.deliveryAssignments[0].partner.name} · ${inDeliveryOrder.deliveryAssignments[0].partner.phone}`
                        : `Delivering to ${selectedAddress?.area || 'your saved address'}`}
                    </span>
                  </div>
                </div>
              </div>
            </AnimatedContent>
          )}

          {/* PARTNER PHARMACIES SECTION (Clean & Scannable with Thumbnails) */}
          <section className={`dashboard-partner-section${!isNewUser ? ' is-grow' : ''}`} aria-label="Partner pharmacies">
            <div className="dashboard-partner-header">
              <div className="dashboard-partner-heading">
                <Building2 size={20} color="var(--color-primary)" />
                <h2>Partner Pharmacies</h2>
              </div>
              <button
                type="button"
                className="section-card-link dashboard-partner-link"
                onClick={() => onNavigate('pharmacies')}
              >
                <span>View All</span>
                <ArrowRight size={14} />
              </button>
            </div>

            <div className="dashboard-partner-grid">
              {displayedPharmacies.map((pharm, idx) => {
                const isPreferred = pharm.id === preferredPharmacyId;
                const thumbUrl = pharm.logoUrl || PHARMACY_THUMBS[idx % PHARMACY_THUMBS.length];
                return (
                  <button
                    key={pharm.id}
                    type="button"
                    className={`dashboard-partner-shop-card themed-card${isPreferred ? ' is-preferred' : ''}`}
                    onClick={() => {
                      if (onSetPreferredPharmacy) onSetPreferredPharmacy(pharm.name);
                      onNavigate('pharmacies');
                    }}
                  >
                    <div className="dashboard-partner-card-inner">
                      <div className="dashboard-partner-logo">
                        <img src={thumbUrl} alt={`${pharm.name} pharmacy storefront`} />
                      </div>
                      <div className="dashboard-partner-copy">
                        <h4>{pharm.name}</h4>
                        <div className="dashboard-partner-meta">
                          <MapPin size={14} color="var(--color-primary)" />
                          <span>{pharm.area || 'Adyar'}, {pharm.city || 'Chennai'}</span>
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* HOW ZIVIPLUS WORKS (Shown only for new users with no orders yet) */}
          {isNewUser && (
            <section id="dashboard-how-works" className="dashboard-partner-section dashboard-how-section" aria-label="How ZIVIPLUS works">
              <div className="dashboard-partner-header">
                <div className="dashboard-partner-heading">
                  <h2>How ZIVIPLUS Works</h2>
                </div>
              </div>

              <div className="dashboard-how-grid">
                <button
                  type="button"
                  className="dashboard-how-step-card themed-card"
                  onClick={() => onNavigate('upload-rx')}
                >
                  <span className="dashboard-how-step-icon" aria-hidden="true">
                    <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
                      <rect x="6" y="4" width="20" height="26" rx="3" stroke="currentColor" strokeWidth="2.1" />
                      <path d="M11 10h6M11 14h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                      <path d="M11 21v-5.2h2.4c1.3 0 2.1.7 2.1 1.7 0 .9-.6 1.5-1.6 1.7l1.9 1.8M11 19h2.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                      <circle cx="25.5" cy="25.5" r="7.5" fill="currentColor" />
                      <path d="M25.5 29v-7m0 0-2.6 2.6m2.6-2.6 2.6 2.6" stroke="var(--how-icon-inner, #FFFFFF)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                  <div className="dashboard-how-step-copy">
                    <h4 className="dashboard-how-step-title">1. Upload Rx</h4>
                    <p className="dashboard-how-step-desc">Add your prescription</p>
                  </div>
                </button>

                <button
                  type="button"
                  className="dashboard-how-step-card themed-card"
                  onClick={() => onNavigate('orders')}
                >
                  <span className="dashboard-how-step-icon" aria-hidden="true">
                    <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
                      <path d="M5 14 7.5 6h21L31 14H5Z" fill="currentColor" />
                      <rect x="7" y="14" width="22" height="16" rx="2" stroke="currentColor" strokeWidth="2" />
                      <circle cx="18" cy="10" r="3.4" fill="var(--how-icon-inner, #FFFFFF)" />
                      <path d="M18 8.3v3.4M16.3 10h3.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                      <rect x="11" y="18" width="5" height="4" rx="0.8" fill="currentColor" opacity="0.28" />
                      <rect x="20" y="18" width="5" height="4" rx="0.8" fill="currentColor" opacity="0.28" />
                      <rect x="15.5" y="24" width="5" height="6" rx="1" fill="currentColor" />
                    </svg>
                  </span>
                  <div className="dashboard-how-step-copy">
                    <h4 className="dashboard-how-step-title">2. Confirm Quote</h4>
                    <p className="dashboard-how-step-desc">Review prices before paying</p>
                  </div>
                </button>

                <button
                  type="button"
                  className="dashboard-how-step-card themed-card"
                  onClick={() => onNavigate('orders')}
                >
                  <span className="dashboard-how-step-icon" aria-hidden="true">
                    <svg width="38" height="36" viewBox="0 0 38 36" fill="none">
                      <path d="M2 16h5M1 20h4.5M3 24h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                      <rect x="8.5" y="16" width="7.5" height="7" rx="1.2" fill="currentColor" />
                      <path d="M12.25 17.8v3.4M10.55 19.5h3.4" stroke="var(--how-icon-inner, #FFFFFF)" strokeWidth="1.5" strokeLinecap="round" />
                      <circle cx="22.5" cy="9.5" r="3" fill="currentColor" />
                      <path d="M17.5 23.5c0-4 2.5-7 5.5-7 1.8 0 3 .9 4.2 2.2l2.3 1.3c.7.4.5 1.5-.3 1.5h-2.5v2.5h4.8a3.2 3.2 0 0 1 3.2 3.2v.8H11.5v-1.2c0-1.9 1.6-3.3 3.5-3.3h2.5Z" fill="currentColor" />
                      <circle cx="15" cy="29.5" r="3.2" fill="var(--how-icon-inner, #FFFFFF)" stroke="currentColor" strokeWidth="2.2" />
                      <circle cx="31" cy="29.5" r="3.2" fill="var(--how-icon-inner, #FFFFFF)" stroke="currentColor" strokeWidth="2.2" />
                    </svg>
                  </span>
                  <div className="dashboard-how-step-copy">
                    <h4 className="dashboard-how-step-title">3. Home Delivery</h4>
                    <p className="dashboard-how-step-desc">Delivered safely to you</p>
                  </div>
                </button>
              </div>
            </section>
          )}
        </div>

        {/* Right Column: Simplified Recent Orders & Helpline */}
        <AnimatedContent
          className="dashboard-right-col"
          distance={20}
          duration={0.5}
          stagger={0.08}
          delay={0.05}
          trigger="mount"
        >
          {/* Simplified Recent Orders Card */}
          <div className="right-summary-card dashboard-recent-card">
            <div className="right-card-header">
              <h2 className="right-card-title">
                <Package size={19} color="var(--color-primary)" />
                <span>Recent Orders</span>
              </h2>
              <button
                type="button"
                className="section-card-link"
                onClick={() => onNavigate('orders')}
              >
                <span>View All</span>
                <ArrowRight size={14} />
              </button>
            </div>

            <div className="dashboard-recent-orders-list">
              {recentOrdersList.length === 0 ? (
                <div className="dashboard-recent-empty">
                  No orders yet. Upload your Rx to begin.
                </div>
              ) : (
                recentOrdersList.map((ord, idx) => {
                  const displayStatus = formatRequiredStatus(
                    ord.status,
                    ord.paymentStatus,
                    ord.decisions?.[0]?.decision,
                    ord.statusHistory?.[0]?.note,
                    (ord as any).prescriptionVerificationStatus
                  );
                  const awaitingQuoteReview = isAwaitingCustomerQuotationReview(ord);
                  const awaitingPayment = needsCustomerPayment(ord);
                  const canTrack = isOrderTrackable(ord);
                  const formattedDate = new Date(ord.createdAt).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                  });
                  const medicineThumb = ORDER_MEDICINE_THUMBS[idx % ORDER_MEDICINE_THUMBS.length];

                  return (
                    <div key={ord.id} className="dashboard-recent-order-row">
                      <div className="dashboard-order-thumb-wrap" aria-hidden="true">
                        <img
                          src={medicineThumb}
                          alt=""
                          className="dashboard-order-thumb"
                        />
                      </div>
                      <div className="dashboard-order-row-body">
                        <div className="dashboard-recent-order-top">
                          <strong className="dashboard-recent-order-id">{ord.publicId}</strong>
                          <span className="dashboard-recent-order-date">{formattedDate}</span>
                        </div>
                        <div className="dashboard-recent-order-bottom">
                          <span className="dashboard-recent-order-status">{displayStatus}</span>
                          {awaitingQuoteReview ? (
                            <button
                              type="button"
                              className="btn-primary dashboard-order-action-btn"
                              onClick={() => onReviewEstimate(ord)}
                            >
                              Review Quote
                            </button>
                          ) : awaitingPayment ? (
                            <button
                              type="button"
                              className="btn-primary dashboard-order-action-btn"
                              onClick={() =>
                                onProceedToPayment ? onProceedToPayment(ord) : onReviewEstimate(ord)
                              }
                            >
                              {ord.status === 'PAYMENT_FAILED' ? 'Retry Payment' : 'Pay Now'}
                            </button>
                          ) : canTrack ? (
                            <button
                              type="button"
                              className="btn-primary dashboard-order-action-btn"
                              onClick={() => onTrackOrder(ord)}
                            >
                              Track
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="btn-outline dashboard-order-action-btn"
                              onClick={() => onNavigate('request-detail', ord.publicId)}
                            >
                              View
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Clean 24/7 Patient Helpline */}
          <div className="right-summary-card dashboard-helpline-card">
            <div className="dashboard-helpline-head">
              <div className="dashboard-helpline-icon">
                <HeadsetIcon size={22} />
              </div>
              <div className="dashboard-helpline-info">
                <h2 className="dashboard-helpline-title">24/7 Helpline</h2>
                <a href="tel:+914440008000" className="dashboard-helpline-phone">
                  +91 44 4000 8000
                </a>
              </div>
            </div>
            <div className="dashboard-helpline-actions">
              <a
                href="tel:+914440008000"
                className="btn-primary dashboard-call-now-btn"
              >
                <Phone size={16} />
                <span>Call Now</span>
              </a>
              <button
                type="button"
                className="btn-outline dashboard-helpline-btn"
                onClick={() => onNavigate('support')}
              >
                Get Support
              </button>
            </div>
          </div>
        </AnimatedContent>
      </div>

      {/* Bottom Promotional Cards (Visible on Scroll) */}
      <AnimatedContent
        className="dashboard-promo-grid"
        distance={24}
        duration={0.55}
        stagger={0.08}
        threshold={0.06}
        trigger="scroll"
        once
      >
        {/* Card 1: Need Assistance? */}
        <article className="dashboard-promo-card is-support">
          <div className="dashboard-promo-support-copy">
            <div className="dashboard-promo-support-head">
              <span className="dashboard-support-badge" aria-hidden="true">
                <HeadsetIcon size={24} />
              </span>
              <h3 className="dashboard-promo-title">Need Assistance?</h3>
            </div>
            <p className="dashboard-promo-desc">
              Our support team is here to help you with your orders, prescriptions, and deliveries.
            </p>
            <button
              type="button"
              className="dashboard-promo-cta"
              onClick={() => onNavigate('support')}
            >
              <span>Contact Support</span>
              <ArrowRight size={16} />
            </button>
          </div>
          <div className="dashboard-promo-rep-wrap">
            <img
              src={supportRepImg}
              alt="ZIVIPLUS customer support representative"
              className="dashboard-promo-rep-img"
            />
          </div>
        </article>

        {/* Card 2: Your Pharmacy, Now in Your Pocket. */}
        <article className="dashboard-promo-card is-app">
          <div className="dashboard-promo-phones" aria-hidden="true">
            <div className="dashboard-phone-frame is-intro">
              <img
                src={mobileIntroScreenImg}
                alt="ZIVIPLUS mobile app welcome screen"
                className="dashboard-phone-screenshot"
              />
            </div>
            <div className="dashboard-phone-frame is-home">
              <img
                src={mobileHomeScreenImg}
                alt="ZIVIPLUS mobile app home screen"
                className="dashboard-phone-screenshot"
              />
            </div>
          </div>

          <div className="dashboard-promo-app-copy">
            <h3 className="dashboard-promo-title is-app-title">
              Your Pharmacy,
              <br />
              Now in Your Pocket.
            </h3>
            <p className="dashboard-promo-desc">
              Download the ZIVIPLUS app for a faster, more convenient medicine delivery experience.
            </p>

            <div className="dashboard-store-row">
              {renderPlayStoreBtn()}
              {renderAppStoreBtn()}
            </div>
          </div>
        </article>
      </AnimatedContent>

      {/* Clean Dashboard Footer (Excludes Available In section) */}
      <footer className="dashboard-footer" aria-label="ZIVIPLUS footer">
        <div className="dashboard-footer-grid">
          <div className="dashboard-footer-brand-col">
            <div className="dashboard-footer-brand">
              <img
                src={mascotImg}
                alt="ZIVIPLUS mascot logo"
                className="dashboard-footer-mascot"
              />
              <div className="dashboard-footer-brand-text">
                <span className="dashboard-footer-wordmark">ZIVIPLUS</span>
                <span className="dashboard-footer-sub">HEALTHCARE &amp; PHARMACY</span>
              </div>
            </div>
            <p className="dashboard-footer-copy">&copy; 2026 ZIVIPLUS Technologies</p>
          </div>

          <div className="dashboard-footer-col">
            <h4 className="dashboard-footer-heading">Company</h4>
            <ul className="dashboard-footer-links">
              <li><button type="button" onClick={() => setFooterTopic('About Us')}>About Us</button></li>
              <li><button type="button" onClick={() => setFooterTopic('Our Mission')}>Our Mission</button></li>
              <li><button type="button" onClick={() => setFooterTopic('Careers')}>Careers</button></li>
              <li><button type="button" onClick={() => setFooterTopic('Team')}>Team</button></li>
              <li><button type="button" onClick={() => setFooterTopic('Media')}>Media</button></li>
              <li><button type="button" onClick={() => setFooterTopic('ZIVIPLUS for Pharmacy')}>ZIVIPLUS for Pharmacy</button></li>
            </ul>
          </div>

          <div className="dashboard-footer-col">
            <h4 className="dashboard-footer-heading">Support</h4>
            <ul className="dashboard-footer-links">
              <li><button type="button" onClick={() => onNavigate('support')}>Help &amp; Support</button></li>
              <li><button type="button" onClick={() => onNavigate('support')}>Contact Us</button></li>
              <li><button type="button" onClick={() => onNavigate('support')}>Report an Issue</button></li>
              <li><button type="button" onClick={() => onNavigate('support')}>FAQs</button></li>
            </ul>
          </div>

          <div className="dashboard-footer-col">
            <h4 className="dashboard-footer-heading">Legal</h4>
            <ul className="dashboard-footer-links">
              <li><button type="button" onClick={() => setFooterTopic('Terms & Conditions')}>Terms &amp; Conditions</button></li>
              <li><button type="button" onClick={() => setFooterTopic('Cookie Policy')}>Cookie Policy</button></li>
              <li><button type="button" onClick={() => setFooterTopic('Privacy Policy')}>Privacy Policy</button></li>
            </ul>
          </div>

          <div className="dashboard-footer-col">
            <h4 className="dashboard-footer-heading">More from ZIVIPLUS</h4>
            <ul className="dashboard-footer-links">
              <li><button type="button" onClick={scrollToHowItWorks}>How It Works</button></li>
              <li><button type="button" onClick={() => onNavigate('upload-rx')}>Upload Prescription</button></li>
              <li><button type="button" onClick={() => onNavigate('medicines')}>Order Medicines</button></li>
              <li><button type="button" onClick={() => onNavigate('orders')}>Track Order</button></li>
              <li><button type="button" onClick={() => setFooterTopic('Safe & Secure')}>Safe &amp; Secure</button></li>
            </ul>
          </div>

          <div className="dashboard-footer-connect-col">
            <div>
              <h4 className="dashboard-footer-heading">Follow Us</h4>
              <SocialBrandLinks
                className="dashboard-footer-socials"
                size={19}
                idPrefix="follow"
                onSelectPlatform={() => setFooterTopic('Follow ZIVIPLUS')}
              />
            </div>

            <div className="dashboard-footer-app-block">
              <h4 className="dashboard-footer-heading">Download Our App</h4>
              <div className="dashboard-store-row dashboard-footer-store-row">
                {renderAppStoreBtn(true)}
                {renderPlayStoreBtn(true)}
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* Mobile App Info Dialog (shown when store listing URLs are not configured yet) */}
      {appModalPlatform && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dashboard-app-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAppModalPlatform(null);
          }}
        >
          <div className="modal-dialog" style={{ maxWidth: 440 }}>
            <div className="modal-header">
              <h3 id="dashboard-app-modal-title" className="modal-title">
                {appModalPlatform === 'google-play' ? 'ZIVIPLUS for Android' : 'ZIVIPLUS for iOS'}
              </h3>
              <button
                type="button"
                className="modal-close-btn"
                aria-label="Close app download dialog"
                onClick={() => setAppModalPlatform(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div style={{ padding: '12px 0 4px', fontSize: 13.5, lineHeight: 1.55, color: 'var(--color-text-secondary)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                <CheckCircle2 size={20} color="var(--color-primary)" />
                <strong style={{ color: 'var(--color-text-primary)', fontSize: 14 }}>
                  ZIVIPLUS Customer Mobile App
                </strong>
              </div>
              <p style={{ margin: '0 0 12px' }}>
                {appModalPlatform === 'google-play'
                  ? 'Upload prescriptions from your camera, approve estimates with one tap, and follow live courier tracking on Android.'
                  : 'The iOS App Store release is currently being finalized. In the meantime, enjoy the full ZIVIPLUS pharmacy experience right here on mobile web.'}
              </p>
              <button
                type="button"
                className="btn-primary"
                style={{ width: '100%' }}
                onClick={() => setAppModalPlatform(null)}
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Footer Topic Info Dialog */}
      {footerTopic && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dashboard-footer-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setFooterTopic(null);
          }}
        >
          <div className="modal-dialog" style={{ maxWidth: 440 }}>
            <div className="modal-header">
              <h3 id="dashboard-footer-modal-title" className="modal-title">
                {footerTopic}
              </h3>
              <button
                type="button"
                className="modal-close-btn"
                aria-label="Close information dialog"
                onClick={() => setFooterTopic(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div style={{ padding: '12px 0 4px', fontSize: 13.5, lineHeight: 1.6, color: 'var(--color-text-secondary)' }}>
              <p style={{ margin: '0 0 14px' }}>
                ZIVIPLUS connects you with licensed local retail pharmacies under strict prescription verification, transparent itemized quotations, and verified doorstep delivery.
              </p>
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="button"
                  className="btn-outline"
                  style={{ flex: 1 }}
                  onClick={() => {
                    setFooterTopic(null);
                    onNavigate('support');
                  }}
                >
                  Contact Support
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ flex: 1 }}
                  onClick={() => setFooterTopic(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default Dashboard;
