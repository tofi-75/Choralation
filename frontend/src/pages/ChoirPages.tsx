import { useLocale } from '../i18n/useLocale';
import { choirName, choirReferenceName } from '../i18n/choirs';
import { t, message } from '../i18n/core';
import * as Dialog from '@radix-ui/react-dialog';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useLocation, useSearchParams } from 'react-router';
import {
  cancelApplication,
  changeMember,
  decideApplication,
  fetchApplications,
  fetchChoir,
  fetchDirectory,
  fetchPendingRequests,
  joinChoir,
  lookupCode,
  regenerateCode,
  saveChoir,
} from '../api/choirs';
import type { Choir, ChoirInput } from '../api/choirs';
import { ApiError } from '../api/client';
import { FloatingNotice } from '../components/FloatingNotice';
import { useSession } from '../features/auth/SessionProvider';
import { useChoir } from '../features/choirs/ChoirProvider';
import { fetchHymnReviews } from '../api/library';
import { HymnReviewQueue } from '../features/hymns/HymnReviewQueue';
import { ChoirJoinRequests } from '../features/choirs/ChoirJoinRequests';

function ChoirFields({ choir }: { choir?: Choir }) {
  useLocale();
  return (
    <>
      <label className="field">
        {t('Latin name')}
        <span className="required-marker">*</span>
        <input
          name="name"
          dir="ltr"
          aria-label={t('Latin name')}
          required
          maxLength={150}
          defaultValue={choir?.name}
        />
      </label>
      <label className="field">
        {t('Arabic name (optional)')}
        <input
          name="name_ar"
          dir="rtl"
          aria-label={t('Arabic name (optional)')}
          maxLength={150}
          defaultValue={choir?.name_ar}
        />
        <span className="tiny">{t('Leave blank to show the Latin name in Arabic.')}</span>
      </label>
      <label className="field">
        {t('Description')}
        <textarea name="description" maxLength={2000} rows={3} defaultValue={choir?.description} />
      </label>
      <label className="checkbox-choice">
        <input name="is_public" type="checkbox" defaultChecked={choir?.is_public ?? false} />
        {t('List this choir in the public directory')}
      </label>
      <label className="checkbox-choice">
        <input
          name="show_member_count"
          type="checkbox"
          defaultChecked={choir?.show_member_count ?? true}
        />
        {t('Show member count to people outside this choir')}
      </label>
    </>
  );
}
function choirValues(form: HTMLFormElement): ChoirInput {
  const f = new FormData(form);
  return {
    name: String(f.get('name')).trim(),
    name_ar: String(f.get('name_ar') ?? '').trim(),
    description: String(f.get('description')),
    is_public: f.has('is_public'),
    show_member_count: f.has('show_member_count'),
  };
}
export function ChoirPages({ mode }: { mode: 'list' | 'join' | 'new' | 'detail' }) {
  useLocale();
  const { id } = useParams();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const requestedView =
    params.get('view') ?? (location.state?.hymnReview ? 'requests' : 'overview');
  const [memberSearch, setMemberSearch] = useState('');
  const hymnReview = (location.state as { hymnReview?: string } | null)?.hymnReview;
  const { user } = useSession();
  const context = useChoir();
  const client = useQueryClient();
  const userId = user?.id;
  useEffect(() => {
    if (userId && (mode === 'list' || mode === 'new')) {
      void client.invalidateQueries({ queryKey: ['session'], exact: true });
    }
  }, [client, location.key, userId, mode]);
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [directoryPage, setDirectoryPage] = useState(1);
  const [code, setCode] = useState('');
  const [found, setFound] = useState<Choir | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirmation, setConfirmation] = useState<{
    title: string;
    description: string;
    action: () => Promise<unknown>;
  } | null>(null);
  const detail = useQuery({
    queryKey: ['choir-detail', id],
    queryFn: () => fetchChoir(id!),
    enabled: mode === 'detail' && Boolean(id),
  });
  const directory = useQuery({
    queryKey: ['choir-directory', search, directoryPage],
    queryFn: () => fetchDirectory(search, directoryPage),
    enabled: mode === 'join',
  });
  const applications = useQuery({
    queryKey: ['choir-applications'],
    queryFn: fetchApplications,
    enabled: mode === 'list' || mode === 'join',
  });
  async function refresh() {
    await Promise.all([
      context.refresh(),
      client.invalidateQueries({ queryKey: ['choir-detail'] }),
      client.invalidateQueries({ queryKey: ['choir-applications'] }),
      client.invalidateQueries({ queryKey: ['choir-join-requests'] }),
      client.invalidateQueries({ queryKey: ['session'] }),
    ]);
  }
  async function run(action: () => Promise<unknown>, message = t('Changes saved.')) {
    if (pending) return;
    setPending(true);
    setError('');
    setNotice('');
    try {
      await action();
      await refresh();
      setNotice(message);
      setConfirmation(null);
    } catch (e) {
      setError(
        e instanceof ApiError
          ? [
              e.message,
              ...Object.values(e.fields)
                .flat()
                .filter((v) => typeof v === 'string'),
            ].join(' ')
          : e instanceof Error
            ? e.message
            : t('Please try again.'),
      );
    } finally {
      setPending(false);
    }
  }
  function requestJoin(choir: Choir, privateCode?: string) {
    void run(
      () => joinChoir(choir.id, privateCode),
      t('Request sent. A Choir Leader will review it.'),
    );
  }
  function card(choir: Choir, canJoin = false, privateCode?: string) {
    const application = applications.data?.find(
      (a) => a.choir_id === choir.id && a.status === 'pending',
    );
    const joined = context.choirs.some((c) => c.id === choir.id);
    return (
      <li
        className={`choir-card ${!canJoin && context.active?.id === choir.id ? 'choir-card-active' : ''}`}
        key={choir.id}
      >
        <div>
          {!canJoin && context.active?.id === choir.id && (
            <span className="choir-badge">{t('Active choir')}</span>
          )}
          <h2 dir="auto">
            {canJoin ? (
              choirName(choir)
            ) : (
              <Link to={`/choirs/${choir.id}`}>{choirName(choir)}</Link>
            )}
          </h2>
          <p className="muted preserve-lines" dir="auto">
            {choir.description}
          </p>
          <p className="tiny">
            {choir.is_public ? t('Public') : t('Private')}
            {choir.member_count !== null && (
              <> · {t('{{count}} members', { count: choir.member_count })}</>
            )}
            {!canJoin && <> · {message(choir.role === 'Leader' ? 'Choir Leader' : choir.role)}</>}
          </p>
        </div>
        {canJoin ? (
          <button
            className="button secondary"
            disabled={pending || Boolean(application) || joined}
            onClick={() => requestJoin(choir, privateCode)}
          >
            {joined ? t('Joined') : application ? t('Request pending') : t('Request to join')}
          </button>
        ) : (
          <div className="form-actions">
            <Link className="button primary" to={`/choirs/${choir.id}`}>
              {t('Open choir')}
            </Link>
            <button
              className="button secondary"
              disabled={context.active?.id === choir.id}
              onClick={() => void context.select(choir.id)}
            >
              {context.active?.id === choir.id ? t('Active') : t('Switch to choir')}
            </button>
          </div>
        )}
      </li>
    );
  }
  const saved = detail.data;
  const canReviewJoins = user?.role === 'Admin' || context.choirs.some((c) => c.role === 'Leader');
  const canReviewHymns =
    user?.role === 'Admin' ||
    context.choirs.some((c) => ['Leader', 'Planner'].includes(c.role ?? ''));
  const incoming = useQuery({
    queryKey: ['choir-join-requests', 1],
    queryFn: () => fetchPendingRequests(1),
    enabled: mode === 'list' && canReviewJoins,
    refetchInterval: 60000,
  });
  const reviews = useQuery({
    queryKey: ['hymn-submissions', 'review', mode === 'detail' ? saved?.id : undefined, 1],
    queryFn: () => fetchHymnReviews(1, mode === 'detail' ? saved?.id : undefined),
    enabled:
      (mode === 'list' && canReviewHymns) ||
      (mode === 'detail' &&
        Boolean(
          saved && (user?.role === 'Admin' || ['Leader', 'Planner'].includes(saved.role ?? '')),
        )),
    refetchInterval: 60000,
  });
  const requestCount =
    mode === 'detail'
      ? (saved?.requests?.length ?? 0) + (reviews.data?.count ?? 0)
      : (incoming.data?.count ?? 0) +
        (reviews.data?.count ?? 0) +
        (applications.data?.filter((a) => a.status === 'pending').length ?? 0);
  const views =
    mode === 'list'
      ? [
          ['overview', 'My choirs'],
          ['requests', 'Requests'],
        ]
      : [
          ['overview', 'Overview'],
          ['members', 'Members'],
          ...(saved?.role === 'Leader' || saved?.role === 'Planner' || user?.role === 'Admin'
            ? [['requests', 'Requests']]
            : []),
          ...(saved?.role === 'Leader' ? [['settings', 'Settings']] : []),
        ];
  const view = views.some(([key]) => key === requestedView) ? requestedView : 'overview';
  function selectView(value: string) {
    const next = new URLSearchParams(params);
    if (value === 'overview') next.delete('view');
    else next.set('view', value);
    setParams(next);
  }
  async function openMassPlans(choir: Choir) {
    if (context.active?.id !== choir.id) await context.select(choir.id, '/masses');
    else navigate('/masses');
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">{t('Your music community')}</p>
          <h1 className="page-title">
            {
              {
                list: t('Choirs'),
                join: t('Join a choir'),
                new: t('Create a choir'),
                detail: saved ? choirName(saved) : t('Choir'),
              }[mode]
            }
          </h1>
        </div>
        <div className="form-actions">
          {mode === 'detail' && saved && (
            <Link className="button secondary" to={`/choirs/${saved.id}/calendar`}>
              {t('Choir calendar')}
            </Link>
          )}
          {mode === 'list' ? (
            <>
              <Link className="button secondary" to="/choirs/join">
                {t('Join choir')}
              </Link>
              {user?.can_create_choirs ? (
                <Link className="button primary" to="/choirs/new">
                  {t('Create choir')}
                </Link>
              ) : null}
            </>
          ) : (
            <Link className="button secondary" to="/choirs">
              {t('My choirs')}
            </Link>
          )}
        </div>
      </div>
      {(mode === 'list' || (mode === 'detail' && saved)) && (
        <nav className="choir-tabs" aria-label={t('Choir sections')}>
          {views.map(([key, label]) => (
            <button
              key={key}
              className="button secondary"
              aria-pressed={view === key}
              onClick={() => selectView(key)}
            >
              {message(label)}
              {key === 'requests' && requestCount > 0 && (
                <span className="choir-badge">{requestCount}</span>
              )}
            </button>
          ))}
        </nav>
      )}
      {mode === 'list' && ['approved', 'declined'].includes(hymnReview ?? '') && (
        <FloatingNotice
          dismiss={() =>
            navigate(`${location.pathname}?view=requests`, { replace: true, state: null })
          }
        >
          {hymnReview === 'approved'
            ? t('Hymn approved and published.')
            : t('Changes requested. The hymn remains private.')}
        </FloatingNotice>
      )}
      {error && (
        <FloatingNotice error dismiss={() => setError('')}>
          {message(error)}
        </FloatingNotice>
      )}
      {notice && <FloatingNotice dismiss={() => setNotice('')}>{message(notice)}</FloatingNotice>}
      {mode === 'list' && (
        <>
          <section hidden={view !== 'overview'} aria-label={t('My choirs')}>
            {context.choirs.length === 0 && (
              <section className="form-section">
                <h2>{t('Find your choir')}</h2>
                <p>
                  {t(
                    'Join a public choir or ask a Choir Leader for a private choir’s eight-character code. Your request needs Choir Leader approval.',
                  )}
                </p>
                <div className="form-actions">
                  <Link className="button primary" to="/choirs/join#private-code">
                    {t('Join with code')}
                  </Link>
                  <Link className="button secondary" to="/choirs/join#public-directory">
                    {t('Browse public choirs')}
                  </Link>
                </div>
              </section>
            )}
            <ul className="choir-list choir-grid">
              {[...context.choirs]
                .sort(
                  (a, b) =>
                    Number(b.id === context.active?.id) - Number(a.id === context.active?.id),
                )
                .map((c) => card(c))}
            </ul>
            {!user?.can_create_choirs && (
              <p className="muted tiny">
                {t('Need to start a choir?')}{' '}
                <Link to="/settings?tab=account">{t('Request Choirmaster access')}</Link>
              </p>
            )}
          </section>
          <section hidden={view !== 'requests'} className="choir-request-workspace">
            {(user?.role === 'Admin' ||
              context.choirs.some((choir) => choir.role === 'Leader')) && (
              <ChoirJoinRequests
                pending={pending}
                onDecision={(choir, request, status) =>
                  run(
                    () => decideApplication(choir, request, status),
                    status === 'approved' ? 'Member approved.' : 'Request declined.',
                  )
                }
              />
            )}
            {(user?.role === 'Admin' ||
              context.choirs.some((choir) => ['Leader', 'Planner'].includes(choir.role ?? ''))) && (
              <HymnReviewQueue />
            )}
            <section className="detail-section">
              <h2>{t('My join requests')}</h2>
              {applications.isPending && <p role="status">{t('Loading applications…')}</p>}
              {applications.error && <p role="alert">{message(applications.error.message)}</p>}
              {!applications.data?.length && <p className="muted">{t('No applications yet.')}</p>}
              <ul className="choir-list">
                {applications.data
                  ?.filter((a) => a.status === 'pending')
                  .map((a) => (
                    <li className="member-row" key={a.id}>
                      <span>
                        {choirReferenceName(a)}{' '}
                        <small className="muted">· {message(a.status)}</small>
                      </span>
                      {a.status === 'pending' && (
                        <button
                          className="text-button"
                          disabled={pending}
                          onClick={() =>
                            void run(() => cancelApplication(a.id), 'Request cancelled.')
                          }
                        >
                          {t('Cancel request')}
                        </button>
                      )}
                    </li>
                  ))}
              </ul>
              {Boolean(applications.data?.some((a) => a.status !== 'pending')) && (
                <details className="earlier-applications">
                  <summary>{t('Earlier requests')}</summary>
                  <ul className="choir-list">
                    {applications.data
                      ?.filter((a) => a.status !== 'pending')
                      .map((a) => (
                        <li className="member-row" key={a.id}>
                          <span>{choirReferenceName(a)}</span>
                          <span className="choir-badge">{message(a.status)}</span>
                        </li>
                      ))}
                  </ul>
                </details>
              )}
            </section>
          </section>
        </>
      )}
      {mode === 'join' && (
        <>
          <section className="form-section">
            <h2 id="private-code">{t('Have a private choir code?')}</h2>
            <form
              className="choir-code-form"
              onSubmit={(e) => {
                e.preventDefault();
                setFound(null);
                void run(async () => {
                  setFound(await lookupCode(code));
                }, '');
              }}
            >
              <label className="field">
                {t('Choir code')}
                <input
                  name="code"
                  required
                  maxLength={16}
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value.toUpperCase());
                    setFound(null);
                  }}
                  autoCapitalize="characters"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={t('ABCDEFGH')}
                />
              </label>
              <button className="button secondary" disabled={pending}>
                {t('Find choir')}
              </button>
            </form>
            {found && <ul className="choir-list">{card(found, true, code)}</ul>}
          </section>
          <section className="home-section">
            <h2 id="public-directory">{t('Public choirs')}</h2>
            <label className="field">
              {t('Search choirs')}
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setDirectoryPage(1);
                }}
                placeholder={t('Latin name')}
              />
            </label>
            {directory.isPending && <p role="status">{t('Loading public choirs…')}</p>}
            {directory.error && <p role="alert">{message(directory.error.message)}</p>}
            {directory.data?.count === 0 && <p>{t('No public choirs match.')}</p>}
            <ul className="choir-list">{directory.data?.results.map((c) => card(c, true))}</ul>
            <div className="form-actions">
              <button
                className="button secondary"
                disabled={!directory.data?.previous}
                onClick={() => setDirectoryPage((p) => p - 1)}
              >
                {t('Previous')}
              </button>
              <span>
                {t('Page')} {directoryPage}
              </span>
              <button
                className="button secondary"
                disabled={!directory.data?.next}
                onClick={() => setDirectoryPage((p) => p + 1)}
              >
                {t('Next')}
              </button>
            </div>
          </section>
        </>
      )}
      {mode === 'new' &&
        (user?.can_create_choirs ? (
          <form
            className="form-section choir-editor"
            onSubmit={(e) => {
              e.preventDefault();
              const data = choirValues(e.currentTarget);
              void run(async () => {
                const created = await saveChoir(data);
                await context.refresh();
                navigate(`/choirs/${created.id}`);
              }, t('Choir created.'));
            }}
          >
            <ChoirFields />
            <button className="button primary" disabled={pending}>
              {t('Create choir')}
            </button>
          </form>
        ) : (
          <p className="notice">
            {t('An Admin must approve Choirmaster access before you can create a choir.')}{' '}
            <Link to="/settings?tab=account">{t('Request Choirmaster access')}</Link>
          </p>
        ))}
      {mode === 'detail' && (
        <>
          {detail.isPending && <p role="status">{t('Loading choir…')}</p>}
          {detail.error && (
            <p className="notice error" role="alert">
              {message(detail.error.message)}
            </p>
          )}
          {saved && (
            <>
              <section className="choir-overview" hidden={view !== 'overview'}>
                <div className="choir-overview-heading">
                  <span className="choir-badge">
                    {message(
                      saved.role === 'Leader' ? 'Choir Leader' : (saved.role ?? 'Administrator'),
                    )}
                  </span>
                  <button
                    className="button secondary"
                    disabled={context.active?.id === saved.id || pending}
                    onClick={() =>
                      void run(() => context.select(saved.id), 'Active choir changed.')
                    }
                  >
                    {context.active?.id === saved.id ? t('Active choir') : t('Switch to choir')}
                  </button>
                </div>
                <p className="muted" dir="auto">
                  {saved.description}
                </p>
                <p className="tiny">
                  {saved.is_public ? t('Public') : t('Private')} ·{' '}
                  {t('{{count}} members', { count: saved.members.length })}
                </p>
                <div className="choir-shortcuts">
                  <button className="button primary" onClick={() => void openMassPlans(saved)}>
                    {t('Mass plans')}
                  </button>
                  <Link className="button secondary" to={`/choirs/${saved.id}/calendar`}>
                    {t('Choir calendar')}
                  </Link>
                  <button className="button secondary" onClick={() => selectView('members')}>
                    {t('View members')}
                  </button>
                </div>
              </section>
              <section hidden={view !== 'requests'}>
                {(user?.role === 'Admin' || ['Leader', 'Planner'].includes(saved.role ?? '')) && (
                  <HymnReviewQueue choirId={saved.id} />
                )}
                {saved.role === 'Leader' && (
                  <>
                    {' '}
                    <section className="detail-section">
                      <h2>{t('Join requests')}</h2>
                      {!saved.requests?.length && (
                        <p className="muted">{t('No pending requests.')}</p>
                      )}
                      <ul className="choir-list">
                        {saved.requests?.map((a) => (
                          <li className="member-row" key={a.id}>
                            <strong>{a.username}</strong>
                            <div className="form-actions">
                              <button
                                className="button primary"
                                disabled={pending}
                                onClick={() =>
                                  void run(
                                    () => decideApplication(saved.id, a.id, 'approved'),
                                    'Member approved.',
                                  )
                                }
                              >
                                {t('Approve')}
                              </button>
                              <button
                                className="button secondary"
                                disabled={pending}
                                onClick={() =>
                                  void run(
                                    () => decideApplication(saved.id, a.id, 'declined'),
                                    'Request declined.',
                                  )
                                }
                              >
                                {t('Decline')}
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </section>
                  </>
                )}
              </section>
              {saved.role === 'Leader' && (
                <section hidden={view !== 'settings'} className="choir-settings">
                  <section className="form-section">
                    <h2>{t('Choir settings')}</h2>
                    <form
                      key={`${saved.id}-${saved.name}-${saved.name_ar}-${saved.is_public}-${saved.show_member_count}`}
                      className="choir-editor"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const data = choirValues(e.currentTarget);
                        void run(() => saveChoir(data, saved.id));
                      }}
                    >
                      <ChoirFields choir={saved} />
                      <button className="button primary" disabled={pending}>
                        {t('Save settings')}
                      </button>
                    </form>
                  </section>
                  <section className="detail-section">
                    <h2>{t('Join code')}</h2>
                    <div className="form-actions">
                      <code className="choir-code">{saved.code}</code>
                      <button
                        className="button secondary"
                        onClick={() =>
                          void run(
                            () => navigator.clipboard.writeText(saved.code ?? ''),
                            t('Code copied.'),
                          )
                        }
                      >
                        {t('Copy code')}
                      </button>
                      <button
                        className="text-button"
                        disabled={pending}
                        onClick={() =>
                          setConfirmation({
                            title: t('Generate a new code?'),
                            description: t(
                              'The current code will stop working immediately. Existing memberships and pending requests will stay unchanged.',
                            ),
                            action: () => regenerateCode(saved.id),
                          })
                        }
                      >
                        {t('Generate new code')}
                      </button>
                    </div>
                  </section>
                </section>
              )}
              <section className="detail-section" hidden={view !== 'members'}>
                <div className="section-heading">
                  <h2>{t('Members')}</h2>
                  <span className="choir-badge">{saved.members.length}</span>
                </div>
                <label className="field">
                  {t('Search members')}
                  <input
                    type="search"
                    value={memberSearch}
                    onChange={(event) => setMemberSearch(event.target.value)}
                    placeholder={t('Name or role')}
                  />
                </label>
                {saved.members.every(
                  (m) =>
                    ![m.username, m.role, message(m.role === 'Leader' ? 'Choir Leader' : m.role)]
                      .join(' ')
                      .toLocaleLowerCase()
                      .includes(memberSearch.toLocaleLowerCase()),
                ) && <p className="muted">{t('No members match.')}</p>}
                <ul className="choir-list">
                  {saved.members
                    .filter((m) =>
                      [m.username, m.role, message(m.role === 'Leader' ? 'Choir Leader' : m.role)]
                        .join(' ')
                        .toLocaleLowerCase()
                        .includes(memberSearch.toLocaleLowerCase()),
                    )
                    .map((m) => (
                      <li className="member-row" key={m.id}>
                        <span>
                          <strong>{m.username}</strong>
                          <small className="muted">
                            {' '}
                            · {message(m.role === 'Leader' ? 'Choir Leader' : m.role)}
                          </small>
                        </span>
                        {saved.role === 'Leader' && (
                          <details className="member-actions">
                            <summary className="button secondary">
                              {t('Manage')} <span className="sr-only">{m.username}</span>
                            </summary>
                            <div className="member-action-menu">
                              {saved.role === 'Leader' &&
                                (['Member', 'Planner', 'Leader'] as const)
                                  .filter((role) => role !== m.role)
                                  .map((role) => (
                                    <button
                                      key={role}
                                      className="text-button"
                                      disabled={pending}
                                      onClick={() =>
                                        setConfirmation({
                                          title: t('Change choir role?'),
                                          description: t(
                                            'Change {{value0}} to {{value1}} in this choir?',
                                            {
                                              value0: m.username,
                                              value1: message(
                                                role === 'Leader' ? 'Choir Leader' : role,
                                              ),
                                            },
                                          ),
                                          action: () => changeMember(saved.id, m.id, role),
                                        })
                                      }
                                    >
                                      {t('Make {{role}}', {
                                        role:
                                          role === 'Leader'
                                            ? t('Choir Leader')
                                            : message(role).toLocaleLowerCase(),
                                      })}
                                    </button>
                                  ))}
                              {saved.role === 'Leader' && m.user_id !== user?.id && (
                                <button
                                  className="text-button"
                                  disabled={pending}
                                  onClick={() =>
                                    setConfirmation({
                                      title:
                                        m.user_id === user?.id
                                          ? t('Leave this choir?')
                                          : t('Remove member?'),
                                      description: t(
                                        'This removes access to the choir’s Masses. The last Choir Leader must appoint a replacement first.',
                                      ),
                                      action: async () => {
                                        await changeMember(saved.id, m.id);
                                        if (m.user_id === user?.id) navigate('/choirs');
                                      },
                                    })
                                  }
                                >
                                  {m.user_id === user?.id ? t('Leave choir') : t('Remove')}
                                </button>
                              )}
                            </div>
                          </details>
                        )}
                      </li>
                    ))}
                </ul>
              </section>
              {saved.members.some((m) => m.user_id === user?.id) && (
                <section className="choir-membership detail-section" hidden={view !== 'overview'}>
                  <h2>{t('Your membership')}</h2>
                  <p className="muted">{t('Leaving removes access to this choir’s Mass plans.')}</p>
                  <button
                    className="text-button"
                    disabled={pending}
                    onClick={() => {
                      const membership = saved.members.find((m) => m.user_id === user?.id)!;
                      setConfirmation({
                        title: t('Leave this choir?'),
                        description: t('The last Choir Leader must appoint a replacement first.'),
                        action: async () => {
                          await changeMember(saved.id, membership.id);
                          navigate('/choirs');
                        },
                      });
                    }}
                  >
                    {t('Leave choir')}
                  </button>
                </section>
              )}
            </>
          )}
        </>
      )}
      <Dialog.Root
        open={Boolean(confirmation)}
        onOpenChange={(open) => {
          if (!open && !pending) setConfirmation(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="dialog-overlay" />
          <Dialog.Content className="dialog-content">
            <Dialog.Title>{confirmation?.title}</Dialog.Title>
            <Dialog.Description>{confirmation?.description}</Dialog.Description>
            {error && (
              <p className="notice error" role="alert">
                {message(error)}
              </p>
            )}
            <div className="form-actions">
              <button
                className="button primary"
                disabled={pending}
                onClick={() => confirmation && void run(confirmation.action)}
              >
                {t('Confirm')}
              </button>
              <Dialog.Close className="button secondary" disabled={pending}>
                {t('Cancel')}
              </Dialog.Close>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
