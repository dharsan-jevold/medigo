import React from 'react';
import { Search, X } from '../Icons';

export interface PharmacySearchProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  areaFilter?: string;
  onAreaFilterChange?: (area: string) => void;
  availableAreas?: string[];
}

export const PharmacySearch: React.FC<PharmacySearchProps> = ({
  searchQuery,
  onSearchChange,
  areaFilter = 'All',
  onAreaFilterChange,
  availableAreas = [],
}) => {
  return (
    <div style={{ marginBottom: 20 }}>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: 1, minWidth: 260 }}>
          <input
            id="pharmacySearchInput"
            type="search"
            className="form-input"
            aria-label="Search pharmacy by name or locality"
            style={{
              width: '100%',
              paddingLeft: 38,
              paddingRight: searchQuery ? 36 : 14,
              fontSize: 14,
              borderRadius: 10,
              height: 42,
              border: '1px solid #d9e2dc',
              backgroundColor: '#ffffff',
            }}
            placeholder="Search pharmacy by name or locality..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
          />
          <div
            style={{
              position: 'absolute',
              left: 12,
              top: '50%',
              transform: 'translateY(-50%)',
              color: '#8f9a94',
              pointerEvents: 'none',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            <Search size={16} />
          </div>
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => onSearchChange('')}
              style={{
                position: 'absolute',
                right: 10,
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: '#8f9a94',
                padding: 4,
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <X size={14} />
            </button>
          )}
        </div>

        {availableAreas.length > 1 && onAreaFilterChange && (
          <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2 }}>
            {availableAreas.map((area) => (
              <button
                key={area}
                type="button"
                className={`category-tab-btn ${areaFilter === area ? 'active' : ''}`}
                onClick={() => onAreaFilterChange(area)}
                style={{
                  fontSize: 12.5,
                  padding: '6px 14px',
                  borderRadius: 20,
                  whiteSpace: 'nowrap',
                }}
              >
                {area === 'All' ? 'All Areas' : area}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default PharmacySearch;
