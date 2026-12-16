/**
 * Target guards shared by local/CI/staging tooling.
 *
 * Production is never a valid demonstration or staging target. These helpers
 * make that impossible by accident instead of relying on a filename or flag.
 */
export const PRODUCTION_PROJECT_REF = 'lwvsfiwyhvoqhskjmwam';
export const PRODUCTION_HOSTS = ['thirdplacecoffee.online', 'www.thirdplacecoffee.online'];
export const ALLOWED_DEMO_ENVS = ['local', 'ci', 'staging'];

const LOCAL_HOSTS = new Set([
  '127.0.0.1',
  'localhost',
  '::1',
  '[::1]',
  'host.docker.internal',
]);
const PROJECT_REF_RE = /^[a-z]{20}$/;
const SUPABASE_HOST_RE = /^([a-z]{20})\.supabase\.(?:co|in)$/;

export function assertValidProjectRef(ref, label = 'project ref') {
  if (typeof ref !== 'string' || !PROJECT_REF_RE.test(ref)) {
    throw new Error(`${label} must be a 20-character lowercase Supabase project ref.`);
  }
  if (ref === PRODUCTION_PROJECT_REF) {
    throw new Error(`Refusing to target the production Supabase project (${label}).`);
  }
  return ref;
}

export function extractProjectRef(url) {
  try {
    const parsed = new URL(url);
    const match = SUPABASE_HOST_RE.exec(parsed.hostname);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

export function isLocalSupabaseUrl(url) {
  try {
    const parsed = new URL(url);
    return LOCAL_HOSTS.has(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Validate a demo/demo-seed target.
 *
 * - local/ci must point at a loopback/local Supabase URL;
 * - staging must point at https://<ref>.supabase.co and match the explicit
 *   STAGING_SUPABASE_PROJECT_REF;
 * - production is always rejected, even if a staging ref is supplied.
 */
export function assertSafeDemoTarget({ url, env, stagingRef }) {
  if (!ALLOWED_DEMO_ENVS.includes(env)) {
    throw new Error('DEMO_ENV must be one of local, ci, or staging.');
  }
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error('SUPABASE_URL must be a valid URL.');
  }
  const host = parsed.hostname.toLowerCase();
  const ref = extractProjectRef(url);
  if (
    ref === PRODUCTION_PROJECT_REF ||
    host.includes(PRODUCTION_PROJECT_REF) ||
    PRODUCTION_HOSTS.includes(host)
  ) {
    throw new Error('Refusing to target the production Supabase project.');
  }
  if (env === 'local' || env === 'ci') {
    if (!LOCAL_HOSTS.has(host)) {
      throw new Error(`DEMO_ENV=${env} requires a local Supabase URL, not ${host}.`);
    }
    return { ref: null };
  }
  if (!ref || !SUPABASE_HOST_RE.test(host)) {
    throw new Error('DEMO_ENV=staging requires an https://<project-ref>.supabase.co URL.');
  }
  if (!stagingRef) {
    throw new Error(
      'DEMO_ENV=staging requires STAGING_SUPABASE_PROJECT_REF so the staging project is explicit.',
    );
  }
  assertValidProjectRef(stagingRef, 'STAGING_SUPABASE_PROJECT_REF');
  if (ref !== stagingRef) {
    throw new Error('SUPABASE_URL project ref does not match STAGING_SUPABASE_PROJECT_REF.');
  }
  return { ref };
}
