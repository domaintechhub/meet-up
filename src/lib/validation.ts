export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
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
