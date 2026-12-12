import { useLocale } from '../../i18n/useLocale';
import { t, getLocale, horizontalDirection } from '../../i18n/core';
import { useEffectEvent, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import type { Ref } from 'react';
import { useReaderSwipe } from './useReaderSwipe';

export type LyricPageNavigation = (direction: -1 | 1) => void;

const sizes = ['standard', 'large', 'extra-large'] as const;
export type LyricSize = (typeof sizes)[number];

function measurePages(text: string, probe: HTMLElement, availableHeight: number) {
  // Resolve direction from the whole song so a later page starting with a different script
  // retains the original text alignment and the zoom controls stay on the same side.
  probe.dir = 'auto';
  probe.textContent = text;
  const direction = getComputedStyle(probe).direction === 'rtl' ? 'rtl' : 'ltr';
  probe.dir = direction;
  const starts = [0];

  if (availableHeight > 0 && probe.getBoundingClientRect().height > availableHeight) {
    const breaks =
      typeof Intl.Segmenter === 'function'
        ? Array.from(new Intl.Segmenter().segment(text), ({ index }) => index)
        : Array.from(text.matchAll(/\s+/gu), (match) => match.index + match[0].length).filter(
            (offset) => offset < text.length,
          );
    if (breaks[0] !== 0) breaks.unshift(0);
    breaks.push(text.length);

    let start = 0;
    function fits(end: number) {
      probe.textContent = text.slice(breaks[start], breaks[end]);
      return probe.getBoundingClientRect().height <= availableHeight;
    }

    const last = breaks.length - 1;
    while (start < last) {
      // Limit the search to the text around this page before measuring larger slices.
      let low = start + 1;
      let high = Math.min(start + 64, last);
      while (high < last && fits(high)) {
        low = high;
        high = Math.min(start + (high - start) * 2, last);
      }
      while (low < high) {
        const candidate = Math.ceil((low + high) / 2);
        if (fits(candidate)) low = candidate;
        else high = candidate - 1;
      }

      let end = low;
      if (end < last && !/\s/u.test(text.slice(breaks[end - 1], breaks[end]))) {
        // Keep words intact where there is a nearby boundary. Long unbroken text can wrap.
        for (let previous = end - 1; previous > start + (end - start) / 2; previous--) {
          if (/\s/u.test(text.slice(breaks[previous - 1], breaks[previous]))) {
            end = previous;
            break;
          }
        }
      }
      // Prefer a complete stanza, then a complete line, near the page's end.
      if (end < last) {
        const chunk = text.slice(breaks[start], breaks[end]);
        const stanza = [...chunk.matchAll(/\n[ \t]*\n/gu)].at(-1);
        const line = chunk.lastIndexOf('\n');
        const boundary = stanza ? stanza.index + stanza[0].length : line + 1;
        if (boundary > chunk.length * 0.45) {
          const candidate = breaks.indexOf(breaks[start] + boundary);
          if (candidate > start) end = candidate;
        }
      }
      if (end < last) starts.push(breaks[end]);
      start = end;
    }
  }

  probe.textContent = '';
  return { starts, direction } as const;
}

export function FocusLyrics({
  lyrics,
  size,
  onSizeChange,
  position,
  onPositionChange,
  navigationRef,
  onHymnSwipe,
  onDismiss,
}: {
  lyrics: string;
  size: LyricSize;
  onSizeChange?: (size: LyricSize) => void;
  position?: number;
  onPositionChange?: (position: number) => void;
  navigationRef?: Ref<LyricPageNavigation>;

  onDismiss?: () => void;
  onHymnSwipe?: LyricPageNavigation;
}) {
  useLocale();
  const panel = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLDivElement>(null);
  const [localPosition, setLocalPosition] = useState(0);
  const [mode, setMode] = useState<'pages' | 'scroll'>('pages');
  const [layout, setLayout] = useState<{ starts: number[]; direction: 'rtl' | 'ltr' }>({
    starts: [0],
    direction: 'ltr',
  });
  const offset = position ?? localPosition;
  const pageIndex = Math.max(
    0,
    layout.starts.findLastIndex((start) => start <= offset),
  );
  const sizeIndex = sizes.indexOf(size);
  const turn: LyricPageNavigation = (direction) => {
    if (mode === 'scroll') {
      viewport.current?.scrollBy({
        top: direction * viewport.current.clientHeight * 0.85,
        behavior: 'instant',
      });
      return;
    }
    const start = layout.starts[pageIndex + direction];
    if (start === undefined) return;
    setLocalPosition(start);
    onPositionChange?.(start);
  };

  useImperativeHandle(navigationRef, () => turn);
  useReaderSwipe(panel, {
    dismiss: onDismiss,
    atStart: mode === 'scroll' || pageIndex === 0,
    turnPage: mode === 'pages' ? turn : undefined,
    turnHorizontal: onHymnSwipe,
  });

  useLayoutEffect(() => {
    const element = viewport.current;
    const measure = probe.current;
    if (!element || !measure) return;
    const update = () => setLayout(measurePages(lyrics, measure, element.clientHeight));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    document.fonts?.addEventListener('loadingdone', update);
    return () => {
      observer.disconnect();
      document.fonts?.removeEventListener('loadingdone', update);
    };
  }, [lyrics, size, mode]);

  const restoreScroll = useEffectEvent(() => {
    const element = viewport.current;
    if (!element) return;
    if (mode === 'pages') {
      element.scrollTop = 0;
      return;
    }
    const lines = Array.from(element.querySelectorAll<HTMLElement>('[data-lyric-offset]'));
    const passage = lines.findLast((line) => Number(line.dataset.lyricOffset) <= offset);
    if (passage) element.scrollTop = passage.offsetTop;
  });
  useLayoutEffect(() => {
    if (mode === 'pages' && viewport.current) viewport.current.scrollTop = 0;
  }, [pageIndex, mode]);
  useLayoutEffect(() => {
    restoreScroll();
  }, [mode, size]);
  const stanzas = Array.from(lyrics.matchAll(/(?:^|\n[ \t]*\n)([^\n]+)/gu), (match) => ({
    offset: match.index + match[0].length - match[1].length,
    preview: match[1].trim(),
  }));
  let lineOffset = 0;
  const scrollLines = lyrics.split(/(?<=\n)/u).map((text) => {
    const start = lineOffset;
    lineOffset += text.length;
    return { text, start };
  });
  function jumpTo(start: number) {
    setLocalPosition(start);
    onPositionChange?.(start);
    if (mode === 'scroll' && viewport.current) {
      const line = Array.from(
        viewport.current.querySelectorAll<HTMLElement>('[data-lyric-offset]'),
      ).findLast((row) => Number(row.dataset.lyricOffset) <= start);
      if (line) viewport.current.scrollTop = line.offsetTop;
    }
  }

  return (
    <div className="lyric-panel focus-lyrics" dir={layout.direction} ref={panel} data-reader-swipe>
      <div className="lyric-toolbar" dir={getLocale() === 'ar' ? 'rtl' : 'ltr'}>
        <label className="field">
          {t('Reading mode')}
          <select
            aria-label={t('Lyric reading mode')}
            value={mode}
            onChange={(event) => setMode(event.target.value as typeof mode)}
          >
            <option value="pages">{t('Pages')}</option>
            <option value="scroll">{t('Scroll')}</option>
          </select>
        </label>
        {onSizeChange && (
          <div className="lyric-zoom" role="group" aria-label={t('Lyric zoom')}>
            <button
              className="button secondary reader-icon-button"
              type="button"
              aria-label={t('Zoom out lyrics')}
              disabled={sizeIndex === 0}
              onClick={() => onSizeChange(sizes[sizeIndex - 1])}
            >
              −
            </button>
            <button
              className="button secondary reader-icon-button"
              type="button"
              aria-label={t('Zoom in lyrics')}
              disabled={sizeIndex === sizes.length - 1}
              onClick={() => onSizeChange(sizes[sizeIndex + 1])}
            >
              +
            </button>
          </div>
        )}
        <label className="field lyric-jump">
          {t('Jump to stanza')}
          <select
            aria-label={t('Jump to stanza')}
            value={stanzas.findLast((stanza) => stanza.offset <= offset)?.offset ?? 0}
            onChange={(event) => jumpTo(Number(event.target.value))}
          >
            {stanzas.map((stanza, i) => (
              <option key={stanza.offset} value={stanza.offset}>
                {i + 1}. {stanza.preview.slice(0, 45)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div
        ref={viewport}
        className="lyric-pages"
        data-mode={mode}
        onScroll={(event) => {
          if (mode !== 'scroll') return;
          const top = event.currentTarget.scrollTop;
          const line = Array.from(
            event.currentTarget.querySelectorAll<HTMLElement>('[data-lyric-offset]'),
          ).find((row) => row.offsetTop + row.offsetHeight > top);
          if (line) {
            const start = Number(line.dataset.lyricOffset);
            setLocalPosition(start);
            onPositionChange?.(start);
          }
        }}
      >
        <div className="hymn-lyrics preserve-lines" data-text-size={size}>
          {mode === 'pages'
            ? lyrics.slice(layout.starts[pageIndex], layout.starts[pageIndex + 1])
            : scrollLines.map((line) => (
                <span className="lyric-line" data-lyric-offset={line.start} key={line.start}>
                  {line.text}
                </span>
              ))}
        </div>
        <div
          ref={probe}
          aria-hidden="true"
          className="hymn-lyrics preserve-lines lyric-measure"
          data-text-size={size}
        />
      </div>
      {mode === 'pages' && (
        <nav
          className="lyric-pagination"
          aria-label={t('Lyric pages')}
          dir={getLocale() === 'ar' ? 'rtl' : 'ltr'}
        >
          {layout.starts.length > 1 && (
            <button
              className="button secondary"
              type="button"
              aria-label={t('Previous lyrics page')}
              aria-disabled={pageIndex === 0}
              onClick={() => turn(-1)}
            >
              <span dir="ltr" aria-hidden="true">
                {horizontalDirection(-1) === -1 ? '‹' : '›'}
              </span>
            </button>
          )}
          <label className="lyric-page-jump">
            <span className="sr-only">{t('Jump to lyric page')}</span>
            <select
              aria-label={t('Jump to lyric page')}
              value={pageIndex}
              onChange={(event) => jumpTo(layout.starts[Number(event.target.value)])}
            >
              {layout.starts.map((start, i) => (
                <option key={start} value={i}>
                  {t('Page {{position}} / {{total}}', {
                    position: i + 1,
                    total: layout.starts.length,
                  })}
                </option>
              ))}
            </select>
            <span className="lyric-page-count" aria-live="polite" aria-atomic="true">
              {t('Page {{position}} / {{total}}', {
                position: pageIndex + 1,
                total: layout.starts.length,
              })}
            </span>
          </label>
          {layout.starts.length > 1 && (
            <button
              className="button secondary"
              type="button"
              aria-label={t('Next lyrics page')}
              aria-disabled={pageIndex === layout.starts.length - 1}
              onClick={() => turn(1)}
            >
              <span dir="ltr" aria-hidden="true">
                {horizontalDirection(1) === 1 ? '›' : '‹'}
              </span>
            </button>
          )}
        </nav>
      )}
    </div>
  );
}
