import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { useTranslation } from '../../i18n/useTranslation';
import { CloseIcon } from '../icons/CoffeeIcons';

export interface UndoToastItem {
  id: number;
  summary: string;
}

export interface UndoToastProps {
  toast: UndoToastItem | null;
  onUndo: () => void;
  onDismiss: () => void;
}

export function UndoToast({ toast, onUndo, onDismiss }: UndoToastProps) {
  const reduced = useReducedMotion();
  const { t } = useTranslation();

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(onDismiss, 5000);
    return () => window.clearTimeout(timer);
  }, [toast, onDismiss]);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-50 flex justify-center px-4">
      <AnimatePresence mode="popLayout">
        {toast && (
          <motion.div
            key={toast.id}
            role="status"
            aria-live="polite"
            data-motion-tier="2"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 16 }}
            animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 16 }}
            transition={{ duration: reduced ? 0.14 : 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="motion-tier-2 glass-pill pointer-events-auto flex w-full max-w-[428px] items-center justify-between gap-2 rounded-2xl px-4 py-2 text-sm text-[var(--ink-primary)]"
          >
            <span className="min-w-0 flex-1 truncate font-medium">{toast.summary}</span>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={onUndo}
                className="min-h-[44px] rounded-xl px-3 text-sm font-semibold text-[var(--accent)] transition-colors hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                {t('common.undo')}
              </button>
              <button
                type="button"
                onClick={onDismiss}
                aria-label={t('common.dismiss')}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--ink-secondary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                <CloseIcon size={18} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
