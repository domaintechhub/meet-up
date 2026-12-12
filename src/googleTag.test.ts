import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')) as {
  headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
};

const csp = config.headers
  .flatMap((block) => block.headers)
  .find((header) => header.key === 'Content-Security-Policy')?.value ?? '';

describe('Google tag', () => {
  it('loads the GTM container exactly once, immediately after <head>', () => {
    const containerLoads = html.match(/googletagmanager\.com\/gtm\.js\?id=GTM-KFH77B5S/g) ?? [];
    expect(containerLoads).toHaveLength(1);

    const headIndex = html.indexOf('<head>');
    const scriptIndex = html.indexOf(
      '<script async src="https://www.googletagmanager.com/gtm.js?id=GTM-KFH77B5S"',
    );
    expect(headIndex).toBeGreaterThanOrEqual(0);
    expect(scriptIndex).toBeGreaterThan(headIndex);

    // Nothing but whitespace may sit between <head> and the tag.
    const between = html.slice(headIndex + '<head>'.length, scriptIndex);
    expect(between.trim()).toBe('');

    // The container id appears once in the document.
    expect((html.match(/GTM-KFH77B5S/g) ?? [])).toHaveLength(1);
  });

  it('initialises dataLayer once', () => {
    expect((html.match(/window\.dataLayer = window\.dataLayer \|\| \[\];/g) ?? [])).toHaveLength(1);
    expect((html.match(/function gtag\(\)/g) ?? [])).toHaveLength(1);
    expect((html.match(/gtag\('js', new Date\(\)\);/g) ?? [])).toHaveLength(1);
  });

  it('allows GTM and the inline init in the enforced CSP', () => {
    expect(csp).toContain('script-src');
    expect(csp).toContain('https://www.googletagmanager.com');
    expect(csp).toContain('https://*.google-analytics.com');

    // Browsers normalise line endings to LF before hashing inline scripts.
    const inline = (html.match(/<script>([\s\S]*?)<\/script>/)?.[1] ?? '')
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n');
    const hash = createHash('sha256').update(inline, 'utf8').digest('base64');
    expect(csp).toContain(`'sha256-${hash}'`);
  });
});
