import { useCallback, useLayoutEffect, useState } from 'react'

const THEMES = new Set(['light', 'dark'])

function readSavedTheme() {
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

export function useTheme({ theme: controlledTheme, onThemeChange } = {}) {
  const [internalTheme, setInternalTheme] = useState(readSavedTheme)
  const theme = THEMES.has(controlledTheme) ? controlledTheme : internalTheme

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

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
