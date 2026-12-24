import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { PresetsSheet } from '../PresetsSheet';
import { useDialedStore } from '../../../store/useDialedStore';

function mockMatchMedia() {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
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

describe('PresetsSheet (Task 5)', () => {
  beforeEach(() => {
    installMockStorage();
    useDialedStore.getState().hydrateFromStorage();
    useDialedStore.getState().updatePreferences({ language: 'en' });
    mockMatchMedia();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  test('renders built-in presets, loads Tetsu Kasuya 4:6 into store, and closes sheet', () => {
    const onClose = vi.fn();
    render(
      <PresetsSheet
        open={true}
        methodId="hot-v60"
        currentPresetId="dialed-hot-v60"
        onClose={onClose}
      />,
    );

    const dialog = screen.getByRole('dialog', { name: 'Brew Presets' });
    expect(dialog.querySelector('.liquid-refract')).toBeNull();

    expect(within(dialog).getByText('Tetsu Kasuya 4:6')).toBeInTheDocument();
    expect(within(dialog).getByText('James Hoffmann 1-Cup V60')).toBeInTheDocument();
    expect(within(dialog).getByText('Lance Hedrick 1-2-1')).toBeInTheDocument();

    const kasuyaBtn = within(dialog).getByRole('button', { name: /Tetsu Kasuya 4:6/i });
    expect(kasuyaBtn.className).toContain('min-h-[44px]');
    fireEvent.click(kasuyaBtn);

    const recipe = useDialedStore.getState().methods['hot-v60'].recipe;
    expect(recipe.preset_id).toBe('kasuya-4-6');
    expect(recipe.dose_g).toBe(20);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('saves custom preset Mikael Jasin V60, reloads it after recipe changes, and deletes with inline confirm', () => {
    const onClose = vi.fn();
    const currentRecipe = useDialedStore.getState().methods['hot-v60'].recipe;
    useDialedStore.getState().updateMethodRecipe('hot-v60', {
      ...currentRecipe,
      dose_g: 18.5,
      water_temp_c: 94,
    });

    const { rerender } = render(
      <PresetsSheet
        open={true}
        methodId="hot-v60"
        currentPresetId={currentRecipe.preset_id}
        onClose={onClose}
      />,
    );

    const dialog = screen.getByRole('dialog', { name: 'Brew Presets' });
    const nameInput = within(dialog).getByPlaceholderText(
      'e.g. Mikael Jasin V60, Muhammad Aga V60',
    );
    const noteInput = within(dialog).getByLabelText('Note');

    fireEvent.change(nameInput, { target: { value: 'Mikael Jasin V60' } });
    fireEvent.change(noteInput, { target: { value: 'Competition sweet clarity' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));

    const savedPresets = useDialedStore.getState().custom_presets;
    expect(savedPresets).toHaveLength(1);
    expect(savedPresets[0].name).toBe('Mikael Jasin V60');
    expect(savedPresets[0].note).toBe('Competition sweet clarity');
    expect(within(dialog).getByText('Mikael Jasin V60')).toBeInTheDocument();

    // Change current recipe away, then reload the saved custom preset.
    useDialedStore.getState().updateMethodRecipe('hot-v60', {
      ...useDialedStore.getState().methods['hot-v60'].recipe,
      dose_g: 15,
    });

    rerender(
      <PresetsSheet
        open={true}
        methodId="hot-v60"
        currentPresetId={null}
        onClose={onClose}
      />,
    );

    fireEvent.click(within(dialog).getByRole('button', { name: /^Mikael Jasin V60/i }));
    expect(useDialedStore.getState().methods['hot-v60'].recipe.dose_g).toBe(18.5);
    expect(useDialedStore.getState().methods['hot-v60'].recipe.preset_id).toBe(savedPresets[0].id);
    expect(onClose).toHaveBeenCalledTimes(1);

    // Inline delete confirmation without window.confirm.
    const deleteBtn = within(dialog).getByRole('button', { name: 'Delete Mikael Jasin V60' });
    fireEvent.click(deleteBtn);
    expect(useDialedStore.getState().custom_presets).toHaveLength(1);

    const confirmBtn = within(dialog).getByRole('button', { name: 'Confirm Delete' });
    fireEvent.click(confirmBtn);
    expect(useDialedStore.getState().custom_presets).toHaveLength(0);
    expect(within(dialog).getByText('No custom presets saved yet')).toBeInTheDocument();
  });

  test('disables save form at 20 custom presets and renders localized placeholder in Indonesian', () => {
    for (let i = 0; i < 20; i += 1) {
      useDialedStore.getState().saveCustomPreset('hot-v60', `Preset ${i + 1}`);
    }
    useDialedStore.getState().updatePreferences({ language: 'id' });

    render(
      <PresetsSheet
        open={true}
        methodId="hot-v60"
        currentPresetId={null}
        onClose={vi.fn()}
      />,
    );

    const dialog = screen.getByRole('dialog', { name: 'Preset Seduh' });
    const nameInput = within(dialog).getByPlaceholderText(
      'mis. Mikael Jasin V60, Muhammad Aga V60',
    );
    expect(nameInput).toBeDisabled();
    expect(within(dialog).getByText('Maksimal 20 preset kustom tersimpan')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Simpan' })).toBeDisabled();
  });

  test('resets draft inputs and delete confirmation on close or methodId change', () => {
    useDialedStore.getState().saveCustomPreset('hot-v60', 'Saved V60');

    const { rerender } = render(
      <PresetsSheet
        open={true}
        methodId="hot-v60"
        currentPresetId={null}
        onClose={vi.fn()}
      />,
    );

    const dialog = screen.getByRole('dialog', { name: 'Brew Presets' });
    fireEvent.change(within(dialog).getByLabelText('Preset Name'), {
      target: { value: 'Unsaved Draft' },
    });
    fireEvent.change(within(dialog).getByLabelText('Note'), {
      target: { value: 'Draft note' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete Saved V60' }));
    expect(within(dialog).getByRole('button', { name: 'Confirm Delete' })).toBeInTheDocument();

    // Switching methodId clears form draft and pending delete confirmation.
    rerender(
      <PresetsSheet
        open={true}
        methodId="espresso"
        currentPresetId={null}
        onClose={vi.fn()}
      />,
    );

    expect(within(dialog).getByLabelText('Preset Name')).toHaveValue('');
    expect(within(dialog).getByLabelText('Note')).toHaveValue('');
    expect(within(dialog).queryByRole('button', { name: 'Confirm Delete' })).toBeNull();

    fireEvent.change(within(dialog).getByLabelText('Preset Name'), {
      target: { value: 'Temp Espresso' },
    });
    rerender(
      <PresetsSheet
        open={false}
        methodId="espresso"
        currentPresetId={null}
        onClose={vi.fn()}
      />,
    );
    rerender(
      <PresetsSheet
        open={true}
        methodId="espresso"
        currentPresetId={null}
        onClose={vi.fn()}
      />,
    );

    const reopenedDialog = screen.getByRole('dialog', { name: 'Brew Presets' });
    expect(within(reopenedDialog).getByLabelText('Preset Name')).toHaveValue('');
  });
});
