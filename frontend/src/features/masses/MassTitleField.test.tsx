import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { selectLanguage } from '../../i18n/core';
import { MassTitleField } from './MassTitleField';
import { fetchCalendar } from './calendar';

vi.mock('./calendar', () => ({ fetchCalendar: vi.fn() }));
vi.mock('../choirs/ChoirProvider', () => ({ useChoir: () => ({ active: { id: 7 } }) }));
beforeEach(() => {
  vi.mocked(fetchCalendar).mockReset();
});
afterEach(() => selectLanguage('en', false));

type Suggestion = Awaited<ReturnType<typeof fetchCalendar>>;
const suggestion = (title: string): Suggestion => ({
  date: '2026-03-15',
  calendar: 'maronite',
  season_slug: 'lent',
  season_name: 'Lent',
  season_id: 1,
  day_title: null,
  source: 'local',
  source_url: '',
  title_en: title,
  title_ar: 'الاسم',
});

function Field({ date }: { date: string }) {
  const [value, setValue] = useState<{ title: string | null; mode: 'auto' | 'custom' }>({
    title: null,
    mode: 'auto',
  });
  return (
    <MassTitleField date={date} {...value} onChange={(title, mode) => setValue({ title, mode })} />
  );
}

it('retains a saved automatic title without querying a newer catalogue', async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MassTitleField
        date="2026-03-15"
        title="Recorded title"
        mode="auto"
        savedTitle={{
          date: '2026-03-15',
          title: 'Recorded title',
          title_ar: 'الاسم المحفوظ',
          title_mode: 'auto',
        }}
        onChange={vi.fn()}
      />
    </QueryClientProvider>,
  );
  expect(screen.getByText('Recorded title')).toBeVisible();
  expect(fetchCalendar).not.toHaveBeenCalled();
  await act(async () => selectLanguage('ar', false));
  expect(screen.getByText('الاسم المحفوظ')).toBeVisible();
  expect(fetchCalendar).not.toHaveBeenCalled();
});

it('never replaces a custom title when an earlier calendar request finishes', async () => {
  let finish!: (value: Suggestion) => void;
  vi.mocked(fetchCalendar).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Field date="2026-03-15" />
    </QueryClientProvider>,
  );
  fireEvent.change(screen.getByRole('textbox', { name: 'Title' }), {
    target: { value: 'Our celebration' },
  });
  await act(async () => finish(suggestion('An automatic title')));
  expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue('Our celebration');
  expect(screen.getByRole('combobox', { name: 'Title mode' })).toHaveValue('custom');
  expect(screen.queryByText('An automatic title')).toBeNull();
});

it('discards a late title preview for the previous selected date', async () => {
  let finish!: (value: Suggestion) => void;
  vi.mocked(fetchCalendar)
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    )
    .mockResolvedValue(suggestion('The new occasion'));
  const client = new QueryClient();
  const view = (date: string) => (
    <QueryClientProvider client={client}>
      <Field date={date} />
    </QueryClientProvider>
  );
  const mounted = render(view('2026-03-15'));
  mounted.rerender(view('2026-03-25'));
  expect(await screen.findByText('The new occasion')).toBeVisible();
  await act(async () => finish(suggestion('The old occasion')));
  expect(screen.getByText('The new occasion')).toBeVisible();
  expect(screen.queryByText('The old occasion')).toBeNull();
});
