import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isKnownRoute } from '../middleware';
import { ACTIVITY_GUIDES, CITY_GUIDES } from './data/menuPages';

const repoFile = (relative: string) =>
  readFileSync(new URL(`../${relative}`, import.meta.url), 'utf8');

const vercel = JSON.parse(repoFile('vercel.json')) as {
  rewrites: Array<{ source: string; destination: string }>;
  headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
};

const app = repoFile('src/App.tsx');
const signIn = repoFile('src/components/SignInPage.tsx');
const signUp = repoFile('src/components/SignUpPage.tsx');
const indexHtml = repoFile('index.html');

describe('SPA routing', () => {
  it('rewrites every path to the app shell so deep links never 404', () => {
    expect(vercel.rewrites).toHaveLength(1);
    expect(vercel.rewrites[0]).toEqual({
      source: '/(.*)',
      destination: '/index.html',
    });
  });

  it('lets the edge middleware through for every static app route', () => {
    const staticPaths = [...app.matchAll(/<Route\s+path="([^"]+)"/g)]
      .map((match) => match[1])
      .filter((path) => path !== '*' && !path.includes(':') && !path.includes('*'))
      // /setup is a dev-only route and is intentionally blocked in production.
      .filter((path) => path !== '/setup');

    expect(staticPaths.length).toBeGreaterThan(10);
    for (const path of staticPaths) {
      expect(isKnownRoute(path), `${path} must not be blocked by middleware`).toBe(true);
    }
  });

  it('keeps auth and recovery routes out of search indexes', () => {
    const headerSources = vercel.headers.map((block) => block.source);
    expect(headerSources).toContain('/forgot-password');
    expect(headerSources).toContain('/reset-password');
  });
});

describe('password recovery', () => {
  it('exposes forgot-password and reset-password routes', () => {
    expect(app).toContain('path="/forgot-password"');
    expect(app).toContain('path="/reset-password"');
  });

  it('opens the right auth view from the route path', () => {
    expect(signIn).toContain("pathname === '/forgot-password'");
    expect(signIn).toContain("pathname === '/reset-password'");
  });

  it('preserves the intended destination after sign-up', () => {
    expect(signUp).toContain('location.state');
    expect(signUp).toContain('returnTo');
  });

  it('sends brand-new accounts to the neighbour-card onboarding form', () => {
    expect(signIn).toContain("state?.fromSignup");
    expect(signIn).toContain("'/post'");
    expect(signUp).toContain("returnTo ?? '/post'");
  });
});

describe('SEO and security discovery files', () => {
  it('points robots.txt and sitemap.xml at the canonical www origin', () => {
    const robots = repoFile('public/robots.txt');
    const sitemap = repoFile('public/sitemap.xml');

    expect(robots).toContain('Sitemap: https://www.thirdplacecoffee.online/sitemap.xml');
    expect(robots).toContain('Disallow: /forgot-password');
    expect(robots).toContain('Disallow: /reset-password');
    expect(robots).not.toMatch(/https:\/\/thirdplacecoffee\.online/);

    expect(sitemap).toContain('https://www.thirdplacecoffee.online/');
    expect(sitemap).toContain('https://www.thirdplacecoffee.online/sitemap');
    expect(sitemap).not.toMatch(/<loc>https:\/\/thirdplacecoffee\.online/);

    for (const activity of ACTIVITY_GUIDES) {
      expect(sitemap).toContain(`https://www.thirdplacecoffee.online/activities/${activity.slug}`);
    }
    for (const city of CITY_GUIDES) {
      expect(sitemap).toContain(`https://www.thirdplacecoffee.online/cities/${city.slug}`);
    }
  });

  it('ships a valid RFC 9116 security.txt', () => {
    const security = repoFile('public/.well-known/security.txt');
    expect(security).toMatch(/^Contact: mailto:/m);
    expect(security).toMatch(/^Expires: \d{4}-\d{2}-\d{2}T/m);
    expect(security).toContain('Canonical: https://www.thirdplacecoffee.online/.well-known/security.txt');
  });

  it('ships a valid llms.txt and ARD 1.0 manifest for agent discoverability', () => {
    const robots = repoFile('public/robots.txt');
    const llms = repoFile('public/llms.txt');
    const ard = JSON.parse(repoFile('public/.well-known/ard.json')) as {
      specVersion: string;
      host: { displayName: string; identifier: string; documentationUrl: string };
      entries: Array<{
        identifier: string;
        displayName: string;
        type: string;
        url?: string;
        inline?: unknown;
      }>;
    };

    expect(llms).toMatch(/^# .+/m);
    expect(llms).toContain('https://www.thirdplacecoffee.online/');
    expect(llms).not.toMatch(/\/admin\b|\/me\b|\/settings\b|\/reset-password\b/);

    expect(ard.specVersion).toBe('1.0');
    expect(ard.host.identifier).toBe('thirdplacecoffee.online');
    expect(ard.entries.length).toBeGreaterThan(0);
    for (const entry of ard.entries) {
      expect(entry.identifier).toMatch(/^urn:air:thirdplacecoffee\.online:/);
      expect(entry.displayName.length).toBeGreaterThan(0);
      expect(entry.type.length).toBeGreaterThan(0);
      expect(Boolean(entry.url) !== Boolean(entry.inline)).toBe(true);
    }

    expect(robots).toContain('Agentmap: https://www.thirdplacecoffee.online/.well-known/ard.json');
    expect(indexHtml).toContain('rel="ard"');
    expect(indexHtml).toContain('href="/.well-known/ard.json"');
    expect(indexHtml).toContain('href="/llms.txt"');
  });

  it('preconnects to the real Supabase project and font hosts', () => {
    expect(indexHtml).toContain('rel="preconnect" href="https://lwvsfiwyhvoqhskjmwam.supabase.co"');
    expect(indexHtml).toContain('rel="preconnect" href="https://fonts.gstatic.com"');
  });

  it('emits valid JSON-LD for the organisation and website', () => {
    const match = indexHtml.match(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
    );
    expect(match).not.toBeNull();

    const data = JSON.parse(match?.[1] ?? '{}') as {
      '@graph': Array<{ '@type': string }>;
    };
    const types = data['@graph'].map((node) => node['@type']);
    expect(types).toContain('Organization');
    expect(types).toContain('WebSite');
  });
});
