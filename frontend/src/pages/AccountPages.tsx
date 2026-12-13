import { useLocale } from '../i18n/useLocale';
import { message, t } from '../i18n/core';
import { useEffect, useId, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import {
  changePassword,
  fetchAuthConfig,
  registerAccount,
  requestReset,
  resendVerification,
  resetPassword,
  setEmail,
  signOut,
  verifyEmail,
} from '../api/auth';
import { ApiError } from '../api/client';
import { AuthActions } from '../components/AuthActions';
import { FloatingNotice } from '../components/FloatingNotice';
import { ManagerAccessPanel } from '../features/auth/ManagerAccessPanel';
import { useSession } from '../features/auth/SessionProvider';
import { PasswordInput } from '../components/PasswordInput';
import { PublicLinks } from '../components/PublicLinks';
import { PasswordStrength, passwordRequirements } from '../components/PasswordStrength';
import { UsernameField } from '../components/UsernameField';
import { LanguageSelector } from '../components/LanguageSelector';

function accountError(error: unknown) {
  return error instanceof ApiError
    ? [
        error.message,
        ...Object.values(error.fields)
          .flat()
          .filter((value) => typeof value === 'string'),
      ].join(' ')
    : error instanceof Error
      ? error.message
      : t('Please try again.');
}

function PasswordField({
  name,
  label,
  confirmation = false,
}: {
  name: string;
  label: string;
  confirmation?: boolean;
}) {
  useLocale();
  const id = useId();
  const [password, setPassword] = useState('');
  const newPassword = !confirmation && name !== 'current_password';
  return (
    <div className="field">
      <label htmlFor={id}>{message(label)}</label>
      <PasswordInput
        id={id}
        name={name}
        required
        maxLength={256}
        aria-describedby={newPassword ? `${id}-strength` : undefined}
        onChange={(event) => {
          const value = event.currentTarget.value;
          setPassword(value);
          event.currentTarget.setCustomValidity(
            newPassword && !passwordRequirements(value).every((rule) => rule.met)
              ? t(
                  'Use at least 8 characters, one uppercase letter (A–Z), one number and one symbol.',
                )
              : '',
          );
        }}
        autoComplete={
          confirmation
            ? 'new-password'
            : name === 'current_password'
              ? 'current-password'
              : 'new-password'
        }
      />
      {newPassword && <PasswordStrength password={password} id={`${id}-strength`} />}
    </div>
  );
}

export function AccountPages({
  mode,
  showLanguageSelector = true,
}: {
  mode: 'register' | 'verify' | 'forgot' | 'reset' | 'account';
  showLanguageSelector?: boolean;
}) {
  useLocale();
  const session = useSession();
  const location = useLocation();
  const navigate = useNavigate();
  const heading = useRef<HTMLHeadingElement>(null);
  const [passwordOpen, setPasswordOpen] = useState(false);
  useEffect(() => {
    if (mode !== 'register' || !location.state?.focusAuthHeading) return;
    heading.current?.focus();
    // Clear the one-shot flag so reloads and Back navigation don't move focus again.
    void navigate({ pathname: location.pathname, search: location.search }, { replace: true });
  }, [mode, location.state, location.pathname, location.search, navigate]);
  const [link, setLink] = useState(() => ({
    pathname: location.pathname,
    token: new URLSearchParams(location.hash.slice(1)).get('token') ?? '',
  }));
  const token = link.pathname === location.pathname ? link.token : '';
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [errorNoticeClosed, setErrorNoticeClosed] = useState(false);
  const verificationRequest = useRef<{
    token: string;
    promise: ReturnType<typeof verifyEmail>;
  } | null>(null);
  const verificationReturn =
    mode === 'verify' && token
      ? { returnTo: `/verify-email#token=${encodeURIComponent(token)}` }
      : undefined;
  const config = useQuery({
    queryKey: ['auth-config'],
    queryFn: fetchAuthConfig,
    enabled: mode !== 'account',
  });
  useEffect(() => {
    const incoming = new URLSearchParams(location.hash.slice(1)).get('token') ?? '';
    setLink((previous) =>
      incoming
        ? { pathname: location.pathname, token: incoming }
        : previous.pathname === location.pathname
          ? previous
          : { pathname: location.pathname, token: '' },
    );
    if (incoming)
      navigate(`${location.pathname}${location.search}`, {
        replace: true,
        state: location.state,
      });
  }, [location.hash, location.pathname, location.search, location.state, navigate]);
  useEffect(() => {
    if (mode !== 'verify' || !token || !config.data?.email_verification_enabled) return;
    // Reattach to the same request on StrictMode remounts; never consume twice.
    if (verificationRequest.current?.token !== token)
      verificationRequest.current = { token, promise: verifyEmail(token) };
    let active = true;
    setPending(true);
    setError('');
    setErrorNoticeClosed(false);
    void verificationRequest.current.promise
      .then((user) => {
        if (!active) return;
        session.acceptUser(user);
        navigate('/dashboard', { replace: true });
      })
      .catch((failure: unknown) => {
        if (active) setError(accountError(failure));
      })
      .finally(() => {
        if (active) setPending(false);
      });
    return () => {
      active = false;
    };
  }, [mode, token, config.data?.email_verification_enabled, session.acceptUser, navigate]);
  useEffect(() => {
    if (config.data?.email_verification_enabled === false && session.user?.verification_required)
      window.dispatchEvent(new Event('choralation:session-refresh'));
  }, [config.data?.email_verification_enabled, session.user?.verification_required]);
  const title = {
    register: t('Create your account'),
    verify: t('Verify your email'),
    forgot: t('Forgot password'),
    reset: t('Choose a new password'),
    account: t('Account settings'),
  }[mode];
  const Container = mode === 'account' ? 'div' : 'main';
  const PasswordSection = mode === 'account' ? 'details' : 'div';
  const emailPage = mode === 'verify' || mode === 'forgot' || mode === 'reset';
  const emailDisabled =
    mode === 'verify'
      ? config.data?.email_verification_enabled === false
      : config.data?.password_reset_enabled === false;
  if (emailPage && (config.isPending || config.error || emailDisabled))
    return (
      <main className="account-page">
        <section className="form-section account-card">
          <p className="eyebrow">{t('Choralation')}</p>
          <h1>{mode === 'verify' ? t('Email verification') : t('Account recovery')}</h1>
          {config.isPending ? (
            <p role="status">{t('Checking account options…')}</p>
          ) : config.error ? (
            <>
              <p role="alert">{t('Unable to load account options.')}</p>
              <button className="button secondary" onClick={() => void config.refetch()}>
                {t('Retry')}
              </button>
            </>
          ) : (
            <>
              <p>
                {mode === 'verify'
                  ? t(
                      'Email verification is not required right now. This link will not sign you in.',
                    )
                  : t('Email password recovery is currently unavailable.')}
              </p>
              <p>
                {t('For help accessing your account, contact')}{' '}
                <a href="mailto:tofi.lattouf@gmail.com">{t('tofi.lattouf@gmail.com')}</a>.
              </p>
              <Link className="button primary" to={session.user ? '/dashboard' : '/login'}>
                {session.user ? t('Go to Home') : t('Sign in')}
              </Link>
            </>
          )}
        </section>
        <PublicLinks />
      </main>
    );
  if (mode === 'register' && session.user)
    return (
      <Navigate to={session.user.verification_required ? '/verify-email' : '/dashboard'} replace />
    );
  if (mode === 'account' && !session.user) return <Navigate to="/login" replace />;
  async function run(action: () => Promise<void>) {
    if (pending) return;
    setError('');
    setErrorNoticeClosed(false);
    setNotice('');
    setPending(true);
    try {
      await action();
    } catch (e) {
      setError(accountError(e));
    } finally {
      setPending(false);
    }
  }
  return (
    <Container className={mode === 'account' ? 'account-settings' : 'account-page'}>
      {showLanguageSelector && <LanguageSelector />}
      <section className="form-section account-card">
        {mode !== 'account' && mode !== 'register' && (
          <Link
            className="text-button"
            to={session.user && !session.user.verification_required ? '/dashboard' : '/login'}
            state={verificationReturn}
          >
            ← {session.user && !session.user.verification_required ? t('Home') : t('Sign in')}
          </Link>
        )}
        {mode === 'account' ? (
          <h2>{t('Security')}</h2>
        ) : (
          <>
            <p className="eyebrow">{t('Choralation')}</p>
            <h1 ref={heading} tabIndex={mode === 'register' ? -1 : undefined}>
              {message(title)}
            </h1>
          </>
        )}
        {mode === 'account' && (
          <div className="account-identity">
            <strong dir="auto">{session.user?.username}</strong>
            <span dir="ltr">{session.user?.email}</span>
            <small>{message(session.user?.role)}</small>
          </div>
        )}
        {mode === 'account' && session.user?.role !== 'Admin' && <ManagerAccessPanel />}
        {error && !errorNoticeClosed && (
          <FloatingNotice error dismiss={() => setErrorNoticeClosed(true)}>
            {message(error)}
          </FloatingNotice>
        )}
        {notice && <FloatingNotice dismiss={() => setNotice('')}>{message(notice)}</FloatingNotice>}
        {mode === 'register' && (
          <>
            {config.isPending && <p role="status">{t('Checking registration…')}</p>}
            {config.error && (
              <p role="alert">
                {message(config.error.message)}
                <button onClick={() => void config.refetch()}>{t('Retry')}</button>
              </p>
            )}
            {config.data && !config.data.registration_enabled && (
              <p className="notice">
                {t('Registration is not open yet. Please check back later.')}
              </p>
            )}
            {config.data?.registration_enabled && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  void run(async () => {
                    session.acceptUser(
                      await registerAccount({
                        username: String(f.get('username')),
                        email: String(f.get('email')),
                        password: String(f.get('password')),
                        password_confirmation: String(f.get('confirmation')),
                      }),
                    );
                  });
                }}
              >
                <UsernameField />
                <label className="field">
                  {t('Email')}
                  <input name="email" type="email" required autoComplete="email" />
                </label>
                <PasswordField name="password" label="Password" />
                <PasswordField name="confirmation" label="Confirm password" confirmation />
                <p className="tiny muted">
                  {t('Choose a strong password.')}
                  {config.data?.email_verification_enabled &&
                    t(' You’ll verify your email before accessing the app.')}
                </p>
                <AuthActions mode="register" pending={pending} />
              </form>
            )}
            {!config.isPending && !config.data?.registration_enabled && (
              <AuthActions mode="register" registrationAvailable={false} />
            )}
          </>
        )}
        {mode === 'verify' && (
          <>
            {token ? (
              <>
                {pending && <p role="status">{t('Verifying your email and signing you in…')}</p>}
                {error && (
                  <>
                    <p>
                      {t('This link could not be completed. You can retry or request a new link.')}
                    </p>
                    <button
                      className="button primary"
                      disabled={pending}
                      onClick={() =>
                        void run(async () => {
                          session.acceptUser(await verifyEmail(token));
                          navigate('/dashboard', { replace: true });
                        })
                      }
                    >
                      {t('Retry verification')}
                    </button>
                    {session.user && (
                      <button
                        className="text-button"
                        disabled={pending}
                        onClick={() =>
                          void run(async () => {
                            await signOut();
                            session.clearSession();
                            session.acceptUser(await verifyEmail(token));
                            navigate('/dashboard', { replace: true });
                          })
                        }
                      >
                        {t('Sign out and verify this account')}
                      </button>
                    )}
                    <Link
                      to="/verify-email"
                      onClick={() => {
                        verificationRequest.current = null;
                        setLink({ pathname: location.pathname, token: '' });
                        setError('');
                      }}
                    >
                      {t('Request a new verification link')}
                    </Link>
                  </>
                )}
              </>
            ) : !session.user ? (
              <p>
                {t('Sign in to the account that requested this verification link.')}{' '}
                <Link to="/login" state={verificationReturn}>
                  {t('Sign in')}
                </Link>
              </p>
            ) : (
              <>
                <p>{t('Verify an email address to access your choirs and the hymn library.')}</p>
                {session.user.email_verified ? (
                  <p className="notice">
                    {t('Your email is verified.')}
                    <Link to="/dashboard">{t('Continue')}</Link>
                  </p>
                ) : (
                  <>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const f = new FormData(e.currentTarget);
                        void run(async () => {
                          session.acceptUser(await setEmail(String(f.get('email'))));
                          setNotice((await resendVerification()).detail);
                        });
                      }}
                    >
                      <label className="field">
                        {t('Email address')}
                        <input
                          name="email"
                          type="email"
                          required
                          defaultValue={session.user.email ?? ''}
                          autoComplete="email"
                        />
                      </label>
                      <button className="button secondary" disabled={pending}>
                        {t('Save email and send link')}
                      </button>
                    </form>
                    <p className="tiny muted">
                      {t('Check your inbox and spam folder. Links expire after 24 hours.')}
                    </p>
                  </>
                )}
                <button
                  className="text-button"
                  disabled={pending}
                  onClick={() =>
                    void run(async () => {
                      await signOut();
                      session.clearSession();
                      navigate('/login', { state: verificationReturn });
                    })
                  }
                >
                  {t('Sign out')}
                </button>
              </>
            )}
          </>
        )}
        {mode === 'forgot' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void run(async () => setNotice((await requestReset(String(f.get('email')))).detail));
            }}
          >
            <p>{t('We’ll send a reset link if this address belongs to a verified account.')}</p>
            <label className="field">
              {t('Email')}
              <input type="email" name="email" required autoComplete="email" />
            </label>
            <button className="button primary" disabled={pending}>
              {t('Send reset link')}
            </button>
          </form>
        )}
        {(mode === 'reset' || mode === 'account') && (
          <PasswordSection
            className="password-section"
            onToggle={(event) => {
              if (mode === 'account')
                setPasswordOpen((event.currentTarget as HTMLDetailsElement).open);
            }}
          >
            {mode === 'account' && <summary>{t('Change password')}</summary>}
            {(mode !== 'account' || passwordOpen) && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  void run(async () => {
                    const password = String(f.get('password'));
                    if (password !== f.get('confirmation'))
                      throw new Error(t('Passwords do not match.'));
                    if (mode === 'reset') await resetPassword(token, password);
                    else await changePassword(String(f.get('current_password')), password);
                    session.clearSession();
                    navigate('/login', { replace: true, state: { passwordUpdated: true } });
                  });
                }}
              >
                {mode === 'account' && (
                  <>
                    <PasswordField name="current_password" label="Current password" />
                  </>
                )}
                {mode === 'reset' && !token ? (
                  <p className="notice">
                    {t('Open the link from your email.')}
                    <Link to="/forgot-password">{t('Request a new link')}</Link>
                  </p>
                ) : (
                  <>
                    <PasswordField name="password" label="New password" />
                    <PasswordField name="confirmation" label="Confirm new password" confirmation />
                    <button className="button primary" disabled={pending}>
                      {t('Update password')}
                    </button>
                    {mode === 'account' && (
                      <button
                        type="button"
                        className="button secondary"
                        disabled={pending}
                        onClick={(event) => {
                          event.currentTarget.form?.reset();
                          const section = event.currentTarget.closest('details');
                          if (section) {
                            section.open = false;
                            section.querySelector('summary')?.focus();
                          }
                        }}
                      >
                        {t('Cancel')}
                      </button>
                    )}
                  </>
                )}
              </form>
            )}
          </PasswordSection>
        )}
      </section>
      {mode !== 'account' && <PublicLinks />}
    </Container>
  );
}
