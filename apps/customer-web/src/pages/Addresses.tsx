import React from 'react';
import type { Address } from '../types';
import {
  MapPin,
  Phone,
  Check,
} from '../components/Icons';

export interface AddressesProps {
  savedAddresses: Address[];
  selectedAddress: Address | null;
  name: string;
  phone: string;
  onSelectAddress: (address: Address) => void;
  onOpenAddModal: () => void;
}

export const Addresses: React.FC<AddressesProps> = ({
  savedAddresses,
  selectedAddress,
  name,
  phone,
  onSelectAddress,
  onOpenAddModal,
}) => {
  return (
    <div>
      <div className="page-header-row">
        <div>
          <h1 className="page-heading">Saved Delivery Addresses</h1>
          <p className="page-subheading">
            Manage destination locations for medicine order delivery and express pharmacy zone checking.
          </p>
        </div>
        <button type="button" className="btn-primary" style={{ width: 'auto' }} onClick={onOpenAddModal}>
          + Add New Address
        </button>
      </div>

      {savedAddresses.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 20px', background: '#fff', borderRadius: 16, border: '1px solid #D9E2DC' }}>
          <div style={{ width: 56, height: 56, borderRadius: '50%', background: '#EBF5EE', color: '#146C43', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
            <MapPin size={28} />
          </div>
          <h3 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 600, color: '#202824' }}>No Addresses Saved</h3>
          <p style={{ margin: '0 auto 20px', maxWidth: 440, fontSize: 13.5, color: '#66716B', lineHeight: 1.5 }}>
            Add your home, office, or parents address to enable express doorstep delivery from verified local pharmacies.
          </p>
          <button type="button" className="btn-primary" style={{ width: 'auto', margin: '0 auto' }} onClick={onOpenAddModal}>
            + Add Delivery Address
          </button>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 16 }}>
          {savedAddresses.map((addr) => {
            const isCurrent = selectedAddress?.id === addr.id;
            return (
              <div
                key={addr.id}
                style={{
                  backgroundColor: '#ffffff',
                  border: isCurrent ? '2px solid var(--color-primary)' : '1px solid var(--color-border)',
                  borderRadius: 14,
                  padding: 18,
                  boxShadow: isCurrent ? '0 4px 14px rgba(20, 108, 67, 0.1)' : 'var(--shadow-sm)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <strong style={{ fontSize: 16 }}>{addr.label}</strong>
                    {addr.isDefault && (
                      <span style={{ fontSize: 11, background: 'var(--color-primary-light)', color: 'var(--color-primary)', padding: '2px 8px', borderRadius: 6, fontWeight: 700 }}>
                        Default Address
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span>Recipient: <strong>{addr.receiverName || name}</strong></span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                      <Phone size={12} /> {addr.receiverPhone || phone}
                    </span>
                  </div>
                  <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.4 }}>
                    {addr.line1}, {addr.area}, {addr.city} {addr.postalCode}
                  </p>
                </div>

                <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                  {!isCurrent && (
                    <button
                      type="button"
                      className="btn-outline"
                      style={{ flex: 1, padding: '7px', fontSize: 12 }}
                      onClick={() => onSelectAddress(addr)}
                    >
                      Set as Active
                    </button>
                  )}
                  {isCurrent && (
                    <div
                      style={{
                        flex: 1,
                        textAlign: 'center',
                        padding: '7px',
                        fontSize: 12,
                        fontWeight: 700,
                        color: 'var(--color-primary)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 4,
                      }}
                    >
                      <Check size={12} />
                      <span>Active Destination</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Addresses;

