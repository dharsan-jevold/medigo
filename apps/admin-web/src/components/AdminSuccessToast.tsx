import { useEffect, useRef } from 'react';

export function AdminSuccessToast({
  message,
  onDismiss,
  title = 'Action completed',
}: {
  message: string;
  onDismiss: () => void;
  title?: string;
}) {
  const onDismissRef = useRef(onDismiss);

  useEffect(() => {
    onDismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => onDismissRef.current(), 5000);
    return () => window.clearTimeout(timeoutId);
  }, [message]);

  return <div className="admin-success-toast-overlay">
    <div className="admin-success-toast" role="status" aria-live="polite">
      <span className="admin-success-toast-icon" aria-hidden="true">✓</span>
      <div className="admin-success-toast-copy"><strong>{title}</strong><p>{message}</p></div>
      <button type="button" className="admin-success-toast-dismiss" aria-label="Dismiss notification" onClick={onDismiss}>×</button>
    </div>
  </div>;
}
