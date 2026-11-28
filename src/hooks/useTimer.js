import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAppState } from '../AppStateContext'

const MINUTE = 60_000
const DEFAULT_FOCUS_MS = 25 * MINUTE
const DEFAULT_BREAK_MS = 5 * MINUTE
const LONG_BREAK_MS = 15 * MINUTE
const phases = new Set(['focus', 'shortBreak', 'longBreak'])

function phaseLength(timer, phase = timer.phase) {
  if (phase === 'shortBreak') return timer.shortBreakDurationMs
  if (phase === 'longBreak') return timer.longBreakDurationMs
  return timer.focusDurationMs
}

function normalizeDuration(value, fallback, minimum, maximum) {
  const duration = Number(value)
  return Number.isFinite(duration) && duration >= minimum && duration <= maximum
    ? Math.round(duration)
    : fallback
}

export function createInitialTimer(overrides = {}) {
  const focusDurationMs = normalizeDuration(overrides.focusDurationMs, DEFAULT_FOCUS_MS, 5 * MINUTE, 120 * MINUTE)
  const shortBreakDurationMs = normalizeDuration(overrides.shortBreakDurationMs, DEFAULT_BREAK_MS, MINUTE, 30 * MINUTE)
  const timer = {
    phase: 'focus',
    remainingMs: focusDurationMs,
    durationMs: focusDurationMs,
    focusDurationMs,
    shortBreakDurationMs,
    longBreakDurationMs: LONG_BREAK_MS,
    startedAt: null,
    subjectId: overrides.subjectId ?? null,
    blockId: overrides.blockId ?? null,
    customFocusId: typeof overrides.customFocusId === 'string' ? overrides.customFocusId : null,
    breakActivityId: typeof overrides.breakActivityId === 'string' ? overrides.breakActivityId : 'chai',
    completedFocusCount: Math.max(0, Math.floor(Number(overrides.completedFocusCount) || 0)),
  }
  return timer
}

export function normalizeTimer(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return createInitialTimer()
  const focusDurationMs = normalizeDuration(value.focusDurationMs, DEFAULT_FOCUS_MS, 5 * MINUTE, 120 * MINUTE)
  const shortBreakDurationMs = normalizeDuration(value.shortBreakDurationMs, DEFAULT_BREAK_MS, MINUTE, 30 * MINUTE)
  const phase = phases.has(value.phase) ? value.phase : 'focus'
  const durationMs = normalizeDuration(value.durationMs, phaseLength({ focusDurationMs, shortBreakDurationMs, longBreakDurationMs: LONG_BREAK_MS }, phase), MINUTE, 120 * MINUTE)
  const base = {
    phase,
    durationMs,
    focusDurationMs,
    shortBreakDurationMs,
    longBreakDurationMs: LONG_BREAK_MS,
    startedAt: Number.isFinite(value.startedAt) ? value.startedAt : null,
    subjectId: typeof value.subjectId === 'string' ? value.subjectId : null,
    blockId: typeof value.blockId === 'string' ? value.blockId : null,
    customFocusId: typeof value.customFocusId === 'string' ? value.customFocusId : null,
    breakActivityId: typeof value.breakActivityId === 'string' ? value.breakActivityId : 'chai',
    completedFocusCount: Math.max(0, Math.floor(Number(value.completedFocusCount) || 0)),
  }
  if (Number.isFinite(value.endTs)) return { ...base, endTs: value.endTs }
  const remainingMs = Number.isFinite(value.remainingMs)
    ? Math.max(0, Math.min(durationMs, value.remainingMs))
    : durationMs
  return { ...base, remainingMs }
}

function remainingAt(timer, now) {
  if (Number.isFinite(timer.endTs)) return Math.max(0, timer.endTs - now)
  return Math.max(0, timer.remainingMs ?? timer.durationMs)
}

function withoutEndTs(timer) {
  const { endTs, ...paused } = timer
  return paused
}

export function useTimer({ onComplete } = {}) {
  const { timer: storedTimer, setTimer } = useAppState()
  const timer = useMemo(() => normalizeTimer(storedTimer), [storedTimer])
  const [now, setNow] = useState(() => Date.now())
  const completionHandler = useRef(onComplete)
  const completedEndRef = useRef(null)
  completionHandler.current = onComplete

  useEffect(() => {
    if (storedTimer === null) setTimer(timer)
  }, [setTimer, storedTimer, timer])

  useEffect(() => {
    const refresh = () => setNow(Date.now())
    refresh()
    document.addEventListener('visibilitychange', refresh)
    if (!Number.isFinite(timer.endTs)) {
      return () => document.removeEventListener('visibilitychange', refresh)
    }
    const interval = window.setInterval(refresh, 250)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [timer.endTs])

  useEffect(() => {
    if (!Number.isFinite(timer.endTs) || timer.endTs > now) return
    const completionKey = `${timer.phase}:${timer.endTs}`
    if (completedEndRef.current === completionKey) return
    completedEndRef.current = completionKey

    const completedPhase = timer.phase
    const completedFocusCount = completedPhase === 'focus'
      ? timer.completedFocusCount + 1
      : timer.completedFocusCount
    const elapsedMinutes = completedPhase === 'focus'
      ? Math.max(0, Math.floor((timer.durationMs - Math.max(0, timer.remainingMs ?? 0)) / MINUTE))
      : 0
    const event = {
      phase: completedPhase,
      subjectId: timer.subjectId,
      blockId: timer.blockId,
      customFocusId: timer.customFocusId,
      elapsedMinutes: completedPhase === 'focus'
        ? Math.max(0, Math.floor(timer.durationMs / MINUTE))
        : elapsedMinutes,
      completedFocusCount,
    }
    completionHandler.current?.(event)

    setTimer((currentValue) => {
      const current = normalizeTimer(currentValue)
      if (current.endTs !== timer.endTs || current.phase !== timer.phase) return currentValue
      if (completedPhase === 'focus') {
        const phase = completedFocusCount % 4 === 0 ? 'longBreak' : 'shortBreak'
        const durationMs = phaseLength(current, phase)
        const { endTs, ...rest } = current
        return {
          ...rest,
          phase,
          durationMs,
          remainingMs: durationMs,
          startedAt: null,
          blockId: null,
          completedFocusCount,
        }
      }
      const { endTs, ...rest } = current
      return {
        ...rest,
        phase: 'focus',
        durationMs: current.focusDurationMs,
        remainingMs: current.focusDurationMs,
        startedAt: null,
        blockId: null,
      }
    })
  }, [now, setTimer, timer])

  const remainingMs = remainingAt(timer, now)
  const isRunning = Number.isFinite(timer.endTs)
  const isPaused = !isRunning && timer.startedAt !== null
  const isIdle = !isRunning && timer.startedAt === null

  const start = useCallback(() => {
    const startedNow = Date.now()
    setTimer((currentValue) => {
      const current = normalizeTimer(currentValue)
      if (Number.isFinite(current.endTs)) return current
      const remaining = Math.max(0, current.remainingMs ?? current.durationMs)
      const { remainingMs, ...running } = current
      return {
        ...running,
        endTs: startedNow + remaining,
        startedAt: current.startedAt ?? startedNow,
      }
    })
    setNow(startedNow)
  }, [setTimer])

  const pause = useCallback(() => {
    const pausedAt = Date.now()
    setTimer((currentValue) => {
      const current = normalizeTimer(currentValue)
      if (!Number.isFinite(current.endTs)) return current
      const remaining = Math.max(0, current.endTs - pausedAt)
      return { ...withoutEndTs(current), remainingMs: remaining }
    })
    setNow(pausedAt)
  }, [setTimer])

  const reset = useCallback(() => {
    setTimer((currentValue) => {
      const current = normalizeTimer(currentValue)
      return {
        ...createInitialTimer(current),
        subjectId: current.subjectId,
        blockId: current.blockId,
      }
    })
  }, [setTimer])

  const setDurations = useCallback((focusMinutes, breakMinutes) => {
    const focusDurationMs = Number(focusMinutes) * MINUTE
    const shortBreakDurationMs = Number(breakMinutes) * MINUTE
    if (!Number.isInteger(Number(focusMinutes)) || !Number.isInteger(Number(breakMinutes))
      || focusDurationMs < 5 * MINUTE || focusDurationMs > 120 * MINUTE
      || shortBreakDurationMs < MINUTE || shortBreakDurationMs > 30 * MINUTE) return
    setTimer((currentValue) => {
      const current = normalizeTimer(currentValue)
      if (Number.isFinite(current.endTs) || current.startedAt !== null) return current
      return {
        ...current,
        phase: 'focus',
        durationMs: focusDurationMs,
        focusDurationMs,
        shortBreakDurationMs,
        remainingMs: focusDurationMs,
      }
    })
  }, [setTimer])

  const setPhase = useCallback((phase) => {
    if (!phases.has(phase)) return
    setTimer((currentValue) => {
      const current = normalizeTimer(currentValue)
      if (Number.isFinite(current.endTs) || current.startedAt !== null || current.phase === phase) return current
      const durationMs = phaseLength(current, phase)
      return {
        ...current,
        phase,
        durationMs,
        remainingMs: durationMs,
        startedAt: null,
        blockId: null,
      }
    })
  }, [setTimer])

  const setSession = useCallback((session = {}) => {
    setTimer((currentValue) => {
      const current = normalizeTimer(currentValue)
      if (Number.isFinite(current.endTs)) return current
      const hasSubjectId = Object.prototype.hasOwnProperty.call(session, 'subjectId')
      const hasCustomFocusId = Object.prototype.hasOwnProperty.call(session, 'customFocusId')
      const subjectId = hasSubjectId ? session.subjectId ?? null : current.subjectId
      const customFocusId = subjectId
        ? null
        : hasCustomFocusId ? session.customFocusId ?? null : current.customFocusId
      const blockId = subjectId && customFocusId === null
        ? (Object.prototype.hasOwnProperty.call(session, 'blockId') ? session.blockId ?? null : current.blockId)
        : null
      return {
        ...current,
        subjectId,
        customFocusId,
        blockId,
        breakActivityId: typeof session.breakActivityId === 'string' ? session.breakActivityId : current.breakActivityId,
      }
    })
  }, [setTimer])

  const finish = useCallback(() => {
    const finishedAt = Date.now()
    const current = normalizeTimer(storedTimer)
    const remaining = remainingAt(current, finishedAt)
    const elapsedMinutes = current.phase === 'focus'
      ? Math.max(0, Math.floor((current.durationMs - remaining) / MINUTE))
      : 0
    const result = {
      phase: current.phase,
      elapsedMinutes,
      subjectId: current.subjectId,
      blockId: current.blockId,
      customFocusId: current.customFocusId,
    }
    setTimer({
      ...createInitialTimer(current),
      subjectId: current.subjectId,
      blockId: null,
    })
    setNow(finishedAt)
    return result
  }, [setTimer, storedTimer])

  return {
    timer,
    phase: timer.phase,
    remainingMs,
    durationMs: timer.durationMs,
    progress: timer.durationMs > 0 ? Math.min(1, Math.max(0, 1 - remainingMs / timer.durationMs)) : 0,
    isRunning,
    isPaused,
    isIdle,
    start,
    resume: start,
    pause,
    reset,
    setDurations,
    setPhase,
    setSession,
    finish,
  }
}
