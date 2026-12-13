import { useQueryClient } from '@tanstack/react-query';
import { formatDay } from '../../i18n/dates';
import { useLocale } from '../../i18n/useLocale';
import { t } from '../../i18n/core';
import { categoryName } from '../../i18n/categories';
/** Apply date and suggested season together; stale requests cannot replace a newer choice.
 * Existing plans are untouched on mount. New drafts request their initial Sunday.
 */
import { useCallback, useEffect, useId, useRef, useState } from 'react';

import type { Category } from '../../api/library';
import { fetchCalendar } from './calendar';
import { useChoir } from '../choirs/ChoirProvider';
import { PlannerIcon } from './PlannerIcon';

export function MassDateFields({
  date,
  season,
  seasons,
  initialSuggestion = false,
  onChange,
  onPending,
}: {
  date: string;
  season: number | null;
  seasons: Category[];
  initialSuggestion?: boolean;
  onChange: (date: string, season: number | null) => void;
  onPending: (pending: boolean) => void;
}) {
  const locale = useLocale();
  const { active } = useChoir();
  const client = useQueryClient();
  const dateDescription = useId();
  const [pendingDate, setPendingDate] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const sequence = useRef(0);
  const initialRequested = useRef(false);
  const suggest = useCallback(
    async (day: string) => {
      const token = ++sequence.current;
      setPendingDate(day);
      onPending(true);
      setNotice('');
      try {
        const result = await client.fetchQuery({
          queryKey: ['calendar-suggestion', active?.id, day, locale],
          queryFn: ({ signal }) => fetchCalendar(day, active?.id, signal),
          staleTime: 60_000,
        });
        if (token !== sequence.current) return;
        onChange(day, result.season_id);
        setNotice(
          result.source === 'manual'
            ? t('Manual calendar. Choose a season.')
            : result.season_id
              ? `${result.source === 'override' ? t('Choir override') : 'Maronite'} · ${result.season_name}${result.day_title ? ` · ${result.day_title}` : ''}`
              : t('{{value0}} · {{value1}} is unavailable. Choose a season manually.', {
                  value0: t(result.source === 'override' ? 'Choir override' : 'Maronite'),
                  value1: result.season_name,
                }),
        );
      } catch {
        if (token !== sequence.current) return;
        // The chosen date is still usable when our own calendar endpoint is unavailable.
        onChange(day, null);
        setNotice(t('Calendar unavailable. Choose a season manually.'));
      } finally {
        if (token === sequence.current) {
          setPendingDate(null);
          onPending(false);
        }
      }
    },
    [onChange, onPending, active?.id, client, locale],
  );
  useEffect(() => {
    if (initialSuggestion && !initialRequested.current) {
      initialRequested.current = true;
      void suggest(date);
    }
  }, [date, initialSuggestion, suggest]);
  useEffect(
    () => () => {
      sequence.current += 1;
      initialRequested.current = false;
    },
    [],
  );
  return (
    <>
      <label className="field mass-date-field">
        {t('Date')}
        <span className="date-input-wrap">
          <input
            type="date"
            className="mass-date-control"
            name="date"
            aria-label={t('Date')}
            aria-describedby={dateDescription}
            required
            value={pendingDate ?? date}
            onChange={(event) => {
              if (event.target.value) void suggest(event.target.value);
              else {
                sequence.current += 1;
                setPendingDate(null);
                onPending(false);
                onChange('', null);
                setNotice('');
              }
            }}
          />
          <span className="date-calendar-icon">
            <PlannerIcon name="calendar" />
          </span>
        </span>
        {(pendingDate ?? date) && (
          <span className="tiny" id={dateDescription}>
            {formatDay(pendingDate ?? date)}
          </span>
        )}
      </label>
      <label className="field">
        {t('Liturgical season')}
        <select
          className="mass-date-control"
          name="season"
          value={season ?? ''}
          onChange={(event) => {
            sequence.current += 1;
            onChange(pendingDate ?? date, event.target.value ? Number(event.target.value) : null);
            setPendingDate(null);
            onPending(false);
            setNotice(t('Season selected manually.'));
          }}
        >
          <option value="">{t('No season selected')}</option>
          {seasons
            .filter((row) => row.is_active || row.id === season)
            .map((row) => (
              <option key={row.id} value={row.id}>
                {categoryName(row)}
                {!row.is_active && t(' (inactive)')}
              </option>
            ))}
        </select>
      </label>
      {(pendingDate || notice) && (
        <p className="tiny calendar-notice full-width" role="status" dir="auto">
          {pendingDate ? t('Selecting the season…') : notice}
        </p>
      )}
    </>
  );
}
