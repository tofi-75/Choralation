import { useLocale } from '../../i18n/useLocale';
import { t } from '../../i18n/core';
import { categoryName } from '../../i18n/categories';
import { useChoirQuery } from '../choirs/useChoirQuery';
/** Expand one archived program on demand instead of loading every full program at once. */

import { useState } from 'react';
import { Link } from 'react-router';
import { fetchMass } from '../../api/masses';
export function ArchivedHymns({ id, count }: { id: number; count: number }) {
  useLocale();
  const [open, setOpen] = useState(false);
  const program = useChoirQuery({
    queryKey: ['mass', String(id)],
    queryFn: (choirId) => fetchMass(String(id), choirId),
    enabled: open,
  });
  return (
    <details className="archived-program" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>
        {t('Hymns (')}
        {count})
      </summary>
      {open && (
        <>
          {program.isPending && <p role="status">{t('Loading hymns…')}</p>}
          {program.error && (
            <p role="alert">
              {t('Unable to load hymns.')}{' '}
              <button className="text-button" onClick={() => void program.refetch()}>
                {t('Try again')}
              </button>
            </p>
          )}
          {program.data && (
            <ul className="archive-hymns">
              {program.data.program.map((row) => (
                <li key={row.id}>
                  <span className="muted">{categoryName(row.placement)}: </span>
                  <Link to={`/hymns/${row.hymn.id}`} dir="auto">
                    {row.hymn.title}
                  </Link>
                </li>
              ))}
              {program.data.program.length === 0 && <li>{t('Hymn not selected')}</li>}
            </ul>
          )}
        </>
      )}
    </details>
  );
}
