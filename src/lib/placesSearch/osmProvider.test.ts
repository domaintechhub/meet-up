// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('osmPlacesProvider Edge Function fallback', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('falls back to direct OpenStreetMap Overpass when the Edge Function fails to send a request', async () => {
    const invokeMock = vi.fn().mockResolvedValue({
      data: null,
      error: { message: 'Failed to send a request to the Edge Function' },
    });

    vi.doMock('../../supabaseClient', () => ({
      isSupabaseConfigured: true,
      supabase: { functions: { invoke: invokeMock } },
    }));

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          elements: [
            {
              type: 'node',
              id: 101,
              lat: -1.2921,
              lon: 36.8219,
              tags: {
                name: 'Kilimani Roast',
                amenity: 'cafe',
                'addr:city': 'Nairobi',
                'addr:suburb': 'Kilimani',
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const { osmPlacesProvider } = await import('./osmProvider');
    const res = await osmPlacesProvider.search({
      near: { lat: -1.292, lng: 36.822 },
      radiusKm: 10,
      categories: [],
      limit: 12,
      explicitUserTrigger: true,
    });

    expect(invokeMock).toHaveBeenCalledWith('places-search', expect.any(Object));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(res.results).toHaveLength(1);
    expect(res.results[0].name).toBe('Kilimani Roast');
  });

  it('falls back to Nominatim bounded viewbox search when Edge Function and Overpass fail', async () => {
    const invokeMock = vi.fn().mockResolvedValue({
      data: null,
      error: { message: 'Failed to send a request to the Edge Function' },
    });

    vi.doMock('../../supabaseClient', () => ({
      isSupabaseConfigured: true,
      supabase: { functions: { invoke: invokeMock } },
    }));

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('overpass-api.de')) {
        return new Response('Not Acceptable', { status: 406 });
      }
      if (url.includes('nominatim.openstreetmap.org/search')) {
        if (url.includes('q=cafe')) {
          return new Response(
            JSON.stringify([
              {
                osm_type: 'node',
                osm_id: 303,
                lat: '0.5145',
                lon: '35.2701',
                name: 'Java House Eldoret',
                category: 'amenity',
                type: 'cafe',
                display_name: 'Java House Eldoret, Uganda Road, Eldoret, Kenya',
                address: {
                  city: 'Eldoret',
                  suburb: 'Pioneer',
                  road: 'Uganda Road',
                },
                extratags: {
                  opening_hours: '07:00-21:00',
                },
              },
            ]),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response('{}', { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const { osmPlacesProvider } = await import('./osmProvider');
    const res = await osmPlacesProvider.search({
      near: { lat: 0.514, lng: 35.27 },
      radiusKm: 10,
      categories: ['Cafes & Chai'],
      limit: 12,
      explicitUserTrigger: true,
    });

    expect(res.results).toHaveLength(1);
    expect(res.results[0].name).toBe('Java House Eldoret');
    expect(res.results[0].city).toBe('Eldoret');
    expect(res.results[0].openingHours).toBe('07:00-21:00');
  });

  it('falls back to Photon reverse-geocode and area search if Overpass and Nominatim both fail', async () => {
    const invokeMock = vi.fn().mockResolvedValue({
      data: null,
      error: { message: 'Failed to send a request to the Edge Function' },
    });

    vi.doMock('../../supabaseClient', () => ({
      isSupabaseConfigured: true,
      supabase: { functions: { invoke: invokeMock } },
    }));

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('overpass-api.de')) {
        return new Response('Gateway Timeout', { status: 504 });
      }
      if (url.includes('nominatim.openstreetmap.org')) {
        return new Response('Service Unavailable', { status: 503 });
      }
      if (url.includes('photon.komoot.io/reverse')) {
        return new Response(
          JSON.stringify({
            features: [{ properties: { city: 'Nairobi', countrycode: 'ke' } }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('photon.komoot.io/api')) {
        return new Response(
          JSON.stringify({
            features: [
              {
                geometry: { coordinates: [36.822, -1.292] },
                properties: {
                  osm_id: 202,
                  osm_type: 'N',
                  osm_key: 'amenity',
                  osm_value: 'cafe',
                  name: 'Spring Valley Coffee',
                  city: 'Nairobi',
                  district: 'Kilimani',
                  countrycode: 'ke',
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('{}', { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const { osmPlacesProvider } = await import('./osmProvider');
    const res = await osmPlacesProvider.search({
      near: { lat: -1.292, lng: 36.822 },
      radiusKm: 10,
      categories: [],
      limit: 12,
      explicitUserTrigger: true,
    });

    expect(res.results).toHaveLength(1);
    expect(res.results[0].name).toBe('Spring Valley Coffee');
  });

  it('does not bypass Edge Function rate-limit errors', async () => {
    const invokeMock = vi.fn().mockResolvedValue({
      data: null,
      error: {
        message: 'Edge Function returned a non-2xx status code',
        context: new Response(
          JSON.stringify({ code: 'RATE_LIMITED', error: 'Rate limit exceeded' }),
          { status: 429, headers: { 'Content-Type': 'application/json' } },
        ),
      },
    });

    vi.doMock('../../supabaseClient', () => ({
      isSupabaseConfigured: true,
      supabase: { functions: { invoke: invokeMock } },
    }));

    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const { osmPlacesProvider } = await import('./osmProvider');
    await expect(
      osmPlacesProvider.search({
        near: { lat: -1.292, lng: 36.822 },
        radiusKm: 10,
        categories: [],
        limit: 12,
        explicitUserTrigger: true,
      }),
    ).rejects.toMatchObject({ code: 'RATE_LIMITED' });

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
