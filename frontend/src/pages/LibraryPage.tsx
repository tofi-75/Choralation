import { useLocale } from '../i18n/useLocale';
import { t, message } from '../i18n/core';
import { categoryName } from '../i18n/categories';
import { useChoirQuery } from '../features/choirs/useChoirQuery';
/** URL owns every applied filter; search debounce is canceled on history/navigation changes. */
import * as Dialog from '@radix-ui/react-dialog';

import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { categoryKinds, fetchHymns } from '../api/library';
import { CategorySelect } from '../features/hymns/CategorySelect';
import { HymnPageActions } from '../features/hymns/HymnPageActions';
import { CategoryChips } from '../features/hymns/HymnSummary';
import { useCategories } from '../features/hymns/queries';
import { UsageSummary } from '../features/hymns/UsageSummary';
import { useChoir } from '../features/choirs/ChoirProvider';

const filterNames = {
  genres: 'genres',
  'liturgical-seasons': 'seasons',
  'mass-placements': 'placements',
  languages: 'languages',
  tags: 'tags',
} as const;
export function LibraryPage() {
  const locale = useLocale();
  const { active } = useChoir();
  const [params, setParams] = useSearchParams();
  const categories = useCategories();
  const query = params.toString();
  const rows = useChoirQuery({
    queryKey: ['hymns', query],
    queryFn: (choirId) => {
      const effective = new URLSearchParams(query);
      if (!effective.has('ordering')) effective.set('ordering', 'newest_added');
      return fetchHymns(effective.toString(), choirId);
    },
  });
  const [draftSearch, setDraftSearch] = useState<{ text: string; origin: string } | null>(null);
  const appliedSearch = params.get('q') ?? '';
  const search = draftSearch?.origin === query ? draftSearch.text : appliedSearch;
  const previousLocale = useRef(locale);
  useEffect(() => {
    if (previousLocale.current === locale) return;
    previousLocale.current = locale;
    if (
      !['language', 'genres', 'seasons', 'tags'].includes(
        (params.get('ordering') ?? '').replace(/^-/, ''),
      ) ||
      !params.has('page')
    )
      return;
    const next = new URLSearchParams(params);
    next.delete('page');
    setDraftSearch((previous) => (previous ? { ...previous, origin: next.toString() } : previous));
    setParams(next, { replace: true });
  }, [locale, params, setParams]);
  useEffect(() => {
    if (!draftSearch || draftSearch.origin !== query || draftSearch.text.trim() === appliedSearch)
      return;
    const timer = setTimeout(() => {
      const next = new URLSearchParams(query);
      if (draftSearch.text.trim()) next.set('q', draftSearch.text.trim());
      else next.delete('q');
      next.delete('page');
      setParams(next);
    }, 300);
    return () => clearTimeout(timer);
  }, [draftSearch, query, appliedSearch, setParams]);

  function change(name: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    if (name !== 'page') next.delete('page');
    setDraftSearch(null);
    setParams(next);
  }
  const filters = categories.data && (
    <div className="filter-grid">
      {categoryKinds.map(([kind, label]) => {
        const value = (params.get(filterNames[kind]) ?? '').split(',').filter(Boolean).map(Number);
        const choices = categories.data[kind];
        return (
          <CategorySelect
            key={kind}
            label={label}
            choices={
              kind === 'liturgical-seasons'
                ? choices.filter((row) => row.is_active || value.includes(row.id))
                : choices
            }
            includeInactive
            value={value}
            onChange={(ids) => change(filterNames[kind], ids.join(','))}
          />
        );
      })}
      <label className="field">
        {t('Active status')}
        <select
          value={params.get('is_active') ?? 'true'}
          onChange={(event) =>
            change('is_active', event.target.value === 'true' ? '' : event.target.value)
          }
        >
          <option value="true">{t('Active hymns')}</option>
          <option value="false">{t('Inactive hymns')}</option>
          <option value="all">{t('All hymns')}</option>
        </select>
      </label>
      {(['used_after', 'used_before', 'not_used_since'] as const).map((key) => (
        <label className="field" key={key}>
          {
            {
              used_after: t('Used on or after'),
              used_before: t('Used on or before'),
              not_used_since: t('Not used since'),
            }[key]
          }
          <input
            type="date"
            disabled={!active}
            value={params.get(key) ?? ''}
            onChange={(event) => change(key, event.target.value)}
          />
        </label>
      ))}
      <label className="field">
        {t('Usage')}
        <select
          value={params.get('never_used') ?? ''}
          disabled={!active}
          onChange={(event) => change('never_used', event.target.value)}
        >
          <option value="">{t('Any usage')}</option>
          <option value="true">{t('Never used')}</option>
          <option value="false">{t('Previously selected')}</option>
        </select>
      </label>
    </div>
  );
  return (
    <>
      <div className="page-heading hymn-page-heading">
        <div>
          <p className="eyebrow">{t('Your shared repertoire')}</p>
          <h1 className="page-title">{t('Hymn library')}</h1>
          <p className="muted library-intro">{t('Find hymns for your next gathering.')}</p>
        </div>
        <HymnPageActions />
      </div>
      <section className="library-controls" aria-label={t('Search and filters')}>
        <div className="search-row">
          <label className="field search-field">
            <span className="sr-only">{t('Search hymns')}</span>
            <input
              type="search"
              dir="auto"
              value={search}
              placeholder={t('Title, composer, source, or tag…')}
              onChange={(event) => setDraftSearch({ text: event.target.value, origin: query })}
            />
          </label>
          <label className="field sort-field">
            <span>{t('Sort by')}</span>
            <select
              value={params.get('ordering') ?? 'newest_added'}
              onChange={(event) =>
                change('ordering', event.target.value === 'newest_added' ? '' : event.target.value)
              }
            >
              <option value="title">{t('Title A–Z')}</option>
              <option value="newest_added">{t('Recently added')}</option>
              <option value="recently_used" disabled={!active}>
                {t('Recently used')}
              </option>
              <option value="least_recently_used" disabled={!active}>
                {t('Least recently used')}
              </option>
              <option value="most_used" disabled={!active}>
                {t('Most used')}
              </option>
              <option value="least_used" disabled={!active}>
                {t('Least used')}
              </option>
            </select>
          </label>
          <Dialog.Root>
            <Dialog.Trigger className="button secondary mobile-filter-trigger">
              {t('Filters')}
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="dialog-overlay" />
              <Dialog.Content className="dialog-content filter-dialog">
                <Dialog.Title>{t('Filter hymns')}</Dialog.Title>
                <Dialog.Description>
                  {t('Combine classifications across dimensions.')}
                </Dialog.Description>
                {filters}
                <Dialog.Close className="button primary">{t('Show results')}</Dialog.Close>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
        {categories.isPending && <p role="status">{t('Loading classifications…')}</p>}
        {categories.error && (
          <p role="alert">
            {message(categories.error.message)}{' '}
            <button className="button secondary" onClick={() => void categories.refetch()}>
              {t('Retry categories')}
            </button>
          </p>
        )}
        <details className="desktop-filters">
          <summary>{t('Classification filters')}</summary>
          {filters}
        </details>
        <div className="applied-filters">
          {Array.from(params.entries())
            .filter(([name]) => name !== 'page' && name !== 'page_size')
            .map(([name, value]) => {
              const kind = categoryKinds.find(([kind]) => filterNames[kind] === name);
              const label =
                kind && categories.data
                  ? value
                      .split(',')
                      .map(
                        (id) =>
                          categoryName(
                            categories.data[kind[0]].find((item) => item.id === Number(id)),
                          ) || id,
                      )
                      .join(', ')
                  : value;
              return (
                <button
                  className="chip removable"
                  key={name}
                  onClick={() => change(name, '')}
                  aria-label={t('Remove {{value0}} filter', { value0: message(kind?.[1] ?? name) })}
                  title={t('{{value0}}: {{value1}}', {
                    value0: message(kind?.[1] ?? name),
                    value1: label,
                  })}
                >
                  <span>
                    {message(kind?.[1] ?? name)}:{' '}
                    {name === 'tags' && value.split(',').length > 2
                      ? t('{{value0}} selected', { value0: value.split(',').length })
                      : label}
                  </span>{' '}
                  <span aria-hidden="true">×</span>
                </button>
              );
            })}
          {query && (
            <button
              className="text-button"
              onClick={() => {
                setDraftSearch(null);
                setParams({});
              }}
            >
              {t('Clear filters')}
            </button>
          )}
        </div>
      </section>
      {rows.isPending && <p role="status">{t('Loading hymns…')}</p>}
      {rows.error && (
        <section className="notice error" role="alert">
          <p>{message(rows.error.message)}</p>
          <button className="button secondary" onClick={() => void rows.refetch()}>
            {t('Try again')}
          </button>
        </section>
      )}
      {rows.data && !rows.error && (
        <>
          <p className="result-count" role="status">
            {t('{{count}} hymns', { count: rows.data.count })}
            {rows.isFetching && t(' · Updating…')}
          </p>
          {!rows.data.count && (
            <section className="empty-state">
              <h2>
                {query ? t('No hymns match these filters.') : t('Your hymn library starts here.')}
              </h2>
              <p>
                {query
                  ? t('Try fewer classifications or a different search.')
                  : t('Add the hymns your team sings and classify them for future planning.')}
              </p>
              {query && (
                <button
                  className="button secondary"
                  onClick={() => {
                    setDraftSearch(null);
                    setParams({});
                  }}
                >
                  {t('Clear filters')}
                </button>
              )}
            </section>
          )}
          {!!rows.data.count && (
            <>
              <div className="library-table">
                <table>
                  <caption className="sr-only">{t('Saved hymn library')}</caption>
                  <thead>
                    <tr>
                      <th>{t('Title')}</th>
                      <th>{t('Language')}</th>
                      <th>{t('Usage')}</th>
                      <th>{t('Genres')}</th>
                      <th>{t('Placements')}</th>
                      <th>{t('Seasons')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.data.results.map((hymn) => (
                      <tr key={hymn.id}>
                        <th scope="row">
                          <Link className="hymn-link" to={`/hymns/${hymn.id}`} dir="auto">
                            {hymn.title}
                          </Link>
                          {!hymn.is_active && (
                            <small className="inactive-label">{t('Inactive')}</small>
                          )}
                        </th>
                        <td dir="auto">{categoryName(hymn.language)}</td>
                        <td>
                          <UsageSummary hymn={hymn} />
                        </td>
                        <td>
                          <CategoryChips categories={hymn.genres} />
                        </td>
                        <td>
                          <CategoryChips categories={hymn.placements} />
                        </td>
                        <td>
                          {hymn.is_season_neutral && (
                            <span className="chip">{t('Season-neutral')}</span>
                          )}
                          <CategoryChips categories={hymn.seasons} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="library-cards">
                {rows.data.results.map((hymn) => (
                  <article key={hymn.id} className="hymn-card">
                    <Link
                      className="hymn-card-link"
                      to={`/hymns/${hymn.id}`}
                      aria-labelledby={`library-hymn-${hymn.id}`}
                    >
                      <h2 id={`library-hymn-${hymn.id}`} dir="auto">
                        {hymn.title}
                      </h2>
                      <div className="hymn-card-meta">
                        <span>
                          <bdi>{categoryName(hymn.language)}</bdi>
                          {hymn.sheet_music_pdf
                            ? t(' · PDF')
                            : hymn.lyrics
                              ? ` · ${t('Lyrics')}`
                              : ''}
                        </span>
                        {!hymn.is_active && <span className="inactive-label">{t('Inactive')}</span>}
                        <UsageSummary hymn={hymn} compact />
                      </div>
                      <div className="hymn-card-classification">
                        {[...hymn.placements, ...hymn.seasons, ...hymn.genres]
                          .slice(0, 2)
                          .map((c, i) => (
                            <span className="chip" key={i} dir="auto">
                              {categoryName(c)}
                            </span>
                          ))}
                        {hymn.is_season_neutral && <span className="chip">{t('Any season')}</span>}
                        {hymn.placements.length + hymn.seasons.length + hymn.genres.length > 2 && (
                          <span className="chip">
                            +{hymn.placements.length + hymn.seasons.length + hymn.genres.length - 2}
                          </span>
                        )}
                      </div>
                      <span className="hymn-card-chevron" aria-hidden="true">
                        ›
                      </span>
                    </Link>
                  </article>
                ))}
              </div>
              <nav className="pagination" aria-label={t('Library pages')}>
                <button
                  className="button secondary"
                  disabled={!rows.data.previous}
                  onClick={() => change('page', String(Number(params.get('page') ?? 1) - 1))}
                >
                  {t('Previous')}
                </button>
                <span>
                  {t('Page')} {params.get('page') ?? 1} {t('of')}{' '}
                  {Math.ceil(rows.data.count / Number(params.get('page_size') ?? 25))}
                </span>
                <button
                  className="button secondary"
                  disabled={!rows.data.next}
                  onClick={() => change('page', String(Number(params.get('page') ?? 1) + 1))}
                >
                  {t('Next')}
                </button>
                <label className="field">
                  {t('Per page')}
                  <select
                    value={params.get('page_size') ?? '25'}
                    onChange={(event) =>
                      change('page_size', event.target.value === '25' ? '' : event.target.value)
                    }
                  >
                    <option>25</option>
                    <option>50</option>
                    <option>100</option>
                  </select>
                </label>
              </nav>
            </>
          )}
        </>
      )}
    </>
  );
}
