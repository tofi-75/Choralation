import { useLocale } from '../i18n/useLocale';
import { t } from '../i18n/core';
/** Real document links: public information is served independently of auth/React. */
export function PublicLinks() {
  useLocale();
  return (
    <nav className="public-links" aria-label={t('Information')}>
      <a href="/about">{t('About')}</a>
      <a href="/privacy">{t('Privacy policy')}</a>
      <a href="/terms">{t('Terms of use')}</a>
    </nav>
  );
}
