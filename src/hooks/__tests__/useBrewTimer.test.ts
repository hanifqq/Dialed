import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type TimerCue, useBrewTimer } from '../useBrewTimer';

describe('useBrewTimer', () => {
  let nowMs = 0;

  beforeEach(() => {
    nowMs = 1000;
    vi.useFakeTimers();
    vi.spyOn(performance, 'now').mockImplementation(() => nowMs);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  function advanceClock(ms: number) {
    nowMs += ms;
    vi.advanceTimersByTime(ms);
  }

  it('fires each cue at most once across pause and resume spanning cue boundaries', () => {
    const cues: TimerCue[] = [
      { id: 'warn-2', atMs: 42000, kind: 'warning' },
      { id: 'start-2', atMs: 45000, kind: 'step_start' },
    ];
    const onCue = vi.fn();

    const { result } = renderHook(() => useBrewTimer({ cues, onCue }));

    act(() => {
      result.current.start();
    });
    expect(result.current.status).toBe('running');

    act(() => {
      advanceClock(41500);
    });
    expect(result.current.elapsedMs).toBe(41500);
    expect(onCue).not.toHaveBeenCalled();

    act(() => {
      result.current.pause();
    });
    expect(result.current.status).toBe('paused');

    act(() => {
      advanceClock(10000);
    });
    expect(result.current.elapsedMs).toBe(41500);
    expect(onCue).not.toHaveBeenCalled();

    act(() => {
      result.current.resume();
    });
    expect(result.current.status).toBe('running');

    act(() => {
      advanceClock(600);
    });
    expect(onCue).toHaveBeenCalledTimes(1);
    expect(onCue).toHaveBeenLastCalledWith(cues[0]);

    act(() => {
      advanceClock(3500);
    });
    expect(onCue).toHaveBeenCalledTimes(2);
    expect(onCue).toHaveBeenNthCalledWith(1, cues[0]);
    expect(onCue).toHaveBeenNthCalledWith(2, cues[1]);
  });

  it('resets elapsedMs, status, and fired cues on restart', () => {
    const cues: TimerCue[] = [{ id: 'warn-1', atMs: 1000, kind: 'warning' }];
    const onCue = vi.fn();

    const { result } = renderHook(() => useBrewTimer({ cues, onCue }));

    act(() => {
      result.current.start();
    });
    act(() => {
      advanceClock(1500);
    });
    expect(onCue).toHaveBeenCalledTimes(1);

    act(() => {
      result.current.restart();
    });
    expect(result.current.elapsedMs).toBe(0);
    expect(result.current.status).toBe('idle');

    act(() => {
      result.current.start();
    });
    act(() => {
      advanceClock(1500);
    });
    expect(onCue).toHaveBeenCalledTimes(2);
  });

  it('stops clock and returns elapsedMs on finish', () => {
    const onCue = vi.fn();
    const { result } = renderHook(() => useBrewTimer({ cues: [], onCue }));

    act(() => {
      result.current.start();
    });
    act(() => {
      advanceClock(5250);
    });

    let finishedElapsed = 0;
    act(() => {
      finishedElapsed = result.current.finish();
    });

    expect(finishedElapsed).toBe(5250);
    expect(result.current.elapsedMs).toBe(5250);
    expect(result.current.status).toBe('finished');

    act(() => {
      advanceClock(3000);
    });
    expect(result.current.elapsedMs).toBe(5250);
  });
});
