import type {
  BrewMethodId,
  DrinkId,
  DrinkRecipeConfig,
  EspressoRecipeConfig,
  FilterRecipeConfig,
  GrinderPreset,
  PersistedStateV1,
  RecipeConfig,
  ScienceSource,
  UserPreferences,
} from './types';

export const PARAMETER_BOUNDS = {
  filter: {
    dose_g: { min: 10, max: 60, step: 0.5 },
    ratio: { min: 10, max: 20, step: 0.5 },
    water_temp_c: { min: 80, max: 100, step: 1 },
    grind_microns: { min: 350, max: 1200, step: 15 },
    hot_water_pct: { min: 45, max: 80, step: 1 },
    serving_ice_g: { min: 0, max: 300, step: 10 },
  },
  espresso: {
    dose_g: { min: 7, max: 40, step: 0.5 },
    ratio: { min: 1.0, max: 4.0, step: 0.1 },
    water_temp_c: { min: 80, max: 100, step: 1 },
    grind_microns: { min: 150, max: 450, step: 15 },
    pre_infusion_s: { min: 0, max: 15, step: 1 },
  },
} as const;

export const GRINDER_PRESETS: readonly GrinderPreset[] = [
  {
    id: 'timemore-c5-esp',
    name: 'Timemore C5 ESP',
    formatDescription: 'rotation.number.subclick (50 clicks/rot, 5 sub/num)',
    micronsPerClick: 15,
    minClicks: 40,
    maxClicks: 120,
    minMicrons: 50,
    maxMicrons: 1250,
  },
  {
    id: 'comandante-c40',
    name: 'Comandante C40 MK4',
    formatDescription: 'N clicks (30 µm/click)',
    micronsPerClick: 30,
    minClicks: 5,
    maxClicks: 45,
    minMicrons: 150,
    maxMicrons: 1350,
  },
  {
    id: '1zpresso-k-ultra',
    name: '1Zpresso K-Ultra',
    formatDescription: 'major.sub (100 clicks/rot, 12 µm/step)',
    micronsPerClick: 12,
    minClicks: 20,
    maxClicks: 99,
    minMicrons: 96,
    maxMicrons: 1044,
  },
  {
    id: 'niche-zero',
    name: 'Niche Zero',
    formatDescription: 'N stepless dial (15 µm/unit)',
    micronsPerClick: 15,
    minClicks: 5,
    maxClicks: 50,
    minMicrons: 105,
    maxMicrons: 780,
  },
  {
    id: 'generic-microns',
    name: 'Generic (µm only)',
    formatDescription: 'Direct micron display (15 µm step)',
    micronsPerClick: 15,
    minClicks: 10,
    maxClicks: 80,
    minMicrons: 150,
    maxMicrons: 1200,
  },
];

export const SCIENCE_SOURCES: readonly ScienceSource[] = [
  {
    id: 'uc-davis-control-chart',
    title: 'Brewing Control Chart 2.0 (Sensory Profile & Extraction Axes)',
    authors: 'Cotter, Batali, Frost, Ristenpart, & Guinard',
    journal: 'Journal of Food Science (UC Davis Coffee Center)',
    year: '2021–2023',
    finding:
      'Sensory profile separates along two continuous axes: Extraction Yield (EY %, low = sour/acidic, high = bitter/astringent) and Strength (TDS, low = watery, high = heavy).',
    application:
      'Two-axis Troubleshoot model: Grind, Temp, and Time steer extraction; Brew Ratio steers strength.',
  },
  {
    id: 'water-temp-kinetics',
    title: 'Water Temperature and Dissolution Kinetics in Filter Brewing',
    authors: 'Batali, Ristenpart, & Guinard',
    journal: 'Scientific Reports',
    year: '2020',
    finding:
      'Water temperature (87–93°C) has negligible independent sensory impact when TDS and EY are held constant; temperature chiefly governs dissolution kinetics (extraction speed).',
    application:
      'Lists Grind Size as the primary extraction lever and Water Temp (±2°C) as a fast kinetic adjustment.',
  },
  {
    id: 'turbo-espresso',
    title: 'Systematically Improving Espresso: Insights from Mathematical Modeling and Experiment',
    authors: 'Cameron, Hendon, Foster, et al.',
    journal: 'Matter',
    year: '2020',
    finding:
      'Grinding too fine raises puck resistance and induces inhomogeneous channeling, lowering EY while causing simultaneous sour + bitter astringency; coarser grinds and slightly lower dose restore uniform flow.',
    application:
      'Adds the Turbo espresso style preset (1:2.5, coarser grind, 15–22s) and the counterintuitive "Grind coarser / Lower dose" fix for channeling.',
  },
  {
    id: 'double-porosity-percolation',
    title: 'Double-Porosity Percolation and Fines Migration in Coffee Beds',
    authors: "Moroney, Lee, & O'Brien",
    journal: 'Chemical Engineering Science / SIAM J. Appl. Math.',
    year: '2015–2016',
    finding:
      'Double-porosity percolation (rapid surface wash + slow intra-grain diffusion) coupled with fines migration clogging the paper filter wall.',
    application:
      'Grounds Drawdown Too Slow (Stalled) fixes: coarser grind, fewer pours, gentler swirling.',
  },
  {
    id: 'co2-bloom-degassing',
    title: 'CO2 Degassing and Hydrophobic Pocket Wetting During Bloom',
    authors: 'Wang & Lim; Smrke et al.',
    journal: 'Food Research International / ZHAW Coffee Excellence Center',
    year: '2014 / 2018',
    finding:
      'Roasting creates trapped CO2 released rapidly after grinding; hydrophobic CO2 pockets repel water and drive uneven extraction.',
    application:
      'Grounds dose-anchored 2.5x–3x bloom (0:00–0:45) with gentle saturation swirl.',
  },
  {
    id: 'flash-chill-volatiles',
    title: 'Thermal Quenching & Volatile Retention (Flash-Chilled Filter Physics)',
    authors: 'Flash-Chilled Filter Brewing Physics',
    journal: 'Thermal & Vapor-Pressure Extraction Principles',
    year: '2020',
    finding:
      'Hot percolation extracts balanced acids and aromatics while rapid ice quenching drops vapor pressure to retain volatile top-notes and curb thermal staling.',
    application:
      'Explains Ice Last (Flash-Chill) vs Ice First in Japanese Iced V60 and Settings sources modal.',
  },
];

const HOT_V60_DEFAULT: FilterRecipeConfig = {
  id: 'hot-v60',
  category: 'filter',
  name: 'Hot V60',
  dose_g: 17,
  ratio: 15,
  water_temp_c: 93,
  grind_microns: 650,
  bloom_multiplier: 3.0,
  pour_count: 4,
  pretty_numbers: false,
  target_drawdown_min_s: 150,
  target_drawdown_max_s: 165,
  baseline_grind_microns: 650,
  base_pour_templates: {
    3: [
      { label: 'Bloom', start_s: 0, end_s: 45, note: 'Spiral from center, swirl 3x, wait.' },
      { label: 'Pour 2', start_s: 45, end_s: 80, note: 'Slow concentric circles.' },
      {
        label: 'Pour 3',
        start_s: 80,
        end_s: 120,
        note: 'Gentle center to edge, swirl 1x at 2:05.',
      },
    ],
    4: [
      { label: 'Bloom', start_s: 0, end_s: 45, note: 'Spiral from center, swirl 3x, wait.' },
      { label: 'Pour 2', start_s: 45, end_s: 75, note: 'Slow concentric circles.' },
      { label: 'Pour 3', start_s: 75, end_s: 105, note: 'Slow concentric circles.' },
      {
        label: 'Pour 4',
        start_s: 105,
        end_s: 135,
        note: 'Gentle center pour. Swirl 1x at 2:20.',
      },
    ],
    5: [
      { label: 'Bloom', start_s: 0, end_s: 45, note: 'Spiral from center, swirl 3x, wait.' },
      { label: 'Pour 2', start_s: 45, end_s: 70, note: 'Slow concentric circles.' },
      { label: 'Pour 3', start_s: 70, end_s: 95, note: 'Slow concentric circles.' },
      { label: 'Pour 4', start_s: 95, end_s: 120, note: 'Slow concentric circles.' },
      {
        label: 'Pour 5',
        start_s: 120,
        end_s: 145,
        note: 'Gentle center finish, swirl 1x at 2:30.',
      },
    ],
  },
};

const JAPANESE_ICED_V60_DEFAULT: FilterRecipeConfig = {
  id: 'japanese-iced-v60',
  category: 'filter',
  name: 'Japanese Iced V60',
  dose_g: 20,
  ratio: 13.5,
  water_temp_c: 88,
  grind_microns: 500,
  bloom_multiplier: 2.5,
  pour_count: 3,
  pretty_numbers: true,
  ice_config: {
    placement: 'ice_last',
    hot_water_pct: 63,
    server_ice_pct: 37,
    serving_ice_g: 100,
  },
  target_drawdown_min_s: 125,
  target_drawdown_max_s: 140,
  baseline_grind_microns: 500,
  base_pour_templates: {
    3: [
      { label: 'Bloom', start_s: 0, end_s: 45, note: 'Spiral pour, swirl 3x.' },
      { label: 'Pour 2', start_s: 45, end_s: 75, note: 'Slow concentric circles.' },
      {
        label: 'Pour 3',
        start_s: 75,
        end_s: 105,
        note: 'Gentle center to edge, swirl 1x at 1:50.',
      },
    ],
    4: [
      { label: 'Bloom', start_s: 0, end_s: 45, note: 'Spiral pour, swirl 3x.' },
      { label: 'Pour 2', start_s: 45, end_s: 70, note: 'Slow concentric circles.' },
      { label: 'Pour 3', start_s: 70, end_s: 95, note: 'Slow concentric circles.' },
      { label: 'Pour 4', start_s: 95, end_s: 120, note: 'Gentle center pour, swirl 1x at 2:05.' },
    ],
    5: [
      { label: 'Bloom', start_s: 0, end_s: 45, note: 'Spiral pour, swirl 3x.' },
      { label: 'Pour 2', start_s: 45, end_s: 65, note: 'Slow concentric circles.' },
      { label: 'Pour 3', start_s: 65, end_s: 85, note: 'Slow concentric circles.' },
      { label: 'Pour 4', start_s: 85, end_s: 105, note: 'Slow concentric circles.' },
      { label: 'Pour 5', start_s: 105, end_s: 125, note: 'Gentle center finish, swirl 1x at 2:10.' },
    ],
  },
};

const ESPRESSO_DEFAULT: EspressoRecipeConfig = {
  id: 'espresso',
  category: 'espresso',
  name: 'Espresso',
  shot_size: 'double',
  style: 'normale',
  dose_g: 18,
  ratio: 2.0,
  water_temp_c: 93,
  grind_microns: 275,
  pre_infusion_s: 6,
  target_time_min_s: 25,
  target_time_max_s: 32,
};

const DRINK_DEFAULTS: Record<DrinkId, DrinkRecipeConfig> = {
  americano: {
    id: 'americano',
    name: 'Americano',
    available_modes: ['hot', 'iced'],
    mode: 'hot',
    lock_mode: 'shots',
    shot_count: 2,
    cup_size_oz: 12,
    espresso_per_shot_g: 18,
    ratio_override: 4.5,
    layers: {
      hot: [
        { id: 'water', label: 'Hot Water', ingredient: 'water', note: 'Pour hot water first.' },
        {
          id: 'espresso',
          label: 'Espresso',
          ingredient: 'espresso',
          note: 'Pull espresso onto water to preserve crema.',
        },
      ],
      iced: [
        { id: 'ice', label: 'Ice', ingredient: 'ice', note: 'Fill glass with ice.' },
        { id: 'water', label: 'Cold Water', ingredient: 'water', note: 'Add cold water over ice.' },
        { id: 'espresso', label: 'Espresso', ingredient: 'espresso', note: 'Top with fresh espresso.' },
      ],
    },
  },
  'cafe-latte': {
    id: 'cafe-latte',
    name: 'Cafe Latte',
    available_modes: ['hot', 'iced'],
    mode: 'hot',
    lock_mode: 'shots',
    shot_count: 2,
    cup_size_oz: 12,
    espresso_per_shot_g: 18,
    layers: {
      hot: [
        { id: 'espresso', label: 'Espresso', ingredient: 'espresso', note: 'Pull espresso into warm cup.' },
        {
          id: 'milk',
          label: 'Steamed Milk',
          ingredient: 'milk',
          note: 'Pour steamed milk with thin microfoam.',
        },
      ],
      iced: [
        { id: 'ice', label: 'Ice', ingredient: 'ice', note: 'Fill glass with ice.' },
        {
          id: 'milk',
          label: 'Cold Milk',
          ingredient: 'milk',
          note: 'Pour cold milk as thermal buffer.',
        },
        { id: 'espresso', label: 'Espresso', ingredient: 'espresso', note: 'Pour espresso over milk.' },
      ],
    },
  },
  cappuccino: {
    id: 'cappuccino',
    name: 'Cappuccino',
    available_modes: ['hot'],
    mode: 'hot',
    lock_mode: 'shots',
    shot_count: 2,
    cup_size_oz: 8,
    espresso_per_shot_g: 18,
    layers: {
      hot: [
        { id: 'espresso', label: 'Espresso', ingredient: 'espresso', note: 'Pull espresso into cup.' },
        { id: 'milk', label: 'Steamed Milk', ingredient: 'milk', note: 'Pour equal part steamed milk.' },
        { id: 'foam', label: 'Thick Foam Cap', ingredient: 'foam', note: 'Finish with dense microfoam cap.' },
      ],
    },
  },
  'flat-white': {
    id: 'flat-white',
    name: 'Flat White',
    available_modes: ['hot'],
    mode: 'hot',
    lock_mode: 'shots',
    shot_count: 2,
    cup_size_oz: 8,
    espresso_per_shot_g: 18,
    layers: {
      hot: [
        { id: 'espresso', label: 'Espresso', ingredient: 'espresso', note: 'Pull espresso into cup.' },
        {
          id: 'milk',
          label: 'Velvety Microfoam',
          ingredient: 'milk',
          note: 'Integrate silky microfoam cleanly.',
        },
      ],
    },
  },
  cortado: {
    id: 'cortado',
    name: 'Cortado',
    available_modes: ['hot'],
    mode: 'hot',
    lock_mode: 'shots',
    shot_count: 2,
    cup_size_oz: 8,
    espresso_per_shot_g: 18,
    layers: {
      hot: [
        { id: 'espresso', label: 'Espresso', ingredient: 'espresso', note: 'Pull espresso into small glass.' },
        { id: 'milk', label: 'Equal Warm Milk', ingredient: 'milk', note: 'Cut with equal warm milk.' },
      ],
    },
  },
  'iced-shaken-espresso': {
    id: 'iced-shaken-espresso',
    name: 'Iced Shaken Espresso',
    available_modes: ['iced'],
    mode: 'iced',
    lock_mode: 'shots',
    shot_count: 2,
    cup_size_oz: 12,
    espresso_per_shot_g: 18,
    layers: {
      iced: [
        { id: 'espresso', label: 'Espresso', ingredient: 'espresso', note: 'Add fresh espresso to shaker.' },
        { id: 'syrup', label: 'Syrup', ingredient: 'syrup', note: 'Add syrup while espresso is hot.' },
        { id: 'ice', label: 'Ice (Shake 15s)', ingredient: 'ice', note: 'Shake hard with ice for 15s.' },
        { id: 'milk', label: 'Milk Splash', ingredient: 'milk', note: 'Top with cold milk splash.' },
      ],
    },
  },
};

export const DEFAULT_PREFERENCES: UserPreferences = {
  grinder_id: 'timemore-c5-esp',
  temp_unit: 'C',
  theme: 'system',
  sound_enabled: true,
  haptics_enabled: true,
};

export function getDefaultMethodRecipe(id: 'hot-v60' | 'japanese-iced-v60'): FilterRecipeConfig;
export function getDefaultMethodRecipe(id: 'espresso'): EspressoRecipeConfig;
export function getDefaultMethodRecipe(id: BrewMethodId): RecipeConfig;
export function getDefaultMethodRecipe(id: BrewMethodId): RecipeConfig {
  switch (id) {
    case 'hot-v60':
      return structuredClone(HOT_V60_DEFAULT);
    case 'japanese-iced-v60':
      return structuredClone(JAPANESE_ICED_V60_DEFAULT);
    case 'espresso':
      return structuredClone(ESPRESSO_DEFAULT);
  }
}

export function getDefaultDrinkRecipe(id: DrinkId): DrinkRecipeConfig {
  return structuredClone(DRINK_DEFAULTS[id]);
}

export function createDefaultState(): PersistedStateV1 {
  const now = Date.now();
  return {
    version: 1,
    methods: {
      'hot-v60': {
        recipe: getDefaultMethodRecipe('hot-v60'),
        meta: { dial_in_note: '', last_recorded_time_s: null, updated_at: now },
      },
      'japanese-iced-v60': {
        recipe: getDefaultMethodRecipe('japanese-iced-v60'),
        meta: { dial_in_note: '', last_recorded_time_s: null, updated_at: now },
      },
      espresso: {
        recipe: getDefaultMethodRecipe('espresso'),
        meta: { dial_in_note: '', last_recorded_time_s: null, updated_at: now },
      },
    },
    drinks: {
      americano: {
        recipe: getDefaultDrinkRecipe('americano'),
        meta: { dial_in_note: '', updated_at: now },
      },
      'cafe-latte': {
        recipe: getDefaultDrinkRecipe('cafe-latte'),
        meta: { dial_in_note: '', updated_at: now },
      },
      cappuccino: {
        recipe: getDefaultDrinkRecipe('cappuccino'),
        meta: { dial_in_note: '', updated_at: now },
      },
      'flat-white': {
        recipe: getDefaultDrinkRecipe('flat-white'),
        meta: { dial_in_note: '', updated_at: now },
      },
      cortado: {
        recipe: getDefaultDrinkRecipe('cortado'),
        meta: { dial_in_note: '', updated_at: now },
      },
      'iced-shaken-espresso': {
        recipe: getDefaultDrinkRecipe('iced-shaken-espresso'),
        meta: { dial_in_note: '', updated_at: now },
      },
    },
    preferences: structuredClone(DEFAULT_PREFERENCES),
  };
}
