import { describe, expect, it } from 'vitest';
import { getDefaultDrinkRecipe, getDefaultMethodRecipe } from '../defaults';
import { DRINK_RATIO_BOUNDS } from '../drinkCalculator';
import {
  applyDrinkFix,
  applyMethodFix,
  getDrinkTroubleshootSymptoms,
  getMethodTroubleshootSymptoms,
} from '../troubleshootEngine';
import type { DrinkId } from '../types';

describe('troubleshootEngine', () => {
  describe('micron-normalized grind labels', () => {
    it('formats Hot V60 Too Sour / Acidic first fix label per grinder', () => {
      const recipe = getDefaultMethodRecipe('hot-v60');

      const timemore = getMethodTroubleshootSymptoms(recipe, 'timemore-c5-esp', null);
      const comandante = getMethodTroubleshootSymptoms(recipe, 'comandante-c40', null);
      const kUltra = getMethodTroubleshootSymptoms(recipe, '1zpresso-k-ultra', null);
      const generic = getMethodTroubleshootSymptoms(recipe, 'generic-microns', null);

      const findTooSour = (list: ReturnType<typeof getMethodTroubleshootSymptoms>) =>
        list.find((s) => s.title === 'Too Sour / Acidic')!;

      expect(findTooSour(timemore).fixes[0].label).toBe('Grind -3 clicks');
      expect(findTooSour(comandante).fixes[0].label).toBe('Grind -2 clicks');
      expect(findTooSour(kUltra).fixes[0].label).toBe('Grind -4 clicks');
      expect(findTooSour(generic).fixes[0].label).toBe('Grind -45 µm');
    });
  });

  describe('single-variable mutation and bound checks', () => {
    it('mutates only grind_microns when applying Grind -45 µm and formats dial_in_note', () => {
      const recipe = getDefaultMethodRecipe('hot-v60');
      const symptoms = getMethodTroubleshootSymptoms(recipe, 'timemore-c5-esp', null);
      const tooSour = symptoms.find((s) => s.title === 'Too Sour / Acidic')!;
      const grindFix = tooSour.fixes[0];

      const result = applyMethodFix(recipe, grindFix, 'timemore-c5-esp');

      expect(result.recipe.category).toBe('filter');
      if (result.recipe.category === 'filter') {
        expect(result.recipe.grind_microns).toBe(605);
        expect(result.recipe.dose_g).toBe(recipe.dose_g);
        expect(result.recipe.ratio).toBe(recipe.ratio);
        expect(result.recipe.water_temp_c).toBe(recipe.water_temp_c);
        expect(result.recipe.pour_count).toBe(recipe.pour_count);
      }
      expect(recipe.grind_microns).toBe(650);
      expect(result.note).toContain('1.5.2');
      expect(result.summary).toContain('1.6.0');
      expect(result.summary).toContain('1.5.2');
    });

    it('disables Temp -2°C at minimum water_temp_c (80°C)', () => {
      const recipe = getDefaultMethodRecipe('hot-v60');
      recipe.water_temp_c = 80;

      const symptoms = getMethodTroubleshootSymptoms(recipe, 'timemore-c5-esp', null);
      const tooBitter = symptoms.find((s) => s.title === 'Too Bitter / Astringent')!;
      const tempFix = tooBitter.fixes.find((f) => f.kind === 'temp')!;

      expect(tempFix.disabled).toBe(true);
      expect(tempFix.disabledReason).toBe('At limit');
    });

    it('disables Switch to Ice Last when Japanese Iced V60 is already ice_last', () => {
      const recipe = getDefaultMethodRecipe('japanese-iced-v60');
      recipe.ice_config!.placement = 'ice_last';

      const symptoms = getMethodTroubleshootSymptoms(recipe, 'timemore-c5-esp', null);
      const tooWatery = symptoms.find((s) => s.title === 'Too Watery / Diluted')!;
      const iceFix = tooWatery.fixes.find((f) => f.kind === 'ice_placement')!;

      expect(iceFix.disabled).toBe(true);
      expect(iceFix.disabledReason).toBe('At limit');
    });

    it('disables Espresso Grind -2 clicks on timemore-c5-esp at 155 µm when dial clicks cannot change', () => {
      const recipe = getDefaultMethodRecipe('espresso');
      recipe.grind_microns = 155;

      const symptoms = getMethodTroubleshootSymptoms(recipe, 'timemore-c5-esp', null);
      const sourShot = symptoms.find((s) => s.title === 'Sour / Fast Shot')!;
      const grindFix = sourShot.fixes.find((f) => f.kind === 'grind')!;

      expect(grindFix.label).toBe('Grind -2 clicks');
      expect(grindFix.disabled).toBe(true);
      expect(grindFix.disabledReason).toBe('At limit');

      const result = applyMethodFix(recipe, grindFix, 'timemore-c5-esp');
      expect(result.recipe.grind_microns).toBe(155);
    });

    it('disables Hot V60 Grind +3 clicks on niche-zero at 850 µm without mutating backwards', () => {
      const recipe = getDefaultMethodRecipe('hot-v60');
      recipe.grind_microns = 850;

      const symptoms = getMethodTroubleshootSymptoms(recipe, 'niche-zero', null);
      const tooBitter = symptoms.find((s) => s.title === 'Too Bitter / Astringent')!;
      const grindFix = tooBitter.fixes.find((f) => f.kind === 'grind')!;

      expect(grindFix.label).toBe('Grind +3 clicks');
      expect(grindFix.disabled).toBe(true);
      expect(grindFix.disabledReason).toBe('At limit');

      const result = applyMethodFix(recipe, grindFix, 'niche-zero');
      expect(result.recipe.grind_microns).toBe(850);
    });

    it('updates Espresso ratio and sets style to custom without mutating other fields', () => {
      const recipe = getDefaultMethodRecipe('espresso');
      const symptoms = getMethodTroubleshootSymptoms(recipe, 'timemore-c5-esp', null);
      const sourShot = symptoms.find((s) => s.title === 'Sour / Fast Shot')!;
      const ratioFix = sourShot.fixes.find((f) => f.kind === 'ratio')!;

      const result = applyMethodFix(recipe, ratioFix, 'timemore-c5-esp');

      expect(result.recipe.category).toBe('espresso');
      if (result.recipe.category === 'espresso') {
        expect(result.recipe.ratio).toBe(2.2);
        expect(result.recipe.style).toBe('custom');
        expect(result.recipe.dose_g).toBe(recipe.dose_g);
        expect(result.recipe.grind_microns).toBe(recipe.grind_microns);
        expect(result.recipe.water_temp_c).toBe(recipe.water_temp_c);
      }
    });
  });

  describe('grind-shifted drawdown and espresso shot detection', () => {
    it('evaluates Hot V60 at 560 µm against grind-shifted window (170–185s)', () => {
      const recipe = getDefaultMethodRecipe('hot-v60');
      recipe.grind_microns = 560;

      const inWindow = getMethodTroubleshootSymptoms(recipe, 'timemore-c5-esp', 175);
      expect(inWindow.some((s) => s.detected)).toBe(false);

      const stalled = getMethodTroubleshootSymptoms(recipe, 'timemore-c5-esp', 210);
      const slowSymptom = stalled.find((s) => s.title === 'Drawdown Too Slow (Stalled)');
      expect(slowSymptom?.detected).toBe(true);
      expect(stalled[0].id).toBe(slowSymptom?.id);
    });

    it('detects fast and slow Espresso shots against target_time_min_s..max_s', () => {
      const recipe = getDefaultMethodRecipe('espresso');

      const fast = getMethodTroubleshootSymptoms(recipe, 'timemore-c5-esp', 20);
      expect(fast.find((s) => s.title === 'Sour / Fast Shot')?.detected).toBe(true);

      const slow = getMethodTroubleshootSymptoms(recipe, 'timemore-c5-esp', 38);
      expect(slow.find((s) => s.title === 'Bitter / Slow Shot')?.detected).toBe(true);

      const normal = getMethodTroubleshootSymptoms(recipe, 'timemore-c5-esp', 28);
      expect(normal.some((s) => s.detected)).toBe(false);
    });
  });

  describe('science citations and Espresso channeling card', () => {
    it('includes Sour + Bitter / Channeling citing Cameron et al. with +30 µm and Dose -1.0g fixes', () => {
      const recipe = getDefaultMethodRecipe('espresso');
      const symptoms = getMethodTroubleshootSymptoms(recipe, 'generic-microns', null);
      const channeling = symptoms.find((s) => s.title === 'Sour + Bitter / Channeling');

      expect(channeling).toBeDefined();
      expect(channeling!.citation).toContain('Cameron');
      expect(channeling!.fixes.some((f) => f.kind === 'grind' && f.delta === 30)).toBe(true);
      expect(channeling!.fixes.some((f) => f.kind === 'dose' && f.delta === -1)).toBe(true);
    });

    it('ensures every symptom across all 4 contexts has non-empty scienceNote and citation', () => {
      const hotV60 = getMethodTroubleshootSymptoms(
        getDefaultMethodRecipe('hot-v60'),
        'timemore-c5-esp',
        null,
      );
      const icedV60 = getMethodTroubleshootSymptoms(
        getDefaultMethodRecipe('japanese-iced-v60'),
        'timemore-c5-esp',
        null,
      );
      const espresso = getMethodTroubleshootSymptoms(
        getDefaultMethodRecipe('espresso'),
        'timemore-c5-esp',
        null,
      );
      const drink = getDrinkTroubleshootSymptoms(getDefaultDrinkRecipe('cafe-latte'));

      for (const symptom of [...hotV60, ...icedV60, ...espresso, ...drink]) {
        expect(symptom.scienceNote.trim().length).toBeGreaterThan(0);
        expect(symptom.citation.trim().length).toBeGreaterThan(0);
      }
    });
  });

  describe('drink mixing troubleshoot', () => {
    it('mutates ratio_override upward within DRINK_RATIO_BOUNDS for Too Strong across all drinks', () => {
      const drinkIds: DrinkId[] = [
        'americano',
        'cafe-latte',
        'cappuccino',
        'flat-white',
        'cortado',
        'iced-shaken-espresso',
      ];

      for (const id of drinkIds) {
        const recipe = getDefaultDrinkRecipe(id);
        const beforeRatio = recipe.ratio_override;
        const bounds = DRINK_RATIO_BOUNDS[id];
        const symptoms = getDrinkTroubleshootSymptoms(recipe);
        const tooStrong = symptoms.find((s) => s.title.startsWith('Too Strong'))!;
        const ratioFix = tooStrong.fixes.find((f) => f.kind === 'drink_ratio')!;

        expect(ratioFix.disabled).toBe(false);
        const result = applyDrinkFix(recipe, ratioFix);

        expect(result.recipe.ratio_override).toBeGreaterThan(bounds.defaultRatio);
        expect(result.recipe.ratio_override).toBeLessThanOrEqual(bounds.max);
        expect(recipe.ratio_override).toBe(beforeRatio);
        expect(result.note.length).toBeGreaterThan(0);
        expect(result.summary.length).toBeGreaterThan(0);
      }
    });
  });
});
