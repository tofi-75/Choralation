import { MassTitleField } from '../features/masses/MassTitleField';
import { formatDay } from '../i18n/dates';
import { useLocale } from '../i18n/useLocale';
import { t } from '../i18n/core';
/** Step one creates a draft only after its details and duplicate-date check.
 * A failed check retains the form and prevents creation; multiple services on a
 * date remain allowed after explicit confirmation. Step two owns hymn autosave.
 */
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { useConfirmation } from '../components/ConfirmationProvider';
import { FloatingNotice } from '../components/FloatingNotice';
import { createMass, fetchMasses } from '../api/masses';
import { useChoir } from '../features/choirs/ChoirProvider';
import { ChoirRequired } from '../features/choirs/ChoirRequired';
import { useCategories } from '../features/hymns/queries';
import { nearestSunday } from '../features/masses/calendar';
import { MassDateFields } from '../features/masses/MassDateFields';
import { MaintenanceEditor } from '../components/Maintenance';

export function NewMassPage() {
  useLocale();
  const categories = useCategories();
  const confirm = useConfirmation();
  const { active } = useChoir();
  const navigate = useNavigate();
  const client = useQueryClient();
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [newDate, setNewDate] = useState(() => active?.default_mass_date ?? nearestSunday());
  const [newSeason, setNewSeason] = useState<number | null>(null);
  const [calendarPending, setCalendarPending] = useState(false);
  const [newTitle, setNewTitle] = useState<string | null>(null);
  const [titleMode, setTitleMode] = useState<'auto' | 'custom'>('auto');
  const changeDate = useCallback((day: string, season: number | null) => {
    setNewDate(day);
    setNewSeason(season);
  }, []);
  if (!active) return <ChoirRequired />;
  if (!['Leader', 'Planner'].includes(active.role ?? '')) return <Navigate to="/masses" replace />;
  return (
    <div className="mass-creation">
      <Link className="text-button" to="/masses">
        {t('← Mass plans')}
      </Link>
      <h1 className="page-title">{t('Create a Mass')}</h1>
      <MaintenanceEditor>
        <form
          id="create-mass"
          className="form-section"
          onSubmit={async (event) => {
            event.preventDefault();
            if (pending || calendarPending) return;
            const data = new FormData(event.currentTarget);
            setPending(true);
            setFailure(null);
            try {
              const existing = await fetchMasses(
                new URLSearchParams({ from: newDate, to: newDate }).toString(),
                active.id,
              );
              if (
                existing.count &&
                !(await confirm(
                  t(
                    'Existing Mass plans for {{date}}: {{count}}. Create another Mass for this date?',
                    {
                      count: existing.count,
                      date: formatDay(newDate),
                    },
                  ),
                  t('Create another Mass'),
                ))
              )
                return;
              const saved = await createMass(
                {
                  date: String(data.get('date')),
                  title: newTitle?.trim() || null,
                  title_mode: titleMode,
                  notes: String(data.get('notes')).trim() || null,
                  liturgical_season_id: data.get('season') ? Number(data.get('season')) : null,
                },
                active.id,
              );
              void client.invalidateQueries({ queryKey: ['masses'] });
              navigate(`/masses/${saved.id}/edit`);
            } catch (error) {
              setFailure(error instanceof Error ? error.message : t('Unable to create Mass.'));
            } finally {
              setPending(false);
            }
          }}
        >
          <p className="flow-step">{t('Step 1 of 2 · Mass details')}</p>
          <fieldset disabled={pending} className="form-grid">
            <legend className="sr-only">{t('Mass details')}</legend>
            <MassDateFields
              date={newDate}
              season={newSeason}
              seasons={categories.data?.['liturgical-seasons'] ?? []}
              initialSuggestion
              onChange={changeDate}
              onPending={setCalendarPending}
            />
            <MassTitleField
              date={newDate}
              title={newTitle}
              mode={titleMode}
              onChange={(title, mode) => {
                setNewTitle(title);
                setTitleMode(mode);
              }}
            />
            <details className="optional-details planner-details">
              <summary>{t('Notes (optional)')}</summary>
              <div className="form-grid mass-notes-grid">
                <label className="field">
                  {t('Notes')}
                  <textarea name="notes" dir="auto" />
                </label>
              </div>
            </details>
          </fieldset>
          {categories.error && (
            <p className="notice error" role="alert">
              {t('Season choices could not refresh. You can add a season later.')}
            </p>
          )}
          {failure && (
            <FloatingNotice error dismiss={() => setFailure(null)}>
              {failure} {t('Your input has been kept.')}
            </FloatingNotice>
          )}
          <div className="form-actions">
            <button className="button primary" disabled={pending || calendarPending}>
              {pending ? t('Creating…') : t('Next')}
            </button>
            <button
              type="button"
              className="button secondary"
              disabled={pending}
              onClick={() => navigate('/masses')}
            >
              {t('Cancel')}
            </button>
          </div>
        </form>
      </MaintenanceEditor>
    </div>
  );
}
