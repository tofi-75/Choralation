import { choirReferenceName } from '../i18n/choirs';
import { useLocale } from '../i18n/useLocale';
import { t } from '../i18n/core';
import { categoryName } from '../i18n/categories';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { fetchMyHymns } from '../api/library';

export function MyHymnsPage() {
  useLocale();
  const [page, setPage] = useState(1);
  const hymns = useQuery({
    queryKey: ['hymn-submissions', 'mine', page],
    queryFn: () => fetchMyHymns(page),
  });
  return (
    <>
      <Link className="text-button" to="/hymns">
        {t('← Shared hymn library')}
      </Link>
      <div className="page-heading">
        <h1>{t('My hymns')}</h1>
        <Link className="button primary" to="/hymns/new">
          {t('Add hymn')}
        </Link>
      </div>
      <p className="muted">
        {t(
          'Private hymns stay in your account. Request a choir planner’s approval to share them with all signed-in users.',
        )}
      </p>
      {hymns.isPending && <p role="status">{t('Loading your hymns…')}</p>}
      {hymns.error && (
        <div role="alert">
          <p>{t('Unable to load your hymns.')}</p>
          <button className="button secondary" onClick={() => void hymns.refetch()}>
            {t('Retry')}
          </button>
        </div>
      )}
      {hymns.data?.count === 0 && <p>{t('No hymns added yet.')}</p>}
      <ul className="choir-list">
        {hymns.data?.results.map((hymn) => (
          <li className="member-row" key={hymn.id}>
            <span>
              <Link to={`/hymns/${hymn.id}`} dir="auto">
                <strong>{hymn.title}</strong>
              </Link>
              <br />
              <small className="muted">
                {categoryName(hymn.language)} ·{' '}
                {hymn.publication_status === 'pending'
                  ? t('Awaiting planner approval')
                  : hymn.publication_status === 'declined'
                    ? t('Changes requested')
                    : hymn.publication_status === 'private'
                      ? t('Private')
                      : t('Published')}
                {hymn.submission?.choir_name
                  ? t(' · {{value0}}', { value0: choirReferenceName(hymn.submission) })
                  : ''}
              </small>
            </span>
            <Link className="button secondary" to={`/hymns/${hymn.id}`}>
              {t('View hymn')}
            </Link>
          </li>
        ))}
      </ul>
      {(page > 1 || hymns.data?.next) && (
        <nav className="form-actions" aria-label={t('My hymn pages')}>
          <button
            className="button secondary"
            disabled={page === 1}
            onClick={() => setPage((value) => value - 1)}
          >
            {t('Previous')}
          </button>
          <span>
            {t('Page')} {page}
          </span>
          <button
            className="button secondary"
            disabled={!hymns.data?.next}
            onClick={() => setPage((value) => value + 1)}
          >
            {t('Next')}
          </button>
        </nav>
      )}
    </>
  );
}
