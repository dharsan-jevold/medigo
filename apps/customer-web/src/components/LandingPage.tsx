import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Building2,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Clock,
  CreditCard,
  FileUp,
  Heart,
  Lock,
  MapPin,
  Navigation,
  Pill,
  Receipt,
  ShieldCheck,
  Truck,
  UserRound,
  X,
  SocialBrandLinks,
} from './Icons';
import AnimatedContent from './AnimatedContent';
import type { PublicPageRoute } from './PublicLayout';
import type { NavItem } from '../types';
import mascotImg from '../assets/landing-mascot.webp';
import leftMedicinesImg from '../assets/landing-left-medicines.webp';
import rightMedicinesImg from '../assets/landing-right-medicines.webp';
import cardRxImg from '../assets/landing-card-rx.webp';
import cardOrderImg from '../assets/landing-card-order.webp';
import priorityBannerImg from '../assets/landing-priority-banner.webp';
import mobileSplashScreenshot from '../assets/mobile-splash-screenshot.jpg';
import mobileHomeScreenshot from '../assets/mobile-home-screenshot.jpg';

export interface LandingQuickArea {
  area: string;
  city: string;
  postalCode: string;
  line1: string;
}

export const LANDING_QUICK_AREAS: LandingQuickArea[] = [
  { area: 'Adyar', city: 'Chennai', postalCode: '600020', line1: 'LB Road, Adyar' },
  { area: 'Besant Nagar', city: 'Chennai', postalCode: '600090', line1: '2nd Avenue, Besant Nagar' },
  { area: 'Anna Nagar', city: 'Chennai', postalCode: '600040', line1: '2nd Avenue, Anna Nagar' },
  { area: 'T. Nagar', city: 'Chennai', postalCode: '600017', line1: 'Usman Road, T. Nagar' },
  { area: 'Velachery', city: 'Chennai', postalCode: '600042', line1: '100 Feet Bypass Road, Velachery' },
  { area: 'Ward 52', city: 'Coimbatore', postalCode: '641001', line1: 'VKK Menon Road, Ward 52' },
];

type InfoDialogKind = 'about' | 'how' | 'app' | 'support' | 'legal' | null;

export interface LandingPageProps {
  deliveryLabel: string;
  locationDetecting: boolean;
  locationStatus: string;
  onOpenAuth: (mode: 'login' | 'register', targetNav?: NavItem, hint?: string) => void;
  onDetectGpsLocation: () => void | Promise<void>;
  onSelectManualArea: (area: LandingQuickArea) => void;
  authModalOpen: boolean;
  authModalContent?: React.ReactNode;
  onNavigatePublic?: (page: PublicPageRoute) => void;
}

export function LandingPage({
  deliveryLabel,
  locationDetecting,
  locationStatus,
  onOpenAuth,
  onDetectGpsLocation,
  onSelectManualArea,
  authModalOpen,
  authModalContent,
  onNavigatePublic,
}: LandingPageProps) {
  const [activeDot, setActiveDot] = useState<number>(0);
  const [infoDialog, setInfoDialog] = useState<InfoDialogKind>(null);
  const [locationDialogOpen, setLocationDialogOpen] = useState(false);
  const [customAreaInput, setCustomAreaInput] = useState('');
  const [customCityInput, setCustomCityInput] = useState('Chennai');
  const [customPinInput, setCustomPinInput] = useState('');
  const pageRootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const rootEl = pageRootRef.current;
    if (!rootEl) return undefined;

    const nodes = Array.from(rootEl.querySelectorAll<HTMLElement>('[data-landing-reveal]'));
    if (nodes.length === 0) return undefined;

    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (reduceMotion || typeof IntersectionObserver === 'undefined') {
      nodes.forEach((node) => node.classList.add('is-visible'));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -36px 0px' }
    );

    nodes.forEach((node) => {
      const rect = node.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.94) {
        node.classList.add('is-visible');
      } else {
        observer.observe(node);
      }
    });

    return () => observer.disconnect();
  }, []);

  const cards = [
    {
      id: 'rx',
      title: 'Upload Prescription',
      subtitle: 'Share your prescription and get it delivered',
      mobileSubtitle: 'Share your prescription for a verified quote.',
      actionLabel: 'Upload now',
      targetNav: 'pharmacies' as NavItem,
      hint: 'Sign in or create an account to choose a pharmacy and upload your prescription.',
      image: cardRxImg,
      imageAlt: 'Prescription clipboard and stethoscope',
      imageClass: 'is-rx',
    },
    {
      id: 'order',
      title: 'Order Medicines',
      subtitle: 'Get genuine medicines from verified pharmacies',
      mobileSubtitle: 'Genuine medicines from trusted pharmacies.',
      actionLabel: 'Order now',
      targetNav: 'pharmacies' as NavItem,
      hint: 'Sign in to browse verified partner pharmacies and order genuine medicines.',
      image: cardOrderImg,
      imageAlt: 'Genuine medicine bottle and tablets',
      imageClass: 'is-order',
    },
    {
      id: 'delivery',
      title: 'Fast Home Delivery',
      subtitle: 'Safe, on-time delivery at your doorstep',
      mobileSubtitle: 'Safe delivery to your doorstep.',
      actionLabel: 'Track order',
      targetNav: 'orders' as NavItem,
      hint: 'Sign in to track live medicine deliveries to your doorstep.',
      image: mascotImg,
      imageAlt: 'ZIVIPLUS delivery courier on scooter',
      imageClass: 'is-delivery',
    },
  ];

  const handleSaveCustomArea = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedArea = customAreaInput.trim();
    if (!cleanedArea) return;
    onSelectManualArea({
      area: cleanedArea,
      city: customCityInput.trim() || 'Local Area',
      postalCode: customPinInput.trim(),
      line1: `${cleanedArea}, ${customCityInput.trim() || 'Local Area'}`,
    });
    setLocationDialogOpen(false);
  };

  return (
    <div className="landing-page-root" ref={pageRootRef}>
      <div className="landing-viewport">
      {/* Transparent Botanical & Medicine Backdrop Artworks */}
      <div className="landing-backdrop" aria-hidden="true">
        <img
          src={leftMedicinesImg}
          alt=""
          className="landing-hero-art landing-hero-art-left"
        />
        <img
          src={rightMedicinesImg}
          alt=""
          className="landing-hero-art landing-hero-art-right"
        />
      </div>

      {/* Top Navigation */}
      <header className="landing-header">
        <a
          href="#top"
          className="landing-brand"
          onClick={(e) => {
            e.preventDefault();
            setInfoDialog(null);
            setLocationDialogOpen(false);
          }}
        >
          <span className="landing-brand-mascot-wrap">
            <img src={mascotImg} alt="ZIVIPLUS Mascot" className="landing-brand-mascot" />
          </span>
          <span className="landing-brand-text">ZIVIPLUS</span>
        </a>

        <nav className="landing-nav" aria-label="Primary landing navigation">
          <button
            type="button"
            className="landing-nav-link"
            onClick={() => (onNavigatePublic ? onNavigatePublic('about') : setInfoDialog('about'))}
          >
            About Us
          </button>
          <button
            type="button"
            className="landing-nav-link"
            onClick={() => (onNavigatePublic ? onNavigatePublic('how-it-works') : setInfoDialog('how'))}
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
            onClick={() => onOpenAuth('login')}
          >
            Sign In
          </button>
        </nav>
      </header>

      {/* Main Centered Hero + 3 Action Cards */}
      <main className="landing-main" id="top">
        <AnimatedContent
          className="landing-hero-copy"
          distance={18}
          duration={0.55}
          trigger="mount"
        >
          <div className="landing-mobile-hero-row">
            <h1 className="landing-hero-title">
              Order Medicines Safely.{' '}
              <br className="landing-hero-title-br" />
              From Trusted Pharmacies.
            </h1>
            <img className="landing-mobile-hero-mascot" src={mascotImg} alt="" aria-hidden="true" />
          </div>

          <div className="landing-hero-actions">
            <button
              type="button"
              className="landing-location-pill"
              onClick={() => setLocationDialogOpen(true)}
              aria-label="Enter or select your delivery location"
            >
              <span className="landing-location-pin">
                <MapPin size={19} strokeWidth={2.2} />
              </span>
              <span className={`landing-location-text${deliveryLabel ? ' is-selected' : ''}`}>
                {deliveryLabel || 'Enter your delivery location'}
              </span>
              <span className="landing-location-chevron">
                <ChevronDown size={18} strokeWidth={2.2} />
              </span>
            </button>

            <button
              type="button"
              className="landing-mobile-search"
              onClick={() =>
                onOpenAuth(
                  'login',
                  'pharmacies',
                  'Sign in or create an account to choose a pharmacy and upload your prescription.'
                )
              }
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
              <span>Upload Prescription</span>
              <ArrowRight size={18} strokeWidth={2.2} />
            </button>

            <button
              type="button"
              className="landing-upload-pill"
              onClick={() =>
                onOpenAuth(
                  'login',
                  'pharmacies',
                  'Sign in or create an account to choose a pharmacy and upload your prescription.'
                )
              }
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
              <span>Upload Prescription</span>
            </button>
          </div>
        </AnimatedContent>

        <section className="landing-cards-section" aria-label="Core Pharmacy Services">
          <h2 className="landing-mobile-services-title">Get started with ZiviPlus</h2>
          <div className="landing-cards-grid">
            {cards.map((card, index) => (
              <AnimatedContent
                key={card.id}
                distance={24}
                duration={0.55}
                delay={0.08 + index * 0.07}
                trigger="mount"
                className="landing-card-anim-wrap"
              >
                <article
                  className={`landing-feature-card landing-feature-card--${card.id}${activeDot === index ? ' is-highlighted' : ''}`}
                  onMouseEnter={() => setActiveDot(index)}
                  onClick={() => onOpenAuth('login', card.targetNav, card.hint)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenAuth('login', card.targetNav, card.hint);
                    }
                  }}
                >
                  <div className="landing-feature-card-body">
                    <h2 className="landing-feature-card-title">{card.title}</h2>
                    <p className="landing-feature-card-subtitle">
                      <span className="landing-card-desktop-copy">{card.subtitle}</span>
                      <span className="landing-card-mobile-copy">{card.mobileSubtitle}</span>
                    </p>
                    <span className="landing-feature-card-cta" aria-hidden="true">
                      {card.actionLabel} <ArrowRight size={15} strokeWidth={2.4} />
                    </span>
                    <span className="landing-feature-card-arrow" aria-hidden="true">
                      <ArrowRight size={19} strokeWidth={2.4} />
                    </span>
                  </div>

                  <div className={`landing-feature-card-art ${card.imageClass}`}>
                    <img src={card.image} alt={card.imageAlt} />
                  </div>
                </article>
              </AnimatedContent>
            ))}
          </div>

          {/* Minimal Dots Indicator Below Cards */}
          <div className="landing-carousel-dots" role="tablist" aria-label="Featured Services">
            {cards.map((card, index) => (
              <button
                key={card.id}
                type="button"
                role="tab"
                aria-selected={activeDot === index}
                aria-label={`Highlight ${card.title}`}
                className={`landing-carousel-dot${activeDot === index ? ' is-active' : ''}`}
                onClick={() => setActiveDot(index)}
              />
            ))}
          </div>
        </section>
      </main>
    </div>

      {/* 1. How ZIVIPLUS Works */}
      <section id="landing-how-it-works" className="landing-section landing-section-white">
        <div className="landing-section-inner">
          <div className="landing-section-head landing-reveal" data-landing-reveal>
            <h2 className="landing-section-title">
              How <span className="landing-accent-text">ZIVIPLUS</span> Works
            </h2>
            <p className="landing-section-subtitle">
              Your medicines in four simple steps.
            </p>
          </div>

          <div className="landing-how-flow">
            {[
              {
                title: 'Upload Prescription',
                desc: "Share your doctor's prescription.",
                icon: (
                  <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h7" />
                    <path d="M14 2v5h5" />
                    <path d="M8 9h4" />
                    <path d="M8 13h3" />
                    <path d="M18 21v-7" />
                    <path d="m15 17 3-3 3 3" />
                  </svg>
                ),
              },
              {
                title: 'Get Estimate',
                desc: 'Receive your medicine quotation.',
                icon: (
                  <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="8" y="2" width="8" height="4" rx="1" />
                    <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
                    <path d="m9 14 2 2 4-4" />
                  </svg>
                ),
              },
              {
                title: 'Confirm Order',
                desc: 'Approve and choose your payment method.',
                icon: (
                  <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
                    <path d="M21 12a2 2 0 0 0-2-2h-5a2 2 0 0 0 0 4h5a2 2 0 0 0 2-2Z" />
                    <circle cx="15" cy="12" r="0.8" fill="currentColor" />
                  </svg>
                ),
              },
              {
                title: 'Doorstep Delivery',
                desc: 'Receive your medicines at home.',
                icon: (
                  <svg width="36" height="34" viewBox="0 0 26 24" fill="none" aria-hidden="true">
                    <path d="M2 8h5M1 11.5h4M3 15h3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    <path d="M8 6.5a1.5 1.5 0 0 1 1.5-1.5h8.2a1.5 1.5 0 0 1 1.5 1.5V16H8V6.5Z" fill="currentColor" />
                    <path d="M19.2 9h2.9c.7 0 1.3.4 1.6 1l1.1 2.2c.1.3.2.6.2.9V16h-5.8V9Z" fill="currentColor" />
                    <circle cx="11.5" cy="17.5" r="2.2" fill="#FFFFFF" stroke="currentColor" strokeWidth="1.8" />
                    <circle cx="21.5" cy="17.5" r="2.2" fill="#FFFFFF" stroke="currentColor" strokeWidth="1.8" />
                  </svg>
                ),
              },
            ].map((step, index, arr) => (
              <React.Fragment key={step.title}>
                <div
                  className="landing-how-card landing-reveal"
                  data-landing-reveal
                  style={{ transitionDelay: `${index * 90}ms` }}
                >
                  <span className="landing-how-step-badge" aria-hidden="true">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="landing-how-icon">{step.icon}</div>
                  <h3 className="landing-how-card-title">{step.title}</h3>
                  <p className="landing-how-card-desc">{step.desc}</p>
                </div>
                {index < arr.length - 1 && (
                  <div
                    className="landing-how-arrow landing-reveal"
                    data-landing-reveal
                    style={{ transitionDelay: `${index * 90 + 45}ms` }}
                    aria-hidden="true"
                  >
                    <ArrowRight size={22} strokeWidth={2.4} />
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Why Choose ZIVIPLUS? */}
      <section id="landing-why-ziviplus" className="landing-section landing-section-tint">
        <div className="landing-section-inner">
          <div className="landing-section-head landing-reveal" data-landing-reveal>
            <h2 className="landing-section-title">
              Why Choose <span className="landing-accent-text">ZIVIPLUS</span>?
            </h2>
            <p className="landing-section-subtitle">
              Healthcare made simpler for everyone.
            </p>
          </div>

          <div className="landing-why-timeline">
            <svg
              className="landing-why-spine-svg"
              viewBox="0 0 230 600"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="whySpineGrad" x1="0" y1="0" x2="0" y2="600" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#56C916" />
                  <stop offset="35%" stopColor="#10B981" />
                  <stop offset="70%" stopColor="#62D419" />
                  <stop offset="100%" stopColor="#22C55E" />
                </linearGradient>
              </defs>
              <polyline
                points="174,50 56,150 174,250 56,350 174,450 56,550"
                fill="none"
                stroke="url(#whySpineGrad)"
                strokeWidth="20"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>

            {[
              {
                title: 'Trusted Pharmacies',
                desc: 'Medicines sourced from verified pharmacies.',
                icon: <ShieldCheck size={30} strokeWidth={2.1} />,
                side: 'right',
                tone: 'lime',
              },
              {
                title: 'Secure Prescriptions',
                desc: 'Your medical information stays protected.',
                icon: <Lock size={30} strokeWidth={2.1} />,
                side: 'left',
                tone: 'emerald',
              },
              {
                title: 'Live Order Tracking',
                desc: 'Track your medicines through delivery.',
                icon: <MapPin size={30} strokeWidth={2.1} />,
                side: 'right',
                tone: 'emerald',
              },
              {
                title: 'Flexible Payments',
                desc: 'Online payment or cash on delivery.',
                icon: <CreditCard size={30} strokeWidth={2.1} />,
                side: 'left',
                tone: 'lime',
              },
              {
                title: 'Easy to Use',
                desc: 'Designed for all age groups.',
                icon: <Heart size={30} strokeWidth={2.1} />,
                side: 'right',
                tone: 'forest',
              },
              {
                title: 'Transparent Pricing',
                desc: 'Review your medicines before confirming.',
                icon: <Receipt size={30} strokeWidth={2.1} />,
                side: 'left',
                tone: 'lime',
              },
            ].map((item, idx) => (
              <div
                key={item.title}
                className={`landing-why-row is-${item.side} tone-${item.tone} landing-reveal`}
                data-landing-reveal
                style={{ transitionDelay: `${idx * 65}ms` }}
              >
                <div className="landing-why-side is-left-col">
                  {item.side === 'left' && (
                    <div className="landing-why-copy">
                      <h3 className="landing-why-card-title">{item.title}</h3>
                      <span className="landing-why-underline" aria-hidden="true" />
                      <p className="landing-why-card-desc">{item.desc}</p>
                    </div>
                  )}
                </div>

                <div className="landing-why-node-cell">
                  <span className="landing-why-dots" aria-hidden="true" />
                  <div className="landing-why-node-ring" aria-hidden="true">
                    <div className="landing-why-node-core">{item.icon}</div>
                  </div>
                </div>

                <div className="landing-why-side is-right-col">
                  {item.side === 'right' && (
                    <div className="landing-why-copy">
                      <h3 className="landing-why-card-title">{item.title}</h3>
                      <span className="landing-why-underline" aria-hidden="true" />
                      <p className="landing-why-card-desc">{item.desc}</p>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Your Health. Our Priority. Promotional Banner */}
      <section id="landing-priority" className="landing-section landing-section-white landing-priority-section">
        <div className="landing-section-inner">
          <div className="landing-priority-banner landing-reveal" data-landing-reveal>
            <div className="landing-priority-copy">
              <h2 className="landing-priority-title">Your Health. Our Priority.</h2>
              <p className="landing-priority-desc">
                Skip unnecessary pharmacy visits. Upload your prescription and receive your medicines from the comfort of your home.
              </p>
              <button
                type="button"
                className="landing-priority-cta"
                onClick={() =>
                  onOpenAuth(
                    'login',
                    'pharmacies',
                    'Sign in or create an account to choose a pharmacy and upload your prescription.'
                  )
                }
              >
                <span>Upload Prescription</span>
                <ArrowRight size={17} strokeWidth={2.4} />
              </button>
            </div>

            <div className="landing-priority-media">
              <img
                src={priorityBannerImg}
                alt="ZIVIPLUS delivery partner handing medicines to an elderly customer at her doorstep"
                className="landing-priority-photo"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 4. Your Pharmacy, Now In Your Pocket. */}
      <section id="landing-pocket-app" className="landing-section landing-section-white landing-pocket-section">
        <div className="landing-pocket-wave" aria-hidden="true" />
        <div className="landing-section-inner landing-pocket-grid">
          <div className="landing-pocket-phones landing-reveal" data-landing-reveal aria-hidden="true">
            {/* Tilted Splash Phone */}
            <div className="landing-phone-frame is-splash">
              <div className="landing-phone-notch" />
              <div className="landing-phone-screen is-screenshot-screen">
                <img
                  src={mobileSplashScreenshot}
                  alt="ZIVIPLUS mobile app splash screen"
                  className="landing-phone-screenshot"
                />
              </div>
            </div>

            {/* Front Home App Preview Phone */}
            <div className="landing-phone-frame is-home">
              <div className="landing-phone-notch" />
              <div className="landing-phone-screen is-screenshot-screen">
                <img
                  src={mobileHomeScreenshot}
                  alt="ZIVIPLUS mobile app home screen"
                  className="landing-phone-screenshot"
                />
              </div>
            </div>
          </div>

          <div
            className="landing-pocket-copy landing-reveal"
            data-landing-reveal
            style={{ transitionDelay: '100ms' }}
          >
            <h2 className="landing-pocket-title">
              Your Pharmacy,
              <br />
              Now In Your Pocket.
            </h2>
            <p className="landing-pocket-desc">
              Upload prescriptions, manage orders, receive estimates, and track deliveries — all in one place.
            </p>
            <div className="landing-store-buttons">
              <button
                type="button"
                className="landing-store-btn"
                onClick={() => setInfoDialog('app')}
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43Zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45Z" />
                </svg>
                <span className="landing-store-text">
                  <small>Download on the</small>
                  <strong>App Store</strong>
                </span>
              </button>

              <button
                type="button"
                className="landing-store-btn"
                onClick={() => setInfoDialog('app')}
              >
                <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M3.6 2.3a1.5 1.5 0 0 0-.4 1v17.4c0 .4.1.7.4 1l.1.1 9.8-9.8v-.2L3.7 2.2l-.1.1Z" fill="#00D2FF" />
                  <path d="m16.7 15.2-3.2-3.2v-.2l3.2-3.2.1.1 3.9 2.2c1.1.6 1.1 1.6 0 2.2l-3.9 2.2-.1-.1Z" fill="#FFD500" />
                  <path d="M16.8 15.1 13.4 11.8 3.6 21.7c.4.4 1 .4 1.8 0l11.4-6.6Z" fill="#FF3A44" />
                  <path d="M16.8 8.9 5.4 2.3c-.8-.4-1.4-.4-1.8 0l9.8 9.8 3.4-3.2Z" fill="#00F076" />
                </svg>
                <span className="landing-store-text">
                  <small>GET IT ON</small>
                  <strong>Google Play</strong>
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Bright Green Footer */}
      <footer className="landing-footer">
        <div className="landing-footer-inner">
          <div className="landing-footer-brand-col">
            <a
              href="#top"
              className="landing-footer-brand"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              <img src={mascotImg} alt="ZIVIPLUS Logo" className="landing-footer-mascot" />
              <span className="landing-footer-brand-name">ZIVIPLUS</span>
            </a>
            <p className="landing-footer-copy">&copy; 2026 ZIVIPLUS. All rights reserved.</p>
          </div>

          <div className="landing-footer-col">
            <h3 className="landing-footer-heading">Company</h3>
            <ul className="landing-footer-links">
              <li><button type="button" onClick={() => (onNavigatePublic ? onNavigatePublic('about') : setInfoDialog('about'))}>About Us</button></li>
              <li><button type="button" onClick={() => (onNavigatePublic ? onNavigatePublic('how-it-works') : setInfoDialog('how'))}>How It Works</button></li>
              <li><button type="button" onClick={() => (onNavigatePublic ? onNavigatePublic('about') : setInfoDialog('about'))}>Our Mission</button></li>
              <li><button type="button" onClick={() => (onNavigatePublic ? onNavigatePublic('about') : setInfoDialog('about'))}>Our Vision</button></li>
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
              idPrefix="landing"
              onSelectPlatform={() => setInfoDialog('about')}
            />
          </div>
        </div>
      </footer>

      {/* Delivery Location Modal */}
      {locationDialogOpen && (
        <div
          className="landing-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="landing-location-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLocationDialogOpen(false);
          }}
        >
          <div className="landing-modal-card landing-location-dialog">
            <div className="landing-modal-header">
              <div>
                <h3 id="landing-location-modal-title" className="landing-modal-title">
                  Select Your Delivery Location
                </h3>
                <p className="landing-modal-subtitle">
                  Detect your current GPS address or pick a service neighborhood for instant pharmacy coverage.
                </p>
              </div>
              <button
                type="button"
                className="landing-modal-close"
                aria-label="Close location picker"
                onClick={() => setLocationDialogOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <button
              type="button"
              className="landing-gps-detect-btn"
              disabled={locationDetecting}
              onClick={async () => {
                await onDetectGpsLocation();
              }}
            >
              <Navigation size={17} />
              <span>{locationDetecting ? 'Detecting GPS location…' : 'Use My Current GPS Location'}</span>
            </button>

            {locationStatus && (
              <div className="landing-location-status">
                <CheckCircle2 size={16} />
                <span>{locationStatus}</span>
              </div>
            )}

            <div className="landing-quick-areas-block">
              <div className="landing-quick-areas-label">Popular Service Areas</div>
              <div className="landing-quick-areas-grid">
                {LANDING_QUICK_AREAS.map((preset) => (
                  <button
                    key={preset.area}
                    type="button"
                    className={`landing-quick-area-chip${
                      deliveryLabel.toLowerCase().includes(preset.area.toLowerCase()) ? ' is-active' : ''
                    }`}
                    onClick={() => {
                      onSelectManualArea(preset);
                      setLocationDialogOpen(false);
                    }}
                  >
                    <MapPin size={14} />
                    <span>{preset.area}</span>
                    <small>{preset.city}</small>
                  </button>
                ))}
              </div>
            </div>

            <form className="landing-custom-area-form" onSubmit={handleSaveCustomArea}>
              <div className="landing-quick-areas-label">Or enter manually</div>
              <div className="landing-custom-area-inputs">
                <input
                  type="text"
                  className="form-input"
                  placeholder="Area / Street (e.g. Indiranagar)"
                  value={customAreaInput}
                  onChange={(e) => setCustomAreaInput(e.target.value)}
                  required
                />
                <input
                  type="text"
                  className="form-input"
                  placeholder="City"
                  value={customCityInput}
                  onChange={(e) => setCustomCityInput(e.target.value)}
                />
                <input
                  type="text"
                  className="form-input"
                  placeholder="PIN"
                  value={customPinInput}
                  onChange={(e) => setCustomPinInput(e.target.value)}
                />
              </div>
              <button type="submit" className="landing-modal-primary-btn">
                Confirm Delivery Location
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Info Dialogs: About Us / How It Works / Get the App */}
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
                  {infoDialog === 'about' && 'About ZIVIPLUS Pharmacy Network'}
                  {infoDialog === 'how' && 'How ZIVIPLUS Works'}
                  {infoDialog === 'app' && 'Get the ZIVIPLUS Mobile App'}
                  {infoDialog === 'support' && 'ZIVIPLUS Customer Support'}
                  {infoDialog === 'legal' && 'Privacy & Clinical Terms'}
                </h3>
                <p className="landing-modal-subtitle">
                  {infoDialog === 'about' && 'Licensed retail chemists and verified clinical fulfilment across your city.'}
                  {infoDialog === 'how' && 'Three simple steps from prescription upload to doorstep medicine delivery.'}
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

            {infoDialog === 'about' && (
              <div className="landing-info-list">
                <div className="landing-info-item">
                  <span className="landing-info-icon"><ShieldCheck size={20} /></span>
                  <div>
                    <strong>100% Genuine Sourced Medicines</strong>
                    <p>Every order is dispensed exclusively from licensed local partner medical shops with batch verification.</p>
                  </div>
                </div>
                <div className="landing-info-item">
                  <span className="landing-info-icon"><Building2 size={20} /></span>
                  <div>
                    <strong>Clinical Pharmacist Review</strong>
                    <p>Uploaded prescriptions are reviewed before billing so dosage, substitutes, and availability stay transparent.</p>
                  </div>
                </div>
                <div className="landing-info-item">
                  <span className="landing-info-icon"><Truck size={20} /></span>
                  <div>
                    <strong>Express 30-Min Neighborhood Dispatch</strong>
                    <p>Track assigned courier drivers live from pharmacy counter pick-up to your doorstep handoff.</p>
                  </div>
                </div>
              </div>
            )}

            {infoDialog === 'how' && (
              <div className="landing-info-list">
                <div className="landing-info-item">
                  <span className="landing-step-badge">01</span>
                  <div>
                    <strong>Upload Prescription or Search</strong>
                    <p>Share a clear photo or PDF of your doctor prescription, or browse verified partner pharmacies near you.</p>
                  </div>
                </div>
                <div className="landing-info-item">
                  <span className="landing-step-badge">02</span>
                  <div>
                    <strong>Confirm Itemized Quote</strong>
                    <p>Receive an itemized medicine quotation with pricing and approved substitute clarity before paying.</p>
                  </div>
                </div>
                <div className="landing-info-item">
                  <span className="landing-step-badge">03</span>
                  <div>
                    <strong>Fast Doorstep Delivery</strong>
                    <p>Choose Cash on Delivery or online payment and follow your courier in real time to delivery.</p>
                  </div>
                </div>
              </div>
            )}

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
                    <p>Available from 8:00 AM to 11:00 PM across all active partner pharmacy neighborhoods.</p>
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
                    <p>Schedule medicines require valid medical prescriptions and approved item-by-item customer confirmation.</p>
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
                  onOpenAuth('login');
                }}
              >
                <span>Sign In to Continue</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sign In / Registration Modal */}
      {authModalOpen && authModalContent}
    </div>
  );
}

