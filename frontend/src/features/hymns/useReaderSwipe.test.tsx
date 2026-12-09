import { useRef } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useReaderSwipe } from './useReaderSwipe';

function setup(atStart = true) {
  const dismiss = vi.fn();
  const turnPage = vi.fn();
  function Reader() {
    const ref = useRef<HTMLDivElement>(null);
    useReaderSwipe(ref, { dismiss, turnPage, atStart });
    return (
      <div ref={ref} data-reader-swipe className="mass-focus">
        <div className="lyric-pages" data-testid="content" />
        <header className="focus-header" data-testid="header" />
      </div>
    );
  }
  render(<Reader />);
  return {
    dismiss,
    turnPage,
    content: screen.getByTestId('content'),
    header: screen.getByTestId('header'),
  };
}
function begin(target: HTMLElement) {
  const touch = { identifier: 1, clientX: 100, clientY: 50 };
  fireEvent.touchStart(target, { touches: [touch], changedTouches: [touch] });
}
function move(target: HTMLElement, y: number, x = 100) {
  fireEvent.touchMove(target, { touches: [{ identifier: 1, clientX: x, clientY: y }] });
}
function end(target: HTMLElement, y: number, x = 100) {
  fireEvent.touchEnd(target, {
    touches: [],
    changedTouches: [{ identifier: 1, clientX: x, clientY: y }],
  });
}
it('uses a 96px boundary pull with feedback and does not dismiss on an ordinary page swipe', () => {
  const { content, dismiss, turnPage } = setup();
  begin(content);
  move(content, 126);
  end(content, 126);
  expect(dismiss).not.toHaveBeenCalled();
  expect(turnPage).toHaveBeenCalledWith(-1);
  begin(content);
  move(content, 150);
  expect(content.parentElement).toHaveAttribute('data-reader-ready', 'true');
  end(content, 150);
  expect(dismiss).toHaveBeenCalledOnce();
  expect(content.parentElement).not.toHaveAttribute('data-reader-pulling');
});
it('turns a later page backward even on a long pull; the broad header dismisses from any page', () => {
  const { content, header, dismiss, turnPage } = setup(false);
  begin(content);
  move(content, 220);
  end(content, 220);
  expect(turnPage).toHaveBeenCalledWith(-1);
  expect(dismiss).not.toHaveBeenCalled();
  begin(header);
  move(header, 120);
  end(header, 120);
  expect(dismiss).toHaveBeenCalledOnce();
});
it('keeps native scrolling in control even after it reaches the top during the gesture', () => {
  const { content, dismiss, turnPage } = setup();
  content.scrollTop = 40;
  begin(content);
  move(content, 80);
  content.scrollTop = 0;
  move(content, 200);
  end(content, 200);
  expect(dismiss).not.toHaveBeenCalled();
  expect(turnPage).not.toHaveBeenCalled();
  begin(content);
  move(content, 150);
  end(content, 150);
  expect(dismiss).toHaveBeenCalledOnce();
});
it('cancels diagonal pulls, touch cancellation, and multi-finger gestures', () => {
  const { content, dismiss, turnPage } = setup();
  begin(content);
  move(content, 150, 190);
  end(content, 150, 190);
  begin(content);
  move(content, 150);
  fireEvent.touchCancel(content);
  end(content, 150);
  begin(content);
  fireEvent.touchStart(content, {
    touches: [{ identifier: 1 }, { identifier: 2 }],
    changedTouches: [{ identifier: 2 }],
  });
  end(content, 200);
  expect(dismiss).not.toHaveBeenCalled();
  expect(turnPage).not.toHaveBeenCalled();
});
