import { isThemeChoice, THEME_KEY, type ThemeChoice } from './theme-choice'

const systemDark = window.matchMedia('(prefers-color-scheme: dark)')
const listeners = new Set<() => void>()

// Storage can throw, for example in a private window. Then the choice lasts for the page only.
const read = (): ThemeChoice => {
  try {
    const stored = localStorage.getItem(THEME_KEY)
    return isThemeChoice(stored) ? stored : 'system'
  } catch {
    return 'system'
  }
}

let choice = read()

export const themeChoice = (): ThemeChoice => choice

/** True when the page shows the dark theme, by the choice or by the system setting. */
export const isDark = (): boolean =>
  choice === 'dark' || (choice === 'system' && systemDark.matches)

/** Calls `listener` when the theme that the page shows changes. */
export const onThemeChange = (listener: () => void): void => {
  listeners.add(listener)
}

const notify = () => {
  for (const listener of listeners) listener()
}

export const chooseTheme = (next: ThemeChoice): void => {
  choice = next
  const root = document.documentElement
  try {
    if (next === 'system') localStorage.removeItem(THEME_KEY)
    else localStorage.setItem(THEME_KEY, next)
  } catch {
    // The choice still holds until the page closes.
  }
  if (next === 'system') delete root.dataset.theme
  else root.dataset.theme = next
  notify()
}

systemDark.addEventListener('change', () => {
  if (choice === 'system') notify()
})
