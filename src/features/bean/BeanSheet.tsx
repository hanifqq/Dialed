import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { GlassSheet } from '../../components/ui/GlassSheet';
import {
  getFreshnessStatus,
  getRoastDateNudges,
  getTodayLocalIso,
  type RoastDateNudge,
} from '../../engine/beanEngine';
import { getScaDescriptorById, getScaFamilyById } from '../../engine/scaFlavorWheel';
import type { BeanProfile, BrewMethodId, RoastLevel } from '../../engine/types';
import type { TranslationKey } from '../../i18n/en';
import { useTranslation } from '../../i18n/useTranslation';
import { useDialedStore } from '../../store/useDialedStore';

export interface BeanSheetProps {
  open: boolean;
  methodId: BrewMethodId;
  onClose: () => void;
  onOpenBagWheel: () => void;
}

const ROAST_LEVELS: readonly RoastLevel[] = ['light', 'medium', 'dark'];
const QUICK_DAY_OFFSETS: readonly number[] = [3, 7, 14];
const METHOD_SUBTITLE_KEYS: Record<BrewMethodId, TranslationKey> = {
  'hot-v60': 'brewHome.hotV60',
  'japanese-iced-v60': 'brewHome.icedV60',
  espresso: 'brewHome.espresso',
};

function offsetLocalIso(daysAgo: number): string {
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo);
  return getTodayLocalIso(target);
}

function isEmptyBean(bean: BeanProfile): boolean {
  return (
    bean.name.trim().length === 0 &&
    bean.roast_date === null &&
    bean.roast_level === null &&
    bean.bag_notes.length === 0
  );
}

export function BeanSheet({ open, methodId, onClose, onOpenBagWheel }: BeanSheetProps) {
  const { lang, t } = useTranslation();
  const nameInputId = useId();
  const dateInputId = useId();

  const methodEntry = useDialedStore((s) => s.methods[methodId]);
  const grinderId = useDialedStore((s) => s.preferences.grinder_id);
  const updateMethodBean = useDialedStore((s) => s.updateMethodBean);
  const syncBeanToAllMethods = useDialedStore((s) => s.syncBeanToAllMethods);
  const applyRoastNudge = useDialedStore((s) => s.applyRoastNudge);

  const storedBean = methodEntry.meta.bean;
  const storedName = storedBean?.name ?? '';
  const [name, setName] = useState(storedName);
  const [syncConfirmed, setSyncConfirmed] = useState(false);

  const wasOpenRef = useRef(false);
  const prevMethodRef = useRef(methodId);
  const lastCommittedNameRef = useRef(storedName);

  useEffect(() => {
    const opening = open && !wasOpenRef.current;
    const methodChanged = open && prevMethodRef.current !== methodId;
    if (opening || methodChanged) {
      setName(storedName);
      lastCommittedNameRef.current = storedName;
      setSyncConfirmed(false);
    } else if (open && storedName !== lastCommittedNameRef.current) {
      setName(storedName);
      lastCommittedNameRef.current = storedName;
    }
    wasOpenRef.current = open;
    prevMethodRef.current = methodId;
  }, [open, methodId, storedName]);

  const todayIso = useMemo(() => getTodayLocalIso(), [open]);
  const roastLevel = storedBean?.roast_level ?? null;
  const roastDate = storedBean?.roast_date ?? null;
  const bagNotes = storedBean?.bag_notes ?? [];

  const commitBeanPatch = (patch: Partial<BeanProfile>) => {
    const nextName = patch.name !== undefined ? patch.name : name;
    lastCommittedNameRef.current = nextName;
    const next: BeanProfile = {
      name: nextName,
      roast_date: patch.roast_date !== undefined ? patch.roast_date : roastDate,
      roast_level: patch.roast_level !== undefined ? patch.roast_level : roastLevel,
      bag_notes: patch.bag_notes !== undefined ? patch.bag_notes : bagNotes,
    };
    setSyncConfirmed(false);
    updateMethodBean(methodId, isEmptyBean(next) ? undefined : next);
  };

  const handleNameChange = (value: string) => {
    setName(value);
    commitBeanPatch({ name: value });
  };

  const handleRoastLevelToggle = (level: RoastLevel) => {
    commitBeanPatch({ roast_level: roastLevel === level ? null : level });
  };

  const handleDateChange = (nextDate: string | null) => {
    const normalized = nextDate && nextDate.trim().length > 0 ? nextDate : null;
    commitBeanPatch({ roast_date: normalized });
  };

  const handleClearBean = () => {
    lastCommittedNameRef.current = '';
    setName('');
    setSyncConfirmed(false);
    updateMethodBean(methodId, undefined);
  };

  const handleSyncAll = () => {
    if (!storedBean) return;
    syncBeanToAllMethods(methodId);
    setSyncConfirmed(true);
  };

  const freshness = useMemo(() => {
    if (!roastDate) return null;
    return getFreshnessStatus(roastDate, methodEntry.recipe.category, roastLevel, lang);
  }, [roastDate, methodEntry.recipe.category, roastLevel, lang]);

  const nudges = useMemo(() => {
    if (!roastDate) return [];
    const activeBean: BeanProfile = {
      name,
      roast_date: roastDate,
      roast_level: roastLevel,
      bag_notes: bagNotes,
    };
    return getRoastDateNudges(methodEntry.recipe, activeBean, grinderId, lang);
  }, [roastDate, name, roastLevel, bagNotes, methodEntry.recipe, grinderId, lang]);

  const roastLabels: Record<RoastLevel, string> = {
    light: t('bean.roastLight'),
    medium: t('bean.roastMedium'),
    dark: t('bean.roastDark'),
  };

  const effectiveBloomS =
    methodEntry.recipe.category === 'filter'
      ? (methodEntry.recipe.bloom_duration_s ??
          methodEntry.recipe.custom_pour_schedule?.[0]?.end_s ??
          45)
      : null;

  const getNudgeInactiveLabel = (nudge: RoastDateNudge): string => {
    if (nudge.kind === 'bloom_duration') {
      if (effectiveBloomS !== null && effectiveBloomS !== nudge.value && nudge.disabledReason) {
        return nudge.disabledReason;
      }
      return t('bean.nudgeApplied');
    }
    return t('bean.nudgeAtLimit');
  };

  const quickChips = [
    { key: 'today', label: t('bean.today'), iso: todayIso },
    ...QUICK_DAY_OFFSETS.map((days) => ({
      key: `${days}d`,
      label: t('bean.daysAgo', { days }),
      iso: offsetLocalIso(days),
    })),
  ];

  return (
    <GlassSheet
      open={open}
      title={t('bean.title')}
      subtitle={t(METHOD_SUBTITLE_KEYS[methodId])}
      onClose={onClose}
    >
      <div className="space-y-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor={nameInputId} className="text-sm font-semibold text-[var(--ink-primary)]">
              {t('bean.nameLabel')}
            </label>
            <span className="text-xs text-[var(--ink-secondary)]">{t('common.optional')}</span>
          </div>
          <input
            id={nameInputId}
            type="text"
            value={name}
            maxLength={60}
            onChange={(e) => handleNameChange(e.target.value)}
            placeholder={t('bean.namePlaceholder')}
            className="min-h-[44px] w-full rounded-xl border border-[var(--specular-rim)] bg-[var(--glass-card-fill)] px-3.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-[var(--ink-primary)]">
              {t('bean.roastLevel')}
            </span>
            <span className="text-xs text-[var(--ink-secondary)]">{t('common.optional')}</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {ROAST_LEVELS.map((level) => {
              const active = roastLevel === level;
              return (
                <button
                  key={level}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleRoastLevelToggle(level)}
                  className={`min-h-[44px] min-w-[44px] rounded-xl border px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-white [[data-theme="dark"]_&]:text-[#0F0D0B] [[data-theme="brew"]_&]:text-[#080706]'
                      : 'border-[var(--specular-rim)] bg-[var(--glass-card-fill)] text-[var(--ink-primary)] hover:bg-[var(--accent-soft)]'
                  }`}
                >
                  {roastLabels[level]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <label htmlFor={dateInputId} className="block text-sm font-semibold text-[var(--ink-primary)]">
            {t('bean.roastDate')}
          </label>
          <input
            id={dateInputId}
            type="date"
            max={todayIso}
            value={roastDate ?? ''}
            onChange={(e) => handleDateChange(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-[var(--specular-rim)] bg-[var(--glass-card-fill)] px-3.5 text-sm tabular-nums text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          />

          <div className="flex flex-wrap gap-2">
            {quickChips.map((chip) => {
              const active = roastDate === chip.iso;
              return (
                <button
                  key={chip.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleDateChange(chip.iso)}
                  className={`min-h-[44px] min-w-[44px] rounded-xl border px-3 text-xs font-semibold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--ink-primary)]'
                      : 'border-[var(--specular-rim)] bg-[var(--glass-card-fill)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => handleDateChange(null)}
              disabled={!roastDate}
              className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--specular-rim)] px-3 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--ink-primary)] disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              {t('common.clear')}
            </button>
          </div>
        </div>

        {freshness && (
          <section
            aria-label={t('bean.roastDate')}
            className="rounded-2xl border border-[var(--specular-rim)] bg-[var(--glass-card-fill)] p-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[var(--ink-primary)]">
                {freshness.stage === 'future'
                  ? freshness.label
                  : `${t('brewHome.dayBadge', { days: freshness.days })} · ${freshness.label}`}
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
              {freshness.summary}
            </p>
            <p className="mt-1.5 text-[11px] font-medium text-[var(--ink-secondary)]">
              {freshness.citation}
            </p>

            {nudges.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {nudges.map((nudge) => (
                  <button
                    key={nudge.id}
                    type="button"
                    disabled={nudge.disabled}
                    onClick={() => applyRoastNudge(methodId, nudge)}
                    className={`min-h-[44px] min-w-[44px] rounded-xl border px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                      nudge.disabled
                        ? 'border-[var(--specular-rim)] text-[var(--ink-secondary)] opacity-55'
                        : 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--ink-primary)] hover:bg-[var(--accent)] hover:text-white [[data-theme="dark"]_&]:hover:text-[#0F0D0B] [[data-theme="brew"]_&]:hover:text-[#080706]'
                    }`}
                  >
                    <span>{nudge.label}</span>
                    {nudge.disabled && (
                      <span className="ml-1.5 font-normal text-[var(--ink-secondary)]">
                        ({getNudgeInactiveLabel(nudge)})
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        <section className="space-y-2 rounded-2xl border border-[var(--specular-rim)] bg-[var(--glass-card-fill)] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-[var(--ink-primary)]">
              {t('bean.bagNotes')}
            </span>
            <button
              type="button"
              onClick={onOpenBagWheel}
              className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--accent)] bg-[var(--accent-soft)] px-3 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--accent)] hover:text-white [[data-theme='dark']_&]:hover:text-[#0F0D0B] [[data-theme='brew']_&]:hover:text-[#080706] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              {t('bean.editNotes')}
            </button>
          </div>

          {bagNotes.length === 0 ? (
            <p className="text-xs text-[var(--ink-secondary)]">{t('bean.noBagNotes')}</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {bagNotes.map((id) => {
                const desc = getScaDescriptorById(id);
                if (!desc) return null;
                const family = getScaFamilyById(desc.familyId);
                return (
                  <span
                    key={id}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--specular-rim)] bg-[var(--glass-sheet-fill)] px-2.5 py-1 text-xs font-medium text-[var(--ink-primary)]"
                  >
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: family?.color ?? 'var(--accent)' }}
                    />
                    <span>{lang === 'id' ? desc.labelId : desc.label}</span>
                  </span>
                );
              })}
            </div>
          )}
        </section>

        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={handleSyncAll}
            disabled={!storedBean}
            className="min-h-[44px] min-w-[44px] w-full rounded-xl border border-[var(--specular-rim)] bg-[var(--accent-soft)] px-4 text-sm font-semibold text-[var(--ink-primary)] transition-colors enabled:hover:bg-[var(--accent)] enabled:hover:text-white [[data-theme='dark']_&]:enabled:hover:text-[#0F0D0B] [[data-theme='brew']_&]:enabled:hover:text-[#080706] disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            {t('bean.syncAllMethods')}
          </button>

          {syncConfirmed && (
            <p
              role="status"
              className="text-center text-xs font-medium text-[var(--ink-secondary)]"
            >
              {t('bean.syncedToast')}
            </p>
          )}

          <button
            type="button"
            onClick={handleClearBean}
            disabled={!storedBean}
            className="min-h-[44px] min-w-[44px] w-full rounded-xl border border-[var(--specular-rim)] px-4 text-sm font-semibold text-[var(--ink-secondary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--ink-primary)] disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            {t('bean.clearBean')}
          </button>
        </div>
      </div>
    </GlassSheet>
  );
}
