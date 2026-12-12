import { useLocale } from '../../i18n/useLocale';
import { t } from '../../i18n/core';
/** Shared reading surface: private PDF first, then lyrics, then the hymn title. */
import { lazy, Suspense, useCallback, useState } from 'react';
import type { Ref } from 'react';
import { FocusLyrics } from './FocusLyrics';
import type { LyricPageNavigation, LyricSize } from './FocusLyrics';
import type { PdfFit } from './PdfSheet';
import type { Hymn } from '../../api/library';

const PdfSheet = lazy(() => import('./PdfSheet'));

export function HymnMaterial({
  hymn,
  focus = false,
  fit,
  onFitChange,
  page,
  onPageChange,
  lyricSize = 'standard',
  onLyricSizeChange,
  lyricPosition,
  onLyricPositionChange,
  lyricNavigationRef,

  onHymnSwipe,
  onDismiss,
}: {
  hymn: Hymn;
  focus?: boolean;
  fit?: PdfFit;
  onFitChange?: (fit: PdfFit) => void;
  page?: number;
  onPageChange?: (page: number) => void;
  lyricSize?: LyricSize;
  onLyricSizeChange?: (size: LyricSize) => void;
  lyricPosition?: number;
  onLyricPositionChange?: (position: number) => void;
  lyricNavigationRef?: Ref<LyricPageNavigation>;

  onDismiss?: () => void;
  onHymnSwipe?: LyricPageNavigation;
}) {
  useLocale();
  const [failed, setFailed] = useState(false);
  const [material, setMaterial] = useState<'pdf' | 'lyrics'>('pdf');
  const onFailure = useCallback(() => setFailed(true), []);
  return (
    <section
      className={`hymn-material ${focus ? 'focus-material' : ''}`}
      aria-label={t('Performance material')}
    >
      {focus && hymn.sheet_music_pdf && hymn.lyrics && (
        <div className="material-switch" role="group" aria-label={t('Reading material')}>
          <button
            className="button secondary"
            aria-pressed={material === 'pdf' && !failed}
            onClick={() => {
              setMaterial('pdf');
              setFailed(false);
            }}
          >
            {t('Sheet music')}
          </button>
          <button
            className="button secondary"
            aria-pressed={material === 'lyrics' || failed}
            onClick={() => setMaterial('lyrics')}
          >
            {t('Lyrics')}
          </button>
        </div>
      )}
      {hymn.sheet_music_pdf && !failed && (!focus || material === 'pdf') ? (
        <Suspense fallback={<p role="status">{t('Loading sheet music…')}</p>}>
          <PdfSheet
            key={hymn.sheet_music_pdf.url}
            url={hymn.sheet_music_pdf.url}
            title={hymn.title}
            onFailure={onFailure}
            focus={focus}
            fit={fit}
            onFitChange={onFitChange}
            page={page}
            onPageChange={onPageChange}

            onDismiss={onDismiss}
            onHymnSwipe={onHymnSwipe}
          />
        </Suspense>
      ) : (
        <>
          {failed && (
            <p className="material-error" role="alert">
              {t('Sheet music could not be displayed.')}{' '}
              <a className="text-button" href={hymn.sheet_music_pdf?.url}>
                {t('Try downloading the PDF')}
              </a>{' '}
              {t('or')}{' '}
              <button className="text-button" onClick={() => setFailed(false)}>
                {t('retry preview')}
              </button>
              .
            </p>
          )}
          {hymn.lyrics ? (
            focus ? (
              <FocusLyrics
                lyrics={hymn.lyrics}
                size={lyricSize}
                onSizeChange={onLyricSizeChange}
                position={lyricPosition}
                onPositionChange={onLyricPositionChange}
                navigationRef={lyricNavigationRef}

                onDismiss={onDismiss}
                onHymnSwipe={onHymnSwipe}
              />
            ) : (
              <div className="hymn-lyrics preserve-lines" dir="auto">
                {hymn.lyrics}
              </div>
            )
          ) : focus ? (
            <p className="focus-title-only" dir="auto">
              {hymn.title}
            </p>
          ) : (
            <p className="muted">{t('No PDF or lyrics added yet.')}</p>
          )}
        </>
      )}
      {!focus && hymn.sheet_music_pdf && !failed && hymn.lyrics && (
        <div className="hymn-lyrics preserve-lines" dir="auto">
          {hymn.lyrics}
        </div>
      )}
      {hymn.sheet_music_url && (
        <a
          className="text-button external-score"
          href={hymn.sheet_music_url}
          target="_blank"
          rel="noopener noreferrer"
        >
          {t('Open sheet music link ↗')}
        </a>
      )}
    </section>
  );
}
