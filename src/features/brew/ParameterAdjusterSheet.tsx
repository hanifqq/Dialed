import { useId, type ReactNode } from 'react';
import { GlassSheet } from '../../components/ui/GlassSheet';
import { PARAMETER_BOUNDS } from '../../engine/defaults';
import {
  formatTemp,
  getSliderGrindBounds,
  micronsToSetting,
  stepSettingByClicks,
} from '../../engine/grinderEngine';
import type { EspressoRecipeConfig, GrinderId, Language, RecipeConfig } from '../../engine/types';
import type { TranslationKey } from '../../i18n/en';
import { useTranslation } from '../../i18n/useTranslation';

export type AdjusterParamKey =
  | 'dose_g'
  | 'ratio'
  | 'water_temp_c'
  | 'grind_microns'
  | 'pre_infusion_s';

export interface ParameterAdjusterSheetProps {
  open: boolean;
  param: AdjusterParamKey | null;
  recipe: RecipeConfig;
  grinderId: GrinderId;
  tempUnit: 'C' | 'F';
  onChange: (nextRecipe: RecipeConfig) => void;
  onClose: () => void;
}

interface PresetItem {
  key: number;
  label: string;
  active: boolean;
  onSelect: () => void;
}

interface NumericAdjusterSpec {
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
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function roundToStep(value: number, step: number): number {
  return Number((Math.round(value / step) * step).toFixed(4));
}

const PARAM_TITLE_KEYS: Record<AdjusterParamKey, TranslationKey> = {
  dose_g: 'adjuster.titleDose',
  ratio: 'adjuster.titleRatio',
  water_temp_c: 'adjuster.titleTemp',
  grind_microns: 'adjuster.titleGrind',
  pre_infusion_s: 'adjuster.titlePreInfusion',
};

function buildSpec(
  param: AdjusterParamKey,
  recipe: RecipeConfig,
  grinderId: GrinderId,
  tempUnit: 'C' | 'F',
  onChange: (nextRecipe: RecipeConfig) => void,
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string,
  lang: Language,
): NumericAdjusterSpec {
  const isEspresso = recipe.category === 'espresso';

  if (param === 'grind_microns') {
    const methodBounds = PARAMETER_BOUNDS[recipe.category].grind_microns;
    const bounds = getSliderGrindBounds(grinderId, methodBounds);
    const setting = micronsToSetting(recipe.grind_microns, grinderId);
    const sliderValue = clamp(recipe.grind_microns, bounds.min, bounds.max);
    const rawPresets = isEspresso ? [240, 275, 300, 350] : [450, 500, 650, 800];

    return {
      primaryDisplay: setting.shortLabel,
      detailLine: (
        <>
          {t('adjuster.microns', { microns: recipe.grind_microns })}
          {setting.atLimit !== null && (
            <span className="ml-2 font-medium text-[var(--ink-primary)]">
              {t('adjuster.atGrinderLimitInline')}
            </span>
          )}
        </>
      ),
      sliderLabel: t('adjuster.grindSliderLabel'),
      min: bounds.min,
      max: bounds.max,
      step: bounds.step,
      value: sliderValue,
      minLabel: t('adjuster.finerBound', { microns: bounds.min }),
      maxLabel: t('adjuster.coarserBound', { microns: bounds.max }),
      ariaValueText: t('adjuster.grindAriaValue', {
        label: setting.shortLabel,
        microns: recipe.grind_microns,
      }),
      decreaseLabel: t('adjuster.decreaseGrind'),
      increaseLabel: t('adjuster.increaseGrind'),
      atMin: sliderValue <= bounds.min || setting.atLimit === 'min',
      atMax: sliderValue >= bounds.max || setting.atLimit === 'max',
      onStep: (dir) => {
        const nextMicrons = stepSettingByClicks(recipe.grind_microns, dir, grinderId, methodBounds);
        onChange({ ...recipe, grind_microns: nextMicrons });
      },
      onSliderChange: (val) => {
        onChange({ ...recipe, grind_microns: clamp(val, bounds.min, bounds.max) });
      },
      presets: rawPresets
        .filter((p) => p >= bounds.min && p <= bounds.max)
        .map((presetMicrons) => ({
          key: presetMicrons,
          label: `${micronsToSetting(presetMicrons, grinderId).shortLabel} (${presetMicrons} µm)`,
          active: recipe.grind_microns === presetMicrons,
          onSelect: () => onChange({ ...recipe, grind_microns: presetMicrons }),
        })),
    };
  }

  if (param === 'pre_infusion_s') {
    const espressoRecipe = recipe as EspressoRecipeConfig;
    const bounds = PARAMETER_BOUNDS.espresso.pre_infusion_s;
    const current = espressoRecipe.pre_infusion_s;
    const secSuffix = lang === 'id' ? 'd' : 's';
    const update = (next: number) =>
      onChange({ ...espressoRecipe, pre_infusion_s: clamp(Math.round(next), bounds.min, bounds.max) });

    return {
      primaryDisplay: current === 0 ? t('cheatsheet.offWithZero') : `${current}${secSuffix}`,
      detailLine: t('adjuster.preInfusionDesc'),
      sliderLabel: t('adjuster.preInfusionSliderLabel'),
      min: bounds.min,
      max: bounds.max,
      step: bounds.step,
      value: current,
      minLabel: t('adjuster.preInfusionMin'),
      maxLabel: t('adjuster.preInfusionMax'),
      decreaseLabel: t('adjuster.decreasePreInfusion'),
      increaseLabel: t('adjuster.increasePreInfusion'),
      atMin: current <= bounds.min,
      atMax: current >= bounds.max,
      onStep: (dir) => update(current + dir * bounds.step),
      onSliderChange: update,
      presets: [0, 4, 6, 8, 10].map((val) => ({
        key: val,
        label: val === 0 ? t('cheatsheet.offWithZero') : `${val}${secSuffix}`,
        active: current === val,
        onSelect: () => update(val),
      })),
    };
  }

  if (param === 'dose_g') {
    const bounds = PARAMETER_BOUNDS[recipe.category].dose_g;
    const current = recipe.dose_g;
    const update = (next: number) => {
      const clamped = clamp(roundToStep(next, bounds.step), bounds.min, bounds.max);
      if (recipe.category === 'espresso') {
        const matchedShotSize =
          clamped === 9
            ? 'single'
            : clamped === 18
              ? 'double'
              : clamped === 36
                ? 'quad'
                : recipe.shot_size;
        onChange({ ...recipe, dose_g: clamped, shot_size: matchedShotSize });
        return;
      }
      onChange({ ...recipe, dose_g: clamped });
    };

    return {
      primaryDisplay: `${current}g`,
      sliderLabel: t('adjuster.doseSliderLabel'),
      min: bounds.min,
      max: bounds.max,
      step: bounds.step,
      value: current,
      minLabel: `${bounds.min}g`,
      maxLabel: `${bounds.max}g`,
      decreaseLabel: t('adjuster.decreaseDose'),
      increaseLabel: t('adjuster.increaseDose'),
      atMin: current <= bounds.min,
      atMax: current >= bounds.max,
      onStep: (dir) => update(current + dir * bounds.step),
      onSliderChange: update,
      presets: (isEspresso ? [9, 18, 20, 36] : [15, 17, 20, 30]).map((val) => ({
        key: val,
        label: `${val}g`,
        active: current === val,
        onSelect: () => update(val),
      })),
    };
  }

  if (param === 'ratio') {
    const bounds = PARAMETER_BOUNDS[recipe.category].ratio;
    const current = recipe.ratio;
    const formatRatio = (val: number) => (isEspresso ? `1:${val.toFixed(1)}` : `1:${val}`);
    const update = (next: number) => {
      const clamped = clamp(roundToStep(next, bounds.step), bounds.min, bounds.max);
      if (recipe.category === 'espresso') {
        onChange({ ...recipe, ratio: clamped, style: 'custom' });
        return;
      }
      onChange({ ...recipe, ratio: clamped });
    };

    return {
      primaryDisplay: formatRatio(current),
      sliderLabel: t('adjuster.ratioSliderLabel'),
      min: bounds.min,
      max: bounds.max,
      step: bounds.step,
      value: current,
      minLabel: formatRatio(bounds.min),
      maxLabel: formatRatio(bounds.max),
      decreaseLabel: t('adjuster.decreaseRatio'),
      increaseLabel: t('adjuster.increaseRatio'),
      atMin: current <= bounds.min,
      atMax: current >= bounds.max,
      onStep: (dir) => update(current + dir * bounds.step),
      onSliderChange: update,
      presets: (isEspresso ? [1.5, 2.0, 2.5, 3.0] : [12, 13.5, 15, 16, 17]).map((val) => ({
        key: val,
        label: formatRatio(val),
        active: Math.abs(current - val) < 0.001,
        onSelect: () => update(val),
      })),
    };
  }

  const bounds = PARAMETER_BOUNDS[recipe.category].water_temp_c;
  const currentC = recipe.water_temp_c;
  const updateTemp = (nextC: number) =>
    onChange({
      ...recipe,
      water_temp_c: clamp(Math.round(nextC), bounds.min, bounds.max),
    });

  return {
    primaryDisplay: formatTemp(currentC, tempUnit),
    sliderLabel: t('adjuster.tempSliderLabel'),
    min: bounds.min,
    max: bounds.max,
    step: bounds.step,
    value: currentC,
    minLabel: formatTemp(bounds.min, tempUnit),
    maxLabel: formatTemp(bounds.max, tempUnit),
    ariaValueText: formatTemp(currentC, tempUnit),
    decreaseLabel: t('adjuster.decreaseTemp'),
    increaseLabel: t('adjuster.increaseTemp'),
    atMin: currentC <= bounds.min,
    atMax: currentC >= bounds.max,
    onStep: (dir) => updateTemp(currentC + dir * bounds.step),
    onSliderChange: updateTemp,
    presets: [85, 88, 90, 93, 96].map((presetC) => ({
      key: presetC,
      label: formatTemp(presetC, tempUnit),
      active: currentC === presetC,
      onSelect: () => updateTemp(presetC),
    })),
  };
}

export function ParameterAdjusterSheet({
  open,
  param,
  recipe,
  grinderId,
  tempUnit,
  onChange,
  onClose,
}: ParameterAdjusterSheetProps) {
  const sliderId = useId();
  const { lang, t } = useTranslation();
  const activeParam = param ?? 'dose_g';
  const spec = param ? buildSpec(param, recipe, grinderId, tempUnit, onChange, t, lang) : null;

  return (
    <GlassSheet
      open={open && param !== null}
      title={t(PARAM_TITLE_KEYS[activeParam])}
      subtitle={param === 'grind_microns' ? t('adjuster.approximateRef') : undefined}
      onClose={onClose}
    >
      {spec && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[var(--specular-rim)] bg-[var(--accent-soft)] p-3.5 text-center">
            <div className="tabular-nums text-2xl font-semibold tracking-tight">
              {spec.primaryDisplay}
            </div>
            {spec.detailLine && (
              <div className="tabular-nums mt-0.5 text-xs text-[var(--ink-secondary)]">
                {spec.detailLine}
              </div>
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
          </div>
        </div>
      )}
    </GlassSheet>
  );
}
