import React, { useState, useMemo } from 'react';
import type { Medicine, Pharmacy, CartItem, NavItem } from '../types';
import { CATEGORIES, SAMPLE_MEDICINES } from '../data/sampleData';
import {
  ShoppingBag,
  ArrowRight,
  Check,
  Search,
} from '../components/Icons';

export interface MedicinesProps {
  medicines?: Medicine[];
  selectedPharmacy?: Pharmacy;
  cart?: CartItem[];
  selectedCategory?: string;
  onSelectCategory: (category: string) => void;
  onUpdateCartQuantity: (medicine: Medicine, delta: number) => void;
  onClearCart: () => void;
  onNavigate: (nav: NavItem) => void;
}

export const Medicines: React.FC<MedicinesProps> = ({
  medicines = [],
  selectedPharmacy = { id: 'seed-apollo', name: 'Apollo Pharmacy', area: 'Adyar' },
  cart = [],
  selectedCategory = 'All',
  onSelectCategory,
  onUpdateCartQuantity,
  onClearCart,
  onNavigate,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  // Merge live medicines with sample medicine catalog so all healthcare categories have medicines available
  const allAvailableMedicines = useMemo(() => {
    const list = Array.isArray(medicines) && medicines.length > 0 ? medicines : [];
    const existingNames = new Set(list.map((m) => m.name.toLowerCase()));
    const supplement = SAMPLE_MEDICINES.filter((sm) => !existingNames.has(sm.name.toLowerCase()));
    return [...list, ...supplement];
  }, [medicines]);

  const getCartItemQuantity = (medId: string) => {
    return cart.find((i) => i.medicine.id === medId)?.quantity || 0;
  };

  const cartTotalAmount = useMemo(() => {
    return cart.reduce((sum, item) => {
      const p = typeof item.medicine.price === 'number' ? item.medicine.price : Number(item.medicine.price || 40);
      return sum + p * item.quantity;
    }, 0);
  }, [cart]);

  const filteredMedicines = useMemo(() => {
    return allAvailableMedicines.filter((med) => {
      const matchesSearch =
        med.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (med.genericName && med.genericName.toLowerCase().includes(searchQuery.toLowerCase())) ||
        med.strength.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory =
        selectedCategory === 'All' ||
        (med.category && med.category.toLowerCase() === selectedCategory.toLowerCase());
      return matchesSearch && matchesCategory;
    });
  }, [allAvailableMedicines, searchQuery, selectedCategory]);

  return (
    <div>
      <div className="page-header-row">
        <div>
          <h1 className="page-heading">Search & Select Medicines</h1>
          <p className="page-subheading">
            Browse verified medications, specify quantities, and add them directly to your request draft for <strong>{selectedPharmacy.name}</strong>.
          </p>
        </div>
        {cart.length > 0 && (
          <button
            type="button"
            className="btn-primary"
            style={{ width: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6 }}
            onClick={() => onNavigate('request-review')}
          >
            <span>Review Request ({cart.length} items)</span>
            <ArrowRight size={14} />
          </button>
        )}
      </div>

      {/* Search Bar & Category Filter Pills */}
      <div style={{ marginBottom: 20 }}>
        <input
          type="search"
          className="form-input"
          style={{ width: '100%', marginBottom: 12, padding: '12px 16px', fontSize: 14 }}
          placeholder="Search medicines by commercial name, active ingredient or generic name…"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />

        <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`category-tab-btn ${selectedCategory === cat ? 'active' : ''}`}
              onClick={() => onSelectCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Medicine Grid */}
      {filteredMedicines.length > 0 ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
          {filteredMedicines.map((med) => {
            const qty = getCartItemQuantity(med.id);
            return (
              <div key={med.id} className="medicine-card-modern">
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 }}>
                    <span style={{ fontSize: 11, background: '#f4f9f6', color: 'var(--color-primary)', padding: '2px 8px', borderRadius: 6, fontWeight: 700 }}>
                      {med.category || 'General Medicine'}
                    </span>
                    {med.requiresPrescription && (
                      <span style={{ fontSize: 10, background: '#fee2e2', color: '#991b1b', padding: '2px 6px', borderRadius: 4, fontWeight: 600 }}>
                        Rx Required
                      </span>
                    )}
                  </div>

                  <h3 style={{ margin: '0 0 2px', fontSize: 16, fontWeight: 600, color: 'var(--color-text-primary)' }}>
                    {med.name}
                  </h3>
                  <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginBottom: 4 }}>
                    Strength: <strong>{med.strength}</strong> · Form: {med.dosageForm}
                  </div>
                  {med.genericName && (
                    <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)', marginBottom: 8 }}>
                      Generic: {med.genericName}
                    </div>
                  )}
                  <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', margin: '8px 0 12px', fontWeight: 500 }}>
                    Pack size: <strong>{med.packSize || 'Standard pack'}</strong>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, paddingTop: 10, borderTop: '1px solid #f5f8f5' }}>
                  {qty > 0 ? (
                    <div className="qty-stepper">
                      <button type="button" className="qty-stepper-btn" onClick={() => onUpdateCartQuantity(med, -1)}>–</button>
                      <span className="qty-stepper-count">{qty}</span>
                      <button type="button" className="qty-stepper-btn" onClick={() => onUpdateCartQuantity(med, 1)}>+</button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="btn-outline"
                      style={{ padding: '7px 14px', fontSize: 12.5, fontWeight: 700, borderColor: 'var(--color-primary)', color: 'var(--color-primary)' }}
                      onClick={() => onUpdateCartQuantity(med, 1)}
                    >
                      + Add to Request
                    </button>
                  )}

                  {qty > 0 && (
                    <span style={{ fontSize: 12, color: '#16a34a', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <Check size={12} />
                      <span>In Draft</span>
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div style={{ background: '#FFFFFF', borderRadius: 14, border: '1px solid #D9E2DC', padding: '40px 20px', textAlign: 'center' }}>
          <div style={{ width: 48, height: 48, borderRadius: 12, background: '#EBF5EE', color: '#146C43', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px' }}>
            <Search size={24} />
          </div>
          <h3 style={{ margin: '0 0 6px', fontSize: 16, fontWeight: 600, color: '#202824' }}>No Medicines Found</h3>
          <p style={{ margin: '0 0 16px', fontSize: 13, color: '#66716B' }}>
            {searchQuery ? `No medications match "${searchQuery}".` : `No items in "${selectedCategory}".`}
          </p>
          <button
            type="button"
            className="btn-primary"
            style={{ width: 'auto', padding: '8px 18px', fontSize: 13 }}
            onClick={() => {
              setSearchQuery('');
              onSelectCategory('All');
            }}
          >
            View All Medicines
          </button>
        </div>
      )}

      {/* Floating Draft Drawer at bottom */}
      {cart.length > 0 && (
        <div
          style={{
            position: 'sticky',
            bottom: 20,
            marginTop: 30,
            backgroundColor: '#ffffff',
            border: '2px solid var(--color-primary)',
            borderRadius: 16,
            padding: '16px 24px',
            boxShadow: '0 8px 30px rgba(0,0,0,0.12)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            zIndex: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 10,
                backgroundColor: 'var(--color-primary)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ShoppingBag size={22} />
            </div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--color-text-primary)' }}>
                {cart.length} medicine{cart.length > 1 ? 's' : ''} in request draft
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--color-text-secondary)' }}>
                Fulfillment store: <strong>{selectedPharmacy.name}</strong> ({selectedPharmacy.area})
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              type="button"
              className="btn-ghost"
              style={{ padding: '8px 14px', fontSize: 13 }}
              onClick={onClearCart}
            >
              Clear
            </button>
            <button
              type="button"
              className="btn-primary"
              style={{ width: 'auto', padding: '8px 20px', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 8 }}
              onClick={() => onNavigate('cart')}
            >
              <span>View Cart &amp; Review</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Medicines;
