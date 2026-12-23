import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  CreditCard,
  FileText,
  FileUp,
  House,
  MapPin,
  Package,
  Receipt,
  Truck,
  UserRound,
} from './Icons';
import { PublicLayout, type PublicPageRoute } from './PublicLayout';
import AnimatedContent from './AnimatedContent';
import pharmacistCareImg from '../assets/about-pharmacist-care.webp';

export interface HowItWorksPageProps {
  isAuthenticated?: boolean;
  onNavigatePublic: (page: PublicPageRoute) => void;
  onOpenAuth: (mode: 'login' | 'register', targetNav?: any, hint?: string) => void;
}

const PROCESS_STEPS = [
  {
    step: '01',
    title: 'Upload Your Prescription',
    desc: 'Upload a clear photo or document.',
    Icon: FileUp,
  },
  {
    step: '02',
    title: 'Prescription Review',
    desc: 'Pharmacy checks your prescription and medicine availability.',
    Icon: ClipboardList,
  },
  {
    step: '03',
    title: 'Receive Your Estimate',
    desc: 'Review medicine details and total cost.',
    Icon: Receipt,
  },
  {
    step: '04',
    title: 'Confirm Your Order',
    desc: 'Approve the estimate and select your address.',
    Icon: CheckCircle2,
  },
  {
    step: '05',
    title: 'Choose Your Payment Method',
    desc: 'Pay online or choose Cash on Delivery.',
    Icon: CreditCard,
  },
  {
    step: '06',
    title: 'Medicine Preparation',
    desc: 'Pharmacy prepares your medicines for pickup.',
    Icon: Package,
  },
  {
    step: '07',
    title: 'Track Your Delivery',
    desc: 'Track your order and receive updates.',
    Icon: Truck,
  },
  {
    step: '08',
    title: 'Receive Your Medicines',
    desc: 'Get your medicines at your doorstep.',
    Icon: House,
  },
];

const REQUIREMENTS_CARDS = [
  {
    step: '01',
    title: 'A Valid Prescription',
    desc: 'A clear and readable prescription for medicines that require one.',
    Icon: FileText,
  },
  {
    step: '02',
    title: 'Delivery Address',
    desc: 'Provide your correct address and contact details for delivery.',
    Icon: MapPin,
  },
  {
    step: '03',
    title: 'ZIVIPLUS Account',
    desc: 'Create an account to manage prescriptions, orders, payments and delivery updates.',
    Icon: UserRound,
  },
];

const FAQ_ITEMS = [
  {
    question: 'Do I need a prescription to order medicines?',
    answer:
      'A valid prescription is required for prescription-only medicines. Eligible non-prescription products can be requested without one.',
  },
  {
    question: 'Can I upload a handwritten prescription?',
    answer:
      'Yes. Upload a clear and readable image of your prescription. The pharmacy will review it before processing your request.',
  },
  {
    question: 'When do I need to make the payment?',
    answer:
      'Payment is required only after you receive and approve your final medicine estimate, unless you choose an available Cash on Delivery option.',
  },
  {
    question: 'Can I reject my medicine estimate?',
    answer:
      'Yes. You can review and reject the estimate before confirming your order.',
  },
  {
    question: 'Can I track my medicine delivery?',
    answer:
      'Yes. Once your order is confirmed, you can view its progress. Delivery tracking becomes available after a delivery partner is assigned.',
  },
  {
    question: 'How long will delivery take?',
    answer:
      'Delivery time depends on medicine availability, pharmacy preparation, your location and delivery partner availability.',
  },
  {
    question: 'What happens if a medicine is unavailable?',
    answer:
      'You will receive an update regarding medicine availability. Any changes requiring your approval should be communicated before order confirmation.',
  },
  {
    question: 'How can I contact customer support?',
    answer:
      'Use the existing Help & Support feature in your ZIVIPLUS account for assistance with prescriptions, orders, payments or deliveries.',
  },
];

export function HowItWorksPage({
  isAuthenticated = false,
  onNavigatePublic,
  onOpenAuth,
}: HowItWorksPageProps) {
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  return (
    <PublicLayout
      activePage="how-it-works"
      isAuthenticated={isAuthenticated}
      onNavigatePublic={onNavigatePublic}
      onOpenAuth={onOpenAuth}
    >
      {/* Hero Section */}
      <section className="public-hero-band">
        <div className="public-container public-hero-grid">
          <AnimatedContent distance={18} duration={0.5} trigger="mount" className="public-hero-copy">
            <span className="public-eyebrow">HOW ZIVIPLUS WORKS</span>
            <h1 className="public-hero-title">From Prescription to Your Doorstep.</h1>
            <p className="public-hero-desc">
              Ordering medicines has never been simpler. Upload your prescription, review your estimate and receive your medicines at home.
            </p>
            <div className="public-hero-actions">
              <button
                type="button"
                className="public-btn-primary"
                onClick={() =>
                  onOpenAuth(
                    'login',
                    'pharmacies',
                    'Sign in or create an account to choose a pharmacy and upload your prescription.'
                  )
                }
              >
                <FileUp size={18} />
                <span>Upload Prescription</span>
              </button>
            </div>
          </AnimatedContent>

          <div className="public-hero-media">
            <img
              src={pharmacistCareImg}
              alt="Licensed pharmacist reviewing and preparing customer prescription orders"
              className="public-hero-photo"
            />
          </div>
        </div>
      </section>

      {/* Step-by-Step Ordering Process */}
      <section className="public-process-section">
        <div className="public-process-sky">
          <div className="public-container">
            <h2 className="public-process-heading">Step-by-Step Ordering Process</h2>
          </div>

          <div className="public-process-clouds" aria-hidden="true">
            <svg className="public-process-cloud is-c1" viewBox="0 0 140 60" fill="none">
              <path d="M26 50h88a18 18 0 0 0 4-35.5A24 24 0 0 0 72 10a26 26 0 0 0-48 12A16 16 0 0 0 26 50Z" fill="#FFFFFF" />
            </svg>
            <svg className="public-process-cloud is-c2" viewBox="0 0 120 52" fill="none">
              <path d="M22 44h76a15 15 0 0 0 3-29.6A20 20 0 0 0 62 10a22 22 0 0 0-40 10A14 14 0 0 0 22 44Z" fill="#FFFFFF" />
            </svg>
            <svg className="public-process-cloud is-c3" viewBox="0 0 150 64" fill="none">
              <path d="M28 54h94a18 18 0 0 0 4-35.5A25 25 0 0 0 78 12a27 27 0 0 0-50 13A16 16 0 0 0 28 54Z" fill="#FFFFFF" />
            </svg>
            <svg className="public-process-cloud is-c4" viewBox="0 0 116 50" fill="none">
              <path d="M20 42h74a14 14 0 0 0 3-27.6A19 19 0 0 0 60 10a21 21 0 0 0-39 10A13 13 0 0 0 20 42Z" fill="#FFFFFF" />
            </svg>
          </div>

          <div className="public-process-rocket-wrap" aria-hidden="true">
            <svg className="public-process-rocket" viewBox="0 0 160 220" fill="none">
              <defs>
                <linearGradient id="rocketBodyGrad" x1="48" y1="30" x2="112" y2="140" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="65%" stopColor="#F1F5F9" />
                  <stop offset="100%" stopColor="#DCE5E0" />
                </linearGradient>
                <linearGradient id="rocketFlameGrad" x1="80" y1="138" x2="80" y2="218" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#74E320" />
                  <stop offset="45%" stopColor="#94F042" stopOpacity="0.85" />
                  <stop offset="100%" stopColor="#B8F296" stopOpacity="0" />
                </linearGradient>
              </defs>
              {/* Exhaust plume */}
              <path d="M62 140 C56 170, 52 195, 58 218 L102 218 C108 195, 104 170, 98 140 Z" fill="url(#rocketFlameGrad)" />
              <path d="M72 142 C68 158, 70 174, 80 186 C90 174, 92 158, 88 142 Z" fill="#ECFCCB" />
              {/* Left & Right Fins */}
              <path d="M52 104 C36 114, 34 134, 42 146 C48 140, 52 134, 58 132 Z" fill="#65D618" />
              <path d="M108 104 C124 114, 126 134, 118 146 C112 140, 108 134, 102 132 Z" fill="#65D618" />
              {/* Rocket Body */}
              <path d="M80 10 C56 38, 48 82, 54 136 L106 136 C112 82, 104 38, 80 10 Z" fill="url(#rocketBodyGrad)" />
              {/* Green Nose Cone */}
              <path d="M80 10 C70 22, 64 34, 60 44 L100 44 C96 34, 90 22, 80 10 Z" fill="#65D618" />
              {/* Center Fin */}
              <path d="M80 112 C76 122, 76 136, 80 144 C84 136, 84 122, 80 112 Z" fill="#4BA00C" />
              {/* Porthole Window */}
              <circle cx="80" cy="68" r="15" fill="#4BA00C" />
              <circle cx="80" cy="68" r="10.5" fill="#14451E" />
              <circle cx="76.5" cy="64.5" r="3" fill="#FFFFFF" fillOpacity="0.65" />
              {/* Brand Label */}
              <text x="80" y="102" textAnchor="middle" fill="#1F2937" fontSize="11.5" fontWeight="800" letterSpacing="0.06em" fontFamily="inherit">
                ZIVIPLUS
              </text>
            </svg>
          </div>

          <svg
            className="public-process-wave"
            viewBox="0 0 1440 120"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="cloudWaveGrad" x1="0" y1="0" x2="0" y2="120" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="75%" stopColor="#F8FBF7" />
                <stop offset="100%" stopColor="#EEF6EC" />
              </linearGradient>
              <linearGradient id="centerExhaustWaveGrad" x1="720" y1="0" x2="720" y2="120" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#84EB34" stopOpacity="0.92" />
                <stop offset="65%" stopColor="#B4F488" stopOpacity="0.72" />
                <stop offset="100%" stopColor="#B4F488" stopOpacity="0" />
              </linearGradient>
            </defs>
            {/* White cloud ribbon with scalloped bottom edge over the 8 columns */}
            <path
              d="M0,48 C90,22 180,22 270,42 C360,60 450,56 540,36 C625,18 675,6 704,0 L736,0 C765,6 815,18 900,36 C990,56 1080,60 1170,42 C1260,22 1350,22 1440,48 L1440,86 C1350,58 1260,58 1170,76 C1080,94 990,92 900,72 C815,54 765,44 742,32 L698,32 C675,44 625,54 540,72 C450,92 360,94 270,76 C180,58 90,58 0,86 Z"
              fill="url(#cloudWaveGrad)"
            />
            {/* Center rocket exhaust blending down into columns 04 & 05 */}
            <path
              d="M698,0 L742,0 C746,42 758,82 780,118 L660,118 C682,82 694,42 698,0 Z"
              fill="url(#centerExhaustWaveGrad)"
            />
          </svg>
        </div>

        <div className="public-process-columns">
          {PROCESS_STEPS.map(({ step, title, desc, Icon }, idx) => (
            <article key={step} className={`public-process-col is-col-${idx + 1}`}>
              <div className="public-process-col-icon" aria-hidden="true">
                <Icon size={34} strokeWidth={1.85} />
              </div>
              <h3 className="public-process-col-title">{title}</h3>
              <p className="public-process-col-desc">{desc}</p>
              <span className="public-process-col-num">{step}</span>
            </article>
          ))}
        </div>
      </section>

      {/* What You Need to Get Started */}
      <section className="public-section public-started-section">
        <div className="public-container">
          <div className="public-section-intro public-started-intro">
            <h2 className="public-section-heading">What You Need to Get Started</h2>
          </div>

          <div className="public-started-grid">
            {REQUIREMENTS_CARDS.map(({ step, title, desc, Icon }) => (
              <div key={title} className="public-started-item">
                <div className="public-started-pedestal" aria-hidden="true" />
                <article className="public-started-circle">
                  <span className="public-started-badge">{step}</span>
                  <div className="public-started-icon" aria-hidden="true">
                    <Icon size={32} strokeWidth={2} />
                  </div>
                  <h3 className="public-started-title">{title}</h3>
                  <p className="public-started-desc">{desc}</p>
                </article>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Frequently Asked Questions */}
      <section className="public-section public-section--white public-faq-section">
        <div className="public-container public-faq-split">
          <div className="public-faq-aside">
            <span className="public-eyebrow">COMMON QUESTIONS</span>
            <h2 className="public-section-heading">Frequently Asked Questions</h2>
            <p className="public-faq-lead">
              Everything you need to know about uploading prescriptions, reviewing estimates, payments, and tracking your doorstep delivery.
            </p>
            <div className="public-faq-help-card">
              <strong>Need more help?</strong>
              <p>
                Use the Help &amp; Support section inside your ZIVIPLUS account or reach us at{' '}
                <a href="mailto:support@ziviplus.com">support@ziviplus.com</a>.
              </p>
            </div>
          </div>

          <div className="public-faq-list">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              const numLabel = String(idx + 1).padStart(2, '0');
              return (
                <div key={item.question} className={`public-faq-item${isOpen ? ' is-open' : ''}`}>
                  <button
                    type="button"
                    className="public-faq-trigger"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                  >
                    <span className="public-faq-qwrap">
                      <span className="public-faq-num" aria-hidden="true">{numLabel}</span>
                      <span className="public-faq-qtext">{item.question}</span>
                    </span>
                    <span className="public-faq-toggle" aria-hidden="true">
                      <ChevronDown size={18} className="public-faq-chevron" />
                    </span>
                  </button>
                  {isOpen && (
                    <div className="public-faq-panel">
                      <p>{item.answer}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Final CTA Section */}
      <section className="public-section public-section--cta">
        <div className="public-container public-cta-box">
          <h2 className="public-cta-title">Ready to Order Your Medicines?</h2>
          <p className="public-cta-desc">
            Upload your prescription and let ZIVIPLUS simplify your medicine ordering experience.
          </p>
          <div className="public-cta-actions">
            <button
              type="button"
              className="public-btn-primary"
              onClick={() =>
                onOpenAuth(
                  'login',
                  'pharmacies',
                  'Sign in or create an account to choose a pharmacy and upload your prescription.'
                )
              }
            >
              <span>Get Started</span>
              <ArrowRight size={17} />
            </button>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

