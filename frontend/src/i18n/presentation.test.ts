import { afterEach, expect, it } from 'vitest';
import { selectLanguage } from './core';
import { choirName, choirReferenceName } from './choirs';
import { formatDay } from './dates';
import { massTitle } from './masses';

afterEach(() => selectLanguage('en', false));

it('uses the saved Arabic choir name and falls back for missing or cleared labels', () => {
  selectLanguage('ar', false);
  expect(choirName({ name: 'Hope choir', name_ar: 'جوقة الرجاء' })).toBe('جوقة الرجاء');
  expect(choirName({ name: 'Hope choir', name_ar: '  ' })).toBe('Hope choir');
  expect(choirReferenceName({ choir_name: 'Hope choir' })).toBe('Hope choir');
  selectLanguage('en', false);
  expect(choirName({ name: 'Hope choir', name_ar: 'جوقة الرجاء' })).toBe('Hope choir');
});

it('formats Lebanese Gregorian dates with Arabic-Indic digits without shifting the day', () => {
  selectLanguage('ar', false);
  expect(formatDay('2026-12-13')).toContain('١٣ كانون الأول ٢٠٢٦');
  expect(formatDay('2027-03-28', { timeZone: 'America/Los_Angeles' })).toContain('٢٨ آذار ٢٠٢٧');
  selectLanguage('en', false);
  expect(formatDay('2026-12-13')).toBe('December 13, 2026');
});

it('switches only explicitly automatic Mass titles and preserves custom names', () => {
  selectLanguage('ar', false);
  expect(
    massTitle({
      title: 'Healing of the Paralytic',
      title_ar: 'أحد شفاء المخلّع',
      title_mode: 'auto',
    }),
  ).toBe('أحد شفاء المخلّع');
  expect(massTitle({ title: 'Sunday Mass', title_ar: 'قدّاس الأحد', title_mode: 'custom' })).toBe(
    'Sunday Mass',
  );
  expect(massTitle({ title: 'Legacy title' })).toBe('Legacy title');
  expect(massTitle({ title: 'Fallback', title_mode: 'auto' })).toBe('Fallback');
});
