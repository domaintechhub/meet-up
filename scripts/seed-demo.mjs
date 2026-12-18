#!/usr/bin/env node
/**
 * Deterministic demo seed for local, CI, and staging ONLY.
 *
 * It seeds 8 demo neighbours + 8 demo open tables (2 per activity guide) and
 * creates the matching demo auth users so the foreign key and the "verified
 * member" path work realistically.
 *
 * Usage:
 *   # dry-run: validate the dataset and activity coverage, no credentials
 *   ALLOW_DEMO_SEED=1 DEMO_ENV=local DRY_RUN=1 npm run seed:demo
 *
 *   # local/CI Supabase
 *   ALLOW_DEMO_SEED=1 DEMO_ENV=local \
 *     SUPABASE_URL=http://127.0.0.1:54321 \
 *     SUPABASE_SERVICE_ROLE_KEY=<local-service-role-key> \
 *     npm run seed:demo
 *
 *   # hosted staging (never production)
 *   ALLOW_DEMO_SEED=1 DEMO_ENV=staging \
 *     STAGING_SUPABASE_PROJECT_REF=<staging-ref> \
 *     SUPABASE_URL=https://<staging-ref>.supabase.co \
 *     SUPABASE_SERVICE_ROLE_KEY=<staging-service-role-key> \
 *     npm run seed:demo
 *
 * It never touches auth.users in production because production URLs/refs are
 * refused before any client is created. It also never deletes auth users.
 */
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import {
  ALLOWED_DEMO_ENVS,
  assertSafeDemoTarget,
} from './lib/supabaseTarget.mjs';

const DAY_MS = 24 * 60 * 60 * 1000;
const NAIROBI_OFFSET_MS = 3 * 60 * 60 * 1000;

export const DEMO_ACTIVITY_MATCHERS = [
  { slug: 'coffee', topic: 'Coffee', tableKeywords: ['coffee', 'chai', 'kahawa', 'cafes'] },
  { slug: 'walks', topic: 'Walks', tableKeywords: ['walk', 'trail', 'karura', 'arboretum', 'parks'] },
  {
    slug: 'board-games',
    topic: 'Board games',
    tableKeywords: ['bao', 'board', 'game', 'chess', 'markets'],
  },
  {
    slug: 'co-working',
    topic: 'Co-working',
    tableKeywords: ['co-working', 'coworking', 'laptop', 'cafes'],
  },
];

function fail(message) {
  throw new Error(message);
}

function pad(n) {
  return String(n).padStart(2, '0');
}

/** Build an ISO timestamp for a future Nairobi wall-clock slot. */
function futureNairobiSlot(now, daysAhead, hour, minute) {
  const base = new Date(now.getTime() + daysAhead * DAY_MS);
  let candidate = new Date(
    Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate(), hour - 3, minute, 0),
  );
  while (candidate.getTime() <= now.getTime()) {
    candidate = new Date(candidate.getTime() + DAY_MS);
  }
  return candidate;
}

function slotIso(now, daysAhead, hour, minute) {
  return futureNairobiSlot(now, daysAhead, hour, minute).toISOString();
}

function slotLabel(now, daysAhead, hour, minute) {
  const slot = futureNairobiSlot(now, daysAhead, hour, minute);
  const nairobi = new Date(slot.getTime() + NAIROBI_OFFSET_MS);
  const dayLabel = `${nairobi.getUTCDate()} ${nairobi.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })}`;
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  const suffix = hour < 12 ? 'AM' : 'PM';
  return `${dayLabel} · ${hour12}:${pad(minute)} ${suffix}`;
}

function availabilitySlot(now, daysAhead, hour, minute, duration) {
  const isoDate = futureNairobiSlot(now, daysAhead, hour, minute);
  const nairobi = new Date(isoDate.getTime() + NAIROBI_OFFSET_MS);
  return {
    dayKey: `${nairobi.getUTCFullYear()}-${pad(nairobi.getUTCMonth() + 1)}-${pad(nairobi.getUTCDate())}`,
    dayPart: 'exact',
    timeSlot: `${pad(hour)}:${pad(minute)}`,
    duration,
    iso: isoDate.toISOString(),
  };
}

function buildUserDataset() {
  return [
    {
      name: 'Amina Demo',
      initials: 'AD',
      neighborhood: 'Kilimani',
      coords: { lat: -1.2896, lng: 36.7831 },
      topic: 'Coffee',
      tags: ['Demo profile', 'Kenyan coffee', 'Chai'],
      detailInterests: ['Kenyan AA pour-over', 'Masala chai', 'Sunday reading'],
      nextTime: 'Today · 10:30 AM',
      defaultSpot: 'The Arbor Courtyard (demo), Kilimani',
      spots: [
        { name: 'The Arbor Courtyard (demo)', address: '904 James Gichuru Rd, Kilimani' },
        { name: 'Demo Chai Terrace', address: 'Argwings Kodhek Rd, Kilimani' },
      ],
      cardBio:
        'Demo profile for local and staging previews: enjoys quiet morning coffee and masala chai in sunlit courtyards.',
      fullBio:
        'This is a synthetic demo profile used only for local, CI, and staging previews. It exercises the neighbor card layout, coffee and chai activity guide, and request flows without representing a real person.',
      table: {
        title: 'Demo Coffee & Chai Morning Table',
        placeName: 'The Arbor Courtyard (demo)',
        city: 'Nairobi',
        area: 'Kilimani',
        address: '904 James Gichuru Rd, Kilimani, Nairobi',
        coords: { lat: -1.2879, lng: 36.7745 },
        category: 'Cafes & Chai',
        schedule: 'Tomorrow, 10:00 AM',
        description:
          'Demo table for local and staging previews: a relaxed morning coffee and chai meetup in a shaded courtyard cafe.',
        whyVisit: 'Sunny veranda, demo menu, and easy conversation for testing the cafe and coffee flows.',
        highlights: ['Coffee and chai', 'Shaded veranda', 'Demo table'],
        bestTime: 'Mid-morning (10:00 AM – 12:00 PM)',
        entryInfo: 'Demo entry · pay for your own cup',
        priceTier: 'Cheap',
      },
    },
    {
      name: 'Kamau Demo',
      initials: 'KD',
      neighborhood: 'Westlands',
      coords: { lat: -1.2647, lng: 36.8019 },
      topic: 'Coffee',
      tags: ['Demo profile', 'Pour-over', 'Cafes'],
      detailInterests: ['Single-origin coffee', 'Cafe sketching', 'Tech meetups'],
      nextTime: 'Today · 4:00 PM',
      defaultSpot: 'Demo Roastery Bar, Westlands',
      spots: [
        { name: 'Demo Roastery Bar', address: 'Westlands, Nairobi' },
        { name: 'Demo Garden Cafe', address: 'Parklands, Nairobi' },
      ],
      cardBio:
        'Demo profile for local and staging previews: remote worker who likes afternoon pour-overs and cafe sketching.',
      fullBio:
        'Synthetic demo profile for local, CI, and staging previews only. Used to test coffee activity cards, open-table cards, and accessibility layouts; it is not a real member.',
      table: {
        title: 'Demo Afternoon Pour-Over & Laptop Cafe',
        placeName: 'Demo Roastery Bar',
        city: 'Nairobi',
        area: 'Westlands',
        address: 'Westlands Rd, Westlands, Nairobi',
        coords: { lat: -1.2652, lng: 36.8028 },
        category: 'Cafes & Chai',
        schedule: 'Tomorrow, 4:00 PM',
        description:
          'Demo co-working and coffee table for staging previews: bring a laptop or sketchbook and order a coffee at the cafes counter.',
        whyVisit: 'Demo cafe with power outlets, fast wifi, and a quiet upper floor for testing co-working listings.',
        highlights: ['Co-working friendly', 'Coffee and laptop space', 'Demo venue'],
        bestTime: 'Afternoon (3:00 PM – 6:00 PM)',
        entryInfo: 'Demo entry · order a drink to use the table',
        priceTier: 'Common',
      },
    },
    {
      name: 'Wanjiku Demo',
      initials: 'WD',
      neighborhood: 'Karen',
      coords: { lat: -1.3197, lng: 36.7062 },
      topic: 'Walks',
      tags: ['Demo profile', 'Nature walks', 'Trails'],
      detailInterests: ['Forest trails', 'Birdwatching', 'Gentle hikes'],
      nextTime: 'Today · 8:30 AM',
      defaultSpot: 'Karura Forest Gate A (demo meetup)',
      spots: [
        { name: 'Karura Forest Gate A (demo)', address: 'Limuru Rd, Nairobi' },
        { name: 'Oloolua Nature Trail (demo)', address: 'Karen, Nairobi' },
      ],
      cardBio:
        'Demo profile for local and staging previews: early-morning walker who enjoys shaded forest trails and bird calls.',
      fullBio:
        'This synthetic demo profile exists only for local, CI, and staging previews. It exercises the walks activity guide, trail cards, and the safety-check layout without representing a real person.',
      table: {
        title: 'Demo Forest Walk & Trail Table',
        placeName: 'Karura Forest Gate A (demo)',
        city: 'Nairobi',
        area: 'Limuru Road',
        address: 'Karura Forest, Limuru Rd, Nairobi',
        coords: { lat: -1.2415, lng: 36.8342 },
        category: 'Parks & Trails',
        schedule: 'Tomorrow, 8:30 AM',
        description:
          'Demo morning walk along easy forest trails with coffee after, so staging can preview parks, walks, and trail cards.',
        whyVisit: 'Shaded Karura-style forest paths and a casual 60-minute loop for beginners.',
        highlights: ['Morning walk', 'Forest trail', 'Beginner pace'],
        bestTime: 'Early morning (7:30 AM – 10:00 AM)',
        entryInfo: 'Demo entry · verify park fees locally',
        priceTier: 'Cheap',
      },
    },
    {
      name: 'Kiprop Demo',
      initials: 'KD',
      neighborhood: 'Lavington',
      coords: { lat: -1.2788, lng: 36.7683 },
      topic: 'Walks',
      tags: ['Demo profile', 'Arboretum', 'Walking group'],
      detailInterests: ['Arboretum loops', 'Stretching walks', 'Tea after walks'],
      nextTime: 'Today · 5:30 PM',
      defaultSpot: 'Nairobi Arboretum Main Gate (demo)',
      spots: [
        { name: 'Nairobi Arboretum (demo)', address: 'State House Rd, Nairobi' },
        { name: 'Demo Riverside Path', address: 'Riverside, Nairobi' },
      ],
      cardBio:
        'Demo profile for local and staging previews: enjoys relaxed evening walk loops and post-walk storytelling.',
      fullBio:
        'Synthetic demo profile for local, CI, and staging previews only. It helps test the walks guide, open table cards, and RSVP buttons; no real person or real group is represented.',
      table: {
        title: 'Demo Arboretum Evening Walk & Tea',
        placeName: 'Nairobi Arboretum (demo)',
        city: 'Nairobi',
        area: 'State House Road',
        address: 'Nairobi Arboretum, State House Rd, Nairobi',
        coords: { lat: -1.2801, lng: 36.8085 },
        category: 'Parks & Trails',
        schedule: 'Tomorrow, 5:30 PM',
        description:
          'Demo evening walk around the arboretum trails with optional tea afterwards for staging previews.',
        whyVisit: 'Quiet wooded paths and broad lawns make an easy after-work walk for testing table RSVPs.',
        highlights: ['Evening walk', 'Arboretum trail', 'Tea after'],
        bestTime: 'Evening (4:30 PM – 6:30 PM)',
        entryInfo: 'Demo entry · pay for tea separately',
        priceTier: 'Cheap',
      },
    },
    {
      name: 'Otieno Demo',
      initials: 'OD',
      neighborhood: 'Nyali, Mombasa',
      coords: { lat: -4.0435, lng: 39.6682 },
      topic: 'Board games',
      tags: ['Demo profile', 'Bao', 'Chess'],
      detailInterests: ['African board games', 'Chess', 'Coastal markets'],
      nextTime: 'Today · 6:00 PM',
      defaultSpot: 'Demo Coast Arcade, Nyali',
      spots: [
        { name: 'Demo Coast Arcade', address: 'Nyali, Mombasa' },
        { name: 'Demo Old Town Cafe', address: 'Mombasa Old Town' },
      ],
      cardBio:
        'Demo profile for local and staging previews: organises casual bao, chess, and board game tables near the coast.',
      fullBio:
        'Synthetic demo profile used only for local, CI, and staging previews. It exercises the board games activity guide, market-adjacent table cards, and join flows without representing a real person.',
      table: {
        title: 'Demo Bao & Board Game Table',
        placeName: 'Demo Coast Arcade',
        city: 'Mombasa',
        area: 'Nyali',
        address: 'Nyali Rd, Nyali, Mombasa',
        coords: { lat: -4.0392, lng: 39.6654 },
        category: 'Culture & Heritage',
        schedule: 'Tomorrow, 6:00 PM',
        description:
          'Demo board game table for staging: bao, chess, and easy board games near coastal markets. Beginners welcome.',
        whyVisit: 'Shaded courtyard with demo game boards and nearby markets for a casual evening.',
        highlights: ['Bao and chess', 'Board games', 'Beginner friendly'],
        bestTime: 'Evening (5:30 PM – 8:00 PM)',
        entryInfo: 'Demo entry · free to join',
        priceTier: 'Cheap',
      },
    },
    {
      name: 'Zawadi Demo',
      initials: 'ZD',
      neighborhood: 'Milimani, Kisumu',
      coords: { lat: -0.0917, lng: 34.768 },
      topic: 'Board games',
      tags: ['Demo profile', 'Board games', 'Markets'],
      detailInterests: ['Scrabble', 'Quiz nights', 'Lakeside markets'],
      nextTime: 'Today · 4:30 PM',
      defaultSpot: 'Demo Lakeside Games Room, Kisumu',
      spots: [
        { name: 'Demo Lakeside Games Room', address: 'Milimani, Kisumu' },
        { name: 'Demo Kibuye Market Stop', address: 'Kisumu' },
      ],
      cardBio:
        'Demo profile for local and staging previews: hosts relaxed board game and quiz evenings near Kisumu.',
      fullBio:
        'Synthetic demo profile for local, CI, and staging previews only. Used to test the board games activity guide, market-day hints, and accessibility details; it is not a real member.',
      table: {
        title: 'Demo Lakeside Board Game & Quiz Night',
        placeName: 'Demo Lakeside Games Room',
        city: 'Kisumu',
        area: 'Milimani',
        address: 'Milimani, Kisumu',
        coords: { lat: -0.0954, lng: 34.7695 },
        category: 'Culture & Heritage',
        schedule: 'Tomorrow, 4:30 PM',
        description:
          'Demo afternoon table for board games, chess, and a friendly quiz after a visit to the lakeside markets.',
        whyVisit: 'Indoor demo room with fans, sockets, and a wide table for group games.',
        highlights: ['Board games', 'Quiz night', 'Markets nearby'],
        bestTime: 'Late afternoon (4:00 PM – 7:00 PM)',
        entryInfo: 'Demo entry · snacks sold separately',
        priceTier: 'Common',
      },
    },
    {
      name: 'Njeri Demo',
      initials: 'ND',
      neighborhood: 'Kilimani',
      coords: { lat: -1.2901, lng: 36.7815 },
      topic: 'Co-working',
      tags: ['Demo profile', 'Co-working', 'Laptop'],
      detailInterests: ['Remote work', 'Coworking cafes', 'Productivity'],
      nextTime: 'Today · 9:00 AM',
      defaultSpot: 'Demo Laptop Cafe, Kilimani',
      spots: [
        { name: 'Demo Laptop Cafe', address: 'Kilimani, Nairobi' },
        { name: 'Demo Quiet Workspace', address: 'Lavington, Nairobi' },
      ],
      cardBio:
        'Demo profile for local and staging previews: remote product reviewer who works from cafes with reliable wifi.',
      fullBio:
        'Synthetic demo profile for local, CI, and staging previews only. It exercises the co-working activity guide, laptop-friendly cafe cards, and table joining flows without representing a real person.',
      table: {
        title: 'Demo Co-Working Laptop Cafe Table',
        placeName: 'Demo Laptop Cafe',
        city: 'Nairobi',
        area: 'Kilimani',
        address: 'Ole Dume Rd, Kilimani, Nairobi',
        coords: { lat: -1.289, lng: 36.7808 },
        category: 'Cafes & Chai',
        schedule: 'Tomorrow, 9:00 AM',
        description:
          'Demo co-working table in a laptop-friendly cafe with sockets and fast wifi, ideal for testing coworking listings.',
        whyVisit: 'Bright shared table, reliable power sockets, and unlimited coffee for remote-work previews.',
        highlights: ['Laptop-friendly', 'Co-working table', 'Fast wifi'],
        bestTime: 'Morning (8:00 AM – 12:00 PM)',
        entryInfo: 'Demo entry · buy a coffee for the table',
        priceTier: 'Common',
      },
    },
    {
      name: 'Baraka Demo',
      initials: 'BD',
      neighborhood: 'Westlands',
      coords: { lat: -1.2662, lng: 36.8055 },
      topic: 'Co-working',
      tags: ['Demo profile', 'Coworking', 'Cafes'],
      detailInterests: ['Coworking spaces', 'Startup meetups', 'Laptop work'],
      nextTime: 'Today · 2:00 PM',
      defaultSpot: 'Demo Hub Cafe, Westlands',
      spots: [
        { name: 'Demo Hub Cafe', address: 'Westlands, Nairobi' },
        { name: 'Demo Terrace Workspace', address: 'Parklands, Nairobi' },
      ],
      cardBio:
        'Demo profile for local and staging previews: freelance writer who hosts quiet co-working cafe sessions.',
      fullBio:
        'Synthetic demo profile used only for local, CI, and staging previews. It supports co-working activity previews, laptop cafe cards, and join/waitlist UI checks without representing a real person.',
      table: {
        title: 'Demo Coworking & Laptop Focus Session',
        placeName: 'Demo Hub Cafe',
        city: 'Nairobi',
        area: 'Westlands',
        address: 'Waiyaki Way, Westlands, Nairobi',
        coords: { lat: -1.267, lng: 36.806 },
        category: 'Cafes & Chai',
        schedule: 'Tomorrow, 2:00 PM',
        description:
          'Demo co-working focus session at a cafe with laptop tables and plenty of plugs for staging previews.',
        whyVisit: 'Calm upstairs room, good coffee, and strong wifi for testing coworking table details.',
        highlights: ['Coworking', 'Laptop tables', 'Quiet room'],
        bestTime: 'Afternoon (1:00 PM – 5:00 PM)',
        entryInfo: 'Demo entry · order a drink to join',
        priceTier: 'Common',
      },
    },
  ];
}

function buildNeighborRow(person, index, now) {
  const hour = 9 + (index % 4) * 2;
  const minute = index % 2 === 0 ? 30 : 0;
  const daysAhead = index < 4 ? 0 : 1;
  const nextSlot = futureNairobiSlot(now, daysAhead, hour, minute);
  const nextIso = nextSlot.toISOString();
  const nextEndsIso = new Date(nextSlot.getTime() + 60 * 60 * 1000).toISOString();
  const secondDaysAhead = 2 + (index % 3);
  const secondSlot = futureNairobiSlot(now, secondDaysAhead, 16, 0);
  const memberSince = new Date(now.getTime() - (30 + index * 7) * DAY_MS).toISOString();
  const indexLabel = pad(index + 1);
  return {
    id: `demo-neighbor-${indexLabel}`,
    demoEmail: `demo-neighbor-${indexLabel}@example.com`,
    name: person.name,
    initials: person.initials,
    avatar_url: null,
    neighborhood: person.neighborhood,
    coords: person.coords,
    distance_label: `${person.neighborhood} · demo`,
    member_since: `${person.neighborhood} · ${new Date(memberSince).toLocaleString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' })}`,
    member_since_iso: memberSince,
    status: 'active',
    status_label: 'Free today',
    free_today: true,
    card_bio: person.cardBio,
    full_bio: person.fullBio,
    tags: person.tags,
    detail_interests: person.detailInterests,
    topics: [person.topic],
    next_time: slotLabel(now, daysAhead, hour, minute),
    next_time_iso: nextIso,
    starts_at: nextIso,
    ends_at: nextEndsIso,
    timezone: 'Africa/Nairobi',
    default_spot: person.defaultSpot,
    open_times: [
      { iso: nextIso, slot: slotLabel(now, daysAhead, hour, minute), duration: '1 hr' },
      { iso: secondSlot.toISOString(), slot: slotLabel(now, secondDaysAhead, 16, 0), duration: '1 hr' },
    ],
    availability: {
      mode: 'slots',
      recurrence: 'weekly',
      timezone: 'Africa/Nairobi',
      slots: [
        availabilitySlot(now, daysAhead, hour, minute, '1 hr'),
        availabilitySlot(now, secondDaysAhead, 16, 0, '1 hr'),
      ],
    },
    favorite_spots: person.spots,
  };
}

function buildOpenTableRow(person, index, now) {
  const daysAhead = 1 + (index % 3);
  const hour = 10 + (index % 5);
  const scheduleLabel = slotLabel(now, daysAhead, hour, 0);
  const starts = futureNairobiSlot(now, daysAhead, hour, 0);
  const ends = new Date(starts.getTime() + 2 * 60 * 60 * 1000);
  const indexLabel = pad(index + 1);
  return {
    id: `demo-table-${indexLabel}`,
    demoEmail: `demo-neighbor-${indexLabel}@example.com`,
    title: person.table.title,
    place_name: person.table.placeName,
    city: person.table.city,
    area: person.table.area,
    address: person.table.address,
    coords: person.table.coords,
    category: person.table.category,
    location_and_time: `${person.table.placeName}, ${person.table.area} · ${scheduleLabel}`,
    schedule: scheduleLabel,
    schedule_iso: starts.toISOString(),
    starts_at: starts.toISOString(),
    ends_at: ends.toISOString(),
    timezone: 'Africa/Nairobi',
    going_count: `${1 + (index % 3)} going`,
    going_num: 1 + (index % 3),
    capacity: 6 + (index % 4),
    entry_fee_kes: index % 2 === 0 ? 0 : 200,
    image_url: null,
    description: person.table.description,
    why_visit: person.table.whyVisit,
    highlights: person.table.highlights,
    best_time: person.table.bestTime,
    entry_info: person.table.entryInfo,
    host_name: `${person.name} (host)`,
    price_tier: person.table.priceTier,
    contact_method: null,
    contact_detail: null,
    contact_verify_note: 'Demo venue for local/CI/staging previews only.',
    kids_allowed: null,
    family_friendly: null,
    safe_environment: null,
    kids_verify_note: null,
    place_source: null,
    place_source_id: null,
    status: 'open',
  };
}

export function buildDemoDataset(now = new Date()) {
  const people = buildUserDataset();
  const neighbors = people.map((person, index) => buildNeighborRow(person, index, now));
  const openTables = people.map((person, index) => buildOpenTableRow(person, index, now));
  return {
    users: neighbors.map((row) => ({ email: row.demoEmail, fullName: row.name })),
    neighbors,
    openTables,
  };
}

function tableMatches(table, keywords) {
  const hay = `${table.title} ${table.category} ${table.description} ${table.highlights.join(' ')}`.toLowerCase();
  return keywords.some((kw) => hay.includes(kw.toLowerCase()));
}

function neighborMatches(neighbor, topic) {
  const lower = topic.toLowerCase();
  return (
    neighbor.topics.some((tp) => tp.toLowerCase() === lower) ||
    neighbor.tags.some((tag) => tag.toLowerCase().includes(lower))
  );
}

export function analyzeActivityCoverage(dataset) {
  return DEMO_ACTIVITY_MATCHERS.map((matcher) => ({
    slug: matcher.slug,
    neighbors: dataset.neighbors.filter((n) => neighborMatches(n, matcher.topic)).length,
    tables: dataset.openTables.filter((t) => tableMatches(t, matcher.tableKeywords)).length,
  }));
}

const ALLOWED_TABLE_CATEGORIES = new Set([
  'Cafes & Chai',
  'Parks & Trails',
  'Markets & Music',
  'Lakeside & Coast',
  'Culture & Heritage',
]);
const ALLOWED_PRICE_TIERS = new Set(['Cheap', 'Common', 'High-end']);
const ALLOWED_TABLE_STATUSES = new Set(['open', 'full', 'cancelled']);
const ALLOWED_NEIGHBOR_STATUSES = new Set(['active', 'paused']);

function requireTextLength(value, min, max, label) {
  const length = typeof value === 'string' ? value.trim().length : 0;
  if (length < min || length > max) {
    fail(`${label} must be ${min}-${max} characters (got ${length}).`);
  }
}

function requireDate(value, label) {
  const ms = typeof value === 'string' ? Date.parse(value) : NaN;
  if (!Number.isFinite(ms)) fail(`${label} must be a valid ISO timestamp.`);
  return ms;
}

export function assertDemoDataset(dataset) {
  if (dataset.neighbors.length < 5 || dataset.neighbors.length > 10) {
    fail('Demo dataset must contain 5-10 neighbours.');
  }
  if (dataset.openTables.length < 5 || dataset.openTables.length > 10) {
    fail('Demo dataset must contain 5-10 open tables.');
  }
  const ids = new Set();
  const emails = new Set();
  const emailFor = (row) => {
    if (typeof row.demoEmail !== 'string' || !row.demoEmail.endsWith('@example.com')) {
      fail(`Demo email must be a synthetic @example.com address (got ${row.demoEmail}).`);
    }
    return row.demoEmail.toLowerCase();
  };
  for (const row of [...dataset.neighbors, ...dataset.openTables]) {
    if (!row.id.startsWith('demo-')) fail(`Demo record id must start with demo- (got ${row.id}).`);
    if (ids.has(row.id)) fail(`Duplicate demo id: ${row.id}`);
    ids.add(row.id);
    emails.add(emailFor(row));
  }
  const userEmails = new Set();
  for (const user of dataset.users ?? []) {
    const email = String(user.email ?? '').toLowerCase();
    if (!email.endsWith('@example.com')) {
      fail(`Demo auth user email must be a synthetic @example.com address (got ${user.email}).`);
    }
    if (userEmails.has(email)) fail(`Duplicate demo auth user email: ${email}`);
    userEmails.add(email);
  }
  for (const email of userEmails) {
    if (!emails.has(email)) fail(`Demo auth user has no demo records: ${email}`);
  }
  for (const email of emails) {
    if (!userEmails.has(email)) fail(`Demo record has no matching demo auth user: ${email}`);
  }
  for (const neighbor of dataset.neighbors) {
    requireTextLength(neighbor.name, 2, 80, `${neighbor.id}.name`);
    requireTextLength(neighbor.neighborhood, 2, 80, `${neighbor.id}.neighborhood`);
    requireTextLength(neighbor.card_bio, 20, 300, `${neighbor.id}.card_bio`);
    requireTextLength(neighbor.full_bio, 20, 1200, `${neighbor.id}.full_bio`);
    requireTextLength(neighbor.default_spot, 2, 120, `${neighbor.id}.default_spot`);
    if (!ALLOWED_NEIGHBOR_STATUSES.has(neighbor.status)) {
      fail(`${neighbor.id}.status must be active or paused.`);
    }
    const start = requireDate(neighbor.next_time_iso, `${neighbor.id}.next_time_iso`);
    const end = requireDate(neighbor.ends_at, `${neighbor.id}.ends_at`);
    if (!(end > start)) fail(`${neighbor.id}.ends_at must be after next_time_iso.`);
  }
  for (const table of dataset.openTables) {
    requireTextLength(table.title, 3, 120, `${table.id}.title`);
    requireTextLength(table.place_name, 2, 120, `${table.id}.place_name`);
    requireTextLength(table.description, 10, 2000, `${table.id}.description`);
    if (!ALLOWED_TABLE_CATEGORIES.has(table.category)) {
      fail(`${table.id}.category is not a schema category: ${table.category}`);
    }
    if (table.price_tier != null && !ALLOWED_PRICE_TIERS.has(table.price_tier)) {
      fail(`${table.id}.price_tier is invalid: ${table.price_tier}`);
    }
    if (!ALLOWED_TABLE_STATUSES.has(table.status)) {
      fail(`${table.id}.status is invalid: ${table.status}`);
    }
    if (!Number.isInteger(table.capacity) || table.capacity < 1 || table.capacity > 500) {
      fail(`${table.id}.capacity must be an integer between 1 and 500.`);
    }
    if (!Number.isInteger(table.entry_fee_kes) || table.entry_fee_kes < 0) {
      fail(`${table.id}.entry_fee_kes must be a non-negative integer.`);
    }
    const start = requireDate(table.starts_at, `${table.id}.starts_at`);
    const end = requireDate(table.ends_at, `${table.id}.ends_at`);
    if (!(end > start)) fail(`${table.id}.ends_at must be after starts_at.`);
  }
  const coverage = analyzeActivityCoverage(dataset);
  const uncovered = coverage.filter((item) => item.neighbors === 0 || item.tables === 0);
  if (uncovered.length > 0) {
    fail(`Demo dataset does not cover activities: ${uncovered.map((item) => item.slug).join(', ')}`);
  }
  return coverage;
}

function stripDemoEmail(row) {
  const { demoEmail, ...rest } = row;
  return rest;
}

export function hydrateRows(dataset, userIdByEmail) {
  const neighbors = dataset.neighbors.map((row) => {
    const userId = userIdByEmail.get(row.demoEmail);
    if (!userId) fail(`No demo auth user for ${row.demoEmail}`);
    return { ...stripDemoEmail(row), user_id: userId };
  });
  const openTables = dataset.openTables.map((row) => {
    const userId = userIdByEmail.get(row.demoEmail);
    if (!userId) fail(`No demo auth user for ${row.demoEmail}`);
    return { ...stripDemoEmail(row), user_id: userId };
  });
  return { neighbors, openTables };
}

async function listAllUsers(supabase) {
  const byEmail = new Map();
  let page = 1;
  const perPage = 1000;
  for (;;) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage });
    if (error) fail(`Could not list auth users: ${error.message}`);
    const users = data?.users ?? [];
    for (const user of users) {
      if (user.email) byEmail.set(user.email.toLowerCase(), user);
    }
    if (users.length < perPage) break;
    page += 1;
    if (page > 100) fail('Stopped paginating auth users after 100 pages.');
  }
  return byEmail;
}

export async function ensureDemoUsers(supabase, dataset, { now = new Date() } = {}) {
  const existing = await listAllUsers(supabase);
  const ids = new Map();
  let created = 0;
  for (const user of dataset.users) {
    const email = user.email.toLowerCase();
    let record = existing.get(email);
    if (!record) {
      const { data, error } = await supabase.auth.admin.createUser({
        email,
        password: `Demo-${randomUUID()}-Aa1!`,
        email_confirm: true,
        user_metadata: {
          full_name: user.fullName,
          birth_date: '1990-01-01',
          age_18_plus: true,
          demo_data: true,
          seeded_by: 'seed-demo',
        },
      });
      if (error || !data?.user) {
        fail(`Could not create demo auth user #${ids.size + 1}: ${error?.message ?? 'no user returned'}`);
      }
      record = data.user;
      created += 1;
    }
    if (!record.email_confirmed_at) {
      const { error } = await supabase.auth.admin.updateUserById(record.id, {
        email_confirm: true,
        user_metadata: {
          full_name: user.fullName,
          birth_date: '1990-01-01',
          age_18_plus: true,
          demo_data: true,
          seeded_by: 'seed-demo',
        },
      });
      if (error) fail(`Could not confirm demo auth user #${ids.size + 1}: ${error.message}`);
    }
    ids.set(email, record.id);
  }
  return { ids, created, total: dataset.users.length, now };
}

export function validateSeedEnv(env = process.env) {
  if (env.ALLOW_DEMO_SEED !== '1') {
    fail('Refusing to run. Set ALLOW_DEMO_SEED=1 for local, CI, or staging demo data only.');
  }
  if (!ALLOWED_DEMO_ENVS.includes(env.DEMO_ENV)) {
    fail('Set DEMO_ENV=local, ci, or staging. Production is never allowed.');
  }
}

export async function main({ env = process.env, now = new Date() } = {}) {
  validateSeedEnv(env);
  const dryRun = env.DRY_RUN === '1';
  const dataset = buildDemoDataset(now);
  const coverage = assertDemoDataset(dataset);

  if (dryRun) {
    console.log(
      `Validated ${dataset.neighbors.length} demo neighbours and ${dataset.openTables.length} open tables ` +
        `covering activities: ${coverage.map((item) => item.slug).join(', ')} (dry run, no write).`,
    );
    return { dataset, coverage };
  }

  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) fail('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for a real demo seed.');
  assertSafeDemoTarget({ url, env: env.DEMO_ENV, stagingRef: env.STAGING_SUPABASE_PROJECT_REF });

  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const { ids } = await ensureDemoUsers(supabase, dataset, { now });
  const rows = hydrateRows(dataset, ids);

  const neighborResult = await supabase
    .from('neighbors')
    .upsert(rows.neighbors, { onConflict: 'id' });
  if (neighborResult.error) fail(`neighbors upsert failed: ${neighborResult.error.message}`);

  const tableResult = await supabase
    .from('open_tables')
    .upsert(rows.openTables, { onConflict: 'id' });
  if (tableResult.error) fail(`open_tables upsert failed: ${tableResult.error.message}`);

  console.log(
    `Seeded ${rows.neighbors.length} demo neighbours and ${rows.openTables.length} demo open tables ` +
      `on ${env.DEMO_ENV} (activities: ${coverage.map((item) => item.slug).join(', ')}).`,
  );
  return { dataset, rows, coverage };
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isDirectRun) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
