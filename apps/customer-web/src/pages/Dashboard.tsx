import React from 'react';
import type { Order, Pharmacy, Address, NavItem } from '../types';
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
} from '../components/Icons';
import { MedigoAnimatedMascot } from '../components/MedigoAnimatedMascot';

export interface DashboardProps {
  name?: string;
  orders?: Order[];
  pharmacies?: Pharmacy[];
  selectedPharmacy?: Pharmacy;
  selectedAddress?: Address | null;
  onNavigate: (nav: NavItem) => void;
  onSelectCategory: (category: string) => void;
  onOpenAddressManager: () => void;
  onReviewEstimate: (order: Order) => void;
  onTrackOrder: (order: Order) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  orders = [],
  pharmacies = [],
  selectedPharmacy,
  selectedAddress,
  onNavigate,
  onSelectCategory,
  onReviewEstimate,
  onTrackOrder,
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
  // Use active user orders if available, falling back to sample orders to keep the rich dashboard structure intact
  const activeOrders = safeOrders.length > 0 ? safeOrders : SAMPLE_ORDERS;
  const pendingEstimate = activeOrders.find((o) => o.status === 'ESTIMATED') || SAMPLE_ORDERS[0];
  const pendingClarification = activeOrders.find((o) => o.clarificationRequired || o.status === 'NEEDS_DETAILS') || SAMPLE_ORDERS[1];
  const inDeliveryOrder = activeOrders.find((o) => ['IN_DELIVERY', 'READY', 'PREPARING'].includes(o.status)) || SAMPLE_ORDERS[2];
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
              <Building2 size={16} />
              <span>Choose Pharmacy</span>
            </button>
            <button type="button" className="hero-btn-ghost" onClick={() => onNavigate('medicines')}>
              <Pill size={16} />
              <span>Search Medicines</span>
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
                      Estimate Ready for Approval · {pendingEstimate.publicId}
                    </h3>
                    <span className="alert-badge amber">Awaiting Approval</span>
                  </div>
                  <p className="alert-desc">
                    Estimate of ₹{pendingEstimate.estimates?.[0]?.total || '205.00'} ready from {pendingEstimate.pharmacyAssignments?.[0]?.pharmacy?.name || 'Apollo Pharmacy'}.
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="btn-alert-action amber"
                onClick={() => onReviewEstimate(pendingEstimate)}
              >
                <span>Review Estimate</span>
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
                    <h3 className="alert-title" style={{ color: '#202824' }}>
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
                  <div className="live-delivery-icon-box">
                    <Truck size={20} />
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
                <span className="status-badge status-IN_DELIVERY">Out for Delivery</span>
              </div>

              {/* 5-step progress pipeline */}
              <div className="live-pipeline-track">
                {['CONFIRMED', 'PREPARING', 'READY', 'IN_DELIVERY', 'DELIVERED'].map((st) => {
                  const ranks: Record<string, number> = { CONFIRMED: 1, PREPARING: 2, READY: 3, IN_DELIVERY: 4, DELIVERED: 5 };
                  const currentRank = ranks[inDeliveryOrder.status] || 4;
                  const isDone = currentRank >= (ranks[st] || 1);
                  return <div key={st} className={`live-pipeline-bar ${isDone ? 'completed' : ''}`} />;
                })}
              </div>

              <div className="live-delivery-footer">
                <div className="live-rider-detail">
                  <Phone size={14} color="var(--color-primary)" />
                  <span>
                    Rider: {inDeliveryOrder.deliveryAssignments?.[0]?.partner?.name || 'Sanjay Kumar'}{' '}
                    ({inDeliveryOrder.deliveryAssignments?.[0]?.partner?.phone || '+91 98401 44320'}) ·{' '}
                    {inDeliveryOrder.deliveryAssignments?.[0]?.partner?.vehicle || 'Two-Wheeler (TN-07-CD-4921)'}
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

          {/* Browse Medicine Categories */}
          <div className="category-section-card">
            <div className="section-card-header">
              <h3 className="section-card-title">Browse Medicine Categories</h3>
              <button
                type="button"
                className="section-card-link"
                onClick={() => {
                  onSelectCategory('All');
                  onNavigate('medicines');
                }}
              >
                <span>View All Catalogue</span>
                <ArrowRight size={13} />
              </button>
            </div>

            <div className="category-grid-container">
              {[
                { name: 'Fever & Pain Relief', icon: <Thermometer size={18} /> },
                { name: 'Cold & Cough', icon: <Wind size={18} /> },
                { name: 'Digestive Care', icon: <Activity size={18} /> },
                { name: 'First Aid', icon: <Bandage size={18} /> },
                { name: 'Vitamins & Supplements', icon: <Sparkles size={18} /> },
                { name: 'Personal Care', icon: <Heart size={18} /> },
                { name: 'Cardiac Care', icon: <Activity size={18} /> },
                { name: 'Other Medicines', icon: <Pill size={18} /> },
              ].map((catItem) => (
                <div
                  key={catItem.name}
                  className="category-pill-card"
                  onClick={() => {
                    onSelectCategory(catItem.name);
                    onNavigate('medicines');
                  }}
                >
                  <div className="category-pill-icon">{catItem.icon}</div>
                  <span className="category-pill-name">{catItem.name}</span>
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
              {recentOrdersList.map((ord) => (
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
                    <span className={`status-badge status-${ord.status}`}>{ord.status.replaceAll('_', ' ')}</span>
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--color-text-secondary)' }}>
                    {ord.pharmacyAssignments?.[0]?.pharmacy?.name || 'Apollo Pharmacy'} ·{' '}
                    {new Date(ord.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                  </div>
                  <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                    {ord.status === 'ESTIMATED' ? (
                      <button
                        type="button"
                        className="btn-primary"
                        style={{ flex: 1, padding: '5px 10px', fontSize: 11.5 }}
                        onClick={() => onReviewEstimate(ord)}
                      >
                        Review Estimate
                      </button>
                    ) : ['IN_DELIVERY', 'READY', 'PREPARING'].includes(ord.status) ? (
                      <button
                        type="button"
                        className="btn-primary"
                        style={{ flex: 1, padding: '5px 10px', fontSize: 11.5, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}
                        onClick={() => onTrackOrder(ord)}
                      >
                        <Truck size={12} />
                        <span>Track</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn-outline"
                        style={{ flex: 1, padding: '5px 10px', fontSize: 11.5, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}
                        onClick={() => onNavigate('payments')}
                      >
                        View Receipt
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 24/7 Patient Helpline */}
          <div className="right-summary-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 36, height: 36, borderRadius: 50, background: '#EBF5EE', color: '#146C43', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Phone size={18} />
              </div>
              <div>
                <h4 style={{ margin: 0, fontSize: 13, fontWeight: 600, color: '#202824' }}>24/7 Patient Helpline</h4>
                <p style={{ margin: 0, fontSize: 11.5, color: '#66716B' }}>Questions regarding prescription or delivery?</p>
              </div>
            </div>
            <div style={{ marginTop: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <a href="tel:+914440008000" style={{ fontSize: 13, fontWeight: 600, color: '#146C43', textDecoration: 'none' }}>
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
