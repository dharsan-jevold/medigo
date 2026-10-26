import React from 'react';
import type { Address } from '../../types';
import { MapPin } from '../Icons';

export interface DeliveryBannerProps {
  address: Address | null;
  onChangeLocation?: () => void;
}

export const DeliveryBanner: React.FC<DeliveryBannerProps> = ({
  address,
  onChangeLocation,
}) => {
  // Use address information or exact fallback matching Screenshot 2 reference
  const addressLabel = address?.label || 'Home';
  const addressArea = address?.area || 'Nandhavanapatti';

  let fullDeliveryText = 'Delivering to: Home · Nandhavanapatti Main Road, Nandhavanapatti, Dindigul';
  if (address) {
    const rawString = [address.line1, address.area, address.city].filter(Boolean).join(', ');
    const tokens = rawString.split(',').map((s) => s.trim()).filter(Boolean);
    const uniqueTokens = tokens.filter((t, i) => tokens.findIndex((o) => o.toLowerCase() === t.toLowerCase()) === i);
    fullDeliveryText = `Delivering to: ${addressLabel} · ${uniqueTokens.join(', ')}`;
  }

  return (
    <div
      className="pharmacy-delivery-banner"
      style={{
        backgroundColor: '#f0fdf4',
        border: '1px solid #86efac',
        borderRadius: 12,
        padding: '14px 18px',
        marginBottom: 20,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 12,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: 1 }}>
        <div
          style={{
            width: 40,
            height: 40,
            borderRadius: 10,
            backgroundColor: '#dcfce7',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
          aria-hidden="true"
        >
          <MapPin size={22} color="#166534" />
        </div>
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontSize: 13.5,
              color: '#166534',
              fontWeight: 600,
              lineHeight: 1.4,
              wordBreak: 'break-word',
            }}
          >
            {fullDeliveryText}
          </div>
          <p style={{ margin: '2px 0 0', fontSize: 12, color: '#15803d', lineHeight: 1.4 }}>
            Pharmacies located in <strong style={{ fontWeight: 600 }}>{addressArea}</strong> are eligible for Express 30-min Delivery. Other pharmacies provide Standard delivery.
          </p>
        </div>
      </div>

      {onChangeLocation && (
        <button
          type="button"
          className="btn-outline"
          style={{
            padding: '6px 14px',
            fontSize: 12,
            backgroundColor: '#fff',
            borderRadius: 8,
            cursor: 'pointer',
            flexShrink: 0,
          }}
          onClick={onChangeLocation}
        >
          Change Location
        </button>
      )}
    </div>
  );
};

export default DeliveryBanner;
