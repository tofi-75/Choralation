import { getLocale, message } from './core';
import type { Category } from '../api/library';

const defaults = new Set([
  'Traditional',
  'Contemporary',
  'Chant',
  'Worship',
  'Marian',
  'Praise',
  'Meditative',
  'Advent & Christmas',
  'Epiphany',
  'Lent',
  'Passion',
  'Resurrection',
  'Pentecost',
  'Holy Cross',
  'Ordinary Time',
  'Opening',
  'Responsorial',
  'Glory',
  'Offertory',
  'Incense',
  'Pax',
  'Sanctus',
  'Agnus Dei',
  'Communion',
  'Thanksgiving',
  'Closing',
  'Arabic',
  'English',
  'French',
  'Syriac',
  'Mary',
  'Eucharist',
  'Peace',
  'Youth',
  'Procession',
  'Prayer',
  'Joy',
  'Repentance',
]);
export function categoryName(row: Category | null | undefined): string {
  if (!row) return '';
  const locale = getLocale();
  const explicit = locale === 'ar' ? row.name_ar : row.name_en;
  if (explicit) return explicit;
  const slug = row.name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/[-\s]+/g, '-');
  if (defaults.has(row.name) && row.slug === slug) return message(row.name);
  return row.name;
}
export function categoryMatches(row: Category, query: string) {
  return [row.name, row.name_en, row.name_ar, categoryName(row)].some((value) =>
    value?.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  );
}
