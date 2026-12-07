import { describe, expect, it } from 'vitest';
import { findServiceRoleViteVars } from '../../vite.config';
import { escapeHtml } from './html';

function jwt(role: string): string {
  const payload = Buffer.from(JSON.stringify({ role })).toString('base64url');
  return `header.${payload}.signature`;
}

describe('production build secret guard', () => {
  it('rejects JWT service-role keys in VITE_*', () => {
    expect(findServiceRoleViteVars({ VITE_SUPABASE_ANON_KEY: jwt('service_role') })).toContain(
      'VITE_SUPABASE_ANON_KEY',
    );
  });

  it('rejects obvious secret keys + matching secret values in VITE_*', () => {
    expect(findServiceRoleViteVars({ VITE_X: 'sb_secret_abc123' })).toContain('VITE_X');
    expect(
      findServiceRoleViteVars({ SUPABASE_SERVICE_ROLE_KEY: 'server-secret', VITE_X: 'server-secret' }),
    ).toContain('VITE_X');
  });

  it('allows anonymous JWT + publishable keys and non-VITE server secrets', () => {
    expect(findServiceRoleViteVars({ VITE_SUPABASE_ANON_KEY: jwt('anon') })).toEqual([]);
    expect(findServiceRoleViteVars({ VITE_SUPABASE_ANON_KEY: 'sb_publishable_abc' })).toEqual([]);
    expect(findServiceRoleViteVars({ SUPABASE_SERVICE_ROLE_KEY: 'server-secret' })).toEqual([]);
  });
});

describe('XSS regression', () => {
  it.each([
    '<img src=x onerror="window.__xss=1">',
    '<svg onload=alert(1)>',
    "'><script>alert(1)</script>",
    '&lt;img src=x onerror=alert(1)&gt;',
  ])('escapes map/list payload %s', (payload) => {
    const output = escapeHtml(payload);
    expect(output).not.toContain('<img');
    expect(output).not.toContain('<svg');
    expect(output).not.toContain('<script');
    expect(output).not.toContain('onerror="');
  });
});
