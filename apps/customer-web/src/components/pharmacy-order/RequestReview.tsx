import React from 'react';
import type { Pharmacy, Address } from '../../types';
import {
  Building2,
  FileText,
  MapPin,
  Clock,
  Truck,
  ShieldCheck,
  RotateCcw,
  ArrowRight,
  MessageCircle,
} from '../Icons';

export interface RequestReviewProps {
  selectedPharmacy: Pharmacy | null;
  prescriptionFile: File | null;
  prescriptionPreviewUrl: string;
  dispensingNotes: string;
  selectedAddress: Address | null;
  isSubmitting?: boolean;
  onEditPharmacy: () => void;
  onEditPrescription: () => void;
  onEditAddress?: () => void;
  onSubmit: () => void;
}

export const RequestReview: React.FC<RequestReviewProps> = ({
  selectedPharmacy,
  prescriptionFile,
  prescriptionPreviewUrl,
  dispensingNotes,
  selectedAddress,
  isSubmitting = false,
  onEditPharmacy,
  onEditPrescription,
  onEditAddress,
  onSubmit,
}) => {
  return (
    <div style={{ maxWidth: 760, margin: '0 auto' }}>
      <div className="page-header-row" style={{ marginBottom: 20 }}>
        <div>
          <h2
            className="page-heading"
            style={{ fontSize: 24, fontWeight: 700, margin: '0 0 6px', color: '#202824' }}
          >
            Review Your Request
          </h2>
          <p className="page-subheading" style={{ margin: 0, fontSize: 14, color: '#66716B' }}>
            Verify your selected fulfillment pharmacy, attached prescription, and dispensing notes before submitting for licensed pharmacist inspection.
          </p>
        </div>
      </div>

      {/* 1. Selected Pharmacy Summary Card */}
      <div
        style={{
          backgroundColor: '#FFFFFF',
          border: '1px solid #D9E2DC',
          borderRadius: 14,
          padding: 20,
          marginBottom: 16,
          boxShadow: '0 1px 3px rgba(32, 40, 36, 0.03)',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 12,
          }}
        >
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: '#146C43',
              letterSpacing: 0.5,
              textTransform: 'uppercase',
            }}
          >
            Fulfilling Pharmacy
          </span>
          <button
            type="button"
            className="btn-link"
            style={{
              background: 'none',
              border: 'none',
              color: '#146C43',
              fontWeight: 700,
              fontSize: 12.5,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '4px 8px',
              borderRadius: 6,
            }}
            onClick={onEditPharmacy}
          >
            <RotateCcw size={13} />
            <span>Edit Pharmacy</span>
          </button>
        </div>

        {selectedPharmacy ? (
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 10,
                backgroundColor: '#ebf5ee',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#146C43',
                flexShrink: 0,
              }}
              aria-hidden="true"
            >
              <Building2 size={22} />
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <strong style={{ fontSize: 16, color: '#202824' }}>{selectedPharmacy.name}</strong>
                <span
                  style={{
                    fontSize: 11,
                    background: '#ecfdf5',
                    color: '#047857',
                    padding: '1px 7px',
                    borderRadius: 4,
                    fontWeight: 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 3,
                  }}
                >
                  <ShieldCheck size={11} />
                  <span>Verified License {selectedPharmacy.licenseRef || 'DL-TN/2024'}</span>
                </span>
              </div>
              <div
                style={{
                  fontSize: 13,
                  color: '#66716B',
                  marginTop: 4,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <MapPin size={12} color="#146C43" />
                  {selectedPharmacy.area}, Chennai, Tamil Nadu
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Clock size={12} color="#8F9A94" />
                  {selectedPharmacy.operatingHours || '8:00 AM – 11:00 PM'}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <p style={{ color: '#C53030', margin: 0, fontSize: 13 }}>
            No pharmacy selected. Please scroll up and choose a fulfillment pharmacy.
          </p>
        )}
      </div>

      {/* 2. Uploaded Prescription Card */}
      <div
        style={{
          backgroundColor: '#FFFFFF',
          border: '1px solid #D9E2DC',
          borderRadius: 14,
          padding: 20,
          marginBottom: 16,
          boxShadow: '0 1px 3px rgba(32, 40, 36, 0.03)',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 12,
          }}
        >
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: '#146C43',
              letterSpacing: 0.5,
              textTransform: 'uppercase',
            }}
          >
            Attached Prescription
          </span>
          <button
            type="button"
            className="btn-link"
            style={{
              background: 'none',
              border: 'none',
              color: '#146C43',
              fontWeight: 700,
              fontSize: 12.5,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '4px 8px',
              borderRadius: 6,
            }}
            onClick={onEditPrescription}
          >
            <RotateCcw size={13} />
            <span>Edit Prescription</span>
          </button>
        </div>

        {prescriptionFile ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            {prescriptionPreviewUrl ? (
              <img
                src={prescriptionPreviewUrl}
                alt="Prescription preview"
                style={{
                  width: 52,
                  height: 52,
                  objectFit: 'cover',
                  borderRadius: 8,
                  border: '1px solid #D9E2DC',
                  flexShrink: 0,
                }}
              />
            ) : (
              <div
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 8,
                  backgroundColor: '#ebf5ee',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#146C43',
                  flexShrink: 0,
                }}
                aria-hidden="true"
              >
                <FileText size={26} />
              </div>
            )}
            <div style={{ minWidth: 0 }}>
              <strong
                style={{
                  fontSize: 14.5,
                  color: '#202824',
                  display: 'block',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  maxWidth: 320,
                }}
              >
                {prescriptionFile.name}
              </strong>
              <div style={{ fontSize: 12, color: '#8F9A94', marginTop: 2 }}>
                {(prescriptionFile.size / 1024).toFixed(1)} KB · {prescriptionFile.type || 'Prescription PDF'}
              </div>
            </div>
          </div>
        ) : (
          <p style={{ color: '#C53030', margin: 0, fontSize: 13 }}>
            No prescription attached. Please scroll up and upload your prescription.
          </p>
        )}
      </div>

      {/* 3. Special Dispensing Notes Card */}
      <div
        style={{
          backgroundColor: '#FFFFFF',
          border: '1px solid #D9E2DC',
          borderRadius: 14,
          padding: 20,
          marginBottom: 16,
          boxShadow: '0 1px 3px rgba(32, 40, 36, 0.03)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
          <MessageCircle size={15} color="#146C43" />
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: '#146C43',
              letterSpacing: 0.5,
              textTransform: 'uppercase',
            }}
          >
            Special Dispensing Notes
          </span>
        </div>
        <p
          style={{
            margin: 0,
            fontSize: 13.5,
            color: dispensingNotes.trim() ? '#202824' : '#8F9A94',
            fontStyle: dispensingNotes.trim() ? 'normal' : 'italic',
            lineHeight: 1.5,
            backgroundColor: '#f8faf9',
            padding: '10px 14px',
            borderRadius: 8,
            border: '1px solid #f1f5f2',
          }}
        >
          {dispensingNotes.trim() ? dispensingNotes : 'No special dispensing notes provided.'}
        </p>
      </div>

      {/* 4. Delivery Address Summary */}
      {selectedAddress && (
        <div
          style={{
            backgroundColor: '#FFFFFF',
            border: '1px solid #D9E2DC',
            borderRadius: 14,
            padding: 20,
            marginBottom: 20,
            boxShadow: '0 1px 3px rgba(32, 40, 36, 0.03)',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 10,
            }}
          >
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: '#146C43',
                letterSpacing: 0.5,
                textTransform: 'uppercase',
              }}
            >
              Delivery Destination
            </span>
            {onEditAddress && (
              <button
                type="button"
                className="btn-link"
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#146C43',
                  fontWeight: 700,
                  fontSize: 12.5,
                  cursor: 'pointer',
                }}
                onClick={onEditAddress}
              >
                Change Address
              </button>
            )}
          </div>
          <div style={{ fontSize: 13.5, color: '#202824' }}>
            <strong>{selectedAddress.label}</strong> · {selectedAddress.line1}, {selectedAddress.area}, {selectedAddress.city} {selectedAddress.postalCode}
          </div>
        </div>
      )}

      {/* Submission Notice & Submit Action */}
      <div
        style={{
          backgroundColor: '#f0fdf4',
          border: '1px solid #86efac',
          borderRadius: 14,
          padding: 20,
          marginBottom: 24,
        }}
      >
        <p
          style={{
            margin: '0 0 16px',
            fontSize: 13,
            color: '#166534',
            lineHeight: 1.5,
          }}
        >
          <strong>Submission creates a request, not a direct purchase.</strong> The fulfilling pharmacist will inspect your doctor prescription, verify batch strength, and send an itemized binding estimate to your account before dispensing.
        </p>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <button
            type="button"
            className="btn-outline"
            style={{
              padding: '10px 18px',
              fontSize: 13.5,
              borderRadius: 8,
              backgroundColor: '#FFFFFF',
              border: '1px solid #D9E2DC',
              color: '#202824',
              cursor: 'pointer',
            }}
            onClick={onEditPrescription}
          >
            Back to Prescription
          </button>

          <button
            type="button"
            className="btn-primary"
            style={{
              padding: '11px 26px',
              fontSize: 14,
              fontWeight: 600,
              borderRadius: 8,
              backgroundColor: '#146C43',
              color: '#FFFFFF',
              border: 'none',
              cursor: isSubmitting || !selectedPharmacy || !prescriptionFile ? 'not-allowed' : 'pointer',
              opacity: isSubmitting || !selectedPharmacy || !prescriptionFile ? 0.6 : 1,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
            }}
            disabled={isSubmitting || !selectedPharmacy || !prescriptionFile}
            onClick={onSubmit}
          >
            <span>{isSubmitting ? 'Submitting to Pharmacy…' : 'Submit Medicine Request'}</span>
            <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default RequestReview;
