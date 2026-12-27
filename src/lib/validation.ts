export function isValidEmail(value: string): boolean {
  const trimmed = value.trim();
  return (
    trimmed.length <= 254 &&
    !/[\s?&#=]/.test(trimmed) &&
    /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed)
  );
}

export function normalizeKenyanPhone(value: string): string | null {
  const cleaned = value.replace(/[\s\-().]/g, '');
  if (/^\+254[17]\d{8}$/.test(cleaned)) {
    return cleaned;
  }
  if (/^254[17]\d{8}$/.test(cleaned)) {
    return `+${cleaned}`;
  }
  if (/^0[17]\d{8}$/.test(cleaned)) {
    return `+254${cleaned.slice(1)}`;
  }
  return null;
}

export function isValidKenyanPhoneOrEmail(value: string): {
  valid: boolean;
  kind?: 'email' | 'phone';
  normalized?: string;
} {
  const trimmed = value.trim();
  if (!trimmed) return { valid: false };
  if (isValidEmail(trimmed)) {
    return { valid: true, kind: 'email', normalized: trimmed.toLowerCase() };
  }
  const phone = normalizeKenyanPhone(trimmed);
  if (phone) {
    return { valid: true, kind: 'phone', normalized: phone };
  }
  return { valid: false };
}

export function sanitizeHttpUrl(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function sanitizeLinkUrl(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (!['http:', 'https:', 'mailto:', 'tel:'].includes(parsed.protocol)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

const PRIVATE_VENUE_EXACT = new Set([
  'home',
  'my home',
  'at home',
  'house',
  'my house',
  'my place',
  'my flat',
  'my apartment',
  'apartment',
  'flat',
  'bedroom',
  'living room',
  'private home',
  'private house',
  'private residence',
  'residence',
  'residential',
  'hostel room',
  'dorm room',
  'bedsitter',
]);

const PRIVATE_VENUE_PATTERNS: ReadonlyArray<RegExp> = [
  /\b(at\s+my\s+home|my\s+home|at\s+home|come\s+over\s+to\s+my|come\s+over)\b/i,
  /\b(my\s+house|my\s+apartment|my\s+flat|my\s+place|my\s+room|private\s+residence|private\s+home|private\s+house)\b/i,
  /\b(apt\.?\s*#?\d+[a-z]?|apartment\s*#?\d+[a-z]?|flat\s*#?\d+[a-z]?|house\s*(no\.?|#)\s*\d+[a-z]?|door\s*#?\d+[a-z]?|bedsitter)\b/i,
  /\b(p\.?o\.?\s*box)\b/i,
];

const NON_VENUE_PLACEHOLDERS = new Set([
  'roysambu location',
  'south b',
  'embakasi village',
  'embakasi',
  'roysambu',
  'south c',
  'location',
  'tbd',
  'anywhere',
  'ask me',
]);

export function isDisallowedPrivateVenue(value?: string | null): boolean {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return false;
  const normalized = trimmed.toLowerCase().replace(/[^\w\s#-]/g, ' ').replace(/\s+/g, ' ').trim();
  if (PRIVATE_VENUE_EXACT.has(normalized)) return true;
  return PRIVATE_VENUE_PATTERNS.some((re) => re.test(trimmed));
}

export function isNonVenuePlaceholder(value?: string | null): boolean {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return false;
  const normalized = trimmed.toLowerCase().replace(/\s+/g, ' ').trim();
  return NON_VENUE_PLACEHOLDERS.has(normalized);
}

export function isPrivateHomeNeighbor(neighbor: {
  defaultSpot?: string | null;
  cardBio?: string | null;
  fullBio?: string | null;
}): boolean {
  if (isDisallowedPrivateVenue(neighbor.defaultSpot)) return true;
  const bio = `${neighbor.cardBio ?? ''} ${neighbor.fullBio ?? ''}`;
  return /\b(at\s+home\s+come\s+over|am\s+at\s+home|come\s+over\s+to\s+my\s+(home|house|place|flat|apartment)|meet\s+at\s+my\s+(home|house|place))\b/i.test(
    bio,
  );
}

export function validateOpenTableInput(input: {
  placeName: string;
  title: string;
  schedule: string;
  description: string;
  entryFeeKes?: string | number;
  hostContact?: string;
  contactDetail?: string;
}): { valid: boolean; error?: string } {
  const placeName = input.placeName.trim();
  const title = input.title.trim();
  const schedule = input.schedule.trim();
  const description = input.description.trim();

  if (!placeName || !title || !schedule || !description) {
    return { valid: false, error: 'Place name, title, schedule, and description are required.' };
  }
  if (isDisallowedPrivateVenue(placeName)) {
    return {
      valid: false,
      error: 'Please choose a named public venue (e.g., a café, library, park, or community space). Homes and private addresses are not allowed.',
    };
  }
  if (isNonVenuePlaceholder(placeName)) {
    return {
      valid: false,
      error: 'Please specify a specific public venue name rather than a general neighborhood or area.',
    };
  }
  if (placeName.length < 2 || placeName.length > 120) {
    return { valid: false, error: 'Place name must be between 2 and 120 characters.' };
  }
  if (title.length < 3 || title.length > 120) {
    return { valid: false, error: 'Table title must be between 3 and 120 characters.' };
  }
  if (description.length < 10 || description.length > 2000) {
    return { valid: false, error: 'Description must be between 10 and 2000 characters.' };
  }
  if (input.entryFeeKes !== undefined && input.entryFeeKes !== '') {
    const parsed = typeof input.entryFeeKes === 'number' ? input.entryFeeKes : Number(input.entryFeeKes);
    if (!Number.isFinite(parsed) || parsed < 0) {
      return { valid: false, error: 'Entry fee must be 0 or greater.' };
    }
  }
  if (input.hostContact !== undefined && input.hostContact.trim() !== '') {
    const contactCheck = isValidKenyanPhoneOrEmail(input.hostContact);
    if (!contactCheck.valid) {
      return { valid: false, error: 'Host contact must be a valid email or Kenyan phone number.' };
    }
  }
  if (input.contactDetail !== undefined && input.contactDetail.trim() !== '') {
    if (!sanitizeHttpUrl(input.contactDetail)) {
      return { valid: false, error: 'Please enter a valid website link starting with https:// or http://.' };
    }
  }
  return { valid: true };
}

export function validateMeetupRequestInput(input: {
  personId: string;
  spot: string;
  slotLabel: string;
  note: string;
  senderContact?: string;
}): { valid: boolean; error?: string } {
  const spot = input.spot.trim();
  const note = input.note.trim();
  if (!input.personId.trim() || !spot || !input.slotLabel.trim()) {
    return { valid: false, error: 'Neighbor, spot, and time slot are required.' };
  }
  if (isDisallowedPrivateVenue(spot)) {
    return {
      valid: false,
      error: 'Meetups must take place at a named public venue such as a café, park, or library, never a private home or residential address.',
    };
  }
  if (spot.length < 2 || spot.length > 120) {
    return { valid: false, error: 'Preferred spot must be between 2 and 120 characters.' };
  }
  if (note.length < 5 || note.length > 500) {
    return { valid: false, error: 'Please write an intro note between 5 and 500 characters.' };
  }
  if (input.senderContact !== undefined && input.senderContact.trim() !== '') {
    const contactCheck = isValidKenyanPhoneOrEmail(input.senderContact);
    if (!contactCheck.valid) {
      return { valid: false, error: 'Contact must be a valid email or Kenyan phone number.' };
    }
  }
  return { valid: true };
}

export function validateSafetyReportInput(input: {
  reason: string;
  note?: string;
  reporterEmail?: string;
}): { valid: boolean; error?: string } {
  const reason = input.reason.trim();
  if (reason.length < 3 || reason.length > 120) {
    return { valid: false, error: 'Please select a reason.' };
  }
  if (input.note && input.note.length > 1000) {
    return { valid: false, error: 'Report details must be 1000 characters or fewer.' };
  }
  if (input.reporterEmail !== undefined && input.reporterEmail.trim() !== '') {
    if (!isValidEmail(input.reporterEmail)) {
      return { valid: false, error: 'Reporter email is invalid.' };
    }
  }
  return { valid: true };
}

export function formatSupabaseMutationError(err: unknown, fallback: string): string {
  const raw =
    err && typeof err === 'object' && 'message' in err
      ? String((err as { message: unknown }).message)
      : err instanceof Error
        ? err.message
        : fallback;

  if (raw.includes('EMAIL_NOT_VERIFIED')) {
    return 'Please verify your email address before posting or sending requests.';
  }
  if (raw.includes('RATE_LIMIT:')) {
    return raw.replace(/^.*RATE_LIMIT:\s*/i, '').trim();
  }
  if (raw.includes('idx_meetup_requests_unique_pending')) {
    return 'You already have a pending meetup request with this neighbor.';
  }
  if (raw.includes('chk_meetup_requests_no_self')) {
    return 'You cannot send a meetup request to your own neighbor card.';
  }
  if (raw.includes('row-level security')) {
    return 'Please sign in with a verified account to perform this action.';
  }
  if (raw.includes('chk_')) {
    const constraintMessages: ReadonlyArray<[string, string]> = [
      [
        'chk_neighbors_card_bio_len',
        'Your intro bio did not meet the required length. Try writing 20–280 characters and try again.',
      ],
      [
        'chk_neighbors_full_bio_len',
        'Your intro bio did not meet the required length. Try writing 20–280 characters and try again.',
      ],
      ['chk_neighbors_name_len', 'Your name must be between 2 and 80 characters.'],
      ['chk_neighbors_neighborhood_len', 'Your neighborhood must be between 2 and 80 characters.'],
      [
        'chk_neighbors_default_spot_len',
        'Your preferred public spot must be between 2 and 120 characters.',
      ],
      [
        'chk_neighbors_availability_slots_max',
        'Please pick up to 7 valid availability slots.',
      ],
      ['chk_neighbors_ends_after_starts', 'End time must be after start time.'],
      ['chk_neighbor_contacts_email', 'Please enter a valid email address.'],
      [
        'chk_neighbor_contacts_phone',
        'Please enter a valid Kenyan phone number (+254..., 07xx..., or 01xx...).',
      ],
      [
        'chk_neighbor_contacts_at_least_one',
        'Please provide an email address or Kenyan phone number.',
      ],
      ['chk_open_tables_title_len', 'Table title must be between 3 and 120 characters.'],
      ['chk_open_tables_place_name_len', 'Place name must be between 2 and 120 characters.'],
      ['chk_open_tables_description_len', 'Description must be between 10 and 2000 characters.'],
      ['chk_open_tables_why_visit_len', 'Why-visit summary must be 1000 characters or fewer.'],
      ['chk_open_tables_entry_fee', 'Entry fee must be 0 or greater.'],
      ['chk_open_tables_capacity', 'Estimated capacity must be between 1 and 500 people.'],
      ['chk_open_tables_price_tier', 'Price tier must be Cheap, Common, or High-end.'],
      ['chk_open_tables_category', 'Please select a valid venue category.'],
      [
        'chk_open_tables_contact_detail_url',
        'Website link must start with https:// or http://.',
      ],
      ['chk_open_tables_city_len', 'City must be between 1 and 120 characters.'],
      ['chk_open_tables_area_len', 'Area must be between 1 and 120 characters.'],
      ['chk_open_tables_address_len', 'Address must be between 1 and 240 characters.'],
      [
        'chk_open_tables_location_and_time_len',
        'Location and time summary must be 500 characters or fewer.',
      ],
      ['chk_open_tables_schedule_len', 'Schedule must be between 1 and 240 characters.'],
      ['chk_open_tables_host_name_len', 'Host name must be between 1 and 120 characters.'],
      ['chk_open_tables_best_time_len', 'Best time must be 240 characters or fewer.'],
      ['chk_open_tables_entry_info_len', 'Entry info must be 500 characters or fewer.'],
      ['chk_open_tables_timezone_len', 'Timezone must be between 1 and 80 characters.'],
      ['chk_open_tables_ends_after_starts', 'End time must be after start time.'],
      ['chk_open_tables_place_source', 'Invalid place source.'],
      ['chk_open_tables_status_values', 'Invalid table status.'],
      ['chk_meetup_requests_note_len', 'Please write an intro note between 5 and 500 characters.'],
      ['chk_meetup_requests_spot_len', 'Preferred spot must be between 2 and 120 characters.'],
      ['chk_safety_reports_reason_len', 'Please select a valid reason (3–120 characters).'],
      ['chk_safety_reports_note_len', 'Report details must be 1000 characters or fewer.'],
      [
        'chk_safety_reports_person_name_len',
        'Reported person name did not meet the required length.',
      ],
    ];
    for (const [constraint, message] of constraintMessages) {
      if (raw.includes(constraint)) {
        return message;
      }
    }
    return 'One or more fields did not meet the required format or length.';
  }
  return raw || fallback;
}
