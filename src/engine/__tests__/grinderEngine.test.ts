import { describe, expect, it } from 'vitest';
import {
  GRINDER_PRESETS,
  PARAMETER_BOUNDS,
  SCIENCE_SOURCES,
  createDefaultState,
  getDefaultDrinkRecipe,
  getDefaultMethodRecipe,
} from '../defaults';
import {
  formatTemp,
  getGrinderPreset,
  getSliderGrindBounds,
  micronDeltaToClicks,
  micronsToSetting,
  stepSettingByClicks,
} from '../grinderEngine';

describe('grinderEngine', () => {
  describe('Timemore C5 ESP calibration', () => {
    it('maps anchor micron values to rotation.number.subclick (clicks)', () => {
      expect(micronsToSetting(275, 'timemore-c5-esp')).toEqual({
        label: '1.1.0 (55)',
        shortLabel: '1.1.0',
        clicks: 55,
        clampedMicrons: 275,
        atLimit: null,
      });
      expect(micronsToSetting(500, 'timemore-c5-esp')).toEqual({
        label: '1.4.0 (70)',
        shortLabel: '1.4.0',
        clicks: 70,
        clampedMicrons: 500,
        atLimit: null,
      });
      expect(micronsToSetting(605, 'timemore-c5-esp')).toEqual({
        label: '1.5.2 (77)',
        shortLabel: '1.5.2',
        clicks: 77,
        clampedMicrons: 605,
        atLimit: null,
      });
      expect(micronsToSetting(650, 'timemore-c5-esp')).toEqual({
        label: '1.6.0 (80)',
        shortLabel: '1.6.0',
        clicks: 80,
        clampedMicrons: 650,
        atLimit: null,
      });
    });
  });

  describe('Comandante C40 MK4 calibration', () => {
    it('maps anchor micron values to N clicks', () => {
      expect(micronsToSetting(275, 'comandante-c40')).toMatchObject({
        label: '9 clicks',
        clicks: 9,
        clampedMicrons: 270,
        atLimit: null,
      });
      expect(micronsToSetting(500, 'comandante-c40')).toMatchObject({
        label: '17 clicks',
        clicks: 17,
        clampedMicrons: 510,
        atLimit: null,
      });
      expect(micronsToSetting(650, 'comandante-c40')).toMatchObject({
        label: '22 clicks',
        clicks: 22,
        clampedMicrons: 660,
        atLimit: null,
      });
    });
  });

  describe('1Zpresso K-Ultra calibration', () => {
    it('maps anchor micron values to major.sub', () => {
      expect(micronsToSetting(275, '1zpresso-k-ultra')).toMatchObject({
        label: '3.5',
        shortLabel: '3.5',
        clicks: 35,
        atLimit: null,
      });
      expect(micronsToSetting(500, '1zpresso-k-ultra')).toMatchObject({
        label: '5.4',
        shortLabel: '5.4',
        clicks: 54,
        atLimit: null,
      });
      expect(micronsToSetting(650, '1zpresso-k-ultra')).toMatchObject({
        label: '6.6',
        shortLabel: '6.6',
        clicks: 66,
        atLimit: null,
      });
    });
  });

  describe('Niche Zero calibration', () => {
    it('maps anchor micron values to stepless dial numbers', () => {
      expect(micronsToSetting(275, 'niche-zero')).toMatchObject({
        label: '16',
        clicks: 16,
        atLimit: null,
      });
      expect(micronsToSetting(500, 'niche-zero')).toMatchObject({
        label: '31',
        clicks: 31,
        atLimit: null,
      });
      expect(micronsToSetting(650, 'niche-zero')).toMatchObject({
        label: '41',
        clicks: 41,
        atLimit: null,
      });
    });

    it('clamps out-of-range microns without mutating caller input', () => {
      const targetMicrons = 950;
      const result = micronsToSetting(targetMicrons, 'niche-zero');
      expect(result).toEqual({
        label: '50',
        shortLabel: '50',
        clicks: 50,
        clampedMicrons: 780,
        atLimit: 'max',
      });
      expect(targetMicrons).toBe(950);
    });

    it('clamps below-minimum microns with atLimit min', () => {
      expect(micronsToSetting(50, 'niche-zero')).toMatchObject({
        label: '5',
        clicks: 5,
        clampedMicrons: 105,
        atLimit: 'min',
      });
    });
  });

  describe('Generic microns calibration', () => {
    it('displays direct microns within bounds', () => {
      expect(micronsToSetting(650, 'generic-microns')).toMatchObject({
        label: '650 µm',
        shortLabel: '650 µm',
        clampedMicrons: 650,
        atLimit: null,
      });
    });
  });

  describe('getSliderGrindBounds', () => {
    it('intersects grinder bounds with method safe bounds', () => {
      expect(getSliderGrindBounds('niche-zero', { min: 350, max: 1200 })).toEqual({
        min: 350,
        max: 780,
        step: 15,
      });
    });
  });

  describe('micronDeltaToClicks', () => {
    it('converts micron deltas to click counts per grinder resolution', () => {
      expect(micronDeltaToClicks(45, 'comandante-c40')).toBe(2);
      expect(micronDeltaToClicks(45, 'timemore-c5-esp')).toBe(3);
      expect(micronDeltaToClicks(45, '1zpresso-k-ultra')).toBe(4);
      expect(micronDeltaToClicks(15, 'comandante-c40')).toBe(1);
    });
  });

  describe('stepSettingByClicks', () => {
    it('steps microns by click delta and clamps to method and grinder bounds', () => {
      expect(
        stepSettingByClicks(650, -3, 'timemore-c5-esp', { min: 350, max: 1200 }),
      ).toBe(605);
    });
  });

  describe('formatTemp', () => {
    it('formats Celsius and Fahrenheit temperatures', () => {
      expect(formatTemp(93, 'C')).toBe('93°C');
      expect(formatTemp(93, 'F')).toBe('199°F');
    });
  });

  describe('presets, defaults, and science registry', () => {
    it('provides all 5 grinder presets', () => {
      expect(GRINDER_PRESETS).toHaveLength(5);
      expect(getGrinderPreset('timemore-c5-esp').name).toBe('Timemore C5 ESP');
    });

    it('provides all 6 peer-reviewed science sources', () => {
      expect(SCIENCE_SOURCES).toHaveLength(6);
      for (const source of SCIENCE_SOURCES) {
        expect(source.id).toBeTruthy();
        expect(source.title).toBeTruthy();
        expect(source.authors).toBeTruthy();
        expect(source.journal).toBeTruthy();
        expect(source.year).toBeTruthy();
        expect(source.finding).toBeTruthy();
        expect(source.application).toBeTruthy();
      }
    });

    it('exposes parameter bounds matching spec Section 4', () => {
      expect(PARAMETER_BOUNDS.filter.dose_g).toEqual({ min: 10, max: 60, step: 0.5 });
      expect(PARAMETER_BOUNDS.espresso.ratio).toEqual({ min: 1.0, max: 4.0, step: 0.1 });
    });

    it('returns deep-cloned state from createDefaultState()', () => {
      const first = createDefaultState();
      first.methods['hot-v60'].recipe.dose_g = 99;
      first.methods['japanese-iced-v60'].recipe.base_pour_templates[3][0].note = 'mutated';
      first.drinks.americano.recipe.layers.hot![0].label = 'mutated';

      const second = createDefaultState();
      expect(second.methods['hot-v60'].recipe.dose_g).toBe(17);
      expect(second.methods['japanese-iced-v60'].recipe.base_pour_templates[3][0].note).not.toBe(
        'mutated',
      );
      expect(second.drinks.americano.recipe.layers.hot![0].label).not.toBe('mutated');
    });

    it('returns deep-cloned recipes from getDefaultMethodRecipe and getDefaultDrinkRecipe', () => {
      const hot = getDefaultMethodRecipe('hot-v60');
      hot.dose_g = 42;
      expect(getDefaultMethodRecipe('hot-v60').dose_g).toBe(17);

      const drink = getDefaultDrinkRecipe('cortado');
      expect(drink.cup_size_oz).toBe(8);
      drink.shot_count = 1;
      expect(getDefaultDrinkRecipe('cortado').shot_count).toBe(2);
    });
  });
});
