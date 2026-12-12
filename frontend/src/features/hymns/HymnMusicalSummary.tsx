import { useLocale } from '../../i18n/useLocale';
import { t } from '../../i18n/core';
import { categoryName } from '../../i18n/categories';
import type { Hymn } from '../../api/library';

export function HymnMusicalSummary({
  hymn,
  showLanguage = false,
}: {
  hymn: Hymn;
  showLanguage?: boolean;
}) {
  useLocale();
  const voices = hymn.is_polyphonic ? hymn.voices.length || '-' : 1;
  return (
    <span className="hymn-musical-summary" aria-label={t('Musical details')}>
      {showLanguage && <bdi>{categoryName(hymn.language)}</bdi>}
      <span>
        {t('Key')}{' '}
        <strong>
          <bdi>{hymn.default_key || '—'}</bdi>
        </strong>
      </span>
      <span>
        {t('Tempo')}{' '}
        <strong>
          <bdi>{hymn.tempo || '—'}</bdi>
        </strong>
      </span>
      <span>
        {t('Voices')} <strong>{voices}</strong>
      </span>
      {showLanguage && !hymn.is_active && <span>{t('Inactive hymn retained')}</span>}
    </span>
  );
}
