import type { ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { useTranslation } from '../../i18n/useTranslation';
import { HotV60Icon, MixGlassIcon } from '../icons/CoffeeIcons';
import { AmbientBackdrop } from '../ui/AmbientBackdrop';

export interface AppShellProps {
  showNav?: boolean;
  headerLeft?: ReactNode;
  headerRight?: ReactNode;
  title?: string;
  brewMode?: boolean;
  children: ReactNode;
}

export function AppShell({
  showNav = false,
  headerLeft,
  headerRight,
  title,
  brewMode = false,
  children,
}: AppShellProps) {
  const reduced = useReducedMotion();

  return (
    <div className="relative min-h-dvh text-[var(--ink-primary)]">
      {/* Global single-lens SVG refraction filter consumed by at most one .liquid-refract surface per screen. */}
      <svg
        width="0"
        height="0"
        aria-hidden="true"
        className="pointer-events-none absolute overflow-hidden"
      >
        <filter id="liquid-glass">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.008 0.012"
            numOctaves={2}
            seed={3}
            result="noise"
          >
            {!reduced && (
              <animate
                attributeName="baseFrequency"
                dur="18s"
                values="0.008 0.012;0.012 0.008;0.008 0.012"
                repeatCount="indefinite"
              />
            )}
          </feTurbulence>
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale={6}
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </svg>

      <AmbientBackdrop brewMode={brewMode} />

      <div className="mx-auto flex min-h-dvh w-full max-w-[460px] flex-col px-4 pt-[calc(0.75rem+env(safe-area-inset-top))]">
        {(title || headerLeft || headerRight) && (
          <header className="mb-4 flex min-h-[44px] items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              {headerLeft}
              {title && (
                <h1 className="truncate text-xl font-semibold tracking-tight">{title}</h1>
              )}
            </div>
            {headerRight && <div className="flex shrink-0 items-center gap-2">{headerRight}</div>}
          </header>
        )}

        <main
          className={`flex-1 ${
            showNav
              ? 'pb-[calc(6.5rem+env(safe-area-inset-bottom))]'
              : 'pb-[calc(2rem+env(safe-area-inset-bottom))]'
          }`}
        >
          {children}
        </main>
      </div>

      {showNav && <FloatingBottomNav reduced={reduced} />}
    </div>
  );
}

function FloatingBottomNav({ reduced }: { reduced: boolean }) {
  const { pathname } = useLocation();
  const { t } = useTranslation();
  const isMix = pathname.startsWith('/mix');

  const items = [
    { to: '/', label: t('nav.brew'), active: !isMix, icon: <HotV60Icon size={18} /> },
    { to: '/mix', label: t('nav.mix'), active: isMix, icon: <MixGlassIcon size={18} /> },
  ];

  return (
    <nav
      aria-label={t('nav.primaryAria')}
      className="pointer-events-none fixed inset-x-0 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-40 flex justify-center px-4"
    >
      <div className="glass-pill pointer-events-auto inline-flex items-center gap-1 rounded-full p-1">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={`relative flex min-h-[44px] min-w-[104px] items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
              item.active
                ? 'text-[var(--ink-primary)]'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            {item.active && (
              <motion.span
                layoutId="primary-nav-pill"
                aria-hidden="true"
                data-motion-tier="2"
                className="motion-tier-2 absolute inset-0 rounded-full border border-[var(--specular-rim)] bg-[var(--accent-soft)]"
                transition={
                  reduced
                    ? { duration: 0.14, ease: 'easeOut' }
                    : { type: 'spring', stiffness: 420, damping: 32 }
                }
              />
            )}
            <span className="relative z-10 flex items-center gap-2">
              {item.icon}
              <span>{item.label}</span>
            </span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
