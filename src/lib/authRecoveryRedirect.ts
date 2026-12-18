const RECOVERY_PATH = '/reset-password';

function parseHashParams(hash: string): URLSearchParams {
  return new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
}

/**
 * True when a URL carries Supabase password-recovery callback parameters.
 * Supabase appends `#...&type=recovery` for implicit recovery links, and the
 * app's own reset link uses `?mode=recovery`.
 */
export function isRecoveryCallbackHref(href: string): boolean {
  try {
    const url = new URL(href);
    const hashParams = parseHashParams(url.hash);
    return (
      hashParams.get('type') === 'recovery' || url.searchParams.get('mode') === 'recovery'
    );
  } catch {
    return false;
  }
}

/**
 * Rewrite a recovery callback URL to the dedicated reset-password route while
 * preserving its query/hash tokens.
 *
 * Supabase falls back to the project Site URL (usually the home page) when the
 * redirect URL allowlist does not match. Without this rewrite the recovery
 * tokens land on `/`, which renders the home page and never shows the form.
 */
export function resolveRecoveryRedirectPath(href: string): string | null {
  try {
    const url = new URL(href);
    if (!isRecoveryCallbackHref(href)) return null;
    if (url.pathname === RECOVERY_PATH) return null;
    return `${RECOVERY_PATH}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

/**
 * Normalize the current browser URL before Supabase's client parses the hash.
 * Returns true when a redirect was applied.
 */
export function redirectRecoveryCallbackToResetPage(): boolean {
  if (typeof window === 'undefined') return false;
  const target = resolveRecoveryRedirectPath(window.location.href);
  if (!target) return false;
  try {
    window.history.replaceState(window.history.state, '', target);
    return true;
  } catch {
    return false;
  }
}
