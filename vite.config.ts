import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';

export const DEFAULT_SITE_ORIGIN = 'https://thirdplacecoffee.online';
export const LEGACY_SITE_ORIGIN = 'https://meet-up-bice.vercel.app';

export function replaceSiteOrigin(content: string, origin: string): string {
  if (!origin) return content;
  const normalizedOrigin = origin.replace(/\/+$/, '');
  return content
    .replaceAll(LEGACY_SITE_ORIGIN, normalizedOrigin)
    .replaceAll(DEFAULT_SITE_ORIGIN, normalizedOrigin);
}

export function hasValidSupabaseEnv(url: string, anonKey: string): boolean {
  const trimmedUrl = url.trim();
  const trimmedKey = anonKey.trim();
  return (
    /^https?:\/\/.+/i.test(trimmedUrl) &&
    trimmedKey.length > 0 &&
    !trimmedKey.includes('your-supabase-')
  );
}

function jwtPayload(value: string): Record<string, unknown> | null {
  try {
    const payload = value.split('.')[1];
    if (!payload) return null;
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    return JSON.parse(Buffer.from(padded, 'base64').toString('utf8')) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** Reject accidentally exposing service-role/secret keys through Vite. */
export function findServiceRoleViteVars(env: Record<string, string | undefined>): string[] {
  const secretValues = [
    env.SUPABASE_SERVICE_ROLE_KEY,
    env.SUPABASE_SECRET_KEY,
    env.SUPABASE_JWT_SECRET,
  ].filter((value): value is string => Boolean(value));

  return Object.entries(env)
    .filter(([key, value]) => {
      if (!key.startsWith('VITE_') || !value) return false;
      if (secretValues.includes(value)) return true;
      if (value.startsWith('sb_secret_') || value.startsWith('sb_service_role_')) return true;
      return jwtPayload(value)?.role === 'service_role';
    })
    .map(([key]) => key);
}

export function assertProductionBuildEnv(
  command: string,
  env: Record<string, string | undefined>,
): void {
  if (command !== 'build') return;
  const supabaseUrl = env.VITE_SUPABASE_URL ?? '';
  const supabaseKey = env.VITE_SUPABASE_ANON_KEY ?? '';
  const allowDemoInProd = env.VITE_ALLOW_DEMO_IN_PROD === 'true';
  const showSampleData = env.VITE_SHOW_SAMPLE_DATA === 'true';

  const serviceRoleVars = findServiceRoleViteVars({ ...process.env, ...env });
  if (serviceRoleVars.length > 0) {
    throw new Error(
      `Refusing production build: service-role/secret key(s) in VITE_* variable(s): ${serviceRoleVars.join(', ')}. Server secrets must never be exposed to browsers.`,
    );
  }

  if (allowDemoInProd) {
    throw new Error(
      'VITE_ALLOW_DEMO_IN_PROD=true is forbidden in production. Remove it; real members + real content only.',
    );
  }
  if (showSampleData) {
    throw new Error(
      'VITE_SHOW_SAMPLE_DATA=true is forbidden in production. Remove it; seeded content is development-only.',
    );
  }

  if (!hasValidSupabaseEnv(supabaseUrl, supabaseKey)) {
    console.warn(
      '[ThirdPlace] Building for production without VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY. The deployed site will display the maintenance screen ("We\'re getting things ready") until real backend configuration is added and redeployed.',
    );
  }
}

export function resolveSiteOrigin(env: Record<string, string | undefined>): string {
  const raw = (env.VITE_SITE_URL ?? '').trim();
  if (/^https?:\/\/.+/i.test(raw)) {
    return raw.replace(/\/+$/, '');
  }
  const vercelProd = (env.VERCEL_PROJECT_PRODUCTION_URL ?? '').trim();
  if (vercelProd) {
    return `https://${vercelProd.replace(/^https?:\/\//i, '').replace(/\/+$/, '')}`;
  }
  return '';
}

export default defineConfig(({ command, mode }) => {
  const loadedEnv = loadEnv(mode, process.cwd(), '');
  const mergedEnv = {
    VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL || loadedEnv.VITE_SUPABASE_URL,
    VITE_SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY || loadedEnv.VITE_SUPABASE_ANON_KEY,
    VITE_ALLOW_DEMO_IN_PROD:
      process.env.VITE_ALLOW_DEMO_IN_PROD || loadedEnv.VITE_ALLOW_DEMO_IN_PROD,
    VITE_SITE_URL: process.env.VITE_SITE_URL || loadedEnv.VITE_SITE_URL,
    VERCEL_PROJECT_PRODUCTION_URL:
      process.env.VERCEL_PROJECT_PRODUCTION_URL || loadedEnv.VERCEL_PROJECT_PRODUCTION_URL,
  };
  assertProductionBuildEnv(command, mergedEnv);
  const siteOrigin = resolveSiteOrigin(mergedEnv);

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'thirdplace-site-origin',
        transformIndexHtml(html) {
          if (!siteOrigin) return html;
          return replaceSiteOrigin(html, siteOrigin)
            .replaceAll('content="/og-image.jpg"', `content="${siteOrigin}/og-image.jpg"`);
        },
        closeBundle() {
          if (!siteOrigin) return;
          const outputDir = path.resolve(process.cwd(), 'dist');
          for (const name of ['robots.txt', 'sitemap.xml', 'llms.txt', '.well-known/ard.json']) {
            const outputFile = path.join(outputDir, name);
            if (!fs.existsSync(outputFile)) continue;
            const current = fs.readFileSync(outputFile, 'utf8');
            fs.writeFileSync(outputFile, replaceSiteOrigin(current, siteOrigin));
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
      dedupe: ['react', 'react-dom'],
    },
    build: {
      rolldownOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('/leaflet/') || id.includes('\\leaflet\\')) return 'vendor-leaflet';
            if (id.includes('/@supabase/') || id.includes('\\@supabase\\')) return 'vendor-supabase';
            if (id.includes('/motion/') || id.includes('\\motion\\') || id.includes('/framer-motion/')) {
              return 'vendor-motion';
            }
            if (id.includes('/lucide-react/') || id.includes('\\lucide-react\\')) return 'vendor-icons';
            if (
              id.includes('/react/') ||
              id.includes('\\react\\') ||
              id.includes('/react-dom/') ||
              id.includes('\\react-dom\\') ||
              id.includes('/react-router')
            ) {
              return 'vendor-react';
            }
            return undefined;
          },
        },
      },
    },
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'motion/react',
        'lucide-react',
      ],
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify: file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
