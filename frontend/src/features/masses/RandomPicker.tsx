import { useLocale } from '../../i18n/useLocale';
import { t, message as translateMessage } from '../../i18n/core';
import { categoryName } from '../../i18n/categories';
/** Fill empty placements through the normal autosave queue, preserving newer edits. */
import { useEffect, useRef, useState } from 'react';

import { FloatingNotice } from '../../components/FloatingNotice';
import type { Category } from '../../api/library';
import { fetchRandomPicks } from '../../api/masses';
import type { RandomPicks } from '../../api/masses';
import { newRowKey } from './rowKey';
import { isSeasonUniversal } from './seasonSuitability';
import { PlannerIcon } from './PlannerIcon';
import type { Draft, DraftSaver } from './DraftSaver';

/** Recheck against the latest draft: a manual choice may arrive during the request. */
export function insertRandomPicks(
  draft: Draft,
  picks: RandomPicks['picks'],
  placements: Category[],
) {
  const rows = [...draft.rows];
  const occupied = new Set(rows.map((row) => row.placement_id));
  const used = new Set(rows.map((row) => row.hymn.id));
  const active = new Set(placements.filter((row) => row.is_active).map((row) => row.id));
  for (const { placement_id, hymn } of picks) {
    if (
      occupied.has(placement_id) ||
      used.has(hymn.id) ||
      !active.has(placement_id) ||
      !hymn.is_active ||
      !hymn.placements.some((row) => row.id === placement_id) ||
      (!isSeasonUniversal(hymn) &&
        !hymn.seasons.some((row) => row.id === draft.metadata.liturgical_season_id))
    )
      continue;
    rows.push({ key: newRowKey(), placement_id, hymn, notes: '' });
    occupied.add(placement_id);
    used.add(hymn.id);
  }
  return { ...draft, rows };
}

/** Parent keys this component by date/season/calendar activity. Unmount cancels
 * application of an old response, without interrupting existing program saves.
 */
export function RandomPicker({
  massId,
  saver,
  placements,
  calendarPending,
  onPending,
}: {
  massId: number;
  saver: DraftSaver;
  placements: Category[];
  calendarPending: boolean;
  onPending?: (pending: boolean) => void;
}) {
  useLocale();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const active = useRef(false);
  const running = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      onPending?.(false);
    };
  }, [onPending]);
  const { draft } = saver.state;
  const season = draft.metadata.liturgical_season_id;
  const empty = placements.filter(
    (placement) =>
      placement.is_active && !draft.rows.some((row) => row.placement_id === placement.id),
  );
  async function pick() {
    if (!season || calendarPending || running.current || empty.length === 0) return;
    running.current = true;
    onPending?.(true);
    setBusy(true);
    setMessage('');
    setError('');
    try {
      const result = await fetchRandomPicks(
        massId,
        season,
        empty.map((row) => row.id),
        [...new Set(draft.rows.map((row) => row.hymn.id))],
      );
      if (!active.current) return;
      const current = saver.state.draft;
      // Also check synchronously in case metadata changed before the next render.
      if (
        current.metadata.date !== draft.metadata.date ||
        current.metadata.liturgical_season_id !== season
      )
        return;
      const next = insertRandomPicks(current, result.picks, placements);
      const count = next.rows.length - current.rows.length;
      if (count) saver.update(next);
      const unfilled = placements.filter(
        (placement) =>
          placement.is_active && !next.rows.some((row) => row.placement_id === placement.id),
      );
      setMessage(
        t('{{count}} random hymns added.', { count }) +
          ' ' +
          (unfilled.length
            ? t('Still empty: {{value0}}. Try again or add hymns manually.', {
                value0: unfilled.map((row) => categoryName(row)).join(', '),
              })
            : t('All placements are filled.')),
      );
    } catch (failure) {
      if (active.current)
        setError(
          failure instanceof Error ? failure.message : t('Unable to pick hymns. Try again.'),
        );
    } finally {
      running.current = false;
      if (active.current) {
        setBusy(false);
        onPending?.(false);
      }
    }
  }
  return (
    <div className="random-picker">
      <button
        className="button secondary icon-button shuffle-button"
        aria-label={busy ? t('Picking hymns…') : t('Random hymns')}
        title={t('Fill empty sections with random hymns')}
        disabled={
          busy || calendarPending || !season || empty.length === 0 || Boolean(saver.state.error)
        }
        onClick={() => void pick()}
      >
        <PlannerIcon name="shuffle" />
      </button>
      <p className="tiny muted">
        {season
          ? t(
              'Fill empty placements with hymns for this season, Ordinary Time or any season. Keeps your choices; avoids repeats.',
            )
          : t('Select a liturgical season to pick random hymns.')}
      </p>
      {message && <FloatingNotice dismiss={() => setMessage('')}>{message}</FloatingNotice>}
      {error && (
        <FloatingNotice error dismiss={() => setError('')}>
          {translateMessage(error)} {t('Your selections are unchanged. Try again.')}
        </FloatingNotice>
      )}
    </div>
  );
}
