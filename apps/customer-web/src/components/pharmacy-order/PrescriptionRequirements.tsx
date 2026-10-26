import React from 'react';
import { ShieldCheck } from '../Icons';

export const PrescriptionRequirements: React.FC = () => {
  return (
    <div
      className="prescription-requirements-box"
      style={{
        backgroundColor: '#f0fdf4',
        border: '1px solid #86efac',
        borderRadius: 12,
        padding: '16px 20px',
        marginBottom: 20,
        fontSize: 13,
        color: '#166534',
        lineHeight: 1.5,
        display: 'flex',
        alignItems: 'flex-start',
        gap: 12,
      }}
    >
      <ShieldCheck
        size={19}
        color="#166534"
        style={{ flexShrink: 0, marginTop: 2 }}
        aria-hidden="true"
      />
      <div>
        <strong style={{ fontWeight: 600 }}>Prescription Requirements:</strong> According to Indian Drugs and Cosmetics Act regulations, Schedule H and X medications require a valid registered medical practitioner prescription. The pharmacist will inspect batch strength and dosage before sending a binding price estimate.
      </div>
    </div>
  );
};

export default PrescriptionRequirements;
