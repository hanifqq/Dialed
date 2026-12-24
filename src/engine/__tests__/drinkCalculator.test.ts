import { describe, expect, it } from 'vitest';
import { getDefaultDrinkRecipe } from '../defaults';
import {
  calculateDrinkBuild,
  DRINK_RATIO_BOUNDS,
  solveEspressoForCupRatio,
  solveProportionalEspressoForCup,
} from '../drinkCalculator';

describe('drinkCalculator', () => {
  it('exposes ratio and format bounds for all 6 drinks', () => {
    expect(Object.keys(DRINK_RATIO_BOUNDS).sort()).toEqual([
      'americano',
      'cafe-latte',
      'cappuccino',
      'cortado',
      'flat-white',
      'iced-shaken-espresso',
    ]);
    expect(DRINK_RATIO_BOUNDS.cortado.smallFormat).toBe(true);
    expect(DRINK_RATIO_BOUNDS['cafe-latte'].smallFormat).toBe(false);
  });

  it('computes Shot Lock iced Americano 4 shots with overflow label', () => {
    const recipe = {
      ...getDefaultDrinkRecipe('americano'),
      mode: 'iced' as const,
      lock_mode: 'shots' as const,
      shot_count: 4 as const,
    };

    const build = calculateDrinkBuild(recipe);

    expect(build.espressoG).toBe(72);
    expect(build.totalVolumeMl).toBe(536);
    expect(build.isOverflow).toBe(true);
    expect(build.cupLabel).toBe('20 oz+ / Split into 2 cups');
    expect(build.layers.map((l) => ({ ingredient: l.ingredient, amountG: l.amountG }))).toEqual([
      { ingredient: 'ice', amountG: 140 },
      { ingredient: 'water', amountG: 324 },
      { ingredient: 'espresso', amountG: 72 },
    ]);
  });

  it('computes Cup Lock iced Cafe Latte 12 oz with anchored ice and 1:3.3 liquid split', () => {
    const recipe = {
      ...getDefaultDrinkRecipe('cafe-latte'),
      mode: 'iced' as const,
      lock_mode: 'cup' as const,
      cup_size_oz: 12 as const,
    };

    const build = calculateDrinkBuild(recipe);

    expect(build.targetFillMl).toBe(302);
    expect(build.espressoG).toBe(47);
    expect(build.totalVolumeMl).toBe(302);
    expect(build.isOverflow).toBe(false);
    expect(build.layers.map((l) => ({ ingredient: l.ingredient, amountG: l.amountG }))).toEqual([
      { ingredient: 'ice', amountG: 100 },
      { ingredient: 'milk', amountG: 155 },
      { ingredient: 'espresso', amountG: 47 },
    ]);
  });

  it('keeps small-format Cortado honest in Cup Lock without inflating espresso', () => {
    const recipe = {
      ...getDefaultDrinkRecipe('cortado'),
      lock_mode: 'cup' as const,
      cup_size_oz: 8 as const,
      shot_count: 2 as const,
    };

    const build = calculateDrinkBuild(recipe);

    expect(build.espressoG).toBe(36);
    expect(build.totalVolumeMl).toBe(72);
    expect(build.cupFillPct).toBe(30);
    expect(build.layers.map((l) => ({ ingredient: l.ingredient, amountG: l.amountG }))).toEqual([
      { ingredient: 'espresso', amountG: 36 },
      { ingredient: 'milk', amountG: 36 },
    ]);
  });

  it('scales anchored ice 60 / 100 / 140g across 1 / 2 / 4 shots on Iced Shaken Espresso', () => {
    const base = getDefaultDrinkRecipe('iced-shaken-espresso');

    const iceByShot = ([1, 2, 4] as const).map((shot_count) => {
      const build = calculateDrinkBuild({ ...base, shot_count });
      return build.layers.find((l) => l.ingredient === 'ice')?.amountG;
    });

    expect(iceByShot).toEqual([60, 100, 140]);
  });

  it('applies ratio_override to shift effective ratio and milk proportion on Cafe Latte', () => {
    const recipe = {
      ...getDefaultDrinkRecipe('cafe-latte'),
      ratio_override: 3.8,
    };

    const build = calculateDrinkBuild(recipe);
    const milkLayer = build.layers.find((l) => l.ingredient === 'milk');

    expect(build.effectiveRatio).toBe(3.8);
    expect(build.espressoG).toBe(36);
    expect(milkLayer?.amountG).toBe(137);
  });

  it('splits cappuccino milk 50/50 into steamed milk and foam with 45% fill at 2 shots', () => {
    const recipe = getDefaultDrinkRecipe('cappuccino');
    const build = calculateDrinkBuild(recipe);

    expect(build.espressoG).toBe(36);
    expect(build.totalVolumeMl).toBe(108);
    expect(build.cupFillPct).toBe(45);
    expect(build.layers.map((l) => ({ ingredient: l.ingredient, amountG: l.amountG }))).toEqual([
      { ingredient: 'espresso', amountG: 36 },
      { ingredient: 'milk', amountG: 36 },
      { ingredient: 'foam', amountG: 36 },
    ]);
  });

  it('computes flat-white 48% fill at 2 shots', () => {
    const recipe = getDefaultDrinkRecipe('flat-white');
    const build = calculateDrinkBuild(recipe);

    expect(build.espressoG).toBe(36);
    expect(build.totalVolumeMl).toBe(115);
    expect(build.cupFillPct).toBe(48);
  });

  it('scales iced-shaken-espresso syrup and milk proportionally in Cup Lock at 8 oz and 12 oz', () => {
    const base = {
      ...getDefaultDrinkRecipe('iced-shaken-espresso'),
      lock_mode: 'cup' as const,
    };

    const build8 = calculateDrinkBuild({ ...base, cup_size_oz: 8 });
    expect(build8.targetFillMl).toBe(204);
    expect(build8.totalVolumeMl).toBe(204);
    expect(build8.layers.map((l) => ({ ingredient: l.ingredient, amountG: l.amountG }))).toEqual([
      { ingredient: 'espresso', amountG: 56 },
      { ingredient: 'syrup', amountG: 19 },
      { ingredient: 'ice', amountG: 60 },
      { ingredient: 'milk', amountG: 69 },
    ]);

    const build12 = calculateDrinkBuild({ ...base, cup_size_oz: 12 });
    expect(build12.targetFillMl).toBe(302);
    expect(build12.totalVolumeMl).toBe(302);
    expect(build12.layers.map((l) => ({ ingredient: l.ingredient, amountG: l.amountG }))).toEqual([
      { ingredient: 'espresso', amountG: 78 },
      { ingredient: 'syrup', amountG: 26 },
      { ingredient: 'ice', amountG: 100 },
      { ingredient: 'milk', amountG: 98 },
    ]);
  });

  it('aligns cupCapacityMl and cupFillPct with recommended cup in Shot Lock', () => {
    const recipe = {
      ...getDefaultDrinkRecipe('americano'),
      mode: 'hot' as const,
      lock_mode: 'shots' as const,
      shot_count: 4 as const,
      cup_size_oz: 12 as const,
    };

    const build = calculateDrinkBuild(recipe);

    expect(build.totalVolumeMl).toBe(396);
    expect(build.cupCapacityMl).toBe(473);
    expect(build.cupFillPct).toBe(84);
    expect(build.cupLabel).toBe('Fits 16 oz');
  });

  it('guards invalid mode on single-mode drinks by falling back to available_modes[0]', () => {
    const recipe = {
      ...getDefaultDrinkRecipe('cortado'),
      mode: 'iced' as const,
    };

    const build = calculateDrinkBuild(recipe);

    expect(build.totalVolumeMl).toBe(72);
    expect(build.layers.map((l) => l.ingredient)).toEqual(['espresso', 'milk']);
  });

  it('locks espresso_g at 36g in 8 oz fit_cup Hot Cafe Latte with 168g milk, 4.7 ratio, and milkier cue', () => {
    const recipe = {
      ...getDefaultDrinkRecipe('cafe-latte'),
      mode: 'hot' as const,
      scale_mode: 'fit_cup' as const,
      cup_size_oz: 8 as const,
      espresso_g: 36,
    };

    const build = calculateDrinkBuild(recipe);

    expect(build.scaleMode).toBe('fit_cup');
    expect(build.espressoG).toBe(36);
    expect(build.targetFillMl).toBe(204);
    expect(build.layers.find((l) => l.ingredient === 'milk')?.amountG).toBe(168);
    expect(build.effectiveRatio).toBe(4.7);
    expect(build.strengthCue).toBe('milkier');
    expect(build.isOverflow).toBe(false);
  });

  it('computes ratio_locked 36g Hot Cafe Latte with 119g milk', () => {
    const recipe = {
      ...getDefaultDrinkRecipe('cafe-latte'),
      mode: 'hot' as const,
      scale_mode: 'ratio_locked' as const,
      espresso_g: 36,
    };

    const build = calculateDrinkBuild(recipe);

    expect(build.espressoG).toBe(36);
    expect(build.effectiveRatio).toBe(3.3);
    expect(build.layers.find((l) => l.ingredient === 'milk')?.amountG).toBe(119);
    expect(build.strengthCue).toBe('balanced');
  });

  it('solves proportional espresso for 8 oz Hot Cafe Latte as 47g and back-solves target ratio', () => {
    const recipe = {
      ...getDefaultDrinkRecipe('cafe-latte'),
      mode: 'hot' as const,
      scale_mode: 'fit_cup' as const,
      cup_size_oz: 8 as const,
      espresso_g: 36,
    };

    expect(solveProportionalEspressoForCup(recipe)).toBe(47);
    expect(solveEspressoForCupRatio(recipe, 2.5)).toBe(58);
    expect(solveEspressoForCupRatio(recipe, 0.5)).toBe(90);
  });

  it('applies manual ice_g and syrup_g overrides and flags fit_cup overflow', () => {
    const shaken = {
      ...getDefaultDrinkRecipe('iced-shaken-espresso'),
      scale_mode: 'ratio_locked' as const,
      espresso_g: 40,
      ice_g: 120,
      syrup_g: 20,
    };
    const shakenBuild = calculateDrinkBuild(shaken);
    expect(shakenBuild.iceG).toBe(120);
    expect(shakenBuild.syrupG).toBe(20);
    expect(shakenBuild.layers.find((l) => l.ingredient === 'milk')?.amountG).toBe(50);

    const overflowLatte = {
      ...getDefaultDrinkRecipe('cafe-latte'),
      mode: 'iced' as const,
      scale_mode: 'fit_cup' as const,
      cup_size_oz: 8 as const,
      espresso_g: 90,
      ice_g: 120,
    };
    const overflowBuild = calculateDrinkBuild(overflowLatte);
    expect(overflowBuild.isOverflow).toBe(true);
    expect(overflowBuild.layers.find((l) => l.ingredient === 'milk')?.amountG).toBe(0);
    expect(overflowBuild.cupLabel).toBe('Cup too small for this espresso + ice');
  });

  it('localizes cup labels, strength cues, and layer labels in Bahasa Indonesia', () => {
    const recipe = {
      ...getDefaultDrinkRecipe('cafe-latte'),
      mode: 'hot' as const,
      scale_mode: 'fit_cup' as const,
      cup_size_oz: 8 as const,
      espresso_g: 36,
    };

    const build = calculateDrinkBuild(recipe, 'id');
    expect(build.cupLabel).toBe('Pas 8 oz');
    expect(build.strengthLabel).toBe('Lebih Susu');
    expect(build.layers[1].label).toBe('Susu Steam');
  });

  it('is idempotent for solveProportionalEspressoForCup and solveEspressoForCupRatio on iced auto-ice drinks', () => {
    const icedLatte = {
      ...getDefaultDrinkRecipe('cafe-latte'),
      mode: 'iced' as const,
      scale_mode: 'fit_cup' as const,
      cup_size_oz: 12 as const,
      espresso_g: 36,
    };

    const solvedProp1 = solveProportionalEspressoForCup(icedLatte);
    const solvedProp2 = solveProportionalEspressoForCup({ ...icedLatte, espresso_g: solvedProp1 });
    expect(solvedProp2).toBe(solvedProp1);

    const solvedRatio1 = solveEspressoForCupRatio(icedLatte, 2.5);
    const solvedRatio2 = solveEspressoForCupRatio({ ...icedLatte, espresso_g: solvedRatio1 }, 2.5);
    expect(solvedRatio2).toBe(solvedRatio1);
  });

  it('preserves 1.75 ratio_override precision on iced-shaken-espresso', () => {
    const recipe = {
      ...getDefaultDrinkRecipe('iced-shaken-espresso'),
      scale_mode: 'ratio_locked' as const,
      espresso_g: 36,
      ratio_override: 1.75,
    };

    const build = calculateDrinkBuild(recipe);
    expect(build.effectiveRatio).toBe(1.75);
    expect(build.layers.find((l) => l.ingredient === 'milk')?.amountG).toBe(63);
  });
});
