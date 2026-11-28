import { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import { STORAGE_KEY } from './useLocalStorage'

const THEMES = new Set(['light', 'dark'])

function readSavedTheme() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    const parsed = stored ? JSON.parse(stored) : null
    const theme = parsed?.prefs?.theme
    if (THEMES.has(theme)) return theme
  } catch {
    // Storage may be unavailable or contain malformed data.
  }

  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

function saveTheme(theme) {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    const parsed = stored ? JSON.parse(stored) : {}
    const state = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
    const prefs = state.prefs && typeof state.prefs === 'object' ? state.prefs : {}
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, prefs: { ...prefs, theme } }))
  } catch {
    // Keep theme changes working in memory when storage is blocked.
  }
}

export function useTheme({ theme: controlledTheme, onThemeChange } = {}) {
  const [internalTheme, setInternalTheme] = useState(readSavedTheme)
  const theme = THEMES.has(controlledTheme) ? controlledTheme : internalTheme

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  useEffect(() => {
    if (!onThemeChange) saveTheme(theme)
  }, [theme, onThemeChange])

  const setTheme = useCallback((nextTheme) => {
    const value = typeof nextTheme === 'function' ? nextTheme(theme) : nextTheme
    if (!THEMES.has(value)) return
    if (onThemeChange) onThemeChange(value)
    else setInternalTheme(value)
  }, [theme, onThemeChange])

  const toggleTheme = useCallback(() => {
    setTheme((currentTheme) => (currentTheme === 'dark' ? 'light' : 'dark'))
  }, [setTheme])

  return { theme, setTheme, toggleTheme }
}
