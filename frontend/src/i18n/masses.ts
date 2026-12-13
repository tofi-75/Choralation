import { getLocale } from './core';

export type MassTitle = { title: string; title_mode?: 'auto' | 'custom'; title_ar?: string };

/** Only explicitly automatic titles switch language; custom text is authored. */
export function massTitle(mass: MassTitle) {
  return mass.title_mode === 'auto' && getLocale() === 'ar'
    ? mass.title_ar?.trim() || mass.title
    : mass.title;
}
