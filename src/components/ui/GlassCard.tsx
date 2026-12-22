import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '../../hooks/useReducedMotion';

export interface GlassCardProps {
  refract?: boolean;
  interactive?: boolean;
  className?: string;
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  ariaLabel?: string;
}

export function GlassCard({
  refract = false,
  interactive = false,
  className = '',
  children,
  onClick,
  disabled = false,
  ariaLabel,
}: GlassCardProps) {
  const reduced = useReducedMotion();
  const refractClass = refract && !reduced ? 'liquid-refract' : '';
  const baseClass = `glass-card rounded-2xl ${refractClass} ${className}`.trim();

  if (interactive || onClick) {
    return (
      <motion.button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={ariaLabel}
        whileTap={reduced || disabled ? undefined : { scale: 0.96 }}
        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
        className={`block w-full min-h-[44px] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${baseClass}`}
      >
        {children}
      </motion.button>
    );
  }

  return <div className={baseClass}>{children}</div>;
}
