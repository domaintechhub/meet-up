import { describe, expect, it } from 'vitest';
import {
  formatSupabaseMutationError,
  isValidEmail,
  isValidKenyanPhoneOrEmail,
  normalizeKenyanPhone,
  sanitizeHttpUrl,
  validateMeetupRequestInput,
  validateOpenTableInput,
  validateSafetyReportInput,
} from './validation';

describe('isValidEmail', () => {
  it('accepts valid email addresses including Kenyan TLDs and trims outer whitespace', () => {
    expect(isValidEmail('amina@example.co.ke')).toBe(true);
    expect(isValidEmail('kiprop@uonbi.ac.ke')).toBe(true);
    expect(isValidEmail('team@thirdplace.or.ke')).toBe(true);
    expect(isValidEmail('  kamau.dev+chai@gmail.com  ')).toBe(true);
  });

  it('rejects malformed or overlong email addresses', () => {
    expect(isValidEmail('')).toBe(false);
    expect(isValidEmail('   ')).toBe(false);
    expect(isValidEmail('not-an-email')).toBe(false);
    expect(isValidEmail('user@@domain.co.ke')).toBe(false);
    expect(isValidEmail('user@domain')).toBe(false);
    expect(isValidEmail('user@domain.c')).toBe(false);
    expect(isValidEmail('user name@domain.com')).toBe(false);
    expect(isValidEmail(`${'a'.repeat(245)}@test.com`)).toBe(true);
    expect(isValidEmail(`${'a'.repeat(246)}@test.com`)).toBe(false);
  });
});

describe('normalizeKenyanPhone', () => {
  it('normalizes valid Kenyan 07xx and 01xx mobile numbers to E.164 (+254)', () => {
    expect(normalizeKenyanPhone('0712345678')).toBe('+254712345678');
    expect(normalizeKenyanPhone('0701 234 567')).toBe('+254701234567');
    expect(normalizeKenyanPhone('0733-456-789')).toBe('+254733456789');
    expect(normalizeKenyanPhone('0110 123 456')).toBe('+254110123456');
    expect(normalizeKenyanPhone('0101.987.654')).toBe('+254101987654');
    expect(normalizeKenyanPhone('254722987654')).toBe('+254722987654');
    expect(normalizeKenyanPhone('254112345678')).toBe('+254112345678');
    expect(normalizeKenyanPhone('+254 (700) 111-222')).toBe('+254700111222');
    expect(normalizeKenyanPhone('+254111222333')).toBe('+254111222333');
  });

  it('rejects non-Kenyan, landline/invalid-prefix, or wrong-length phone numbers', () => {
    expect(normalizeKenyanPhone('')).toBeNull();
    expect(normalizeKenyanPhone('   ')).toBeNull();
    expect(normalizeKenyanPhone('0202223344')).toBeNull(); // Nairobi landline prefix
    expect(normalizeKenyanPhone('0812345678')).toBeNull();
    expect(normalizeKenyanPhone('+2540712345678')).toBeNull(); // Extra trunk 0 after +254
    expect(normalizeKenyanPhone('00254712345678')).toBeNull();
    expect(normalizeKenyanPhone('+255712345678')).toBeNull(); // Tanzania country code
    expect(normalizeKenyanPhone('+256712345678')).toBeNull(); // Uganda country code
    expect(normalizeKenyanPhone('071234567')).toBeNull(); // Too short
    expect(normalizeKenyanPhone('07123456789')).toBeNull(); // Too long
    expect(normalizeKenyanPhone('071234567a')).toBeNull(); // Non-numeric
  });
});

describe('isValidKenyanPhoneOrEmail', () => {
  it('detects and normalizes email addresses', () => {
    expect(isValidKenyanPhoneOrEmail('  Wanjiku@Example.CO.KE ')).toEqual({
      valid: true,
      kind: 'email',
      normalized: 'wanjiku@example.co.ke',
    });
  });

  it('detects and normalizes Kenyan 07xx and 01xx phone numbers', () => {
    expect(isValidKenyanPhoneOrEmail('0712-345-678')).toEqual({
      valid: true,
      kind: 'phone',
      normalized: '+254712345678',
    });
    expect(isValidKenyanPhoneOrEmail('0110 222 333')).toEqual({
      valid: true,
      kind: 'phone',
      normalized: '+254110222333',
    });
  });

  it('rejects empty or unrecognized contact values', () => {
    expect(isValidKenyanPhoneOrEmail('   ')).toEqual({ valid: false });
    expect(isValidKenyanPhoneOrEmail('+255712345678')).toEqual({ valid: false });
    expect(isValidKenyanPhoneOrEmail('12345')).toEqual({ valid: false });
  });
});

describe('sanitizeHttpUrl', () => {
  it('allows http and https URLs and normalizes formatting', () => {
    expect(sanitizeHttpUrl('https://karura.example.ke/walk')).toBe(
      'https://karura.example.ke/walk',
    );
    expect(sanitizeHttpUrl('  http://localhost:3000/tables  ')).toBe(
      'http://localhost:3000/tables',
    );
  });

  it('rejects unsafe protocols, empty inputs, and malformed URLs', () => {
    expect(sanitizeHttpUrl(undefined)).toBeNull();
    expect(sanitizeHttpUrl(null)).toBeNull();
    expect(sanitizeHttpUrl('   ')).toBeNull();
    expect(sanitizeHttpUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeHttpUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(sanitizeHttpUrl('ftp://files.example.ke')).toBeNull();
    expect(sanitizeHttpUrl('not a url')).toBeNull();
  });
});

describe('validateOpenTableInput', () => {
  const validInput = {
    placeName: 'Pallet Cafe Lavington',
    title: 'Saturday Morning Pour-Over & Book Swap',
    schedule: 'Sat · 10:00 AM',
    description: 'Bring a paperback or just pull up a chair for Kenyan AA pour-over.',
    entryFeeKes: 0,
    hostContact: '0712345678',
    contactDetail: 'https://palletcafe.ke',
  };

  it('accepts a valid open table payload', () => {
    expect(validateOpenTableInput(validInput)).toEqual({ valid: true });
    expect(
      validateOpenTableInput({
        placeName: 'Arbor Kilimani',
        title: 'Chai & Bao',
        schedule: 'Today · 4:00 PM',
        description: 'Casual afternoon Bao games on the courtyard deck.',
        entryFeeKes: '300',
      }),
    ).toEqual({ valid: true });
  });

  it('requires non-empty placeName, title, schedule, and description', () => {
    expect(validateOpenTableInput({ ...validInput, placeName: '   ' }).valid).toBe(false);
    expect(validateOpenTableInput({ ...validInput, title: '' }).valid).toBe(false);
    expect(validateOpenTableInput({ ...validInput, schedule: ' ' }).valid).toBe(false);
    expect(validateOpenTableInput({ ...validInput, description: '' }).valid).toBe(false);
  });

  it('enforces field length boundaries', () => {
    expect(validateOpenTableInput({ ...validInput, placeName: 'A' }).valid).toBe(false);
    expect(validateOpenTableInput({ ...validInput, placeName: 'A'.repeat(121) }).valid).toBe(false);
    expect(validateOpenTableInput({ ...validInput, title: 'Hi' }).valid).toBe(false);
    expect(validateOpenTableInput({ ...validInput, title: 'T'.repeat(121) }).valid).toBe(false);
    expect(validateOpenTableInput({ ...validInput, description: 'Too short' }).valid).toBe(false);
    expect(validateOpenTableInput({ ...validInput, description: 'D'.repeat(2001) }).valid).toBe(
      false,
    );
  });

  it('validates entry fee, host contact, and website URL when provided', () => {
    expect(validateOpenTableInput({ ...validInput, entryFeeKes: -100 }).valid).toBe(false);
    expect(validateOpenTableInput({ ...validInput, entryFeeKes: 'free' }).valid).toBe(false);
    expect(validateOpenTableInput({ ...validInput, hostContact: 'invalid-contact' }).valid).toBe(
      false,
    );
    expect(
      validateOpenTableInput({ ...validInput, contactDetail: 'javascript:alert(1)' }).valid,
    ).toBe(false);
  });
});

describe('validateMeetupRequestInput', () => {
  const validRequest = {
    personId: 'neighbor-amina',
    spot: 'K1 Klubhouse Courtyard',
    slotLabel: 'Today, 4:45 PM',
    note: 'Hi! Would love to grab spiced chai and talk photography.',
    senderContact: 'otieno@example.ke',
  };

  it('accepts valid meetup request input with or without senderContact', () => {
    expect(validateMeetupRequestInput(validRequest)).toEqual({ valid: true });
    expect(
      validateMeetupRequestInput({ ...validRequest, senderContact: '   ' }),
    ).toEqual({ valid: true });
  });

  it('rejects missing required fields and out-of-bounds lengths', () => {
    expect(validateMeetupRequestInput({ ...validRequest, personId: ' ' }).valid).toBe(false);
    expect(validateMeetupRequestInput({ ...validRequest, spot: 'K' }).valid).toBe(false);
    expect(validateMeetupRequestInput({ ...validRequest, spot: 'S'.repeat(121) }).valid).toBe(
      false,
    );
    expect(validateMeetupRequestInput({ ...validRequest, slotLabel: '' }).valid).toBe(false);
    expect(validateMeetupRequestInput({ ...validRequest, note: 'Hey!' }).valid).toBe(false);
    expect(validateMeetupRequestInput({ ...validRequest, note: 'N'.repeat(501) }).valid).toBe(
      false,
    );
  });

  it('rejects invalid senderContact', () => {
    expect(
      validateMeetupRequestInput({ ...validRequest, senderContact: 'not-a-phone-or-email' }).valid,
    ).toBe(false);
  });
});

describe('validateSafetyReportInput', () => {
  it('accepts valid report payloads', () => {
    expect(
      validateSafetyReportInput({
        reason: 'Spam or commercial solicitation',
        note: 'Posted repeated promo links.',
        reporterEmail: 'neighbor@example.ke',
      }),
    ).toEqual({ valid: true });
    expect(validateSafetyReportInput({ reason: 'No-show' })).toEqual({ valid: true });
  });

  it('rejects invalid reason, overlong note, or invalid reporterEmail', () => {
    expect(validateSafetyReportInput({ reason: 'No' }).valid).toBe(false);
    expect(validateSafetyReportInput({ reason: 'R'.repeat(121) }).valid).toBe(false);
    expect(
      validateSafetyReportInput({ reason: 'Harassment', note: 'x'.repeat(1001) }).valid,
    ).toBe(false);
    expect(
      validateSafetyReportInput({ reason: 'Harassment', reporterEmail: 'bad-email' }).valid,
    ).toBe(false);
  });
});

describe('formatSupabaseMutationError', () => {
  it('maps known database and RLS error codes to user-friendly messages', () => {
    expect(formatSupabaseMutationError({ message: 'EMAIL_NOT_VERIFIED' }, 'Fallback')).toBe(
      'Please verify your email address before posting or sending requests.',
    );
    expect(
      formatSupabaseMutationError(new Error('ERROR: RATE_LIMIT: Wait 30 seconds.'), 'Fallback'),
    ).toBe('Wait 30 seconds.');
    expect(
      formatSupabaseMutationError({ message: 'duplicate key idx_meetup_requests_unique_pending' }, 'Fallback'),
    ).toBe('You already have a pending meetup request with this neighbor.');
    expect(
      formatSupabaseMutationError({ message: 'violates check constraint chk_meetup_requests_no_self' }, 'Fallback'),
    ).toBe('You cannot send a meetup request to your own neighbor card.');
    expect(
      formatSupabaseMutationError({ message: 'new row violates row-level security policy' }, 'Fallback'),
    ).toBe('Please sign in with a verified account to perform this action.');
    expect(
      formatSupabaseMutationError({ message: 'violates check constraint chk_neighbors_card_bio_len' }, 'Fallback'),
    ).toBe('Your intro bio did not meet the required length. Try writing 20–280 characters and try again.');
    expect(
      formatSupabaseMutationError({ message: 'violates check constraint chk_open_tables_capacity' }, 'Fallback'),
    ).toBe('Estimated capacity must be between 1 and 500 people.');
    expect(
      formatSupabaseMutationError({ message: 'violates check constraint chk_description_len' }, 'Fallback'),
    ).toBe('One or more fields did not meet the required format or length.');
  });

  it('returns the error message or fallback for unknown errors', () => {
    expect(formatSupabaseMutationError(new Error('Network timeout'), 'Fallback')).toBe(
      'Network timeout',
    );
    expect(formatSupabaseMutationError(null, 'Fallback message')).toBe('Fallback message');
    expect(formatSupabaseMutationError({ message: '' }, 'Fallback message')).toBe(
      'Fallback message',
    );
  });
});
