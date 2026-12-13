/** One tab's locale is stable until explicit selection or a new authenticated identity. */
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import ar from './ar.json';
import en from './en.json';

export type Locale = 'en' | 'ar';
export type LanguagePreference = 'auto' | Locale;
export type MessageKey = keyof typeof ar;
const anonymousKey = 'choralation-language';
const anonymousCookie = 'choralation_language_choice';
const listeners = new Set<() => void>();
let identity: number | null | undefined;
let preference: LanguagePreference = 'auto';
function anonymousPreference(): LanguagePreference {
  try {
    const cookie = document.cookie
      .split(';')
      .map((value) => value.trim())
      .find((value) => value.startsWith(`${anonymousCookie}=`))
      ?.split('=')[1];
    if (cookie === 'en' || cookie === 'ar') return cookie;
  } catch {
    /* Browser storage can be disabled independently. */
  }
  try {
    const saved = localStorage.getItem(anonymousKey);
    return saved === 'en' || saved === 'ar' ? saved : 'auto';
  } catch {
    return 'auto';
  }
}
export function deviceLocale(languages: readonly string[] = navigator.languages): Locale {
  for (const language of languages) {
    const base = language.toLowerCase().split('-')[0];
    if (base === 'ar' || base === 'en') return base;
  }
  return 'en';
}
export function resolveLocale(value: LanguagePreference): Locale {
  return value === 'auto' ? deviceLocale() : value;
}
let locale = resolveLocale(anonymousPreference());
export const translator = i18next.createInstance();
void translator.use(initReactI18next).init({
  lng: locale,
  fallbackLng: 'en',
  supportedLngs: ['en', 'ar'],
  keySeparator: false,
  nsSeparator: false,
  initAsync: false,
  resources: {
    en: {
      translation: {
        ...Object.fromEntries(
          Object.keys(ar).map((key) => [key, key.replace(/_(zero|one|two|few|many|other)$/, '')]),
        ),
        ...en,
      },
    },
    ar: { translation: ar },
  },
  react: { useSuspense: false },
  interpolation: { escapeValue: false },
});
export const getLocale = () => locale;
export const getPreference = () => preference;
export const subscribeLocale = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
function publish(value: LanguagePreference) {
  preference = value;
  locale = resolveLocale(value);
  void translator.changeLanguage(locale);
  document.documentElement.lang = locale;
  document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
  try {
    document.cookie = `django_language=${locale}; Path=/; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
  } catch {
    /* Locale selection still works without cookies. */
  }
  listeners.forEach((listener) => listener());
}
export function selectLanguage(
  value: LanguagePreference,
  anonymous = identity === null || identity === undefined,
) {
  if (anonymous) {
    try {
      document.cookie = `${anonymousCookie}=${value === 'auto' ? '' : value}; ${value === 'auto' ? 'Max-Age=0; ' : 'Max-Age=31536000; '}Path=/; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
    } catch {
      /* Storage is optional. */
    }
    try {
      if (value === 'auto') localStorage.removeItem(anonymousKey);
      else localStorage.setItem(anonymousKey, value);
    } catch {
      /* Preferences are optional when browser storage is unavailable. */
    }
  }
  publish(value);
}
export function acceptLocaleIdentity(
  id: number | null,
  value: LanguagePreference = 'auto',
  signingIn = false,
) {
  if (identity === id && !signingIn) return; // Do not switch an active tab after a background /me refresh.
  identity = id;
  publish(id === null ? anonymousPreference() : value);
}
export function t(key: MessageKey, values?: Record<string, unknown>): string {
  return translator.t(key, values ?? {});
}
/** For existing server/error labels; authored hymn/choir content must never pass here. */
export function message(value: string | null | undefined): string {
  if (!value) return '';
  if (Object.hasOwn(ar, value)) return translator.t(value);
  return value;
}
export function horizontalDirection(delta: -1 | 1): -1 | 1 {
  return locale === 'ar' ? (delta === 1 ? -1 : 1) : delta;
}
export function formatDate(value: Date, options: Intl.DateTimeFormatOptions = {}): string {
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-LB-u-ca-gregory-nu-arab' : 'en-US', {
    ...options,
    calendar: 'gregory',
    numberingSystem: locale === 'ar' ? 'arab' : 'latn',
  }).format(value);
}
publish(anonymousPreference());
