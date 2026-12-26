import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  BackIcon,
  CheckIcon,
  CloseIcon,
  DoseIcon,
  GrindIcon,
  IceIcon,
  RatioIcon,
  ResetIcon,
  TempIcon,
  WarningIcon,
} from '../../components/icons/CoffeeIcons';
import { PourVisualizer } from '../../components/icons/PourVisualizer';
import { AppShell } from '../../components/layout/AppShell';
import { GlassCard } from '../../components/ui/GlassCard';
import { SegmentedPill } from '../../components/ui/SegmentedPill';
import { getFreshnessStatus } from '../../engine/beanEngine';
import { getDefaultMethodRecipe } from '../../engine/defaults';
import {
  applyEspressoShotSize,
  applyEspressoStyle,
  calculateEspressoShot,
} from '../../engine/espressoCalculator';
import { calculateFilterBrew, formatDuration } from '../../engine/filterCalculator';
import { formatTemp, micronsToSetting } from '../../engine/grinderEngine';
import { getBuiltInPresetById } from '../../engine/presetsEngine';
import { analyzeTastedScaNotes } from '../../engine/scaFlavorWheel';
import type {
  BrewMethodId,
  EspressoRecipeConfig,
  EspressoStyle,
  FilterRecipeConfig,
  IcePlacement,
  PourCount,
  ShotSize,
} from '../../engine/types';
import { useTranslation } from '../../i18n/useTranslation';
import { useDialedStore } from '../../store/useDialedStore';
import { BeanSheet } from '../bean/BeanSheet';
import { ScaFlavorWheelSheet } from '../bean/ScaFlavorWheelSheet';
import { PresetsSheet } from '../presets/PresetsSheet';
import { IceSplitSheet } from './IceSplitSheet';
import { ParameterAdjusterSheet, type AdjusterParamKey } from './ParameterAdjusterSheet';

export interface RecipeCheatsheetPageProps {
  onOpenTroubleshoot: (methodId: BrewMethodId, highlightedSymptomId?: string) => void;
}

const VALID_METHODS: readonly BrewMethodId[] = ['hot-v60', 'japanese-iced-v60', 'espresso'];

function isValidMethodId(value: string | undefined): value is BrewMethodId {
  return VALID_METHODS.includes(value as BrewMethodId);
}

function formatEspressoStyleLabel(style: EspressoStyle): string {
  return style.charAt(0).toUpperCase() + style.slice(1);
}

export function RecipeCheatsheetPage({ onOpenTroubleshoot }: RecipeCheatsheetPageProps) {
  const { methodId } = useParams<{ methodId: string }>();
  const navigate = useNavigate();
  const { lang, t } = useTranslation();

  const [adjusterParam, setAdjusterParam] = useState<AdjusterParamKey | null>(null);
  const [iceSplitOpen, setIceSplitOpen] = useState(false);
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [beanOpen, setBeanOpen] = useState(false);
  const [bagWheelOpen, setBagWheelOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const validMethodId = isValidMethodId(methodId) ? methodId : null;
  const methodState = useDialedStore((s) => (validMethodId ? s.methods[validMethodId] : null));
  const preferences = useDialedStore((s) => s.preferences);
  const customPresets = useDialedStore((s) => s.custom_presets);
  const updateMethodRecipe = useDialedStore((s) => s.updateMethodRecipe);
  const updateMethodBean = useDialedStore((s) => s.updateMethodBean);
  const resetMethod = useDialedStore((s) => s.resetMethod);
  const clearMethodNote = useDialedStore((s) => s.clearMethodNote);

  useEffect(() => {
    setConfirmReset(false);
    setAdjusterParam(null);
    setIceSplitOpen(false);
    setPresetsOpen(false);
    setBeanOpen(false);
    setBagWheelOpen(false);
  }, [methodId]);

  if (!validMethodId || !methodState) {
    return (
      <AppShell
        title={t('cheatsheet.methodNotFound')}
        headerLeft={
          <button
            type="button"
            onClick={() => navigate('/')}
            aria-label={t('cheatsheet.backToHome')}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[var(--ink-primary)] hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            <BackIcon size={20} />
          </button>
        }
      >
        <GlassCard className="p-4">
          <p className="text-sm text-[var(--ink-secondary)]">
            {t('cheatsheet.methodNotFoundDesc')}
          </p>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="mt-3 min-h-[44px] rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-white [[data-theme='dark']_&]:text-[#0F0D0B] [[data-theme='brew']_&]:text-[#080706]"
          >
            {t('cheatsheet.backToHome')}
          </button>
        </GlassCard>
      </AppShell>
    );
  }

  const { recipe, meta } = methodState;
  const defaultRecipe = getDefaultMethodRecipe(validMethodId);
  const isCustomized =
    JSON.stringify(recipe) !== JSON.stringify(defaultRecipe) ||
    meta.dial_in_note.trim().length > 0;

  const grinderSetting = micronsToSetting(recipe.grind_microns, preferences.grinder_id);

  const handleResetClick = () => {
    if (!isCustomized) {
      resetMethod(validMethodId);
      return;
    }
    setConfirmReset(true);
  };

  const handleConfirmReset = () => {
    resetMethod(validMethodId);
    setConfirmReset(false);
  };

  const isEspresso = recipe.category === 'espresso';
  const filterRecipe = !isEspresso ? (recipe as FilterRecipeConfig) : null;
  const espressoRecipe = isEspresso ? (recipe as EspressoRecipeConfig) : null;

  const filterPlan = filterRecipe ? calculateFilterBrew(filterRecipe, lang) : null;
  const espressoCalc = espressoRecipe ? calculateEspressoShot(espressoRecipe) : null;

  const activePresetName =
    getBuiltInPresetById(recipe.preset_id)?.name ??
    customPresets.find((preset) => preset.id === recipe.preset_id)?.name ??
    null;

  const presetPillLabel = activePresetName ?? t('cheatsheet.presetPillEmpty');

  const beanFreshness = meta.bean?.roast_date
    ? getFreshnessStatus(meta.bean.roast_date, recipe.category, meta.bean.roast_level, lang)
    : null;
  const beanNameTrimmed = meta.bean?.name.trim() ?? '';
  const dayToken =
    beanFreshness && beanFreshness.stage !== 'future'
      ? `${lang === 'id' ? 'H' : 'D'}${beanFreshness.days}`
      : beanFreshness?.label ?? null;

  const beanPillLabel = meta.bean
    ? beanNameTrimmed && dayToken
      ? `${beanNameTrimmed} · ${dayToken}`
      : beanNameTrimmed || (beanFreshness ? beanFreshness.shortLabel : t('bean.title'))
    : t('cheatsheet.beanPillEmpty');

  const defaultBloomEnd = filterRecipe?.custom_pour_schedule?.[0]?.end_s ?? 45;
  const hasCustomBloom =
    filterRecipe?.bloom_duration_s !== undefined &&
    filterRecipe.bloom_duration_s !== defaultBloomEnd;

  const handleOpenTroubleshoot = () => {
    const diagnosis = analyzeTastedScaNotes(
      meta.last_tasted_notes ?? [],
      recipe,
      meta.bean,
      lang,
    );
    if (diagnosis) {
      onOpenTroubleshoot(validMethodId, diagnosis.symptomId);
    } else {
      onOpenTroubleshoot(validMethodId);
    }
  };

  return (
    <AppShell
      title={recipe.name}
      headerLeft={
        <button
          type="button"
          onClick={() => navigate('/')}
          aria-label={t('cheatsheet.backToHome')}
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
      <div className="flex min-h-[calc(100dvh-5.5rem)] flex-col gap-2">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setBeanOpen(false);
              setBagWheelOpen(false);
              setPresetsOpen(true);
            }}
            className="flex min-h-[44px] min-w-0 items-center justify-between gap-1.5 rounded-full border border-[var(--specular-rim)] bg-[var(--accent-soft)] px-3 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--glass-card-fill)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            <span className="truncate">{presetPillLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setPresetsOpen(false);
              setBagWheelOpen(false);
              setBeanOpen(true);
            }}
            className="flex min-h-[44px] min-w-0 items-center justify-between gap-1.5 rounded-full border border-[var(--specular-rim)] bg-[var(--accent-soft)] px-3 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--glass-card-fill)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            <span className="truncate tabular-nums">{beanPillLabel}</span>
          </button>
        </div>

        {meta.dial_in_note.trim().length > 0 && (
          <div className="flex min-h-[44px] items-center justify-between gap-2 rounded-2xl border border-[var(--specular-rim)] bg-[var(--accent-soft)] pl-3 pr-1">
            <p className="min-w-0 truncate text-xs font-medium text-[var(--ink-primary)]">
              {meta.dial_in_note}
            </p>
            <button
              type="button"
              onClick={() => clearMethodNote(validMethodId)}
              aria-label={t('cheatsheet.clearNoteAria')}
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <CloseIcon size={14} />
            </button>
          </div>
        )}

        <section aria-label={t('cheatsheet.recipeParamsAria')} className="grid grid-cols-2 gap-2">
          <GlassCard
            interactive
            onClick={() => setAdjusterParam('dose_g')}
            className="p-2.5"
          >
            <div className="flex items-center gap-1.5 text-xs text-[var(--ink-secondary)]">
              <DoseIcon size={15} />
              <span>{t('cheatsheet.dose')}</span>
            </div>
            <div className="tabular-nums mt-0.5 text-lg font-semibold leading-tight">
              {recipe.dose_g}g
            </div>
            <div className="tabular-nums mt-0.5 text-[11px] text-[var(--ink-secondary)]">
              {filterPlan
                ? t('cheatsheet.totalSuffix', {
                    grams: filterPlan.hotWaterG + filterPlan.serverIceG,
                  })
                : t('cheatsheet.yieldSuffix', { grams: espressoCalc?.targetYieldG ?? 0 })}
            </div>
          </GlassCard>

          <GlassCard
            interactive
            onClick={() => setAdjusterParam('ratio')}
            className="p-2.5"
          >
            <div className="flex items-center gap-1.5 text-xs text-[var(--ink-secondary)]">
              <RatioIcon size={15} />
              <span>{t('cheatsheet.ratio')}</span>
            </div>
            <div className="tabular-nums mt-0.5 text-lg font-semibold leading-tight">
              1:{isEspresso ? recipe.ratio.toFixed(1) : recipe.ratio}
            </div>
            <div className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">
              {filterPlan
                ? t('cheatsheet.poursCount', { count: filterPlan.steps.length })
                : espressoRecipe!.style === 'custom'
                  ? t('brewHome.shotCustom')
                  : formatEspressoStyleLabel(espressoRecipe!.style)}
            </div>
          </GlassCard>

          <GlassCard
            interactive
            onClick={() => setAdjusterParam('water_temp_c')}
            className="p-2.5"
          >
            <div className="flex items-center gap-1.5 text-xs text-[var(--ink-secondary)]">
              <TempIcon size={15} />
              <span>{t('cheatsheet.temp')}</span>
            </div>
            <div className="tabular-nums mt-0.5 text-lg font-semibold leading-tight">
              {formatTemp(recipe.water_temp_c, preferences.temp_unit)}
            </div>
            <div className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">
              {t('cheatsheet.brewWater')}
            </div>
          </GlassCard>

          <GlassCard
            interactive
            onClick={() => setAdjusterParam('grind_microns')}
            className="p-2.5"
          >
            <div className="flex items-center gap-1.5 text-xs text-[var(--ink-secondary)]">
              <GrindIcon size={15} />
              <span>{t('cheatsheet.grind')}</span>
            </div>
            <div className="tabular-nums mt-0.5 truncate text-lg font-semibold leading-tight">
              {grinderSetting.shortLabel}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[var(--ink-secondary)]">
              <span className="tabular-nums">{recipe.grind_microns} µm</span>
              {grinderSetting.atLimit !== null && (
                <span className="inline-flex items-center gap-0.5 font-medium text-[var(--ink-primary)]">
                  <WarningIcon size={11} />
                  {t('cheatsheet.atGrinderLimit')}
                </span>
              )}
            </div>
          </GlassCard>
        </section>

        {filterRecipe && filterPlan && (
          <>
            <section aria-label={t('cheatsheet.pourOptionsAria')} className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <SegmentedPill
                  layoutId="filter-pour-count"
                  ariaLabel={t('cheatsheet.pourCountAria')}
                  value={
                    filterRecipe.custom_pour_schedule?.length
                      ? ('' as '3' | '4' | '5')
                      : (String(filterRecipe.pour_count) as '3' | '4' | '5')
                  }
                  onChange={(val) =>
                    updateMethodRecipe(validMethodId, {
                      ...filterRecipe,
                      pour_count: Number(val) as PourCount,
                      preset_id: null,
                      custom_pour_schedule: undefined,
                      base_drawdown_min_s: undefined,
                      base_drawdown_max_s: undefined,
                    })
                  }
                  options={[
                    { value: '3', label: '3p' },
                    { value: '4', label: '4p' },
                    { value: '5', label: '5p' },
                  ]}
                  className="min-w-0 flex-1"
                />
                <button
                  type="button"
                  aria-pressed={filterRecipe.pretty_numbers}
                  onClick={() =>
                    updateMethodRecipe(validMethodId, {
                      ...filterRecipe,
                      pretty_numbers: !filterRecipe.pretty_numbers,
                    })
                  }
                  className={`flex min-h-[44px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                    filterRecipe.pretty_numbers
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--ink-primary)]'
                      : 'border-[var(--specular-rim)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {filterRecipe.pretty_numbers && <CheckIcon size={13} />}
                  <span>{t('cheatsheet.prettyShort')}</span>
                </button>

                {hasCustomBloom && filterRecipe.bloom_duration_s !== undefined && (
                  <button
                    type="button"
                    onClick={() =>
                      updateMethodRecipe(validMethodId, {
                        ...filterRecipe,
                        bloom_duration_s: undefined,
                      })
                    }
                    aria-label={t('cheatsheet.resetBloomAria')}
                    className="flex min-h-[44px] items-center gap-1 rounded-full border border-[var(--accent)] bg-[var(--accent-soft)] px-3 text-xs font-medium tabular-nums text-[var(--ink-primary)] transition-colors hover:bg-[var(--glass-card-fill)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                  >
                    <span>
                      {t('cheatsheet.bloomChip', { seconds: filterRecipe.bloom_duration_s })}
                    </span>
                    <CloseIcon size={12} />
                  </button>
                )}
              </div>

              {filterRecipe.ice_config && (
                <div className="flex flex-wrap items-center gap-2">
                  <SegmentedPill
                    layoutId="ice-placement"
                    ariaLabel={t('iceSplit.icePlacementAria')}
                    value={filterRecipe.ice_config.placement}
                    onChange={(placement: IcePlacement) =>
                      updateMethodRecipe(validMethodId, {
                        ...filterRecipe,
                        ice_config: {
                          ...filterRecipe.ice_config!,
                          placement,
                        },
                      })
                    }
                    options={[
                      { value: 'ice_first', label: t('iceSplit.iceFirst') },
                      { value: 'ice_last', label: t('iceSplit.iceLast') },
                    ]}
                    className="flex-1 [&>button]:!px-2.5 [&>button]:!text-xs"
                  />

                  <button
                    type="button"
                    onClick={() => setIceSplitOpen(true)}
                    className="flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--specular-rim)] bg-[var(--accent-soft)] px-3 text-xs font-medium tabular-nums text-[var(--ink-primary)] transition-colors hover:bg-[var(--glass-card-fill)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                  >
                    <IceIcon size={15} />
                    <span>
                      {t('iceSplit.title')} · {filterRecipe.ice_config.hot_water_pct}/
                      {filterRecipe.ice_config.server_ice_pct}%
                    </span>
                  </button>
                </div>
              )}
            </section>

            <GlassCard className="p-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-[var(--specular-rim)] pb-1.5">
                <div className="tabular-nums text-xs font-semibold text-[var(--ink-primary)]">
                  {filterRecipe.ice_config ? (
                    <>
                      <span>{t('cheatsheet.hotWaterGrams', { grams: filterPlan.hotWaterG })}</span>
                      <span className="mx-1.5 text-[var(--ink-secondary)]">·</span>
                      <span>{t('cheatsheet.serverIceGrams', { grams: filterPlan.serverIceG })}</span>
                      {filterPlan.servingIceG > 0 && (
                        <>
                          <span className="mx-1.5 text-[var(--ink-secondary)]">·</span>
                          <span>{t('cheatsheet.glassIceGrams', { grams: filterPlan.servingIceG })}</span>
                        </>
                      )}
                    </>
                  ) : (
                    <span>{filterPlan.hotWaterG}g</span>
                  )}
                </div>
                <div className="tabular-nums text-xs text-[var(--ink-secondary)]">
                  {t('cheatsheet.drawdownRange', {
                    min: formatDuration(filterPlan.expectedDrawdownMinS),
                    max: formatDuration(filterPlan.expectedDrawdownMaxS),
                  })}
                </div>
              </div>

              {filterRecipe.ice_config && (
                <p className="mt-1.5 text-[11px] text-[var(--ink-secondary)]">
                  {filterRecipe.ice_config.placement === 'ice_first'
                    ? t('cheatsheet.iceFirstHint', { grams: filterPlan.serverIceG })
                    : t('cheatsheet.iceLastHint', { grams: filterPlan.serverIceG })}
                </p>
              )}

              <ul className="mt-1.5 divide-y divide-[var(--specular-rim)]">
                {filterPlan.steps.map((step) => (
                  <li key={step.index} className="flex items-center gap-2.5 py-1.5 first:pt-1 last:pb-1">
                    <PourVisualizer
                      technique={step.technique}
                      active={false}
                      size={28}
                      className="shrink-0 text-[var(--ink-secondary)]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--ink-primary)]">
                          {step.label}
                        </span>
                        <span className="tabular-nums text-[11px] text-[var(--ink-secondary)]">
                          {formatDuration(step.startS)}–{formatDuration(step.endS)}
                        </span>
                      </div>
                      <p className="truncate text-[11px] text-[var(--ink-secondary)]">{step.note}</p>
                    </div>
                    <div className="tabular-nums shrink-0 text-right">
                      <div className="text-xs font-semibold text-[var(--ink-primary)]">
                        +{step.deltaG}g
                      </div>
                      <div className="text-[11px] text-[var(--ink-secondary)]">
                        {step.cumulativeG}g
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              {filterPlan.drawdownHint && (
                <p className="mt-1.5 rounded-xl bg-[var(--accent-soft)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--ink-primary)]">
                  {filterPlan.drawdownHint}
                </p>
              )}
            </GlassCard>
          </>
        )}

        {espressoRecipe && espressoCalc && (
          <>
            <section aria-label={t('cheatsheet.espressoOptionsAria')} className="space-y-2">
              <SegmentedPill
                layoutId="espresso-shot-size"
                ariaLabel={t('cheatsheet.shotSizeAria')}
                value={
                  (espressoRecipe.dose_g === 9
                    ? 'single'
                    : espressoRecipe.dose_g === 18
                      ? 'double'
                      : espressoRecipe.dose_g === 36
                        ? 'quad'
                        : '') as ShotSize
                }
                onChange={(shotSize: ShotSize) =>
                  updateMethodRecipe(
                    'espresso',
                    applyEspressoShotSize(espressoRecipe, shotSize),
                  )
                }
                options={[
                  { value: 'single', label: t('brewHome.shotSingle') },
                  { value: 'double', label: t('brewHome.shotDouble') },
                  { value: 'quad', label: t('brewHome.shotQuad') },
                ]}
                className="w-full"
              />

              <div className="flex flex-wrap items-center gap-2">
                <SegmentedPill
                  layoutId="espresso-style"
                  ariaLabel={t('cheatsheet.espressoStyleAria')}
                  value={
                    espressoRecipe.style === 'custom'
                      ? ('' as Exclude<EspressoStyle, 'custom'>)
                      : espressoRecipe.style
                  }
                  onChange={(style: Exclude<EspressoStyle, 'custom'>) =>
                    updateMethodRecipe('espresso', {
                      ...applyEspressoStyle(espressoRecipe, style),
                      preset_id: null,
                    })
                  }
                  options={[
                    { value: 'ristretto', label: 'Ristretto' },
                    { value: 'normale', label: 'Normale' },
                    { value: 'lungo', label: 'Lungo' },
                    { value: 'turbo', label: 'Turbo' },
                  ]}
                  className="min-w-0 flex-1 [&>button]:!px-1.5 [&>button]:!text-xs"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setAdjusterParam('pre_infusion_s')}
                  className="flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--specular-rim)] bg-[var(--accent-soft)] px-3.5 text-xs font-medium tabular-nums text-[var(--ink-primary)] transition-colors hover:bg-[var(--glass-card-fill)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                >
                  <span>
                    {t('cheatsheet.preInfShort', {
                      value:
                        espressoRecipe.pre_infusion_s === 0
                          ? t('cheatsheet.off')
                          : `${espressoRecipe.pre_infusion_s}${lang === 'id' ? 'd' : 's'}`,
                    })}
                  </span>
                </button>
                {espressoRecipe.style === 'custom' && (
                  <span className="text-xs font-medium text-[var(--ink-secondary)]">
                    {t('cheatsheet.customRatio')}
                  </span>
                )}
              </div>
            </section>

            <GlassCard className="p-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-xs text-[var(--ink-secondary)]">
                    {t('cheatsheet.targetYield')}
                  </div>
                  <div className="tabular-nums mt-0.5 text-2xl font-semibold">
                    {espressoCalc.targetYieldG}g
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[var(--ink-secondary)]">
                    {t('cheatsheet.targetWindow')}
                  </div>
                  <div className="tabular-nums mt-0.5 text-2xl font-semibold">
                    {espressoCalc.targetWindowMinS}–{espressoCalc.targetWindowMaxS}
                    {lang === 'id' ? 'd' : 's'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[var(--ink-secondary)]">
                    {t('cheatsheet.avgFlow')}
                  </div>
                  <div className="tabular-nums mt-0.5 text-sm font-semibold">
                    {t('cheatsheet.flowGps', { flow: espressoCalc.avgFlowGps })}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[var(--ink-secondary)]">
                    {t('cheatsheet.preInfusion')}
                  </div>
                  <div className="tabular-nums mt-0.5 text-sm font-semibold">
                    {espressoCalc.preInfusionS === 0
                      ? t('cheatsheet.offWithZero')
                      : `${espressoCalc.preInfusionS}${lang === 'id' ? 'd' : 's'}`}
                  </div>
                </div>
              </div>
              {espressoRecipe.style === 'turbo' && (
                <p className="mt-3 rounded-xl bg-[var(--accent-soft)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)]">
                  {t('cheatsheet.turboHint')}
                </p>
              )}
            </GlassCard>
          </>
        )}

        <div className="sticky bottom-0 z-20 mt-auto grid grid-cols-[1fr_1.35fr] gap-2.5 bg-gradient-to-t from-[var(--canvas-base)] via-[var(--canvas-base)]/95 to-transparent pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={handleOpenTroubleshoot}
            className="min-h-[44px] rounded-2xl border border-[var(--specular-rim)] bg-[var(--glass-sheet-fill)] px-4 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            {t('nav.troubleshoot')}
          </button>
          <button
            type="button"
            onClick={() => navigate(`/brew/${validMethodId}/timer`)}
            className="min-h-[44px] rounded-2xl bg-[var(--accent)] px-4 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 [[data-theme='dark']_&]:text-[#0F0D0B] [[data-theme='brew']_&]:text-[#080706] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            {t('cheatsheet.startBrew')}
          </button>
        </div>
      </div>

      <ParameterAdjusterSheet
        open={adjusterParam !== null}
        param={adjusterParam}
        recipe={recipe}
        grinderId={preferences.grinder_id}
        tempUnit={preferences.temp_unit}
        onChange={(nextRecipe) => updateMethodRecipe(validMethodId, nextRecipe)}
        onClose={() => setAdjusterParam(null)}
      />

      {filterRecipe && filterRecipe.ice_config && (
        <IceSplitSheet
          open={iceSplitOpen}
          recipe={filterRecipe}
          onChange={(nextRecipe) => updateMethodRecipe(validMethodId, nextRecipe)}
          onClose={() => setIceSplitOpen(false)}
        />
      )}

      <PresetsSheet
        open={presetsOpen}
        methodId={validMethodId}
        currentPresetId={recipe.preset_id}
        onClose={() => setPresetsOpen(false)}
      />

      {!bagWheelOpen && (
        <BeanSheet
          open={beanOpen}
          methodId={validMethodId}
          onClose={() => setBeanOpen(false)}
          onOpenBagWheel={() => {
            setBeanOpen(false);
            setBagWheelOpen(true);
          }}
        />
      )}

      {!beanOpen && (
        <ScaFlavorWheelSheet
          open={bagWheelOpen}
          mode="bag"
          selectedIds={meta.bean?.bag_notes ?? []}
          onSave={(ids) => {
            const currentBean = meta.bean ?? {
              name: '',
              roast_date: null,
              roast_level: null,
              bag_notes: [],
            };
            const nextBean = { ...currentBean, bag_notes: ids };
            const isEmpty =
              nextBean.name.trim().length === 0 &&
              nextBean.roast_date === null &&
              nextBean.roast_level === null &&
              nextBean.bag_notes.length === 0;
            updateMethodBean(validMethodId, isEmpty ? undefined : nextBean);
          }}
          onClose={() => {
            setBagWheelOpen(false);
            setBeanOpen(true);
          }}
        />
      )}
    </AppShell>
  );
}
