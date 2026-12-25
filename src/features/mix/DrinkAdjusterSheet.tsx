import { useId, type ReactNode } from 'react';
import { GlassSheet } from '../../components/ui/GlassSheet';
import {
  calculateDrinkBuild,
  DRINK_EDIT_BOUNDS,
  DRINK_RATIO_BOUNDS,
  solveEspressoForCupRatio,
  solveProportionalEspressoForCup,
} from '../../engine/drinkCalculator';
import { calculateEspressoShot } from '../../engine/espressoCalculator';
import type { DrinkRecipeConfig } from '../../engine/types';
import type { TranslationKey } from '../../i18n/en';
import { useTranslation } from '../../i18n/useTranslation';
import { useDialedStore } from '../../store/useDialedStore';

export type DrinkAdjusterParamKey = 'espresso' | 'ratio' | 'ice' | 'syrup';

export interface DrinkAdjusterSheetProps {
  open: boolean;
  param: DrinkAdjusterParamKey | null;
  recipe: DrinkRecipeConfig;
  onChange: (nextRecipe: DrinkRecipeConfig) => void;
  onClose: () => void;
}

interface PresetItem {
  key: number;
  label: string;
  active: boolean;
  onSelect: () => void;
}

interface DrinkAdjusterSpec {
  primaryDisplay: string;
  detailLine?: ReactNode;
  sliderLabel: string;
  min: number;
  max: number;
  step: number;
  value: number;
  minLabel: string;
  maxLabel: string;
  ariaValueText?: string;
  decreaseLabel: string;
  increaseLabel: string;
  atMin: boolean;
  atMax: boolean;
  onStep: (direction: -1 | 1) => void;
  onSliderChange: (nextValue: number) => void;
  presets: PresetItem[];
  autoReset?: {
    active: boolean;
    onReset: () => void;
  };
}

const PARAM_TITLE_KEYS: Record<DrinkAdjusterParamKey, TranslationKey> = {
  espresso: 'drinkAdjuster.titleEspresso',
  ratio: 'drinkAdjuster.titleRatio',
  ice: 'drinkAdjuster.titleIce',
  syrup: 'drinkAdjuster.titleSyrup',
};

const ESPRESSO_PRESETS = [18, 30, 36, 45, 54, 72] as const;
const ICE_PRESETS = [0, 60, 100, 140, 180] as const;
const SYRUP_PRESETS = [0, 6, 12, 18, 24, 30] as const;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function formatRatioValue(ratio: number): string {
  const rounded = round2(ratio);
  if (Math.abs(rounded * 10 - Math.round(rounded * 10)) > 0.001) {
    return `1:${rounded.toFixed(2)}`;
  }
  return `1:${rounded.toFixed(1)}`;
}

function buildRatioPresets(defaultRatio: number, step: number): number[] {
  const bounds = DRINK_EDIT_BOUNDS.ratio_override;
  const raw = [
    defaultRatio - step * 2,
    defaultRatio - step,
    defaultRatio,
    defaultRatio + step,
    defaultRatio + step * 2,
  ];
  const unique: number[] = [];
  for (const val of raw) {
    const clamped = clamp(round2(val), bounds.min, bounds.max);
    if (!unique.some((existing) => Math.abs(existing - clamped) < 0.01)) {
      unique.push(clamped);
    }
  }
  return unique;
}

function buildDrinkSpec(
  param: DrinkAdjusterParamKey,
  recipe: DrinkRecipeConfig,
  lang: 'en' | 'id',
  onChange: (nextRecipe: DrinkRecipeConfig) => void,
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string,
): DrinkAdjusterSpec {
  const build = calculateDrinkBuild(recipe, lang);
  const scaleMode = build.scaleMode;

  if (param === 'espresso') {
    const bounds = DRINK_EDIT_BOUNDS.espresso_g;
    const current = clamp(Math.round(build.espressoG), bounds.min, bounds.max);
    const update = (nextVal: number) => {
      onChange({
        ...recipe,
        espresso_g: clamp(Math.round(nextVal), bounds.min, bounds.max),
        scale_mode: scaleMode,
      });
    };

    return {
      primaryDisplay: `${current}g`,
      sliderLabel: t('drinkAdjuster.espressoSlider'),
      min: bounds.min,
      max: bounds.max,
      step: bounds.step,
      value: current,
      minLabel: `${bounds.min}g`,
      maxLabel: `${bounds.max}g`,
      ariaValueText: `${current}g`,
      decreaseLabel: t('drinkAdjuster.decreaseEspresso'),
      increaseLabel: t('drinkAdjuster.increaseEspresso'),
      atMin: current <= bounds.min,
      atMax: current >= bounds.max,
      onStep: (dir) => update(current + dir * bounds.step),
      onSliderChange: update,
      presets: ESPRESSO_PRESETS.map((val) => ({
        key: val,
        label: `${val}g`,
        active: current === val,
        onSelect: () => update(val),
      })),
    };
  }

  if (param === 'ratio') {
    const bounds = DRINK_EDIT_BOUNDS.ratio_override;
    const drinkBounds = DRINK_RATIO_BOUNDS[recipe.id];
    const isFitCup = build.scaleMode === 'fit_cup';
    const rawDisplayRatio = isFitCup
      ? build.effectiveRatio
      : recipe.ratio_override ?? drinkBounds.defaultRatio;
    const sliderValue = clamp(rawDisplayRatio, bounds.min, bounds.max);

    const applyRatioTarget = (targetRatio: number) => {
      const clampedRatio = clamp(round2(targetRatio), bounds.min, bounds.max);
      if (isFitCup) {
        const nextEspresso = solveEspressoForCupRatio(recipe, clampedRatio);
        onChange({
          ...recipe,
          espresso_g: nextEspresso,
          ratio_override: undefined,
          scale_mode: 'fit_cup',
        });
        return;
      }
      onChange({
        ...recipe,
        ratio_override: clampedRatio,
        scale_mode: scaleMode,
      });
    };

    const stepRatio = (dir: -1 | 1) => {
      if (!isFitCup) {
        applyRatioTarget(round1(sliderValue + dir * bounds.step));
        return;
      }
      // Step to the nearest bound first when effectiveRatio sits outside 0.5..6.0,
      // then walk until integer espresso_g moves so every tap visibly updates the ratio.
      const currentEspresso = build.espressoG;
      let candidate =
        rawDisplayRatio > bounds.max && dir < 0
          ? bounds.max
          : rawDisplayRatio < bounds.min && dir > 0
            ? bounds.min
            : clamp(round1(rawDisplayRatio + dir * bounds.step), bounds.min, bounds.max);
      let nextEspresso = solveEspressoForCupRatio(recipe, candidate);
      while (
        nextEspresso === currentEspresso &&
        ((dir > 0 && candidate < bounds.max) || (dir < 0 && candidate > bounds.min))
      ) {
        candidate = clamp(round1(candidate + dir * bounds.step), bounds.min, bounds.max);
        nextEspresso = solveEspressoForCupRatio(recipe, candidate);
      }
      onChange({
        ...recipe,
        espresso_g: nextEspresso,
        ratio_override: undefined,
        scale_mode: 'fit_cup',
      });
    };

    const formattedDisplay = formatRatioValue(rawDisplayRatio);

    return {
      primaryDisplay: formattedDisplay,
      detailLine: isFitCup ? t('adjuster.fitCupRatioHint') : undefined,
      sliderLabel: t('adjuster.ratioSliderLabel'),
      min: bounds.min,
      max: bounds.max,
      step: bounds.step,
      value: sliderValue,
      minLabel: `1:${bounds.min.toFixed(1)}`,
      maxLabel: `1:${bounds.max.toFixed(1)}`,
      ariaValueText: formattedDisplay,
      decreaseLabel: t('adjuster.decreaseRatio'),
      increaseLabel: t('adjuster.increaseRatio'),
      atMin: isFitCup
        ? build.effectiveRatio <= bounds.min ||
          solveEspressoForCupRatio(recipe, bounds.min) <= build.espressoG
        : sliderValue <= bounds.min,
      atMax: isFitCup
        ? build.effectiveRatio >= bounds.max ||
          solveEspressoForCupRatio(recipe, bounds.max) >= build.espressoG
        : sliderValue >= bounds.max,
      onStep: stepRatio,
      onSliderChange: applyRatioTarget,
      presets: buildRatioPresets(drinkBounds.defaultRatio, drinkBounds.step).map((val) => ({
        key: val,
        label: formatRatioValue(val),
        active: Math.abs(rawDisplayRatio - val) < 0.05,
        onSelect: () => applyRatioTarget(val),
      })),
    };
  }

  if (param === 'ice') {
    const bounds = DRINK_EDIT_BOUNDS.ice_g;
    const isAuto = recipe.ice_g === undefined || recipe.ice_g === null;
    const current = build.iceG;
    const update = (nextVal: number) =>
      onChange({
        ...recipe,
        ice_g: clamp(Math.round(nextVal), bounds.min, bounds.max),
      });

    return {
      primaryDisplay: `${current}g`,
      detailLine: isAuto ? t('drinkAdjuster.autoActive', { grams: current }) : undefined,
      sliderLabel: t('drinkAdjuster.iceSlider'),
      min: bounds.min,
      max: bounds.max,
      step: bounds.step,
      value: current,
      minLabel: `${bounds.min}g`,
      maxLabel: `${bounds.max}g`,
      ariaValueText: `${current}g`,
      decreaseLabel: t('drinkAdjuster.decreaseIce'),
      increaseLabel: t('drinkAdjuster.increaseIce'),
      atMin: current <= bounds.min,
      atMax: current >= bounds.max,
      onStep: (dir) => update(current + dir * bounds.step),
      onSliderChange: update,
      presets: ICE_PRESETS.map((val) => ({
        key: val,
        label: `${val}g`,
        active: !isAuto && current === val,
        onSelect: () => update(val),
      })),
      autoReset: {
        active: isAuto,
        onReset: () => onChange({ ...recipe, ice_g: null }),
      },
    };
  }

  const bounds = DRINK_EDIT_BOUNDS.syrup_g;
  const isAuto = recipe.syrup_g === undefined || recipe.syrup_g === null;
  const current = build.syrupG;
  const update = (nextVal: number) =>
    onChange({
      ...recipe,
      syrup_g: clamp(Math.round(nextVal), bounds.min, bounds.max),
    });

  return {
    primaryDisplay: `${current}g`,
    detailLine: isAuto ? t('drinkAdjuster.autoActive', { grams: current }) : undefined,
    sliderLabel: t('drinkAdjuster.syrupSlider'),
    min: bounds.min,
    max: bounds.max,
    step: bounds.step,
    value: current,
    minLabel: `${bounds.min}g`,
    maxLabel: `${bounds.max}g`,
    ariaValueText: `${current}g`,
    decreaseLabel: t('drinkAdjuster.decreaseSyrup'),
    increaseLabel: t('drinkAdjuster.increaseSyrup'),
    atMin: current <= bounds.min,
    atMax: current >= bounds.max,
    onStep: (dir) => update(current + dir * bounds.step),
    onSliderChange: update,
    presets: SYRUP_PRESETS.map((val) => ({
      key: val,
      label: `${val}g`,
      active: !isAuto && current === val,
      onSelect: () => update(val),
    })),
    autoReset: {
      active: isAuto,
      onReset: () => onChange({ ...recipe, syrup_g: null }),
    },
  };
}

export function DrinkAdjusterSheet({
  open,
  param,
  recipe,
  onChange,
  onClose,
}: DrinkAdjusterSheetProps) {
  const sliderId = useId();
  const { lang, t } = useTranslation();
  const espressoRecipe = useDialedStore((s) => s.methods.espresso.recipe);

  const activeParam = param ?? 'espresso';
  const spec = param ? buildDrinkSpec(param, recipe, lang, onChange, t) : null;
  const scaleMode = calculateDrinkBuild(recipe, lang).scaleMode;

  const myEspressoYield = clamp(
    Math.round(calculateEspressoShot(espressoRecipe).targetYieldG),
    DRINK_EDIT_BOUNDS.espresso_g.min,
    DRINK_EDIT_BOUNDS.espresso_g.max,
  );
  const cupFitEspresso = solveProportionalEspressoForCup(recipe);
  const activeCupOz =
    recipe.cup_size_oz === 8 || recipe.cup_size_oz === 12 || recipe.cup_size_oz === 16
      ? recipe.cup_size_oz
      : 12;

  return (
    <GlassSheet open={open && param !== null} title={t(PARAM_TITLE_KEYS[activeParam])} onClose={onClose}>
      {spec && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[var(--specular-rim)] bg-[var(--accent-soft)] p-3.5 text-center">
            <div className="tabular-nums text-2xl font-semibold tracking-tight">
              {spec.primaryDisplay}
            </div>
            {spec.detailLine && (
              <div className="mt-0.5 text-xs text-[var(--ink-secondary)]">{spec.detailLine}</div>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => spec.onStep(-1)}
              disabled={spec.atMin}
              aria-label={spec.decreaseLabel}
              className="flex h-12 min-h-[48px] w-12 min-w-[48px] shrink-0 items-center justify-center rounded-2xl border border-[var(--specular-rim)] bg-[var(--accent-soft)] text-xl font-semibold transition-colors hover:bg-[var(--glass-card-fill)] disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <span aria-hidden="true">−</span>
            </button>

            <div className="flex-1">
              <label htmlFor={sliderId} className="sr-only">
                {spec.sliderLabel}
              </label>
              <input
                id={sliderId}
                type="range"
                min={spec.min}
                max={spec.max}
                step={spec.step}
                value={spec.value}
                aria-valuetext={spec.ariaValueText}
                onChange={(e) => spec.onSliderChange(Number(e.target.value))}
                className="h-11 w-full accent-[var(--accent)]"
              />
              <div className="tabular-nums flex justify-between text-[11px] text-[var(--ink-secondary)]">
                <span>{spec.minLabel}</span>
                <span>{spec.maxLabel}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => spec.onStep(1)}
              disabled={spec.atMax}
              aria-label={spec.increaseLabel}
              className="flex h-12 min-h-[48px] w-12 min-w-[48px] shrink-0 items-center justify-center rounded-2xl border border-[var(--specular-rim)] bg-[var(--accent-soft)] text-xl font-semibold transition-colors hover:bg-[var(--glass-card-fill)] disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <span aria-hidden="true">+</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {spec.presets.map((preset) => (
              <button
                key={preset.key}
                type="button"
                onClick={preset.onSelect}
                className={`min-h-[44px] min-w-[44px] rounded-xl border px-3 text-xs font-medium tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                  preset.active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--ink-primary)]'
                    : 'border-[var(--specular-rim)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {preset.label}
              </button>
            ))}

            {spec.autoReset && (
              <button
                type="button"
                aria-pressed={spec.autoReset.active}
                onClick={spec.autoReset.onReset}
                className={`min-h-[44px] min-w-[44px] rounded-xl border px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                  spec.autoReset.active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--ink-primary)]'
                    : 'border-[var(--specular-rim)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {t('common.auto')}
              </button>
            )}
          </div>

          {param === 'espresso' && (
            <div className="space-y-2 border-t border-[var(--specular-rim)] pt-3">
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...recipe,
                    espresso_g: myEspressoYield,
                    scale_mode: scaleMode,
                  })
                }
                className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-[var(--accent)] bg-[var(--accent-soft)] px-3.5 text-left text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--glass-card-fill)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                <span>{t('drinkDetail.useMyEspressoYield')}</span>
                <span className="tabular-nums text-[var(--ink-secondary)]">
                  {t('drinkAdjuster.useMyEspressoYieldHint', { grams: myEspressoYield })}
                </span>
              </button>

              {scaleMode === 'fit_cup' && (
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...recipe,
                      espresso_g: cupFitEspresso,
                      scale_mode: 'fit_cup',
                    })
                  }
                  className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-[var(--specular-rim)] px-3.5 text-left text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                >
                  <span>{t('drinkDetail.scaleEspressoToCup')}</span>
                  <span className="tabular-nums text-[var(--ink-secondary)]">
                    {t('drinkAdjuster.scaleToCupTarget', {
                      grams: cupFitEspresso,
                      oz: activeCupOz,
                    })}
                  </span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </GlassSheet>
  );
}
