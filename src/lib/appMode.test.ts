import { describe, expect, it, vi } from 'vitest';
import { assertProductionBuildEnv } from '../../vite.config';
import { getMissingEnvVars, isValidSupabaseConfig, resolveAppMode } from './appMode';

describe('appMode', () => {
  it('detects missing or placeholder Supabase config', () => {
    expect(isValidSupabaseConfig('', '')).toBe(false);
    expect(isValidSupabaseConfig('https://abc.supabase.co', 'your-supabase-anon-key')).toBe(false);
    expect(isValidSupabaseConfig('not-a-url', 'valid-key')).toBe(false);
    expect(isValidSupabaseConfig('https://abc.supabase.co', 'anon-key-123')).toBe(true);
  });

  it('runs demo mode in dev when Supabase env vars are missing', () => {
    const mode = resolveAppMode({ DEV: true, PROD: false });
    expect(mode.isDemoMode).toBe(true);
    expect(mode.isProduction).toBe(false);
    expect(mode.shouldShowMaintenanceScreen).toBe(false);
  });

  it('shows maintenance screen (never demo fallback) in prod without Supabase env vars', () => {
    const mode = resolveAppMode({ DEV: false, PROD: true });
    expect(mode.isProduction).toBe(true);
    expect(mode.isDemoMode).toBe(false);
    expect(mode.shouldShowMaintenanceScreen).toBe(true);
  });

  it('disables demo mode when Supabase env vars are configured in prod', () => {
    const mode = resolveAppMode({
      DEV: false,
      PROD: true,
      VITE_SUPABASE_URL: 'https://demo.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'eyJ-live-key',
      VITE_SITE_URL: 'https://meet-up-bice.vercel.app/',
    });
    expect(mode.isDemoMode).toBe(false);
    expect(mode.shouldShowMaintenanceScreen).toBe(false);
    expect(mode.siteUrl).toBe('https://meet-up-bice.vercel.app');
    expect(mode.missingEnvVars).toEqual([]);
  });

  it('lists missing env vars accurately', () => {
    expect(getMissingEnvVars({})).toEqual([
      'VITE_SUPABASE_URL',
      'VITE_SUPABASE_ANON_KEY',
      'VITE_SITE_URL',
    ]);
  });

  it('warns without throwing when building for production without Supabase env vars', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(() => assertProductionBuildEnv('build', {})).not.toThrow();
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0][0]).toContain('maintenance screen');

    warnSpy.mockClear();
    expect(() =>
      assertProductionBuildEnv('build', {
        VITE_SUPABASE_URL: 'https://demo.supabase.co',
        VITE_SUPABASE_ANON_KEY: 'eyJ-live-key',
      }),
    ).not.toThrow();
    expect(warnSpy).not.toHaveBeenCalled();
    warnSpy.mockRestore();
  });
});
