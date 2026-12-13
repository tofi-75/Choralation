import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useState } from 'react';
import ar from './ar.json';
import {
  acceptLocaleIdentity,
  deviceLocale,
  formatDate,
  getLocale,
  getPreference,
  horizontalDirection,
  message,
  selectLanguage,
  t,
  translator,
} from './core';
import { categoryMatches, categoryName } from './categories';
import { useLocale } from './useLocale';
import { category } from '../features/masses/fixtures.test-support';
import { categoryKinds, textFields } from '../api/library';

beforeEach(() => {
  localStorage.clear();
  document.cookie = 'choralation_language_choice=; Max-Age=0; Path=/';
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-US']);
  acceptLocaleIdentity(null, 'auto', true);
});

it('carries a public HTML choice into anonymous sign-in without overwriting an account preference', () => {
  document.cookie = 'choralation_language_choice=ar; Path=/';
  acceptLocaleIdentity(null, 'auto', true);
  expect(getLocale()).toBe('ar');
  acceptLocaleIdentity(20, 'en');
  expect(getLocale()).toBe('en');
  acceptLocaleIdentity(null);
  expect(getLocale()).toBe('ar');
  selectLanguage('auto', true);
  expect(getLocale()).toBe('en');
});
afterEach(() => {
  selectLanguage('en', false);
  vi.restoreAllMocks();
});

it.each([
  [['ar-LB', 'en'], 'ar'],
  [['fr', 'ar'], 'ar'],
  [['en-US', 'ar'], 'en'],
  [['fr', 'de'], 'en'],
  [[], 'en'],
] as const)('resolves supported browser preferences %j', (languages, expected) => {
  expect(deviceLocale(languages)).toBe(expected);
});

it('separates anonymous and account choices, ignores background updates, adopts fresh sign-in', () => {
  selectLanguage('ar');
  expect(document.documentElement).toHaveAttribute('dir', 'rtl');
  acceptLocaleIdentity(10, 'en');
  expect(getLocale()).toBe('en');
  acceptLocaleIdentity(10, 'ar');
  expect(getLocale()).toBe('en');
  acceptLocaleIdentity(10, 'ar', true);
  expect(getLocale()).toBe('ar');
  acceptLocaleIdentity(11, 'auto');
  expect(getLocale()).toBe('en');
  selectLanguage('ar', false);
  selectLanguage('auto', false);
  expect(getLocale()).toBe('en');
  expect(getPreference()).toBe('auto');
  acceptLocaleIdentity(null);
  expect(getLocale()).toBe('ar');
});

it('works without browser storage and follows the device when the override is cleared', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('Blocked');
  });
  expect(() => selectLanguage('ar', true)).not.toThrow();
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['ar-LB']);
  selectLanguage('auto', true);
  expect(getLocale()).toBe('ar');
});

it('switches the interface without remounting or replacing a draft or its focused input', () => {
  function Draft() {
    useLocale();
    const [text, setText] = useState('Saved original ترتيلة');
    return (
      <label>
        {t('Title')}
        <input value={text} onChange={(e) => setText(e.target.value)} />
      </label>
    );
  }
  render(<Draft />);
  const input = screen.getByRole('textbox', { name: 'Title' });
  input.focus();
  fireEvent.change(input, { target: { value: 'Unsent draft ܫܠܡܐ' } });
  act(() => selectLanguage('ar', false));
  expect(screen.getByRole('textbox', { name: ar.Title })).toBe(input);
  expect(input).toHaveValue('Unsent draft ܫܠܡܐ');
  expect(input).toHaveFocus();
  expect(document.documentElement.lang).toBe('ar');
});

it('has complete substitutions and six Arabic forms for every plural family', () => {
  for (const label of [
    ...categoryKinds.map((row) => row[1]),
    ...textFields.map((row) => row[1]),
    'Admin',
    'User',
    'Choirmaster',
    'Choir Leader',
    'Planner',
    'Member',
    'Account',
    'Choirs',
    'Hymns',
  ]) {
    expect(Object.hasOwn(ar, label), label).toBe(true);
  }
  const parameters = (value: string) =>
    [...value.matchAll(/{{\s*([^} ]+)\s*}}/g)].map((m) => m[1]).sort();
  for (const [key, value] of Object.entries(ar)) {
    expect(value, key).not.toBe('');
    expect(parameters(value), key).toEqual(parameters(key));
    if (key.endsWith('_other')) {
      const base = key.slice(0, -6);
      for (const suffix of ['zero', 'one', 'two', 'few', 'many', 'other'])
        expect(Object.hasOwn(ar, `${base}_${suffix}`), base).toBe(true);
    }
  }
});

it.each([0, 1, 2, 3, 11, 100])('formats Arabic count %i and keeps Western digits', (count) => {
  selectLanguage('ar', false);
  const label = t('{{count}} hymns', { count });
  expect(label).toContain(String(count));
  expect(label).not.toContain('hymn');
  expect(label).not.toMatch(/[٠-٩]/);
});

it('never displays a plural key suffix in English and preserves whole-message grammar', () => {
  selectLanguage('en', false);
  for (const key of Object.keys(ar).filter((key) => key.endsWith('_other'))) {
    expect(translator.t(key.slice(0, -6), { count: 3 })).not.toMatch(
      /_(zero|one|two|few|many|other)$/,
    );
  }
  expect(
    t('Existing Mass plans for {{date}}: {{count}}. Create another Mass for this date?', {
      count: 1,
      date: '2026-12-25',
    }),
  ).toBe('1 Mass plan already exists for 2026-12-25. Create another Mass for this date?');
});

it('uses English fallbacks, Gregorian dates, canonical category fallbacks and mirrored directions', () => {
  expect(message('Unrecognized diagnostic')).toBe('Unrecognized diagnostic');
  expect(translator.t('Not in the catalogue', { defaultValue: 'Safe fallback' })).toBe(
    'Safe fallback',
  );
  expect(horizontalDirection(1)).toBe(1);
  selectLanguage('ar', false);
  expect(horizontalDirection(1)).toBe(-1);
  expect(horizontalDirection(-1)).toBe(1);
  expect(formatDate(new Date('2026-12-25T12:00:00Z'), { year: 'numeric', timeZone: 'UTC' })).toBe(
    '٢٠٢٦',
  );
  const builtin = { ...category, name: 'English', slug: 'english' };
  expect(categoryName(builtin)).toBe(ar.English);
  expect(categoryName({ ...builtin, name: 'Custom English' })).toBe('Custom English');
  expect(categoryName({ ...builtin, name_ar: 'اختياري' })).toBe('اختياري');
  expect(categoryMatches({ ...builtin, name_ar: 'اختياري' }, 'اخت')).toBe(true);
  expect(categoryName({ ...builtin, name_en: 'English custom', name_ar: null })).toBe(ar.English);
});
