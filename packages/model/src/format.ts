import { LANGUAGE_TAG, type Locale } from './locale'

/** Metres with a fixed number of decimals, as the drawings write them. */
export const metres = (n: number, locale: Locale, digits = 2): string =>
  n.toLocaleString(LANGUAGE_TAG[locale], {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  })

/** An absolute level, written like the level marks on the drawings: +20.25, +74.0, −3.70. */
export const level = (z: number, locale: Locale): string =>
  `${z < 0 ? '−' : '+'}${metres(Math.abs(z), locale, z % 1 === 0 ? 1 : 2)}`
