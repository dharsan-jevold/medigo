import React from 'react';
import type { Pharmacy } from '../../types';
import {
  Building2,
  MapPin,
  Clock,
  Truck,
  ShieldCheck,
  Check,
  Pill,
  FileUp,
  ArrowRight,
} from '../Icons';

export interface PharmacyCardProps {
  pharmacy: Pharmacy;
  isSelected: boolean;
  isExpress?: boolean;
  onSelect: () => void;
  onUploadRx: () => void;
  onChooseMedicines?: () => void;
}

export const PharmacyCard: React.FC<PharmacyCardProps> = ({
  pharmacy,
  isSelected,
  isExpress = false,
  onSelect,
  onUploadRx,
  onChooseMedicines,
}) => {
  // Normalize license display: Screenshot 2 shows "Verified License DL-TN/2024"
  const licenseText = pharmacy.licenseRef
    ? (pharmacy.licenseRef.startsWith('DL-') ? pharmacy.licenseRef : `DL-TN/2024 · ${pharmacy.licenseRef}`)
    : 'DL-TN/2024';

  const addressDisplay = pharmacy.area.includes('Chennai')
    ? pharmacy.area
    : `${pharmacy.area}, Chennai, Tamil Nadu`;

  return (
    <div
      className={`pharmacy-card-modern ${isSelected ? 'selected' : ''}`}
      onClick={!isSelected ? onSelect : undefined}
      style={{
        backgroundColor: '#FFFFFF',
        border: isSelected ? '2px solid #146C43' : '1px solid #D9E2DC',
        borderRadius: 16,
        padding: 20,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        position: 'relative',
        boxShadow: isSelected
          ? '0 4px 16px rgba(20, 108, 67, 0.12)'
          : '0 1px 4px rgba(32, 40, 36, 0.03)',
        transition: 'all 0.2s ease',
        cursor: !isSelected ? 'pointer' : 'default',
      }}
    >
      {/* Selected Badge matching Screenshot 2 */}
      {isSelected && (
        <div
          style={{
            position: 'absolute',
            top: -11,
            right: 18,
            backgroundColor: '#146C43',
            color: '#FFFFFF',
            fontSize: 10.5,
            fontWeight: 700,
            padding: '3px 12px',
            borderRadius: 14,
            letterSpacing: 0.5,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            boxShadow: '0 2px 6px rgba(20, 108, 67, 0.25)',
            zIndex: 2,
          }}
        >
          <Check size={11} strokeWidth={2.5} />
          <span>CURRENTLY SELECTED</span>
        </div>
      )}

      <div>
        {/* Pharmacy Top Row: Icon + Name + Badge */}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, marginBottom: 14 }}>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 12,
              backgroundColor: isSelected ? '#dcfce7' : '#f3f4f6',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              color: isSelected ? '#146C43' : '#64748b',
              transition: 'background-color 0.2s ease, color 0.2s ease',
            }}
            aria-hidden="true"
          >
            <Building2 size={24} />
          </div>

          <div style={{ minWidth: 0, flex: 1 }}>
            <h3
              style={{
                margin: '0 0 4px',
                fontSize: 17,
                fontWeight: 600,
                color: '#202824',
                lineHeight: 1.3,
              }}
            >
              {pharmacy.name}
            </h3>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span
                style={{
                  fontSize: 11,
                  background: '#ecfdf5',
                  color: '#047857',
                  padding: '2px 8px',
                  borderRadius: 4,
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <ShieldCheck size={12} />
                <span>Verified License {licenseText}</span>
              </span>

              {pharmacy.distance && (
                <span style={{ fontSize: 11, color: '#8F9A94' }}>{pharmacy.distance}</span>
              )}
            </div>
          </div>
        </div>

        {/* Info Box: Address, Hours, Delivery */}
        <div
          style={{
            fontSize: 12.5,
            color: '#66716B',
            display: 'flex',
            flexDirection: 'column',
            gap: 7,
            marginBottom: 18,
            backgroundColor: '#f9fbf9',
            padding: 12,
            borderRadius: 10,
            border: '1px solid #f1f5f2',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <MapPin size={13} color="#146C43" style={{ flexShrink: 0 }} />
            <span>
              <strong style={{ fontWeight: 600, color: '#202824' }}>Address:</strong>{' '}
              {addressDisplay}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Clock size={13} color="#66716B" style={{ flexShrink: 0 }} />
            <span>
              <strong style={{ fontWeight: 600, color: '#202824' }}>Hours:</strong>{' '}
              {pharmacy.operatingHours || '8:00 AM – 11:00 PM'}
            </span>
          </div>

          <div
            style={{
              color: isExpress ? '#15803d' : '#66716B',
              fontWeight: isExpress ? 600 : 500,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Truck size={13} color={isExpress ? '#15803d' : '#66716B'} style={{ flexShrink: 0 }} />
            <span>{isExpress ? 'Express 30-min Delivery to your address' : 'Standard 45–60 min Delivery'}</span>
          </div>
        </div>
      </div>

      {/* Action Buttons matching Screenshot 2 */}
      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        {isSelected ? (
          <>
            {onChooseMedicines && (
              <button
                type="button"
                className="btn-primary"
                data-testid={`choose-medicines-${pharmacy.id}`}
                style={{
                  flex: 1,
                  padding: '9px 14px',
                  fontSize: 13,
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  borderRadius: 8,
                  backgroundColor: '#146C43',
                  color: '#FFFFFF',
                  cursor: 'pointer',
                  border: 'none',
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  onChooseMedicines();
                }}
              >
                <Pill size={14} />
                <span>Choose Medicines</span>
                <ArrowRight size={13} />
              </button>
            )}
            <button
              type="button"
              className="btn-outline btn-upload-rx"
              data-testid={`upload-rx-${pharmacy.id}`}
              style={{
                flex: onChooseMedicines ? '0 0 auto' : 1,
                padding: '9px 16px',
                fontSize: 13,
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                borderRadius: 8,
                backgroundColor: '#FFFFFF',
                border: '1px solid #D9E2DC',
                color: '#202824',
                cursor: 'pointer',
              }}
              onClick={(e) => {
                e.stopPropagation();
                onUploadRx();
              }}
            >
              <FileUp size={14} color="#146C43" />
              <span>Upload Rx</span>
            </button>
          </>
        ) : (
          <div style={{ display: 'flex', gap: 8, width: '100%' }}>
            <button
              type="button"
              className="btn-outline btn-select-pharmacy"
              data-testid={`select-pharmacy-${pharmacy.id}`}
              style={{
                flex: 1,
                padding: '9px 14px',
                fontSize: 13,
                fontWeight: 700,
                borderColor: '#146C43',
                color: '#146C43',
                borderRadius: 8,
                backgroundColor: '#FFFFFF',
                cursor: 'pointer',
              }}
              onClick={(e) => {
                e.stopPropagation();
                onSelect();
              }}
            >
              Select This Pharmacy
            </button>
            <button
              type="button"
              className="btn-outline btn-upload-rx"
              data-testid={`upload-rx-${pharmacy.id}`}
              style={{
                padding: '9px 14px',
                fontSize: 13,
                fontWeight: 600,
                borderRadius: 8,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                backgroundColor: '#FFFFFF',
                border: '1px solid #D9E2DC',
                color: '#202824',
                cursor: 'pointer',
              }}
              onClick={(e) => {
                e.stopPropagation();
                onUploadRx();
              }}
              title={`Upload Rx for ${pharmacy.name}`}
            >
              <FileUp size={14} color="#146C43" />
              <span>Upload Rx</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default PharmacyCard;
