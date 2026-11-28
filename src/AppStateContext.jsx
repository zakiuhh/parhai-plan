import { createContext, useCallback, useContext, useMemo } from 'react'
import { useLocalStorage } from './hooks/useLocalStorage'

const AppStateContext = createContext(null)

const initialState = {
  subjects: [],
  settings: {},
  blocks: [],
  logs: [],
  timer: null,
  prefs: { language: 'en' },
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function normalizeState(value) {
  const saved = isRecord(value) ? value : {}
  return {
    subjects: Array.isArray(saved.subjects) ? saved.subjects : [],
    settings: isRecord(saved.settings) ? saved.settings : {},
    blocks: Array.isArray(saved.blocks) ? saved.blocks : [],
    logs: Array.isArray(saved.logs) ? saved.logs : [],
    timer: isRecord(saved.timer) ? saved.timer : null,
    prefs: {
      ...initialState.prefs,
      ...(isRecord(saved.prefs) ? saved.prefs : {}),
    },
  }
}

export function AppStateProvider({ children }) {
  const [storedState, setStoredState] = useLocalStorage(initialState)
  const state = useMemo(() => normalizeState(storedState), [storedState])

  const addSubject = useCallback((subject) => {
    setStoredState((current) => {
      const normalized = normalizeState(current)
      return { ...normalized, subjects: [...normalized.subjects, subject] }
    })
  }, [setStoredState])

  const updateSubject = useCallback((id, changes) => {
    setStoredState((current) => {
      const normalized = normalizeState(current)
      return {
        ...normalized,
        subjects: normalized.subjects.map((subject) => (
          subject.id === id ? { ...subject, ...changes, id: subject.id } : subject
        )),
      }
    })
  }, [setStoredState])

  const deleteSubject = useCallback((id) => {
    setStoredState((current) => {
      const normalized = normalizeState(current)
      return {
        ...normalized,
        subjects: normalized.subjects.filter((subject) => subject.id !== id),
        blocks: normalized.blocks.filter((block) => block.subjectId !== id),
        logs: normalized.logs.filter((log) => log.subjectId !== id),
      }
    })
  }, [setStoredState])

  const setSettings = useCallback((nextSettings) => {
    setStoredState((current) => {
      const normalized = normalizeState(current)
      const settings = typeof nextSettings === 'function'
        ? nextSettings(normalized.settings)
        : nextSettings
      return { ...normalized, settings: isRecord(settings) ? settings : normalized.settings }
    })
  }, [setStoredState])

  const setBlocks = useCallback((nextBlocks) => {
    setStoredState((current) => {
      const normalized = normalizeState(current)
      const blocks = typeof nextBlocks === 'function' ? nextBlocks(normalized.blocks) : nextBlocks
      return { ...normalized, blocks: Array.isArray(blocks) ? blocks : normalized.blocks }
    })
  }, [setStoredState])

  const replaceStudyData = useCallback((nextData) => {
    setStoredState((current) => {
      const normalized = normalizeState(current)
      return {
        ...normalized,
        subjects: Array.isArray(nextData?.subjects) ? nextData.subjects : [],
        settings: isRecord(nextData?.settings) ? nextData.settings : {},
        blocks: Array.isArray(nextData?.blocks) ? nextData.blocks : [],
        logs: Array.isArray(nextData?.logs) ? nextData.logs : [],
        timer: null,
      }
    })
  }, [setStoredState])

  const setTimer = useCallback((nextTimer) => {
    setStoredState((current) => {
      const normalized = normalizeState(current)
      const timer = typeof nextTimer === 'function' ? nextTimer(normalized.timer) : nextTimer
      return { ...normalized, timer: isRecord(timer) ? timer : null }
    })
  }, [setStoredState])

  const addLog = useCallback((entry) => {
    setStoredState((current) => {
      const normalized = normalizeState(current)
      return { ...normalized, logs: [...normalized.logs, entry] }
    })
  }, [setStoredState])

  const removeLog = useCallback((id) => {
    setStoredState((current) => {
      const normalized = normalizeState(current)
      return { ...normalized, logs: normalized.logs.filter((log) => log.id !== id) }
    })
  }, [setStoredState])

  const setPrefs = useCallback((nextPrefs) => {
    setStoredState((current) => {
      const normalized = normalizeState(current)
      const prefs = typeof nextPrefs === 'function'
        ? nextPrefs(normalized.prefs)
        : nextPrefs
      return { ...normalized, prefs: isRecord(prefs) ? { ...normalized.prefs, ...prefs } : normalized.prefs }
    })
  }, [setStoredState])

  const value = useMemo(() => ({
    ...state,
    addSubject,
    updateSubject,
    deleteSubject,
    setSettings,
    setBlocks,
    replaceStudyData,
    setTimer,
    addLog,
    removeLog,
    setPrefs,
  }), [
    state,
    addSubject,
    updateSubject,
    deleteSubject,
    setSettings,
    setBlocks,
    replaceStudyData,
    setTimer,
    addLog,
    removeLog,
    setPrefs,
  ])

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>
}

export function useAppState() {
  const context = useContext(AppStateContext)
  if (!context) throw new Error('useAppState must be used within AppStateProvider')
  return context
}
