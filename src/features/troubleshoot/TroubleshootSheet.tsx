import { useEffect, useState } from 'react';
import { GlassSheet } from '../../components/ui/GlassSheet';
import { analyzeTastedScaNotes } from '../../engine/scaFlavorWheel';
import {
  getDrinkTroubleshootSymptoms,
  getMethodTroubleshootSymptoms,
  type TroubleshootFix,
  type TroubleshootSymptom,
} from '../../engine/troubleshootEngine';
import type { BrewMethodId, DrinkId } from '../../engine/types';
import { useTranslation } from '../../i18n/useTranslation';
import { useDialedStore } from '../../store/useDialedStore';

export type TroubleshootTarget =
  | { type: 'method'; id: BrewMethodId; highlightedSymptomId?: string }
  | { type: 'drink'; id: DrinkId }
  | null;

export interface TroubleshootSheetProps {
  target: TroubleshootTarget;
  onClose: () => void;
}

export function TroubleshootSheet({ target, onClose }: TroubleshootSheetProps) {
  const { lang, t } = useTranslation();
  const methods = useDialedStore((s) => s.methods);
  const drinks = useDialedStore((s) => s.drinks);
  const preferences = useDialedStore((s) => s.preferences);
  const applyMethodTroubleshoot = useDialedStore((s) => s.applyMethodTroubleshoot);
  const applyDrinkTroubleshoot = useDialedStore((s) => s.applyDrinkTroubleshoot);

  const [expandedWhyIds, setExpandedWhyIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setExpandedWhyIds({});
  }, [target?.type, target?.id]);

  let subtitle = '';
  let symptoms: TroubleshootSymptom[] = [];
  let effectiveHighlightId: string | undefined;

  if (target?.type === 'method') {
    const entry = methods[target.id];
    subtitle = t('troubleshoot.methodSubtitle', { name: entry.recipe.name });
    symptoms = getMethodTroubleshootSymptoms(
      entry.recipe,
      preferences.grinder_id,
      entry.meta.last_recorded_time_s,
      lang,
    );
    effectiveHighlightId =
      target.highlightedSymptomId ??
      analyzeTastedScaNotes(entry.meta.last_tasted_notes ?? [], entry.recipe, entry.meta.bean, lang)
        ?.symptomId;

    if (effectiveHighlightId && symptoms.some((s) => s.id === effectiveHighlightId)) {
      symptoms = [
        ...symptoms.filter((s) => s.id === effectiveHighlightId),
        ...symptoms.filter((s) => s.id !== effectiveHighlightId),
      ];
    }
  } else if (target?.type === 'drink') {
    const entry = drinks[target.id];
    subtitle = t('troubleshoot.drinkSubtitle', { name: entry.recipe.name });
    symptoms = getDrinkTroubleshootSymptoms(entry.recipe, lang);
  }

  const toggleWhy = (symptomId: string) => {
    setExpandedWhyIds((prev) => ({
      ...prev,
      [symptomId]: !prev[symptomId],
    }));
  };

  const handleApplyFix = (fix: TroubleshootFix, symptomTitle: string) => {
    if (!target || fix.disabled) return;
    if (target.type === 'method') {
      applyMethodTroubleshoot(target.id, fix, symptomTitle);
    } else {
      applyDrinkTroubleshoot(target.id, fix, symptomTitle);
    }
    onClose();
  };

  return (
    <GlassSheet open={target !== null} title={t('troubleshoot.title')} subtitle={subtitle} onClose={onClose}>
      <div className="space-y-3">
        {symptoms.map((symptom) => {
          const isExpanded = Boolean(expandedWhyIds[symptom.id]);
          const isHighlighted = symptom.id === effectiveHighlightId;
          const isEmphasized = isHighlighted || symptom.detected;

          return (
            <article
              key={symptom.id}
              className={`rounded-2xl border p-3.5 ${
                isEmphasized
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'border-[var(--specular-rim)]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  {(isHighlighted || symptom.detected) && (
                    <div className="mb-1 flex flex-wrap gap-1.5">
                      {isHighlighted && (
                        <span className="inline-block rounded-full bg-[var(--accent)] px-2.5 py-0.5 text-[11px] font-semibold text-white [[data-theme='dark']_&]:text-[#0F0D0B] [[data-theme='brew']_&]:text-[#080706]">
                          {t('troubleshoot.fromTastingNotes')}
                        </span>
                      )}
                      {symptom.detected && (
                        <span className="inline-block rounded-full bg-[var(--accent)] px-2.5 py-0.5 text-[11px] font-semibold text-white [[data-theme='dark']_&]:text-[#0F0D0B] [[data-theme='brew']_&]:text-[#080706]">
                          {t('troubleshoot.detectedCue', { diagnosis: symptom.diagnosis })}
                        </span>
                      )}
                    </div>
                  )}
                  <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                    {symptom.title}
                  </h3>
                  {!symptom.detected && (
                    <p className="text-xs text-[var(--ink-secondary)]">{symptom.diagnosis}</p>
                  )}
                </div>

                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() => toggleWhy(symptom.id)}
                  className="min-h-[44px] min-w-[44px] shrink-0 rounded-xl border border-[var(--specular-rim)] px-3 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                >
                  {t('common.why')}
                </button>
              </div>

              {isExpanded && (
                <div
                  data-motion-tier="2"
                  className="motion-tier-2 mt-2.5 rounded-xl border border-[var(--specular-rim)] bg-[var(--glass-sheet-fill)] p-2.5 text-xs leading-relaxed text-[var(--ink-primary)]"
                >
                  <p>{symptom.scienceNote}</p>
                  <p className="mt-1 font-medium text-[var(--ink-secondary)]">
                    {t('troubleshoot.sourcePrefix', { citation: symptom.citation })}
                  </p>
                </div>
              )}

              {symptom.adviceOnly && (
                <p className="mt-2.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {symptom.adviceOnly}
                </p>
              )}

              {symptom.fixes.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {symptom.fixes.map((fix) => (
                    <button
                      key={fix.id}
                      type="button"
                      disabled={fix.disabled}
                      onClick={() => handleApplyFix(fix, symptom.title)}
                      className={`min-h-[44px] min-w-[44px] rounded-xl border px-3 text-xs font-semibold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                        fix.disabled
                          ? 'border-[var(--specular-rim)] opacity-45'
                          : 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--ink-primary)] hover:bg-[var(--accent)] hover:text-white [[data-theme="dark"]_&]:hover:text-[#0F0D0B] [[data-theme="brew"]_&]:hover:text-[#080706]'
                      }`}
                    >
                      <span>{fix.label}</span>
                      {fix.disabled && (
                        <span className="ml-1.5 font-normal text-[var(--ink-secondary)]">
                          ({fix.disabledReason ?? t('troubleshoot.atLimit')})
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </GlassSheet>
  );
}
