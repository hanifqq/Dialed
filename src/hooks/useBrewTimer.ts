import { useCallback, useEffect, useRef, useState } from 'react';

export interface TimerCue {
  id: string;
  atMs: number;
  kind: 'warning' | 'step_start' | 'complete';
}

export type TimerStatus = 'idle' | 'running' | 'paused' | 'finished';

export interface UseBrewTimerOptions {
  cues: readonly TimerCue[];
  onCue?: (cue: TimerCue) => void;
}

export interface UseBrewTimerResult {
  elapsedMs: number;
  status: TimerStatus;
  start: () => void;
  pause: () => void;
  resume: () => void;
  restart: () => void;
  finish: () => number;
}

export function useBrewTimer({ cues, onCue }: UseBrewTimerOptions): UseBrewTimerResult {
  const [elapsedMs, setElapsedMs] = useState(0);
  const [status, setStatus] = useState<TimerStatus>('idle');

  const statusRef = useRef<TimerStatus>('idle');
  const accumulatedMsRef = useRef(0);
  const startWallMsRef = useRef<number | null>(null);
  const firedCueIdsRef = useRef<Set<string>>(new Set());
  const cuesRef = useRef(cues);
  const onCueRef = useRef(onCue);

  cuesRef.current = cues;
  onCueRef.current = onCue;

  const getCurrentElapsed = useCallback((): number => {
    if (statusRef.current === 'running' && startWallMsRef.current !== null) {
      return Math.max(0, accumulatedMsRef.current + (performance.now() - startWallMsRef.current));
    }
    return accumulatedMsRef.current;
  }, []);

  const flushCues = useCallback((elapsed: number) => {
    for (const cue of cuesRef.current) {
      if (elapsed >= cue.atMs && !firedCueIdsRef.current.has(cue.id)) {
        // Record before invoking callback so re-entrant or rapid ticks never double-fire.
        firedCueIdsRef.current.add(cue.id);
        onCueRef.current?.(cue);
      }
    }
  }, []);

  useEffect(() => {
    if (status !== 'running') return;

    let rafId: number | null = null;
    let active = true;

    const tick = () => {
      if (!active || statusRef.current !== 'running') return;
      const nextElapsed = getCurrentElapsed();
      setElapsedMs(nextElapsed);
      flushCues(nextElapsed);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    // Interval fallback keeps elapsed time and cues advancing if rAF is throttled.
    const intervalId = window.setInterval(() => {
      if (!active || statusRef.current !== 'running') return;
      const nextElapsed = getCurrentElapsed();
      setElapsedMs(nextElapsed);
      flushCues(nextElapsed);
    }, 50);

    return () => {
      active = false;
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.clearInterval(intervalId);
    };
  }, [status, getCurrentElapsed, flushCues]);

  const start = useCallback(() => {
    accumulatedMsRef.current = 0;
    startWallMsRef.current = performance.now();
    firedCueIdsRef.current.clear();
    statusRef.current = 'running';
    setElapsedMs(0);
    setStatus('running');
    flushCues(0);
  }, [flushCues]);

  const pause = useCallback(() => {
    if (statusRef.current !== 'running') return;
    const elapsed = getCurrentElapsed();
    accumulatedMsRef.current = elapsed;
    startWallMsRef.current = null;
    statusRef.current = 'paused';
    setElapsedMs(elapsed);
    setStatus('paused');
  }, [getCurrentElapsed]);

  const resume = useCallback(() => {
    if (statusRef.current !== 'paused') return;
    startWallMsRef.current = performance.now();
    statusRef.current = 'running';
    setStatus('running');
  }, []);

  const restart = useCallback(() => {
    accumulatedMsRef.current = 0;
    startWallMsRef.current = null;
    firedCueIdsRef.current.clear();
    statusRef.current = 'idle';
    setElapsedMs(0);
    setStatus('idle');
  }, []);

  const finish = useCallback((): number => {
    const finalElapsed = getCurrentElapsed();
    accumulatedMsRef.current = finalElapsed;
    startWallMsRef.current = null;
    statusRef.current = 'finished';
    setElapsedMs(finalElapsed);
    setStatus('finished');
    return finalElapsed;
  }, [getCurrentElapsed]);

  return {
    elapsedMs,
    status,
    start,
    pause,
    resume,
    restart,
    finish,
  };
}
