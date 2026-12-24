import { describe, expect, it } from 'vitest';
import { getDefaultMethodRecipe } from '../defaults';
import {
  analyzeTastedScaNotes,
  getDescriptorsByFamily,
  getDescriptorsBySubcategory,
  getScaDescriptorById,
  getScaFamilyById,
  getSubcategoriesByFamily,
  SCA_DESCRIPTORS,
  SCA_FAMILIES,
  SCA_SUBCATEGORIES,
  searchScaNotes,
} from '../scaFlavorWheel';
import type { BeanProfile } from '../types';

describe('scaFlavorWheel', () => {
  it('exposes the exact 9 SCA/WCR families with unique IDs and bilingual labels', () => {
    expect(SCA_FAMILIES.map((f) => f.id)).toEqual([
      'fruity',
      'sour-fermented',
      'green-vegetative',
      'other',
      'roasted',
      'spices',
      'nutty-cocoa',
      'sweet',
      'floral',
    ]);
    for (const family of SCA_FAMILIES) {
      expect(family.label.trim().length).toBeGreaterThan(0);
      expect(family.labelId.trim().length).toBeGreaterThan(0);
      expect(family.color).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(getScaFamilyById(family.id)?.id).toBe(family.id);
    }
  });

  it('includes all 12 standalone second-ring leaves with isLeaf: true and unique IDs across the wheel', () => {
    const standaloneLeaves = SCA_SUBCATEGORIES.filter((s) => s.isLeaf);
    expect(standaloneLeaves.map((s) => s.label)).toEqual([
      'Olive Oil',
      'Raw',
      'Beany',
      'Pipe Tobacco',
      'Tobacco',
      'Pungent',
      'Pepper',
      'Vanilla',
      'Vanillin',
      'Overall Sweet',
      'Sweet Aromatics',
      'Black Tea',
    ]);

    const allIds = [
      ...SCA_FAMILIES.map((f) => f.id),
      ...SCA_SUBCATEGORIES.map((s) => s.id),
      ...SCA_DESCRIPTORS.map((d) => d.id),
    ];
    expect(new Set(allIds).size).toBe(allIds.length);
  });

  it('resolves subcategories and descriptors by family and subcategory', () => {
    const fruitySubs = getSubcategoriesByFamily('fruity');
    expect(fruitySubs.map((s) => s.id)).toEqual([
      'berry',
      'dried-fruit',
      'other-fruit',
      'citrus-fruit',
    ]);
    expect(getDescriptorsBySubcategory('berry').map((d) => d.id)).toEqual([
      'blackberry',
      'raspberry',
      'blueberry',
      'strawberry',
    ]);
    expect(getDescriptorsByFamily('nutty-cocoa').map((d) => d.id)).toEqual([
      'peanuts',
      'hazelnut',
      'almond',
      'chocolate',
      'dark-chocolate',
    ]);
    expect(getScaDescriptorById('black-tea')?.familyId).toBe('floral');
  });

  it('searches across both English and Bahasa Indonesia labels, subcategories, and families', () => {
    expect(searchScaNotes('')).toEqual([]);
    expect(searchScaNotes('   ')).toEqual([]);

    const enMatch = searchScaNotes('blueberry');
    const idMatch = searchScaNotes('bluberi');
    expect(enMatch.map((d) => d.id)).toContain('blueberry');
    expect(idMatch.map((d) => d.id)).toContain('blueberry');

    const familyMatch = searchScaNotes('bunga');
    expect(familyMatch.map((d) => d.id)).toEqual([
      'black-tea',
      'chamomile',
      'rose',
      'jasmine',
    ]);
  });

  it('diagnoses channeling > stale > under-extracted > over-extracted > null', () => {
    const hotV60 = getDefaultMethodRecipe('hot-v60');
    const icedV60 = getDefaultMethodRecipe('japanese-iced-v60');
    const espresso = getDefaultMethodRecipe('espresso');
    const bean: BeanProfile = {
      name: 'Guji',
      roast_date: '2026-10-01',
      roast_level: 'light',
      bag_notes: [],
    };
    const now = new Date('2026-11-20T12:00:00');

    // Channeling beats stale, under, and over
    const channeling = analyzeTastedScaNotes(
      ['citric-acid', 'acrid', 'cardboard'],
      espresso,
      bean,
      'en',
      now,
    );
    expect(channeling?.kind).toBe('channeling');
    expect(channeling?.symptomId).toBe('espresso-channeling');
    expect(channeling?.citation).toContain('Cameron');

    const hotChanneling = analyzeTastedScaNotes(['raw', 'ashy'], hotV60, bean, 'en', now);
    expect(hotChanneling?.symptomId).toBe('hot-v60-channeling');

    const icedChanneling = analyzeTastedScaNotes(['beany', 'bitter'], icedV60, bean, 'en', now);
    expect(icedChanneling?.symptomId).toBe('iced-v60-channeling');

    // Stale beats single-axis under/over and includes Day N when roast_date is set
    const stale = analyzeTastedScaNotes(['cardboard', 'citric-acid'], hotV60, bean, 'en', now);
    expect(stale?.kind).toBe('stale');
    expect(stale?.symptomId).toBe('hot-v60-stale');
    expect(stale?.summary).toContain('Day 50');

    const staleId = analyzeTastedScaNotes(['stale'], espresso, bean, 'id', now);
    expect(staleId?.symptomId).toBe('espresso-stale');
    expect(staleId?.summary).toContain('Hari 50');

    // Under-extracted
    const under = analyzeTastedScaNotes(['acetic-acid', 'blueberry'], icedV60, undefined, 'en', now);
    expect(under?.kind).toBe('under-extracted');
    expect(under?.symptomId).toBe('iced-v60-too-sour');

    // Over-extracted
    const over = analyzeTastedScaNotes(['smoky', 'chocolate'], espresso, undefined, 'en', now);
    expect(over?.kind).toBe('over-extracted');
    expect(over?.symptomId).toBe('espresso-bitter-slow');

    // Positive notes return null
    expect(
      analyzeTastedScaNotes(['blueberry', 'jasmine', 'chocolate'], hotV60, bean, 'en', now),
    ).toBeNull();
  });
});
