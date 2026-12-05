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

export function validateOpenTableInput(input: {
  placeName: string;
  title: string;
  schedule: string;
  description: string;
  entryFeeKes?: string | number;
  hostContact?: string;
  contactDetail?: string;
}): { valid: boolean; error?: string } {
  if (!input.placeName.trim() || !input.title.trim() || !input.schedule.trim() || !input.description.trim()) {
    return { valid: false, error: 'Place name, title, schedule, and description are required.' };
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
    try {
      const parsedUrl = new URL(input.contactDetail.trim());
      if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
        return { valid: false, error: 'Website link must start with https:// or http://.' };
      }
    } catch {
      return { valid: false, error: 'Please enter a valid website link (starting with https://).' };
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
  if (!input.personId.trim() || !input.spot.trim() || !input.slotLabel.trim()) {
    return { valid: false, error: 'Neighbor, spot, and time slot are required.' };
  }
  if (!input.note.trim()) {
    return { valid: false, error: 'Please write a short intro note.' };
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
  if (!input.reason.trim()) {
    return { valid: false, error: 'Please select a reason.' };
  }
  if (input.reporterEmail !== undefined && input.reporterEmail.trim() !== '') {
    if (!isValidEmail(input.reporterEmail)) {
      return { valid: false, error: 'Reporter email is invalid.' };
    }
  }
  return { valid: true };
}
