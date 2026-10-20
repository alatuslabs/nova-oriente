import { getRelativeLocaleUrl } from 'astro:i18n'
import {
  DEFAULT_LOCALE,
  isLocale,
  type Locale
} from '@nova-oriente/model/locale'

/** Astro sets `currentLocale` from the path of each page. A page outside the locales is a bug. */
export const pageLocale = (currentLocale: string | undefined): Locale => {
  if (!isLocale(currentLocale))
    throw new Error(`The page has no known locale: ${currentLocale}`)
  return currentLocale
}

/** The path of a page without its locale prefix, for example `/` or `/about`. */
export const pagePath = (pathname: string, locale: Locale): string => {
  // The static build can give the About page as /about/.
  const path = pathname.replace(/(.)\/$/, '$1')
  const prefix = locale === DEFAULT_LOCALE ? '' : `/${locale}`
  return path.slice(prefix.length) || '/'
}

export const localePath = (locale: Locale, page: string): string =>
  getRelativeLocaleUrl(locale, page)
