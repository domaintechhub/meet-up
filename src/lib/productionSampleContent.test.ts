import { afterEach, describe, expect, it, vi } from 'vitest';
import { shouldIncludeSampleContent } from './dataService';

afterEach(() => vi.unstubAllEnvs());

describe('production sample-content boundary', () => {
  it('never injects seeded content in a production build', () => {
    vi.stubEnv('PROD', true);
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_SHOW_SAMPLE_DATA', 'true');
    expect(shouldIncludeSampleContent()).toBe(false);
  });
});
