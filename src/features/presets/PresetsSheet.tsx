import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { GlassSheet } from '../../components/ui/GlassSheet';
import { getBuiltInPresets } from '../../engine/presetsEngine';
import type { BrewMethodId } from '../../engine/types';
import type { TranslationKey } from '../../i18n/en';
import { useTranslation } from '../../i18n/useTranslation';
import { useDialedStore } from '../../store/useDialedStore';

export interface PresetsSheetProps {
  open: boolean;
  methodId: BrewMethodId;
  currentPresetId: string | null | undefined;
  onClose: () => void;
}

const MAX_CUSTOM_PRESETS = 20;
const METHOD_SUBTITLE_KEYS: Record<BrewMethodId, TranslationKey> = {
  'hot-v60': 'brewHome.hotV60',
  'japanese-iced-v60': 'brewHome.icedV60',
  espresso: 'brewHome.espresso',
};

export function PresetsSheet({
  open,
  methodId,
  currentPresetId,
  onClose,
}: PresetsSheetProps) {
  const { lang, t } = useTranslation();
  const builtInHeadingId = useId();
  const customHeadingId = useId();
  const nameInputId = useId();
  const noteInputId = useId();

  const customPresets = useDialedStore((s) => s.custom_presets);
  const applyPreset = useDialedStore((s) => s.applyPreset);
  const saveCustomPreset = useDialedStore((s) => s.saveCustomPreset);
  const deleteCustomPreset = useDialedStore((s) => s.deleteCustomPreset);

  const [presetName, setPresetName] = useState('');
  const [presetNote, setPresetNote] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const prevMethodRef = useRef(methodId);

  useEffect(() => {
    if (!open || prevMethodRef.current !== methodId) {
      setConfirmDeleteId(null);
      setPresetName('');
      setPresetNote('');
    }
    prevMethodRef.current = methodId;
  }, [open, methodId]);

  const builtInPresets = getBuiltInPresets(methodId);
  const methodCustomPresets = customPresets.filter((preset) => preset.method_id === methodId);
  const atMaxPresets = customPresets.length >= MAX_CUSTOM_PRESETS;

  const handleSavePreset = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (atMaxPresets || presetName.trim().length === 0) return;
    const saved = saveCustomPreset(methodId, presetName, presetNote);
    if (saved) {
      setPresetName('');
      setPresetNote('');
    }
  };

  return (
    <GlassSheet
      open={open}
      title={t('presets.title')}
      subtitle={t(METHOD_SUBTITLE_KEYS[methodId])}
      onClose={onClose}
    >
      <div className="space-y-5">
        <section aria-labelledby={builtInHeadingId} className="space-y-2">
          <h3
            id={builtInHeadingId}
            className="text-sm font-semibold text-[var(--ink-primary)]"
          >
            {t('presets.builtIn')}
          </h3>

          <div className="space-y-2">
            {builtInPresets.map((preset) => {
              const isActive = currentPresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => {
                    applyPreset(methodId, preset);
                    onClose();
                  }}
                  className={`min-h-[44px] w-full rounded-2xl border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                    isActive
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--specular-rim)] bg-[var(--glass-card-fill)] hover:bg-[var(--accent-soft)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--ink-primary)]">
                        {preset.name}
                      </div>
                      <div className="text-xs text-[var(--ink-secondary)]">
                        {preset.author} · {preset.year}
                      </div>
                    </div>
                    {isActive && (
                      <span className="shrink-0 rounded-full bg-[var(--accent)] px-2.5 py-0.5 text-[11px] font-semibold text-white [[data-theme='dark']_&]:text-[#0F0D0B] [[data-theme='brew']_&]:text-[#080706]">
                        {t('presets.active')}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                    {preset.summary[lang] ?? preset.summary.en}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        <section aria-labelledby={customHeadingId} className="space-y-2">
          <h3
            id={customHeadingId}
            className="text-sm font-semibold text-[var(--ink-primary)]"
          >
            {t('presets.custom')}
          </h3>

          {methodCustomPresets.length === 0 ? (
            <p className="rounded-2xl border border-[var(--specular-rim)] bg-[var(--glass-card-fill)] px-3.5 py-3 text-xs text-[var(--ink-secondary)]">
              {t('presets.emptyCustom')}
            </p>
          ) : (
            <div className="space-y-2">
              {methodCustomPresets.map((preset) => {
                const isActive = currentPresetId === preset.id;
                const isConfirmingDelete = confirmDeleteId === preset.id;
                return (
                  <div
                    key={preset.id}
                    className={`rounded-2xl border p-2.5 ${
                      isActive
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--specular-rim)] bg-[var(--glass-card-fill)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => {
                          applyPreset(methodId, preset);
                          onClose();
                        }}
                        className="min-h-[44px] min-w-0 flex-1 rounded-xl px-2 py-1 text-left transition-colors hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                      >
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                            {preset.name}
                          </span>
                          {isActive && (
                            <span className="shrink-0 rounded-full bg-[var(--accent)] px-2 py-0.5 text-[11px] font-semibold text-white [[data-theme='dark']_&]:text-[#0F0D0B] [[data-theme='brew']_&]:text-[#080706]">
                              {t('presets.active')}
                            </span>
                          )}
                        </div>
                        {preset.note && (
                          <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                            {preset.note}
                          </p>
                        )}
                      </button>

                      {!isConfirmingDelete ? (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(preset.id)}
                          aria-label={`${t('common.delete')} ${preset.name}`}
                          className="min-h-[44px] min-w-[44px] shrink-0 rounded-xl border border-[var(--specular-rim)] px-3 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                        >
                          {t('common.delete')}
                        </button>
                      ) : (
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              deleteCustomPreset(preset.id);
                              setConfirmDeleteId(null);
                            }}
                            className="min-h-[44px] min-w-[44px] rounded-xl bg-[var(--accent)] px-3 text-xs font-semibold text-white [[data-theme='dark']_&]:text-[#0F0D0B] [[data-theme='brew']_&]:text-[#080706] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                          >
                            {t('common.confirmDelete')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--specular-rim)] px-3 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                          >
                            {t('common.cancel')}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <form
          onSubmit={handleSavePreset}
          className="space-y-3 rounded-2xl border border-[var(--specular-rim)] bg-[var(--glass-card-fill)] p-3.5"
        >
          <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
            {t('presets.saveCurrent')}
          </h3>

          <div className="space-y-1.5">
            <label htmlFor={nameInputId} className="block text-xs font-semibold text-[var(--ink-primary)]">
              {t('presets.nameLabel')}
            </label>
            <input
              id={nameInputId}
              type="text"
              value={presetName}
              maxLength={60}
              disabled={atMaxPresets}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder={t('presets.namePlaceholder')}
              className="min-h-[44px] w-full rounded-xl border border-[var(--specular-rim)] bg-[var(--glass-sheet-fill)] px-3.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)] disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor={noteInputId} className="text-xs font-semibold text-[var(--ink-primary)]">
                {t('presets.noteLabel')}
              </label>
              <span className="text-xs text-[var(--ink-secondary)]">{t('common.optional')}</span>
            </div>
            <input
              id={noteInputId}
              type="text"
              value={presetNote}
              maxLength={120}
              disabled={atMaxPresets}
              onChange={(e) => setPresetNote(e.target.value)}
              placeholder={t('presets.notePlaceholder')}
              className="min-h-[44px] w-full rounded-xl border border-[var(--specular-rim)] bg-[var(--glass-sheet-fill)] px-3.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)] disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            />
          </div>

          {atMaxPresets && (
            <p className="text-xs font-medium text-[var(--ink-secondary)]">
              {t('presets.maxReached')}
            </p>
          )}

          <button
            type="submit"
            disabled={atMaxPresets || presetName.trim().length === 0}
            className="min-h-[44px] min-w-[44px] w-full rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-45 [[data-theme='dark']_&]:text-[#0F0D0B] [[data-theme='brew']_&]:text-[#080706] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            {t('common.save')}
          </button>
        </form>
      </div>
    </GlassSheet>
  );
}
