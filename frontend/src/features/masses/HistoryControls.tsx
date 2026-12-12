import { useLocale } from '../../i18n/useLocale';
import { t } from '../../i18n/core';
import { categoryName } from '../../i18n/categories';
/** Shared date/season/text filters for Mass history and finalized hymn occurrences. */
import { useCategories } from '../hymns/queries';

export function HistoryControls({
  params,
  change,
  status = false,
}: {
  params: URLSearchParams;
  change: (key: string, value: string) => void;
  status?: boolean;
}) {
  useLocale();
  const categories = useCategories();
  return (
    <details className="optional-details">
      <summary>{t('History filters')}</summary>
      <div className="form-grid">
        <label className="field">
          {t('Search title or notes')}
          <input
            value={params.get('q') ?? ''}
            onChange={(event) => change('q', event.target.value)}
          />
        </label>
        <label className="field">
          {t('From date')}
          <input
            type="date"
            value={params.get('from') ?? ''}
            onChange={(event) => change('from', event.target.value)}
          />
        </label>
        <label className="field">
          {t('To date')}
          <input
            type="date"
            value={params.get('to') ?? ''}
            onChange={(event) => change('to', event.target.value)}
          />
        </label>
        <label className="field">
          {t('Season')}
          <select
            value={params.get('season') ?? ''}
            onChange={(event) => change('season', event.target.value)}
          >
            <option value="">{t('All seasons')}</option>
            {categories.data?.['liturgical-seasons'].map((season) => (
              <option value={season.id} key={season.id}>
                {categoryName(season)}
                {!season.is_active && t(' (inactive)')}
              </option>
            ))}
          </select>
        </label>
        {status && (
          <label className="field">
            {t('Status')}
            <select
              value={params.get('status') ?? 'finalized'}
              onChange={(event) => change('status', event.target.value)}
            >
              <option value="finalized">{t('Finalized only')}</option>
              <option value="draft">{t('Drafts only')}</option>
              <option value="all">{t('All plans')}</option>
            </select>
          </label>
        )}
      </div>
      {categories.error && (
        <p role="alert">
          {t('Unable to refresh season choices.')}{' '}
          <button className="text-button" onClick={() => void categories.refetch()}>
            {t('Retry seasons')}
          </button>
        </p>
      )}
    </details>
  );
}

export function HistoryPages({
  next,
  previous,
  page,
  change,
}: {
  next: string | null;
  previous: string | null;
  page: string;
  change: (key: string, value: string) => void;
}) {
  useLocale();
  return (
    <nav className="form-actions" aria-label={t('History pages')}>
      <button
        className="button secondary"
        disabled={!previous}
        onClick={() => change('page', String(Number(page) - 1))}
      >
        {t('Previous')}
      </button>
      <span>
        {t('Page')} {page}
      </span>
      <button
        className="button secondary"
        disabled={!next}
        onClick={() => change('page', String(Number(page) + 1))}
      >
        {t('Next')}
      </button>
    </nav>
  );
}
