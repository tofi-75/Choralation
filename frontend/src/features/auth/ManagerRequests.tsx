import { useLocale } from '../../i18n/useLocale';
import { t, message, formatDate } from '../../i18n/core';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { setChoirCreationPermission } from '../../api/auth';
import { decideManagerRequest, fetchManagerRequests } from '../../api/managerRequests';
import type { ManagerDecision } from '../../api/managerRequests';
import { useConfirmation } from '../../components/ConfirmationProvider';
import { FloatingNotice } from '../../components/FloatingNotice';

export function useManagerQueue(page: number, enabled = true) {
  return useQuery({
    queryKey: ['manager-requests', page],
    queryFn: () => fetchManagerRequests(page),
    enabled,
  });
}

type Action =
  | { type: 'decision'; id: number; status: ManagerDecision }
  | { type: 'manual'; username: string; allow: boolean };

export function ManagerRequests() {
  useLocale();
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState('');
  const client = useQueryClient();
  const confirm = useConfirmation();
  const queue = useManagerQueue(page);
  const refresh = async () => {
    setPage(1);
    await client.invalidateQueries({ queryKey: ['manager-requests'] });
  };
  const mutation = useMutation({
    mutationFn: async (action: Action) => {
      if (action.type === 'decision') {
        await decideManagerRequest(action.id, action.status);
        return action.status === 'approved'
          ? t('Choirmaster access approved.')
          : t('Choirmaster request declined.');
      }
      const result = await setChoirCreationPermission(action.username, action.allow);
      return result.detail;
    },
    onSuccess: async (message) => {
      await refresh();
      setNotice(message);
    },
    onError: refresh,
  });

  return (
    <>
      <section className="form-section" aria-labelledby="manager-requests-heading">
        <div className="section-heading">
          <h2 id="manager-requests-heading">{t('Choirmaster requests')}</h2>
          <button
            className="text-button"
            disabled={queue.isFetching || mutation.isPending}
            onClick={() => void refresh()}
          >
            {t('Refresh requests')}
          </button>
        </div>
        {queue.isPending && <p role="status">{t('Loading requests…')}</p>}
        {queue.error && <p role="alert">{message(queue.error.message)}</p>}
        {queue.data && (
          <p role="status">
            {queue.data.count === 0
              ? t('No pending requests.')
              : t('{{count}} pending', { count: queue.data.count })}
          </p>
        )}
        {Boolean(queue.data?.results.length) && (
          <ul className="choir-list">
            {queue.data?.results.map((item) => (
              <li className="member-row" key={item.id}>
                <div>
                  <strong dir="auto">{item.username}</strong>
                  <p className="tiny">
                    <time dateTime={item.requested_at}>
                      {formatDate(new Date(item.requested_at))}
                    </time>
                  </p>
                </div>
                <div className="form-actions">
                  {(['approved', 'declined'] as const).map((status) => {
                    const label = status === 'approved' ? 'Approve' : 'Decline';
                    return (
                      <button
                        key={status}
                        className={`button ${status === 'approved' ? 'primary' : 'secondary'}`}
                        aria-label={t('{{value0}} Choirmaster request from {{value1}}', {
                          value0: message(label),
                          value1: item.username,
                        })}
                        disabled={mutation.isPending}
                        onClick={async () => {
                          if (
                            await confirm(
                              t('{{value0}} the Choirmaster request from {{value1}}?', {
                                value0: message(label),
                                value1: item.username,
                              }),
                              label,
                            )
                          ) {
                            setNotice('');
                            mutation.mutate({ type: 'decision', id: item.id, status });
                          }
                        }}
                      >
                        {message(label)}
                      </button>
                    );
                  })}
                </div>
              </li>
            ))}
          </ul>
        )}
        {(page > 1 || queue.data?.next) && (
          <nav className="form-actions" aria-label={t('Choirmaster request pages')}>
            <button
              className="button secondary"
              disabled={page === 1 || mutation.isPending}
              onClick={() => setPage(page - 1)}
            >
              {t('Previous')}
            </button>
            <span>
              {t('Page')} {page}
            </span>
            <button
              className="button secondary"
              disabled={!queue.data?.next || mutation.isPending}
              onClick={() => setPage(page + 1)}
            >
              {t('Next')}
            </button>
          </nav>
        )}
      </section>
      <details className="form-section">
        <summary>{t('Manual access')}</summary>
        <form
          className="form-grid"
          onSubmit={async (event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            const username = String(data.get('username')).trim();
            const allow = data.has('can_create_choirs');
            if (
              !username ||
              !(await confirm(
                t('{{value0}} Choirmaster access for {{value1}}?', {
                  value0: message(allow ? 'Grant' : 'Revoke'),
                  value1: username,
                }),
                t('Update permission'),
              ))
            )
              return;
            setNotice('');
            mutation.mutate({ type: 'manual', username, allow });
          }}
        >
          <label className="field">
            {t('Username')}
            <input name="username" required maxLength={150} />
          </label>
          <label className="checkbox-choice">
            <input name="can_create_choirs" type="checkbox" />
            {t('Can create choirs')}
          </label>
          <button className="button secondary" disabled={mutation.isPending}>
            {t('Update permission')}
          </button>
        </form>
      </details>
      {notice && <FloatingNotice dismiss={() => setNotice('')}>{message(notice)}</FloatingNotice>}
      {mutation.error && (
        <FloatingNotice error dismiss={mutation.reset}>
          {message(mutation.error.message)}
        </FloatingNotice>
      )}
    </>
  );
}
