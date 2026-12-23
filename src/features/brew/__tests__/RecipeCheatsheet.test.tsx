import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { BrewHomePage } from '../BrewHomePage';
import { RecipeCheatsheetPage } from '../RecipeCheatsheetPage';
import { getMethodTroubleshootSymptoms } from '../../../engine/troubleshootEngine';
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

function renderBrewRoutes(
  initialRoute = '/',
  handlers?: {
    onOpenSettings?: () => void;
    onOpenTroubleshoot?: (methodId: BrewMethodId) => void;
  },
) {
  const onOpenSettings = handlers?.onOpenSettings ?? vi.fn();
  const onOpenTroubleshoot = handlers?.onOpenTroubleshoot ?? vi.fn();

  return {
    onOpenSettings,
    onOpenTroubleshoot,
    ...render(
      <MemoryRouter initialEntries={[initialRoute]}>
        <Routes>
          <Route path="/" element={<BrewHomePage onOpenSettings={onOpenSettings} />} />
          <Route
            path="/brew/:methodId"
            element={<RecipeCheatsheetPage onOpenTroubleshoot={onOpenTroubleshoot} />}
          />
          <Route path="/brew/:methodId/timer" element={<div>Timer Route</div>} />
        </Routes>
      </MemoryRouter>,
    ),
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

describe('BrewHomePage & RecipeCheatsheetPage (Task 8)', () => {
  beforeEach(() => {
    installMockStorage();
    useDialedStore.getState().hydrateFromStorage();
    mockMatchMedia(false);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  test('tapping Japanese Iced V60 on BrewHomePage opens /brew/japanese-iced-v60 with 20g, 1:13.5, 170g hot water, and 100g server ice', () => {
    const { container } = renderBrewRoutes('/');

    const refractLayers = container.querySelectorAll('.liquid-refract');
    expect(refractLayers).toHaveLength(1);
    expect(refractLayers[0].closest('button')).toHaveTextContent(/Hot V60/i);
    expect(refractLayers[0].closest('[aria-hidden="true"]')).not.toBeNull();
    expect(refractLayers[0].textContent).toBe('');

    fireEvent.click(screen.getByRole('button', { name: /Japanese Iced V60/i }));

    expect(screen.getByRole('heading', { name: 'Japanese Iced V60' })).toBeInTheDocument();
    expect(screen.getByText('20g')).toBeInTheDocument();
    expect(screen.getByText('1:13.5')).toBeInTheDocument();
    expect(screen.getByText(/170g\s*hot water/i)).toBeInTheDocument();
    expect(screen.getByText(/100g\s*server ice/i)).toBeInTheDocument();
  });

  test('tapping Dose tile opens ParameterAdjusterSheet with 48px −/+ steppers and updates pour targets live', () => {
    renderBrewRoutes('/brew/hot-v60');

    expect(screen.getAllByText('255g').length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('button', { name: /Dose/i }));

    const dialog = screen.getByRole('dialog', { name: /Adjust Dose/i });
    const minusBtn = within(dialog).getByRole('button', { name: /Decrease Dose/i });
    const plusBtn = within(dialog).getByRole('button', { name: /Increase Dose/i });

    expect(minusBtn.className).toMatch(/min-h-\[48px\]|h-12/);
    expect(minusBtn.className).toMatch(/min-w-\[48px\]|w-12/);
    expect(plusBtn.className).toMatch(/min-h-\[48px\]|h-12/);
    expect(plusBtn.className).toMatch(/min-w-\[48px\]|w-12/);

    fireEvent.click(plusBtn);

    expect(useDialedStore.getState().methods['hot-v60'].recipe.dose_g).toBe(17.5);
    expect(screen.getAllByText('263g').length).toBeGreaterThanOrEqual(1);
  });

  test('switching Ice First / Ice Last and adjusting Ice Split updates store and rendered labels', () => {
    renderBrewRoutes('/brew/japanese-iced-v60');

    const iceFirstTab = screen.getByRole('tab', { name: 'Ice First' });
    const iceLastTab = screen.getByRole('tab', { name: 'Ice Last' });
    expect(iceLastTab).toHaveAttribute('aria-selected', 'true');

    fireEvent.click(iceFirstTab);
    expect(iceFirstTab).toHaveAttribute('aria-selected', 'true');
    expect(
      useDialedStore.getState().methods['japanese-iced-v60'].recipe.ice_config?.placement,
    ).toBe('ice_first');
    expect(screen.getByText(/Add 100g ice to server before brewing/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Ice Split/i }));

    const iceDialog = screen.getByRole('dialog', { name: /Hot \/ Ice Split/i });
    const increaseHotPct = within(iceDialog).getByRole('button', {
      name: /Increase Hot Water %/i,
    });
    const increaseServingIce = within(iceDialog).getByRole('button', {
      name: /Increase Serving Glass Ice/i,
    });

    fireEvent.click(increaseHotPct);
    fireEvent.click(increaseServingIce);

    const iceConfig = useDialedStore.getState().methods['japanese-iced-v60'].recipe.ice_config;
    expect(iceConfig?.hot_water_pct).toBe(64);
    expect(iceConfig?.server_ice_pct).toBe(36);
    expect(iceConfig?.serving_ice_g).toBe(110);
  });

  test('under temp_unit F, Temp tile renders °F while store keeps water_temp_c in °C', () => {
    useDialedStore.getState().updatePreferences({ temp_unit: 'F' });
    renderBrewRoutes('/brew/hot-v60');

    const paramsRegion = screen.getByRole('region', { name: 'Recipe parameters' });
    const tempTile = within(paramsRegion).getByRole('button', { name: /Temp/i });
    expect(tempTile).toHaveTextContent('199°F');
    expect(useDialedStore.getState().methods['hot-v60'].recipe.water_temp_c).toBe(93);

    fireEvent.click(tempTile);
    const dialog = screen.getByRole('dialog', { name: /Adjust Temp/i });
    expect(dialog).toHaveTextContent('199°F');

    fireEvent.click(within(dialog).getByRole('button', { name: /Increase Temp/i }));

    expect(useDialedStore.getState().methods['hot-v60'].recipe.water_temp_c).toBe(94);
    expect(within(paramsRegion).getByRole('button', { name: /Temp/i })).toHaveTextContent(
      '201°F',
    );
  });

  test('Espresso cheatsheet renders shot sizes and styles; tapping Turbo updates window to 15–22s and grind to 1.2.0', () => {
    renderBrewRoutes('/brew/espresso');

    for (const label of ['Single', 'Double', 'Quad', 'Ristretto', 'Normale', 'Lungo', 'Turbo']) {
      expect(screen.getByRole('tab', { name: label })).toBeInTheDocument();
    }

    fireEvent.click(screen.getByRole('tab', { name: 'Turbo' }));

    expect(screen.getByText('15–22s')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Grind/i })).toHaveTextContent('1.2.0');
    expect(screen.getByText('45g')).toBeInTheDocument();
    expect(useDialedStore.getState().methods.espresso.recipe.grind_microns).toBe(350);
    expect(useDialedStore.getState().methods.espresso.recipe.pre_infusion_s).toBe(0);
  });

  test('tapping Reset restores defaults and clears dial-in note', () => {
    const firstSymptom = getMethodTroubleshootSymptoms(
      useDialedStore.getState().methods['hot-v60'].recipe,
      'timemore-c5-esp',
      null,
    )[0];
    useDialedStore
      .getState()
      .applyMethodTroubleshoot('hot-v60', firstSymptom.fixes[0], firstSymptom.title);

    const modified = {
      ...useDialedStore.getState().methods['hot-v60'].recipe,
      dose_g: 22,
    };
    useDialedStore.getState().updateMethodRecipe('hot-v60', modified);

    renderBrewRoutes('/brew/hot-v60');

    expect(screen.getByText('22g')).toBeInTheDocument();
    expect(screen.getByText(/Too sour/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Reset/i }));
    fireEvent.click(screen.getByRole('button', { name: /Confirm/i }));

    expect(screen.getByText('17g')).toBeInTheDocument();
    expect(useDialedStore.getState().methods['hot-v60'].recipe.dose_g).toBe(17);
    expect(useDialedStore.getState().methods['hot-v60'].meta.dial_in_note).toBe('');
    expect(screen.queryByText(/Too sour/i)).not.toBeInTheDocument();
  });

  test('Grind adjuster uses intersection bounds, notes Approximate reference, and wraps At grinder limit outside tabular-nums', () => {
    useDialedStore.getState().updatePreferences({ grinder_id: 'niche-zero' });
    const recipe = useDialedStore.getState().methods['hot-v60'].recipe;
    useDialedStore.getState().updateMethodRecipe('hot-v60', { ...recipe, grind_microns: 900 });

    renderBrewRoutes('/brew/hot-v60');

    const grindTile = screen.getByRole('button', { name: /Grind/i });
    expect(grindTile).toHaveTextContent(/At grinder limit/i);

    const micronsSpan = within(grindTile).getByText('900 µm');
    expect(micronsSpan).toHaveClass('tabular-nums');
    const limitSpan = within(grindTile).getByText(/At grinder limit/i);
    expect(limitSpan).not.toHaveClass('tabular-nums');
    expect(limitSpan.parentElement).toHaveClass('flex-wrap');
    expect(limitSpan.parentElement).not.toHaveClass('tabular-nums');

    fireEvent.click(grindTile);
    const dialog = screen.getByRole('dialog', { name: /Adjust Grind/i });
    expect(dialog).toHaveTextContent(/Approximate reference/i);

    const slider = within(dialog).getByRole('slider');
    expect(slider).toHaveAttribute('min', '350');
    expect(slider).toHaveAttribute('max', '780');
  });

  test('SegmentedPill exposes tabIndex 0 on first option when Espresso style is custom', () => {
    renderBrewRoutes('/brew/espresso');

    fireEvent.click(screen.getByRole('button', { name: /Ratio/i }));
    const ratioDialog = screen.getByRole('dialog', { name: /Adjust Ratio/i });
    fireEvent.click(within(ratioDialog).getByRole('button', { name: /Increase Ratio/i }));

    expect(useDialedStore.getState().methods.espresso.recipe.style).toBe('custom');

    const ristrettoTab = screen.getByRole('tab', { name: 'Ristretto' });
    const normaleTab = screen.getByRole('tab', { name: 'Normale' });
    expect(ristrettoTab).toHaveAttribute('aria-selected', 'false');
    expect(ristrettoTab).toHaveAttribute('tabindex', '0');
    expect(normaleTab).toHaveAttribute('tabindex', '-1');
  });

  test('Espresso dose_g set to 20g unselects Double, shows Custom on home, and tapping Double restores 18g', () => {
    const { unmount } = renderBrewRoutes('/brew/espresso');

    const doubleTab = screen.getByRole('tab', { name: 'Double' });
    expect(doubleTab).toHaveAttribute('aria-selected', 'true');

    fireEvent.click(screen.getByRole('button', { name: /Dose/i }));
    const doseDialog = screen.getByRole('dialog', { name: /Adjust Dose/i });
    const preset20 = within(doseDialog).getByRole('button', { name: '20g' });
    expect(preset20.className).toContain('min-w-[44px]');
    fireEvent.click(preset20);

    expect(useDialedStore.getState().methods.espresso.recipe.dose_g).toBe(20);
    expect(screen.getByRole('tab', { name: 'Double' })).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByRole('tab', { name: 'Single' })).toHaveAttribute('tabindex', '0');

    fireEvent.click(within(doseDialog).getByRole('button', { name: 'Close' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Double' }));

    expect(useDialedStore.getState().methods.espresso.recipe.dose_g).toBe(18);
    expect(screen.getByRole('tab', { name: 'Double' })).toHaveAttribute('aria-selected', 'true');

    const paramsRegion = screen.getByRole('region', { name: 'Recipe parameters' });
    fireEvent.click(within(paramsRegion).getByRole('button', { name: /Dose/i }));
    fireEvent.click(within(screen.getByRole('dialog', { name: /Adjust Dose/i })).getByRole('button', { name: '20g' }));
    unmount();

    renderBrewRoutes('/');
    const espressoCard = screen.getByRole('button', { name: /Espresso/i });
    expect(espressoCard).toHaveTextContent(/Custom\s*·\s*Normale/i);
  });
});
