import type {
  ContactMethodType,
  FamilyFriendlyStatus,
  KidsAllowedStatus,
  OpenTable,
  PriceTier,
  SafeEnvironmentStatus,
} from '../types';

export type KidsFilterOption = 'all' | 'kids-yes' | 'family-friendly' | 'clear-rules';
export type TierFilterOption = 'all' | PriceTier;

export function sanitizeExternalUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function formatDomainLabel(urlString: string): string {
  try {
    const host = new URL(urlString).hostname.replace(/^www\./, '');
    return host;
  } catch {
    return urlString;
  }
}

export function formatPriceTierLabel(tier?: PriceTier): string | null {
  if (!tier) return null;
  switch (tier) {
    case 'Cheap':
      return 'Budget';
    case 'Common':
      return 'Mid-range';
    case 'High-end':
      return 'Upscale';
  }
}

export function formatKidsAllowedShort(status?: KidsAllowedStatus): string | null {
  if (!status) return null;
  switch (status) {
    case 'Yes':
      return 'Meetups & friendly';
    case 'Yes, with supervision + safety rules':
      return 'Meetups (venue rules)';
    case 'Likely':
      return 'Likely friendly & couples';
    case 'Likely, but unsupervised public; verify':
      return 'Public place';
    case 'Verify':
      return 'Verify meetup vibe';
  }
}

export function formatKidsAllowedDetail(status?: KidsAllowedStatus): string {
  if (!status) return 'Check current venue policy on arrival';
  switch (status) {
    case 'Yes':
      return 'Yes, well-suited for meetups and small groups';
    case 'Yes, with supervision + safety rules':
      return 'Yes, with venue rules and host coordination';
    case 'Likely':
      return 'Likely welcoming for meetups (confirm seating before visiting)';
    case 'Likely, but unsupervised public; verify':
      return 'Open public place (coordinate meeting spot ahead)';
    case 'Verify':
      return 'Confirm meetup suitability locally before visiting';
  }
}

export function formatFamilyEnvDetail(status?: FamilyFriendlyStatus): string {
  if (!status) return 'Confirm friendly or couples seating ahead of visit';
  switch (status) {
    case 'Yes':
      return 'Yes, welcoming for friendly hangouts and couples';
    case 'Yes (family); verify':
      return 'Welcoming for friendly hangouts & couples (confirm seating)';
    case 'Likely':
      return 'Likely comfortable for friendly meetups and couples';
    case 'Likely (with supervision)':
      return 'Likely suitable with light coordination';
    case 'Limited':
      return 'Limited seating or informal street setup';
    case 'Verify':
      return 'Confirm friendly & couples suitability before heading out';
  }
}

export function formatSafeEnvDetail(status?: SafeEnvironmentStatus): string {
  if (!status) return 'Standard public awareness recommended';
  switch (status) {
    case 'Yes (clear rules; verify)':
      return 'Clear venue rules and structured entry';
    case 'Yes (rules; verify)':
      return 'Managed site with safety rules (confirm current guidelines)';
    case 'Verify; public space':
      return 'Open public space (stay in busy, well-lit areas)';
    case 'Likely':
      return 'Generally calm, structured environment';
    case 'Limited (informal; cash; verify)':
      return 'Informal stall or street setting (carry small cash and verify)';
    case 'Verify':
      return 'Confirm local conditions on arrival';
  }
}

export function formatContactMethodShort(method?: ContactMethodType, detail?: string): string | null {
  if (detail) {
    const clean = sanitizeExternalUrl(detail);
    if (clean) return `Official site (${formatDomainLabel(clean)})`;
  }
  if (!method) return null;
  switch (method) {
    case 'Email + Website + Phone':
      return 'Email, site & phone';
    case 'Website + Phone':
      return 'Website & phone';
    case 'In-person / Phone (WhatsApp common)':
      return 'In-person / WhatsApp';
    case 'In-person / no official contact; verify':
      return 'Walk-in';
    case 'Unknown / verify':
      return 'Confirm contact locally';
  }
}

export function formatContactMethodDetail(method?: ContactMethodType): string {
  if (!method) return 'Confirm local contact details before visiting';
  switch (method) {
    case 'Email + Website + Phone':
      return 'Email, official website, and phone';
    case 'Website + Phone':
      return 'Website and phone inquiry';
    case 'In-person / Phone (WhatsApp common)':
      return 'In-person or local phone / WhatsApp';
    case 'In-person / no official contact; verify':
      return 'Walk-in (no official contact listed; verify locally)';
    case 'Unknown / verify':
      return 'Not listed (check venue social pages or WhatsApp locally)';
  }
}

export function matchesKidsFilter(table: OpenTable, filter: KidsFilterOption): boolean {
  if (filter === 'all') return true;
  if (filter === 'kids-yes') {
    return (
      table.kidsAllowed === 'Yes' ||
      table.kidsAllowed === 'Yes, with supervision + safety rules'
    );
  }
  if (filter === 'family-friendly') {
    return (
      table.familyFriendly === 'Yes' ||
      table.familyFriendly === 'Yes (family); verify' ||
      table.familyFriendly === 'Likely (with supervision)'
    );
  }
  if (filter === 'clear-rules') {
    return (
      table.safeEnvironment === 'Yes (clear rules; verify)' ||
      table.safeEnvironment === 'Yes (rules; verify)'
    );
  }
  return true;
}

export function hasOfficialContactInfo(table: OpenTable): boolean {
  return Boolean(
    sanitizeExternalUrl(table.contactDetail) ||
      table.contactMethod === 'Website + Phone' ||
      table.contactMethod === 'Email + Website + Phone',
  );
}

const DAY_LABELS: Record<string, string> = {
  mo: 'Mon',
  tu: 'Tue',
  we: 'Wed',
  th: 'Thu',
  fr: 'Fri',
  sa: 'Sat',
  su: 'Sun',
};

function trimLeadingZeroHour(time: string): string {
  return time.replace(/^0(\d:\d{2})$/, '$1');
}

export function formatOpeningHoursHuman(raw?: string | null): string {
  if (!raw) return '';
  let text = raw.trim().replace(/^hours\s*:\s*/i, '');
  if (!text) return '';
  if (/^24\/7$/i.test(text)) return 'Open 24 hours';

  // Convert patterns like "Mo-Su 08:00-22:00" -> "Open daily 8:00–22:00"
  const dailyMatch = text.match(/^mo\s*-\s*su\s+(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})$/i);
  if (dailyMatch) {
    return `Open daily ${trimLeadingZeroHour(dailyMatch[1])}–${trimLeadingZeroHour(dailyMatch[2])}`;
  }

  return text
    .split(';')
    .map((segment) => {
      const s = segment.trim();
      if (!s) return '';
      if (/^24\/7$/i.test(s)) return 'Open 24 hours';
      return s
        .replace(
          /\b(Mo|Tu|We|Th|Fr|Sa|Su)\s*-\s*(Mo|Tu|We|Th|Fr|Sa|Su)\b/gi,
          (_m, d1: string, d2: string) => {
            const k1 = d1.toLowerCase();
            const k2 = d2.toLowerCase();
            if (k1 === 'mo' && k2 === 'su') return 'Open daily';
            return `${DAY_LABELS[k1] ?? d1}–${DAY_LABELS[k2] ?? d2}`;
          },
        )
        .replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su)\b/gi, (d) => DAY_LABELS[d.toLowerCase()] ?? d)
        .replace(/(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/g, (_m, a: string, b: string) => {
          return `${trimLeadingZeroHour(a)}–${trimLeadingZeroHour(b)}`;
        });
    })
    .filter(Boolean)
    .join(', ');
}

export function stripNominatimDisplayName(raw?: string | null, placeName?: string): string {
  if (!raw) return '';
  let text = raw.trim();

  // Rewrite "Java House (Java House, Airport North Road, ..., 00501, Kenya)" -> "Java House, Airport North Road"
  text = text.replace(/\(([^()]{18,})\)/g, (match, inner: string) => {
    const parts = inner
      .split(',')
      .map((p) => p.trim())
      .filter((p) => p && !/^kenya$/i.test(p) && !/^\d{4,6}$/.test(p));
    if (parts.length <= 2) return match;
    const cleanName = (placeName ?? '').trim().toLowerCase();
    const filtered = parts.filter((p) => p.toLowerCase() !== cleanName);
    const shortArea = filtered.slice(0, 2).join(', ');
    return shortArea ? `, ${shortArea}` : '';
  });

  // Clean trailing ", 00501, Kenya" or ", Kenya"
  text = text
    .replace(/,\s*\d{4,6}\s*,\s*Kenya\b/gi, '')
    .replace(/,\s*Kenya\b/gi, '')
    .replace(/Hours:\s*([^)]+)/gi, (_m, h: string) => formatOpeningHoursHuman(h))
    .replace(/\s{2,}/g, ' ')
    .trim();

  // Deduplicate repeated segments like "Popo Road, Popo Road, Nairobi"
  const seen = new Set<string>();
  const deduped = text
    .split(',')
    .map((part) => part.trim())
    .filter((part) => {
      if (!part) return false;
      const key = part.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

  return deduped.length > 0 ? deduped.join(', ') : text;
}

export function isOsmSuggestedPlace(table: {
  id?: string;
  placeSource?: string;
  hostName?: string;
}): boolean {
  const source = (table.placeSource ?? '').toLowerCase();
  const host = (table.hostName ?? '').trim().toLowerCase();
  const id = (table.id ?? '').toLowerCase();
  return (
    source === 'osm' ||
    source === 'google' ||
    host === 'local open table' ||
    host === 'suggested public place' ||
    id.startsWith('nearby-osm-') ||
    id.startsWith('nearby-google-')
  );
}

/** Ensures non-hosted OSM-imported rows never present themselves as hosted community events. */
export function getHonestPlaceDescription(
  table: {
    id?: string;
    placeSource?: string;
    hostName?: string;
    placeName?: string;
    area?: string;
    city?: string;
    description?: string;
  },
  fallbackText?: string,
): string {
  const raw = (fallbackText ?? table.description ?? '').trim();
  if (!isOsmSuggestedPlace(table)) return raw;
  if (!raw || /hosted\s+(near\s+you|community|event|table)|open\s+community\s+table\s+hosted/i.test(raw)) {
    const placeLabel = table.placeName?.trim() || 'this location';
    const areaParts = [table.area?.trim(), table.city?.trim()].filter(Boolean).join(', ');
    return areaParts
      ? `Suggested public place at ${placeLabel} (${areaParts}) from OpenStreetMap. This is not a hosted event. Check directly with the venue before visiting.`
      : `Suggested public place at ${placeLabel} from OpenStreetMap. This is not a hosted event.`;
  }
  return raw;
}

/** Shared honesty disclosure for illustrative artwork shown across the product. */
export const AI_IMAGERY_DISCLOSURE =
  'Scene images and default profile pictures on ThirdPlace Kenya are AI-generated illustrations, not photographs of real venues, people, or events. Only images that members upload themselves are real photographs.';

/** Alt-text helper for decorative or illustrative scene artwork. */
export function aiIllustrationAlt(description: string): string {
  return `AI-generated illustration: ${description}. Not a photograph of a real venue, person, or event.`;
}

/** Neutral alt-text helper for member cards and avatars (covers uploads and default illustrations). */
export function getMemberAvatarAlt(name?: string | null): string {
  const clean = (name ?? '').trim() || 'community member';
  return `Profile image for ${clean}`;
}

export function getHonestVenueAlt(table: {
  placeName?: string;
  category?: string;
  imageUrl?: string;
}): string {
  const img = (table.imageUrl ?? '').toLowerCase();
  const suffix = 'Not a photograph of this venue.';
  if (img.includes('chai_table') || img.includes('bao_coffee')) {
    return `AI-generated illustration of a Kenyan coffee and chai table setting. ${suffix}`;
  }
  if (img.includes('karura_walk') || img.includes('arboretum') || img.includes('highlands_tea')) {
    return `AI-generated illustration of a tree-lined park and walking trail in Kenya. ${suffix}`;
  }
  if (img.includes('coast_diani') || img.includes('dunga_kisumu') || img.includes('oldtown_mombasa')) {
    return `AI-generated illustration of coastal or lakeside public scenery in Kenya. ${suffix}`;
  }
  if (img.includes('museum_courtyard') || img.includes('heritage_fort')) {
    return `AI-generated illustration of a public courtyard and heritage architecture in Kenya. ${suffix}`;
  }
  if (img.includes('bookshop_reading')) {
    return `AI-generated illustration of a quiet bookshop and reading corner. ${suffix}`;
  }
  if (img.includes('acoustic_cowork')) {
    return `AI-generated illustration of a shared café workspace table. ${suffix}`;
  }
  if (img.includes('savanna_wildlife')) {
    return `AI-generated illustration of a Kenyan savanna landscape. ${suffix}`;
  }
  if (table.category) {
    return `AI-generated illustration of a ${table.category.toLowerCase()} setting. ${suffix}`;
  }
  return `AI-generated illustration of a public meeting place in Kenya. ${suffix}`;
}
