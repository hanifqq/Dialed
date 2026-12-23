import { useNavigate } from 'react-router-dom';
import { ChevronRightIcon, GearIcon, MixGlassIcon } from '../../components/icons/CoffeeIcons';
import { AppShell } from '../../components/layout/AppShell';
import { GlassCard } from '../../components/ui/GlassCard';
import { calculateDrinkBuild } from '../../engine/drinkCalculator';
import type { DrinkId, DrinkMode } from '../../engine/types';
import { useDialedStore } from '../../store/useDialedStore';
import { GRINDER_SHORT_NAMES } from '../settings/SettingsSheet';

export interface MixHomePageProps {
  onOpenSettings: () => void;
}

const DRINK_ORDER: readonly DrinkId[] = [
  'americano',
  'cafe-latte',
  'cappuccino',
  'flat-white',
  'cortado',
  'iced-shaken-espresso',
];

function formatModePill(modes: DrinkMode[]): string {
  if (modes.includes('hot') && modes.includes('iced')) return 'Hot / Iced';
  return modes[0] === 'iced' ? 'Iced' : 'Hot';
}

export function MixHomePage({ onOpenSettings }: MixHomePageProps) {
  const navigate = useNavigate();
  const drinks = useDialedStore((s) => s.drinks);
  const preferences = useDialedStore((s) => s.preferences);
  const grinderShort = GRINDER_SHORT_NAMES[preferences.grinder_id];

  return (
    <AppShell
      showNav
      title="Dialed"
      headerRight={
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Open settings"
          className="flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--specular-rim)] bg-[var(--accent-soft)] px-3 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--glass-card-fill)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          <GearIcon size={15} />
          <span className="tabular-nums">
            {grinderShort} · °{preferences.temp_unit}
          </span>
        </button>
      }
    >
      <section aria-label="Espresso drinks" className="space-y-3">
        {DRINK_ORDER.map((drinkId, index) => {
          const entry = drinks[drinkId];
          const build = calculateDrinkBuild(entry.recipe);
          const isFullCupLock =
            entry.recipe.lock_mode === 'cup' && build.allowedCupSizes.length > 1;
          const shotLabel = `${entry.recipe.shot_count} ${
            entry.recipe.shot_count === 1 ? 'shot' : 'shots'
          }`;
          const lockSummary =
            entry.recipe.lock_mode === 'cup'
              ? `${entry.recipe.cup_size_oz} oz cup · ${
                  isFullCupLock ? `${build.espressoG}g espresso` : shotLabel
                }`
              : `${shotLabel} · ${build.cupLabel}`;

          return (
            <GlassCard
              key={drinkId}
              interactive
              refract={index === 0}
              onClick={() => navigate(`/mix/${drinkId}`)}
              className="p-3.5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--ink-primary)]">
                    <MixGlassIcon size={21} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold tracking-tight text-[var(--ink-primary)]">
                        {entry.recipe.name}
                      </h2>
                      <span className="rounded-full border border-[var(--specular-rim)] bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-primary)]">
                        {formatModePill(entry.recipe.available_modes)}
                      </span>
                    </div>
                    <p className="tabular-nums mt-0.5 text-xs text-[var(--ink-secondary)]">
                      {lockSummary} · {build.totalVolumeMl}ml total
                    </p>
                  </div>
                </div>
                <ChevronRightIcon size={18} className="mt-1 shrink-0 text-[var(--ink-secondary)]" />
              </div>

              {entry.meta.dial_in_note && (
                <p className="mt-2 truncate rounded-lg bg-[var(--accent-soft)] px-2.5 py-1 text-xs text-[var(--ink-primary)]">
                  {entry.meta.dial_in_note}
                </p>
              )}
            </GlassCard>
          );
        })}
      </section>
    </AppShell>
  );
}
