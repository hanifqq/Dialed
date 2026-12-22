import { useId } from 'react';
import { motion } from 'motion/react';
import type { ComputedDrinkLayer } from '../../engine/drinkCalculator';
import type { DrinkLayer, DrinkMode } from '../../engine/types';
import { useReducedMotion } from '../../hooks/useReducedMotion';

export interface DrinkGlassVisualizerProps {
  layers: ComputedDrinkLayer[];
  cupFillPct: number;
  mode: DrinkMode;
  checkedIds?: readonly string[] | ReadonlySet<string>;
  className?: string;
}

const INGREDIENT_COLORS: Record<DrinkLayer['ingredient'], string> = {
  espresso: '#4A2511',
  water: 'rgba(138, 198, 228, 0.56)',
  milk: '#EFE0CA',
  foam: '#FFFDF9',
  ice: 'rgba(196, 232, 248, 0.72)',
  syrup: '#B85D14',
};

const GLASS_TOP_Y = 26;
const GLASS_BOTTOM_Y = 178;
const GLASS_INNER_HEIGHT = GLASS_BOTTOM_Y - GLASS_TOP_Y;

function isLayerChecked(
  layerId: string,
  checkedIds?: readonly string[] | ReadonlySet<string>,
): boolean | null {
  if (!checkedIds) return null;
  if (checkedIds instanceof Set) {
    return checkedIds.size === 0 ? null : checkedIds.has(layerId);
  }
  const arr = checkedIds as readonly string[];
  return arr.length === 0 ? null : arr.includes(layerId);
}

export function DrinkGlassVisualizer({
  layers,
  cupFillPct,
  mode,
  checkedIds,
  className,
}: DrinkGlassVisualizerProps) {
  const clipId = useId();
  const reduced = useReducedMotion();
  const roundedFillPct = Math.max(0, Math.round(cupFillPct));
  const fillFraction = Math.max(0, Math.min(1, cupFillPct / 100));

  let runningBottomFraction = 0;

  return (
    <svg
      width={140}
      height={200}
      viewBox="0 0 140 200"
      fill="none"
      role="img"
      aria-label={`${mode === 'iced' ? 'Iced' : 'Hot'} drink glass, ${roundedFillPct}% full`}
      data-reduced-motion={reduced ? 'true' : 'false'}
      className={className}
    >
      <defs>
        <clipPath id={clipId}>
          <path d="M26 26h88l-11 152H37L26 26Z" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        {layers.map((layer) => {
          const layerFraction = Math.max(0, Math.min(1, layer.proportion * fillFraction));
          const bottomOffsetPx = runningBottomFraction * GLASS_INNER_HEIGHT;
          runningBottomFraction += layerFraction;

          const checkedState = isLayerChecked(layer.id, checkedIds);
          const targetOpacity = checkedState === null ? 0.94 : checkedState ? 1 : 0.42;

          return (
            <motion.g
              key={layer.id}
              data-ingredient={layer.ingredient}
              initial={false}
              animate={{
                scaleY: layerFraction,
                y: -bottomOffsetPx,
                opacity: targetOpacity,
              }}
              transition={
                reduced
                  ? { duration: 0.14, ease: 'easeOut' }
                  : { type: 'spring', stiffness: 280, damping: 28 }
              }
              style={{
                transformOrigin: `70px ${GLASS_BOTTOM_Y}px`,
              }}
            >
              <rect
                x={20}
                y={GLASS_TOP_Y}
                width={100}
                height={GLASS_INNER_HEIGHT}
                fill={INGREDIENT_COLORS[layer.ingredient]}
              />
              {layer.ingredient === 'ice' && (
                <g stroke="rgba(255, 255, 255, 0.72)" strokeWidth={1.5} fill="none">
                  <rect x="40" y="64" width="24" height="24" rx="3" transform="rotate(-10 52 76)" />
                  <rect x="74" y="72" width="22" height="22" rx="3" transform="rotate(14 85 83)" />
                  <rect x="56" y="114" width="24" height="24" rx="3" transform="rotate(7 68 126)" />
                </g>
              )}
            </motion.g>
          );
        })}
      </g>

      <line
        x1={29}
        y1={GLASS_BOTTOM_Y - GLASS_INNER_HEIGHT * 0.85}
        x2={37}
        y2={GLASS_BOTTOM_Y - GLASS_INNER_HEIGHT * 0.85}
        stroke="currentColor"
        strokeOpacity={0.38}
        strokeWidth={1.25}
        strokeLinecap="round"
      />

      <path
        d="M24 22h92l-11.5 158a4 4 0 0 1-4 3.5H39.5a4 4 0 0 1-4-3.5L24 22Z"
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity={0.75}
      />
    </svg>
  );
}
