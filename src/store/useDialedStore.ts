import { create } from 'zustand';
import { applyRoastDateNudge, type RoastDateNudge } from '../engine/beanEngine';
import { getDefaultDrinkRecipe, getDefaultMethodRecipe } from '../engine/defaults';
import { applyPresetToRecipe, type BuiltInPreset } from '../engine/presetsEngine';
import { applyDrinkFix, applyMethodFix, type TroubleshootFix } from '../engine/troubleshootEngine';
import type {
  BeanProfile,
  BrewMethodId,
  CustomPreset,
  DrinkId,
  DrinkRecipeConfig,
  EspressoRecipeConfig,
  FilterRecipeConfig,
  PersistedStateV1,
  RecipeConfig,
  UserPreferences,
} from '../engine/types';
import { resolveInitialLanguage } from '../i18n/language';
import {
  browserStorageAdapter,
  loadPersistedState,
  savePersistedState,
  type StorageAdapter,
} from './storageAdapter';

export interface UndoToastState {
  id: number;
  summary: string;
  target: { type: 'method'; id: BrewMethodId } | { type: 'drink'; id: DrinkId };
  snapshotRecipe: RecipeConfig | DrinkRecipeConfig;
  snapshotNote: string;
}

export interface DialedStoreState {
  methods: PersistedStateV1['methods'];
  drinks: PersistedStateV1['drinks'];
  preferences: UserPreferences;
  custom_presets: CustomPreset[];
  undoToast: UndoToastState | null;
}

export interface DialedStoreActions {
  updateMethodRecipe: (id: BrewMethodId, recipe: RecipeConfig) => void;
  resetMethod: (id: BrewMethodId) => void;
  recordBrewTime: (id: BrewMethodId, seconds: number) => void;
  clearMethodNote: (id: BrewMethodId) => void;
  updateMethodBean: (id: BrewMethodId, bean: BeanProfile | undefined) => void;
  syncBeanToAllMethods: (sourceId: BrewMethodId) => void;
  updateMethodTastedNotes: (id: BrewMethodId, noteIds: string[]) => void;
  applyRoastNudge: (id: BrewMethodId, nudge: RoastDateNudge) => void;
  applyPreset: (id: BrewMethodId, preset: BuiltInPreset | CustomPreset) => void;
  saveCustomPreset: (methodId: BrewMethodId, name: string, note?: string) => CustomPreset | null;
  deleteCustomPreset: (presetId: string) => void;
  updateDrinkRecipe: (id: DrinkId, recipe: DrinkRecipeConfig) => void;
  resetDrink: (id: DrinkId) => void;
  clearDrinkNote: (id: DrinkId) => void;
  updatePreferences: (patch: Partial<UserPreferences>) => void;
  applyMethodTroubleshoot: (id: BrewMethodId, fix: TroubleshootFix, symptomTitle?: string) => void;
  applyDrinkTroubleshoot: (id: DrinkId, fix: TroubleshootFix, symptomTitle?: string) => void;
  undoLastTroubleshoot: () => void;
  clearUndoToast: () => void;
  hydrateFromStorage: (adapter?: StorageAdapter) => void;
}

export type DialedStore = DialedStoreState & DialedStoreActions;

const BREW_METHOD_IDS: readonly BrewMethodId[] = [
  'hot-v60',
  'japanese-iced-v60',
  'espresso',
];
const MAX_CUSTOM_PRESETS = 20;
const MAX_NOTES = 6;

let undoToastSeq = 0;
let customPresetSeq = 0;

function toPersistedState(state: DialedStoreState): PersistedStateV1 {
  return {
    version: 1,
    methods: state.methods,
    drinks: state.drinks,
    preferences: state.preferences,
    custom_presets: state.custom_presets,
  };
}

function normalizeNoteIds(noteIds: string[]): string[] {
  return Array.from(new Set(noteIds)).slice(0, MAX_NOTES);
}

function cloneBeanProfile(bean: BeanProfile | undefined): BeanProfile | undefined {
  if (!bean) return undefined;
  return {
    ...bean,
    bag_notes: normalizeNoteIds(bean.bag_notes),
  };
}

function updateMethodEntry(
  methods: PersistedStateV1['methods'],
  id: BrewMethodId,
  recipe: RecipeConfig,
  metaPatch: Partial<PersistedStateV1['methods']['hot-v60']['meta']>,
): PersistedStateV1['methods'] {
  if (id === 'espresso') {
    return {
      ...methods,
      espresso: {
        recipe: recipe as EspressoRecipeConfig,
        meta: { ...methods.espresso.meta, ...metaPatch },
      },
    };
  }
  return {
    ...methods,
    [id]: {
      recipe: recipe as FilterRecipeConfig,
      meta: { ...methods[id].meta, ...metaPatch },
    },
  };
}

const initialPersisted = loadPersistedState(browserStorageAdapter);

export const useDialedStore = create<DialedStore>((set, get) => ({
  methods: initialPersisted.methods,
  drinks: initialPersisted.drinks,
  preferences: initialPersisted.preferences,
  custom_presets: initialPersisted.custom_presets ?? [],
  undoToast: null,

  updateMethodRecipe: (id, recipe) => {
    const state = get();
    const nextMethods = updateMethodEntry(state.methods, id, structuredClone(recipe), {
      updated_at: Date.now(),
    });
    const nextState: DialedStoreState = { ...state, methods: nextMethods };
    savePersistedState(toPersistedState(nextState));
    set({ methods: nextMethods });
  },

  resetMethod: (id) => {
    const state = get();
    const defaultRecipe = getDefaultMethodRecipe(id);
    const nextMethods = updateMethodEntry(state.methods, id, defaultRecipe, {
      dial_in_note: '',
      last_recorded_time_s: null,
      last_tasted_notes: [],
      updated_at: Date.now(),
    });
    const nextState: DialedStoreState = { ...state, methods: nextMethods };
    savePersistedState(toPersistedState(nextState));
    set({ methods: nextMethods });
  },

  recordBrewTime: (id, seconds) => {
    const state = get();
    const current = state.methods[id];
    const nextMethods = updateMethodEntry(state.methods, id, current.recipe, {
      last_recorded_time_s: seconds,
      last_tasted_notes: [],
      updated_at: Date.now(),
    });
    const nextState: DialedStoreState = { ...state, methods: nextMethods };
    savePersistedState(toPersistedState(nextState));
    set({ methods: nextMethods });
  },

  clearMethodNote: (id) => {
    const state = get();
    const current = state.methods[id];
    const nextMethods = updateMethodEntry(state.methods, id, current.recipe, {
      dial_in_note: '',
      updated_at: Date.now(),
    });
    const nextState: DialedStoreState = { ...state, methods: nextMethods };
    savePersistedState(toPersistedState(nextState));
    set({ methods: nextMethods });
  },

  updateMethodBean: (id, bean) => {
    const state = get();
    const current = state.methods[id];
    const nextMethods = updateMethodEntry(state.methods, id, current.recipe, {
      bean: cloneBeanProfile(bean),
      updated_at: Date.now(),
    });
    const nextState: DialedStoreState = { ...state, methods: nextMethods };
    savePersistedState(toPersistedState(nextState));
    set({ methods: nextMethods });
  },

  syncBeanToAllMethods: (sourceId) => {
    const state = get();
    const sourceBean = state.methods[sourceId].meta.bean;
    const now = Date.now();
    let nextMethods = state.methods;
    for (const methodId of BREW_METHOD_IDS) {
      nextMethods = updateMethodEntry(nextMethods, methodId, nextMethods[methodId].recipe, {
        bean: cloneBeanProfile(sourceBean),
        updated_at: now,
      });
    }
    const nextState: DialedStoreState = { ...state, methods: nextMethods };
    savePersistedState(toPersistedState(nextState));
    set({ methods: nextMethods });
  },

  updateMethodTastedNotes: (id, noteIds) => {
    const state = get();
    const current = state.methods[id];
    const nextMethods = updateMethodEntry(state.methods, id, current.recipe, {
      last_tasted_notes: normalizeNoteIds(noteIds),
      updated_at: Date.now(),
    });
    const nextState: DialedStoreState = { ...state, methods: nextMethods };
    savePersistedState(toPersistedState(nextState));
    set({ methods: nextMethods });
  },

  applyRoastNudge: (id, nudge) => {
    if (nudge.disabled) return;
    const state = get();
    const current = state.methods[id];
    const snapshotRecipe = structuredClone(current.recipe);
    const snapshotNote = current.meta.dial_in_note;
    const lang = resolveInitialLanguage(state.preferences.language);
    const applied = applyRoastDateNudge(
      current.recipe,
      nudge,
      state.preferences.grinder_id,
      lang,
    );

    const nextMethods = updateMethodEntry(state.methods, id, applied.recipe, {
      dial_in_note: applied.note,
      updated_at: Date.now(),
    });
    const nextState: DialedStoreState = { ...state, methods: nextMethods };
    savePersistedState(toPersistedState(nextState));

    undoToastSeq += 1;
    set({
      methods: nextMethods,
      undoToast: {
        id: undoToastSeq,
        summary: applied.summary,
        target: { type: 'method', id },
        snapshotRecipe,
        snapshotNote,
      },
    });
  },

  applyPreset: (id, preset) => {
    if (preset.method_id !== id) return;
    const state = get();
    const nextRecipe = applyPresetToRecipe(id, preset);
    const nextMethods = updateMethodEntry(state.methods, id, nextRecipe, {
      dial_in_note: '',
      last_recorded_time_s: null,
      last_tasted_notes: [],
      updated_at: Date.now(),
    });
    const nextState: DialedStoreState = { ...state, methods: nextMethods };
    savePersistedState(toPersistedState(nextState));
    set({ methods: nextMethods });
  },

  saveCustomPreset: (methodId, name, note) => {
    const state = get();
    const trimmedName = name.trim();
    if (!trimmedName || state.custom_presets.length >= MAX_CUSTOM_PRESETS) {
      return null;
    }

    const now = Date.now();
    customPresetSeq += 1;
    const id = `custom-${now}-${customPresetSeq}`;
    const trimmedNote = note?.trim();
    const clonedRecipe = structuredClone(state.methods[methodId].recipe);
    clonedRecipe.preset_id = id;
    const preset: CustomPreset = {
      id,
      method_id: methodId,
      name: trimmedName,
      ...(trimmedNote ? { note: trimmedNote } : {}),
      recipe: clonedRecipe,
      created_at: now,
    };

    const nextPresets = [...state.custom_presets, preset];
    const nextState: DialedStoreState = { ...state, custom_presets: nextPresets };
    savePersistedState(toPersistedState(nextState));
    set({ custom_presets: nextPresets });
    return preset;
  },

  deleteCustomPreset: (presetId) => {
    const state = get();
    const nextPresets = state.custom_presets.filter((preset) => preset.id !== presetId);
    const now = Date.now();
    let nextMethods = state.methods;
    for (const methodId of BREW_METHOD_IDS) {
      const entry = nextMethods[methodId];
      if (entry.recipe.preset_id === presetId) {
        nextMethods = updateMethodEntry(
          nextMethods,
          methodId,
          { ...entry.recipe, preset_id: null },
          { updated_at: now },
        );
      }
    }
    const nextState: DialedStoreState = {
      ...state,
      methods: nextMethods,
      custom_presets: nextPresets,
    };
    savePersistedState(toPersistedState(nextState));
    set({ methods: nextMethods, custom_presets: nextPresets });
  },

  updateDrinkRecipe: (id, recipe) => {
    const state = get();
    const nextDrinks: PersistedStateV1['drinks'] = {
      ...state.drinks,
      [id]: {
        recipe: structuredClone(recipe),
        meta: { ...state.drinks[id].meta, updated_at: Date.now() },
      },
    };
    const nextState: DialedStoreState = { ...state, drinks: nextDrinks };
    savePersistedState(toPersistedState(nextState));
    set({ drinks: nextDrinks });
  },

  resetDrink: (id) => {
    const state = get();
    const nextDrinks: PersistedStateV1['drinks'] = {
      ...state.drinks,
      [id]: {
        recipe: getDefaultDrinkRecipe(id),
        meta: { dial_in_note: '', updated_at: Date.now() },
      },
    };
    const nextState: DialedStoreState = { ...state, drinks: nextDrinks };
    savePersistedState(toPersistedState(nextState));
    set({ drinks: nextDrinks });
  },

  clearDrinkNote: (id) => {
    const state = get();
    const nextDrinks: PersistedStateV1['drinks'] = {
      ...state.drinks,
      [id]: {
        recipe: state.drinks[id].recipe,
        meta: { dial_in_note: '', updated_at: Date.now() },
      },
    };
    const nextState: DialedStoreState = { ...state, drinks: nextDrinks };
    savePersistedState(toPersistedState(nextState));
    set({ drinks: nextDrinks });
  },

  updatePreferences: (patch) => {
    const state = get();
    const nextPreferences: UserPreferences = {
      ...state.preferences,
      ...patch,
    };
    const nextState: DialedStoreState = { ...state, preferences: nextPreferences };
    savePersistedState(toPersistedState(nextState));
    set({ preferences: nextPreferences });
  },

  applyMethodTroubleshoot: (id, fix, _symptomTitle) => {
    if (fix.disabled) return;
    const state = get();
    const current = state.methods[id];
    const snapshotRecipe = structuredClone(current.recipe);
    const snapshotNote = current.meta.dial_in_note;
    const lang = resolveInitialLanguage(state.preferences.language);
    const applied = applyMethodFix(current.recipe, fix, state.preferences.grinder_id, lang);

    const nextMethods = updateMethodEntry(state.methods, id, applied.recipe, {
      dial_in_note: applied.note,
      updated_at: Date.now(),
    });
    const nextState: DialedStoreState = { ...state, methods: nextMethods };
    savePersistedState(toPersistedState(nextState));

    undoToastSeq += 1;
    set({
      methods: nextMethods,
      undoToast: {
        id: undoToastSeq,
        summary: applied.summary,
        target: { type: 'method', id },
        snapshotRecipe,
        snapshotNote,
      },
    });
  },

  applyDrinkTroubleshoot: (id, fix, _symptomTitle) => {
    if (fix.disabled) return;
    const state = get();
    const current = state.drinks[id];
    const snapshotRecipe = structuredClone(current.recipe);
    const snapshotNote = current.meta.dial_in_note;
    const lang = resolveInitialLanguage(state.preferences.language);
    const applied = applyDrinkFix(current.recipe, fix, lang);

    const nextDrinks: PersistedStateV1['drinks'] = {
      ...state.drinks,
      [id]: {
        recipe: applied.recipe,
        meta: { dial_in_note: applied.note, updated_at: Date.now() },
      },
    };
    const nextState: DialedStoreState = { ...state, drinks: nextDrinks };
    savePersistedState(toPersistedState(nextState));

    undoToastSeq += 1;
    set({
      drinks: nextDrinks,
      undoToast: {
        id: undoToastSeq,
        summary: applied.summary,
        target: { type: 'drink', id },
        snapshotRecipe,
        snapshotNote,
      },
    });
  },

  undoLastTroubleshoot: () => {
    const state = get();
    const toast = state.undoToast;
    if (!toast) return;

    if (toast.target.type === 'method') {
      const nextMethods = updateMethodEntry(
        state.methods,
        toast.target.id,
        structuredClone(toast.snapshotRecipe) as RecipeConfig,
        {
          dial_in_note: toast.snapshotNote,
          updated_at: Date.now(),
        },
      );
      const nextState: DialedStoreState = { ...state, methods: nextMethods };
      savePersistedState(toPersistedState(nextState));
      set({ methods: nextMethods, undoToast: null });
      return;
    }

    const drinkId = toast.target.id;
    const nextDrinks: PersistedStateV1['drinks'] = {
      ...state.drinks,
      [drinkId]: {
        recipe: structuredClone(toast.snapshotRecipe) as DrinkRecipeConfig,
        meta: { dial_in_note: toast.snapshotNote, updated_at: Date.now() },
      },
    };
    const nextState: DialedStoreState = { ...state, drinks: nextDrinks };
    savePersistedState(toPersistedState(nextState));
    set({ drinks: nextDrinks, undoToast: null });
  },

  clearUndoToast: () => {
    set({ undoToast: null });
  },

  hydrateFromStorage: (adapter = browserStorageAdapter) => {
    const hydrated = loadPersistedState(adapter);
    set({
      methods: hydrated.methods,
      drinks: hydrated.drinks,
      preferences: hydrated.preferences,
      custom_presets: hydrated.custom_presets ?? [],
      undoToast: null,
    });
  },
}));
