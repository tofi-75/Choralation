import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { selectLanguage, t } from '../../i18n/core';
import { UsageSummary, usageDateLabel } from './UsageSummary';

vi.mock('../choirs/ChoirProvider', () => ({
  useChoir: () => ({ active: { name: 'Peace Choir', today: '2026-12-12' } }),
}));

afterEach(() => {
  cleanup();
  selectLanguage('en', false);
});

it('uses scheduled wording for future dates with an exact date', () => {
  expect(usageDateLabel('2026-10-11', '2026-10-08')).toBe('Scheduled for Oct 11, 2026');
});
it('handles today and singular/plural relative days across year boundaries', () => {
  expect(usageDateLabel('2026-10-08', '2026-10-08')).toBe('Last selected today');
  expect(usageDateLabel('2025-12-31', '2026-01-01')).toBe('Last selected 1 day ago');
  expect(usageDateLabel('2025-12-30', '2026-01-01')).toBe('Last selected 2 days ago');
});

it('localizes compact usage and its accessible description while preserving the choir name', () => {
  selectLanguage('ar', false);
  const view = render(<UsageSummary compact hymn={{ usage_count: 0, last_used_date: null }} />);
  const summary = screen.getByText(t('Never used'));
  expect(summary).toHaveAttribute('title', t('Usage in {{value0}}', { value0: 'Peace Choir' }));
  expect(summary).toHaveAttribute(
    'aria-label',
    `${t('{{count}} finalized selections', { count: 0 })}. ${t('Never used')}`,
  );
  view.rerender(<UsageSummary compact hymn={{ usage_count: 2, last_used_date: null }} />);
  expect(screen.getByText(t('{{count}} selections', { count: 2 }))).toBeVisible();
});
