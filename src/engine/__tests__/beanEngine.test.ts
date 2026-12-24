import { describe, expect, it } from 'vitest';
import {
  applyRoastDateNudge,
  daysOffRoast,
  getFreshnessStatus,
  getRoastDateNudges,
  getTodayLocalIso,
} from '../beanEngine';
import { getDefaultMethodRecipe } from '../defaults';
import { applyPresetToRecipe, getBuiltInPresetById } from '../presetsEngine';
import type { BeanProfile } from '../types';

function beanWithDate(roastDate: string | null, roastLevel: BeanProfile['roast_level'] = 'medium'): BeanProfile {
  return {
    name: 'Test Bean',
    roast_date: roastDate,
    roast_level: roastLevel,
    bag_notes: [],
  };
}

describe('getTodayLocalIso', () => {
  it('formats local calendar date as YYYY-MM-DD with zero-padding', () => {
    expect(getTodayLocalIso(new Date(2026, 0, 5, 23, 59, 59))).toBe('2026-01-05');
    expect(getTodayLocalIso(new Date(2026, 11, 24, 0, 0, 0))).toBe('2026-12-24');
  });
});

describe('daysOffRoast', () => {
  it('computes local calendar day difference across DST-like hour offsets', () => {
    // Compare 00:05 vs 23:55 on different days; local midnight math must still yield exact days.
    const nowLate = new Date(2026, 2, 10, 23, 55, 0);
    expect(daysOffRoast('2026-03-07', nowLate)).toBe(3);

    const nowEarly = new Date(2026, 10, 3, 0, 5, 0);
    expect(daysOffRoast('2026-10-31', nowEarly)).toBe(3);
  });

  it('returns negative days for future roast dates and NaN for invalid dates', () => {
    const now = new Date(2026, 5, 10, 12, 0, 0);
    expect(daysOffRoast('2026-06-12', now)).toBe(-2);
    expect(daysOffRoast('2026-02-30', now)).toBeNaN();
    expect(daysOffRoast('not-a-date', now)).toBeNaN();
  });
});

describe('getFreshnessStatus', () => {
  const now = new Date(2026, 5, 20, 12, 0, 0); // 2026-06-20

  function isoDaysAgo(days: number): string {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days);
    return getTodayLocalIso(d);
  }

  it('handles future roast dates', () => {
    const enStatus = getFreshnessStatus(isoDaysAgo(-3), 'filter', 'light', 'en', now);
    expect(enStatus.stage).toBe('future');
    expect(enStatus.days).toBe(-3);
    expect(enStatus.shortLabel).toBe('Upcoming Roast');
    expect(enStatus.citation).toBe('Smrke et al., ZHAW 2018; Wang & Lim, 2014');

    const idStatus = getFreshnessStatus(isoDaysAgo(-1), 'espresso', 'dark', 'id', now);
    expect(idStatus.stage).toBe('future');
    expect(idStatus.shortLabel).toBe('Jadwal Sangrai');
  });

  it('maps all 6 ZHAW resting curves at exact boundary days', () => {
    const cases: Array<{
      category: 'filter' | 'espresso';
      roastLevel: BeanProfile['roast_level'];
      edges: Array<[number, 'too_fresh' | 'peak' | 'mellowing' | 'past_peak']>;
    }> = [
      {
        category: 'filter',
        roastLevel: 'light',
        edges: [
          [0, 'too_fresh'],
          [5, 'too_fresh'],
          [6, 'peak'],
          [28, 'peak'],
          [29, 'mellowing'],
          [45, 'mellowing'],
          [46, 'past_peak'],
        ],
      },
      {
        category: 'filter',
        roastLevel: 'medium',
        edges: [
          [0, 'too_fresh'],
          [3, 'too_fresh'],
          [4, 'peak'],
          [21, 'peak'],
          [22, 'mellowing'],
          [45, 'mellowing'],
          [46, 'past_peak'],
        ],
      },
      {
        category: 'filter',
        roastLevel: null,
        edges: [
          [3, 'too_fresh'],
          [4, 'peak'],
          [21, 'peak'],
          [22, 'mellowing'],
          [46, 'past_peak'],
        ],
      },
      {
        category: 'filter',
        roastLevel: 'dark',
        edges: [
          [0, 'too_fresh'],
          [2, 'too_fresh'],
          [3, 'peak'],
          [14, 'peak'],
          [15, 'mellowing'],
          [30, 'mellowing'],
          [31, 'past_peak'],
        ],
      },
      {
        category: 'espresso',
        roastLevel: 'light',
        edges: [
          [0, 'too_fresh'],
          [9, 'too_fresh'],
          [10, 'peak'],
          [35, 'peak'],
          [36, 'mellowing'],
          [50, 'mellowing'],
          [51, 'past_peak'],
        ],
      },
      {
        category: 'espresso',
        roastLevel: 'medium',
        edges: [
          [0, 'too_fresh'],
          [6, 'too_fresh'],
          [7, 'peak'],
          [28, 'peak'],
          [29, 'mellowing'],
          [45, 'mellowing'],
          [46, 'past_peak'],
        ],
      },
      {
        category: 'espresso',
        roastLevel: 'dark',
        edges: [
          [0, 'too_fresh'],
          [4, 'too_fresh'],
          [5, 'peak'],
          [21, 'peak'],
          [22, 'mellowing'],
          [35, 'mellowing'],
          [36, 'past_peak'],
        ],
      },
    ];

    for (const c of cases) {
      for (const [days, expectedStage] of c.edges) {
        const res = getFreshnessStatus(isoDaysAgo(days), c.category, c.roastLevel, 'en', now);
        expect(res.stage).toBe(expectedStage);
      }
    }
  });

  it('localizes EN and ID labels and shortLabels', () => {
    const en = getFreshnessStatus(isoDaysAgo(10), 'filter', 'medium', 'en', now);
    expect(en.label).toBe('Peak');
    expect(en.shortLabel).toBe('D10 · Peak');

    const id = getFreshnessStatus(isoDaysAgo(10), 'filter', 'medium', 'id', now);
    expect(id.label).toBe('Puncak');
    expect(id.shortLabel).toBe('H10 · Puncak');
    expect(id.summary).toContain('degassing');
  });
});

describe('getRoastDateNudges and applyRoastDateNudge', () => {
  const now = new Date(2026, 5, 20, 12, 0, 0);

  function isoDaysAgo(days: number): string {
    return getTodayLocalIso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - days));
  }

  it('returns empty nudges for peak, mellowing, future, or missing roast date', () => {
    const filter = getDefaultMethodRecipe('hot-v60');
    expect(getRoastDateNudges(filter, undefined, 'timemore-c5-esp', 'en', now)).toEqual([]);
    expect(getRoastDateNudges(filter, beanWithDate(isoDaysAgo(10), 'medium'), 'timemore-c5-esp', 'en', now)).toEqual([]);
    expect(getRoastDateNudges(filter, beanWithDate(isoDaysAgo(30), 'medium'), 'timemore-c5-esp', 'en', now)).toEqual([]);
    expect(getRoastDateNudges(filter, beanWithDate(isoDaysAgo(-2), 'medium'), 'timemore-c5-esp', 'en', now)).toEqual([]);
  });

  it('provides and disables Filter too_fresh bloom nudge at 60s', () => {
    const filter = getDefaultMethodRecipe('hot-v60');
    const bean = beanWithDate(isoDaysAgo(1), 'medium');

    const nudges = getRoastDateNudges(filter, bean, 'timemore-c5-esp', 'en', now);
    expect(nudges).toHaveLength(1);
    expect(nudges[0]).toMatchObject({
      id: 'roast-nudge-bloom-60',
      kind: 'bloom_duration',
      value: 60,
      disabled: false,
    });

    const applied = applyRoastDateNudge(filter, nudges[0], 'timemore-c5-esp', 'en');
    expect(applied.recipe.category).toBe('filter');
    if (applied.recipe.category === 'filter') {
      expect(applied.recipe.bloom_duration_s).toBe(60);
    }
    expect(applied.summary).toBe('Bloom 45s -> 60s');

    const disabledNudges = getRoastDateNudges(applied.recipe, bean, 'timemore-c5-esp', 'id', now);
    expect(disabledNudges[0].disabled).toBe(true);
    expect(disabledNudges[0].disabledReason).toBe('Sudah 60d');
  });

  it('provides Filter past_peak nudges and respects at-limit bounds', () => {
    const filter = getDefaultMethodRecipe('hot-v60');
    const bean = beanWithDate(isoDaysAgo(50), 'medium');

    const nudges = getRoastDateNudges(filter, bean, 'generic-microns', 'en', now);
    expect(nudges.map((n) => n.kind)).toEqual(['ratio', 'grind', 'bloom_duration']);
    expect(nudges[0].value).toBe(14.5);
    expect(nudges[1].value).toBe(620);
    expect(nudges[2].value).toBe(35);

    const ratioApplied = applyRoastDateNudge(filter, nudges[0], 'generic-microns', 'en');
    expect(ratioApplied.recipe.ratio).toBe(14.5);
    expect(ratioApplied.summary).toBe('Ratio 1:15 -> 1:14.5');

    const atLimitFilter = {
      ...filter,
      ratio: 10,
      grind_microns: 350,
      bloom_duration_s: 35 as const,
    };
    const atLimitNudges = getRoastDateNudges(atLimitFilter, bean, 'comandante-c40', 'en', now);
    expect(atLimitNudges.every((n) => n.disabled)).toBe(true);
  });

  it('provides Espresso too_fresh and past_peak nudges with clamp and bounds', () => {
    const espresso = getDefaultMethodRecipe('espresso');
    const freshBean = beanWithDate(isoDaysAgo(2), 'medium');
    const freshNudges = getRoastDateNudges(espresso, freshBean, 'timemore-c5-esp', 'en', now);
    expect(freshNudges).toHaveLength(1);
    expect(freshNudges[0]).toMatchObject({
      kind: 'pre_infusion',
      value: 8,
      disabled: false,
    });

    const appliedPre = applyRoastDateNudge(espresso, freshNudges[0], 'timemore-c5-esp', 'id');
    if (appliedPre.recipe.category === 'espresso') {
      expect(appliedPre.recipe.pre_infusion_s).toBe(8);
    }
    expect(appliedPre.summary).toBe('Pre-infusion 6d -> 8d');

    const maxPreNudges = getRoastDateNudges(
      { ...espresso, pre_infusion_s: 15 },
      freshBean,
      'timemore-c5-esp',
      'en',
      now,
    );
    expect(maxPreNudges[0].disabled).toBe(true);

    const staleBean = beanWithDate(isoDaysAgo(50), 'medium');
    const staleNudges = getRoastDateNudges(espresso, staleBean, 'timemore-c5-esp', 'en', now);
    expect(staleNudges).toHaveLength(1);
    expect(staleNudges[0].kind).toBe('grind');
    expect(staleNudges[0].value).toBe(260);

    const appliedGrind = applyRoastDateNudge(espresso, staleNudges[0], 'timemore-c5-esp', 'en');
    expect(appliedGrind.recipe.grind_microns).toBe(260);

    const atMinEspresso = getRoastDateNudges(
      { ...espresso, grind_microns: 150 },
      staleBean,
      'timemore-c5-esp',
      'en',
      now,
    );
    expect(atMinEspresso[0].disabled).toBe(true);
    expect(atMinEspresso[0].value).toBe(150);

    const noopApplied = applyRoastDateNudge(espresso, atMinEspresso[0], 'timemore-c5-esp', 'en');
    expect(noopApplied.recipe).toEqual(espresso);
  });

  it('disables too_fresh bloom nudge on hedrick-121 with Already 120s / Sudah 120d', () => {
    const hedrick = applyPresetToRecipe('hot-v60', getBuiltInPresetById('hedrick-121')!);
    const freshBean = beanWithDate(isoDaysAgo(1), 'light');

    const enNudges = getRoastDateNudges(hedrick, freshBean, 'timemore-c5-esp', 'en', now);
    expect(enNudges[0].disabled).toBe(true);
    expect(enNudges[0].disabledReason).toBe('Already 120s');

    const idNudges = getRoastDateNudges(hedrick, freshBean, 'timemore-c5-esp', 'id', now);
    expect(idNudges[0].disabled).toBe(true);
    expect(idNudges[0].disabledReason).toBe('Sudah 120d');
  });

  it('formats singular -1 click in English and handles malformed roastDate safely', () => {
    const filter = getDefaultMethodRecipe('hot-v60');
    const staleBean = beanWithDate(isoDaysAgo(50), 'medium');

    const c40Nudges = getRoastDateNudges(filter, staleBean, 'comandante-c40', 'en', now);
    const grindNudge = c40Nudges.find((n) => n.kind === 'grind')!;
    expect(grindNudge.label).toBe('Grind finer (-1 click)');

    const malformedStatus = getFreshnessStatus('2026-02-30', 'filter', 'medium', 'en', now);
    expect(malformedStatus.stage).toBe('future');
    expect(malformedStatus.shortLabel).toBe('Upcoming Roast');

    expect(
      getRoastDateNudges(filter, beanWithDate('2026-02-30', 'medium'), 'timemore-c5-esp', 'en', now),
    ).toEqual([]);
  });
});
