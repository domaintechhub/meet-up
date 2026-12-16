#!/usr/bin/env node
/**
 * Configure relaxed staging Supabase Auth settings via the Management API.
 *
 * Production is refused. Staging only:
 *   - mailer_autoconfirm: true  (skip confirmation emails in staging)
 *   - rate_limit_email_sent / rate_limit_verify raised for QA signups
 *   - email provider on, signup open
 *
 * The Management API does not expose GoTrue's extended/blocked-MX email
 * validation settings; if the staging dashboard shows an email-validation or
 * disposable-domain option, turn it off there for staging only.
 *
 * Usage:
 *   # show the exact patch, no token/network
 *   ALLOW_STAGING_AUTH_CONFIG=1 STAGING_SUPABASE_PROJECT_REF=<ref> DRY_RUN=1 \
 *     npm run staging:auth
 *
 *   # apply
 *   ALLOW_STAGING_AUTH_CONFIG=1 STAGING_SUPABASE_PROJECT_REF=<ref> \
 *     SUPABASE_ACCESS_TOKEN=<personal-access-token> \
 *     npm run staging:auth
 */
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { assertValidProjectRef } from './lib/supabaseTarget.mjs';

export const STAGING_AUTH_PATCH = Object.freeze({
  mailer_autoconfirm: true,
  external_email_enabled: true,
  disable_signup: false,
  rate_limit_email_sent: 100,
  rate_limit_verify: 100,
});

export function assertStagingRef(ref) {
  return assertValidProjectRef(ref, 'STAGING_SUPABASE_PROJECT_REF');
}

export function validateAuthEnv(env = process.env) {
  if (env.ALLOW_STAGING_AUTH_CONFIG !== '1') {
    throw new Error(
      'Refusing to run. Set ALLOW_STAGING_AUTH_CONFIG=1 for the staging Supabase project only.',
    );
  }
  return assertStagingRef(env.STAGING_SUPABASE_PROJECT_REF);
}

function safeSummary(response) {
  return {
    mailer_autoconfirm: response?.mailer_autoconfirm,
    external_email_enabled: response?.external_email_enabled,
    disable_signup: response?.disable_signup,
    rate_limit_email_sent: response?.rate_limit_email_sent,
    rate_limit_verify: response?.rate_limit_verify,
  };
}

export async function main({
  env = process.env,
  fetchImpl = globalThis.fetch,
  log = console.log,
} = {}) {
  const ref = validateAuthEnv(env);
  if (env.DRY_RUN === '1') {
    log(`Staging auth patch for project ${ref} (dry run, no token/network):`);
    log(JSON.stringify(STAGING_AUTH_PATCH, null, 2));
    return { ref, patch: STAGING_AUTH_PATCH, dryRun: true };
  }

  const token = env.SUPABASE_ACCESS_TOKEN;
  if (!token) {
    throw new Error('SUPABASE_ACCESS_TOKEN is required (unless DRY_RUN=1).');
  }
  const endpoint = `https://api.supabase.com/v1/projects/${ref}/config/auth`;
  const response = await fetchImpl(endpoint, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(STAGING_AUTH_PATCH),
  });
  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(
      `Management API returned HTTP ${response.status} while updating staging auth config` +
        (text ? `: ${text.slice(0, 300)}` : ''),
    );
  }
  const body = await response.json().catch(() => ({}));
  const summary = safeSummary(body);
  log(`Updated staging auth config for project ${ref}:`);
  log(JSON.stringify(summary, null, 2));
  return { ref, patch: STAGING_AUTH_PATCH, summary };
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isDirectRun) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
