import { useLocale } from '../../i18n/useLocale';
import { choirReferenceName } from '../../i18n/choirs';
import { t } from '../../i18n/core';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { fetchPendingRequests } from '../../api/choirs';

export function ChoirJoinRequests({
  pending,
  onDecision,
}: {
  pending: boolean;
  onDecision: (choir: number, id: number, status: 'approved' | 'declined') => Promise<void>;
}) {
  useLocale();
  const [page, setPage] = useState(1);
  const requests = useQuery({
    queryKey: ['choir-join-requests', page],
    queryFn: () => fetchPendingRequests(page),
    refetchInterval: 60_000,
  });
  return (
    <section className="detail-section" aria-labelledby="join-requests-heading">
      <div className="section-heading">
        <h2 id="join-requests-heading">
          {t('Join requests')}
          {requests.data ? t(' ({{value0}})', { value0: requests.data.count }) : ''}
        </h2>
        <button
          className="text-button"
          disabled={pending || requests.isFetching}
          onClick={() => void requests.refetch()}
        >
          {t('Refresh requests')}
        </button>
      </div>
      {requests.isPending && <p role="status">{t('Loading join requests…')}</p>}
      {requests.error && (
        <p role="alert">{t('Unable to load join requests. Please refresh or try again.')}</p>
      )}
      {requests.data?.count === 0 && <p className="muted">{t('No pending join requests.')}</p>}
      <ul className="choir-list">
        {requests.data?.results.map((request) => (
          <li className="member-row" key={request.id}>
            <span>
              <strong>{request.username}</strong>
              <br />
              <Link to={`/choirs/${request.choir_id}`}>{choirReferenceName(request)}</Link>
            </span>
            <div className="form-actions">
              {(['approved', 'declined'] as const).map((status) => (
                <button
                  key={status}
                  className={`button ${status === 'approved' ? 'primary' : 'secondary'}`}
                  disabled={pending}
                  aria-label={t('{{value0}} {{value1}} for {{value2}}', {
                    value0: status === 'approved' ? 'Approve' : 'Decline',
                    value1: request.username,
                    value2: choirReferenceName(request),
                  })}
                  onClick={() => {
                    void onDecision(request.choir_id, request.id, status).then(() => setPage(1));
                  }}
                >
                  {status === 'approved' ? t('Approve') : t('Decline')}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
      {(page > 1 || requests.data?.next) && (
        <nav className="form-actions" aria-label={t('Join request pages')}>
          <button
            className="button secondary"
            disabled={page === 1 || pending}
            onClick={() => setPage((value) => value - 1)}
          >
            {t('Previous')}
          </button>
          <span>
            {t('Page')} {page}
          </span>
          <button
            className="button secondary"
            disabled={!requests.data?.next || pending}
            onClick={() => setPage((value) => value + 1)}
          >
            {t('Next')}
          </button>
        </nav>
      )}
    </section>
  );
}
