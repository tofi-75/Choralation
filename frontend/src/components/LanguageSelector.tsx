import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { setUiLanguage } from '../api/auth';
import type { User } from '../api/auth';
import { useSession } from '../features/auth/SessionProvider';
import { getPreference, selectLanguage, t } from '../i18n/core';
import type { LanguagePreference } from '../i18n/core';
import { useLocale } from '../i18n/useLocale';

export function LanguageSelector() {
  useLocale();
  const session = useSession();
  const client = useQueryClient();
  const [pending, setPending] = useState(false);
  const [unsaved, setUnsaved] = useState(false);
  const [saved, setSaved] = useState(false);
  async function save(value: LanguagePreference) {
    selectLanguage(value, !session.user);
    setSaved(false);
    if (!session.user) return;
    setPending(true);
    setUnsaved(false);
    try {
      const saved = await setUiLanguage(value);
      client.setQueryData<User | null>(['session'], (current) =>
        current?.id === saved.id ? { ...current, ui_language: saved.ui_language } : current,
      );
      setSaved(true);
    } catch {
      setUnsaved(true);
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="language-preference">
      <label className="field">
        {t('Language')}
        <select
          value={getPreference()}
          disabled={pending}
          onChange={(event) => void save(event.target.value as LanguagePreference)}
        >
          <option value="auto">{t('Follow device')}</option>
          <option value="en" lang="en">
            English
          </option>
          <option value="ar" lang="ar">
            العربية
          </option>
        </select>
      </label>
      {saved && <p role="status">{t('Language saved.')}</p>}
      {unsaved && (
        <p role="alert">
          {t('Language changed in this tab. Your account preference was not saved. Try again.')}{' '}
          <button
            type="button"
            className="button secondary"
            onClick={() => void save(getPreference())}
          >
            {t('Try again')}
          </button>
        </p>
      )}
    </div>
  );
}
