import { massTitle } from '../i18n/masses';
import { formatDay } from '../i18n/dates';
import { useLocale } from '../i18n/useLocale';
import { t, message } from '../i18n/core';
import { categoryName } from '../i18n/categories';
import { useChoirQuery } from '../features/choirs/useChoirQuery';
/** Ready programs by default; URL-backed draft/search filters apply before pagination. */

import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { fetchMasses } from '../api/masses';
import { ArchivedHymns } from '../features/masses/ArchivedHymns';
import { useSession } from '../features/auth/SessionProvider';
import { useCategories } from '../features/hymns/queries';
import { useChoir } from '../features/choirs/ChoirProvider';
import { ChoirRequired } from '../features/choirs/ChoirRequired';

export function MassesPage() {
  useLocale();
  const { active } = useChoir();
  const [params, setParams] = useSearchParams();
  // Drafts autosave while editing. An explicit Save Mass makes
  // a program ready; never infer readiness from hymn count or archive date.
  const status = params.get('status') === 'draft' ? 'draft' : 'finalized';
  const archived = status !== 'draft' && params.get('archived') === 'true';
  const requestParams = new URLSearchParams(params);
  requestParams.set('status', status);
  if (status === 'finalized') requestParams.set('archived', String(archived));
  else requestParams.delete('archived');
  const queryString = requestParams.toString();
  const query = useChoirQuery({
    queryKey: ['masses', queryString],
    queryFn: (choirId) => fetchMasses(queryString, choirId),
    enabled: Boolean(active),
  });
  const [filtersOpen, setFiltersOpen] = useState(() =>
    ['from', 'to', 'season'].some((key) => params.has(key)),
  );
  const categories = useCategories();
  const { user } = useSession();
  const createButton = useRef<HTMLAnchorElement>(null);
  const [showTop, setShowTop] = useState(false);
  useEffect(() => {
    const button = createButton.current;
    if (!button) return;
    // Show as soon as any part of the action scrolls above the viewport.
    const observer = new IntersectionObserver(
      ([entry]) => {
        setShowTop(entry.boundingClientRect.top < 0);
      },
      { threshold: [0, 1] },
    );
    observer.observe(button);
    return () => observer.disconnect();
  }, [user?.role]);
  const filtered = ['q', 'from', 'to', 'season'].some((key) => params.has(key));
  const results = query.data?.results ?? [];
  function filter(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next, { replace: true });
  }
  if (!active) return <ChoirRequired />;
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">{t('Weekly planning')}</p>
          <h1 className="page-title">
            {status === 'draft'
              ? t('Draft Masses')
              : archived
                ? t('Archived Masses')
                : t('Saved Masses')}
          </h1>
          <p className="muted">
            {status === 'draft'
              ? t('Continue preparing your saved drafts.')
              : archived
                ? t('Past Masses and the hymns prepared for them.')
                : t('Today and upcoming Masses, in date order.')}
          </p>
        </div>
        <div className="form-actions mass-page-actions">
          <Link
            className="button secondary"
            to={status === 'draft' || archived ? '/masses' : '/masses?status=draft'}
          >
            {status === 'draft' || archived ? t('Saved Masses') : t('Drafts')}
          </Link>
          {status !== 'draft' && (
            <Link
              className="button secondary"
              to={archived ? '/masses?status=draft' : '/masses?archived=true'}
            >
              {archived ? t('Drafts') : t('Archived Masses')}
            </Link>
          )}
          {['Leader', 'Planner'].includes(active.role ?? '') && (
            <Link ref={createButton} className="button primary new-mass-action" to="/masses/new">
              {t('New Mass')}
            </Link>
          )}
        </div>
      </div>
      <section className="mass-list-controls" aria-label={t('Mass filters')}>
        <div className="mass-search-toolbar">
          <label className="field">
            <span className="sr-only">{t('Search Mass plans')}</span>
            <input
              type="search"
              placeholder={t('Search titles or notes')}
              aria-describedby="mass-search-help"
              value={params.get('q') ?? ''}
              onChange={(event) => filter('q', event.target.value)}
            />
          </label>
          <button
            className="button secondary mass-filter-toggle"
            aria-label={t('Filters')}
            aria-expanded={filtersOpen}
            aria-controls="mass-list-filters"
            onClick={() => setFiltersOpen((open) => !open)}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              width="20"
              height="20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
            >
              <path d="M4 7h16M4 17h16M8 4v6M16 14v6" />
            </svg>
          </button>
        </div>
        <p id="mass-search-help" className="sr-only">
          {t('Search titles or notes in the selected list. Open Filters for dates or season.')}
        </p>
        <div id="mass-list-filters" className="mass-list-filter-panel" hidden={!filtersOpen}>
          <div className="form-grid">
            <label className="field">
              {t('From date')}
              <input
                className="mass-date-control"
                type="date"
                value={params.get('from') ?? ''}
                onChange={(event) => filter('from', event.target.value)}
              />
            </label>
            <label className="field">
              {t('To date')}
              <input
                className="mass-date-control"
                type="date"
                value={params.get('to') ?? ''}
                onChange={(event) => filter('to', event.target.value)}
              />
            </label>
            <label className="field">
              {t('Season filter')}
              <select
                value={params.get('season') ?? ''}
                onChange={(event) => filter('season', event.target.value)}
              >
                <option value="">{t('All seasons')}</option>
                {categories.data?.['liturgical-seasons']
                  .filter((row) => row.is_active || String(row.id) === params.get('season'))
                  .map((row) => (
                    <option key={row.id} value={row.id}>
                      {categoryName(row)}
                      {!row.is_active && t(' (inactive)')}
                    </option>
                  ))}
              </select>
            </label>
          </div>
        </div>
        {filtered && (
          <button
            className="text-button"
            onClick={() =>
              setParams(
                status === 'draft' ? { status: 'draft' } : archived ? { archived: 'true' } : {},
                { replace: true },
              )
            }
          >
            {t('Clear filters')}
          </button>
        )}
      </section>
      {query.isPending && <p role="status">{t('Loading Mass plans…')}</p>}
      {query.error && (
        <p role="alert">
          {message(query.error.message)}{' '}
          <button className="button secondary" onClick={() => void query.refetch()}>
            {t('Try again')}
          </button>
        </p>
      )}
      {query.data && (
        <>
          <p className="muted">
            {query.data.count}{' '}
            {status === 'draft'
              ? t('pending drafts')
              : archived
                ? t('archived Masses')
                : t('saved Masses')}
          </p>
          {[
            { label: t('Today and upcoming'), archived: false },
            { label: 'Archived', archived: true },
          ].map((group) => {
            // Keep the server's global ordering/pagination and date grouping;
            // a phone's timezone must not disagree with the team's local day.
            const masses = results.filter((mass) => mass.is_archived === group.archived);
            if (!masses.length) return null;
            return (
              <section className="mass-group" aria-label={group.label} key={group.label}>
                <h2 className="mass-group-heading">{message(group.label)}</h2>
                <div className="mass-list">
                  {masses.map((mass) => (
                    <article className="mass-card" key={mass.id}>
                      <span className="eyebrow">
                        <time dateTime={mass.date}>{formatDay(mass.date)}</time> ·{' '}
                        {message(mass.status)}
                      </span>
                      <h3>
                        <Link to={`/masses/${mass.id}`} dir="auto">
                          {massTitle(mass)}
                        </Link>
                      </h3>
                      <p>
                        {categoryName(mass.liturgical_season) || t('No season selected')} ·{' '}
                        {t('{{count}} hymns', { count: mass.selection_count })}
                      </p>
                      {archived && <ArchivedHymns id={mass.id} count={mass.selection_count} />}
                    </article>
                  ))}
                </div>
              </section>
            );
          })}
          {!query.data.count && (
            <p className="notice">
              {filtered
                ? t('No Mass plans match these filters. Try another search or clear the filters.')
                : status === 'draft'
                  ? t('No pending drafts. New drafts appear here while you prepare them.')
                  : archived
                    ? t('No archived Masses yet.')
                    : t('No upcoming saved Masses. Save a draft Mass to make it ready.')}
            </p>
          )}
          {!query.data.next && query.data.count > 0 && (
            <p className="list-end" role="status">
              {filtered ? t('End of matching Mass plans') : t('End of Mass plans')}
            </p>
          )}
          {(query.data.previous || query.data.next) && (
            <div className="form-actions">
              <button
                className="button secondary"
                disabled={!query.data.previous}
                onClick={() => filter('page', String(Number(params.get('page') ?? 1) - 1))}
              >
                {t('Previous')}
              </button>
              <span>
                {t('Page')} {params.get('page') ?? 1}
              </span>
              <button
                className="button secondary"
                disabled={!query.data.next}
                onClick={() => filter('page', String(Number(params.get('page') ?? 1) + 1))}
              >
                {t('Next')}
              </button>
            </div>
          )}
        </>
      )}
      {showTop && (
        <button
          className="button primary scroll-to-top"
          aria-label={t('Scroll to top')}
          onClick={() => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
            createButton.current?.focus({ preventScroll: true });
          }}
        >
          <span aria-hidden="true">↑</span>
        </button>
      )}
    </>
  );
}
