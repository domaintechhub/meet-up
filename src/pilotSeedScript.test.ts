import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const script = resolve(root, 'scripts', 'seed-pilot.mjs');
const samplePath = resolve(root, 'supabase', 'seed', 'pilot-data.sample.json');
const realLookingUserId = '9f1c2b7e-4a3d-4c8e-9b2f-6d5a1e0c3b74';

function run(file: string, overrides: Record<string, string> = {}) {
  const env: Record<string, string> = { ...(process.env as Record<string, string>) };
  delete env.ALLOW_PILOT_SEED;
  delete env.DRY_RUN;
  Object.assign(env, overrides);
  const result = spawnSync(process.execPath, [script, file], {
    cwd: root,
    encoding: 'utf8',
    env,
  });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

function samplePayload(): {
  neighbors: Array<Record<string, unknown>>;
  open_tables: Array<Record<string, unknown>>;
} {
  return JSON.parse(readFileSync(samplePath, 'utf8'));
}

function writeFixture(payload: unknown): string {
  const dir = mkdtempSync(join(tmpdir(), 'pilot-seed-'));
  const file = join(dir, 'pilot-data.json');
  writeFileSync(file, JSON.stringify(payload, null, 2));
  return file;
}

function validPayload() {
  return {
    neighbors: [
      {
        id: 'pilot-neighbor-001',
        user_id: realLookingUserId,
        name: 'A B',
        neighborhood: 'Kilimani',
        coords: { lat: -1.2864, lng: 36.8172 },
        status: 'active',
        status_label: 'Available',
        card_bio: 'Short profile text for validation only.',
        full_bio: 'Longer profile text used strictly to check field lengths and types.',
        next_time: 'Tue 09:00',
        next_time_iso: '2026-12-15T09:00:00+03:00',
        default_spot: 'Kilimani',
      },
    ],
    open_tables: [
      {
        id: 'pilot-table-001',
        user_id: realLookingUserId,
        title: 'Coffee table',
        place_name: 'Cafe',
        city: 'Nairobi',
        area: 'Kilimani',
        address: 'Kilimani, Nairobi',
        coords: { lat: -1.2864, lng: 36.8172 },
        category: 'Cafes & Chai',
        schedule: 'Tue 09:00-11:00',
        description: 'Table description used strictly to check field lengths and types.',
        host_name: 'A B',
        status: 'open',
      },
    ],
  };
}

describe('pilot seed guardrails', () => {
  it('rejects the committed sample by content, not by filename', () => {
    const result = run(samplePath, { ALLOW_PILOT_SEED: '1', DRY_RUN: '1' });
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/must not use a seed\/test\/demo\/sample/);
  });

  it('rejects the sample after only renaming its ids', () => {
    const payload = samplePayload();
    payload.neighbors[0].id = 'pilot-neighbor-001';
    payload.open_tables[0].id = 'pilot-table-001';
    const result = run(writeFixture(payload), { ALLOW_PILOT_SEED: '1', DRY_RUN: '1' });
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/placeholder UUID/);
  });

  it('rejects a placeholder UUID even with a clean id', () => {
    const payload = validPayload();
    payload.neighbors[0].user_id = '11111111-1111-4111-8111-111111111111';
    const result = run(writeFixture(payload), { ALLOW_PILOT_SEED: '1', DRY_RUN: '1' });
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/placeholder UUID/);
  });

  it('accepts a schema-valid fixture in dry-run mode', () => {
    const result = run(writeFixture(validPayload()), {
      ALLOW_PILOT_SEED: '1',
      DRY_RUN: '1',
    });
    expect(result.status).toBe(0);
    expect(result.stdout).toMatch(/dry run, no write/);
  });

  it('refuses to run without ALLOW_PILOT_SEED', () => {
    const result = run(writeFixture(validPayload()), { DRY_RUN: '1' });
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/Refusing to run/);
  });
});
