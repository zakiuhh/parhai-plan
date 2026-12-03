import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from './auth/AuthContext'
import { supabase } from './lib/supabase'

const AppStateContext = createContext(null)
export const STORAGE_KEY = 'parhai-plan:v1'

const initialState = {
  subjects: [],
  settings: {},
  blocks: [],
  logs: [],
  timer: null,
  prefs: { language: 'en', theme: 'light' },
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

function readLocalState(key) {
  try {
    const stored = window.localStorage.getItem(key)
    return stored === null ? null : JSON.parse(stored)
  } catch {
    return null
  }
}

function hasStudyData(value) {
  const state = normalizeState(value)
  return state.subjects.length > 0
    || state.blocks.length > 0
    || state.logs.length > 0
    || Object.keys(state.settings).length > 0
    || state.timer !== null
}

function userStorageKey(userId) {
  return `${STORAGE_KEY}:user:${userId}`
}

function pauseRunningTimer(timer, pausedAt = Date.now()) {
  if (!isRecord(timer) || !Number.isFinite(timer.endTs)) return null
  const { endTs, ...pausedTimer } = timer
  return {
    ...pausedTimer,
    remainingMs: Math.max(0, endTs - pausedAt),
    resumeAfterInterruption: true,
  }
}

function resumeTimerAfterInterruption(timer, resumedAt = Date.now()) {
  if (!isRecord(timer) || timer.resumeAfterInterruption !== true || Number.isFinite(timer.endTs)) return null
  const { remainingMs, resumeAfterInterruption, ...pausedTimer } = timer
  const remaining = Number.isFinite(remainingMs) ? Math.max(0, remainingMs) : Math.max(0, Number(timer.durationMs) || 0)
  return {
    ...pausedTimer,
    endTs: resumedAt + remaining,
    startedAt: timer.startedAt ?? resumedAt,
  }
}

function describeLoadError(error) {
  if (typeof error === 'string') return error
  if (!error || typeof error !== 'object') return String(error)

  const code = typeof error.code === 'string' ? error.code : ''
  const message = typeof error.message === 'string' ? error.message : ''
  const details = typeof error.details === 'string' ? error.details : ''
  const hint = typeof error.hint === 'string' ? error.hint : ''
  const description = [message, details, hint, code && `Supabase error code: ${code}`]
    .filter(Boolean)
    .join('\n')
  const missingPlannerSchema = ['42P01', 'PGRST202', 'PGRST205'].includes(code)
    || /relation .* does not exist|could not find .* (table|function).*schema cache/i.test(message)

  if (missingPlannerSchema) {
    return `The planner tables are not available in Supabase yet. Apply the latest migration with `
      + '`npx supabase db push --remote`, then try again.\n\n'
      + (description || 'Supabase could not find the planner schema.')
  }

  return description || 'Supabase returned an error without details.'
}

export function AppStateProvider({ children }) {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const [storedState, setStoredState] = useState(initialState)
  const [demoSession, setDemoSession] = useState(null)
  const [loadStatus, setLoadStatus] = useState('loading')
  const [ownerId, setOwnerId] = useState(null)
  const [migrationData, setMigrationData] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [syncStatus, setSyncStatus] = useState('saved')
  const [retryCount, setRetryCount] = useState(0)
  const [syncAttempt, setSyncAttempt] = useState(0)
  const removeLegacyAfterSync = useRef(false)
  const syncQueue = useRef(Promise.resolve())
  const latestSnapshot = useRef(null)
  const activeDemoSession = demoSession?.ownerId === userId ? demoSession : null
  const isDemoMode = Boolean(activeDemoSession)
  const state = useMemo(() => normalizeState(activeDemoSession?.state ?? storedState), [activeDemoSession, storedState])

  useEffect(() => {
    let cancelled = false
    setDemoSession((current) => (current?.ownerId === userId ? current : null))

    if (!userId) {
      setStoredState(initialState)
      setLoadStatus('signed-out')
      setOwnerId(null)
      setMigrationData(null)
      setLoadError('')
      setSyncStatus('saved')
      removeLegacyAfterSync.current = false
      return undefined
    }

    setLoadStatus('loading')
    setOwnerId(null)
    setMigrationData(null)
    setLoadError('')
    setSyncStatus('saved')
    removeLegacyAfterSync.current = false

    async function loadState() {
      try {
        const results = await Promise.all([
          supabase.from('subjects').select('data').eq('user_id', userId),
          supabase.from('study_blocks').select('data').eq('user_id', userId),
          supabase.from('study_logs').select('data').eq('user_id', userId),
          supabase.from('user_settings').select('data').eq('user_id', userId).maybeSingle(),
          supabase.from('user_preferences').select('data').eq('user_id', userId).maybeSingle(),
          supabase.from('user_timers').select('data').eq('user_id', userId).maybeSingle(),
        ])
        const failedResult = results.find((result) => result.error)
        if (failedResult?.error) throw failedResult.error
        if (cancelled) return

        const [subjectRows, blockRows, logRows, settingsResult, preferencesResult, timerResult] = results
        const cachedAccountState = readLocalState(userStorageKey(userId))
        const cachedTimer = isRecord(cachedAccountState) ? cachedAccountState.timer : null
        const hasCloudData = subjectRows.data.length > 0
          || blockRows.data.length > 0
          || logRows.data.length > 0
          || settingsResult.data !== null
          || preferencesResult.data !== null
          || timerResult.data !== null

        if (hasCloudData) {
          const nextState = normalizeState({
            subjects: subjectRows.data.map((row) => row.data),
            blocks: blockRows.data.map((row) => row.data),
            logs: logRows.data.map((row) => row.data),
            settings: settingsResult.data?.data,
            prefs: preferencesResult.data?.data,
            timer: cachedTimer?.resumeAfterInterruption === true
              ? cachedTimer
              : timerResult.data?.data,
          })
          setStoredState(nextState)
          try {
            window.localStorage.setItem(userStorageKey(userId), JSON.stringify(nextState))
          } catch {
            // Cloud data remains available even if this browser blocks storage.
          }
          setOwnerId(userId)
          setLoadStatus('ready')
          return
        }

        if (isRecord(cachedAccountState)) {
          setStoredState(normalizeState(cachedAccountState))
          setOwnerId(userId)
          setLoadStatus('ready')
          return
        }

        const legacyState = readLocalState(STORAGE_KEY)
        if (hasStudyData(legacyState)) {
          setStoredState(initialState)
          setMigrationData(normalizeState(legacyState))
          setOwnerId(userId)
          setLoadStatus('migration')
          return
        }

        setStoredState(initialState)
        setOwnerId(userId)
        setLoadStatus('ready')
      } catch (error) {
        if (cancelled) return
        setLoadError(describeLoadError(error))
        setLoadStatus('error')
      }
    }

    loadState()
    return () => {
      cancelled = true
    }
  }, [retryCount, userId])

  useEffect(() => {
    if (isDemoMode || !userId || ownerId !== userId || loadStatus !== 'ready') return undefined

    let cancelled = false
    const snapshot = state
    const cacheKey = userStorageKey(userId)
    latestSnapshot.current = snapshot
    try {
      window.localStorage.setItem(cacheKey, JSON.stringify(snapshot))
    } catch {
      // Cloud sync remains available even if this browser blocks storage.
    }

    setSyncStatus('saving')
    const timeout = window.setTimeout(() => {
      const syncRequest = syncQueue.current.catch(() => undefined).then(async () => {
        if (cancelled || latestSnapshot.current !== snapshot) return
        const { error } = await supabase.rpc('save_user_planner_data', { p_state: snapshot })
        if (error) throw error
        if (cancelled) return
        if (removeLegacyAfterSync.current) {
          try {
            window.localStorage.removeItem(STORAGE_KEY)
          } catch {
            // A retained legacy copy is safe; it is never imported without a prompt.
          }
          removeLegacyAfterSync.current = false
        }
        setSyncStatus('saved')
      })
      syncQueue.current = syncRequest
      syncRequest.catch((error) => {
        if (cancelled) return
        console.error('Could not sync study data:', error)
        setSyncStatus('error')
      })
    }, 500)

    return () => {
      cancelled = true
      window.clearTimeout(timeout)
    }
  }, [isDemoMode, loadStatus, ownerId, state, syncAttempt, userId])

  const completeMigration = useCallback((shouldImport) => {
    if (!userId || ownerId !== userId || loadStatus !== 'migration') return
    const nextState = shouldImport ? normalizeState(migrationData) : initialState
    removeLegacyAfterSync.current = true
    setStoredState(nextState)
    setMigrationData(null)
    setLoadStatus('ready')
    setSyncStatus('saving')
  }, [loadStatus, migrationData, ownerId, userId])

  const retryLoad = useCallback(() => setRetryCount((count) => count + 1), [])
  const retrySync = useCallback(() => setSyncAttempt((count) => count + 1), [])

  const startDemoMode = useCallback((demoData) => {
    const accountIsReady = userId && ownerId === userId && loadStatus === 'ready'
    const guestIsReady = !userId && ownerId === null && loadStatus === 'signed-out'
    if ((!accountIsReady && !guestIsReady) || isDemoMode) return false
    const realPrefs = normalizeState(storedState).prefs
    const demoState = normalizeState({ ...demoData, prefs: realPrefs, timer: null })
    setDemoSession({ ownerId: userId, state: demoState })
    return true
  }, [isDemoMode, loadStatus, ownerId, storedState, userId])

  const exitDemoMode = useCallback(() => {
    setDemoSession((current) => (current?.ownerId === userId ? null : current))
  }, [userId])

  const updateActiveState = useCallback((updater) => {
    if (!isDemoMode) {
      setStoredState(updater)
      return
    }

    setDemoSession((current) => {
      if (current?.ownerId !== userId) return current
      const nextState = updater(current.state)
      return nextState === current.state ? current : { ...current, state: nextState }
    })
  }, [isDemoMode, userId])

  const addSubject = useCallback((subject) => {
    updateActiveState((current) => {
      const normalized = normalizeState(current)
      return { ...normalized, subjects: [...normalized.subjects, subject] }
    })
  }, [updateActiveState])

  const updateSubject = useCallback((id, changes) => {
    updateActiveState((current) => {
      const normalized = normalizeState(current)
      return {
        ...normalized,
        subjects: normalized.subjects.map((subject) => (
          subject.id === id ? { ...subject, ...changes, id: subject.id } : subject
        )),
      }
    })
  }, [updateActiveState])

  const deleteSubject = useCallback((id) => {
    updateActiveState((current) => {
      const normalized = normalizeState(current)
      return {
        ...normalized,
        subjects: normalized.subjects.filter((subject) => subject.id !== id),
        blocks: normalized.blocks.filter((block) => block.subjectId !== id),
        logs: normalized.logs.filter((log) => log.subjectId !== id),
      }
    })
  }, [updateActiveState])

  const setSettings = useCallback((nextSettings) => {
    updateActiveState((current) => {
      const normalized = normalizeState(current)
      const settings = typeof nextSettings === 'function'
        ? nextSettings(normalized.settings)
        : nextSettings
      return { ...normalized, settings: isRecord(settings) ? settings : normalized.settings }
    })
  }, [updateActiveState])

  const setBlocks = useCallback((nextBlocks) => {
    updateActiveState((current) => {
      const normalized = normalizeState(current)
      const blocks = typeof nextBlocks === 'function' ? nextBlocks(normalized.blocks) : nextBlocks
      return { ...normalized, blocks: Array.isArray(blocks) ? blocks : normalized.blocks }
    })
  }, [updateActiveState])

  const replaceStudyData = useCallback((nextData) => {
    updateActiveState((current) => {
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
  }, [updateActiveState])

  const setTimer = useCallback((nextTimer) => {
    updateActiveState((current) => {
      const normalized = normalizeState(current)
      const timer = typeof nextTimer === 'function' ? nextTimer(normalized.timer) : nextTimer
      return { ...normalized, timer: isRecord(timer) ? timer : null }
    })
  }, [updateActiveState])

  const pauseTimerForInterruption = useCallback(async ({ syncCloud = false } = {}) => {
    const pausedTimer = pauseRunningTimer(state.timer)
    if (!pausedTimer) return false

    const nextState = normalizeState({ ...state, timer: pausedTimer })
    if (isDemoMode) {
      updateActiveState(() => nextState)
      return true
    }

    const cacheKey = userId ? userStorageKey(userId) : STORAGE_KEY
    latestSnapshot.current = nextState
    setStoredState(nextState)
    try {
      window.localStorage.setItem(cacheKey, JSON.stringify(nextState))
    } catch {
      // Timer state remains available in memory while the page is open.
    }

    if (syncCloud && userId && ownerId === userId && loadStatus === 'ready') {
      const syncRequest = syncQueue.current.catch(() => undefined).then(async () => {
        const { error } = await supabase.rpc('save_user_planner_data', { p_state: nextState })
        if (error) throw error
      })
      syncQueue.current = syncRequest
      try {
        await syncRequest
      } catch (error) {
        console.error('Could not save the paused focus timer before sign-out:', error)
      }
    }

    return true
  }, [isDemoMode, loadStatus, ownerId, state, updateActiveState, userId])

  const resumeInterruptedTimer = useCallback(() => {
    updateActiveState((current) => {
      const normalized = normalizeState(current)
      const resumedTimer = resumeTimerAfterInterruption(normalized.timer)
      return resumedTimer ? { ...normalized, timer: resumedTimer } : current
    })
  }, [updateActiveState])

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') pauseTimerForInterruption()
      else resumeInterruptedTimer()
    }
    const handlePageHide = () => pauseTimerForInterruption()

    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('pagehide', handlePageHide)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('pagehide', handlePageHide)
    }
  }, [pauseTimerForInterruption, resumeInterruptedTimer])

  useEffect(() => {
    if (!userId || ownerId !== userId || loadStatus !== 'ready' || document.visibilityState === 'hidden') return
    resumeInterruptedTimer()
  }, [loadStatus, ownerId, resumeInterruptedTimer, state.timer, userId])

  const addLog = useCallback((entry) => {
    updateActiveState((current) => {
      const normalized = normalizeState(current)
      return { ...normalized, logs: [...normalized.logs, entry] }
    })
  }, [updateActiveState])

  const removeLog = useCallback((id) => {
    updateActiveState((current) => {
      const normalized = normalizeState(current)
      return { ...normalized, logs: normalized.logs.filter((log) => log.id !== id) }
    })
  }, [updateActiveState])

  const setPrefs = useCallback((nextPrefs) => {
    updateActiveState((current) => {
      const normalized = normalizeState(current)
      const prefs = typeof nextPrefs === 'function'
        ? nextPrefs(normalized.prefs)
        : nextPrefs
      return { ...normalized, prefs: isRecord(prefs) ? { ...normalized.prefs, ...prefs } : normalized.prefs }
    })
  }, [updateActiveState])

  const value = useMemo(() => ({
    ...state,
    isDemoMode,
    startDemoMode,
    exitDemoMode,
    loadStatus,
    ownerId,
    migrationData,
    loadError,
    syncStatus,
    addSubject,
    updateSubject,
    deleteSubject,
    setSettings,
    setBlocks,
    replaceStudyData,
    setTimer,
    pauseTimerForInterruption,
    addLog,
    removeLog,
    setPrefs,
    completeMigration,
    retryLoad,
    retrySync,
  }), [
    state,
    isDemoMode,
    startDemoMode,
    exitDemoMode,
    loadStatus,
    ownerId,
    migrationData,
    loadError,
    syncStatus,
    addSubject,
    updateSubject,
    deleteSubject,
    setSettings,
    setBlocks,
    replaceStudyData,
    setTimer,
    pauseTimerForInterruption,
    addLog,
    removeLog,
    setPrefs,
    completeMigration,
    retryLoad,
    retrySync,
  ])

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>
}

export function useAppState() {
  const context = useContext(AppStateContext)
  if (!context) throw new Error('useAppState must be used within AppStateProvider')
  return context
}
