import { describe, expect, it } from 'vitest';
import { escapeCsvCell } from './mappers';

describe('escapeCsvCell spreadsheet formula injection hardening', () => {
  it.each(['=1+1', '+1', '-1', '@cmd', '=HYPERLINK("https://evil.example")'])(
    'neutralizes leading formula trigger %j',
    (payload) => expect(escapeCsvCell(payload)).toBe(`"'${payload.replace(/"/g, '""')}"`),
  );

  it.each(['\t=1+1', '\r=1+1', '\n=1+1', ' =1+1', '\t+1', '\r@cmd', '\n@cmd', '\u00a0=1+1'])(
    'neutralizes whitespace-prefixed formula trigger %j',
    (payload) => expect(escapeCsvCell(payload)).toBe(`"'${payload.replace(/"/g, '""')}"`),
  );

  it.each(['\t', '\r', '\n', ' ', '\t\r\n ', '\u00a0'])('neutralizes leading blank whitespace %j', (payload) => {
    expect(escapeCsvCell(payload)).toBe(`"'${payload}"`);
  });

  it('preserves ordinary text + inner formula symbols + quote escaping', () => {
    expect(escapeCsvCell('hello')).toBe('"hello"');
    expect(escapeCsvCell('a=1')).toBe('"a=1"');
    expect(escapeCsvCell('say "hi"')).toBe('"say ""hi"""');
    expect(escapeCsvCell('- not actually formula?')).toBe("\"'- not actually formula?\""); // leading - conservative
  });
});
