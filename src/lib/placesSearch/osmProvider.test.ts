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

  it('falls back to Photon nearby search if both Edge Function and Overpass mirrors fail', async () => {
    const invokeMock = vi.fn().mockResolvedValue({
      data: null,
      error: { message: 'Failed to send a request to the Edge Function' },
    });

    vi.doMock('../../supabaseClient', () => ({
      isSupabaseConfigured: true,
      supabase: { functions: { invoke: invokeMock } },
    }));

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('Gateway Timeout', { status: 504 }))
      .mockResolvedValueOnce(new Response('Gateway Timeout', { status: 504 }))
      .mockResolvedValueOnce(
        new Response(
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
