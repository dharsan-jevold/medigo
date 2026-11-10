import React, { useState, useMemo, useRef } from 'react';
import type { NavItem, Address } from '../types';
import {
  FileUp,
  FileText,
  ShieldCheck,
  Check,
  AlertTriangle,
  ArrowRight,
  Eye,
  X,
  MapPin,
  Camera,
  RotateCcw,
  Building2,
} from '../components/Icons';

export interface UploadPrescriptionProps {
  prescriptionFile: File | null;
  prescriptionPreviewUrl: string;
  prescriptionNotes: string;
  preferredPharmacy?: string;
  prescriptionError: string;
  prescriptionIssueDate?: string;
  isIssueDateUnconfirmed?: boolean;
  selectedAddress?: Address | null;
  onFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveFile: () => void;
  onChangeNotes: (notes: string) => void;
  onChangePreferredPharmacy?: (preferred: string) => void;
  onChangeIssueDate?: (date: string) => void;
  onChangeUnconfirmed?: (unconfirmed: boolean) => void;
  onNavigate: (nav: NavItem) => void;
  onOpenAddressManager?: () => void;
  onGpsLocate?: () => void;
  onSubmitDirect?: () => void;
  busy?: boolean;
  onBack?: () => void;
}

export const UploadPrescription: React.FC<UploadPrescriptionProps> = ({
  prescriptionFile,
  prescriptionPreviewUrl,
  prescriptionNotes,
  preferredPharmacy = '',
  prescriptionError,
  prescriptionIssueDate = '',
  isIssueDateUnconfirmed = false,
  selectedAddress,
  onFileSelect,
  onRemoveFile,
  onChangeNotes,
  onChangePreferredPharmacy,
  onChangeIssueDate,
  onChangeUnconfirmed,
  onNavigate,
  onOpenAddressManager,
  onGpsLocate,
  onSubmitDirect,
  busy = false,
  onBack,
}) => {
  const [showFullPreview, setShowFullPreview] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const activeError = prescriptionError;
  const canProceed = Boolean(prescriptionFile && selectedAddress);

  return (
    <div style={{ width: '100%', maxWidth: 1040, margin: '0 auto' }}>
      <div className="page-header-row" style={{ marginBottom: 16 }}>
        <div>
          <h1 className="page-heading">Upload Doctor's Prescription</h1>
          <p className="page-subheading">
            Submit your prescription directly to MediGo Admin. We will verify your prescription and assign an authorized partner pharmacy for quotations and delivery.
          </p>
        </div>
      </div>

      {/* Workflow Information Notice */}
      <div
        className="medigo-banner medigo-banner--info"
        style={{
          marginBottom: 16,
          display: 'flex',
          alignItems: 'flex-start',
          gap: 12,
        }}
      >
        <ShieldCheck size={20} style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <strong style={{ display: 'block', marginBottom: 2 }}>Centrally Managed Prescription Marketplace</strong>
          <span>
            Prescriptions are submitted directly to MediGo Admin for compliance verification. You may optionally specify a preferred pharmacy partner below. Quotations and deliveries are supervised directly by MediGo.
          </span>
        </div>
      </div>

      {/* Hidden File Inputs */}
      <input
        ref={fileInputRef}
        id="prescriptionFileInput"
        type="file"
        accept="application/pdf,image/jpeg,image/png,image/webp"
        style={{ display: 'none' }}
        onChange={onFileSelect}
      />
      <input
        ref={cameraInputRef}
        id="prescriptionCameraInput"
        type="file"
        accept="image/*"
        capture="environment"
        style={{ display: 'none' }}
        onChange={onFileSelect}
      />

      {/* Upload & Camera Capture Zone */}
      {!prescriptionFile ? (
        <div
          style={{
            border: '2px dashed #93c5aa',
            borderRadius: 16,
            padding: '24px 20px',
            textAlign: 'center',
            backgroundColor: 'var(--color-card)',
            marginBottom: 16,
            transition: 'all 0.2s ease',
          }}
        >
          <FileUp size={36} color="var(--color-primary)" style={{ display: 'block', margin: '0 auto 8px' }} />
          <h3 style={{ margin: '0 0 4px', fontSize: 16, fontWeight: 700, color: 'var(--color-text-primary)' }}>
            Choose Prescription File or Take a Photo
          </h3>
          <p style={{ margin: '0 0 14px', fontSize: 12.5, color: 'var(--color-text-muted)' }}>
            Supports PDF, JPG, PNG or WebP files (up to 10 MB)
          </p>

          <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-primary"
              style={{ width: 'auto', display: 'inline-flex', alignItems: 'center', gap: 8, padding: '8px 18px', fontSize: 13 }}
              onClick={() => fileInputRef.current?.click()}
            >
              <FileUp size={15} />
              <span>Select File / Gallery</span>
            </button>
            <button
              type="button"
              className="btn-outline"
              style={{ width: 'auto', display: 'inline-flex', alignItems: 'center', gap: 8, padding: '8px 18px', fontSize: 13, borderColor: 'var(--color-primary)', color: 'var(--color-primary)' }}
              onClick={() => cameraInputRef.current?.click()}
            >
              <Camera size={15} />
              <span>Take Photo with Camera</span>
            </button>
          </div>
        </div>
      ) : (
        /* Attachment Preview Card with Replace / Remove controls */
        <div
          style={{
            backgroundColor: 'var(--color-card)',
            border: '1px solid var(--color-border)',
            borderRadius: 14,
            padding: '14px 18px',
            marginBottom: 16,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              {prescriptionPreviewUrl ? (
                <img
                  src={prescriptionPreviewUrl}
                  alt="Rx Preview Thumbnail"
                  style={{ width: 60, height: 60, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--color-border)', cursor: 'pointer' }}
                  onClick={() => setShowFullPreview(true)}
                />
              ) : (
                <div
                  style={{
                    width: 60,
                    height: 60,
                    borderRadius: 8,
                    backgroundColor: 'var(--color-primary-light)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--color-primary)',
                  }}
                >
                  <FileText size={28} />
                </div>
              )}
              <div>
                <strong style={{ fontSize: 14, color: 'var(--color-text-primary)' }}>{prescriptionFile.name}</strong>
                <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 2, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span>{(prescriptionFile.size / 1024).toFixed(1)} KB · {prescriptionFile.type || 'Document'}</span>
                  <span>•</span>
                  <Check size={12} color="var(--color-success-text)" />
                  <span style={{ color: 'var(--color-success-text)', fontWeight: 600 }}>File attached securely</span>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-outline"
                style={{ padding: '6px 14px', fontSize: 12.5, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                onClick={() => setShowFullPreview(true)}
              >
                <Eye size={13} />
                <span>Preview</span>
              </button>
              <button
                type="button"
                className="btn-outline"
                style={{ padding: '6px 14px', fontSize: 12.5, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                onClick={() => fileInputRef.current?.click()}
              >
                <RotateCcw size={13} />
                <span>Replace</span>
              </button>
              <button
                type="button"
                style={{ background: 'none', border: 'none', color: 'var(--color-danger)', fontWeight: 700, fontSize: 13, cursor: 'pointer', padding: '6px 10px' }}
                onClick={onRemoveFile}
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Error Banner */}
      {activeError && (
        <div
          className="error-banner medigo-banner medigo-banner--danger"
          style={{
            marginBottom: 16,
            display: 'flex',
            alignItems: 'flex-start',
            gap: 10,
          }}
        >
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{activeError}</span>
        </div>
      )}

      {/* Delivery Address & GPS Location Section */}
      <div
        style={{
          backgroundColor: 'var(--color-card)',
          border: '1px solid var(--color-border)',
          borderRadius: 14,
          padding: '18px 22px',
          marginBottom: 16,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 10 }}>
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: 'var(--color-text-primary)' }}>
            1. Customer Delivery Address &amp; GPS Location
          </h3>
          <div style={{ display: 'flex', gap: 8 }}>
            {onGpsLocate && (
              <button
                type="button"
                className="btn-outline"
                style={{ padding: '6px 12px', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 5, borderColor: 'var(--color-primary)', color: 'var(--color-primary)' }}
                onClick={onGpsLocate}
              >
                <MapPin size={13} />
                <span>Use Current GPS Location</span>
              </button>
            )}
            {onOpenAddressManager && (
              <button
                type="button"
                className="btn-outline"
                style={{ padding: '6px 12px', fontSize: 12 }}
                onClick={onOpenAddressManager}
              >
                Manage Addresses
              </button>
            )}
          </div>
        </div>

        {selectedAddress ? (
          <div className="themed-surface-box" style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 12 }}>
            <MapPin size={20} color="var(--color-primary)" style={{ flexShrink: 0 }} />
            <div>
              <strong style={{ fontSize: 13.5, color: 'var(--color-text-primary)' }}>{selectedAddress.label || 'Delivery Address'} · {selectedAddress.area}, {selectedAddress.city}</strong>
              <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 2 }}>
                {selectedAddress.line1}{selectedAddress.postalCode ? `, PIN: ${selectedAddress.postalCode}` : ''}
                {selectedAddress.latitude && selectedAddress.longitude ? ` · GPS: ${Number(selectedAddress.latitude).toFixed(4)}, ${Number(selectedAddress.longitude).toFixed(4)}` : ''}
              </div>
            </div>
          </div>
        ) : (
          <div className="medigo-banner medigo-banner--warning">
            No delivery address selected. Please click "Manage Addresses" or "Use Current GPS Location" above to set your delivery address.
          </div>
        )}
      </div>

      {/* Preferred Medical Shop & Special Instructions Section */}
      <div
        style={{
          backgroundColor: 'var(--color-card)',
          border: '1px solid var(--color-border)',
          borderRadius: 14,
          padding: '18px 22px',
          marginBottom: 20,
        }}
      >
        <h3 style={{ margin: '0 0 6px', fontSize: 15, fontWeight: 700, color: 'var(--color-text-primary)' }}>
          2. Preferred Medical Shop &amp; Special Instructions (Optional)
        </h3>
        <p style={{ margin: '0 0 12px', fontSize: 12.5, color: 'var(--color-text-muted)', lineHeight: 1.45 }}>
          Do you have a preferred medical shop or any special instructions? MediGo Admin will review this preference when assigning a partner pharmacy.
        </p>

        <div style={{ marginBottom: 14 }}>
          <label className="form-label" htmlFor="preferredPharmacyInput" style={{ fontSize: 12.5, fontWeight: 600 }}>
            Preferred Medical Shop (Optional)
          </label>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Building2 size={16} color="var(--color-text-secondary)" style={{ flexShrink: 0 }} />
            <input
              id="preferredPharmacyInput"
              type="text"
              className="form-input"
              placeholder="Enter your preferred medical shop name..."
              value={preferredPharmacy}
              onChange={(e) => onChangePreferredPharmacy?.(e.target.value)}
              style={{ width: '100%', padding: '8px 12px', fontSize: 13.5 }}
            />
          </div>
          <small style={{ color: 'var(--color-text-muted)', fontSize: 12, marginTop: 4, display: 'block' }}>
            Example: ABC Medicals.
          </small>
        </div>

        <div>
          <label className="form-label" style={{ fontSize: 12.5, fontWeight: 600 }}>
            Special Dispensing Notes / Instructions
          </label>
          <textarea
            className="form-input"
            rows={3}
            placeholder="e.g. Please deliver for 30 days supply; call me if specific brand is out of stock…"
            value={prescriptionNotes}
            onChange={(e) => onChangeNotes(e.target.value)}
            style={{ width: '100%', padding: '10px 12px', fontSize: 13.5 }}
          />
        </div>
      </div>

      {/* Action Row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', paddingBottom: 28 }}>
        <button
          type="button"
          className="btn-outline"
          style={{ padding: '10px 20px', fontSize: 13.5 }}
          onClick={() => {
            if (onBack) {
              onBack();
            } else if (typeof window !== 'undefined' && window.history.length > 1) {
              window.history.back();
            } else {
              onNavigate(preferredPharmacy ? 'pharmacies' : 'dashboard');
            }
          }}
        >
          Back
        </button>

        <div style={{ display: 'flex', gap: 12 }}>
          <button
            type="button"
            className="btn-primary"
            style={{ width: 'auto', padding: '11px 28px', display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 700 }}
            disabled={!canProceed || busy}
            onClick={onSubmitDirect || (() => onNavigate('request-review'))}
          >
            <span>{busy ? 'Submitting to Admin…' : 'Submit Prescription'}</span>
            <ArrowRight size={15} />
          </button>
        </div>
      </div>

      {/* Full Size Document Preview Modal */}
      {showFullPreview && prescriptionFile && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.75)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: 20,
          }}
          onClick={() => setShowFullPreview(false)}
        >
          <div
            style={{
              backgroundColor: 'var(--color-card)',
              borderRadius: 16,
              maxWidth: 720,
              width: '100%',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--color-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <strong style={{ fontSize: 15, color: 'var(--color-text-primary)' }}>Prescription Document Preview</strong>
                <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{prescriptionFile.name}</div>
              </div>
              <button
                type="button"
                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: 'var(--color-text-muted)' }}
                onClick={() => setShowFullPreview(false)}
              >
                <X size={20} color="currentColor" />
              </button>
            </div>

            <div style={{ padding: 20, overflowY: 'auto', display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 300, background: 'var(--color-surface)' }}>
              {prescriptionPreviewUrl ? (
                <img
                  src={prescriptionPreviewUrl}
                  alt="Full Prescription Preview"
                  style={{ maxWidth: '100%', maxHeight: '65vh', objectFit: 'contain', borderRadius: 8 }}
                />
              ) : (
                <div style={{ textAlign: 'center', padding: 40 }}>
                  <FileText size={48} color="#38bdf8" style={{ margin: '0 auto 12px' }} />
                  <strong style={{ display: 'block', fontSize: 15, color: 'var(--color-text-primary)' }}>{prescriptionFile.name}</strong>
                  <span style={{ fontSize: 13, color: 'var(--color-text-muted)', display: 'block', marginTop: 4 }}>
                    PDF document ready for upload ({(prescriptionFile.size / 1024).toFixed(1)} KB)
                  </span>
                </div>
              )}
            </div>

            <div style={{ padding: '12px 20px', borderTop: '1px solid var(--color-border)', background: 'var(--color-surface)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                Document: {prescriptionFile.name} ({(prescriptionFile.size / 1024).toFixed(1)} KB)
              </span>
              <button type="button" className="btn-primary" style={{ padding: '6px 16px', fontSize: 13 }} onClick={() => setShowFullPreview(false)}>
                Done Checking
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UploadPrescription;
