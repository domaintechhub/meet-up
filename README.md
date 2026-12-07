# ThirdPlace Kenya

A warm, frontend-only neighborhood meetup directory for Kenya (Nairobi, Mombasa, Kisumu, Nakuru, and Eldoret). Neighbors share open hours for pour-over coffee, spiced Kenyan chai, Karura forest walks, co-working, and Bao or chess tables in welcoming public places.

## Getting Started

Install dependencies and start the Vite development server on port `3000`:

```bash
npm install
npm run dev
```

Build for production or type-check:

```bash
npm run build
npm run lint
```

## Deploying to Vercel (Production Setup)

Production builds require Supabase credentials (`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`) to run the live directory. If they are missing in production (and `VITE_ALLOW_DEMO_IN_PROD=true` is not set), the build logs a warning and deploys the friendly `"We're getting things ready"` maintenance page instead of demo data.

1. Open your **Vercel Project Settings -> Environment Variables**.
2. Add the following variables for **Production** (and Preview if desired):
   - `VITE_SUPABASE_URL` — your Supabase project URL (`https://<project-ref>.supabase.co`)
   - `VITE_SUPABASE_ANON_KEY` — your Supabase anonymous public key
   - `VITE_SITE_URL` — your canonical site URL (e.g. `https://your-site.vercel.app`) for OpenGraph share images and links
3. **Redeploy** the project in Vercel (Vite bakes `VITE_*` variables into the bundle at build time, so changing environment variables only takes effect after a fresh deployment).
4. Apply the SQL schema and migrations (`supabase/schema.sql`, `supabase/admin.sql`, and `supabase/migrations/*.sql`) in your Supabase SQL Editor.

## Tech Stack

- **React 19** + **TypeScript**
- **Vite** for bundling and asset hashing
- **Tailwind CSS v4** (`@tailwindcss/vite`)
- **Lucide React** for UI icons
- **Motion** for reduced-motion-aware transitions

## Folder Structure

```text
src/
├── assets/          # Bundled photography & ES image imports
├── components/      # UI views, cards, carousels, and modals
├── data/            # Seed Kenyan neighbors and open tables data
├── App.tsx          # Root application shell
├── index.css        # Theme tokens, typography, and motion rules
└── main.tsx         # Application entry point
```

## Real Map Places Search

When a search returns few or no local places, or when using **Near me** / **Search this area**, the app queries a real map provider scoped to Kenya and filters results to ThirdPlace categories (`Cafes & Chai`, `Parks & Trails`, `Markets & Music`, `Lakeside & Coast`, `Culture & Heritage`).

- **Client provider switch**: Set `VITE_PLACES_PROVIDER` to `osm` (default), `google`, or `mapbox`.
- **Production Edge Function**: `supabase/functions/places-search/index.ts` enforces Kenya bounding boxes, rate limits (30/hr signed-in, 10/hr anonymous), 1 req/s upstream throttling, and 7-day caching in `places_cache` (`supabase/migrations/007_places.sql`). Provider keys (`GOOGLE_PLACES_API_KEY`, `MAPBOX_ACCESS_TOKEN`, `PLACES_USER_AGENT`) stay strictly server-side.
- **OpenStreetMap attribution**: Displays `© OpenStreetMap contributors` on all map tiles and OSM place results.

