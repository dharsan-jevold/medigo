import React from 'react';

export interface MedigoAnimatedMascotProps {
  className?: string;
  width?: number | string;
  height?: number | string;
}

export const MedigoAnimatedMascot: React.FC<MedigoAnimatedMascotProps> = ({
  className = 'hero-mascot-img',
  width,
  height,
}) => {
  return (
    <div
      className={`medigo-animated-mascot-container ${className}`}
      style={{
        position: 'relative',
        ...(width !== undefined ? { width: typeof width === 'number' ? `${width}px` : width } : {}),
        ...(height !== undefined ? { height: typeof height === 'number' ? `${height}px` : height } : {}),
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'visible',
      }}
      role="img"
      aria-label="ZIVIPLUS Express delivery scooter riding forward"
    >
      <svg
        viewBox="95 205 875 705"
        style={{
          width: '100%',
          height: '100%',
          overflow: 'visible',
        }}
      >
        <defs>
          <style>{`
            @keyframes medigoWheelSpin {
              from {
                transform: rotate(0deg);
              }
              to {
                transform: rotate(360deg);
              }
            }

            @keyframes medigoChassisBounce {
              0%, 100% {
                transform: translateY(0px) rotate(0deg);
              }
              30% {
                transform: translateY(-3.5px) rotate(0.4deg);
              }
              60% {
                transform: translateY(1px) rotate(-0.2deg);
              }
              80% {
                transform: translateY(-1.5px) rotate(0.2deg);
              }
            }

            @keyframes medigoSpeedLineTop {
              0% {
                transform: translateX(0);
                opacity: 0.9;
              }
              50% {
                transform: translateX(-26px);
                opacity: 0.4;
              }
              100% {
                transform: translateX(-52px);
                opacity: 0;
              }
            }

            @keyframes medigoSpeedLineMid {
              0% {
                transform: translateX(0);
                opacity: 0.85;
              }
              50% {
                transform: translateX(-32px);
                opacity: 0.35;
              }
              100% {
                transform: translateX(-64px);
                opacity: 0;
              }
            }

            @keyframes medigoSpeedLineBot {
              0% {
                transform: translateX(0);
                opacity: 0.95;
              }
              50% {
                transform: translateX(-22px);
                opacity: 0.45;
              }
              100% {
                transform: translateX(-44px);
                opacity: 0;
              }
            }

            .medigo-chassis-animated {
              animation: medigoChassisBounce 0.55s ease-in-out infinite;
              transform-origin: 650px 810px;
            }

            .medigo-rear-wheel {
              transform-origin: 464px 818px;
              animation: medigoWheelSpin 0.42s linear infinite;
            }

            .medigo-front-wheel {
              transform-origin: 839px 808px;
              animation: medigoWheelSpin 0.42s linear infinite;
            }

            .medigo-speed-line-1 {
              animation: medigoSpeedLineTop 0.5s ease-out infinite;
            }

            .medigo-speed-line-2 {
              animation: medigoSpeedLineMid 0.45s ease-out 0.1s infinite;
            }

            .medigo-speed-line-3 {
              animation: medigoSpeedLineTop 0.48s ease-out 0.22s infinite;
            }

            .medigo-speed-line-4 {
              animation: medigoSpeedLineBot 0.52s ease-out 0.05s infinite;
            }

            .medigo-speed-line-5 {
              animation: medigoSpeedLineBot 0.46s ease-out 0.18s infinite;
            }

            .medigo-speed-ground-1 {
              animation: medigoSpeedLineMid 0.35s linear infinite;
            }

            .medigo-speed-ground-2 {
              animation: medigoSpeedLineMid 0.38s linear 0.15s infinite;
            }

            @media (prefers-reduced-motion: reduce) {
              .medigo-chassis-animated,
              .medigo-rear-wheel,
              .medigo-front-wheel,
              .medigo-speed-line-1,
              .medigo-speed-line-2,
              .medigo-speed-line-3,
              .medigo-speed-line-4,
              .medigo-speed-line-5,
              .medigo-speed-ground-1,
              .medigo-speed-ground-2 {
                animation: none !important;
              }
            }
          `}</style>
        </defs>

        {/* 1. Animated Aerodynamic Speed Lines trailing behind */}
        <g className="medigo-speed-lines-group">
          {/* Top Line 1 */}
          <path
            className="medigo-speed-line-1"
            d="M520 328 L355 328 C340 328 325 324 335 320 L515 320 Z"
            fill="#1a603e"
          />
          {/* Mid Line 2 */}
          <path
            className="medigo-speed-line-2"
            d="M485 390 L280 390 C265 390 250 386 260 382 L480 382 Z"
            fill="#1a603e"
          />
          {/* Line 3 (Below Helmet) */}
          <path
            className="medigo-speed-line-3"
            d="M455 455 L345 455 C330 455 320 451 328 448 L450 448 Z"
            fill="#1a603e"
          />
          {/* Line 4 (Below Box Upper) */}
          <path
            className="medigo-speed-line-4"
            d="M272 700 L150 700 C138 700 130 696 138 693 L270 693 Z"
            fill="#1a603e"
          />
          {/* Line 5 (Below Box Lower) */}
          <path
            className="medigo-speed-line-5"
            d="M270 755 L190 755 C180 755 174 751 180 748 L268 748 Z"
            fill="#1a603e"
          />
          {/* Ground Dash Under Rear Wheel */}
          <path
            className="medigo-speed-ground-1"
            d="M360 868 L310 868 C304 868 300 865 305 863 L358 863 Z"
            fill="#1a603e"
          />
          <path
            className="medigo-speed-ground-2"
            d="M395 898 L290 898 C280 898 274 895 280 892 L392 892 Z"
            fill="#1a603e"
          />
          {/* Ground Dash Under Front Wheel */}
          <path
            className="medigo-speed-ground-1"
            d="M755 868 L710 868 C704 868 700 865 705 863 L753 863 Z"
            fill="#1a603e"
          />
          <path
            className="medigo-speed-ground-2"
            d="M785 898 L690 898 C680 898 674 895 680 892 L782 892 Z"
            fill="#1a603e"
          />
        </g>

        {/* 2. Rotating Rear Wheel (underneath the rear chassis) */}
        <g className="medigo-rear-wheel">
          {/* Outer Tire */}
          <circle cx="464" cy="818" r="82" fill="#1a603e" />
          {/* Inner Rim Cutout */}
          <circle cx="464" cy="818" r="54" fill="#ffffff" />
          {/* Center Hub */}
          <circle cx="464" cy="818" r="28" fill="#1a603e" />
          {/* Dynamic Spoke / Wheel Notches to show rotation */}
          <rect x="458" y="742" width="12" height="152" rx="4" fill="#1a603e" />
          <rect x="388" y="812" width="152" height="12" rx="4" fill="#1a603e" />
          <circle cx="464" cy="780" r="7" fill="#ffffff" />
          <circle cx="464" cy="856" r="7" fill="#ffffff" />
          <circle cx="426" cy="818" r="7" fill="#ffffff" />
          <circle cx="502" cy="818" r="7" fill="#ffffff" />
        </g>

        {/* 3. Rotating Front Wheel (underneath the front apron) */}
        <g className="medigo-front-wheel">
          {/* Outer Tire */}
          <circle cx="839" cy="808" r="86" fill="#1a603e" />
          {/* Inner Rim Cutout */}
          <circle cx="839" cy="808" r="56" fill="#ffffff" />
          {/* Center Hub */}
          <circle cx="839" cy="808" r="30" fill="#1a603e" />
          {/* Dynamic Spoke / Wheel Notches to show rotation */}
          <rect x="833" y="728" width="12" height="160" rx="4" fill="#1a603e" />
          <rect x="759" y="802" width="160" height="12" rx="4" fill="#1a603e" />
          <circle cx="839" cy="768" r="7.5" fill="#ffffff" />
          <circle cx="839" cy="848" r="7.5" fill="#ffffff" />
          <circle cx="799" cy="808" r="7.5" fill="#ffffff" />
          <circle cx="879" cy="808" r="7.5" fill="#ffffff" />
        </g>

        {/* 4. Scooter Chassis & Capsule Rider with natural vertical bounce */}
        <g className="medigo-chassis-animated">
          <image
            href="/medigo-chassis-clean.png"
            x="0"
            y="0"
            width="1021"
            height="1024"
            preserveAspectRatio="xMidYMid meet"
          />
        </g>
      </svg>
    </div>
  );
};
