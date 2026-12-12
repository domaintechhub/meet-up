const KNOWN_EXACT_ROUTES = new Set([
  '/',
  '/browse',
  '/free-today',
  '/tables',
  '/post',
  '/me',
  '/settings',
  '/cities',
  '/login',
  '/signin',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/privacy',
  '/terms',
  '/safety',
  '/about',
  '/contact',
  '/admin',
]);

const KNOWN_ACTIVITIES = new Set(['coffee', 'walks', 'board-games', 'co-working']);
const KNOWN_CITIES = new Set([
  'kilimani',
  'westlands',
  'lavington',
  'karen',
  'nyali',
  'milimani',
  'nairobi-cbd',
  'mombasa-old-town',
  'nakuru',
  'eldoret',
  'diani',
  'lamu',
  'malindi',
  'watamu',
  'kilifi',
  'naivasha',
  'nanyuki',
  'nyeri',
  'narok',
  'kericho',
  'kakamega',
  'kitale',
  'kisii',
  'homa-bay',
  'migori',
  'machakos',
  'lodwar',
  'meru',
  'marsabit',
  'isiolo',
]);

export function isKnownRoute(pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (KNOWN_EXACT_ROUTES.has(path)) return true;
  if (path.includes('.')) return true; // Public static assets; Vercel serves/404s them itself.
  if (path.startsWith('/assets/')) return true;

  const activity = path.match(/^\/activities\/([^/]+)$/);
  if (activity) return KNOWN_ACTIVITIES.has(activity[1]);
  const city = path.match(/^\/cities\/([^/]+)$/);
  if (city) return KNOWN_CITIES.has(city[1]);

  if (/^\/people\/[^/]+$/.test(path)) return true; // Unknown ids render in-app not-found; known ids are data-driven.
  if (/^\/tables\/[^/]+$/.test(path)) return true; // Unknown ids render in-app not-found; known ids are data-driven.
  if (path.startsWith('/admin/')) return true;
  if (/^\/invite\/[^/]+$/.test(path)) return true;
  return false;
}

export default function middleware(request: Request): Response | undefined {
  const url = new URL(request.url);
  if (isKnownRoute(url.pathname)) return undefined;

  return new Response(
    '<!doctype html><html lang="en"><head><meta name="robots" content="noindex,nofollow"><title>Page not found</title></head><body><main><h1>Page not found</h1><p><a href="/">Back home</a></p></main></body></html>',
    {
      status: 404,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
        'X-Robots-Tag': 'noindex,nofollow',
        'Cache-Control': 'no-store',
      },
    },
  );
}
