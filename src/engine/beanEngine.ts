import { translate } from '../i18n/useTranslation';
import { PARAMETER_BOUNDS } from './defaults';
import { micronDeltaToClicks, micronsToSetting, stepSettingByClicks } from './grinderEngine';
import type {
  BeanProfile,
  BloomDurationS,
  FilterRecipeConfig,
  GrinderId,
  Language,
  RecipeConfig,
  RoastLevel,
} from './types';

export type FreshnessStage = 'future' | 'too_fresh' | 'peak' | 'mellowing' | 'past_peak';

export interface FreshnessStatus {
  stage: FreshnessStage;
  days: number;
  label: string;
  shortLabel: string;
  summary: string;
  citation: string;
}

export interface RoastDateNudge {
  id: string;
  label: string;
  kind: 'bloom_duration' | 'ratio' | 'grind' | 'pre_infusion';
  value: number;
  delta?: number;
  disabled: boolean;
  disabledReason?: string;
}

interface RestingCurve {
  tooFreshMax: number;
  peakMax: number;
  mellowingMax: number;
}

const ZHAW_CURVES: Record<'filter' | 'espresso', Record<RoastLevel, RestingCurve>> = {
  filter: {
    light: { tooFreshMax: 5, peakMax: 28, mellowingMax: 45 },
    medium: { tooFreshMax: 3, peakMax: 21, mellowingMax: 45 },
    dark: { tooFreshMax: 2, peakMax: 14, mellowingMax: 30 },
  },
  espresso: {
    light: { tooFreshMax: 9, peakMax: 35, mellowingMax: 50 },
    medium: { tooFreshMax: 6, peakMax: 28, mellowingMax: 45 },
    dark: { tooFreshMax: 4, peakMax: 21, mellowingMax: 35 },
  },
};

const MS_PER_DAY = 86_400_000;
const ZHAW_CITATION = 'Smrke et al., ZHAW 2018; Wang & Lim, 2014';

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function getTodayLocalIso(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function daysOffRoast(roastDate: string, now: Date = new Date()): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(roastDate);
  if (!match) {
    return NaN;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const roastMidnight = new Date(year, month - 1, day);
  if (
    roastMidnight.getFullYear() !== year ||
    roastMidnight.getMonth() !== month - 1 ||
    roastMidnight.getDate() !== day
  ) {
    return NaN;
  }
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  // Math.round absorbs 23h/25h DST transitions between local midnights.
  return Math.round((todayMidnight.getTime() - roastMidnight.getTime()) / MS_PER_DAY);
}

function resolveStage(
  days: number,
  category: 'filter' | 'espresso',
  roastLevel: RoastLevel | null,
): FreshnessStage {
  if (!Number.isFinite(days) || days < 0) return 'future';
  const curve = ZHAW_CURVES[category][roastLevel ?? 'medium'];
  if (days <= curve.tooFreshMax) return 'too_fresh';
  if (days <= curve.peakMax) return 'peak';
  if (days <= curve.mellowingMax) return 'mellowing';
  return 'past_peak';
}

export function getFreshnessStatus(
  roastDate: string,
  category: 'filter' | 'espresso',
  roastLevel: RoastLevel | null,
  lang: Language = 'en',
  now: Date = new Date(),
): FreshnessStatus {
  const days = daysOffRoast(roastDate, now);
  const stage = resolveStage(days, category, roastLevel);

  const stageKeys: Record<
    FreshnessStage,
    { labelKey: Parameters<typeof translate>[1]; descKey: Parameters<typeof translate>[1] }
  > = {
    future: { labelKey: 'bean.stageFuture', descKey: 'bean.stageDescFuture' },
    too_fresh: { labelKey: 'bean.stageTooFresh', descKey: 'bean.stageDescTooFresh' },
    peak: { labelKey: 'bean.stagePeak', descKey: 'bean.stageDescPeak' },
    mellowing: { labelKey: 'bean.stageMellowing', descKey: 'bean.stageDescMellowing' },
    past_peak: { labelKey: 'bean.stagePastPeak', descKey: 'bean.stageDescPastPeak' },
  };

  const label = translate(lang, stageKeys[stage].labelKey);
  const summary = translate(lang, stageKeys[stage].descKey);
  const shortLabel =
    stage === 'future'
      ? label
      : lang === 'id'
        ? `H${days} · ${label}`
        : `D${days} · ${label}`;

  return {
    stage,
    days,
    label,
    shortLabel,
    summary,
    citation: ZHAW_CITATION,
  };
}

function getEffectiveFilterBloomS(recipe: FilterRecipeConfig): number {
  return recipe.bloom_duration_s ?? recipe.custom_pour_schedule?.[0]?.end_s ?? 45;
}

function formatGrindFinerNudge(
  absMicrons: number,
  grinderId: GrinderId,
  lang: Language,
): string {
  const clicks = micronDeltaToClicks(absMicrons, grinderId);
  const deltaText =
    grinderId === 'generic-microns'
      ? `-${absMicrons} µm`
      : lang === 'en' && clicks === 1
        ? '-1 click'
        : translate(lang, 'adjuster.clicks', { clicks: -clicks });

  return translate(lang, 'bean.nudgeGrindFiner', { delta: deltaText });
}

function buildGrindNudge(
  recipe: RecipeConfig,
  absMicrons: number,
  grinderId: GrinderId,
  lang: Language,
): RoastDateNudge {
  const methodBounds =
    recipe.category === 'filter'
      ? PARAMETER_BOUNDS.filter.grind_microns
      : PARAMETER_BOUNDS.espresso.grind_microns;
  const clicks = micronDeltaToClicks(absMicrons, grinderId);
  const nextMicrons = stepSettingByClicks(recipe.grind_microns, -clicks, grinderId, methodBounds);
  const moved =
    nextMicrons < recipe.grind_microns &&
    (grinderId === 'generic-microns' ||
      micronsToSetting(nextMicrons, grinderId).clicks !==
        micronsToSetting(recipe.grind_microns, grinderId).clicks);

  const label = formatGrindFinerNudge(absMicrons, grinderId, lang);

  return {
    id: 'roast-nudge-grind-finer',
    label,
    kind: 'grind',
    value: moved ? nextMicrons : recipe.grind_microns,
    delta: -absMicrons,
    disabled: !moved,
    ...(moved ? {} : { disabledReason: translate(lang, 'adjuster.atMinLimit') }),
  };
}

export function getRoastDateNudges(
  recipe: RecipeConfig,
  bean: BeanProfile | undefined,
  grinderId: GrinderId,
  lang: Language = 'en',
  now: Date = new Date(),
): RoastDateNudge[] {
  if (!bean?.roast_date) return [];
  const status = getFreshnessStatus(bean.roast_date, recipe.category, bean.roast_level, lang, now);
  if (
    !Number.isFinite(status.days) ||
    status.stage === 'peak' ||
    status.stage === 'mellowing' ||
    status.stage === 'future'
  ) {
    return [];
  }

  if (recipe.category === 'filter') {
    const currentBloomS = getEffectiveFilterBloomS(recipe);

    if (status.stage === 'too_fresh') {
      const disabled = currentBloomS >= 60;
      return [
        {
          id: 'roast-nudge-bloom-60',
          label: translate(lang, 'bean.nudgeExtendBloom60'),
          kind: 'bloom_duration',
          value: 60,
          disabled,
          ...(disabled
            ? {
                disabledReason:
                  lang === 'id' ? `Sudah ${currentBloomS}d` : `Already ${currentBloomS}s`,
              }
            : {}),
        },
      ];
    }

    const ratioBounds = PARAMETER_BOUNDS.filter.ratio;
    const nextRatio = clamp(round1(recipe.ratio - 0.5), ratioBounds.min, ratioBounds.max);
    const ratioDisabled = nextRatio === recipe.ratio;
    const bloomDisabled = currentBloomS <= 35;

    return [
      {
        id: 'roast-nudge-ratio-tighter',
        label: translate(lang, 'bean.nudgeTightenRatio'),
        kind: 'ratio',
        value: nextRatio,
        delta: -0.5,
        disabled: ratioDisabled,
        ...(ratioDisabled ? { disabledReason: translate(lang, 'adjuster.atMinLimit') } : {}),
      },
      buildGrindNudge(recipe, 30, grinderId, lang),
      {
        id: 'roast-nudge-bloom-35',
        label: translate(lang, 'bean.nudgeShortenBloom35'),
        kind: 'bloom_duration',
        value: 35,
        disabled: bloomDisabled,
        ...(bloomDisabled
          ? {
              disabledReason:
                lang === 'id' ? `Sudah ${currentBloomS}d` : `Already ${currentBloomS}s`,
            }
          : {}),
      },
    ];
  }

  if (status.stage === 'too_fresh') {
    const preBounds = PARAMETER_BOUNDS.espresso.pre_infusion_s;
    const nextPre = clamp(Math.round(recipe.pre_infusion_s + 2), preBounds.min, preBounds.max);
    const disabled = nextPre === recipe.pre_infusion_s;
    return [
      {
        id: 'roast-nudge-preinfusion-plus2',
        label: translate(lang, 'bean.nudgePreInfusionPlus2'),
        kind: 'pre_infusion',
        value: nextPre,
        delta: 2,
        disabled,
        ...(disabled ? { disabledReason: translate(lang, 'adjuster.atMaxLimit') } : {}),
      },
    ];
  }

  return [buildGrindNudge(recipe, 15, grinderId, lang)];
}

export function applyRoastDateNudge(
  recipe: RecipeConfig,
  nudge: RoastDateNudge,
  grinderId: GrinderId,
  lang: Language = 'en',
): { recipe: RecipeConfig; note: string; summary: string } {
  if (nudge.disabled) {
    return {
      recipe: { ...recipe },
      note: nudge.disabledReason ?? nudge.label,
      summary: nudge.disabledReason ?? nudge.label,
    };
  }
  if (nudge.kind === 'bloom_duration' && recipe.category === 'filter') {
    const prevBloom = getEffectiveFilterBloomS(recipe);
    const nextBloom = nudge.value as BloomDurationS;
    const nextRecipe: FilterRecipeConfig = {
      ...recipe,
      bloom_duration_s: nextBloom,
    };
    const unit = lang === 'id' ? 'd' : 's';
    return {
      recipe: nextRecipe,
      note: `${nudge.label} (${nextBloom}${unit})`,
      summary: `Bloom ${prevBloom}${unit} -> ${nextBloom}${unit}`,
    };
  }

  if (nudge.kind === 'ratio' && recipe.category === 'filter') {
    const nextRecipe: FilterRecipeConfig = {
      ...recipe,
      ratio: nudge.value,
    };
    return {
      recipe: nextRecipe,
      note: `${nudge.label} (1:${nudge.value})`,
      summary: `Ratio 1:${recipe.ratio} -> 1:${nudge.value}`,
    };
  }

  if (nudge.kind === 'grind') {
    const prevSetting = micronsToSetting(recipe.grind_microns, grinderId);
    const nextSetting = micronsToSetting(nudge.value, grinderId);
    const nextRecipe: RecipeConfig = {
      ...recipe,
      grind_microns: nudge.value,
    };
    const field = lang === 'id' ? 'Gilingan' : 'Grind';
    return {
      recipe: nextRecipe,
      note: `${nudge.label} (${nextSetting.shortLabel})`,
      summary: `${field} ${prevSetting.shortLabel} -> ${nextSetting.shortLabel}`,
    };
  }

  if (nudge.kind === 'pre_infusion' && recipe.category === 'espresso') {
    const unit = lang === 'id' ? 'd' : 's';
    const nextRecipe: RecipeConfig = {
      ...recipe,
      pre_infusion_s: nudge.value,
    };
    return {
      recipe: nextRecipe,
      note: `${nudge.label} (${nudge.value}${unit})`,
      summary: `Pre-infusion ${recipe.pre_infusion_s}${unit} -> ${nudge.value}${unit}`,
    };
  }

  return {
    recipe: { ...recipe },
    note: nudge.label,
    summary: nudge.label,
  };
}
