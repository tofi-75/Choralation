import { choirName } from '../../i18n/choirs';
import { massTitle } from '../../i18n/masses';
import { formatDay } from '../../i18n/dates';
import { useLocale } from '../../i18n/useLocale';
import { t, message } from '../../i18n/core';
import { categoryName } from '../../i18n/categories';
import { useChoirQuery } from '../choirs/useChoirQuery';
/** Every finalized occurrence remains visible, including repeats and inactive sections. */

import { useState } from 'react';
import { Link } from 'react-router';
import { fetchHymnUsage } from '../../api/masses';
import { HistoryControls, HistoryPages } from '../masses/HistoryControls';
import { useChoir } from '../choirs/ChoirProvider';

export function HymnUsage({ id }: { id: number }) {
  useLocale();
  const { active } = useChoir();
  const [params, setParams] = useState(new URLSearchParams());
  const encoded = params.toString();
  const history = useChoirQuery({
    queryKey: ['hymn-usage', id, encoded],
    queryFn: (choirId) => fetchHymnUsage(id, encoded, choirId),
    enabled: Boolean(active),
  });
  const change = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next);
  };
  if (!active) return null;
  return (
    <section className="detail-section" aria-label={t('Hymn usage history')}>
      <h2>
        {t('Usage in')} <bdi>{choirName(active)}</bdi>
      </h2>
      <p className="tiny muted">
        {t(
          'Finalized selections only, including scheduled programs. Repeated selections appear separately.',
        )}
      </p>
      <HistoryControls params={params} change={change} />
      {params.size > 0 && (
        <button className="text-button" onClick={() => setParams(new URLSearchParams())}>
          {t('Reset usage filters')}
        </button>
      )}
      {history.isPending && <p role="status">{t('Loading usage…')}</p>}
      {history.error && (
        <p role="alert">
          {message(history.error.message)}{' '}
          <button className="button secondary" onClick={() => void history.refetch()}>
            {t('Retry usage')}
          </button>
        </p>
      )}
      {history.data && (
        <>
          {history.data.count === 0 && <p>{t('No finalized selections match these filters.')}</p>}
          <ol className="usage-history">
            {history.data.results.map((row) => (
              <li key={row.selection_id}>
                <Link to={`/masses/${row.mass.id}`} dir="auto">
                  {massTitle(row.mass)}
                </Link>
                <p className="tiny muted">
                  {formatDay(row.mass.date)} · {categoryName(row.placement)}
                  {!row.placement.is_active && t(' (inactive)')} {t('· Hymn')} {row.position + 1}
                </p>
                {row.notes && (
                  <p className="tiny preserve-lines" dir="auto">
                    {row.notes}
                  </p>
                )}
              </li>
            ))}
          </ol>
          <HistoryPages {...history.data} page={params.get('page') ?? '1'} change={change} />
        </>
      )}
    </section>
  );
}
