import { PARAMETER_BOUNDS } from './defaults';
import {
  calculateDrinkBuild,
  DRINK_EDIT_BOUNDS,
  DRINK_RATIO_BOUNDS,
  getAutoIceG,
  getAutoSyrupG,
  TARGET_FILL_ML,
} from './drinkCalculator';
import { calculateFilterBrew } from './filterCalculator';
import { micronDeltaToClicks, micronsToSetting, stepSettingByClicks } from './grinderEngine';
import type {
  BloomDurationS,
  CupSizeOz,
  DrinkRecipeConfig,
  EspressoRecipeConfig,
  FilterRecipeConfig,
  GrinderId,
  Language,
  PourCount,
  RecipeConfig,
} from './types';

export type TroubleshootFixKind =
  | 'grind'
  | 'temp'
  | 'ratio'
  | 'pour_count'
  | 'hot_water_pct'
  | 'ice_placement'
  | 'dose'
  | 'pre_infusion'
  | 'bloom_duration'
  | 'drink_ratio'
  | 'espresso_g'
  | 'shot_count';

export interface TroubleshootFix {
  id: string;
  label: string;
  kind: TroubleshootFixKind;
  delta: number;
  disabled: boolean;
  disabledReason?: string;
}

export interface TroubleshootSymptom {
  id: string;
  title: string;
  diagnosis: string;
  scienceNote: string;
  citation: string;
  detected: boolean;
  fixes: TroubleshootFix[];
  adviceOnly?: string;
}

interface SymptomSpec {
  id: string;
  title: string;
  titleId: string;
  diagnosis: string;
  diagnosisId: string;
  scienceNote: string;
  scienceNoteId: string;
  citation: string;
  adviceOnly?: string;
  adviceOnlyId?: string;
  fixes: Array<{ kind: TroubleshootFixKind; delta: number; label?: string; labelId?: string }>;
}

const SYMPTOM_NOTE_PREFIXES: Record<string, { en: string; id: string }> = {
  'hot-v60-too-sour': { en: 'Too sour', id: 'Terlalu asam' },
  'hot-v60-too-bitter': { en: 'Too bitter', id: 'Terlalu pahit' },
  'hot-v60-channeling': { en: 'Channeling', id: 'Channeling' },
  'hot-v60-stale': { en: 'Stale', id: 'Lewat puncak' },
  'hot-v60-too-watery': { en: 'Too watery', id: 'Terlalu encer' },
  'hot-v60-too-strong': { en: 'Too strong', id: 'Terlalu pekat' },
  'hot-v60-drawdown-slow': { en: 'Slow drawdown', id: 'Drawdown lambat' },
  'hot-v60-drawdown-fast': { en: 'Fast drawdown', id: 'Drawdown cepat' },
  'iced-v60-too-sour': { en: 'Too sour', id: 'Terlalu asam' },
  'iced-v60-too-bitter': { en: 'Too bitter', id: 'Terlalu pahit' },
  'iced-v60-channeling': { en: 'Channeling', id: 'Channeling' },
  'iced-v60-stale': { en: 'Stale', id: 'Lewat puncak' },
  'iced-v60-too-watery': { en: 'Too watery', id: 'Terlalu encer' },
  'iced-v60-too-strong': { en: 'Too strong', id: 'Terlalu pekat' },
  'iced-v60-drawdown-slow': { en: 'Slow drawdown', id: 'Drawdown lambat' },
  'iced-v60-drawdown-fast': { en: 'Fast drawdown', id: 'Drawdown cepat' },
  'espresso-sour-fast': { en: 'Fast shot', id: 'Shot cepat' },
  'espresso-bitter-slow': { en: 'Slow shot', id: 'Shot lambat' },
  'espresso-channeling': { en: 'Channeling', id: 'Channeling' },
  'espresso-stale': { en: 'Stale', id: 'Lewat puncak' },
  'espresso-too-thin': { en: 'Too thin', id: 'Terlalu tipis' },
  'espresso-too-harsh': { en: 'Too harsh', id: 'Terlalu tajam' },
  'espresso-uneven-drips': { en: 'Uneven drips', id: 'Tetesan tidak merata' },
  'drink-too-strong': { en: 'Too strong', id: 'Terlalu kuat' },
  'drink-too-milky': { en: 'Too milky', id: 'Terlalu creamy' },
  'drink-iced-diluted': { en: 'Iced diluted', id: 'Es encer' },
};

const HOT_V60_SYMPTOMS: readonly SymptomSpec[] = [
  {
    id: 'hot-v60-too-sour',
    title: 'Too Sour / Acidic',
    titleId: 'Terlalu Asam',
    diagnosis: 'Under-extracted',
    diagnosisId: 'Under-extracted',
    scienceNote:
      'Low extraction yield leaves sour acids dominant; finer grinds or warmer water accelerate dissolution.',
    scienceNoteId:
      'Hasil ekstraksi rendah membuat asam mendominasi; gilingan lebih halus atau air lebih panas mempercepat pelarutan.',
    citation: 'Cotter et al., 2023; Batali et al., 2020',
    fixes: [
      { kind: 'grind', delta: -45 },
      { kind: 'temp', delta: 2 },
      { kind: 'ratio', delta: 0.5 },
    ],
  },
  {
    id: 'hot-v60-too-bitter',
    title: 'Too Bitter / Astringent',
    titleId: 'Terlalu Pahit / Sepat',
    diagnosis: 'Over-extracted',
    diagnosisId: 'Over-extracted',
    scienceNote:
      'High extraction yield pulls bitter, astringent compounds; coarser grinds or cooler water slow extraction.',
    scienceNoteId:
      'Ekstraksi berlebih menarik senyawa pahit dan sepat; gilingan lebih kasar atau air lebih sejuk menahan ekstraksi.',
    citation: 'Cotter et al., 2023; Batali et al., 2020',
    fixes: [
      { kind: 'grind', delta: 45 },
      { kind: 'temp', delta: -2 },
      { kind: 'ratio', delta: -0.5 },
    ],
  },
  {
    id: 'hot-v60-channeling',
    title: 'Sour + Bitter / Uneven Extraction',
    titleId: 'Asam + Pahit / Ekstraksi Tidak Merata',
    diagnosis: 'Channeling / uneven bed',
    diagnosisId: 'Channeling / aliran tidak merata',
    scienceNote:
      'Compacted or uneven coffee beds channel water through narrow paths, creating bitter channels beside sour dry pockets.',
    scienceNoteId:
      'Bed kopi yang tidak rata memicu jalur air sempit sehingga bagian yang dilalui menjadi pahit sementara kantong kering tetap asam.',
    citation: 'Cameron et al., Matter 2020; Moroney et al., 2015',
    fixes: [
      { kind: 'grind', delta: 30 },
      { kind: 'pour_count', delta: -1 },
    ],
  },
  {
    id: 'hot-v60-stale',
    title: 'Flat / Stale / Past Peak',
    titleId: 'Datar / Apek / Lewat Puncak',
    diagnosis: 'Degassed / aging roast',
    diagnosisId: 'CO2 menurun / biji menua',
    scienceNote:
      'Aging beans lose CO2 and volatile aromatics; a tighter ratio, finer grind, and shorter bloom preserve body.',
    scienceNoteId:
      'Biji yang menua kehilangan CO2 dan aroma volatil; ratio lebih rapat, gilingan lebih halus, dan bloom lebih singkat menjaga body.',
    citation: 'Smrke et al., ZHAW 2018; Wang & Lim, 2014',
    fixes: [
      { kind: 'ratio', delta: -0.5 },
      { kind: 'grind', delta: -30 },
      { kind: 'bloom_duration', delta: 35, label: 'Shorten bloom to 35s', labelId: 'Persingkat bloom ke 35d' },
    ],
  },
  {
    id: 'hot-v60-too-watery',
    title: 'Too Watery / Weak',
    titleId: 'Terlalu Encer / Ringan',
    diagnosis: 'Low strength',
    diagnosisId: 'Konsentrasi rendah',
    scienceNote:
      'Lower TDS reads watery; tightening the brew ratio raises strength directly without over-extracting.',
    scienceNoteId:
      'TDS rendah terasa encer; merapatkan ratio seduh meningkatkan kekuatan rasa tanpa over-extraction.',
    citation: 'Cotter et al., 2023',
    fixes: [
      { kind: 'ratio', delta: -1.0 },
      { kind: 'grind', delta: -30 },
    ],
  },
  {
    id: 'hot-v60-too-strong',
    title: 'Too Strong / Heavy',
    titleId: 'Terlalu Pekat / Berat',
    diagnosis: 'High strength',
    diagnosisId: 'Konsentrasi tinggi',
    scienceNote:
      'Higher TDS increases perceived intensity; opening the ratio dilutes cleanly.',
    scienceNoteId:
      'TDS tinggi meningkatkan intensitas rasa; melonggarkan ratio menurunkan kepekatan dengan bersih.',
    citation: 'Cotter et al., 2023',
    fixes: [
      { kind: 'ratio', delta: 1.0 },
      { kind: 'grind', delta: 30 },
    ],
  },
  {
    id: 'hot-v60-drawdown-slow',
    title: 'Drawdown Too Slow (Stalled)',
    titleId: 'Drawdown Terlalu Lambat (Mampet)',
    diagnosis: 'Fines clogging filter',
    diagnosisId: 'Partikel halus menyumbat filter',
    scienceNote:
      'Percolation drives fine particles down onto the paper filter wall, lowering permeability.',
    scienceNoteId:
      'Aliran air membawa partikel halus ke dinding kertas filter dan menghambat laju turun air.',
    citation: 'Moroney et al., 2015',
    fixes: [
      { kind: 'grind', delta: 45 },
      { kind: 'pour_count', delta: -1 },
    ],
  },
  {
    id: 'hot-v60-drawdown-fast',
    title: 'Drawdown Too Fast',
    titleId: 'Drawdown Terlalu Cepat',
    diagnosis: 'Channeling / too coarse',
    diagnosisId: 'Terlalu kasar / channeling',
    scienceNote:
      'Overly coarse beds or rapid single pours let water bypass intra-grain diffusion.',
    scienceNoteId:
      'Gilingan terlalu kasar atau tuangan sekaligus membuat air lolos sebelum ekstraksi optimal.',
    citation: 'Moroney et al., 2015; Wang & Lim, 2014',
    fixes: [
      { kind: 'grind', delta: -45 },
      { kind: 'pour_count', delta: 1 },
    ],
  },
];

const ICED_V60_SYMPTOMS: readonly SymptomSpec[] = [
  {
    id: 'iced-v60-too-sour',
    title: 'Too Sour / Acidic',
    titleId: 'Terlalu Asam',
    diagnosis: 'Under-extracted',
    diagnosisId: 'Under-extracted',
    scienceNote:
      'More hot water over the bed raises extraction yield before dilution.',
    scienceNoteId:
      'Menambah porsi air panas di atas bed kopi menaikkan ekstraksi sebelum pengenceran es.',
    citation: 'Cotter et al., 2023; Batali et al., 2020',
    fixes: [
      { kind: 'grind', delta: -45 },
      { kind: 'temp', delta: 2 },
      { kind: 'hot_water_pct', delta: 3 },
    ],
  },
  {
    id: 'iced-v60-too-bitter',
    title: 'Too Bitter / Astringent',
    titleId: 'Terlalu Pahit / Sepat',
    diagnosis: 'Over-extracted',
    diagnosisId: 'Over-extracted',
    scienceNote:
      'Coarsening or cooling slightly trims late bitter extraction.',
    scienceNoteId:
      'Mengkasarkan gilingan atau menurunkan suhu sedikit mengurangi ekstraksi pahit di akhir.',
    citation: 'Batali et al., 2020',
    fixes: [
      { kind: 'grind', delta: 45 },
      { kind: 'temp', delta: -2 },
    ],
  },
  {
    id: 'iced-v60-channeling',
    title: 'Sour + Bitter / Uneven Extraction',
    titleId: 'Asam + Pahit / Ekstraksi Tidak Merata',
    diagnosis: 'Channeling / uneven bed',
    diagnosisId: 'Channeling / aliran tidak merata',
    scienceNote:
      'Compacted or uneven coffee beds channel water through narrow paths, creating bitter channels beside sour dry pockets.',
    scienceNoteId:
      'Bed kopi yang tidak rata memicu jalur air sempit sehingga rasa asam dan pahit muncul bersamaan.',
    citation: 'Cameron et al., Matter 2020; Moroney et al., 2015',
    fixes: [
      { kind: 'grind', delta: 30 },
      { kind: 'pour_count', delta: -1 },
    ],
  },
  {
    id: 'iced-v60-stale',
    title: 'Flat / Stale / Past Peak',
    titleId: 'Datar / Apek / Lewat Puncak',
    diagnosis: 'Degassed / aging roast',
    diagnosisId: 'CO2 menurun / biji menua',
    scienceNote:
      'Aging beans lose CO2 and volatile aromatics; a tighter ratio, finer grind, and shorter bloom preserve body.',
    scienceNoteId:
      'Biji yang menua kehilangan CO2 dan aroma volatil; ratio lebih rapat, gilingan lebih halus, dan bloom lebih singkat menjaga body.',
    citation: 'Smrke et al., ZHAW 2018; Wang & Lim, 2014',
    fixes: [
      { kind: 'ratio', delta: -0.5 },
      { kind: 'grind', delta: -30 },
      { kind: 'bloom_duration', delta: 35, label: 'Shorten bloom to 35s', labelId: 'Persingkat bloom ke 35d' },
    ],
  },
  {
    id: 'iced-v60-too-watery',
    title: 'Too Watery / Diluted',
    titleId: 'Terlalu Encer',
    diagnosis: 'Low strength / excess melt',
    diagnosisId: 'Konsentrasi rendah / es terlalu cair',
    scienceNote:
      'Flash-chilling after drawdown avoids premature ice melt and retains aromatics.',
    scienceNoteId:
      'Pendinginan cepat setelah drawdown mencegah es mencair terlalu dini dan menjaga aroma.',
    citation: 'Thermal quenching physics',
    fixes: [
      { kind: 'ratio', delta: -1.0 },
      { kind: 'ice_placement', delta: 1, label: 'Switch to Ice Last', labelId: 'Ubah ke Ice Last' },
      { kind: 'grind', delta: -30 },
    ],
  },
  {
    id: 'iced-v60-too-strong',
    title: 'Too Strong / Heavy',
    titleId: 'Terlalu Pekat / Berat',
    diagnosis: 'High strength',
    diagnosisId: 'Konsentrasi tinggi',
    scienceNote:
      'Shifting slightly more water to ice lowers final TDS while keeping the concentrate crisp.',
    scienceNoteId:
      'Menggeser sedikit air ke es menurunkan TDS akhir sambil menjaga rasa tetap bersih.',
    citation: 'Cotter et al., 2023',
    fixes: [
      { kind: 'ratio', delta: 1.0 },
      { kind: 'hot_water_pct', delta: -3 },
    ],
  },
  {
    id: 'iced-v60-drawdown-slow',
    title: 'Drawdown Too Slow (Stalled)',
    titleId: 'Drawdown Terlalu Lambat (Mampet)',
    diagnosis: 'Fines clogging filter',
    diagnosisId: 'Partikel halus menyumbat filter',
    scienceNote:
      'Migrating fines restrict conical filter flow; coarser grinds and fewer agitation pulses restore flow.',
    scienceNoteId:
      'Migrasi partikel halus menghambat aliran di filter kerucut; gilingan lebih kasar dan lebih sedikit tuangan memulihkan aliran.',
    citation: 'Moroney et al., 2015',
    fixes: [
      { kind: 'grind', delta: 45 },
      { kind: 'pour_count', delta: -1 },
    ],
  },
  {
    id: 'iced-v60-drawdown-fast',
    title: 'Drawdown Too Fast',
    titleId: 'Drawdown Terlalu Cepat',
    diagnosis: 'Too coarse / channeling',
    diagnosisId: 'Terlalu kasar / channeling',
    scienceNote:
      'Splitting water across more pours slows percolation and lengthens contact time.',
    scienceNoteId:
      'Membagi air ke lebih banyak tuangan memperlambat aliran dan memperpanjang waktu kontak.',
    citation: 'Moroney et al., 2015',
    fixes: [
      { kind: 'grind', delta: -45 },
      { kind: 'pour_count', delta: 1 },
    ],
  },
];

const ESPRESSO_SYMPTOMS: readonly SymptomSpec[] = [
  {
    id: 'espresso-sour-fast',
    title: 'Sour / Fast Shot',
    titleId: 'Asam / Shot Terlalu Cepat',
    diagnosis: 'Under-extracted',
    diagnosisId: 'Under-extracted',
    scienceNote:
      'Fast flow limits soluble dissolution; finer grind or higher yield raises extraction.',
    scienceNoteId:
      'Aliran terlalu cepat membatasi pelarutan; gilingan lebih halus atau yield lebih tinggi menaikkan ekstraksi.',
    citation: 'Cotter et al., 2023; Cameron et al., 2020',
    fixes: [
      { kind: 'grind', delta: -30 },
      { kind: 'ratio', delta: 0.2 },
      { kind: 'temp', delta: 1 },
    ],
  },
  {
    id: 'espresso-bitter-slow',
    title: 'Bitter / Slow Shot',
    titleId: 'Pahit / Shot Terlalu Lambat',
    diagnosis: 'Over-extracted',
    diagnosisId: 'Over-extracted',
    scienceNote:
      'Long contact or tight yield-to-resistance over-extracts harsh notes; coarser grind speeds flow.',
    scienceNoteId:
      'Kontak terlalu lama mengekstrak rasa pahit; gilingan lebih kasar mempercepat aliran.',
    citation: 'Cameron et al., 2020',
    fixes: [
      { kind: 'grind', delta: 30 },
      { kind: 'ratio', delta: -0.2 },
      { kind: 'temp', delta: -1 },
    ],
  },
  {
    id: 'espresso-channeling',
    title: 'Sour + Bitter / Channeling',
    titleId: 'Asam + Pahit / Channeling',
    diagnosis: 'Inhomogeneous puck flow',
    diagnosisId: 'Aliran puck tidak merata',
    scienceNote:
      'Grinding past the resistance peak induces channeling, yielding bitter channels beside sour dry pockets.',
    scienceNoteId:
      'Gilingan terlalu halus melewati puncak tahanan memicu channeling sehingga rasa pahit dan asam muncul bersamaan.',
    citation: 'Cameron et al., Matter 2020',
    fixes: [
      { kind: 'grind', delta: 30 },
      { kind: 'dose', delta: -1.0 },
      { kind: 'pre_infusion', delta: 2 },
    ],
  },
  {
    id: 'espresso-stale',
    title: 'Flat / Stale / Past Peak',
    titleId: 'Datar / Apek / Lewat Puncak',
    diagnosis: 'Degassed / aging roast',
    diagnosisId: 'CO2 menurun / biji menua',
    scienceNote:
      'Low CO2 reduces puck resistance; a slightly finer grind and tighter yield restore crema and sweetness.',
    scienceNoteId:
      'CO2 rendah menurunkan tahanan puck; gilingan sedikit lebih halus dan ratio lebih rapat mengembalikan crema dan manis.',
    citation: 'Smrke et al., ZHAW 2018; Wang & Lim, 2014',
    fixes: [
      { kind: 'grind', delta: -15 },
      { kind: 'ratio', delta: -0.2 },
    ],
  },
  {
    id: 'espresso-too-thin',
    title: 'Too Thin / Watery',
    titleId: 'Terlalu Tipis / Encer',
    diagnosis: 'High yield or low body',
    diagnosisId: 'Yield terlalu tinggi atau body tipis',
    scienceNote:
      'Tightening yield ratio increases dissolved solids concentration.',
    scienceNoteId:
      'Merapatkan ratio hasil seduh meningkatkan konsentrasi padatan terlarut.',
    citation: 'Cotter et al., 2023',
    fixes: [
      { kind: 'ratio', delta: -0.3 },
      { kind: 'dose', delta: 0.5 },
    ],
  },
  {
    id: 'espresso-too-harsh',
    title: 'Too Harsh / Intense',
    titleId: 'Terlalu Tajam / Pekat',
    diagnosis: 'High concentration',
    diagnosisId: 'Konsentrasi terlalu tinggi',
    scienceNote:
      'Slightly longer ratio lowers TDS intensity and softens heavy texture.',
    scienceNoteId:
      'Ratio sedikit lebih panjang menurunkan intensitas TDS dan melembutkan tekstur.',
    citation: 'Cotter et al., 2023',
    fixes: [
      { kind: 'ratio', delta: 0.3 },
      { kind: 'temp', delta: -1 },
    ],
  },
  {
    id: 'espresso-uneven-drips',
    title: 'Uneven First Drips',
    titleId: 'Tetesan Awal Tidak Merata',
    diagnosis: 'Dry puck resistance / CO2',
    diagnosisId: 'Tahanan puck kering / gas CO2',
    scienceNote:
      'Gentle pre-wetting clears CO2 pockets before full bar pressure.',
    scienceNoteId:
      'Pembasahan awal yang lembut mengeluarkan kantong CO2 sebelum tekanan penuh.',
    citation: 'Smrke et al., 2018; Cameron et al., 2020',
    fixes: [
      { kind: 'pre_infusion', delta: 2 },
      { kind: 'grind', delta: 15 },
    ],
  },
];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function signed(value: number, decimals = 0): string {
  const formatted = decimals > 0 ? Math.abs(value).toFixed(decimals) : String(Math.abs(value));
  return `${value >= 0 ? '+' : '-'}${formatted}`;
}

function getSignedClicks(deltaMicrons: number, grinderId: GrinderId): number {
  const clicks = micronDeltaToClicks(Math.abs(deltaMicrons), grinderId);
  return deltaMicrons < 0 ? -clicks : clicks;
}

function formatGrindFixLabel(deltaMicrons: number, grinderId: GrinderId, lang: Language): string {
  const prefix = lang === 'id' ? 'Gilingan' : 'Grind';
  if (grinderId === 'generic-microns') {
    return `${prefix} ${signed(deltaMicrons)} µm`;
  }
  const signedClicks = getSignedClicks(deltaMicrons, grinderId);
  const unit =
    lang === 'id' ? 'klik' : Math.abs(signedClicks) === 1 ? 'click' : 'clicks';
  return `${prefix} ${signed(signedClicks)} ${unit}`;
}

function getEffectiveFilterBloomS(recipe: FilterRecipeConfig): number {
  return recipe.bloom_duration_s ?? recipe.custom_pour_schedule?.[0]?.end_s ?? 45;
}

function computeNextMethodValue(
  recipe: RecipeConfig,
  kind: TroubleshootFixKind,
  delta: number,
  grinderId: GrinderId,
): { changed: boolean; nextValue: number | string } {
  if (kind === 'grind') {
    const methodBounds =
      recipe.category === 'filter'
        ? PARAMETER_BOUNDS.filter.grind_microns
        : PARAMETER_BOUNDS.espresso.grind_microns;
    const signedClicks = getSignedClicks(delta, grinderId);
    const nextMicrons = stepSettingByClicks(recipe.grind_microns, signedClicks, grinderId, methodBounds);
    const movedInDirection =
      delta > 0 ? nextMicrons > recipe.grind_microns : nextMicrons < recipe.grind_microns;
    const clicksChanged =
      grinderId === 'generic-microns' ||
      micronsToSetting(nextMicrons, grinderId).clicks !==
        micronsToSetting(recipe.grind_microns, grinderId).clicks;
    if (!movedInDirection || !clicksChanged) {
      return { changed: false, nextValue: recipe.grind_microns };
    }
    return { changed: true, nextValue: nextMicrons };
  }

  if (kind === 'temp') {
    const bounds =
      recipe.category === 'filter'
        ? PARAMETER_BOUNDS.filter.water_temp_c
        : PARAMETER_BOUNDS.espresso.water_temp_c;
    const nextTemp = clamp(Math.round(recipe.water_temp_c + delta), bounds.min, bounds.max);
    return { changed: nextTemp !== recipe.water_temp_c, nextValue: nextTemp };
  }

  if (kind === 'ratio') {
    const bounds =
      recipe.category === 'filter' ? PARAMETER_BOUNDS.filter.ratio : PARAMETER_BOUNDS.espresso.ratio;
    const nextRatio = clamp(round1(recipe.ratio + delta), bounds.min, bounds.max);
    return { changed: nextRatio !== recipe.ratio, nextValue: nextRatio };
  }

  if (recipe.category === 'filter') {
    if (kind === 'pour_count') {
      const currentPours = recipe.custom_pour_schedule?.length ?? recipe.pour_count;
      const nextCount = clamp(currentPours + delta, 3, 5) as PourCount;
      const moved = delta > 0 ? nextCount > currentPours : nextCount < currentPours;
      return { changed: moved, nextValue: nextCount };
    }
    if (kind === 'bloom_duration') {
      const currentBloom = getEffectiveFilterBloomS(recipe);
      const targetBloom = delta as BloomDurationS;
      return { changed: currentBloom > targetBloom, nextValue: targetBloom };
    }
    if (kind === 'hot_water_pct' && recipe.ice_config) {
      const bounds = PARAMETER_BOUNDS.filter.hot_water_pct;
      const nextPct = clamp(recipe.ice_config.hot_water_pct + delta, bounds.min, bounds.max);
      return { changed: nextPct !== recipe.ice_config.hot_water_pct, nextValue: nextPct };
    }
    if (kind === 'ice_placement' && recipe.ice_config) {
      return { changed: recipe.ice_config.placement !== 'ice_last', nextValue: 'ice_last' };
    }
  }

  if (recipe.category === 'espresso') {
    if (kind === 'dose') {
      const bounds = PARAMETER_BOUNDS.espresso.dose_g;
      const nextDose = clamp(round1(recipe.dose_g + delta), bounds.min, bounds.max);
      return { changed: nextDose !== recipe.dose_g, nextValue: nextDose };
    }
    if (kind === 'pre_infusion') {
      const bounds = PARAMETER_BOUNDS.espresso.pre_infusion_s;
      const nextPre = clamp(Math.round(recipe.pre_infusion_s + delta), bounds.min, bounds.max);
      return { changed: nextPre !== recipe.pre_infusion_s, nextValue: nextPre };
    }
  }

  return { changed: false, nextValue: 0 };
}

function buildMethodFixLabel(
  specFix: { kind: TroubleshootFixKind; delta: number; label?: string; labelId?: string },
  grinderId: GrinderId,
  lang: Language,
): string {
  if (lang === 'id' && specFix.labelId) return specFix.labelId;
  if (specFix.label) return specFix.label;
  switch (specFix.kind) {
    case 'grind':
      return formatGrindFixLabel(specFix.delta, grinderId, lang);
    case 'temp':
      return `${lang === 'id' ? 'Suhu' : 'Temp'} ${signed(specFix.delta)}°C`;
    case 'ratio':
      return `Ratio ${signed(specFix.delta, 1)}`;
    case 'pour_count':
      return `${lang === 'id' ? 'Jumlah pour' : 'Pour count'} ${signed(specFix.delta)}`;
    case 'hot_water_pct':
      return `${lang === 'id' ? 'Air panas' : 'Hot water'} ${signed(specFix.delta)}%`;
    case 'dose':
      return `${lang === 'id' ? 'Dosis' : 'Dose'} ${signed(specFix.delta, 1)}g`;
    case 'pre_infusion':
      return `Pre-infusion ${signed(specFix.delta)}${lang === 'id' ? 'd' : 's'}`;
    case 'bloom_duration':
      return lang === 'id' ? `Persingkat bloom ke ${specFix.delta}d` : `Shorten bloom to ${specFix.delta}s`;
    default:
      return specFix.kind;
  }
}

function getDetectedSymptomId(recipe: RecipeConfig, lastRecordedTimeS: number | null): string | null {
  if (lastRecordedTimeS === null) return null;

  if (recipe.category === 'filter') {
    const plan = calculateFilterBrew(recipe);
    if (lastRecordedTimeS < plan.expectedDrawdownMinS) {
      return recipe.id === 'hot-v60' ? 'hot-v60-drawdown-fast' : 'iced-v60-drawdown-fast';
    }
    if (lastRecordedTimeS > plan.expectedDrawdownMaxS) {
      return recipe.id === 'hot-v60' ? 'hot-v60-drawdown-slow' : 'iced-v60-drawdown-slow';
    }
    return null;
  }

  if (lastRecordedTimeS < recipe.target_time_min_s) return 'espresso-sour-fast';
  if (lastRecordedTimeS > recipe.target_time_max_s) return 'espresso-bitter-slow';
  return null;
}

export function getMethodTroubleshootSymptoms(
  recipe: RecipeConfig,
  grinderId: GrinderId,
  lastRecordedTimeS: number | null,
  lang: Language = 'en',
): TroubleshootSymptom[] {
  const specs =
    recipe.category === 'espresso'
      ? ESPRESSO_SYMPTOMS
      : recipe.id === 'japanese-iced-v60'
        ? ICED_V60_SYMPTOMS
        : HOT_V60_SYMPTOMS;

  const detectedId = getDetectedSymptomId(recipe, lastRecordedTimeS);
  const atLimitText = lang === 'id' ? 'Sudah di batas' : 'At limit';

  const symptoms: TroubleshootSymptom[] = specs.map((spec) => {
    const adviceOnly = lang === 'id' ? spec.adviceOnlyId : spec.adviceOnly;
    return {
      id: spec.id,
      title: lang === 'id' ? spec.titleId : spec.title,
      diagnosis: lang === 'id' ? spec.diagnosisId : spec.diagnosis,
      scienceNote: lang === 'id' ? spec.scienceNoteId : spec.scienceNote,
      citation: spec.citation,
      detected: spec.id === detectedId,
      ...(adviceOnly ? { adviceOnly } : {}),
      fixes: spec.fixes.map((specFix, index) => {
        const { changed } = computeNextMethodValue(recipe, specFix.kind, specFix.delta, grinderId);
        return {
          id: `${spec.id}__${specFix.kind}__${index}`,
          label: buildMethodFixLabel(specFix, grinderId, lang),
          kind: specFix.kind,
          delta: specFix.delta,
          disabled: !changed,
          ...(changed ? {} : { disabledReason: atLimitText }),
        };
      }),
    };
  });

  if (!detectedId) return symptoms;
  return [...symptoms.filter((s) => s.detected), ...symptoms.filter((s) => !s.detected)];
}

function getNotePrefix(fix: TroubleshootFix, lang: Language): string {
  const symptomId = fix.id.split('__')[0];
  return Object.hasOwn(SYMPTOM_NOTE_PREFIXES, symptomId)
    ? (SYMPTOM_NOTE_PREFIXES[symptomId][lang] ?? '')
    : '';
}

function formatMethodNoteAndSummary(
  prefix: string,
  fixLabel: string,
  fieldLabel: string,
  prevText: string,
  nextText: string,
  lang: Language,
): { note: string; summary: string } {
  const target = prefix ? `${prefix} -> ${fixLabel}` : fixLabel;
  const appliedWord = lang === 'id' ? 'Diterapkan' : 'Applied';
  return {
    note: `${target} (${nextText})`,
    summary: `${appliedWord}: ${fieldLabel} ${prevText} -> ${nextText}`,
  };
}

function applyFilterFix(
  recipe: FilterRecipeConfig,
  fix: TroubleshootFix,
  grinderId: GrinderId,
  lang: Language,
): { recipe: FilterRecipeConfig; note: string; summary: string } {
  const prefix = getNotePrefix(fix, lang);
  const { nextValue } = computeNextMethodValue(recipe, fix.kind, fix.delta, grinderId);

  switch (fix.kind) {
    case 'grind': {
      const nextMicrons = nextValue as number;
      const prevSetting = micronsToSetting(recipe.grind_microns, grinderId);
      const nextSetting = micronsToSetting(nextMicrons, grinderId);
      return {
        recipe: { ...recipe, grind_microns: nextMicrons },
        ...formatMethodNoteAndSummary(
          prefix,
          fix.label,
          lang === 'id' ? 'Gilingan' : 'Grind',
          prevSetting.shortLabel,
          nextSetting.shortLabel,
          lang,
        ),
      };
    }
    case 'temp': {
      const nextTemp = nextValue as number;
      return {
        recipe: { ...recipe, water_temp_c: nextTemp },
        ...formatMethodNoteAndSummary(
          prefix,
          fix.label,
          lang === 'id' ? 'Suhu' : 'Temp',
          `${recipe.water_temp_c}°C`,
          `${nextTemp}°C`,
          lang,
        ),
      };
    }
    case 'ratio': {
      const nextRatio = nextValue as number;
      return {
        recipe: { ...recipe, ratio: nextRatio },
        ...formatMethodNoteAndSummary(
          prefix,
          fix.label,
          'Ratio',
          `1:${recipe.ratio}`,
          `1:${nextRatio}`,
          lang,
        ),
      };
    }
    case 'pour_count': {
      const currentPours = recipe.custom_pour_schedule?.length ?? recipe.pour_count;
      const nextCount = nextValue as PourCount;
      return {
        recipe: {
          ...recipe,
          pour_count: nextCount,
          preset_id: null,
          custom_pour_schedule: undefined,
          base_drawdown_min_s: undefined,
          base_drawdown_max_s: undefined,
        },
        ...formatMethodNoteAndSummary(
          prefix,
          fix.label,
          lang === 'id' ? 'Jumlah pour' : 'Pour count',
          String(currentPours),
          String(nextCount),
          lang,
        ),
      };
    }
    case 'bloom_duration': {
      const prevBloom = getEffectiveFilterBloomS(recipe);
      const nextBloom = nextValue as BloomDurationS;
      const unit = lang === 'id' ? 'd' : 's';
      return {
        recipe: { ...recipe, bloom_duration_s: nextBloom },
        ...formatMethodNoteAndSummary(
          prefix,
          fix.label,
          'Bloom',
          `${prevBloom}${unit}`,
          `${nextBloom}${unit}`,
          lang,
        ),
      };
    }
    case 'hot_water_pct': {
      if (!recipe.ice_config) {
        return { recipe: { ...recipe }, note: fix.label, summary: `${lang === 'id' ? 'Diterapkan' : 'Applied'}: ${fix.label}` };
      }
      const nextHotPct = nextValue as number;
      return {
        recipe: {
          ...recipe,
          ice_config: {
            ...recipe.ice_config,
            hot_water_pct: nextHotPct,
            server_ice_pct: 100 - nextHotPct,
          },
        },
        ...formatMethodNoteAndSummary(
          prefix,
          fix.label,
          lang === 'id' ? 'Air panas' : 'Hot water',
          `${recipe.ice_config.hot_water_pct}%`,
          `${nextHotPct}%`,
          lang,
        ),
      };
    }
    case 'ice_placement': {
      if (!recipe.ice_config) {
        return { recipe: { ...recipe }, note: fix.label, summary: `${lang === 'id' ? 'Diterapkan' : 'Applied'}: ${fix.label}` };
      }
      return {
        recipe: {
          ...recipe,
          ice_config: { ...recipe.ice_config, placement: 'ice_last' },
        },
        note: prefix ? `${prefix} -> ${fix.label}` : fix.label,
        summary:
          lang === 'id'
            ? 'Diterapkan: Penempatan es -> Ice Last'
            : 'Applied: Ice placement -> Ice Last',
      };
    }
    default:
      return { recipe: { ...recipe }, note: fix.label, summary: `${lang === 'id' ? 'Diterapkan' : 'Applied'}: ${fix.label}` };
  }
}

function applyEspressoFix(
  recipe: EspressoRecipeConfig,
  fix: TroubleshootFix,
  grinderId: GrinderId,
  lang: Language,
): { recipe: EspressoRecipeConfig; note: string; summary: string } {
  const prefix = getNotePrefix(fix, lang);
  const { nextValue } = computeNextMethodValue(recipe, fix.kind, fix.delta, grinderId);

  switch (fix.kind) {
    case 'grind': {
      const nextMicrons = nextValue as number;
      const prevSetting = micronsToSetting(recipe.grind_microns, grinderId);
      const nextSetting = micronsToSetting(nextMicrons, grinderId);
      return {
        recipe: { ...recipe, grind_microns: nextMicrons },
        ...formatMethodNoteAndSummary(
          prefix,
          fix.label,
          lang === 'id' ? 'Gilingan' : 'Grind',
          prevSetting.shortLabel,
          nextSetting.shortLabel,
          lang,
        ),
      };
    }
    case 'temp': {
      const nextTemp = nextValue as number;
      return {
        recipe: { ...recipe, water_temp_c: nextTemp },
        ...formatMethodNoteAndSummary(
          prefix,
          fix.label,
          lang === 'id' ? 'Suhu' : 'Temp',
          `${recipe.water_temp_c}°C`,
          `${nextTemp}°C`,
          lang,
        ),
      };
    }
    case 'ratio': {
      const nextRatio = nextValue as number;
      // Ratio edits move named Espresso presets into 'custom' while leaving Turbo timing bounds intact.
      return {
        recipe: { ...recipe, ratio: nextRatio, style: 'custom' },
        ...formatMethodNoteAndSummary(
          prefix,
          fix.label,
          'Ratio',
          `1:${recipe.ratio}`,
          `1:${nextRatio}`,
          lang,
        ),
      };
    }
    case 'dose': {
      const nextDose = nextValue as number;
      return {
        recipe: { ...recipe, dose_g: nextDose },
        ...formatMethodNoteAndSummary(
          prefix,
          fix.label,
          lang === 'id' ? 'Dosis' : 'Dose',
          `${recipe.dose_g}g`,
          `${nextDose}g`,
          lang,
        ),
      };
    }
    case 'pre_infusion': {
      const nextPre = nextValue as number;
      const unit = lang === 'id' ? 'd' : 's';
      return {
        recipe: { ...recipe, pre_infusion_s: nextPre },
        ...formatMethodNoteAndSummary(
          prefix,
          fix.label,
          'Pre-infusion',
          `${recipe.pre_infusion_s}${unit}`,
          `${nextPre}${unit}`,
          lang,
        ),
      };
    }
    default:
      return { recipe: { ...recipe }, note: fix.label, summary: `${lang === 'id' ? 'Diterapkan' : 'Applied'}: ${fix.label}` };
  }
}

export function applyMethodFix(
  recipe: RecipeConfig,
  fix: TroubleshootFix,
  grinderId: GrinderId,
  lang: Language = 'en',
): { recipe: RecipeConfig; note: string; summary: string } {
  if (recipe.category === 'filter') {
    return applyFilterFix(recipe, fix, grinderId, lang);
  }
  return applyEspressoFix(recipe, fix, grinderId, lang);
}

function getFitCupMaxEspresso(recipe: DrinkRecipeConfig): number {
  const mode = recipe.available_modes.includes(recipe.mode)
    ? recipe.mode
    : recipe.available_modes[0];
  const cupSize: CupSizeOz =
    recipe.cup_size_oz === 8 || recipe.cup_size_oz === 12 || recipe.cup_size_oz === 16
      ? recipe.cup_size_oz
      : 12;
  const targetFillMl = TARGET_FILL_ML[cupSize];

  for (let e = DRINK_EDIT_BOUNDS.espresso_g.max; e >= DRINK_EDIT_BOUNDS.espresso_g.min; e--) {
    const iceG =
      mode === 'iced'
        ? clamp(recipe.ice_g ?? getAutoIceG(e), DRINK_EDIT_BOUNDS.ice_g.min, DRINK_EDIT_BOUNDS.ice_g.max)
        : 0;
    const syrupG =
      recipe.id === 'iced-shaken-espresso'
        ? clamp(recipe.syrup_g ?? getAutoSyrupG(e), DRINK_EDIT_BOUNDS.syrup_g.min, DRINK_EDIT_BOUNDS.syrup_g.max)
        : 0;
    if (e + iceG + syrupG < targetFillMl) {
      return e;
    }
  }

  return DRINK_EDIT_BOUNDS.espresso_g.min;
}

function getNextEspressoG(recipe: DrinkRecipeConfig, delta: number): number {
  const { espressoG: current, scaleMode } = calculateDrinkBuild(recipe);
  const maxAllowed =
    scaleMode === 'fit_cup'
      ? getFitCupMaxEspresso(recipe)
      : DRINK_EDIT_BOUNDS.espresso_g.max;
  return clamp(Math.round(current + delta), DRINK_EDIT_BOUNDS.espresso_g.min, maxAllowed);
}

export function getDrinkTroubleshootSymptoms(
  recipe: DrinkRecipeConfig,
  lang: Language = 'en',
): TroubleshootSymptom[] {
  const bounds = DRINK_RATIO_BOUNDS[recipe.id];
  const { scaleMode, espressoG: currentEspresso } = calculateDrinkBuild(recipe, lang);
  const currentRatio = recipe.ratio_override ?? bounds.defaultRatio;
  const upRatio = clamp(
    round2(currentRatio + bounds.step),
    DRINK_EDIT_BOUNDS.ratio_override.min,
    DRINK_EDIT_BOUNDS.ratio_override.max,
  );
  const downRatio = clamp(
    round2(currentRatio - bounds.step),
    DRINK_EDIT_BOUNDS.ratio_override.min,
    DRINK_EDIT_BOUNDS.ratio_override.max,
  );

  const atLimitText = lang === 'id' ? 'Sudah di batas' : 'At limit';
  const canRaiseRatio = upRatio !== currentRatio;
  const canLowerRatio = downRatio !== currentRatio;

  if (scaleMode === 'fit_cup') {
    const downEspresso = getNextEspressoG(recipe, -6);
    const upEspresso = getNextEspressoG(recipe, 6);
    const canLowerEspresso = downEspresso < currentEspresso;
    const canRaiseEspresso = upEspresso > currentEspresso;

    return [
      {
        id: 'drink-too-strong',
        title: lang === 'id' ? 'Terlalu Kuat / Dominan Kopi' : 'Too Strong / Coffee-Forward',
        diagnosis: lang === 'id' ? 'TDS minuman tinggi' : 'High beverage TDS',
        scienceNote:
          lang === 'id'
            ? 'Mengurangi berat espresso dalam cup yang sama memberi lebih banyak ruang untuk susu atau air.'
            : 'Lowering espresso weight inside the locked cup leaves more room for milk or water, lowering beverage TDS.',
        citation: 'Cotter et al., 2023',
        detected: false,
        fixes: [
          {
            id: 'drink-too-strong__espresso_g__0',
            label: 'Espresso -6g',
            kind: 'espresso_g',
            delta: -6,
            disabled: !canLowerEspresso,
            ...(canLowerEspresso ? {} : { disabledReason: atLimitText }),
          },
        ],
      },
      {
        id: 'drink-too-milky',
        title: lang === 'id' ? 'Terlalu Creamy / Encer' : 'Too Milky / Watery',
        diagnosis: lang === 'id' ? 'TDS minuman rendah' : 'Low beverage TDS',
        scienceNote:
          lang === 'id'
            ? 'Menambah berat espresso dalam cup yang sama meningkatkan body dan kekuatan rasa kopi.'
            : 'Raising espresso weight inside the locked cup increases body and coffee intensity.',
        citation: 'Cotter et al., 2023',
        detected: false,
        fixes: [
          {
            id: 'drink-too-milky__espresso_g__0',
            label: 'Espresso +6g',
            kind: 'espresso_g',
            delta: 6,
            disabled: !canRaiseEspresso,
            ...(canRaiseEspresso ? {} : { disabledReason: atLimitText }),
          },
        ],
      },
      {
        id: 'drink-iced-diluted',
        title: lang === 'id' ? 'Minuman Es Terasa Encer' : 'Iced Drink Tastes Diluted',
        diagnosis: lang === 'id' ? 'Es mencair terlalu cepat' : 'Premature ice melt',
        scienceNote:
          lang === 'id'
            ? 'Menuang espresso panas langsung ke es mempercepat pencairan dan menghilangkan aroma volatil.'
            : 'Pouring hot espresso directly onto ice increases instant melt volume and heat-loss aromatic flash-off.',
        citation: 'Thermal quenching physics',
        detected: false,
        adviceOnly:
          lang === 'id'
            ? 'Gunakan es batu lebih besar, dinginkan gelas lebih dulu, atau tuang espresso di atas susu atau air dingin.'
            : 'Use larger ice cubes, pre-chill the glass, or pour espresso over cold milk/water rather than directly onto ice.',
        fixes: [],
      },
    ];
  }

  const downEspresso = getNextEspressoG(recipe, -9);
  const upEspresso = getNextEspressoG(recipe, 9);
  const canLowerEspresso = downEspresso < currentEspresso;
  const canRaiseEspresso = upEspresso > currentEspresso;

  return [
    {
      id: 'drink-too-strong',
      title: lang === 'id' ? 'Terlalu Kuat / Dominan Kopi' : 'Too Strong / Coffee-Forward',
      diagnosis: lang === 'id' ? 'TDS minuman tinggi' : 'High beverage TDS',
      scienceNote:
        lang === 'id'
          ? 'Menaikkan ratio pengencer menurunkan TDS minuman tanpa mengubah ekstraksi espresso.'
          : 'Raising diluent ratio lowers beverage TDS without changing espresso extraction.',
      citation: 'Cotter et al., 2023',
      detected: false,
      adviceOnly:
        lang === 'id'
          ? 'Bagi ke gelas lebih besar jika mendekati batas 85%.'
          : 'Split extra liquid into a larger glass if near 85% fill.',
      fixes: [
        {
          id: 'drink-too-strong__drink_ratio__0',
          label: `${lang === 'id' ? 'Ratio pengencer' : 'Diluent ratio'} +${bounds.step}`,
          kind: 'drink_ratio',
          delta: bounds.step,
          disabled: !canRaiseRatio,
          ...(canRaiseRatio ? {} : { disabledReason: atLimitText }),
        },
        {
          id: 'drink-too-strong__espresso_g__1',
          label: 'Espresso -9g',
          kind: 'espresso_g',
          delta: -9,
          disabled: !canLowerEspresso,
          ...(canLowerEspresso ? {} : { disabledReason: atLimitText }),
        },
      ],
    },
    {
      id: 'drink-too-milky',
      title: lang === 'id' ? 'Terlalu Creamy / Encer' : 'Too Milky / Watery',
      diagnosis: lang === 'id' ? 'TDS minuman rendah' : 'Low beverage TDS',
      scienceNote:
        lang === 'id'
          ? 'Menurunkan ratio pengencer atau menambah espresso meningkatkan body dan kekuatan rasa kopi.'
          : 'Lowering diluent ratio or adding espresso raises perceived body and coffee strength.',
      citation: 'Cotter et al., 2023',
      detected: false,
      fixes: [
        {
          id: 'drink-too-milky__drink_ratio__0',
          label: `${lang === 'id' ? 'Ratio pengencer' : 'Diluent ratio'} -${bounds.step}`,
          kind: 'drink_ratio',
          delta: -bounds.step,
          disabled: !canLowerRatio,
          ...(canLowerRatio ? {} : { disabledReason: atLimitText }),
        },
        {
          id: 'drink-too-milky__espresso_g__1',
          label: 'Espresso +9g',
          kind: 'espresso_g',
          delta: 9,
          disabled: !canRaiseEspresso,
          ...(canRaiseEspresso ? {} : { disabledReason: atLimitText }),
        },
      ],
    },
    {
      id: 'drink-iced-diluted',
      title: lang === 'id' ? 'Minuman Es Terasa Encer' : 'Iced Drink Tastes Diluted',
      diagnosis: lang === 'id' ? 'Es mencair terlalu cepat' : 'Premature ice melt',
      scienceNote:
        lang === 'id'
          ? 'Menuang espresso panas langsung ke es mempercepat pencairan dan menghilangkan aroma volatil.'
          : 'Pouring hot espresso directly onto ice increases instant melt volume and heat-loss aromatic flash-off.',
      citation: 'Thermal quenching physics',
      detected: false,
      adviceOnly:
        lang === 'id'
          ? 'Gunakan es batu lebih besar, dinginkan gelas lebih dulu, atau tuang espresso di atas susu atau air dingin.'
          : 'Use larger ice cubes, pre-chill the glass, or pour espresso over cold milk/water rather than directly onto ice.',
      fixes: [],
    },
  ];
}

export function applyDrinkFix(
  recipe: DrinkRecipeConfig,
  fix: TroubleshootFix,
  lang: Language = 'en',
): { recipe: DrinkRecipeConfig; note: string; summary: string } {
  const prefix = getNotePrefix(fix, lang);
  const bounds = DRINK_RATIO_BOUNDS[recipe.id];

  if (fix.kind === 'drink_ratio') {
    const currentRatio = recipe.ratio_override ?? bounds.defaultRatio;
    const nextRatio = clamp(
      round2(currentRatio + fix.delta),
      DRINK_EDIT_BOUNDS.ratio_override.min,
      DRINK_EDIT_BOUNDS.ratio_override.max,
    );
    return {
      recipe: { ...recipe, ratio_override: nextRatio },
      ...formatMethodNoteAndSummary(
        prefix,
        fix.label,
        lang === 'id' ? 'Ratio pengencer' : 'Diluent ratio',
        `1:${currentRatio}`,
        `1:${nextRatio}`,
        lang,
      ),
    };
  }

  if (fix.kind === 'espresso_g') {
    const { espressoG: currentEspresso } = calculateDrinkBuild(recipe, lang);
    const nextEspresso = getNextEspressoG(recipe, fix.delta);
    return {
      recipe: { ...recipe, espresso_g: nextEspresso },
      ...formatMethodNoteAndSummary(
        prefix,
        fix.label,
        'Espresso',
        `${currentEspresso}g`,
        `${nextEspresso}g`,
        lang,
      ),
    };
  }

  return {
    recipe: { ...recipe },
    note: fix.label,
    summary: `${lang === 'id' ? 'Diterapkan' : 'Applied'}: ${fix.label}`,
  };
}
