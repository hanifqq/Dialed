import { create } from 'zustand';
import { getDefaultDrinkRecipe, getDefaultMethodRecipe } from '../engine/defaults';
import { applyDrinkFix, applyMethodFix, type TroubleshootFix } from '../engine/troubleshootEngine';
import type {
  BrewMethodId,
  DrinkId,
  DrinkRecipeConfig,
  EspressoRecipeConfig,
  FilterRecipeConfig,
  PersistedStateV1,
  RecipeConfig,
  UserPreferences,
} from '../engine/types';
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
  undoToast: UndoToastState | null;
}

export interface DialedStoreActions {
  updateMethodRecipe: (id: BrewMethodId, recipe: RecipeConfig) => void;
  resetMethod: (id: BrewMethodId) => void;
  recordBrewTime: (id: BrewMethodId, seconds: number) => void;
  clearMethodNote: (id: BrewMethodId) => void;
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

let undoToastSeq = 0;

function toPersistedState(state: DialedStoreState): PersistedStateV1 {
  return {
    version: 1,
    methods: state.methods,
    drinks: state.drinks,
    preferences: state.preferences,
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
  undoToast: null,

  updateMethodRecipe: (id, recipe) => {
    const state = get();
    const nextMethods = updateMethodEntry(state.methods, id, recipe, {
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

  updateDrinkRecipe: (id, recipe) => {
    const state = get();
    const nextDrinks: PersistedStateV1['drinks'] = {
      ...state.drinks,
      [id]: {
        recipe,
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
    const state = get();
    const current = state.methods[id];
    const snapshotRecipe = structuredClone(current.recipe);
    const snapshotNote = current.meta.dial_in_note;
    const applied = applyMethodFix(current.recipe, fix, state.preferences.grinder_id);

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
    const state = get();
    const current = state.drinks[id];
    const snapshotRecipe = structuredClone(current.recipe);
    const snapshotNote = current.meta.dial_in_note;
    const applied = applyDrinkFix(current.recipe, fix);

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
        toast.snapshotRecipe as RecipeConfig,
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
        recipe: toast.snapshotRecipe as DrinkRecipeConfig,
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
      undoToast: null,
    });
  },
}));
