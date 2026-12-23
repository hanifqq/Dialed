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
  const baseClass = `glass-card rounded-2xl ${className}`.trim();
  const showSheen = refract && !reduced;

  const content = (
    <>
      {showSheen && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
        >
          <span className="liquid-refract absolute -inset-3 block rounded-[inherit]" />
        </span>
      )}
      <div className="relative z-10">{children}</div>
    </>
  );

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
        {content}
      </motion.button>
    );
  }

  return <div className={baseClass}>{content}</div>;
}
