export const THEME_CHOICES = ['light', 'system', 'dark'] as const
export type ThemeChoice = (typeof THEME_CHOICES)[number]

export const THEME_KEY = 'theme'

export const isThemeChoice = (value: unknown): value is ThemeChoice =>
  THEME_CHOICES.some((c) => c === value)
