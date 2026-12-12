/** Material priority, reversible focus navigation, and screen-awake ownership. */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { hymn, mass, category } from '../masses/fixtures.test-support';
import { MassFocusMode } from '../masses/MassFocusMode';
import { HymnMaterial } from './HymnMaterial';
import { selectLanguage, t } from '../../i18n/core';

vi.mock('./PdfSheet', () => ({
  default: ({ onFailure }: { onFailure: () => void }) => (
    <div>
      <span>PDF preview</span>
      <button onClick={onFailure}>Simulate PDF failure</button>
    </div>
  ),
}));
beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  selectLanguage('en', false);
  sessionStorage.clear();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'wakeLock');
  vi.restoreAllMocks();
});

it('mirrors Arabic horizontal navigation without translating authored hymns or changing the passage on locale switch', async () => {
  const selections = [
    hymn,
    { ...hymn, id: 2, title: 'Second English عنوان', lyrics: 'Second lyrics' },
  ].map((item, index) => ({
    id: index + 1,
    hymn: { ...item, lyrics: index === 0 ? 'Original lyrics ܫܠܡܐ' : item.lyrics },
    placement: category,
    position: index,
    notes: null,
    created_at: mass.created_at,
    updated_at: mass.updated_at,
  }));
  render(<MassFocusMode selections={selections} />);
  await userEvent.click(screen.getByRole('button', { name: 'Focus mode' }));
  const dialog = screen.getByRole('dialog');
  act(() => selectLanguage('ar', false));
  expect(within(dialog).getByText('Original lyrics ܫܠܡܐ')).toBeVisible();
  const next = within(dialog).getByRole('button', { name: t('Next hymn') });
  expect(next).toHaveTextContent('<');
  fireEvent.keyDown(dialog, { key: 'ArrowLeft' });
  expect(within(dialog).getByText('Second lyrics')).toBeVisible();
  expect(within(dialog).getByRole('heading', { name: 'Second English عنوان' })).toBeVisible();
  const reading = dialog.querySelector('.focus-reading')!;
  fireEvent.touchStart(reading, {
    touches: [{ identifier: 1, clientX: 200, clientY: 100 }],
    changedTouches: [{ identifier: 1, clientX: 200, clientY: 100 }],
  });
  fireEvent.touchEnd(reading, {
    touches: [],
    changedTouches: [{ identifier: 1, clientX: 70, clientY: 100 }],
  });
  expect(within(dialog).getByText('Original lyrics ܫܠܡܐ')).toBeVisible();
  const selector = within(dialog).getByRole('combobox', { name: t('Jump to hymn') });
  expect(within(dialog).getByRole('combobox', { name: t('Lyric reading mode') })).toBeVisible();
  expect(within(dialog).getByRole('combobox', { name: t('Jump to stanza') })).toBeVisible();
  fireEvent.keyDown(selector, { key: 'ArrowLeft' });
  expect(within(dialog).getByText('Original lyrics ܫܠܡܐ')).toBeVisible();
});

it('prioritizes PDF over lyrics and falls back after a loading failure', async () => {
  render(
    <HymnMaterial
      focus
      hymn={{
        ...hymn,
        lyrics: 'Saved lyrics',
        sheet_music_pdf: { url: '/private.pdf', name: 'score.pdf' },
      }}
    />,
  );
  expect(await screen.findByText('PDF preview')).toBeVisible();
  expect(screen.queryByText('Saved lyrics')).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Simulate PDF failure' }));
  expect(screen.getByText('Saved lyrics')).toBeVisible();
  expect(screen.getByRole('alert')).toHaveTextContent('Sheet music could not be displayed');
});

it('navigates selections with swipes and keys, avoids wrapping, restores focus, and releases/reacquires the wake lock', async () => {
  const locks: (EventTarget & { released: boolean; release: ReturnType<typeof vi.fn> })[] = [];
  const request = vi.fn(async () => {
    const lock = Object.assign(new EventTarget(), {
      released: false,
      release: vi.fn(async () => {}),
    });
    locks.push(lock);
    return lock;
  });
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } });
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
  const selections = [
    { id: 1, hymn: { ...hymn, lyrics: 'First lyrics' } },
    { id: 2, hymn: { ...hymn, title: 'Second title', lyrics: null } },
  ].map((row, position) => ({
    ...row,
    placement: category,
    position,
    notes: null,
    created_at: mass.created_at,
    updated_at: mass.updated_at,
  }));
  const view = render(<MassFocusMode selections={selections} />);
  const trigger = screen.getByRole('button', { name: 'Focus mode' });
  await userEvent.click(trigger);
  const dialog = screen.getByRole('dialog', { name: 'Focus mode' });
  await waitFor(() => expect(dialog).toHaveFocus());
  const titlePicker = within(dialog).getByRole('combobox', { name: 'Jump to hymn' });
  expect(titlePicker).not.toHaveFocus();
  await userEvent.tab();
  expect(titlePicker).toHaveFocus();
  expect(request).toHaveBeenCalledWith('screen');
  expect(within(dialog).getByText('First lyrics')).toBeVisible();
  expect(within(dialog).getByRole('button', { name: 'Previous hymn' })).toBeDisabled();
  const reading = dialog.querySelector('.focus-reading')!;
  const start = { clientX: 200, clientY: 100 };
  const beginSwipe = () =>
    fireEvent.touchStart(reading, { touches: [start], changedTouches: [start] });
  const endSwipe = () =>
    fireEvent.touchEnd(reading, {
      touches: [],
      changedTouches: [{ clientX: 60, clientY: 105 }],
    });
  beginSwipe();
  fireEvent.touchCancel(reading);
  endSwipe();
  expect(within(dialog).getByText('Hymn 1 of 2')).toBeVisible();
  beginSwipe();
  endSwipe();
  expect(within(dialog).getByText('Hymn 2 of 2')).toBeVisible();
  expect(within(dialog).getByRole('button', { name: 'Next hymn' })).toBeDisabled();
  view.rerender(<MassFocusMode selections={[]} />);
  expect(within(dialog).getByText('Hymn 2 of 2')).toBeVisible();
  view.rerender(<MassFocusMode selections={selections} />);
  fireEvent.keyDown(dialog, { key: 'ArrowLeft' });
  expect(within(dialog).getByText('First lyrics')).toBeVisible();
  await act(async () => {
    locks[0].released = true;
    locks[0].dispatchEvent(new Event('release'));
  });
  fireEvent(document, new Event('visibilitychange'));
  await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(locks[1].release).toHaveBeenCalledOnce();
  await waitFor(() => expect(trigger).toHaveFocus());
});

it('keeps focus mode usable if the browser refuses the wake lock', async () => {
  Object.defineProperty(navigator, 'wakeLock', {
    configurable: true,
    value: { request: vi.fn().mockRejectedValue(new Error('Declined')) },
  });
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
  render(
    <MassFocusMode
      selections={[
        {
          id: 1,
          hymn,
          placement: category,
          position: 0,
          notes: null,
          created_at: mass.created_at,
          updated_at: mass.updated_at,
        },
      ]}
    />,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Focus mode' }));
  expect(await screen.findByRole('dialog', { name: 'Focus mode' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Exit focus mode' })).toBeVisible();
});

it('releases a late wake-lock grant after focus mode has already closed', async () => {
  let resolve!: (lock: EventTarget & { release: ReturnType<typeof vi.fn> }) => void;
  const request = vi.fn(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  const lock = Object.assign(new EventTarget(), { release: vi.fn(async () => {}) });
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } });
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
  render(
    <MassFocusMode
      selections={[
        {
          id: 1,
          hymn,
          placement: category,
          position: 0,
          notes: null,
          created_at: mass.created_at,
          updated_at: mass.updated_at,
        },
      ]}
    />,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Focus mode' }));
  await waitFor(() => expect(request).toHaveBeenCalledOnce());
  await userEvent.click(screen.getByRole('button', { name: 'Exit focus mode' }));
  await act(async () => {
    resolve(lock);
  });
  expect(lock.release).toHaveBeenCalledOnce();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('restores Focus on remount only for the same saved Mass entry and remembers an explicit exit', async () => {
  const selections = [
    {
      id: 1,
      hymn,
      placement: category,
      position: 0,
      notes: null,
      created_at: mass.created_at,
      updated_at: mass.updated_at,
    },
  ];
  const renderFocus = (resumeKey: string) =>
    render(<MassFocusMode selections={selections} resumeKey={resumeKey} />);
  const first = renderFocus('first-entry');
  await userEvent.click(screen.getByRole('button', { name: 'Focus mode' }));
  expect(screen.getByRole('dialog', { name: 'Focus mode' })).toBeVisible();
  first.unmount();

  const other = renderFocus('other-entry');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  other.unmount();

  const restored = renderFocus('first-entry');
  expect(screen.getByRole('dialog', { name: 'Focus mode' })).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Exit focus mode' }));
  restored.unmount();

  renderFocus('first-entry');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('dismisses Focus with a practical content pull from the first lyric page', async () => {
  render(
    <MassFocusMode
      selections={[
        {
          id: 1,
          hymn: { ...hymn, lyrics: 'Sing together' },
          placement: category,
          position: 0,
          notes: null,
          created_at: mass.created_at,
          updated_at: mass.updated_at,
        },
      ]}
    />,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Focus mode' }));
  const dialog = screen.getByRole('dialog', { name: 'Focus mode' });
  const lyrics = dialog.querySelector('.lyric-pages')!;
  fireEvent.touchStart(lyrics, {
    touches: [{ identifier: 1, clientX: 80, clientY: 40 }],
    changedTouches: [{ identifier: 1, clientX: 80, clientY: 40 }],
  });
  fireEvent.touchEnd(lyrics, {
    touches: [],
    changedTouches: [{ identifier: 1, clientX: 80, clientY: 140 }],
  });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('lets a singer select lyrics alongside a working PDF and switch to continuous reading', async () => {
  render(
    <HymnMaterial
      focus
      hymn={{
        ...hymn,
        lyrics: 'First stanza\n\nSecond stanza',
        sheet_music_pdf: { url: '/score.pdf', name: 'score.pdf' },
      }}
    />,
  );
  expect(await screen.findByText('PDF preview')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Lyrics' }));
  expect(document.querySelector('.hymn-lyrics:not(.lyric-measure)')).toHaveTextContent(
    'First stanza',
  );
  await userEvent.selectOptions(
    screen.getByRole('combobox', { name: 'Lyric reading mode' }),
    'scroll',
  );
  expect(screen.getByText('Second stanza')).toBeVisible();
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Jump to stanza' }), '14');
  await userEvent.click(screen.getByRole('button', { name: 'Sheet music' }));
  expect(await screen.findByText('PDF preview')).toBeVisible();
});
