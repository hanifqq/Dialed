import { useEffect, useRef, useState } from 'react';

export interface UseWakeLockResult {
  supported: boolean;
  locked: boolean;
}

function isWakeLockSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    'wakeLock' in navigator &&
    typeof navigator.wakeLock?.request === 'function'
  );
}

export function useWakeLock(active: boolean): UseWakeLockResult {
  const supported = isWakeLockSupported();
  const [locked, setLocked] = useState(false);
  const sentinelRef = useRef<WakeLockSentinel | null>(null);

  useEffect(() => {
    if (!supported || !active) {
      if (sentinelRef.current) {
        const current = sentinelRef.current;
        sentinelRef.current = null;
        void current.release().catch(() => {});
      }
      setLocked(false);
      return;
    }

    let cancelled = false;

    const acquire = async () => {
      if (cancelled || sentinelRef.current) return;
      try {
        const sentinel = await navigator.wakeLock.request('screen');
        if (cancelled) {
          void sentinel.release().catch(() => {});
          return;
        }
        sentinelRef.current = sentinel;
        setLocked(true);

        const handleRelease = () => {
          if (sentinelRef.current === sentinel) {
            sentinelRef.current = null;
          }
          if (!cancelled) {
            setLocked(false);
          }
        };
        sentinel.addEventListener('release', handleRelease, { once: true });
      } catch {
        if (!cancelled) {
          setLocked(false);
        }
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && !sentinelRef.current) {
        void acquire();
      }
    };

    void acquire();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (sentinelRef.current) {
        const current = sentinelRef.current;
        sentinelRef.current = null;
        void current.release().catch(() => {});
      }
      setLocked(false);
    };
  }, [active, supported]);

  return { supported, locked };
}
