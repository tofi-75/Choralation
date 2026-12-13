import { choirName } from '../../i18n/choirs';
import { formatDay } from '../../i18n/dates';
import { useLocale } from '../../i18n/useLocale';
import { t, formatDate } from '../../i18n/core';
/** Global finalized selections include scheduled plans; dates use the team day. */
import type { Hymn } from '../../api/library';
import { useChoir } from '../choirs/ChoirProvider';

export function usageDateLabel(day: string, today?: string) {
  const current =
    today ??
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Beirut',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  const difference = Math.round(
    (Date.parse(`${current}T12:00:00Z`) - Date.parse(`${day}T12:00:00Z`)) / 86400000,
  );
  const exact = formatDate(new Date(`${day}T12:00:00Z`), { dateStyle: 'medium', timeZone: 'UTC' });
  if (difference < 0) return t('Scheduled for {{value0}}', { value0: exact });
  if (difference === 0) return t('Last selected today');
  return t('Last selected {{count}} days ago', { count: difference });
}

export function UsageSummary({
  hymn,
  dateFirst = false,
  compact = false,
}: {
  hymn: Pick<Hymn, 'usage_count' | 'last_used_date'>;
  dateFirst?: boolean;
  compact?: boolean;
}) {
  useLocale();
  const { active } = useChoir();
  if (!active) return null;
  if (compact)
    return (
      <small
        className="usage-summary"
        title={t('Usage in {{value0}}', { value0: choirName(active) })}
        aria-label={`${t('{{count}} finalized selections', { count: hymn.usage_count })}. ${hymn.last_used_date ? usageDateLabel(hymn.last_used_date, active.today) : t('Never used')}`}
      >
        {hymn.last_used_date
          ? usageDateLabel(hymn.last_used_date, active.today)
          : hymn.usage_count === 0
            ? t('Never used')
            : t('{{count}} selections', { count: hymn.usage_count })}
      </small>
    );
  const count = (
    <span>
      {hymn.usage_count === 0
        ? t('Never used')
        : t('{{count}} finalized selections', { count: hymn.usage_count })}
    </span>
  );
  const date = hymn.last_used_date && (
    <small className="muted" title={formatDay(hymn.last_used_date)}>
      <time dateTime={hymn.last_used_date}>
        {usageDateLabel(hymn.last_used_date, active.today)}
      </time>{' '}
      · {formatDay(hymn.last_used_date)}
    </small>
  );
  return (
    <span className="usage-summary" title={t('Usage in {{value0}}', { value0: choirName(active) })}>
      {dateFirst ? (
        <>
          {date}
          {count}
        </>
      ) : (
        <>
          {count}
          {date}
        </>
      )}
    </span>
  );
}
