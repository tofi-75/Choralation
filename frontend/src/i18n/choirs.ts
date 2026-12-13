import { getLocale } from './core';

/** Names are authored content; never translate them through the UI catalogue. */
export function choirName(choir: { name: string; name_ar?: string } | null | undefined) {
  if (!choir) return '';
  return getLocale() === 'ar' ? choir.name_ar?.trim() || choir.name : choir.name;
}

export function choirReferenceName(reference: {
  choir_name?: string | null;
  choir_name_ar?: string | null;
}) {
  return choirName({ name: reference.choir_name ?? '', name_ar: reference.choir_name_ar ?? '' });
}
