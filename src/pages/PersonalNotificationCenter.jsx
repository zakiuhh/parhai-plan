import { useEffect, useMemo, useRef, useState } from 'react'
import { Calendar as CalendarIcon, Clock } from '@doodle-icons/react'
import { Link, useNavigate } from 'react-router-dom'
import { m as motion, useReducedMotion } from 'framer-motion'
import { BellIcon } from '../components/Icons'
import { Button } from '../components/Button'
import { t } from '../i18n'
import { daysBetween, formatDate, todayLocal } from '../utils/dates'
import './personal-notifications.css'

const minuteOfDay = (time) => {
  const [hours, minutes] = String(time ?? '').split(':').map(Number)
  return Number.isFinite(hours) && Number.isFinite(minutes) ? hours * 60 + minutes : null
}

function buildNotifications({ subjects, blocks, logs, timer, language, now }) {
  const today = todayLocal(now)
  const currentMinute = now.getHours() * 60 + now.getMinutes()
  const subjectById = new Map(subjects.map((subject) => [subject.id, subject]))
  const items = []

  subjects.forEach((subject) => {
    const days = daysBetween(today, subject.examDate)
    if (days === null || days < 0 || days > 30) return
    const upcomingExam = days <= 7
    const key = days === 0
      ? 'homeNotifications.examToday'
      : days === 1
        ? 'homeNotifications.examTomorrow'
        : upcomingExam
          ? 'homeNotifications.examInDays'
          : 'homeNotifications.calendarUpcoming'
    items.push({
      id: `${upcomingExam ? 'exam' : 'calendar'}:${subject.id}:${subject.examDate}`,
      kind: upcomingExam ? 'exams' : 'calendar',
      title: t(key, language)
        .replace('{name}', subject.name)
        .replace('{count}', String(days)),
      detail: `${subject.examType || t('homeNotifications.assessment', language)} · ${formatDate(subject.examDate)}`,
      to: '/calendar',
      date: subject.examDate,
      priority: upcomingExam ? days : 30 + days,
    })
  })

  blocks
    .filter((block) => block.date === today && !block.done)
    .sort((left, right) => String(left.start).localeCompare(String(right.start)))
    .slice(0, 5)
    .forEach((block) => {
      const subject = subjectById.get(block.subjectId)
      if (!subject) return
      const startMinute = minuteOfDay(block.start)
      const isUnderway = startMinute !== null && startMinute <= currentMinute
      items.push({
        id: `calendar:block:${block.id}`,
        kind: 'calendar',
        title: t(isUnderway ? 'homeNotifications.blockPast' : 'homeNotifications.blockPlanned', language)
          .replace('{name}', subject.name)
          .replace('{time}', block.start),
        detail: `${block.start}–${block.end}`,
        to: '/plan',
        date: today,
        priority: isUnderway ? 12 : 8,
      })
    })

  const todaysFocusLogs = logs.filter((log) => log.source === 'timer' && log.date === today)
  const focusMinutes = todaysFocusLogs.reduce((total, log) => total + Math.max(0, Number(log.minutes) || 0), 0)
  if (todaysFocusLogs.length > 0) {
    items.push({
      id: `focus:day:${today}`,
      kind: 'focus',
      title: t('homeNotifications.focusProgress', language).replace('{minutes}', String(focusMinutes)),
      detail: t('homeNotifications.focusSessions', language).replace('{count}', String(todaysFocusLogs.length)),
      to: '/timer',
      date: today,
      priority: 2,
    })
  }

  if (Number.isFinite(timer?.endTs) && timer.endTs > now.getTime()) {
    const remainingMinutes = Math.max(1, Math.ceil((timer.endTs - now.getTime()) / 60_000))
    const runningFocus = timer.phase === 'focus'
    const selectedSubject = subjectById.get(timer.subjectId)
    items.push({
      id: `focus:running:${timer.startedAt ?? timer.endTs}`,
      kind: 'focus',
      title: t(runningFocus ? 'homeNotifications.timerRunning' : 'homeNotifications.breakRunning', language),
      detail: t('homeNotifications.timerRemaining', language)
        .replace('{minutes}', String(remainingMinutes))
        .replace('{name}', selectedSubject?.name ?? t('homeNotifications.focusSession', language)),
      to: '/timer',
      date: today,
      priority: 0,
    })
  }

  return items.sort((left, right) => left.priority - right.priority || left.title.localeCompare(right.title))
}

export function PersonalNotificationCenter({ language, subjects = [], blocks = [], logs = [], timer, prefs = {}, setPrefs }) {
  const [filter, setFilter] = useState('all')
  const [open, setOpen] = useState(false)
  const [closing, setClosing] = useState(false)
  const [pendingNavigation, setPendingNavigation] = useState(null)
  const [now, setNow] = useState(() => new Date())
  const rootRef = useRef(null)
  const triggerRef = useRef(null)
  const navigate = useNavigate()
  const reduceMotion = useReducedMotion()
  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 60_000)
    return () => window.clearInterval(interval)
  }, [])
  useEffect(() => {
    if (!open || closing) return undefined

    const handlePointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setClosing(true)
    }
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setClosing(true)
      triggerRef.current?.focus()
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [closing, open])
  const items = useMemo(() => buildNotifications({ subjects, blocks, logs, timer, language, now }), [blocks, language, logs, subjects, timer, now])
  const readIds = Array.isArray(prefs.personalNotificationReadIds) ? prefs.personalNotificationReadIds : []
  const readIdSet = new Set(readIds)
  const unreadCount = items.filter((item) => !readIdSet.has(item.id)).length
  const visibleItems = items.filter((item) => {
    if (filter === 'unread') return !readIdSet.has(item.id)
    return filter === 'all' || item.kind === filter
  })

  const markRead = (ids) => {
    if (!setPrefs || ids.length === 0) return
    setPrefs((current) => ({
      ...current,
      personalNotificationReadIds: [...new Set([
        ...(Array.isArray(current.personalNotificationReadIds) ? current.personalNotificationReadIds : []),
        ...ids,
      ])].slice(-100),
    }))
  }

  const finishDropdownClose = (definition) => {
    if (definition !== 'closed' || !closing) return
    setOpen(false)
    setClosing(false)
    if (pendingNavigation) {
      navigate(pendingNavigation)
      setPendingNavigation(null)
    }
  }

  const closeTo = (event, destination, notificationId) => {
    event.preventDefault()
    if (notificationId) markRead([notificationId])
    setPendingNavigation(destination)
    setClosing(true)
  }

  const filters = [
    ['all', 'homeNotifications.all'],
    ['unread', 'homeNotifications.unread'],
    ['exams', 'homeNotifications.exams'],
    ['calendar', 'homeNotifications.calendar'],
    ['focus', 'homeNotifications.focus'],
  ]

  return (
    <>
      <div className="personal-notification-launcher" ref={rootRef}>
        <Button
          aria-controls="personal-notifications-dialog"
          aria-expanded={open && !closing}
          aria-haspopup="dialog"
          ref={triggerRef}
          aria-label={`${t('homeNotifications.title', language)}, ${t('homeNotifications.unreadCount', language).replace('{count}', String(unreadCount))}`}
          className="personal-notifications-trigger"
          onClick={() => {
            if (open) setClosing(true)
            else { setClosing(false); setOpen(true) }
          }}
          type="button"
          variant="outline"
        >
          <BellIcon />
          <span>{t('homeNotifications.title', language)}</span>
          {unreadCount ? <span className="personal-notifications-trigger__badge">{unreadCount}</span> : null}
        </Button>
        {open ? (
          <motion.section
            animate={closing ? 'closed' : 'open'}
            aria-label={t('homeNotifications.title', language)}
            aria-modal="false"
            className="personal-notifications-dropdown personal-notifications"
            id="personal-notifications-dialog"
            initial={reduceMotion ? 'open' : 'closed'}
            onAnimationComplete={finishDropdownClose}
            role="dialog"
            transition={reduceMotion ? { duration: 0 } : { type: 'tween', duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            variants={{ closed: { opacity: 0, y: -8, scale: 0.98 }, open: { opacity: 1, y: 0, scale: 1 } }}
          >

      <Button
        className="personal-notifications__mark-all"
        disabled={unreadCount === 0}
        onClick={() => markRead(items.filter((item) => !readIdSet.has(item.id)).map((item) => item.id))}
        type="button"
        variant="outline"
      >
        {t('homeNotifications.markAllRead', language)}
      </Button>

      <div className="personal-notifications__filters" aria-label={t('homeNotifications.filtersLabel', language)} role="group">
        {filters.map(([id, key]) => (
          <button
            aria-pressed={filter === id}
            className={filter === id ? 'personal-notifications__filter is-active' : 'personal-notifications__filter'}
            key={id}
            onClick={() => setFilter(id)}
            type="button"
          >
            {t(key, language)}
            {id === 'unread' && unreadCount > 0 ? <span>{unreadCount}</span> : null}
          </button>
        ))}
      </div>

      {visibleItems.length ? (
        <ul className="personal-notifications__list" aria-live="polite">
          {visibleItems.map((item) => {
            const isRead = readIdSet.has(item.id)
            return (
              <li className={`personal-notification${isRead ? '' : ' is-unread'}`} key={item.id}>
                <span className={`personal-notification__marker personal-notification__marker--${item.kind}`} aria-hidden="true">
                  {item.kind === 'focus' ? <Clock size={19} color="currentColor" /> : <CalendarIcon size={19} color="currentColor" />}
                </span>
                <Link className="personal-notification__link" onClick={(event) => closeTo(event, item.to, item.id)} to={item.to}>
                  <span className="personal-notification__meta">
                    <span>{t(`homeNotifications.${item.kind}`, language)}</span>
                    {!isRead ? <strong>{t('homeNotifications.new', language)}</strong> : null}
                  </span>
                  <strong className="personal-notification__title">{item.title}</strong>
                  <span className="personal-notification__detail">{item.detail}</span>
                </Link>
                <span className="personal-notification__actions">
                  <Link aria-label={`${t('homeNotifications.open', language)}: ${item.title}`} className="personal-notification__open" onClick={(event) => closeTo(event, item.to, item.id)} to={item.to}>
                    {t('homeNotifications.open', language)}
                  </Link>
                  {item.date ? <time dateTime={item.date}>{formatDate(item.date)}</time> : null}
                </span>
              </li>
            )
          })}
        </ul>
      ) : (
        <div className="personal-notifications__empty" role="status">
          <p>{items.length ? t('homeNotifications.noFilterResults', language) : t('homeNotifications.empty', language)}</p>
          {!items.length ? <Link onClick={(event) => closeTo(event, '/calendar')} to="/calendar">{t('homeNotifications.openCalendar', language)}</Link> : null}
        </div>
      )}
          </motion.section>
        ) : null}
      </div>
    </>
  )
}
