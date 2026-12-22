import { PARAMETER_BOUNDS } from './defaults';
import { DRINK_RATIO_BOUNDS } from './drinkCalculator';
import { calculateFilterBrew } from './filterCalculator';
import { micronDeltaToClicks, micronsToSetting, stepSettingByClicks } from './grinderEngine';
import type {
  DrinkRecipeConfig,
  EspressoRecipeConfig,
  FilterRecipeConfig,
  GrinderId,
  PourCount,
  RecipeConfig,
  ShotCount,
} from './types';

export type TroubleshootFixKind =
  | 'grind'
  | 'temp'
  | 'ratio'
  | 'pour_count'
  | 'hot_water_pct'
  | 'ice_placement'
  | 'dose'
  | 'pre_infusion'
  | 'drink_ratio'
  | 'shot_count';

export interface TroubleshootFix {
  id: string;
  label: string;
  kind: TroubleshootFixKind;
  delta: number;
  disabled: boolean;
  disabledReason?: string;
}

export interface TroubleshootSymptom {
  id: string;
  title: string;
  diagnosis: string;
  scienceNote: string;
  citation: string;
  detected: boolean;
  fixes: TroubleshootFix[];
  adviceOnly?: string;
}

interface SymptomSpec {
  id: string;
  title: string;
  notePrefix: string;
  diagnosis: string;
  scienceNote: string;
  citation: string;
  adviceOnly?: string;
  fixes: Array<{ kind: TroubleshootFixKind; delta: number; label?: string }>;
}

const SYMPTOM_NOTE_PREFIXES: Record<string, string> = {
  'hot-v60-too-sour': 'Too sour',
  'hot-v60-too-bitter': 'Too bitter',
  'hot-v60-too-watery': 'Too watery',
  'hot-v60-too-strong': 'Too strong',
  'hot-v60-drawdown-slow': 'Slow drawdown',
  'hot-v60-drawdown-fast': 'Fast drawdown',
  'iced-v60-too-sour': 'Too sour',
  'iced-v60-too-bitter': 'Too bitter',
  'iced-v60-too-watery': 'Too watery',
  'iced-v60-too-strong': 'Too strong',
  'iced-v60-drawdown-slow': 'Slow drawdown',
  'iced-v60-drawdown-fast': 'Fast drawdown',
  'espresso-sour-fast': 'Fast shot',
  'espresso-bitter-slow': 'Slow shot',
  'espresso-channeling': 'Channeling',
  'espresso-too-thin': 'Too thin',
  'espresso-too-harsh': 'Too harsh',
  'espresso-uneven-drips': 'Uneven drips',
  'drink-too-strong': 'Too strong',
  'drink-too-milky': 'Too milky',
  'drink-iced-diluted': 'Iced diluted',
};

const HOT_V60_SYMPTOMS: readonly SymptomSpec[] = [
  {
    id: 'hot-v60-too-sour',
    title: 'Too Sour / Acidic',
    notePrefix: 'Too sour',
    diagnosis: 'Under-extracted',
    scienceNote:
      'Low extraction yield leaves sour acids dominant; finer grinds or warmer water accelerate dissolution.',
    citation: 'Cotter et al., 2023; Batali et al., 2020',
    fixes: [
      { kind: 'grind', delta: -45 },
      { kind: 'temp', delta: 2 },
      { kind: 'ratio', delta: 0.5 },
    ],
  },
  {
    id: 'hot-v60-too-bitter',
    title: 'Too Bitter / Astringent',
    notePrefix: 'Too bitter',
    diagnosis: 'Over-extracted',
    scienceNote:
      'High extraction yield pulls bitter, astringent compounds; coarser grinds or cooler water slow extraction.',
    citation: 'Cotter et al., 2023; Batali et al., 2020',
    fixes: [
      { kind: 'grind', delta: 45 },
      { kind: 'temp', delta: -2 },
      { kind: 'ratio', delta: -0.5 },
    ],
  },
  {
    id: 'hot-v60-too-watery',
    title: 'Too Watery / Weak',
    notePrefix: 'Too watery',
    diagnosis: 'Low strength',
    scienceNote:
      'Lower TDS reads watery; tightening the brew ratio raises strength directly without over-extracting.',
    citation: 'Cotter et al., 2023',
    fixes: [
      { kind: 'ratio', delta: -1.0 },
      { kind: 'grind', delta: -30 },
    ],
  },
  {
    id: 'hot-v60-too-strong',
    title: 'Too Strong / Heavy',
    notePrefix: 'Too strong',
    diagnosis: 'High strength',
    scienceNote:
      'Higher TDS increases perceived intensity; opening the ratio dilutes cleanly.',
    citation: 'Cotter et al., 2023',
    fixes: [
      { kind: 'ratio', delta: 1.0 },
      { kind: 'grind', delta: 30 },
    ],
  },
  {
    id: 'hot-v60-drawdown-slow',
    title: 'Drawdown Too Slow (Stalled)',
    notePrefix: 'Slow drawdown',
    diagnosis: 'Fines clogging filter',
    scienceNote:
      'Percolation drives fine particles down onto the paper filter wall, lowering permeability.',
    citation: 'Moroney et al., 2015',
    fixes: [
      { kind: 'grind', delta: 45 },
      { kind: 'pour_count', delta: -1 },
    ],
  },
  {
    id: 'hot-v60-drawdown-fast',
    title: 'Drawdown Too Fast',
    notePrefix: 'Fast drawdown',
    diagnosis: 'Channeling / too coarse',
    scienceNote:
      'Overly coarse beds or rapid single pours let water bypass intra-grain diffusion.',
    citation: 'Moroney et al., 2015; Wang & Lim, 2014',
    fixes: [
      { kind: 'grind', delta: -45 },
      { kind: 'pour_count', delta: 1 },
    ],
  },
];

const ICED_V60_SYMPTOMS: readonly SymptomSpec[] = [
  {
    id: 'iced-v60-too-sour',
    title: 'Too Sour / Acidic',
    notePrefix: 'Too sour',
    diagnosis: 'Under-extracted',
    scienceNote:
      'More hot water over the bed raises extraction yield before dilution.',
    citation: 'Cotter et al., 2023; Batali et al., 2020',
    fixes: [
      { kind: 'grind', delta: -45 },
      { kind: 'temp', delta: 2 },
      { kind: 'hot_water_pct', delta: 3 },
    ],
  },
  {
    id: 'iced-v60-too-bitter',
    title: 'Too Bitter / Astringent',
    notePrefix: 'Too bitter',
    diagnosis: 'Over-extracted',
    scienceNote:
      'Coarsening or cooling slightly trims late bitter extraction.',
    citation: 'Batali et al., 2020',
    fixes: [
      { kind: 'grind', delta: 45 },
      { kind: 'temp', delta: -2 },
    ],
  },
  {
    id: 'iced-v60-too-watery',
    title: 'Too Watery / Diluted',
    notePrefix: 'Too watery',
    diagnosis: 'Low strength / excess melt',
    scienceNote:
      'Flash-chilling after drawdown avoids premature ice melt and retains aromatics.',
    citation: 'Thermal quenching physics',
    fixes: [
      { kind: 'ratio', delta: -1.0 },
      { kind: 'ice_placement', delta: 1, label: 'Switch to Ice Last' },
      { kind: 'grind', delta: -30 },
    ],
  },
  {
    id: 'iced-v60-too-strong',
    title: 'Too Strong / Heavy',
    notePrefix: 'Too strong',
    diagnosis: 'High strength',
    scienceNote:
      'Shifting slightly more water to ice lowers final TDS while keeping the concentrate crisp.',
    citation: 'Cotter et al., 2023',
    fixes: [
      { kind: 'ratio', delta: 1.0 },
      { kind: 'hot_water_pct', delta: -3 },
    ],
  },
  {
    id: 'iced-v60-drawdown-slow',
    title: 'Drawdown Too Slow (Stalled)',
    notePrefix: 'Slow drawdown',
    diagnosis: 'Fines clogging filter',
    scienceNote:
      'Migrating fines restrict conical filter flow; coarser grinds and fewer agitation pulses restore flow.',
    citation: 'Moroney et al., 2015',
    fixes: [
      { kind: 'grind', delta: 45 },
      { kind: 'pour_count', delta: -1 },
    ],
  },
  {
    id: 'iced-v60-drawdown-fast',
    title: 'Drawdown Too Fast',
    notePrefix: 'Fast drawdown',
    diagnosis: 'Too coarse / channeling',
    scienceNote:
      'Splitting water across more pours slows percolation and lengthens contact time.',
    citation: 'Moroney et al., 2015',
    fixes: [
      { kind: 'grind', delta: -45 },
      { kind: 'pour_count', delta: 1 },
    ],
  },
];

const ESPRESSO_SYMPTOMS: readonly SymptomSpec[] = [
  {
    id: 'espresso-sour-fast',
    title: 'Sour / Fast Shot',
    notePrefix: 'Fast shot',
    diagnosis: 'Under-extracted',
    scienceNote:
      'Fast flow limits soluble dissolution; finer grind or higher yield raises extraction.',
    citation: 'Cotter et al., 2023; Cameron et al., 2020',
    fixes: [
      { kind: 'grind', delta: -30 },
      { kind: 'ratio', delta: 0.2 },
      { kind: 'temp', delta: 1 },
    ],
  },
  {
    id: 'espresso-bitter-slow',
    title: 'Bitter / Slow Shot',
    notePrefix: 'Slow shot',
    diagnosis: 'Over-extracted',
    scienceNote:
      'Long contact or tight yield-to-resistance over-extracts harsh notes; coarser grind speeds flow.',
    citation: 'Cameron et al., 2020',
    fixes: [
      { kind: 'grind', delta: 30 },
      { kind: 'ratio', delta: -0.2 },
      { kind: 'temp', delta: -1 },
    ],
  },
  {
    id: 'espresso-channeling',
    title: 'Sour + Bitter / Channeling',
    notePrefix: 'Channeling',
    diagnosis: 'Inhomogeneous puck flow',
    scienceNote:
      'Grinding past the resistance peak induces channeling, yielding bitter channels beside sour dry pockets.',
    citation: 'Cameron et al., Matter 2020',
    fixes: [
      { kind: 'grind', delta: 30 },
      { kind: 'dose', delta: -1.0 },
      { kind: 'pre_infusion', delta: 2 },
    ],
  },
  {
    id: 'espresso-too-thin',
    title: 'Too Thin / Watery',
    notePrefix: 'Too thin',
    diagnosis: 'High yield or low body',
    scienceNote:
      'Tightening yield ratio increases dissolved solids concentration.',
    citation: 'Cotter et al., 2023',
    fixes: [
      { kind: 'ratio', delta: -0.3 },
      { kind: 'dose', delta: 0.5 },
    ],
  },
  {
    id: 'espresso-too-harsh',
    title: 'Too Harsh / Intense',
    notePrefix: 'Too harsh',
    diagnosis: 'High concentration',
    scienceNote:
      'Slightly longer ratio lowers TDS intensity and softens heavy texture.',
    citation: 'Cotter et al., 2023',
    fixes: [
      { kind: 'ratio', delta: 0.3 },
      { kind: 'temp', delta: -1 },
    ],
  },
  {
    id: 'espresso-uneven-drips',
    title: 'Uneven First Drips',
    notePrefix: 'Uneven drips',
    diagnosis: 'Dry puck resistance / CO₂',
    scienceNote:
      'Gentle pre-wetting clears CO₂ pockets before full bar pressure.',
    citation: 'Smrke et al., 2018; Cameron et al., 2020',
    fixes: [
      { kind: 'pre_infusion', delta: 2 },
      { kind: 'grind', delta: 15 },
    ],
  },
];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function signed(value: number, decimals = 0): string {
  const formatted = decimals > 0 ? Math.abs(value).toFixed(decimals) : String(Math.abs(value));
  return `${value >= 0 ? '+' : '-'}${formatted}`;
}

function getSignedClicks(deltaMicrons: number, grinderId: GrinderId): number {
  const clicks = micronDeltaToClicks(Math.abs(deltaMicrons), grinderId);
  return deltaMicrons < 0 ? -clicks : clicks;
}

function formatGrindFixLabel(deltaMicrons: number, grinderId: GrinderId): string {
  if (grinderId === 'generic-microns') {
    return `Grind ${signed(deltaMicrons)} µm`;
  }
  const signedClicks = getSignedClicks(deltaMicrons, grinderId);
  const unit = Math.abs(signedClicks) === 1 ? 'click' : 'clicks';
  return `Grind ${signed(signedClicks)} ${unit}`;
}

function computeNextMethodValue(
  recipe: RecipeConfig,
  kind: TroubleshootFixKind,
  delta: number,
  grinderId: GrinderId,
): { changed: boolean; nextValue: number | string } {
  if (kind === 'grind') {
    const methodBounds =
      recipe.category === 'filter'
        ? PARAMETER_BOUNDS.filter.grind_microns
        : PARAMETER_BOUNDS.espresso.grind_microns;
    const signedClicks = getSignedClicks(delta, grinderId);
    const nextMicrons = stepSettingByClicks(recipe.grind_microns, signedClicks, grinderId, methodBounds);
    return { changed: nextMicrons !== recipe.grind_microns, nextValue: nextMicrons };
  }

  if (kind === 'temp') {
    const bounds =
      recipe.category === 'filter'
        ? PARAMETER_BOUNDS.filter.water_temp_c
        : PARAMETER_BOUNDS.espresso.water_temp_c;
    const nextTemp = clamp(Math.round(recipe.water_temp_c + delta), bounds.min, bounds.max);
    return { changed: nextTemp !== recipe.water_temp_c, nextValue: nextTemp };
  }

  if (kind === 'ratio') {
    const bounds =
      recipe.category === 'filter' ? PARAMETER_BOUNDS.filter.ratio : PARAMETER_BOUNDS.espresso.ratio;
    const nextRatio = clamp(round1(recipe.ratio + delta), bounds.min, bounds.max);
    return { changed: nextRatio !== recipe.ratio, nextValue: nextRatio };
  }

  if (recipe.category === 'filter') {
    if (kind === 'pour_count') {
      const nextCount = clamp(recipe.pour_count + delta, 3, 5) as PourCount;
      return { changed: nextCount !== recipe.pour_count, nextValue: nextCount };
    }
    if (kind === 'hot_water_pct' && recipe.ice_config) {
      const bounds = PARAMETER_BOUNDS.filter.hot_water_pct;
      const nextPct = clamp(recipe.ice_config.hot_water_pct + delta, bounds.min, bounds.max);
      return { changed: nextPct !== recipe.ice_config.hot_water_pct, nextValue: nextPct };
    }
    if (kind === 'ice_placement' && recipe.ice_config) {
      return { changed: recipe.ice_config.placement !== 'ice_last', nextValue: 'ice_last' };
    }
  }

  if (recipe.category === 'espresso') {
    if (kind === 'dose') {
      const bounds = PARAMETER_BOUNDS.espresso.dose_g;
      const nextDose = clamp(round1(recipe.dose_g + delta), bounds.min, bounds.max);
      return { changed: nextDose !== recipe.dose_g, nextValue: nextDose };
    }
    if (kind === 'pre_infusion') {
      const bounds = PARAMETER_BOUNDS.espresso.pre_infusion_s;
      const nextPre = clamp(Math.round(recipe.pre_infusion_s + delta), bounds.min, bounds.max);
      return { changed: nextPre !== recipe.pre_infusion_s, nextValue: nextPre };
    }
  }

  return { changed: false, nextValue: 0 };
}

function buildMethodFixLabel(
  specFix: { kind: TroubleshootFixKind; delta: number; label?: string },
  grinderId: GrinderId,
): string {
  if (specFix.label) return specFix.label;
  switch (specFix.kind) {
    case 'grind':
      return formatGrindFixLabel(specFix.delta, grinderId);
    case 'temp':
      return `Temp ${signed(specFix.delta)}°C`;
    case 'ratio':
      return `Ratio ${signed(specFix.delta, 1)}`;
    case 'pour_count':
      return `Pour count ${signed(specFix.delta)}`;
    case 'hot_water_pct':
      return `Hot water ${signed(specFix.delta)}%`;
    case 'dose':
      return `Dose ${signed(specFix.delta, 1)}g`;
    case 'pre_infusion':
      return `Pre-infusion ${signed(specFix.delta)}s`;
    default:
      return specFix.kind;
  }
}

function getDetectedSymptomId(recipe: RecipeConfig, lastRecordedTimeS: number | null): string | null {
  if (lastRecordedTimeS === null) return null;

  if (recipe.category === 'filter') {
    const plan = calculateFilterBrew(recipe);
    if (lastRecordedTimeS < plan.expectedDrawdownMinS) {
      return recipe.id === 'hot-v60' ? 'hot-v60-drawdown-fast' : 'iced-v60-drawdown-fast';
    }
    if (lastRecordedTimeS > plan.expectedDrawdownMaxS) {
      return recipe.id === 'hot-v60' ? 'hot-v60-drawdown-slow' : 'iced-v60-drawdown-slow';
    }
    return null;
  }

  if (lastRecordedTimeS < recipe.target_time_min_s) return 'espresso-sour-fast';
  if (lastRecordedTimeS > recipe.target_time_max_s) return 'espresso-bitter-slow';
  return null;
}

export function getMethodTroubleshootSymptoms(
  recipe: RecipeConfig,
  grinderId: GrinderId,
  lastRecordedTimeS: number | null,
): TroubleshootSymptom[] {
  const specs =
    recipe.category === 'espresso'
      ? ESPRESSO_SYMPTOMS
      : recipe.id === 'japanese-iced-v60'
        ? ICED_V60_SYMPTOMS
        : HOT_V60_SYMPTOMS;

  const detectedId = getDetectedSymptomId(recipe, lastRecordedTimeS);

  const symptoms: TroubleshootSymptom[] = specs.map((spec) => ({
    id: spec.id,
    title: spec.title,
    diagnosis: spec.diagnosis,
    scienceNote: spec.scienceNote,
    citation: spec.citation,
    detected: spec.id === detectedId,
    ...(spec.adviceOnly ? { adviceOnly: spec.adviceOnly } : {}),
    fixes: spec.fixes.map((specFix, index) => {
      const { changed } = computeNextMethodValue(recipe, specFix.kind, specFix.delta, grinderId);
      return {
        id: `${spec.id}__${specFix.kind}__${index}`,
        label: buildMethodFixLabel(specFix, grinderId),
        kind: specFix.kind,
        delta: specFix.delta,
        disabled: !changed,
        ...(changed ? {} : { disabledReason: 'At limit' }),
      };
    }),
  }));

  if (!detectedId) return symptoms;
  return [...symptoms.filter((s) => s.detected), ...symptoms.filter((s) => !s.detected)];
}

function getNotePrefix(fix: TroubleshootFix): string {
  const symptomId = fix.id.split('__')[0];
  return SYMPTOM_NOTE_PREFIXES[symptomId] ?? '';
}

function formatMethodNoteAndSummary(
  prefix: string,
  fixLabel: string,
  fieldLabel: string,
  prevText: string,
  nextText: string,
): { note: string; summary: string } {
  const target = prefix ? `${prefix} -> ${fixLabel}` : fixLabel;
  return {
    note: `${target} (${nextText})`,
    summary: `Applied: ${fieldLabel} ${prevText} -> ${nextText}`,
  };
}

function applyFilterFix(
  recipe: FilterRecipeConfig,
  fix: TroubleshootFix,
  grinderId: GrinderId,
): { recipe: FilterRecipeConfig; note: string; summary: string } {
  const prefix = getNotePrefix(fix);
  const { nextValue } = computeNextMethodValue(recipe, fix.kind, fix.delta, grinderId);

  switch (fix.kind) {
    case 'grind': {
      const nextMicrons = nextValue as number;
      const prevSetting = micronsToSetting(recipe.grind_microns, grinderId);
      const nextSetting = micronsToSetting(nextMicrons, grinderId);
      return {
        recipe: { ...recipe, grind_microns: nextMicrons },
        ...formatMethodNoteAndSummary(
          prefix,
          fix.label,
          'Grind',
          prevSetting.shortLabel,
          nextSetting.shortLabel,
        ),
      };
    }
    case 'temp': {
      const nextTemp = nextValue as number;
      return {
        recipe: { ...recipe, water_temp_c: nextTemp },
        ...formatMethodNoteAndSummary(
          prefix,
          fix.label,
          'Temp',
          `${recipe.water_temp_c}°C`,
          `${nextTemp}°C`,
        ),
      };
    }
    case 'ratio': {
      const nextRatio = nextValue as number;
      return {
        recipe: { ...recipe, ratio: nextRatio },
        ...formatMethodNoteAndSummary(
          prefix,
          fix.label,
          'Ratio',
          `1:${recipe.ratio}`,
          `1:${nextRatio}`,
        ),
      };
    }
    case 'pour_count': {
      const nextCount = nextValue as PourCount;
      return {
        recipe: { ...recipe, pour_count: nextCount },
        ...formatMethodNoteAndSummary(
          prefix,
          fix.label,
          'Pour count',
          String(recipe.pour_count),
          String(nextCount),
        ),
      };
    }
    case 'hot_water_pct': {
      if (!recipe.ice_config) {
        return { recipe: { ...recipe }, note: fix.label, summary: `Applied: ${fix.label}` };
      }
      const nextHotPct = nextValue as number;
      return {
        recipe: {
          ...recipe,
          ice_config: {
            ...recipe.ice_config,
            hot_water_pct: nextHotPct,
            server_ice_pct: 100 - nextHotPct,
          },
        },
        ...formatMethodNoteAndSummary(
          prefix,
          fix.label,
          'Hot water',
          `${recipe.ice_config.hot_water_pct}%`,
          `${nextHotPct}%`,
        ),
      };
    }
    case 'ice_placement': {
      if (!recipe.ice_config) {
        return { recipe: { ...recipe }, note: fix.label, summary: `Applied: ${fix.label}` };
      }
      return {
        recipe: {
          ...recipe,
          ice_config: { ...recipe.ice_config, placement: 'ice_last' },
        },
        note: prefix ? `${prefix} -> ${fix.label}` : fix.label,
        summary: 'Applied: Ice placement -> Ice Last',
      };
    }
    default:
      return { recipe: { ...recipe }, note: fix.label, summary: `Applied: ${fix.label}` };
  }
}

function applyEspressoFix(
  recipe: EspressoRecipeConfig,
  fix: TroubleshootFix,
  grinderId: GrinderId,
): { recipe: EspressoRecipeConfig; note: string; summary: string } {
  const prefix = getNotePrefix(fix);
  const { nextValue } = computeNextMethodValue(recipe, fix.kind, fix.delta, grinderId);

  switch (fix.kind) {
    case 'grind': {
      const nextMicrons = nextValue as number;
      const prevSetting = micronsToSetting(recipe.grind_microns, grinderId);
      const nextSetting = micronsToSetting(nextMicrons, grinderId);
      return {
        recipe: { ...recipe, grind_microns: nextMicrons },
        ...formatMethodNoteAndSummary(
          prefix,
          fix.label,
          'Grind',
          prevSetting.shortLabel,
          nextSetting.shortLabel,
        ),
      };
    }
    case 'temp': {
      const nextTemp = nextValue as number;
      return {
        recipe: { ...recipe, water_temp_c: nextTemp },
        ...formatMethodNoteAndSummary(
          prefix,
          fix.label,
          'Temp',
          `${recipe.water_temp_c}°C`,
          `${nextTemp}°C`,
        ),
      };
    }
    case 'ratio': {
      const nextRatio = nextValue as number;
      // Ratio edits move named Espresso presets into 'custom' while leaving Turbo timing bounds intact.
      return {
        recipe: { ...recipe, ratio: nextRatio, style: 'custom' },
        ...formatMethodNoteAndSummary(
          prefix,
          fix.label,
          'Ratio',
          `1:${recipe.ratio}`,
          `1:${nextRatio}`,
        ),
      };
    }
    case 'dose': {
      const nextDose = nextValue as number;
      return {
        recipe: { ...recipe, dose_g: nextDose },
        ...formatMethodNoteAndSummary(
          prefix,
          fix.label,
          'Dose',
          `${recipe.dose_g}g`,
          `${nextDose}g`,
        ),
      };
    }
    case 'pre_infusion': {
      const nextPre = nextValue as number;
      return {
        recipe: { ...recipe, pre_infusion_s: nextPre },
        ...formatMethodNoteAndSummary(
          prefix,
          fix.label,
          'Pre-infusion',
          `${recipe.pre_infusion_s}s`,
          `${nextPre}s`,
        ),
      };
    }
    default:
      return { recipe: { ...recipe }, note: fix.label, summary: `Applied: ${fix.label}` };
  }
}

export function applyMethodFix(
  recipe: RecipeConfig,
  fix: TroubleshootFix,
  grinderId: GrinderId,
): { recipe: RecipeConfig; note: string; summary: string } {
  if (recipe.category === 'filter') {
    return applyFilterFix(recipe, fix, grinderId);
  }
  return applyEspressoFix(recipe, fix, grinderId);
}

function getNextShotCount(recipe: DrinkRecipeConfig): ShotCount | null {
  const bounds = DRINK_RATIO_BOUNDS[recipe.id];
  const isFullCupLock = recipe.lock_mode === 'cup' && !bounds.smallFormat;
  if (isFullCupLock) return null;
  const higher = bounds.allowedShotCounts.find((count) => count > recipe.shot_count);
  return higher ?? null;
}

export function getDrinkTroubleshootSymptoms(recipe: DrinkRecipeConfig): TroubleshootSymptom[] {
  const bounds = DRINK_RATIO_BOUNDS[recipe.id];
  const currentRatio = recipe.ratio_override ?? bounds.defaultRatio;
  const upRatio = clamp(round2(currentRatio + bounds.step), bounds.min, bounds.max);
  const downRatio = clamp(round2(currentRatio - bounds.step), bounds.min, bounds.max);
  const nextShot = getNextShotCount(recipe);

  const canRaiseRatio = upRatio !== currentRatio;
  const canLowerRatio = downRatio !== currentRatio;
  const canRaiseShot = nextShot !== null;

  return [
    {
      id: 'drink-too-strong',
      title: 'Too Strong / Coffee-Forward',
      diagnosis: 'High beverage TDS',
      scienceNote:
        'Raising diluent ratio lowers beverage TDS without changing espresso extraction.',
      citation: 'Cotter et al., 2023',
      detected: false,
      adviceOnly: 'Split extra liquid into a larger glass if near 85% fill.',
      fixes: [
        {
          id: 'drink-too-strong__drink_ratio__0',
          label: `Diluent ratio +${bounds.step}`,
          kind: 'drink_ratio',
          delta: bounds.step,
          disabled: !canRaiseRatio,
          ...(canRaiseRatio ? {} : { disabledReason: 'At limit' }),
        },
      ],
    },
    {
      id: 'drink-too-milky',
      title: 'Too Milky / Watery',
      diagnosis: 'Low beverage TDS',
      scienceNote:
        'Lowering diluent ratio raises perceived body and coffee strength.',
      citation: 'Cotter et al., 2023',
      detected: false,
      fixes: [
        {
          id: 'drink-too-milky__drink_ratio__0',
          label: `Diluent ratio -${bounds.step}`,
          kind: 'drink_ratio',
          delta: -bounds.step,
          disabled: !canLowerRatio,
          ...(canLowerRatio ? {} : { disabledReason: 'At limit' }),
        },
        {
          id: 'drink-too-milky__shot_count__1',
          label: 'Raise shot count',
          kind: 'shot_count',
          delta: nextShot ? nextShot - recipe.shot_count : 1,
          disabled: !canRaiseShot,
          ...(canRaiseShot ? {} : { disabledReason: 'At limit' }),
        },
      ],
    },
    {
      id: 'drink-iced-diluted',
      title: 'Iced Drink Tastes Diluted',
      diagnosis: 'Premature ice melt',
      scienceNote:
        'Pouring hot espresso directly onto ice increases instant melt volume and heat-loss aromatic flash-off.',
      citation: 'Thermal quenching physics',
      detected: false,
      adviceOnly:
        'Use larger ice cubes, pre-chill the glass, or pour espresso over cold milk/water rather than directly onto ice.',
      fixes: [],
    },
  ];
}

export function applyDrinkFix(
  recipe: DrinkRecipeConfig,
  fix: TroubleshootFix,
): { recipe: DrinkRecipeConfig; note: string; summary: string } {
  const prefix = getNotePrefix(fix);
  const bounds = DRINK_RATIO_BOUNDS[recipe.id];

  if (fix.kind === 'drink_ratio') {
    const currentRatio = recipe.ratio_override ?? bounds.defaultRatio;
    const nextRatio = clamp(round2(currentRatio + fix.delta), bounds.min, bounds.max);
    return {
      recipe: { ...recipe, ratio_override: nextRatio },
      ...formatMethodNoteAndSummary(
        prefix,
        fix.label,
        'Diluent ratio',
        `1:${currentRatio}`,
        `1:${nextRatio}`,
      ),
    };
  }

  if (fix.kind === 'shot_count') {
    const nextShot = getNextShotCount(recipe) ?? recipe.shot_count;
    return {
      recipe: { ...recipe, shot_count: nextShot },
      ...formatMethodNoteAndSummary(
        prefix,
        fix.label,
        'Shots',
        String(recipe.shot_count),
        String(nextShot),
      ),
    };
  }

  return { recipe: { ...recipe }, note: fix.label, summary: `Applied: ${fix.label}` };
}
