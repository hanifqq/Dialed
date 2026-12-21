import type { EspressoRecipeConfig, EspressoStyle, ShotSize } from './types';

export interface EspressoShotCalculation {
  targetYieldG: number;
  avgFlowGps: number;
  targetWindowMinS: number;
  targetWindowMaxS: number;
  preInfusionS: number;
}

const SHOT_SIZE_DOSE_G: Record<ShotSize, number> = {
  single: 9,
  double: 18,
  quad: 36,
};

const CLASSIC_STYLE_RATIOS: Record<'ristretto' | 'normale' | 'lungo', number> = {
  ristretto: 1.5,
  normale: 2.0,
  lungo: 3.0,
};

const CLASSIC_DEFAULTS = {
  grind_microns: 275,
  pre_infusion_s: 6,
  target_time_min_s: 25,
  target_time_max_s: 32,
} as const;

const TURBO_DEFAULTS = {
  ratio: 2.5,
  grind_microns: 350,
  pre_infusion_s: 0,
  target_time_min_s: 15,
  target_time_max_s: 22,
} as const;

export function applyEspressoShotSize(
  recipe: EspressoRecipeConfig,
  shotSize: ShotSize,
): EspressoRecipeConfig {
  return {
    ...recipe,
    shot_size: shotSize,
    dose_g: SHOT_SIZE_DOSE_G[shotSize],
  };
}

export function applyEspressoStyle(
  recipe: EspressoRecipeConfig,
  style: Exclude<EspressoStyle, 'custom'>,
): EspressoRecipeConfig {
  if (style === 'turbo') {
    return {
      ...recipe,
      style: 'turbo',
      ...TURBO_DEFAULTS,
    };
  }

  // Exiting Turbo (even after a Troubleshoot delta turned style into 'custom') restores classic baselines.
  const isExitingTurbo =
    recipe.style === 'turbo' ||
    (recipe.style === 'custom' && recipe.target_time_max_s <= TURBO_DEFAULTS.target_time_max_s);

  return {
    ...recipe,
    style,
    ratio: CLASSIC_STYLE_RATIOS[style],
    ...(isExitingTurbo ? CLASSIC_DEFAULTS : {}),
  };
}

export function calculateEspressoShot(recipe: EspressoRecipeConfig): EspressoShotCalculation {
  const targetYieldG = Math.round(recipe.dose_g * recipe.ratio * 10) / 10;
  const midTarget = (recipe.target_time_min_s + recipe.target_time_max_s) / 2;
  const avgFlowGps =
    Math.round((targetYieldG / Math.max(1, midTarget - recipe.pre_infusion_s)) * 10) / 10;

  return {
    targetYieldG,
    avgFlowGps,
    targetWindowMinS: recipe.target_time_min_s,
    targetWindowMaxS: recipe.target_time_max_s,
    preInfusionS: recipe.pre_infusion_s,
  };
}
