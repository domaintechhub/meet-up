import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const consentModule = readFileSync(
  new URL('./lib/analyticsConsent.ts', import.meta.url),
  'utf8',
);

const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')) as {
  headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
};

const csp = config.headers
  .flatMap((block) => block.headers)
  .find((header) => header.key === 'Content-Security-Policy')?.value ?? '';

describe('Google tag consent gating', () => {
  it('does not load GTM or set analytics scripts unconditionally in index.html', () => {
    expect(html).not.toContain('googletagmanager.com/gtm.js');
    expect(html).not.toContain('GTM-KFH77B5S');
    expect(html).not.toContain("gtag('js'");
  });

  it('only loads GTM-KFH77B5S after explicit visitor opt-in', () => {
    expect(consentModule).toContain("getAnalyticsConsent() !== 'accepted'");
    expect(consentModule).toContain('GTM-KFH77B5S');
    expect(consentModule).toContain('clearGoogleAnalyticsCookies');
  });

  it('permits GTM and GA4 hosts in CSP for visitors who opt in', () => {
    expect(csp).toContain('script-src');
    expect(csp).toContain('https://www.googletagmanager.com');
    expect(csp).toContain('https://*.google-analytics.com');
  });
});
