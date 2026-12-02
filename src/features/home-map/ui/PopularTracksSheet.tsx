import { MusicPreviewButton } from '../../../entities/music/ui/MusicPreviewButton';
import { useEffect, useRef } from 'react';
import { useMapSheetExit } from '../model/useMapSheetExit';
import type { PopularTracksResult } from '../api/getPopularTracks';

import './popularTracksSheet.css';

type Props = {
  isOpen: boolean;
  placeCount: number;
  result: PopularTracksResult | null;
  loadState: 'loading' | 'ready' | 'empty' | 'error';
  clusterChoices?: readonly { key: string; label: string; onSelect: () => void }[];
  onRetry: () => void;
  onClose: () => void;
  onExited: () => void;
};

/** 겹친 핀 선택 목록 또는 선택한 장소의 최근 7일 인기 음악을 표시한다. */
export function PopularTracksSheet({
  isOpen,
  placeCount,
  result,
  loadState,
  clusterChoices,
  onRetry,
  onClose,
  onExited,
}: Props) {
  const isChoosingCluster = clusterChoices !== undefined;
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  const handleTransitionEnd = useMapSheetExit(isOpen, onExited);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;

    const activeElement = document.activeElement;
    const previousFocus =
      activeElement instanceof HTMLElement && activeElement !== document.body
        ? activeElement
        : null;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [isOpen, isChoosingCluster]);

  return (
    <section
      className={`popular-tracks-sheet${isOpen ? ' is-open' : ''}`}
      aria-label={isChoosingCluster ? '겹친 지도 핀' : '선택 영역 인기 음악'}
      aria-hidden={!isOpen}
      inert={!isOpen}
      role="region"
      onClick={(event) => event.stopPropagation()}
      onTransitionEnd={handleTransitionEnd}
    >
      <span className="popular-tracks-sheet-handle" aria-hidden="true" />
      <div className="popular-tracks-sheet-title-row">
        <div>
          <h2>{isChoosingCluster ? '겹친 핀 선택' : '인기 음악'}</h2>
          {isChoosingCluster ? null : <p>선택한 장소 {placeCount}곳</p>}
        </div>
        <button
          ref={closeButtonRef}
          type="button"
          aria-label={isChoosingCluster ? '겹친 핀 목록 닫기' : '인기 음악 목록 닫기'}
          onClick={onClose}
        >
          ×
        </button>
      </div>

      {clusterChoices ? (
        <ul className="popular-tracks-sheet-cluster-choices">
          {clusterChoices.map(({ key, label, onSelect }) => (
            <li key={key}>
              <button type="button" onClick={onSelect}>
                {label}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <>
          {loadState === 'loading' ? (
            <p className="popular-tracks-sheet-status">인기 음악을 불러오는 중이에요.</p>
          ) : null}
          {loadState === 'empty' ? (
            <p className="popular-tracks-sheet-status">최근 7일 동안 기록된 음악이 없어요.</p>
          ) : null}
          {loadState === 'error' ? (
            <div className="popular-tracks-sheet-error">
              <p>인기 음악을 불러오지 못했어요.</p>
              <button type="button" onClick={onRetry}>
                다시 시도
              </button>
            </div>
          ) : null}
          {loadState === 'ready' && result ? (
            <div className="popular-tracks-sheet-list">
              <p className="popular-tracks-sheet-count">최근 7일 자물쇠 {result.recordCount}개</p>
              {result.music.map((track) => (
                <article className="popular-tracks-sheet-row" key={track.musicTrackId}>
                  <strong className="popular-tracks-sheet-rank">{track.rank}</strong>
                  <span>
                    <strong>{track.title}</strong>
                    <small>{track.artistName}</small>
                  </span>
                  <small className="popular-tracks-sheet-plays">{track.count}회</small>
                  <MusicPreviewButton
                    title={track.title}
                    artistName={track.artistName}
                    externalUrl={track.externalUrl}
                  />
                </article>
              ))}
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
