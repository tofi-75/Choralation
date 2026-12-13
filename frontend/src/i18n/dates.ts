import { formatDate } from './core';

/** Calendar dates are not instants: pin noon/UTC to prevent a device-day shift. */
export function formatDay(day: string, options: Intl.DateTimeFormatOptions = {}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return day;
  return formatDate(new Date(`${day}T12:00:00Z`), {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    ...options,
    timeZone: 'UTC',
  });
}
