import { useCallback, useEffect, useState } from 'react'

const STORAGE_KEY = 'parhai-plan:v1'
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

export function useTheme() {
  const [theme, setThemeState] = useState(readSavedTheme)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    saveTheme(theme)
  }, [theme])

  const setTheme = useCallback((nextTheme) => {
    setThemeState((currentTheme) => {
      const value = typeof nextTheme === 'function' ? nextTheme(currentTheme) : nextTheme
      return THEMES.has(value) ? value : currentTheme
    })
  }, [])

  const toggleTheme = useCallback(() => {
    setTheme((currentTheme) => (currentTheme === 'dark' ? 'light' : 'dark'))
  }, [setTheme])

  return { theme, setTheme, toggleTheme }
}
