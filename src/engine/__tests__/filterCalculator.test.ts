import { describe, expect, it } from 'vitest';
import { getDefaultMethodRecipe } from '../defaults';
import { calculateFilterBrew, formatDuration } from '../filterCalculator';
import { applyPresetToRecipe, getBuiltInPresetById } from '../presetsEngine';

describe('formatDuration', () => {
  it('formats seconds as M:SS with zero-padded seconds', () => {
    expect(formatDuration(45)).toBe('0:45');
    expect(formatDuration(150)).toBe('2:30');
    expect(formatDuration(0)).toBe('0:00');
  });
});

describe('calculateFilterBrew', () => {
  it('calculates Hot V60 default (17g, 1:15, 4p, pretty_numbers: false)', () => {
    const recipe = getDefaultMethodRecipe('hot-v60');
    const plan = calculateFilterBrew(recipe);

    expect(plan.totalLiquidG).toBe(255);
    expect(plan.hotWaterG).toBe(255);
    expect(plan.serverIceG).toBe(0);
    expect(plan.servingIceG).toBe(0);
    expect(plan.steps.map((s) => ({ deltaG: s.deltaG, cumulativeG: s.cumulativeG }))).toEqual([
      { deltaG: 51, cumulativeG: 51 },
      { deltaG: 68, cumulativeG: 119 },
      { deltaG: 68, cumulativeG: 187 },
      { deltaG: 68, cumulativeG: 255 },
    ]);
    expect(plan.expectedDrawdownMinS).toBe(150);
    expect(plan.expectedDrawdownMaxS).toBe(165);
    expect(plan.drawdownDeltaS).toBe(0);
    expect(plan.drawdownHint).toBeNull();
  });

  it('snaps Hot V60 cumulatives to 5g increments when pretty_numbers is true', () => {
    const recipe = getDefaultMethodRecipe('hot-v60');
    recipe.pretty_numbers = true;
    const plan = calculateFilterBrew(recipe);

    expect(Math.abs(plan.hotWaterG - 255) / 255).toBeLessThanOrEqual(0.02);
    for (let i = 0; i < plan.steps.length; i += 1) {
      expect(plan.steps[i].cumulativeG % 5).toBe(0);
      if (i > 0) {
        expect(plan.steps[i].cumulativeG).toBeGreaterThan(plan.steps[i - 1].cumulativeG);
      }
    }
    const deltaSum = plan.steps.reduce((acc, s) => acc + s.deltaG, 0);
    expect(deltaSum).toBe(plan.hotWaterG);
    expect(plan.steps[plan.steps.length - 1].cumulativeG).toBe(plan.hotWaterG);
  });

  it('calculates Japanese Iced V60 default (20g, 1:13.5, 63/37, 3p, pretty_numbers: true)', () => {
    const recipe = getDefaultMethodRecipe('japanese-iced-v60');
    const plan = calculateFilterBrew(recipe);

    expect(plan.totalLiquidG).toBe(270);
    expect(plan.hotWaterG).toBe(170);
    expect(plan.serverIceG).toBe(100);
    expect(plan.servingIceG).toBe(100);
    expect(plan.steps.map((s) => ({ deltaG: s.deltaG, cumulativeG: s.cumulativeG }))).toEqual([
      { deltaG: 50, cumulativeG: 50 },
      { deltaG: 60, cumulativeG: 110 },
      { deltaG: 60, cumulativeG: 170 },
    ]);
  });

  it('keeps tiny filter dose (10g, 1:10, 5p, pretty_numbers: true) strictly monotonic with >=5g steps', () => {
    const recipe = getDefaultMethodRecipe('hot-v60');
    recipe.dose_g = 10;
    recipe.ratio = 10;
    recipe.pour_count = 5;
    recipe.pretty_numbers = true;
    const plan = calculateFilterBrew(recipe);

    expect(plan.hotWaterG).toBe(100);
    expect(plan.steps).toHaveLength(5);
    for (let i = 0; i < plan.steps.length; i += 1) {
      expect(plan.steps[i].deltaG).toBeGreaterThanOrEqual(5);
      if (i > 0) {
        expect(plan.steps[i].cumulativeG).toBeGreaterThan(plan.steps[i - 1].cumulativeG);
      }
    }
    expect(plan.steps[4].cumulativeG).toBe(100);
    const deltaSum = plan.steps.reduce((acc, s) => acc + s.deltaG, 0);
    expect(deltaSum).toBe(100);
  });

  it('updates step count, time windows, and base drawdown window when pour_count changes', () => {
    const hot = getDefaultMethodRecipe('hot-v60');

    hot.pour_count = 3;
    const hot3 = calculateFilterBrew(hot);
    expect(hot3.steps).toHaveLength(3);
    expect(hot3.steps[2].endS).toBe(120);
    expect(hot3.baseDrawdownMinS).toBe(135);
    expect(hot3.baseDrawdownMaxS).toBe(155);

    hot.pour_count = 5;
    const hot5 = calculateFilterBrew(hot);
    expect(hot5.steps).toHaveLength(5);
    expect(hot5.steps[4].endS).toBe(145);
    expect(hot5.baseDrawdownMinS).toBe(165);
    expect(hot5.baseDrawdownMaxS).toBe(185);

    const iced = getDefaultMethodRecipe('japanese-iced-v60');
    iced.pour_count = 4;
    const iced4 = calculateFilterBrew(iced);
    expect(iced4.steps).toHaveLength(4);
    expect(iced4.baseDrawdownMinS).toBe(135);
    expect(iced4.baseDrawdownMaxS).toBe(150);
  });

  it('shifts drawdown window and formats hint on grind changes', () => {
    const fine = getDefaultMethodRecipe('hot-v60');
    fine.grind_microns = 560;
    const finePlan = calculateFilterBrew(fine);
    expect(finePlan.drawdownDeltaS).toBe(20);
    expect(finePlan.expectedDrawdownMinS).toBe(170);
    expect(finePlan.expectedDrawdownMaxS).toBe(185);
    expect(finePlan.drawdownHint).toContain('slower');
    expect(finePlan.drawdownHint).toContain('2:50');
    expect(finePlan.drawdownHint).toContain('3:05');

    const slight = getDefaultMethodRecipe('hot-v60');
    slight.grind_microns = 640;
    const slightPlan = calculateFilterBrew(slight);
    expect(slightPlan.drawdownHint).toBeNull();

    const veryCoarse = getDefaultMethodRecipe('hot-v60');
    veryCoarse.grind_microns = 1200;
    const coarsePlan = calculateFilterBrew(veryCoarse);
    expect(coarsePlan.expectedDrawdownMinS).toBeGreaterThanOrEqual(90);
    expect(coarsePlan.expectedDrawdownMaxS).toBeGreaterThanOrEqual(coarsePlan.expectedDrawdownMinS + 10);
    expect(coarsePlan.drawdownHint).toContain('faster');
  });

  it('maps pour techniques from step index and note keywords', () => {
    const recipe = getDefaultMethodRecipe('hot-v60');
    const plan = calculateFilterBrew(recipe);
    expect(plan.steps[0].technique).toBe('bloom');
    expect(plan.steps[1].technique).toBe('concentric');
    expect(plan.steps[3].technique).toBe('swirl');
  });

  it('shifts bloom, subsequent pours, drawdown, and inline M:SS timestamps when bloom_duration_s is 60 or 35', () => {
    const extended = getDefaultMethodRecipe('hot-v60');
    extended.bloom_duration_s = 60;
    const extPlan = calculateFilterBrew(extended);

    expect(extPlan.steps[0]).toMatchObject({ startS: 0, endS: 60 });
    expect(extPlan.steps[1]).toMatchObject({ startS: 60, endS: 90 });
    expect(extPlan.steps[2]).toMatchObject({ startS: 90, endS: 120 });
    expect(extPlan.steps[3]).toMatchObject({ startS: 120, endS: 150 });
    expect(extPlan.steps[3].note).toContain('2:35');
    expect(extPlan.baseDrawdownMinS).toBe(165);
    expect(extPlan.baseDrawdownMaxS).toBe(180);
    expect(extPlan.expectedDrawdownMinS).toBe(165);
    expect(extPlan.expectedDrawdownMaxS).toBe(180);

    const shortened = getDefaultMethodRecipe('hot-v60');
    shortened.bloom_duration_s = 35;
    const shortPlan = calculateFilterBrew(shortened);

    expect(shortPlan.steps[0]).toMatchObject({ startS: 0, endS: 35 });
    expect(shortPlan.steps[1]).toMatchObject({ startS: 35, endS: 65 });
    expect(shortPlan.steps[3].note).toContain('2:10');
    expect(shortPlan.baseDrawdownMinS).toBe(140);
    expect(shortPlan.baseDrawdownMaxS).toBe(155);
  });

  it('scales Tetsu Kasuya 4:6 custom_pour_schedule to 15g / 225g as five 45g pulses', () => {
    const preset = getBuiltInPresetById('kasuya-4-6')!;
    const recipe = applyPresetToRecipe('hot-v60', preset);
    if (recipe.category !== 'filter') throw new Error('Expected filter recipe');
    recipe.dose_g = 15;
    recipe.ratio = 15;

    const plan = calculateFilterBrew(recipe);
    expect(plan.hotWaterG).toBe(225);
    expect(plan.steps).toHaveLength(5);
    expect(plan.steps.map((s) => s.deltaG)).toEqual([45, 45, 45, 45, 45]);
    expect(plan.steps.map((s) => s.cumulativeG)).toEqual([45, 90, 135, 180, 225]);
  });

  it('preserves Lance Hedrick 1-2-1 default 120s bloom untouched', () => {
    const preset = getBuiltInPresetById('hedrick-121')!;
    const recipe = applyPresetToRecipe('hot-v60', preset);
    if (recipe.category !== 'filter') throw new Error('Expected filter recipe');

    const plan = calculateFilterBrew(recipe);
    expect(plan.steps).toHaveLength(2);
    expect(plan.steps[0]).toMatchObject({ startS: 0, endS: 120, deltaG: 45, cumulativeG: 45 });
    expect(plan.steps[1]).toMatchObject({ startS: 120, endS: 175, deltaG: 206, cumulativeG: 251 });
    expect(plan.expectedDrawdownMinS).toBe(160);
    expect(plan.expectedDrawdownMaxS).toBe(185);
  });

  it('returns Indonesian drawdownHint when lang is id', () => {
    const fine = getDefaultMethodRecipe('hot-v60');
    fine.grind_microns = 560;
    const finePlan = calculateFilterBrew(fine, 'id');
    expect(finePlan.drawdownHint).toContain('Gilingan lebih halus');

    const coarse = getDefaultMethodRecipe('hot-v60');
    coarse.grind_microns = 800;
    const coarsePlan = calculateFilterBrew(coarse, 'id');
    expect(coarsePlan.drawdownHint).toContain('Gilingan lebih kasar');
  });

  it('keeps pre-bloom timestamps (0:10) unshifted while shifting post-bloom swirl (2:00) on hoffmann-1cup-v60', () => {
    const preset = getBuiltInPresetById('hoffmann-1cup-v60')!;
    const shortRecipe = applyPresetToRecipe('hot-v60', preset);
    if (shortRecipe.category !== 'filter') throw new Error('Expected filter recipe');
    shortRecipe.bloom_duration_s = 35;

    const shortPlan = calculateFilterBrew(shortRecipe);
    expect(shortPlan.steps[0].note).toContain('0:10');
    expect(shortPlan.steps[4].note).toContain('1:50');

    const longRecipe = applyPresetToRecipe('hot-v60', preset);
    if (longRecipe.category !== 'filter') throw new Error('Expected filter recipe');
    longRecipe.bloom_duration_s = 60;

    const longPlan = calculateFilterBrew(longRecipe);
    expect(longPlan.steps[0].note).toContain('0:10');
    expect(longPlan.steps[4].note).toContain('2:15');
  });

  it('handles single-pour custom schedule with pretty_numbers true and non-5g total (62g)', () => {
    const recipe = getDefaultMethodRecipe('hot-v60');
    recipe.dose_g = 10;
    recipe.ratio = 6.2;
    recipe.pretty_numbers = true;
    recipe.custom_pour_schedule = [
      { labelKey: 'step.bloom', start_s: 0, end_s: 45, water_pct: 100, noteKey: 'kasuya.bloom', technique: 'bloom' },
    ];

    const plan = calculateFilterBrew(recipe);
    expect(plan.hotWaterG).toBe(62);
    expect(plan.steps).toHaveLength(1);
    expect(plan.steps[0].deltaG).toBe(62);
    expect(plan.steps[0].cumulativeG).toBe(62);
  });

  it('translates default Hot V60 and Iced V60 template notes in ID mode while preserving technique', () => {
    const hot = getDefaultMethodRecipe('hot-v60');
    const hotId = calculateFilterBrew(hot, 'id');
    expect(hotId.steps[0].note).toBe('Tuang spiral dari tengah, swirl 3x, tunggu.');
    expect(hotId.steps[0].technique).toBe('bloom');
    expect(hotId.steps[3].note).toBe('Tuang perlahan di tengah. Swirl 1x di 2:20.');
    expect(hotId.steps[3].technique).toBe('swirl');

    const iced = getDefaultMethodRecipe('japanese-iced-v60');
    const icedId = calculateFilterBrew(iced, 'id');
    expect(icedId.steps[0].note).toBe('Tuang spiral, swirl 3x.');
    expect(icedId.steps[2].note).toBe('Tuang perlahan dari tengah ke tepi, swirl 1x di 1:50.');
  });

  it('rounds totalLiquidG to 1 decimal place without IEEE-754 float artifacts', () => {
    const r1 = getDefaultMethodRecipe('hot-v60');
    r1.dose_g = 15.5;
    r1.ratio = 16.7;
    const plan1 = calculateFilterBrew(r1);
    expect(plan1.totalLiquidG).toBe(258.8);

    const r2 = getDefaultMethodRecipe('hot-v60');
    r2.dose_g = 18.5;
    r2.ratio = 15.4;
    const plan2 = calculateFilterBrew(r2);
    expect(plan2.totalLiquidG).toBe(284.9);
  });

  it('guards prototype keys like noteKey: "toString" when bloom_duration_s is non-default', () => {
    const recipe = getDefaultMethodRecipe('hot-v60');
    recipe.bloom_duration_s = 60;
    recipe.custom_pour_schedule = [
      { labelKey: 'step.bloom', start_s: 0, end_s: 45, water_pct: 20, noteKey: 'toString', technique: 'bloom' },
      { labelKey: 'step.steadyPour', start_s: 45, end_s: 120, water_pct: 80, noteKey: 'constructor', technique: 'spiral' },
    ];

    const plan = calculateFilterBrew(recipe, 'id');
    expect(plan.steps).toHaveLength(2);
    expect(plan.steps[0].note).toBe('toString');
    expect(plan.steps[1].note).toBe('constructor');
  });
});
