import { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  CheckIcon,
  CloseIcon,
  SoundOffIcon,
  SoundOnIcon,
  WarningIcon,
} from '../../components/icons/CoffeeIcons';
import { AppShell } from '../../components/layout/AppShell';
import { GlassCard } from '../../components/ui/GlassCard';
import { calculateEspressoShot } from '../../engine/espressoCalculator';
import { micronsToSetting } from '../../engine/grinderEngine';
import { useAudioCues } from '../../hooks/useAudioCues';
import { type TimerCue, useBrewTimer } from '../../hooks/useBrewTimer';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { useWakeLock } from '../../hooks/useWakeLock';
import { useDialedStore } from '../../store/useDialedStore';

export interface EspressoBrewModePageProps {
  onOpenTroubleshoot: (methodId: 'espresso') => void;
}

type ShotBadgeStatus = 'Fast' | 'In Window' | 'Slow';

const RESTART_CONFIRM_THRESHOLD_MS = 10000;

function formatStopwatch(ms: number): string {
  const safeSeconds = Math.max(0, ms) / 1000;
  const formatted = safeSeconds.toFixed(1).padStart(4, '0');
  return `${formatted}s`;
}

function evaluateShotStatus(recordedS: number, minS: number, maxS: number): ShotBadgeStatus {
  if (recordedS < minS) return 'Fast';
  if (recordedS > maxS) return 'Slow';
  return 'In Window';
}

export function EspressoBrewModePage({ onOpenTroubleshoot }: EspressoBrewModePageProps) {
  const navigate = useNavigate();
  const reduced = useReducedMotion();

  const espressoState = useDialedStore((s) => s.methods.espresso);
  const preferences = useDialedStore((s) => s.preferences);
  const recordBrewTime = useDialedStore((s) => s.recordBrewTime);
  const updatePreferences = useDialedStore((s) => s.updatePreferences);

  const [confirmRestart, setConfirmRestart] = useState(false);
  const [finishedSummary, setFinishedSummary] = useState<{
    recordedS: number;
    windowMinS: number;
    windowMaxS: number;
  } | null>(null);

  const { recipe } = espressoState;
  const shotCalc = useMemo(() => calculateEspressoShot(recipe), [recipe]);
  const grinderSetting = micronsToSetting(recipe.grind_microns, preferences.grinder_id);

  const cues = useMemo<TimerCue[]>(() => {
    const list: TimerCue[] = [];
    if (shotCalc.preInfusionS > 0) {
      list.push({
        id: 'pull-start',
        atMs: shotCalc.preInfusionS * 1000,
        kind: 'step_start',
      });
    }
    list.push({
      id: 'window-start',
      atMs: shotCalc.targetWindowMinS * 1000,
      kind: 'warning',
    });
    list.push({
      id: 'window-end',
      atMs: shotCalc.targetWindowMaxS * 1000,
      kind: 'complete',
    });
    return list;
  }, [shotCalc.preInfusionS, shotCalc.targetWindowMinS, shotCalc.targetWindowMaxS]);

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
  const isTimerActive = timer.status === 'running' || timer.status === 'paused';

  useWakeLock(isTimerActive);

  const elapsedS = timer.elapsedMs / 1000;
  const inPreInfusion = shotCalc.preInfusionS > 0 && elapsedS < shotCalc.preInfusionS;
  const phaseLabel = inPreInfusion ? 'Pre-Infusion' : 'Pulling Shot';

  const scaleMaxS = Math.max(shotCalc.targetWindowMaxS + 10, 40);
  const underPct = (shotCalc.targetWindowMinS / scaleMaxS) * 100;
  const sweetPct = ((shotCalc.targetWindowMaxS - shotCalc.targetWindowMinS) / scaleMaxS) * 100;
  const overPct = Math.max(0, 100 - underPct - sweetPct);
  const zoneProgress = Math.min(1, Math.max(0, elapsedS / scaleMaxS));

  const currentZone: 'Under' | 'Sweet Spot' | 'Over' =
    elapsedS < shotCalc.targetWindowMinS
      ? 'Under'
      : elapsedS <= shotCalc.targetWindowMaxS
        ? 'Sweet Spot'
        : 'Over';

  const handleStartShot = () => {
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

  const handleStopShot = () => {
    const finalMs = timer.finish();
    const recordedS = Math.round((finalMs / 1000) * 10) / 10;
    setConfirmRestart(false);
    setFinishedSummary({
      recordedS,
      windowMinS: shotCalc.targetWindowMinS,
      windowMaxS: shotCalc.targetWindowMaxS,
    });
    recordBrewTime('espresso', recordedS);
  };

  const handlePullAgain = () => {
    setConfirmRestart(false);
    setFinishedSummary(null);
    timer.restart();
  };

  const effectiveRecordedS =
    finishedSummary?.recordedS ?? Math.round((timer.elapsedMs / 1000) * 10) / 10;
  const summaryWindowMinS = finishedSummary?.windowMinS ?? shotCalc.targetWindowMinS;
  const summaryWindowMaxS = finishedSummary?.windowMaxS ?? shotCalc.targetWindowMaxS;
  const shotBadge = evaluateShotStatus(
    effectiveRecordedS,
    summaryWindowMinS,
    summaryWindowMaxS,
  );

  return (
    <div
      data-theme="brew"
      className="isolate min-h-dvh bg-[var(--canvas-base)] text-[var(--ink-primary)]"
    >
      <AppShell
        brewMode
        title="Espresso"
        headerLeft={
          <button
            type="button"
            onClick={() => navigate('/brew/espresso')}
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
            <GlassCard className="p-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-xs text-[var(--ink-secondary)]">Target Yield</div>
                  <div className="tabular-nums mt-0.5 text-3xl font-semibold text-white">
                    {shotCalc.targetYieldG}g
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[var(--ink-secondary)]">Target Window</div>
                  <div className="tabular-nums mt-0.5 text-3xl font-semibold text-[var(--accent)]">
                    {shotCalc.targetWindowMinS}–{shotCalc.targetWindowMaxS}s
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[var(--ink-secondary)]">Dose</div>
                  <div className="tabular-nums mt-0.5 text-xl font-semibold text-white">
                    {recipe.dose_g}g
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[var(--ink-secondary)]">Grinder Setting</div>
                  <div className="tabular-nums mt-0.5 text-xl font-semibold text-white">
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
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-[var(--specular-rim)] pt-3 text-xs text-[var(--ink-secondary)]">
                <span>Pre-Infusion</span>
                <span className="tabular-nums font-medium text-white">
                  {shotCalc.preInfusionS === 0 ? 'Off (0s)' : `${shotCalc.preInfusionS}s`}
                </span>
              </div>
            </GlassCard>

            <motion.button
              type="button"
              onClick={handleStartShot}
              whileTap={reduced ? undefined : { scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              className="min-h-[60px] w-full rounded-2xl bg-[var(--accent)] px-5 text-lg font-semibold text-[#080706] shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              Start Shot
            </motion.button>
          </div>
        )}

        {isTimerActive && (
          <div className="flex min-h-[calc(100dvh-6rem)] flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="relative mx-auto w-full rounded-3xl px-5 py-7">
                {/* Clip refraction sheen inside the bezel so borders and digits stay crisp. */}
                <div
                  aria-hidden="true"
                  className="glass-card absolute inset-0 rounded-3xl"
                >
                  {!reduced && (
                    <span className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
                      <span className="liquid-refract absolute -inset-3 block rounded-[inherit]" />
                    </span>
                  )}
                </div>
                <div className="relative z-10 flex flex-col items-center text-center">
                  <span
                    data-motion-tier="2"
                    className={`motion-tier-2 inline-flex min-h-[28px] items-center rounded-full border px-3 text-xs font-semibold ${
                      inPreInfusion
                        ? 'border-[var(--specular-rim)] bg-white/10 text-white'
                        : 'border-[var(--accent)] bg-[var(--accent-soft)] text-white'
                    }`}
                  >
                    {phaseLabel}
                  </span>

                  <div className="tabular-nums mt-3 text-6xl font-semibold tracking-tight text-white">
                    {formatStopwatch(timer.elapsedMs)}
                  </div>

                  <div className="tabular-nums mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-[var(--ink-secondary)]">
                    <span>Target {shotCalc.targetYieldG}g</span>
                    <span>·</span>
                    <span>
                      {shotCalc.targetWindowMinS}–{shotCalc.targetWindowMaxS}s
                    </span>
                    <span>·</span>
                    <span>Dose {recipe.dose_g}g</span>
                    <span>·</span>
                    <span>{grinderSetting.shortLabel}</span>
                  </div>
                </div>
              </div>

              <GlassCard className="p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--ink-secondary)]">Extraction Zone</span>
                  <span className="font-semibold text-white">{currentZone}</span>
                </div>

                <div className="relative mt-2.5 h-4 w-full overflow-hidden rounded-full border border-[var(--specular-rim)] bg-black/50">
                  <div className="flex h-full w-full">
                    <div
                      style={{ width: `${underPct}%` }}
                      className="h-full border-r border-white/15 bg-white/5"
                    />
                    <div
                      style={{ width: `${sweetPct}%` }}
                      className="h-full border-r border-white/15 bg-[var(--accent-soft)]"
                    />
                    <div style={{ width: `${overPct}%` }} className="h-full bg-white/5" />
                  </div>
                  <div
                    data-motion-tier="3"
                    className="pointer-events-none absolute inset-y-0 left-0 w-full bg-[var(--accent)]/60"
                    style={{
                      transform: `scaleX(${zoneProgress})`,
                      transformOrigin: 'left center',
                    }}
                  />
                </div>

                <div className="mt-2 flex items-center justify-between text-[11px] font-medium text-[var(--ink-secondary)]">
                  <span>Under</span>
                  <span className="text-[var(--accent)]">Sweet Spot</span>
                  <span>Over</span>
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
                  <span className="text-sm font-medium text-white">Restart shot?</span>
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
                  className="min-h-[44px] rounded-2xl border border-[var(--specular-rim)] bg-[var(--glass-sheet-fill)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                >
                  {timer.status === 'running' ? 'Pause' : 'Resume'}
                </button>
                <button
                  type="button"
                  onClick={handleRestartClick}
                  className="min-h-[44px] rounded-2xl border border-[var(--specular-rim)] bg-[var(--glass-sheet-fill)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                >
                  Restart
                </button>
              </div>

              <motion.button
                type="button"
                onClick={handleStopShot}
                whileTap={reduced ? undefined : { scale: 0.96 }}
                transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                className="min-h-[64px] w-full rounded-2xl bg-[var(--accent)] px-5 text-lg font-semibold text-[#080706] shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                Stop Shot
              </motion.button>
            </div>
          </div>
        )}

        {timer.status === 'finished' && (
          <div className="flex min-h-[calc(100dvh-6rem)] flex-col justify-between gap-4">
            <GlassCard className="p-4">
              <div data-motion-tier="2" className="motion-tier-2">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-[var(--ink-secondary)]">Recorded Shot Time</div>
                    <div className="tabular-nums mt-1 text-4xl font-semibold text-white">
                      {formatStopwatch(effectiveRecordedS * 1000)}
                    </div>
                  </div>
                  <span
                    className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full border px-3 text-xs font-semibold ${
                      shotBadge === 'In Window'
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-white'
                        : 'border-[var(--specular-rim)] bg-white/10 text-white'
                    }`}
                  >
                    {shotBadge === 'In Window' ? (
                      <CheckIcon size={14} className="text-[var(--accent)]" />
                    ) : (
                      <WarningIcon size={14} className="text-[var(--accent)]" />
                    )}
                    <span>{shotBadge}</span>
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[var(--specular-rim)] pt-3">
                  <div>
                    <div className="text-xs text-[var(--ink-secondary)]">Target Yield</div>
                    <div className="tabular-nums mt-0.5 text-base font-semibold text-white">
                      {shotCalc.targetYieldG}g
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[var(--ink-secondary)]">Target Window</div>
                    <div className="tabular-nums mt-0.5 text-base font-semibold text-white">
                      {summaryWindowMinS}–{summaryWindowMaxS}s
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[var(--ink-secondary)]">Dose</div>
                    <div className="tabular-nums mt-0.5 text-base font-semibold text-white">
                      {recipe.dose_g}g
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[var(--ink-secondary)]">Grind</div>
                    <div className="tabular-nums mt-0.5 text-base font-semibold text-white">
                      {grinderSetting.shortLabel}
                    </div>
                  </div>
                </div>
              </div>
            </GlassCard>

            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onOpenTroubleshoot('espresso')}
                  className="min-h-[48px] rounded-2xl border border-[var(--specular-rim)] bg-[var(--glass-sheet-fill)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                >
                  Troubleshoot
                </button>
                <button
                  type="button"
                  onClick={handlePullAgain}
                  className="min-h-[48px] rounded-2xl border border-[var(--specular-rim)] bg-[var(--glass-sheet-fill)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                >
                  Pull Again
                </button>
              </div>
              <button
                type="button"
                onClick={() => navigate('/brew/espresso')}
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
