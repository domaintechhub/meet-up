# Storage setup

Migration `028_storage_buckets.sql` creates the buckets and RLS policies.

| Bucket | Public read | Writes |
|---|---|---|
| `avatars` | yes (existing public URL flow) | authenticated, own `user_id/*` folder |
| `venue-images` | yes | authenticated, own `user_id/*` folder, image MIME + 5 MB |
| `public-assets` | yes | admin only |

## CORS (Dashboard → Storage → Settings)

Supabase Storage CORS is project configuration, not SQL. Set:

- Allowed origins: `https://www.thirdplacecoffee.online`, `http://localhost:3000`
- Allowed methods: `GET, HEAD, POST, PUT, DELETE`
- Allowed headers: `*`
- Max age: `3600`

## Asset locations

The site already serves `og-image.jpg`, `favicon.svg`, `apple-touch-icon.svg`
and `manifest.json` from Vercel `public/`. Do not duplicate those into
`public-assets` unless the app is changed to read them from Supabase.

## Notes

- Do not make `avatars` private without changing `uploadProfilePhoto()` and
  `getPublicUrl()` in `src/lib/dataService.ts`; existing avatar URLs would break.
- `venue-images` and `public-assets` are empty until real files are uploaded.
  Empty buckets are not a launch blocker by themselves.
