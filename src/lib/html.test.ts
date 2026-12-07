import { describe, expect, it } from 'vitest';
import { escapeHtml } from './html';

describe('escapeHtml', () => {
  it('escapes markup and attribute-breaking characters', () => {
    expect(escapeHtml('<img src=x onerror="window.__xss=1">')).toBe(
      '&lt;img src=x onerror=&quot;window.__xss=1&quot;&gt;',
    );
    expect(escapeHtml("Tom & Jerry's <town>")).toBe(
      'Tom &amp; Jerry&#039;s &lt;town&gt;',
    );
  });

  it('escapes truncated external place names', () => {
    const name = '<img src=x onerror="window.__xss=1">';
    const output = escapeHtml(name.slice(0, 18));

    expect(output.startsWith('&lt;')).toBe(true);
    expect(output).not.toContain('<');
    expect(output).not.toContain('onerror="');
  });

  it('leaves ordinary location names unchanged', () => {
    expect(escapeHtml('Nairobi')).toBe('Nairobi');
    expect(escapeHtml('Kilimani, Nairobi')).toBe('Kilimani, Nairobi');
  });
});
