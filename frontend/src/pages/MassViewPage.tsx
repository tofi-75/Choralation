import { massTitle } from '../i18n/masses';
import { useLocale } from '../i18n/useLocale';
import { t, formatDate } from '../i18n/core';
import { categoryName } from '../i18n/categories';
import { useChoirQuery } from '../features/choirs/useChoirQuery';
/** Finalized programs open as compact read-only views. */

import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router';

import { fetchMass } from '../api/masses';
import { fetchMassPlacements } from '../api/library';
import { useRef, useLayoutEffect } from 'react';
import type { MassFocusHandle } from '../features/masses/MassFocusMode';
import { SavedHymnRow } from '../features/masses/SavedHymnRow';
import { MassFocusMode } from '../features/masses/MassFocusMode';
import { MassLifecycle } from '../features/masses/MassLifecycle';
import { useChoir } from '../features/choirs/ChoirProvider';
import { useSession } from '../features/auth/SessionProvider';

import { FloatingNotice } from '../components/FloatingNotice';

export function MassViewPage() {
  useLocale();
  const focus = useRef<MassFocusHandle>(null);
  const restoredEntry = useRef<string | null>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const hymnSavedOutsideProgram =
    typeof location.state?.hymnSavedOutsideProgram === 'string'
      ? location.state.hymnSavedOutsideProgram
      : null;
  const choir = useChoir();
  const { user } = useSession();
  const { id } = useParams();
  const query = useChoirQuery({
    queryKey: ['mass', id],
    queryFn: (choirId) => fetchMass(id!, choirId),
  });
  const sections = useChoirQuery({
    queryKey: ['categories', 'mass-placements'],
    queryFn: fetchMassPlacements,
  });
  useLayoutEffect(() => {
    if (!query.data || !sections.data || query.isFetching || restoredEntry.current === location.key)
      return;
    restoredEntry.current = location.key;
    const selection = location.state?.returnToSelectionId;
    const scroll = location.state?.returnScrollY;
    if (typeof selection === 'number' && Number.isSafeInteger(selection)) {
      document
        .getElementById(`saved-hymn-${selection}`)
        ?.closest('button')
        ?.focus({ preventScroll: true });
    }
    if (typeof scroll === 'number' && Number.isFinite(scroll) && scroll >= 0)
      window.scrollTo(0, scroll);
  }, [query.data, query.isFetching, sections.data, location.key, location.state]);
  const retry = () => {
    void query.refetch();
    void sections.refetch();
  };
  // The editor and view share a cache. Wait for a fresh saved read when entering
  // the view, rather than briefly displaying a cached pre-save program.
  if (query.isPending || sections.isPending || (query.isFetching && !query.isFetchedAfterMount))
    return <p role="status">{t('Loading saved Mass plan…')}</p>;
  if (!query.data || !sections.data)
    return (
      <section role="alert">
        <h1>{t('Unable to load saved Mass plan')}</h1>
        <p>{query.error?.message ?? sections.error?.message}</p>
        <button className="button secondary" onClick={retry}>
          {t('Try again')}
        </button>
        <Link to="/masses">{t('Return to Mass plans')}</Link>
      </section>
    );
  const mass = query.data;
  if (choir.active?.id !== mass.choir_id)
    return (
      <section className="form-section">
        <p>{t('This Mass belongs to another choir you can access.')}</p>
        <button
          className="button primary"
          onClick={() => void choir.select(mass.choir_id, `/masses/${id}`)}
        >
          {t('Open this choir')}
        </button>
      </section>
    );
  if (
    mass.status === 'draft' &&
    (user?.role === 'Admin' ||
      choir.choirs.some(
        (c) => c.id === mass.choir_id && ['Leader', 'Planner'].includes(c.role ?? ''),
      ))
  ) {
    return <Navigate to={`/masses/${id}/edit`} replace state={location.state} />;
  }
  const selected = new Set(mass.program.map((row) => row.placement.id));
  // Configuration supplies empty sections. Merge saved references so selected
  // inactive sections remain readable, then follow configured display order.
  const placements = [
    ...new Map([
      ...mass.program.map((row) => [row.placement.id, row.placement] as const),
      ...sections.data.map((row) => [row.id, row] as const),
    ]).values(),
  ]
    .filter((row) => row.is_active || selected.has(row.id))
    .sort((left, right) => left.display_order - right.display_order || left.id - right.id);
  const focusResumeKey = `${user?.id}:${mass.id}:${location.key}`;
  const date = formatDate(new Date(`${mass.date}T12:00:00Z`), {
    dateStyle: 'long',
    timeZone: 'UTC',
  });
  return (
    <article className="mass-view">
      {hymnSavedOutsideProgram && (
        <FloatingNotice
          dismiss={() => {
            navigate(location.pathname, { replace: true, state: null });
          }}
        >
          {t('The hymn was saved to the library.')}
          {hymnSavedOutsideProgram}
        </FloatingNotice>
      )}
      <Link className="text-button" to="/masses">
        {t('← Mass plans')}
      </Link>
      <div className="page-heading saved-mass-heading">
        <div>
          <p className="eyebrow">
            {mass.status === 'draft' ? t('Saved draft') : t('Finalized Mass program')}
          </p>
          <h1 className="page-title" dir="auto">
            {massTitle(mass)}
          </h1>
          <p className="tiny muted">
            <time dateTime={mass.date}>{date}</time> ·{' '}
            {categoryName(mass.liturgical_season) || t('No season selected')} ·{' '}
            {t('{{count}} hymns', { count: mass.program.length })}
          </p>
        </div>
        <div className="saved-mass-actions">
          <MassFocusMode
            launchRef={focus}
            key={focusResumeKey}
            resumeKey={focusResumeKey}
            selections={placements.flatMap((placement) =>
              mass.program
                .filter((row) => row.placement.id === placement.id)
                .sort((a, b) => a.position - b.position),
            )}
          />
          <MassLifecycle mass={mass} unavailable={query.isFetching || Boolean(query.error)} />
        </div>
      </div>
      {(query.error || sections.error) && (
        <p className="notice error" role="alert">
          {t('Unable to refresh this saved plan.')}{' '}
          <button className="text-button" onClick={retry}>
            {t('Try again')}
          </button>
        </p>
      )}
      {mass.notes && (
        <p className="mass-view-notes preserve-lines" dir="auto">
          {mass.notes}
        </p>
      )}
      <div className="saved-program" aria-label={t('Saved hymn program')} role="region">
        {placements.map((placement) => (
          <section
            className="saved-placement"
            aria-label={categoryName(placement)}
            key={placement.id}
          >
            <h2 dir="auto">
              {categoryName(placement)}
              {!placement.is_active && t(' (inactive)')}
            </h2>
            {selected.has(placement.id) ? (
              <ol>
                {mass.program
                  .filter((row) => row.placement.id === placement.id)
                  .map((row) => (
                    <li key={row.id}>
                      <SavedHymnRow
                        row={row}
                        massId={mass.id}
                        openFocus={(id, trigger) => focus.current?.open(id, trigger)}
                      />
                    </li>
                  ))}
              </ol>
            ) : (
              <p className="tiny muted">{t('Hymn not selected')}</p>
            )}
          </section>
        ))}
        {placements.length === 0 && <p>{t('No Mass sections available.')}</p>}
      </div>
      {mass.warnings.length > 0 && (
        <details className="notice saved-program-notes">
          <summary>
            {t('Program notes (')}
            {mass.warnings.length})
          </summary>
          <ul>
            {mass.warnings.map((warning, index) => {
              const row = mass.program.find(
                (item) =>
                  item.hymn.id === warning.hymn_id &&
                  (!warning.placement_id || item.placement.id === warning.placement_id),
              );
              return (
                <li key={index}>
                  <strong dir="auto">{row?.hymn.title ?? t('Selected hymn')}</strong>
                  {warning.code === 'duplicate_hymn'
                    ? t(' appears more than once.')
                    : warning.code === 'season_mismatch'
                      ? t(' is not classified for {{value0}}.', {
                          value0: categoryName(mass.liturgical_season) || t('this season'),
                        })
                      : warning.code === 'placement_mismatch'
                        ? t(' is not classified for {{value0}}.', {
                            value0: categoryName(row?.placement) || t('its placement'),
                          })
                        : t(' is retained with an inactive hymn or placement.')}
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </article>
  );
}
