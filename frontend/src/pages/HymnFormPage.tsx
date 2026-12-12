import { useLocale } from '../i18n/useLocale';
import { t, message } from '../i18n/core';
import { categoryName } from '../i18n/categories';
/** Form owns unsaved input; query refreshes never reset it and failed saves retain it. */
import { useState } from 'react';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { Link, useBeforeUnload, useLocation, useNavigate, useParams } from 'react-router';
import { useChoir } from '../features/choirs/ChoirProvider';
import { hymnReturnContext } from '../features/masses/hymnReturnRoute';
import { massHymnContext } from '../features/masses/hymnCreationRoute';
import type { MassHymnContext } from '../features/masses/hymnCreationRoute';
import { HymnPageActions } from '../features/hymns/HymnPageActions';

import { useConfirmation } from '../components/ConfirmationProvider';
import { useWorkspaceExitWarning } from '../components/workspaceExit';
import { FloatingNotice } from '../components/FloatingNotice';
import { ApiError } from '../api/client';
import { MaintenanceEditor } from '../components/Maintenance';
import { saveHymn, textFields } from '../api/library';
import type { Categories, Hymn, HymnInput, TextField } from '../api/library';
import { useSession } from '../features/auth/SessionProvider';
import { CategorySelect } from '../features/hymns/CategorySelect';
import { PdfAttachmentPreview } from '../features/hymns/PdfAttachmentPreview';
import { useCategories, useHymn, useRefreshLibrary } from '../features/hymns/queries';

type Values = Record<TextField, string> & {
  title: string;
  language_id: string;
  genre_ids: number[];
  season_ids: number[];
  placement_ids: number[];
  tag_ids: number[];
  estimated_duration_minutes: string;
  is_polyphonic: boolean;
  voices: { name: string }[];
};
const multiFields = [
  ['genre_ids', 'genres', 'genres', 'Genres'],
  ['placement_ids', 'mass-placements', 'placements', 'Suitable placements'],
  ['season_ids', 'liturgical-seasons', 'seasons', 'Suitable seasons'],
  ['tag_ids', 'tags', 'tags', 'Tags'],
] as const;
const lengths: Partial<Record<TextField, number>> = {
  latin_title: 255,
  tempo: 50,
  alternate_title: 255,
  first_line: 500,
  composer: 255,
  arranger: 255,
  source_or_hymnal: 255,
  hymnal_number: 100,
  default_key: 50,
  audio_url: 1000,
  sheet_music_url: 1000,
};

export function HymnFormPage() {
  useLocale();
  const { id } = useParams();
  const { user } = useSession();
  const choir = useChoir();
  const location = useLocation();
  const context = id ? undefined : massHymnContext(location.state);
  const fromMass =
    context?.choirId === choir.active?.id && user?.can_edit_hymns ? context : undefined;
  const categories = useCategories();
  const hymn = useHymn(id);
  function retry() {
    void categories.refetch();
    if (id) void hymn.refetch();
  }
  if (
    !user?.can_edit_hymns &&
    id &&
    hymn.data &&
    (hymn.data.publication_status ?? 'published') === 'published'
  )
    return (
      <section>
        <h1>{t('Read-only access')}</h1>
        <p>{t('Your account can view hymns. Ask your coordinator for editing access.')}</p>
        <Link to="/hymns">{t('Return to library')}</Link>
      </section>
    );
  if (categories.isPending || (id && hymn.isPending))
    return <p role="status">{t('Loading hymn form…')}</p>;
  const error = categories.error ?? hymn.error;
  if (!categories.data || (id && !hymn.data))
    return (
      <section role="alert">
        <h1>{t('Unable to open hymn form')}</h1>
        <p>{message(error?.message)}</p>
        <button className="button secondary" onClick={retry}>
          {t('Try again')}
        </button>
        <Link to="/hymns">{t('Return to library')}</Link>
      </section>
    );
  return (
    <>
      {error && (
        <div className="notice error" role="alert">
          {t('Unable to refresh hymn form:')}
          {message(error.message)} {t('Your input has been kept.')}{' '}
          <button className="button secondary" onClick={retry}>
            {t('Try again')}
          </button>
        </div>
      )}
      <HymnForm
        key={id ?? 'new'}
        hymn={hymn.data}
        categories={categories.data}
        fromMass={fromMass}
      />
    </>
  );
}

function HymnForm({
  hymn,
  categories,
  fromMass,
}: {
  hymn?: Hymn;
  categories: Categories;
  fromMass?: MassHymnContext;
}) {
  useLocale();
  const navigate = useNavigate();
  const location = useLocation();
  const returnContext = hymnReturnContext(location.state);
  const returnMassPath = returnContext.returnToMassId
    ? `/masses/${returnContext.returnToMassId}`
    : null;
  const confirm = useConfirmation();
  const { user } = useSession();
  const privateMode = hymn
    ? (hymn.publication_status ?? 'published') !== 'published'
    : !user?.can_edit_hymns;
  const refresh = useRefreshLibrary();
  const [failure, setFailure] = useState<string | null>(null);
  const [pdf, setPdf] = useState<File | null>(null);
  const [removePdf, setRemovePdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pdfInputKey, setPdfInputKey] = useState(0);
  const ordinaryTime = categories['liturgical-seasons'].find(
    (row) =>
      row.slug === 'ordinary-time' &&
      (row.is_active || hymn?.seasons.some((season) => season.id === row.id)),
  );
  // An inactive category may be retained, but must never be added automatically.
  const preserveSeasonNeutral = Boolean(hymn?.is_season_neutral && !ordinaryTime);
  const form = useForm<Values>({
    defaultValues: {
      ...(Object.fromEntries(textFields.map(([name]) => [name, hymn?.[name] ?? ''])) as Record<
        TextField,
        string
      >),
      title: hymn?.title ?? fromMass?.search.slice(0, 255) ?? '',
      language_id: hymn ? String(hymn.language.id) : '',
      genre_ids: hymn?.genres.map((row) => row.id) ?? [],
      season_ids: [
        ...new Set([
          ...(hymn?.seasons.map((row) => row.id) ?? []),
          ...(hymn?.is_season_neutral && ordinaryTime ? [ordinaryTime.id] : []),
        ]),
      ],
      placement_ids:
        hymn?.placements.map((row) => row.id) ??
        (categories['mass-placements'].some(
          (row) => row.id === fromMass?.placementId && row.is_active,
        )
          ? [fromMass!.placementId]
          : []),
      tag_ids: hymn?.tags.map((row) => row.id) ?? [],
      estimated_duration_minutes: hymn?.estimated_duration_minutes ?? '',
      is_polyphonic: hymn?.is_polyphonic ?? false,
      voices: hymn?.voices.map((name) => ({ name })) ?? [],
    },
  });
  const {
    register,
    control,
    setError,
    formState: { errors, isDirty, isSubmitting },
  } = form;
  const voiceFields = useFieldArray({ control, name: 'voices' });
  const polyphonic = form.watch('is_polyphonic');
  const title = form.watch('title');
  const language = categories.languages.find((row) => String(row.id) === form.watch('language_id'));
  const showLatinTitle =
    ['arabic', 'syriac'].includes(language?.slug ?? '') ||
    [...title].some((letter) => /\p{Letter}/u.test(letter) && !/\p{Script=Latin}/u.test(letter)) ||
    Boolean(form.watch('latin_title'));

  const dirty = isDirty || Boolean(pdf) || removePdf;
  useWorkspaceExitWarning(dirty, t('Discard unsaved hymn changes?'));

  useBeforeUnload((event) => {
    if (dirty) {
      event.preventDefault();
      event.returnValue = '';
    }
  });

  async function submit(values: Values) {
    setFailure(null);
    setPdfError(null);
    if (pdf && (pdf.size > 10 * 1024 * 1024 || !pdf.name.toLowerCase().endsWith('.pdf'))) {
      setPdfError(t('Choose a PDF up to 10 MB.'));
      return;
    }
    let invalid = false;
    function reject(field: keyof Values, message: string) {
      setError(field, { message }, { shouldFocus: !invalid });
      invalid = true;
    }
    if (!values.title.trim()) reject('title', t('Enter a hymn title.'));
    if (!values.language_id) reject('language_id', t('Choose a language.'));
    if (!values.placement_ids.length) reject('placement_ids', t('Choose at least one placement.'));
    if (!preserveSeasonNeutral && !values.season_ids.length)
      reject('season_ids', t('Choose at least one season.'));
    const voices = values.voices.map((voice) => voice.name.trim());
    if (new Set(voices.map((voice) => voice.toLocaleLowerCase())).size !== voices.length)
      reject('voices', t('Each voice needs a distinct name.'));
    const duration = values.estimated_duration_minutes.trim();
    if (
      duration &&
      (!/^\d+(\.\d{1,2})?$/.test(duration) || Number(duration) <= 0 || Number(duration) >= 10000)
    )
      reject(
        'estimated_duration_minutes',
        t('Enter positive minutes with at most two decimals (below 10000).'),
      );
    for (const field of ['audio_url', 'sheet_music_url'] as const) {
      if (values[field].trim()) {
        try {
          const url = new URL(values[field].trim());
          if (!['https:', 'http:'].includes(url.protocol)) throw new Error('Invalid scheme');
        } catch {
          reject(field, t('Enter a full HTTP or HTTPS URL.'));
        }
      }
    }
    if (invalid) return;
    const metadata = Object.fromEntries(
      textFields.map(([name]) => [name, values[name].trim() || null]),
    ) as Record<TextField, string | null>;
    const payload: HymnInput = {
      ...metadata,
      title: values.title.trim(),
      language_id: Number(values.language_id),
      genre_ids: values.genre_ids,
      season_ids: values.season_ids,
      placement_ids: values.placement_ids,
      tag_ids: values.tag_ids,
      is_season_neutral: preserveSeasonNeutral,
      estimated_duration_minutes: duration || null,
      is_polyphonic: values.is_polyphonic,
      voices,
      ...(removePdf ? { remove_sheet_music_pdf: true } : {}),
    };
    try {
      const saved = await saveHymn(payload, hymn?.id, pdf);
      form.reset(values);
      setPdf(null);
      setRemovePdf(false);
      await refresh();
      if (fromMass) {
        navigate(`/masses/${fromMass.massId}/edit`, {
          replace: true,
          state: { fromMass: { ...fromMass, hymnId: saved.id } },
        });
      } else {
        navigate(`/hymns/${saved.id}`, { replace: true, state: { ...returnContext, saved: true } });
      }
    } catch (error) {
      setFailure(
        error instanceof Error ? error.message : t('Unable to save. Your input has been kept.'),
      );
      if (error instanceof ApiError) {
        for (const [name, messages] of Object.entries(error.fields)) {
          if (name === 'sheet_music_pdf' && Array.isArray(messages))
            setPdfError(messages.join(' '));
          if (name in values && Array.isArray(messages) && typeof messages[0] === 'string')
            setError(name as keyof Values, { message: messages[0] }, { shouldFocus: true });
        }
      }
    }
  }
  async function cancel() {
    if (dirty && !(await confirm(t('Discard unsaved hymn changes?'), t('Discard changes')))) return;
    if (fromMass) {
      navigate(`/masses/${fromMass.massId}/edit`, { replace: true, state: { fromMass } });
    } else {
      navigate(hymn ? `/hymns/${hymn.id}` : '/hymns', { state: returnContext });
    }
  }
  function metadataField(name: TextField, label: string) {
    return (
      <label
        className={`field ${name === 'notes' || name === 'lyrics' ? 'full-width' : ''}`}
        key={name}
      >
        {message(label)}
        {name === 'notes' || name === 'lyrics' ? (
          <textarea
            dir="auto"
            rows={5}
            aria-invalid={Boolean(errors[name])}
            aria-describedby={errors[name] ? `${name}-error` : undefined}
            {...register(name)}
          />
        ) : (
          <input
            dir="auto"
            type={name.endsWith('_url') ? 'url' : 'text'}
            maxLength={lengths[name]}
            aria-invalid={Boolean(errors[name])}
            aria-describedby={errors[name] ? `${name}-error` : undefined}
            {...register(name)}
          />
        )}
        {errors[name] && (
          <span id={`${name}-error`} className="field-error">
            {message(errors[name]?.message)}
          </span>
        )}
      </label>
    );
  }
  return (
    <>
      <div className="form-heading">
        {returnMassPath ? (
          <button
            className="text-button"
            type="button"
            disabled={isSubmitting}
            onClick={async () => {
              if (dirty && !(await confirm('Discard unsaved hymn changes?', 'Discard changes')))
                return;
              navigate(returnMassPath, { state: returnContext });
            }}
          >
            ← Back to Mass
          </button>
        ) : fromMass ? (
          <button className="text-button" type="button" onClick={cancel} disabled={isSubmitting}>
            {t('← Back to Mass')}
          </button>
        ) : (
          <Link className="text-button" to="/hymns">
            {t('← Library')}
          </Link>
        )}
        <div className="page-heading hymn-page-heading">
          <h1 className="page-title">{hymn ? t('Edit hymn') : t('Add hymn')}</h1>
          {!hymn && !fromMass && (
            <HymnPageActions
              confirmLeave={
                dirty
                  ? () => confirm(t('Discard unsaved hymn changes?'), t('Discard changes'))
                  : undefined
              }
            />
          )}
        </div>
      </div>
      {privateMode && (
        <p className="notice">
          {t(
            'This hymn is private to your account until a choir planner approves it. Saving does not publish it; you can request approval from the saved hymn page.',
          )}
        </p>
      )}
      <MaintenanceEditor>
        <form className="hymn-form" onSubmit={form.handleSubmit(submit)} noValidate>
          <fieldset className="form-section" disabled={isSubmitting}>
            <legend>{t('Basic information')}</legend>
            <div className="form-grid">
              <label className="field full-width">
                <span>
                  {t('Title')}{' '}
                  <span className="required-mark" aria-hidden="true">
                    *
                  </span>
                </span>
                <input
                  dir="auto"
                  maxLength={255}
                  aria-invalid={Boolean(errors.title)}
                  aria-describedby={errors.title ? 'title-error' : undefined}
                  aria-required="true"
                  {...register('title', { required: t('Enter a hymn title.') })}
                />
                {errors.title && (
                  <span className="field-error" id="title-error">
                    {message(errors.title.message)}
                  </span>
                )}
              </label>
              <label className="field">
                <span>
                  {t('Language')}{' '}
                  <span className="required-mark" aria-hidden="true">
                    *
                  </span>
                </span>
                <select
                  aria-required="true"
                  {...register('language_id', { required: t('Choose a language.') })}
                  aria-invalid={Boolean(errors.language_id)}
                  aria-describedby={errors.language_id ? 'language-error' : undefined}
                >
                  <option value="">{t('Choose a language')}</option>
                  {categories.languages
                    .filter((row) => row.is_active || row.id === hymn?.language.id)
                    .map((row) => (
                      <option key={row.id} value={row.id}>
                        {categoryName(row)}
                        {!row.is_active && t(' (inactive)')}
                      </option>
                    ))}
                </select>
                {errors.language_id && (
                  <span className="field-error" id="language-error">
                    {message(errors.language_id.message)}
                  </span>
                )}
              </label>
              {showLatinTitle && metadataField('latin_title', t('Latin Characters Name'))}
              <label className="field">
                {t('Duration (minutes)')}
                <input
                  type="number"
                  inputMode="decimal"
                  min="0.01"
                  max="9999.99"
                  step="0.01"
                  aria-invalid={Boolean(errors.estimated_duration_minutes)}
                  aria-describedby={
                    errors.estimated_duration_minutes ? 'duration-error' : undefined
                  }
                  {...register('estimated_duration_minutes')}
                />
                {errors.estimated_duration_minutes && (
                  <span className="field-error" id="duration-error">
                    {message(errors.estimated_duration_minutes.message)}
                  </span>
                )}
              </label>
            </div>
            <Controller
              control={control}
              name="is_polyphonic"
              render={({ field }) => (
                <label className="checkbox-choice polyphony-choice">
                  <input
                    type="checkbox"
                    checked={field.value}
                    onChange={async (event) => {
                      const enabled = event.target.checked;
                      if (
                        !enabled &&
                        voiceFields.fields.length &&
                        !(await confirm(
                          t('Turn off polyphony and remove all voice names?'),
                          t('Remove voices'),
                        ))
                      )
                        return;
                      if (!enabled) voiceFields.replace([]);
                      field.onChange(enabled);
                    }}
                  />
                  {t('Polyphony (multiple voices)')}
                </label>
              )}
            />
            {polyphonic && (
              <div className="voice-editor" role="group" aria-label={t('Voices')}>
                <p className="tiny">
                  {t('Name the parts your team sings, such as Soprano or Alto.')}
                </p>
                {voiceFields.fields.map((voice, index) => (
                  <div className="voice-row" key={voice.id}>
                    <label className="field">
                      <span className="tiny">
                        {t('Voice {{number}}', { number: index + 1 })}{' '}
                        <span className="required-mark" aria-hidden="true">
                          *
                        </span>
                      </span>
                      <input
                        dir="auto"
                        placeholder={t('Voice name')}
                        aria-required="true"
                        maxLength={80}
                        aria-invalid={Boolean(errors.voices?.[index]?.name)}
                        aria-describedby={
                          errors.voices?.[index]?.name ? `voice-${index}-error` : undefined
                        }
                        {...register(`voices.${index}.name`, {
                          required: t('Enter a voice name.'),
                        })}
                      />
                      {errors.voices?.[index]?.name && (
                        <span className="field-error" id={`voice-${index}-error`}>
                          {message(errors.voices[index]?.name?.message)}
                        </span>
                      )}
                    </label>
                    <button
                      type="button"
                      className="button secondary"
                      aria-label={t('Remove voice {{value0}}', { value0: index + 1 })}
                      onClick={() => voiceFields.remove(index)}
                    >
                      {t('Remove')}
                    </button>
                  </div>
                ))}
                {errors.voices?.message && (
                  <p className="field-error" role="alert">
                    {message(errors.voices.message)}
                  </p>
                )}
                <button
                  type="button"
                  className="button secondary"
                  disabled={voiceFields.fields.length >= 32}
                  onClick={() => voiceFields.append({ name: '' }, { shouldFocus: true })}
                >
                  {t('Add voice')}
                </button>
              </div>
            )}
          </fieldset>
          <fieldset className="form-section" disabled={isSubmitting}>
            <legend>{t('Classification')}</legend>
            {preserveSeasonNeutral && (
              <p className="tiny muted">
                {t('This hymn remains suitable for any season while Ordinary Time is unavailable.')}
              </p>
            )}
            <div className="classification-grid">
              {multiFields.map(([field, kind, relation, label]) => (
                <Controller
                  key={field}
                  control={control}
                  name={field}
                  render={({ field: controller }) => (
                    <CategorySelect
                      label={label}
                      required={
                        field === 'placement_ids' ||
                        (field === 'season_ids' && !preserveSeasonNeutral)
                      }
                      choices={categories[kind]}
                      value={controller.value}
                      onChange={controller.onChange}
                      retain={hymn?.[relation].map((row) => row.id)}
                      error={errors[field]?.message}
                    />
                  )}
                />
              ))}
            </div>
          </fieldset>
          <fieldset className="form-section" disabled={isSubmitting}>
            <legend>{t('Sheet music and lyrics')}</legend>
            <PdfAttachmentPreview
              file={pdf}
              existingUrl={!removePdf ? hymn?.sheet_music_pdf?.url : undefined}
              title={title || t('Selected sheet music')}
            />
            {hymn?.sheet_music_pdf && !removePdf && !pdf && (
              <div className="attachment-info">
                <a className="text-button" href={hymn.sheet_music_pdf.url}>
                  {hymn.sheet_music_pdf.name}
                </a>
                <button type="button" className="text-button" onClick={() => setRemovePdf(true)}>
                  {t('Remove attached PDF')}
                </button>
              </div>
            )}
            {removePdf && (
              <p className="tiny">
                {t('The attached PDF will be removed when you save.')}{' '}
                <button type="button" className="text-button" onClick={() => setRemovePdf(false)}>
                  {t('Undo')}
                </button>
              </p>
            )}
            <label className="field">
              {hymn?.sheet_music_pdf ? t('Replace sheet music PDF') : t('Sheet music PDF')}
              <input
                key={pdfInputKey}
                type="file"
                accept=".pdf,application/pdf"
                aria-invalid={Boolean(pdfError)}
                aria-describedby={pdfError ? 'pdf-error' : 'pdf-help'}
                onChange={(event) => {
                  const selected = event.target.files?.[0] ?? null;
                  if (
                    selected &&
                    (selected.size > 10 * 1024 * 1024 ||
                      !selected.name.toLowerCase().endsWith('.pdf'))
                  ) {
                    setPdfError(t('Choose a PDF up to 10 MB.'));
                    event.target.value = '';
                    return;
                  }
                  setPdf(selected);
                  setPdfError(null);
                  if (event.target.files?.length) setRemovePdf(false);
                }}
              />
            </label>
            <p className="tiny" id="pdf-help">
              {t('Optional · PDF up to 10 MB.')}
              {pdf && t('Selected: {{value0}}', { value0: pdf.name })}
            </p>
            {pdf && (
              <div className="attachment-info">
                <p className="tiny">
                  {t('This PDF will replace the attachment only when you save.')}
                </p>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => {
                    setPdf(null);
                    setPdfError(null);
                    setPdfInputKey((value) => value + 1);
                  }}
                >
                  {t('Cancel PDF replacement')}
                </button>
              </div>
            )}
            {pdfError && (
              <p className="field-error" id="pdf-error">
                {pdfError}
              </p>
            )}
            {metadataField('sheet_music_url', t('Sheet music URL'))}
            {metadataField('lyrics', 'Lyrics')}
            <div className="form-grid">
              {metadataField('default_key', t('Default key'))}
              {metadataField('tempo', 'Tempo')}
            </div>
          </fieldset>
          <details
            className="form-section optional-details"
            open={
              textFields.some(
                ([name]) =>
                  errors[name] &&
                  !['sheet_music_url', 'lyrics', 'default_key', 'tempo', 'latin_title'].includes(
                    name,
                  ),
              )
                ? true
                : undefined
            }
          >
            <summary>
              {t('More hymn details')}
              <span className="tiny">{t('Composer, lyrics reference, notes…')}</span>
            </summary>
            <fieldset disabled={isSubmitting} className="optional-fields">
              <legend className="sr-only">{t('Optional hymn metadata')}</legend>
              <div className="form-grid">
                {textFields
                  .filter(
                    ([name]) =>
                      ![
                        'sheet_music_url',
                        'lyrics',
                        'default_key',
                        'tempo',
                        'latin_title',
                      ].includes(name),
                  )
                  .map(([name, label]) => metadataField(name, label))}
              </div>
            </fieldset>
          </details>
          {failure && (
            <FloatingNotice error dismiss={() => setFailure(null)}>
              {failure} {t('Your input has been kept.')}
            </FloatingNotice>
          )}
          <div className="form-actions sticky-form-actions">
            <button className="button primary" type="submit" disabled={isSubmitting}>
              {isSubmitting ? t('Saving…') : t('Save hymn')}
            </button>
            <button
              className="button secondary"
              type="button"
              onClick={cancel}
              disabled={isSubmitting}
            >
              {t('Cancel')}
            </button>
          </div>
        </form>
      </MaintenanceEditor>
    </>
  );
}
