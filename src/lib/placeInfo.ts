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
      return 'Budget (Cheap)';
    case 'Common':
      return 'Mid-range pricing (Common)';
    case 'High-end':
      return 'Upscale (High-end)';
  }
}

export function formatKidsAllowedShort(status?: KidsAllowedStatus): string | null {
  if (!status) return null;
  switch (status) {
    case 'Yes':
      return 'Kids welcome';
    case 'Yes, with supervision + safety rules':
      return 'Kids welcome (supervision)';
    case 'Likely':
      return 'Likely kid-friendly';
    case 'Likely, but unsupervised public; verify':
      return 'Public spot (supervise kids)';
    case 'Verify':
      return 'Verify kids policy';
  }
}

export function formatKidsAllowedDetail(status?: KidsAllowedStatus): string {
  if (!status) return 'Check current venue policy on arrival';
  switch (status) {
    case 'Yes':
      return 'Yes, children are generally welcome';
    case 'Yes, with supervision + safety rules':
      return 'Yes, with adult supervision and safety rules';
    case 'Likely':
      return 'Likely welcome (confirm age rules before visiting)';
    case 'Likely, but unsupervised public; verify':
      return 'Likely open access (unsupervised public area, keep children close)';
    case 'Verify':
      return 'Confirm kids policy locally before visiting';
  }
}

export function formatFamilyEnvDetail(status?: FamilyFriendlyStatus): string {
  if (!status) return 'Confirm family seating or facilities ahead of visit';
  switch (status) {
    case 'Yes':
      return 'Yes, well-suited for families';
    case 'Yes (family); verify':
      return 'Family-oriented venue (confirm seating or kids rules)';
    case 'Likely':
      return 'Likely comfortable for families';
    case 'Likely (with supervision)':
      return 'Likely suitable with adult supervision';
    case 'Limited':
      return 'Limited seating or informal street setup';
    case 'Verify':
      return 'Confirm family suitability before heading out';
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
      return 'In-person arrival';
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
      return 'In-person access (no official central desk listed)';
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
