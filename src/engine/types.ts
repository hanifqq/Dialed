export type BrewMethodId = 'hot-v60' | 'japanese-iced-v60' | 'espresso';

export type DrinkId =
  | 'americano'
  | 'cafe-latte'
  | 'cappuccino'
  | 'flat-white'
  | 'cortado'
  | 'iced-shaken-espresso';

export type PourCount = 3 | 4 | 5;
export type IcePlacement = 'ice_first' | 'ice_last';
export type ShotSize = 'single' | 'double' | 'quad';
export type EspressoStyle = 'ristretto' | 'normale' | 'lungo' | 'turbo' | 'custom';
export type DrinkMode = 'hot' | 'iced';
export type DrinkLockMode = 'shots' | 'cup';
export type ShotCount = 1 | 2 | 4;
export type CupSizeOz = 8 | 12 | 16;
export type Language = 'en' | 'id';
export type RoastLevel = 'light' | 'medium' | 'dark';
export type BloomDurationS = 35 | 45 | 60;
export type DrinkScaleMode = 'ratio_locked' | 'fit_cup';

export interface BeanProfile {
  name: string;
  roast_date: string | null;
  roast_level: RoastLevel | null;
  bag_notes: string[];
}

export interface CustomPourStep {
  labelKey: string;
  start_s: number;
  end_s: number;
  water_pct: number;
  noteKey: string;
  technique: 'bloom' | 'spiral' | 'concentric' | 'center' | 'swirl';
}

export interface CustomPreset {
  id: string;
  method_id: BrewMethodId;
  name: string;
  note?: string;
  recipe: RecipeConfig;
  created_at: number;
}

export interface PourTemplateStep {
  label: string;
  start_s: number;
  end_s: number;
  note: string;
}

export interface IceConfig {
  placement: IcePlacement;
  hot_water_pct: number; // 45..80
  server_ice_pct: number; // 100 - hot_water_pct
  serving_ice_g: number; // outside brew ratio math
}

export interface FilterRecipeConfig {
  id: 'hot-v60' | 'japanese-iced-v60';
  category: 'filter';
  name: string;
  dose_g: number;
  ratio: number;
  water_temp_c: number;
  grind_microns: number;
  bloom_multiplier: number; // 3.0 Hot V60, 2.5 Japanese Iced V60
  pour_count: PourCount;
  pretty_numbers: boolean;
  ice_config?: IceConfig;
  target_drawdown_min_s: number;
  target_drawdown_max_s: number;
  baseline_grind_microns: number;
  base_pour_templates: Record<PourCount, PourTemplateStep[]>;
  preset_id?: string | null;
  bloom_duration_s?: BloomDurationS;
  custom_pour_schedule?: CustomPourStep[];
  base_drawdown_min_s?: number;
  base_drawdown_max_s?: number;
}

export interface EspressoRecipeConfig {
  id: 'espresso';
  category: 'espresso';
  name: string;
  shot_size: ShotSize;
  style: EspressoStyle;
  dose_g: number;
  ratio: number;
  water_temp_c: number;
  grind_microns: number;
  pre_infusion_s: number; // 0 disables pre-infusion
  target_time_min_s: number;
  target_time_max_s: number;
  preset_id?: string | null;
}

export type RecipeConfig = FilterRecipeConfig | EspressoRecipeConfig;

export interface DrinkLayer {
  id: string;
  label: string;
  ingredient: 'espresso' | 'water' | 'milk' | 'foam' | 'ice' | 'syrup';
  note: string;
}

export interface DrinkRecipeConfig {
  id: DrinkId;
  name: string;
  available_modes: DrinkMode[];
  mode: DrinkMode;
  lock_mode: DrinkLockMode;
  shot_count: ShotCount;
  cup_size_oz: CupSizeOz;
  espresso_per_shot_g: 18;
  ratio_override?: number;
  espresso_g?: number;
  scale_mode?: DrinkScaleMode;
  ice_g?: number | null;
  syrup_g?: number | null;
  layers: Partial<Record<DrinkMode, DrinkLayer[]>>;
}

export interface MethodRuntimeMeta {
  dial_in_note: string;
  last_recorded_time_s: number | null;
  updated_at: number;
  bean?: BeanProfile;
  last_tasted_notes?: string[];
}

export interface MethodState<T extends RecipeConfig = RecipeConfig> {
  recipe: T;
  meta: MethodRuntimeMeta;
}

export interface DrinkState {
  recipe: DrinkRecipeConfig;
  meta: {
    dial_in_note: string;
    updated_at: number;
  };
}

export type GrinderId =
  | 'timemore-c5-esp'
  | 'comandante-c40'
  | '1zpresso-k-ultra'
  | 'niche-zero'
  | 'generic-microns';

export interface UserPreferences {
  grinder_id: GrinderId;
  temp_unit: 'C' | 'F';
  theme: 'system' | 'light' | 'dark';
  sound_enabled: boolean;
  haptics_enabled: boolean;
  language?: Language;
}

export interface PersistedStateV1 {
  version: 1;
  methods: {
    'hot-v60': MethodState<FilterRecipeConfig>;
    'japanese-iced-v60': MethodState<FilterRecipeConfig>;
    espresso: MethodState<EspressoRecipeConfig>;
  };
  drinks: Record<DrinkId, DrinkState>;
  preferences: UserPreferences;
  custom_presets?: CustomPreset[];
}

export interface NumericBound {
  min: number;
  max: number;
  step: number;
}

export interface GrinderPreset {
  id: GrinderId;
  name: string;
  formatDescription: string;
  micronsPerClick: number;
  minClicks: number;
  maxClicks: number;
  minMicrons: number;
  maxMicrons: number;
}

export interface GrinderSetting {
  label: string;
  shortLabel: string;
  clicks: number;
  clampedMicrons: number;
  atLimit: 'min' | 'max' | null;
}

export interface ScienceSource {
  id: string;
  title: string;
  authors: string;
  journal: string;
  year: string;
  finding: string;
  application: string;
}
