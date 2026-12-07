import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';

export function hasValidSupabaseEnv(url: string, anonKey: string): boolean {
  const trimmedUrl = url.trim();
  const trimmedKey = anonKey.trim();
  return (
    /^https?:\/\/.+/i.test(trimmedUrl) &&
    trimmedKey.length > 0 &&
    !trimmedKey.includes('your-supabase-')
  );
}

export function assertProductionBuildEnv(
  command: string,
  env: Record<string, string | undefined>,
): void {
  if (command !== 'build') return;
  const supabaseUrl = env.VITE_SUPABASE_URL ?? '';
  const supabaseKey = env.VITE_SUPABASE_ANON_KEY ?? '';
  const allowDemoInProd = env.VITE_ALLOW_DEMO_IN_PROD === 'true';
  if (!hasValidSupabaseEnv(supabaseUrl, supabaseKey) && !allowDemoInProd) {
    throw new Error(
      '[ThirdPlace] Production build aborted: VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY must be set before building for production. Add VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, and VITE_SITE_URL in your hosting settings and redeploy (or set VITE_ALLOW_DEMO_IN_PROD=true only for an intentional demo preview).',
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
    VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL ?? loadedEnv.VITE_SUPABASE_URL,
    VITE_SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY ?? loadedEnv.VITE_SUPABASE_ANON_KEY,
    VITE_ALLOW_DEMO_IN_PROD:
      process.env.VITE_ALLOW_DEMO_IN_PROD ?? loadedEnv.VITE_ALLOW_DEMO_IN_PROD,
    VITE_SITE_URL: process.env.VITE_SITE_URL ?? loadedEnv.VITE_SITE_URL,
    VERCEL_PROJECT_PRODUCTION_URL:
      process.env.VERCEL_PROJECT_PRODUCTION_URL ?? loadedEnv.VERCEL_PROJECT_PRODUCTION_URL,
  };
  assertProductionBuildEnv(command, mergedEnv);
  const siteOrigin = resolveSiteOrigin(mergedEnv);

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'thirdplace-absolute-og-urls',
        transformIndexHtml(html) {
          if (!siteOrigin) return html;
          return html
            .replaceAll('content="/og-image.jpg"', `content="${siteOrigin}/og-image.jpg"`)
            .replace(
              '<meta property="og:type" content="website" />',
              `<meta property="og:type" content="website" />\n    <meta property="og:url" content="${siteOrigin}/" />`,
            );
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
