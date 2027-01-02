import { useEffect, useRef } from 'react';

type GoogleIdentity = {
  accounts: { id: {
    initialize(options: { client_id: string; callback: (response: { credential?: string }) => void; auto_select: boolean }): void;
    renderButton(element: HTMLElement, options: { type: string; theme: string; size: string; text: string; width: number }): void;
    cancel(): void;
  } };
};

declare global { interface Window { google?: GoogleIdentity } }

const scriptUrl = 'https://accounts.google.com/gsi/client';
let scriptPromise: Promise<void> | undefined;

function loadGoogleIdentity(): Promise<void> {
  if (window.google) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = scriptUrl;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Google Sign-In could not load. Please try again.'));
      document.head.appendChild(script);
    }).catch((error) => { scriptPromise = undefined; throw error; });
  }
  return scriptPromise!;
}

export function GoogleSignIn({ onCredential, onError }: { onCredential: (idToken: string) => void; onError: (message: string) => void }) {
  const container = useRef<HTMLDivElement>(null);
  const callback = useRef(onCredential);
  callback.current = onCredential;
  useEffect(() => {
    let mounted = true;
    let resizeObserver: ResizeObserver | undefined;
    const clientId = import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID;
    if (!clientId) { onError('Google Sign-In is not configured.'); return; }
    void loadGoogleIdentity().then(() => {
      if (!mounted || !container.current || !window.google) return;
      window.google.accounts.id.initialize({ client_id: clientId, auto_select: false, callback: (response) => {
        if (response.credential) callback.current(response.credential);
        else onError('Google did not return a sign-in credential.');
      } });
      let renderedWidth = 0;
      const renderButton = () => {
        if (!container.current || !window.google) return;
        const width = Math.min(Math.floor(container.current.clientWidth || 320), 400);
        if (width === renderedWidth) return;
        renderedWidth = width;
        container.current.replaceChildren();
        window.google.accounts.id.renderButton(container.current, { type: 'standard', theme: 'outline', size: 'large', text: 'continue_with', width });
      };
      resizeObserver = new ResizeObserver(renderButton);
      resizeObserver.observe(container.current);
      renderButton();
    }).catch((error) => { if (mounted) onError(error instanceof Error ? error.message : 'Google Sign-In could not load.'); });
    return () => { mounted = false; resizeObserver?.disconnect(); window.google?.accounts.id.cancel(); };
  }, []);
  return <div className="delivery-google-signin" ref={container} aria-label="Continue with Google" />;
}
