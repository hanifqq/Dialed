import { describe, expect, it } from 'vitest';
import {
  applyPresetToRecipe,
  BUILT_IN_PRESETS,
  getBuiltInPresetById,
  getBuiltInPresets,
  getPresetText,
} from '../presetsEngine';

describe('presetsEngine', () => {
  it('includes all 10 verified built-in presets across all 3 methods', () => {
    expect(BUILT_IN_PRESETS).toHaveLength(10);
    expect(getBuiltInPresets('hot-v60').map((p) => p.id)).toEqual([
      'dialed-hot-v60',
      'kasuya-4-6',
      'hoffmann-1cup-v60',
      'hedrick-121',
    ]);
    expect(getBuiltInPresets('japanese-iced-v60').map((p) => p.id)).toEqual([
      'dialed-iced-v60',
      'hoffmann-iced-v60',
      'kasuya-4-6-iced',
    ]);
    expect(getBuiltInPresets('espresso').map((p) => p.id)).toEqual([
      'dialed-normale',
      'cameron-turbo',
      'italian-ristretto',
    ]);
  });

  it('finds presets by id and handles missing ids safely', () => {
    expect(getBuiltInPresetById('kasuya-4-6')?.name).toBe('Tetsu Kasuya 4:6');
    expect(getBuiltInPresetById('cameron-turbo')?.author).toBe('Cameron et al.');
    expect(getBuiltInPresetById(null)).toBeUndefined();
    expect(getBuiltInPresetById(undefined)).toBeUndefined();
    expect(getBuiltInPresetById('nonexistent')).toBeUndefined();
  });

  it('ensures every custom_pour_schedule water_pct sums to 100', () => {
    for (const preset of BUILT_IN_PRESETS) {
      if (preset.recipe.category === 'filter' && preset.recipe.custom_pour_schedule) {
        const sum = preset.recipe.custom_pour_schedule.reduce((acc, s) => acc + s.water_pct, 0);
        expect(sum).toBe(100);
      }
    }
  });

  it('deep-clones recipes in applyPresetToRecipe so mutations do not leak back', () => {
    const preset = getBuiltInPresetById('hoffmann-iced-v60')!;
    const applied = applyPresetToRecipe('japanese-iced-v60', preset);

    expect(applied.preset_id).toBe('hoffmann-iced-v60');
    expect(applied.id).toBe('japanese-iced-v60');

    if (applied.category === 'filter' && preset.recipe.category === 'filter') {
      applied.dose_g = 30;
      applied.ice_config!.serving_ice_g = 80;
      applied.custom_pour_schedule![0].water_pct = 50;
      applied.base_pour_templates[3][0].end_s = 99;

      expect(preset.recipe.dose_g).toBe(20);
      expect(preset.recipe.ice_config?.serving_ice_g).toBe(0);
      expect(preset.recipe.custom_pour_schedule?.[0].water_pct).toBe(25);
      expect(preset.recipe.base_pour_templates[3][0].end_s).toBe(45);
    }
  });

  it('resolves EN and ID preset text keys', () => {
    expect(getPresetText('step.steadyPour', 'en')).toBe('Main Pour');
    expect(getPresetText('step.steadyPour', 'id')).toBe('Pour Utama');
    expect(getPresetText('unknown.key', 'en')).toBe('unknown.key');
  });
});
