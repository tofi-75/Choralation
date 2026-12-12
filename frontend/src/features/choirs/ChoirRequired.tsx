import { useLocale } from '../../i18n/useLocale';
import { t } from '../../i18n/core';
import { Link } from 'react-router';

export function ChoirRequired() {
  useLocale();
  return (
    <section className="form-section">
      <h2>{t('Choose your choir')}</h2>
      <p>
        {t('Select a choir above to see its Masses and hymn counts, or request to join a choir.')}
      </p>
      <Link className="button primary" to="/choirs">
        {t('Go to choirs')}
      </Link>
    </section>
  );
}
