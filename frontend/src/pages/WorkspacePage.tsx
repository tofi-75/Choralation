import { massTitle } from '../i18n/masses';
import { formatDay } from '../i18n/dates';
import { useLocale } from '../i18n/useLocale';
import { t } from '../i18n/core';
import { categoryName } from '../i18n/categories';
import { useChoirQuery } from '../features/choirs/useChoirQuery';
/** The first screen puts the next saved program and recent repertoire within reach. */

import { Link } from 'react-router';
import { fetchHymns } from '../api/library';
import { fetchMasses } from '../api/masses';
import { useChoir } from '../features/choirs/ChoirProvider';
import { ChoirRequired } from '../features/choirs/ChoirRequired';

export function WorkspacePage() {
  useLocale();
  const { active } = useChoir();
  const masses = useChoirQuery({
    queryKey: ['masses', 'home'],
    queryFn: (choirId) => fetchMasses('status=finalized&archived=false', choirId),
    enabled: Boolean(active),
  });
  const hymns = useChoirQuery({
    queryKey: ['hymns', 'home'],
    queryFn: (choirId) => fetchHymns('ordering=newest_added', choirId),
  });
  return (
    <>
      <div className="page-heading home-heading">
        <div>
          <p className="eyebrow">{t('Your team, in harmony')}</p>
          <h1 className="page-title">{t('Masses')}</h1>
        </div>
        <div className="form-actions">
          <Link className="button secondary" to="/masses?status=draft">
            {t('Drafts')}
          </Link>
          <Link className="button secondary" to="/masses">
            {t('All Masses')}
          </Link>
        </div>
      </div>
      <section aria-label={t('Upcoming Masses')} className="home-section">
        {!active ? (
          <ChoirRequired />
        ) : (
          <>
            <h2>{t('Next Mass')}</h2>
            {masses.isPending && <p role="status">{t('Loading upcoming Masses…')}</p>}
            {masses.error && (
              <p role="alert">
                {t('Unable to load upcoming Masses.')}{' '}
                <button className="text-button" onClick={() => void masses.refetch()}>
                  {t('Try again')}
                </button>
              </p>
            )}
            {masses.data && !masses.data.count && (
              <p className="notice">
                {t('No upcoming saved Masses. Prepare a draft to get started.')}
              </p>
            )}
            <div className="mass-list upcoming-masses">
              {masses.data?.results.slice(0, 4).map((mass, index) => (
                <Link
                  key={mass.id}
                  className={`mass-card ${index === 0 ? 'next-mass' : ''}`}
                  to={`/masses/${mass.id}`}
                >
                  {index === 1 && <span className="eyebrow">{t('Coming up')}</span>}
                  <time dateTime={mass.date}>{formatDay(mass.date)}</time>
                  <h3 dir="auto">{massTitle(mass)}</h3>
                  <p className="tiny">
                    {categoryName(mass.liturgical_season) || t('No season selected')} ·{' '}
                    {t('{{count}} hymns', { count: mass.selection_count })}
                  </p>
                </Link>
              ))}
            </div>
          </>
        )}
      </section>
      <section className="home-section" aria-labelledby="new-hymns-heading">
        <div className="section-heading">
          <h2 id="new-hymns-heading">{t('New hymns')}</h2>
          <div className="form-actions">
            <Link className="button secondary" to="/hymns">
              {t('All hymns')}
            </Link>
            <Link className="button primary" to="/hymns/new">
              {t('Add hymn')}
            </Link>
          </div>
        </div>
        {hymns.isPending && <p role="status">{t('Loading new hymns…')}</p>}
        {hymns.error && (
          <p role="alert">
            {t('Unable to load new hymns.')}{' '}
            <button className="text-button" onClick={() => void hymns.refetch()}>
              {t('Try again')}
            </button>
          </p>
        )}
        {hymns.data?.count === 0 && (
          <p className="muted">{t('Newly added hymns will appear here.')}</p>
        )}
        <ul className="recent-hymns">
          {hymns.data?.results.slice(0, 4).map((hymn) => (
            <li key={hymn.id}>
              <Link to={`/hymns/${hymn.id}`} dir="auto">
                {hymn.title}
              </Link>
              <span className="tiny muted">{categoryName(hymn.language)}</span>
            </li>
          ))}
        </ul>
      </section>
      <section className="home-section practice-placeholder" aria-labelledby="practice-heading">
        <h2 id="practice-heading">{t('Practice')}</h2>
        <span className="coming-soon">{t('Coming soon')}</span>
      </section>
    </>
  );
}
