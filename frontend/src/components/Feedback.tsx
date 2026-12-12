import { useLocale } from '../i18n/useLocale';
import { t } from '../i18n/core';
/** Shared semantic feedback keeps initial loading and retryable errors accessible. */
import { LanguageSelector } from './LanguageSelector';
export function LoadingState() {
  useLocale();
  return (
    <div className="center-state" role="status">
      {t('Opening your workspace…')}
    </div>
  );
}

export function ErrorState({ message, retry }: { message: string; retry: () => void }) {
  useLocale();
  return (
    <section className="center-state" aria-labelledby="error-title">
      <LanguageSelector />
      <h1 id="error-title">{t('Unable to open your workspace')}</h1>
      <p role="alert">{message}</p>
      <button className="button primary" onClick={retry}>
        {t('Try again')}
      </button>
    </section>
  );
}
