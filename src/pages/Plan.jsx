import { AnimatePresence, m as motion, useReducedMotion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAppState } from '../AppStateContext'
import { Badge } from '../components/Badge'
import { BooksDoodle } from '../components/Doodles'
import { Button } from '../components/Button'
import { Card } from '../components/Card'

import { TimePicker } from '../components/TimePicker'
import { PageIntro } from './PageIntro'
import { t } from '../i18n'
import { createId } from '../utils/ids'
import { formatDate, parseLocalDate, todayLocal } from '../utils/dates'
import { generatePlan } from '../utils/planner'

const defaultSettings = {
  dailyHours: 4,
  dayStart: '09:00',
  dayEnd: '22:00',
  freeWeekdays: [],
  blockedSlots: [],
}

const weekdays = [0, 1, 2, 3, 4, 5, 6]
const slotPresets = [
  { key: 'fajr', start: '05:30' },
  { key: 'zuhr', start: '13:00' },
  { key: 'asr', start: '16:30' },
  { key: 'maghrib', start: '18:15' },
  { key: 'isha', start: '20:00' },
  { key: 'khana', start: '13:00' },
  { key: 'custom', start: '15:00' },
]
const pastelColors = ['mint', 'peach', 'sky', 'butter']

function timeToMinutes(value) {
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return null
  const [hours, minutes] = value.split(':').map(Number)
  return hours * 60 + minutes
}

function getSettingsErrors(settings) {
  const errors = {}
  const start = timeToMinutes(settings.dayStart)
  const end = timeToMinutes(settings.dayEnd)
  if (start === null) errors.dayStart = 'pages.plan.errors.dayStart'
  if (end === null) errors.dayEnd = 'pages.plan.errors.dayEnd'
  else if (start !== null && end <= start) errors.dayEnd = 'pages.plan.errors.dayRange'

  settings.blockedSlots.forEach((slot) => {
    if (slot.enabled === false) return
    const minutes = timeToMinutes(slot.start)
    const duration = Number(slot.duration)
    if (minutes === null || !Number.isInteger(duration) || duration < 5 || duration > 240 || minutes + duration > 1440) {
      errors[slot.id] = 'pages.plan.errors.blockedTime'
    }
  })
  return errors
}

function interpolate(key, values, language) {
  return Object.entries(values).reduce((text, [name, value]) => (
    text.replace(`{${name}}`, String(value))
  ), t(key, language))
}

function blocksMatch(current, generated) {
  if (current.length !== generated.length) return false
  const currentById = new Map(current.map((block) => [block.id, block]))
  const fields = ['date', 'start', 'end', 'subjectId', 'kind', 'done']
  return generated.every((block) => {
    const savedBlock = currentById.get(block.id)
    return savedBlock && fields.every((field) => savedBlock[field] === block[field])
  })
}

function weekStartForDate(value) {
  const date = parseLocalDate(value)
  if (!date) return null
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7))
  return todayLocal(date)
}

export function PlanPage({ language }) {
  const reduceMotion = useReducedMotion()
  const {
    subjects,
    settings,
    setSettings,
    blocks,
    setBlocks,
    timer,
    logs,
    addLog,
    removeLog,
  } = useAppState()

  const [settingsExpanded, setSettingsExpanded] = useState(() => Object.keys(settings ?? {}).length === 0)
  const [expandedWeekKeys, setExpandedWeekKeys] = useState(null)
  const today = todayLocal()
  const values = useMemo(() => ({
    ...defaultSettings,
    ...settings,
    freeWeekdays: Array.isArray(settings.freeWeekdays) ? settings.freeWeekdays : [],
    blockedSlots: Array.isArray(settings.blockedSlots) ? settings.blockedSlots : [],
  }), [settings])
  const errors = getSettingsErrors(values)
  const dailyHoursAreValid = Number.isInteger(Number(values.dailyHours))
    && Number(values.dailyHours) >= 1 && Number(values.dailyHours) <= 12
  const settingsAreValid = dailyHoursAreValid && Object.keys(errors).length === 0
  const hasActiveLinkedSession = Boolean(timer?.blockId && Number.isFinite(timer.startedAt))
  const planningResult = useMemo(() => generatePlan({
    subjects,
    settings: values,
    today,
    blocks,
  }), [subjects, values, today, blocks])

  useEffect(() => {
    if (subjects.length === 0 || !settingsAreValid || hasActiveLinkedSession || blocksMatch(blocks, planningResult.blocks)) return
    setBlocks(planningResult.blocks)
  }, [blocks, hasActiveLinkedSession, planningResult.blocks, setBlocks, settingsAreValid, subjects.length])

  function updateSettings(changes) {
    setSettings((current) => ({ ...defaultSettings, ...current, ...changes }))
  }

  function addBlockedSlot(preset) {
    const slot = {
      id: createId('slot'),
      label: t(`pages.plan.slotNames.${preset.key}`, language),
      start: preset.start,
      duration: 20,
      enabled: true,
    }
    updateSettings({ blockedSlots: [...values.blockedSlots, slot] })
  }

  function updateBlockedSlot(id, changes) {
    updateSettings({
      blockedSlots: values.blockedSlots.map((slot) => (
        slot.id === id ? { ...slot, ...changes } : slot
      )),
    })
  }

  function removeBlockedSlot(id) {
    updateSettings({ blockedSlots: values.blockedSlots.filter((slot) => slot.id !== id) })
  }

  function toggleWeekday(day) {
    const freeWeekdays = values.freeWeekdays.includes(day)
      ? values.freeWeekdays.filter((value) => value !== day)
      : [...values.freeWeekdays, day]
    updateSettings({ freeWeekdays })
  }

  function toggleBlock(block, done) {
    setBlocks((current) => {
      let found = false
      const updated = current.map((savedBlock) => {
        if (savedBlock.id !== block.id) return savedBlock
        found = true
        return { ...savedBlock, done }
      })
      return found ? updated : [...updated, { ...block, done }]
    })

    if (done) {
      addLog({
        id: createId('log'),
        blockId: block.id,
        subjectId: block.subjectId,
        date: block.date,
        minutes: 25,
        source: 'plan-checkbox',
      })
    } else {
      logs.filter((log) => log.blockId === block.id).forEach((log) => removeLog(log.id))
    }
  }


  const subjectIndexes = new Map([...subjects]
    .sort((left, right) => left.examDate.localeCompare(right.examDate) || left.name.localeCompare(right.name))
    .map((subject, index) => [subject.id, index]))
  const displayBlocks = settingsAreValid && !hasActiveLinkedSession ? planningResult.blocks : blocks
  const dayMap = new Map(planningResult.days.map((day) => [day.date, day]))
  for (const block of displayBlocks) {
    if (!dayMap.has(block.date)) {
      const parsedDate = parseLocalDate(block.date)
      dayMap.set(block.date, {
        date: block.date,
        isFree: parsedDate ? values.freeWeekdays.includes(parsedDate.getDay()) : false,
        exams: subjects.filter((subject) => subject.examDate === block.date),
      })
    }
  }
  const displayDays = [...dayMap.values()].sort((left, right) => left.date.localeCompare(right.date))
  const weekMap = new Map()
  for (const day of displayDays) {
    const key = weekStartForDate(day.date) ?? day.date
    if (!weekMap.has(key)) weekMap.set(key, { key, days: [] })
    weekMap.get(key).days.push(day)
  }
  const displayWeeks = [...weekMap.values()]
  const currentWeekKey = weekStartForDate(today)
  const defaultExpandedWeekKey = displayWeeks.find((week) => week.key === currentWeekKey)?.key ?? displayWeeks[0]?.key
  const openWeekKeys = expandedWeekKeys ?? new Set(defaultExpandedWeekKey ? [defaultExpandedWeekKey] : [])
  const activeBlockedSlotCount = values.blockedSlots.filter((slot) => slot.enabled).length

  return (
    <>
      <PageIntro
        eyebrow={t('pages.plan.eyebrow', language)}
        title={t('pages.plan.title', language)}
        description={t('pages.plan.description', language)}
        doodle={BooksDoodle}
        numeral="II"
      />

      {subjects.length === 0 ? (
        <Card className="planner-empty">
          <h2>{t('pages.plan.emptyTitle', language)}</h2>
          <p>{t('pages.plan.emptyDescription', language)}</p>
          <Link className="button button--dark" to="/">{t('pages.plan.addSubjectLink', language)}</Link>
        </Card>
      ) : null}

      {subjects.length > 0 ? (
        <section className="planner-settings" aria-labelledby="planner-settings-title">
        <motion.div
          className="planner-settings__intro"
          initial={reduceMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, ease: [0.22, 0.7, 0.25, 1] }}
        >
          <div className="planner-settings__intro-copy">
            <p className="eyebrow">{t('pages.plan.settingsEyebrow', language)}</p>
            <h2 id="planner-settings-title">{t('pages.plan.settingsTitle', language)}</h2>
            <p className="planner-section-help">{t('pages.plan.settingsHelp', language)}</p>
            {hasActiveLinkedSession ? (
              <p className="planner-settings__deferred" role="status">{t('pages.plan.settingsDeferred', language)}</p>
            ) : null}
            <Button
              className="planner-settings__toggle"
              variant={settingsExpanded ? 'outline' : 'accent'}
              aria-expanded={settingsExpanded}
              aria-controls="planner-settings-form"
              onClick={() => setSettingsExpanded((expanded) => !expanded)}
            >
              {t(settingsExpanded ? 'pages.plan.hideSettings' : 'pages.plan.editSettings', language)}
            </Button>
          </div>
          <div className="planner-settings__snapshot" role="group" aria-label={`${values.dailyHours} ${t('pages.plan.hoursPerDay', language)}, ${activeBlockedSlotCount} ${t('pages.plan.blockedSlots', language)}`}>
            <div className="planner-settings__snapshot-hours">
              <strong>{dailyHoursAreValid ? values.dailyHours : '-'}</strong>
              <span>{t('pages.plan.hoursPerDay', language)}</span>
            </div>
            <div className="planner-settings__snapshot-slots">
              <strong>{activeBlockedSlotCount}</strong>
              <span>{t('pages.plan.blockedSlots', language)}</span>
            </div>
          </div>
        </motion.div>
        <div className="planner-settings__form-wrap" id="planner-settings-form">
          <AnimatePresence initial={false}>
            {settingsExpanded ? (
              <motion.div
                initial={reduceMotion ? false : { opacity: 0, height: 0, y: -8 }}
                animate={{ opacity: 1, height: 'auto', y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, height: 0, y: -8 }}
                transition={{ duration: 0.28, ease: [0.22, 0.7, 0.25, 1] }}
                style={{ overflow: 'hidden' }}
              >
        <Card className="planner-settings__card">
          <div className="planner-settings__grid">
            <div className="planner-field">
              <label htmlFor="daily-hours">{t('pages.plan.dailyHours', language)}</label>
              <div className="planner-field__input-wrap">
                <input
                  id="daily-hours"
                  type="number"
                  min="1"
                  max="12"
                  step="1"
                  value={values.dailyHours}
                  aria-invalid={!dailyHoursAreValid}
                  onChange={(event) => updateSettings({ dailyHours: event.target.value === '' ? '' : Number(event.target.value) })}
                />
                <span>{t('pages.plan.hoursPerDay', language)}</span>
              </div>
              {!dailyHoursAreValid
                ? <p className="form-error">{t('pages.plan.errors.dailyHours', language)}</p>
                : null}
            </div>
            <div className="planner-field">
              <label htmlFor="day-start">{t('pages.plan.dayStart', language)}</label>
              <TimePicker
                id="day-start"
                value={values.dayStart}
                invalid={Boolean(errors.dayStart)}
                language={language}
                onChange={(value) => updateSettings({ dayStart: value })}
              />
              {errors.dayStart ? <p className="form-error">{t(errors.dayStart, language)}</p> : null}
            </div>
            <div className="planner-field">
              <label htmlFor="day-end">{t('pages.plan.dayEnd', language)}</label>
              <TimePicker
                id="day-end"
                value={values.dayEnd}
                invalid={Boolean(errors.dayEnd)}
                language={language}
                onChange={(value) => updateSettings({ dayEnd: value })}
              />
              {errors.dayEnd ? <p className="form-error">{t(errors.dayEnd, language)}</p> : null}
            </div>
          </div>
          <fieldset className="planner-weekdays">
            <legend>{t('pages.plan.freeDays', language)}</legend>
            <div className="planner-weekdays__list">
              {weekdays.map((day) => (
                <label className="planner-weekday" key={day}>
                  <input
                    type="checkbox"
                    checked={values.freeWeekdays.includes(day)}
                    onChange={() => toggleWeekday(day)}
                  />
                  <span>{t(`pages.plan.weekdays.${day}`, language)}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="planner-slots">
            <div className="planner-slots__heading">
              <div>
                <h3>{t('pages.plan.blockedSlots', language)}</h3>
                <p>{t('pages.plan.blockedSlotsHint', language)}</p>
              </div>
            </div>
            <div className="planner-slots__quick-add" aria-label={t('pages.plan.quickAdd', language)}>
              {slotPresets.map((preset) => (
                <Button
                  className="planner-chip"
                  key={preset.key}
                  variant="outline"
                  onClick={() => addBlockedSlot(preset)}
                >
                  + {t(`pages.plan.slotNames.${preset.key}`, language)}
                </Button>
              ))}
            </div>
            {values.blockedSlots.length > 0 ? (
              <div className="planner-slots__list">
                <AnimatePresence initial={false}>
                  {values.blockedSlots.map((slot, index) => (
                    <motion.div
                      className={`planner-slot${slot.enabled ? '' : ' planner-slot--disabled'}`}
                      key={slot.id}
                      layout={!reduceMotion}
                      initial={reduceMotion ? false : { opacity: 0, y: 12, scale: 0.985 }}
                      animate={{ opacity: slot.enabled ? 1 : 0.65, y: 0, scale: 1 }}
                      exit={reduceMotion ? undefined : { opacity: 0, y: -8, scale: 0.985 }}
                      transition={{ duration: 0.22, delay: reduceMotion ? 0 : Math.min(index * 0.04, 0.2) }}
                    >
                    <div className="planner-slot__fields">
                      <label className="planner-field planner-field--slot">
                        <span>{t('pages.plan.slotLabel', language)}</span>
                        <input
                          type="text"
                          value={slot.label}
                          onChange={(event) => updateBlockedSlot(slot.id, { label: event.target.value })}
                        />
                      </label>
                      <label className="planner-field planner-field--slot">
                        <span>{t('pages.plan.slotTime', language)}</span>
                        <TimePicker
                          id={`slot-time-${slot.id}`}
                          value={slot.start}
                          invalid={Boolean(errors[slot.id])}
                          language={language}
                          onChange={(value) => updateBlockedSlot(slot.id, { start: value })}
                        />
                      </label>
                      <label className="planner-field planner-field--slot">
                        <span>{t('pages.plan.slotDuration', language)}</span>
                        <span className="planner-field__input-wrap">
                          <input
                            type="number"
                            min="5"
                            max="240"
                            step="5"
                            value={slot.duration}
                            aria-invalid={Boolean(errors[slot.id])}
                            onChange={(event) => updateBlockedSlot(slot.id, { duration: event.target.value === '' ? '' : Number(event.target.value) })}
                          />
                          <span>{t('pages.plan.minutesShort', language)}</span>
                        </span>
                      </label>
                    </div>
                    <div className="planner-slot__actions">
                      <label className="planner-toggle">
                        <input
                          type="checkbox"
                          checked={slot.enabled}
                          onChange={(event) => updateBlockedSlot(slot.id, { enabled: event.target.checked })}
                        />
                        <span>{t(slot.enabled ? 'pages.plan.slotOn' : 'pages.plan.slotOff', language)}</span>
                      </label>
                      <Button variant="outline" onClick={() => removeBlockedSlot(slot.id)}>
                        {t('pages.plan.removeSlot', language)}
                      </Button>
                    </div>
                    {errors[slot.id] ? <p className="form-error">{t(errors[slot.id], language)}</p> : null}
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            ) : (
              <p className="planner-slots__empty">{t('pages.plan.noBlockedSlots', language)}</p>
            )}
          </div>
        </Card>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
        </section>
      ) : null}

      {subjects.length > 0 ? (
        <motion.section
          className="planner-schedule"
          aria-labelledby="planner-schedule-title"
          initial={reduceMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.38 }}
        >
          <div className="planner-section-heading planner-schedule__heading">
            <div>
              <p className="eyebrow">{t('pages.plan.scheduleEyebrow', language)}</p>
              <h2 id="planner-schedule-title">{t('pages.plan.scheduleTitle', language)}</h2>
              <p className="planner-section-help">{t('pages.plan.scheduleHelp', language)}</p>
            </div>
          </div>
          {settingsAreValid && !hasActiveLinkedSession && planningResult.warning ? (
            <motion.div
              className="planner-warning"
              role="status"
              initial={reduceMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
            >
              <strong>{t('pages.plan.warningTitle', language)}</strong>
              <p>{interpolate('pages.plan.warningMessage', { hours: planningResult.warning.hoursShort.toFixed(1) }, language)}</p>
            </motion.div>
          ) : null}
          {displayWeeks.length > 0 ? (
            <div className="planner-weeks">
              {displayWeeks.map((week) => {
                const weekExpanded = openWeekKeys.has(week.key)
                const weekId = `planner-week-${week.key}`
                const weekHeadingId = `${weekId}-heading`
                const firstDate = week.days[0].date
                const lastDate = week.days[week.days.length - 1].date
                const weekRange = firstDate === lastDate
                  ? formatDate(firstDate)
                  : `${formatDate(firstDate)} – ${formatDate(lastDate)}`
                return (
                  <section className={`planner-week${weekExpanded ? ' is-open' : ''}`} key={week.key}>
                    <button
                      aria-controls={weekId}
                      aria-expanded={weekExpanded}
                      className="planner-week__toggle"
                      id={weekHeadingId}
                      onClick={() => setExpandedWeekKeys((current) => {
                        const next = new Set(current ?? (defaultExpandedWeekKey ? [defaultExpandedWeekKey] : []))
                        if (next.has(week.key)) next.delete(week.key)
                        else next.add(week.key)
                        return next
                      })}
                      type="button"
                    >
                      <span className="planner-week__title">
                        <span className="eyebrow">
                          {week.key === currentWeekKey
                            ? t('pages.plan.currentWeek', language)
                            : interpolate('pages.plan.weekOf', { date: formatDate(week.key) }, language)}
                        </span>
                        <strong className="planner-week__range">{weekRange}</strong>
                      </span>
                      <span className="planner-week__chevron" aria-hidden="true" />
                    </button>
                    <AnimatePresence initial={false}>
                      {weekExpanded ? (
                        <motion.div
                          animate={{ height: 'auto', opacity: 1 }}
                          className="planner-week__content"
                          exit={reduceMotion ? undefined : { height: 0, opacity: 0 }}
                          id={weekId}
                          initial={reduceMotion ? false : { height: 0, opacity: 0 }}
                          role="region"
                          aria-labelledby={weekHeadingId}
                          style={{ overflow: 'hidden' }}
                          transition={{ duration: reduceMotion ? 0 : 0.24, ease: [0.22, 0.7, 0.25, 1] }}
                        >
                          <div className="planner-days">
                            {week.days.map((day, dayIndex) => {
                              const date = parseLocalDate(day.date)
                              const weekday = date ? t(`pages.plan.weekdays.${date.getDay()}`, language) : ''
                              const dayBlocks = displayBlocks
                                .filter((block) => block.date === day.date)
                                .sort((left, right) => left.start.localeCompare(right.start))
                              return (
                                <div className="planner-day-row" key={day.date}>
                    <span
                      className={`planner-day__marker${day.date === today ? ' planner-day__marker--today' : ''}`}
                      aria-hidden="true"
                    >
                      {String(dayIndex + 1).padStart(2, '0')}
                    </span>
                    <Card
                      as="section"
                      className={`planner-day${day.date === today ? ' planner-day--today' : ''}${day.isFree ? ' planner-day--free' : ''}`}
                      animateOnMount
                      motionDelay={reduceMotion ? 0 : Math.min(dayIndex * 0.045, 0.22)}
                      aria-labelledby={`planner-day-${day.date}`}
                    >
                      <div className="planner-day__heading">
                        <div>
                          {day.date === today ? <p className="eyebrow">{t('pages.plan.today', language)}</p> : null}
                          <h3 id={`planner-day-${day.date}`}>{weekday}, {formatDate(day.date)}</h3>
                        </div>
                        {day.isFree ? <Badge variant="mint">{t('pages.plan.freeDay', language)}</Badge> : null}
                      </div>
                      {day.exams?.length > 0 ? (
                        <div className="planner-day__exams">
                          {day.exams.map((subject) => (
                            <p key={subject.id}>{interpolate('pages.plan.paperLabel', { name: subject.name, type: subject.examType }, language)}</p>
                          ))}
                        </div>
                      ) : null}
                      {dayBlocks.length > 0 ? (
                        <div className="planner-blocks">
                          {dayBlocks.map((block) => {
                            const subject = subjects.find((item) => item.id === block.subjectId)
                            if (!subject) return null
                            const color = pastelColors[(subjectIndexes.get(subject.id) ?? 0) % pastelColors.length]
                            return (
                              <motion.article
                                className={`planner-block${block.done ? ' planner-block--done' : ''}`}
                                key={block.id}
                                layout={!reduceMotion}
                                initial={reduceMotion ? false : { opacity: 0, x: -8 }}
                                animate={{ opacity: block.done ? 0.72 : 1, x: 0, scale: block.done ? 0.99 : 1 }}
                                whileHover={reduceMotion ? undefined : { y: -1 }}
                                transition={{ duration: 0.2 }}
                              >
                                <label className="planner-block__check">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(block.done)}
                                    aria-label={interpolate('pages.plan.markDone', { name: subject.name }, language)}
                                    onChange={(event) => toggleBlock(block, event.target.checked)}
                                  />
                                </label>
                                <div className="planner-block__main">
                                  <p className="planner-block__time">{block.start}–{block.end}</p>
                                  <span className={`planner-block__subject planner-block__subject--${color}`}>{subject.name}</span>
                                </div>
                                <div className="planner-block__actions">
                                  {block.kind === 'revision' ? <Badge variant="butter">{t('pages.plan.revision', language)}</Badge> : null}
                                  <Link className="ink-link" to={`/timer?block=${encodeURIComponent(block.id)}`}>
                                    {t('pages.plan.startBlock', language)}
                                  </Link>
                                </div>
                              </motion.article>
                            )
                          })}
                        </div>
                      ) : (
                        <p className="planner-day__empty">
                          {day.isFree
                            ? t('pages.plan.noBlocksFree', language)
                            : t(day.exams?.length ? 'pages.plan.noBlocksExam' : 'pages.plan.noBlocks', language)}
                        </p>
                      )}
                    </Card>
                                </div>
                              )
                            })}
                          </div>
                        </motion.div>
                      ) : null}
                    </AnimatePresence>
                  </section>
                )
              })}
            </div>
          ) : (
            <Card className="planner-empty planner-empty--compact">
              <h3>{t('pages.plan.noUpcomingTitle', language)}</h3>
              <p>{t('pages.plan.noUpcomingDescription', language)}</p>
            </Card>
          )}
        </motion.section>
      ) : null}
    </>
  )
}
