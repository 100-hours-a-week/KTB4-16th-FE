import { env } from '../../../shared/config/env';

export type MapBounds = {
  swLat: number;
  swLng: number;
  neLat: number;
  neLng: number;
};

export type PopularMarker = {
  placeId: number;
  recordsCount: number;
  legalDongCode: string | null;
  legalDongName: string | null;
  latitude: number;
  longitude: number;
};

export type PopularCluster = {
  row: number;
  column: number;
  latitude: number;
  longitude: number;
  placeCount: number;
  recordsCount: number;
};

export type PopularClusterCell = MapBounds &
  Pick<PopularCluster, 'row' | 'column'> & {
    clusterLevel: number;
  };

/** 현재 지도 범위 안의 최근 7일 인기 자물쇠 Place 마커를 조회한다. */
export function getPopularMarkers(
  bounds: MapBounds,
  signal: AbortSignal,
): Promise<PopularMarker[]> {
  return fetchPopularPinList(bounds, signal, parsePopularMarker);
}

/** 넓은 지도 범위 안의 인기 자물쇠를 서버 격자 단위로 조회한다. */
export function getPopularClusters(
  bounds: MapBounds,
  clusterLevel: number,
  signal: AbortSignal,
): Promise<PopularCluster[]> {
  return fetchPopularPinList(bounds, signal, parsePopularCluster, clusterLevel);
}

/** 같은 공개 endpoint에서 요청 형태에 맞는 핀 목록을 검증해 반환한다. */
async function fetchPopularPinList<T>(
  bounds: MapBounds,
  signal: AbortSignal,
  parsePin: (value: unknown) => T,
  clusterLevel?: number,
): Promise<T[]> {
  const requestUrl = createPopularMarkersUrl(bounds, clusterLevel);
  const response = await fetch(requestUrl, { signal });

  if (!response.ok) {
    throw new Error('인기 자물쇠 마커를 조회하지 못했습니다.');
  }

  const value: unknown = await response.json();
  if (!isRecord(value) || typeof value.message !== 'string' || !Array.isArray(value.data)) {
    throw new Error('인기 자물쇠 마커 응답 형식이 올바르지 않습니다.');
  }

  return value.data.map(parsePin);
}

/** API base URL과 지도 bounds를 인기 마커 조회 URL로 변환한다. */
function createPopularMarkersUrl(bounds: MapBounds, clusterLevel?: number): URL {
  const apiBaseUrl = env.apiBaseUrl.endsWith('/') ? env.apiBaseUrl.slice(0, -1) : env.apiBaseUrl;
  const requestUrl = new URL(`${apiBaseUrl}/places/popular`, window.location.origin);

  requestUrl.search = new URLSearchParams({
    swLat: String(bounds.swLat),
    swLng: String(bounds.swLng),
    neLat: String(bounds.neLat),
    neLng: String(bounds.neLng),
  }).toString();
  if (clusterLevel !== undefined) {
    requestUrl.searchParams.set('clusterLevel', String(clusterLevel));
  }

  return requestUrl;
}

/** Place 단위 인기 마커의 필수 좌표와 집계 필드를 검증한다. */
function parsePopularMarker(value: unknown): PopularMarker {
  if (
    !isRecord(value) ||
    !isFiniteNumber(value.placeId) ||
    !isFiniteNumber(value.recordsCount) ||
    !isNullableString(value.legalDongCode) ||
    !isNullableString(value.legalDongName) ||
    !isFiniteNumber(value.latitude) ||
    !isFiniteNumber(value.longitude)
  ) {
    throw new Error('인기 자물쇠 마커 항목 형식이 올바르지 않습니다.');
  }

  return {
    placeId: value.placeId,
    recordsCount: value.recordsCount,
    legalDongCode: value.legalDongCode,
    legalDongName: value.legalDongName,
    latitude: value.latitude,
    longitude: value.longitude,
  };
}

/** 클릭 시 사용할 셀 식별자와 핀의 좌표·집계 수를 검증한다. */
function parsePopularCluster(value: unknown): PopularCluster {
  if (
    !isRecord(value) ||
    !isSafeInteger(value.row) ||
    !isSafeInteger(value.column) ||
    !isFiniteNumber(value.latitude) ||
    !isFiniteNumber(value.longitude) ||
    !isSafeInteger(value.placeCount) ||
    value.placeCount <= 0 ||
    !isSafeInteger(value.recordsCount) ||
    value.recordsCount < value.placeCount
  ) {
    throw new Error('인기 자물쇠 클러스터 항목 형식이 올바르지 않습니다.');
  }

  return {
    row: value.row,
    column: value.column,
    latitude: value.latitude,
    longitude: value.longitude,
    placeCount: value.placeCount,
    recordsCount: value.recordsCount,
  };
}

/** 서버가 DTO 정수 필드에 전달한 안전한 정수만 허용한다. */
function isSafeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isNullableString(value: unknown): value is string | null {
  return typeof value === 'string' || value === null;
}
