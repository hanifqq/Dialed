import { CheckIcon, ChevronRightIcon, ScienceIcon } from '../../components/icons/CoffeeIcons';
import { GlassSheet } from '../../components/ui/GlassSheet';
import { SegmentedPill } from '../../components/ui/SegmentedPill';
import { GRINDER_PRESETS } from '../../engine/defaults';
import type { GrinderId, Language, UserPreferences } from '../../engine/types';
import type { TranslationKey } from '../../i18n/en';
import { useTranslation } from '../../i18n/useTranslation';
import { useDialedStore } from '../../store/useDialedStore';

export const GRINDER_SHORT_NAMES: Record<GrinderId, string> = {
  'timemore-c5-esp': 'C5 ESP',
  'comandante-c40': 'C40',
  '1zpresso-k-ultra': 'K-Ultra',
  'niche-zero': 'Niche Zero',
  'generic-microns': 'Microns',
};

export function getGrinderShortLabel(
  grinderId: GrinderId,
  t: (key: TranslationKey) => string,
): string {
  if (grinderId === 'generic-microns') {
    return t('settings.grinderShort.generic-microns');
  }
  return GRINDER_SHORT_NAMES[grinderId];
}

const GRINDER_FORMAT_KEYS: Record<GrinderId, TranslationKey> = {
  'timemore-c5-esp': 'settings.grinderFormat.timemore-c5-esp',
  'comandante-c40': 'settings.grinderFormat.comandante-c40',
  '1zpresso-k-ultra': 'settings.grinderFormat.1zpresso-k-ultra',
  'niche-zero': 'settings.grinderFormat.niche-zero',
  'generic-microns': 'settings.grinderFormat.generic-microns',
};

export interface SettingsSheetProps {
  open: boolean;
  onClose: () => void;
  onOpenScience: () => void;
}

export function SettingsSheet({ open, onClose, onOpenScience }: SettingsSheetProps) {
  const { lang, t } = useTranslation();
  const preferences = useDialedStore((s) => s.preferences);
  const updatePreferences = useDialedStore((s) => s.updatePreferences);

  return (
    <GlassSheet open={open} title={t('settings.title')} onClose={onClose}>
      <div className="space-y-5">
        <section aria-labelledby="settings-grinder-heading" className="space-y-2">
          <div>
            <h3
              id="settings-grinder-heading"
              className="text-sm font-semibold text-[var(--ink-primary)]"
            >
              {t('settings.grinderHeading')}
            </h3>
            <p className="text-xs text-[var(--ink-secondary)]">{t('settings.grinderNote')}</p>
          </div>

          <div className="space-y-1.5">
            {GRINDER_PRESETS.map((preset) => {
              const selected = preferences.grinder_id === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => updatePreferences({ grinder_id: preset.id })}
                  className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                    selected
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--ink-primary)]'
                      : 'border-[var(--specular-rim)] text-[var(--ink-primary)] hover:bg-[var(--accent-soft)]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold">
                      {preset.id === 'generic-microns'
                        ? t('settings.grinderName.generic-microns')
                        : preset.name}
                    </div>
                    <div className="text-xs text-[var(--ink-secondary)]">
                      {t(GRINDER_FORMAT_KEYS[preset.id])}
                    </div>
                  </div>
                  {selected && <CheckIcon size={16} className="shrink-0 text-[var(--accent)]" />}
                </button>
              );
            })}
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4">
          <div className="space-y-1.5">
            <span className="block text-sm font-semibold text-[var(--ink-primary)]">
              {t('settings.tempUnit')}
            </span>
            <SegmentedPill
              layoutId="settings-temp-unit"
              ariaLabel={t('settings.tempUnitAria')}
              value={preferences.temp_unit}
              onChange={(temp_unit) => updatePreferences({ temp_unit })}
              options={[
                { value: 'C', label: '°C' },
                { value: 'F', label: '°F' },
              ]}
              className="w-full"
            />
          </div>

          <div className="space-y-1.5">
            <span className="block text-sm font-semibold text-[var(--ink-primary)]">
              {t('settings.language')}
            </span>
            <SegmentedPill
              layoutId="settings-language"
              ariaLabel={t('settings.languageAria')}
              value={lang}
              onChange={(language: Language) => updatePreferences({ language })}
              options={[
                { value: 'en', label: t('settings.langEn') },
                { value: 'id', label: t('settings.langId') },
              ]}
              className="w-full"
            />
          </div>

          <div className="space-y-1.5">
            <span className="block text-sm font-semibold text-[var(--ink-primary)]">
              {t('settings.theme')}
            </span>
            <SegmentedPill
              layoutId="settings-theme"
              ariaLabel={t('settings.themeAria')}
              value={preferences.theme}
              onChange={(theme: UserPreferences['theme']) => updatePreferences({ theme })}
              options={[
                { value: 'system', label: t('settings.themeSystem') },
                { value: 'light', label: t('settings.themeLight') },
                { value: 'dark', label: t('settings.themeDark') },
              ]}
              className="w-full"
            />
          </div>
        </section>

        <section aria-label={t('settings.feedbackAria')} className="space-y-2">
          <button
            type="button"
            role="switch"
            aria-checked={preferences.sound_enabled}
            onClick={() => updatePreferences({ sound_enabled: !preferences.sound_enabled })}
            className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-2xl border border-[var(--specular-rim)] px-3.5 py-2.5 text-left transition-colors hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            <div>
              <div className="text-sm font-semibold text-[var(--ink-primary)]">
                {t('settings.sound')}
              </div>
              <div className="text-xs text-[var(--ink-secondary)]">{t('settings.soundDesc')}</div>
            </div>
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                preferences.sound_enabled
                  ? 'bg-[var(--accent)] text-white [[data-theme="dark"]_&]:text-[#0F0D0B]'
                  : 'border border-[var(--specular-rim)] text-[var(--ink-secondary)]'
              }`}
            >
              {preferences.sound_enabled ? t('settings.on') : t('settings.off')}
            </span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={preferences.haptics_enabled}
            onClick={() => updatePreferences({ haptics_enabled: !preferences.haptics_enabled })}
            className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-2xl border border-[var(--specular-rim)] px-3.5 py-2.5 text-left transition-colors hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            <div>
              <div className="text-sm font-semibold text-[var(--ink-primary)]">
                {t('settings.haptics')}
              </div>
              <div className="text-xs text-[var(--ink-secondary)]">{t('settings.hapticsDesc')}</div>
            </div>
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                preferences.haptics_enabled
                  ? 'bg-[var(--accent)] text-white [[data-theme="dark"]_&]:text-[#0F0D0B]'
                  : 'border border-[var(--specular-rim)] text-[var(--ink-secondary)]'
              }`}
            >
              {preferences.haptics_enabled ? t('settings.on') : t('settings.off')}
            </span>
          </button>
        </section>

        <button
          type="button"
          onClick={onOpenScience}
          className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-2xl border border-[var(--specular-rim)] bg-[var(--accent-soft)] px-3.5 py-2.5 text-left transition-colors hover:bg-[var(--glass-card-fill)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          <span className="flex items-center gap-2.5 text-sm font-semibold text-[var(--ink-primary)]">
            <ScienceIcon size={18} />
            <span>{t('settings.scienceSources')}</span>
          </span>
          <ChevronRightIcon size={18} className="text-[var(--ink-secondary)]" />
        </button>
      </div>
    </GlassSheet>
  );
}
