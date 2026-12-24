import { useDialedStore } from '../store/useDialedStore';
import type { TranslationKey } from './en';
import { resolveInitialLanguage, translate } from './language';

export { resolveInitialLanguage, translate };

export function useTranslation() {
  const storedLang = useDialedStore((s) => s.preferences.language);
  const lang = resolveInitialLanguage(storedLang);
  const t = (key: TranslationKey, vars?: Record<string, string | number>) =>
    translate(lang, key, vars);
  return { lang, t };
}
