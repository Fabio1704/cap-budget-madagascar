import { useCallback, useSyncExternalStore } from 'react'

// Three choices: light, dark, or follow the device. The choice sits in
// localStorage and the class on <html> drives every colour token.
export type Theme = 'light' | 'dark' | 'system'

const KEY = 'cap-theme'
const listeners = new Set<() => void>()
let current: Theme = read()

function read(): Theme {
  try {
    const value = localStorage.getItem(KEY)
    if (value === 'light' || value === 'dark' || value === 'system') return value
  } catch {
    // Private mode: no storage, use the device setting.
  }
  return 'system'
}

function prefersDark() {
  return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches
}

export function resolved(theme: Theme): 'light' | 'dark' {
  return theme === 'system' ? (prefersDark() ? 'dark' : 'light') : theme
}

export function applyTheme(theme: Theme) {
  const dark = resolved(theme) === 'dark'
  const root = document.documentElement
  root.classList.toggle('dark', dark)
  root.style.colorScheme = dark ? 'dark' : 'light'
  const meta = document.querySelector('meta[name="theme-color"]')
  meta?.setAttribute('content', dark ? '#0d0d10' : '#f5f5f7')
}

export function setTheme(theme: Theme) {
  current = theme
  try {
    localStorage.setItem(KEY, theme)
  } catch {
    // Nothing to keep.
  }
  applyTheme(theme)
  listeners.forEach((fn) => fn())
}

const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, () => current, () => 'system' as Theme)
  // The device can switch while the page is open.
  const systemDark = useSyncExternalStore(
    (fn) => {
      if (typeof matchMedia !== 'function') return () => {}
      const query = matchMedia('(prefers-color-scheme: dark)')
      query.addEventListener('change', fn)
      return () => query.removeEventListener('change', fn)
    },
    () => prefersDark(),
    () => false,
  )
  const change = useCallback((next: Theme) => setTheme(next), [])
  const dark = theme === 'system' ? systemDark : theme === 'dark'
  return { theme, dark, setTheme: change }
}

// Runs once, before the first paint (see index.html), then again from App.
applyTheme(current)
