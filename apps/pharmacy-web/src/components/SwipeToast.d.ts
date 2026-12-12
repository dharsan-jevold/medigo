import type { ComponentType } from 'react';

declare const SwipeToast: ComponentType<{
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  onClose?: () => void;
  background?: string;
  fuseColor?: string;
  duration?: number;
  closeButton?: boolean;
}>;

export default SwipeToast;
