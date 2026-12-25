import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  CheckIcon,
  CloseIcon,
  SoundOffIcon,
  SoundOnIcon,
  WarningIcon,
} from '../../components/icons/CoffeeIcons';
import { PourVisualizer, type PourTechniqueVisual } from '../../components/icons/PourVisualizer';
import { AppShell } from '../../components/layout/AppShell';
import { GlassCard } from '../../components/ui/GlassCard';
import { calculateFilterBrew, formatDuration } from '../../engine/filterCalculator';
import { formatTemp, micronsToSetting } from '../../engine/grinderEngine';
import {
  analyzeTastedScaNotes,
  getScaDescriptorById,
  getScaFamilyById,
} from '../../engine/scaFlavorWheel';
import type { FilterRecipeConfig } from '../../engine/types';
import { useAudioCues } from '../../hooks/useAudioCues';
import { type TimerCue, useBrewTimer } from '../../hooks/useBrewTimer';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { useWakeLock } from '../../hooks/useWakeLock';
import { useTranslation } from '../../i18n/useTranslation';
import { useDialedStore } from '../../store/useDialedStore';
import { ScaFlavorWheelSheet } from '../bean/ScaFlavorWheelSheet';

export type FilterMethodId = 'hot-v60' | 'japanese-iced-v60';

export interface FilterBrewModePageProps {
  onOpenTroubleshoot: (methodId: FilterMethodId, highlightedSymptomId?: string) => void;
}

type BrewBadgeStatus = 'fast' | 'in_window' | 'slow';

const RING_RADIUS = 96;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const RESTART_CONFIRM_THRESHOLD_MS = 10000;

function isFilterMethodId(value: string | undefined): value is FilterMethodId {
  return value === 'hot-v60' || value === 'japanese-iced-v60';
}

function evaluateBrewStatus(recordedS: number, minS: number, maxS: number): BrewBadgeStatus {
  if (recordedS < minS) return 'fast';
  if (recordedS > maxS) return 'slow';
  return 'in_window';
}

export function FilterBrewModePage({ onOpenTroubleshoot }: FilterBrewModePageProps) {
  const { methodId } = useParams<{ methodId: string }>();
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const { lang, t } = useTranslation();

  const validMethodId = isFilterMethodId(methodId) ? methodId : null;
  const methodState = useDialedStore((s) => (validMethodId ? s.methods[validMethodId] : null));
  const preferences = useDialedStore((s) => s.preferences);
  const recordBrewTime = useDialedStore((s) => s.recordBrewTime);
  const updateMethodTastedNotes = useDialedStore((s) => s.updateMethodTastedNotes);
  const updatePreferences = useDialedStore((s) => s.updatePreferences);

  const [confirmRestart, setConfirmRestart] = useState(false);
  const [tastingWheelOpen, setTastingWheelOpen] = useState(false);
  const [suppressTastingWheel, setSuppressTastingWheel] = useState(false);
  const [finishedSummary, setFinishedSummary] = useState<{
    recordedS: number;
    expectedMinS: number;
    expectedMaxS: number;
    baseMinS: number;
    baseMaxS: number;
  } | null>(null);

  const recipe = methodState?.recipe as FilterRecipeConfig | undefined;
  const plan = useMemo(() => (recipe ? calculateFilterBrew(recipe, lang) : null), [recipe, lang]);

  const cues = useMemo<TimerCue[]>(() => {
    if (!plan) return [];
    const list: TimerCue[] = [];
    for (const step of plan.steps) {
      if (step.index > 0 && step.startS >= 3) {
        list.push({
          id: `warn-${step.index}`,
          atMs: (step.startS - 3) * 1000,
          kind: 'warning',
        });
      }
      list.push({
        id: `start-${step.index}`,
        atMs: step.startS * 1000,
        kind: 'step_start',
      });
    }
    list.push({
      id: 'complete-drawdown',
      atMs: plan.expectedDrawdownMinS * 1000,
      kind: 'complete',
    });
    return list;
  }, [plan]);

  const audio = useAudioCues(preferences.sound_enabled, preferences.haptics_enabled);

  const handleCue = useCallback(
    (cue: TimerCue) => {
      if (cue.kind === 'warning') {
        audio.playWarning();
      } else if (cue.kind === 'step_start') {
        audio.playStepStart();
      } else {
        audio.playComplete();
      }
    },
    [audio],
  );

  const timer = useBrewTimer({ cues, onCue: handleCue });
  const resetTimer = timer.restart;
  const isTimerActive = timer.status === 'running' || timer.status === 'paused';

  useWakeLock(isTimerActive);

  useEffect(() => {
    setConfirmRestart(false);
    setTastingWheelOpen(false);
    setSuppressTastingWheel(false);
    setFinishedSummary(null);
    resetTimer();
  }, [methodId, resetTimer]);

  if (!validMethodId || !recipe || !plan) {
    return (
      <div
        data-theme="brew"
        className="isolate min-h-dvh bg-[var(--canvas-base)] text-[var(--ink-primary)]"
      >
        <AppShell
          brewMode
          title={t('cheatsheet.methodNotFound')}
          headerLeft={
            <button
              type="button"
              onClick={() => navigate('/')}
              aria-label={t('common.close')}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-white hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <CloseIcon size={20} />
            </button>
          }
        >
          <GlassCard className="p-4">
            <p className="text-sm text-[var(--ink-secondary)]">
              {t('brewMode.filterNotFoundDesc')}
            </p>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="mt-3 min-h-[44px] rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[#080706] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              {t('cheatsheet.backToHome')}
            </button>
          </GlassCard>
        </AppShell>
      </div>
    );
  }

  const grinderSetting = micronsToSetting(recipe.grind_microns, preferences.grinder_id);
  const elapsedS = timer.elapsedMs / 1000;
  const finalStep = plan.steps[plan.steps.length - 1];
  const isDrawdown = isTimerActive && elapsedS >= finalStep.endS;

  const activeStep =
    plan.steps.find((step) => elapsedS >= step.startS && elapsedS < step.endS) ?? finalStep;
  const nextStep =
    !isDrawdown && activeStep.index < plan.steps.length - 1
      ? plan.steps[activeStep.index + 1]
      : null;

  const secondsUntilBoundary = nextStep
    ? Math.max(0, Math.ceil(nextStep.startS - elapsedS))
    : Math.max(0, Math.ceil(finalStep.endS - elapsedS));

  const isPrePourWarning =
    timer.status === 'running' &&
    nextStep !== null &&
    nextStep.startS - elapsedS > 0 &&
    nextStep.startS - elapsedS <= 3;

  const stepDuration = Math.max(1, activeStep.endS - activeStep.startS);
  const stepProgress = isDrawdown
    ? Math.min(
        1,
        Math.max(0, (elapsedS - finalStep.endS) / Math.max(1, plan.expectedDrawdownMaxS - finalStep.endS)),
      )
    : Math.min(1, Math.max(0, (elapsedS - activeStep.startS) / stepDuration));

  const ringProgress = Math.min(1, Math.max(0, elapsedS / Math.max(1, plan.expectedDrawdownMaxS)));
  const ringDashOffset = RING_CIRCUMFERENCE * (1 - ringProgress);

  const activeTechnique: PourTechniqueVisual = isDrawdown
    ? finalStep.note.toLowerCase().includes('swirl')
      ? 'swirl'
      : finalStep.technique
    : activeStep.technique;

  const headerTitle = isTimerActive
    ? isDrawdown
      ? t('brewMode.drawdown')
      : t('brewMode.pourOf', { current: activeStep.index + 1, total: plan.steps.length })
    : recipe.name;

  const handleStart = () => {
    audio.unlock();
    setConfirmRestart(false);
    setTastingWheelOpen(false);
    setSuppressTastingWheel(false);
    setFinishedSummary(null);
    timer.start();
  };

  const handleRestartClick = () => {
    if (timer.elapsedMs <= RESTART_CONFIRM_THRESHOLD_MS) {
      setConfirmRestart(false);
      timer.restart();
      return;
    }
    setConfirmRestart(true);
  };

  const handleConfirmRestart = () => {
    setConfirmRestart(false);
    setTastingWheelOpen(false);
    setSuppressTastingWheel(false);
    setFinishedSummary(null);
    timer.restart();
  };

  const handleFinishBrew = () => {
    const finalMs = timer.finish();
    const recordedS = Math.round(finalMs / 1000);
    setConfirmRestart(false);
    setTastingWheelOpen(false);
    setSuppressTastingWheel(false);
    setFinishedSummary({
      recordedS,
      expectedMinS: plan.expectedDrawdownMinS,
      expectedMaxS: plan.expectedDrawdownMaxS,
      baseMinS: plan.baseDrawdownMinS,
      baseMaxS: plan.baseDrawdownMaxS,
    });
    recordBrewTime(validMethodId, recordedS);
  };

  const handleBrewAgain = () => {
    setConfirmRestart(false);
    setTastingWheelOpen(false);
    setSuppressTastingWheel(false);
    setFinishedSummary(null);
    timer.restart();
  };

  const icePlacement = recipe.ice_config?.placement;
  const prepBannerText =
    icePlacement === 'ice_first'
      ? t('brewMode.iceFirstTimerPrep', { grams: plan.serverIceG })
      : icePlacement === 'ice_last'
        ? t('brewMode.iceLastTimerPrep')
        : null;

  const effectiveRecordedS = finishedSummary?.recordedS ?? Math.round(timer.elapsedMs / 1000);
  const summaryMinS = finishedSummary?.expectedMinS ?? plan.expectedDrawdownMinS;
  const summaryMaxS = finishedSummary?.expectedMaxS ?? plan.expectedDrawdownMaxS;
  const summaryBaseMinS = finishedSummary?.baseMinS ?? plan.baseDrawdownMinS;
  const summaryBaseMaxS = finishedSummary?.baseMaxS ?? plan.baseDrawdownMaxS;
  const brewStatus = evaluateBrewStatus(effectiveRecordedS, summaryMinS, summaryMaxS);
  const brewBadgeText =
    brewStatus === 'fast'
      ? t('brewMode.statusFast')
      : brewStatus === 'slow'
        ? t('brewMode.statusSlow')
        : t('brewMode.statusInWindow');

  const tastedNotes = methodState?.meta.last_tasted_notes ?? [];
  const tastingDiagnosis = analyzeTastedScaNotes(
    tastedNotes,
    recipe,
    methodState?.meta.bean,
    lang,
  );

  const handleOpenTroubleshoot = () => {
    setTastingWheelOpen(false);
    setSuppressTastingWheel(true);
    if (tastingDiagnosis) {
      onOpenTroubleshoot(validMethodId, tastingDiagnosis.symptomId);
    } else {
      onOpenTroubleshoot(validMethodId);
    }
  };

  return (
    <div
      data-theme="brew"
      className="isolate min-h-dvh bg-[var(--canvas-base)] text-[var(--ink-primary)]"
    >
      <AppShell
        brewMode
        title={headerTitle}
        headerLeft={
          <button
            type="button"
            onClick={() => navigate(`/brew/${validMethodId}`)}
            aria-label={t('common.close')}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[var(--specular-rim)] text-white transition-colors hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            <CloseIcon size={20} />
          </button>
        }
        headerRight={
          <button
            type="button"
            onClick={() => updatePreferences({ sound_enabled: !preferences.sound_enabled })}
            aria-label={preferences.sound_enabled ? t('brewMode.muteSound') : t('brewMode.enableSound')}
            aria-pressed={preferences.sound_enabled}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[var(--specular-rim)] text-white transition-colors hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            {preferences.sound_enabled ? <SoundOnIcon size={20} /> : <SoundOffIcon size={20} />}
          </button>
        }
      >
        {timer.status === 'idle' && (
          <div className="flex min-h-[calc(100dvh-6rem)] flex-col justify-between gap-4">
            <div className="space-y-3">
              <GlassCard className="p-4">
                <div className="grid grid-cols-2 gap-3.5">
                  <div>
                    <div className="text-xs text-[var(--ink-secondary)]">{t('cheatsheet.dose')}</div>
                    <div className="tabular-nums mt-0.5 text-2xl font-semibold text-white">
                      {recipe.dose_g}g
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[var(--ink-secondary)]">{t('brewMode.hotWater')}</div>
                    <div className="tabular-nums mt-0.5 text-2xl font-semibold text-white">
                      {plan.hotWaterG}g
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[var(--ink-secondary)]">
                      {t('brewMode.grinderSetting')}
                    </div>
                    <div className="tabular-nums mt-0.5 text-lg font-semibold text-white">
                      {grinderSetting.shortLabel}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[var(--ink-secondary)]">
                      <span className="tabular-nums">{recipe.grind_microns} µm</span>
                      {grinderSetting.atLimit !== null && (
                        <span className="inline-flex items-center gap-0.5 font-medium text-white">
                          <WarningIcon size={12} />
                          {t('cheatsheet.atGrinderLimit')}
                        </span>
                      )}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[var(--ink-secondary)]">{t('brewMode.waterTemp')}</div>
                    <div className="tabular-nums mt-0.5 text-lg font-semibold text-white">
                      {formatTemp(recipe.water_temp_c, preferences.temp_unit)}
                    </div>
                    <div className="tabular-nums text-xs text-[var(--ink-secondary)]">
                      {t('brewMode.poursAndWindow', {
                        count: plan.steps.length,
                        min: formatDuration(plan.expectedDrawdownMinS),
                        max: formatDuration(plan.expectedDrawdownMaxS),
                      })}
                    </div>
                  </div>
                </div>
              </GlassCard>

              {prepBannerText && (
                <div
                  role="status"
                  className="flex items-start gap-3 rounded-2xl border border-[var(--accent)] bg-[var(--accent-soft)] p-3.5"
                >
                  <WarningIcon size={18} className="mt-0.5 shrink-0 text-[var(--accent)]" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white">
                      {icePlacement === 'ice_first'
                        ? t('brewMode.iceFirstPrepTitle')
                        : t('brewMode.iceLastPrepTitle')}
                    </div>
                    <p className="mt-0.5 text-sm font-medium text-white">{prepBannerText}</p>
                  </div>
                </div>
              )}

              <GlassCard className="p-3.5">
                <div className="flex items-center justify-between text-xs text-[var(--ink-secondary)]">
                  <span>{t('brewMode.firstPour')}</span>
                  <span className="tabular-nums">
                    +{plan.steps[0].deltaG}g · {formatDuration(plan.steps[0].startS)}–
                    {formatDuration(plan.steps[0].endS)}
                  </span>
                </div>
                <p className="mt-1 text-sm text-white">{plan.steps[0].note}</p>
              </GlassCard>
            </div>

            <motion.button
              type="button"
              onClick={handleStart}
              whileTap={reduced ? undefined : { scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              className="min-h-[56px] w-full rounded-2xl bg-[var(--accent)] px-5 text-base font-semibold text-[#080706] shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              {t('brewMode.start')}
            </motion.button>
          </div>
        )}

        {isTimerActive && (
          <div className="flex min-h-[calc(100dvh-6rem)] flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="relative mx-auto flex h-64 w-64 items-center justify-center">
                {/* Clip refraction sheen inside the bezel so borders and numerals stay crisp. */}
                <div
                  aria-hidden="true"
                  className="glass-card absolute inset-0 rounded-full"
                >
                  {!reduced && (
                    <span className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
                      <span className="liquid-refract absolute -inset-3 block rounded-[inherit]" />
                    </span>
                  )}
                </div>

                {isPrePourWarning && (
                  <motion.div
                    aria-hidden="true"
                    data-motion-tier="2"
                    className="motion-tier-2 pointer-events-none absolute inset-1.5 rounded-full border-2 border-[var(--accent)]"
                    animate={
                      reduced
                        ? { opacity: 0.95 }
                        : { opacity: [0.35, 1, 0.35], scale: [0.985, 1.015, 0.985] }
                    }
                    transition={
                      reduced
                        ? { duration: 0.14 }
                        : { duration: 0.9, repeat: Infinity, ease: 'easeInOut' }
                    }
                  />
                )}

                <svg
                  viewBox="0 0 220 220"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
                >
                  <circle
                    cx="110"
                    cy="110"
                    r={RING_RADIUS}
                    fill="none"
                    stroke="rgba(255, 255, 255, 0.12)"
                    strokeWidth="6"
                  />
                  <circle
                    cx="110"
                    cy="110"
                    r={RING_RADIUS}
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={RING_CIRCUMFERENCE}
                    strokeDashoffset={ringDashOffset}
                    data-motion-tier="3"
                  />
                </svg>

                <div className="relative z-10 flex flex-col items-center px-6 text-center">
                  <div className="tabular-nums text-xs font-medium text-[var(--ink-secondary)]">
                    {isDrawdown
                      ? t('brewMode.drawdownTarget', {
                          min: formatDuration(plan.expectedDrawdownMinS),
                          max: formatDuration(plan.expectedDrawdownMaxS),
                        })
                      : `${formatDuration(activeStep.startS)}–${formatDuration(activeStep.endS)}`}
                  </div>
                  <div className="tabular-nums mt-1 text-5xl font-semibold tracking-tight text-white">
                    {formatDuration(Math.floor(timer.elapsedMs / 1000))}
                  </div>
                  <div className="tabular-nums mt-2 text-2xl font-bold text-[var(--accent)]">
                    {isDrawdown ? t('brewMode.drawdown') : `+${activeStep.deltaG}g`}
                  </div>
                  <div className="tabular-nums mt-0.5 text-sm font-medium text-white">
                    {t('brewMode.totalWater', {
                      water: isDrawdown ? plan.hotWaterG : activeStep.cumulativeG,
                    })}
                  </div>
                </div>
              </div>

              <GlassCard className="p-3.5">
                <div className="flex items-center gap-3">
                  <PourVisualizer
                    technique={activeTechnique}
                    active={timer.status === 'running'}
                    size={48}
                    className="shrink-0 text-[var(--accent)]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-semibold text-white">
                        {isDrawdown ? t('brewMode.drawdown') : activeStep.label}
                      </span>
                      <span
                        className={`tabular-nums text-xs font-medium ${
                          isPrePourWarning ? 'text-[var(--accent)]' : 'text-[var(--ink-secondary)]'
                        }`}
                      >
                        {isDrawdown
                          ? t('brewMode.finishWhenDrains')
                          : nextStep
                            ? t('brewMode.nextPourIn', { seconds: secondsUntilBoundary })
                            : t('brewMode.drawdownIn', { seconds: secondsUntilBoundary })}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                      {isDrawdown ? t('brewMode.drainFlatHint') : activeStep.note}
                    </p>
                  </div>
                </div>

                {isPrePourWarning && nextStep && (
                  <div
                    role="status"
                    data-motion-tier="2"
                    className="motion-tier-2 mt-2.5 rounded-xl border border-[var(--accent)] bg-[var(--accent-soft)] px-2.5 py-1.5 text-xs font-semibold text-white"
                  >
                    {t('brewMode.prepareNextPour', {
                      label: nextStep.label,
                      grams: nextStep.deltaG,
                      seconds: secondsUntilBoundary,
                    })}
                  </div>
                )}

                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    data-motion-tier="3"
                    className="h-full w-full rounded-full bg-[var(--accent)]"
                    style={{
                      transform: `scaleX(${stepProgress})`,
                      transformOrigin: 'left center',
                    }}
                  />
                </div>
              </GlassCard>
            </div>

            <div className="space-y-2.5">
              {confirmRestart && (
                <div
                  role="alert"
                  data-motion-tier="2"
                  className="motion-tier-2 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--accent)] bg-[var(--accent-soft)] px-3.5 py-2.5"
                >
                  <span className="text-sm font-medium text-white">
                    {t('brewMode.restartBrewPrompt')}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleConfirmRestart}
                      className="min-h-[44px] rounded-xl bg-[var(--accent)] px-3.5 text-xs font-semibold text-[#080706] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                    >
                      {t('brewMode.confirmRestart')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmRestart(false)}
                      className="min-h-[44px] rounded-xl border border-[var(--specular-rim)] px-3.5 text-xs font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                    >
                      {t('common.cancel')}
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={timer.status === 'running' ? timer.pause : timer.resume}
                  className="min-h-[48px] rounded-2xl border border-[var(--specular-rim)] bg-[var(--glass-sheet-fill)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                >
                  {timer.status === 'running' ? t('brewMode.pause') : t('brewMode.resume')}
                </button>
                <button
                  type="button"
                  onClick={handleRestartClick}
                  className="min-h-[48px] rounded-2xl border border-[var(--specular-rim)] bg-[var(--glass-sheet-fill)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                >
                  {t('brewMode.restart')}
                </button>
              </div>

              <motion.button
                type="button"
                onClick={handleFinishBrew}
                whileTap={reduced ? undefined : { scale: 0.96 }}
                transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                className={`min-h-[52px] w-full rounded-2xl px-4 text-base font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                  isDrawdown
                    ? 'bg-[var(--accent)] text-[#080706]'
                    : 'border border-[var(--accent)] bg-[var(--accent-soft)] text-white'
                }`}
              >
                {t('brewMode.finish')}
              </motion.button>
            </div>
          </div>
        )}

        {timer.status === 'finished' && (
          <div className="flex min-h-[calc(100dvh-6rem)] flex-col justify-between gap-4">
            <div className="space-y-3">
              <GlassCard className="p-4">
                <div data-motion-tier="2" className="motion-tier-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs text-[var(--ink-secondary)]">
                        {t('brewMode.recordedBrewTime')}
                      </div>
                      <div className="tabular-nums mt-1 text-4xl font-semibold text-white">
                        {formatDuration(effectiveRecordedS)}
                      </div>
                    </div>
                    <span
                      className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full border px-3 text-xs font-semibold ${
                        brewStatus === 'in_window'
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-white'
                          : 'border-[var(--specular-rim)] bg-white/10 text-white'
                      }`}
                    >
                      {brewStatus === 'in_window' ? (
                        <CheckIcon size={14} className="text-[var(--accent)]" />
                      ) : (
                        <WarningIcon size={14} className="text-[var(--accent)]" />
                      )}
                      <span>{brewBadgeText}</span>
                    </span>
                  </div>

                  <div className="mt-4 space-y-1.5 border-t border-[var(--specular-rim)] pt-3">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-[var(--ink-secondary)]">
                        {t('brewMode.expectedDrawdown')}
                      </span>
                      <span className="tabular-nums font-semibold text-white">
                        {formatDuration(summaryMinS)}–{formatDuration(summaryMaxS)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-[var(--ink-secondary)]">
                      <span>{t('brewMode.templateBaseline')}</span>
                      <span className="tabular-nums">
                        {formatDuration(summaryBaseMinS)}–{formatDuration(summaryBaseMaxS)}
                      </span>
                    </div>
                  </div>
                </div>
              </GlassCard>

              {icePlacement === 'ice_last' && (
                <GlassCard className="p-4">
                  <div className="flex items-center gap-3">
                    <PourVisualizer
                      technique="flash_chill"
                      active={false}
                      size={48}
                      className="shrink-0 text-[var(--accent)]"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white">
                        {t('brewMode.flashChillTitle', { grams: plan.serverIceG })}
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                        {t('brewMode.flashChillBody', { grams: plan.serverIceG })}
                        {plan.servingIceG > 0
                          ? ` ${t('brewMode.flashChillGlass', { grams: plan.servingIceG })}`
                          : ''}
                      </p>
                    </div>
                  </div>
                </GlassCard>
              )}

              <GlassCard className="p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold text-white">
                      {t('brewMode.whatDidYouTaste')}
                    </h2>
                    {tastedNotes.length === 0 && (
                      <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                        {t('brewMode.tastingPromptHint')}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSuppressTastingWheel(false);
                      setTastingWheelOpen(true);
                    }}
                    className="min-h-[44px] shrink-0 rounded-xl border border-[var(--accent)] bg-[var(--accent-soft)] px-3 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent)] hover:text-[#080706] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                  >
                    {tastedNotes.length > 0
                      ? t('brewMode.editScaNotes')
                      : t('brewMode.tagScaNotes')}
                  </button>
                </div>

                {tastedNotes.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {tastedNotes.map((id) => {
                      const desc = getScaDescriptorById(id);
                      if (!desc) return null;
                      const family = getScaFamilyById(desc.familyId);
                      const label = lang === 'id' ? desc.labelId : desc.label;
                      return (
                        <button
                          key={id}
                          type="button"
                          aria-label={t('sca.removeNote', { note: label })}
                          onClick={() =>
                            updateMethodTastedNotes(
                              validMethodId,
                              tastedNotes.filter((item) => item !== id),
                            )
                          }
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--specular-rim)] bg-[var(--glass-sheet-fill)] px-3 text-xs font-medium text-white transition-colors hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                        >
                          <span
                            aria-hidden="true"
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: family?.color ?? 'var(--accent)' }}
                          />
                          <span>{label}</span>
                          <CloseIcon size={13} className="text-[var(--ink-secondary)]" />
                        </button>
                      );
                    })}
                  </div>
                )}

                {tastingDiagnosis && (
                  <div
                    role="status"
                    className="mt-3 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[var(--accent)] bg-[var(--accent-soft)] p-3"
                  >
                    <p className="min-w-0 flex-1 text-xs font-medium text-white">
                      {tastingDiagnosis.summary}
                    </p>
                    <button
                      type="button"
                      onClick={handleOpenTroubleshoot}
                      className="min-h-[44px] shrink-0 rounded-xl bg-[var(--accent)] px-3.5 text-xs font-semibold text-[#080706] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                    >
                      {t('brewMode.diagnosisFixCta')}
                    </button>
                  </div>
                )}
              </GlassCard>
            </div>

            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleOpenTroubleshoot}
                  className="min-h-[48px] rounded-2xl border border-[var(--specular-rim)] bg-[var(--glass-sheet-fill)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                >
                  {t('nav.troubleshoot')}
                </button>
                <button
                  type="button"
                  onClick={handleBrewAgain}
                  className="min-h-[48px] rounded-2xl border border-[var(--specular-rim)] bg-[var(--glass-sheet-fill)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                >
                  {t('brewMode.brewAgain')}
                </button>
              </div>
              <button
                type="button"
                onClick={() => navigate(`/brew/${validMethodId}`)}
                className="min-h-[52px] w-full rounded-2xl bg-[var(--accent)] px-4 text-base font-semibold text-[#080706] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                {t('common.done')}
              </button>
            </div>
          </div>
        )}
      </AppShell>

      {!suppressTastingWheel && (
        <ScaFlavorWheelSheet
          open={tastingWheelOpen}
          mode="tasting"
          selectedIds={tastedNotes}
          onSave={(ids) => updateMethodTastedNotes(validMethodId, ids)}
          onClose={() => setTastingWheelOpen(false)}
        />
      )}
    </div>
  );
}
