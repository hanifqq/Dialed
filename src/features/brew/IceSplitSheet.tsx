import { useId } from 'react';
import { GlassSheet } from '../../components/ui/GlassSheet';
import { PARAMETER_BOUNDS } from '../../engine/defaults';
import { calculateFilterBrew } from '../../engine/filterCalculator';
import type { FilterRecipeConfig } from '../../engine/types';
import { useTranslation } from '../../i18n/useTranslation';

export interface IceSplitSheetProps {
  open: boolean;
  recipe: FilterRecipeConfig;
  onChange: (nextRecipe: FilterRecipeConfig) => void;
  onClose: () => void;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function IceSplitSheet({ open, recipe, onChange, onClose }: IceSplitSheetProps) {
  const hotPctSliderId = useId();
  const servingIceSliderId = useId();
  const { lang, t } = useTranslation();
  const iceConfig = recipe.ice_config;

  if (!iceConfig) return null;

  const plan = calculateFilterBrew(recipe, lang);
  const hotBounds = PARAMETER_BOUNDS.filter.hot_water_pct;
  const servingBounds = PARAMETER_BOUNDS.filter.serving_ice_g;

  const updateHotPct = (nextPct: number) => {
    const clamped = clamp(Math.round(nextPct), hotBounds.min, hotBounds.max);
    onChange({
      ...recipe,
      ice_config: {
        ...iceConfig,
        hot_water_pct: clamped,
        server_ice_pct: 100 - clamped,
      },
    });
  };

  const updateServingIce = (nextServingIce: number) => {
    const snapped = Math.round(nextServingIce / servingBounds.step) * servingBounds.step;
    const clamped = clamp(snapped, servingBounds.min, servingBounds.max);
    onChange({
      ...recipe,
      ice_config: {
        ...iceConfig,
        serving_ice_g: clamped,
      },
    });
  };

  return (
    <GlassSheet
      open={open}
      title={t('iceSplit.sheetTitle')}
      subtitle={t('iceSplit.sheetSubtitle')}
      onClose={onClose}
    >
      <div className="space-y-5">
        <div className="space-y-3 rounded-2xl border border-[var(--specular-rim)] bg-[var(--accent-soft)] p-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-[var(--ink-secondary)]">
              {t('iceSplit.carafeSplit')}
            </span>
            <span className="tabular-nums text-base font-semibold">
              {t('iceSplit.splitSummary', {
                hotPct: iceConfig.hot_water_pct,
                hotG: plan.hotWaterG,
                icePct: iceConfig.server_ice_pct,
                iceG: plan.serverIceG,
              })}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => updateHotPct(iceConfig.hot_water_pct - hotBounds.step)}
              disabled={iceConfig.hot_water_pct <= hotBounds.min}
              aria-label={t('iceSplit.decreaseHotPct')}
              className="flex h-12 min-h-[48px] w-12 min-w-[48px] shrink-0 items-center justify-center rounded-2xl border border-[var(--specular-rim)] bg-[var(--glass-sheet-fill)] text-xl font-semibold transition-colors disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <span aria-hidden="true">−</span>
            </button>

            <div className="flex-1">
              <label htmlFor={hotPctSliderId} className="sr-only">
                {t('iceSplit.hotPctSlider')}
              </label>
              <input
                id={hotPctSliderId}
                type="range"
                min={hotBounds.min}
                max={hotBounds.max}
                step={hotBounds.step}
                value={iceConfig.hot_water_pct}
                onChange={(e) => updateHotPct(Number(e.target.value))}
                className="h-11 w-full accent-[var(--accent)]"
              />
              <div className="tabular-nums flex justify-between text-[11px] text-[var(--ink-secondary)]">
                <span>{t('iceSplit.hotBound', { pct: hotBounds.min })}</span>
                <span>{t('iceSplit.hotBound', { pct: hotBounds.max })}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => updateHotPct(iceConfig.hot_water_pct + hotBounds.step)}
              disabled={iceConfig.hot_water_pct >= hotBounds.max}
              aria-label={t('iceSplit.increaseHotPct')}
              className="flex h-12 min-h-[48px] w-12 min-w-[48px] shrink-0 items-center justify-center rounded-2xl border border-[var(--specular-rim)] bg-[var(--glass-sheet-fill)] text-xl font-semibold transition-colors disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <span aria-hidden="true">+</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {[55, 60, 63, 70].map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() => updateHotPct(pct)}
                className={`min-h-[44px] min-w-[44px] rounded-xl border px-3 text-xs font-medium tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                  iceConfig.hot_water_pct === pct
                    ? 'border-[var(--accent)] bg-[var(--glass-sheet-fill)] text-[var(--ink-primary)]'
                    : 'border-[var(--specular-rim)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {pct}% / {100 - pct}%
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3 rounded-2xl border border-[var(--specular-rim)] p-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <div className="text-xs font-medium text-[var(--ink-primary)]">
                {t('iceSplit.servingGlassIce')}
              </div>
              <div className="text-[11px] text-[var(--ink-secondary)]">
                {t('iceSplit.servingGlassDesc')}
              </div>
            </div>
            <span className="tabular-nums text-base font-semibold">
              {iceConfig.serving_ice_g}g
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => updateServingIce(iceConfig.serving_ice_g - servingBounds.step)}
              disabled={iceConfig.serving_ice_g <= servingBounds.min}
              aria-label={t('iceSplit.decreaseServingIce')}
              className="flex h-12 min-h-[48px] w-12 min-w-[48px] shrink-0 items-center justify-center rounded-2xl border border-[var(--specular-rim)] bg-[var(--accent-soft)] text-xl font-semibold transition-colors disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <span aria-hidden="true">−</span>
            </button>

            <div className="flex-1">
              <label htmlFor={servingIceSliderId} className="sr-only">
                {t('iceSplit.servingIceSlider')}
              </label>
              <input
                id={servingIceSliderId}
                type="range"
                min={servingBounds.min}
                max={servingBounds.max}
                step={servingBounds.step}
                value={iceConfig.serving_ice_g}
                onChange={(e) => updateServingIce(Number(e.target.value))}
                className="h-11 w-full accent-[var(--accent)]"
              />
              <div className="tabular-nums flex justify-between text-[11px] text-[var(--ink-secondary)]">
                <span>0g</span>
                <span>300g</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => updateServingIce(iceConfig.serving_ice_g + servingBounds.step)}
              disabled={iceConfig.serving_ice_g >= servingBounds.max}
              aria-label={t('iceSplit.increaseServingIce')}
              className="flex h-12 min-h-[48px] w-12 min-w-[48px] shrink-0 items-center justify-center rounded-2xl border border-[var(--specular-rim)] bg-[var(--accent-soft)] text-xl font-semibold transition-colors disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <span aria-hidden="true">+</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {[0, 80, 100, 150].map((grams) => (
              <button
                key={grams}
                type="button"
                onClick={() => updateServingIce(grams)}
                className={`min-h-[44px] min-w-[44px] rounded-xl border px-3 text-xs font-medium tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                  iceConfig.serving_ice_g === grams
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--ink-primary)]'
                    : 'border-[var(--specular-rim)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {grams}g
              </button>
            ))}
          </div>
        </div>
      </div>
    </GlassSheet>
  );
}
