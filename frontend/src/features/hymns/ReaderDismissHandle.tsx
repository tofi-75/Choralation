import { useEffect, useRef, useState } from 'react';
/** Dismissal starts here, never in the reading content. Also works as a keyboard button. */
export function ReaderDismissHandle({ onClose }: { onClose: () => void }) {
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const [travel, setTravel] = useState(0);
  const suppressClick = useRef(false);
  const reset = () => {
    start.current = null;
    setTravel(0);
  };
  useEffect(() => {
    const cancelMultiTouch = (event: PointerEvent) => {
      if (!event.isPrimary) {
        suppressClick.current = true;
        start.current = null;
        setTravel(0);
      }
    };
    window.addEventListener('pointerdown', cancelMultiTouch, true);
    return () => window.removeEventListener('pointerdown', cancelMultiTouch, true);
  }, []);
  return (
    <button
      type="button"
      className="reader-dismiss-handle"
      data-reader-dismiss
      aria-label="Close reader"
      title="Drag down to close"
      data-ready={travel >= 72}
      onClick={(event) => {
        if (event.detail === 0 || !suppressClick.current) onClose();
      }}
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0) {
          reset();
          return;
        }
        suppressClick.current = false;
        start.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
        event.currentTarget.setPointerCapture?.(event.pointerId);
      }}
      onPointerMove={(event) => {
        const origin = start.current;
        if (!origin || origin.id !== event.pointerId) return;
        const dy = event.clientY - origin.y;
        if (Math.hypot(event.clientX - origin.x, dy) > 4) suppressClick.current = true;
        setTravel(Math.abs(event.clientX - origin.x) * 1.4 <= dy ? Math.max(0, dy) : 0);
      }}
      onPointerUp={(event) => {
        const origin = start.current;
        reset();
        if (
          origin &&
          origin.id === event.pointerId &&
          event.clientY - origin.y >= 72 &&
          event.clientY - origin.y >= Math.abs(event.clientX - origin.x) * 1.4
        )
          onClose();
      }}
      onPointerCancel={reset}
      onLostPointerCapture={reset}
    >
      <span aria-hidden="true" style={{ transform: `translateY(${Math.min(travel, 24)}px)` }} />
      <span className="sr-only">{travel >= 72 ? 'Release to close' : 'Drag down to close'}</span>
    </button>
  );
}
