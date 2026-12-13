import { LANGUAGE_TAG, type Locale } from './locale'

export const metres = (n: number, locale: Locale, digits = 2): string =>
  n.toLocaleString(LANGUAGE_TAG[locale], {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  })

export const level = (z: number, locale: Locale): string =>
  `${z < 0 ? '−' : '+'}${metres(Math.abs(z), locale, z % 1 === 0 ? 1 : 2)}`
