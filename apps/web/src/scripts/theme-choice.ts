// The layout reads this file at build time, so it must not touch the DOM.

export const THEME_CHOICES = ['light', 'system', 'dark'] as const
export type ThemeChoice = (typeof THEME_CHOICES)[number]

/** The localStorage key of the choice. Without an entry, the page follows the system setting. */
export const THEME_KEY = 'theme'

export const isThemeChoice = (value: unknown): value is ThemeChoice =>
  THEME_CHOICES.some((c) => c === value)
