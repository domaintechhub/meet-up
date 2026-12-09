import { describe, expect, it, vi } from 'vitest';
import {
  SupabaseBackendUnresponsiveError,
  SupabaseRequestTimeoutError,
  SupabaseResilientClient,
  isRetryableSupabaseError,
} from './supabaseResilient';

function makeClient(overrides: ConstructorParameters<typeof SupabaseResilientClient>[0] = {}) {
  return new SupabaseResilientClient({ sleep: async () => {}, random: () => 0, ...overrides });
}

describe('SupabaseResilientClient', () => {
  it('rejects with SupabaseRequestTimeoutError on timeout', async () => {
    const client = makeClient({ timeoutMs: 5, maxRetries: 0 });
    const executor = vi.fn(() => new Promise(() => {})); // never resolves
    await expect(client.request(undefined, executor)).rejects.toBeInstanceOf(SupabaseRequestTimeoutError);
    expect(executor).toHaveBeenCalledTimes(1);
  });

  it('retries retryable failures up to maxRetries with exponential backoff + jitter sleeps', async () => {
    const sleeps: number[] = [];
    const client = makeClient({
      maxRetries: 2,
      baseBackoffMs: 250,
      random: () => 0,
      sleep: async (ms) => { sleeps.push(ms); },
    });
    const executor = vi
      .fn()
      .mockRejectedValueOnce({ status: 503 })
      .mockRejectedValueOnce({ status: 500 })
      .mockResolvedValueOnce({ ok: true });
    const res = await client.request(undefined, executor);
    expect(res).toEqual({ ok: true });
    expect(executor).toHaveBeenCalledTimes(3);
    expect(sleeps).toEqual([250, 500]); // exponential backoff (jitter 0 in test)
  });

  it('applies jitter when random returns nonzero', async () => {
    const sleeps: number[] = [];
    const client = makeClient({ maxRetries: 1, baseBackoffMs: 250, random: () => 0.5, sleep: async (ms) => { sleeps.push(ms); } });
    const executor = vi.fn().mockRejectedValueOnce({ status: 500 }).mockResolvedValueOnce(1);
    await client.request(undefined, executor);
    expect(sleeps[0]).toBeCloseTo(250 + 0.5 * 250, 5);
  });

  it('does NOT retry on 4xx', async () => {
    const client = makeClient({ maxRetries: 2 });
    const executor = vi.fn().mockRejectedValue({ status: 400 });
    await expect(client.request(undefined, executor)).rejects.toMatchObject({ status: 400 });
    expect(executor).toHaveBeenCalledTimes(1);
  });

  it('does NOT retry on 4xx Supabase { data, error } results; returns last result', async () => {
    const client = makeClient({ maxRetries: 2 });
    const executor = vi.fn().mockResolvedValue({ data: null, error: { message: 'bad request', status: 400 } });
    const res = (await client.request(undefined, executor)) as { error: { message: string } };
    expect(executor).toHaveBeenCalledTimes(1);
    expect(res.error.message).toBe('bad request');
  });

  it('dedupes in-flight identical requests (keyed)', async () => {
    const client = makeClient();
    let resolveFn: (v: number) => void = () => {};
    const executor = vi.fn(() => new Promise<number>((resolve) => { resolveFn = resolve; }));
    const p1 = client.request('same-key', executor);
    const p2 = client.request('same-key', executor);
    resolveFn(42);
    const [a, b] = await Promise.all([p1, p2]);
    expect(a).toBe(42);
    expect(b).toBe(42);
    expect(executor).toHaveBeenCalledTimes(1);
  });

  it('circuit breaker opens after 3 consecutive failures; auto-retry stops for 60s', async () => {
    let nowMs = 0;
    const client = makeClient({ maxRetries: 0, circuitThreshold: 3, circuitResetMs: 60_000, now: () => nowMs });
    const failing = vi.fn().mockRejectedValue({ status: 503 });
    for (let i = 0; i < 3; i++) {
      await expect(client.request(undefined, failing)).rejects.toMatchObject({ status: 503 });
    }
    expect(client.isCircuitOpen()).toBe(true);

    const successSpy = vi.fn().mockResolvedValue('ok');
    await expect(client.request(undefined, successSpy)).rejects.toBeInstanceOf(SupabaseBackendUnresponsiveError);
    expect(successSpy).not.toHaveBeenCalled(); // no auto-retry while open

    // still blocked before 60s
    nowMs = 59_000;
    await expect(client.request(undefined, successSpy)).rejects.toBeInstanceOf(SupabaseBackendUnresponsiveError);
    expect(successSpy).not.toHaveBeenCalled();

    // after reset window, allows a test + closes on success
    nowMs = 60_001;
    await expect(client.request(undefined, successSpy)).resolves.toBe('ok');
    expect(successSpy).toHaveBeenCalledTimes(1);
    expect(client.isCircuitOpen()).toBe(false);
  });

  it('manual resetCircuitBreaker closes immediately', async () => {
    const client = makeClient({ maxRetries: 0, circuitThreshold: 3 });
    const failing = vi.fn().mockRejectedValue({ status: 503 });
    for (let i = 0; i < 3; i++) await expect(client.request(undefined, failing)).rejects.toMatchObject({ status: 503 });
    expect(client.isCircuitOpen()).toBe(true);
    client.resetCircuitBreaker();
    expect(client.isCircuitOpen()).toBe(false);
    await expect(client.request(undefined, vi.fn().mockResolvedValue('ok'))).resolves.toBe('ok');
  });
});

describe('isRetryableSupabaseError', () => {
  it('classifies retryability', () => {
    expect(isRetryableSupabaseError(new SupabaseRequestTimeoutError())).toBe(true);
    expect(isRetryableSupabaseError({ status: 500 })).toBe(true);
    expect(isRetryableSupabaseError({ status: 503 })).toBe(true);
    expect(isRetryableSupabaseError({ status: 400 })).toBe(false);
    expect(isRetryableSupabaseError({ status: 401 })).toBe(false);
    expect(isRetryableSupabaseError({ status: 403 })).toBe(false);
    expect(isRetryableSupabaseError({ status: 404 })).toBe(false);
    expect(isRetryableSupabaseError({ message: 'permission denied' })).toBe(false);
  });
});
