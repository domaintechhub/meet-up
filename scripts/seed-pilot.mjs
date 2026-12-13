#!/usr/bin/env node
/**
 * Guarded pilot-data loader.
 *
 * This script never creates auth users and never fabricates people. It only
 * upserts records that were supplied by the operator from real, consented
 * pilot data.
 *
 * Usage:
 *   ALLOW_PILOT_SEED=1 SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... \
 *     node scripts/seed-pilot.mjs [path-to-json]
 *
 *   ALLOW_PILOT_SEED=1 DRY_RUN=1 node scripts/seed-pilot.mjs sample.json
 *     validates only; no client and no writes are needed.
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { createClient } from '@supabase/supabase-js';

const ALLOWED_NEIGHBOR_STATUS = new Set(['active', 'paused']);
const ALLOWED_TABLE_STATUS = new Set(['open', 'full', 'cancelled']);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const FAKE_ID_RE = /^(seed[-_]|test[-_]|demo[-_]|sample[-_]|fake[-_]|placeholder[-_]|synthetic[-_]|pilot[-_]?sample)/i;
const FAKE_TEXT_RE = /^(test|demo|sample|fake|synthetic|placeholder|example|lorem ipsum)\b/i;
const FAKE_HOST_RE = /(example\.invalid|thirdplace\.test)$/i;

function fail(message) {
  throw new Error(message);
}

/**
 * Placeholder UUIDs survive a syntax check, so reject them explicitly.
 * Catches all-zero/all-one repeats (the version and variant nibbles are
 * ignored) such as 11111111-1111-4111-8111-111111111111.
 */
export function isPlaceholderUuid(value) {
  const hex = String(value).toLowerCase().replace(/-/g, '');
  if (!/^[0-9a-f]{32}$/.test(hex)) return true;
  if (/^0{32}$/.test(hex)) return true;
  const body = hex.slice(0, 12) + hex.slice(13, 16) + hex.slice(17);
  return [...body].every((char) => char === body[0]);
}

function assertString(value, field, min = 1, max = 5000, { allowFakeProbe = false } = {}) {
  if (typeof value !== 'string') fail(`${field} must be a string`);
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) {
    fail(`${field} must be ${min}-${max} characters`);
  }
  if (!allowFakeProbe && FAKE_TEXT_RE.test(trimmed)) {
    fail(`${field} looks like fabricated data`);
  }
  return trimmed;
}

function assertCoords(coords, field) {
  if (!coords || typeof coords !== 'object') fail(`${field} is required`);
  const lat = Number(coords.lat);
  const lng = Number(coords.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) fail(`${field} needs numeric lat/lng`);
  if (lat < -90 || lat > 90) fail(`${field}.lat out of range`);
  if (lng < -180 || lng > 180) fail(`${field}.lng out of range`);
  return { lat, lng };
}

function assertIdAndUser(record, label) {
  if (!record || typeof record !== 'object') fail(`${label} must be an object`);
  const id = assertString(record.id, `${label}.id`, 2, 120, { allowFakeProbe: true });
  if (FAKE_ID_RE.test(id)) {
    fail(`${label}.id must not use a seed/test/demo/sample/placeholder prefix`);
  }
  const userId = assertString(record.user_id, `${label}.user_id`, 36, 36);
  if (!UUID_RE.test(userId)) fail(`${label}.user_id must be a real auth user UUID`);
  if (isPlaceholderUuid(userId)) {
    fail(`${label}.user_id is a placeholder UUID, not a real auth user id`);
  }
  return { id, userId };
}

function validateNeighbor(record, index) {
  const label = `neighbors[${index}]`;
  const { id, userId } = assertIdAndUser(record, label);
  const status = assertString(record.status ?? 'active', `${label}.status`, 6, 10);
  if (!ALLOWED_NEIGHBOR_STATUS.has(status)) fail(`${label}.status must be active or paused`);

  return {
    id,
    user_id: userId,
    name: assertString(record.name, `${label}.name`, 2, 80),
    initials: typeof record.initials === 'string' ? record.initials.slice(0, 4) : null,
    avatar_url: typeof record.avatar_url === 'string' ? record.avatar_url : null,
    neighborhood: assertString(record.neighborhood, `${label}.neighborhood`, 2, 80),
    coords: assertCoords(record.coords, `${label}.coords`),
    distance_label: typeof record.distance_label === 'string' ? record.distance_label : 'Nearby',
    member_since: typeof record.member_since === 'string' ? record.member_since : '',
    member_since_iso: typeof record.member_since_iso === 'string' ? record.member_since_iso : '',
    status,
    status_label: assertString(record.status_label ?? 'Free today', `${label}.status_label`, 2, 80),
    free_today: Boolean(record.free_today),
    card_bio: assertString(record.card_bio, `${label}.card_bio`, 20, 300),
    full_bio: assertString(record.full_bio, `${label}.full_bio`, 20, 1200),
    tags: Array.isArray(record.tags) ? record.tags : [],
    detail_interests: Array.isArray(record.detail_interests) ? record.detail_interests : [],
    topics: Array.isArray(record.topics) ? record.topics : [],
    next_time: assertString(record.next_time, `${label}.next_time`, 1, 120),
    next_time_iso: assertString(record.next_time_iso, `${label}.next_time_iso`, 10, 40),
    default_spot: assertString(record.default_spot, `${label}.default_spot`, 2, 120),
    open_times: Array.isArray(record.open_times) ? record.open_times : [],
    favorite_spots: Array.isArray(record.favorite_spots) ? record.favorite_spots : [],
    availability:
      record.availability && typeof record.availability === 'object'
        ? record.availability
        : { mode: 'slots', recurrence: 'this_week', timezone: 'Africa/Nairobi', slots: [] },
  };
}

function validateOpenTable(record, index) {
  const label = `open_tables[${index}]`;
  const { id, userId } = assertIdAndUser(record, label);
  const status = assertString(record.status ?? 'open', `${label}.status`, 4, 10);
  if (!ALLOWED_TABLE_STATUS.has(status)) fail(`${label}.status must be open, full or cancelled`);
  const hostName = assertString(record.host_name, `${label}.host_name`, 2, 80);
  if (FAKE_HOST_RE.test(hostName)) fail(`${label}.host_name looks fabricated`);

  return {
    id,
    user_id: userId,
    title: assertString(record.title, `${label}.title`, 3, 120),
    place_name: assertString(record.place_name, `${label}.place_name`, 2, 120),
    city: assertString(record.city, `${label}.city`, 2, 80),
    area: assertString(record.area, `${label}.area`, 2, 80),
    address: assertString(record.address, `${label}.address`, 2, 240),
    coords: assertCoords(record.coords, `${label}.coords`),
    category: assertString(record.category, `${label}.category`, 2, 80),
    location_and_time: typeof record.location_and_time === 'string' ? record.location_and_time : '',
    schedule: assertString(record.schedule, `${label}.schedule`, 2, 240),
    schedule_iso: typeof record.schedule_iso === 'string' ? record.schedule_iso : null,
    going_count: typeof record.going_count === 'string' ? record.going_count : '1 going',
    going_num: Number.isFinite(Number(record.going_num)) ? Number(record.going_num) : 1,
    capacity: record.capacity == null ? null : Number(record.capacity),
    entry_fee_kes: record.entry_fee_kes == null ? 0 : Number(record.entry_fee_kes),
    image_url: typeof record.image_url === 'string' ? record.image_url : null,
    description: assertString(record.description, `${label}.description`, 10, 2000),
    why_visit: typeof record.why_visit === 'string' ? record.why_visit : '',
    highlights: Array.isArray(record.highlights) ? record.highlights : [],
    best_time: typeof record.best_time === 'string' ? record.best_time : '',
    entry_info: typeof record.entry_info === 'string' ? record.entry_info : '',
    host_name: hostName,
    status,
    starts_at: typeof record.starts_at === 'string' ? record.starts_at : null,
    ends_at: typeof record.ends_at === 'string' ? record.ends_at : null,
    timezone: typeof record.timezone === 'string' ? record.timezone : 'Africa/Nairobi',
  };
}

export function parsePilotData(payload) {
  if (!payload || typeof payload !== 'object') fail('pilot data must be a JSON object');
  const neighbors = Array.isArray(payload.neighbors)
    ? payload.neighbors.map(validateNeighbor)
    : [];
  const openTables = Array.isArray(payload.open_tables)
    ? payload.open_tables.map(validateOpenTable)
    : [];
  if (neighbors.length === 0 && openTables.length === 0) {
    fail('No records found. Add real pilot data before running this loader.');
  }
  return { neighbors, openTables };
}

export async function assertAuthUsersExist(supabase, userIds) {
  for (const userId of userIds) {
    const { data, error } = await supabase.auth.admin.getUserById(userId);
    const shortId = `${userId.slice(0, 8)}…`;
    if (error || !data?.user) {
      fail(`user_id ${shortId} does not exist in auth.users`);
    }
    if (!data.user.email_confirmed_at) {
      fail(`user_id ${shortId} exists but its email is not confirmed`);
    }
  }
}

export async function main({ file, dryRun = false, env = process.env } = {}) {
  if (env.ALLOW_PILOT_SEED !== '1') {
    fail('Refusing to run. Set ALLOW_PILOT_SEED=1 only for real, consented pilot data.');
  }

  const filePath = resolve(file ?? env.PILOT_SEED_FILE ?? 'supabase/seed/pilot-data.json');
  const payload = JSON.parse(readFileSync(filePath, 'utf8'));
  const { neighbors, openTables } = parsePilotData(payload);

  if (dryRun) {
    console.log(
      `Validated ${neighbors.length} neighbours and ${openTables.length} open tables (dry run, no write).`,
    );
    return { neighbors, openTables };
  }

  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) fail('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.');

  const supabase = createClient(url, key, { auth: { persistSession: false } });

  // Fail before writing anything if a record points at a missing or
  // unconfirmed account. This is a read-only Admin API call.
  const userIds = [...new Set([...neighbors, ...openTables].map((row) => row.user_id))];
  await assertAuthUsersExist(supabase, userIds);

  if (neighbors.length > 0) {
    const { error } = await supabase.from('neighbors').upsert(neighbors, { onConflict: 'id' });
    if (error) fail(`neighbors upsert failed: ${error.message}`);
  }
  if (openTables.length > 0) {
    const { error } = await supabase.from('open_tables').upsert(openTables, { onConflict: 'id' });
    if (error) fail(`open_tables upsert failed: ${error.message}`);
  }

  console.log(`Seeded ${neighbors.length} neighbours and ${openTables.length} open tables.`);
  return { neighbors, openTables };
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isDirectRun) {
  main({
    file: process.argv[2],
    dryRun: process.env.DRY_RUN === '1',
  }).catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
