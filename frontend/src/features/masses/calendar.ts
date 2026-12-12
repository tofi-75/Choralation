/** Date-only defaults use Beirut's calendar day, independent of the device timezone. */
import { z } from 'zod';

import { request, choirHeaders } from '../../api/client';

export { nearestSunday } from './calendarDate';

const calendarSchema = z.object({
  date: z.string(),
  calendar: z.enum(['maronite', 'manual']),
  season_slug: z.string(),
  season_name: z.string(),
  season_id: z.number().nullable(),
  day_title: z.string().nullable(),
  source: z.enum(['evangelizo', 'local', 'override', 'manual']),
  source_url: z.string(),
});
export function fetchCalendar(day: string, choirId?: number | null) {
  return request(
    `/calendar/suggestion/?date=${encodeURIComponent(day)}`,
    calendarSchema,
    choirHeaders(choirId),
  );
}
