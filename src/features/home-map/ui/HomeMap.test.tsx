import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { type ReactNode, useState } from 'react';
import userEvent from '@testing-library/user-event';
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useNavigationType,
} from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { HomeMap } from './HomeMap';

const mocks = vi.hoisted(() => {
  type Listener = (...args: unknown[]) => void;
  let listeners = new Map<object, Map<string, Listener>>();
  const markers: Array<{ setImage: ReturnType<typeof vi.fn>; setMap: ReturnType<typeof vi.fn> }> =
    [];
  const markerOptions: Array<Record<string, unknown>> = [];
  const markerImageSources: string[] = [];
  const clusterers: Array<{
    addMarkers: ReturnType<typeof vi.fn>;
    clear: ReturnType<typeof vi.fn>;
  }> = [];
  const clustererOptions: Array<Record<string, unknown>> = [];
  const customOverlayOptions: Array<Record<string, unknown>> = [];
  const customOverlayContainers: HTMLElement[] = [];
  const mapOptions: Array<Record<string, unknown>> = [];
  const maps: object[] = [];
  const resizeCallbacks: Array<() => void> = [];
  const observe = vi.fn();
  const disconnect = vi.fn();
  const relayout = vi.fn();
  let level = 5;
  let bounds = { swLat: 37, swLng: 127, neLat: 38, neLng: 128 };
  let currentCenter = { getLat: () => 37.2, getLng: () => 127.1 };
  const setCenter = vi.fn();
  const setOverlayPosition = vi.fn();

  const addListener = (target: object, eventName: string, listener: Listener) => {
    const targetListeners = listeners.get(target) ?? new Map<string, Listener>();
    targetListeners.set(eventName, listener);
    listeners.set(target, targetListeners);
  };

  return {
    maps,
    resizeCallbacks,
    observe,
    disconnect,
    relayout,
    get level() {
      return level;
    },
    changeLevel(nextLevel: number) {
      level = nextLevel;
    },
    get bounds() {
      return bounds;
    },
    changeBounds(nextBounds: typeof bounds) {
      bounds = nextBounds;
    },
    get currentCenter() {
      return currentCenter;
    },
    moveCenter(latitude: number, longitude: number) {
      currentCenter = { getLat: () => latitude, getLng: () => longitude };
    },
    triggerIdle() {
      listeners.get(maps[0])?.get('idle')?.();
    },
    getMyMarkers: vi.fn(),
    getMyPlaceRecords: vi.fn(),
    getPopularMarkers: vi.fn(),
    getPopularClusters: vi.fn(),
    getPopularTracks: vi.fn(),
    fetchAuthenticatedJson: vi.fn(),
    addListener,
    markers,
    markerOptions,
    markerImageSources,
    clusterers,
    clustererOptions,
    customOverlayOptions,
    customOverlayContainers,
    mapOptions,
    setCenter,
    setOverlayPosition,
    reset() {
      listeners = new Map<object, Map<string, Listener>>();
      maps.splice(0);
      resizeCallbacks.splice(0);
      level = 5;
      bounds = { swLat: 37, swLng: 127, neLat: 38, neLng: 128 };
      relayout.mockReset();
      currentCenter = { getLat: () => 37.2, getLng: () => 127.1 };
      markers.splice(0);
      markerOptions.splice(0);
      markerImageSources.splice(0);
      clusterers.splice(0);
      clustererOptions.splice(0);
      customOverlayOptions.splice(0);
      customOverlayContainers.splice(0);
      mapOptions.splice(0);
    },
    triggerMarker(index: number) {
      const marker = markers[index];
      listeners.get(marker)?.get('click')?.();
    },
    triggerCluster(markerIndexes: number[]) {
      const clusterer = clusterers[0];
      const cluster = {
        getMarkers: () => markerIndexes.map((index) => markers[index]),
        getCenter: () => ({ getLat: () => 37.2, getLng: () => 127.1 }),
        getClusterMarker: () => ({ setMap: vi.fn(), setZIndex: vi.fn() }),
      };
      listeners.get(clusterer)?.get('clusterclick')?.(cluster);
    },
  };
});

vi.mock('../../../entities/session/model/useSession', () => ({
  useSession: () => ({
    fetchAuthenticatedJson: mocks.fetchAuthenticatedJson,
    isAuthenticated: true,
  }),
}));
vi.mock('../api/getMyMarkers', () => ({ getMyMarkers: mocks.getMyMarkers }));
vi.mock('../api/getMyPlaceRecords', () => ({ getMyPlaceRecords: mocks.getMyPlaceRecords }));
vi.mock('../api/getPopularMarkers', () => ({
  getPopularMarkers: mocks.getPopularMarkers,
  getPopularClusters: mocks.getPopularClusters,
}));
vi.mock('../api/getPopularTracks', () => ({ getPopularTracks: mocks.getPopularTracks }));
vi.mock('../../../shared/config/env', () => ({
  env: { apiBaseUrl: '/api', kakaoMapAppKey: 'test' },
}));
vi.mock('../lib/kakaoMap', () => {
  class Marker {
    setImage = vi.fn();
    setMap = vi.fn();

    constructor(options: Record<string, unknown>) {
      mocks.markers.push(this);
      mocks.markerOptions.push(options);
    }
  }

  class MarkerClusterer {
    addMarkers = vi.fn();
    clear = vi.fn();

    constructor(options: Record<string, unknown>) {
      mocks.clusterers.push(this);
      mocks.clustererOptions.push(options);
    }
  }

  const mapContainers = new WeakMap<object, HTMLElement>();
  const event = {
    addListener: mocks.addListener,
    removeListener: vi.fn(),
  };

  return {
    loadKakaoMapSdk: vi.fn().mockResolvedValue({
      maps: {
        LatLng: class {
          constructor(
            public latitude: number,
            public longitude: number,
          ) {}

          getLat() {
            return this.latitude;
          }

          getLng() {
            return this.longitude;
          }
        },
        Point: class {},
        Size: class {},
        MarkerImage: class {
          constructor(source: string) {
            mocks.markerImageSources.push(source);
          }
        },
        Map: class {
          constructor(_container: HTMLElement, options: Record<string, unknown>) {
            mocks.mapOptions.push(options);
            mocks.maps.push(this);
            mapContainers.set(this, _container);
          }

          getBounds() {
            return {
              getSouthWest: () => ({
                getLat: () => mocks.bounds.swLat,
                getLng: () => mocks.bounds.swLng,
              }),
              getNorthEast: () => ({
                getLat: () => mocks.bounds.neLat,
                getLng: () => mocks.bounds.neLng,
              }),
            };
          }

          getLevel() {
            return mocks.level;
          }

          getCenter() {
            return mocks.currentCenter;
          }
          relayout = mocks.relayout;
          setCenter = mocks.setCenter;
        },
        Marker,
        CustomOverlay: class {
          private wrapper?: HTMLElement;
          setMap = vi.fn((map: object | null) => {
            if (map && this.wrapper) {
              mapContainers.get(map)?.append(this.wrapper);
            } else {
              this.wrapper?.remove();
            }
          });
          setZIndex = vi.fn();
          setPosition = mocks.setOverlayPosition;

          constructor(options: Record<string, unknown>) {
            mocks.customOverlayOptions.push(options);
            if (options.content instanceof HTMLElement) {
              const wrapper = document.createElement('div');
              wrapper.append(options.content);
              mocks.customOverlayContainers.push(wrapper);
              this.wrapper = wrapper;
              if (typeof options.map === 'object' && options.map !== null) {
                mapContainers.get(options.map)?.append(wrapper);
              }
            }
          }
        },
        MarkerClusterer,
        event,
      },
    }),
  };
});

const popularMarkers = [
  {
    placeId: 10,
    recordsCount: 1,
    legalDongCode: null,
    legalDongName: null,
    latitude: 37.2,
    longitude: 127.1,
  },
  {
    placeId: 11,
    recordsCount: 1,
    legalDongCode: null,
    legalDongName: null,
    latitude: 37.21,
    longitude: 127.11,
  },
];

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('VITE_MAP_SERVER_CLUSTERING', 'false');
  mocks.reset();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        mocks.resizeCallbacks.push(callback);
      }
      observe = mocks.observe;
      disconnect = mocks.disconnect;
    },
  );
  vi.stubGlobal('matchMedia', undefined);
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    callback(0);
    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  useSuccessfulGeolocation(37.2, 127.1);
  mocks.getPopularMarkers.mockResolvedValue(popularMarkers);
  mocks.getPopularTracks.mockResolvedValue({
    recordCount: 1,
    music: [{ rank: 1, musicTrackId: 7, title: '밤편지', artistName: '아이유', count: 1 }],
  });
  mocks.getMyMarkers.mockResolvedValue([
    {
      placeId: 22,
      legalDongName: '테스트동',
      myRecordsCount: 1,
      latitude: 37.2,
      longitude: 127.1,
    },
  ]);
  mocks.getMyPlaceRecords.mockResolvedValue({ records: [], nextCursor: null });
});

describe('HomeMap responsive panel', () => {
  it('relayouts after a container resize without losing selection or requesting GPS again', async () => {
    const getCurrentPosition = useSuccessfulGeolocation(37.2, 127.1);
    const { container, unmount } = renderHomeMap();
    await waitFor(() => expect(mocks.markers).toHaveLength(2));
    act(() => mocks.triggerMarker(0));
    expect(await screen.findByText('밤편지')).toBeInTheDocument();
    const selectedRegion = screen.getByRole('region', { name: '선택 영역 인기 음악' });
    const mapElement = container.querySelector('.home-map-instance');
    if (!(mapElement instanceof HTMLElement)) throw new Error('Expected map container');
    let width = 700;
    vi.spyOn(mapElement, 'getBoundingClientRect').mockImplementation(() => ({
      width,
      height: 480,
      x: 0,
      y: 0,
      top: 0,
      right: width,
      bottom: 480,
      left: 0,
      toJSON: () => ({}),
    }));
    mocks.relayout.mockImplementation(() => mocks.triggerIdle());
    mocks.moveCenter(37.55, 127.05);
    const centerBeforeResize = mocks.currentCenter;

    await act(async () => mocks.resizeCallbacks.forEach((callback) => callback()));
    act(() => mocks.triggerIdle());
    expect(mocks.relayout).toHaveBeenCalledOnce();
    expect(mocks.setCenter).toHaveBeenLastCalledWith(centerBeforeResize);
    expect(selectedRegion).toHaveAttribute('aria-hidden', 'false');
    expect(screen.getByText('밤편지')).toBeInTheDocument();
    expect(mocks.getPopularTracks).toHaveBeenCalledOnce();
    expect(mocks.getPopularMarkers).toHaveBeenCalledTimes(2);
    expect(mocks.mapOptions).toHaveLength(1);
    expect(getCurrentPosition).toHaveBeenCalledOnce();
    expect(mocks.observe).toHaveBeenCalledWith(mapElement);

    await act(async () => mocks.resizeCallbacks.forEach((callback) => callback()));
    expect(mocks.relayout).toHaveBeenCalledOnce();
    width = 600;
    await act(async () => mocks.resizeCallbacks.forEach((callback) => callback()));
    expect(mocks.relayout).toHaveBeenCalledTimes(2);
    unmount();
    expect(mocks.disconnect).toHaveBeenCalledOnce();
    await act(async () => mocks.resizeCallbacks.forEach((callback) => callback()));
    expect(mocks.relayout).toHaveBeenCalledTimes(2);
  });

  it.each(['popular', 'mine'] as const)(
    'fetches newly exposed %s markers after resize while preserving the selected sheet and focus',
    async (mapMode) => {
      const getCurrentPosition = useSuccessfulGeolocation(37.2, 127.1);
      const markersApi = mapMode === 'popular' ? mocks.getPopularMarkers : mocks.getMyMarkers;
      const initialMarkers =
        mapMode === 'popular'
          ? popularMarkers
          : [
              {
                placeId: 22,
                legalDongName: '테스트동',
                myRecordsCount: 1,
                latitude: 37.2,
                longitude: 127.1,
              },
            ];
      mocks.getMyPlaceRecords.mockResolvedValue({
        records: [
          {
            recordId: 100,
            placeId: 22,
            musicTrackId: 7,
            title: '밤편지',
            artistName: '아이유',
            albumImageUrl: null,
            createdAt: '2026-10-24T00:00:00',
          },
        ],
        nextCursor: 'next-cursor',
      });
      const { container } = renderHomeMap({ initialState: { mapMode } });
      await waitFor(() => expect(mocks.markers).toHaveLength(initialMarkers.length));
      act(() => mocks.triggerMarker(0));
      await screen.findByText('밤편지');
      const sheetName = mapMode === 'popular' ? '선택 영역 인기 음악' : '내 자물쇠 목록';
      const closeName = mapMode === 'popular' ? '인기 음악 목록 닫기' : '내 자물쇠 목록 닫기';
      const selectedRegion = screen.getByRole('region', { name: sheetName });
      const selectedFocus = screen.getByRole('button', { name: closeName });
      expect(selectedFocus).toHaveFocus();
      const previousMarkers = [...mocks.markers];
      const nextBounds = { swLat: 36.5, swLng: 126.5, neLat: 38.5, neLng: 128.5 };
      const newMarker = { ...initialMarkers[0], placeId: 99, latitude: 38.25, longitude: 128.25 };
      let resolveMarkers: ((response: Array<(typeof initialMarkers)[number]>) => void) | undefined;
      markersApi.mockImplementationOnce(
        () =>
          new Promise<Array<(typeof initialMarkers)[number]>>((resolve) => {
            resolveMarkers = resolve;
          }),
      );
      const mapElement = container.querySelector('.home-map-instance');
      if (!(mapElement instanceof HTMLElement)) throw new Error('Expected map container');
      vi.spyOn(mapElement, 'getBoundingClientRect').mockReturnValue({
        width: 900,
        height: 600,
      } as DOMRect);
      mocks.relayout.mockImplementation(() => {
        mocks.changeBounds(nextBounds);
        mocks.triggerIdle();
      });

      act(() => mocks.resizeCallbacks.forEach((callback) => callback()));
      act(() => {
        mocks.triggerIdle();
        mocks.triggerIdle();
      });
      expect(markersApi).toHaveBeenCalledTimes(2);
      expect(markersApi.mock.calls[1][0]).toEqual(nextBounds);
      expect(selectedRegion).toHaveAttribute('aria-hidden', 'false');
      expect(selectedFocus).toHaveFocus();
      expect(previousMarkers.every((marker) => marker.setMap.mock.calls.length === 0)).toBe(true);
      await act(async () => resolveMarkers?.([...initialMarkers, newMarker]));

      expect(mocks.clusterers[0].addMarkers).toHaveBeenLastCalledWith(
        mocks.markers.slice(initialMarkers.length),
      );
      expect(mocks.markerOptions.at(-1)).toMatchObject({
        position: { latitude: 38.25, longitude: 128.25 },
      });
      expect(screen.getByText('밤편지')).toBeInTheDocument();
      expect(selectedRegion).toHaveAttribute('aria-hidden', 'false');
      expect(selectedRegion).toHaveTextContent('선택한 장소 1곳');
      expect(selectedFocus).toHaveFocus();
      expect(getCurrentPosition).toHaveBeenCalledOnce();
      expect(mocks.mapOptions).toHaveLength(1);
      if (mapMode === 'popular') {
        expect(mocks.getPopularTracks).toHaveBeenCalledOnce();
        expect(mocks.getPopularTracks.mock.calls[0][0]).toEqual([10]);
      } else {
        expect(mocks.getMyPlaceRecords).toHaveBeenCalledOnce();
        mocks.getMyPlaceRecords.mockResolvedValueOnce({ records: [], nextCursor: null });
        fireEvent.click(screen.getByRole('button', { name: '더 보기' }));
        await waitFor(() => expect(mocks.getMyPlaceRecords).toHaveBeenCalledTimes(2));
        expect(mocks.getMyPlaceRecords.mock.calls[1].slice(0, 2)).toEqual([[22], 'next-cursor']);
      }
    },
  );

  it('keeps existing markers and the selected result when a resize bounds request fails', async () => {
    renderHomeMap();
    await waitFor(() => expect(mocks.markers).toHaveLength(2));
    act(() => mocks.triggerMarker(0));
    await screen.findByText('밤편지');
    const closeButton = screen.getByRole('button', { name: '인기 음악 목록 닫기' });
    const mapElement = document.querySelector('.home-map-instance');
    if (!(mapElement instanceof HTMLElement)) throw new Error('Expected map container');
    vi.spyOn(mapElement, 'getBoundingClientRect').mockReturnValue({
      width: 900,
      height: 600,
    } as DOMRect);
    mocks.getPopularMarkers.mockRejectedValueOnce(new Error('Resize marker fetch failed'));

    await act(async () => mocks.resizeCallbacks.forEach((callback) => callback()));

    expect(mocks.getPopularMarkers).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('alert')).toHaveTextContent('인기 자물쇠를 불러오지 못했어요');
    expect(mocks.markers).toHaveLength(2);
    expect(mocks.markers.every((marker) => marker.setMap.mock.calls.length === 0)).toBe(true);
    expect(screen.getByRole('region', { name: '선택 영역 인기 음악' })).toHaveAttribute(
      'aria-hidden',
      'false',
    );
    expect(screen.getByText('밤편지')).toBeInTheDocument();
    expect(closeButton).toHaveFocus();
    expect(mocks.getPopularTracks).toHaveBeenCalledOnce();
  });

  it('aborts superseded resize requests and ignores their late marker responses', async () => {
    renderHomeMap();
    await waitFor(() => expect(mocks.markers).toHaveLength(2));
    act(() => mocks.triggerMarker(0));
    await screen.findByText('밤편지');
    const closeButton = screen.getByRole('button', { name: '인기 음악 목록 닫기' });
    let resolveFirst: ((markers: typeof popularMarkers) => void) | undefined;
    let resolveLatest: ((markers: typeof popularMarkers) => void) | undefined;
    mocks.getPopularMarkers
      .mockImplementationOnce(
        () =>
          new Promise<typeof popularMarkers>((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise<typeof popularMarkers>((resolve) => {
            resolveLatest = resolve;
          }),
      );
    const mapElement = document.querySelector('.home-map-instance');
    if (!(mapElement instanceof HTMLElement)) throw new Error('Expected map container');
    let width = 900;
    vi.spyOn(mapElement, 'getBoundingClientRect').mockImplementation(
      () => ({ width, height: 600 }) as DOMRect,
    );
    mocks.relayout.mockImplementation(() => {
      mocks.changeBounds({
        swLat: 36.5,
        swLng: 126.5,
        neLat: 38.5,
        neLng: width === 900 ? 128.5 : 129,
      });
      mocks.triggerIdle();
    });
    act(() => mocks.resizeCallbacks.forEach((callback) => callback()));
    const firstSignal = mocks.getPopularMarkers.mock.calls[1][1] as AbortSignal;
    width = 1000;
    act(() => mocks.resizeCallbacks.forEach((callback) => callback()));
    act(() => mocks.triggerIdle());
    expect(mocks.getPopularMarkers).toHaveBeenCalledTimes(3);
    expect(firstSignal.aborted).toBe(true);
    const latestSignal = mocks.getPopularMarkers.mock.calls[2][1] as AbortSignal;
    expect(latestSignal.aborted).toBe(false);

    const newestMarker = { ...popularMarkers[0], placeId: 100, latitude: 38.4, longitude: 128.8 };
    await act(async () => resolveLatest?.([...popularMarkers, newestMarker]));
    expect(mocks.markerOptions.at(-1)).toMatchObject({
      position: { latitude: 38.4, longitude: 128.8 },
    });
    const markersAfterLatestResponse = [...mocks.markers];
    await act(async () =>
      resolveFirst?.([{ ...popularMarkers[0], placeId: 99, latitude: 38.25, longitude: 128.25 }]),
    );
    expect(mocks.markers).toEqual(markersAfterLatestResponse);
    expect(mocks.clusterers[0].addMarkers).toHaveBeenCalledTimes(2);
    expect(screen.getByText('밤편지')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: '선택 영역 인기 음악' })).toHaveAttribute(
      'aria-hidden',
      'false',
    );
    expect(closeButton).toHaveFocus();
    expect(mocks.getPopularTracks).toHaveBeenCalledOnce();
  });

  it('continues refreshing markers for an actual map movement after a resize', async () => {
    renderHomeMap();
    await waitFor(() => expect(mocks.markers).toHaveLength(2));
    const mapElement = document.querySelector('.home-map-instance');
    if (!(mapElement instanceof HTMLElement)) throw new Error('Expected map container');
    vi.spyOn(mapElement, 'getBoundingClientRect').mockReturnValue({
      width: 700,
      height: 480,
    } as DOMRect);
    act(() => mocks.resizeCallbacks.forEach((callback) => callback()));
    act(() => mocks.triggerIdle());
    mocks.moveCenter(37.6, 127.2);
    act(() => mocks.triggerIdle());
    await waitFor(() => expect(mocks.getPopularMarkers).toHaveBeenCalledTimes(3));
  });

  it('keeps the existing map when location callback props change identity', async () => {
    const getCurrentPosition = useSuccessfulGeolocation(37.2, 127.1);
    const initial = vi.fn();
    const next = vi.fn();
    const view = render(
      <MemoryRouter>
        <HomeMap onCurrentLocationResolved={initial} onInitialCenterResolved={initial} />
      </MemoryRouter>,
    );
    await waitFor(() => expect(mocks.markers).toHaveLength(2));
    act(() => mocks.triggerMarker(0));
    await screen.findByText('밤편지');
    view.rerender(
      <MemoryRouter>
        <HomeMap onCurrentLocationResolved={next} onInitialCenterResolved={next} />
      </MemoryRouter>,
    );
    await act(async () => undefined);

    expect(mocks.mapOptions).toHaveLength(1);
    expect(getCurrentPosition).toHaveBeenCalledOnce();
    expect(screen.getByRole('region', { name: '선택 영역 인기 음악' })).toHaveAttribute(
      'aria-hidden',
      'false',
    );
    fireEvent.click(screen.getByRole('button', { name: '내 위치로 이동' }));
    await waitFor(() => expect(next).toHaveBeenCalledOnce());
  });

  it('keeps mobile actions accessible once when a selected sheet opens in a wide window', async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    renderHomeMap({
      overview: <button>추천 시작</button>,
      primaryAction: <button>자물쇠 생성</button>,
    });
    await waitFor(() => expect(mocks.markers).toHaveLength(2));
    act(() => mocks.triggerMarker(0));
    await screen.findByText('밤편지');

    for (const name of ['추천 시작', '자물쇠 생성']) {
      const action = screen.getByRole('button', { name });
      expect(screen.getAllByRole('button', { name })).toHaveLength(1);
      expect(action.parentElement).not.toHaveAttribute('inert');
      expect(action.parentElement).not.toHaveAttribute('aria-hidden', 'true');
    }
    fireEvent.click(screen.getByRole('button', { name: '인기 음악 목록 닫기' }));
    expect(screen.getByRole('button', { name: '추천 시작' })).toBeEnabled();
  });
});

describe('HomeMap current location overlay', () => {
  it('rechecks GPS and recenters the map and location marker when requested', async () => {
    const user = userEvent.setup();
    const onCurrentLocationResolved = vi.fn();
    renderHomeMap({ onCurrentLocationResolved });

    const button = await screen.findByRole('button', { name: '내 위치로 이동' });
    const getCurrentPosition = useSuccessfulGeolocation(37.501, 127.031);
    await user.click(button);

    await waitFor(() => {
      expect(getCurrentPosition).toHaveBeenCalledOnce();
      expect(getCurrentPosition).toHaveBeenCalledWith(
        expect.any(Function),
        expect.any(Function),
        expect.objectContaining({ maximumAge: 0 }),
      );
      expect(mocks.setCenter).toHaveBeenCalledWith({ latitude: 37.501, longitude: 127.031 });
      expect(mocks.setOverlayPosition).toHaveBeenCalledWith({
        latitude: 37.501,
        longitude: 127.031,
      });
      expect(onCurrentLocationResolved).toHaveBeenLastCalledWith({
        latitude: 37.501,
        longitude: 127.031,
      });
    });
  });

  it('keeps the map in place after a GPS timeout and allows another attempt', async () => {
    const user = userEvent.setup();
    renderHomeMap();
    const button = await screen.findByRole('button', { name: '내 위치로 이동' });

    useFailedGeolocation(3);
    await user.click(button);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '현재 위치를 다시 확인하지 못했어요.',
    );
    expect(mocks.setCenter).not.toHaveBeenCalled();
    expect(button).toBeEnabled();

    useSuccessfulGeolocation(37.501, 127.031);
    await user.click(button);

    await waitFor(() => expect(mocks.setCenter).toHaveBeenCalledOnce());
    expect(screen.queryByText('현재 위치를 다시 확인하지 못했어요.')).not.toBeInTheDocument();
  });

  it('hides the recenter button if permission is revoked on recheck', async () => {
    const user = userEvent.setup();
    renderHomeMap();
    const button = await screen.findByRole('button', { name: '내 위치로 이동' });

    useFailedGeolocation(1);
    await user.click(button);

    expect(await screen.findByRole('alert')).toHaveTextContent('위치 권한이 필요해요');
    expect(screen.queryByRole('button', { name: '내 위치로 이동' })).not.toBeInTheDocument();
    expect(mocks.setCenter).not.toHaveBeenCalled();
  });

  it('uses the successful geolocation coordinates for a separate current location overlay', async () => {
    const getCurrentPosition = useSuccessfulGeolocation(37.501, 127.031);
    const onInitialCenterResolved = vi.fn();

    renderHomeMap({ onInitialCenterResolved });

    await waitFor(() => expect(currentLocationOverlay()).toBeDefined());

    expect(currentLocationOverlay()).toMatchObject({
      position: { latitude: 37.501, longitude: 127.031 },
      clickable: false,
      zIndex: 10,
    });
    const content = currentLocationOverlay()?.content;
    expect(content).toBeInstanceOf(HTMLElement);
    expect((content as HTMLElement).style.pointerEvents).toBe('none');
    expect((content as HTMLElement).parentElement?.style.pointerEvents).toBe('none');
    expect(onInitialCenterResolved).toHaveBeenCalledWith({ latitude: 37.501, longitude: 127.031 });
    expect(getCurrentPosition).toHaveBeenCalledOnce();
    expect(mocks.markers).toHaveLength(2);
    expect(mocks.markerOptions.every((options) => options.zIndex === 1)).toBe(true);
    expect(mocks.clusterers[0].addMarkers).toHaveBeenCalledWith(mocks.markers);
  });

  it('does not show a current location overlay when geolocation permission is denied', async () => {
    useFailedGeolocation(1);
    const onInitialCenterResolved = vi.fn();
    const onCurrentLocationResolved = vi.fn();

    renderHomeMap({ onInitialCenterResolved, onCurrentLocationResolved });

    expect(await screen.findByRole('alert')).toHaveTextContent('위치 권한이 필요해요');
    expect(screen.getByRole('alert')).toHaveClass('home-map-notice--location');
    expect(screen.getByRole('alert')).toHaveTextContent(
      '브라우저 설정에서 이 사이트의 위치 권한을 허용한 뒤 아래 버튼을 눌러주세요.',
    );
    expect(screen.getByRole('button', { name: '위치 권한 다시 확인' })).toBeInTheDocument();

    expect(currentLocationOverlay()).toBeUndefined();
    expect(mocks.mapOptions).toHaveLength(0);
    expect(mocks.getPopularMarkers).not.toHaveBeenCalled();
    expect(onInitialCenterResolved).not.toHaveBeenCalled();
    expect(onCurrentLocationResolved).toHaveBeenCalledWith(null);
    expect(screen.queryByRole('button', { name: '내 위치로 이동' })).not.toBeInTheDocument();
  });

  it('전달 콜백에는 fallback 중심이 아닌 실제 geolocation 좌표만 전달한다', async () => {
    useSuccessfulGeolocation(37.501, 127.031);
    const onCurrentLocationResolved = vi.fn();

    renderHomeMap({ onCurrentLocationResolved });

    await waitFor(() =>
      expect(onCurrentLocationResolved).toHaveBeenCalledWith({
        latitude: 37.501,
        longitude: 127.031,
      }),
    );
  });

  it.each([
    { name: 'POSITION_UNAVAILABLE', code: 2 },
    { name: 'TIMEOUT', code: 3 },
  ])('does not use a fallback center for $name', async ({ code }) => {
    useFailedGeolocation(code);

    renderHomeMap();

    expect(await screen.findByRole('alert')).toHaveTextContent('현재 위치를 확인할 수 없어요');
    expect(screen.getByRole('alert')).toHaveClass('home-map-notice--location');
    expect(screen.getByRole('alert')).toHaveTextContent(
      '권한 요청 창이 나타나면 브라우저에서 허용해주세요.',
    );

    expect(mocks.mapOptions).toHaveLength(0);
    expect(mocks.getPopularMarkers).not.toHaveBeenCalled();
    expect(currentLocationOverlay()).toBeUndefined();
  });

  it('does not use a fallback center when geolocation is unavailable', async () => {
    setGeolocation(null);
    renderHomeMap();

    expect(await screen.findByRole('alert')).toHaveTextContent('위치 기능을 사용할 수 없어요');
    expect(screen.getByRole('alert')).toHaveClass('home-map-notice--location');

    expect(mocks.mapOptions).toHaveLength(0);
    expect(mocks.getPopularMarkers).not.toHaveBeenCalled();
    expect(currentLocationOverlay()).toBeUndefined();
  });

  it('retries location acquisition without using a fallback center', async () => {
    const user = userEvent.setup();
    const position: GeolocationPosition = {
      coords: {
        accuracy: 0,
        altitude: null,
        altitudeAccuracy: null,
        heading: null,
        latitude: 37.501,
        longitude: 127.031,
        speed: null,
        toJSON: () => ({}),
      },
      timestamp: 0,
      toJSON: () => ({}),
    };
    const getCurrentPosition: Geolocation['getCurrentPosition'] = vi
      .fn()
      .mockImplementationOnce((_success, failure) => {
        failure?.({
          code: 2,
          message: '위치 정보를 가져올 수 없습니다.',
          PERMISSION_DENIED: 1,
          POSITION_UNAVAILABLE: 2,
          TIMEOUT: 3,
        });
      })
      .mockImplementationOnce((success) => success(position));
    setGeolocation(getCurrentPosition);

    renderHomeMap();
    await screen.findByRole('alert');
    await user.click(screen.getByRole('button', { name: '위치 권한 허용하기' }));

    await waitFor(() => expect(mocks.mapOptions).toHaveLength(1));
    expect(getCurrentPosition).toHaveBeenCalledTimes(2);
    expect(mocks.mapOptions[0]).toMatchObject({ center: { latitude: 37.501, longitude: 127.031 } });
  });

  it('shows the full-area location guidance when geolocation throws', async () => {
    setGeolocation(() => {
      throw new Error('Geolocation failed');
    });
    renderHomeMap();

    const notice = await screen.findByRole('alert');
    expect(notice).toHaveClass('home-map-notice--location');
    expect(notice).toHaveTextContent('위치를 다시 요청합니다.');
    expect(mocks.mapOptions).toHaveLength(0);
    expect(mocks.getPopularMarkers).not.toHaveBeenCalled();
  });

  it('keeps the current location overlay while switching between popular and mine modes', async () => {
    const user = userEvent.setup();
    const getCurrentPosition = useSuccessfulGeolocation(37.501, 127.031);

    renderHomeMap();
    await waitFor(() => expect(currentLocationOverlay()).toBeDefined());

    await user.click(screen.getByRole('button', { name: '🔒 내 자물쇠 보기' }));
    await waitFor(() => expect(mocks.markers).toHaveLength(3));

    expect(mocks.customOverlayOptions.filter(isCurrentLocationOverlay)).toHaveLength(1);
    expect(getCurrentPosition).toHaveBeenCalledOnce();
  });
});

describe('HomeMap mode history state', () => {
  it.each([
    { name: 'missing', state: undefined, expectedMode: 'popular' },
    { name: 'mine', state: { mapMode: 'mine' }, expectedMode: 'mine' },
    { name: 'popular', state: { mapMode: 'popular' }, expectedMode: 'popular' },
    { name: 'invalid', state: { mapMode: 'unknown' }, expectedMode: 'popular' },
  ])(
    'initializes to $expectedMode when location state is $name',
    async ({ state, expectedMode }) => {
      renderHomeMap({ initialState: state });

      const popularTab = screen.getByRole('button', { name: '🔥 인기 자물쇠' });
      const mineTab = screen.getByRole('button', { name: '🔒 내 자물쇠 보기' });

      expect(expectedMode === 'mine' ? mineTab : popularTab).toHaveClass('is-active');
      expect(expectedMode === 'mine' ? popularTab : mineTab).not.toHaveClass('is-active');
    },
  );

  it('replaces the current location state when either map mode changes', async () => {
    const user = userEvent.setup();
    renderHomeMap({ initialState: { source: 'existing', mapMode: 'popular' } });

    await user.click(screen.getByRole('button', { name: '🔒 내 자물쇠 보기' }));

    expect(screen.getByTestId('router-location-state')).toHaveTextContent(
      '{"source":"existing","mapMode":"mine"}',
    );
    expect(screen.getByTestId('router-navigation-type')).toHaveTextContent('REPLACE');

    await user.click(screen.getByRole('button', { name: '🔥 인기 자물쇠' }));

    expect(screen.getByTestId('router-location-state')).toHaveTextContent(
      '{"source":"existing","mapMode":"popular"}',
    );
    expect(screen.getByTestId('router-navigation-type')).toHaveTextContent('REPLACE');
  });

  it('restores mine after following a lock detail link and navigating back', async () => {
    const user = userEvent.setup();
    mocks.getMyPlaceRecords.mockResolvedValue({
      records: [
        {
          recordId: 1356,
          placeId: 22,
          musicTrackId: 123,
          title: 'REALLY REALLY',
          artistName: 'WINNER',
          albumImageUrl: null,
          createdAt: '2026-09-26T11:30:43',
        },
      ],
      nextCursor: null,
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<HomeMap />} />
          <Route path="/records/:recordId" element={<DetailBackButton />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => expect(mocks.markers).toHaveLength(2));
    await user.click(screen.getByRole('button', { name: '🔒 내 자물쇠 보기' }));
    await waitFor(() => expect(mocks.markers).toHaveLength(3));
    act(() => mocks.triggerMarker(2));

    await user.click(await screen.findByRole('link', { name: /REALLY REALLY/ }));
    await user.click(screen.getByRole('button', { name: '자물쇠 상세 닫기' }));

    expect(screen.getByRole('button', { name: '🔒 내 자물쇠 보기' })).toHaveClass('is-active');
    expect(screen.getByRole('button', { name: '🔥 인기 자물쇠' })).not.toHaveClass('is-active');
  });
});

describe('HomeMap server clusters', () => {
  const cluster = {
    row: 4,
    column: 2,
    latitude: 37.2,
    longitude: 127.1,
    placeCount: 4,
    recordsCount: 12,
  };

  it('uses the original marker path for wide views when server clustering is disabled', async () => {
    mocks.changeLevel(14);
    renderHomeMap();

    await waitFor(() => expect(mocks.markers).toHaveLength(2));
    expect(mocks.getPopularClusters).not.toHaveBeenCalled();
    expect(mocks.clusterers[0].addMarkers).toHaveBeenCalledOnce();
  });

  it('draws one pin per server cell and searches the bounds that produced a clicked pin', async () => {
    vi.stubEnv('VITE_MAP_SERVER_CLUSTERING', 'true');
    mocks.changeLevel(15);
    mocks.getPopularClusters.mockResolvedValueOnce([cluster]);
    renderHomeMap();

    const pin = await screen.findByRole('button', { name: '장소 4곳, 자물쇠 12개' });
    expect(pin).toHaveTextContent('4');
    expect(mocks.getPopularClusters).toHaveBeenCalledWith(
      { swLat: 37, swLng: 127, neLat: 38, neLng: 128 },
      14,
      expect.any(AbortSignal),
    );
    expect(mocks.getPopularMarkers).not.toHaveBeenCalled();
    expect(mocks.clusterers[0].addMarkers).not.toHaveBeenCalled();

    // A resize may expose new bounds before the next cell response reaches the map.
    mocks.changeBounds({ swLat: 37.1, swLng: 127.1, neLat: 38.1, neLng: 128.1 });
    fireEvent.click(pin);

    expect(await screen.findByText('선택한 장소 4곳')).toBeInTheDocument();
    expect(await screen.findByText('밤편지')).toBeInTheDocument();
    expect(mocks.getPopularTracks).toHaveBeenCalledWith(
      { swLat: 37, swLng: 127, neLat: 38, neLng: 128, clusterLevel: 14, row: 4, column: 2 },
      expect.any(AbortSignal),
    );
  });

  it('lets a pointer choose the covered cell where nearby pins overlap', async () => {
    vi.stubEnv('VITE_MAP_SERVER_CLUSTERING', 'true');
    mocks.changeLevel(7);
    mocks.getPopularClusters.mockResolvedValueOnce([
      cluster,
      { ...cluster, column: 3, longitude: 127.11, placeCount: 2, recordsCount: 5 },
      { ...cluster, column: 4, longitude: 127.2, placeCount: 6, recordsCount: 7 },
    ]);
    renderHomeMap();
    const coveredPin = await screen.findByRole('button', { name: '장소 4곳, 자물쇠 12개' });
    const visiblePin = screen.getByRole('button', { name: '장소 2곳, 자물쇠 5개' });
    const farPin = screen.getByRole('button', { name: '장소 6곳, 자물쇠 7개' });
    vi.spyOn(coveredPin, 'getBoundingClientRect').mockReturnValue(new DOMRect(20, 40, 42, 52));
    vi.spyOn(visiblePin, 'getBoundingClientRect').mockReturnValue(new DOMRect(36, 40, 42, 52));
    vi.spyOn(farPin, 'getBoundingClientRect').mockReturnValue(new DOMRect(200, 40, 42, 52));

    fireEvent.click(visiblePin, { detail: 1 });

    const picker = await screen.findByRole('region', { name: '겹친 지도 핀' });
    const coveredOption = within(picker).getByRole('button', {
      name: '왼쪽 · 장소 4곳, 자물쇠 12개',
    });
    expect(
      within(picker).getByRole('button', { name: '누른 핀 · 장소 2곳, 자물쇠 5개' }),
    ).toBeInTheDocument();
    expect(within(picker).queryByRole('button', { name: /장소 6곳/ })).not.toBeInTheDocument();
    expect(mocks.getPopularTracks).not.toHaveBeenCalled();

    fireEvent.click(coveredOption);

    const sheet = await screen.findByRole('region', { name: '선택 영역 인기 음악' });
    expect(sheet).toHaveTextContent('선택한 장소 4곳');
    expect(await within(sheet).findByText('밤편지')).toBeInTheDocument();
    expect(mocks.getPopularTracks).toHaveBeenCalledWith(
      { swLat: 37, swLng: 127, neLat: 38, neLng: 128, clusterLevel: 7, row: 4, column: 2 },
      expect.any(AbortSignal),
    );

    fireEvent.click(within(sheet).getByRole('button', { name: '인기 음악 목록 닫기' }));
    fireEvent.transitionEnd(sheet, { propertyName: 'transform' });
    expect(visiblePin).toHaveFocus();
  });

  it('opens the focused cell with Enter and returns focus to its pin when the sheet exits', async () => {
    const user = userEvent.setup();
    vi.stubEnv('VITE_MAP_SERVER_CLUSTERING', 'true');
    mocks.changeLevel(7);
    mocks.getPopularClusters.mockResolvedValueOnce([
      cluster,
      { ...cluster, column: 3, longitude: 127.11, placeCount: 2, recordsCount: 5 },
    ]);
    renderHomeMap();
    const pin = await screen.findByRole('button', { name: '장소 4곳, 자물쇠 12개' });
    const adjacentPin = screen.getByRole('button', { name: '장소 2곳, 자물쇠 5개' });
    vi.spyOn(pin, 'getBoundingClientRect').mockReturnValue(new DOMRect(20, 40, 42, 52));
    vi.spyOn(adjacentPin, 'getBoundingClientRect').mockReturnValue(new DOMRect(21, 40, 42, 52));
    pin.focus();

    await user.keyboard('{Enter}');

    const sheet = await screen.findByRole('region', { name: '선택 영역 인기 음악' });
    const close = within(sheet).getByRole('button', { name: '인기 음악 목록 닫기' });
    expect(close).toHaveFocus();
    expect(mocks.getPopularTracks).toHaveBeenCalledWith(
      { swLat: 37, swLng: 127, neLat: 38, neLng: 128, clusterLevel: 7, row: 4, column: 2 },
      expect.any(AbortSignal),
    );

    await user.keyboard('{Escape}');
    fireEvent.transitionEnd(sheet, { propertyName: 'transform' });
    expect(pin).toHaveFocus();
  });

  it('returns focus to the mode control if the invoking pin has left the map', async () => {
    vi.stubEnv('VITE_MAP_SERVER_CLUSTERING', 'true');
    mocks.changeLevel(7);
    mocks.getPopularClusters.mockResolvedValueOnce([cluster]).mockResolvedValueOnce([]);
    renderHomeMap();
    const pin = await screen.findByRole('button', { name: '장소 4곳, 자물쇠 12개' });
    fireEvent.click(pin);
    const sheet = await screen.findByRole('region', { name: '선택 영역 인기 음악' });

    act(() => mocks.triggerIdle());
    fireEvent.transitionEnd(sheet, { propertyName: 'transform' });

    expect(pin).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '🔥 인기 자물쇠' })).toHaveFocus();
  });

  it('replaces server pins with place pins when zooming in and ignores an older wide response', async () => {
    vi.stubEnv('VITE_MAP_SERVER_CLUSTERING', 'true');
    mocks.changeLevel(7);
    mocks.getPopularClusters.mockResolvedValueOnce([cluster]);
    renderHomeMap();
    const firstPin = await screen.findByRole('button', { name: '장소 4곳, 자물쇠 12개' });

    let resolveOlder: (clusters: (typeof cluster)[]) => void = () => undefined;
    mocks.getPopularClusters.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveOlder = resolve;
        }),
    );
    act(() => mocks.triggerIdle());
    const olderSignal = mocks.getPopularClusters.mock.calls[1][2];
    expect(firstPin).not.toBeInTheDocument();
    mocks.changeLevel(6);
    act(() => mocks.triggerIdle());

    await waitFor(() => expect(mocks.markers).toHaveLength(2));
    expect(olderSignal.aborted).toBe(true);
    await act(async () => resolveOlder([cluster]));
    expect(screen.queryByRole('button', { name: '장소 4곳, 자물쇠 12개' })).not.toBeInTheDocument();
    expect(mocks.clusterers[0].addMarkers).toHaveBeenCalledWith(mocks.markers);
  });
});

describe('HomeMap popular music selection', () => {
  it('starts clustering at the initial map level so visually overlapping Places are selectable', async () => {
    renderHomeMap();

    await waitFor(() => expect(mocks.clusterers).toHaveLength(1));

    expect(mocks.clustererOptions[0]).toMatchObject({
      averageCenter: true,
      minLevel: 5,
      disableClickZoom: true,
    });
  });

  it('loads popular tracks for one clicked popular marker', async () => {
    renderHomeMap();
    await waitFor(() => expect(mocks.markers).toHaveLength(2));

    act(() => mocks.triggerMarker(0));

    await waitFor(() => expect(mocks.getPopularTracks).toHaveBeenCalledOnce());
    expect(mocks.getPopularTracks).toHaveBeenCalledWith([10], expect.any(AbortSignal));
    expect(await screen.findByText('밤편지')).toBeInTheDocument();
    expect(mocks.fetchAuthenticatedJson).not.toHaveBeenCalled();
  });

  it.each([
    { mapMode: 'popular' as const, markerIndex: 0, sheetName: '선택 영역 인기 음악' },
    { mapMode: 'mine' as const, markerIndex: 2, sheetName: '내 자물쇠 목록' },
  ])(
    'closes the $mapMode map sheet before showing the playlist sheet',
    async ({ mapMode, markerIndex, sheetName }) => {
      const user = userEvent.setup();
      render(
        <HomeBottomSheetHarness initialState={mapMode === 'popular' ? { mapMode } : undefined} />,
      );
      await waitFor(() => expect(mocks.markers).toHaveLength(2));

      if (mapMode === 'mine') {
        await user.click(screen.getByRole('button', { name: '🔒 내 자물쇠 보기' }));
        await waitFor(() => expect(mocks.markers).toHaveLength(3));
      }

      act(() => mocks.triggerMarker(markerIndex));
      const mapSheet = await screen.findByRole('region', { name: sheetName });
      if (mapMode === 'popular') {
        expect(await screen.findByText('밤편지')).toBeInTheDocument();
      } else {
        await waitFor(() => expect(mocks.getMyPlaceRecords).toHaveBeenCalledOnce());
      }

      await user.click(screen.getByRole('button', { name: '플레이리스트 열기' }));

      expect(mapSheet).toHaveAttribute('aria-hidden', 'true');
      expect(document.querySelector('[aria-label="AI 추천 플레이리스트"]')).not.toBeInTheDocument();
      fireEvent.transitionEnd(mapSheet, { propertyName: 'transform' });

      expect(
        await screen.findByRole('region', { name: 'AI 추천 플레이리스트' }),
      ).toBeInTheDocument();
      expect(document.querySelector(`[aria-label="${sheetName}"]`)).not.toBeInTheDocument();
    },
  );

  it.each([
    { mapMode: 'popular' as const, markerIndex: 0, sheetName: '선택 영역 인기 음악' },
    { mapMode: 'mine' as const, markerIndex: 2, sheetName: '내 자물쇠 목록' },
  ])(
    'closes the playlist before opening a $mapMode map sheet',
    async ({ mapMode, markerIndex, sheetName }) => {
      const user = userEvent.setup();
      render(
        <HomeBottomSheetHarness
          initialState={mapMode === 'popular' ? { mapMode } : undefined}
          initialPlaylistVisible
        />,
      );

      await waitFor(() => expect(mocks.markers).toHaveLength(2));
      expect(screen.getByRole('region', { name: 'AI 추천 플레이리스트' })).toBeInTheDocument();

      if (mapMode === 'mine') {
        await user.click(screen.getByRole('button', { name: '🔒 내 자물쇠 보기' }));
        await waitFor(() => expect(mocks.markers).toHaveLength(3));
      }

      act(() => mocks.triggerMarker(markerIndex));

      const playlistSheet = document.querySelector('[aria-label="AI 추천 플레이리스트"]');
      expect(playlistSheet).not.toBeNull();
      if (!playlistSheet) throw new Error('Playlist sheet should be mounted before it closes.');
      expect(playlistSheet).toHaveAttribute('aria-hidden', 'true');
      expect(document.querySelector(`[aria-label="${sheetName}"]`)).not.toBeInTheDocument();
      fireEvent.transitionEnd(playlistSheet, { propertyName: 'transform' });

      expect(await screen.findByRole('region', { name: sheetName })).toBeInTheDocument();
      expect(document.querySelector('[aria-label="AI 추천 플레이리스트"]')).not.toBeInTheDocument();
      if (mapMode === 'mine') {
        expect(mocks.getMyPlaceRecords).toHaveBeenCalledOnce();
      } else {
        expect(mocks.getPopularTracks).toHaveBeenCalledOnce();
      }
    },
  );

  it('deduplicates Cluster place IDs before loading popular tracks', async () => {
    renderHomeMap();
    await waitFor(() => expect(mocks.markers).toHaveLength(2));

    act(() => mocks.triggerCluster([0, 0, 1]));

    await waitFor(() => expect(mocks.getPopularTracks).toHaveBeenCalledOnce());
    expect(mocks.getPopularTracks).toHaveBeenCalledWith([10, 11], expect.any(AbortSignal));
  });

  it('keeps the latest popular marker response when selections occur quickly', async () => {
    let resolveFirst: ((value: { recordCount: number; music: never[] }) => void) | undefined;
    let resolveSecond:
      ((value: { recordCount: number; music: Array<Record<string, unknown>> }) => void) | undefined;
    mocks.getPopularTracks
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveSecond = resolve;
          }),
      );
    renderHomeMap();
    await waitFor(() => expect(mocks.markers).toHaveLength(2));

    act(() => mocks.triggerMarker(0));
    await waitFor(() => expect(mocks.getPopularTracks).toHaveBeenCalledTimes(1));
    act(() => mocks.triggerMarker(1));
    await waitFor(() => expect(mocks.getPopularTracks).toHaveBeenCalledTimes(2));

    await act(async () =>
      resolveSecond?.({
        recordCount: 1,
        music: [
          { rank: 1, musicTrackId: 8, title: '두 번째 곡', artistName: '아티스트', count: 1 },
        ],
      }),
    );
    expect(await screen.findByText('두 번째 곡')).toBeInTheDocument();

    await act(async () => resolveFirst?.({ recordCount: 1, music: [] }));
    expect(screen.getByText('두 번째 곡')).toBeInTheDocument();
  });

  it('keeps mine marker selection on the existing MyLocksSheet request', async () => {
    const user = userEvent.setup();
    renderHomeMap();
    await waitFor(() => expect(mocks.markers).toHaveLength(2));

    await user.click(screen.getByRole('button', { name: '🔒 내 자물쇠 보기' }));
    await waitFor(() => expect(mocks.markers).toHaveLength(3));
    act(() => mocks.triggerMarker(2));

    await waitFor(() => expect(mocks.getMyPlaceRecords).toHaveBeenCalledOnce());
    expect(mocks.getMyPlaceRecords).toHaveBeenCalledWith(
      [22],
      null,
      mocks.fetchAuthenticatedJson,
      expect.any(AbortSignal),
    );
    expect(mocks.getPopularTracks).not.toHaveBeenCalled();
  });

  it('shows the per-Place record count on a mine marker when it has multiple records', async () => {
    const user = userEvent.setup();
    mocks.getMyMarkers.mockResolvedValue([
      {
        placeId: 22,
        legalDongName: '테스트동',
        myRecordsCount: 2,
        latitude: 37.2,
        longitude: 127.1,
      },
    ]);

    renderHomeMap();
    await waitFor(() => expect(mocks.markers).toHaveLength(2));
    await user.click(screen.getByRole('button', { name: '🔒 내 자물쇠 보기' }));
    await waitFor(() => expect(mocks.markers).toHaveLength(3));

    const markerSvgSources = mocks.markerImageSources.map((source) =>
      decodeURIComponent(source.slice(source.indexOf(',') + 1)),
    );

    expect(markerSvgSources).toContainEqual(expect.stringContaining('data-my-records-count="2"'));
    expect(markerSvgSources).toContainEqual(expect.stringContaining('>2</text>'));
  });

  it('keeps mine Cluster selection on the existing MyLocksSheet request', async () => {
    const user = userEvent.setup();
    renderHomeMap();
    await waitFor(() => expect(mocks.markers).toHaveLength(2));
    await user.click(screen.getByRole('button', { name: '🔒 내 자물쇠 보기' }));
    await waitFor(() => expect(mocks.markers).toHaveLength(3));

    act(() => mocks.triggerCluster([2, 2]));

    await waitFor(() => expect(mocks.getMyPlaceRecords).toHaveBeenCalledOnce());
    expect(mocks.getMyPlaceRecords).toHaveBeenCalledWith(
      [22],
      null,
      mocks.fetchAuthenticatedJson,
      expect.any(AbortSignal),
    );
    expect(mocks.getPopularTracks).not.toHaveBeenCalled();
  });
});

function setGeolocation(getCurrentPosition: Geolocation['getCurrentPosition'] | null) {
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: getCurrentPosition === null ? undefined : { getCurrentPosition },
  });
}

function useSuccessfulGeolocation(latitude: number, longitude: number) {
  const position: GeolocationPosition = {
    coords: {
      accuracy: 0,
      altitude: null,
      altitudeAccuracy: null,
      heading: null,
      latitude,
      longitude,
      speed: null,
      toJSON: () => ({}),
    },
    timestamp: 0,
    toJSON: () => ({}),
  };

  const getCurrentPosition: Geolocation['getCurrentPosition'] = vi.fn((success) => {
    success(position);
  });

  setGeolocation(getCurrentPosition);

  return getCurrentPosition;
}

function useFailedGeolocation(code: number) {
  const error: GeolocationPositionError = {
    code,
    message: '위치 정보를 가져올 수 없습니다.',
    PERMISSION_DENIED: 1,
    POSITION_UNAVAILABLE: 2,
    TIMEOUT: 3,
  };

  setGeolocation((_success, failure) => failure?.(error));
}

function isCurrentLocationOverlay(options: Record<string, unknown>) {
  const content = options.content;
  return (
    (typeof content === 'string' && content.includes('home-map-current-location')) ||
    (content instanceof HTMLElement && content.classList.contains('home-map-current-location'))
  );
}

function currentLocationOverlay() {
  return mocks.customOverlayOptions.find(isCurrentLocationOverlay);
}

function renderHomeMap(props?: {
  overview?: ReactNode;
  primaryAction?: ReactNode;
  onInitialCenterResolved?: (center: { latitude: number; longitude: number }) => void;
  initialState?: unknown;
  onCurrentLocationResolved?: (location: { latitude: number; longitude: number } | null) => void;
}) {
  const { initialState, ...homeMapProps } = props ?? {};
  const initialEntry = initialState === undefined ? '/' : { pathname: '/', state: initialState };

  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <HomeMap {...homeMapProps} />
      <RouterStateProbe />
    </MemoryRouter>,
  );
}

function HomeBottomSheetHarness({
  initialState,
  initialPlaylistVisible = false,
}: {
  initialState?: unknown;
  initialPlaylistVisible?: boolean;
}) {
  const [isPlaylistRequested, setIsPlaylistRequested] = useState(false);
  const [isPlaylistVisible, setIsPlaylistVisible] = useState(initialPlaylistVisible);
  const [isPlaylistOpen, setIsPlaylistOpen] = useState(initialPlaylistVisible);

  function showPlaylist() {
    setIsPlaylistRequested(false);
    setIsPlaylistVisible(true);
    requestAnimationFrame(() => setIsPlaylistOpen(true));
  }

  function finishClosingPlaylist() {
    if (!isPlaylistOpen) setIsPlaylistVisible(false);
  }

  return (
    <MemoryRouter
      initialEntries={[initialState === undefined ? '/' : { pathname: '/', state: initialState }]}
    >
      <button type="button" onClick={() => setIsPlaylistRequested(true)}>
        플레이리스트 열기
      </button>
      {isPlaylistVisible ? (
        <section
          aria-label="AI 추천 플레이리스트"
          aria-hidden={!isPlaylistOpen}
          onTransitionEnd={(event) => {
            if (!isPlaylistOpen && event.target === event.currentTarget) finishClosingPlaylist();
          }}
        />
      ) : null}
      <HomeMap
        isPlaylistRequested={isPlaylistRequested}
        isPlaylistVisible={isPlaylistVisible}
        onPlaylistReady={showPlaylist}
        onClosePlaylist={() => setIsPlaylistOpen(false)}
      />
    </MemoryRouter>
  );
}

function RouterStateProbe() {
  const location = useLocation();
  const navigationType = useNavigationType();

  return (
    <>
      <output data-testid="router-location-state">
        {JSON.stringify(location.state) ?? 'null'}
      </output>
      <output data-testid="router-navigation-type">{navigationType}</output>
    </>
  );
}

function DetailBackButton() {
  const navigate = useNavigate();

  return (
    <button type="button" aria-label="자물쇠 상세 닫기" onClick={() => navigate(-1)}>
      닫기
    </button>
  );
}
