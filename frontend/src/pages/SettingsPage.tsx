import { useLocale } from '../i18n/useLocale';
import { choirName } from '../i18n/choirs';
import { t, message } from '../i18n/core';
import { categoryName, categoryMatches } from '../i18n/categories';
import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { setDefaultChoir } from '../api/auth';
import type { User } from '../api/auth';
import { useChoir } from '../features/choirs/ChoirProvider';
import { AccountPages } from './AccountPages';
import { LanguageSelector } from '../components/LanguageSelector';
import { useConfirmation } from '../components/ConfirmationProvider';
import { FloatingNotice } from '../components/FloatingNotice';
import * as Dialog from '@radix-ui/react-dialog';
import { categoryKinds } from '../api/library';
import type { Category, CategoryKind } from '../api/library';
import {
  categoryImpact,
  listCategories,
  saveCategory,
  deactivateCategory,
  deleteCategory,
  reorderCategories,
  settingsError,
} from '../api/settings';
import { useSession } from '../features/auth/SessionProvider';
import { ManagerRequests, useManagerQueue } from '../features/auth/ManagerRequests';
import { useUnsavedSettings } from '../components/useUnsavedSettings';
import { MaintenanceEditor, OperationsPanel } from '../components/Maintenance';

export function SettingsPage() {
  useLocale();
  const { user } = useSession();
  const [params] = useSearchParams();
  const admin = user?.role === 'Admin';
  const managerQueue = useManagerQueue(1, admin);
  const requested = params.get('tab') === 'choir' ? 'preferences' : params.get('tab');
  const personal = [
    {
      key: 'account',
      label: 'Account & security',
      description: 'Manage your account and password.',
    },
    {
      key: 'preferences',
      label: 'Preferences',
      description: 'Language and the choir you open by default.',
    },
  ];
  const administration = [
    {
      key: 'classifications',
      label: 'Hymn categories',
      description: 'Organize the shared hymn library.',
    },
    {
      key: 'manager-requests',
      label: 'Choirmaster requests',
      description: 'Review requests to create choirs.',
    },
    {
      key: 'operations',
      label: 'Backups & deployments',
      description: 'Backup freshness and deployment status.',
    },
  ];
  const entries = [...personal, ...(admin ? administration : [])];
  const selected = entries.find((entry) => entry.key === requested);
  const tab = selected?.key;
  function group(label: string, rows: typeof personal) {
    return (
      <section className="settings-group" aria-label={message(label)}>
        <h2>{message(label)}</h2>
        <nav aria-label={message(label)}>
          {rows.map((entry) => (
            <Link
              className="settings-entry"
              key={entry.key}
              aria-label={message(entry.label)}
              to={'/settings?tab=' + entry.key}
            >
              <span>
                <strong>{message(entry.label)}</strong>
                <small>{message(entry.description)}</small>
              </span>
              {entry.key === 'manager-requests' && Boolean(managerQueue.data?.count) && (
                <span className="choir-badge">{managerQueue.data?.count}</span>
              )}
              <span className="directional-chevron" aria-hidden="true">
                ›
              </span>
            </Link>
          ))}
        </nav>
      </section>
    );
  }
  return (
    <div
      className={`settings-page ${tab === 'account' || tab === 'preferences' ? 'settings-personal' : ''}`}
    >
      {selected && (
        <Link className="settings-back text-button" to="/settings">
          <span className="directional-chevron" aria-hidden="true">
            ‹
          </span>{' '}
          {t('Back to Settings')}
        </Link>
      )}
      <h1 className="page-title">{selected ? message(selected.label) : t('Settings')}</h1>
      <p className="muted">
        {selected ? message(selected.description) : t('Choose what you want to manage.')}
      </p>
      {!selected ? (
        <div className={`settings-home ${admin ? '' : 'settings-home-personal'}`}>
          {group('Personal', personal)}
          {admin && group('Administration', administration)}
        </div>
      ) : tab === 'operations' ? (
        <OperationsPanel />
      ) : tab === 'preferences' ? (
        <>
          <section className="form-section">
            <LanguageSelector />
          </section>
          <MaintenanceEditor>
            <ChoirPreference />
          </MaintenanceEditor>
        </>
      ) : (
        <MaintenanceEditor>
          {tab === 'account' ? (
            <AccountPages mode="account" showLanguageSelector={false} />
          ) : tab === 'manager-requests' ? (
            <ManagerRequests />
          ) : (
            <Classifications />
          )}
        </MaintenanceEditor>
      )}
    </div>
  );
}

function ChoirPreference() {
  useLocale();
  const { user } = useSession();
  const { choirs } = useChoir();
  const client = useQueryClient();
  const current = user?.default_choir_id ?? null;
  const [choice, setChoice] = useState<number | null>(current);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; error?: boolean } | null>(null);
  useUnsavedSettings(choice !== current && !pending);
  return (
    <form
      className="form-section form-grid"
      aria-label={t('Choir preferences')}
      onSubmit={async (event) => {
        event.preventDefault();
        if (pending || choice === current) return;
        setPending(true);
        try {
          const saved = await setDefaultChoir(choice);
          await client.cancelQueries({ queryKey: ['session'] });
          client.setQueryData<User | null>(['session'], (identity) =>
            identity?.id === saved.id
              ? { ...identity, default_choir_id: saved.default_choir_id }
              : identity,
          );
          setFeedback({ message: t('Default choir saved.') });
        } catch (error) {
          setFeedback({ message: settingsError(error), error: true });
        } finally {
          setPending(false);
        }
      }}
    >
      <label className="field">
        {t('Default choir')}
        <select
          value={choice ?? ''}
          disabled={pending}
          onChange={(event) => setChoice(event.target.value ? Number(event.target.value) : null)}
        >
          <option value="">{t('No preference')}</option>
          {choirs.map((choir) => (
            <option key={choir.id} value={choir.id}>
              {choirName(choir)}
            </option>
          ))}
        </select>
      </label>
      <p className="muted full-width">
        {t('Used when you open the workspace in a tab without an active choir selection.')}
      </p>
      <div className="form-actions">
        <button className="button primary" disabled={pending || choice === current}>
          {t('Save default choir')}
        </button>
      </div>
      {feedback && (
        <FloatingNotice error={feedback.error} dismiss={() => setFeedback(null)}>
          {message(feedback.message)}
        </FloatingNotice>
      )}
    </form>
  );
}

function Classifications() {
  useLocale();
  const [params, setParams] = useSearchParams();
  const kind = categoryKinds.find(([key]) => key === params.get('kind'))?.[0] ?? 'genres';
  return (
    <>
      <p className="tiny">
        {t(
          'Classifications are shared by every choir. Changes preserve existing hymn and Mass links.',
        )}
      </p>
      <label className="field category-type">
        {t('Category type')}
        <select
          value={kind}
          onChange={(event) => {
            const next = new URLSearchParams(params);
            next.set('kind', event.target.value);
            setParams(next);
          }}
        >
          {categoryKinds.map(([key, label]) => (
            <option key={key} value={key}>
              {key === 'mass-placements' ? t('Mass sections') : message(label)}
            </option>
          ))}
        </select>
      </label>
      <CategoryManager key={kind} kind={kind} />
    </>
  );
}

function CategoryManager({ kind }: { kind: CategoryKind }) {
  useLocale();
  const confirm = useConfirmation();
  const client = useQueryClient();
  const focusTarget = useRef<HTMLElement | null>(null);
  const query = useQuery({
    queryKey: ['category-settings', kind],
    queryFn: () => listCategories(kind),
    refetchOnWindowFocus: false,
  });
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [edit, setEdit] = useState<Category | null | undefined>();
  const [name, setName] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [description, setDescription] = useState('');
  const [action, setAction] = useState<{ row: Category; type: 'toggle' | 'delete' } | null>(null);
  const [order, setOrder] = useState<{ rows: Category[]; ids: number[] } | null>(null);
  const [reordering, setReordering] = useState(false);
  const [details, setDetails] = useState<Category | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const dirty =
    order !== null ||
    (edit !== undefined &&
      (name !== (edit?.name ?? '') ||
        nameEn !== (edit?.name_en ?? '') ||
        nameAr !== (edit?.name_ar ?? '') ||
        description !== (edit?.description ?? '')));
  useUnsavedSettings(dirty);
  const impact = useQuery({
    queryKey: ['category-impact', kind, action?.row.id],
    queryFn: () => categoryImpact(kind, action!.row.id),
    enabled: action !== null,
    refetchOnWindowFocus: false,
  });
  async function refresh() {
    await client.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'session' });
  }
  async function run(work: () => Promise<unknown>) {
    setPending(true);
    setError('');
    setNotice('');
    try {
      await work();
      await refresh();
      setEdit(undefined);
      setAction(null);
      setOrder(null);
      setReordering(false);
      setNotice(t('Settings saved.'));
    } catch (e) {
      setError(settingsError(e));
    } finally {
      setPending(false);
    }
  }
  function open(row: Category | null) {
    focusTarget.current = document.activeElement as HTMLElement;
    setEdit(row);
    setName(row?.name ?? '');
    setNameEn(row?.name_en ?? '');
    setNameAr(row?.name_ar ?? '');
    setDescription(row?.description ?? '');
    setError('');
  }
  async function close() {
    if (
      !pending &&
      (!dirty || (await confirm(t('Discard your unsaved settings changes?'), t('Discard changes'))))
    ) {
      setEdit(undefined);
      setError('');
    }
  }
  const rows = order
    ? order.ids.map((id) => order.rows.find((r) => r.id === id)!)
    : (query.data ?? []);
  const visible = rows.filter(
    (r) =>
      (filter === 'all' || r.is_active === (filter === 'active')) && categoryMatches(r, search),
  );
  const filtered = Boolean(search.trim()) || filter !== 'all';
  function move(id: number, by: number) {
    const base = order ?? { rows: [...rows], ids: rows.map((r) => r.id) };
    const ids = [...base.ids];
    const pos = ids.indexOf(id);
    [ids[pos], ids[pos + by]] = [ids[pos + by], ids[pos]];
    setOrder({ ...base, ids });
  }
  const total = Object.values(impact.data?.reference_counts ?? {}).reduce((a, b) => a + b, 0);
  return (
    <section className="form-section settings-manager" aria-label={t('Category manager')}>
      <div className="section-heading">
        <h2>
          {kind === 'mass-placements'
            ? t('Mass sections')
            : message(categoryKinds.find(([k]) => k === kind)?.[1])}
        </h2>
        <button
          className="button primary"
          disabled={pending || reordering}
          id="add-category"
          onClick={() => open(null)}
        >
          {t('Add category')}
        </button>
      </div>
      <div className="form-actions category-tools">
        <button
          className="button secondary"
          disabled={pending || filtered || reordering || !rows.length}
          onClick={() => setReordering(true)}
        >
          {t('Reorder')}
        </button>
        <button
          className="button secondary"
          disabled={pending}
          onClick={async () => {
            if (
              !dirty ||
              (await confirm(
                t('Reloading discards unsaved settings changes. Continue?'),
                t('Reload settings'),
              ))
            ) {
              setEdit(undefined);
              setAction(null);
              setOrder(null);
              setError('');
              void query.refetch();
            }
          }}
        >
          {t('Refresh categories')}
        </button>
      </div>
      <div className="settings-filters">
        <label className="field">
          {t('Search categories')}
          <input
            type="search"
            disabled={reordering}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label className="field">
          {t('Status')}
          <select disabled={reordering} value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">{t('All')}</option>
            <option value="active">{t('Active')}</option>
            <option value="inactive">{t('Inactive')}</option>
          </select>
        </label>
      </div>
      {query.isPending && <p role="status">{t('Loading categories…')}</p>}
      {query.error && (
        <p role="alert">
          {message(query.error.message)}{' '}
          <button onClick={() => void query.refetch()}>{t('Retry')}</button>
        </p>
      )}
      {notice && (
        <FloatingNotice dismiss={() => setNotice('')} returnFocus={focusTarget.current}>
          {message(notice)}
        </FloatingNotice>
      )}
      {error && edit === undefined && !action && (
        <FloatingNotice error dismiss={() => setError('')}>
          {message(error)}
        </FloatingNotice>
      )}
      {filtered && (
        <p className="tiny">{t('Clear search and choose All to change category order.')}</p>
      )}
      <ol className="settings-list">
        {visible.map((row) => (
          <li key={row.id} className="settings-row">
            <div className="settings-row-text">
              <strong dir="auto">{categoryName(row)}</strong>
              <span className="tiny">{row.is_active ? t('Active') : t('Inactive')}</span>
              {row.description && <p dir="auto">{row.description}</p>}
            </div>
            <div className="settings-row-actions">
              {reordering ? (
                <>
                  <button
                    className="button secondary"
                    aria-label={t('Move {{value0}} up', { value0: row.name })}
                    disabled={pending || filtered || rows[0]?.id === row.id}
                    onClick={() => move(row.id, -1)}
                  >
                    ↑
                  </button>
                  <button
                    className="button secondary"
                    aria-label={t('Move {{value0}} down', { value0: row.name })}
                    disabled={pending || filtered || rows.at(-1)?.id === row.id}
                    onClick={() => move(row.id, 1)}
                  >
                    ↓
                  </button>
                </>
              ) : (
                <>
                  <button
                    className="button secondary"
                    disabled={pending}
                    aria-label={t('Edit {{value0}}', { value0: row.name })}
                    onClick={() => open(row)}
                  >
                    {t('Edit')}
                    <span className="sr-only"> {categoryName(row)}</span>
                  </button>
                  <details
                    className="category-more"
                    onBlur={(event) => {
                      if (!event.currentTarget.contains(event.relatedTarget))
                        event.currentTarget.open = false;
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Escape') {
                        event.currentTarget.open = false;
                        event.currentTarget.querySelector('summary')?.focus();
                        event.stopPropagation();
                      }
                    }}
                  >
                    <summary className="button secondary">
                      {t('More')}
                      <span className="sr-only"> {categoryName(row)}</span>
                    </summary>
                    <div className="category-more-panel">
                      <button
                        type="button"
                        className="button secondary"
                        onClick={(event) => {
                          event.currentTarget.closest('details')?.removeAttribute('open');
                          focusTarget.current =
                            event.currentTarget.closest('details')?.querySelector('summary') ??
                            null;
                          setDetails(row);
                        }}
                      >
                        {t('Details')}
                      </button>
                      <button
                        className="button secondary"
                        disabled={pending || Boolean(order)}
                        onClick={(event) => {
                          setError('');
                          const menu = event.currentTarget.closest('details');
                          focusTarget.current =
                            menu?.querySelector('summary') ?? event.currentTarget;
                          if (menu) menu.open = false;
                          setAction({ row, type: 'toggle' });
                        }}
                      >
                        {row.is_active ? t('Deactivate') : t('Activate')}
                        <span className="sr-only"> {categoryName(row)}</span>
                      </button>
                      <button
                        className="button secondary danger"
                        aria-label={t('Delete {{value0}}', { value0: row.name })}
                        disabled={pending || Boolean(order)}
                        onClick={(event) => {
                          setError('');
                          const menu = event.currentTarget.closest('details');
                          focusTarget.current =
                            menu?.querySelector('summary') ?? event.currentTarget;
                          if (menu) menu.open = false;
                          setAction({ row, type: 'delete' });
                        }}
                      >
                        {t('Delete')}
                        <span className="sr-only"> {categoryName(row)}</span>
                      </button>
                    </div>
                  </details>
                </>
              )}
            </div>
          </li>
        ))}
      </ol>
      {!query.isPending && !visible.length && <p>{t('No categories match these filters.')}</p>}
      {reordering && (
        <div className="form-actions">
          <button
            className="button primary"
            disabled={pending || !order}
            onClick={() => order && void run(() => reorderCategories(kind, order.rows, order.ids))}
          >
            {t('Save order')}
          </button>
          <button
            className="button secondary"
            disabled={pending}
            onClick={() => {
              setOrder(null);
              setReordering(false);
            }}
          >
            {t('Discard order changes')}
          </button>
        </div>
      )}
      <Dialog.Root
        open={Boolean(details)}
        onOpenChange={(open) => {
          if (!open) setDetails(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="dialog-overlay" />
          <Dialog.Content
            className="dialog-content settings-dialog"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              focusTarget.current?.focus();
            }}
          >
            <Dialog.Title>{t('Details')}</Dialog.Title>
            <Dialog.Description dir="auto">
              {details?.name} · #{details?.id}
            </Dialog.Description>
            {details?.description && <p dir="auto">{details.description}</p>}
            <Dialog.Close className="button secondary">{t('Cancel')}</Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <Dialog.Root
        open={edit !== undefined}
        onOpenChange={(open) => {
          if (!open) close();
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="dialog-overlay" />
          <Dialog.Content
            className="dialog-content settings-dialog"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              (focusTarget.current?.isConnected
                ? focusTarget.current
                : document.getElementById('add-category')
              )?.focus();
            }}
            aria-describedby="category-edit-description"
          >
            <Dialog.Title>{edit ? t('Edit category') : t('Add category')}</Dialog.Title>
            <Dialog.Description id="category-edit-description">
              {t(
                'Update shared classification details. Saved links and history keep their existing IDs.',
              )}
            </Dialog.Description>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void run(() =>
                  saveCategory(kind, edit ?? null, {
                    name: name.trim(),
                    name_en: nameEn.trim() || null,
                    name_ar: nameAr.trim() || null,
                    description: description.trim(),
                  }),
                );
              }}
            >
              <label className="field">
                {t('Name')}{' '}
                <span className="required-marker" aria-hidden="true">
                  *
                </span>
                <input
                  required
                  maxLength={150}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <label className="field">
                {t('English display name')}
                <input
                  maxLength={150}
                  dir="ltr"
                  value={nameEn}
                  onChange={(event) => setNameEn(event.target.value)}
                />
              </label>
              <label className="field">
                {t('Arabic display name')}
                <input
                  maxLength={150}
                  dir="rtl"
                  value={nameAr}
                  onChange={(event) => setNameAr(event.target.value)}
                />
              </label>
              <p className="tiny">{t('Leave a display name blank to use the original name.')}</p>
              <label className="field">
                {t('Description')}
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </label>
              {error && (
                <p role="alert" className="notice error">
                  {message(error)}
                </p>
              )}
              <div className="form-actions">
                <button className="button primary" disabled={pending || !name.trim()}>
                  {t('Save category')}
                </button>
                <button
                  type="button"
                  className="button secondary"
                  disabled={pending}
                  onClick={close}
                >
                  {t('Cancel')}
                </button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <Dialog.Root
        open={action !== null}
        onOpenChange={(open) => {
          if (!open && !pending) setAction(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="dialog-overlay" />
          <Dialog.Content
            className="dialog-content settings-dialog"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              (focusTarget.current?.isConnected
                ? focusTarget.current
                : document.getElementById('add-category')
              )?.focus();
            }}
          >
            <Dialog.Title>
              {action?.type === 'delete'
                ? t('Delete category?')
                : action?.row.is_active
                  ? t('Deactivate category?')
                  : t('Activate category?')}
            </Dialog.Title>
            <Dialog.Description>
              {t(
                'Existing hymn and program links are preserved when a category is deactivated. Deletion is available only for unreferenced categories.',
              )}
            </Dialog.Description>
            <p>
              <strong dir="auto">{categoryName(action?.row)}</strong>
            </p>
            {impact.isPending ? (
              <p role="status">{t('Checking references…')}</p>
            ) : impact.error ? (
              <p role="alert">
                {t('Unable to check references.')}{' '}
                <button onClick={() => void impact.refetch()}>{t('Retry')}</button>
              </p>
            ) : (
              <>
                <dl className="settings-impact">
                  {Object.entries(impact.data?.reference_counts ?? {}).map(([key, count]) => (
                    <div key={key}>
                      <dt>{message(key.replaceAll('_', ' '))}</dt>
                      <dd>{count}</dd>
                    </div>
                  ))}
                </dl>
                {total > 0 && (
                  <p className="notice">
                    {t(
                      'This category has {{count}} links. Use deactivation to preserve those records.',
                      { count: total },
                    )}
                  </p>
                )}
              </>
            )}
            {error && (
              <p className="notice error" role="alert">
                {message(error)}
              </p>
            )}
            <div className="form-actions">
              <button
                className="button primary"
                disabled={
                  pending ||
                  !impact.data ||
                  Boolean(impact.error) ||
                  (action?.type === 'delete' && total > 0)
                }
                onClick={() =>
                  action &&
                  void run(() =>
                    action.type === 'delete'
                      ? deleteCategory(kind, action.row)
                      : deactivateCategory(kind, action.row),
                  )
                }
              >
                {action?.type === 'delete'
                  ? t('Confirm delete')
                  : action?.row.is_active
                    ? t('Confirm deactivation')
                    : t('Confirm activation')}
              </button>
              <button
                className="button secondary"
                disabled={pending}
                onClick={() => setAction(null)}
              >
                {t('Cancel')}
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </section>
  );
}
