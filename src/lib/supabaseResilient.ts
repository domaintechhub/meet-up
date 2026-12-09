// Shared resilience wrapper for Supabase calls.
//
// - per-request AbortController timeout (~8s)
// - at most `maxRetries` retries (default 2) with exponential backoff + jitter
// - never retries HTTP 4xx (and known permanent client errors)
// - dedupe in-flight identical requests (keyed)
// - circuit breaker: after `circuitThreshold` consecutive failures, stop
//   auto-retrying for `circuitResetMs`; `resetCircuitBreaker()` for manual retry

export interface SupabaseLikeError {
  message?: string;
  name?: string;
  code?: string;
  status?: number | string;
  statusCode?: number | string;
  httpStatus?: number | string;
  status_code?: number | string;
}

export class SupabaseRequestTimeoutError extends Error {
  readonly code = 'SUPABASE_TIMEOUT';
  constructor(message = 'Supabase request timed out.') {
    super(message);
    this.name = 'SupabaseRequestTimeoutError';
  }
}

export class SupabaseBackendUnresponsiveError extends Error {
  readonly code = 'SUPABASE_UNRESPONSIVE';
  constructor(message = 'Having trouble loading data. Retry.') {
    super(message);
    this.name = 'SupabaseBackendUnresponsiveError';
  }
}

function statusOf(error: SupabaseLikeError | unknown): number | null {
  if (!error || typeof error !== 'object') return null;
  const e = error as SupabaseLikeError;
  const raw = e.status ?? e.statusCode ?? e.httpStatus ?? e.status_code;
  if (raw === undefined || raw === null || String(raw) === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function resultError(value: unknown): SupabaseLikeError | null {
  if (!value || typeof value !== 'object') return null;
  if (!('error' in value)) return null;
  const e = (value as { error?: unknown }).error;
  if (!e) return null;
  if (e instanceof Error) return e;
  if (typeof e === 'object') return e as SupabaseLikeError;
  return { message: String(e) };
}

/** Is this failure safe to retry? 4xx (client) failures are permanent. */
export function isRetryableSupabaseError(error: unknown): boolean {
  if (!error) return false;
  if (error instanceof SupabaseRequestTimeoutError) return true;
  if (error instanceof SupabaseBackendUnresponsiveError) return true;

  const e = error as SupabaseLikeError;
  const status = statusOf(e);
  if (status !== null) {
    if (status >= 400 && status < 500) return false; // no retries on 4xx
    if (status === 408 || status === 429) return false; // still client-level per policy
    if (status >= 500 && status < 600) return true;
    return false;
  }

  const code = String(e.code || '');
  // PostgreSQL SQLSTATE 4xxxx are permanent client/integrity errors.
  if (/^4\d{4}$/.test(code)) return false;
  if (code === 'PGRST301' || code === 'PGRST302' || code === 'PGRST303') return false;

  const message = String(e.message || '').toLowerCase();
  if (!message) return true;
  if (
    /unauthorized|forbidden|not found|permission denied|violates|invalid input|duplicate key|unique constraint|bad request/.test(
      message,
    )
  ) {
    return false; // likely 4xx
  }
  return true; // network/unknown/5xx: retryable
}

type Sleeper = (ms: number) => Promise<void>;
const defaultSleep: Sleeper = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export interface SupabaseResilientOptions {
  timeoutMs?: number;
  maxRetries?: number;
  baseBackoffMs?: number;
  maxBackoffMs?: number;
  circuitThreshold?: number;
  circuitResetMs?: number;
  sleep?: Sleeper;
  random?: () => number;
  now?: () => number;
}

type InFlight = Promise<unknown>;
export type SupabaseRequestExecutor<T> = (signal: AbortSignal) => PromiseLike<T>;

export class SupabaseResilientClient {
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseBackoffMs: number;
  private readonly maxBackoffMs: number;
  private readonly circuitThreshold: number;
  private readonly circuitResetMs: number;
  private readonly sleep: Sleeper;
  private readonly random: () => number;
  private readonly now: () => number;

  private readonly inFlight = new Map<string, InFlight>();
  private consecutiveFailures = 0;
  private breakerOpenedAt: number | null = null;
  private listeners = new Set<() => void>();

  constructor(opts: SupabaseResilientOptions = {}) {
    this.timeoutMs = opts.timeoutMs ?? 8000;
    this.maxRetries = opts.maxRetries ?? 2;
    this.baseBackoffMs = opts.baseBackoffMs ?? 250;
    this.maxBackoffMs = opts.maxBackoffMs ?? 4000;
    this.circuitThreshold = opts.circuitThreshold ?? 3;
    this.circuitResetMs = opts.circuitResetMs ?? 60_000;
    this.sleep = opts.sleep ?? defaultSleep;
    this.random = opts.random ?? Math.random;
    this.now = opts.now ?? Date.now;
  }

  // ---- status + observability -------------------------------------------
  getConsecutiveFailures(): number {
    return this.consecutiveFailures;
  }

  isCircuitOpen(): boolean {
    if (this.breakerOpenedAt === null) return false;
    if (this.now() - this.breakerOpenedAt >= this.circuitResetMs) {
      // Circuit half-opens: allow a new attempt.
      this.breakerOpenedAt = null;
      this.consecutiveFailures = 0;
      this.emit();
      return false;
    }
    return true;
  }

  getStatus(): { circuitOpen: boolean; consecutiveFailures: number; retryAt: number | null } {
    return {
      circuitOpen: this.isCircuitOpen(),
      consecutiveFailures: this.consecutiveFailures,
      retryAt: this.breakerOpenedAt === null ? null : this.breakerOpenedAt + this.circuitResetMs,
    };
  }

  resetCircuitBreaker(): void {
    this.consecutiveFailures = 0;
    this.breakerOpenedAt = null;
    this.emit();
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    for (const l of this.listeners) l();
  }

  private recordFailure(): void {
    this.consecutiveFailures += 1;
    if (this.consecutiveFailures >= this.circuitThreshold) {
      this.breakerOpenedAt = this.now();
    }
    this.emit();
  }

  private recordSuccess(): void {
    if (this.consecutiveFailures !== 0 || this.breakerOpenedAt !== null) {
      this.consecutiveFailures = 0;
      this.breakerOpenedAt = null;
      this.emit();
    }
  }

  private backoffMs(attempt: number): number {
    // attempt starts at 1 for first retry
    const exp = this.baseBackoffMs * 2 ** (attempt - 1);
    const jitter = this.random() * this.baseBackoffMs;
    return Math.min(this.maxBackoffMs, exp + jitter);
  }

  // ---- core -------------------------------------------------------------
  async request<T>(key: string | undefined, executor: SupabaseRequestExecutor<T>): Promise<T> {
    if (key && this.inFlight.has(key)) {
      return (await this.inFlight.get(key)) as T;
    }

    const run = this.runWithRetries(executor);
    if (key) {
      this.inFlight.set(key, run as InFlight);
      try {
        return await (run as Promise<T>);
      } finally {
        this.inFlight.delete(key);
      }
    }
    return run;
  }

  private async runWithRetries<T>(executor: SupabaseRequestExecutor<T>): Promise<T> {
    if (this.isCircuitOpen()) {
      throw new SupabaseBackendUnresponsiveError();
    }

    let attempt = 0;
    let lastError: unknown = null;

    while (attempt <= this.maxRetries) {
      // Stop auto-retrying when the breaker has opened.
      if (this.isCircuitOpen()) {
        throw new SupabaseBackendUnresponsiveError();
      }

      try {
        const result = await this.attemptOnce(executor);
        const e = resultError(result);
        if (e) {
          lastError = e;
          if (!isRetryableSupabaseError(e) || attempt >= this.maxRetries) {
            this.recordFailure();
            // Supabase returns `{ data, error }`; return last result, caller checks `.error`.
            return result;
          }
        } else {
          this.recordSuccess();
          return result;
        }
      } catch (err) {
        lastError = err;
        if (!isRetryableSupabaseError(err) || attempt >= this.maxRetries) {
          this.recordFailure();
          throw err;
        }
      }

      attempt += 1;
      if (attempt <= this.maxRetries) {
        await this.sleep(this.backoffMs(attempt));
      }
    }

    this.recordFailure();
    throw lastError;
  }

  private async attemptOnce<T>(executor: SupabaseRequestExecutor<T>): Promise<T> {
    const controller = new AbortController();
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const timeoutPromise = new Promise<never>((_resolve, reject) => {
      timeoutId = setTimeout(() => {
        controller.abort();
        reject(new SupabaseRequestTimeoutError());
      }, this.timeoutMs);
    });

    try {
      const work = Promise.resolve(executor(controller.signal));
      return await Promise.race([work, timeoutPromise]);
    } finally {
      if (timeoutId !== null) clearTimeout(timeoutId);
    }
  }
}

/** Shared app-wide instance. */
export const supabaseResilient = new SupabaseResilientClient();

/** Convenience wrapper used across the app. */
export function supabaseRequest<T>(key: string, executor: SupabaseRequestExecutor<T>): Promise<T> {
  return supabaseResilient.request<T>(key, executor);
}

/** Attach an AbortSignal to Supabase PostgREST queries when supported. */
export function abortable<T>(query: T, signal: AbortSignal): T {
  const maybe = query as { abortSignal?: (s: AbortSignal) => unknown };
  if (query && typeof maybe.abortSignal === 'function') return maybe.abortSignal(signal) as T;
  return query;
}

export function resetCircuitBreaker(): void {
  supabaseResilient.resetCircuitBreaker();
}


/** Auth events that need a full re-hydration; token refresh + initial page load don't. */
export function shouldRehydrateOnAuthChange(event: string): boolean {
  if (event === 'INITIAL_SESSION') return false;
  if (event === 'TOKEN_REFRESHED') return false;
  return event === 'SIGNED_IN' || event === 'SIGNED_OUT';
}
