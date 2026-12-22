import { useCallback, useEffect, useRef } from 'react';

export interface UseAudioCuesResult {
  unlock: () => void;
  playWarning: () => void;
  playStepStart: () => void;
  playComplete: () => void;
}

type WebAudioConstructor = typeof AudioContext;

function getAudioContextConstructor(): WebAudioConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & { webkitAudioContext?: WebAudioConstructor };
  return window.AudioContext ?? win.webkitAudioContext ?? null;
}

function triggerHaptic(enabled: boolean): void {
  if (!enabled || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return;
  }
  try {
    navigator.vibrate([40]);
  } catch {
    // Ignore unsupported vibration calls.
  }
}

export function useAudioCues(
  soundEnabled: boolean,
  hapticsEnabled: boolean,
): UseAudioCuesResult {
  const ctxRef = useRef<AudioContext | null>(null);

  const ensureContext = useCallback((): AudioContext | null => {
    const Ctor = getAudioContextConstructor();
    if (!Ctor) return null;
    if (!ctxRef.current) {
      try {
        ctxRef.current = new Ctor();
      } catch {
        return null;
      }
    }
    if (ctxRef.current.state === 'suspended') {
      void ctxRef.current.resume().catch(() => {});
    }
    return ctxRef.current;
  }, []);

  useEffect(() => {
    return () => {
      if (ctxRef.current) {
        void ctxRef.current.close().catch(() => {});
        ctxRef.current = null;
      }
    };
  }, []);

  const playTone = useCallback(
    (frequencies: readonly number[], durationSec: number, gainPeak: number) => {
      if (!soundEnabled) return;
      const ctx = ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      frequencies.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const startAt = now + idx * 0.08;

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, startAt);

        gain.gain.setValueAtTime(0.0001, startAt);
        gain.gain.exponentialRampToValueAtTime(gainPeak, startAt + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, startAt + durationSec);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startAt);
        osc.stop(startAt + durationSec + 0.02);
      });
    },
    [soundEnabled, ensureContext],
  );

  const unlock = useCallback(() => {
    ensureContext();
  }, [ensureContext]);

  const playWarning = useCallback(() => {
    playTone([523.25], 0.14, 0.12);
    triggerHaptic(hapticsEnabled);
  }, [playTone, hapticsEnabled]);

  const playStepStart = useCallback(() => {
    playTone([783.99], 0.2, 0.16);
    triggerHaptic(hapticsEnabled);
  }, [playTone, hapticsEnabled]);

  const playComplete = useCallback(() => {
    playTone([659.25, 880], 0.28, 0.16);
    triggerHaptic(hapticsEnabled);
  }, [playTone, hapticsEnabled]);

  return {
    unlock,
    playWarning,
    playStepStart,
    playComplete,
  };
}
