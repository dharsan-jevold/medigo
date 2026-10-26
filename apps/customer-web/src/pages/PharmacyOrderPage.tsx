import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import type { Pharmacy, Address, NavItem } from '../types';
import {
  DeliveryBanner,
  PharmacySearch,
  PharmacyCard,
  PrescriptionRequirements,
  FileDropZone,
  DispensingNotes,
  RequestReview,
} from '../components/pharmacy-order';
import { ArrowRight, AlertTriangle } from '../components/Icons';

export interface PharmacyOrderPageProps {
  pharmacies: Pharmacy[];
  selectedPharmacyId?: string;
  selectedAddress: Address | null;
  prescriptionFile?: File | null;
  prescriptionPreviewUrl?: string;
  prescriptionError?: string;
  prescriptionNotes?: string;
  busy?: boolean;
  activeNav?: NavItem;
  initialTargetSection?: 'pharmacy' | 'prescription' | 'review';
  onSelectPharmacy?: (pharmacy: Pharmacy) => void;
  onFileSelect?: (file: File, previewUrl: string) => void;
  onRemoveFile?: () => void;
  onChangeNotes?: (notes: string) => void;
  onErrorChange?: (error: string) => void;
  onNavigate?: (nav: NavItem) => void;
  onOpenAddressManager?: () => void;
  onSubmitMedicineRequest?: () => void;
}

export const PharmacyOrderPage: React.FC<PharmacyOrderPageProps> = ({
  pharmacies,
  selectedPharmacyId: propSelectedPharmacyId,
  selectedAddress,
  prescriptionFile: propPrescriptionFile,
  prescriptionPreviewUrl: propPrescriptionPreviewUrl = '',
  prescriptionError: propPrescriptionError = '',
  prescriptionNotes: propPrescriptionNotes = '',
  busy = false,
  activeNav,
  initialTargetSection = 'pharmacy',
  onSelectPharmacy,
  onFileSelect,
  onRemoveFile,
  onChangeNotes,
  onErrorChange,
  onNavigate,
  onOpenAddressManager,
  onSubmitMedicineRequest,
}) => {
  // 1. STATE MANAGEMENT
  // Step Navigation within SPA
  const [internalStep, setInternalStep] = useState<'pharmacy' | 'prescription' | 'review'>(
    initialTargetSection || 'pharmacy'
  );

  const currentStep = useMemo<'pharmacy' | 'prescription' | 'review'>(() => {
    if (activeNav === 'upload-rx') return 'prescription';
    if (activeNav === 'request-review') return 'review';
    if (activeNav === 'pharmacies') return 'pharmacy';
    return internalStep;
  }, [activeNav, internalStep]);

  // Pharmacy Selection State
  const [internalSelectedPharmacyId, setInternalSelectedPharmacyId] = useState<string>(
    () => propSelectedPharmacyId || pharmacies[0]?.id || 'seed-apollo'
  );

  const activeSelectedPharmacyId = propSelectedPharmacyId !== undefined
    ? propSelectedPharmacyId
    : internalSelectedPharmacyId;

  // Search & Filtering State
  const [searchQuery, setSearchQuery] = useState('');
  const [areaFilter, setAreaFilter] = useState<string>('All');

  // Prescription Upload State
  const [internalFile, setInternalFile] = useState<File | null>(null);
  const [internalPreviewUrl, setInternalPreviewUrl] = useState<string>('');
  const [internalError, setInternalError] = useState<string>('');
  const [internalNotes, setInternalNotes] = useState<string>('');

  const activeFile = propPrescriptionFile !== undefined ? propPrescriptionFile : internalFile;
  const activePreviewUrl = propPrescriptionFile !== undefined ? propPrescriptionPreviewUrl : internalPreviewUrl;
  const activeError = propPrescriptionError !== undefined ? propPrescriptionError : internalError;
  const activeNotes = propPrescriptionNotes !== undefined ? propPrescriptionNotes : internalNotes;

  // Validation & Animation Feedback
  const [validationError, setValidationError] = useState<string>('');
  const [isHighlightingRx, setIsHighlightingRx] = useState(false);
  const highlightTimeoutRef = useRef<number | null>(null);

  // Refs for auto-scroll/focus
  const pharmacySectionRef = useRef<HTMLElement>(null);
  const prescriptionSectionRef = useRef<HTMLElement>(null);
  const reviewSectionRef = useRef<HTMLElement>(null);

  // Derive selected pharmacy object
  const selectedPharmacy = useMemo(() => {
    return (
      pharmacies.find((p) => p.id === activeSelectedPharmacyId) ||
      pharmacies[0] ||
      null
    );
  }, [pharmacies, activeSelectedPharmacyId]);

  // Derive unique localities/areas for filter tabs
  const availableAreas = useMemo(() => {
    const areas = Array.from(new Set(pharmacies.map((p) => p.area).filter(Boolean)));
    return ['All', ...areas];
  }, [pharmacies]);

  // Real client-side filtering for pharmacy search
  const filteredPharmacies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return pharmacies.filter((p) => {
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.area.toLowerCase().includes(q) ||
        (p.licenseRef && p.licenseRef.toLowerCase().includes(q));

      const matchesArea =
        areaFilter === 'All' || p.area.toLowerCase() === areaFilter.toLowerCase();

      return matchesSearch && matchesArea;
    });
  }, [pharmacies, searchQuery, areaFilter]);

  // 3. SEAMLESS NAVIGATION HANDLERS
  const triggerRxHighlight = useCallback(() => {
    setIsHighlightingRx(true);
    if (highlightTimeoutRef.current) window.clearTimeout(highlightTimeoutRef.current);
    highlightTimeoutRef.current = window.setTimeout(() => {
      setIsHighlightingRx(false);
    }, 1800);
  }, []);

  useEffect(() => {
    return () => {
      if (highlightTimeoutRef.current) window.clearTimeout(highlightTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentStep]);

  const handlePharmacySelect = useCallback(
    (pharmacy: Pharmacy) => {
      setInternalSelectedPharmacyId(pharmacy.id);
      if (onSelectPharmacy) onSelectPharmacy(pharmacy);
      setValidationError('');
    },
    [onSelectPharmacy]
  );

  // CRITICAL FLOW: Click "Upload Rx" inside any pharmacy card navigates to dedicated Upload Prescription page within SPA
  const handleUploadRxClick = useCallback(
    (pharmacy: Pharmacy) => {
      // Step 1: Automatically select that pharmacy
      handlePharmacySelect(pharmacy);

      // Step 2: Trigger visual highlight animation
      triggerRxHighlight();

      // Step 3: Navigate to new upload prescription page within the app
      setInternalStep('prescription');
      if (onNavigate) {
        onNavigate('upload-rx');
      }
    },
    [handlePharmacySelect, triggerRxHighlight, onNavigate]
  );

  // Handle File Accepted
  const handleFileAccepted = useCallback(
    (file: File, previewUrl: string) => {
      setValidationError('');
      if (onFileSelect) {
        onFileSelect(file, previewUrl);
      } else {
        setInternalFile(file);
        setInternalPreviewUrl(previewUrl);
      }
    },
    [onFileSelect]
  );

  // Handle File Removed
  const handleFileRemoved = useCallback(() => {
    if (onRemoveFile) {
      onRemoveFile();
    } else {
      if (internalPreviewUrl) URL.revokeObjectURL(internalPreviewUrl);
      setInternalFile(null);
      setInternalPreviewUrl('');
      setInternalError('');
    }
  }, [onRemoveFile, internalPreviewUrl]);

  // Handle Notes Change
  const handleNotesChange = useCallback(
    (notes: string) => {
      if (onChangeNotes) {
        onChangeNotes(notes);
      } else {
        setInternalNotes(notes);
      }
    },
    [onChangeNotes]
  );

  // Handle Error Change
  const handleErrorChange = useCallback(
    (err: string) => {
      if (onErrorChange) {
        onErrorChange(err);
      } else {
        setInternalError(err);
      }
    },
    [onErrorChange]
  );

  // Cancel Handler: Navigates back to Pharmacy Selection
  const handleCancelPrescription = useCallback(() => {
    handleFileRemoved();
    handleNotesChange('');
    setValidationError('');
    setInternalStep('pharmacy');
    if (onNavigate) {
      onNavigate('pharmacies');
    }
  }, [handleFileRemoved, handleNotesChange, onNavigate]);

  // Proceed to Request Review Handler: Navigates to Request Review
  const handleProceedToReview = useCallback(() => {
    // Validate that a pharmacy is selected AND prescription has been uploaded
    if (!selectedPharmacy || !activeFile) {
      setValidationError('Please select a pharmacy and upload a valid prescription before continuing.');
      return;
    }

    setValidationError('');
    setInternalStep('review');
    if (onNavigate) {
      onNavigate('request-review');
    }
  }, [selectedPharmacy, activeFile, onNavigate]);

  // Edit Handlers for Review Section
  const handleEditPharmacy = useCallback(() => {
    setInternalStep('pharmacy');
    if (onNavigate) {
      onNavigate('pharmacies');
    }
  }, [onNavigate]);

  const handleEditPrescription = useCallback(() => {
    setInternalStep('prescription');
    if (onNavigate) {
      onNavigate('upload-rx');
    }
  }, [onNavigate]);

  return (
    <div className="pharmacy-order-page-flow" style={{ maxWidth: 1040, margin: '0 auto' }}>
      {/* =========================================================================
          VIEW 1: PHARMACY SELECTION (SCREENSHOT 2)
          ========================================================================= */}
      {currentStep === 'pharmacy' && (
        <section
          id="pharmacy-selection"
          ref={pharmacySectionRef}
          aria-label="Pharmacy Selection"
          style={{ marginBottom: 48 }}
        >
          {/* Page Header */}
          <div className="page-header-row" style={{ marginBottom: 20 }}>
            <div>
              <h1
                className="page-heading"
                style={{ fontSize: 26, fontWeight: 700, margin: '0 0 6px', color: '#202824' }}
              >
                Select Fulfillment Pharmacy
              </h1>
              <p className="page-subheading" style={{ margin: 0, fontSize: 14, color: '#66716B', lineHeight: 1.5 }}>
                Verified licensed partner pharmacies authorized to inspect prescriptions, package medicines, and provide binding price estimates.
              </p>
            </div>
          </div>

          {/* Delivery Address Banner */}
          <DeliveryBanner
            address={selectedAddress}
            onChangeLocation={onOpenAddressManager}
          />

          {/* Pharmacy Search & Area Filters */}
          <PharmacySearch
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            areaFilter={areaFilter}
            onAreaFilterChange={setAreaFilter}
            availableAreas={availableAreas}
          />

          {/* Pharmacy Cards Grid */}
          <div
            className="pharmacies-grid"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
              gap: 20,
              marginBottom: 24,
            }}
          >
            {filteredPharmacies.map((pharm) => {
              const isSelected = activeSelectedPharmacyId === pharm.id;
              const isExpress = Boolean(
                selectedAddress?.area &&
                pharm.area &&
                (selectedAddress.area.toLowerCase() === pharm.area.toLowerCase() ||
                  (selectedAddress.city && pharm.area.toLowerCase().includes(selectedAddress.city.toLowerCase())))
              );

              return (
                <PharmacyCard
                  key={pharm.id}
                  pharmacy={pharm}
                  isSelected={isSelected}
                  isExpress={isExpress}
                  onSelect={() => handlePharmacySelect(pharm)}
                  onUploadRx={() => handleUploadRxClick(pharm)}
                  onChooseMedicines={() => onNavigate && onNavigate('medicines')}
                />
              );
            })}
          </div>

          {/* Empty Search Feedback */}
          {filteredPharmacies.length === 0 && (
            <div
              style={{
                padding: '36px 20px',
                textAlign: 'center',
                backgroundColor: '#FFFFFF',
                borderRadius: 14,
                border: '1px solid #D9E2DC',
                color: '#66716B',
              }}
            >
              <p style={{ margin: '0 0 8px', fontSize: 15, fontWeight: 600, color: '#202824' }}>
                No pharmacies match "{searchQuery}"
              </p>
              <p style={{ margin: '0 0 16px', fontSize: 13 }}>
                Try searching by area or clear your search query to view all verified pharmacies.
              </p>
              <button
                type="button"
                className="btn-outline"
                style={{ padding: '8px 18px', fontSize: 13, borderRadius: 8, cursor: 'pointer' }}
                onClick={() => {
                  setSearchQuery('');
                  setAreaFilter('All');
                }}
              >
                Reset Filters
              </button>
            </div>
          )}
        </section>
      )}

      {/* =========================================================================
          VIEW 2: UPLOAD DOCTOR'S PRESCRIPTION (SCREENSHOT 1)
          ========================================================================= */}
      {currentStep === 'prescription' && (
        <section
          id="prescription-upload"
          ref={prescriptionSectionRef}
          aria-label="Upload Doctor's Prescription"
          className={isHighlightingRx ? 'rx-section-highlight' : ''}
          style={{
            maxWidth: 760,
            margin: '0 auto 48px',
            padding: isHighlightingRx ? '16px' : '0px',
            transition: 'all 0.3s ease',
          }}
        >
          {/* Step 2 Indicator Badge matching Screenshot 1 */}
          <div style={{ textAlign: 'center', marginBottom: 20 }}>
            <span
              style={{
                display: 'inline-block',
                padding: '4px 14px',
                borderRadius: 20,
                fontSize: 11.5,
                fontWeight: 700,
                letterSpacing: '0.6px',
                textTransform: 'uppercase',
                backgroundColor: '#EBF5EE',
                color: '#146C43',
                border: '1px solid #C4E3D0',
              }}
            >
              STEP 2 · PRESCRIPTION UPLOAD
            </span>
          </div>

          {/* Prescription Header */}
          <div className="page-header-row" style={{ marginBottom: 20 }}>
            <div>
              <h1
                className="page-heading"
                style={{ fontSize: 26, fontWeight: 700, margin: '0 0 6px', color: '#202824' }}
              >
                Upload Doctor's Prescription
              </h1>
              <p className="page-subheading" style={{ margin: 0, fontSize: 14, color: '#66716B', lineHeight: 1.5 }}>
                Attach a clear digital scan, photo, or PDF prescription for licensed pharmacist verification.
              </p>
            </div>
          </div>

          {/* Selected Pharmacy Context Bar */}
          {selectedPharmacy && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: '#FFFFFF',
                border: '1px solid #D9E2DC',
                borderRadius: 10,
                padding: '10px 16px',
                marginBottom: 16,
                fontSize: 13,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ color: '#8F9A94' }}>Uploading for:</span>
                <strong style={{ color: '#146C43' }}>{selectedPharmacy.name}</strong>
                <span style={{ color: '#66716B' }}>({selectedPharmacy.area})</span>
              </div>
              <button
                type="button"
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#146C43',
                  fontWeight: 600,
                  fontSize: 12.5,
                  cursor: 'pointer',
                }}
                onClick={handleEditPharmacy}
              >
                Change
              </button>
            </div>
          )}

          {/* Prescription Requirements Alert Box */}
          <PrescriptionRequirements />

          {/* Large Dashed Drop Zone */}
          <FileDropZone
            prescriptionFile={activeFile}
            prescriptionPreviewUrl={activePreviewUrl}
            errorMessage={activeError}
            onFileAccepted={handleFileAccepted}
            onFileRemoved={handleFileRemoved}
            onError={handleErrorChange}
          />

          {/* Special Dispensing Notes for Pharmacist */}
          <DispensingNotes
            notes={activeNotes}
            onNotesChange={handleNotesChange}
          />

          {/* Inline Validation Error Banner */}
          {validationError && (
            <div
              className="error-banner"
              role="alert"
              style={{
                backgroundColor: '#FDE8E8',
                border: '1px solid #F8B4B4',
                borderRadius: 10,
                padding: '12px 16px',
                marginBottom: 18,
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                color: '#C53030',
                fontSize: 13.5,
                fontWeight: 500,
              }}
            >
              <AlertTriangle size={18} style={{ flexShrink: 0 }} />
              <span>{validationError}</span>
            </div>
          )}

          {/* Bottom Actions Row matching Screenshot 1 */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
              marginTop: 8,
            }}
          >
            <button
              type="button"
              className="btn-outline"
              style={{
                padding: '10px 22px',
                fontSize: 13.5,
                borderRadius: 8,
                backgroundColor: '#FFFFFF',
                border: '1px solid #D9E2DC',
                color: '#202824',
                fontWeight: 500,
                cursor: 'pointer',
              }}
              onClick={handleCancelPrescription}
            >
              Cancel
            </button>

            <button
              type="button"
              className="btn-primary"
              style={{
                width: 'auto',
                padding: '10px 24px',
                fontSize: 13.5,
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                borderRadius: 8,
                backgroundColor: '#146C43',
                color: '#FFFFFF',
                border: 'none',
                cursor: 'pointer',
                boxShadow: '0 2px 6px rgba(20, 108, 67, 0.2)',
              }}
              onClick={handleProceedToReview}
            >
              <span>Proceed to Request Review</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </section>
      )}

      {/* =========================================================================
          VIEW 3: REQUEST REVIEW
          ========================================================================= */}
      {currentStep === 'review' && (
        <section
          id="request-review"
          ref={reviewSectionRef}
          aria-label="Review Your Request"
          style={{ marginBottom: 60 }}
        >
          <RequestReview
            selectedPharmacy={selectedPharmacy}
            prescriptionFile={activeFile}
            prescriptionPreviewUrl={activePreviewUrl}
            dispensingNotes={activeNotes}
            selectedAddress={selectedAddress}
            isSubmitting={busy}
            onEditPharmacy={handleEditPharmacy}
            onEditPrescription={handleEditPrescription}
            onEditAddress={onOpenAddressManager}
            onSubmit={() => {
              if (onSubmitMedicineRequest) {
                onSubmitMedicineRequest();
              }
            }}
          />
        </section>
      )}
    </div>
  );
};

export default PharmacyOrderPage;
