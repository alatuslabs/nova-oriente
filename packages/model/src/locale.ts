export const LOCALES = ['en', 'pt'] as const
export type Locale = (typeof LOCALES)[number]

/** The locale of the pages without a path prefix. */
export const DEFAULT_LOCALE: Locale = 'en'

/** The BCP 47 tag of each locale, for `lang` and number formats. All Portuguese readers get European Portuguese. */
export const LANGUAGE_TAG: Record<Locale, string> = {
  en: 'en-GB',
  pt: 'pt-PT'
}

export const isLocale = (value: unknown): value is Locale =>
  LOCALES.some((l) => l === value)
