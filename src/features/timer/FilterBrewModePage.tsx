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
import type { FilterRecipeConfig } from '../../engine/types';
import { useAudioCues } from '../../hooks/useAudioCues';
import { type TimerCue, useBrewTimer } from '../../hooks/useBrewTimer';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { useWakeLock } from '../../hooks/useWakeLock';
import { useDialedStore } from '../../store/useDialedStore';

export type FilterMethodId = 'hot-v60' | 'japanese-iced-v60';

export interface FilterBrewModePageProps {
  onOpenTroubleshoot: (methodId: FilterMethodId) => void;
}

type BrewBadgeStatus = 'Fast' | 'In Window' | 'Slow';

const RING_RADIUS = 96;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const RESTART_CONFIRM_THRESHOLD_MS = 10000;

function isFilterMethodId(value: string | undefined): value is FilterMethodId {
  return value === 'hot-v60' || value === 'japanese-iced-v60';
}

function evaluateBrewStatus(recordedS: number, minS: number, maxS: number): BrewBadgeStatus {
  if (recordedS < minS) return 'Fast';
  if (recordedS > maxS) return 'Slow';
  return 'In Window';
}

export function FilterBrewModePage({ onOpenTroubleshoot }: FilterBrewModePageProps) {
  const { methodId } = useParams<{ methodId: string }>();
  const navigate = useNavigate();
  const reduced = useReducedMotion();

  const validMethodId = isFilterMethodId(methodId) ? methodId : null;
  const methodState = useDialedStore((s) => (validMethodId ? s.methods[validMethodId] : null));
  const preferences = useDialedStore((s) => s.preferences);
  const recordBrewTime = useDialedStore((s) => s.recordBrewTime);
  const updatePreferences = useDialedStore((s) => s.updatePreferences);

  const [confirmRestart, setConfirmRestart] = useState(false);
  const [finishedSummary, setFinishedSummary] = useState<{
    recordedS: number;
    expectedMinS: number;
    expectedMaxS: number;
    baseMinS: number;
    baseMaxS: number;
  } | null>(null);

  const recipe = methodState?.recipe as FilterRecipeConfig | undefined;
  const plan = useMemo(() => (recipe ? calculateFilterBrew(recipe) : null), [recipe]);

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
          title="Method Not Found"
          headerLeft={
            <button
              type="button"
              onClick={() => navigate('/')}
              aria-label="Close"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-white hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <CloseIcon size={20} />
            </button>
          }
        >
          <GlassCard className="p-4">
            <p className="text-sm text-[var(--ink-secondary)]">
              That filter brew method does not exist in Dialed.
            </p>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="mt-3 min-h-[44px] rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[#080706] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              Back to Brew Home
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
      ? 'Drawdown'
      : `Pour ${activeStep.index + 1} of ${plan.steps.length}`
    : recipe.name;

  const handleStart = () => {
    audio.unlock();
    setConfirmRestart(false);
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
    setFinishedSummary(null);
    timer.restart();
  };

  const handleFinishBrew = () => {
    const finalMs = timer.finish();
    const recordedS = Math.round(finalMs / 1000);
    setConfirmRestart(false);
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
    setFinishedSummary(null);
    timer.restart();
  };

  const icePlacement = recipe.ice_config?.placement;
  const prepBannerText =
    icePlacement === 'ice_first'
      ? `Add ${plan.serverIceG}g ice to server before placing the dripper.`
      : icePlacement === 'ice_last'
        ? 'Rinse filter over sink or bowl. Keep server empty and cool.'
        : null;

  const effectiveRecordedS = finishedSummary?.recordedS ?? Math.round(timer.elapsedMs / 1000);
  const summaryMinS = finishedSummary?.expectedMinS ?? plan.expectedDrawdownMinS;
  const summaryMaxS = finishedSummary?.expectedMaxS ?? plan.expectedDrawdownMaxS;
  const summaryBaseMinS = finishedSummary?.baseMinS ?? plan.baseDrawdownMinS;
  const summaryBaseMaxS = finishedSummary?.baseMaxS ?? plan.baseDrawdownMaxS;
  const brewBadge = evaluateBrewStatus(effectiveRecordedS, summaryMinS, summaryMaxS);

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
            aria-label="Close"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[var(--specular-rim)] text-white transition-colors hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            <CloseIcon size={20} />
          </button>
        }
        headerRight={
          <button
            type="button"
            onClick={() => updatePreferences({ sound_enabled: !preferences.sound_enabled })}
            aria-label={preferences.sound_enabled ? 'Mute sound cues' : 'Enable sound cues'}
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
                    <div className="text-xs text-[var(--ink-secondary)]">Dose</div>
                    <div className="tabular-nums mt-0.5 text-2xl font-semibold text-white">
                      {recipe.dose_g}g
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[var(--ink-secondary)]">Hot Water</div>
                    <div className="tabular-nums mt-0.5 text-2xl font-semibold text-white">
                      {plan.hotWaterG}g
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[var(--ink-secondary)]">Grinder Setting</div>
                    <div className="tabular-nums mt-0.5 text-lg font-semibold text-white">
                      {grinderSetting.shortLabel}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[var(--ink-secondary)]">
                      <span className="tabular-nums">{recipe.grind_microns} µm</span>
                      {grinderSetting.atLimit !== null && (
                        <span className="inline-flex items-center gap-0.5 font-medium text-white">
                          <WarningIcon size={12} />
                          At grinder limit
                        </span>
                      )}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[var(--ink-secondary)]">Water Temp</div>
                    <div className="tabular-nums mt-0.5 text-lg font-semibold text-white">
                      {formatTemp(recipe.water_temp_c, preferences.temp_unit)}
                    </div>
                    <div className="tabular-nums text-xs text-[var(--ink-secondary)]">
                      {plan.steps.length} pours · {formatDuration(plan.expectedDrawdownMinS)}–
                      {formatDuration(plan.expectedDrawdownMaxS)}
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
                      {icePlacement === 'ice_first' ? 'Ice First Prep' : 'Ice Last Prep'}
                    </div>
                    <p className="mt-0.5 text-sm font-medium text-white">{prepBannerText}</p>
                  </div>
                </div>
              )}

              <GlassCard className="p-3.5">
                <div className="flex items-center justify-between text-xs text-[var(--ink-secondary)]">
                  <span>First pour</span>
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
              Start Brew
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
                      ? `Target ${formatDuration(plan.expectedDrawdownMinS)}–${formatDuration(
                          plan.expectedDrawdownMaxS,
                        )}`
                      : `${formatDuration(activeStep.startS)}–${formatDuration(activeStep.endS)}`}
                  </div>
                  <div className="tabular-nums mt-1 text-5xl font-semibold tracking-tight text-white">
                    {formatDuration(Math.floor(timer.elapsedMs / 1000))}
                  </div>
                  <div className="tabular-nums mt-2 text-2xl font-bold text-[var(--accent)]">
                    {isDrawdown ? 'Drawdown' : `+${activeStep.deltaG}g`}
                  </div>
                  <div className="tabular-nums mt-0.5 text-sm font-medium text-white">
                    Total: {isDrawdown ? plan.hotWaterG : activeStep.cumulativeG}g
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
                        {isDrawdown ? 'Drawdown' : activeStep.label}
                      </span>
                      <span
                        className={`tabular-nums text-xs font-medium ${
                          isPrePourWarning ? 'text-[var(--accent)]' : 'text-[var(--ink-secondary)]'
                        }`}
                      >
                        {isDrawdown
                          ? 'Finish when bed drains'
                          : nextStep
                            ? `Next pour in ${secondsUntilBoundary}s`
                            : `Drawdown in ${secondsUntilBoundary}s`}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                      {isDrawdown
                        ? 'Allow coffee bed to drain flat, then tap Finish Brew.'
                        : activeStep.note}
                    </p>
                  </div>
                </div>

                {isPrePourWarning && nextStep && (
                  <div
                    role="status"
                    data-motion-tier="2"
                    className="motion-tier-2 mt-2.5 rounded-xl border border-[var(--accent)] bg-[var(--accent-soft)] px-2.5 py-1.5 text-xs font-semibold text-white"
                  >
                    Prepare {nextStep.label}: +{nextStep.deltaG}g in {secondsUntilBoundary}s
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
                  <span className="text-sm font-medium text-white">Restart brew?</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleConfirmRestart}
                      className="min-h-[44px] rounded-xl bg-[var(--accent)] px-3.5 text-xs font-semibold text-[#080706] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                    >
                      Confirm Restart
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmRestart(false)}
                      className="min-h-[44px] rounded-xl border border-[var(--specular-rim)] px-3.5 text-xs font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                    >
                      Cancel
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
                  {timer.status === 'running' ? 'Pause' : 'Resume'}
                </button>
                <button
                  type="button"
                  onClick={handleRestartClick}
                  className="min-h-[48px] rounded-2xl border border-[var(--specular-rim)] bg-[var(--glass-sheet-fill)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                >
                  Restart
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
                Finish Brew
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
                      <div className="text-xs text-[var(--ink-secondary)]">Recorded Brew Time</div>
                      <div className="tabular-nums mt-1 text-4xl font-semibold text-white">
                        {formatDuration(effectiveRecordedS)}
                      </div>
                    </div>
                    <span
                      className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full border px-3 text-xs font-semibold ${
                        brewBadge === 'In Window'
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-white'
                          : 'border-[var(--specular-rim)] bg-white/10 text-white'
                      }`}
                    >
                      {brewBadge === 'In Window' ? (
                        <CheckIcon size={14} className="text-[var(--accent)]" />
                      ) : (
                        <WarningIcon size={14} className="text-[var(--accent)]" />
                      )}
                      <span>{brewBadge}</span>
                    </span>
                  </div>

                  <div className="mt-4 space-y-1.5 border-t border-[var(--specular-rim)] pt-3">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-[var(--ink-secondary)]">Expected drawdown</span>
                      <span className="tabular-nums font-semibold text-white">
                        {formatDuration(summaryMinS)}–{formatDuration(summaryMaxS)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-[var(--ink-secondary)]">
                      <span>Template baseline</span>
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
                        Flash Chill (+{plan.serverIceG}g ice &amp; 20s swirl)
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                        Add {plan.serverIceG}g server ice and swirl 20s to lock aromatics.
                        {plan.servingIceG > 0
                          ? ` Pour over +${plan.servingIceG}g glass ice to serve.`
                          : ''}
                      </p>
                    </div>
                  </div>
                </GlassCard>
              )}
            </div>

            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onOpenTroubleshoot(validMethodId)}
                  className="min-h-[48px] rounded-2xl border border-[var(--specular-rim)] bg-[var(--glass-sheet-fill)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                >
                  Troubleshoot
                </button>
                <button
                  type="button"
                  onClick={handleBrewAgain}
                  className="min-h-[48px] rounded-2xl border border-[var(--specular-rim)] bg-[var(--glass-sheet-fill)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                >
                  Brew Again
                </button>
              </div>
              <button
                type="button"
                onClick={() => navigate(`/brew/${validMethodId}`)}
                className="min-h-[52px] w-full rounded-2xl bg-[var(--accent)] px-4 text-base font-semibold text-[#080706] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </AppShell>
    </div>
  );
}
