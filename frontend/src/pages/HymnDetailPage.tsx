/** Saved metadata, actual finalized usage/history, and Admin confirmations. */
import * as Dialog from '@radix-ui/react-dialog';
import { useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';

import { FloatingNotice } from '../components/FloatingNotice';
import { deleteHymn, setHymnActive, textFields } from '../api/library';
import { useSession } from '../features/auth/SessionProvider';
import { HymnSubmissionPanel } from '../features/hymns/HymnSubmissionPanel';
import { HymnMaterial } from '../features/hymns/HymnMaterial';
import { HymnMusicalSummary } from '../features/hymns/HymnMusicalSummary';
import { PlannerIcon } from '../features/masses/PlannerIcon';
import { CategoryChips } from '../features/hymns/HymnSummary';
import { useHymn, useRefreshLibrary } from '../features/hymns/queries';
import { UsageSummary } from '../features/hymns/UsageSummary';
import { hymnReturnContext } from '../features/masses/hymnReturnRoute';
import { HymnUsage } from '../features/hymns/HymnUsage';

const compactDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

export function HymnDetailPage() {
  const { id } = useParams();
  const { user } = useSession();
  const hymn = useHymn(id);
  const refresh = useRefreshLibrary();
  const navigate = useNavigate();
  const location = useLocation();
  const returnContext = hymnReturnContext(location.state);
  const massId = returnContext.returnToMassId;
  const massPath =
    typeof massId === 'number' && Number.isSafeInteger(massId) && massId > 0
      ? `/masses/${massId}`
      : null;
  const savedJustNow = location.state?.saved === true;
  useLayoutEffect(() => {
    if (savedJustNow) window.scrollTo({ top: 0, behavior: 'instant' });
  }, [location.key, savedJustNow]);
  const [action, setAction] = useState<'active' | 'delete' | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const actionTrigger = useRef<HTMLButtonElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  async function confirm() {
    if (!hymn.data) return;
    setPending(true);
    setFailure(null);
    try {
      if (action === 'delete') await deleteHymn(hymn.data.id);
      else await setHymnActive(hymn.data.id, !hymn.data.is_active);
      setAction(null);
      if (action === 'delete') {
        navigate('/hymns', { replace: true });
        await refresh();
      } else await refresh();
    } catch (error) {
      setFailure(error instanceof Error ? error.message : 'Unable to make this change.');
    } finally {
      setPending(false);
    }
  }
  if (hymn.isPending) return <p role="status">Loading hymn…</p>;
  if (hymn.error || !hymn.data)
    return (
      <section role="alert">
        <h1>Unable to open hymn</h1>
        <p>{hymn.error?.message}</p>
        <button className="button secondary" onClick={() => void hymn.refetch()}>
          Try again
        </button>
        <Link to={massPath ?? '/hymns'}>{massPath ? '← Back to Mass' : 'Return to library'}</Link>
      </section>
    );
  const saved = hymn.data;
  const published = (saved.publication_status ?? 'published') === 'published';
  const canEdit = published
    ? Boolean(user?.can_edit_hymns)
    : user?.id === saved.created_by || user?.role === 'Admin';
  const classifications = [
    ['Genres', saved.genres],
    ['Placements', saved.placements],
    ['Seasons', saved.seasons],
    ['Tags', saved.tags],
  ] as const;
  const operation =
    action === 'delete' ? 'Delete hymn' : saved.is_active ? 'Deactivate hymn' : 'Reactivate hymn';
  return (
    <>
      <Link
        className="text-button"
        state={returnContext}
        to={
          massPath ??
          (published ? '/hymns' : saved.created_by === user?.id ? '/hymns/mine' : '/choirs')
        }
      >
        {massPath
          ? '← Back to Mass'
          : published
            ? '← Hymn library'
            : saved.created_by === user?.id
              ? '← My hymns'
              : '← Choirs'}
      </Link>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Hymn detail</p>
          <h1 className="page-title" dir="auto">
            {saved.title}
          </h1>
          <p className="muted" dir="auto">
            {saved.language.name} · {saved.is_active ? 'Active' : 'Inactive'}
            {saved.is_polyphonic && ' · Polyphonic'}
          </p>
          <HymnMusicalSummary hymn={saved} />
        </div>
        {canEdit && (
          <Link
            className="button primary icon-button"
            to={`/hymns/${saved.id}/edit`}
            state={returnContext}
            aria-label="Edit hymn"
            title="Edit hymn"
          >
            <PlannerIcon name="edit" />
          </Link>
        )}
      </div>
      {savedJustNow && (
        <FloatingNotice
          dismiss={() => navigate(location.pathname, { replace: true, state: returnContext })}
        >
          Hymn saved.
        </FloatingNotice>
      )}
      {!saved.is_active && (
        <p className="notice">This hymn is inactive. Its saved information is retained.</p>
      )}
      <HymnSubmissionPanel key={`submission-${saved.id}-${saved.updated_at}`} hymn={saved} />
      <HymnMaterial key={`material-${saved.id}`} hymn={saved} />
      <section
        className="detail-section compact-classification"
        aria-labelledby="classification-title"
      >
        <h2 id="classification-title">Classification</h2>
        <dl>
          {classifications
            .filter(
              ([label, categories]) =>
                categories.length || (label === 'Seasons' && saved.is_season_neutral),
            )
            .map(([label, categories]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>
                  {label === 'Seasons' &&
                    saved.is_season_neutral &&
                    !saved.seasons.some((season) => season.slug === 'ordinary-time') && (
                      <span className="chip">Any season</span>
                    )}
                  {categories.length > 0 && <CategoryChips categories={categories} />}
                </dd>
              </div>
            ))}
        </dl>
      </section>
      {saved.is_polyphonic && (
        <section className="detail-section" aria-labelledby="voices-title">
          <h2 id="voices-title">Voices</h2>
          {saved.voices.length ? (
            <ul className="voice-list">
              {saved.voices.map((voice) => (
                <li className="chip" key={voice} dir="auto">
                  {voice}
                </li>
              ))}
            </ul>
          ) : (
            <p className="tiny">Voice names have not been added yet.</p>
          )}
        </section>
      )}
      <section className="detail-section" aria-labelledby="metadata-title">
        <h2 id="metadata-title">Details and references</h2>
        <div className="hymn-usage-metadata">
          <UsageSummary hymn={saved} dateFirst />
        </div>
        <dl className="detail-grid">
          {textFields
            .filter(
              ([name]) =>
                saved[name] &&
                !['sheet_music_url', 'lyrics', 'tempo', 'default_key'].includes(name),
            )
            .map(([name, label]) => (
              <div key={name} className={name === 'notes' ? 'full-width' : ''}>
                <dt>{label}</dt>
                <dd dir="auto" className={name === 'notes' ? 'preserve-lines' : ''}>
                  {saved[name] ? (
                    name.endsWith('_url') && /^https?:\/\//.test(saved[name]) ? (
                      <a
                        className="text-button"
                        href={saved[name]}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {saved[name]}
                      </a>
                    ) : (
                      saved[name]
                    )
                  ) : (
                    <span className="muted">Not provided</span>
                  )}
                </dd>
              </div>
            ))}
          {saved.estimated_duration_minutes && (
            <div>
              <dt>Estimated duration</dt>
              <dd>
                {saved.estimated_duration_minutes
                  ? `${saved.estimated_duration_minutes} minutes`
                  : 'Not provided'}
              </dd>
            </div>
          )}
        </dl>
        <dl className="hymn-timestamps">
          {[
            ['Added', saved.created_at],
            ['Edited', saved.updated_at],
          ].map(([label, timestamp]) => {
            const date = new Date(timestamp);
            return (
              <div key={label}>
                <dt>{label}</dt>
                <dd>
                  <time dateTime={timestamp} title={date.toLocaleString()}>
                    {compactDate.format(date)}
                  </time>
                </dd>
              </div>
            );
          })}
        </dl>
      </section>
      {published && <HymnUsage key={saved.id} id={saved.id} />}
      {(user?.role === 'Admin' || (!published && user?.id === saved.created_by)) && (
        <section
          className="admin-actions"
          aria-label={published ? 'Admin actions' : 'Private hymn actions'}
        >
          <h2>Manage this hymn</h2>
          <p className="muted">
            {published
              ? 'Deactivate to retain its information. Deletion permanently removes an unreferenced hymn.'
              : 'Deleting removes your private hymn and its PDF, and withdraws any pending approval request.'}
          </p>
          {user?.role === 'Admin' && (
            <button
              className="button secondary"
              onClick={(event) => {
                actionTrigger.current = event.currentTarget;
                setFailure(null);
                setAction('active');
              }}
            >
              {saved.is_active ? 'Deactivate hymn' : 'Reactivate hymn'}
            </button>
          )}
          <button
            className="button danger"
            onClick={(event) => {
              actionTrigger.current = event.currentTarget;
              setFailure(null);
              setAction('delete');
            }}
          >
            Delete hymn
          </button>
        </section>
      )}
      <Dialog.Root
        open={action !== null}
        onOpenChange={(open) => {
          if (!open && !pending) {
            setAction(null);
            setFailure(null);
          }
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="dialog-overlay" />
          <Dialog.Content
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              cancelButton.current?.focus();
            }}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              actionTrigger.current?.focus();
            }}
            className="dialog-content"
            onEscapeKeyDown={(event) => {
              if (pending) event.preventDefault();
            }}
            onPointerDownOutside={(event) => {
              if (pending) event.preventDefault();
            }}
          >
            <Dialog.Title>{operation}?</Dialog.Title>
            <Dialog.Description>
              {action === 'delete'
                ? 'This permanently removes the hymn. Referenced hymns cannot be deleted; deactivate them instead.'
                : 'Saved classifications are retained. You can change the active status again later.'}
            </Dialog.Description>
            {failure && (
              <p className="notice error" role="alert">
                {failure}
              </p>
            )}
            <div className="form-actions">
              <button
                className={`button ${action === 'delete' ? 'danger' : 'primary'}`}
                disabled={pending}
                onClick={() => void confirm()}
              >
                {pending ? 'Working…' : operation}
              </button>
              <Dialog.Close ref={cancelButton} className="button secondary" disabled={pending}>
                Cancel
              </Dialog.Close>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
