import { useCallback, useEffect, useState } from 'react'

export const STORAGE_KEY = 'parhai-plan:v1'

function readValue(initialValue) {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    if (stored === null) return typeof initialValue === 'function' ? initialValue() : initialValue
    return JSON.parse(stored)
  } catch {
    return typeof initialValue === 'function' ? initialValue() : initialValue
  }
}

export function useLocalStorage(initialValue) {
  const [value, setValue] = useState(() => readValue(initialValue))

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
    } catch {
      // State remains usable in memory if persistence is blocked.
    }
  }, [value])

  const updateValue = useCallback((nextValue) => {
    setValue((currentValue) => (
      typeof nextValue === 'function' ? nextValue(currentValue) : nextValue
    ))
  }, [])

  return [value, updateValue]
}
