import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ChaiCupDoodle } from '../components/Doodles'
import { Button } from '../components/Button'
import { CustomSelect } from '../components/CustomSelect'
import { Card } from '../components/Card'
import { PageIntro } from './PageIntro'
import { useAppState } from '../AppStateContext'
import { useTimer } from '../hooks/useTimer'
import { t } from '../i18n'
import { formatDate, todayLocal } from '../utils/dates'
import { createId } from '../utils/ids'

const MINUTE = 60_000
const presets = [
  { id: '25-5', focus: 25, pause: 5 },
  { id: '50-10', focus: 50, pause: 10 },
]
const ringCircumference = 2 * Math.PI * 86
const builtInBreaks = ['chai', 'stretch', 'walk']

function normalizeTimerActivities(value) {
  const normalizeList = (items) => Array.isArray(items)
    ? items.filter((item) => item && typeof item.id === 'string' && typeof item.name === 'string' && item.name.trim())
      .map((item) => ({ id: item.id, name: item.name.trim() }))
    : []
  return {
    focus: normalizeList(value?.focus),
    breaks: normalizeList(value?.breaks),
  }
}

function formatCountdown(milliseconds) {
  const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

function getPresetId(timer) {
  const focus = timer.focusDurationMs / MINUTE
  const pause = timer.shortBreakDurationMs / MINUTE
  return presets.find((preset) => preset.focus === focus && preset.pause === pause)?.id ?? 'custom'
}

export function TimerPage({ language }) {
  const { subjects, blocks, setBlocks, logs, addLog, removeLog, prefs, setPrefs } = useAppState()
  const activities = normalizeTimerActivities(prefs.timerActivities)
  const [searchParams] = useSearchParams()
  const blockQuery = searchParams.get('block')
  const linkedBlock = blocks.find((block) => block.id === blockQuery)
  const notificationRequested = useRef(Boolean(prefs.notificationPrompted))
  const audioContext = useRef(null)
  const toastTimeout = useRef(null)
  const prefilledBlock = useRef(null)
  const [toast, setToast] = useState(null)

  function showToast(message) {
    setToast(message)
    window.clearTimeout(toastTimeout.current)
    toastTimeout.current = window.setTimeout(() => setToast(null), 6000)
  }

  function playBeep() {
    const context = audioContext.current
    if (!context || context.state !== 'running') return
    try {
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      const startsAt = context.currentTime
      oscillator.type = 'sine'
      oscillator.frequency.setValueAtTime(740, startsAt)
      gain.gain.setValueAtTime(0.0001, startsAt)
      gain.gain.exponentialRampToValueAtTime(0.16, startsAt + 0.025)
      gain.gain.exponentialRampToValueAtTime(0.0001, startsAt + 0.28)
      oscillator.connect(gain)
      gain.connect(context.destination)
      oscillator.start(startsAt)
      oscillator.stop(startsAt + 0.3)
    } catch {
      // A toast remains available if browser audio is unavailable.
    }
  }

  function recordFocusSession(session) {
    if (session.phase !== 'focus' || session.elapsedMinutes < 5) return

    if (session.blockId) {
      setBlocks((current) => current.map((block) => (
        block.id === session.blockId && !block.done ? { ...block, done: true } : block
      )))

      const linkedLogs = logs.filter((log) => log.blockId === session.blockId)
      const existingTimerLogs = linkedLogs.filter((log) => log.source === 'timer')
      linkedLogs.filter((log) => log.source !== 'timer').forEach((log) => removeLog(log.id))
      existingTimerLogs.slice(1).forEach((log) => removeLog(log.id))
      if (existingTimerLogs.length > 0) return
    }

    addLog({
      id: createId('log'),
      date: todayLocal(),
      minutes: session.elapsedMinutes,
      source: 'timer',
      subjectId: session.subjectId ?? null,
      blockId: session.blockId ?? null,
      customFocusId: session.customFocusId ?? null,
      activityName: session.customFocusId
        ? activities.focus.find((activity) => activity.id === session.customFocusId)?.name ?? session.activityName ?? null
        : null,
      createdAt: Date.now(),
    })
  }

  function handleTimerComplete(event) {
    if (event.phase === 'focus') recordFocusSession(event)
    playBeep()
    const isFocus = event.phase === 'focus'
    const title = t(isFocus ? 'pages.timer.focusCompleteTitle' : 'pages.timer.breakCompleteTitle', language)
    const message = t(isFocus ? 'pages.timer.focusCompleteMessage' : 'pages.timer.breakCompleteMessage', language)
    try {
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(title, { body: message, tag: 'parhai-plan-timer' })
        return
      }
    } catch {
      // Fall back to an in-page notice when OS notifications cannot be shown.
    }
    showToast(`${title} ${message}`)
  }

  const timer = useTimer({ onComplete: handleTimerComplete })
  const [selectedPreset, setSelectedPreset] = useState(() => getPresetId(timer.timer))
  const [customFocus, setCustomFocus] = useState(() => timer.timer.focusDurationMs / MINUTE)
  const [customPause, setCustomPause] = useState(() => timer.timer.shortBreakDurationMs / MINUTE)
  const [newFocusActivity, setNewFocusActivity] = useState('')
  const [newBreakActivity, setNewBreakActivity] = useState('')
  const originalTitle = useRef(document.title)
  const customValuesAreValid = Number.isInteger(Number(customFocus))
    && Number.isInteger(Number(customPause))
    && Number(customFocus) >= 5 && Number(customFocus) <= 120
    && Number(customPause) >= 1 && Number(customPause) <= 30
  const isBreak = timer.phase === 'shortBreak' || timer.phase === 'longBreak'
  const timerCardActive = timer.isRunning || timer.isPaused || isBreak
  const displayTime = formatCountdown(timer.remainingMs)
  const selectedSubject = useMemo(
    () => subjects.find((subject) => subject.id === timer.timer.subjectId),
    [subjects, timer.timer.subjectId],
  )
  const selectedFocusActivity = activities.focus.find((activity) => activity.id === timer.timer.customFocusId)
  const selectedBreakActivity = activities.breaks.find((activity) => activity.id === timer.timer.breakActivityId)
  const selectedBreakName = selectedBreakActivity?.name
    ?? (builtInBreaks.includes(timer.timer.breakActivityId) ? t(`pages.timer.breakOptions.${timer.timer.breakActivityId}`, language) : t('pages.timer.breakOptions.chai', language))
  const phaseLabel = isBreak ? selectedBreakName : t(`pages.timer.phases.${timer.phase}`, language)
  const focusName = selectedSubject?.name ?? selectedFocusActivity?.name ?? t('pages.timer.noSubject', language)
  const focusSelection = timer.timer.customFocusId
    ? `activity:${timer.timer.customFocusId}`
    : timer.timer.subjectId ? `subject:${timer.timer.subjectId}` : ''
  const savedBlock = blocks.find((block) => block.id === timer.timer.blockId)

  useEffect(() => {
    if (!linkedBlock || prefilledBlock.current === linkedBlock.id) return
    prefilledBlock.current = linkedBlock.id
    if (!timer.isRunning) timer.setSession({ subjectId: linkedBlock.subjectId, blockId: linkedBlock.id })
  }, [linkedBlock, timer.isRunning, timer.setSession])

  useEffect(() => () => {
    document.title = originalTitle.current
    window.clearTimeout(toastTimeout.current)
    audioContext.current?.close?.()
  }, [])

  useEffect(() => {
    document.title = timer.isRunning
      ? `${displayTime} ${phaseLabel} | Parhai Plan`
      : `${phaseLabel} | Parhai Plan`
  }, [displayTime, phaseLabel, timer.isRunning])

  function applyPreset(id) {
    setSelectedPreset(id)
    const preset = presets.find((item) => item.id === id)
    if (preset) {
      setCustomFocus(preset.focus)
      setCustomPause(preset.pause)
      timer.setDurations(preset.focus, preset.pause)
    }
  }

  function applyCustom() {
    if (!customValuesAreValid) return
    timer.setDurations(Number(customFocus), Number(customPause))
    setSelectedPreset('custom')
  }

  function updateFocusSelection(value) {
    if (value.startsWith('activity:')) {
      timer.setSession({ subjectId: null, customFocusId: value.slice('activity:'.length), blockId: null })
      return
    }
    if (value.startsWith('subject:')) {
      timer.setSession({ subjectId: value.slice('subject:'.length), customFocusId: null, blockId: null })
      return
    }
    timer.setSession({ subjectId: null, customFocusId: null, blockId: null })
  }

  function addActivity(kind, name) {
    const trimmedName = name.trim()
    if (!trimmedName) return
    const id = createId(kind === 'focus' ? 'focus' : 'break')
    setPrefs((current) => {
      const currentActivities = normalizeTimerActivities(current.timerActivities)
      return {
        ...current,
        timerActivities: {
          ...currentActivities,
          [kind]: [...currentActivities[kind], { id, name: trimmedName }],
        },
      }
    })
    if (kind === 'focus') {
      timer.setSession({ subjectId: null, customFocusId: id, blockId: null })
      setNewFocusActivity('')
    } else {
      timer.setSession({ breakActivityId: id })
      setNewBreakActivity('')
    }
  }

  function finishTimer() {
    const session = timer.finish()
    recordFocusSession(session)
  }

  function startTimer() {
    if (!notificationRequested.current) {
      notificationRequested.current = true
      setPrefs((current) => ({ ...current, notificationPrompted: true }))
      if ('Notification' in window && Notification.permission === 'default') {
        try {
          Notification.requestPermission().catch(() => {})
        } catch {
          showToast(t('pages.timer.notificationsUnavailable', language))
        }
      }
    }

    if (!audioContext.current) {
      const AudioContextClass = window.AudioContext ?? window.webkitAudioContext
      if (AudioContextClass) {
        try {
          audioContext.current = new AudioContextClass()
        } catch {
          audioContext.current = null
        }
      }
    }
    const resumeAudio = audioContext.current?.resume?.()
    resumeAudio?.catch?.(() => {})
    timer.start()
  }

  const today = todayLocal()
  const todaySessions = [...logs]
    .filter((log) => log.date === today)
    .sort((left, right) => (right.createdAt ?? 0) - (left.createdAt ?? 0))
  const todayTotalMinutes = todaySessions.reduce((total, session) => total + Math.max(0, Number(session.minutes) || 0), 0)
  const canConfigure = timer.isIdle && timer.phase === 'focus'
  const canEditActivities = timer.isIdle
  const elapsedMinutes = Math.floor((timer.durationMs - timer.remainingMs) / MINUTE)
  const canFinish = !timer.isIdle && timer.phase === 'focus' && elapsedMinutes >= 5
  const cycleProgress = timer.phase === 'longBreak' ? 4 : timer.timer.completedFocusCount % 4
  const statusKey = timer.isRunning ? 'statusRunning' : timer.isPaused ? 'statusPaused' : 'statusReady'

  return (
    <>
      <PageIntro
        eyebrow={t('pages.timer.eyebrow', language)}
        title={t('pages.timer.title', language)}
        description={t('pages.timer.description', language)}
        numeral="III"
      />
      <section className="timer-page" aria-label={t('pages.timer.title', language)}>
        <Card className={`timer-card${timerCardActive ? ' timer-card--active' : ''}`}>
          <div className="timer-card__layout">
            <section className={`timer-stage${isBreak ? ' timer-stage--break' : ''}`} aria-label={phaseLabel}>
              <div className="timer-stage__heading">
                <div>
                  <p className="eyebrow">{t('pages.timer.workflowEyebrow', language)}</p>
                  <h2>{phaseLabel}</h2>
                </div>
                <span className={`timer-stage__status timer-stage__status--${statusKey}`}>
                  {t(`pages.timer.${statusKey}`, language)}
                </span>
              </div>

              <div className={`timer-display${isBreak ? ' timer-display--break' : ''}`}>
                <svg className="timer-ring" viewBox="0 0 200 200" role="img" aria-label={t('pages.timer.countdownLabel', language)}>
                  <circle className="timer-ring__track" cx="100" cy="100" r="86" />
                  <circle
                    className="timer-ring__progress"
                    cx="100"
                    cy="100"
                    r="86"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringCircumference * (1 - timer.progress)}
                  />
                </svg>
                <div className="timer-display__readout" role="timer" aria-live="off">
                  <span className="timer-display__phase">{phaseLabel}</span>
                  <strong>{displayTime}</strong>
                  <small>{isBreak ? selectedBreakName : focusName}</small>
                </div>
              </div>

              {isBreak && timer.timer.breakActivityId === 'chai' ? <div className="timer-break-doodle" aria-hidden="true"><ChaiCupDoodle /></div> : null}

              <div className="timer-cycle" role="group" aria-label={t('pages.timer.cycleProgress', language).replace('{count}', String(cycleProgress))}>
                <div className="timer-cycle__steps" aria-hidden="true">
                  {[0, 1, 2, 3].map((step) => (
                    <span className={step < cycleProgress ? 'is-complete' : ''} key={step} />
                  ))}
                </div>
                <p>{t('pages.timer.cycleProgress', language).replace('{count}', String(cycleProgress))}</p>
              </div>

              <div className="timer-controls">
                {timer.isRunning ? (
                  <Button className="timer-controls__primary" variant="outline" onClick={timer.pause}>
                    {t('pages.timer.pause', language)}
                  </Button>
                ) : (
                  <Button className="timer-controls__primary" disabled={!isBreak && selectedPreset === 'custom' && !customValuesAreValid} onClick={startTimer}>
                    {timer.isPaused
                      ? t('pages.timer.resume', language)
                      : isBreak
                        ? t('pages.timer.startBreak', language)
                        : t('pages.timer.start', language)}
                  </Button>
                )}
                {timer.phase === 'focus' && !timer.isIdle ? (
                  <Button variant="accent" disabled={!canFinish} onClick={finishTimer}>
                    {t('pages.timer.finishAndLog', language)}
                  </Button>
                ) : null}
                {isBreak ? (
                  <Button variant="outline" onClick={timer.reset}>{t('pages.timer.skipBreak', language)}</Button>
                ) : (
                  <Button variant="outline" onClick={timer.reset}>{t('pages.timer.reset', language)}</Button>
                )}
              </div>
              {timer.phase === 'focus' && !timer.isIdle && !canFinish ? (
                <p className="timer-stage__hint">{t('pages.timer.finishHint', language)}</p>
              ) : null}
            </section>

            <aside className="timer-setup" aria-labelledby="timer-setup-title">
              <div className="timer-setup__heading">
                <p className="eyebrow">{t('pages.timer.presetsLabel', language)}</p>
                <h2 id="timer-setup-title">{t('pages.timer.setupTitle', language)}</h2>
                <p>{t('pages.timer.setupDescription', language)}</p>
              </div>

              <div className="timer-presets" role="group" aria-label={t('pages.timer.presetsLabel', language)}>
                {presets.map((preset) => (
                  <Button
                    className="timer-preset"
                    key={preset.id}
                    variant={selectedPreset === preset.id ? 'accent' : 'outline'}
                    disabled={!canConfigure}
                    aria-pressed={selectedPreset === preset.id}
                    onClick={() => applyPreset(preset.id)}
                  >
                    <span className="timer-preset__focus"><strong>{preset.focus}</strong><small>{t('pages.timer.minutesShort', language)} {t('pages.timer.phases.focus', language).toLocaleLowerCase()}</small></span>
                    <span className="timer-preset__break"><strong>{preset.pause}</strong><small>{t('pages.timer.minutesShort', language)} {t('pages.timer.phases.shortBreak', language).toLocaleLowerCase()}</small></span>
                  </Button>
                ))}
                <Button
                  className="timer-preset timer-preset--custom"
                  variant={selectedPreset === 'custom' ? 'accent' : 'outline'}
                  disabled={!canConfigure}
                  aria-pressed={selectedPreset === 'custom'}
                  onClick={() => setSelectedPreset('custom')}
                >
                  <strong>{t('pages.timer.custom', language)}</strong>
                  <small>{t('pages.timer.customHint', language)}</small>
                </Button>
              </div>

              {selectedPreset === 'custom' ? (
                <div className="timer-custom">
                  <label>
                    <span>{t('pages.timer.focusMinutes', language)}</span>
                    <input
                      type="number"
                      min="5"
                      max="120"
                      step="1"
                      value={customFocus}
                      aria-invalid={!customValuesAreValid}
                      disabled={!canConfigure}
                      onChange={(event) => setCustomFocus(event.target.value)}
                      onBlur={applyCustom}
                    />
                  </label>
                  <label>
                    <span>{t('pages.timer.breakMinutes', language)}</span>
                    <input
                      type="number"
                      min="1"
                      max="30"
                      step="1"
                      value={customPause}
                      aria-invalid={!customValuesAreValid}
                      disabled={!canConfigure}
                      onChange={(event) => setCustomPause(event.target.value)}
                      onBlur={applyCustom}
                    />
                  </label>
                  <p className={customValuesAreValid ? '' : 'form-error'}>
                    {t(customValuesAreValid ? 'pages.timer.customHint' : 'pages.timer.customError', language)}
                  </p>
                </div>
              ) : null}

              <fieldset className="timer-mode-switch" disabled={!timer.isIdle}>
                <legend>{t('pages.timer.sessionType', language)}</legend>
                <label className={!isBreak ? 'is-selected' : ''}>
                  <input
                    checked={!isBreak}
                    name="timer-mode"
                    onChange={() => timer.setPhase('focus')}
                    type="radio"
                    value="subject"
                  />
                  <span>{t('pages.timer.subjectMode', language)}</span>
                </label>
                <label className={isBreak ? 'is-selected' : ''}>
                  <input
                    checked={isBreak}
                    name="timer-mode"
                    onChange={() => timer.setPhase('shortBreak')}
                    type="radio"
                    value="break"
                  />
                  <span>{t('pages.timer.breakMode', language)}</span>
                </label>
              </fieldset>

              {!isBreak ? (
                <div className="timer-picker-row">
                  <label className="timer-subject-picker">
                    <span>{t('pages.timer.focusOnLabel', language)}</span>
                    <CustomSelect
                      ariaLabel={t('pages.timer.focusOnLabel', language)}
                      value={focusSelection}
                      disabled={!canConfigure}
                      onChange={updateFocusSelection}
                      options={[
                        { value: '', label: t('pages.timer.noSubject', language) },
                        ...subjects.map((subject) => ({ value: `subject:${subject.id}`, label: `${t('pages.timer.subjectOption', language)} · ${subject.name}` })),
                        ...activities.focus.map((activity) => ({ value: `activity:${activity.id}`, label: `${t('pages.timer.customFocusOption', language)} · ${activity.name}` })),
                      ]}
                    />
                  </label>
                  {savedBlock ? (
                    <div className="timer-linked-block">
                      <span>{t('pages.timer.linkedBlock', language)}</span>
                      <strong>{selectedSubject?.name}</strong>
                      <time dateTime={`${savedBlock.date}T${savedBlock.start}`}>
                        {formatDate(savedBlock.date)} · {savedBlock.start}–{savedBlock.end}
                      </time>
                    </div>
                  ) : blockQuery && linkedBlock && prefilledBlock.current !== linkedBlock.id ? (
                    <p className="timer-linked-block__hint">{t('pages.timer.loadingBlock', language)}</p>
                  ) : null}
                  <div className="timer-activity-editors">
                    <form className="timer-activity-form" onSubmit={(event) => { event.preventDefault(); addActivity('focus', newFocusActivity) }}>
                      <label>
                        <span>{t('pages.timer.addFocusActivity', language)}</span>
                        <input
                          maxLength="60"
                          value={newFocusActivity}
                          disabled={!canEditActivities}
                          onChange={(event) => setNewFocusActivity(event.target.value)}
                          placeholder={t('pages.timer.focusActivityPlaceholder', language)}
                        />
                      </label>
                      <Button type="submit" variant="outline" disabled={!canEditActivities || !newFocusActivity.trim()}>
                        {t('pages.timer.saveActivity', language)}
                      </Button>
                    </form>
                  </div>
                </div>
              ) : (
                <div className="timer-picker-row">
                  <label className="timer-subject-picker">
                    <span>{t('pages.timer.breakActivityLabel', language)}</span>
                    <CustomSelect
                      ariaLabel={t('pages.timer.breakActivityLabel', language)}
                      value={timer.timer.breakActivityId}
                      disabled={!timer.isIdle}
                      onChange={(breakActivityId) => timer.setSession({ breakActivityId })}
                      options={[
                        ...builtInBreaks.map((id) => ({ value: id, label: t(`pages.timer.breakOptions.${id}`, language) })),
                        ...activities.breaks.map((activity) => ({ value: activity.id, label: activity.name })),
                      ]}
                    />
                  </label>
                  <div className="timer-activity-editors">
                    <form className="timer-activity-form" onSubmit={(event) => { event.preventDefault(); addActivity('breaks', newBreakActivity) }}>
                      <label>
                        <span>{t('pages.timer.addBreakActivity', language)}</span>
                        <input
                          maxLength="60"
                          value={newBreakActivity}
                          disabled={!canEditActivities}
                          onChange={(event) => setNewBreakActivity(event.target.value)}
                          placeholder={t('pages.timer.breakActivityPlaceholder', language)}
                        />
                      </label>
                      <Button type="submit" variant="outline" disabled={!canEditActivities || !newBreakActivity.trim()}>
                        {t('pages.timer.saveActivity', language)}
                      </Button>
                    </form>
                  </div>
                </div>
              )}
            </aside>
          </div>
        </Card>

        <section className="timer-sessions" aria-labelledby="timer-sessions-title">
          <div className="timer-sessions__heading">
            <div>
              <p className="eyebrow">{formatDate(today)}</p>
              <h2 id="timer-sessions-title">{t('pages.timer.todaySessions', language)}</h2>
            </div>
            <div className="timer-sessions__total" aria-label={`${t('pages.timer.focusedToday', language)}: ${todayTotalMinutes} ${t('pages.timer.minutesShort', language)}`}>
              <strong>{todayTotalMinutes}</strong>
              <span>{t('pages.timer.minutesShort', language)}</span>
              <small>{t('pages.timer.focusedToday', language)}</small>
            </div>
          </div>
          {todaySessions.length > 0 ? (
            <ul className="timer-sessions__list">
              {todaySessions.map((session) => {
                const subject = subjects.find((item) => item.id === session.subjectId)
                return (
                  <li className="timer-session" key={session.id}>
                    <div>
                      <strong>{session.activityName ?? subject?.name ?? t('pages.timer.noSubject', language)}</strong>
                      <span>{t(session.source === 'timer' ? 'pages.timer.timerLog' : 'pages.timer.planLog', language)}</span>
                    </div>
                    <span className="timer-session__duration">{session.minutes} {t('pages.timer.minutesShort', language)}</span>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="timer-sessions__empty">{t('pages.timer.noTodaySessions', language)}</p>
          )}
        </section>
      </section>
      {toast ? (
        <div className="timer-toast" role="status" aria-live="polite">
          <p>{toast}</p>
          <button type="button" aria-label={t('pages.timer.dismissToast', language)} onClick={() => setToast(null)}>×</button>
        </div>
      ) : null}
    </>
  )
}
