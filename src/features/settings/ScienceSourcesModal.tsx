import { GlassSheet } from '../../components/ui/GlassSheet';
import { SCIENCE_SOURCES } from '../../engine/defaults';
import type { TranslationKey } from '../../i18n/en';
import { useTranslation } from '../../i18n/useTranslation';

export interface ScienceSourcesModalProps {
  open: boolean;
  onClose: () => void;
}

const SOURCE_TRANSLATION_KEYS: Record<
  string,
  { finding: TranslationKey; application: TranslationKey }
> = {
  'uc-davis-control-chart': {
    finding: 'science.uc-davis-control-chart.finding',
    application: 'science.uc-davis-control-chart.application',
  },
  'water-temp-kinetics': {
    finding: 'science.water-temp-kinetics.finding',
    application: 'science.water-temp-kinetics.application',
  },
  'turbo-espresso': {
    finding: 'science.turbo-espresso.finding',
    application: 'science.turbo-espresso.application',
  },
  'double-porosity-percolation': {
    finding: 'science.double-porosity-percolation.finding',
    application: 'science.double-porosity-percolation.application',
  },
  'co2-bloom-degassing': {
    finding: 'science.co2-bloom-degassing.finding',
    application: 'science.co2-bloom-degassing.application',
  },
  'flash-chill-volatiles': {
    finding: 'science.flash-chill-volatiles.finding',
    application: 'science.flash-chill-volatiles.application',
  },
};

export function ScienceSourcesModal({ open, onClose }: ScienceSourcesModalProps) {
  const { t } = useTranslation();

  return (
    <GlassSheet
      open={open}
      title={t('settings.scienceSources')}
      subtitle={t('science.subtitle')}
      onClose={onClose}
    >
      <ul className="space-y-3">
        {SCIENCE_SOURCES.map((source) => {
          const keys = SOURCE_TRANSLATION_KEYS[source.id];
          const finding = keys ? t(keys.finding) : source.finding;
          const application = keys ? t(keys.application) : source.application;

          return (
            <li
              key={source.id}
              className="rounded-2xl border border-[var(--specular-rim)] bg-[var(--accent-soft)] p-3.5"
            >
              <h3 className="text-sm font-semibold leading-snug text-[var(--ink-primary)]">
                {source.title}
              </h3>
              <p className="mt-1 text-xs font-medium text-[var(--ink-secondary)]">
                {source.authors} ({source.year}) · {source.journal}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[var(--ink-primary)]">{finding}</p>
              <p className="mt-1.5 text-xs text-[var(--ink-secondary)]">
                {t('science.inDialed', { application })}
              </p>
            </li>
          );
        })}
      </ul>
    </GlassSheet>
  );
}
