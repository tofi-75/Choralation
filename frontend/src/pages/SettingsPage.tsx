import { useLocale } from '../i18n/useLocale';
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
import { confirmWorkspaceExit } from '../components/workspaceExit';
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
  const pendingManagers = managerQueue.data?.count;
  const requested = params.get('tab');
  const tab =
    requested === 'account' ||
    requested === 'choir' ||
    (admin && ['manager-requests', 'operations'].includes(requested ?? ''))
      ? requested
      : admin
        ? 'classifications'
        : 'choir';
  const tabs = [
    { key: 'choir', label: 'Choir', url: '/settings?tab=choir' },
    { key: 'account', label: 'Account', url: '/settings?tab=account' },
    ...(admin
      ? [
          {
            key: 'manager-requests',
            label: t('Choirmaster requests{{value0}}', {
              value0: pendingManagers ? ` (${pendingManagers})` : '',
            }),
            url: '/settings?tab=manager-requests',
          },
          { key: 'classifications', label: 'Classifications', url: '/settings' },
          { key: 'operations', label: t('Backups & deployments'), url: '/settings?tab=operations' },
        ]
      : []),
  ];
  return (
    <div className="settings-page">
      <h1 className="page-title">{t('Settings')}</h1>
      <nav className="settings-tabs" aria-label={t('Settings tabs')}>
        {tabs.map(({ key, label, url }) => (
          <Link
            key={key}
            className={tab === key ? 'button primary' : 'button secondary'}
            to={url}
            aria-current={tab === key ? 'page' : undefined}
          >
            {message(label)}
          </Link>
        ))}
      </nav>
      {tab === 'operations' ? (
        <OperationsPanel />
      ) : tab === 'account' ? (
        <>
          <LanguageSelector />
          <MaintenanceEditor>
            <AccountPages mode="account" showLanguageSelector={false} />
          </MaintenanceEditor>
        </>
      ) : (
        <MaintenanceEditor>
          {tab === 'choir' ? (
            <ChoirPreference />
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
  const [choice, setChoice] = useState<number | null>(
    () => choirs.find((choir) => choir.id === current)?.id ?? null,
  );
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; error?: boolean } | null>(null);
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
              {choir.name}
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
  const confirm = useConfirmation();
  const [kind, setKind] = useState<CategoryKind>('genres');
  return (
    <>
      <p>
        {t(
          'Classifications are shared by every choir. Changes preserve existing hymn and Mass links.',
        )}
      </p>
      <nav className="settings-tabs" aria-label={t('Classification settings')}>
        {categoryKinds.map(([key, label]) => (
          <button
            key={key}
            className={`button ${kind === key ? 'primary' : 'secondary'}`}
            aria-pressed={kind === key}
            onClick={async () => {
              if (kind !== key && (await confirmWorkspaceExit(confirm))) setKind(key);
            }}
          >
            {key === 'mass-placements' ? t('Mass sections') : message(label)}
          </button>
        ))}
      </nav>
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
          disabled={pending || Boolean(order)}
          id="add-category"
          onClick={() => open(null)}
        >
          {t('Add category')}
        </button>
      </div>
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
      <div className="settings-filters">
        <label className="field">
          {t('Search categories')}
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <label className="field">
          {t('Status')}
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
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
              <small dir="auto">
                {row.name} · #{row.id}
              </small>
              <span className="tiny">{row.is_active ? t('Active') : t('Inactive')}</span>
              {row.description && <p dir="auto">{row.description}</p>}
            </div>
            <div className="settings-row-actions">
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
              <button
                className="button secondary"
                disabled={pending || Boolean(order)}
                aria-label={t('Edit {{value0}}', { value0: row.name })}
                onClick={() => open(row)}
              >
                {t('Edit')}
                <span className="sr-only"> {categoryName(row)}</span>
              </button>
              <button
                className="button secondary"
                disabled={pending || Boolean(order)}
                onClick={() => {
                  setError('');
                  focusTarget.current = document.activeElement as HTMLElement;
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
                onClick={() => {
                  setError('');
                  focusTarget.current = document.activeElement as HTMLElement;
                  setAction({ row, type: 'delete' });
                }}
              >
                {t('Delete')}
                <span className="sr-only"> {categoryName(row)}</span>
              </button>
            </div>
          </li>
        ))}
      </ol>
      {!query.isPending && !visible.length && <p>{t('No categories match these filters.')}</p>}
      {order && (
        <div className="form-actions">
          <button
            className="button primary"
            disabled={pending}
            onClick={() => void run(() => reorderCategories(kind, order.rows, order.ids))}
          >
            {t('Save order')}
          </button>
          <button className="button secondary" disabled={pending} onClick={() => setOrder(null)}>
            {t('Discard order changes')}
          </button>
        </div>
      )}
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
