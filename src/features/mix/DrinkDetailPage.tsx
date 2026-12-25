import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  BackIcon,
  CheckIcon,
  CloseIcon,
  DoseIcon,
  EspressoIcon,
  IceIcon,
  RatioIcon,
  ResetIcon,
  WarningIcon,
  WaterDropIcon,
} from '../../components/icons/CoffeeIcons';
import { DrinkGlassVisualizer } from '../../components/icons/DrinkGlassVisualizer';
import { AppShell } from '../../components/layout/AppShell';
import { GlassCard } from '../../components/ui/GlassCard';
import { SegmentedPill } from '../../components/ui/SegmentedPill';
import { getDefaultDrinkRecipe } from '../../engine/defaults';
import { calculateDrinkBuild, DRINK_EDIT_BOUNDS } from '../../engine/drinkCalculator';
import type { CupSizeOz, DrinkId, DrinkMode, DrinkScaleMode } from '../../engine/types';
import { useTranslation } from '../../i18n/useTranslation';
import { useDialedStore } from '../../store/useDialedStore';
import { DrinkAdjusterSheet, type DrinkAdjusterParamKey } from './DrinkAdjusterSheet';

export interface DrinkDetailPageProps {
  onOpenTroubleshoot: (drinkId: DrinkId) => void;
}

const VALID_DRINKS: readonly DrinkId[] = [
  'americano',
  'cafe-latte',
  'cappuccino',
  'flat-white',
  'cortado',
  'iced-shaken-espresso',
];

function isValidDrinkId(value: string | undefined): value is DrinkId {
  return VALID_DRINKS.includes(value as DrinkId);
}

export function DrinkDetailPage({ onOpenTroubleshoot }: DrinkDetailPageProps) {
  const { drinkId } = useParams<{ drinkId: string }>();
  const navigate = useNavigate();
  const { lang, t } = useTranslation();

  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [confirmReset, setConfirmReset] = useState(false);
  const [adjusterParam, setAdjusterParam] = useState<DrinkAdjusterParamKey | null>(null);

  const validDrinkId = isValidDrinkId(drinkId) ? drinkId : null;
  const drinkState = useDialedStore((s) => (validDrinkId ? s.drinks[validDrinkId] : null));
  const updateDrinkRecipe = useDialedStore((s) => s.updateDrinkRecipe);
  const resetDrink = useDialedStore((s) => s.resetDrink);
  const clearDrinkNote = useDialedStore((s) => s.clearDrinkNote);

  const activeMode = drinkState?.recipe.mode;

  useEffect(() => {
    setCheckedIds([]);
    setConfirmReset(false);
    setAdjusterParam(null);
  }, [drinkId, activeMode]);

  if (!validDrinkId || !drinkState) {
    return (
      <AppShell
        title={t('drinkDetail.notFound')}
        headerLeft={
          <button
            type="button"
            onClick={() => navigate('/mix')}
            aria-label={t('drinkDetail.backToMix')}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[var(--ink-primary)] hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            <BackIcon size={20} />
          </button>
        }
      >
        <GlassCard className="p-4">
          <p className="text-sm text-[var(--ink-secondary)]">{t('drinkDetail.notFoundDesc')}</p>
          <button
            type="button"
            onClick={() => navigate('/mix')}
            className="mt-3 min-h-[44px] rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-white [[data-theme='dark']_&]:text-[#0F0D0B] [[data-theme='brew']_&]:text-[#080706]"
          >
            {t('drinkDetail.backToMix')}
          </button>
        </GlassCard>
      </AppShell>
    );
  }

  const { recipe, meta } = drinkState;
  const build = calculateDrinkBuild(recipe, lang);
  const defaultRecipe = getDefaultDrinkRecipe(validDrinkId);
  const isCustomized =
    JSON.stringify(recipe) !== JSON.stringify(defaultRecipe) ||
    meta.dial_in_note.trim().length > 0;

  const effectiveMode: DrinkMode = recipe.available_modes.includes(recipe.mode)
    ? recipe.mode
    : recipe.available_modes[0];

  const isIced = effectiveMode === 'iced';
  const hasSyrup = validDrinkId === 'iced-shaken-espresso';
  const isAutoIce = recipe.ice_g === undefined || recipe.ice_g === null;
  const isAutoSyrup = recipe.syrup_g === undefined || recipe.syrup_g === null;

  const handleResetClick = () => {
    if (!isCustomized) {
      resetDrink(validDrinkId);
      setCheckedIds([]);
      return;
    }
    setConfirmReset(true);
  };

  const handleConfirmReset = () => {
    resetDrink(validDrinkId);
    setCheckedIds([]);
    setConfirmReset(false);
    setAdjusterParam(null);
  };

  const toggleStep = (layerId: string) => {
    setCheckedIds((prev) =>
      prev.includes(layerId) ? prev.filter((id) => id !== layerId) : [...prev, layerId],
    );
  };

  const clampedEspressoG = Math.min(
    DRINK_EDIT_BOUNDS.espresso_g.max,
    Math.max(
      DRINK_EDIT_BOUNDS.espresso_g.min,
      Math.round(recipe.espresso_g ?? build.espressoG),
    ),
  );

  const handleScaleModeChange = (nextScaleMode: DrinkScaleMode) => {
    updateDrinkRecipe(validDrinkId, {
      ...recipe,
      scale_mode: nextScaleMode,
      lock_mode: nextScaleMode === 'fit_cup' ? 'cup' : 'shots',
      espresso_g: clampedEspressoG,
    });
  };

  return (
    <AppShell
      title={recipe.name}
      headerLeft={
        <button
          type="button"
          onClick={() => navigate('/mix')}
          aria-label={t('drinkDetail.backToMix')}
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[var(--ink-primary)] transition-colors hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          <BackIcon size={20} />
        </button>
      }
      headerRight={
        confirmReset ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleConfirmReset}
              className="min-h-[44px] rounded-full bg-[var(--accent)] px-3 text-xs font-semibold text-white [[data-theme='dark']_&]:text-[#0F0D0B] [[data-theme='brew']_&]:text-[#080706] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              {t('common.confirm')}
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="min-h-[44px] rounded-full border border-[var(--specular-rim)] px-3 text-xs font-medium text-[var(--ink-secondary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              {t('common.cancel')}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleResetClick}
            className="flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--specular-rim)] px-3 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            <ResetIcon size={14} />
            <span>{t('common.reset')}</span>
          </button>
        )
      }
    >
      <div className="flex min-h-[calc(100dvh-5.5rem)] flex-col gap-3">
        {meta.dial_in_note.trim().length > 0 && (
          <div className="flex min-h-[44px] items-center justify-between gap-2 rounded-2xl border border-[var(--specular-rim)] bg-[var(--accent-soft)] pl-3 pr-1">
            <p className="min-w-0 truncate text-xs font-medium text-[var(--ink-primary)]">
              {meta.dial_in_note}
            </p>
            <button
              type="button"
              onClick={() => clearDrinkNote(validDrinkId)}
              aria-label={t('cheatsheet.clearNoteAria')}
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <CloseIcon size={14} />
            </button>
          </div>
        )}

        <GlassCard className="p-3.5">
          <div className="flex items-center gap-4">
            <DrinkGlassVisualizer
              layers={build.layers}
              cupFillPct={build.cupFillPct}
              mode={effectiveMode}
              checkedIds={checkedIds}
              className="shrink-0"
            />
            <div className="min-w-0 flex-1 space-y-2.5">
              <div>
                <div className="text-xs text-[var(--ink-secondary)]">
                  {t('drinkDetail.totalDrink')}
                </div>
                <div className="tabular-nums text-2xl font-semibold leading-tight text-[var(--ink-primary)]">
                  {build.totalVolumeMl}ml
                </div>
                <div className="tabular-nums mt-0.5 text-xs text-[var(--ink-secondary)]">
                  {t('drinkDetail.glassSummary', {
                    pct: build.cupFillPct,
                    cap: Math.round(build.cupCapacityMl),
                    ratio: build.effectiveRatio,
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs text-[var(--ink-secondary)]">
                  {t('drinkDetail.espressoBase')}
                </div>
                <div className="tabular-nums text-base font-semibold text-[var(--ink-primary)]">
                  {build.espressoG}g
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {build.isOverflow ? (
                  <div
                    role="status"
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent)] bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--ink-primary)]"
                  >
                    <WarningIcon size={13} className="shrink-0 text-[var(--accent)]" />
                    <span>{build.cupLabel}</span>
                  </div>
                ) : (
                  <span className="inline-block rounded-full border border-[var(--specular-rim)] bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-medium text-[var(--ink-primary)]">
                    {build.cupLabel}
                  </span>
                )}

                <span
                  className={`inline-block rounded-full border px-2.5 py-1 text-xs font-medium ${
                    build.strengthCue === 'balanced'
                      ? 'border-[var(--specular-rim)] bg-[var(--accent-soft)] text-[var(--ink-primary)]'
                      : 'border-[var(--accent)] bg-[var(--accent-soft)] font-semibold text-[var(--ink-primary)]'
                  }`}
                >
                  {build.strengthLabel}
                </span>
              </div>
            </div>
          </div>
        </GlassCard>

        <section aria-label={t('drinkDetail.paramsAria')} className="grid grid-cols-2 gap-2">
          <GlassCard
            interactive
            onClick={() => setAdjusterParam('espresso')}
            className="p-2.5"
          >
            <div className="flex items-center gap-1.5 text-xs text-[var(--ink-secondary)]">
              <EspressoIcon size={15} />
              <span>{t('drinkDetail.espressoG')}</span>
            </div>
            <div className="tabular-nums mt-0.5 text-lg font-semibold leading-tight">
              {build.espressoG}g
            </div>
            <div className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">
              {t('drinkDetail.espressoBase')}
            </div>
          </GlassCard>

          <GlassCard
            interactive
            onClick={() => setAdjusterParam('ratio')}
            className="p-2.5"
          >
            <div className="flex items-center gap-1.5 text-xs text-[var(--ink-secondary)]">
              <RatioIcon size={15} />
              <span>{t('drinkDetail.ratio')}</span>
            </div>
            <div className="tabular-nums mt-0.5 text-lg font-semibold leading-tight">
              1:{build.effectiveRatio}
            </div>
            <div className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">
              {build.scaleMode === 'fit_cup'
                ? t('drinkDetail.fitToCup')
                : t('drinkDetail.ratioLocked')}
            </div>
          </GlassCard>

          {isIced && (
            <GlassCard
              interactive
              onClick={() => setAdjusterParam('ice')}
              className={`p-2.5 ${hasSyrup ? '' : 'col-span-2'}`}
            >
              <div className="flex items-center gap-1.5 text-xs text-[var(--ink-secondary)]">
                <IceIcon size={15} />
                <span>{t('drinkDetail.iceG')}</span>
              </div>
              <div className="tabular-nums mt-0.5 text-lg font-semibold leading-tight">
                {build.iceG}g
              </div>
              {isAutoIce && (
                <div className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">
                  {t('common.auto')}
                </div>
              )}
            </GlassCard>
          )}

          {hasSyrup && (
            <GlassCard
              interactive
              onClick={() => setAdjusterParam('syrup')}
              className="p-2.5"
            >
              <div className="flex items-center gap-1.5 text-xs text-[var(--ink-secondary)]">
                <WaterDropIcon size={15} />
                <span>{t('drinkDetail.syrupG')}</span>
              </div>
              <div className="tabular-nums mt-0.5 text-lg font-semibold leading-tight">
                {build.syrupG}g
              </div>
              {isAutoSyrup && (
                <div className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">
                  {t('common.auto')}
                </div>
              )}
            </GlassCard>
          )}
        </section>

        <section aria-label={t('drinkDetail.optionsAria')} className="space-y-2.5">
          {recipe.available_modes.length > 1 ? (
            <SegmentedPill
              layoutId="drink-mode"
              ariaLabel={t('drinkDetail.modeAria')}
              value={effectiveMode}
              onChange={(mode: DrinkMode) => {
                updateDrinkRecipe(validDrinkId, { ...recipe, mode });
              }}
              options={[
                { value: 'hot', label: t('mixHome.hot') },
                { value: 'iced', label: t('mixHome.iced') },
              ]}
              className="w-full"
            />
          ) : (
            <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--ink-secondary)]">
              <DoseIcon size={13} />
              <span>
                {effectiveMode === 'iced' ? t('drinkDetail.icedOnly') : t('drinkDetail.hotOnly')}
              </span>
            </div>
          )}

          <div className="space-y-2">
            <SegmentedPill
              layoutId="drink-scale-mode"
              ariaLabel={t('drinkDetail.scaleMode')}
              value={build.scaleMode}
              onChange={handleScaleModeChange}
              options={[
                { value: 'ratio_locked', label: t('drinkDetail.ratioLocked') },
                { value: 'fit_cup', label: t('drinkDetail.fitToCup') },
              ]}
              className="w-full"
            />

            {build.scaleMode === 'fit_cup' && (
              <div className="flex flex-wrap gap-2" role="group" aria-label={t('drinkDetail.cupSize')}>
                {build.allowedCupSizes.map((size: CupSizeOz) => {
                  const active = recipe.cup_size_oz === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        updateDrinkRecipe(validDrinkId, {
                          ...recipe,
                          cup_size_oz: size,
                          scale_mode: 'fit_cup',
                          lock_mode: 'cup',
                          espresso_g: clampedEspressoG,
                        })
                      }
                      className={`min-h-[44px] min-w-[44px] flex-1 rounded-xl border px-3 text-xs font-semibold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--ink-primary)]'
                          : 'border-[var(--specular-rim)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      {t('drinkDetail.cupSizeChip', { oz: size })}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        <GlassCard className="p-3.5">
          <div className="mb-2 flex items-center justify-between gap-2 border-b border-[var(--specular-rim)] pb-2">
            <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
              {t('drinkDetail.buildSteps')}
            </h2>
            <button
              type="button"
              onClick={() => setCheckedIds([])}
              className="min-h-[44px] rounded-xl px-2.5 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              {t('drinkDetail.resetSteps')}
            </button>
          </div>

          <ul className="space-y-2">
            {build.layers.map((layer, index) => {
              const checked = checkedIds.includes(layer.id);
              return (
                <li key={layer.id}>
                  <button
                    type="button"
                    aria-pressed={checked}
                    onClick={() => toggleStep(layer.id)}
                    className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                      checked
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] opacity-75'
                        : 'border-[var(--specular-rim)] hover:bg-[var(--accent-soft)]'
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums ${
                        checked
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-white [[data-theme="dark"]_&]:text-[#0F0D0B]'
                          : 'border-[var(--specular-rim)] text-[var(--ink-secondary)]'
                      }`}
                    >
                      {checked ? (
                        <>
                          <CheckIcon size={14} />
                          <span className="sr-only">
                            {t('drinkDetail.stepDone', { step: index + 1 })}
                          </span>
                        </>
                      ) : (
                        index + 1
                      )}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-sm font-semibold text-[var(--ink-primary)] ${
                          checked ? 'line-through' : ''
                        }`}
                      >
                        {layer.label}
                      </div>
                      <p className="text-xs text-[var(--ink-secondary)]">{layer.note}</p>
                    </div>

                    <div className="tabular-nums shrink-0 text-right">
                      <div className="text-xs font-semibold text-[var(--ink-primary)]">
                        {t('drinkDetail.stepAmount', { amount: layer.amountG })}
                      </div>
                      <div className="text-[11px] text-[var(--ink-secondary)]">
                        {t('drinkDetail.stepTotal', { total: layer.cumulativeG })}
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </GlassCard>

        <div className="sticky bottom-0 z-20 mt-auto bg-gradient-to-t from-[var(--canvas-base)] via-[var(--canvas-base)]/95 to-transparent pt-3 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={() => onOpenTroubleshoot(validDrinkId)}
            className="min-h-[44px] w-full rounded-2xl border border-[var(--specular-rim)] bg-[var(--glass-sheet-fill)] px-4 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            {t('nav.troubleshoot')}
          </button>
        </div>
      </div>

      <DrinkAdjusterSheet
        open={adjusterParam !== null}
        param={adjusterParam}
        recipe={recipe}
        onChange={(nextRecipe) => updateDrinkRecipe(validDrinkId, nextRecipe)}
        onClose={() => setAdjusterParam(null)}
      />
    </AppShell>
  );
}
