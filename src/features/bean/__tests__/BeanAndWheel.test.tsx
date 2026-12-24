import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { BeanSheet } from '../BeanSheet';
import { ScaFlavorWheelSheet } from '../ScaFlavorWheelSheet';
import { getTodayLocalIso } from '../../../engine/beanEngine';
import { getBuiltInPresetById } from '../../../engine/presetsEngine';
import { useDialedStore } from '../../../store/useDialedStore';

function mockMatchMedia(reducedMotion = false) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion') ? reducedMotion : false,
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

function expectedIsoDaysAgo(daysAgo: number): string {
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo);
  return getTodayLocalIso(target);
}

describe('BeanSheet & ScaFlavorWheelSheet (Task 5)', () => {
  beforeEach(() => {
    installMockStorage();
    useDialedStore.getState().hydrateFromStorage();
    useDialedStore.getState().updatePreferences({ language: 'en' });
    mockMatchMedia(false);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  test('quick date chip 7d sets local date, renders Peak status and ZHAW citation, and roast level toggles back to null', () => {
    const onClose = vi.fn();
    const onOpenBagWheel = vi.fn();
    render(
      <BeanSheet
        open={true}
        methodId="hot-v60"
        onClose={onClose}
        onOpenBagWheel={onOpenBagWheel}
      />,
    );

    const dialog = screen.getByRole('dialog', { name: 'Bean Profile' });
    expect(dialog.querySelector('.liquid-refract')).toBeNull();

    const nameInput = within(dialog).getByLabelText('Bean Name') as HTMLInputElement;
    expect(nameInput.maxLength).toBe(60);
    fireEvent.change(nameInput, { target: { value: 'Ethiopia Guji' } });

    const lightBtn = within(dialog).getByRole('button', { name: 'Light' });
    fireEvent.click(lightBtn);
    expect(useDialedStore.getState().methods['hot-v60'].meta.bean?.roast_level).toBe('light');
    fireEvent.click(lightBtn);
    expect(useDialedStore.getState().methods['hot-v60'].meta.bean?.roast_level).toBeNull();

    const chip7d = within(dialog).getByRole('button', { name: '7d' });
    expect(chip7d.className).toContain('min-h-[44px]');
    fireEvent.click(chip7d);

    expect(useDialedStore.getState().methods['hot-v60'].meta.bean?.roast_date).toBe(
      expectedIsoDaysAgo(7),
    );
    expect(within(dialog).getByText('Day 7 · Peak')).toBeInTheDocument();
    expect(within(dialog).getByText('Smrke et al., ZHAW 2018; Wang & Lim, 2014')).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Edit notes' }));
    expect(onOpenBagWheel).toHaveBeenCalledTimes(1);
  });

  test('too_fresh filter renders Extend bloom to 60s nudge, applies bloom_duration_s 60 + undoToast, and disables as Applied', () => {
    render(
      <BeanSheet
        open={true}
        methodId="hot-v60"
        onClose={vi.fn()}
        onOpenBagWheel={vi.fn()}
      />,
    );

    const dialog = screen.getByRole('dialog', { name: 'Bean Profile' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Today' }));

    expect(within(dialog).getByText('Day 0 · Too Fresh')).toBeInTheDocument();

    const nudgeBtn = within(dialog).getByRole('button', { name: /Extend bloom to 60s/i });
    expect(nudgeBtn).toBeEnabled();
    fireEvent.click(nudgeBtn);

    const state = useDialedStore.getState();
    expect(state.methods['hot-v60'].recipe.bloom_duration_s).toBe(60);
    expect(state.undoToast).not.toBeNull();
    expect(state.undoToast?.summary).toContain('60s');

    const disabledNudgeBtn = within(dialog).getByRole('button', { name: /Extend bloom to 60s/i });
    expect(disabledNudgeBtn).toBeDisabled();
    expect(disabledNudgeBtn).toHaveTextContent(/Applied/i);
  });

  test('Sync bean copies bean profile to all 3 brew methods with inline confirmation and Clear bean removes it', () => {
    useDialedStore.getState().updateMethodBean('hot-v60', {
      name: 'Aceh Gayo',
      roast_date: expectedIsoDaysAgo(10),
      roast_level: 'medium',
      bag_notes: ['blueberry', 'jasmine'],
    });

    render(
      <BeanSheet
        open={true}
        methodId="hot-v60"
        onClose={vi.fn()}
        onOpenBagWheel={vi.fn()}
      />,
    );

    const dialog = screen.getByRole('dialog', { name: 'Bean Profile' });
    expect(within(dialog).getByText('Blueberry')).toBeInTheDocument();
    expect(within(dialog).getByText('Jasmine')).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: /Sync bean to all methods/i }));

    expect(within(dialog).getByRole('status')).toHaveTextContent(
      'Bean synced to all brew methods',
    );
    const methods = useDialedStore.getState().methods;
    expect(methods['japanese-iced-v60'].meta.bean?.name).toBe('Aceh Gayo');
    expect(methods.espresso.meta.bean?.bag_notes).toEqual(['blueberry', 'jasmine']);

    fireEvent.click(within(dialog).getByRole('button', { name: /Clear bean/i }));
    expect(useDialedStore.getState().methods['hot-v60'].meta.bean).toBeUndefined();
  });

  test('ScaFlavorWheelSheet wheel wedges support click & keyboard Arrow/Home/End, bilingual search, 6-tag cap, and Done save', () => {
    const onSave = vi.fn();
    const onClose = vi.fn();

    render(
      <ScaFlavorWheelSheet
        open={true}
        mode="bag"
        selectedIds={[]}
        onSave={onSave}
        onClose={onClose}
      />,
    );

    const dialog = screen.getByRole('dialog', { name: 'Bag Target Notes (SCA)' });
    expect(dialog.querySelector('.liquid-refract')).toBeNull();

    const radiogroup = within(dialog).getByRole('radiogroup', { name: 'SCA flavor wheel families' });
    const wedges = within(radiogroup).getAllByRole('radio');
    expect(wedges).toHaveLength(9);
    expect(wedges[0]).toHaveAttribute('aria-checked', 'true');
    expect(wedges[0]).toHaveStyle({ transform: 'scale(1.04)' });

    fireEvent.keyDown(wedges[0], { key: 'ArrowRight' });
    expect(wedges[1]).toHaveAttribute('aria-checked', 'true');

    fireEvent.keyDown(wedges[1], { key: 'End' });
    expect(wedges[8]).toHaveAttribute('aria-checked', 'true');
    expect(within(dialog).getByRole('button', { name: 'Jasmine' })).toBeInTheDocument();

    fireEvent.keyDown(wedges[8], { key: 'Home' });
    expect(wedges[0]).toHaveAttribute('aria-checked', 'true');

    fireEvent.click(wedges[7]);
    expect(wedges[7]).toHaveAttribute('aria-checked', 'true');
    expect(within(dialog).getByRole('button', { name: 'Honey' })).toBeInTheDocument();

    const searchInput = within(dialog).getByPlaceholderText('Search flavors (EN / ID)...');
    fireEvent.change(searchInput, { target: { value: 'bluberi' } });
    expect(within(dialog).queryByRole('button', { name: 'All' })).toBeNull();
    expect(within(dialog).getByRole('button', { name: 'Blueberry' })).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Blueberry' }));
    fireEvent.change(searchInput, { target: { value: '' } });

    fireEvent.click(wedges[0]);
    for (const label of ['Blackberry', 'Raspberry', 'Strawberry', 'Raisin', 'Prune']) {
      fireEvent.click(within(dialog).getByRole('button', { name: label }));
    }

    expect(within(dialog).getByText('6/6 selected')).toBeInTheDocument();
    const seventhChip = within(dialog).getByRole('button', { name: 'Coconut' });
    expect(seventhChip).toBeDisabled();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove Prune' }));
    expect(within(dialog).getByText('5/6 selected')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Coconut' })).toBeEnabled();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Done' }));
    expect(onSave).toHaveBeenCalledWith([
      'blueberry',
      'blackberry',
      'raspberry',
      'strawberry',
      'raisin',
    ]);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('ScaFlavorWheelSheet respects reduced motion, shows bilingual subtitles in id mode, and resyncs draftIds on reopen', () => {
    mockMatchMedia(true);
    useDialedStore.getState().updatePreferences({ language: 'id' });

    const onSave = vi.fn();
    const { rerender } = render(
      <ScaFlavorWheelSheet
        open={true}
        mode="tasting"
        selectedIds={['blueberry']}
        onSave={onSave}
        onClose={vi.fn()}
      />,
    );

    const dialog = screen.getByRole('dialog', { name: 'Catatan Rasa Seduhan (SCA)' });
    const activeWedge = within(dialog).getAllByRole('radio')[0];
    expect(activeWedge).toHaveStyle({ transform: 'scale(1)' });

    const blueberryChip = within(dialog).getByRole('button', { name: /^Bluberi/i });
    expect(blueberryChip).toHaveTextContent('Blueberry');
    expect(blueberryChip).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(within(dialog).getByRole('button', { name: /Stroberi/i }));
    expect(within(dialog).getByText('2/6 dipilih')).toBeInTheDocument();

    // Close without saving, then reopen with different saved selectedIds.
    rerender(
      <ScaFlavorWheelSheet
        open={false}
        mode="tasting"
        selectedIds={['jasmine']}
        onSave={onSave}
        onClose={vi.fn()}
      />,
    );
    rerender(
      <ScaFlavorWheelSheet
        open={true}
        mode="tasting"
        selectedIds={['jasmine']}
        onSave={onSave}
        onClose={vi.fn()}
      />,
    );

    const reopenedDialog = screen.getByRole('dialog', { name: 'Catatan Rasa Seduhan (SCA)' });
    expect(within(reopenedDialog).getByText('1/6 dipilih')).toBeInTheDocument();
    expect(within(reopenedDialog).getByRole('button', { name: /Hapus Melati/i })).toBeInTheDocument();
  });

  test('disables Sync bean when method has no bean, preserves external bean updates, and shows Already 120s for Hedrick 1-2-1', () => {
    const { rerender } = render(
      <BeanSheet
        open={true}
        methodId="hot-v60"
        onClose={vi.fn()}
        onOpenBagWheel={vi.fn()}
      />,
    );

    const dialog = screen.getByRole('dialog', { name: 'Bean Profile' });
    const syncBtn = within(dialog).getByRole('button', { name: /Sync bean to all methods/i });
    expect(syncBtn).toBeDisabled();

    // External store update while open must resync name and survive date chip click.
    act(() => {
      useDialedStore.getState().updateMethodBean('hot-v60', {
        name: 'Keramo Natural',
        roast_date: null,
        roast_level: 'light',
        bag_notes: [],
      });
    });

    expect(within(dialog).getByLabelText('Bean Name')).toHaveValue('Keramo Natural');
    expect(within(dialog).getByRole('button', { name: /Sync bean to all methods/i })).toBeEnabled();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Today' }));
    expect(useDialedStore.getState().methods['hot-v60'].meta.bean?.name).toBe('Keramo Natural');

    // Hedrick 1-2-1 uses a 120s bloom, so disabled 60s nudge shows Already 120s rather than Applied.
    act(() => {
      useDialedStore.getState().applyPreset('hot-v60', getBuiltInPresetById('hedrick-121')!);
    });
    const nudgeBtn = within(dialog).getByRole('button', { name: /Extend bloom to 60s/i });
    expect(nudgeBtn).toBeDisabled();
    expect(nudgeBtn).toHaveTextContent(/Already 120s/i);
    expect(nudgeBtn).not.toHaveTextContent(/Applied/i);

    // Switching methodId while open loads the target method bean.
    act(() => {
      useDialedStore.getState().updateMethodBean('espresso', {
        name: 'Brazil Cerrado',
        roast_date: expectedIsoDaysAgo(14),
        roast_level: 'dark',
        bag_notes: [],
      });
    });

    rerender(
      <BeanSheet
        open={true}
        methodId="espresso"
        onClose={vi.fn()}
        onOpenBagWheel={vi.fn()}
      />,
    );
    expect(within(dialog).getByLabelText('Bean Name')).toHaveValue('Brazil Cerrado');
  });
});
