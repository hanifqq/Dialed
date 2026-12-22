import { useRef, type KeyboardEvent } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '../../hooks/useReducedMotion';

export interface SegmentedPillOption<T extends string> {
  value: T;
  label: string;
  disabled?: boolean;
}

export interface SegmentedPillProps<T extends string> {
  layoutId: string;
  options: readonly SegmentedPillOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  className?: string;
}

export function SegmentedPill<T extends string>({
  layoutId,
  options,
  value,
  onChange,
  ariaLabel,
  className = '',
}: SegmentedPillProps<T>) {
  const reduced = useReducedMotion();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const enabledIndices = options
      .map((opt, idx) => (opt.disabled ? -1 : idx))
      .filter((idx) => idx !== -1);
    if (enabledIndices.length === 0) return;

    const currentPos = enabledIndices.indexOf(index);
    let nextIndex: number | null = null;

    if (event.key === 'ArrowRight') {
      nextIndex = enabledIndices[(currentPos + 1) % enabledIndices.length];
    } else if (event.key === 'ArrowLeft') {
      nextIndex = enabledIndices[(currentPos - 1 + enabledIndices.length) % enabledIndices.length];
    } else if (event.key === 'Home') {
      nextIndex = enabledIndices[0];
    } else if (event.key === 'End') {
      nextIndex = enabledIndices[enabledIndices.length - 1];
    }

    if (nextIndex !== null) {
      event.preventDefault();
      onChange(options[nextIndex].value);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const hasSelected = options.some((opt) => !opt.disabled && opt.value === value);
  const firstEnabledIndex = options.findIndex((opt) => !opt.disabled);

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex items-center gap-1 rounded-full border border-[var(--specular-rim)] bg-[var(--accent-soft)] p-1 ${className}`.trim()}
    >
      {options.map((option, index) => {
        const isSelected = option.value === value;
        const isTabStop = isSelected || (!hasSelected && index === firstEnabledIndex);
        return (
          <button
            key={option.value}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            type="button"
            role="tab"
            aria-selected={isSelected}
            tabIndex={isTabStop ? 0 : -1}
            disabled={option.disabled}
            onClick={() => {
              if (!option.disabled && option.value !== value) {
                onChange(option.value);
              }
            }}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={`relative flex min-h-[44px] flex-1 items-center justify-center rounded-full px-3.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
              isSelected
                ? 'text-[var(--ink-primary)]'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            } ${option.disabled ? 'opacity-40' : ''}`.trim()}
          >
            {isSelected && (
              <motion.span
                layoutId={layoutId}
                aria-hidden="true"
                data-motion-tier="2"
                className="motion-tier-2 absolute inset-0 rounded-full border border-[var(--specular-rim)] bg-[var(--glass-sheet-fill)] shadow-sm"
                transition={
                  reduced
                    ? { duration: 0.14, ease: 'easeOut' }
                    : { type: 'spring', stiffness: 420, damping: 32 }
                }
              />
            )}
            <span className="relative z-10 whitespace-nowrap">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
