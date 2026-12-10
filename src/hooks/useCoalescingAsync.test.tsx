// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCoalescingAsync } from './useCoalescingAsync';

function deferred<T = void>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); vi.clearAllMocks(); });

async function flushMicrotasks() {
  await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
}

describe('useCoalescingAsync scheduler', () => {
  it('A in flight; B + C requested; A rejects; exactly one trailing run after A', async () => {
    let first = true;
    let firstDeferred = deferred();
    const calls: number[] = [];
    const runOnce = vi.fn(async () => {
      calls.push(calls.length + 1);
      if (first) {
        first = false;
        await firstDeferred.promise;
      }
    });
    const { result } = renderHook(() => useCoalescingAsync(runOnce, 500));

    let aPromise!: Promise<void>;
    act(() => { aPromise = result.current(); });   // A
    expect(runOnce).toHaveBeenCalledTimes(1);

    act(() => { void result.current(); });          // B requested while A in flight
    act(() => { void result.current(); });          // C requested while A in flight; C wins single slot
    expect(runOnce).toHaveBeenCalledTimes(1);      // B + C not run concurrently

    // A rejects
    firstDeferred.reject(new Error('A failed'));
    await act(async () => { await aPromise.catch(() => {}); });
    await act(async () => { await flushMicrotasks(); });

    // trailing scheduled; still not run yet if within ~500ms
    // Advance timers; run trailing + flush
    await act(async () => { vi.runAllTimers(); await flushMicrotasks(); });

    expect(runOnce).toHaveBeenCalledTimes(2);      // exactly one trailing run, not B + C
    // A reject + C don't prevent trailing. B/C no separate queued runs.
  });

  it('A in flight; B requested; A resolves; B runs exactly once', async () => {
    let firstDeferred = deferred();
    let first = true;
    const runOnce = vi.fn(async () => { if (first) { first = false; await firstDeferred.promise; } });
    const { result } = renderHook(() => useCoalescingAsync(runOnce, 500));

    let aPromise!: Promise<void>;
    act(() => { aPromise = result.current(); });    // A
    act(() => { void result.current(); });           // B
    firstDeferred.resolve();
    await act(async () => { await aPromise; await flushMicrotasks(); });
    await act(async () => { vi.runAllTimers(); await flushMicrotasks(); });

    expect(runOnce).toHaveBeenCalledTimes(2);
    // one A + one trailing B/C; no extra runs
  });

  it('A in flight; B then C; only one trailing run; latest force wins', async () => {
    let firstDeferred = deferred();
    let first = true;
    const runOnce = vi.fn(async (_opts?: { force?: boolean }) => { if (first) { first = false; await firstDeferred.promise; } });
    const { result } = renderHook(() => useCoalescingAsync(runOnce, 500));

    let aPromise!: Promise<void>;
    act(() => { aPromise = result.current(); });                 // A
    act(() => { void result.current({ force: false }); });        // B requested
    act(() => { void result.current({ force: true }); });         // C requested; latest wins
    expect(runOnce).toHaveBeenCalledTimes(1);

    firstDeferred.resolve();
    await act(async () => { await aPromise; await flushMicrotasks(); });
    await act(async () => { vi.runAllTimers(); await flushMicrotasks(); });

    expect(runOnce).toHaveBeenCalledTimes(2);                     // A + one trailing
    expect(runOnce.mock.calls[1][0]).toEqual({ force: true });    // C force, not separate B + C
    expect(runOnce).toHaveBeenCalledTimes(2);                     // exactly one
  });
});
