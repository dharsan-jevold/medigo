import React, { useState, useRef, useCallback } from 'react';
import {
  FileUp,
  FileText,
  Check,
  AlertTriangle,
  X,
} from '../Icons';

export interface FileDropZoneProps {
  prescriptionFile: File | null;
  prescriptionPreviewUrl: string;
  errorMessage: string;
  onFileAccepted: (file: File, previewUrl: string) => void;
  onFileRemoved: () => void;
  onError: (errorMsg: string) => void;
}

const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
];

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const FileDropZone: React.FC<FileDropZoneProps> = ({
  prescriptionFile,
  prescriptionPreviewUrl,
  errorMessage,
  onFileAccepted,
  onFileRemoved,
  onError,
}) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateAndProcessFile = useCallback(
    (file: File) => {
      onError('');

      // 1. Validate File Type
      const isAllowedType =
        ALLOWED_MIME_TYPES.includes(file.type.toLowerCase()) ||
        /\.(pdf|jpe?g|png|webp)$/i.test(file.name);

      if (!isAllowedType) {
        onError('Invalid file type. Please upload PDF, JPG, PNG or WebP.');
        return false;
      }

      // 2. Validate File Size
      if (file.size > MAX_FILE_SIZE_BYTES) {
        onError('File is too large. Maximum allowed size is 10 MB.');
        return false;
      }

      // 3. Generate Preview if Image
      let previewUrl = '';
      if (file.type.startsWith('image/')) {
        previewUrl = URL.createObjectURL(file);
      }

      onFileAccepted(file, previewUrl);
      return true;
    },
    [onFileAccepted, onError]
  );

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      validateAndProcessFile(e.dataTransfer.files[0]);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      validateAndProcessFile(e.target.files[0]);
    }
    // Reset input value so re-uploading the same file works
    e.target.value = '';
  };

  const handleZoneClick = () => {
    fileInputRef.current?.click();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fileInputRef.current?.click();
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes >= 1024 * 1024) {
      return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    }
    return `${(bytes / 1024).toFixed(1)} KB`;
  };

  return (
    <div>
      {/* Hidden Native File Input */}
      <input
        ref={fileInputRef}
        id="prescriptionFileInput"
        type="file"
        accept=".pdf,application/pdf,.jpg,.jpeg,image/jpeg,.png,image/png,.webp,image/webp"
        style={{ display: 'none' }}
        onChange={handleInputChange}
        aria-label="Upload doctor prescription"
      />

      {/* Large Dashed Drop Zone */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload prescription file dropzone. Click or drag doctor prescription here."
        onClick={handleZoneClick}
        onKeyDown={handleKeyDown}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        style={{
          border: isDragOver ? '2px dashed #15803d' : '2px dashed #93c5aa',
          borderRadius: 16,
          padding: '40px 24px',
          textAlign: 'center',
          backgroundColor: isDragOver ? '#f0fdf4' : '#ffffff',
          marginBottom: 16,
          cursor: 'pointer',
          transition: 'all 0.2s ease',
          outline: 'none',
          boxShadow: isDragOver ? '0 0 0 4px rgba(21, 128, 61, 0.12)' : 'none',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 56,
            height: 56,
            borderRadius: 14,
            backgroundColor: isDragOver ? '#dcfce7' : '#ebf5ee',
            margin: '0 auto 14px',
            color: '#146C43',
          }}
          aria-hidden="true"
        >
          <FileUp size={32} />
        </div>

        <h3
          style={{
            margin: '0 0 6px',
            fontSize: 17,
            fontWeight: 600,
            color: '#202824',
          }}
        >
          {isDragOver ? 'Drop prescription here' : 'Click or drag doctor prescription here'}
        </h3>

        <p style={{ margin: '0 0 16px', fontSize: 13, color: '#8F9A94' }}>
          Supports PDF, JPG, PNG or WebP files (up to 10 MB)
        </p>

        <button
          type="button"
          className="btn-primary"
          style={{
            width: 'auto',
            margin: '0 auto',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '10px 20px',
            borderRadius: 8,
            fontSize: 13.5,
            fontWeight: 600,
            backgroundColor: '#146C43',
            color: '#FFFFFF',
            border: 'none',
            cursor: 'pointer',
          }}
          onClick={(e) => {
            e.stopPropagation();
            fileInputRef.current?.click();
          }}
        >
          <FileUp size={16} />
          <span>Select File from Computer / Camera</span>
        </button>
      </div>

      {/* Error Banner */}
      {errorMessage && (
        <div
          className="error-banner"
          role="alert"
          style={{
            backgroundColor: '#FDE8E8',
            border: '1px solid #F8B4B4',
            borderRadius: 10,
            padding: '12px 16px',
            marginBottom: 16,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            color: '#C53030',
            fontSize: 13,
          }}
        >
          <AlertTriangle size={16} style={{ flexShrink: 0 }} />
          <span style={{ flex: 1 }}>{errorMessage}</span>
          <button
            type="button"
            aria-label="Dismiss error"
            onClick={() => onError('')}
            style={{
              background: 'none',
              border: 'none',
              color: '#C53030',
              cursor: 'pointer',
              padding: 2,
              display: 'flex',
            }}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Uploaded File Preview Card */}
      {prescriptionFile && (
        <div
          style={{
            backgroundColor: '#FFFFFF',
            border: '1px solid #D9E2DC',
            borderRadius: 14,
            padding: 16,
            marginBottom: 20,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            boxShadow: '0 1px 3px rgba(32, 40, 36, 0.04)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
            {prescriptionPreviewUrl ? (
              <img
                src={prescriptionPreviewUrl}
                alt="Prescription preview thumbnail"
                style={{
                  width: 54,
                  height: 54,
                  objectFit: 'cover',
                  borderRadius: 8,
                  border: '1px solid #D9E2DC',
                  flexShrink: 0,
                }}
              />
            ) : (
              <div
                style={{
                  width: 54,
                  height: 54,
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
                <FileText size={28} />
              </div>
            )}

            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: 14,
                  fontWeight: 600,
                  color: '#202824',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  maxWidth: 320,
                }}
                title={prescriptionFile.name}
              >
                {prescriptionFile.name}
              </div>

              <div
                style={{
                  fontSize: 12,
                  color: '#8F9A94',
                  marginTop: 3,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  flexWrap: 'wrap',
                }}
              >
                <span>{formatFileSize(prescriptionFile.size)}</span>
                <span>·</span>
                <span>{prescriptionFile.type || 'Prescription Document'}</span>
                <span>·</span>
                <span
                  style={{
                    color: '#15803d',
                    fontWeight: 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 3,
                  }}
                >
                  <Check size={13} color="#15803d" />
                  Ready for Pharmacist
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            style={{
              background: 'none',
              border: 'none',
              color: '#C53030',
              fontWeight: 700,
              fontSize: 13,
              cursor: 'pointer',
              padding: '6px 12px',
              borderRadius: 6,
              flexShrink: 0,
            }}
            onClick={onFileRemoved}
          >
            Remove File
          </button>
        </div>
      )}
    </div>
  );
};

export default FileDropZone;
