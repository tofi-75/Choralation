import { useLocale } from '../../i18n/useLocale';
import { choirName } from '../../i18n/choirs';
import { t, message } from '../../i18n/core';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ApiError } from '../../api/client';
import type { Hymn } from '../../api/library';
import { reviewHymn, submitHymn } from '../../api/library';
import { FloatingNotice } from '../../components/FloatingNotice';
import { useSession } from '../auth/SessionProvider';
import { useChoir } from '../choirs/ChoirProvider';
import { useRefreshLibrary } from './queries';

export function HymnSubmissionPanel({ hymn }: { hymn: Hymn }) {
  useLocale();
  const { user } = useSession();
  const { active, choirs } = useChoir();
  const refresh = useRefreshLibrary();
  const navigate = useNavigate();
  const [choir, setChoir] = useState(String(active?.id ?? choirs[0]?.id ?? ''));
  const [note, setNote] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  if ((hymn.publication_status ?? 'published') === 'published') return null;
  async function run(action: () => Promise<unknown>) {
    setPending(true);
    setError('');
    try {
      await action();
      await refresh();
    } catch (failure) {
      setError(
        failure instanceof ApiError
          ? [
              failure.message,
              ...Object.values(failure.fields)
                .flat()
                .filter((value) => typeof value === 'string'),
            ].join(' ')
          : failure instanceof Error
            ? failure.message
            : t('Unable to complete this action.'),
      );
    } finally {
      setPending(false);
    }
  }
  const owner = user?.id === hymn.created_by;
  return (
    <section className="form-section" aria-label={t('Hymn publication')}>
      <h2>
        {hymn.publication_status === 'pending'
          ? t('Awaiting planner approval')
          : hymn.publication_status === 'declined'
            ? t('Changes requested')
            : t('Private hymn')}
      </h2>
      <p>
        {t(
          'This hymn is not in the shared library or Mass pickers. Approval publishes its metadata, lyrics and PDF to all signed-in users and makes it available to all choirs.',
        )}
      </p>
      {hymn.submission?.choir_name && (
        <p>
          {t('Submitted to')}{' '}
          {choirName({
            name: hymn.submission.choir_name,
            name_ar: hymn.submission.choir_name_ar ?? undefined,
          })}
          .
        </p>
      )}
      {hymn.submission?.note && (
        <p className="notice preserve-lines" dir="auto">
          {t('Reviewer feedback:')} {hymn.submission.note}
        </p>
      )}
      {owner &&
        hymn.publication_status !== 'pending' &&
        (choirs.length ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void run(() => submitHymn(hymn, Number(choir)));
            }}
          >
            <label className="field">
              {t('Choir for approval')}
              <select required value={choir} onChange={(event) => setChoir(event.target.value)}>
                <option value="">{t('Choose a choir')}</option>
                {choirs.map((row) => (
                  <option key={row.id} value={row.id}>
                    {choirName(row)}
                  </option>
                ))}
              </select>
            </label>
            <button className="button primary" disabled={pending}>
              {t('Request planner approval')}
            </button>
          </form>
        ) : (
          <p>
            <Link to="/choirs/join">{t('Join a choir')}</Link>{' '}
            {t('to request planner approval. Your private hymn is saved.')}
          </p>
        ))}
      {owner && hymn.publication_status === 'pending' && (
        <p>
          {t(
            'Editing this hymn withdraws the pending version. Submit it again after saving your changes.',
          )}
        </p>
      )}
      {hymn.submission?.can_review && (
        <div>
          <label className="field">
            {t('Feedback (optional)')}
            <textarea
              value={note}
              maxLength={1000}
              rows={3}
              onChange={(event) => setNote(event.target.value)}
            />
          </label>
          <div className="form-actions">
            <button
              className="button primary"
              disabled={pending}
              onClick={() =>
                void run(async () => {
                  await reviewHymn(hymn, 'approve', note);
                  navigate('/choirs', { state: { hymnReview: 'approved' } });
                })
              }
            >
              {t('Approve and publish')}
            </button>
            <button
              className="button secondary"
              disabled={pending}
              onClick={() =>
                void run(async () => {
                  await reviewHymn(hymn, 'decline', note);
                  navigate('/choirs', { state: { hymnReview: 'declined' } });
                })
              }
            >
              {t('Request changes')}
            </button>
          </div>
        </div>
      )}
      {error && (
        <FloatingNotice error dismiss={() => setError('')}>
          {message(error)}
        </FloatingNotice>
      )}
    </section>
  );
}
