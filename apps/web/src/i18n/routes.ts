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

/** Astro takes `site` from astro.config.ts. */
export const absoluteUrl = (path: string, site: URL | undefined): string => {
  if (!site)
    throw new Error(
      'astro.config.ts sets no site, so the page has no absolute URLs'
    )
  return new URL(path, site).href
}
