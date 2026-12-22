import { motion } from 'motion/react';
import { useReducedMotion } from '../../hooks/useReducedMotion';

export type PourTechniqueVisual =
  | 'bloom'
  | 'spiral'
  | 'concentric'
  | 'center'
  | 'swirl'
  | 'flash_chill';

export interface PourVisualizerProps {
  technique: PourTechniqueVisual;
  active?: boolean;
  size?: number;
  className?: string;
}

const TECHNIQUE_LABELS: Record<PourTechniqueVisual, string> = {
  bloom: 'Bloom wetting and carbon dioxide release',
  spiral: 'Spiral pour from center outward',
  concentric: 'Slow concentric circles pour',
  center: 'Focused center stream pour',
  swirl: 'Gentle slurry swirl',
  flash_chill: 'Flash chill over ice cubes',
};

export function PourVisualizer({
  technique,
  active = false,
  size = 48,
  className,
}: PourVisualizerProps) {
  const reduced = useReducedMotion();
  const animateLoop = active && !reduced;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label={TECHNIQUE_LABELS[technique]}
      data-reduced-motion={reduced ? 'true' : 'false'}
      data-technique={technique}
      className={className}
    >
      {technique === 'bloom' && (
        <>
          <circle cx="24" cy="26" r="14" strokeOpacity={0.35} />
          <motion.circle
            cx="24"
            cy="26"
            r="9"
            animate={animateLoop ? { scale: [0.92, 1.08, 0.92], opacity: [0.6, 1, 0.6] } : undefined}
            transition={animateLoop ? { duration: 2.4, repeat: Infinity, ease: 'easeInOut' } : undefined}
            style={{ transformOrigin: '24px 26px' }}
          />
          <motion.g
            animate={animateLoop ? { y: [0, -4, 0], opacity: [0.45, 1, 0.45] } : undefined}
            transition={animateLoop ? { duration: 2, repeat: Infinity, ease: 'easeInOut' } : undefined}
          >
            <circle cx="19" cy="14" r="1.5" />
            <circle cx="25" cy="11" r="1.75" />
            <circle cx="30" cy="15" r="1.25" />
          </motion.g>
        </>
      )}

      {technique === 'spiral' && (
        <motion.g
          animate={animateLoop ? { rotate: 360 } : undefined}
          transition={animateLoop ? { duration: 8, repeat: Infinity, ease: 'linear' } : undefined}
          style={{ transformOrigin: '24px 24px' }}
        >
          <path d="M24 24a2.5 2.5 0 0 1 2.5 2.5A4.5 4.5 0 0 1 22 31a7 7 0 0 1-7-7 9.5 9.5 0 0 1 9.5-9.5A12 12 0 0 1 36.5 26.5 14 14 0 0 1 22.5 40.5" />
        </motion.g>
      )}

      {technique === 'concentric' && (
        <>
          <circle cx="24" cy="24" r="5" />
          <motion.circle
            cx="24"
            cy="24"
            r="10.5"
            animate={animateLoop ? { scale: [0.95, 1.05, 0.95], opacity: [0.65, 1, 0.65] } : undefined}
            transition={animateLoop ? { duration: 2.4, repeat: Infinity, ease: 'easeInOut' } : undefined}
            style={{ transformOrigin: '24px 24px' }}
          />
          <motion.circle
            cx="24"
            cy="24"
            r="16"
            strokeOpacity={0.55}
            animate={animateLoop ? { scale: [0.96, 1.04, 0.96], opacity: [0.4, 0.85, 0.4] } : undefined}
            transition={animateLoop ? { duration: 2.4, delay: 0.4, repeat: Infinity, ease: 'easeInOut' } : undefined}
            style={{ transformOrigin: '24px 24px' }}
          />
        </>
      )}

      {technique === 'center' && (
        <>
          <circle cx="24" cy="30" r="11" strokeOpacity={0.4} />
          <circle cx="24" cy="30" r="5" />
          <motion.path
            d="M24 8v16"
            animate={animateLoop ? { y: [0, 3, 0], opacity: [0.65, 1, 0.65] } : undefined}
            transition={animateLoop ? { duration: 1.6, repeat: Infinity, ease: 'easeInOut' } : undefined}
          />
          <circle cx="24" cy="30" r="1.5" fill="currentColor" stroke="none" />
        </>
      )}

      {technique === 'swirl' && (
        <motion.g
          animate={animateLoop ? { rotate: 360 } : undefined}
          transition={animateLoop ? { duration: 6, repeat: Infinity, ease: 'linear' } : undefined}
          style={{ transformOrigin: '24px 24px' }}
        >
          <path d="M12.5 18.5A13 13 0 0 1 33 14.5" />
          <path d="M33.5 10.5v4.5H29" />
          <path d="M35.5 29.5A13 13 0 0 1 15 33.5" />
          <path d="M14.5 37.5V33H19" />
          <circle cx="24" cy="24" r="3" strokeOpacity={0.5} />
        </motion.g>
      )}

      {technique === 'flash_chill' && (
        <>
          <path d="M13 14h22l-2.5 24h-17L13 14Z" />
          <path d="M14.8 25h18.4" strokeOpacity={0.45} />
          <motion.g
            animate={animateLoop ? { y: [0, 2.5, 0] } : undefined}
            transition={animateLoop ? { duration: 2.2, repeat: Infinity, ease: 'easeInOut' } : undefined}
          >
            <rect x="17" y="27" width="6" height="6" rx="1" transform="rotate(-10 20 30)" />
            <rect x="25" y="26.5" width="6" height="6" rx="1" transform="rotate(14 28 29.5)" />
          </motion.g>
        </>
      )}
    </svg>
  );
}
