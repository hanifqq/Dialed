import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from '../../App';
import { SCIENCE_SOURCES } from '../../engine/defaults';
import { useDialedStore } from '../../store/useDialedStore';

function mockMatchMedia(options?: { reducedMotion?: boolean; prefersDark?: boolean }) {
  const listeners = new Map<string, Set<(event: MediaQueryListEvent) => void>>();

  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => {
      const isReduced = query.includes('prefers-reduced-motion');
      const isDark = query.includes('prefers-color-scheme: dark');
      const matches = isReduced
        ? Boolean(options?.reducedMotion)
        : isDark
          ? Boolean(options?.prefersDark)
          : false;

      return {
        matches,
        media: query,
        onchange: null,
        addEventListener: vi.fn((event: string, cb: (e: MediaQueryListEvent) => void) => {
          if (!listeners.has(query)) listeners.set(query, new Set());
          if (event === 'change') listeners.get(query)!.add(cb);
        }),
        removeEventListener: vi.fn((event: string, cb: (e: MediaQueryListEvent) => void) => {
          if (event === 'change') listeners.get(query)?.delete(cb);
        }),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      };
    }),
  });

  return {
    emitColorSchemeChange(prefersDark: boolean) {
      const query = '(prefers-color-scheme: dark)';
      listeners.get(query)?.forEach((cb) => {
        cb({ matches: prefersDark, media: query } as MediaQueryListEvent);
      });
    },
  };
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

describe('Dialed AppFlows integration (Task 10)', () => {
  beforeEach(() => {
    window.location.hash = '';
    installMockStorage();
    useDialedStore.getState().hydrateFromStorage();
    mockMatchMedia();
    document.documentElement.dataset.theme = 'light';
  });

  afterEach(() => {
    cleanup();
    window.location.hash = '';
    vi.restoreAllMocks();
  });

  test('Flow A: Launch / -> Japanese Iced V60 -> switch to Ice First then Ice Last -> Start Brew -> timer renders Ice Last prep banner', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'Dialed' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Japanese Iced V60/i }));

    expect(screen.getByRole('heading', { name: 'Japanese Iced V60' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Ice First' }));
    expect(useDialedStore.getState().methods['japanese-iced-v60'].recipe.ice_config?.placement).toBe(
      'ice_first',
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Ice Last' }));
    expect(useDialedStore.getState().methods['japanese-iced-v60'].recipe.ice_config?.placement).toBe(
      'ice_last',
    );

    fireEvent.click(screen.getByRole('button', { name: /Start Brew/i }));
    expect(
      screen.getByText('Rinse filter over sink or bowl. Keep server empty and cool.'),
    ).toBeInTheDocument();
  });

  test('Flow B: Open Troubleshoot -> expand Why? on Too Sour / Acidic -> apply Grind -3 clicks -> UndoToast restores 1.6.0', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Hot V60/i }));
    expect(screen.getByRole('button', { name: /Grind/i })).toHaveTextContent('1.6.0');

    fireEvent.click(screen.getByRole('button', { name: /Troubleshoot/i }));
    const dialog = screen.getByRole('dialog', { name: /Troubleshoot/i });

    const sourHeading = within(dialog).getByText('Too Sour / Acidic');
    const sourCard = sourHeading.closest('article') ?? sourHeading.parentElement!;
    const whyButton = within(sourCard as HTMLElement).getByRole('button', { name: /Why\?/i });
    fireEvent.click(whyButton);

    expect(within(sourCard as HTMLElement).getByText(/Cotter et al\., 2023/i)).toBeInTheDocument();

    fireEvent.click(
      within(sourCard as HTMLElement).getByRole('button', { name: /Grind -3 clicks/i }),
    );

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /Troubleshoot/i })).not.toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /Grind/i })).toHaveTextContent('1.5.2');
    expect(screen.getByText(/Too sour -> Grind -3 clicks \(1\.5\.2\)/i)).toBeInTheDocument();

    const toast = screen.getByRole('status');
    expect(toast).toHaveTextContent(/1\.6\.0 -> 1\.5\.2/);

    fireEvent.click(within(toast).getByRole('button', { name: 'Undo' }));

    expect(screen.getByRole('button', { name: /Grind/i })).toHaveTextContent('1.6.0');
    expect(screen.queryByText(/Too sour -> Grind -3 clicks/i)).not.toBeInTheDocument();
  });

  test('TroubleshootSheet highlights detected drawdown symptom with Detected: cue at top', () => {
    useDialedStore.getState().recordBrewTime('hot-v60', 210);
    window.location.hash = '#/brew/hot-v60';
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Troubleshoot/i }));
    const dialog = screen.getByRole('dialog', { name: /Troubleshoot/i });
    const cards = dialog.querySelectorAll('article');
    expect(cards.length).toBeGreaterThan(0);
    expect(cards[0]).toHaveTextContent(/Detected:/i);
    expect(cards[0]).toHaveTextContent(/Drawdown Too Slow/i);
  });

  test('Mix flow: switch to Mix -> open Cafe Latte -> toggle Iced -> check layer -> Reset Steps -> Drink Troubleshoot + Undo', async () => {
    const { container } = render(<App />);

    const nav = screen.getByRole('navigation', { name: 'Primary' });
    fireEvent.click(within(nav).getByRole('link', { name: 'Mix' }));

    for (const name of [
      'Americano',
      'Cafe Latte',
      'Cappuccino',
      'Flat White',
      'Cortado',
      'Iced Shaken Espresso',
    ]) {
      expect(screen.getByRole('button', { name: new RegExp(name, 'i') })).toBeInTheDocument();
    }

    fireEvent.click(screen.getByRole('button', { name: /Cafe Latte/i }));
    expect(screen.getByRole('heading', { name: 'Cafe Latte' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Hot drink glass/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Iced' }));
    expect(screen.getByRole('img', { name: /Iced drink glass/i })).toBeInTheDocument();
    expect(container.querySelector('[data-ingredient="ice"]')).toBeInTheDocument();

    const firstStepButton = screen.getByRole('button', { name: /1\s*.*Ice/i });
    fireEvent.click(firstStepButton);
    expect(firstStepButton).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('button', { name: /Reset Steps/i }));
    expect(firstStepButton).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(screen.getByRole('button', { name: /Troubleshoot/i }));
    const dialog = screen.getByRole('dialog', { name: /Troubleshoot/i });
    fireEvent.click(within(dialog).getByRole('button', { name: /Diluent ratio \+0\.5/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /Troubleshoot/i })).not.toBeInTheDocument();
    });
    expect(useDialedStore.getState().drinks['cafe-latte'].recipe.ratio_override).toBe(3.8);

    const toast = screen.getByRole('status');
    fireEvent.click(within(toast).getByRole('button', { name: 'Undo' }));
    expect(useDialedStore.getState().drinks['cafe-latte'].recipe.ratio_override).toBeUndefined();
  });

  test('Cortado hides 12 oz, 16 oz, and 4 shots; Americano exposes direct 1:4.0–1:5.0 water ratio chip', () => {
    window.location.hash = '#/mix/cortado';
    const cortadoRender = render(<App />);

    expect(screen.getByRole('heading', { name: 'Cortado' })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Hot' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Iced' })).not.toBeInTheDocument();

    expect(screen.getByRole('button', { name: /1 shot/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /2 shots/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /4 shots/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Cup' }));
    expect(screen.getByRole('button', { name: /8 oz/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /12 oz/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /16 oz/i })).not.toBeInTheDocument();
    cortadoRender.unmount();

    window.location.hash = '#/mix/americano';
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Americano' })).toBeInTheDocument();
    const ratioChip = screen.getByRole('button', { name: '1:5.0' });
    fireEvent.click(ratioChip);
    expect(useDialedStore.getState().drinks.americano.recipe.ratio_override).toBe(5);

    fireEvent.click(screen.getByRole('tab', { name: 'Iced' }));
    fireEvent.click(screen.getByRole('button', { name: /4 shots/i }));
    expect(screen.getByText('20 oz+ / Split into 2 cups')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Reset$/i }));
    fireEvent.click(screen.getByRole('button', { name: /Confirm/i }));
    expect(useDialedStore.getState().drinks.americano.recipe.shot_count).toBe(2);
    expect(useDialedStore.getState().drinks.americano.recipe.mode).toBe('hot');
  });

  test('TroubleshootSheet disables At limit fixes and preserves motion-tier-2 attributes', () => {
    const hotRecipe = useDialedStore.getState().methods['hot-v60'].recipe;
    useDialedStore.getState().updateMethodRecipe('hot-v60', { ...hotRecipe, pour_count: 3 });

    window.location.hash = '#/brew/hot-v60';
    const { container } = render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Troubleshoot/i }));
    const dialog = screen.getByRole('dialog', { name: /Troubleshoot/i });
    const pourMinusBtns = within(dialog).getAllByRole('button', { name: /Pour count -1/i });
    expect(pourMinusBtns.length).toBeGreaterThan(0);
    for (const btn of pourMinusBtns) {
      expect(btn).toBeDisabled();
      expect(btn).toHaveTextContent(/At limit/i);
    }

    container.querySelectorAll('.motion-tier-2').forEach((el) => {
      expect(el).toHaveAttribute('data-motion-tier', '2');
    });
  });

  test('Settings Gear pill opens SettingsSheet, switches grinder to Comandante C40, syncs theme, and opens Science & Sources', () => {
    const media = mockMatchMedia({ prefersDark: false });
    render(<App />);

    const gearBtn = screen.getByRole('button', { name: /Open settings/i });
    expect(gearBtn).toHaveTextContent('C5 ESP · °C');
    fireEvent.click(gearBtn);

    const settingsDialog = screen.getByRole('dialog', { name: 'Settings' });
    expect(settingsDialog).toHaveTextContent(/Approximate calibration reference/i);

    fireEvent.click(within(settingsDialog).getByRole('button', { name: /Comandante C40/i }));
    expect(screen.getByRole('button', { name: /Open settings/i })).toHaveTextContent('C40 · °C');

    fireEvent.click(within(settingsDialog).getByRole('tab', { name: 'Dark' }));
    expect(document.documentElement.dataset.theme).toBe('dark');

    fireEvent.click(within(settingsDialog).getByRole('tab', { name: 'System' }));
    expect(document.documentElement.dataset.theme).toBe('light');
    act(() => {
      media.emitColorSchemeChange(true);
    });
    expect(document.documentElement.dataset.theme).toBe('dark');

    fireEvent.click(within(settingsDialog).getByRole('button', { name: /Science & Sources/i }));
    expect(screen.queryByRole('dialog', { name: 'Settings' })).not.toBeInTheDocument();
    const scienceDialog = screen.getByRole('dialog', { name: /Science & Sources/i });
    for (const source of SCIENCE_SOURCES) {
      expect(within(scienceDialog).getByText(source.title)).toBeInTheDocument();
    }
  });

  test('Timer routes wrap TroubleshootSheet and UndoToast in data-theme="brew" without overriding light root theme', async () => {
    useDialedStore.getState().updatePreferences({ theme: 'light' });
    window.location.hash = '#/brew/hot-v60/timer';
    render(<App />);

    expect(document.documentElement.dataset.theme).toBe('light');

    fireEvent.click(screen.getByRole('button', { name: /Start Brew/i }));
    fireEvent.click(screen.getByRole('button', { name: /Finish Brew/i }));
    fireEvent.click(screen.getByRole('button', { name: /Troubleshoot/i }));

    const dialog = screen.getByRole('dialog', { name: /Troubleshoot/i });
    expect(dialog.closest('[data-theme="brew"]')).not.toBeNull();

    fireEvent.click(within(dialog).getAllByRole('button', { name: /Grind -3 clicks/i })[0]);
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /Troubleshoot/i })).not.toBeInTheDocument();
    });

    const toast = screen.getByRole('status');
    expect(toast.closest('[data-theme="brew"]')).not.toBeNull();
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  test('MixHomePage shows espresso grams for full-cup lock drinks instead of extrapolated shot count', () => {
    const latte = useDialedStore.getState().drinks['cafe-latte'].recipe;
    useDialedStore.getState().updateDrinkRecipe('cafe-latte', {
      ...latte,
      lock_mode: 'cup',
      cup_size_oz: 16,
    });

    window.location.hash = '#/mix';
    render(<App />);

    const latteCard = screen.getByRole('button', { name: /Cafe Latte/i });
    expect(latteCard).toHaveTextContent(/16 oz cup · 93g espresso/i);
    expect(latteCard).not.toHaveTextContent(/5 shots/i);
  });
});
