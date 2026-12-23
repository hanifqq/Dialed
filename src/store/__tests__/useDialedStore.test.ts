import { beforeEach, describe, expect, it } from 'vitest';
import { createDefaultState } from '../../engine/defaults';
import { getMethodTroubleshootSymptoms } from '../../engine/troubleshootEngine';
import {
  loadPersistedState,
  STORAGE_KEY,
  type StorageAdapter,
} from '../storageAdapter';
import { useDialedStore } from '../useDialedStore';

function createMemoryStorage(initial: Record<string, string> = {}): StorageAdapter {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

describe('loadPersistedState', () => {
  it('returns default state when storage contains corrupt JSON', () => {
    const adapter = createMemoryStorage({ [STORAGE_KEY]: '{bad' });
    const loaded = loadPersistedState(adapter);
    const defaults = createDefaultState();

    expect(loaded.version).toBe(1);
    expect(loaded.methods['hot-v60'].recipe).toEqual(defaults.methods['hot-v60'].recipe);
    expect(loaded.preferences).toEqual(defaults.preferences);
  });

  it('returns default state when storage contains wrong version JSON', () => {
    const adapter = createMemoryStorage({ [STORAGE_KEY]: '{"version":99}' });
    const loaded = loadPersistedState(adapter);
    const defaults = createDefaultState();

    expect(loaded.version).toBe(1);
    expect(loaded.methods.espresso.recipe).toEqual(defaults.methods.espresso.recipe);
    expect(loaded.drinks.americano.recipe).toEqual(defaults.drinks.americano.recipe);
  });

  it('returns default state when preferences contain unknown grinder_id or invalid theme', () => {
    const badGrinder = createDefaultState();
    (badGrinder.preferences as unknown as Record<string, unknown>).grinder_id = 'unknown-grinder';
    expect(
      loadPersistedState(createMemoryStorage({ [STORAGE_KEY]: JSON.stringify(badGrinder) }))
        .preferences.grinder_id,
    ).toBe('timemore-c5-esp');

    const badTheme = createDefaultState();
    (badTheme.preferences as unknown as Record<string, unknown>).theme = 'neon';
    expect(
      loadPersistedState(createMemoryStorage({ [STORAGE_KEY]: JSON.stringify(badTheme) }))
        .preferences.theme,
    ).toBe('system');
  });
});

describe('useDialedStore', () => {
  beforeEach(() => {
    const backing = new Map<string, string>();
    const mockLocalStorage: Storage = {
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
    Object.defineProperty(window, 'localStorage', {
      value: mockLocalStorage,
      configurable: true,
      writable: true,
    });
    useDialedStore.getState().hydrateFromStorage();
  });

  it('saves updates synchronously to dialed:v1 excluding undoToast', () => {
    const store = useDialedStore.getState();
    const current = store.methods['hot-v60'].recipe;
    store.updateMethodRecipe('hot-v60', { ...current, dose_g: 18.5 });

    const raw = window.localStorage.getItem(STORAGE_KEY);
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw!);
    expect(parsed.version).toBe(1);
    expect(parsed.methods['hot-v60'].recipe.dose_g).toBe(18.5);
    expect('undoToast' in parsed).toBe(false);
  });

  it('preserves hot-v60 grind_microns when switching grinder_id back and forth', () => {
    const store = useDialedStore.getState();
    const current = store.methods['hot-v60'].recipe;
    store.updateMethodRecipe('hot-v60', { ...current, grind_microns: 950 });

    store.updatePreferences({ grinder_id: 'niche-zero' });
    expect(useDialedStore.getState().methods['hot-v60'].recipe.grind_microns).toBe(950);

    store.updatePreferences({ grinder_id: 'timemore-c5-esp' });
    expect(useDialedStore.getState().methods['hot-v60'].recipe.grind_microns).toBe(950);
  });

  it('populates undoToast on troubleshoot fix and restores exact recipe and note on undo', () => {
    const beforeRecipe = structuredClone(useDialedStore.getState().methods['hot-v60'].recipe);
    const beforeNote = useDialedStore.getState().methods['hot-v60'].meta.dial_in_note;
    const symptoms = getMethodTroubleshootSymptoms(beforeRecipe, 'timemore-c5-esp', null);
    const sourSymptom = symptoms.find((s) => s.id === 'hot-v60-too-sour')!;
    const grindFix = sourSymptom.fixes[0];

    useDialedStore
      .getState()
      .applyMethodTroubleshoot('hot-v60', grindFix, sourSymptom.title);

    const afterFix = useDialedStore.getState();
    expect(afterFix.methods['hot-v60'].recipe.grind_microns).not.toBe(
      beforeRecipe.grind_microns,
    );
    expect(afterFix.methods['hot-v60'].meta.dial_in_note).not.toBe('');
    expect(afterFix.undoToast).not.toBeNull();
    expect(afterFix.undoToast?.target).toEqual({ type: 'method', id: 'hot-v60' });

    const raw = window.localStorage.getItem(STORAGE_KEY);
    expect(JSON.parse(raw!).undoToast).toBeUndefined();

    useDialedStore.getState().undoLastTroubleshoot();

    const afterUndo = useDialedStore.getState();
    expect(afterUndo.methods['hot-v60'].recipe).toEqual(beforeRecipe);
    expect(afterUndo.methods['hot-v60'].meta.dial_in_note).toBe(beforeNote);
    expect(afterUndo.undoToast).toBeNull();
  });

  it('resets method recipe to defaults and clears dial_in_note and last_recorded_time_s', () => {
    const store = useDialedStore.getState();
    const defaults = createDefaultState();
    const modified = {
      ...store.methods['hot-v60'].recipe,
      dose_g: 22,
      grind_microns: 800,
    };
    store.updateMethodRecipe('hot-v60', modified);
    store.recordBrewTime('hot-v60', 162);

    const symptoms = getMethodTroubleshootSymptoms(modified, 'timemore-c5-esp', 162);
    store.applyMethodTroubleshoot('hot-v60', symptoms[0].fixes[0], symptoms[0].title);

    useDialedStore.getState().resetMethod('hot-v60');

    const resetState = useDialedStore.getState().methods['hot-v60'];
    expect(resetState.recipe).toEqual(defaults.methods['hot-v60'].recipe);
    expect(resetState.meta.dial_in_note).toBe('');
    expect(resetState.meta.last_recorded_time_s).toBeNull();
  });
});
