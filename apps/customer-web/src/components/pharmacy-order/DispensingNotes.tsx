import React from 'react';

export interface DispensingNotesProps {
  notes: string;
  onNotesChange: (notes: string) => void;
}

export const DispensingNotes: React.FC<DispensingNotesProps> = ({
  notes,
  onNotesChange,
}) => {
  return (
    <div className="form-group" style={{ marginBottom: 24 }}>
      <label
        htmlFor="dispensingNotesInput"
        className="form-label"
        style={{
          display: 'block',
          fontSize: 13.5,
          fontWeight: 600,
          color: '#202824',
          marginBottom: 8,
        }}
      >
        Special Dispensing Notes for Pharmacist (Optional)
      </label>
      <textarea
        id="dispensingNotesInput"
        className="form-input"
        rows={3}
        style={{
          width: '100%',
          padding: '12px 14px',
          fontSize: 13.5,
          lineHeight: 1.5,
          borderRadius: 10,
          border: '1px solid #D9E2DC',
          backgroundColor: '#FFFFFF',
          color: '#202824',
          resize: 'vertical',
          boxSizing: 'border-box',
          fontFamily: 'inherit',
        }}
        placeholder="e.g. Please deliver for 30 days; call me if specific brand is out of stock..."
        value={notes}
        onChange={(e) => onNotesChange(e.target.value)}
      />
    </div>
  );
};

export default DispensingNotes;
