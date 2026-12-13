import { isThemeChoice, THEME_KEY, type ThemeChoice } from './theme-choice'

const systemDark = window.matchMedia('(prefers-color-scheme: dark)')
const listeners = new Set<() => void>()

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

export const isDark = (): boolean =>
  choice === 'dark' || (choice === 'system' && systemDark.matches)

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
  } catch {}
  if (next === 'system') delete root.dataset.theme
  else root.dataset.theme = next
  notify()
}

systemDark.addEventListener('change', () => {
  if (choice === 'system') notify()
})
