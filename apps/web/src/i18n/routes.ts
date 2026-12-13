import { getRelativeLocaleUrl } from 'astro:i18n'
import { isLocale, type Locale } from '@nova-oriente/model/locale'

export const pageLocale = (currentLocale: string | undefined): Locale => {
  if (!isLocale(currentLocale))
    throw new Error(`The page has no known locale: ${currentLocale}`)
  return currentLocale
}

export const localePath = (locale: Locale, page: string): string =>
  getRelativeLocaleUrl(locale, page)

export const absoluteUrl = (path: string, site: URL | undefined): string => {
  if (!site)
    throw new Error(
      'astro.config.ts sets no site, so the page has no absolute URLs'
    )
  return new URL(path, site).href
}
