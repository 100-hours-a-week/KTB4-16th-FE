import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getCsrfToken } from '../../../shared/api/csrf';
import { fetchJson } from '../../../shared/api/fetchJson';
import { getPopularTracks } from './getPopularTracks';

vi.mock('../../../shared/api/csrf', () => ({ getCsrfToken: vi.fn() }));
vi.mock('../../../shared/api/fetchJson', () => ({ fetchJson: vi.fn() }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getCsrfToken).mockResolvedValue('csrf-token');
  vi.mocked(fetchJson).mockResolvedValue({
    message: '인기 음악 조회 성공',
    data: {
      recordCount: 3,
      music: [{ rank: 1, musicTrackId: 7, title: '밤편지', artistName: '아이유', count: 3 }],
    },
  });
});

describe('getPopularTracks', () => {
  it('uses the public API with CSRF and no authenticated client', async () => {
    const controller = new AbortController();

    await expect(getPopularTracks([10, 20], controller.signal)).resolves.toEqual({
      recordCount: 3,
      music: [{ rank: 1, musicTrackId: 7, title: '밤편지', artistName: '아이유', count: 3 }],
    });

    expect(getCsrfToken).toHaveBeenCalledOnce();
    expect(fetchJson).toHaveBeenCalledWith('/places/popular-tracks/search', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': 'csrf-token' },
      body: JSON.stringify({ placeIds: [10, 20] }),
      signal: controller.signal,
    });
  });

  it('looks up a cluster cell with its original map bounds using the same CSRF flow', async () => {
    const signal = new AbortController().signal;

    await expect(
      getPopularTracks(
        { swLat: 37, swLng: 127, neLat: 38, neLng: 128, clusterLevel: 7, row: 12, column: 34 },
        signal,
      ),
    ).resolves.toMatchObject({ recordCount: 3 });

    expect(getCsrfToken).toHaveBeenCalledOnce();
    expect(fetchJson).toHaveBeenCalledWith('/places/popular-tracks/search?cluster=true', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': 'csrf-token' },
      body: '{"swLat":37,"swLng":127,"neLat":38,"neLng":128,"clusterLevel":7,"row":12,"column":34}',
      signal,
    });
  });

  it('accepts an empty result as a normal response', async () => {
    vi.mocked(fetchJson).mockResolvedValueOnce({
      message: '인기 음악 조회 성공',
      data: { recordCount: 0, music: [] },
    });

    await expect(getPopularTracks([10], new AbortController().signal)).resolves.toEqual({
      recordCount: 0,
      music: [],
    });
  });

  it.each([{ placeIds: [] }, { placeIds: [0] }, { placeIds: [-1] }, { placeIds: [1.5] }])(
    'rejects invalid place IDs: $placeIds',
    async ({ placeIds }) => {
      await expect(getPopularTracks(placeIds, new AbortController().signal)).rejects.toThrow(
        '하나 이상의 올바른 장소 ID가 필요합니다.',
      );
      expect(fetchJson).not.toHaveBeenCalled();
    },
  );

  it('preserves the Spotify link supplied for preview', async () => {
    vi.mocked(fetchJson).mockResolvedValueOnce({
      message: 'ok',
      data: {
        recordCount: 1,
        nextCursor: null,
        music: [
          {
            rank: 1,
            count: 1,
            recordId: 1,
            placeId: 10,
            musicTrackId: 7,
            title: '곡',
            artistName: '가수',
            createdAt: '2026-10-19T12:00:00',
            externalUrl: 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC',
          },
        ],
      },
    });
    const result = await getPopularTracks([10], new AbortController().signal);
    expect(result.music[0]).toMatchObject({
      externalUrl: 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC',
    });
  });
});
