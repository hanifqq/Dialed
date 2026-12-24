import { createDefaultState, GRINDER_PRESETS } from '../engine/defaults';
import type { BrewMethodId, DrinkId, PersistedStateV1 } from '../engine/types';
import { resolveInitialLanguage } from '../i18n/language';

export const STORAGE_KEY = 'dialed:v1';

export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const REQUIRED_METHOD_IDS: readonly BrewMethodId[] = [
  'hot-v60',
  'japanese-iced-v60',
  'espresso',
];

const REQUIRED_DRINK_IDS: readonly DrinkId[] = [
  'americano',
  'cafe-latte',
  'cappuccino',
  'flat-white',
  'cortado',
  'iced-shaken-espresso',
];

export const browserStorageAdapter: StorageAdapter = {
  getItem(key: string): string | null {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return null;
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem(key: string, value: string): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      window.localStorage.setItem(key, value);
    } catch {
      // Ignore quota or private-mode storage errors so UI state updates never throw.
    }
  },
  removeItem(key: string): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      window.localStorage.removeItem(key);
    } catch {
      // Ignore storage removal errors in restricted environments.
    }
  },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isValidCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

const VALID_POUR_TECHNIQUES = new Set([
  'bloom',
  'spiral',
  'concentric',
  'center',
  'swirl',
]);

function isValidCustomPourSchedule(value: unknown): boolean {
  if (!Array.isArray(value)) return false;
  return value.every(
    (step) =>
      isRecord(step) &&
      typeof step.labelKey === 'string' &&
      isFiniteNumber(step.start_s) &&
      isFiniteNumber(step.end_s) &&
      isFiniteNumber(step.water_pct) &&
      typeof step.noteKey === 'string' &&
      typeof step.technique === 'string' &&
      VALID_POUR_TECHNIQUES.has(step.technique),
  );
}

function isValidBeanProfile(value: unknown): boolean {
  if (!isRecord(value)) return false;
  const validName = typeof value.name === 'string';
  const validDate = value.roast_date === null || isValidCalendarDate(value.roast_date);
  const validRoast =
    value.roast_level === null ||
    value.roast_level === 'light' ||
    value.roast_level === 'medium' ||
    value.roast_level === 'dark';
  const validNotes = isStringArray(value.bag_notes);
  return validName && validDate && validRoast && validNotes;
}

function isValidBasePourTemplates(value: unknown): boolean {
  if (!isRecord(value)) return false;
  for (const key of ['3', '4', '5']) {
    const steps = value[key];
    if (!Array.isArray(steps)) return false;
    const validSteps = steps.every(
      (step) =>
        isRecord(step) &&
        typeof step.label === 'string' &&
        isFiniteNumber(step.start_s) &&
        isFiniteNumber(step.end_s) &&
        typeof step.note === 'string',
    );
    if (!validSteps) return false;
  }
  return true;
}

function isValidIceConfig(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return (
    (value.placement === 'ice_first' || value.placement === 'ice_last') &&
    isFiniteNumber(value.hot_water_pct) &&
    isFiniteNumber(value.server_ice_pct) &&
    isFiniteNumber(value.serving_ice_g)
  );
}

function isValidMethodRecipe(methodId: BrewMethodId, value: unknown): boolean {
  if (!isRecord(value)) return false;
  const expectedCategory = methodId === 'espresso' ? 'espresso' : 'filter';
  if (value.id !== methodId || value.category !== expectedCategory) return false;

  const { preset_id } = value;
  if (preset_id !== undefined && preset_id !== null && typeof preset_id !== 'string') {
    return false;
  }

  if (methodId === 'espresso') {
    return value.ice_config === undefined;
  }

  if (methodId === 'japanese-iced-v60' && !isValidIceConfig(value.ice_config)) {
    return false;
  }
  if (methodId === 'hot-v60' && value.ice_config !== undefined) {
    return false;
  }

  if (!isValidBasePourTemplates(value.base_pour_templates)) {
    return false;
  }

  const { bloom_duration_s, custom_pour_schedule, base_drawdown_min_s, base_drawdown_max_s } = value;
  if (
    bloom_duration_s !== undefined &&
    bloom_duration_s !== 35 &&
    bloom_duration_s !== 45 &&
    bloom_duration_s !== 60
  ) {
    return false;
  }
  if (custom_pour_schedule !== undefined && !isValidCustomPourSchedule(custom_pour_schedule)) {
    return false;
  }
  if (base_drawdown_min_s !== undefined && !isFiniteNumber(base_drawdown_min_s)) {
    return false;
  }
  if (base_drawdown_max_s !== undefined && !isFiniteNumber(base_drawdown_max_s)) {
    return false;
  }

  return true;
}

function isValidCustomPreset(value: unknown): boolean {
  if (!isRecord(value)) return false;
  const validMethodId =
    typeof value.method_id === 'string' &&
    REQUIRED_METHOD_IDS.includes(value.method_id as BrewMethodId);
  if (!validMethodId) return false;
  return (
    typeof value.id === 'string' &&
    value.id.trim().length > 0 &&
    typeof value.name === 'string' &&
    value.name.trim().length > 0 &&
    (value.note === undefined || typeof value.note === 'string') &&
    isValidMethodRecipe(value.method_id as BrewMethodId, value.recipe) &&
    isFiniteNumber(value.created_at)
  );
}

function isValidPersistedStateV1(value: unknown): value is PersistedStateV1 {
  if (!isRecord(value) || value.version !== 1) return false;
  if (!isRecord(value.methods) || !isRecord(value.drinks) || !isRecord(value.preferences)) {
    return false;
  }

  for (const methodId of REQUIRED_METHOD_IDS) {
    const entry = value.methods[methodId];
    if (!isRecord(entry) || !isValidMethodRecipe(methodId, entry.recipe) || !isRecord(entry.meta)) {
      return false;
    }

    if (entry.meta.bean !== undefined && !isValidBeanProfile(entry.meta.bean)) {
      return false;
    }
    if (entry.meta.last_tasted_notes !== undefined && !isStringArray(entry.meta.last_tasted_notes)) {
      return false;
    }
  }

  for (const drinkId of REQUIRED_DRINK_IDS) {
    const entry = value.drinks[drinkId];
    if (!isRecord(entry) || !isRecord(entry.recipe) || !isRecord(entry.meta)) {
      return false;
    }

    const { espresso_g, scale_mode, ice_g, syrup_g } = entry.recipe;
    if (espresso_g !== undefined && !isFiniteNumber(espresso_g)) {
      return false;
    }
    if (scale_mode !== undefined && scale_mode !== 'ratio_locked' && scale_mode !== 'fit_cup') {
      return false;
    }
    if (ice_g !== undefined && ice_g !== null && !isFiniteNumber(ice_g)) {
      return false;
    }
    if (syrup_g !== undefined && syrup_g !== null && !isFiniteNumber(syrup_g)) {
      return false;
    }
  }

  if (
    value.custom_presets !== undefined &&
    (!Array.isArray(value.custom_presets) || !value.custom_presets.every(isValidCustomPreset))
  ) {
    return false;
  }

  const grinderId = value.preferences.grinder_id;
  const theme = value.preferences.theme;
  const tempUnit = value.preferences.temp_unit;
  const language = value.preferences.language;

  const validGrinder =
    typeof grinderId === 'string' &&
    GRINDER_PRESETS.some((preset) => preset.id === grinderId);
  const validTheme = theme === 'system' || theme === 'light' || theme === 'dark';
  const validTempUnit = tempUnit === 'C' || tempUnit === 'F';
  const validLanguage = language === undefined || language === 'en' || language === 'id';

  return validGrinder && validTheme && validTempUnit && validLanguage;
}

function hydratePersistedDefaults(state: PersistedStateV1): PersistedStateV1 {
  return {
    ...state,
    preferences: {
      ...state.preferences,
      language: resolveInitialLanguage(state.preferences.language),
    },
    custom_presets: (state.custom_presets ?? []).slice(0, 20),
  };
}

export function loadPersistedState(
  adapter: StorageAdapter = browserStorageAdapter,
): PersistedStateV1 {
  const raw = adapter.getItem(STORAGE_KEY);
  if (!raw) return hydratePersistedDefaults(createDefaultState());

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isValidPersistedStateV1(parsed)) {
      return hydratePersistedDefaults(createDefaultState());
    }
    return hydratePersistedDefaults(parsed);
  } catch {
    return hydratePersistedDefaults(createDefaultState());
  }
}

export function savePersistedState(
  state: PersistedStateV1,
  adapter: StorageAdapter = browserStorageAdapter,
): void {
  try {
    adapter.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore serialization or storage errors.
  }
}
