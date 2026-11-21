import React from 'react';
import pharmacyShopIcon from '../assets/pharmacy-shop.png';
import deliveryTruckExact from '../assets/delivery-truck-exact.png';
import cartoonDeliveryGuyImg from '../assets/cartoon-delivery-guy-transparent.png';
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
  Pill,
  FileUp,
  Truck,
  Package,
  MapPin,
  ShieldCheck,
  Phone,
  Clock,
  ArrowRight,
  Thermometer,
  Wind,
  Activity,
  Heart,
  Bandage,
  Sparkles,
  AlertTriangle,
  RotateCcw,
  NavShopIcon,
} from '../components/Icons';
import { MedigoAnimatedMascot } from '../components/MedigoAnimatedMascot';

export interface DashboardProps {
  name?: string;
  orders?: Order[];
  isAuthenticated?: boolean;
  pharmacies?: Pharmacy[];
  selectedPharmacy?: Pharmacy;
  selectedAddress?: Address | null;
  onNavigate: (nav: NavItem) => void;
  onSelectCategory?: (category: string) => void;
  onOpenAddressManager: () => void;
  onReviewEstimate: (order: Order) => void;
  onProceedToPayment?: (order: Order) => void;
  onTrackOrder: (order: Order) => void;
  onSetPreferredPharmacy?: (pharmacyName: string) => void;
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
}) => {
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
  const pendingEstimate = isAuthenticated
    ? activeOrders.find((o) => isAwaitingCustomerQuotationReview(o) || needsCustomerPayment(o)) || null
    : (activeOrders.find((o) => isAwaitingCustomerQuotationReview(o) || needsCustomerPayment(o)) || SAMPLE_ORDERS[0]);
  const pendingClarification = isAuthenticated
    ? activeOrders.find((o) =>
        (o.clarificationRequired || o.status === 'NEEDS_DETAILS' || (o as any).prescriptionVerificationStatus === 'VERIFICATION_REQUIRED') &&
        (o as any).prescriptionVerificationStatus !== 'REJECTED'
      ) || null
    : (activeOrders.find((o) => o.clarificationRequired || o.status === 'NEEDS_DETAILS') || SAMPLE_ORDERS[1]);
  const inDeliveryOrder = activeOrders.find((o) => isOrderTrackable(o) && o.status !== 'DELIVERED');
  const recentOrdersList = activeOrders.slice(0, 2);

  return (
    <div>
      {/* Healthcare Hero Banner */}
      <div className="dashboard-hero-card">
        <div className="dashboard-hero-content">
          <div className="dashboard-hero-tag">
            <ShieldCheck size={13} />
            <span>LICENSED MEDICINE DISPENSING PLATFORM</span>
          </div>
          <h1 className="dashboard-hero-title">Your health, delivered with care.</h1>
          <p className="dashboard-hero-desc">
            Connect directly with verified local pharmacies, submit doctor prescriptions, review itemized estimates, and track doorstep deliveries in real time.
          </p>
          <div className="dashboard-hero-btn-row">
            <button type="button" className="hero-btn-light" onClick={() => onNavigate('pharmacies')}>
              <NavShopIcon size={16} />
              <span>Partner Pharmacies</span>
            </button>
            <button type="button" className="hero-btn-ghost" onClick={() => onNavigate('upload-rx')}>
              <FileUp size={16} />
              <span>Upload Prescription</span>
            </button>
          </div>
        </div>
        <div className="dashboard-hero-mascot">
          <MedigoAnimatedMascot className="hero-mascot-img" />
        </div>
      </div>

      {/* TWO-COLUMN DASHBOARD HIERARCHY */}
      <div className="dashboard-two-column">
        {/* Left Column: Action Alerts, Live Delivery, Categories */}
        <div className="dashboard-left-col">
          {/* CRITICAL ATTENTION: Estimate Ready for Approval Alert */}
          {pendingEstimate && (
            <div className="action-alert-card action-alert-warning">
              <div className="alert-card-left">
                <div className="alert-card-icon-box warning">
                  <AlertTriangle size={20} />
                </div>
                <div>
                  <div className="alert-header-row">
                    <h3 className="alert-title">
                      {needsCustomerPayment(pendingEstimate)
                        ? `Payment Required · ${pendingEstimate.publicId}`
                        : `Estimate Ready for Approval · ${pendingEstimate.publicId}`}
                    </h3>
                    <span className="alert-badge amber">
                      {pendingEstimate.status === 'PAYMENT_FAILED'
                        ? 'Retry Payment'
                        : needsCustomerPayment(pendingEstimate)
                        ? 'Awaiting Payment'
                        : 'Awaiting Approval'}
                    </span>
                  </div>
                  <p className="alert-desc">
                    Estimate of ₹{Number(pendingEstimate.finalTotal || pendingEstimate.customerPayable || pendingEstimate.estimates?.[0]?.customerTotal || pendingEstimate.estimates?.[0]?.total || 0).toFixed(2)} ready from {pendingEstimate.pharmacyAssignments?.[0]?.pharmacy?.name || 'Partner Pharmacy'}.
                  </p>
                </div>
              </div>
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
                <span>{pendingEstimate.status === 'PAYMENT_FAILED' ? 'Retry Payment' : needsCustomerPayment(pendingEstimate) ? 'Proceed to Payment' : 'Review Estimate'}</span>
                <ArrowRight size={14} />
              </button>
            </div>
          )}

          {/* CRITICAL ATTENTION: Prescription Clarification Required Alert */}
          {pendingClarification && (
            <div className="action-alert-card action-alert-danger">
              <div className="alert-card-left">
                <div className="alert-card-icon-box danger">
                  <AlertTriangle size={20} />
                </div>
                <div>
                  <div className="alert-header-row">
                    <h3 className="alert-title">
                      Prescription Clarification Required · {pendingClarification.publicId}
                    </h3>
                    <span className="alert-badge red">Clarification Required</span>
                  </div>
                  <p className="alert-desc">
                    Doctor stamp missing or page blurry. Please re-upload a clear prescription slip.
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="btn-alert-action red"
                onClick={() => onNavigate('upload-rx')}
              >
                <FileUp size={14} />
                <span>Upload Clear Prescription</span>
              </button>
            </div>
          )}

          {/* LIVE MEDICINE DELIVERY TRACKER */}
          {inDeliveryOrder && (
            <div className="live-delivery-card">
              <div className="live-delivery-header">
                <div className="live-delivery-title-group">
                  <div className="live-delivery-icon-box" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <img src={deliveryTruckExact} alt="Delivery Truck" style={{ width: 22, height: 14, objectFit: 'contain' }} />
                  </div>
                  <div>
                    <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: 'var(--color-text-primary)' }}>
                      Live Medicine Delivery · {inDeliveryOrder.publicId}
                    </h3>
                    <span style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                      Partner Pharmacy: {inDeliveryOrder.pharmacyAssignments?.[0]?.pharmacy?.name || 'Wellness Forever'} · Destined to {selectedAddress?.area || 'Mettupatti'}
                    </span>
                  </div>
                </div>
                <span className="status-badge">
                  {inDeliveryOrder.status === 'IN_DELIVERY'
                    ? 'Out for Delivery'
                    : inDeliveryOrder.deliveryAssignments?.[0]?.partner
                    ? 'Delivery Partner Assigned'
                    : 'Finding a Delivery Partner'}
                </span>
              </div>

              {/* 5-step progress pipeline */}
              <div className="live-pipeline-track">
                {['CONFIRMED', 'PREPARING', 'READY', 'IN_DELIVERY', 'DELIVERED'].map((st) => {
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
                  const isDone = currentRank >= (ranks[st] || 1);
                  return <div key={st} className={`live-pipeline-bar ${isDone ? 'completed' : ''}`} />;
                })}
              </div>

              <div className="live-delivery-footer">
                <div className="live-rider-detail">
                  <Phone size={14} color="var(--color-primary)" />
                  <span>
                    {inDeliveryOrder.deliveryAssignments?.[0]?.partner
                      ? `Rider: ${inDeliveryOrder.deliveryAssignments[0].partner.name} (${inDeliveryOrder.deliveryAssignments[0].partner.phone})${inDeliveryOrder.deliveryAssignments[0].partner.vehicle ? ` · ${inDeliveryOrder.deliveryAssignments[0].partner.vehicle}` : ''}`
                      : 'Finding a Delivery Partner'}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn-outline"
                  style={{ padding: '6px 14px', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  onClick={() => onTrackOrder(inDeliveryOrder)}
                >
                  <span>View Live Tracking</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>
          )}

          {/* OUR PARTNER MEDICAL SHOPS SECTION (INFORMATIONAL ONLY) */}
          <div className="dashboard-partner-section">
            <div className="dashboard-partner-header">
              <div>
                <div className="dashboard-partner-heading">
                  <Building2 size={18} color="var(--color-primary)" />
                  <h2>Our Partner Medical Shops</h2>
                  <span className="dashboard-partner-count">
                    {safePharmacies.length} Business Partners
                  </span>
                </div>
                <p>
                  Verified business partner pharmacies. MediGo Admin centrally reviews all prescriptions and assigns fulfillment.
                </p>
              </div>
              <button
                type="button"
                className="section-card-link dashboard-partner-link"
                onClick={() => onNavigate('pharmacies')}
              >
                <span>View All Partner Shops</span>
                <ArrowRight size={13} />
              </button>
            </div>

            <div className="dashboard-partner-grid">
              {safePharmacies.map((pharm) => (
                <div
                  key={pharm.id}
                  className="dashboard-partner-shop-card themed-card"
                >
                  <div className="dashboard-partner-card-inner">
                    <div className="dashboard-partner-logo" style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: '#E8F5EE', border: '1px solid #D1FAE5', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {pharm.logoUrl ? (
                        <img src={pharm.logoUrl} alt={pharm.name} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                      ) : (
                        <img src={pharmacyShopIcon} alt={pharm.name} style={{ width: 20, height: 20, objectFit: 'contain' }} />
                      )}
                    </div>
                    <div className="dashboard-partner-copy">
                      <h4>{pharm.name}</h4>
                      <div className="dashboard-partner-meta">
                        <MapPin size={12} color="var(--color-primary)" />
                        <span>{pharm.addressLine1 ? `${pharm.addressLine1}, ` : ''}{pharm.area || 'Adyar'}, {pharm.city || 'Chennai'}</span>
                      </div>
                      <div className="dashboard-partner-meta-row">
                        <span className="dashboard-partner-verified">
                          ● Licensed Partner Shop
                        </span>
                        <span className="dashboard-partner-hours">
                          {pharm.operatingHours || '8 AM – 11 PM'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Selected Pharmacy, Recent Orders, Helpline */}
        <div className="dashboard-right-col">
          {/* Selected Pharmacy Quick Summary */}
          <div className="right-summary-card">
            <div className="right-card-header">
              <h4 className="right-card-title">
                <Building2 size={16} color="var(--color-primary)" />
                <span>Dispensing Pharmacy</span>
              </h4>
              <button
                type="button"
                className="section-card-link"
                onClick={() => onNavigate('pharmacies')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
              >
                <RotateCcw size={12} />
                <span>Change</span>
              </button>
            </div>

            <div className="pharmacy-detail-box">
              <div className="pharmacy-name-row">
                <h4 className="pharmacy-main-name">{safePharmacy.name}</h4>
                <span className="pharmacy-license-badge">
                  {safePharmacy.licenseRef || 'State Licensed'}
                </span>
              </div>
              <div className="pharmacy-meta-line">
                <MapPin size={13} color="var(--color-primary)" />
                <span>{safePharmacy.area || 'Adyar'}, Chennai</span>
              </div>
              <div className="pharmacy-meta-line">
                <Clock size={13} color="var(--color-text-secondary)" />
                <span>Operating Hours: {safePharmacy.operatingHours || '8:00 AM – 11:00 PM'}</span>
              </div>
              <div className="pharmacy-meta-line">
                <ShieldCheck size={13} color="var(--color-primary)" />
                <span>{safePharmacy.coverage || 'Express 30-min Delivery Available'}</span>
              </div>
            </div>
          </div>

          {/* Recent Orders Overview */}
          <div className="right-summary-card">
            <div className="right-card-header">
              <h4 className="right-card-title">
                <Package size={16} color="var(--color-primary)" />
                <span>Recent Orders</span>
              </h4>
              <button
                type="button"
                className="section-card-link"
                onClick={() => onNavigate('orders')}
              >
                <span>View History</span>
                <ArrowRight size={12} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {recentOrdersList.length === 0 ? (
                <div style={{ padding: '14px 8px', textAlign: 'center', fontSize: 12.5, color: 'var(--color-text-muted)' }}>
                  No prescription requests yet. Upload a prescription to get started.
                </div>
              ) : recentOrdersList.map((ord) => {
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

                return (
                <div
                  key={ord.id}
                  style={{
                    background: 'var(--color-surface)',
                    border: '1px solid var(--color-border-subtle)',
                    borderRadius: 10,
                    padding: 12,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: 13, color: 'var(--color-primary-dark)' }}>{ord.publicId}</strong>
                    <span className={`status-badge status-${ord.status}`}>{displayStatus}</span>
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--color-text-secondary)' }}>
                    {ord.pharmacyAssignments?.[0]?.pharmacy?.name || 'MediGo Network'} ·{' '}
                    {new Date(ord.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                  </div>
                  <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                    {awaitingQuoteReview ? (
                      <button
                        type="button"
                        className="btn-primary"
                        style={{ flex: 1, padding: '5px 10px', fontSize: 11.5 }}
                        onClick={() => onReviewEstimate(ord)}
                      >
                        Review Estimate
                      </button>
                    ) : awaitingPayment ? (
                      <button
                        type="button"
                        className="btn-primary"
                        style={{ flex: 1, padding: '5px 10px', fontSize: 11.5 }}
                        onClick={() => (onProceedToPayment ? onProceedToPayment(ord) : onReviewEstimate(ord))}
                      >
                        {ord.status === 'PAYMENT_FAILED' ? 'Retry Payment' : 'Proceed to Payment'}
                      </button>
                    ) : canTrack ? (
                      <button
                        type="button"
                        className="btn-primary"
                        style={{ flex: 1, padding: '5px 10px', fontSize: 11.5, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}
                        onClick={() => onTrackOrder(ord)}
                      >
                        <img src={deliveryTruckExact} alt="Track" style={{ width: 14, height: 9, objectFit: 'contain' }} />
                        <span>Track</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn-outline"
                        style={{ flex: 1, padding: '5px 10px', fontSize: 11.5, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}
                        onClick={() => onNavigate('requests')}
                      >
                        View Request
                      </button>
                    )}
                  </div>
                </div>
                );
              })}
            </div>
          </div>

          {/* 24/7 Patient Helpline */}
          <div className="right-summary-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div className="dashboard-helpline-icon">
                <Phone size={18} />
              </div>
              <div>
                <h4 className="dashboard-helpline-title">24/7 Patient Helpline</h4>
                <p className="dashboard-helpline-desc">Questions regarding prescription or delivery?</p>
              </div>
            </div>
            <div style={{ marginTop: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <a href="tel:+914440008000" className="dashboard-helpline-phone">
                +91 44 4000 8000
              </a>
              <button
                type="button"
                className="btn-outline"
                style={{ padding: '4px 10px', fontSize: 11.5 }}
                onClick={() => onNavigate('support')}
              >
                Get Support
              </button>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
};

export default Dashboard;
