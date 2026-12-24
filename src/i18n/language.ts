import type { Language } from '../engine/types';

export function resolveInitialLanguage(stored?: unknown): Language {
  if (stored === 'en' || stored === 'id') return stored;
  if (typeof navigator !== 'undefined' && typeof navigator.language === 'string') {
    return navigator.language.toLowerCase().startsWith('id') ? 'id' : 'en';
  }
  return 'en';
}
