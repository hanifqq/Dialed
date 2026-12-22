import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  BackIcon,
  CheckIcon,
  CloseIcon,
  ResetIcon,
  WarningIcon,
} from '../../components/icons/CoffeeIcons';
import { DrinkGlassVisualizer } from '../../components/icons/DrinkGlassVisualizer';
import { AppShell } from '../../components/layout/AppShell';
import { GlassCard } from '../../components/ui/GlassCard';
import { SegmentedPill } from '../../components/ui/SegmentedPill';
import { getDefaultDrinkRecipe } from '../../engine/defaults';
import { calculateDrinkBuild } from '../../engine/drinkCalculator';
import type { CupSizeOz, DrinkId, DrinkLockMode, DrinkMode, ShotCount } from '../../engine/types';
import { useDialedStore } from '../../store/useDialedStore';

export interface DrinkDetailPageProps {
  onOpenTroubleshoot: (drinkId: DrinkId) => void;
}

const VALID_DRINKS: readonly DrinkId[] = [
  'americano',
  'cafe-latte',
  'cappuccino',
  'flat-white',
  'cortado',
  'iced-shaken-espresso',
];

const AMERICANO_RATIO_OPTIONS = [4.0, 4.5, 5.0] as const;

function isValidDrinkId(value: string | undefined): value is DrinkId {
  return VALID_DRINKS.includes(value as DrinkId);
}

export function DrinkDetailPage({ onOpenTroubleshoot }: DrinkDetailPageProps) {
  const { drinkId } = useParams<{ drinkId: string }>();
  const navigate = useNavigate();

  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [confirmReset, setConfirmReset] = useState(false);

  const validDrinkId = isValidDrinkId(drinkId) ? drinkId : null;
  const drinkState = useDialedStore((s) => (validDrinkId ? s.drinks[validDrinkId] : null));
  const updateDrinkRecipe = useDialedStore((s) => s.updateDrinkRecipe);
  const resetDrink = useDialedStore((s) => s.resetDrink);
  const clearDrinkNote = useDialedStore((s) => s.clearDrinkNote);

  const activeMode = drinkState?.recipe.mode;

  useEffect(() => {
    setCheckedIds([]);
    setConfirmReset(false);
  }, [drinkId, activeMode]);

  if (!validDrinkId || !drinkState) {
    return (
      <AppShell
        title="Drink Not Found"
        headerLeft={
          <button
            type="button"
            onClick={() => navigate('/mix')}
            aria-label="Back to Mix"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[var(--ink-primary)] hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            <BackIcon size={20} />
          </button>
        }
      >
        <GlassCard className="p-4">
          <p className="text-sm text-[var(--ink-secondary)]">
            That drink recipe does not exist in Dialed.
          </p>
          <button
            type="button"
            onClick={() => navigate('/mix')}
            className="mt-3 min-h-[44px] rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-white [[data-theme='dark']_&]:text-[#0F0D0B] [[data-theme='brew']_&]:text-[#080706]"
          >
            Back to Mix
          </button>
        </GlassCard>
      </AppShell>
    );
  }

  const { recipe, meta } = drinkState;
  const build = calculateDrinkBuild(recipe);
  const defaultRecipe = getDefaultDrinkRecipe(validDrinkId);
  const isCustomized =
    JSON.stringify(recipe) !== JSON.stringify(defaultRecipe) ||
    meta.dial_in_note.trim().length > 0;

  const effectiveMode: DrinkMode = recipe.available_modes.includes(recipe.mode)
    ? recipe.mode
    : recipe.available_modes[0];

  const handleResetClick = () => {
    if (!isCustomized) {
      resetDrink(validDrinkId);
      setCheckedIds([]);
      return;
    }
    setConfirmReset(true);
  };

  const handleConfirmReset = () => {
    resetDrink(validDrinkId);
    setCheckedIds([]);
    setConfirmReset(false);
  };

  const toggleStep = (layerId: string) => {
    setCheckedIds((prev) =>
      prev.includes(layerId) ? prev.filter((id) => id !== layerId) : [...prev, layerId],
    );
  };

  return (
    <AppShell
      title={recipe.name}
      headerLeft={
        <button
          type="button"
          onClick={() => navigate('/mix')}
          aria-label="Back to Mix"
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[var(--ink-primary)] transition-colors hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          <BackIcon size={20} />
        </button>
      }
      headerRight={
        confirmReset ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleConfirmReset}
              className="min-h-[44px] rounded-full bg-[var(--accent)] px-3 text-xs font-semibold text-white [[data-theme='dark']_&]:text-[#0F0D0B] [[data-theme='brew']_&]:text-[#080706] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              Confirm
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="min-h-[44px] rounded-full border border-[var(--specular-rim)] px-3 text-xs font-medium text-[var(--ink-secondary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleResetClick}
            className="flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--specular-rim)] px-3 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            <ResetIcon size={14} />
            <span>Reset</span>
          </button>
        )
      }
    >
      <div className="flex min-h-[calc(100dvh-5.5rem)] flex-col gap-3">
        {meta.dial_in_note.trim().length > 0 && (
          <div className="flex min-h-[44px] items-center justify-between gap-2 rounded-2xl border border-[var(--specular-rim)] bg-[var(--accent-soft)] pl-3 pr-1">
            <p className="min-w-0 truncate text-xs font-medium text-[var(--ink-primary)]">
              {meta.dial_in_note}
            </p>
            <button
              type="button"
              onClick={() => clearDrinkNote(validDrinkId)}
              aria-label="Clear dial-in note"
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <CloseIcon size={14} />
            </button>
          </div>
        )}

        <GlassCard className="p-3.5">
          <div className="flex items-center gap-4">
            <DrinkGlassVisualizer
              layers={build.layers}
              cupFillPct={build.cupFillPct}
              mode={effectiveMode}
              checkedIds={checkedIds}
              className="shrink-0"
            />
            <div className="min-w-0 flex-1 space-y-2.5">
              <div>
                <div className="text-xs text-[var(--ink-secondary)]">Total Drink</div>
                <div className="tabular-nums text-2xl font-semibold leading-tight text-[var(--ink-primary)]">
                  {build.totalVolumeMl}ml
                </div>
                <div className="tabular-nums mt-0.5 text-xs text-[var(--ink-secondary)]">
                  {build.cupFillPct}% of {Math.round(build.cupCapacityMl)}ml glass · 1:
                  {build.effectiveRatio}
                </div>
              </div>

              <div>
                <div className="text-xs text-[var(--ink-secondary)]">Espresso Base</div>
                <div className="tabular-nums text-base font-semibold text-[var(--ink-primary)]">
                  {build.espressoG}g
                </div>
              </div>

              {build.isOverflow ? (
                <div
                  role="status"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent)] bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--ink-primary)]"
                >
                  <WarningIcon size={13} className="shrink-0 text-[var(--accent)]" />
                  <span>{build.cupLabel}</span>
                </div>
              ) : (
                <span className="inline-block rounded-full border border-[var(--specular-rim)] bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-medium text-[var(--ink-primary)]">
                  {build.cupLabel}
                </span>
              )}
            </div>
          </div>
        </GlassCard>

        <section aria-label="Drink options" className="space-y-2.5">
          {recipe.available_modes.length > 1 ? (
            <SegmentedPill
              layoutId="drink-mode"
              ariaLabel="Drink mode"
              value={effectiveMode}
              onChange={(mode: DrinkMode) => {
                updateDrinkRecipe(validDrinkId, { ...recipe, mode });
              }}
              options={[
                { value: 'hot', label: 'Hot' },
                { value: 'iced', label: 'Iced' },
              ]}
              className="w-full"
            />
          ) : (
            <div className="text-xs font-medium text-[var(--ink-secondary)]">
              {effectiveMode === 'iced' ? 'Iced build only' : 'Hot build only'}
            </div>
          )}

          <div className="space-y-2">
            <SegmentedPill
              layoutId="drink-lock-mode"
              ariaLabel="Lock mode"
              value={recipe.lock_mode}
              onChange={(lock_mode: DrinkLockMode) =>
                updateDrinkRecipe(validDrinkId, { ...recipe, lock_mode })
              }
              options={[
                { value: 'shots', label: 'Shots' },
                { value: 'cup', label: 'Cup' },
              ]}
              className="w-full"
            />

            {recipe.lock_mode === 'shots' ? (
              <div className="flex flex-wrap gap-2" role="group" aria-label="Shot count">
                {build.allowedShotCounts.map((count: ShotCount) => {
                  const active = recipe.shot_count === count;
                  return (
                    <button
                      key={count}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        updateDrinkRecipe(validDrinkId, { ...recipe, shot_count: count })
                      }
                      className={`min-h-[44px] min-w-[44px] flex-1 rounded-xl border px-3 text-xs font-semibold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--ink-primary)]'
                          : 'border-[var(--specular-rim)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      {count} {count === 1 ? 'shot' : 'shots'}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-wrap gap-2" role="group" aria-label="Cup size">
                {build.allowedCupSizes.map((size: CupSizeOz) => {
                  const active = recipe.cup_size_oz === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        updateDrinkRecipe(validDrinkId, { ...recipe, cup_size_oz: size })
                      }
                      className={`min-h-[44px] min-w-[44px] flex-1 rounded-xl border px-3 text-xs font-semibold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--ink-primary)]'
                          : 'border-[var(--specular-rim)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      {size} oz
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {validDrinkId === 'americano' && (
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-[var(--ink-secondary)]">
                Water Ratio (1:4.0–1:5.0)
              </span>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Americano water ratio">
                {AMERICANO_RATIO_OPTIONS.map((ratioVal) => {
                  const active = Math.abs(build.effectiveRatio - ratioVal) < 0.01;
                  return (
                    <button
                      key={ratioVal}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        updateDrinkRecipe(validDrinkId, { ...recipe, ratio_override: ratioVal })
                      }
                      className={`min-h-[44px] min-w-[44px] flex-1 rounded-xl border px-3 text-xs font-semibold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--ink-primary)]'
                          : 'border-[var(--specular-rim)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      1:{ratioVal.toFixed(1)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        <GlassCard className="p-3.5">
          <div className="mb-2 flex items-center justify-between gap-2 border-b border-[var(--specular-rim)] pb-2">
            <h2 className="text-sm font-semibold text-[var(--ink-primary)]">Build Steps</h2>
            <button
              type="button"
              onClick={() => setCheckedIds([])}
              className="min-h-[44px] rounded-xl px-2.5 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              Reset Steps
            </button>
          </div>

          <ul className="space-y-2">
            {build.layers.map((layer, index) => {
              const checked = checkedIds.includes(layer.id);
              return (
                <li key={layer.id}>
                  <button
                    type="button"
                    aria-pressed={checked}
                    onClick={() => toggleStep(layer.id)}
                    className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                      checked
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] opacity-75'
                        : 'border-[var(--specular-rim)] hover:bg-[var(--accent-soft)]'
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums ${
                        checked
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-white [[data-theme="dark"]_&]:text-[#0F0D0B]'
                          : 'border-[var(--specular-rim)] text-[var(--ink-secondary)]'
                      }`}
                    >
                      {checked ? (
                        <>
                          <CheckIcon size={14} />
                          <span className="sr-only">Step {index + 1} done</span>
                        </>
                      ) : (
                        index + 1
                      )}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-sm font-semibold text-[var(--ink-primary)] ${
                          checked ? 'line-through' : ''
                        }`}
                      >
                        {layer.label}
                      </div>
                      <p className="text-xs text-[var(--ink-secondary)]">{layer.note}</p>
                    </div>

                    <div className="tabular-nums shrink-0 text-right">
                      <div className="text-xs font-semibold text-[var(--ink-primary)]">
                        +{layer.amountG}g/ml
                      </div>
                      <div className="text-[11px] text-[var(--ink-secondary)]">
                        {layer.cumulativeG}g total
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </GlassCard>

        <div className="sticky bottom-0 z-20 mt-auto bg-gradient-to-t from-[var(--canvas-base)] via-[var(--canvas-base)]/95 to-transparent pt-3 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={() => onOpenTroubleshoot(validDrinkId)}
            className="min-h-[44px] w-full rounded-2xl border border-[var(--specular-rim)] bg-[var(--glass-sheet-fill)] px-4 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            Troubleshoot
          </button>
        </div>
      </div>
    </AppShell>
  );
}
