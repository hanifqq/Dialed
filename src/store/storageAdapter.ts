import { createDefaultState, GRINDER_PRESETS } from '../engine/defaults';
import type { BrewMethodId, DrinkId, PersistedStateV1 } from '../engine/types';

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

function isValidPersistedStateV1(value: unknown): value is PersistedStateV1 {
  if (!isRecord(value) || value.version !== 1) return false;
  if (!isRecord(value.methods) || !isRecord(value.drinks) || !isRecord(value.preferences)) {
    return false;
  }

  for (const methodId of REQUIRED_METHOD_IDS) {
    const entry = value.methods[methodId];
    if (!isRecord(entry) || !isRecord(entry.recipe) || !isRecord(entry.meta)) {
      return false;
    }
  }

  for (const drinkId of REQUIRED_DRINK_IDS) {
    const entry = value.drinks[drinkId];
    if (!isRecord(entry) || !isRecord(entry.recipe) || !isRecord(entry.meta)) {
      return false;
    }
  }

  const grinderId = value.preferences.grinder_id;
  const theme = value.preferences.theme;
  const tempUnit = value.preferences.temp_unit;

  const validGrinder =
    typeof grinderId === 'string' &&
    GRINDER_PRESETS.some((preset) => preset.id === grinderId);
  const validTheme = theme === 'system' || theme === 'light' || theme === 'dark';
  const validTempUnit = tempUnit === 'C' || tempUnit === 'F';

  return validGrinder && validTheme && validTempUnit;
}

export function loadPersistedState(
  adapter: StorageAdapter = browserStorageAdapter,
): PersistedStateV1 {
  const raw = adapter.getItem(STORAGE_KEY);
  if (!raw) return createDefaultState();

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isValidPersistedStateV1(parsed)) {
      return createDefaultState();
    }
    return parsed;
  } catch {
    return createDefaultState();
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
