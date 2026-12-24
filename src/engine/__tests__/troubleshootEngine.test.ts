import { describe, expect, it } from 'vitest';
import { getDefaultDrinkRecipe, getDefaultMethodRecipe } from '../defaults';
import { calculateDrinkBuild, DRINK_RATIO_BOUNDS } from '../drinkCalculator';
import { applyPresetToRecipe, getBuiltInPresetById } from '../presetsEngine';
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
        expect(result.recipe.ratio_override).toBeLessThanOrEqual(6.0);
        expect(recipe.ratio_override).toBe(beforeRatio);
        expect(result.note.length).toBeGreaterThan(0);
        expect(result.summary.length).toBeGreaterThan(0);
      }
    });

    it('steps espresso_g ±9g in ratio_locked and ±6g in fit_cup', () => {
      const ratioLocked = {
        ...getDefaultDrinkRecipe('cafe-latte'),
        scale_mode: 'ratio_locked' as const,
        espresso_g: 36,
      };
      const rlSymptoms = getDrinkTroubleshootSymptoms(ratioLocked);
      const rlMilky = rlSymptoms.find((s) => s.id === 'drink-too-milky')!;
      const rlEspressoFix = rlMilky.fixes.find((f) => f.kind === 'espresso_g')!;
      expect(rlEspressoFix.label).toBe('Espresso +9g');
      const rlApplied = applyDrinkFix(ratioLocked, rlEspressoFix);
      expect(rlApplied.recipe.espresso_g).toBe(45);

      const fitCup = {
        ...getDefaultDrinkRecipe('cafe-latte'),
        mode: 'hot' as const,
        scale_mode: 'fit_cup' as const,
        cup_size_oz: 8 as const,
        espresso_g: 36,
      };
      const fcSymptoms = getDrinkTroubleshootSymptoms(fitCup);
      const fcStrong = fcSymptoms.find((s) => s.id === 'drink-too-strong')!;
      const fcMilky = fcSymptoms.find((s) => s.id === 'drink-too-milky')!;
      expect(fcStrong.fixes.map((f) => f.label)).toEqual(['Espresso -6g']);
      expect(fcMilky.fixes.map((f) => f.label)).toEqual(['Espresso +6g']);

      const fcApplied = applyDrinkFix(fitCup, fcStrong.fixes[0]);
      expect(fcApplied.recipe.espresso_g).toBe(30);
    });

    it('keeps fit_cup Espresso +6g on 8 oz iced-shaken-espresso at 44g strictly below overflow', () => {
      const shaken = {
        ...getDefaultDrinkRecipe('iced-shaken-espresso'),
        scale_mode: 'fit_cup' as const,
        cup_size_oz: 8 as const,
        espresso_g: 44,
      };
      const symptoms = getDrinkTroubleshootSymptoms(shaken);
      const tooMilky = symptoms.find((s) => s.id === 'drink-too-milky')!;
      const plus6Fix = tooMilky.fixes.find((f) => f.kind === 'espresso_g')!;
      expect(plus6Fix.disabled).toBe(false);

      const applied = applyDrinkFix(shaken, plus6Fix);
      const build = calculateDrinkBuild(applied.recipe);
      expect(applied.recipe.espresso_g).toBe(47);
      expect(build.isOverflow).toBe(false);
    });
  });

  describe('SCA-linked channeling and stale symptoms + bloom_duration + ID localization', () => {
    it('exposes hot-v60-channeling, iced-v60-channeling, hot-v60-stale, iced-v60-stale, and espresso-stale', () => {
      const hot = getMethodTroubleshootSymptoms(getDefaultMethodRecipe('hot-v60'), 'generic-microns', null);
      const iced = getMethodTroubleshootSymptoms(
        getDefaultMethodRecipe('japanese-iced-v60'),
        'generic-microns',
        null,
      );
      const esp = getMethodTroubleshootSymptoms(getDefaultMethodRecipe('espresso'), 'generic-microns', null);

      expect(hot.some((s) => s.id === 'hot-v60-channeling')).toBe(true);
      expect(hot.some((s) => s.id === 'hot-v60-stale')).toBe(true);
      expect(iced.some((s) => s.id === 'iced-v60-channeling')).toBe(true);
      expect(iced.some((s) => s.id === 'iced-v60-stale')).toBe(true);
      expect(esp.some((s) => s.id === 'espresso-stale')).toBe(true);
    });

    it('applies bloom_duration fix to set bloom_duration_s to 35 and disables when already 35', () => {
      const recipe = getDefaultMethodRecipe('hot-v60');
      const symptoms = getMethodTroubleshootSymptoms(recipe, 'generic-microns', null);
      const stale = symptoms.find((s) => s.id === 'hot-v60-stale')!;
      const bloomFix = stale.fixes.find((f) => f.kind === 'bloom_duration')!;

      expect(bloomFix.disabled).toBe(false);
      const applied = applyMethodFix(recipe, bloomFix, 'generic-microns');
      expect(applied.recipe.category).toBe('filter');
      if (applied.recipe.category === 'filter') {
        expect(applied.recipe.bloom_duration_s).toBe(35);
      }

      const afterSymptoms = getMethodTroubleshootSymptoms(applied.recipe, 'generic-microns', null);
      const afterBloomFix = afterSymptoms
        .find((s) => s.id === 'hot-v60-stale')!
        .fixes.find((f) => f.kind === 'bloom_duration')!;
      expect(afterBloomFix.disabled).toBe(true);
    });

    it('detaches custom_pour_schedule and preset_id when applying Pour count -1 on kasuya-4-6', () => {
      const kasuya = getBuiltInPresetById('kasuya-4-6')!;
      const presetRecipe = applyPresetToRecipe('hot-v60', kasuya);

      const symptoms = getMethodTroubleshootSymptoms(presetRecipe, 'generic-microns', null);
      const channeling = symptoms.find((s) => s.id === 'hot-v60-channeling')!;
      const pourMinusFix = channeling.fixes.find((f) => f.kind === 'pour_count')!;

      expect(pourMinusFix.disabled).toBe(false);
      const applied = applyMethodFix(presetRecipe, pourMinusFix, 'generic-microns');
      expect(applied.recipe.category).toBe('filter');
      if (applied.recipe.category === 'filter') {
        expect(applied.recipe.pour_count).toBe(4);
        expect(applied.recipe.preset_id).toBeNull();
        expect(applied.recipe.custom_pour_schedule).toBeUndefined();
        expect(applied.recipe.base_drawdown_min_s).toBeUndefined();
        expect(applied.recipe.base_drawdown_max_s).toBeUndefined();
      }
      expect(applied.summary).toContain('5 -> 4');
    });

    it('localizes method and drink symptoms in Bahasa Indonesia without em dashes', () => {
      const methodSymptoms = getMethodTroubleshootSymptoms(
        getDefaultMethodRecipe('hot-v60'),
        'timemore-c5-esp',
        null,
        'id',
      );
      const drinkSymptoms = getDrinkTroubleshootSymptoms(getDefaultDrinkRecipe('cafe-latte'), 'id');

      for (const s of [...methodSymptoms, ...drinkSymptoms]) {
        expect(s.title.trim().length).toBeGreaterThan(0);
        expect(s.scienceNote.trim().length).toBeGreaterThan(0);
        expect(s.title).not.toContain('—');
        expect(s.scienceNote).not.toContain('—');
        for (const f of s.fixes) {
          expect(f.label.trim().length).toBeGreaterThan(0);
          expect(f.label).not.toContain('—');
        }
      }
    });
  });
});
