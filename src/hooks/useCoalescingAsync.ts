import { useCallback, useEffect, useRef } from 'react';

export interface CoalescingAsyncOptions {
  force?: boolean;
}

/**
 * Single-flight + one queued trailing reload + ~minIntervalMs throttle.
 * Keeps only one trailing slot; reads current external state when trailing runs.
 * `.finally` always clears in-flight + flushes queued on success + failure.
 */
export function useCoalescingAsync(
  runOnce: (opts?: CoalescingAsyncOptions) => Promise<void>,
  minIntervalMs = 500,
): (opts?: CoalescingAsyncOptions) => Promise<void> {
  const inFlightRef = useRef<Promise<void> | null>(null);
  const queuedRef = useRef(false);
  const queuedForceRef = useRef(false);
  const trailingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastStartedAtRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (trailingTimerRef.current !== null) clearTimeout(trailingTimerRef.current);
    };
  }, []);

  const trigger = useCallback(
    (opts: CoalescingAsyncOptions = {}): Promise<void> => {
      if (inFlightRef.current) {
        queuedRef.current = true;
        queuedForceRef.current = queuedForceRef.current || Boolean(opts.force);
        return inFlightRef.current;
      }

      if (trailingTimerRef.current !== null) {
        if (opts.force) {
          clearTimeout(trailingTimerRef.current);
          trailingTimerRef.current = setTimeout(() => {
            trailingTimerRef.current = null;
            if (mountedRef.current) void trigger({ force: true });
          }, 0);
        }
        return Promise.resolve(); // one scheduled trailing run reads latest state
      }

      if (!opts.force && Date.now() - lastStartedAtRef.current < minIntervalMs) {
        const elapsed = Date.now() - lastStartedAtRef.current;
        if (trailingTimerRef.current !== null) clearTimeout(trailingTimerRef.current);
        const delay = Math.max(0, minIntervalMs - elapsed);
        trailingTimerRef.current = setTimeout(() => {
          trailingTimerRef.current = null;
          if (mountedRef.current) void trigger({ force: Boolean(opts.force) });
        }, delay);
        return Promise.resolve(); // scheduled, not dropped
      }
      lastStartedAtRef.current = Date.now();

      let promise!: Promise<void>;
      promise = runOnce(opts)
        .catch(() => {}) // failed A must not wedge B; production hydration handles syncIssue
        .finally(() => {
          inFlightRef.current = null;
          if (mountedRef.current && queuedRef.current) {
            queuedRef.current = false;
            const queuedForce = queuedForceRef.current || Boolean(opts.force);
            queuedForceRef.current = false;
            if (trailingTimerRef.current !== null) clearTimeout(trailingTimerRef.current);
            const elapsed = Date.now() - lastStartedAtRef.current;
            const delay = queuedForce ? 0 : Math.max(0, minIntervalMs - elapsed);
            trailingTimerRef.current = setTimeout(() => {
              trailingTimerRef.current = null;
              if (mountedRef.current) void trigger({ force: queuedForce });
            }, delay);
          }
        });
      inFlightRef.current = promise;
      return promise;
    },
    [minIntervalMs, runOnce],
  );

  return trigger;
}
