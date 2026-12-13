import { routeStatus, isSearching } from '../../../shared-assets/PrescriptionRoute';
import React, { useState } from 'react';
import type { Order, NavItem } from '../types';
import {
  CheckCircle2,
  Clock,
  ArrowRight,
  FileText,
  FileUp,
  MapPin,
  Building2,
  Copy,
  Check,
  ShieldCheck,
  House,
  Truck,
  Phone,
} from '../components/Icons';

export interface PrescriptionSuccessProps {
  order: Order | null;
  onNavigate: (nav: NavItem, param?: string) => void;
  onUploadAnother: () => void;
}

export const PrescriptionSuccess: React.FC<PrescriptionSuccessProps> = ({
  order,
  onNavigate,
  onUploadAnother,
}) => {
  const [copied, setCopied] = useState(false);

  const publicId = order?.publicId || 'MG-2A58321E';
  const createdAtFormatted = order?.createdAt
    ? new Date(order.createdAt).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      })
    : new Date().toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });

  const address = order?.address;
  const addressDisplay = address
    ? [address.label ? `${address.label}:` : '', address.line1, address.area, address.city, address.postalCode ? `PIN: ${address.postalCode}` : '']
        .filter(Boolean)
        .join(' ')
    : 'Home: VKK Menon Road Ward 52 Coimbatore PIN: 641001';

  const fileName = order?.files?.[0]?.originalName || 'Doctor Prescription Attached';
  const fileSize = order?.files?.[0]?.size
    ? `${(order.files[0].size / 1024).toFixed(1)} KB`
    : '';

  const handleCopyId = () => {
    if (!publicId) return;
    try {
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(publicId);
      } else {
        const input = document.createElement('input');
        input.value = publicId;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="prescription-success-page" style={{ width: '100%', margin: 0, paddingBottom: 32 }}>
      {/* 1. Page Header Row (Standard across ZIVIPLUS pages) */}
      <div className="page-header-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div>
          <h1 className="page-heading" style={{ margin: '0 0 4px', fontSize: 24, fontWeight: 800 }}>
            Prescription Submitted Successfully
          </h1>
          <p className="page-subheading" style={{ margin: 0, fontSize: 13, color: 'var(--color-text-secondary)' }}>
            Your request has been sent for pharmacy review.
          </p>
        </div>
      </div>

      {/* 2. Hero Success Confirmation Banner (Spans full page width, no dark side gaps) */}
      <div
        className="themed-card"
        style={{
          padding: '24px 28px',
          borderRadius: 16,
          marginBottom: 18,
          position: 'relative',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 20,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, flex: 1, minWidth: 0 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #10B981, #059669)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#FFFFFF',
              boxShadow: '0 6px 18px rgba(16, 185, 129, 0.35)',
              flexShrink: 0,
            }}
          >
            <CheckCircle2 size={32} strokeWidth={2.4} />
          </div>
          <div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '3px 10px',
                borderRadius: 20,
                backgroundColor: 'rgba(16, 185, 129, 0.12)',
                color: '#10B981',
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: '0.4px',
                textTransform: 'uppercase',
                marginBottom: 6,
              }}
            >
              <ShieldCheck size={12} />
              <span>Prescription Upload Successful</span>
            </div>
            <h2 style={{ margin: '0 0 6px', fontSize: 22, fontWeight: 800, color: 'var(--color-text-primary)' }}>
              Your Prescription Has Been Submitted!
            </h2>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.5, maxWidth: 640 }}>
              A pharmacy serving your address will review your prescription and check stock. You can review the quotation before payment.
            </p>
          </div>
        </div>

        {/* Reference ID & Current Status Pill on right side */}
        <div
          className="themed-surface-box"
          style={{
            padding: '12px 20px',
            borderRadius: 14,
            display: 'flex',
            alignItems: 'center',
            gap: 20,
            flexShrink: 0,
          }}
        >
          <div>
            <span style={{ display: 'block', fontSize: 10.5, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: 700, marginBottom: 2 }}>
              Request Reference ID
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 16, fontWeight: 800, fontFamily: 'monospace', color: 'var(--color-text-primary)', letterSpacing: 0.5 }}>
                {publicId}
              </span>
              <button
                type="button"
                onClick={handleCopyId}
                style={{
                  background: 'transparent',
                  border: '1px solid var(--color-border)',
                  borderRadius: 6,
                  padding: '3px 8px',
                  fontSize: 11,
                  color: copied ? 'var(--color-primary)' : 'var(--color-text-secondary)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
                title="Copy Request ID"
              >
                {copied ? <Check size={11} color="var(--color-primary)" /> : <Copy size={11} />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          <div style={{ borderLeft: '1px solid var(--color-border)', paddingLeft: 18 }}>
            <span style={{ display: 'block', fontSize: 10.5, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: 700, marginBottom: 4 }}>
              Current Status
            </span>
            <span
              className="status-badge status-pill-amber"
              style={{
                fontSize: 11.5,
                fontWeight: 700,
                padding: '3px 10px',
                borderRadius: 14,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
              }}
            >
              <Clock size={11} />
              <span>{(order && routeStatus(order)) || 'Request received'}</span>
            </span>
          </div>
        </div>
      </div>

      {/* 3. Main Content: 2-Column Responsive Grid (Full width on desktop, 1-col on mobile) */}
      <div className="prescription-success-grid">
        {/* Left Column: Request Details & Action Buttons */}
        <div
          className="themed-card"
          style={{
            padding: '24px 26px',
            borderRadius: 16,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 20,
          }}
        >
          <div>
            <h3 style={{ margin: '0 0 16px', fontSize: 16, fontWeight: 700, color: 'var(--color-text-primary)', display: 'flex', alignItems: 'center', gap: 8 }}>
              <FileText size={18} color="var(--color-primary)" />
              <span>Prescription &amp; Delivery Information</span>
            </h3>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, marginBottom: 14 }}>
              <div className="themed-surface-box" style={{ padding: '12px 14px', borderRadius: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--color-primary)', fontSize: 11, fontWeight: 700, marginBottom: 4 }}>
                  <Clock size={13} />
                  <span>Submitted On</span>
                </div>
                <div style={{ fontSize: 13, color: 'var(--color-text-primary)', fontWeight: 600 }}>
                  {createdAtFormatted}
                </div>
              </div>

              <div className="themed-surface-box" style={{ padding: '12px 14px', borderRadius: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--color-primary)', fontSize: 11, fontWeight: 700, marginBottom: 4 }}>
                  <FileText size={13} />
                  <span>Prescription File</span>
                </div>
                <div style={{ fontSize: 13, color: 'var(--color-text-primary)', fontWeight: 600, wordBreak: 'break-all' }}>
                  {fileName} {fileSize ? <span style={{ fontSize: 11.5, color: 'var(--color-text-muted)', fontWeight: 400 }}>({fileSize})</span> : null}
                </div>
              </div>

              <div className="themed-surface-box" style={{ padding: '12px 14px', borderRadius: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--color-primary)', fontSize: 11, fontWeight: 700, marginBottom: 4 }}>
                  <MapPin size={13} />
                  <span>Delivery Address</span>
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--color-text-primary)', lineHeight: 1.4 }}>
                  {addressDisplay}
                </div>
              </div>

              <div className="themed-surface-box" style={{ padding: '12px 14px', borderRadius: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--color-primary)', fontSize: 11, fontWeight: 700, marginBottom: 4 }}>
                  <Building2 size={13} />
                  <span>Pharmacy Routing</span>
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--color-text-primary)', fontWeight: 500 }}>
                  {order?.preferredPharmacy ? `${order.pharmacyRouting === 'ONLY' ? 'Only' : 'First choice'}: ${order.preferredPharmacy}` : 'Any available pharmacy'}
                </div>
              </div>
            </div>

            {order?.customerNotes ? (
              <div
                className="themed-surface-box"
                style={{
                  padding: '12px 16px',
                  borderRadius: 10,
                  borderLeft: '3px solid var(--color-primary)',
                  marginBottom: 14,
                }}
              >
                <span style={{ display: 'block', fontSize: 11, color: 'var(--color-text-muted)', fontWeight: 700, marginBottom: 3 }}>
                  Your Instructions / Notes
                </span>
                <div style={{ fontSize: 12.5, color: 'var(--color-text-secondary)', fontStyle: 'italic' }}>
                  "{order.customerNotes}"
                </div>
              </div>
            ) : null}
          </div>

          {/* Primary Action Buttons */}
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', paddingTop: 10, borderTop: '1px solid var(--color-border)' }}>
            <button
              type="button"
              className="btn-primary"
              style={{
                padding: '10px 22px',
                fontSize: 13.5,
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
              }}
              onClick={() => onNavigate('request-detail', publicId)}
            >
              <span>Track Request Status</span>
              <ArrowRight size={15} />
            </button>

            <button
              type="button"
              className="btn-outline"
              style={{
                padding: '10px 18px',
                fontSize: 13.5,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
              onClick={onUploadAnother}
            >
              <FileUp size={15} />
              <span>Upload Another</span>
            </button>

            <button
              type="button"
              className="btn-outline"
              style={{
                padding: '10px 18px',
                fontSize: 13.5,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
              onClick={() => onNavigate('dashboard')}
            >
              <House size={15} />
              <span>Dashboard</span>
            </button>
          </div>
        </div>

        {/* Right Column: Visual Progress Stepper & Transparent Guarantees */}
        <div
          className="themed-card"
          style={{
            padding: '24px 26px',
            borderRadius: 16,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 18,
          }}
        >
          <div>
            <h3 style={{ margin: '0 0 6px', fontSize: 16, fontWeight: 700, color: 'var(--color-text-primary)', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Clock size={18} color="var(--color-primary)" />
              <span>What Happens Next?</span>
            </h3>
            <p style={{ margin: '0 0 16px', fontSize: 12.5, color: 'var(--color-text-secondary)', lineHeight: 1.45 }}>
              ZIVIPLUS ensures every prescription is verified for clinical safety and genuine stock availability before dispensing:
            </p>

            {/* Lifecycle Steps */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 10, backgroundColor: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.25)' }}>
                <div style={{ width: 28, height: 28, borderRadius: '50%', backgroundColor: '#10B981', color: '#FFF', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Check size={16} strokeWidth={2.4} />
                </div>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text-primary)' }}>1. Request received</div>
                  <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)' }}>{order?.acceptsAlternatives ? 'Alternatives allowed for review' : 'Exact medicines only'}</div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 10, backgroundColor: 'rgba(245, 158, 11, 0.08)', border: '1px solid rgba(245, 158, 11, 0.3)' }}>
                <div style={{ width: 28, height: 28, borderRadius: '50%', backgroundColor: '#F59E0B', color: '#111', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Clock size={15} />
                </div>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text-primary)' }}>{order && isSearching(order) ? '2. Pharmacy search' : '2. Pharmacy review'}</div>
                  <div style={{ fontSize: 11.5, color: '#D97706', fontWeight: 600 }}>{order && isSearching(order) ? 'Waiting for an eligible pharmacy to accept' : order?.pharmacyRouting === 'ONLY' ? 'Only your selected pharmacy can fill this request' : 'If stock is unavailable, other pharmacies can accept'}</div>
                </div>
              </div>

              <div className="themed-surface-box" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 10 }}>
                <div style={{ width: 28, height: 28, borderRadius: '50%', backgroundColor: 'var(--color-border)', color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontSize: 12, fontWeight: 700 }}>
                  3
                </div>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-primary)' }}>3. Itemized Quotation Prepared</div>
                  <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)' }}>Review the items and total before payment</div>
                </div>
              </div>

              <div className="themed-surface-box" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 10 }}>
                <div style={{ width: 28, height: 28, borderRadius: '50%', backgroundColor: 'var(--color-border)', color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontSize: 12, fontWeight: 700 }}>
                  4
                </div>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-primary)' }}>4. Delivery</div>
                  <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)' }}>Follow delivery after pickup</div>
                </div>
              </div>
            </div>
          </div>

          {/* Guarantees & Support */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div
              className="medigo-banner medigo-banner--success"
              style={{
                padding: '10px 14px',
                fontSize: 12,
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                borderRadius: 10,
              }}
            >
              <ShieldCheck size={18} style={{ flexShrink: 0 }} />
              <span>
                <strong>Zero Upfront Payment:</strong> No charges applied right now. You inspect and approve the itemized quote before confirming payment.
              </span>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 14px',
                borderRadius: 10,
                backgroundColor: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
                fontSize: 12,
                color: 'var(--color-text-secondary)',
              }}
            >
              <span>Need help or special clinical assistance?</span>
              <button
                type="button"
                className="btn-outline"
                style={{ padding: '5px 12px', fontSize: 11.5, fontWeight: 700 }}
                onClick={() => onNavigate('support')}
              >
                Contact Support
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PrescriptionSuccess;
