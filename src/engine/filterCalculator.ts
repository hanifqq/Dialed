import { getPresetText } from './presetsEngine';
import type { CustomPourStep, FilterRecipeConfig, Language, PourCount, PourTemplateStep } from './types';

export type PourTechnique = 'bloom' | 'spiral' | 'concentric' | 'center' | 'swirl';

export interface ComputedPourStep {
  index: number;
  label: string;
  startS: number;
  endS: number;
  deltaG: number;
  cumulativeG: number;
  note: string;
  technique: PourTechnique;
}

export interface FilterBrewPlan {
  totalLiquidG: number;
  hotWaterG: number;
  serverIceG: number;
  servingIceG: number;
  steps: ComputedPourStep[];
  expectedDrawdownMinS: number;
  expectedDrawdownMaxS: number;
  baseDrawdownMinS: number;
  baseDrawdownMaxS: number;
  drawdownDeltaS: number;
  drawdownHint: string | null;
}

const DRAWDOWN_WINDOWS: Record<'hot' | 'iced', Record<PourCount, readonly [number, number]>> = {
  hot: {
    3: [135, 155],
    4: [150, 165],
    5: [165, 185],
  },
  iced: {
    3: [125, 140],
    4: [135, 150],
    5: [145, 160],
  },
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round5(value: number): number {
  return Math.round(value / 5) * 5;
}

function resolveTechnique(index: number, note: string): PourTechnique {
  if (index === 0) return 'bloom';
  const lower = note.toLowerCase();
  if (lower.includes('swirl')) return 'swirl';
  if (lower.includes('center')) return 'center';
  if (lower.includes('spiral')) return 'spiral';
  return 'concentric';
}

function computeCumulativesFromRaw(
  rawHotWater: number,
  rawCumulatives: number[],
  prettyNumbers: boolean,
): { finalTotal: number; cumulatives: number[] } {
  const stepCount = rawCumulatives.length;

  if (!prettyNumbers) {
    const finalTotal = Math.round(rawHotWater);
    const cumulatives: number[] = [];
    for (let i = 0; i < stepCount - 1; i += 1) {
      const remainingSteps = stepCount - 1 - i;
      const prev = i === 0 ? 0 : cumulatives[i - 1];
      cumulatives.push(clamp(Math.round(rawCumulatives[i]), prev + 1, finalTotal - remainingSteps));
    }
    cumulatives.push(finalTotal);
    return { finalTotal, cumulatives };
  }

  const snappedTotal = round5(rawHotWater);
  const finalTotal =
    Math.abs(snappedTotal - rawHotWater) / rawHotWater <= 0.02
      ? snappedTotal
      : Math.round(rawHotWater);

  if (stepCount <= 1) {
    return { finalTotal, cumulatives: [finalTotal] };
  }

  const cumulatives: number[] = [];
  // Keep enough headroom below finalTotal so every remaining pour can be at least 5g.
  const bloomCum = Math.min(
    finalTotal - (stepCount - 1) * 5,
    Math.max(15, round5(rawCumulatives[0])),
  );
  cumulatives.push(bloomCum);

  for (let i = 1; i < stepCount - 1; i += 1) {
    const remainingSteps = stepCount - 1 - i;
    const prev = cumulatives[i - 1];
    cumulatives.push(clamp(round5(rawCumulatives[i]), prev + 5, finalTotal - 5 * remainingSteps));
  }
  cumulatives.push(finalTotal);

  return { finalTotal, cumulatives };
}

function computeCumulatives(
  rawHotWater: number,
  rawBloom: number,
  pourCount: PourCount,
  prettyNumbers: boolean,
): { finalTotal: number; cumulatives: number[] } {
  const remainingPourCount = pourCount - 1;
  const perPour = (rawHotWater - rawBloom) / remainingPourCount;
  const rawCumulatives = Array.from({ length: pourCount }, (_, i) =>
    i === 0 ? rawBloom : rawBloom + perPour * i,
  );
  return computeCumulativesFromRaw(rawHotWater, rawCumulatives, prettyNumbers);
}

function computeCustomCumulatives(
  rawHotWater: number,
  schedule: CustomPourStep[],
  prettyNumbers: boolean,
): { finalTotal: number; cumulatives: number[] } {
  let accPct = 0;
  const rawCumulatives = schedule.map((step) => {
    accPct += step.water_pct;
    return rawHotWater * (accPct / 100);
  });
  return computeCumulativesFromRaw(rawHotWater, rawCumulatives, prettyNumbers);
}

const DEFAULT_TEMPLATE_NOTES_ID: Record<string, string> = {
  'Spiral from center, swirl 3x, wait.': 'Tuang spiral dari tengah, swirl 3x, tunggu.',
  'Slow concentric circles.': 'Lingkaran konsentris perlahan.',
  'Gentle center to edge, swirl 1x at 2:05.': 'Tuang perlahan dari tengah ke tepi, swirl 1x di 2:05.',
  'Gentle center pour. Swirl 1x at 2:20.': 'Tuang perlahan di tengah. Swirl 1x di 2:20.',
  'Gentle center finish, swirl 1x at 2:30.': 'Akhiri perlahan di tengah, swirl 1x di 2:30.',
  'Spiral pour, swirl 3x.': 'Tuang spiral, swirl 3x.',
  'Gentle center to edge, swirl 1x at 1:50.': 'Tuang perlahan dari tengah ke tepi, swirl 1x di 1:50.',
  'Gentle center pour, swirl 1x at 2:05.': 'Tuang perlahan di tengah, swirl 1x di 2:05.',
  'Gentle center finish, swirl 1x at 2:10.': 'Akhiri perlahan di tengah, swirl 1x di 2:10.',
};

function translateDefaultTemplateNote(note: string, lang: Language): string {
  if (lang !== 'id') return note;
  return Object.hasOwn(DEFAULT_TEMPLATE_NOTES_ID, note)
    ? DEFAULT_TEMPLATE_NOTES_ID[note]
    : note;
}

function shiftNoteTimestamps(note: string, shiftS: number, minTimestampS: number): string {
  if (shiftS === 0) return note;
  return note.replace(/\b(\d+):([0-5]\d)(?!\.\d)\b/g, (match, mStr, sStr) => {
    const rawS = Number(mStr) * 60 + Number(sStr);
    if (rawS < minTimestampS) return match;
    return formatDuration(Math.max(0, rawS + shiftS));
  });
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function calculateFilterBrew(
  recipe: FilterRecipeConfig,
  lang: Language = 'en',
): FilterBrewPlan {
  const rawTotalLiquidG = recipe.dose_g * recipe.ratio;
  const totalLiquidG = Math.round(rawTotalLiquidG * 10) / 10;
  const isIced = Boolean(recipe.ice_config);
  const rawHotWater = recipe.ice_config
    ? rawTotalLiquidG * (recipe.ice_config.hot_water_pct / 100)
    : rawTotalLiquidG;
  const serverIceG = recipe.ice_config ? Math.round(rawTotalLiquidG - rawHotWater) : 0;
  // Serving ice sits in the drinking glass and stays outside the brew ratio math.
  const servingIceG = recipe.ice_config ? recipe.ice_config.serving_ice_g : 0;

  const customSchedule =
    recipe.custom_pour_schedule && recipe.custom_pour_schedule.length > 0
      ? recipe.custom_pour_schedule
      : null;

  const rawBloom = Math.min(recipe.dose_g * recipe.bloom_multiplier, rawHotWater * 0.45);
  const { finalTotal, cumulatives } = customSchedule
    ? computeCustomCumulatives(rawHotWater, customSchedule, recipe.pretty_numbers)
    : computeCumulatives(rawHotWater, rawBloom, recipe.pour_count, recipe.pretty_numbers);

  const defaultBloomEnd = customSchedule ? customSchedule[0].end_s : 45;
  const bloomShift =
    recipe.bloom_duration_s !== undefined ? recipe.bloom_duration_s - defaultBloomEnd : 0;

  const steps: ComputedPourStep[] = customSchedule
    ? customSchedule.map((step, index) => {
        const cumulativeG = cumulatives[index];
        const prevCumulative = index === 0 ? 0 : cumulatives[index - 1];
        const startS = index === 0 ? 0 : Math.max(0, step.start_s + bloomShift);
        const endS =
          index === 0
            ? Math.max(10, step.end_s + bloomShift)
            : Math.max(startS + 5, step.end_s + bloomShift);
        return {
          index,
          label: getPresetText(step.labelKey, lang),
          startS,
          endS,
          deltaG: cumulativeG - prevCumulative,
          cumulativeG,
          note: shiftNoteTimestamps(getPresetText(step.noteKey, lang), bloomShift, defaultBloomEnd),
          technique: step.technique,
        };
      })
    : (recipe.base_pour_templates[recipe.pour_count] as PourTemplateStep[]).map((step, index) => {
        const cumulativeG = cumulatives[index];
        const prevCumulative = index === 0 ? 0 : cumulatives[index - 1];
        const startS = index === 0 ? 0 : Math.max(0, step.start_s + bloomShift);
        const endS =
          index === 0
            ? Math.max(10, step.end_s + bloomShift)
            : Math.max(startS + 5, step.end_s + bloomShift);
        const technique = resolveTechnique(index, step.note);
        const localizedNote = translateDefaultTemplateNote(step.note, lang);
        return {
          index,
          label: step.label,
          startS,
          endS,
          deltaG: cumulativeG - prevCumulative,
          cumulativeG,
          note: shiftNoteTimestamps(localizedNote, bloomShift, defaultBloomEnd),
          technique,
        };
      });

  const [templateDrawdownMinS, templateDrawdownMaxS] =
    DRAWDOWN_WINDOWS[isIced ? 'iced' : 'hot'][recipe.pour_count];
  const baseDrawdownMinS = (recipe.base_drawdown_min_s ?? templateDrawdownMinS) + bloomShift;
  const baseDrawdownMaxS = (recipe.base_drawdown_max_s ?? templateDrawdownMaxS) + bloomShift;

  const rawDeltaS = Math.round(((recipe.baseline_grind_microns - recipe.grind_microns) / 45) * 10);
  const drawdownDeltaS = rawDeltaS === 0 ? 0 : rawDeltaS;

  const expectedDrawdownMinS = Math.max(90, baseDrawdownMinS + drawdownDeltaS);
  const expectedDrawdownMaxS = Math.max(
    expectedDrawdownMinS + 10,
    baseDrawdownMaxS + drawdownDeltaS,
  );

  let drawdownHint: string | null = null;
  if (Math.abs(drawdownDeltaS) >= 5) {
    const range = `${formatDuration(expectedDrawdownMinS)}–${formatDuration(expectedDrawdownMaxS)}`;
    if (lang === 'id') {
      drawdownHint =
        drawdownDeltaS > 0
          ? `Gilingan lebih halus: drawdown lebih lambat (~${range})`
          : `Gilingan lebih kasar: drawdown lebih cepat (~${range})`;
    } else {
      drawdownHint =
        drawdownDeltaS > 0
          ? `Finer grind: expect slower drawdown (~${range})`
          : `Coarser grind: expect faster drawdown (~${range})`;
    }
  }

  return {
    totalLiquidG,
    hotWaterG: finalTotal,
    serverIceG,
    servingIceG,
    steps,
    expectedDrawdownMinS,
    expectedDrawdownMaxS,
    baseDrawdownMinS,
    baseDrawdownMaxS,
    drawdownDeltaS,
    drawdownHint,
  };
}
