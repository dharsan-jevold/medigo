import React, { useEffect, useRef } from 'react';

export interface OrderConfirmationAnimationProps {
  visible: boolean;
  leaving?: boolean;
  orderId?: string;
  onComplete: () => void;
}

const ANIMATION_DURATION_MS = 3000;

const PARTICLES = Array.from({ length: 12 }, (_, i) => {
  const angleRad = ((i * 360) / 12) * (Math.PI / 180);
  const distance = 80 + (i % 3) * 8;
  return {
    id: i,
    tx: `${(Math.cos(angleRad) * distance).toFixed(2)}px`,
    ty: `${(Math.sin(angleRad) * distance).toFixed(2)}px`,
    size: i % 2 === 0 ? 7 : 5,
    color: ['#FFFFFF', '#A7F3D0', '#FEF08A'][i % 3],
  };
});

/**
 * Full-screen order confirmation celebration matching the Customer Mobile App sequence.
 */
export const OrderConfirmationAnimation: React.FC<OrderConfirmationAnimationProps> = ({
  visible,
  leaving = false,
  orderId,
  onComplete,
}) => {
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(() => {
      onCompleteRef.current();
    }, ANIMATION_DURATION_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [visible, orderId]);

  if (!visible) return null;

  const displayOrderId = orderId ? (orderId.startsWith('#') ? orderId : `#${orderId}`) : '';

  return (
    <div
      className={`medigo-order-confirm-overlay${leaving ? ' medigo-order-confirm-overlay--leaving' : ''}`}
      role="status"
      aria-live="polite"
      aria-label="Order Confirmed"
    >
      <div className="medigo-order-confirm-center">
        <div className="medigo-order-confirm-ripple-outer" aria-hidden="true" />
        <div className="medigo-order-confirm-ripple-inner" aria-hidden="true" />

        {PARTICLES.map((particle) => (
          <span
            key={particle.id}
            className="medigo-order-confirm-particle"
            aria-hidden="true"
            style={
              {
                width: particle.size,
                height: particle.size,
                backgroundColor: particle.color,
                '--tx': particle.tx,
                '--ty': particle.ty,
              } as React.CSSProperties
            }
          />
        ))}

        <div className="medigo-order-confirm-circle">
          <svg
            width="56"
            height="56"
            viewBox="0 0 56 56"
            fill="none"
            aria-hidden="true"
          >
            <line
              x1="15"
              y1="29"
              x2="24"
              y2="38"
              pathLength={1}
              stroke="#059669"
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray="1.2"
              strokeDashoffset="1.2"
              className="medigo-order-confirm-stem1"
            />
            <line
              x1="24"
              y1="38"
              x2="42"
              y2="19"
              pathLength={1}
              stroke="#059669"
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray="1.2"
              strokeDashoffset="1.2"
              className="medigo-order-confirm-stem2"
            />
          </svg>
        </div>
      </div>

      <div className="medigo-order-confirm-text">
        <h2 className="medigo-order-confirm-title">Order Confirmed!</h2>
        {displayOrderId && (
          <div className="medigo-order-confirm-pill">Order {displayOrderId}</div>
        )}
        <p className="medigo-order-confirm-subtitle">
          Your order has been verified and sent to the pharmacy for packaging.
        </p>
      </div>
    </div>
  );
};

export default OrderConfirmationAnimation;

