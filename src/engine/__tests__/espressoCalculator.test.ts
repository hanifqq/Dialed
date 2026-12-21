import { describe, expect, it } from 'vitest';
import { getDefaultMethodRecipe } from '../defaults';
import {
  applyEspressoShotSize,
  applyEspressoStyle,
  calculateEspressoShot,
} from '../espressoCalculator';

describe('espressoCalculator', () => {
  it('calculates Double/Normale default (18g, 1:2.0, 6s pre-infusion, 25-32s)', () => {
    const recipe = getDefaultMethodRecipe('espresso');
    const result = calculateEspressoShot(recipe);

    expect(result).toEqual({
      targetYieldG: 36,
      avgFlowGps: 1.6,
      targetWindowMinS: 25,
      targetWindowMaxS: 32,
      preInfusionS: 6,
    });
  });

  it('applies shot size presets (single 9g, double 18g, quad 36g)', () => {
    const base = getDefaultMethodRecipe('espresso');

    const single = applyEspressoShotSize(base, 'single');
    expect(single.shot_size).toBe('single');
    expect(single.dose_g).toBe(9);

    const double = applyEspressoShotSize(single, 'double');
    expect(double.shot_size).toBe('double');
    expect(double.dose_g).toBe(18);

    const quad = applyEspressoShotSize(double, 'quad');
    expect(quad.shot_size).toBe('quad');
    expect(quad.dose_g).toBe(36);
  });

  it('applies Turbo style with coarser grind, zero pre-infusion, and 15-22s window', () => {
    const base = getDefaultMethodRecipe('espresso');
    const turbo = applyEspressoStyle(base, 'turbo');

    expect(turbo.style).toBe('turbo');
    expect(turbo.ratio).toBe(2.5);
    expect(turbo.grind_microns).toBe(350);
    expect(turbo.pre_infusion_s).toBe(0);
    expect(turbo.target_time_min_s).toBe(15);
    expect(turbo.target_time_max_s).toBe(22);
  });

  it('restores classic window, grind, and pre-infusion when exiting custom-modified Turbo to Normale', () => {
    const base = getDefaultMethodRecipe('espresso');
    const turbo = applyEspressoStyle(base, 'turbo');
    const modified = {
      ...turbo,
      ratio: 2.7,
      style: 'custom' as const,
    };

    const restored = applyEspressoStyle(modified, 'normale');

    expect(restored.style).toBe('normale');
    expect(restored.ratio).toBe(2.0);
    expect(restored.grind_microns).toBe(275);
    expect(restored.pre_infusion_s).toBe(6);
    expect(restored.target_time_min_s).toBe(25);
    expect(restored.target_time_max_s).toBe(32);
  });

  it('preserves manual grind tweaks when switching between classic styles', () => {
    const base = {
      ...getDefaultMethodRecipe('espresso'),
      grind_microns: 260,
    };

    const ristretto = applyEspressoStyle(base, 'ristretto');

    expect(ristretto.style).toBe('ristretto');
    expect(ristretto.ratio).toBe(1.5);
    expect(ristretto.grind_microns).toBe(260);
    expect(ristretto.pre_infusion_s).toBe(6);
  });
});
