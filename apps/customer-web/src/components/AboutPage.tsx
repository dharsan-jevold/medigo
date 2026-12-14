import React from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  FileUp,
  Heart,
  MapPin,
  Receipt,
  ShieldCheck,
  Truck,
  UserRound,
} from './Icons';
import { PublicLayout, type PublicPageRoute } from './PublicLayout';
import AnimatedContent from './AnimatedContent';
import priorityBannerImg from '../assets/landing-priority-banner.webp';
import pharmacyStorefrontImg from '../assets/about-pharmacy-storefront.webp';
import pharmacistCareImg from '../assets/about-pharmacist-care.webp';
import mascotImg from '../assets/landing-mascot.webp';

export interface AboutPageProps {
  isAuthenticated?: boolean;
  onNavigatePublic: (page: PublicPageRoute) => void;
  onOpenAuth: (mode: 'login' | 'register', targetNav?: any, hint?: string) => void;
}

const WHY_CHOOSE_HEX_CARDS = [
  {
    num: 1,
    title: 'Trusted Pharmacy Partners',
    desc: 'Medicines from verified and reliable pharmacies.',
    Icon: Building2,
    posClass: 'is-pos-1',
  },
  {
    num: 2,
    title: 'Simple Prescription Upload',
    desc: 'Upload your prescription easily from phone or computer.',
    Icon: FileUp,
    posClass: 'is-pos-2',
  },
  {
    num: 3,
    title: 'Transparent Pricing',
    desc: 'View the estimate before confirming your order.',
    Icon: Receipt,
    posClass: 'is-pos-3',
  },
  {
    num: 4,
    title: 'Convenient Doorstep Delivery',
    desc: 'Get your medicines delivered to your address.',
    Icon: Truck,
    posClass: 'is-pos-4',
  },
  {
    num: 5,
    title: 'Real-Time Order Tracking',
    desc: 'Track your order from review to delivery.',
    Icon: MapPin,
    posClass: 'is-pos-5',
  },
  {
    num: 6,
    title: 'Designed for Everyone',
    desc: 'Easy and accessible for individuals, families, and senior citizens.',
    Icon: UserRound,
    posClass: 'is-pos-6',
  },
];

const HEALTHCARE_AUDIENCE = [
  'Senior citizens',
  'Individuals requiring regular medication',
  'Busy professionals',
  'Families and caregivers',
];

export function AboutPage({
  isAuthenticated = false,
  onNavigatePublic,
  onOpenAuth,
}: AboutPageProps) {
  return (
    <PublicLayout
      activePage="about"
      isAuthenticated={isAuthenticated}
      onNavigatePublic={onNavigatePublic}
      onOpenAuth={onOpenAuth}
    >
      {/* Hero Section */}
      <section className="public-hero-band">
        <div className="public-container public-hero-grid">
          <AnimatedContent distance={18} duration={0.5} trigger="mount" className="public-hero-copy">
            <span className="public-eyebrow">ABOUT ZIVIPLUS</span>
            <h1 className="public-hero-title">Making Healthcare More Accessible.</h1>
            <p className="public-hero-desc">
              ZIVIPLUS connects you with trusted pharmacies, making it easier to order medicines and receive them at your doorstep. We bring convenience, transparency and care together through a simple digital platform.
            </p>
            <div className="public-hero-actions">
              <button
                type="button"
                className="public-btn-primary"
                onClick={() =>
                  onOpenAuth(
                    'login',
                    'dashboard',
                    'Sign in or create a ZIVIPLUS account to get started.'
                  )
                }
              >
                <span>Get Started</span>
                <ArrowRight size={17} />
              </button>
            </div>
          </AnimatedContent>

          <div className="public-hero-media">
            <img
              src={priorityBannerImg}
              alt="ZIVIPLUS courier delivering medicines safely to a senior citizen at home"
              className="public-hero-photo"
            />
          </div>
        </div>
      </section>

      {/* Who We Are */}
      <section className="public-section public-section--white">
        <div className="public-container public-split-grid">
          <div className="public-media-card">
            <img
              src={pharmacyStorefrontImg}
              alt="Licensed neighborhood pharmacy storefront connected with ZIVIPLUS"
              className="public-section-photo"
            />
          </div>

          <div className="public-split-copy">
            <h2 className="public-section-heading">Healthcare, Without the Hassle.</h2>
            <p className="public-body-text">
              ZIVIPLUS is a medicine delivery platform designed to simplify the way people access their everyday medicines. Instead of visiting multiple pharmacies or waiting in long queues, customers can upload their prescriptions, receive medicine estimates and arrange delivery directly from their homes.
            </p>
            <p className="public-body-text">
              Our platform connects customers, pharmacy partners and delivery partners through one convenient experience.
            </p>
          </div>
        </div>
      </section>

      {/* Our Mission & Our Vision */}
      <section className="public-section public-section--tint">
        <div className="public-container public-two-col-grid">
          <article className="public-feature-box">
            <div className="public-icon-badge" aria-hidden="true">
              <Heart size={22} />
            </div>
            <h2 className="public-card-heading">Our Mission</h2>
            <p className="public-body-text">
              To make essential medicines more accessible through a simple, reliable and user-friendly digital platform that supports individuals, families and senior citizens.
            </p>
          </article>

          <article className="public-feature-box">
            <div className="public-icon-badge" aria-hidden="true">
              <ShieldCheck size={22} />
            </div>
            <h2 className="public-card-heading">Our Vision</h2>
            <p className="public-body-text">
              To build a connected healthcare ecosystem where accessing medicines is convenient, transparent and dependable for everyone.
            </p>
          </article>
        </div>
      </section>

      {/* Why Choose ZIVIPLUS? */}
      <section className="public-section public-section--white public-why-hex-section">
        <svg className="public-why-corner-wave is-top-left" viewBox="0 0 260 220" fill="none" aria-hidden="true">
          <path d="M0 0H210C152 38 118 106 74 148C38 182 14 200 0 210V0Z" fill="url(#whyCornerTop)" opacity="0.9" />
          <path d="M0 170C52 146 94 114 134 64C162 30 186 12 222 0" stroke="#A7E08B" strokeWidth="2" opacity="0.65" />
          <defs>
            <linearGradient id="whyCornerTop" x1="0" y1="0" x2="180" y2="180" gradientUnits="userSpaceOnUse">
              <stop stopColor="#4BA00C" />
              <stop offset="1" stopColor="#8CE23C" stopOpacity="0.35" />
            </linearGradient>
          </defs>
        </svg>

        <svg className="public-why-corner-wave is-bottom-right" viewBox="0 0 280 230" fill="none" aria-hidden="true">
          <path d="M280 230H48C108 186 156 126 198 76C228 40 254 18 280 6V230Z" fill="url(#whyCornerBot)" opacity="0.9" />
          <path d="M18 230C88 194 142 140 192 78C222 40 250 18 280 2" stroke="#A7E08B" strokeWidth="2" opacity="0.65" />
          <defs>
            <linearGradient id="whyCornerBot" x1="280" y1="230" x2="70" y2="40" gradientUnits="userSpaceOnUse">
              <stop stopColor="#4BA00C" />
              <stop offset="1" stopColor="#8CE23C" stopOpacity="0.35" />
            </linearGradient>
          </defs>
        </svg>

        <div className="public-container">
          <div className="public-section-intro public-why-intro">
            <h2 className="public-section-heading">
              Why Choose <span className="public-why-heading-accent">ZIVIPLUS?</span>
            </h2>
            <span className="public-why-heading-bar" aria-hidden="true" />
          </div>

          <div className="public-why-hex-stage">
            <svg
              className="public-why-hex-connectors"
              viewBox="0 0 1040 820"
              fill="none"
              aria-hidden="true"
            >
              {/* Radial curved/straight connectors from center circle to each rounded hexagon */}
              <path d="M 480 306 C 468 272 454 256 436 244" stroke="#4BA00C" strokeWidth="3.5" strokeLinecap="round" />
              <circle cx="436" cy="244" r="5.5" fill="#4BA00C" />

              <path d="M 560 306 C 572 272 586 256 604 244" stroke="#4BA00C" strokeWidth="3.5" strokeLinecap="round" />
              <circle cx="604" cy="244" r="5.5" fill="#4BA00C" />

              <line x1="398" y1="410" x2="314" y2="410" stroke="#4BA00C" strokeWidth="3.5" strokeLinecap="round" />
              <circle cx="314" cy="410" r="5.5" fill="#4BA00C" />

              <line x1="642" y1="410" x2="726" y2="410" stroke="#4BA00C" strokeWidth="3.5" strokeLinecap="round" />
              <circle cx="726" cy="410" r="5.5" fill="#4BA00C" />

              <path d="M 480 514 C 468 548 454 564 436 576" stroke="#4BA00C" strokeWidth="3.5" strokeLinecap="round" />
              <circle cx="436" cy="576" r="5.5" fill="#4BA00C" />

              <path d="M 560 514 C 572 548 586 564 604 576" stroke="#4BA00C" strokeWidth="3.5" strokeLinecap="round" />
              <circle cx="604" cy="576" r="5.5" fill="#4BA00C" />
            </svg>

            <div className="public-why-hex-center" aria-label="ZIVIPLUS">
              <div className="public-why-hex-medallion">
                <img
                  src={mascotImg}
                  alt="ZIVIPLUS Delivery Mascot"
                  className="public-why-hex-mascot"
                />
                <span className="public-why-hex-brand">ZIVIPLUS</span>
              </div>
            </div>

            <div className="public-why-hex-cards">
              {WHY_CHOOSE_HEX_CARDS.map(({ num, title, desc, Icon, posClass }) => {
                const clipId = `why-hex-clip-${num}`;
                const bgGradId = `why-hex-bg-${num}`;
                const topGradId = `why-hex-top-${num}`;
                const waveLightId = `why-hex-wave-light-${num}`;
                const waveDarkId = `why-hex-wave-dark-${num}`;
                const hexPath =
                  'M 128 8 Q 140 2 152 8 L 260 66 Q 272 73 272 86 L 272 210 Q 272 223 260 230 L 152 288 Q 140 294 128 288 L 20 230 Q 8 223 8 210 L 8 86 Q 8 73 20 66 Z';

                return (
                  <div key={num} className={`public-why-hex-wrap ${posClass}`}>
                    <article className="public-why-hex-card">
                      <svg
                        className="public-why-hex-svg"
                        viewBox="0 0 280 296"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                      >
                        <defs>
                          <clipPath id={clipId}>
                            <path d={hexPath} />
                          </clipPath>
                          <linearGradient id={bgGradId} x1="140" y1="6" x2="140" y2="290" gradientUnits="userSpaceOnUse">
                            <stop offset="0%" stopColor="#FFFFFF" />
                            <stop offset="65%" stopColor="#F5FCF2" />
                            <stop offset="100%" stopColor="#EBF8E4" />
                          </linearGradient>
                          <linearGradient id={topGradId} x1="88" y1="2" x2="192" y2="46" gradientUnits="userSpaceOnUse">
                            <stop offset="0%" stopColor="#6BD019" />
                            <stop offset="100%" stopColor="#2E8B10" />
                          </linearGradient>
                          <linearGradient id={waveLightId} x1="8" y1="240" x2="272" y2="292" gradientUnits="userSpaceOnUse">
                            <stop offset="0%" stopColor="#7DE025" />
                            <stop offset="100%" stopColor="#4BA00C" />
                          </linearGradient>
                          <linearGradient id={waveDarkId} x1="8" y1="252" x2="272" y2="294" gradientUnits="userSpaceOnUse">
                            <stop offset="0%" stopColor="#4BA00C" />
                            <stop offset="100%" stopColor="#267A0D" />
                          </linearGradient>
                        </defs>

                        <g clipPath={`url(#${clipId})`}>
                          <path d={hexPath} fill={`url(#${bgGradId})`} />
                          <path
                            d="M 86 2 Q 140 52 194 2 L 194 0 L 86 0 Z"
                            fill={`url(#${topGradId})`}
                          />
                          <path
                            d="M 8 244 C 74 226 120 278 190 264 C 228 256 254 242 272 234 L 272 296 L 8 296 Z"
                            fill={`url(#${waveLightId})`}
                            opacity="0.92"
                          />
                          <path
                            d="M 8 258 C 72 276 132 232 204 258 C 236 270 256 266 272 254 L 272 296 L 8 296 Z"
                            fill={`url(#${waveDarkId})`}
                          />
                        </g>

                        <path
                          d={hexPath}
                          fill="none"
                          stroke="#CFEAC4"
                          strokeWidth="2.2"
                        />
                      </svg>

                      <span className="public-why-hex-num" aria-hidden="true">{num}</span>
                      <div className="public-why-hex-body">
                        <div className="public-why-hex-icon" aria-hidden="true">
                          <Icon size={36} strokeWidth={2} />
                        </div>
                        <h3 className="public-why-hex-title">{title}</h3>
                        <p className="public-why-hex-desc">{desc}</p>
                      </div>
                    </article>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Healthcare for Everyone */}
      <section className="public-section public-section--tint">
        <div className="public-container public-split-grid">
          <div className="public-split-copy">
            <span className="public-section-label">Healthcare for Everyone</span>
            <h2 className="public-section-heading">Designed Around Your Needs.</h2>
            <p className="public-body-text">
              Whether you require regular medication, are caring for your family or find it difficult to visit a pharmacy, ZIVIPLUS helps simplify the process of accessing medicines.
            </p>
            <ul className="public-check-list">
              {HEALTHCARE_AUDIENCE.map((audience) => (
                <li key={audience}>
                  <CheckCircle2 size={20} className="public-check-icon" aria-hidden="true" />
                  <span>{audience}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="public-media-card">
            <img
              src={pharmacistCareImg}
              alt="Licensed pharmacist checking a prescription and organizing medicines at a modern pharmacy counter"
              className="public-section-photo"
            />
          </div>
        </div>
      </section>

      {/* Our Commitment */}
      <section className="public-section public-section--white">
        <div className="public-container">
          <div className="public-commitment-banner">
            <div className="public-icon-badge is-large" aria-hidden="true">
              <ShieldCheck size={26} />
            </div>
            <div>
              <span className="public-section-label">Our Commitment</span>
              <h2 className="public-section-heading">Your Health. Our Priority.</h2>
              <p className="public-body-text">
                We are committed to providing a convenient medicine ordering experience through prescription verification, transparent estimates, responsible pharmacy fulfilment and clear communication throughout the delivery process.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA Section */}
      <section className="public-section public-section--cta">
        <div className="public-container public-cta-box">
          <h2 className="public-cta-title">Your Medicines, Closer Than Ever.</h2>
          <p className="public-cta-desc">Experience a simpler way to order your medicines.</p>
          <div className="public-cta-actions">
            <button
              type="button"
              className="public-btn-primary"
              onClick={() =>
                onOpenAuth(
                  'login',
                  'pharmacies',
                  'Sign in or create an account to order medicines from trusted pharmacies.'
                )
              }
            >
              <span>Order Medicines</span>
              <ArrowRight size={17} />
            </button>
            <button
              type="button"
              className="public-btn-outline"
              onClick={() => onNavigatePublic('how-it-works')}
            >
              <span>How It Works</span>
            </button>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

