import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('production headers', () => {
  it('keeps enforced CSP without a redundant report-only copy', () => {
    const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')) as {
      headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
    };
    const keys = config.headers.flatMap((block) => block.headers.map((header) => header.key));
    expect(keys).toContain('Content-Security-Policy');
    expect(keys).not.toContain('Content-Security-Policy-Report-Only');
    expect(keys).toContain('Strict-Transport-Security');
    expect(keys).toContain('X-Content-Type-Options');
    expect(keys).toContain('X-Frame-Options');
  });
});
