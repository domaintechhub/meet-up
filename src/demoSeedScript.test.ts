import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ACTIVITY_GUIDES } from './data/menuPages';
import {
  analyzeActivityCoverage,
  assertDemoDataset,
  buildDemoDataset,
  hydrateRows,
} from '../scripts/seed-demo.mjs';
import {
  assertValidProjectRef,
  assertSafeDemoTarget,
  PRODUCTION_PROJECT_REF,
} from '../scripts/lib/supabaseTarget.mjs';
import {
  STAGING_AUTH_PATCH,
  assertStagingRef,
  main as runStagingAuthMain,
} from '../scripts/configure-staging-auth.mjs';

const root = process.cwd();
const demoScript = resolve(root, 'scripts', 'seed-demo.mjs');
const authScript = resolve(root, 'scripts', 'configure-staging-auth.mjs');

function run(script: string, env: Record<string, string | undefined> = {}) {
  const merged: Record<string, string> = { ...(process.env as Record<string, string>) };
  for (const key of [
    'ALLOW_DEMO_SEED',
    'ALLOW_STAGING_AUTH_CONFIG',
    'DEMO_ENV',
    'DRY_RUN',
    'STAGING_SUPABASE_PROJECT_REF',
    'SUPABASE_URL',
    'SUPABASE_SERVICE_ROLE_KEY',
    'SUPABASE_ACCESS_TOKEN',
  ]) {
    delete merged[key];
  }
  for (const [key, value] of Object.entries(env)) {
    if (value === undefined) delete merged[key];
    else merged[key] = value;
  }
  const result = spawnSync(process.execPath, [script], {
    cwd: root,
    encoding: 'utf8',
    env: merged,
  });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

const stagingRef = 'abcdefghijklmnopqrst';
const fixedNow = new Date('2026-12-16T06:00:00.000Z');

describe('demo seed dataset', () => {
  it('builds 5-10 neighbors and open tables with activities covered', () => {
    const dataset = buildDemoDataset(fixedNow);
    expect(dataset.neighbors.length).toBeGreaterThanOrEqual(5);
    expect(dataset.neighbors.length).toBeLessThanOrEqual(10);
    expect(dataset.openTables.length).toBeGreaterThanOrEqual(5);
    expect(dataset.openTables.length).toBeLessThanOrEqual(10);
    const coverage = analyzeActivityCoverage(dataset);
    expect(coverage.map((item) => item.slug)).toEqual(
      ACTIVITY_GUIDES.map((guide) => guide.slug),
    );
    for (const item of coverage) {
      expect(item.neighbors).toBeGreaterThan(0);
      expect(item.tables).toBeGreaterThan(0);
    }
  });

  it('matches the real activity guides topics/keywords from menuPages', () => {
    const dataset = buildDemoDataset(fixedNow);
    for (const guide of ACTIVITY_GUIDES) {
      const topic = guide.topic.toLowerCase();
      const hasNeighbor = dataset.neighbors.some(
        (n) =>
          n.topics.some((tp: string) => tp.toLowerCase() === topic) ||
          n.tags.some((tag: string) => tag.toLowerCase().includes(topic)),
      );
      expect(hasNeighbor, `${guide.slug} neighbor`).toBe(true);
      const hasTable = dataset.openTables.some((t) => {
        const hay = `${t.title} ${t.category} ${t.description} ${t.highlights.join(' ')}`.toLowerCase();
        return guide.tableKeywords.some((kw) => hay.includes(kw.toLowerCase()));
      });
      expect(hasTable, `${guide.slug} table`).toBe(true);
    }
  });

  it('uses demo- prefixed ids and valid DB fields', () => {
    const dataset = buildDemoDataset(fixedNow);
    expect(() => assertDemoDataset(dataset)).not.toThrow();
    for (const row of [...dataset.neighbors, ...dataset.openTables]) {
      expect(row.id).toMatch(/^demo-/);
      expect(row.id.startsWith('seed-') || row.id.startsWith('qa-') || row.id.startsWith('test-')).toBe(false);
    }
    for (const row of dataset.neighbors) {
      expect(row.card_bio.length).toBeGreaterThanOrEqual(20);
      expect(row.card_bio.length).toBeLessThanOrEqual(300);
      expect(row.full_bio.length).toBeGreaterThanOrEqual(20);
      expect(row.full_bio.length).toBeLessThanOrEqual(1200);
      expect(new Date(row.next_time_iso).getTime()).toBeGreaterThan(fixedNow.getTime());
    }
    for (const row of dataset.openTables) {
      expect(row.description.length).toBeGreaterThanOrEqual(10);
      expect(new Date(row.ends_at).getTime()).toBeGreaterThan(new Date(row.starts_at).getTime());
      expect(['open', 'full', 'cancelled']).toContain(row.status);
    }
  });

  it('rejects schema-invalid lengths, categories and uncovered activities', () => {
    const dataset = buildDemoDataset(fixedNow);
    const badBio = structuredClone(dataset);
    badBio.neighbors[0].card_bio = 'too short';
    expect(() => assertDemoDataset(badBio)).toThrow(/card_bio/);

    const badCategory = structuredClone(dataset);
    badCategory.openTables[0].category = 'Invented Category';
    expect(() => assertDemoDataset(badCategory)).toThrow(/category/);

    const uncovered = structuredClone(dataset);
    const walkKeywords = /walk|trail|karura|arboretum|parks/i;
    for (const table of uncovered.openTables) {
      if (walkKeywords.test(`${table.title} ${table.description} ${table.highlights.join(' ')}`)) {
        table.title = 'Demo Coffee Morning Table';
        table.description = 'A demo coffee table with no other activity keywords.';
        table.category = 'Cafes & Chai';
        table.highlights = ['Coffee', 'Demo table'];
      }
    }
    for (const neighbor of uncovered.neighbors) {
      if (
        neighbor.topics.some((tp: string) => walkKeywords.test(tp)) ||
        neighbor.tags.some((tag: string) => walkKeywords.test(tag))
      ) {
        neighbor.topics = ['Coffee'];
        neighbor.tags = ['Demo profile'];
      }
    }
    expect(() => assertDemoDataset(uncovered)).toThrow(/walks/);
  });

  it('hydrates rows with the demo auth user ids and strips helper fields', () => {
    const dataset = buildDemoDataset(fixedNow);
    const ids = new Map(dataset.users.map((u, i) => [u.email, `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`]));
    const rows = hydrateRows(dataset, ids);
    expect(rows.neighbors).toHaveLength(dataset.neighbors.length);
    expect(rows.openTables).toHaveLength(dataset.openTables.length);
    for (const row of [...rows.neighbors, ...rows.openTables]) {
      expect(row.user_id).toMatch(/^00000000-0000-4000-8000-/);
      expect('demoEmail' in row).toBe(false);
    }
  });

  it('dry-run CLI validates without credentials', () => {
    const result = run(demoScript, {
      ALLOW_DEMO_SEED: '1',
      DEMO_ENV: 'local',
      DRY_RUN: '1',
    });
    expect(result.status).toBe(0);
    expect(result.stdout).toMatch(/Validated \d+ demo neighbours and \d+ open tables/);
    expect(result.stdout).toMatch(/coffee, walks, board-games, co-working/);
  });

  it('refuses without ALLOW_DEMO_SEED or with an invalid env', () => {
    expect(run(demoScript, { DEMO_ENV: 'local', DRY_RUN: '1' }).status).toBe(1);
    expect(
      run(demoScript, { ALLOW_DEMO_SEED: '1', DEMO_ENV: 'production', DRY_RUN: '1' }).status,
    ).toBe(1);
  });
});

describe('demo target guardrails', () => {
  it('refuses production always', () => {
    expect(() =>
      assertSafeDemoTarget({
        url: `https://${PRODUCTION_PROJECT_REF}.supabase.co`,
        env: 'staging',
        stagingRef: PRODUCTION_PROJECT_REF,
      }),
    ).toThrow(/production/i);
    expect(() =>
      assertSafeDemoTarget({
        url: `https://${PRODUCTION_PROJECT_REF}.supabase.co`,
        env: 'local',
        stagingRef: undefined,
      }),
    ).toThrow(/production/i);
    expect(() => assertValidProjectRef(PRODUCTION_PROJECT_REF)).toThrow(/production/i);
  });

  it('allows localhost only for local/ci', () => {
    expect(
      assertSafeDemoTarget({ url: 'http://127.0.0.1:54321', env: 'local', stagingRef: undefined }),
    ).toEqual({ ref: null });
    expect(
      assertSafeDemoTarget({ url: 'http://127.0.0.1:54321', env: 'ci', stagingRef: undefined }),
    ).toEqual({ ref: null });
    expect(() =>
      assertSafeDemoTarget({
        url: `https://${stagingRef}.supabase.co`,
        env: 'local',
        stagingRef: undefined,
      }),
    ).toThrow(/local Supabase URL/i);
  });

  it('requires an explicit matching staging ref for staging', () => {
    expect(
      assertSafeDemoTarget({
        url: `https://${stagingRef}.supabase.co`,
        env: 'staging',
        stagingRef,
      }),
    ).toEqual({ ref: stagingRef });
    expect(() =>
      assertSafeDemoTarget({
        url: `https://${stagingRef}.supabase.co`,
        env: 'staging',
        stagingRef: undefined,
      }),
    ).toThrow(/STAGING_SUPABASE_PROJECT_REF/);
    expect(() =>
      assertSafeDemoTarget({
        url: `https://${stagingRef}.supabase.co`,
        env: 'staging',
        stagingRef: 'zyxwvutsrqponmlkjihg',
      }),
    ).toThrow(/does not match/i);
  });

  it('refuses non-local URLs for local/ci runs', () => {
    expect(() =>
      assertSafeDemoTarget({
        url: `https://${stagingRef}.supabase.co`,
        env: 'ci',
        stagingRef,
      }),
    ).toThrow(/local Supabase URL/i);
  });
});

describe('staging auth config script', () => {
  it('relaxes staging email confirmation and raises rate limits only in the staging patch', () => {
    expect(STAGING_AUTH_PATCH.mailer_autoconfirm).toBe(true);
    expect(STAGING_AUTH_PATCH.disable_signup).toBe(false);
    expect(STAGING_AUTH_PATCH.external_email_enabled).toBe(true);
    expect(STAGING_AUTH_PATCH.rate_limit_email_sent).toBeGreaterThan(30);
    expect(STAGING_AUTH_PATCH.rate_limit_verify).toBeGreaterThan(30);
  });

  it('refuses production and malformed project refs', () => {
    expect(() => assertStagingRef(PRODUCTION_PROJECT_REF)).toThrow(/production/i);
    expect(() => assertStagingRef('short')).toThrow(/20-character/);
    expect(assertStagingRef(stagingRef)).toBe(stagingRef);
  });

  it('dry-run prints the patch without a token', () => {
    const result = run(authScript, {
      ALLOW_STAGING_AUTH_CONFIG: '1',
      STAGING_SUPABASE_PROJECT_REF: stagingRef,
      DRY_RUN: '1',
    });
    expect(result.status).toBe(0);
    expect(result.stdout).toMatch(new RegExp(stagingRef));
    expect(result.stdout).toMatch(/"mailer_autoconfirm": true/);
    expect(result.stdout).toMatch(/"rate_limit_email_sent": 100/);
    expect(result.stdout).not.toMatch(/supabase\.com\/v1/);
  });

  it('PATCHes exactly the staging project auth config with the bearer token', async () => {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    const logs: string[] = [];
    const fakeFetch = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return {
        ok: true,
        status: 200,
        json: async () => ({ ...STAGING_AUTH_PATCH }),
        text: async () => '',
      } as unknown as Response;
    }) as typeof fetch;
    await runStagingAuthMain({
      env: {
        ALLOW_STAGING_AUTH_CONFIG: '1',
        STAGING_SUPABASE_PROJECT_REF: stagingRef,
        SUPABASE_ACCESS_TOKEN: 'sbp_test_token',
      },
      fetchImpl: fakeFetch,
      log: (message: string) => logs.push(message),
    });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe(
      `https://api.supabase.com/v1/projects/${stagingRef}/config/auth`,
    );
    expect(calls[0].init.method).toBe('PATCH');
    expect(calls[0].init.headers).toEqual({
      Authorization: 'Bearer sbp_test_token',
      'Content-Type': 'application/json',
    });
    expect(JSON.parse(String(calls[0].init.body))).toEqual(STAGING_AUTH_PATCH);
    expect(logs.join('\n')).not.toContain('sbp_test_token');
  });

  it('requires a token for real runs and refuses non-staging env toggle', async () => {
    await expect(
      runStagingAuthMain({
        env: { STAGING_SUPABASE_PROJECT_REF: stagingRef },
      }),
    ).rejects.toThrow(/ALLOW_STAGING_AUTH_CONFIG=1/);
    await expect(
      runStagingAuthMain({
        env: { ALLOW_STAGING_AUTH_CONFIG: '1', STAGING_SUPABASE_PROJECT_REF: stagingRef },
      }),
    ).rejects.toThrow(/SUPABASE_ACCESS_TOKEN/);
  });

  it('refuses production ref even in dry-run', () => {
    const result = run(authScript, {
      ALLOW_STAGING_AUTH_CONFIG: '1',
      STAGING_SUPABASE_PROJECT_REF: PRODUCTION_PROJECT_REF,
      DRY_RUN: '1',
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/production/i);
  });
});
