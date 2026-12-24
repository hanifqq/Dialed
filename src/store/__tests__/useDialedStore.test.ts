import { beforeEach, describe, expect, it } from 'vitest';
import { getRoastDateNudges, getTodayLocalIso } from '../../engine/beanEngine';
import { createDefaultState } from '../../engine/defaults';
import { getBuiltInPresetById } from '../../engine/presetsEngine';
import {
  getDrinkTroubleshootSymptoms,
  getMethodTroubleshootSymptoms,
} from '../../engine/troubleshootEngine';
import type { BeanProfile } from '../../engine/types';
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
    expect(loaded.preferences).toEqual({ ...defaults.preferences, language: 'en' });
    expect(loaded.custom_presets).toEqual([]);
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

  it('loads legacy v1 payload lacking all optional v2 fields intact', () => {
    const legacy = createDefaultState();
    legacy.methods['hot-v60'].recipe.dose_g = 19;
    legacy.drinks['cafe-latte'].recipe.shot_count = 1;
    const loaded = loadPersistedState(
      createMemoryStorage({ [STORAGE_KEY]: JSON.stringify(legacy) }),
    );

    expect(loaded.methods['hot-v60'].recipe.dose_g).toBe(19);
    expect(loaded.drinks['cafe-latte'].recipe.shot_count).toBe(1);
    expect(loaded.preferences.language).toBe('en');
    expect(loaded.custom_presets).toEqual([]);
  });

  it('loads valid optional v2 fields intact', () => {
    const v2 = createDefaultState();
    v2.preferences.language = 'id';
    v2.methods['hot-v60'].recipe.bloom_duration_s = 60;
    v2.methods['hot-v60'].meta.bean = {
      name: 'Guji Natural',
      roast_date: '2024-02-29',
      roast_level: 'light',
      bag_notes: ['blueberry', 'jasmine'],
    };
    v2.drinks['cafe-latte'].recipe.espresso_g = 36;
    v2.drinks['cafe-latte'].recipe.scale_mode = 'fit_cup';

    const loaded = loadPersistedState(
      createMemoryStorage({ [STORAGE_KEY]: JSON.stringify(v2) }),
    );
    expect(loaded.preferences.language).toBe('id');
    expect(loaded.methods['hot-v60'].recipe.bloom_duration_s).toBe(60);
    expect(loaded.methods['hot-v60'].meta.bean?.roast_date).toBe('2024-02-29');
    expect(loaded.drinks['cafe-latte'].recipe.scale_mode).toBe('fit_cup');
  });

  it('falls back to defaults when optional v2 fields are invalid', () => {
    const badDate = createDefaultState();
    badDate.methods['hot-v60'].meta.bean = {
      name: 'Test',
      roast_date: '2026-02-31',
      roast_level: 'medium',
      bag_notes: [],
    };
    expect(
      loadPersistedState(createMemoryStorage({ [STORAGE_KEY]: JSON.stringify(badDate) }))
        .methods['hot-v60'].meta.bean,
    ).toBeUndefined();

    const badBloom = createDefaultState();
    (badBloom.methods['hot-v60'].recipe as unknown as Record<string, unknown>).bloom_duration_s = 50;
    expect(
      loadPersistedState(createMemoryStorage({ [STORAGE_KEY]: JSON.stringify(badBloom) }))
        .methods['hot-v60'].recipe.bloom_duration_s,
    ).toBeUndefined();

    const badLang = createDefaultState();
    (badLang.preferences as unknown as Record<string, unknown>).language = 'jp';
    expect(
      loadPersistedState(createMemoryStorage({ [STORAGE_KEY]: JSON.stringify(badLang) }))
        .preferences.language,
    ).toBe('en');
  });

  it('hydrates preferences.language from navigator.language when absent', () => {
    const originalDescriptor = Object.getOwnPropertyDescriptor(window.navigator, 'language');
    try {
      Object.defineProperty(window.navigator, 'language', {
        value: 'id-ID',
        configurable: true,
      });
      const legacy = createDefaultState();
      const loaded = loadPersistedState(
        createMemoryStorage({ [STORAGE_KEY]: JSON.stringify(legacy) }),
      );
      expect(loaded.preferences.language).toBe('id');
    } finally {
      if (originalDescriptor) {
        Object.defineProperty(window.navigator, 'language', originalDescriptor);
      }
    }
  });

  it('validates custom_presets on load and rejects malformed entries', () => {
    const badPresetState = createDefaultState();
    badPresetState.custom_presets = [
      {
        id: 'bad-1',
        method_id: 'hot-v60',
        name: '   ',
        recipe: badPresetState.methods['hot-v60'].recipe,
        created_at: Date.now(),
      },
    ];
    const loadedBad = loadPersistedState(
      createMemoryStorage({ [STORAGE_KEY]: JSON.stringify(badPresetState) }),
    );
    expect(loadedBad.custom_presets).toEqual([]);

    const mismatchState = createDefaultState();
    mismatchState.custom_presets = [
      {
        id: 'bad-2',
        method_id: 'espresso',
        name: 'Mismatched',
        recipe: mismatchState.methods['hot-v60'].recipe,
        created_at: Date.now(),
      },
    ];
    const loadedMismatch = loadPersistedState(
      createMemoryStorage({ [STORAGE_KEY]: JSON.stringify(mismatchState) }),
    );
    expect(loadedMismatch.custom_presets).toEqual([]);

    const mismatchedRecipeId = createDefaultState();
    const icedRecipe = structuredClone(mismatchedRecipeId.methods['japanese-iced-v60'].recipe);
    mismatchedRecipeId.custom_presets = [
      {
        id: 'bad-3',
        method_id: 'hot-v60',
        name: 'Wrong ID',
        recipe: icedRecipe,
        created_at: Date.now(),
      },
    ];
    expect(
      loadPersistedState(
        createMemoryStorage({ [STORAGE_KEY]: JSON.stringify(mismatchedRecipeId) }),
      ).custom_presets,
    ).toEqual([]);

    const missingTemplates = createDefaultState();
    const brokenFilter = structuredClone(missingTemplates.methods['hot-v60'].recipe) as unknown as Record<
      string,
      unknown
    >;
    delete brokenFilter.base_pour_templates;
    missingTemplates.custom_presets = [
      {
        id: 'bad-4',
        method_id: 'hot-v60',
        name: 'No Templates',
        recipe: brokenFilter as unknown as typeof missingTemplates.methods['hot-v60']['recipe'],
        created_at: Date.now(),
      },
    ];
    expect(
      loadPersistedState(
        createMemoryStorage({ [STORAGE_KEY]: JSON.stringify(missingTemplates) }),
      ).custom_presets,
    ).toEqual([]);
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
    expect(resetState.meta.last_tasted_notes).toEqual([]);
  });

  it('updateMethodBean and syncBeanToAllMethods deep-clone bean across all 3 methods', () => {
    const bean: BeanProfile = {
      name: 'Gayo Pantan Musara',
      roast_date: getTodayLocalIso(),
      roast_level: 'light',
      bag_notes: ['blueberry', 'jasmine', 'honey'],
    };

    useDialedStore.getState().updateMethodBean('hot-v60', bean);
    useDialedStore.getState().syncBeanToAllMethods('hot-v60');

    const afterSync = useDialedStore.getState().methods;
    expect(afterSync['hot-v60'].meta.bean).toEqual(bean);
    expect(afterSync['japanese-iced-v60'].meta.bean).toEqual(bean);
    expect(afterSync.espresso.meta.bean).toEqual(bean);

    expect(afterSync['japanese-iced-v60'].meta.bean).not.toBe(
      afterSync['hot-v60'].meta.bean,
    );
    expect(afterSync.espresso.meta.bean?.bag_notes).not.toBe(
      afterSync['hot-v60'].meta.bean?.bag_notes,
    );

    useDialedStore.getState().updateMethodBean('hot-v60', {
      ...bean,
      name: 'Changed Bean',
      bag_notes: ['cocoa'],
    });
    expect(useDialedStore.getState().methods['japanese-iced-v60'].meta.bean?.name).toBe(
      'Gayo Pantan Musara',
    );
    expect(useDialedStore.getState().methods.espresso.meta.bean?.bag_notes).toEqual([
      'blueberry',
      'jasmine',
      'honey',
    ]);
  });

  it('updateMethodTastedNotes caps at 6 unique IDs', () => {
    useDialedStore
      .getState()
      .updateMethodTastedNotes('hot-v60', [
        'blueberry',
        'jasmine',
        'blueberry',
        'lemon',
        'honey',
        'cocoa',
        'caramelized',
        'rose',
      ]);

    expect(useDialedStore.getState().methods['hot-v60'].meta.last_tasted_notes).toEqual([
      'blueberry',
      'jasmine',
      'lemon',
      'honey',
      'cocoa',
      'caramelized',
    ]);
  });

  it('recordBrewTime clears last_tasted_notes while applyMethodTroubleshoot preserves it', () => {
    const store = useDialedStore.getState();
    store.updateMethodTastedNotes('hot-v60', ['sour-aromatics', 'citric-acid']);
    expect(useDialedStore.getState().methods['hot-v60'].meta.last_tasted_notes).toEqual([
      'sour-aromatics',
      'citric-acid',
    ]);

    useDialedStore.getState().recordBrewTime('hot-v60', 155);
    expect(useDialedStore.getState().methods['hot-v60'].meta.last_tasted_notes).toEqual([]);

    useDialedStore.getState().updateMethodTastedNotes('hot-v60', ['burnt', 'bitter']);
    useDialedStore.getState().updatePreferences({ language: 'id' });
    const recipe = useDialedStore.getState().methods['hot-v60'].recipe;
    const symptoms = getMethodTroubleshootSymptoms(recipe, 'timemore-c5-esp', 155, 'id');
    const bitterSymptom = symptoms.find((s) => s.id === 'hot-v60-too-bitter')!;
    useDialedStore
      .getState()
      .applyMethodTroubleshoot('hot-v60', bitterSymptom.fixes[0], bitterSymptom.title);

    const afterFix = useDialedStore.getState().methods['hot-v60'];
    expect(afterFix.meta.last_tasted_notes).toEqual(['burnt', 'bitter']);
    expect(afterFix.meta.dial_in_note).toContain('Terlalu pahit');
  });

  it('resetMethod preserves meta.bean and custom_presets while clearing preset_id, bloom_duration_s, and last_tasted_notes', () => {
    const kasuya = getBuiltInPresetById('kasuya-4-6')!;
    const bean: BeanProfile = {
      name: 'Guji Natural',
      roast_date: getTodayLocalIso(),
      roast_level: 'light',
      bag_notes: ['strawberry'],
    };

    useDialedStore.getState().updateMethodBean('hot-v60', bean);
    useDialedStore.getState().applyPreset('hot-v60', kasuya);
    useDialedStore.getState().saveCustomPreset('hot-v60', 'My Kasuya', 'Sweet cup');
    useDialedStore.getState().updateMethodRecipe('hot-v60', {
      ...useDialedStore.getState().methods['hot-v60'].recipe,
      bloom_duration_s: 60,
    });
    useDialedStore.getState().recordBrewTime('hot-v60', 210);
    useDialedStore.getState().updateMethodTastedNotes('hot-v60', ['honey']);

    useDialedStore.getState().resetMethod('hot-v60');

    const reset = useDialedStore.getState().methods['hot-v60'];
    expect(reset.recipe.preset_id).toBeUndefined();
    expect(reset.recipe.custom_pour_schedule).toBeUndefined();
    expect(reset.recipe.bloom_duration_s).toBeUndefined();
    expect(reset.meta.last_tasted_notes).toEqual([]);
    expect(reset.meta.last_recorded_time_s).toBeNull();
    expect(reset.meta.dial_in_note).toBe('');
    expect(reset.meta.bean).toEqual(bean);
    expect(useDialedStore.getState().custom_presets).toHaveLength(1);
    expect(useDialedStore.getState().custom_presets[0].name).toBe('My Kasuya');
  });

  it('applyRoastNudge updates recipe + undoToast and undoLastTroubleshoot restores exact prior recipe & note', () => {
    const bean: BeanProfile = {
      name: 'Fresh Ethiopia',
      roast_date: getTodayLocalIso(),
      roast_level: 'light',
      bag_notes: [],
    };
    useDialedStore.getState().updateMethodBean('hot-v60', bean);
    useDialedStore.getState().updateMethodTastedNotes('hot-v60', ['jasmine']);
    const beforeRecipe = structuredClone(useDialedStore.getState().methods['hot-v60'].recipe);
    const beforeNote = useDialedStore.getState().methods['hot-v60'].meta.dial_in_note;

    const nudges = getRoastDateNudges(beforeRecipe, bean, 'timemore-c5-esp', 'en');
    expect(nudges).toHaveLength(1);
    useDialedStore.getState().applyRoastNudge('hot-v60', nudges[0]);

    const afterNudge = useDialedStore.getState();
    expect(afterNudge.methods['hot-v60'].recipe.bloom_duration_s).toBe(60);
    expect(afterNudge.methods['hot-v60'].meta.dial_in_note).toContain('Extend bloom to 60s');
    expect(afterNudge.methods['hot-v60'].meta.last_tasted_notes).toEqual(['jasmine']);
    expect(afterNudge.undoToast).not.toBeNull();

    useDialedStore.getState().undoLastTroubleshoot();

    const afterUndo = useDialedStore.getState();
    expect(afterUndo.methods['hot-v60'].recipe).toEqual(beforeRecipe);
    expect(afterUndo.methods['hot-v60'].meta.dial_in_note).toBe(beforeNote);
    expect(afterUndo.undoToast).toBeNull();
  });

  it('saveCustomPreset, applyPreset, deleteCustomPreset enforce blank check and max-20 cap', () => {
    const bean: BeanProfile = {
      name: 'Kintamani',
      roast_date: getTodayLocalIso(),
      roast_level: 'medium',
      bag_notes: ['orange'],
    };
    useDialedStore.getState().updateMethodBean('hot-v60', bean);
    useDialedStore.getState().recordBrewTime('hot-v60', 160);
    useDialedStore.getState().updateMethodTastedNotes('hot-v60', ['orange']);

    expect(useDialedStore.getState().saveCustomPreset('hot-v60', '   ')).toBeNull();

    const current = useDialedStore.getState().methods['hot-v60'].recipe;
    useDialedStore.getState().updateMethodRecipe('hot-v60', { ...current, dose_g: 21 });
    const saved = useDialedStore.getState().saveCustomPreset('hot-v60', '  Mikael Jasin V60  ', '  Clean  ');
    expect(saved).not.toBeNull();
    expect(saved?.name).toBe('Mikael Jasin V60');
    expect(saved?.note).toBe('Clean');
    expect(saved?.recipe.preset_id).toBe(saved?.id);

    // Mutating store recipe after saving does not mutate saved custom preset
    useDialedStore.getState().updateMethodRecipe('hot-v60', { ...current, dose_g: 15 });
    expect(useDialedStore.getState().custom_presets[0].recipe.dose_g).toBe(21);

    // Apply saved custom preset preserves bean and clears brew time & tasted notes
    useDialedStore.getState().applyPreset('hot-v60', saved!);
    const appliedState = useDialedStore.getState().methods['hot-v60'];
    expect(appliedState.recipe.dose_g).toBe(21);
    expect(appliedState.recipe.preset_id).toBe(saved!.id);
    expect(appliedState.meta.bean).toEqual(bean);
    expect(appliedState.meta.last_recorded_time_s).toBeNull();
    expect(appliedState.meta.last_tasted_notes).toEqual([]);

    // Persisted synchronously in dialed:v1
    const raw = window.localStorage.getItem(STORAGE_KEY);
    expect(JSON.parse(raw!).custom_presets).toHaveLength(1);

    // Fill up to 20 presets total and verify 21st returns null
    for (let i = 2; i <= 20; i++) {
      expect(useDialedStore.getState().saveCustomPreset('hot-v60', `Preset ${i}`)).not.toBeNull();
    }
    expect(useDialedStore.getState().custom_presets).toHaveLength(20);
    expect(useDialedStore.getState().saveCustomPreset('hot-v60', 'Preset 21')).toBeNull();

    // Delete removes preset, clears active preset_id on method, and frees a slot
    useDialedStore.getState().deleteCustomPreset(saved!.id);
    expect(useDialedStore.getState().custom_presets).toHaveLength(19);
    expect(useDialedStore.getState().methods['hot-v60'].recipe.preset_id).toBeNull();
    expect(useDialedStore.getState().methods['hot-v60'].recipe.dose_g).toBe(21);
    expect(useDialedStore.getState().saveCustomPreset('hot-v60', 'Preset 21')).not.toBeNull();
  });

  it('ignores disabled nudges, disabled troubleshoot fixes, and cross-method applyPreset', () => {
    const beforeRecipe = structuredClone(useDialedStore.getState().methods['hot-v60'].recipe);
    const beforeEspresso = structuredClone(useDialedStore.getState().methods.espresso.recipe);

    useDialedStore.getState().applyRoastNudge('hot-v60', {
      id: 'roast-nudge-bloom-60',
      label: 'Extend bloom to 60s',
      kind: 'bloom_duration',
      value: 60,
      disabled: true,
      disabledReason: 'Already 60s',
    });
    expect(useDialedStore.getState().methods['hot-v60'].recipe).toEqual(beforeRecipe);
    expect(useDialedStore.getState().undoToast).toBeNull();

    useDialedStore.getState().applyMethodTroubleshoot('hot-v60', {
      id: 'disabled-fix',
      label: 'Grind finer',
      kind: 'grind',
      delta: -15,
      disabled: true,
      disabledReason: 'At min',
    });
    expect(useDialedStore.getState().methods['hot-v60'].recipe).toEqual(beforeRecipe);
    expect(useDialedStore.getState().undoToast).toBeNull();

    const beforeDrink = structuredClone(useDialedStore.getState().drinks['cafe-latte'].recipe);
    useDialedStore.getState().applyDrinkTroubleshoot('cafe-latte', {
      id: 'disabled-drink-fix',
      label: 'Ratio +0.5',
      kind: 'drink_ratio',
      delta: 0.5,
      disabled: true,
    });
    expect(useDialedStore.getState().drinks['cafe-latte'].recipe).toEqual(beforeDrink);
    expect(useDialedStore.getState().undoToast).toBeNull();

    const kasuya = getBuiltInPresetById('kasuya-4-6')!;
    useDialedStore.getState().applyPreset('espresso', kasuya);
    expect(useDialedStore.getState().methods.espresso.recipe).toEqual(beforeEspresso);
  });

  it('resetDrink restores defaults and applyDrinkTroubleshoot passes preferences.language', () => {
    const defaults = createDefaultState();
    useDialedStore.getState().updatePreferences({ language: 'id' });
    const latte = useDialedStore.getState().drinks['cafe-latte'].recipe;
    useDialedStore.getState().updateDrinkRecipe('cafe-latte', {
      ...latte,
      espresso_g: 42,
      ratio_override: 4.2,
      ice_g: 120,
      syrup_g: 10,
      scale_mode: 'fit_cup',
    });

    const symptoms = getDrinkTroubleshootSymptoms(
      useDialedStore.getState().drinks['cafe-latte'].recipe,
      'id',
    );
    const strongSymptom = symptoms.find((s) => s.id === 'drink-too-strong')!;
    useDialedStore
      .getState()
      .applyDrinkTroubleshoot('cafe-latte', strongSymptom.fixes[0], strongSymptom.title);

    expect(useDialedStore.getState().drinks['cafe-latte'].meta.dial_in_note).toContain(
      'Terlalu kuat',
    );

    useDialedStore.getState().resetDrink('cafe-latte');
    const resetLatte = useDialedStore.getState().drinks['cafe-latte'];
    expect(resetLatte.recipe).toEqual(defaults.drinks['cafe-latte'].recipe);
    expect(resetLatte.recipe.espresso_g).toBeUndefined();
    expect(resetLatte.recipe.ratio_override).toBeUndefined();
    expect(resetLatte.recipe.ice_g).toBeUndefined();
    expect(resetLatte.recipe.syrup_g).toBeUndefined();
    expect(resetLatte.recipe.scale_mode).toBeUndefined();
    expect(resetLatte.meta.dial_in_note).toBe('');
  });
});
