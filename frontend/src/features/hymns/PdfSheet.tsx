import { useLocale } from '../../i18n/useLocale';
import { t, horizontalDirection } from '../../i18n/core';
/** Same-origin private PDFs, one bounded canvas at a time; no document scripts. */
import * as Dialog from '@radix-ui/react-dialog';
import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { useReaderFullscreen } from './useReaderFullscreen';
import { ReaderDismissHandle } from './ReaderDismissHandle';
import { useReaderSwipe } from './useReaderSwipe';
import { useIPhoneHomeScreen } from '../../useIPhoneHomeScreen';

GlobalWorkerOptions.workerSrc = workerUrl;

export type PdfFit = 'height' | 'width';

export default function PdfSheet({
  url,
  title,
  onFailure,
  focus = false,
  fit: preferredFit,
  onFitChange,
  page: selectedPage,
  onPageChange,

  onHymnSwipe,
  onDismiss,
}: {
  url: string;
  title: string;
  onFailure: () => void;
  focus?: boolean;
  fit?: PdfFit;
  onFitChange?: (fit: PdfFit) => void;
  page?: number;
  onPageChange?: (page: number) => void;

  onDismiss?: () => void;
  onHymnSwipe?: (direction: -1 | 1) => void;
}) {
  const iphoneHomeScreen = useIPhoneHomeScreen();
  useLocale();
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [pdfDocument, setPdfDocument] = useState<PDFDocumentProxy | null>(null);
  const [localPage, setLocalPage] = useState(1);
  const page = selectedPage ?? localPage;
  const [expanded, setExpanded] = useState(false);
  const [expandedReader, setExpandedReader] = useState<HTMLDivElement | null>(null);
  const [portalContainer, setPortalContainer] = useState<Element | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const phoneReader = Boolean(window.matchMedia?.('(any-pointer: coarse)').matches);
  const [localFit, setLocalFit] = useState<PdfFit>(() => (phoneReader ? 'width' : 'height'));
  const fit = preferredFit ?? localFit;
  const setFit = (value: PdfFit) => {
    setLocalFit(value);
    onFitChange?.(value);
  };
  const [controlsVisible, setControlsVisible] = useState(true);
  const hideControls = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pointer = useRef<{ x: number; y: number; id: number } | null>(null);
  function revealControls() {
    setControlsVisible(true);
    clearTimeout(hideControls.current);
    hideControls.current = setTimeout(() => setControlsVisible(false), 2600);
  }
  useEffect(() => () => clearTimeout(hideControls.current), []);
  useEffect(() => {
    if (!expanded) return;
    setControlsVisible(true);
    hideControls.current = setTimeout(() => setControlsVisible(false), 2600);
    return () => clearTimeout(hideControls.current);
  }, [expanded]);
  const [zoom, setZoom] = useState(1);
  const [zoomReference, setZoomReference] = useState<typeof size | null>(null);
  const previousSize = useRef(size);
  const fitSize = zoomReference ?? size;

  function changeZoom(delta: number) {
    const next = Math.max(0.5, Math.min(3, zoom + delta));
    if (phoneReader && size.width && size.height) {
      // Keep the rendered scale while zoomed, even when rotation resizes the viewport.
      setZoomReference(next === 1 ? null : (zoomReference ?? size));
    }
    setZoom(next);
  }

  const applyOrientationFit = useEffectEvent(() => {
    if (zoom === 1 && (window.visualViewport?.scale ?? 1) <= 1.01) {
      setFit('width');
    }
  });
  const releaseBrowserZoom = useEffectEvent(() => {
    if (zoom === 1 && (window.visualViewport?.scale ?? 1) <= 1.01) setZoomReference(null);
  });
  useEffect(() => {
    if (!phoneReader) return;
    window.visualViewport?.addEventListener('resize', releaseBrowserZoom);
    return () => window.visualViewport?.removeEventListener('resize', releaseBrowserZoom);
  }, [phoneReader]);
  useEffect(() => {
    if (!phoneReader) return;
    const orientation = window.matchMedia('(orientation: landscape)');
    const rotate = () => applyOrientationFit();
    orientation.addEventListener('change', rotate);
    return () => orientation.removeEventListener('change', rotate);
  }, [phoneReader]);
  const [rendering, setRendering] = useState(true);
  const changeExpanded = useCallback((open: boolean) => {
    setRendering(true);
    setExpanded(open);
  }, []);
  const closeFullscreen = useCallback(() => changeExpanded(false), [changeExpanded]);
  const { rootRef: fullscreenRoot, requestFullscreen } = useReaderFullscreen(
    expanded,
    closeFullscreen,
  );
  // Radix may mount the portal after the open effect. Attach to the actual node,
  // rather than reading a still-empty ref once when expanded changes.
  const [fullscreenElement, setFullscreenElement] = useState<HTMLDivElement | null>(null);
  const attachFullscreenRoot = useCallback(
    (element: HTMLDivElement | null) => {
      fullscreenRoot.current = element;
      setFullscreenElement(element);
    },
    [fullscreenRoot],
  );
  useReaderSwipe(fullscreenElement, { enabled: expanded, dismiss: closeFullscreen });
  const previewButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const ignoreClickUntil = useRef(0);
  const sideNavigation = expanded || focus;
  const hasPages = Boolean(pdfDocument && pdfDocument.numPages > 1);
  const canSwipePages = expanded && zoom <= 1;
  function movePage(delta: number) {
    if (!pdfDocument) return;
    const next = Math.max(1, Math.min(pdfDocument.numPages, page + delta));
    if (next !== page) {
      setRendering(true);
      setLocalPage(next);
      onPageChange?.(next);
    }
  }
  const embeddedReader = useRef<HTMLDivElement>(null);
  useReaderSwipe(embeddedReader, {
    enabled: focus && !expanded,
    dismiss: zoom <= 1 ? onDismiss : undefined,
    atStart: page === 1,

    turnPage: movePage,
    turnHorizontal: zoom <= 1 ? onHymnSwipe : undefined,
  });
  function swipePage(direction: -1 | 1) {
    movePage(direction);
    revealControls();
  }
  useReaderSwipe(expandedReader, {
    enabled: expanded,
    dismiss: zoom <= 1 ? closeFullscreen : undefined,
    atStart: page === 1,

    turnPage: swipePage,
    turnHorizontal: canSwipePages ? swipePage : undefined,
    horizontalThreshold: 45,
  });
  function pageButton(delta: -1 | 1) {
    const disabled = delta === -1 ? page === 1 : page === pdfDocument?.numPages;
    return (
      <button
        type="button"
        className={`button secondary pdf-side-page ${delta === -1 ? 'pdf-previous' : 'pdf-next'}`}
        // Keep side controls focusable at boundaries for keyboard page navigation.
        disabled={sideNavigation ? undefined : disabled}
        aria-disabled={sideNavigation ? disabled : undefined}
        onClick={() => {
          movePage(delta);
          revealControls();
        }}
        aria-label={delta === -1 ? t('Previous PDF page') : t('Next PDF page')}
      >
        <span dir="ltr" aria-hidden="true">
          {horizontalDirection(delta) === -1 ? '‹' : '›'}
        </span>
      </button>
    );
  }
  function openFullscreen(event: MouseEvent<HTMLButtonElement>) {
    const nativeRoot = document.fullscreenElement;
    // Commit the target before requesting the browser API, within the click gesture.
    flushSync(() => {
      // A dialog portaled outside a fullscreen Focus reader would be behind it.
      setPortalContainer(nativeRoot?.contains(event.currentTarget) ? nativeRoot : null);
      changeExpanded(true);
      setControlsVisible(true);
    });
    requestFullscreen();
  }
  useEffect(() => {
    const element = container;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.floor(entry.contentRect.width);
      const height = Math.floor(entry.contentRect.height);
      if (phoneReader && (window.visualViewport?.scale ?? 1) > 1.01 && previousSize.current.width) {
        const beforeResize = previousSize.current;
        setZoomReference((previous) => previous ?? beforeResize);
      }
      previousSize.current = { width, height };
      setSize((previous) =>
        previous.width === width && previous.height === height ? previous : { width, height },
      );
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [container, phoneReader]);
  useEffect(() => {
    let active = true;
    const task = getDocument({
      url,
      withCredentials: true,
      cMapUrl: '/assets/pdfjs/cmaps/',
      cMapPacked: true,
      standardFontDataUrl: '/assets/pdfjs/standard_fonts/',
      wasmUrl: '/assets/pdfjs/wasm/',
      useSystemFonts: true,
    });
    void task.promise
      .then((pdf) => {
        if (active) setPdfDocument(pdf);
      })
      .catch(() => {
        if (active) onFailure();
      });
    return () => {
      active = false;
      void task.destroy();
    };
  }, [url, onFailure]);
  useEffect(() => {
    if (!pdfDocument || !fitSize.width || !fitSize.height || !canvas) return;
    let active = true;
    let cancel: (() => void) | undefined;
    const target = canvas;
    setRendering(true);
    void (async () => {
      try {
        const pdfPage = await pdfDocument.getPage(page);
        if (!active) return;
        const original = pdfPage.getViewport({ scale: 1 });
        const widthScale = fitSize.width / original.width;
        const fitScale =
          fit === 'height' ? Math.min(widthScale, fitSize.height / original.height) : widthScale;
        const scale = fitScale * zoom;
        const viewport = pdfPage.getViewport({ scale });
        // Bound memory on high-density phones and unusually tall pages.
        const ratio = Math.min(
          window.devicePixelRatio || 1,
          2,
          Math.sqrt(8000000 / (viewport.width * viewport.height)),
        );
        target.width = Math.floor(viewport.width * ratio);
        target.height = Math.floor(viewport.height * ratio);
        target.style.width = `${viewport.width}px`;
        target.style.height = `${viewport.height}px`;
        const render = pdfPage.render({
          canvas: target,
          viewport,
          transform: [ratio, 0, 0, ratio, 0, 0],
        });
        cancel = () => render.cancel();
        await render.promise;
        if (active) setRendering(false);
      } catch {
        if (active) onFailure();
      }
    })();
    return () => {
      active = false;
      cancel?.();
    };
  }, [pdfDocument, page, fitSize, fit, zoom, onFailure, canvas]);
  useEffect(() => {
    if (container) {
      container.scrollTop = 0;
      container.scrollLeft = 0;
    }
  }, [container, page, fit]);
  const content = (
    <>
      <div
        className="pdf-toolbar"
        role="toolbar"
        aria-label={t('PDF controls')}
        onPointerDown={revealControls}
      >
        <div className="pdf-zoom" role="group" aria-label={t('PDF zoom')}>
          <button
            className="button secondary"
            aria-label={t('Zoom out')}
            disabled={zoom <= 0.5}
            onClick={() => changeZoom(-0.25)}
          >
            −
          </button>
          <output aria-label={t('Zoom relative to fit')}>{Math.round(zoom * 100)}%</output>
          <button
            className="button secondary"
            aria-label={t('Zoom in')}
            disabled={zoom >= 3}
            onClick={() => changeZoom(0.25)}
          >
            +
          </button>
          <button
            className="button secondary pdf-fit"
            aria-label={fit === 'height' ? t('Fit to width') : t('Fit to height')}
            title={fit === 'height' ? t('Fit to width') : t('Fit to length (whole page)')}
            onClick={() => {
              setFit(fit === 'height' ? 'width' : 'height');
              setZoom(1);
              setZoomReference(null);
            }}
          >
            <svg
              viewBox="0 0 24 24"
              width="20"
              height="20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              aria-hidden="true"
            >
              <rect x="5" y="3" width="14" height="18" rx="1" />
              {fit === 'height' ? (
                <path d="M2 12h20M5 9l-3 3 3 3m14-6 3 3-3 3" />
              ) : (
                <path d="M12 1v22M9 4l3-3 3 3M9 20l3 3 3-3" />
              )}
            </svg>
          </button>
        </div>
        {pdfDocument && (
          <span className="pdf-page-count" aria-live="polite" aria-atomic="true">
            {t('Page {{position}} / {{total}}', { position: page, total: pdfDocument.numPages })}
          </span>
        )}
        <a
          className="button secondary"
          href={url}
          download
          aria-label={t('Download PDF')}
          title={t('Download PDF')}
        >
          ↓
        </a>
        {expanded ? (
          <Dialog.Close
            ref={closeButton}
            className="button secondary"
            aria-label={t('Exit PDF fullscreen')}
            title={t('Exit fullscreen')}
          >
            ✕
          </Dialog.Close>
        ) : (
          <button
            className="button secondary"
            onClick={openFullscreen}
            aria-label={t('Fullscreen')}
            title={t('Fullscreen')}
          >
            ⛶
          </button>
        )}
      </div>
      <div
        className={`pdf-reader ${sideNavigation && hasPages ? 'pdf-reader-with-navigation' : ''}`}
        onKeyDown={(event) => {
          if (!sideNavigation || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
            return;
          if (
            event.target instanceof Element &&
            event.target.closest('input, select, textarea, [contenteditable="true"]')
          )
            return;
          if (
            !expanded &&
            event.target !== container &&
            !(event.target instanceof Element && event.target.closest('.pdf-side-page'))
          )
            return;
          if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            event.stopPropagation();
            movePage(horizontalDirection(event.key === 'ArrowRight' ? 1 : -1));
          }
        }}
      >
        {hasPages && pageButton(-1)}
        <div
          className="pdf-viewport"
          dir="ltr"
          data-page-swipes={canSwipePages}
          data-zoomed={zoom > 1}
          ref={setContainer}
          aria-busy={rendering}
          tabIndex={0}
          role="region"
          aria-label={t('Sheet music viewport')}
          onPointerDown={(event) => {
            if (!canSwipePages || event.pointerType !== 'pen') return;
            if (!event.isPrimary) {
              pointer.current = null;
              return;
            }
            pointer.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerUp={(event) => {
            const start = pointer.current;
            pointer.current = null;
            if (!start || start.id !== event.pointerId || !canSwipePages) return;
            const dx = event.clientX - start.x;
            const dy = event.clientY - start.y;
            if (Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy) * 1.4) {
              ignoreClickUntil.current = performance.now() + 500;
              movePage(horizontalDirection(dx < 0 ? 1 : -1));
              revealControls();
            }
          }}
          onPointerCancel={() => {
            pointer.current = null;
          }}
          onClick={(event) => {
            const viewport = event.currentTarget;
            if (
              !canSwipePages ||
              performance.now() < ignoreClickUntil.current ||
              viewport.scrollWidth > viewport.clientWidth + 1
            )
              return;
            revealControls();
            const box = viewport.getBoundingClientRect();
            const position = (event.clientX - box.left) / box.width;
            if (position < 1 / 3) movePage(horizontalDirection(-1));
            else if (position > 2 / 3) movePage(horizontalDirection(1));
          }}
        >
          {rendering && (
            <p className="pdf-loading" role="status">
              {t('Loading sheet music…')}
            </p>
          )}
          <div className="pdf-page-frame">
            {expanded ? (
              <canvas
                ref={setCanvas}
                role="img"
                aria-label={t('{{value0}}, sheet music page {{value1}}', {
                  value0: title,
                  value1: page,
                })}
              />
            ) : (
              <button
                className="pdf-preview"
                ref={previewButton}
                onClick={openFullscreen}
                aria-label={t('Open {{value0}} PDF fullscreen', { value0: title })}
              >
                <canvas
                  ref={setCanvas}
                  role="img"
                  aria-label={t('{{value0}}, sheet music page {{value1}}', {
                    value0: title,
                    value1: page,
                  })}
                />
              </button>
            )}
          </div>
        </div>
        {hasPages && pageButton(1)}
      </div>
    </>
  );
  return (
    <Dialog.Root open={expanded} onOpenChange={changeExpanded}>
      {!expanded && (
        <div
          className="pdf-sheet"
          data-controls-visible="true"
          data-reader-swipe={focus ? true : undefined}
          ref={embeddedReader}
        >
          {content}
        </div>
      )}
      <Dialog.Portal container={portalContainer}>
        {expanded && (
          <>
            <Dialog.Overlay className="dialog-overlay" />
            <Dialog.Content
              className="pdf-fullscreen"
              ref={attachFullscreenRoot}
              aria-describedby={undefined}
              data-controls-visible={controlsVisible}
              data-reader-swipe
              onPointerMove={(event) => {
                if (event.pointerType === 'mouse') revealControls();
              }}
              onClick={revealControls}
              onFocusCapture={revealControls}
              onOpenAutoFocus={(event) => {
                event.preventDefault();
                fullscreenRoot.current?.querySelector<HTMLElement>('.pdf-viewport')?.focus();
              }}
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                previewButton.current?.focus();
              }}
              onEscapeKeyDown={(event) => event.stopPropagation()}
              onKeyDown={(event) => {
                event.stopPropagation();
                if (!pdfDocument || event.altKey || event.ctrlKey || event.metaKey) return;
                if (
                  event.target instanceof Element &&
                  event.target.closest('input, select, textarea, [contenteditable="true"]')
                )
                  return;
                if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
                  event.preventDefault();
                  movePage(horizontalDirection(event.key === 'ArrowRight' ? 1 : -1));
                }
              }}
            >
              <Dialog.Title className="sr-only">
                <bdi>{title}</bdi> {t('· PDF')}
              </Dialog.Title>
              {iphoneHomeScreen ? (
                <header className="iphone-pdf-header">
                  <ReaderDismissHandle onClose={closeFullscreen} />
                </header>
              ) : (
                <ReaderDismissHandle onClose={closeFullscreen} />
              )}
              <div
                className="pdf-sheet pdf-fullscreen-reading"
                ref={setExpandedReader}
                data-reader-swipe
              >
                {content}
              </div>
            </Dialog.Content>
          </>
        )}
      </Dialog.Portal>
    </Dialog.Root>
  );
}
