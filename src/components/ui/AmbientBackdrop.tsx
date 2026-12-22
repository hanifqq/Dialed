export interface AmbientBackdropProps {
  brewMode?: boolean;
  className?: string;
}

export function AmbientBackdrop({ brewMode = false, className = '' }: AmbientBackdropProps) {
  return (
    <div
      aria-hidden="true"
      data-brew-mode={brewMode ? 'true' : 'false'}
      className={`pointer-events-none fixed inset-0 -z-10 overflow-hidden ${className}`}
      style={{
        backgroundColor: 'var(--canvas-base)',
        backgroundImage: brewMode
          ? 'radial-gradient(circle at 50% 34%, var(--ambient-pool-1) 0%, var(--ambient-pool-2) 34%, transparent 64%)'
          : [
              'radial-gradient(85% 60% at 15% 12%, var(--ambient-pool-1) 0%, transparent 68%)',
              'radial-gradient(75% 55% at 88% 22%, var(--ambient-pool-2) 0%, transparent 65%)',
              'radial-gradient(80% 60% at 50% 92%, var(--ambient-pool-3) 0%, transparent 70%)',
            ].join(', '),
      }}
    />
  );
}
