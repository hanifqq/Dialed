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
    document.documentElement.lang = 'en';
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

  test('Cortado hides Iced mode and Ice/Syrup tiles; Americano adjusts ratio via DrinkAdjusterSheet and resets cleanly', () => {
    window.location.hash = '#/mix/cortado';
    const cortadoRender = render(<App />);

    expect(screen.getByRole('heading', { name: 'Cortado' })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Hot' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Iced' })).not.toBeInTheDocument();

    const paramsSection = screen.getByRole('region', { name: /Drink parameters/i });
    expect(within(paramsSection).getByRole('button', { name: /Espresso/i })).toBeInTheDocument();
    expect(within(paramsSection).getByRole('button', { name: /Ratio/i })).toBeInTheDocument();
    expect(within(paramsSection).queryByRole('button', { name: /^Ice/i })).not.toBeInTheDocument();
    expect(within(paramsSection).queryByRole('button', { name: /Syrup/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Fit to Cup' }));
    expect(screen.getByRole('button', { name: '8 oz' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '12 oz' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '16 oz' })).toBeInTheDocument();
    cortadoRender.unmount();

    window.location.hash = '#/mix/americano';
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Americano' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Ratio/i }));
    const ratioDialog = screen.getByRole('dialog', { name: 'Adjust Ratio' });
    fireEvent.click(within(ratioDialog).getByRole('button', { name: '1:5.0' }));
    fireEvent.click(within(ratioDialog).getByRole('button', { name: 'Close' }));
    expect(useDialedStore.getState().drinks.americano.recipe.ratio_override).toBe(5);

    fireEvent.click(screen.getByRole('tab', { name: 'Iced' }));
    const icedParams = screen.getByRole('region', { name: /Drink parameters/i });
    fireEvent.click(within(icedParams).getByRole('button', { name: /Espresso/i }));
    const espressoDialog = screen.getByRole('dialog', { name: 'Adjust Espresso' });
    fireEvent.click(within(espressoDialog).getByRole('button', { name: '72g' }));
    fireEvent.click(within(espressoDialog).getByRole('button', { name: 'Close' }));
    expect(screen.getByText('20 oz+ / Split into 2 cups')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Reset$/i }));
    fireEvent.click(screen.getByRole('button', { name: /Confirm/i }));
    expect(useDialedStore.getState().drinks.americano.recipe.shot_count).toBe(2);
    expect(useDialedStore.getState().drinks.americano.recipe.mode).toBe('hot');
    expect(useDialedStore.getState().drinks.americano.recipe.espresso_g).toBeUndefined();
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

  test('MixHomePage displays live espresso grams, effective ratio, and cup summary instead of shot count', () => {
    const latte = useDialedStore.getState().drinks['cafe-latte'].recipe;
    useDialedStore.getState().updateDrinkRecipe('cafe-latte', {
      ...latte,
      lock_mode: 'cup',
      cup_size_oz: 16,
    });

    window.location.hash = '#/mix';
    render(<App />);

    const latteCard = screen.getByRole('button', { name: /Cafe Latte/i });
    expect(latteCard).toHaveTextContent(/93g · 1:3\.3 · 16 oz/i);
    expect(latteCard).not.toHaveTextContent(/5 shots/i);
  });

  test('Mix 8 oz Hot Cafe Latte in Fit to Cup with 36g espresso shows 168g milk, 1:4.7, Milkier cue, and MixHome summary', () => {
    window.location.hash = '#/mix/cafe-latte';
    render(<App />);

    fireEvent.click(screen.getByRole('tab', { name: 'Fit to Cup' }));
    fireEvent.click(screen.getByRole('button', { name: '8 oz' }));

    const paramsRegion = screen.getByRole('region', { name: /Drink parameters/i });
    expect(screen.getByText('Milkier')).toBeInTheDocument();
    expect(within(paramsRegion).getByRole('button', { name: /Espresso/i })).toHaveTextContent('36g');
    expect(within(paramsRegion).getByRole('button', { name: /Ratio/i })).toHaveTextContent('1:4.7');
    expect(screen.getByRole('button', { name: /Steamed Milk/i })).toHaveTextContent('+168g/ml');

    fireEvent.click(screen.getByRole('button', { name: 'Back to Mix' }));
    const latteCard = screen.getByRole('button', { name: /Cafe Latte/i });
    expect(latteCard).toHaveTextContent('36g · 1:4.7 · 8 oz');
  });

  test('Ratio tile in Fit to Cup back-solves espresso_g, Scale espresso to cup sets 47g, and Ice/Syrup Auto resets overrides', async () => {
    window.location.hash = '#/mix/cafe-latte';
    const latteRender = render(<App />);

    fireEvent.click(screen.getByRole('tab', { name: 'Fit to Cup' }));
    fireEvent.click(screen.getByRole('button', { name: '8 oz' }));

    fireEvent.click(screen.getByRole('button', { name: /Ratio/i }));
    const ratioDialog = screen.getByRole('dialog', { name: 'Adjust Ratio' });
    expect(ratioDialog).toHaveTextContent('Adjusts espresso to keep cup full');

    fireEvent.change(within(ratioDialog).getByRole('slider', { name: /Brew ratio/i }), {
      target: { value: '2.5' },
    });
    expect(useDialedStore.getState().drinks['cafe-latte'].recipe.espresso_g).toBe(58);
    expect(useDialedStore.getState().drinks['cafe-latte'].recipe.ratio_override).toBeUndefined();
    fireEvent.click(within(ratioDialog).getByRole('button', { name: 'Close' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Adjust Ratio' })).not.toBeInTheDocument();
    });

    const paramsRegion = screen.getByRole('region', { name: /Drink parameters/i });
    fireEvent.click(within(paramsRegion).getByRole('button', { name: /Espresso/i }));
    const espressoDialog = screen.getByRole('dialog', { name: 'Adjust Espresso' });
    fireEvent.click(within(espressoDialog).getByRole('button', { name: /Scale espresso to cup/i }));
    expect(useDialedStore.getState().drinks['cafe-latte'].recipe.espresso_g).toBe(47);
    latteRender.unmount();

    window.location.hash = '#/mix/iced-shaken-espresso';
    render(<App />);

    const shakenParams = screen.getByRole('region', { name: /Drink parameters/i });
    fireEvent.click(within(shakenParams).getByRole('button', { name: /Ice/i }));
    const iceDialog = screen.getByRole('dialog', { name: 'Adjust Ice' });
    fireEvent.click(within(iceDialog).getByRole('button', { name: '140g' }));
    expect(useDialedStore.getState().drinks['iced-shaken-espresso'].recipe.ice_g).toBe(140);
    fireEvent.click(within(iceDialog).getByRole('button', { name: 'Auto' }));
    expect(useDialedStore.getState().drinks['iced-shaken-espresso'].recipe.ice_g).toBeNull();
    fireEvent.click(within(iceDialog).getByRole('button', { name: 'Close' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Adjust Ice' })).not.toBeInTheDocument();
    });

    fireEvent.click(within(shakenParams).getByRole('button', { name: /Syrup/i }));
    const syrupDialog = screen.getByRole('dialog', { name: 'Adjust Syrup' });
    fireEvent.click(within(syrupDialog).getByRole('button', { name: '24g' }));
    expect(useDialedStore.getState().drinks['iced-shaken-espresso'].recipe.syrup_g).toBe(24);
    fireEvent.click(within(syrupDialog).getByRole('button', { name: 'Auto' }));
    expect(useDialedStore.getState().drinks['iced-shaken-espresso'].recipe.syrup_g).toBeNull();
  });

  test('Use My Espresso Yield pulls live Espresso recipe yield into Mix drink', () => {
    const espressoRecipe = useDialedStore.getState().methods.espresso.recipe;
    useDialedStore.getState().updateMethodRecipe('espresso', {
      ...espressoRecipe,
      dose_g: 20,
      ratio: 2.2,
    });

    window.location.hash = '#/mix/cafe-latte';
    render(<App />);

    const paramsRegion = screen.getByRole('region', { name: /Drink parameters/i });
    fireEvent.click(within(paramsRegion).getByRole('button', { name: /Espresso/i }));
    const dialog = screen.getByRole('dialog', { name: 'Adjust Espresso' });
    const useYieldBtn = within(dialog).getByRole('button', { name: /Use My Espresso Yield/i });
    expect(useYieldBtn).toHaveTextContent('44g from your Espresso recipe');
    fireEvent.click(useYieldBtn);

    expect(useDialedStore.getState().drinks['cafe-latte'].recipe.espresso_g).toBe(44);
  });

  test('Switching EN -> ID in SettingsSheet updates nav, Brew Home, Cheatsheet, Troubleshoot, and Mix without reload', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Open settings/i }));
    const settingsDialog = screen.getByRole('dialog', { name: 'Settings' });
    fireEvent.click(within(settingsDialog).getByRole('tab', { name: 'ID' }));
    expect(document.documentElement.lang).toBe('id');

    const idSettingsDialog = screen.getByRole('dialog', { name: 'Pengaturan' });
    expect(idSettingsDialog).toHaveTextContent('Referensi kalibrasi perkiraan');
    fireEvent.click(within(idSettingsDialog).getByRole('button', { name: 'Tutup' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Pengaturan' })).not.toBeInTheDocument();
    });

    const nav = screen.getByRole('navigation', { name: 'Navigasi utama' });
    expect(within(nav).getByRole('link', { name: 'Seduh' })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Racik' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Buka pengaturan' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Hot V60/i }));
    expect(screen.getByRole('button', { name: 'Mulai Seduh' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tambah Biji' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pilih Preset' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Diagnosis' }));
    const troubleshootDialog = screen.getByRole('dialog', { name: 'Diagnosis Rasa' });
    expect(within(troubleshootDialog).getByText('Terlalu Asam')).toBeInTheDocument();
    fireEvent.click(within(troubleshootDialog).getByRole('button', { name: 'Tutup' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Diagnosis Rasa' })).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Kembali ke Beranda' }));
    const brewHomeNav = screen.getByRole('navigation', { name: 'Navigasi utama' });
    fireEvent.click(within(brewHomeNav).getByRole('link', { name: 'Racik' }));

    const latteCard = screen.getByRole('button', { name: /Cafe Latte/i });
    expect(latteCard).toHaveTextContent('Panas / Dingin');
    fireEvent.click(latteCard);

    expect(screen.getByText('Total Minuman')).toBeInTheDocument();
    expect(screen.getByText('Langkah Racik')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Diagnosis' })).toBeInTheDocument();
  });

  test('Post-Brew Tasting -> Fix in Troubleshoot wires highlightedSymptomId inside data-theme="brew" in App', async () => {
    window.location.hash = '#/brew/hot-v60/timer';
    const hotRender = render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Start Brew/i }));
    fireEvent.click(screen.getByRole('button', { name: /Finish Brew/i }));
    fireEvent.click(screen.getByRole('button', { name: /\+ Tag SCA Notes/i }));

    const wheelDialog = screen.getByRole('dialog', { name: /Cup Tasting Notes/i });
    fireEvent.change(within(wheelDialog).getByPlaceholderText(/Search flavors/i), {
      target: { value: 'Acetic' },
    });
    fireEvent.click(within(wheelDialog).getByRole('button', { name: /Acetic Acid/i }));
    fireEvent.click(within(wheelDialog).getByRole('button', { name: 'Done' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /Cup Tasting Notes/i })).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Fix in Troubleshoot/i }));
    const troubleshootDialog = screen.getByRole('dialog', { name: 'Troubleshoot' });
    expect(troubleshootDialog.closest('[data-theme="brew"]')).not.toBeNull();
    const cards = troubleshootDialog.querySelectorAll('article');
    expect(cards[0]).toHaveTextContent('From tasting notes');
    expect(cards[0]).toHaveTextContent('Too Sour / Acidic');
    hotRender.unmount();

    window.location.hash = '#/brew/espresso/timer';
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Start Shot/i }));
    fireEvent.click(screen.getByRole('button', { name: /Stop Shot/i }));
    fireEvent.click(screen.getByRole('button', { name: /\+ Tag SCA Notes/i }));

    const espressoWheel = screen.getByRole('dialog', { name: /Cup Tasting Notes/i });
    fireEvent.change(within(espressoWheel).getByPlaceholderText(/Search flavors/i), {
      target: { value: 'Acetic' },
    });
    fireEvent.click(within(espressoWheel).getByRole('button', { name: /Acetic Acid/i }));
    fireEvent.change(within(espressoWheel).getByPlaceholderText(/Search flavors/i), {
      target: { value: 'Bitter' },
    });
    fireEvent.click(within(espressoWheel).getByRole('button', { name: /^Bitter$/i }));
    fireEvent.click(within(espressoWheel).getByRole('button', { name: 'Done' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /Cup Tasting Notes/i })).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Fix in Troubleshoot/i }));
    const espressoTroubleshoot = screen.getByRole('dialog', { name: 'Troubleshoot' });
    expect(espressoTroubleshoot.closest('[data-theme="brew"]')).not.toBeNull();
    const espressoCards = espressoTroubleshoot.querySelectorAll('article');
    expect(espressoCards[0]).toHaveTextContent('From tasting notes');
    expect(espressoCards[0]).toHaveTextContent('Sour + Bitter / Channeling');
  });

  test('fit_cup Ratio mode on 12 oz Hot Cafe Latte displays 1:7.4, disables Increase Ratio, and steps down to 1:6.0 first', () => {
    window.location.hash = '#/mix/cafe-latte';
    render(<App />);

    fireEvent.click(screen.getByRole('tab', { name: 'Fit to Cup' }));
    const paramsRegion = screen.getByRole('region', { name: /Drink parameters/i });
    fireEvent.click(within(paramsRegion).getByRole('button', { name: /Ratio/i }));

    const ratioDialog = screen.getByRole('dialog', { name: 'Adjust Ratio' });
    expect(ratioDialog).toHaveTextContent('1:7.4');
    const slider = within(ratioDialog).getByRole('slider', { name: /Brew ratio/i });
    expect(slider).toHaveValue('6');
    expect(slider).toHaveAttribute('aria-valuetext', '1:7.4');

    const increaseBtn = within(ratioDialog).getByRole('button', { name: 'Increase Ratio' });
    const decreaseBtn = within(ratioDialog).getByRole('button', { name: 'Decrease Ratio' });
    expect(increaseBtn).toBeDisabled();
    expect(decreaseBtn).not.toBeDisabled();

    fireEvent.click(decreaseBtn);
    expect(useDialedStore.getState().drinks['cafe-latte'].recipe.espresso_g).toBe(43);
    expect(ratioDialog).toHaveTextContent('1:6.0');
    expect(within(ratioDialog).getByRole('button', { name: 'Increase Ratio' })).toBeDisabled();
  });

  test('Legacy lock_mode cup compatibility clamps espresso_g to <=90g on 16 oz Latte and keeps Cortado ratio_locked', () => {
    const latte = useDialedStore.getState().drinks['cafe-latte'].recipe;
    useDialedStore.getState().updateDrinkRecipe('cafe-latte', {
      ...latte,
      lock_mode: 'cup',
      cup_size_oz: 16,
      espresso_g: undefined,
      scale_mode: undefined,
    });

    window.location.hash = '#/mix/cafe-latte';
    const latteRender = render(<App />);

    const paramsRegion = screen.getByRole('region', { name: /Drink parameters/i });
    fireEvent.click(within(paramsRegion).getByRole('button', { name: /Espresso/i }));
    const espressoDialog = screen.getByRole('dialog', { name: 'Adjust Espresso' });
    expect(espressoDialog).toHaveTextContent('90g');
    fireEvent.click(within(espressoDialog).getByRole('button', { name: 'Close' }));

    fireEvent.click(screen.getByRole('button', { name: '16 oz' }));
    expect(useDialedStore.getState().drinks['cafe-latte'].recipe.espresso_g).toBe(90);
    latteRender.unmount();

    const cortado = useDialedStore.getState().drinks.cortado.recipe;
    useDialedStore.getState().updateDrinkRecipe('cortado', {
      ...cortado,
      lock_mode: 'cup',
      cup_size_oz: 8,
      espresso_g: undefined,
      scale_mode: undefined,
    });

    window.location.hash = '#/mix/cortado';
    render(<App />);
    expect(screen.getByRole('tab', { name: 'Ratio-Locked' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByRole('group', { name: 'Cup Size' })).not.toBeInTheDocument();
  });

  test('App closes sheets on navigation while preserving UndoToast, guards Science/Settings overlap, and localizes Generic microns', async () => {
    window.location.hash = '#/brew/hot-v60';
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Troubleshoot/i }));
    const dialog = screen.getByRole('dialog', { name: /Troubleshoot/i });
    fireEvent.click(within(dialog).getAllByRole('button', { name: /Grind -3 clicks/i })[0]);

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /Troubleshoot/i })).not.toBeInTheDocument();
    });
    expect(screen.getByRole('status')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Back to Brew Home' }));
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Open settings/i }));
    const settingsDialog = screen.getByRole('dialog', { name: 'Settings' });
    fireEvent.click(within(settingsDialog).getByRole('tab', { name: 'ID' }));
    expect(document.documentElement.lang).toBe('id');

    const idSettings = screen.getByRole('dialog', { name: 'Pengaturan' });
    fireEvent.click(within(idSettings).getByRole('button', { name: /Umum \(µm saja\)/i }));
    expect(screen.getByRole('button', { name: 'Buka pengaturan' })).toHaveTextContent('Mikron · °C');

    fireEvent.click(within(idSettings).getByRole('button', { name: /Sains & Sumber/i }));
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(screen.getByRole('dialog', { name: /Sains & Sumber/i })).toBeInTheDocument();
  });
});
