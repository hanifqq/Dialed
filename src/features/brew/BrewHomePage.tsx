import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '../../components/layout/AppShell';
import { GlassCard } from '../../components/ui/GlassCard';
import {
  ChevronRightIcon,
  EspressoIcon,
  GearIcon,
  HotV60Icon,
  IcedV60Icon,
} from '../../components/icons/CoffeeIcons';
import { getFreshnessStatus } from '../../engine/beanEngine';
import { calculateEspressoShot } from '../../engine/espressoCalculator';
import { calculateFilterBrew, formatDuration } from '../../engine/filterCalculator';
import { formatTemp, micronsToSetting } from '../../engine/grinderEngine';
import type { BrewMethodId, GrinderId } from '../../engine/types';
import { useTranslation } from '../../i18n/useTranslation';
import { useDialedStore } from '../../store/useDialedStore';

export interface BrewHomePageProps {
  onOpenSettings: () => void;
}

const GRINDER_SHORT_NAMES: Record<GrinderId, string> = {
  'timemore-c5-esp': 'C5 ESP',
  'comandante-c40': 'C40',
  '1zpresso-k-ultra': 'K-Ultra',
  'niche-zero': 'Niche Zero',
  'generic-microns': 'Microns',
};

function formatTitleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

interface MethodCardData {
  id: BrewMethodId;
  name: string;
  subtitle: string;
  icon: ReactNode;
  featured?: boolean;
  dose: string;
  ratio: string;
  temp: string;
  grind: string;
  dialInNote: string;
  roastBadge: string | null;
}

export function BrewHomePage({ onOpenSettings }: BrewHomePageProps) {
  const navigate = useNavigate();
  const { lang, t } = useTranslation();
  const methods = useDialedStore((s) => s.methods);
  const preferences = useDialedStore((s) => s.preferences);

  const hotV60 = methods['hot-v60'];
  const icedV60 = methods['japanese-iced-v60'];
  const espresso = methods.espresso;

  const hotPlan = calculateFilterBrew(hotV60.recipe, lang);
  const icedPlan = calculateFilterBrew(icedV60.recipe, lang);
  const shotCalc = calculateEspressoShot(espresso.recipe);

  const espressoShotLabel =
    espresso.recipe.dose_g === 9
      ? t('brewHome.shotSingle')
      : espresso.recipe.dose_g === 18
        ? t('brewHome.shotDouble')
        : espresso.recipe.dose_g === 36
          ? t('brewHome.shotQuad')
          : t('brewHome.shotCustom');

  const formatRoastBadge = (entry: typeof hotV60 | typeof icedV60 | typeof espresso): string | null => {
    const roastDate = entry.meta.bean?.roast_date;
    if (!roastDate) return null;
    const freshness = getFreshnessStatus(
      roastDate,
      entry.recipe.category,
      entry.meta.bean?.roast_level ?? null,
      lang,
    );
    if (Number.isNaN(freshness.days)) return null;
    return freshness.stage === 'future'
      ? freshness.label
      : `${t('brewHome.dayBadge', { days: freshness.days })} · ${freshness.label}`;
  };

  const cards: MethodCardData[] = [
    {
      id: 'hot-v60',
      name: hotV60.recipe.name,
      subtitle: t('brewHome.hotSubtitle', {
        water: hotPlan.hotWaterG,
        pours: hotPlan.steps.length,
        min: formatDuration(hotPlan.expectedDrawdownMinS),
        max: formatDuration(hotPlan.expectedDrawdownMaxS),
      }),
      icon: <HotV60Icon size={24} />,
      featured: true,
      dose: `${hotV60.recipe.dose_g}g`,
      ratio: `1:${hotV60.recipe.ratio}`,
      temp: formatTemp(hotV60.recipe.water_temp_c, preferences.temp_unit),
      grind: micronsToSetting(hotV60.recipe.grind_microns, preferences.grinder_id).shortLabel,
      dialInNote: hotV60.meta.dial_in_note,
      roastBadge: formatRoastBadge(hotV60),
    },
    {
      id: 'japanese-iced-v60',
      name: icedV60.recipe.name,
      subtitle: t('brewHome.icedSubtitle', {
        water: icedPlan.hotWaterG,
        ice: icedPlan.serverIceG,
        placement:
          icedV60.recipe.ice_config?.placement === 'ice_first'
            ? t('iceSplit.iceFirst')
            : t('iceSplit.iceLast'),
      }),
      icon: <IcedV60Icon size={22} />,
      dose: `${icedV60.recipe.dose_g}g`,
      ratio: `1:${icedV60.recipe.ratio}`,
      temp: formatTemp(icedV60.recipe.water_temp_c, preferences.temp_unit),
      grind: micronsToSetting(icedV60.recipe.grind_microns, preferences.grinder_id).shortLabel,
      dialInNote: icedV60.meta.dial_in_note,
      roastBadge: formatRoastBadge(icedV60),
    },
    {
      id: 'espresso',
      name: espresso.recipe.name,
      subtitle: t('brewHome.espressoSubtitle', {
        shot: espressoShotLabel,
        style:
          espresso.recipe.style === 'custom'
            ? t('brewHome.shotCustom')
            : formatTitleCase(espresso.recipe.style),
        yield: shotCalc.targetYieldG,
        min: shotCalc.targetWindowMinS,
        max: shotCalc.targetWindowMaxS,
      }),
      icon: <EspressoIcon size={22} />,
      dose: `${espresso.recipe.dose_g}g`,
      ratio: `1:${espresso.recipe.ratio.toFixed(1)}`,
      temp: formatTemp(espresso.recipe.water_temp_c, preferences.temp_unit),
      grind: micronsToSetting(espresso.recipe.grind_microns, preferences.grinder_id).shortLabel,
      dialInNote: espresso.meta.dial_in_note,
      roastBadge: formatRoastBadge(espresso),
    },
  ];

  const grinderShort = GRINDER_SHORT_NAMES[preferences.grinder_id];

  return (
    <AppShell
      showNav
      title={t('brewHome.title')}
      headerRight={
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label={t('brewHome.openSettings')}
          className="flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--specular-rim)] bg-[var(--accent-soft)] px-3 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--glass-card-fill)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          <GearIcon size={15} />
          <span className="tabular-nums">
            {grinderShort} · °{preferences.temp_unit}
          </span>
        </button>
      }
    >
      <section aria-label={t('brewHome.methodsAria')} className="space-y-3">
        {cards.map((card) => (
          <GlassCard
            key={card.id}
            interactive
            refract={Boolean(card.featured)}
            onClick={() => navigate(`/brew/${card.id}`)}
            className={card.featured ? 'p-4' : 'p-3.5'}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className={`flex shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--ink-primary)] ${
                    card.featured ? 'h-11 w-11' : 'h-10 w-10'
                  }`}
                >
                  {card.icon}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h2 className="text-base font-semibold tracking-tight text-[var(--ink-primary)]">
                      {card.name}
                    </h2>
                    {card.roastBadge && (
                      <span className="rounded-full border border-[var(--specular-rim)] bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-medium tabular-nums text-[var(--ink-primary)]">
                        {card.roastBadge}
                      </span>
                    )}
                  </div>
                  <p className="tabular-nums text-xs text-[var(--ink-secondary)]">
                    {card.subtitle}
                  </p>
                </div>
              </div>
              <ChevronRightIcon size={18} className="mt-1 shrink-0 text-[var(--ink-secondary)]" />
            </div>

            <div className="mt-3 grid grid-cols-4 gap-2 border-t border-[var(--specular-rim)] pt-2.5">
              <div>
                <div className="text-[11px] text-[var(--ink-secondary)]">{t('cheatsheet.dose')}</div>
                <div className="tabular-nums text-sm font-semibold">{card.dose}</div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--ink-secondary)]">{t('cheatsheet.ratio')}</div>
                <div className="tabular-nums text-sm font-semibold">{card.ratio}</div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--ink-secondary)]">{t('cheatsheet.temp')}</div>
                <div className="tabular-nums text-sm font-semibold">{card.temp}</div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--ink-secondary)]">{t('cheatsheet.grind')}</div>
                <div className="tabular-nums truncate text-sm font-semibold">{card.grind}</div>
              </div>
            </div>

            {card.dialInNote && (
              <p className="mt-2 truncate rounded-lg bg-[var(--accent-soft)] px-2.5 py-1 text-xs text-[var(--ink-primary)]">
                {card.dialInNote}
              </p>
            )}
          </GlassCard>
        ))}
      </section>
    </AppShell>
  );
}
