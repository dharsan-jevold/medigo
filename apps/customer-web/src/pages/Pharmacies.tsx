import React, { useState, useMemo, useEffect } from 'react';
import type { Pharmacy, Address, NavItem } from '../types';
import pharmacyShopIcon from '../assets/pharmacy-shop.png';
import deliveryTruckExact from '../assets/delivery-truck-exact.png';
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
  Phone,
} from '../components/Icons';

export interface PharmaciesProps {
  pharmacies: Pharmacy[];
  selectedPharmacyId: string;
  selectedAddress: Address | null;
  activeNav?: NavItem;
  selectedDetailId?: string;
  onSelectPharmacy: (pharmacy: Pharmacy) => void;
  onNavigate: (nav: NavItem, param?: string) => void;
  onOpenAddressManager: () => void;
  onBack?: () => void;
}

export const Pharmacies: React.FC<PharmaciesProps> = ({
  pharmacies,
  selectedPharmacyId,
  selectedAddress,
  activeNav,
  selectedDetailId,
  onSelectPharmacy,
  onNavigate,
  onOpenAddressManager,
  onBack,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [areaFilter, setAreaFilter] = useState(selectedAddress?.area || 'All');

  useEffect(() => {
    setAreaFilter(selectedAddress?.area || 'All');
  }, [selectedAddress?.area]);

  const uniqueAreas = useMemo(() => {
    const areas = Array.from(new Set(pharmacies.map((p) => p.area).filter(Boolean)));
    return ['All', ...areas];
  }, [pharmacies]);

  const filteredPharmacies = useMemo(() => {
    return pharmacies.filter((p) => {
      const matchesSearch =
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.area.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesArea = areaFilter === 'All' || p.area.toLowerCase() === areaFilter.toLowerCase();
      return matchesSearch && matchesArea;
    });
  }, [pharmacies, searchQuery, areaFilter]);

  // PHARMACY DETAILS VIEW FOR /pharmacy/:pharmacyId
  if (activeNav === 'pharmacy-detail' || (selectedDetailId && activeNav !== 'pharmacies')) {
    const detailPharm =
      pharmacies.find((p) => p.id === selectedDetailId || p.id === selectedPharmacyId) ||
      pharmacies[0] || {
        id: 'seed-apollo',
        name: 'Apollo Pharmacy',
        area: 'Adyar',
        licenseRef: 'DL-TN/2024/091',
        operatingHours: '8:00 AM – 11:00 PM',
        phone: '+91 44 2441 0022',
        isOpen: true,
      };

    const isSelected = selectedPharmacyId === detailPharm.id;
    const isExpress = selectedAddress && selectedAddress.area.toLowerCase() === detailPharm.area.toLowerCase();

    return (
      <div style={{ width: '100%', margin: 0 }}>
        {/* Navigation Breadcrumb */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 10 }}>
          <div style={{ fontSize: 13.5, color: 'var(--color-text-muted)' }}>
            <span
              style={{ cursor: 'pointer', color: 'var(--color-primary)', fontWeight: 600 }}
              onClick={() => { if (onBack) onBack(); else onNavigate('pharmacies'); }}
            >
              ← All Pharmacies
            </span>{' '}
            / <strong>{detailPharm.name}</strong>
          </div>
          <span className="status-badge status-CONFIRMED" style={{ fontSize: 12, padding: '4px 12px' }}>
            ● Verified Partner Pharmacy
          </span>
        </div>

        {/* Pharmacy Details Hero Banner */}
        <div
          style={{
            background: 'var(--color-card)',
            border: '1px solid var(--color-border)',
            borderRadius: 18,
            padding: '28px 32px',
            boxShadow: '0 2px 10px rgba(0,0,0,0.03)',
            marginBottom: 24,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 20 }}>
            <div style={{ display: 'flex', gap: 20, alignItems: 'center' }}>
              <div
                style={{
                  width: 72,
                  height: 72,
                  borderRadius: 16,
                  backgroundColor: 'var(--color-primary-light)',
                  color: 'var(--color-primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Building2 size={36} />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, color: 'var(--color-text-primary)' }}>{detailPharm.name}</h1>
                  {isSelected && (
                    <span className="status-badge status-pill-success" style={{ fontSize: 11, padding: '3px 10px', borderRadius: 12, fontWeight: 700 }}>
                      <Check size={14} /> Currently Selected
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6, flexWrap: 'wrap', fontSize: 13 }}>
                  <span className="pharmacy-license-badge" style={{ background: '#f0fdf4', color: '#166534', padding: '2px 8px', borderRadius: 6, fontWeight: 600 }}>
                    <ShieldCheck size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                    {detailPharm.licenseRef ? `License: ${detailPharm.licenseRef}` : 'State Licensed Retailer'}
                  </span>
                  <span style={{ color: 'var(--color-text-muted)' }}>·</span>
                  <span style={{ color: 'var(--color-text-secondary)' }}>{detailPharm.area}, Chennai</span>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-outline"
                style={{ padding: '10px 18px', fontSize: 13.5 }}
                onClick={() => { if (onBack) onBack(); else onNavigate('pharmacies'); }}
              >
                ← Back to List
              </button>
              <button
                type="button"
                className="btn-primary"
                style={{ width: 'auto', padding: '10px 22px', fontSize: 13.5 }}
                onClick={() => onSelectPharmacy(detailPharm)}
              >
                {isSelected ? <><Check size={16} /> Confirmed as Selected</> : 'Select as Fulfillment Pharmacy'}
              </button>
            </div>
          </div>

          <div className="section-divider" style={{ margin: '24px 0' }} />

          {/* Quick Stats Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
            <div className="themed-surface-box" style={{ padding: '16px 20px' }}>
              <div style={{ fontSize: 11.5, textTransform: 'uppercase', letterSpacing: 0.5, color: 'var(--color-text-muted)', fontWeight: 700, marginBottom: 4 }}>
                Operating Hours
              </div>
              <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--color-text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Clock size={16} color="var(--color-primary)" />
                <span>{detailPharm.operatingHours || '8:00 AM – 11:00 PM'}</span>
              </div>
            </div>

            <div className="themed-surface-box" style={{ padding: '16px 20px' }}>
              <div style={{ fontSize: 11.5, textTransform: 'uppercase', letterSpacing: 0.5, color: 'var(--color-text-muted)', fontWeight: 700, marginBottom: 4 }}>
                Delivery Speed
              </div>
              <div style={{ fontSize: 15, fontWeight: 700, color: isExpress ? 'var(--color-success-text)' : 'var(--color-text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <img src={deliveryTruckExact} alt="Delivery Truck" style={{ width: 18, height: 11, objectFit: 'contain' }} />
                <span>{isExpress ? 'Express 30-min Delivery' : 'Standard 45–60 min Delivery'}</span>
              </div>
            </div>

            <div className="themed-surface-box" style={{ padding: '16px 20px' }}>
              <div style={{ fontSize: 11.5, textTransform: 'uppercase', letterSpacing: 0.5, color: 'var(--color-text-muted)', fontWeight: 700, marginBottom: 4 }}>
                Pharmacy Contact
              </div>
              <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--color-text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Phone size={16} color="var(--color-primary)" />
                <span>{detailPharm.phone || '+91 44 2441 0022'}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Partner Information Card */}
        <div style={{ background: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 16, padding: 24 }}>
          <h3 style={{ margin: '0 0 10px', fontSize: 16, fontWeight: 700, color: 'var(--color-text-primary)' }}>
            About {detailPharm.name}
          </h3>
          <p style={{ margin: '0 0 16px', fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
            {detailPharm.name} is a verified licensed dispensing partner in our network. All prescriptions submitted to MediGo are reviewed by MediGo Admin, who assigns fulfillment to the nearest qualified pharmacy partner.
          </p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-outline"
              style={{ width: 'auto', padding: '10px 20px' }}
              onClick={() => { if (onBack) onBack(); else onNavigate('pharmacies'); }}
            >
              ← Back to Partner Shops
            </button>
            <button
              type="button"
              className="btn-primary"
              style={{ width: 'auto', padding: '10px 24px', display: 'inline-flex', alignItems: 'center', gap: 8 }}
              onClick={() => onNavigate('upload-rx')}
            >
              <FileUp size={16} />
              <span>Upload Prescription to MediGo</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // DEFAULT PHARMACY LIST VIEW
  return (
    <div>
      <div className="page-header-row">
        <div>
          <h1 className="page-heading">Our Partner Medical Shops</h1>
          <p className="page-subheading">
            Verified licensed partner pharmacies in our dispensing network. Prescriptions are submitted directly to MediGo Admin for compliance review and assigned fulfillment.
          </p>
        </div>
      </div>

      {/* Location delivery context */}
      <div className="pharmacy-location-banner"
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
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="pharmacy-location-icon"
            style={{
              width: 40,
              height: 40,
              borderRadius: 10,
              backgroundColor: '#dcfce7',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <MapPin size={22} color="var(--color-success-text)" />
          </div>
          <div>
            <span className="pharmacy-location-title" style={{ fontSize: 13.5, color: '#166534', fontWeight: 600 }}>
              Delivering to: {selectedAddress ? `${selectedAddress.label} · ${selectedAddress.line1}, ${selectedAddress.area}, ${selectedAddress.city}` : 'No Address Set'}
            </span>
            <p className="pharmacy-location-desc" style={{ margin: '2px 0 0', fontSize: 12, color: '#15803d' }}>
              Pharmacies located in <span style={{ fontWeight: 600 }}>{selectedAddress?.area || 'your area'}</span> are eligible for Express 30-min Delivery. Other pharmacies provide Standard delivery.
            </p>
          </div>
        </div>
        <button
          type="button"
          className="btn-outline"
          style={{ padding: '6px 14px', fontSize: 12, backgroundColor: 'var(--color-card)' }}
          onClick={onOpenAddressManager}
        >
          Change Location
        </button>
      </div>

      {/* Search & Area Filters */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
        <input
          type="search"
          className="form-input"
          style={{ flex: 1, minWidth: 260 }}
          placeholder="Search pharmacy by name or locality…"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2 }}>
          {uniqueAreas.map((area) => (
            <button
              key={area}
              type="button"
              className={`category-tab-btn ${areaFilter === area ? 'active' : ''}`}
              onClick={() => setAreaFilter(area)}
            >
              {area === 'All' ? 'All Areas' : area}
            </button>
          ))}
        </div>
      </div>

      {/* Pharmacy Cards Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 18 }}>
        {filteredPharmacies.map((pharm) => {
          const isSelected = selectedPharmacyId === pharm.id;
          const isExpress = selectedAddress && selectedAddress.area.toLowerCase() === pharm.area.toLowerCase();

          return (
            <div key={pharm.id} className="pharmacy-card-modern">
              <div>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, marginBottom: 14 }}>
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 10,
                      backgroundColor: '#E8F5EE',
                      border: '1px solid #D1FAE5',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      color: 'var(--color-primary)',
                      overflow: 'hidden',
                    }}
                  >
                    {pharm.logoUrl ? (
                      <img src={pharm.logoUrl} alt={pharm.name} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                    ) : (
                      <img src={pharmacyShopIcon} alt={pharm.name} style={{ width: 20, height: 20, objectFit: 'contain' }} />
                    )}
                  </div>
                  <div>
                    <h3 style={{ margin: '0 0 4px', fontSize: 17, fontWeight: 600, color: 'var(--color-text-primary)' }}>
                      {pharm.name}
                    </h3>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span className="pharmacy-license-badge"
                        style={{
                          fontSize: 11,
                          background: '#ecfdf5',
                          color: '#047857',
                          padding: '1px 7px',
                          borderRadius: 4,
                          fontWeight: 600,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <ShieldCheck size={12} />
                        <span>Verified License {pharm.licenseRef ? `· ${pharm.licenseRef}` : 'DL-TN/2024'}</span>
                      </span>
                      {pharm.distance && (
                        <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>{pharm.distance}</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="pharmacy-meta-panel"
                  style={{
                    fontSize: 12.5,
                    color: 'var(--color-text-secondary)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                    marginBottom: 16,
                    background: '#f9fbf9',
                    padding: 12,
                    borderRadius: 10,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <MapPin size={13} color="var(--color-primary)" />
                    <span><span style={{ fontWeight: 600 }}>Address:</span> {pharm.addressLine1 ? `${pharm.addressLine1}, ` : ''}{pharm.area}, {pharm.city || 'Chennai'}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Clock size={13} color="var(--color-text-secondary)" />
                    <span><span style={{ fontWeight: 600 }}>Hours:</span> {pharm.operatingHours || '8:00 AM – 11:00 PM'}</span>
                  </div>
                  <div
                    style={{
                      color: isExpress ? 'var(--color-success-text)' : 'var(--color-text-secondary)',
                      fontWeight: isExpress ? 600 : 500,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <img src={deliveryTruckExact} alt="Delivery Truck" style={{ width: 16, height: 10, objectFit: 'contain' }} />
                    <span>{isExpress ? 'Express 30-min Delivery Area' : 'Standard 45–60 min Delivery'}</span>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="button"
                  className="btn-outline"
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    fontSize: 12.5,
                    fontWeight: 600,
                  }}
                  onClick={() => onNavigate('pharmacy-detail', pharm.id)}
                >
                  View Partner Details
                </button>
              </div>
            </div>
          );
        })}
      </div>
      {!filteredPharmacies.length && (
        <p className="muted">
          No active pharmacies are listed for {areaFilter === 'All' ? 'this location' : areaFilter}. Choose another area or update your delivery address.
        </p>
      )}
    </div>
  );
};

export default Pharmacies;
