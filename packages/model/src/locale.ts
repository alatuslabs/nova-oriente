export const LOCALES = ['en', 'pt'] as const
export type Locale = (typeof LOCALES)[number]

export const DEFAULT_LOCALE: Locale = 'en'

export const LANGUAGE_TAG: Record<Locale, string> = {
  en: 'en-GB',
  pt: 'pt-PT'
}

export const isLocale = (value: unknown): value is Locale =>
  LOCALES.some((l) => l === value)
