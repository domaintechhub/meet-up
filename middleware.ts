const KNOWN_EXACT_ROUTES = new Set([
  '/',
  '/browse',
  '/free-today',
  '/tables',
  '/post',
  '/me',
  '/settings',
  '/cities',
  '/sitemap',
  '/login',
  '/signin',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/auth/callback',
  '/privacy',
  '/terms',
  '/safety',
  '/about',
  '/contact',
  '/admin',
]);

const KNOWN_ACTIVITIES = new Set(['coffee', 'walks', 'board-games', 'co-working', 'books-film']);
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
  // Let Vercel serverless functions (e.g. POST /api/contact) reach their handlers.
  if (path === '/api' || path.startsWith('/api/')) return true;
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
    `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Page not found · ThirdPlace Kenya</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    min-height: 100vh;
    display: grid;
    place-items: center;
    padding: 24px;
    background: #faf7f0;
    color: #1f2a24;
    font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  }
  main { max-width: 34rem; text-align: center; }
  .kicker {
    margin: 0 0 12px;
    font-size: 0.8rem;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: #6b7a70;
  }
  h1 { margin: 0 0 12px; font-size: clamp(1.6rem, 4vw, 2.2rem); line-height: 1.2; }
  p { margin: 0 0 24px; font-size: 1rem; line-height: 1.6; color: #4a5a50; }
  nav { display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; }
  a {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    padding: 10px 18px;
    border-radius: 999px;
    border: 1px solid #d8d2c4;
    background: #ffffff;
    color: #1f2a24;
    font-weight: 600;
    text-decoration: none;
  }
  a.primary { background: #2f5d46; border-color: #2f5d46; color: #ffffff; }
  a:focus-visible { outline: 3px solid #2f5d46; outline-offset: 2px; }
</style>
</head>
<body>
<main>
  <p class="kicker">404 · Page not found</p>
  <h1>This corner table isn&rsquo;t on our map yet</h1>
  <p>The page you followed may have moved, or the link has a typo. Head back to find neighbours free for coffee or open tables nearby.</p>
  <nav aria-label="Helpful links">
    <a class="primary" href="/">Back home</a>
    <a href="/browse">Browse people</a>
    <a href="/tables">Open tables</a>
  </nav>
</main>
</body>
</html>`,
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
