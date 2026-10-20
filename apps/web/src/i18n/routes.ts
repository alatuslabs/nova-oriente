import { getRelativeLocaleUrl } from 'astro:i18n'
import { isLocale, type Locale } from '@nova-oriente/model/locale'

/** Astro sets `currentLocale` from the path of each page. A page outside the locales is a bug. */
export const pageLocale = (currentLocale: string | undefined): Locale => {
  if (!isLocale(currentLocale))
    throw new Error(`The page has no known locale: ${currentLocale}`)
  return currentLocale
}

export const localePath = (locale: Locale, page: string): string =>
  getRelativeLocaleUrl(locale, page)
