import type { Language } from '../engine/types';
import { useDialedStore } from '../store/useDialedStore';
import { en, type TranslationKey } from './en';
import { id } from './id';

const DICTIONARIES: Record<Language, Record<TranslationKey, string>> = {
  en,
  id,
};

export function resolveInitialLanguage(stored?: unknown): Language {
  if (stored === 'en' || stored === 'id') return stored;
  if (typeof navigator !== 'undefined' && typeof navigator.language === 'string') {
    return navigator.language.toLowerCase().startsWith('id') ? 'id' : 'en';
  }
  return 'en';
}

export function translate(
  lang: Language,
  key: TranslationKey,
  vars?: Record<string, string | number>,
): string {
  const dict = DICTIONARIES[lang] ?? en;
  let text: string = dict[key] ?? en[key];
  if (!vars) return text;
  for (const [token, value] of Object.entries(vars)) {
    text = text.replaceAll(`{${token}}`, String(value));
  }
  return text;
}

export function useTranslation() {
  const storedLang = useDialedStore((s) => s.preferences.language);
  const lang = resolveInitialLanguage(storedLang);
  const t = (key: TranslationKey, vars?: Record<string, string | number>) =>
    translate(lang, key, vars);
  return { lang, t };
}
