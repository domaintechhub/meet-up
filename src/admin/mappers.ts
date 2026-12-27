import type {
  ContactMethodType,
  FamilyFriendlyStatus,
  KenyanCity,
  KidsAllowedStatus,
  PlaceCategory,
  PriceTier,
  SafeEnvironmentStatus,
} from '../types';
import type {
  AdminAuditLogEntry,
  AdminBlockedNeighbor,
  AdminFavorite,
  AdminMeetupRequest,
  AdminMeetupRequestFormInput,
  AdminNeighbor,
  AdminNeighborFormInput,
  AdminOpenTable,
  AdminOpenTableFormInput,
  AdminSafetyReport,
  AdminSafetyReportFormInput,
  AdminTableRsvp,
  DbAdminAuditLogRow,
  DbBlockedNeighborRow,
  DbFavoriteRow,
  DbMeetupRequestRow,
  DbNeighborContactRow,
  DbNeighborRow,
  DbOpenTableRow,
  DbSafetyReportRow,
  DbTableRsvpRow,
} from './types';

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item)).filter((item) => item.trim().length > 0);
}

export function mapDbRowToAdminNeighbor(
  row: DbNeighborRow,
  contact?: DbNeighborContactRow | null,
): AdminNeighbor {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    initials: row.initials ?? undefined,
    avatarUrl: row.avatar_url ?? undefined,
    neighborhood: row.neighborhood,
    coords: row.coords ?? undefined,
    distanceLabel: row.distance_label,
    memberSince: row.member_since,
    memberSinceIso: row.member_since_iso,
    createdAtIso: row.created_at,
    updatedAtIso: row.updated_at,
    status: row.status,
    statusLabel: row.status_label,
    freeToday: Boolean(row.free_today),
    cardBio: row.card_bio,
    fullBio: row.full_bio,
    tags: asStringArray(row.tags),
    detailInterests: asStringArray(row.detail_interests),
    topics: asStringArray(row.topics),
    nextTime: row.next_time,
    nextTimeIso: row.next_time_iso,
    defaultSpot: row.default_spot,
    openTimes: Array.isArray(row.open_times) ? row.open_times : [],
    favoriteSpots: Array.isArray(row.favorite_spots) ? row.favorite_spots : [],
    isOwnPost: false,
    contactEmail: contact?.contact_email ?? undefined,
    contactPhone: contact?.contact_phone ?? undefined,
  };
}

export function mapAdminNeighborToDbInsert(
  input: AdminNeighborFormInput,
  id: string,
  userId: string,
): Omit<DbNeighborRow, 'created_at' | 'updated_at'> {
  const nowIso = new Date().toISOString();
  const initials =
    input.initials?.trim() ||
    input.name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') ||
    'TP';

  return {
    id,
    user_id: userId,
    name: input.name.trim(),
    initials,
    avatar_url: input.avatarUrl?.trim() || null,
    neighborhood: input.neighborhood.trim(),
    coords: input.coords ?? null,
    distance_label: input.distanceLabel.trim() || `${input.neighborhood.trim()} · Nearby`,
    member_since: `${input.neighborhood.trim()} · New member`,
    member_since_iso: nowIso,
    status: input.status,
    status_label: input.statusLabel.trim() || (input.freeToday ? 'Free today' : 'Available'),
    free_today: input.freeToday,
    card_bio: input.cardBio.trim(),
    full_bio: input.fullBio.trim() || input.cardBio.trim(),
    tags: input.tags,
    detail_interests: input.detailInterests,
    topics: input.topics,
    next_time: input.nextTime.trim(),
    next_time_iso: input.nextTimeIso || nowIso,
    default_spot: input.defaultSpot.trim(),
    open_times: input.openTimes,
    favorite_spots: input.favoriteSpots,
  };
}

export function mapAdminNeighborToDbUpdate(
  input: AdminNeighborFormInput,
): Partial<Omit<DbNeighborRow, 'id' | 'user_id' | 'created_at' | 'updated_at'>> {
  return {
    name: input.name.trim(),
    initials: input.initials?.trim() || null,
    avatar_url: input.avatarUrl?.trim() || null,
    neighborhood: input.neighborhood.trim(),
    coords: input.coords ?? null,
    distance_label: input.distanceLabel.trim(),
    status: input.status,
    status_label: input.statusLabel.trim(),
    free_today: input.freeToday,
    card_bio: input.cardBio.trim(),
    full_bio: input.fullBio.trim() || input.cardBio.trim(),
    tags: input.tags,
    detail_interests: input.detailInterests,
    topics: input.topics,
    next_time: input.nextTime.trim(),
    next_time_iso: input.nextTimeIso,
    default_spot: input.defaultSpot.trim(),
    open_times: input.openTimes,
    favorite_spots: input.favoriteSpots,
  };
}

export function mapDbRowToAdminOpenTable(row: DbOpenTableRow): AdminOpenTable {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    placeName: row.place_name,
    city: row.city as KenyanCity,
    area: row.area,
    address: row.address,
    coords: row.coords ?? undefined,
    category: row.category as PlaceCategory,
    locationAndTime: row.location_and_time,
    schedule: row.schedule,
    scheduleIso: row.schedule_iso ?? undefined,
    goingCount: row.going_count,
    goingNum: row.going_num,
    capacity: row.capacity ?? undefined,
    entryFeeKes: row.entry_fee_kes ?? 0,
    imageUrl: row.image_url ?? undefined,
    description: row.description,
    whyVisit: row.why_visit,
    highlights: asStringArray(row.highlights),
    bestTime: row.best_time,
    entryInfo: row.entry_info,
    hostName: row.host_name,
    priceTier: (row.price_tier as PriceTier | null) ?? undefined,
    contactMethod: (row.contact_method as ContactMethodType | null) ?? undefined,
    contactDetail: row.contact_detail ?? undefined,
    contactVerifyNote: row.contact_verify_note ?? undefined,
    kidsAllowed: (row.kids_allowed as KidsAllowedStatus | null) ?? undefined,
    familyFriendly: (row.family_friendly as FamilyFriendlyStatus | null) ?? undefined,
    safeEnvironment: (row.safe_environment as SafeEnvironmentStatus | null) ?? undefined,
    kidsVerifyNote: row.kids_verify_note ?? undefined,
    createdAtIso: row.created_at,
    updatedAtIso: row.updated_at,
    status: row.status,
    isOwnTable: false,
  };
}

export function mapAdminOpenTableToDbInsert(
  input: AdminOpenTableFormInput,
  id: string,
  userId: string,
): Omit<DbOpenTableRow, 'created_at' | 'updated_at'> {
  return {
    id,
    user_id: userId,
    title: input.title.trim(),
    place_name: input.placeName.trim(),
    city: input.city,
    area: input.area.trim(),
    address: input.address.trim(),
    coords: input.coords ?? null,
    category: input.category,
    location_and_time:
      input.locationAndTime.trim() || `${input.placeName.trim()} • ${input.schedule.trim()}`,
    schedule: input.schedule.trim(),
    schedule_iso: input.scheduleIso?.trim() || null,
    going_count: input.goingCount.trim() || `${input.goingNum} going`,
    going_num: input.goingNum,
    capacity:
      typeof input.capacity === 'number' &&
      Number.isFinite(input.capacity) &&
      input.capacity >= 1 &&
      input.capacity <= 500
        ? Math.round(input.capacity)
        : null,
    entry_fee_kes: input.entryFeeKes ?? 0,
    image_url: input.imageUrl?.trim() || null,
    description: input.description.trim(),
    why_visit: input.whyVisit.trim() || input.description.trim(),
    highlights: input.highlights,
    best_time: input.bestTime.trim() || 'Open daily',
    entry_info:
      input.entryInfo.trim() ||
      (input.entryFeeKes && input.entryFeeKes > 0 ? `KES ${input.entryFeeKes}` : 'Free entry'),
    host_name: input.hostName.trim(),
    price_tier: input.priceTier ?? null,
    contact_method: input.contactMethod ?? null,
    contact_detail: input.contactDetail?.trim() || null,
    contact_verify_note: input.contactVerifyNote?.trim() || null,
    kids_allowed: input.kidsAllowed ?? null,
    family_friendly: input.familyFriendly ?? null,
    safe_environment: input.safeEnvironment ?? null,
    kids_verify_note: input.kidsVerifyNote?.trim() || null,
    status: input.status,
  };
}

export function mapAdminOpenTableToDbUpdate(
  input: AdminOpenTableFormInput,
): Partial<Omit<DbOpenTableRow, 'id' | 'user_id' | 'created_at' | 'updated_at'>> {
  return {
    title: input.title.trim(),
    place_name: input.placeName.trim(),
    city: input.city,
    area: input.area.trim(),
    address: input.address.trim(),
    coords: input.coords ?? null,
    category: input.category,
    location_and_time:
      input.locationAndTime.trim() || `${input.placeName.trim()} • ${input.schedule.trim()}`,
    schedule: input.schedule.trim(),
    schedule_iso: input.scheduleIso?.trim() || null,
    going_count: input.goingCount.trim() || `${input.goingNum} going`,
    going_num: input.goingNum,
    capacity:
      typeof input.capacity === 'number' &&
      Number.isFinite(input.capacity) &&
      input.capacity >= 1 &&
      input.capacity <= 500
        ? Math.round(input.capacity)
        : null,
    entry_fee_kes: input.entryFeeKes ?? 0,
    image_url: input.imageUrl?.trim() || null,
    description: input.description.trim(),
    why_visit: input.whyVisit.trim(),
    highlights: input.highlights,
    best_time: input.bestTime.trim(),
    entry_info: input.entryInfo.trim(),
    host_name: input.hostName.trim(),
    price_tier: input.priceTier ?? null,
    contact_method: input.contactMethod ?? null,
    contact_detail: input.contactDetail?.trim() || null,
    contact_verify_note: input.contactVerifyNote?.trim() || null,
    kids_allowed: input.kidsAllowed ?? null,
    family_friendly: input.familyFriendly ?? null,
    safe_environment: input.safeEnvironment ?? null,
    kids_verify_note: input.kidsVerifyNote?.trim() || null,
    status: input.status,
  };
}

export function mapDbRowToAdminRsvp(row: DbTableRsvpRow): AdminTableRsvp {
  return {
    id: row.id,
    userId: row.user_id,
    tableId: row.table_id,
    kind: row.kind,
    createdAtIso: row.created_at,
  };
}

export function mapDbRowToAdminMeetupRequest(row: DbMeetupRequestRow): AdminMeetupRequest {
  return {
    id: row.id,
    userId: row.user_id,
    senderUserId: row.user_id,
    recipientUserId: row.recipient_user_id,
    personId: row.person_id,
    personName: row.person_name,
    personAvatarUrl: row.person_avatar_url ?? undefined,
    neighborhood: row.neighborhood,
    spot: row.spot,
    slotLabel: row.slot_label,
    slotIso: row.slot_iso,
    note: row.note,
    status: row.status,
    createdAtIso: row.created_at,
    updatedAtIso: row.updated_at,
  };
}

export function mapAdminMeetupRequestToDbInsert(
  input: AdminMeetupRequestFormInput,
  id: string,
  userId: string,
  recipientUserId: string,
): Omit<DbMeetupRequestRow, 'created_at' | 'updated_at'> {
  return {
    id,
    user_id: userId,
    recipient_user_id: recipientUserId,
    person_id: input.personId.trim(),
    person_name: input.personName.trim(),
    person_avatar_url: input.personAvatarUrl?.trim() || null,
    neighborhood: input.neighborhood.trim(),
    spot: input.spot.trim(),
    slot_label: input.slotLabel.trim(),
    slot_iso: input.slotIso.trim() || new Date().toISOString(),
    note: input.note.trim(),
    status: input.status,
  };
}

export function mapDbRowToAdminFavorite(row: DbFavoriteRow): AdminFavorite {
  return {
    id: row.id,
    userId: row.user_id,
    targetType: row.target_type,
    targetId: row.target_id,
    createdAtIso: row.created_at,
  };
}

export function mapDbRowToAdminBlockedNeighbor(
  row: DbBlockedNeighborRow,
): AdminBlockedNeighbor {
  return {
    id: `${row.user_id}::${row.person_id}`,
    userId: row.user_id,
    personId: row.person_id,
    createdAtIso: row.created_at,
  };
}

export function mapDbRowToAdminSafetyReport(row: DbSafetyReportRow): AdminSafetyReport {
  return {
    id: row.id,
    userId: row.user_id,
    personId: row.person_id,
    personName: row.person_name,
    reason: row.reason,
    note: row.note,
    status: row.status,
    createdAtIso: row.created_at,
    updatedAtIso: row.updated_at,
  };
}

export function mapAdminSafetyReportToDbInsert(
  input: AdminSafetyReportFormInput,
  id: string,
  userId: string,
): Omit<DbSafetyReportRow, 'created_at' | 'updated_at'> {
  return {
    id,
    user_id: userId,
    person_id: input.personId.trim(),
    person_name: input.personName.trim(),
    reason: input.reason.trim(),
    note: input.note.trim(),
    status: input.status,
  };
}

export function mapDbRowToAdminAuditLog(row: DbAdminAuditLogRow): AdminAuditLogEntry {
  return {
    id: row.id,
    adminId: row.admin_id,
    action: row.action,
    tableName: row.table_name,
    rowId: row.row_id,
    details: row.details ?? {},
    createdAtIso: row.created_at,
  };
}

export function escapeCsvCell(value: unknown): string {
  const raw =
    value === null || value === undefined
      ? ''
      : typeof value === 'object'
        ? JSON.stringify(value)
        : String(value);
  // Neutralize spreadsheet formula prefixes, including whitespace-prefixed
  // payloads (=, +, -, @, tab/CR + leading blanks); preserve normal text.
  const safe =
    /^[\s]*[=+\-@]/.test(raw) || /^[\t\r\n ]/.test(raw) || /^[\s]+$/.test(raw)
      ? `'${raw}`
      : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportRowsToCsv<T>(
  filename: string,
  headers: Array<{ label: string; getValue: (row: T) => unknown }>,
  rows: T[],
): void {
  const lines = [
    headers.map((h) => escapeCsvCell(h.label)).join(','),
    ...rows.map((row) => headers.map((h) => escapeCsvCell(h.getValue(row))).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
