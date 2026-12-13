import { useQuery } from '@tanstack/react-query';
import { useLocale } from '../../i18n/useLocale';
import { t } from '../../i18n/core';
import { massTitle } from '../../i18n/masses';
import type { MassTitle } from '../../i18n/masses';
import { useChoir } from '../choirs/ChoirProvider';
import { fetchCalendar } from './calendar';

export function MassTitleField({
  date,
  title,
  mode,
  onChange,
  savedTitle,
}: {
  date: string;
  title: string | null;
  mode: 'auto' | 'custom';
  onChange: (title: string | null, mode: 'auto' | 'custom') => void;
  savedTitle?: MassTitle & { date: string };
}) {
  const locale = useLocale();
  const { active } = useChoir();
  const retained = savedTitle?.title_mode === 'auto' && savedTitle.date === date;
  const query = useQuery({
    queryKey: ['calendar-suggestion', active?.id, date, locale],
    queryFn: ({ signal }) => fetchCalendar(date, active?.id, signal),
    enabled: Boolean(date && active?.id && mode === 'auto' && !retained),
    staleTime: 60_000,
    retry: false,
  });
  const preview = retained
    ? massTitle(savedTitle)
    : locale === 'ar'
      ? query.data?.title_ar
      : query.data?.title_en;
  return (
    <div className="mass-title-field full-width">
      <label className="field">
        {t('Title mode')}
        <select
          value={mode}
          onChange={(event) => {
            const next = event.target.value as 'auto' | 'custom';
            onChange(next === 'auto' ? null : preview || title || t('Mass'), next);
          }}
        >
          <option value="auto">{t('Automatic liturgical title')}</option>
          <option value="custom">{t('Custom title')}</option>
        </select>
      </label>
      {mode === 'auto' && (
        <p className="liturgical-title-preview" role="status">
          <span className="tiny">{t('Liturgical title preview')}</span>
          <strong dir="auto">
            {!retained && query.isPending ? t('Loading preview…') : preview || t('Mass')}
          </strong>
          {query.error && (
            <small>{t('Preview unavailable. The title will be assigned when you save.')}</small>
          )}
        </p>
      )}
      <label className="field">
        {t('Title')}
        <input
          name="title"
          maxLength={255}
          dir="auto"
          value={mode === 'auto' ? '' : (title ?? '')}
          placeholder={t('Automatic liturgical title')}
          onChange={(event) =>
            onChange(event.target.value || null, event.target.value.trim() ? 'custom' : 'auto')
          }
        />
      </label>
    </div>
  );
}
