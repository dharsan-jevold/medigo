import { useEffect, useRef, useState } from 'react';
import { InlineIcon } from './InlineIcon';

type PrescriptionFile = { id: string; originalName: string; mimeType: string };
type Props = {
  orderId: string;
  files: PrescriptionFile[];
  verificationStatus?: string | null;
  view: (orderId: string, fileId: string) => Promise<string>;
};

export default function PrescriptionPanel({ orderId, files, verificationStatus, view }: Props) {
  const [selectedId, setSelectedId] = useState(files[0]?.id ?? '');
  const file = files.find(item => item.id === selectedId) ?? files[0];
  const [preview, setPreview] = useState<{ fileId: string; url: string } | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [zoom, setZoom] = useState(1);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const fileId = file?.id;
  const url = preview?.fileId === fileId ? preview.url : undefined;
  const isImage = file?.mimeType.startsWith('image/');
  const isPdf = file?.mimeType === 'application/pdf';

  useEffect(() => {
    let active = true;
    let objectUrl: string | undefined;
    setPreview(null);
    setError('');
    setZoom(1);
    if (viewportRef.current) viewportRef.current.scrollTo(0, 0);
    if (fileId) {
      void view(orderId, fileId).then(result => {
        if (!active) { URL.revokeObjectURL(result); return; }
        objectUrl = result;
        setPreview({ fileId, url: result });
      }).catch(cause => {
        if (active) setError(cause instanceof Error ? cause.message : 'Could not load prescription.');
      });
    }
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [orderId, fileId, view, attempt]);

  function renderDocument(expanded = false) {
    if (!file) return <p className="rx-document-message">No prescription attached.</p>;
    if (error) return <div className="rx-document-message" role="alert">
      <InlineIcon name="alert" size={24} />
      <p>{error}</p>
      <button type="button" onClick={() => setAttempt(value => value + 1)}>Try again</button>
    </div>;
    if (!url) return <p className="rx-document-message" role="status">Loading prescription…</p>;
    if (isImage) return <div className={`rx-document-image-canvas${expanded ? ' is-expanded' : ''}`} style={expanded ? undefined : { width: `${zoom * 100}%` }}>
      <img src={url} alt={`Prescription: ${file.originalName}`} onError={() => setError('This image could not be displayed. Try again or request a clearer prescription.')} />
    </div>;
    if (isPdf) return <iframe src={`${url}#toolbar=0`} title={`Prescription: ${file.originalName}`} />;
    return <div className="rx-document-message"><InlineIcon name="file" size={28} /><p>This file cannot be previewed. Request an image or PDF prescription.</p></div>;
  }

  return <aside className="rx-document-panel" aria-labelledby="rx-document-title">
    <header className="rx-document-heading">
      <h2 id="rx-document-title">Prescription</h2>
      {verificationStatus === 'VERIFIED' && <span className="rx-verification-pill is-verified"><InlineIcon name="check" size={13} /> Verified</span>}
      {verificationStatus === 'VERIFICATION_REQUIRED' && <span className="rx-verification-pill is-required"><InlineIcon name="alert" size={13} /> Verify details</span>}
      {verificationStatus === 'REJECTED' && <span className="rx-verification-pill is-rejected">Rejected</span>}
    </header>
    {files.length > 1 && <div className="rx-document-filebar">
      <label className="rx-document-select"><span className="sr-only">Prescription file</span>
        <select value={file?.id ?? ''} onChange={event => setSelectedId(event.target.value)}>
          {files.map((item, index) => <option key={item.id} value={item.id}>Document {index + 1}</option>)}
        </select>
      </label>
      <span className="rx-document-count">{files.findIndex(item => item.id === file?.id) + 1} / {files.length}</span>
    </div>}
    <div className="rx-document-toolbar" aria-label="Prescription controls">
      {isImage && <div className="rx-document-zoom">
        <button type="button" aria-label="Zoom out prescription" disabled={!url || !!error || zoom <= 1} onClick={() => setZoom(value => Math.max(1, value - .25))}>−</button>
        <button type="button" aria-label="Fit prescription to panel" disabled={!url || !!error} onClick={() => { setZoom(1); viewportRef.current?.scrollTo(0, 0); }}>{zoom === 1 ? 'Fit width' : `${Math.round(zoom * 100)}%`}</button>
        <button type="button" aria-label="Zoom in prescription" disabled={!url || !!error || zoom >= 3} onClick={() => setZoom(value => Math.min(3, value + .25))}>+</button>
      </div>}
      <button type="button" disabled={!url || !!error || (!isImage && !isPdf)} onClick={() => dialogRef.current?.showModal()}>Expand</button>
    </div>
    <div className="rx-document-viewport" ref={viewportRef} tabIndex={0} role="region" aria-label="Prescription preview">{renderDocument()}</div>
    <details className="rx-document-checklist">
      <summary>Prescription verification checklist</summary>
      <p>Check the provider’s credentials, patient details, medicines, dosage, and issue date. Use “Invalid prescription” for non-prescription documents.</p>
    </details>
    <dialog className="rx-document-dialog" ref={dialogRef} aria-label="Expanded prescription" onClick={event => { if (event.target === event.currentTarget) dialogRef.current?.close(); }}>
      <header><strong>{file?.originalName}</strong><button type="button" onClick={() => dialogRef.current?.close()}>Close</button></header>
      <div className="rx-document-expanded">{renderDocument(true)}</div>
    </dialog>
  </aside>;
}
