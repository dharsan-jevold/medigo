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
    desc: 'Take a clear photo of your prescription or upload an existing prescription document. Provide the prescription issue date and any required information.',
    Icon: FileUp,
  },
  {
    step: '02',
    title: 'Prescription Review',
    desc: 'Your request is forwarded to a pharmacy partner. The pharmacy reviews your prescription and checks medicine availability.',
    Icon: ClipboardList,
  },
  {
    step: '03',
    title: 'Receive Your Estimate',
    desc: 'Once the pharmacy completes its review, ZIVIPLUS provides the final estimate for your requested medicines. You can review the medicine details and total cost before proceeding.',
    Icon: Receipt,
  },
  {
    step: '04',
    title: 'Confirm Your Order',
    desc: 'Review and approve the estimate. Select your delivery address and confirm your medicine order.',
    Icon: CheckCircle2,
  },
  {
    step: '05',
    title: 'Choose Your Payment Method',
    desc: 'Complete your payment using the available online payment options or select Cash on Delivery, where supported.',
    Icon: CreditCard,
  },
  {
    step: '06',
    title: 'Medicine Preparation',
    desc: 'The pharmacy prepares your confirmed medicine order for pickup by a delivery partner.',
    Icon: Package,
  },
  {
    step: '07',
    title: 'Track Your Delivery',
    desc: 'Once a delivery partner is assigned, track your order and receive updates about its delivery progress.',
    Icon: Truck,
  },
  {
    step: '08',
    title: 'Receive Your Medicines',
    desc: 'Your medicines are delivered to your selected address. You can view your completed order and receipt in your account.',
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
      <section className="public-section public-section--white">
        <div className="public-container">
          <div className="public-section-intro">
            <h2 className="public-section-heading">Step-by-Step Ordering Process</h2>
          </div>

          <div className="public-timeline-list">
            {PROCESS_STEPS.map(({ step, title, desc, Icon }) => (
              <article key={step} className="public-timeline-item">
                <div className="public-timeline-marker">
                  <span className="public-step-number">Step {step}</span>
                  <span className="public-icon-badge" aria-hidden="true">
                    <Icon size={20} />
                  </span>
                </div>
                <div className="public-timeline-card">
                  <h3 className="public-timeline-title">
                    Step {step} — {title}
                  </h3>
                  <p className="public-body-text">{desc}</p>
                </div>
              </article>
            ))}
          </div>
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
      <section className="public-section public-section--white">
        <div className="public-container public-faq-wrap">
          <div className="public-section-intro">
            <h2 className="public-section-heading">Frequently Asked Questions</h2>
          </div>

          <div className="public-faq-list">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div key={item.question} className={`public-faq-item${isOpen ? ' is-open' : ''}`}>
                  <button
                    type="button"
                    className="public-faq-trigger"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                  >
                    <span>{item.question}</span>
                    <ChevronDown size={20} className="public-faq-chevron" aria-hidden="true" />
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

