# Places Provider Setup — fix Nominatim 403 + optional providers

Finding: `/tables` `places-search` returned `PROVIDER_ERROR` / `Nominatim
responded with 403`. Supabase `places-search` itself responds; OSM Nominatim
refuses. **No secrets in repo. No dashboard changes were made.** Apply + test on
staging first.

## Keep OSM Nominatim (free; provider `osm`)
Requirements from OSM Nominatim usage policy + ODbL attribution:
- [ ] `User-Agent` identifies app + contact + valid reachable site/email.
      Repo default: `ThirdPlaceKenya/1.0 (https://thirdplacecoffee.online;
      thirdplacecoffeeke@gmail.com)`. Better set `PLACES_USER_AGENT` explicitly.
      No `User-Agent` spoofing; don't send a browser-only UA.
- [ ] `Referer` valid app origin. Repo default `https://thirdplacecoffee.online`;
      set `PLACES_REFERER`.
- [ ] **Contact:** `SUPPORT_EMAIL` / `PLACES_CONTACT` / `PLACES_USER_AGENT`
      includes real contact email; Nominatim says contact via UA or Referer.
- [ ] **Rate limit:** `waitForProviderSlot` enforces **1 req/sec** per provider
      via `places_provider_throttle`. App `placesSearch` uses cache + client
      cache; don't hammer; no verify loops. Nominatim production scale should
      use own instance / verified permission. 
- [ ] **Cache:** `places_cache`; don't clear aggressively; cache failures don't
      block but don't retry in a loop.
- [ ] **Attribution:** `OSM_ATTRIBUTION`, OpenStreetMap link; map tiles
      attribution separate.
- [ ] Test a simple query e.g. `Nairobi coffee`, `Karen`, `Kilimani`, `Mombasa`;
      inspect Nominatim response status + body (no secrets); confirm `403`
      cause. If still `403`, Nominatim may be blocking shared serverless IPs;
      consider provider below or self-hosted Nominatim + `PLACES_NOMINATIM_URL`
      would require code change (not present). 

## Google Places (optional `PLACES_PROVIDER=google`)
- [ ] `GOOGLE_PLACES_API_KEY` **Edge Function secret only**; never `VITE_*`;
      never print/commit.
- [ ] `PLACES_PROVIDER=google`. 
- [ ] Google Cloud Console restrict API key by API (Places) + application/IP
      appropriate for Supabase Edge server-side; billing; quotas; check
      Google attribution + terms. Confirm actual fields supported by repo
      before relying. Redeploy `places-search`. 
- [ ] Fallback OSM if Google fails? app just shows `PROVIDER_ERROR`; test
      before launch.

## Mapbox (optional `PLACES_PROVIDER=mapbox`)
- [ ] `MAPBOX_ACCESS_TOKEN` **Edge Function secret only**; never `VITE_*`;
      never print/commit. Public `VITE_MAPBOX...` tokens are not a substitute
      for server secrets; none added. 
- [ ] `PLACES_PROVIDER=mapbox`. Confirm repo Mapbox endpoint + permissions +
      token restrictions + attribution. Redeploy.

## Verify
- [ ] One `places-search` query on staging. Verify `results`, `provider`,
      `attribution`, `cached`, `totalBeforeFilter`, no `PROVIDER_ERROR`.
- [ ] `/tables`, `/tables/*`, map + place picker render + realtime + search.
- [ ] Production check after deployment + `bash scripts/verify-prod.sh
      https://thirdplacecoffee.online`; **not in loops.**
