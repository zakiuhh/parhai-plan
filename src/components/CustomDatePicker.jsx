import { AnimatePresence, m as motion, useReducedMotion } from 'framer-motion'
import { useEffect, useId, useRef, useState } from 'react'
import { formatDate, parseLocalDate, todayLocal } from '../utils/dates'
import { t } from '../i18n'

function dateKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function monthStart(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1, 12)
}

function shiftMonth(date, amount) {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1, 12)
}

function shiftDay(date, amount) {
  const next = new Date(date)
  next.setDate(next.getDate() + amount)
  return next
}

export function CustomDatePicker({
  id,
  value,
  min,
  onChange,
  language = 'en',
  required = false,
  invalid = false,
  describedBy,
}) {
  const reduceMotion = useReducedMotion()
  const generatedId = useId()
  const popupId = `${id ?? generatedId}-calendar`
  const rootRef = useRef(null)
  const triggerRef = useRef(null)
  const dayRefs = useRef(new Map())
  const today = todayLocal()
  const selectedDate = parseLocalDate(value)
  const [open, setOpen] = useState(false)
  const [calendarPosition, setCalendarPosition] = useState({ top: 12, left: 12 })
  const [visibleMonth, setVisibleMonth] = useState(() => monthStart(selectedDate ?? parseLocalDate(today)))
  const [activeDate, setActiveDate] = useState(value || today)
  const monthLabel = new Intl.DateTimeFormat('en-PK', { month: 'long', year: 'numeric' }).format(visibleMonth)
  const weekdayLabels = Array.from({ length: 7 }, (_, index) => {
    const weekday = new Date(2024, 0, index + 1, 12)
    return new Intl.DateTimeFormat('en-PK', { weekday: 'short' }).format(weekday)
  })
  const firstOfMonth = monthStart(visibleMonth)
  const startOffset = (firstOfMonth.getDay() + 6) % 7
  const firstCellDate = shiftDay(firstOfMonth, -startOffset)
  const calendarDays = Array.from({ length: 42 }, (_, index) => shiftDay(firstCellDate, index))

  function getCalendarPosition() {
    const trigger = triggerRef.current
    if (!trigger) return { top: 12, left: 12 }
    const bounds = trigger.getBoundingClientRect()
    const popupWidth = Math.min(320, window.innerWidth - 24)
    const popupHeight = 360
    const left = Math.max(12, Math.min(bounds.left, window.innerWidth - popupWidth - 12))
    const roomBelow = window.innerHeight - bounds.bottom
    const roomAbove = bounds.top
    const top = roomBelow >= popupHeight + 8
      ? bounds.bottom + 7
      : roomAbove >= popupHeight + 8
        ? bounds.top - popupHeight - 7
        : Math.max(8, Math.min(bounds.bottom + 7, window.innerHeight - popupHeight - 8))
    return { top, left }
  }

  useEffect(() => {
    if (!open) return undefined
    function closeOnOutsidePointer(event) {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsidePointer)
    return () => document.removeEventListener('pointerdown', closeOnOutsidePointer)
  }, [open])

  useEffect(() => {
    if (!open) return undefined
    function repositionCalendar() {
      setCalendarPosition(getCalendarPosition())
    }
    window.addEventListener('resize', repositionCalendar)
    window.addEventListener('scroll', repositionCalendar, true)
    return () => {
      window.removeEventListener('resize', repositionCalendar)
      window.removeEventListener('scroll', repositionCalendar, true)
    }
  }, [open])

  useEffect(() => {
    if (open) {
      const nextDate = parseLocalDate(value) ?? parseLocalDate(today)
      setActiveDate(dateKey(nextDate))
      setVisibleMonth(monthStart(nextDate))
    }
  }, [open, value, today])

  useEffect(() => {
    if (!open || !activeDate) return
    requestAnimationFrame(() => dayRefs.current.get(activeDate)?.focus())
  }, [activeDate, open, visibleMonth])

  function changeMonth(amount) {
    setVisibleMonth((current) => shiftMonth(current, amount))
  }

  function moveFocus(date) {
    const boundedDate = min && dateKey(date) < min ? parseLocalDate(min) : date
    const nextDate = dateKey(boundedDate)
    setActiveDate(nextDate)
    setVisibleMonth(monthStart(boundedDate))
  }

  function handleDayKeyDown(event, date) {
    let delta = 0
    if (event.key === 'ArrowLeft') delta = -1
    else if (event.key === 'ArrowRight') delta = 1
    else if (event.key === 'ArrowUp') delta = -7
    else if (event.key === 'ArrowDown') delta = 7
    else if (event.key === 'Home') delta = -((date.getDay() + 6) % 7)
    else if (event.key === 'End') delta = 6 - ((date.getDay() + 6) % 7)
    else if (event.key === 'PageUp') delta = event.shiftKey ? -366 : -31
    else if (event.key === 'PageDown') delta = event.shiftKey ? 366 : 31
    else return
    event.preventDefault()
    moveFocus(shiftDay(date, delta))
  }

  function chooseDate(date) {
    const key = dateKey(date)
    if (min && key < min) return
    onChange(key)
    setOpen(false)
    requestAnimationFrame(() => triggerRef.current?.focus())
  }

  const triggerId = id ?? generatedId
  const valueLabel = selectedDate
    ? formatDate(value, 'en-PK')
    : t('calendar.chooseDate', language)

  return (
    <div className={`custom-date-picker${open ? ' is-open' : ''}${invalid ? ' is-invalid' : ''}`} ref={rootRef}>
      <button
        aria-controls={open ? popupId : undefined}
        aria-describedby={describedBy}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-invalid={invalid || undefined}
        aria-required={required || undefined}
        className="custom-date-picker__trigger"
        id={triggerId}
        ref={triggerRef}
        onClick={() => {
          const nextOpen = !open
          if (nextOpen) setCalendarPosition(getCalendarPosition())
          setOpen(nextOpen)
        }}
        type="button"
      >
        <span className={selectedDate ? '' : 'is-placeholder'}>{valueLabel}</span>
        <svg aria-hidden="true" className="custom-date-picker__icon" viewBox="0 0 24 24">
          <path d="M7 3v3m10-3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13H4V6a1 1 0 0 1 1-1Z" />
          <path d="M8 13h.01M12 13h.01M16 13h.01M8 16h.01M12 16h.01" />
        </svg>
      </button>
      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            aria-label={t('calendar.chooseDate', language)}
            className="custom-calendar"
            id={popupId}
            initial={reduceMotion ? false : { opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: 5, scale: 0.98 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            style={{ top: `${calendarPosition.top}px`, left: `${calendarPosition.left}px` }}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault()
                setOpen(false)
                triggerRef.current?.focus()
              }
            }}
            role="dialog"
          >
          <div className="custom-calendar__header">
            <button
              aria-label={t('calendar.previousMonth', language)}
              className="custom-calendar__nav"
              onClick={() => changeMonth(-1)}
              type="button"
            >
              <span aria-hidden="true">‹</span>
            </button>
            <strong aria-live="polite">{monthLabel}</strong>
            <button
              aria-label={t('calendar.nextMonth', language)}
              className="custom-calendar__nav"
              onClick={() => changeMonth(1)}
              type="button"
            >
              <span aria-hidden="true">›</span>
            </button>
          </div>
          <div aria-label={monthLabel} className="custom-calendar__grid" role="group">
            {weekdayLabels.map((weekday) => (
              <span className="custom-calendar__weekday" key={weekday}>{weekday}</span>
            ))}
            {calendarDays.map((date) => {
              const key = dateKey(date)
              const isOutsideMonth = date.getMonth() !== visibleMonth.getMonth()
              const isDisabled = Boolean(min && key < min)
              const isSelected = value === key
              const isToday = today === key
              return (
                <button
                  aria-current={isToday ? 'date' : undefined}
                  aria-label={formatDate(key, 'en-PK')}
                  aria-pressed={isSelected}
                  className={`custom-calendar__day${isOutsideMonth ? ' is-outside' : ''}${isToday ? ' is-today' : ''}${isSelected ? ' is-selected' : ''}`}
                  data-date={key}
                  disabled={isDisabled}
                  key={key}
                  onClick={() => chooseDate(date)}
                  onKeyDown={(event) => handleDayKeyDown(event, date)}
                  ref={(element) => {
                    if (element) dayRefs.current.set(key, element)
                    else dayRefs.current.delete(key)
                  }}
                  tabIndex={activeDate === key ? 0 : -1}
                  type="button"
                >
                  {date.getDate()}
                </button>
              )
            })}
          </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
