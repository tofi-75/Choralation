import { useSyncExternalStore } from 'react';
import { getLocale, getPreference, subscribeLocale } from './core';

export function useLocale() {
  useSyncExternalStore(
    subscribeLocale,
    () => `${getLocale()}:${getPreference()}`,
    () => 'en:auto',
  );
  return getLocale();
}
