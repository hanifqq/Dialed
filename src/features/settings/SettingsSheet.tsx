import { CheckIcon, ChevronRightIcon, ScienceIcon } from '../../components/icons/CoffeeIcons';
import { GlassSheet } from '../../components/ui/GlassSheet';
import { SegmentedPill } from '../../components/ui/SegmentedPill';
import { GRINDER_PRESETS } from '../../engine/defaults';
import type { GrinderId, UserPreferences } from '../../engine/types';
import { useDialedStore } from '../../store/useDialedStore';

export const GRINDER_SHORT_NAMES: Record<GrinderId, string> = {
  'timemore-c5-esp': 'C5 ESP',
  'comandante-c40': 'C40',
  '1zpresso-k-ultra': 'K-Ultra',
  'niche-zero': 'Niche Zero',
  'generic-microns': 'Microns',
};

export interface SettingsSheetProps {
  open: boolean;
  onClose: () => void;
  onOpenScience: () => void;
}

export function SettingsSheet({ open, onClose, onOpenScience }: SettingsSheetProps) {
  const preferences = useDialedStore((s) => s.preferences);
  const updatePreferences = useDialedStore((s) => s.updatePreferences);

  return (
    <GlassSheet open={open} title="Settings" onClose={onClose}>
      <div className="space-y-5">
        <section aria-labelledby="settings-grinder-heading" className="space-y-2">
          <div>
            <h3
              id="settings-grinder-heading"
              className="text-sm font-semibold text-[var(--ink-primary)]"
            >
              Grinder Calibration
            </h3>
            <p className="text-xs text-[var(--ink-secondary)]">
              Approximate calibration reference. Switching grinders keeps saved micron targets.
            </p>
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
                    <div className="text-sm font-semibold">{preset.name}</div>
                    <div className="text-xs text-[var(--ink-secondary)]">
                      {preset.formatDescription}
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
              Temperature Unit
            </span>
            <SegmentedPill
              layoutId="settings-temp-unit"
              ariaLabel="Temperature unit"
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
            <span className="block text-sm font-semibold text-[var(--ink-primary)]">Theme</span>
            <SegmentedPill
              layoutId="settings-theme"
              ariaLabel="Theme"
              value={preferences.theme}
              onChange={(theme: UserPreferences['theme']) => updatePreferences({ theme })}
              options={[
                { value: 'system', label: 'System' },
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
              ]}
              className="w-full"
            />
          </div>
        </section>

        <section aria-label="Feedback preferences" className="space-y-2">
          <button
            type="button"
            role="switch"
            aria-checked={preferences.sound_enabled}
            onClick={() => updatePreferences({ sound_enabled: !preferences.sound_enabled })}
            className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-2xl border border-[var(--specular-rim)] px-3.5 py-2.5 text-left transition-colors hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            <div>
              <div className="text-sm font-semibold text-[var(--ink-primary)]">Sound Cues</div>
              <div className="text-xs text-[var(--ink-secondary)]">
                Pre-pour warning and step start chimes
              </div>
            </div>
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                preferences.sound_enabled
                  ? 'bg-[var(--accent)] text-white [[data-theme="dark"]_&]:text-[#0F0D0B]'
                  : 'border border-[var(--specular-rim)] text-[var(--ink-secondary)]'
              }`}
            >
              {preferences.sound_enabled ? 'On' : 'Off'}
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
              <div className="text-sm font-semibold text-[var(--ink-primary)]">Haptic Pulse</div>
              <div className="text-xs text-[var(--ink-secondary)]">
                Subtle vibration at step transitions where supported
              </div>
            </div>
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                preferences.haptics_enabled
                  ? 'bg-[var(--accent)] text-white [[data-theme="dark"]_&]:text-[#0F0D0B]'
                  : 'border border-[var(--specular-rim)] text-[var(--ink-secondary)]'
              }`}
            >
              {preferences.haptics_enabled ? 'On' : 'Off'}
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
            <span>Science &amp; Sources</span>
          </span>
          <ChevronRightIcon size={18} className="text-[var(--ink-secondary)]" />
        </button>
      </div>
    </GlassSheet>
  );
}
