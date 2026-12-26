import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { useState } from 'react';
import { FilterBrewModePage } from '../FilterBrewModePage';
import { EspressoBrewModePage } from '../EspressoBrewModePage';
import {
  TroubleshootSheet,
  type TroubleshootTarget,
} from '../../troubleshoot/TroubleshootSheet';
import { useDialedStore } from '../../../store/useDialedStore';
import type { BrewMethodId } from '../../../engine/types';

function mockMatchMedia(reduced = false) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion') ? reduced : false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

function installMockStorage() {
  const backing = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return backing.size;
    },
    clear: () => backing.clear(),
    getItem: (key) => backing.get(key) ?? null,
    key: (index) => Array.from(backing.keys())[index] ?? null,
    removeItem: (key) => {
      backing.delete(key);
    },
    setItem: (key, value) => {
      backing.set(key, String(value));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: storage,
    configurable: true,
    writable: true,
  });
}

function renderTimerRoute(
  initialRoute: string,
  onOpenTroubleshoot = vi.fn<(methodId: BrewMethodId, highlightedSymptomId?: string) => void>(),
) {
  return {
    onOpenTroubleshoot,
    ...render(
      <MemoryRouter initialEntries={[initialRoute]}>
        <Routes>
          <Route
            path="/brew/espresso/timer"
            element={<EspressoBrewModePage onOpenTroubleshoot={onOpenTroubleshoot} />}
          />
          <Route
            path="/brew/:methodId/timer"
            element={<FilterBrewModePage onOpenTroubleshoot={onOpenTroubleshoot} />}
          />
          <Route path="/brew/:methodId" element={<div>Cheatsheet Route</div>} />
          <Route path="/" element={<div>Brew Home</div>} />
        </Routes>
      </MemoryRouter>,
    ),
  };
}

describe('FilterBrewModePage & EspressoBrewModePage (Task 6 & Task 9)', () => {
  let nowMs = 1000;
  const originalWakeLock = Object.getOwnPropertyDescriptor(navigator, 'wakeLock');

  beforeEach(() => {
    nowMs = 1000;
    vi.useFakeTimers();
    vi.spyOn(performance, 'now').mockImplementation(() => nowMs);
    installMockStorage();
    useDialedStore.getState().hydrateFromStorage();
    useDialedStore.getState().updatePreferences({ language: 'en' });
    mockMatchMedia(false);
  });

  afterEach(() => {
    cleanup();
    if (originalWakeLock) {
      Object.defineProperty(navigator, 'wakeLock', originalWakeLock);
    } else {
      Reflect.deleteProperty(navigator, 'wakeLock');
    }
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  function advanceTimer(ms: number) {
    act(() => {
      nowMs += ms;
      vi.advanceTimersByTime(ms);
    });
  }

  test('both Brew Modes render root container with data-theme="brew" even when global preferences.theme is light', () => {
    useDialedStore.getState().updatePreferences({ theme: 'light' });

    const filterRender = renderTimerRoute('/brew/hot-v60/timer');
    expect(filterRender.container.firstElementChild).toHaveAttribute('data-theme', 'brew');
    expect(filterRender.container.firstElementChild).toHaveClass('isolate');
    filterRender.unmount();

    const espressoRender = renderTimerRoute('/brew/espresso/timer');
    expect(espressoRender.container.firstElementChild).toHaveAttribute('data-theme', 'brew');
    expect(espressoRender.container.firstElementChild).toHaveClass('isolate');
  });

  test('Japanese Iced V60 pre-start banner swaps exact copy between ice_first and ice_last', () => {
    const firstRender = renderTimerRoute('/brew/japanese-iced-v60/timer');
    expect(
      screen.getByText('Rinse filter over sink or bowl. Keep server empty and cool.'),
    ).toBeInTheDocument();
    firstRender.unmount();

    const currentRecipe = useDialedStore.getState().methods['japanese-iced-v60'].recipe;
    useDialedStore.getState().updateMethodRecipe('japanese-iced-v60', {
      ...currentRecipe,
      ice_config: {
        ...currentRecipe.ice_config!,
        placement: 'ice_first',
      },
    });

    renderTimerRoute('/brew/japanese-iced-v60/timer');
    expect(
      screen.getByText('Add 100g ice to server before placing the dripper.'),
    ).toBeInTheDocument();
  });

  test('FilterBrewModePage advances past final pour, Finish Brew records last_recorded_time_s, evaluates grind-shifted badge, and shows Flash Chill card for ice_last', () => {
    const icedRecipe = useDialedStore.getState().methods['japanese-iced-v60'].recipe;
    useDialedStore.getState().updateMethodRecipe('japanese-iced-v60', {
      ...icedRecipe,
      grind_microns: 455,
    });

    const onOpenTroubleshoot = vi.fn();
    const { container } = renderTimerRoute('/brew/japanese-iced-v60/timer', onOpenTroubleshoot);

    fireEvent.click(screen.getByRole('button', { name: /Start Brew/i }));

    expect(container.querySelectorAll('.liquid-refract')).toHaveLength(1);
    expect(screen.getByText(/Pour 1 of 3/i)).toBeInTheDocument();

    advanceTimer(110000);

    expect(screen.getByRole('button', { name: /Finish Brew/i })).toBeInTheDocument();

    advanceTimer(35000);

    fireEvent.click(screen.getByRole('button', { name: /Finish Brew/i }));

    expect(
      useDialedStore.getState().methods['japanese-iced-v60'].meta.last_recorded_time_s,
    ).toBe(145);
    expect(screen.getByText('In Window')).toBeInTheDocument();
    expect(screen.getByText(/Flash Chill \(\+100g ice & 20s swirl\)/i)).toBeInTheDocument();
    expect(
      container.querySelector('[data-technique="flash_chill"]'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Troubleshoot/i }));
    expect(onOpenTroubleshoot).toHaveBeenCalledWith('japanese-iced-v60');
  });

  test('FilterBrewModePage Restart resets immediately at <=10s and shows inline confirm prompt at >10s', () => {
    renderTimerRoute('/brew/hot-v60/timer');

    fireEvent.click(screen.getByRole('button', { name: /Start Brew/i }));
    advanceTimer(8000);

    fireEvent.click(screen.getByRole('button', { name: /^Restart$/i }));
    expect(screen.getByRole('button', { name: /Start Brew/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Start Brew/i }));
    advanceTimer(12000);

    fireEvent.click(screen.getByRole('button', { name: /^Restart$/i }));
    expect(screen.getByText(/Restart brew\?/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Confirm Restart/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Cancel/i }));
    expect(screen.queryByText(/Restart brew\?/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Restart$/i }));
    fireEvent.click(screen.getByRole('button', { name: /Confirm Restart/i }));
    expect(screen.getByRole('button', { name: /Start Brew/i })).toBeInTheDocument();
  });

  test('EspressoBrewModePage transitions Pre-Infusion to Pulling Shot, skips when pre_infusion_s is 0, and Stop Shot records time and shows badge + Troubleshoot', () => {
    const onOpenTroubleshoot = vi.fn();
    const firstRender = renderTimerRoute('/brew/espresso/timer', onOpenTroubleshoot);

    expect(screen.getByText('36g')).toBeInTheDocument();
    expect(screen.getByText('25–32s')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Start Shot/i }));
    expect(firstRender.container.querySelectorAll('.liquid-refract')).toHaveLength(1);
    expect(screen.getByText('Pre-Infusion')).toBeInTheDocument();

    advanceTimer(6500);
    expect(screen.getByText('Pulling Shot')).toBeInTheDocument();

    advanceTimer(21500);
    fireEvent.click(screen.getByRole('button', { name: /Stop Shot/i }));

    expect(useDialedStore.getState().methods.espresso.meta.last_recorded_time_s).toBe(28);
    expect(screen.getByText('In Window')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Troubleshoot/i }));
    expect(onOpenTroubleshoot).toHaveBeenCalledWith('espresso');
    firstRender.unmount();

    const espressoRecipe = useDialedStore.getState().methods.espresso.recipe;
    useDialedStore.getState().updateMethodRecipe('espresso', {
      ...espressoRecipe,
      pre_infusion_s: 0,
      target_time_min_s: 15,
      target_time_max_s: 22,
    });

    renderTimerRoute('/brew/espresso/timer');
    fireEvent.click(screen.getByRole('button', { name: /Start Shot/i }));
    expect(screen.queryByText('Pre-Infusion')).not.toBeInTheDocument();
    expect(screen.getByText('Pulling Shot')).toBeInTheDocument();
  });

  test('WakeLock is requested while running/paused and released on finish, Sound toggle updates store, and Fast/Slow badges render accurately', async () => {
    const release = vi.fn().mockResolvedValue(undefined);
    const request = vi.fn().mockResolvedValue({
      released: false,
      addEventListener: vi.fn(),
      release,
    });
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: { request },
    });

    const { container, unmount } = renderTimerRoute('/brew/hot-v60/timer');
    expect(request).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Mute sound cues/i }));
    expect(useDialedStore.getState().preferences.sound_enabled).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: /Start Brew/i }));
    await act(async () => {
      await Promise.resolve();
    });
    expect(request).toHaveBeenCalledWith('screen');

    fireEvent.click(screen.getByRole('button', { name: /^Pause$/i }));
    expect(release).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /^Resume$/i }));
    advanceTimer(110000);
    fireEvent.click(screen.getByRole('button', { name: /Finish Brew/i }));

    expect(screen.getByText('Fast')).toBeInTheDocument();
    expect(release).toHaveBeenCalled();

    container.querySelectorAll('.motion-tier-2').forEach((el) => {
      expect(el).toHaveAttribute('data-motion-tier', '2');
    });

    fireEvent.click(screen.getByRole('button', { name: /Brew Again/i }));
    fireEvent.click(screen.getByRole('button', { name: /Start Brew/i }));
    advanceTimer(190000);
    fireEvent.click(screen.getByRole('button', { name: /Finish Brew/i }));
    expect(screen.getByText('Slow')).toBeInTheDocument();

    // Verify summary badge preserves snapshotted drawdown window even if recipe changes afterward.
    const hotRecipe = useDialedStore.getState().methods['hot-v60'].recipe;
    useDialedStore.getState().updateMethodRecipe('hot-v60', { ...hotRecipe, grind_microns: 455 });
    expect(screen.getByText('Slow')).toBeInTheDocument();

    unmount();

    useDialedStore.getState().updatePreferences({ grinder_id: 'niche-zero' });
    useDialedStore.getState().updateMethodRecipe('hot-v60', { ...hotRecipe, grind_microns: 900 });
    renderTimerRoute('/brew/hot-v60/timer');
    expect(screen.getByText(/At grinder limit/i)).toBeInTheDocument();
  });

  test('Post-Brew What did you taste card tags acetic-acid inside data-theme="brew" and bridges to TroubleshootSheet highlighting hot-v60-too-sour', () => {
    function FilterWithTroubleshootHarness() {
      const [target, setTarget] = useState<TroubleshootTarget>(null);
      return (
        <Routes>
          <Route
            path="/brew/:methodId/timer"
            element={
              <>
                <FilterBrewModePage
                  onOpenTroubleshoot={(id, highlightedSymptomId) =>
                    setTarget({ type: 'method', id, highlightedSymptomId })
                  }
                />
                <div data-theme="brew" className="contents">
                  <TroubleshootSheet target={target} onClose={() => setTarget(null)} />
                </div>
              </>
            }
          />
        </Routes>
      );
    }

    render(
      <MemoryRouter initialEntries={['/brew/hot-v60/timer']}>
        <FilterWithTroubleshootHarness />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Start Brew/i }));
    advanceTimer(155000);
    fireEvent.click(screen.getByRole('button', { name: /Finish Brew/i }));

    expect(screen.getByText('What did you taste?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /\+ Tag SCA Notes/i }));

    const wheelDialog = screen.getByRole('dialog', { name: 'Cup Tasting Notes (SCA)' });
    expect(wheelDialog.closest('[data-theme="brew"]')).not.toBeNull();

    const sourWedge = within(wheelDialog).getByRole('radio', { name: 'Sour / Fermented' });
    fireEvent.click(sourWedge);
    fireEvent.click(within(wheelDialog).getByRole('button', { name: 'Acetic Acid' }));
    fireEvent.click(within(wheelDialog).getByRole('button', { name: 'Done' }));
    advanceTimer(300);

    expect(useDialedStore.getState().methods['hot-v60'].meta.last_tasted_notes).toEqual([
      'acetic-acid',
    ]);
    const mainRegion = screen.getByRole('main');
    expect(within(mainRegion).getByRole('button', { name: 'Remove Acetic Acid' })).toBeInTheDocument();
    expect(screen.getByText(/under-extraction/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Fix in Troubleshoot' }));

    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    const troubleshootDialog = screen.getByRole('dialog', { name: 'Troubleshoot' });
    expect(troubleshootDialog.closest('[data-theme="brew"]')).not.toBeNull();
    const cards = troubleshootDialog.querySelectorAll('article');
    expect(cards[0]).toHaveTextContent('From tasting notes');
    expect(cards[0]).toHaveTextContent('Too Sour / Acidic');
  });

  test('EspressoBrewModePage Post-Brew tasting tags acetic-acid + bitter and bridges to espresso-channeling', () => {
    const onOpenTroubleshoot = vi.fn();
    renderTimerRoute('/brew/espresso/timer', onOpenTroubleshoot);

    fireEvent.click(screen.getByRole('button', { name: /Start Shot/i }));
    advanceTimer(28000);
    fireEvent.click(screen.getByRole('button', { name: /Stop Shot/i }));

    fireEvent.click(screen.getByRole('button', { name: /\+ Tag SCA Notes/i }));
    const wheelDialog = screen.getByRole('dialog', { name: 'Cup Tasting Notes (SCA)' });
    expect(wheelDialog.closest('[data-theme="brew"]')).not.toBeNull();

    fireEvent.click(within(wheelDialog).getByRole('radio', { name: 'Sour / Fermented' }));
    fireEvent.click(within(wheelDialog).getByRole('button', { name: 'Acetic Acid' }));
    fireEvent.click(within(wheelDialog).getByRole('radio', { name: 'Other' }));
    fireEvent.click(within(wheelDialog).getByRole('button', { name: 'Bitter' }));
    fireEvent.click(within(wheelDialog).getByRole('button', { name: 'Done' }));

    expect(screen.getByText(/channeling/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Fix in Troubleshoot' }));
    expect(onOpenTroubleshoot).toHaveBeenCalledWith('espresso', 'espresso-channeling');
  });

  test('TroubleshootSheet displays and applies bloom_duration fix on hot-v60-stale', () => {
    render(
      <TroubleshootSheet
        target={{ type: 'method', id: 'hot-v60', highlightedSymptomId: 'hot-v60-stale' }}
        onClose={vi.fn()}
      />,
    );

    const dialog = screen.getByRole('dialog', { name: 'Troubleshoot' });
    const firstCard = dialog.querySelectorAll('article')[0];
    expect(firstCard).toHaveTextContent('From tasting notes');
    expect(firstCard).toHaveTextContent('Flat / Stale / Past Peak');

    const bloomBtn = within(firstCard).getByRole('button', { name: /Shorten bloom to 35s/i });
    fireEvent.click(bloomBtn);

    const updated = useDialedStore.getState().methods['hot-v60'].recipe;
    if (updated.category === 'filter') {
      expect(updated.bloom_duration_s).toBe(35);
    }
  });

  test('FilterBrewModePage and TroubleshootSheet localize copy in Indonesian while keeping barista nouns', () => {
    useDialedStore.getState().updatePreferences({ language: 'id' });
    useDialedStore.getState().updateMethodTastedNotes('hot-v60', ['acetic-acid']);

    const { unmount } = renderTimerRoute('/brew/hot-v60/timer');
    expect(screen.getByRole('button', { name: 'Mulai Seduh' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mulai Seduh' }));
    expect(screen.getByText(/Pour 1 dari 4/i)).toBeInTheDocument();
    expect(screen.getByText('Bloom')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Selesai Seduh' }));

    expect(screen.getByText('Apa rasa yang muncul?')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /\+ Catat Rasa SCA/i })).toBeInTheDocument();
    unmount();

    render(
      <TroubleshootSheet
        target={{ type: 'method', id: 'hot-v60', highlightedSymptomId: 'hot-v60-too-sour' }}
        onClose={vi.fn()}
      />,
    );
    const dialog = screen.getByRole('dialog', { name: 'Diagnosis Rasa' });
    expect(within(dialog).getByText('Dari catatan rasa')).toBeInTheDocument();
    expect(within(dialog).getByText('Terlalu Asam')).toBeInTheDocument();
  });

  test('EspressoBrewModePage localizes copy in Indonesian while keeping barista nouns', () => {
    useDialedStore.getState().updatePreferences({ language: 'id' });

    renderTimerRoute('/brew/espresso/timer');
    expect(screen.getByText('25–32d')).toBeInTheDocument();
    expect(screen.getByText('6d')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mulai Shot' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mulai Shot' }));

    expect(screen.getByText('Pre-infusion')).toBeInTheDocument();
    expect(screen.getByText('00.0d')).toBeInTheDocument();
    expect(screen.getByText('25–32d')).toBeInTheDocument();
    advanceTimer(6500);
    expect(screen.getByText('Ekstraksi Shot')).toBeInTheDocument();

    const stopBtn = screen.getByRole('button', { name: 'Stop Shot' });
    expect(stopBtn).toBeInTheDocument();
    fireEvent.click(stopBtn);

    expect(screen.getByText('06.5d')).toBeInTheDocument();
    expect(screen.getByText('25–32d')).toBeInTheDocument();
    expect(screen.getByText('Apa rasa yang muncul?')).toBeInTheDocument();
  });
});
