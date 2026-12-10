import React, { useState } from 'react';
import {
  ArrowRight,
  Clock,
  FileUp,
  Heart,
  Lock,
  ShieldCheck,
  X,
} from './Icons';
import { SocialBrandLinks } from './Icons';
import mascotImg from '../assets/landing-mascot.webp';

export type PublicPageRoute = 'landing' | 'about' | 'how-it-works';

export interface PublicLayoutProps {
  activePage: PublicPageRoute;
  isAuthenticated?: boolean;
  onNavigatePublic: (page: PublicPageRoute) => void;
  onOpenAuth: (mode: 'login' | 'register', targetNav?: any, hint?: string) => void;
  children: React.ReactNode;
}

export function PublicLayout({
  activePage,
  isAuthenticated = false,
  onNavigatePublic,
  onOpenAuth,
  children,
}: PublicLayoutProps) {
  const [infoDialog, setInfoDialog] = useState<'app' | 'support' | 'legal' | null>(null);

  const handleGoLanding = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setInfoDialog(null);
    onNavigatePublic('landing');
  };

  return (
    <div className="landing-page-root public-page-shell">
      {/* Shared Top Navigation */}
      <div className="public-header-band">
        <header className="landing-header public-page-header">
          <a href="/" className="landing-brand" onClick={handleGoLanding}>
            <span className="landing-brand-mascot-wrap">
              <img src={mascotImg} alt="ZIVIPLUS Mascot" className="landing-brand-mascot" />
            </span>
            <span className="landing-brand-text">ZIVIPLUS</span>
          </a>

          <nav className="landing-nav" aria-label="Primary navigation">
            <button
              type="button"
              className={`landing-nav-link${activePage === 'about' ? ' is-active' : ''}`}
              aria-current={activePage === 'about' ? 'page' : undefined}
              onClick={() => onNavigatePublic('about')}
            >
              About Us
            </button>
            <button
              type="button"
              className={`landing-nav-link${activePage === 'how-it-works' ? ' is-active' : ''}`}
              aria-current={activePage === 'how-it-works' ? 'page' : undefined}
              onClick={() => onNavigatePublic('how-it-works')}
            >
              How It Works
            </button>
            <button
              type="button"
              className="landing-nav-outline-btn"
              onClick={() => setInfoDialog('app')}
            >
              <span>Get the App</span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M7 17 17 7" />
                <path d="M7 7h10v10" />
              </svg>
            </button>
            <button
              type="button"
              className="landing-nav-signin-btn"
              onClick={() => onOpenAuth('login', isAuthenticated ? 'dashboard' : undefined)}
            >
              {isAuthenticated ? 'Dashboard' : 'Sign In'}
            </button>
          </nav>
        </header>
      </div>

      <main className="public-page-main">{children}</main>

      {/* Reused Bright Green Footer */}
      <footer className="landing-footer">
        <div className="landing-footer-inner">
          <div className="landing-footer-brand-col">
            <a href="/" className="landing-footer-brand" onClick={handleGoLanding}>
              <img src={mascotImg} alt="ZIVIPLUS Logo" className="landing-footer-mascot" />
              <span className="landing-footer-brand-name">ZIVIPLUS</span>
            </a>
            <p className="landing-footer-copy">&copy; 2026 ZIVIPLUS. All rights reserved.</p>
          </div>

          <div className="landing-footer-col">
            <h3 className="landing-footer-heading">Company</h3>
            <ul className="landing-footer-links">
              <li><button type="button" onClick={() => onNavigatePublic('about')}>About Us</button></li>
              <li><button type="button" onClick={() => onNavigatePublic('how-it-works')}>How It Works</button></li>
              <li><button type="button" onClick={() => onNavigatePublic('about')}>Our Mission</button></li>
              <li><button type="button" onClick={() => onNavigatePublic('about')}>Our Vision</button></li>
            </ul>
          </div>

          <div className="landing-footer-col">
            <h3 className="landing-footer-heading">Support</h3>
            <ul className="landing-footer-links">
              <li><button type="button" onClick={() => setInfoDialog('support')}>Help &amp; Support</button></li>
              <li><button type="button" onClick={() => setInfoDialog('support')}>Contact Us</button></li>
              <li><button type="button" onClick={() => setInfoDialog('support')}>Report an Issue</button></li>
            </ul>
          </div>

          <div className="landing-footer-col">
            <h3 className="landing-footer-heading">Legal</h3>
            <ul className="landing-footer-links">
              <li><button type="button" onClick={() => setInfoDialog('legal')}>Terms &amp; Conditions</button></li>
              <li><button type="button" onClick={() => setInfoDialog('legal')}>Privacy Policy</button></li>
              <li><button type="button" onClick={() => setInfoDialog('legal')}>Cookie Policy</button></li>
            </ul>
          </div>

          <div className="landing-footer-col">
            <h3 className="landing-footer-heading">Follow Us</h3>
            <SocialBrandLinks
              className="landing-footer-socials"
              size={20}
              idPrefix="public"
              onSelectPlatform={() => onNavigatePublic('about')}
            />
          </div>
        </div>
      </footer>

      {/* Shared Get the App / Support / Legal Modal */}
      {infoDialog && (
        <div
          className="landing-modal-overlay"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setInfoDialog(null);
          }}
        >
          <div className="landing-modal-card landing-info-dialog">
            <div className="landing-modal-header">
              <div>
                <h3 className="landing-modal-title">
                  {infoDialog === 'app' && 'Get the ZIVIPLUS Mobile App'}
                  {infoDialog === 'support' && 'ZIVIPLUS Customer Support'}
                  {infoDialog === 'legal' && 'Privacy & Clinical Terms'}
                </h3>
                <p className="landing-modal-subtitle">
                  {infoDialog === 'app' && 'Carry prescriptions, live delivery maps, and refill reminders in your pocket.'}
                  {infoDialog === 'support' && 'Friendly order assistance for prescriptions, quotations, and home deliveries.'}
                  {infoDialog === 'legal' && 'Your health records and uploaded prescriptions remain confidential and encrypted.'}
                </p>
              </div>
              <button
                type="button"
                className="landing-modal-close"
                aria-label="Close dialog"
                onClick={() => setInfoDialog(null)}
              >
                <X size={18} />
              </button>
            </div>

            {infoDialog === 'app' && (
              <div className="landing-info-list">
                <div className="landing-info-item">
                  <span className="landing-info-icon"><FileUp size={20} /></span>
                  <div>
                    <strong>Android &amp; Mobile Web Ready</strong>
                    <p>Install ZIVIPLUS as a mobile companion app or add to your home screen for one-tap prescription refills.</p>
                  </div>
                </div>
                <div className="landing-info-item">
                  <span className="landing-info-icon"><Clock size={20} /></span>
                  <div>
                    <strong>Real-Time Alerts &amp; Live Tracking</strong>
                    <p>Instant push notifications for quotation readiness, pharmacy packing, and courier arrival alerts.</p>
                  </div>
                </div>
              </div>
            )}

            {infoDialog === 'support' && (
              <div className="landing-info-list">
                <div className="landing-info-item">
                  <span className="landing-info-icon"><Heart size={20} /></span>
                  <div>
                    <strong>Order &amp; Prescription Help</strong>
                    <p>Sign in to open a direct support request for any prescription review, estimate query, or delivery update.</p>
                  </div>
                </div>
                <div className="landing-info-item">
                  <span className="landing-info-icon"><Clock size={20} /></span>
                  <div>
                    <strong>Daily Care Desk</strong>
                    <p>Use Help &amp; Support inside your ZIVIPLUS account whenever you need assistance with an order.</p>
                  </div>
                </div>
              </div>
            )}

            {infoDialog === 'legal' && (
              <div className="landing-info-list">
                <div className="landing-info-item">
                  <span className="landing-info-icon"><Lock size={20} /></span>
                  <div>
                    <strong>Encrypted Prescription Storage</strong>
                    <p>Uploaded prescriptions are accessible only to dispensing pharmacists reviewing your order.</p>
                  </div>
                </div>
                <div className="landing-info-item">
                  <span className="landing-info-icon"><ShieldCheck size={20} /></span>
                  <div>
                    <strong>Compliance &amp; Transparent Billing</strong>
                    <p>Prescription medicines require valid medical prescriptions and customer confirmation of estimates.</p>
                  </div>
                </div>
              </div>
            )}

            <div className="landing-modal-footer-actions">
              <button
                type="button"
                className="landing-modal-secondary-btn"
                onClick={() => setInfoDialog(null)}
              >
                Close
              </button>
              <button
                type="button"
                className="landing-modal-primary-btn"
                onClick={() => {
                  setInfoDialog(null);
                  onOpenAuth('login', isAuthenticated ? 'dashboard' : undefined);
                }}
              >
                <span>{isAuthenticated ? 'Go to Dashboard' : 'Sign In to Continue'}</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

