import { useLocale } from '../i18n/useLocale';
import { t, message, formatDate } from '../i18n/core';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getOperations } from '../api/operations';
import { setEditingPaused, useEditingPaused } from '../api/maintenance';

export function useOperations() {
  return useQuery({
    queryKey: ['operations'],
    queryFn: getOperations,
    retry: false,
    refetchInterval: 30_000,
    staleTime: 10_000,
  });
}

export function MaintenanceBanner() {
  useLocale();
  const query = useOperations();
  const paused = useEditingPaused();
  const wasPaused = useRef(false);
  const [resumed, setResumed] = useState(false);
  useEffect(() => {
    if (query.data) {
      setEditingPaused(query.data.read_only);
    }
  }, [query.data]);
  useEffect(() => {
    if (wasPaused.current && !paused) setResumed(true);
    wasPaused.current = paused;
  }, [paused]);
  useEffect(() => () => setEditingPaused(false), []);
  if (!paused && !resumed) return null;
  return (
    <aside className="notice maintenance-banner" role="status" aria-live="polite">
      <p>
        {paused
          ? t(
              'Editing is temporarily paused for a backup or update. You can keep reading. Your unsaved changes stay on this page.',
            )
          : t('Editing is available again. Retry any unsaved changes when you are ready.')}
      </p>
      <button
        type="button"
        className="button secondary"
        onClick={() => {
          if (paused) void query.refetch();
          else setResumed(false);
        }}
      >
        {paused ? t('Check again') : t('Close message')}
      </button>
    </aside>
  );
}

/** Disabled fieldsets retain controlled values and avoid remounting working copies. */
export function MaintenanceEditor({ children }: { children: ReactNode }) {
  useLocale();
  const paused = useEditingPaused();
  return (
    <fieldset className="maintenance-editor" disabled={paused}>
      {children}
    </fieldset>
  );
}

export function OperationsPanel() {
  useLocale();
  const query = useOperations();
  const admin = query.data?.admin;
  return (
    <section className="form-section" aria-label={t('Backup and deployment status')}>
      <h2>{t('Backups and deployments')}</h2>
      {query.isPending && <p role="status">{t('Checking operations…')}</p>}
      {query.error && (
        <p role="alert">
          {t('Unable to check status.')} {message(query.error.message)}
        </p>
      )}
      {query.data && (
        <>
          <p>
            {query.data.enabled
              ? query.data.read_only
                ? t('Editing is paused.')
                : t('Editing is available.')
              : t(
                  'Backup write protection has not been enabled. Complete the attended setup before enabling automatic deployments.',
                )}
          </p>
          {admin && (
            <>
              <p>
                {t('Operation:')} {message(admin.phase)}
              </p>
              {admin.operation_id && (
                <p>
                  {t('Recovery reference:')}
                  <code>{admin.operation_id}</code>
                </p>
              )}
              <p className={admin.backup_stale ? 'notice error' : undefined}>
                {admin.backup_age_seconds === null
                  ? t('No verified backup recorded.')
                  : t('Last verified backup: {{value0}} hours ago.{{value1}}', {
                      value0: Math.floor(admin.backup_age_seconds / 3600),
                      value1: admin.backup_stale ? ' ' + t('Backup is overdue.') : '',
                    })}
              </p>
              {(['last_backup', 'last_release', 'last_restore'] as const).map((key) => (
                <details className="operations-details" key={key}>
                  <summary>
                    {key === 'last_backup'
                      ? t('Backup')
                      : key === 'last_release'
                        ? t('Release')
                        : t('Restore test')}
                  </summary>
                  {Object.keys(admin[key]).length ? (
                    <dl>
                      {Object.entries(admin[key]).map(([label, value]) => (
                        <div key={label}>
                          <dt>{message(label.replaceAll('_', ' '))}</dt>
                          <dd>
                            <bdi>
                              {typeof value === 'boolean'
                                ? value
                                  ? t('Yes')
                                  : t('No')
                                : typeof value === 'string' &&
                                    /^\d{4}-\d{2}-\d{2}T/.test(value) &&
                                    !Number.isNaN(Date.parse(value))
                                  ? formatDate(new Date(value), {
                                      dateStyle: 'medium',
                                      timeStyle: 'short',
                                    })
                                  : message(String(value))}
                            </bdi>
                          </dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <p>{t('No result recorded.')}</p>
                  )}
                </details>
              ))}
            </>
          )}
        </>
      )}
      <button className="button secondary" onClick={() => void query.refetch()}>
        {t('Refresh status')}
      </button>
    </section>
  );
}
