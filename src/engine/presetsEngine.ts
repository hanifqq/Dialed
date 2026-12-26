import { getDefaultMethodRecipe } from './defaults';
import type {
  BrewMethodId,
  CustomPourStep,
  CustomPreset,
  EspressoRecipeConfig,
  FilterRecipeConfig,
  Language,
  RecipeConfig,
} from './types';

export interface BuiltInPreset {
  id: string;
  method_id: BrewMethodId;
  name: string;
  author: string;
  year: string;
  summary: { en: string; id: string };
  recipe: RecipeConfig;
}

const PRESET_TEXT: Record<string, { en: string; id: string }> = {
  'step.bloom': { en: 'Bloom', id: 'Bloom' },
  'step.pour1': { en: 'Pour 1', id: 'Pour 1' },
  'step.pour2': { en: 'Pour 2', id: 'Pour 2' },
  'step.pour3': { en: 'Pour 3', id: 'Pour 3' },
  'step.pour4': { en: 'Pour 4', id: 'Pour 4' },
  'step.pour5': { en: 'Pour 5', id: 'Pour 5' },
  'step.steadyPour': { en: 'Main Pour', id: 'Pour Utama' },

  'kasuya.bloom': {
    en: '40% acidity/sweetness phase: gentle spiral pour.',
    id: 'Fase 40% keasaman/manis: tuang spiral perlahan.',
  },
  'kasuya.pour2': {
    en: 'Complete 40% base. Wait for full bed drain.',
    id: 'Lengkapi basis 40%. Tunggu air turun habis.',
  },
  'kasuya.pour3': {
    en: '60% strength phase pulse 1 of 3.',
    id: 'Fase 60% kekuatan, tuang 1 dari 3.',
  },
  'kasuya.pour4': {
    en: '60% strength phase pulse 2 of 3.',
    id: 'Fase 60% kekuatan, tuang 2 dari 3.',
  },
  'kasuya.pour5': {
    en: 'Final 20% pulse. Drawdown ~3:25–3:40.',
    id: 'Tuang 20% terakhir. Drawdown ~3:25–3:40.',
  },
  'kasuyaIced.pour5': {
    en: 'Final 20% pulse over server ice. Drawdown ~3:20–3:35.',
    id: 'Tuang 20% terakhir di atas es server. Drawdown ~3:20–3:35.',
  },

  'hoffmann.bloom': {
    en: 'Pour 20% bloom, swirl gently at 0:10, wait.',
    id: 'Tuang 20% bloom, swirl perlahan di 0:10, tunggu.',
  },
  'hoffmann.pour2': {
    en: 'Concentric pour to 40% total.',
    id: 'Tuang konsentris hingga 40% total.',
  },
  'hoffmann.pour3': {
    en: 'Steady concentric pour to 60% total.',
    id: 'Tuang konsentris stabil hingga 60% total.',
  },
  'hoffmann.pour4': {
    en: 'Steady concentric pour to 80% total.',
    id: 'Tuang konsentris stabil hingga 80% total.',
  },
  'hoffmann.pour5': {
    en: 'Finish to 100%, gentle swirl at 2:00.',
    id: 'Lengkapi hingga 100%, swirl perlahan di 2:00.',
  },

  'hedrick.bloom': {
    en: '18% bloom (3x dose), swirl gently, wait full 2:00.',
    id: 'Bloom 18% (3x dosis), swirl perlahan, tunggu penuh 2:00.',
  },
  'hedrick.main': {
    en: 'Single steady pour to 100%, gentle swirl to level bed.',
    id: 'Satu tuangan stabil hingga 100%, swirl perlahan untuk meratakan bed.',
  },

  'hoffmannIced.bloom': {
    en: '25% bloom over 40% server ice, swirl gently.',
    id: 'Bloom 25% di atas 40% es server, swirl perlahan.',
  },
  'hoffmannIced.pour2': {
    en: 'Steady spiral pour for 40% of hot water.',
    id: 'Tuang spiral stabil untuk 40% air panas.',
  },
  'hoffmannIced.pour3': {
    en: 'Center-to-edge finish (35%), swirl at 2:35.',
    id: 'Selesaikan dari tengah ke tepi (35%), swirl di 2:35.',
  },
};

export function getPresetText(key: string, lang: Language = 'en'): string {
  const entry = Object.hasOwn(PRESET_TEXT, key) ? PRESET_TEXT[key] : undefined;
  if (!entry) return key;
  return entry[lang] ?? entry.en;
}

function buildHotFilterBase(overrides: Partial<FilterRecipeConfig>): FilterRecipeConfig {
  const base = getDefaultMethodRecipe('hot-v60');
  return {
    ...base,
    ...overrides,
  };
}

function buildIcedFilterBase(overrides: Partial<FilterRecipeConfig>): FilterRecipeConfig {
  const base = getDefaultMethodRecipe('japanese-iced-v60');
  return {
    ...base,
    ...overrides,
    ice_config: {
      ...base.ice_config!,
      ...overrides.ice_config,
    },
  };
}

function buildEspressoBase(overrides: Partial<EspressoRecipeConfig>): EspressoRecipeConfig {
  const base = getDefaultMethodRecipe('espresso');
  return {
    ...base,
    ...overrides,
  };
}

const KASUYA_4_6_SCHEDULE: CustomPourStep[] = [
  { labelKey: 'step.bloom', start_s: 0, end_s: 45, water_pct: 20, noteKey: 'kasuya.bloom', technique: 'bloom' },
  { labelKey: 'step.pour2', start_s: 45, end_s: 90, water_pct: 20, noteKey: 'kasuya.pour2', technique: 'spiral' },
  { labelKey: 'step.pour3', start_s: 90, end_s: 135, water_pct: 20, noteKey: 'kasuya.pour3', technique: 'concentric' },
  { labelKey: 'step.pour4', start_s: 135, end_s: 180, water_pct: 20, noteKey: 'kasuya.pour4', technique: 'concentric' },
  { labelKey: 'step.pour5', start_s: 180, end_s: 210, water_pct: 20, noteKey: 'kasuya.pour5', technique: 'center' },
];

const KASUYA_4_6_ICED_SCHEDULE: CustomPourStep[] = [
  ...KASUYA_4_6_SCHEDULE.slice(0, 4),
  { labelKey: 'step.pour5', start_s: 180, end_s: 210, water_pct: 20, noteKey: 'kasuyaIced.pour5', technique: 'center' },
];

const HOFFMANN_1CUP_SCHEDULE: CustomPourStep[] = [
  { labelKey: 'step.bloom', start_s: 0, end_s: 45, water_pct: 20, noteKey: 'hoffmann.bloom', technique: 'bloom' },
  { labelKey: 'step.pour2', start_s: 45, end_s: 70, water_pct: 20, noteKey: 'hoffmann.pour2', technique: 'concentric' },
  { labelKey: 'step.pour3', start_s: 70, end_s: 90, water_pct: 20, noteKey: 'hoffmann.pour3', technique: 'concentric' },
  { labelKey: 'step.pour4', start_s: 90, end_s: 110, water_pct: 20, noteKey: 'hoffmann.pour4', technique: 'concentric' },
  { labelKey: 'step.pour5', start_s: 110, end_s: 175, water_pct: 20, noteKey: 'hoffmann.pour5', technique: 'swirl' },
];

const HEDRICK_121_SCHEDULE: CustomPourStep[] = [
  { labelKey: 'step.bloom', start_s: 0, end_s: 120, water_pct: 18, noteKey: 'hedrick.bloom', technique: 'bloom' },
  { labelKey: 'step.steadyPour', start_s: 120, end_s: 175, water_pct: 82, noteKey: 'hedrick.main', technique: 'spiral' },
];

const HOFFMANN_ICED_SCHEDULE: CustomPourStep[] = [
  { labelKey: 'step.bloom', start_s: 0, end_s: 45, water_pct: 25, noteKey: 'hoffmannIced.bloom', technique: 'bloom' },
  { labelKey: 'step.pour2', start_s: 45, end_s: 90, water_pct: 40, noteKey: 'hoffmannIced.pour2', technique: 'spiral' },
  { labelKey: 'step.pour3', start_s: 90, end_s: 165, water_pct: 35, noteKey: 'hoffmannIced.pour3', technique: 'swirl' },
];

export const BUILT_IN_PRESETS: readonly BuiltInPreset[] = [
  {
    id: 'dialed-hot-v60',
    method_id: 'hot-v60',
    name: 'Dialed Balanced',
    author: 'Dialed',
    year: '2026',
    summary: {
      en: '17g · 1:15 · 93°C · 4 pours for clean daily clarity',
      id: '17g · 1:15 · 93°C · 4 pour untuk kejernihan harian',
    },
    recipe: buildHotFilterBase({ preset_id: 'dialed-hot-v60' }),
  },
  {
    id: 'kasuya-4-6',
    method_id: 'hot-v60',
    name: 'Tetsu Kasuya 4:6',
    author: 'Tetsu Kasuya',
    year: '2016',
    summary: {
      en: '20g · 1:15 · 92°C · 5×20% pulses (WBrC 2016)',
      id: '20g · 1:15 · 92°C · 5×20% tuangan (WBrC 2016)',
    },
    recipe: buildHotFilterBase({
      preset_id: 'kasuya-4-6',
      dose_g: 20,
      ratio: 15,
      water_temp_c: 92,
      grind_microns: 850,
      baseline_grind_microns: 850,
      pour_count: 5,
      pretty_numbers: false,
      target_drawdown_min_s: 205,
      target_drawdown_max_s: 220,
      base_drawdown_min_s: 205,
      base_drawdown_max_s: 220,
      custom_pour_schedule: KASUYA_4_6_SCHEDULE,
    }),
  },
  {
    id: 'hoffmann-1cup-v60',
    method_id: 'hot-v60',
    name: 'James Hoffmann 1-Cup V60',
    author: 'James Hoffmann',
    year: '2022',
    summary: {
      en: '15g · 1:16.7 · 98°C · 5×20% high-extraction V60',
      id: '15g · 1:16.7 · 98°C · 5×20% ekstraksi tinggi',
    },
    recipe: buildHotFilterBase({
      preset_id: 'hoffmann-1cup-v60',
      dose_g: 15,
      ratio: 16.7,
      water_temp_c: 98,
      grind_microns: 550,
      baseline_grind_microns: 550,
      pour_count: 5,
      pretty_numbers: false,
      target_drawdown_min_s: 170,
      target_drawdown_max_s: 190,
      base_drawdown_min_s: 170,
      base_drawdown_max_s: 190,
      custom_pour_schedule: HOFFMANN_1CUP_SCHEDULE,
    }),
  },
  {
    id: 'hedrick-121',
    method_id: 'hot-v60',
    name: 'Lance Hedrick 1-2-1',
    author: 'Lance Hedrick',
    year: '2023',
    summary: {
      en: '15g · 1:16.7 · 95°C · 2-min bloom + single steady pour',
      id: '15g · 1:16.7 · 95°C · Bloom 2 menit + 1 tuangan stabil',
    },
    recipe: buildHotFilterBase({
      preset_id: 'hedrick-121',
      dose_g: 15,
      ratio: 16.7,
      water_temp_c: 95,
      grind_microns: 700,
      baseline_grind_microns: 700,
      pour_count: 3,
      pretty_numbers: false,
      target_drawdown_min_s: 160,
      target_drawdown_max_s: 185,
      base_drawdown_min_s: 160,
      base_drawdown_max_s: 185,
      custom_pour_schedule: HEDRICK_121_SCHEDULE,
    }),
  },
  {
    id: 'dialed-iced-v60',
    method_id: 'japanese-iced-v60',
    name: 'Dialed Flash-Chill',
    author: 'Dialed',
    year: '2026',
    summary: {
      en: '20g · 1:13.5 · 63/37 Ice Last for bright aromatics',
      id: '20g · 1:13.5 · 63/37 Ice Last untuk aroma cerah',
    },
    recipe: buildIcedFilterBase({ preset_id: 'dialed-iced-v60' }),
  },
  {
    id: 'hoffmann-iced-v60',
    method_id: 'japanese-iced-v60',
    name: 'James Hoffmann Iced V60',
    author: 'James Hoffmann',
    year: '2020',
    summary: {
      en: '20g · 1:15.4 · 98°C · 60/40 Ice First, 3 pours',
      id: '20g · 1:15.4 · 98°C · 60/40 Ice First, 3 pour',
    },
    recipe: buildIcedFilterBase({
      preset_id: 'hoffmann-iced-v60',
      dose_g: 20,
      ratio: 15.4,
      water_temp_c: 98,
      grind_microns: 530,
      baseline_grind_microns: 530,
      pour_count: 3,
      pretty_numbers: false,
      ice_config: {
        placement: 'ice_first',
        hot_water_pct: 60,
        server_ice_pct: 40,
        serving_ice_g: 0,
      },
      target_drawdown_min_s: 165,
      target_drawdown_max_s: 180,
      base_drawdown_min_s: 165,
      base_drawdown_max_s: 180,
      custom_pour_schedule: HOFFMANN_ICED_SCHEDULE,
    }),
  },
  {
    id: 'kasuya-4-6-iced',
    method_id: 'japanese-iced-v60',
    name: 'Tetsu Kasuya 4:6 Iced',
    author: 'Tetsu Kasuya',
    year: '2016',
    summary: {
      en: '20g · 1:15 · 92°C · 60/40 Ice First, 5×20% pulses',
      id: '20g · 1:15 · 92°C · 60/40 Ice First, 5×20% tuangan',
    },
    recipe: buildIcedFilterBase({
      preset_id: 'kasuya-4-6-iced',
      dose_g: 20,
      ratio: 15,
      water_temp_c: 92,
      grind_microns: 780,
      baseline_grind_microns: 780,
      pour_count: 5,
      pretty_numbers: false,
      ice_config: {
        placement: 'ice_first',
        hot_water_pct: 60,
        server_ice_pct: 40,
        serving_ice_g: 0,
      },
      target_drawdown_min_s: 200,
      target_drawdown_max_s: 215,
      base_drawdown_min_s: 200,
      base_drawdown_max_s: 215,
      custom_pour_schedule: KASUYA_4_6_ICED_SCHEDULE,
    }),
  },
  {
    id: 'dialed-normale',
    method_id: 'espresso',
    name: 'Dialed Classic Normale',
    author: 'Dialed',
    year: '2026',
    summary: {
      en: '18g · 1:2.0 · 93°C · 6s pre-infusion, 25–32s',
      id: '18g · 1:2.0 · 93°C · 6d pre-infusion, 25–32d',
    },
    recipe: buildEspressoBase({ preset_id: 'dialed-normale' }),
  },
  {
    id: 'cameron-turbo',
    method_id: 'espresso',
    name: 'Modern Turbo Shot',
    author: 'Cameron et al.',
    year: '2020',
    summary: {
      en: '18g · 1:2.5 · 93°C · Coarser grind, 0s pre-infusion, 15–22s',
      id: '18g · 1:2.5 · 93°C · Gilingan lebih kasar, 15–22d',
    },
    recipe: buildEspressoBase({
      preset_id: 'cameron-turbo',
      style: 'turbo',
      dose_g: 18,
      ratio: 2.5,
      water_temp_c: 93,
      grind_microns: 350,
      pre_infusion_s: 0,
      target_time_min_s: 15,
      target_time_max_s: 22,
    }),
  },
  {
    id: 'italian-ristretto',
    method_id: 'espresso',
    name: 'Classic Ristretto',
    author: 'Traditional',
    year: 'Classic',
    summary: {
      en: '18g · 1:1.5 · 91°C · Syrupy texture, 4s pre-infusion, 25–30s',
      id: '18g · 1:1.5 · 91°C · Body kental, 4d pre-infusion, 25–30d',
    },
    recipe: buildEspressoBase({
      preset_id: 'italian-ristretto',
      style: 'ristretto',
      dose_g: 18,
      ratio: 1.5,
      water_temp_c: 91,
      grind_microns: 250,
      pre_infusion_s: 4,
      target_time_min_s: 25,
      target_time_max_s: 30,
    }),
  },
];

export function getBuiltInPresets(methodId: BrewMethodId): BuiltInPreset[] {
  return BUILT_IN_PRESETS.filter((preset) => preset.method_id === methodId);
}

export function getBuiltInPresetById(id: string | null | undefined): BuiltInPreset | undefined {
  if (!id) return undefined;
  return BUILT_IN_PRESETS.find((preset) => preset.id === id);
}

function cloneRecipe(recipe: RecipeConfig): RecipeConfig {
  if (recipe.category === 'espresso') {
    return { ...recipe };
  }
  return {
    ...recipe,
    ...(recipe.ice_config ? { ice_config: { ...recipe.ice_config } } : {}),
    ...(recipe.custom_pour_schedule
      ? {
          custom_pour_schedule: recipe.custom_pour_schedule.map((step) => ({ ...step })),
        }
      : {}),
    base_pour_templates: {
      3: recipe.base_pour_templates[3].map((step) => ({ ...step })),
      4: recipe.base_pour_templates[4].map((step) => ({ ...step })),
      5: recipe.base_pour_templates[5].map((step) => ({ ...step })),
    },
  };
}

export function applyPresetToRecipe(
  methodId: BrewMethodId,
  preset: BuiltInPreset | CustomPreset,
): RecipeConfig {
  const cloned = cloneRecipe(preset.recipe);
  if (cloned.category === 'espresso') {
    return {
      ...cloned,
      id: 'espresso',
      preset_id: preset.id,
    };
  }
  return {
    ...cloned,
    id: methodId === 'japanese-iced-v60' ? 'japanese-iced-v60' : 'hot-v60',
    preset_id: preset.id,
  };
}
