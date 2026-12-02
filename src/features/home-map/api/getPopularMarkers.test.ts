import { afterEach, describe, expect, it, vi } from 'vitest';

import { getPopularClusters } from './getPopularMarkers';

const bounds = { swLat: 37, swLng: 127, neLat: 38, neLng: 128 };
const cell = {
  row: 12,
  column: 34,
  latitude: 37.2,
  longitude: 127.1,
  placeCount: 2,
  recordsCount: 5,
};

afterEach(() => vi.unstubAllGlobals());

describe('getPopularClusters', () => {
  it('requests and parses the server grid at the specified viewport level', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ message: 'ok', data: [cell] }));
    vi.stubGlobal('fetch', fetch);
    const signal = new AbortController().signal;

    await expect(getPopularClusters(bounds, 7, signal)).resolves.toEqual([cell]);

    const [url, options] = fetch.mock.calls[0];
    expect(url.pathname).toBe('/api/places/popular');
    expect(Object.fromEntries(url.searchParams.entries())).toEqual({
      swLat: '37',
      swLng: '127',
      neLat: '38',
      neLng: '128',
      clusterLevel: '7',
    });
    expect(options).toEqual({ signal });
  });

  it('rejects a non-integer cell identifier before the map can display it', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ message: 'ok', data: [{ ...cell, row: 1.5 }] })),
    );

    await expect(getPopularClusters(bounds, 7, new AbortController().signal)).rejects.toThrow(
      '인기 자물쇠 클러스터 항목 형식이 올바르지 않습니다.',
    );
  });
});
