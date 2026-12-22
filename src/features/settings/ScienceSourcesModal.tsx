import { GlassSheet } from '../../components/ui/GlassSheet';
import { SCIENCE_SOURCES } from '../../engine/defaults';

export interface ScienceSourcesModalProps {
  open: boolean;
  onClose: () => void;
}

export function ScienceSourcesModal({ open, onClose }: ScienceSourcesModalProps) {
  return (
    <GlassSheet
      open={open}
      title="Science & Sources"
      subtitle="Peer-reviewed extraction research behind Dialed"
      onClose={onClose}
    >
      <ul className="space-y-3">
        {SCIENCE_SOURCES.map((source) => (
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
            <p className="mt-2 text-xs leading-relaxed text-[var(--ink-primary)]">
              {source.finding}
            </p>
            <p className="mt-1.5 text-xs text-[var(--ink-secondary)]">
              In Dialed: {source.application}
            </p>
          </li>
        ))}
      </ul>
    </GlassSheet>
  );
}
