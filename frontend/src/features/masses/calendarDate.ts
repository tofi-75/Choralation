/** Pure date-only default shared by the app and browser test expectations. */
export function nearestSunday(now = new Date(), timeZone = 'Asia/Beirut'): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const part = (name: string) => Number(parts.find((item) => item.type === name)!.value);
  const day = new Date(Date.UTC(part('year'), part('month') - 1, part('day')));
  const weekday = day.getUTCDay();
  day.setUTCDate(day.getUTCDate() + (weekday <= 3 ? -weekday : 7 - weekday));
  return day.toISOString().slice(0, 10);
}
