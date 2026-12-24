import { translate } from '../i18n/useTranslation';
import { daysOffRoast } from './beanEngine';
import type { BeanProfile, Language, RecipeConfig } from './types';

export type ScaTroubleshootTag = 'under' | 'over' | 'stale';

export type ScaFamilyId =
  | 'fruity'
  | 'sour-fermented'
  | 'green-vegetative'
  | 'other'
  | 'roasted'
  | 'spices'
  | 'nutty-cocoa'
  | 'sweet'
  | 'floral';

export interface ScaFamily {
  id: ScaFamilyId;
  label: string;
  labelId: string;
  color: string;
}

export interface ScaSubcategory {
  id: string;
  familyId: ScaFamilyId;
  label: string;
  labelId: string;
  isLeaf?: true;
}

export interface ScaDescriptor {
  id: string;
  familyId: ScaFamilyId;
  subcategoryId: string;
  label: string;
  labelId: string;
  troubleshootTag?: ScaTroubleshootTag;
}

export interface ScaTastingDiagnosis {
  kind: 'channeling' | 'stale' | 'under-extracted' | 'over-extracted';
  symptomId: string;
  summary: string;
  citation: string;
}

export const SCA_FAMILIES: readonly ScaFamily[] = [
  { id: 'fruity', label: 'Fruity', labelId: 'Buah-buahan', color: '#B54B4B' },
  { id: 'sour-fermented', label: 'Sour / Fermented', labelId: 'Asam & Fermentasi', color: '#9C8A38' },
  { id: 'green-vegetative', label: 'Green / Vegetative', labelId: 'Hijau & Nabati', color: '#5A7D4C' },
  { id: 'other', label: 'Other', labelId: 'Lainnya', color: '#6E757C' },
  { id: 'roasted', label: 'Roasted', labelId: 'Panggang', color: '#7D4E38' },
  { id: 'spices', label: 'Spices', labelId: 'Rempah', color: '#9B4F43' },
  { id: 'nutty-cocoa', label: 'Nutty / Cocoa', labelId: 'Kacang & Kakao', color: '#846247' },
  { id: 'sweet', label: 'Sweet', labelId: 'Manis', color: '#B87444' },
  { id: 'floral', label: 'Floral', labelId: 'Bunga', color: '#9E5A7B' },
];

export const SCA_SUBCATEGORIES: readonly ScaSubcategory[] = [
  { id: 'berry', familyId: 'fruity', label: 'Berry', labelId: 'Beri' },
  { id: 'dried-fruit', familyId: 'fruity', label: 'Dried Fruit', labelId: 'Buah Kering' },
  { id: 'other-fruit', familyId: 'fruity', label: 'Other Fruit', labelId: 'Buah Lainnya' },
  { id: 'citrus-fruit', familyId: 'fruity', label: 'Citrus Fruit', labelId: 'Sitrus' },

  { id: 'sour', familyId: 'sour-fermented', label: 'Sour', labelId: 'Asam' },
  {
    id: 'alcohol-fermented',
    familyId: 'sour-fermented',
    label: 'Alcohol / Fermented',
    labelId: 'Alkohol & Fermentasi',
  },

  { id: 'olive-oil-leaf', familyId: 'green-vegetative', label: 'Olive Oil', labelId: 'Minyak Zaitun', isLeaf: true },
  { id: 'raw-leaf', familyId: 'green-vegetative', label: 'Raw', labelId: 'Mentah', isLeaf: true },
  {
    id: 'green-vegetative-sub',
    familyId: 'green-vegetative',
    label: 'Green / Vegetative',
    labelId: 'Hijau & Nabati',
  },
  { id: 'beany-leaf', familyId: 'green-vegetative', label: 'Beany', labelId: 'Kacang Mentah', isLeaf: true },

  { id: 'papery-musty', familyId: 'other', label: 'Papery / Musty', labelId: 'Kertas & Apek' },
  { id: 'chemical', familyId: 'other', label: 'Chemical', labelId: 'Kimiawi' },

  { id: 'pipe-tobacco-leaf', familyId: 'roasted', label: 'Pipe Tobacco', labelId: 'Tembakau Pipa', isLeaf: true },
  { id: 'tobacco-leaf', familyId: 'roasted', label: 'Tobacco', labelId: 'Tembakau', isLeaf: true },
  { id: 'burnt', familyId: 'roasted', label: 'Burnt', labelId: 'Gosong' },
  { id: 'cereal', familyId: 'roasted', label: 'Cereal', labelId: 'Sereal' },

  { id: 'pungent-leaf', familyId: 'spices', label: 'Pungent', labelId: 'Pedas Menyengat', isLeaf: true },
  { id: 'pepper-leaf', familyId: 'spices', label: 'Pepper', labelId: 'Lada', isLeaf: true },
  { id: 'brown-spice', familyId: 'spices', label: 'Brown Spice', labelId: 'Rempah Hangat' },

  { id: 'nutty', familyId: 'nutty-cocoa', label: 'Nutty', labelId: 'Kacang-kacangan' },
  { id: 'cocoa', familyId: 'nutty-cocoa', label: 'Cocoa', labelId: 'Kakao' },

  { id: 'brown-sugar', familyId: 'sweet', label: 'Brown Sugar', labelId: 'Gula Merah' },
  { id: 'vanilla-leaf', familyId: 'sweet', label: 'Vanilla', labelId: 'Vanila', isLeaf: true },
  { id: 'vanillin-leaf', familyId: 'sweet', label: 'Vanillin', labelId: 'Vanilin', isLeaf: true },
  { id: 'overall-sweet-leaf', familyId: 'sweet', label: 'Overall Sweet', labelId: 'Manis Menyeluruh', isLeaf: true },
  { id: 'sweet-aromatics-leaf', familyId: 'sweet', label: 'Sweet Aromatics', labelId: 'Aroma Manis', isLeaf: true },

  { id: 'black-tea-leaf', familyId: 'floral', label: 'Black Tea', labelId: 'Teh Hitam', isLeaf: true },
  { id: 'floral-sub', familyId: 'floral', label: 'Floral', labelId: 'Bunga' },
];

export const SCA_DESCRIPTORS: readonly ScaDescriptor[] = [
  // Fruity -> Berry
  { id: 'blackberry', familyId: 'fruity', subcategoryId: 'berry', label: 'Blackberry', labelId: 'Blackberry' },
  { id: 'raspberry', familyId: 'fruity', subcategoryId: 'berry', label: 'Raspberry', labelId: 'Rasberi' },
  { id: 'blueberry', familyId: 'fruity', subcategoryId: 'berry', label: 'Blueberry', labelId: 'Bluberi' },
  { id: 'strawberry', familyId: 'fruity', subcategoryId: 'berry', label: 'Strawberry', labelId: 'Stroberi' },
  // Fruity -> Dried Fruit
  { id: 'raisin', familyId: 'fruity', subcategoryId: 'dried-fruit', label: 'Raisin', labelId: 'Kismis' },
  { id: 'prune', familyId: 'fruity', subcategoryId: 'dried-fruit', label: 'Prune', labelId: 'Prun' },
  // Fruity -> Other Fruit
  { id: 'coconut', familyId: 'fruity', subcategoryId: 'other-fruit', label: 'Coconut', labelId: 'Kelapa' },
  { id: 'cherry', familyId: 'fruity', subcategoryId: 'other-fruit', label: 'Cherry', labelId: 'Ceri' },
  { id: 'pomegranate', familyId: 'fruity', subcategoryId: 'other-fruit', label: 'Pomegranate', labelId: 'Delima' },
  { id: 'pineapple', familyId: 'fruity', subcategoryId: 'other-fruit', label: 'Pineapple', labelId: 'Nanas' },
  { id: 'grape', familyId: 'fruity', subcategoryId: 'other-fruit', label: 'Grape', labelId: 'Anggur' },
  { id: 'apple', familyId: 'fruity', subcategoryId: 'other-fruit', label: 'Apple', labelId: 'Apel' },
  { id: 'peach', familyId: 'fruity', subcategoryId: 'other-fruit', label: 'Peach', labelId: 'Persik' },
  { id: 'pear', familyId: 'fruity', subcategoryId: 'other-fruit', label: 'Pear', labelId: 'Pir' },
  // Fruity -> Citrus Fruit
  { id: 'grapefruit', familyId: 'fruity', subcategoryId: 'citrus-fruit', label: 'Grapefruit', labelId: 'Jeruk Bali' },
  { id: 'orange', familyId: 'fruity', subcategoryId: 'citrus-fruit', label: 'Orange', labelId: 'Jeruk Manis' },
  { id: 'lemon', familyId: 'fruity', subcategoryId: 'citrus-fruit', label: 'Lemon', labelId: 'Lemon' },
  { id: 'lime', familyId: 'fruity', subcategoryId: 'citrus-fruit', label: 'Lime', labelId: 'Jeruk Nipis' },

  // Sour / Fermented -> Sour
  { id: 'sour-aromatics', familyId: 'sour-fermented', subcategoryId: 'sour', label: 'Sour Aromatics', labelId: 'Aroma Asam', troubleshootTag: 'under' },
  { id: 'acetic-acid', familyId: 'sour-fermented', subcategoryId: 'sour', label: 'Acetic Acid', labelId: 'Asam Asetat', troubleshootTag: 'under' },
  { id: 'butyric-acid', familyId: 'sour-fermented', subcategoryId: 'sour', label: 'Butyric Acid', labelId: 'Asam Butirat', troubleshootTag: 'under' },
  { id: 'isovaleric-acid', familyId: 'sour-fermented', subcategoryId: 'sour', label: 'Isovaleric Acid', labelId: 'Asam Isovalerat', troubleshootTag: 'under' },
  { id: 'citric-acid', familyId: 'sour-fermented', subcategoryId: 'sour', label: 'Citric Acid', labelId: 'Asam Sitrat', troubleshootTag: 'under' },
  { id: 'malic-acid', familyId: 'sour-fermented', subcategoryId: 'sour', label: 'Malic Acid', labelId: 'Asam Malat', troubleshootTag: 'under' },
  // Sour / Fermented -> Alcohol / Fermented
  { id: 'winey', familyId: 'sour-fermented', subcategoryId: 'alcohol-fermented', label: 'Winey', labelId: 'Anggur Fermentasi' },
  { id: 'whiskey', familyId: 'sour-fermented', subcategoryId: 'alcohol-fermented', label: 'Whiskey', labelId: 'Wiski' },
  { id: 'fermented', familyId: 'sour-fermented', subcategoryId: 'alcohol-fermented', label: 'Fermented', labelId: 'Terfermentasi', troubleshootTag: 'under' },
  { id: 'overripe', familyId: 'sour-fermented', subcategoryId: 'alcohol-fermented', label: 'Overripe', labelId: 'Terlalu Matang', troubleshootTag: 'under' },

  // Green / Vegetative
  { id: 'olive-oil', familyId: 'green-vegetative', subcategoryId: 'olive-oil-leaf', label: 'Olive Oil', labelId: 'Minyak Zaitun' },
  { id: 'raw', familyId: 'green-vegetative', subcategoryId: 'raw-leaf', label: 'Raw', labelId: 'Mentah', troubleshootTag: 'under' },
  { id: 'under-ripe', familyId: 'green-vegetative', subcategoryId: 'green-vegetative-sub', label: 'Under-ripe', labelId: 'Belum Matang', troubleshootTag: 'under' },
  { id: 'peapod', familyId: 'green-vegetative', subcategoryId: 'green-vegetative-sub', label: 'Peapod', labelId: 'Polong Kacang', troubleshootTag: 'under' },
  { id: 'fresh', familyId: 'green-vegetative', subcategoryId: 'green-vegetative-sub', label: 'Fresh', labelId: 'Segar Hijau', troubleshootTag: 'under' },
  { id: 'dark-green', familyId: 'green-vegetative', subcategoryId: 'green-vegetative-sub', label: 'Dark Green', labelId: 'Sayuran Hijau Tua', troubleshootTag: 'under' },
  { id: 'vegetative', familyId: 'green-vegetative', subcategoryId: 'green-vegetative-sub', label: 'Vegetative', labelId: 'Nabati', troubleshootTag: 'under' },
  { id: 'hay-like', familyId: 'green-vegetative', subcategoryId: 'green-vegetative-sub', label: 'Hay-like', labelId: 'Seperti Jerami', troubleshootTag: 'under' },
  { id: 'herb-like', familyId: 'green-vegetative', subcategoryId: 'green-vegetative-sub', label: 'Herb-like', labelId: 'Herbal', troubleshootTag: 'under' },
  { id: 'beany', familyId: 'green-vegetative', subcategoryId: 'beany-leaf', label: 'Beany', labelId: 'Kacang Mentah', troubleshootTag: 'under' },

  // Other -> Papery / Musty
  { id: 'stale', familyId: 'other', subcategoryId: 'papery-musty', label: 'Stale', labelId: 'Apek', troubleshootTag: 'stale' },
  { id: 'cardboard', familyId: 'other', subcategoryId: 'papery-musty', label: 'Cardboard', labelId: 'Kardus', troubleshootTag: 'stale' },
  { id: 'papery', familyId: 'other', subcategoryId: 'papery-musty', label: 'Papery', labelId: 'Seperti Kertas', troubleshootTag: 'stale' },
  { id: 'woody', familyId: 'other', subcategoryId: 'papery-musty', label: 'Woody', labelId: 'Berkayu', troubleshootTag: 'stale' },
  { id: 'moldy-damp', familyId: 'other', subcategoryId: 'papery-musty', label: 'Moldy/Damp', labelId: 'Berjamur & Lembap' },
  { id: 'musty-dusty', familyId: 'other', subcategoryId: 'papery-musty', label: 'Musty/Dusty', labelId: 'Apek Berdebu', troubleshootTag: 'stale' },
  { id: 'musty-earthy', familyId: 'other', subcategoryId: 'papery-musty', label: 'Musty/Earthy', labelId: 'Apek Tanah' },
  { id: 'animalic', familyId: 'other', subcategoryId: 'papery-musty', label: 'Animalic', labelId: 'Hewani' },
  { id: 'meaty-brothy', familyId: 'other', subcategoryId: 'papery-musty', label: 'Meaty Brothy', labelId: 'Kaldu Daging' },
  { id: 'phenolic', familyId: 'other', subcategoryId: 'papery-musty', label: 'Phenolic', labelId: 'Fenolik', troubleshootTag: 'over' },
  // Other -> Chemical
  { id: 'bitter', familyId: 'other', subcategoryId: 'chemical', label: 'Bitter', labelId: 'Pahit', troubleshootTag: 'over' },
  { id: 'salty', familyId: 'other', subcategoryId: 'chemical', label: 'Salty', labelId: 'Asin' },
  { id: 'medicinal', familyId: 'other', subcategoryId: 'chemical', label: 'Medicinal', labelId: 'Seperti Obat', troubleshootTag: 'over' },
  { id: 'petroleum', familyId: 'other', subcategoryId: 'chemical', label: 'Petroleum', labelId: 'Minyak Bumi', troubleshootTag: 'over' },
  { id: 'skunky', familyId: 'other', subcategoryId: 'chemical', label: 'Skunky', labelId: 'Tengik Tajam' },
  { id: 'rubber', familyId: 'other', subcategoryId: 'chemical', label: 'Rubber', labelId: 'Karet', troubleshootTag: 'over' },

  // Roasted
  { id: 'pipe-tobacco', familyId: 'roasted', subcategoryId: 'pipe-tobacco-leaf', label: 'Pipe Tobacco', labelId: 'Tembakau Pipa' },
  { id: 'tobacco', familyId: 'roasted', subcategoryId: 'tobacco-leaf', label: 'Tobacco', labelId: 'Tembakau' },
  { id: 'acrid', familyId: 'roasted', subcategoryId: 'burnt', label: 'Acrid', labelId: 'Getir Tajam', troubleshootTag: 'over' },
  { id: 'ashy', familyId: 'roasted', subcategoryId: 'burnt', label: 'Ashy', labelId: 'Seperti Abu', troubleshootTag: 'over' },
  { id: 'smoky', familyId: 'roasted', subcategoryId: 'burnt', label: 'Smoky', labelId: 'Asap', troubleshootTag: 'over' },
  { id: 'brown-roast', familyId: 'roasted', subcategoryId: 'burnt', label: 'Brown/Roast', labelId: 'Sangrai Gelap', troubleshootTag: 'over' },
  { id: 'grain', familyId: 'roasted', subcategoryId: 'cereal', label: 'Grain', labelId: 'Biji-bijian' },
  { id: 'malt', familyId: 'roasted', subcategoryId: 'cereal', label: 'Malt', labelId: 'Malt' },

  // Spices
  { id: 'pungent', familyId: 'spices', subcategoryId: 'pungent-leaf', label: 'Pungent', labelId: 'Pedas Menyengat' },
  { id: 'pepper', familyId: 'spices', subcategoryId: 'pepper-leaf', label: 'Pepper', labelId: 'Lada' },
  { id: 'anise', familyId: 'spices', subcategoryId: 'brown-spice', label: 'Anise', labelId: 'Adas Manis' },
  { id: 'nutmeg', familyId: 'spices', subcategoryId: 'brown-spice', label: 'Nutmeg', labelId: 'Pala' },
  { id: 'cinnamon', familyId: 'spices', subcategoryId: 'brown-spice', label: 'Cinnamon', labelId: 'Kayu Manis' },
  { id: 'clove', familyId: 'spices', subcategoryId: 'brown-spice', label: 'Clove', labelId: 'Cengkeh' },

  // Nutty / Cocoa
  { id: 'peanuts', familyId: 'nutty-cocoa', subcategoryId: 'nutty', label: 'Peanuts', labelId: 'Kacang Tanah' },
  { id: 'hazelnut', familyId: 'nutty-cocoa', subcategoryId: 'nutty', label: 'Hazelnut', labelId: 'Hazelnut' },
  { id: 'almond', familyId: 'nutty-cocoa', subcategoryId: 'nutty', label: 'Almond', labelId: 'Almond' },
  { id: 'chocolate', familyId: 'nutty-cocoa', subcategoryId: 'cocoa', label: 'Chocolate', labelId: 'Cokelat' },
  { id: 'dark-chocolate', familyId: 'nutty-cocoa', subcategoryId: 'cocoa', label: 'Dark Chocolate', labelId: 'Cokelat Hitam' },

  // Sweet
  { id: 'molasses', familyId: 'sweet', subcategoryId: 'brown-sugar', label: 'Molasses', labelId: 'Molase' },
  { id: 'maple-syrup', familyId: 'sweet', subcategoryId: 'brown-sugar', label: 'Maple Syrup', labelId: 'Sirup Maple' },
  { id: 'caramelized', familyId: 'sweet', subcategoryId: 'brown-sugar', label: 'Caramelized', labelId: 'Karamel' },
  { id: 'honey', familyId: 'sweet', subcategoryId: 'brown-sugar', label: 'Honey', labelId: 'Madu' },
  { id: 'vanilla', familyId: 'sweet', subcategoryId: 'vanilla-leaf', label: 'Vanilla', labelId: 'Vanila' },
  { id: 'vanillin', familyId: 'sweet', subcategoryId: 'vanillin-leaf', label: 'Vanillin', labelId: 'Vanilin' },
  { id: 'overall-sweet', familyId: 'sweet', subcategoryId: 'overall-sweet-leaf', label: 'Overall Sweet', labelId: 'Manis Menyeluruh' },
  { id: 'sweet-aromatics', familyId: 'sweet', subcategoryId: 'sweet-aromatics-leaf', label: 'Sweet Aromatics', labelId: 'Aroma Manis' },

  // Floral
  { id: 'black-tea', familyId: 'floral', subcategoryId: 'black-tea-leaf', label: 'Black Tea', labelId: 'Teh Hitam' },
  { id: 'chamomile', familyId: 'floral', subcategoryId: 'floral-sub', label: 'Chamomile', labelId: 'Kamomil' },
  { id: 'rose', familyId: 'floral', subcategoryId: 'floral-sub', label: 'Rose', labelId: 'Mawar' },
  { id: 'jasmine', familyId: 'floral', subcategoryId: 'floral-sub', label: 'Jasmine', labelId: 'Melati' },
];

const FAMILY_MAP = new Map<ScaFamilyId, ScaFamily>(
  SCA_FAMILIES.map((family) => [family.id, family]),
);

const SUBCATEGORY_MAP = new Map<string, ScaSubcategory>(
  SCA_SUBCATEGORIES.map((sub) => [sub.id, sub]),
);

const DESCRIPTOR_MAP = new Map<string, ScaDescriptor>(
  SCA_DESCRIPTORS.map((desc) => [desc.id, desc]),
);

export function getScaFamilyById(familyId: ScaFamilyId): ScaFamily | undefined {
  return FAMILY_MAP.get(familyId);
}

export function getSubcategoriesByFamily(familyId: ScaFamilyId): ScaSubcategory[] {
  return SCA_SUBCATEGORIES.filter((sub) => sub.familyId === familyId);
}

export function getDescriptorsBySubcategory(subcategoryId: string): ScaDescriptor[] {
  return SCA_DESCRIPTORS.filter((desc) => desc.subcategoryId === subcategoryId);
}

export function getDescriptorsByFamily(familyId: ScaFamilyId): ScaDescriptor[] {
  return SCA_DESCRIPTORS.filter((desc) => desc.familyId === familyId);
}

export function getScaDescriptorById(id: string): ScaDescriptor | undefined {
  return DESCRIPTOR_MAP.get(id);
}

export function searchScaNotes(query: string): ScaDescriptor[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return [];

  return SCA_DESCRIPTORS.filter((desc) => {
    const family = FAMILY_MAP.get(desc.familyId);
    const subcategory = SUBCATEGORY_MAP.get(desc.subcategoryId);
    const haystacks = [
      desc.label,
      desc.labelId,
      subcategory?.label ?? '',
      subcategory?.labelId ?? '',
      family?.label ?? '',
      family?.labelId ?? '',
    ];
    return haystacks.some((text) => text.toLowerCase().includes(normalized));
  });
}

function getMethodSymptomId(
  recipe: RecipeConfig,
  kind: ScaTastingDiagnosis['kind'],
): string {
  if (recipe.category === 'espresso') {
    switch (kind) {
      case 'channeling':
        return 'espresso-channeling';
      case 'stale':
        return 'espresso-stale';
      case 'under-extracted':
        return 'espresso-sour-fast';
      case 'over-extracted':
        return 'espresso-bitter-slow';
    }
  }

  const prefix = recipe.id === 'japanese-iced-v60' ? 'iced-v60' : 'hot-v60';
  switch (kind) {
    case 'channeling':
      return `${prefix}-channeling`;
    case 'stale':
      return `${prefix}-stale`;
    case 'under-extracted':
      return `${prefix}-too-sour`;
    case 'over-extracted':
      return `${prefix}-too-bitter`;
  }
}

export function analyzeTastedScaNotes(
  noteIds: string[],
  recipe: RecipeConfig,
  bean: BeanProfile | undefined,
  lang: Language = 'en',
  now: Date = new Date(),
): ScaTastingDiagnosis | null {
  let hasUnder = false;
  let hasOver = false;
  let hasStale = false;

  for (const id of noteIds) {
    const desc = DESCRIPTOR_MAP.get(id);
    if (!desc?.troubleshootTag) continue;
    if (desc.troubleshootTag === 'under') hasUnder = true;
    else if (desc.troubleshootTag === 'over') hasOver = true;
    else if (desc.troubleshootTag === 'stale') hasStale = true;
  }

  if (hasUnder && hasOver) {
    return {
      kind: 'channeling',
      symptomId: getMethodSymptomId(recipe, 'channeling'),
      summary: translate(lang, 'sca.diagChanneling'),
      citation: 'Cameron et al., Matter 2020',
    };
  }

  if (hasStale) {
    const baseSummary = translate(lang, 'sca.diagStale');
    let summary = baseSummary;
    if (bean?.roast_date) {
      const days = daysOffRoast(bean.roast_date, now);
      if (Number.isFinite(days) && days >= 0) {
        const dayPrefix = lang === 'id' ? `Hari ${days}` : `Day ${days}`;
        summary = `${dayPrefix}: ${baseSummary}`;
      }
    }
    return {
      kind: 'stale',
      symptomId: getMethodSymptomId(recipe, 'stale'),
      summary,
      citation: 'Smrke et al., ZHAW 2018; Wang & Lim, 2014',
    };
  }

  if (hasUnder) {
    return {
      kind: 'under-extracted',
      symptomId: getMethodSymptomId(recipe, 'under-extracted'),
      summary: translate(lang, 'sca.diagUnderExtracted'),
      citation: 'Cotter et al., 2023; Batali et al., 2020',
    };
  }

  if (hasOver) {
    return {
      kind: 'over-extracted',
      symptomId: getMethodSymptomId(recipe, 'over-extracted'),
      summary: translate(lang, 'sca.diagOverExtracted'),
      citation: 'Cotter et al., 2023; Batali et al., 2020',
    };
  }

  return null;
}
