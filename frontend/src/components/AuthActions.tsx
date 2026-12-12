import { useLocale } from '../i18n/useLocale';
import { t } from '../i18n/core';
import { Link } from 'react-router';

export function AuthActions({
  mode,
  pending = false,
  registrationAvailable = true,
}: {
  mode: 'login' | 'register';
  pending?: boolean;
  registrationAvailable?: boolean;
}) {
  useLocale();
  const signingIn = mode === 'login';
  const submitLabel = signingIn ? t('Sign in') : t('Create account');
  const pendingLabel = signingIn ? t('Signing in…') : 'Creating…';
  return (
    <div className="auth-actions">
      {(signingIn || registrationAvailable) && (
        <button className="button primary" type="submit" disabled={pending}>
          {pending ? pendingLabel : submitLabel}
        </button>
      )}
      {(!signingIn || registrationAvailable) && (
        <Link
          className="button secondary"
          to={signingIn ? '/register' : '/login'}
          state={{ focusAuthHeading: true }}
        >
          {signingIn ? t('Create account') : t('Sign in')}
        </Link>
      )}
    </div>
  );
}
