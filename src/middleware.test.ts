import { describe, expect, it } from 'vitest';
import middleware, { isKnownRoute } from '../middleware';

describe('production route availability', () => {
  it('allows public and known app routes', () => {
    expect(isKnownRoute('/')).toBe(true);
    expect(isKnownRoute('/browse')).toBe(true);
    expect(isKnownRoute('/tables/example')).toBe(true);
    expect(isKnownRoute('/people/example')).toBe(true);
    expect(isKnownRoute('/activities/coffee')).toBe(true);
    expect(isKnownRoute('/cities/kilimani')).toBe(true);
    expect(isKnownRoute('/admin/users')).toBe(true);
    expect(isKnownRoute('/privacy')).toBe(true);
    expect(isKnownRoute('/terms')).toBe(true);
    expect(isKnownRoute('/safety')).toBe(true);
    expect(isKnownRoute('/about')).toBe(true);
    expect(isKnownRoute('/contact')).toBe(true);
    expect(isKnownRoute('/og-image.jpg')).toBe(true);
  });

  it('passes Vercel API function routes through to serverless handlers', () => {
    expect(isKnownRoute('/api/contact')).toBe(true);
    expect(
      middleware(
        new Request('https://www.thirdplacecoffee.online/api/contact', { method: 'POST' }),
      ),
    ).toBeUndefined();
  });

  it('allows the password recovery routes', () => {
    expect(isKnownRoute('/forgot-password')).toBe(true);
    expect(isKnownRoute('/reset-password')).toBe(true);
    expect(isKnownRoute('/auth/callback')).toBe(true);
    expect(isKnownRoute('/forgot-password/')).toBe(true);

    expect(middleware(new Request('https://thirdplacecoffee.online/forgot-password'))).toBeUndefined();
    expect(middleware(new Request('https://thirdplacecoffee.online/reset-password'))).toBeUndefined();
    expect(middleware(new Request('https://thirdplacecoffee.online/auth/callback'))).toBeUndefined();
  });

  it('returns a real 404 response for unknown top-level routes', async () => {
    expect(isKnownRoute('/definitely-not-real')).toBe(false);
    expect(isKnownRoute('/activities/not-real')).toBe(false);
    expect(isKnownRoute('/cities/not-real')).toBe(false);
    expect(isKnownRoute('/setup')).toBe(false);

    const response = middleware(new Request('https://thirdplacecoffee.online/definitely-not-real'));
    expect(response?.status).toBe(404);
    expect(response?.headers.get('X-Robots-Tag')).toBe('noindex,nofollow');

    const body = (await response?.text()) ?? '';
    expect(body).toContain('name="viewport"');
    expect(body).toContain('href="/"');
    expect(body).toContain('href="/browse"');
    expect(body).toContain('href="/tables"');
    expect(body).toContain('aria-label="Helpful links"');
  });
});
