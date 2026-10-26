import React from 'react';
import type { NavItem } from '../types';
import {
  FileUp,
  FileText,
  ShieldCheck,
  Check,
  AlertTriangle,
  ArrowRight,
} from '../components/Icons';

export interface UploadPrescriptionProps {
  prescriptionFile: File | null;
  prescriptionPreviewUrl: string;
  prescriptionNotes: string;
  prescriptionError: string;
  onFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveFile: () => void;
  onChangeNotes: (notes: string) => void;
  onNavigate: (nav: NavItem) => void;
}

export const UploadPrescription: React.FC<UploadPrescriptionProps> = ({
  prescriptionFile,
  prescriptionPreviewUrl,
  prescriptionNotes,
  prescriptionError,
  onFileSelect,
  onRemoveFile,
  onChangeNotes,
  onNavigate,
}) => {
  return (
    <div style={{ width: '100%', margin: 0 }}>
      <div className="page-header-row">
        <div>
          <h1 className="page-heading">Upload Doctor's Prescription</h1>
          <p className="page-subheading">
            Attach a clear digital scan, photo, or PDF prescription for licensed pharmacist verification.
          </p>
        </div>
      </div>

      {/* Explanatory Notice */}
      <div
        style={{
          backgroundColor: '#f0fdf4',
          border: '1px solid #86efac',
          borderRadius: 12,
          padding: 16,
          marginBottom: 20,
          fontSize: 13,
          color: '#166534',
          lineHeight: 1.5,
          display: 'flex',
          alignItems: 'flex-start',
          gap: 10,
        }}
      >
        <ShieldCheck size={18} color="#166534" style={{ flexShrink: 0, marginTop: 2 }} />
        <span>
          <strong>Prescription Requirements:</strong> According to Indian Drugs and Cosmetics Act regulations, Schedule H and X medications require a valid registered medical practitioner prescription. The pharmacist will inspect batch strength and dosage before sending a binding price estimate.
        </span>
      </div>

      {/* Drag and Drop Zone */}
      <div
        style={{
          border: '2px dashed #93c5aa',
          borderRadius: 16,
          padding: '40px 24px',
          textAlign: 'center',
          backgroundColor: '#ffffff',
          marginBottom: 20,
          cursor: 'pointer',
          transition: 'all 0.2s ease',
        }}
        onClick={() => document.getElementById('prescriptionFileInput')?.click()}
      >
        <input
          id="prescriptionFileInput"
          type="file"
          accept="application/pdf,image/jpeg,image/png,image/webp"
          style={{ display: 'none' }}
          onChange={onFileSelect}
        />
        <FileUp size={44} color="var(--color-primary)" style={{ display: 'block', margin: '0 auto 12px' }} />
        <h3 style={{ margin: '0 0 6px', fontSize: 17, fontWeight: 600, color: 'var(--color-text-primary)' }}>
          Click or drag doctor prescription here
        </h3>
        <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--color-text-muted)' }}>
          Supports PDF, JPG, PNG or WebP files (up to 10 MB)
        </p>
        <button
          type="button"
          className="btn-primary"
          style={{ width: 'auto', margin: '0 auto', display: 'inline-flex', alignItems: 'center', gap: 6 }}
        >
          <FileUp size={15} />
          <span>Select File from Computer / Camera</span>
        </button>
      </div>

      {/* Upload Error */}
      {prescriptionError && (
        <div className="error-banner" style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
          <AlertTriangle size={15} />
          <span>{prescriptionError}</span>
        </div>
      )}

      {/* Attachment Preview Card */}
      {prescriptionFile && (
        <div
          style={{
            backgroundColor: '#ffffff',
            border: '1px solid var(--color-border)',
            borderRadius: 14,
            padding: 18,
            marginBottom: 20,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            {prescriptionPreviewUrl ? (
              <img
                src={prescriptionPreviewUrl}
                alt="Rx Thumbnail"
                style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--color-border)' }}
              />
            ) : (
              <div
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 8,
                  backgroundColor: 'var(--color-primary-light)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--color-primary)',
                }}
              >
                <FileText size={26} />
              </div>
            )}
            <div>
              <strong style={{ fontSize: 14, color: 'var(--color-text-primary)' }}>{prescriptionFile.name}</strong>
              <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 2, display: 'flex', alignItems: 'center', gap: 4 }}>
                <span>{(prescriptionFile.size / 1024).toFixed(1)} KB · {prescriptionFile.type} ·</span>
                <Check size={12} color="#15803d" />
                <span style={{ color: '#15803d', fontWeight: 600 }}>Ready for Pharmacist</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            style={{ background: 'none', border: 'none', color: 'var(--color-danger)', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}
            onClick={onRemoveFile}
          >
            Remove File
          </button>
        </div>
      )}

      {/* Customer Notes */}
      <div className="form-group" style={{ marginBottom: 24 }}>
        <label className="form-label">Special Dispensing Notes for Pharmacist (Optional)</label>
        <textarea
          className="form-input"
          rows={3}
          placeholder="e.g. Please deliver for 30 days; call me if specific brand is out of stock…"
          value={prescriptionNotes}
          onChange={(e) => onChangeNotes(e.target.value)}
        />
      </div>

      {/* Action row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <button type="button" className="btn-outline" onClick={() => onNavigate('dashboard')}>
          Cancel
        </button>
        <button
          type="button"
          className="btn-primary"
          style={{ width: 'auto', padding: '10px 24px', display: 'inline-flex', alignItems: 'center', gap: 6 }}
          disabled={!prescriptionFile}
          onClick={() => onNavigate('request-review')}
        >
          <span>Proceed to Request Review</span>
          <ArrowRight size={14} />
        </button>
      </div>
    </div>
  );
};

export default UploadPrescription;

