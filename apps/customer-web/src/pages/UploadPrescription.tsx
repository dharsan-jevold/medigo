import React, { useState, useRef } from 'react';
import type { NavItem, Address, Pharmacy } from '../types';
import {
  FileUp,
  FileText,
  ShieldCheck,
  Building2,
  Clock,
  Check,
  AlertTriangle,
  Eye,
  X,
  MapPin,
  Camera,
  RotateCcw,
  ChevronRight,
} from '../components/Icons';

export interface UploadPrescriptionProps {
  prescriptionFile: File | null;
  prescriptionPreviewUrl: string;
  prescriptionNotes: string;
  preferredPharmacy?: string;
  selectedPharmacy?: Pharmacy | null;
  prescriptionError: string;
  prescriptionIssueDate?: string;
  isIssueDateUnconfirmed?: boolean;
  selectedAddress?: Address | null;
  onFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveFile: () => void;
  onChangeNotes: (notes: string) => void;
  routingFields: React.ReactNode;
  onChangeIssueDate?: (date: string) => void;
  onChangeUnconfirmed?: (unconfirmed: boolean) => void;
  onChangePharmacy?: () => void;
  onNavigate: (nav: NavItem) => void;
  onOpenAddressManager?: () => void;
  onGpsLocate?: () => void;
  gpsLocating?: boolean;
  onSubmitDirect?: () => void;
  busy?: boolean;
  onBack?: () => void;
}

export const UploadPrescription: React.FC<UploadPrescriptionProps> = ({
  prescriptionFile,
  prescriptionPreviewUrl,
  prescriptionNotes,
  preferredPharmacy = '',
  selectedPharmacy = null,
  prescriptionError,
  prescriptionIssueDate = '',
  isIssueDateUnconfirmed = false,
  selectedAddress,
  onFileSelect,
  onRemoveFile,
  onChangeNotes,
  routingFields,
  onChangeIssueDate,
  onChangeUnconfirmed,
  onChangePharmacy,
  onNavigate,
  onOpenAddressManager,
  onGpsLocate,
  gpsLocating = false,
  onSubmitDirect,
  busy = false,
  onBack,
}) => {
  const [showFullPreview, setShowFullPreview] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const activeError = prescriptionError;
  const canProceed = Boolean(prescriptionFile && selectedAddress);

  const handleDropZoneDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const files = e.dataTransfer?.files;
    if (files && files.length > 0) {
      const syntheticEvent = { target: { files } } as unknown as React.ChangeEvent<HTMLInputElement>;
      onFileSelect(syntheticEvent);
    }
  };

  return (
    <div className="upload-rx-page">
      <div className="upload-rx-header">
        <h1 className="page-heading">Upload Doctor&apos;s Prescription</h1>
      </div>

      {/* Selected Pharmacy Header Card */}
      <div className="upload-rx-banner upload-rx-pharmacy-bar" role="region" aria-label="Selected fulfillment pharmacy">
        <div className="upload-rx-pharmacy-info">
          <span className="upload-rx-banner-icon" aria-hidden="true">
            {selectedPharmacy ? <Building2 size={20} /> : <ShieldCheck size={20} />}
          </span>
          <div>
            <div className="upload-rx-pharmacy-title-row">
              <strong>
                {selectedPharmacy ? selectedPharmacy.name : 'Any Available Partner Pharmacy'}
              </strong>
              <span className="upload-rx-verified-pill">
                {selectedPharmacy
                  ? selectedPharmacy.licenseRef
                    ? `Verified · ${selectedPharmacy.licenseRef}`
                    : 'Verified Partner'
                  : 'First Available'}
              </span>
            </div>
            <span className="upload-rx-pharmacy-meta">
              {selectedPharmacy ? (
                <>
                  {[selectedPharmacy.addressLine1, selectedPharmacy.area, selectedPharmacy.city || 'Chennai'].filter(Boolean).join(', ')}
                  {' · '}
                  <Clock size={12} style={{ verticalAlign: '-1px', marginRight: 3 }} />
                  {selectedPharmacy.operatingHours || '8:00 AM – 10:00 PM'}
                </>
              ) : (
                `First available partner serving ${selectedAddress?.postalCode ? `PIN ${selectedAddress.postalCode}` : 'your address'} will review your Rx.`
              )}
            </span>
          </div>
        </div>
        <button
          type="button"
          className="upload-rx-change-pharmacy-btn"
          onClick={onChangePharmacy || (() => onNavigate('pharmacies'))}
        >
          Change Pharmacy
        </button>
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
          className={`upload-rx-dropzone ${isDragging ? 'is-dragging' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!isDragging) setIsDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(false);
          }}
          onDrop={handleDropZoneDrop}
        >
          <div className="upload-rx-dropzone-badge" aria-hidden="true">
            <FileUp size={24} />
          </div>
          <h3>Choose Prescription File</h3>
          <p>Supports PDF, JPG, PNG or WebP files (up to 10 MB)</p>

          <div className="upload-rx-dropzone-actions">
            <button
              type="button"
              className="upload-rx-btn-solid"
              onClick={() => fileInputRef.current?.click()}
            >
              <FileUp size={16} />
              <span>Select File / Gallery</span>
            </button>
            <button
              type="button"
              className="upload-rx-btn-outline-green"
              onClick={() => cameraInputRef.current?.click()}
            >
              <Camera size={16} />
              <span>Take Photo with Camera</span>
            </button>
          </div>
        </div>
      ) : (
        /* Attachment Preview Card with Replace / Remove controls */
        <div className="upload-rx-card upload-rx-attached-card">
          <div className="upload-rx-attached-row">
            <div className="upload-rx-attached-meta">
              {prescriptionPreviewUrl ? (
                <img
                  src={prescriptionPreviewUrl}
                  alt="Rx Preview Thumbnail"
                  className="upload-rx-thumb"
                  onClick={() => setShowFullPreview(true)}
                />
              ) : (
                <div className="upload-rx-file-badge">
                  <FileText size={24} />
                </div>
              )}
              <div>
                <strong className="upload-rx-file-name">{prescriptionFile.name}</strong>
                <div className="upload-rx-file-sub">
                  <span>{(prescriptionFile.size / 1024).toFixed(1)} KB · {prescriptionFile.type || 'Document'}</span>
                  <span>•</span>
                  <Check size={12} color="var(--color-success-text)" />
                  <span style={{ color: 'var(--color-success-text)', fontWeight: 600 }}>File attached securely</span>
                </div>
              </div>
            </div>

            <div className="upload-rx-attached-btns">
              <button
                type="button"
                className="upload-rx-tool-pill"
                onClick={() => setShowFullPreview(true)}
              >
                <Eye size={13} />
                <span>Preview</span>
              </button>
              <button
                type="button"
                className="upload-rx-tool-pill"
                onClick={() => fileInputRef.current?.click()}
              >
                <RotateCcw size={13} />
                <span>Replace</span>
              </button>
              <button
                type="button"
                className="upload-rx-remove-link"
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

      <div className="upload-rx-grid">
        {/* Left Stack: Delivery Address & Prescription Issue Date */}
        <div className="upload-rx-col-stack">
          <div className="upload-rx-card">
            <div className="upload-rx-card-head">
              <div className="upload-rx-card-title-wrap">
                <span className="upload-rx-card-icon" aria-hidden="true">
                  <MapPin size={18} />
                </span>
                <h3>Delivery Address &amp; Location</h3>
              </div>
              <div className="upload-rx-card-tools">
                {onGpsLocate && (
                  <button
                    type="button"
                    className="upload-rx-tool-pill"
                    disabled={gpsLocating || busy}
                    onClick={onGpsLocate}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <circle cx="12" cy="12" r="7" />
                      <circle cx="12" cy="12" r="2.2" />
                      <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
                    </svg>
                    <span>{gpsLocating ? 'Detecting…' : 'Use Current Location'}</span>
                  </button>
                )}
                {onOpenAddressManager && (
                  <button
                    type="button"
                    className="upload-rx-tool-pill"
                    onClick={onOpenAddressManager}
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M12 20h9" />
                      <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4Z" />
                    </svg>
                    <span>Manage Addresses</span>
                  </button>
                )}
              </div>
            </div>

            {selectedAddress ? (
              <button
                type="button"
                className="upload-rx-address-box"
                onClick={onOpenAddressManager}
                disabled={!onOpenAddressManager}
              >
                <div className="upload-rx-address-info">
                  <strong>
                    {selectedAddress.label || 'Delivery Address'}
                    {[selectedAddress.area, selectedAddress.city].filter(Boolean).length > 0
                      ? ` – ${[selectedAddress.area, selectedAddress.city].filter(Boolean).join(', ')}`
                      : ''}
                  </strong>
                  <span>
                    {selectedAddress.line1}
                    {selectedAddress.postalCode ? `, PIN: ${selectedAddress.postalCode}` : ''}
                    {selectedAddress.latitude && selectedAddress.longitude
                      ? `  •  GPS: ${Number(selectedAddress.latitude).toFixed(4)}, ${Number(selectedAddress.longitude).toFixed(4)}`
                      : ''}
                  </span>
                </div>
                <ChevronRight size={19} className="upload-rx-address-chevron" />
              </button>
            ) : (
              <div className="medigo-banner medigo-banner--warning medigo-banner--compact" style={{ marginBottom: 0 }}>
                No delivery address selected. Click &ldquo;Use Current Location&rdquo; or &ldquo;Manage Addresses&rdquo; above to set your delivery address.
              </div>
            )}
          </div>
        </div>

        {/* Right Card: Pharmacy & Medicine Preferences + Notes */}
        <div className="upload-rx-card">
          <div className="upload-rx-card-head">
            <div className="upload-rx-card-title-wrap">
              <span className="upload-rx-card-icon" aria-hidden="true">
                <FileText size={18} />
              </span>
              <h3>Pharmacy and medicine preferences</h3>
            </div>
          </div>

          <div className="upload-rx-fields">
            {routingFields}
            <div className="upload-rx-notes-wrap">
              <label htmlFor="prescriptionNotesInput" className="upload-rx-notes-label">
                Notes for pharmacist (optional)
              </label>
              <textarea
                id="prescriptionNotesInput"
                className="form-input upload-rx-textarea"
                rows={2}
                maxLength={300}
                placeholder="e.g., Please deliver for 30 days supply; call me if specific brand is out of stock..."
                value={prescriptionNotes}
                onChange={(e) => onChangeNotes(e.target.value.slice(0, 300))}
              />
              <span className="upload-rx-char-count">{prescriptionNotes.length}/300</span>
            </div>
          </div>
        </div>
      </div>

      {/* Action Row */}
      <div className="upload-rx-actions">
        <button
          type="button"
          className="upload-rx-btn-back"
          onClick={() => {
            if (onBack) {
              onBack();
            } else if (typeof window !== 'undefined' && window.history.length > 1) {
              window.history.back();
            } else {
              onNavigate('pharmacies');
            }
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m12 19-7-7 7-7" />
            <path d="M19 12H5" />
          </svg>
          <span>Back</span>
        </button>

        <button
          type="button"
          className="upload-rx-btn-submit"
          disabled={!canProceed || busy}
          onClick={onSubmitDirect || (() => onNavigate('request-review'))}
        >
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z" />
            <path d="m21.854 2.147-10.94 10.939" />
          </svg>
          <span>{busy ? 'Submitting…' : 'Submit Prescription'}</span>
        </button>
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
                  <FileText size={48} color="var(--color-primary)" style={{ margin: '0 auto 12px' }} />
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
