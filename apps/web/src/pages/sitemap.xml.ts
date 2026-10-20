import {
  DEFAULT_LOCALE,
  LANGUAGE_TAG,
  LOCALES,
  type Locale
} from '@nova-oriente/model/locale'
import type { APIRoute } from 'astro'
import { absoluteUrl, localePath } from '../i18n/routes'

export const GET: APIRoute = ({ site }) => {
  const url = (l: Locale) => absoluteUrl(localePath(l, '/'), site)
  // Each entry lists every language version, as the hreflang links of the page do.
  const alternates = [
    ...LOCALES.map(
      (l) =>
        `<xhtml:link rel="alternate" hreflang="${LANGUAGE_TAG[l]}" href="${url(l)}"/>`
    ),
    `<xhtml:link rel="alternate" hreflang="x-default" href="${url(DEFAULT_LOCALE)}"/>`
  ].join('')
  const entries = LOCALES.map(
    (l) => `<url><loc>${url(l)}</loc>${alternates}</url>`
  ).join('')
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${entries}</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } }
  )
}
