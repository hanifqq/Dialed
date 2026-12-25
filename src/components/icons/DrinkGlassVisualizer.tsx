import { useId } from 'react';
import { motion } from 'motion/react';
import type { ComputedDrinkLayer } from '../../engine/drinkCalculator';
import type { DrinkLayer, DrinkMode } from '../../engine/types';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { useTranslation } from '../../i18n/useTranslation';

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
  const { t } = useTranslation();
  const roundedFillPct = Math.max(0, Math.round(cupFillPct));
  const fillFraction = Math.max(0, Math.min(1, cupFillPct / 100));

  const iceBands: { id: string; centerY: number; opacity: number }[] = [];
  let runningBottomFraction = 0;

  return (
    <svg
      width={140}
      height={200}
      viewBox="0 0 140 200"
      fill="none"
      role="img"
      aria-label={t(
        mode === 'iced' ? 'drinkDetail.glassAriaIced' : 'drinkDetail.glassAriaHot',
        { pct: roundedFillPct },
      )}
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
          const bandHeightPx = layerFraction * GLASS_INNER_HEIGHT;
          runningBottomFraction += layerFraction;

          const checkedState = isLayerChecked(layer.id, checkedIds);
          const targetOpacity = checkedState === null ? 0.94 : checkedState ? 1 : 0.42;

          if (layer.ingredient === 'ice' && layerFraction > 0) {
            iceBands.push({
              id: layer.id,
              centerY: GLASS_BOTTOM_Y - bottomOffsetPx - bandHeightPx / 2,
              opacity: targetOpacity,
            });
          }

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
            </motion.g>
          );
        })}

        {iceBands.map((band) => (
          <motion.g
            key={`${band.id}-facets`}
            data-ice-facets="true"
            initial={false}
            animate={{
              y: band.centerY,
              opacity: band.opacity,
            }}
            transition={
              reduced
                ? { duration: 0.14, ease: 'easeOut' }
                : { type: 'spring', stiffness: 280, damping: 28 }
            }
            stroke="rgba(255, 255, 255, 0.78)"
            strokeWidth={1.5}
            fill="none"
          >
            <rect x={42} y={-9} width={14} height={14} rx={2.5} transform="rotate(-10 49 -2)" />
            <rect x={76} y={-10} width={14} height={14} rx={2.5} transform="rotate(14 83 -3)" />
            <rect x={59} y={-2} width={13} height={13} rx={2.5} transform="rotate(6 65.5 4.5)" />
          </motion.g>
        ))}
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
