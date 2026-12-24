import { translate } from '../i18n/useTranslation';
import type {
  CupSizeOz,
  DrinkId,
  DrinkLayer,
  DrinkRecipeConfig,
  DrinkScaleMode,
  Language,
  ShotCount,
} from './types';

export interface DrinkRatioBound {
  defaultRatio: number;
  min: number;
  max: number;
  step: number;
  allowedCupSizes: CupSizeOz[];
  allowedShotCounts: ShotCount[];
  smallFormat: boolean;
}

export type DrinkStrengthCue = 'milkier' | 'balanced' | 'stronger';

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
  scaleMode: DrinkScaleMode;
  strengthCue: DrinkStrengthCue;
  strengthLabel: string;
  iceG: number;
  syrupG: number;
  allowedCupSizes: CupSizeOz[];
  allowedShotCounts: ShotCount[];
  layers: ComputedDrinkLayer[];
}

export const DRINK_EDIT_BOUNDS = {
  espresso_g: { min: 10, max: 90, step: 1 },
  ratio_override: { min: 0.5, max: 6.0, step: 0.1 },
  ice_g: { min: 0, max: 200, step: 5 },
  syrup_g: { min: 0, max: 40, step: 2 },
} as const;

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

export const CUP_CAPACITY_ML: Record<CupSizeOz, number> = {
  8: 240,
  12: 355,
  16: 473,
};

export const TARGET_FILL_ML: Record<CupSizeOz, number> = {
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

const LAYER_LABELS_ID: Record<string, string> = {
  'Hot Water': 'Air Panas',
  'Cold Water': 'Air Dingin',
  Espresso: 'Espresso',
  Ice: 'Es Batu',
  'Ice (Shake 15s)': 'Es Batu (Kocok 15d)',
  'Steamed Milk': 'Susu Steam',
  'Cold Milk': 'Susu Dingin',
  'Thick Foam Cap': 'Lapisan Foam Tebal',
  'Velvety Microfoam': 'Microfoam Halus',
  'Equal Warm Milk': 'Susu Hangat Seimbang',
  Syrup: 'Sirup',
  'Milk Splash': 'Susu Dingin',
};

const LAYER_NOTES_ID: Record<string, string> = {
  'Pour hot water first.': 'Tuang air panas terlebih dahulu.',
  'Pull espresso onto water to preserve crema.': 'Ekstrak espresso di atas air untuk menjaga crema.',
  'Fill glass with ice.': 'Isi gelas dengan es batu.',
  'Add cold water over ice.': 'Tambahkan air dingin di atas es.',
  'Top with fresh espresso.': 'Tuang espresso segar di atasnya.',
  'Pull espresso into warm cup.': 'Ekstrak espresso ke dalam cangkir hangat.',
  'Pour steamed milk with thin microfoam.': 'Tuang susu steam dengan microfoam tipis.',
  'Pour cold milk as thermal buffer.': 'Tuang susu dingin sebagai peredam panas.',
  'Pour espresso over milk.': 'Tuang espresso di atas susu.',
  'Pull espresso into cup.': 'Ekstrak espresso ke dalam cangkir.',
  'Pour equal part steamed milk.': 'Tuang susu steam dengan porsi seimbang.',
  'Finish with dense microfoam cap.': 'Tutup dengan lapisan microfoam padat.',
  'Integrate silky microfoam cleanly.': 'Padukan microfoam halus secara merata.',
  'Pull espresso into small glass.': 'Ekstrak espresso ke dalam gelas kecil.',
  'Cut with equal warm milk.': 'Campurkan dengan susu hangat porsi seimbang.',
  'Add fresh espresso to shaker.': 'Masukkan espresso segar ke shaker.',
  'Add syrup while espresso is hot.': 'Tambahkan sirup selagi espresso panas.',
  'Shake hard with ice for 15s.': 'Kocok kuat bersama es selama 15 detik.',
  'Top with cold milk splash.': 'Tutup dengan tuangan susu dingin.',
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function clampShotCount(shotCount: ShotCount, allowed: ShotCount[]): ShotCount {
  if (allowed.includes(shotCount)) return shotCount;
  return shotCount < allowed[0] ? allowed[0] : allowed[allowed.length - 1];
}

export function getEffectiveDrinkScaleMode(recipe: DrinkRecipeConfig): DrinkScaleMode {
  return recipe.scale_mode ?? (recipe.lock_mode === 'cup' ? 'fit_cup' : 'ratio_locked');
}

export function getEffectiveEspressoG(recipe: DrinkRecipeConfig): number {
  const raw = recipe.espresso_g ?? recipe.shot_count * recipe.espresso_per_shot_g;
  return clamp(Math.round(raw), DRINK_EDIT_BOUNDS.espresso_g.min, DRINK_EDIT_BOUNDS.espresso_g.max);
}

export function getAutoIceG(espressoG: number): number {
  if (espressoG <= 24) return 60;
  if (espressoG <= 45) return 100;
  return 140;
}

export function getAutoSyrupG(espressoG: number): number {
  return Math.round(espressoG / 3);
}

function getEffectiveCupSizeForFit(recipe: DrinkRecipeConfig): CupSizeOz {
  if (recipe.cup_size_oz === 8 || recipe.cup_size_oz === 12 || recipe.cup_size_oz === 16) {
    return recipe.cup_size_oz;
  }
  return 12;
}

export function solveEspressoForCupRatio(recipe: DrinkRecipeConfig, targetRatio: number): number {
  const mode = recipe.available_modes.includes(recipe.mode)
    ? recipe.mode
    : recipe.available_modes[0];
  const cupSize = getEffectiveCupSizeForFit(recipe);
  const targetFillMl = TARGET_FILL_ML[cupSize];
  const currentEspresso = getEffectiveEspressoG(recipe);
  const iceG =
    mode === 'iced'
      ? clamp(recipe.ice_g ?? getAutoIceG(currentEspresso), DRINK_EDIT_BOUNDS.ice_g.min, DRINK_EDIT_BOUNDS.ice_g.max)
      : 0;
  const syrupG =
    recipe.id === 'iced-shaken-espresso'
      ? clamp(recipe.syrup_g ?? getAutoSyrupG(currentEspresso), DRINK_EDIT_BOUNDS.syrup_g.min, DRINK_EDIT_BOUNDS.syrup_g.max)
      : 0;
  const safeRatio = clamp(targetRatio, DRINK_EDIT_BOUNDS.ratio_override.min, DRINK_EDIT_BOUNDS.ratio_override.max);
  const solved = Math.round((targetFillMl - iceG - syrupG) / (1 + safeRatio));
  return clamp(solved, DRINK_EDIT_BOUNDS.espresso_g.min, DRINK_EDIT_BOUNDS.espresso_g.max);
}

export function solveProportionalEspressoForCup(recipe: DrinkRecipeConfig): number {
  const bounds = DRINK_RATIO_BOUNDS[recipe.id];
  const mode = recipe.available_modes.includes(recipe.mode)
    ? recipe.mode
    : recipe.available_modes[0];
  const cupSize = getEffectiveCupSizeForFit(recipe);
  const targetFillMl = TARGET_FILL_ML[cupSize];
  const currentEspresso = getEffectiveEspressoG(recipe);
  const iceG =
    mode === 'iced'
      ? clamp(recipe.ice_g ?? getAutoIceG(currentEspresso), DRINK_EDIT_BOUNDS.ice_g.min, DRINK_EDIT_BOUNDS.ice_g.max)
      : 0;
  const nonIceMl = Math.max(0, targetFillMl - iceG);

  if (recipe.id === 'iced-shaken-espresso') {
    if (recipe.syrup_g != null) {
      const syrupG = clamp(recipe.syrup_g, DRINK_EDIT_BOUNDS.syrup_g.min, DRINK_EDIT_BOUNDS.syrup_g.max);
      const solved = Math.round((nonIceMl - syrupG) / (1 + bounds.defaultRatio));
      return clamp(solved, DRINK_EDIT_BOUNDS.espresso_g.min, DRINK_EDIT_BOUNDS.espresso_g.max);
    }
    const solved = Math.round(nonIceMl / (1 + 1 / 3 + bounds.defaultRatio));
    return clamp(solved, DRINK_EDIT_BOUNDS.espresso_g.min, DRINK_EDIT_BOUNDS.espresso_g.max);
  }

  const solved = Math.round(nonIceMl / (1 + bounds.defaultRatio));
  return clamp(solved, DRINK_EDIT_BOUNDS.espresso_g.min, DRINK_EDIT_BOUNDS.espresso_g.max);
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

function getCupLabel(totalVolumeMl: number, lang: Language): string {
  if (totalVolumeMl <= TARGET_FILL_ML[8]) return lang === 'id' ? 'Pas 8 oz' : 'Fits 8 oz';
  if (totalVolumeMl <= TARGET_FILL_ML[12]) return lang === 'id' ? 'Pas 12 oz' : 'Fits 12 oz';
  if (totalVolumeMl <= TARGET_FILL_ML[16]) return lang === 'id' ? 'Pas 16 oz' : 'Fits 16 oz';
  return lang === 'id' ? '20 oz+ / Bagi ke 2 gelas' : '20 oz+ / Split into 2 cups';
}

function getStrengthCue(effectiveRatio: number, defaultRatio: number): DrinkStrengthCue {
  if (effectiveRatio > defaultRatio + 0.4) return 'milkier';
  if (effectiveRatio < defaultRatio - 0.4) return 'stronger';
  return 'balanced';
}

function getStrengthLabel(cue: DrinkStrengthCue, lang: Language): string {
  switch (cue) {
    case 'milkier':
      return translate(lang, 'drinkDetail.strengthMilkier');
    case 'stronger':
      return translate(lang, 'drinkDetail.strengthStronger');
    case 'balanced':
      return translate(lang, 'drinkDetail.strengthBalanced');
  }
}

export function calculateDrinkBuild(
  recipe: DrinkRecipeConfig,
  lang: Language = 'en',
): DrinkBuildResult {
  const bounds = DRINK_RATIO_BOUNDS[recipe.id];
  const mode = recipe.available_modes.includes(recipe.mode)
    ? recipe.mode
    : recipe.available_modes[0];
  const isLegacyMode = recipe.scale_mode === undefined && recipe.espresso_g === undefined;
  const isLegacyCupLock = isLegacyMode && recipe.lock_mode === 'cup' && !bounds.smallFormat;
  const scaleMode: DrinkScaleMode =
    isLegacyMode && bounds.smallFormat ? 'ratio_locked' : getEffectiveDrinkScaleMode(recipe);

  const cupSize: CupSizeOz =
    scaleMode === 'fit_cup' && !isLegacyCupLock
      ? getEffectiveCupSizeForFit(recipe)
      : bounds.allowedCupSizes.includes(recipe.cup_size_oz)
        ? recipe.cup_size_oz
        : bounds.allowedCupSizes[0];

  let espressoG: number;
  let effectiveRatio: number;
  let iceG = 0;
  let waterG = 0;
  let milkG = 0;
  let foamG = 0;
  let syrupG = 0;
  let isOverflow = false;

  if (isLegacyCupLock) {
    const shotCount = CUP_TO_SHOT_COUNT[cupSize];
    effectiveRatio = recipe.ratio_override ?? bounds.defaultRatio;
    iceG = mode === 'iced' ? ANCHORED_ICE_G[shotCount] : 0;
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
  } else if (scaleMode === 'fit_cup') {
    espressoG = getEffectiveEspressoG(recipe);
    iceG =
      mode === 'iced'
        ? clamp(recipe.ice_g ?? getAutoIceG(espressoG), DRINK_EDIT_BOUNDS.ice_g.min, DRINK_EDIT_BOUNDS.ice_g.max)
        : 0;
    syrupG =
      recipe.id === 'iced-shaken-espresso'
        ? clamp(recipe.syrup_g ?? getAutoSyrupG(espressoG), DRINK_EDIT_BOUNDS.syrup_g.min, DRINK_EDIT_BOUNDS.syrup_g.max)
        : 0;
    const targetFillMl = TARGET_FILL_ML[cupSize];
    isOverflow = espressoG + iceG + syrupG >= targetFillMl;
    const secondaryLiquidG = Math.max(0, targetFillMl - espressoG - iceG - syrupG);
    if (recipe.id === 'americano') {
      waterG = secondaryLiquidG;
    } else if (recipe.id === 'cappuccino') {
      milkG = Math.round(secondaryLiquidG / 2);
      foamG = secondaryLiquidG - milkG;
    } else {
      milkG = secondaryLiquidG;
    }
    effectiveRatio = espressoG > 0 ? round1(secondaryLiquidG / espressoG) : 0;
  } else {
    espressoG = getEffectiveEspressoG(recipe);
    effectiveRatio = clamp(
      round1(recipe.ratio_override ?? bounds.defaultRatio),
      DRINK_EDIT_BOUNDS.ratio_override.min,
      DRINK_EDIT_BOUNDS.ratio_override.max,
    );
    // Preserve exact default ratio precision for iced-shaken-espresso (1.25) when un-overridden.
    if (recipe.ratio_override == null && recipe.id === 'iced-shaken-espresso') {
      effectiveRatio = bounds.defaultRatio;
    }
    iceG =
      mode === 'iced'
        ? clamp(recipe.ice_g ?? getAutoIceG(espressoG), DRINK_EDIT_BOUNDS.ice_g.min, DRINK_EDIT_BOUNDS.ice_g.max)
        : 0;
    syrupG =
      recipe.id === 'iced-shaken-espresso'
        ? clamp(recipe.syrup_g ?? getAutoSyrupG(espressoG), DRINK_EDIT_BOUNDS.syrup_g.min, DRINK_EDIT_BOUNDS.syrup_g.max)
        : 0;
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
    scaleMode === 'ratio_locked'
      ? getRecommendedCupSize(totalVolumeMl, bounds.allowedCupSizes)
      : cupSize;
  const cupCapacityMl = CUP_CAPACITY_ML[effectiveCupSize];
  const targetFillMl = TARGET_FILL_ML[effectiveCupSize];

  if (scaleMode === 'ratio_locked') {
    isOverflow = totalVolumeMl > TARGET_FILL_ML[16];
  }

  const strengthCue = getStrengthCue(effectiveRatio, bounds.defaultRatio);
  const strengthLabel = getStrengthLabel(strengthCue, lang);
  const cupLabel =
    scaleMode === 'fit_cup' && !isLegacyCupLock && isOverflow
      ? translate(lang, 'drinkDetail.cupOverflow')
      : getCupLabel(totalVolumeMl, lang);

  let cumulativeG = 0;
  const layers: ComputedDrinkLayer[] = templateLayers.map((layer) => {
    const amountG = amountsByIngredient[layer.ingredient];
    cumulativeG += amountG;
    return {
      id: layer.id,
      label: lang === 'id' ? (LAYER_LABELS_ID[layer.label] ?? layer.label) : layer.label,
      ingredient: layer.ingredient,
      amountG,
      cumulativeG,
      proportion: totalVolumeMl > 0 ? amountG / totalVolumeMl : 0,
      note: lang === 'id' ? (LAYER_NOTES_ID[layer.note] ?? layer.note) : layer.note,
    };
  });

  return {
    espressoG,
    effectiveRatio,
    totalVolumeMl,
    targetFillMl,
    cupCapacityMl,
    cupFillPct: Math.round((totalVolumeMl / cupCapacityMl) * 100),
    cupLabel,
    isOverflow,
    scaleMode,
    strengthCue,
    strengthLabel,
    iceG,
    syrupG,
    allowedCupSizes:
      scaleMode === 'fit_cup' && !isLegacyCupLock ? [8, 12, 16] : [...bounds.allowedCupSizes],
    allowedShotCounts: [...bounds.allowedShotCounts],
    layers,
  };
}
