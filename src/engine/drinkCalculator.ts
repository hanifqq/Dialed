import type { CupSizeOz, DrinkId, DrinkLayer, DrinkRecipeConfig, ShotCount } from './types';

export interface DrinkRatioBound {
  defaultRatio: number;
  min: number;
  max: number;
  step: number;
  allowedCupSizes: CupSizeOz[];
  allowedShotCounts: ShotCount[];
  smallFormat: boolean;
}

export interface ComputedDrinkLayer {
  id: string;
  label: string;
  ingredient: DrinkLayer['ingredient'];
  amountG: number;
  cumulativeG: number;
  proportion: number;
  note: string;
}

export interface DrinkBuildResult {
  espressoG: number;
  effectiveRatio: number;
  totalVolumeMl: number;
  targetFillMl: number;
  cupCapacityMl: number;
  cupFillPct: number;
  cupLabel: string;
  isOverflow: boolean;
  allowedCupSizes: CupSizeOz[];
  allowedShotCounts: ShotCount[];
  layers: ComputedDrinkLayer[];
}

export const DRINK_RATIO_BOUNDS: Record<DrinkId, DrinkRatioBound> = {
  americano: {
    defaultRatio: 4.5,
    min: 4.0,
    max: 5.0,
    step: 0.5,
    allowedCupSizes: [8, 12, 16],
    allowedShotCounts: [1, 2, 4],
    smallFormat: false,
  },
  'cafe-latte': {
    defaultRatio: 3.3,
    min: 2.3,
    max: 4.3,
    step: 0.5,
    allowedCupSizes: [8, 12, 16],
    allowedShotCounts: [1, 2, 4],
    smallFormat: false,
  },
  cappuccino: {
    defaultRatio: 2.0,
    min: 1.4,
    max: 2.6,
    step: 0.3,
    allowedCupSizes: [8],
    allowedShotCounts: [1, 2],
    smallFormat: true,
  },
  'flat-white': {
    defaultRatio: 2.2,
    min: 1.2,
    max: 3.2,
    step: 0.5,
    allowedCupSizes: [8],
    allowedShotCounts: [1, 2],
    smallFormat: true,
  },
  cortado: {
    defaultRatio: 1.0,
    min: 0.7,
    max: 1.6,
    step: 0.3,
    allowedCupSizes: [8],
    allowedShotCounts: [1, 2],
    smallFormat: true,
  },
  'iced-shaken-espresso': {
    defaultRatio: 1.25,
    min: 0.75,
    max: 2.25,
    step: 0.5,
    allowedCupSizes: [8, 12, 16],
    allowedShotCounts: [1, 2, 4],
    smallFormat: false,
  },
};

const CUP_CAPACITY_ML: Record<CupSizeOz, number> = {
  8: 240,
  12: 355,
  16: 473,
};

const TARGET_FILL_ML: Record<CupSizeOz, number> = {
  8: 204,
  12: 302,
  16: 402,
};

const ANCHORED_ICE_G: Record<ShotCount, number> = {
  1: 60,
  2: 100,
  4: 140,
};

const CUP_TO_SHOT_COUNT: Record<CupSizeOz, ShotCount> = {
  8: 1,
  12: 2,
  16: 4,
};

function clampShotCount(shotCount: ShotCount, allowed: ShotCount[]): ShotCount {
  if (allowed.includes(shotCount)) return shotCount;
  return shotCount < allowed[0] ? allowed[0] : allowed[allowed.length - 1];
}

function getRecommendedCupSize(totalVolumeMl: number, allowedCupSizes: CupSizeOz[]): CupSizeOz {
  const rawCup: CupSizeOz =
    totalVolumeMl <= TARGET_FILL_ML[8]
      ? 8
      : totalVolumeMl <= TARGET_FILL_ML[12]
        ? 12
        : 16;
  if (allowedCupSizes.includes(rawCup)) return rawCup;
  return rawCup < allowedCupSizes[0]
    ? allowedCupSizes[0]
    : allowedCupSizes[allowedCupSizes.length - 1];
}

function getCupLabel(totalVolumeMl: number): string {
  if (totalVolumeMl <= TARGET_FILL_ML[8]) return 'Fits 8 oz';
  if (totalVolumeMl <= TARGET_FILL_ML[12]) return 'Fits 12 oz';
  if (totalVolumeMl <= TARGET_FILL_ML[16]) return 'Fits 16 oz';
  return '20 oz+ / Split into 2 cups';
}

export function calculateDrinkBuild(recipe: DrinkRecipeConfig): DrinkBuildResult {
  const bounds = DRINK_RATIO_BOUNDS[recipe.id];
  const effectiveRatio = recipe.ratio_override ?? bounds.defaultRatio;
  const mode = recipe.available_modes.includes(recipe.mode)
    ? recipe.mode
    : recipe.available_modes[0];
  const cupSize: CupSizeOz = bounds.allowedCupSizes.includes(recipe.cup_size_oz)
    ? recipe.cup_size_oz
    : bounds.allowedCupSizes[0];

  const isFullCupLock = recipe.lock_mode === 'cup' && !bounds.smallFormat;
  const shotCount = isFullCupLock
    ? CUP_TO_SHOT_COUNT[cupSize]
    : clampShotCount(recipe.shot_count, bounds.allowedShotCounts);

  const iceG = mode === 'iced' ? ANCHORED_ICE_G[shotCount] : 0;

  let espressoG: number;
  let waterG = 0;
  let milkG = 0;
  let foamG = 0;
  let syrupG = 0;

  if (isFullCupLock) {
    const lockedTargetFillMl = TARGET_FILL_ML[cupSize];
    const syrupRatio =
      recipe.id === 'iced-shaken-espresso' ? 6 / recipe.espresso_per_shot_g : 0;
    const nonIceMl = Math.max(0, lockedTargetFillMl - iceG);
    espressoG = Math.round(nonIceMl / (1 + syrupRatio + effectiveRatio));
    syrupG = Math.round(espressoG * syrupRatio);
    const secondaryLiquidG = Math.max(0, nonIceMl - espressoG - syrupG);
    if (recipe.id === 'americano') {
      waterG = secondaryLiquidG;
    } else {
      milkG = secondaryLiquidG;
    }
  } else {
    espressoG = shotCount * recipe.espresso_per_shot_g;
    syrupG = recipe.id === 'iced-shaken-espresso' ? 6 * shotCount : 0;
    const secondaryLiquidG = Math.round(espressoG * effectiveRatio);
    if (recipe.id === 'americano') {
      waterG = secondaryLiquidG;
    } else if (recipe.id === 'cappuccino') {
      milkG = Math.round(secondaryLiquidG / 2);
      foamG = secondaryLiquidG - milkG;
    } else {
      milkG = secondaryLiquidG;
    }
  }

  const amountsByIngredient: Record<DrinkLayer['ingredient'], number> = {
    espresso: espressoG,
    water: waterG,
    milk: milkG,
    foam: foamG,
    ice: iceG,
    syrup: syrupG,
  };

  const templateLayers = recipe.layers[mode] ?? [];
  const totalVolumeMl = templateLayers.reduce(
    (sum, layer) => sum + amountsByIngredient[layer.ingredient],
    0,
  );

  const effectiveCupSize =
    recipe.lock_mode === 'shots'
      ? getRecommendedCupSize(totalVolumeMl, bounds.allowedCupSizes)
      : cupSize;
  const cupCapacityMl = CUP_CAPACITY_ML[effectiveCupSize];
  const targetFillMl = TARGET_FILL_ML[effectiveCupSize];

  let cumulativeG = 0;
  const layers: ComputedDrinkLayer[] = templateLayers.map((layer) => {
    const amountG = amountsByIngredient[layer.ingredient];
    cumulativeG += amountG;
    return {
      id: layer.id,
      label: layer.label,
      ingredient: layer.ingredient,
      amountG,
      cumulativeG,
      proportion: totalVolumeMl > 0 ? amountG / totalVolumeMl : 0,
      note: layer.note,
    };
  });

  return {
    espressoG,
    effectiveRatio,
    totalVolumeMl,
    targetFillMl,
    cupCapacityMl,
    cupFillPct: Math.round((totalVolumeMl / cupCapacityMl) * 100),
    cupLabel: getCupLabel(totalVolumeMl),
    isOverflow: totalVolumeMl > TARGET_FILL_ML[16],
    allowedCupSizes: [...bounds.allowedCupSizes],
    allowedShotCounts: [...bounds.allowedShotCounts],
    layers,
  };
}
