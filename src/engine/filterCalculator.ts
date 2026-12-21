import type { FilterRecipeConfig, PourCount, PourTemplateStep } from './types';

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

  if (!prettyNumbers) {
    const finalTotal = Math.round(rawHotWater);
    const cumulatives: number[] = [];
    for (let i = 0; i < pourCount - 1; i += 1) {
      const remainingSteps = pourCount - 1 - i;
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

  const cumulatives: number[] = [];
  // Keep enough headroom below finalTotal so every remaining pour can be at least 5g.
  const bloomCum = Math.min(
    finalTotal - (pourCount - 1) * 5,
    Math.max(15, round5(rawBloom)),
  );
  cumulatives.push(bloomCum);

  for (let i = 1; i < pourCount - 1; i += 1) {
    const remainingSteps = pourCount - 1 - i;
    const prev = cumulatives[i - 1];
    cumulatives.push(clamp(round5(rawCumulatives[i]), prev + 5, finalTotal - 5 * remainingSteps));
  }
  cumulatives.push(finalTotal);

  return { finalTotal, cumulatives };
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function calculateFilterBrew(recipe: FilterRecipeConfig): FilterBrewPlan {
  const totalLiquidG = recipe.dose_g * recipe.ratio;
  const isIced = Boolean(recipe.ice_config);
  const rawHotWater = recipe.ice_config
    ? totalLiquidG * (recipe.ice_config.hot_water_pct / 100)
    : totalLiquidG;
  const serverIceG = recipe.ice_config ? Math.round(totalLiquidG - rawHotWater) : 0;
  // Serving ice sits in the drinking glass and stays outside the brew ratio math.
  const servingIceG = recipe.ice_config ? recipe.ice_config.serving_ice_g : 0;

  const rawBloom = Math.min(recipe.dose_g * recipe.bloom_multiplier, rawHotWater * 0.45);
  const { finalTotal, cumulatives } = computeCumulatives(
    rawHotWater,
    rawBloom,
    recipe.pour_count,
    recipe.pretty_numbers,
  );

  const template: PourTemplateStep[] = recipe.base_pour_templates[recipe.pour_count];
  const steps: ComputedPourStep[] = template.map((step, index) => {
    const cumulativeG = cumulatives[index];
    const prevCumulative = index === 0 ? 0 : cumulatives[index - 1];
    return {
      index,
      label: step.label,
      startS: step.start_s,
      endS: step.end_s,
      deltaG: cumulativeG - prevCumulative,
      cumulativeG,
      note: step.note,
      technique: resolveTechnique(index, step.note),
    };
  });

  const [baseDrawdownMinS, baseDrawdownMaxS] =
    DRAWDOWN_WINDOWS[isIced ? 'iced' : 'hot'][recipe.pour_count];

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
    drawdownHint =
      drawdownDeltaS > 0
        ? `Finer grind: expect slower drawdown (~${range})`
        : `Coarser grind: expect faster drawdown (~${range})`;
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
