import { useMemo, useState } from 'react'
import { m as motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { ArrowCircleLeft, ArrowCircleRight, Calendar as CalendarIcon, Clock, Filter, Search } from '@doodle-icons/react'
import { Button } from '../components/Button'
import { CustomSelect } from '../components/CustomSelect'
import { ArrowUpRightIcon } from '../components/Icons'
import { t } from '../i18n'
import { addDays, formatDate, parseLocalDate, todayLocal } from '../utils/dates'
import { PageIntro } from './PageIntro'

const examTypes = ['Exam', 'Quiz', 'Mid', 'Final', 'Viva', 'Assignment', 'Assignment/Viva']
const localeFor = () => 'en-PK'

function toLocalKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function getMonthGrid(monthDate) {
  const firstDay = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1, 12)
  const gridStart = new Date(firstDay.getFullYear(), firstDay.getMonth(), 1 - firstDay.getDay(), 12)
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart)
    date.setDate(gridStart.getDate() + index)
    return {
      key: toLocalKey(date),
      day: date.getDate(),
      inMonth: date.getMonth() === monthDate.getMonth(),
    }
  })
}

function getTypeLabel(type, language) {
  const index = examTypes.indexOf(type)
  return index < 0 ? type : t(`subject.examTypes.${index}`, language)
}

function monthLabel(date) {
  return new Intl.DateTimeFormat(localeFor(), { month: 'long', year: 'numeric' }).format(date)
}

function dayLabel(date, options = { weekday: 'short' }) {
  return new Intl.DateTimeFormat(localeFor(), options).format(date)
}

function typeClass(type = '') {
  return type.toLowerCase().replace(/[^a-z0-9]+/g, '-')
}

function calendarDateLabel(value) {
  return formatDate(value, localeFor())
}

export function CalendarPage({ language, subjects, onAddSubject, onEditSubject, onDeleteSubject }) {
  const today = todayLocal()
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const date = parseLocalDate(today)
    return new Date(date.getFullYear(), date.getMonth(), 1, 12)
  })
  const [selectedDate, setSelectedDate] = useState(today)
  const [view, setView] = useState('month')
  const [typeFilter, setTypeFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [monthDirection, setMonthDirection] = useState(0)
  const reduceMotion = useReducedMotion()

  const monthCells = useMemo(() => getMonthGrid(visibleMonth), [visibleMonth])
  const weekdayNames = useMemo(() => Array.from({ length: 7 }, (_, index) => (
    dayLabel(new Date(2025, 5, 1 + index, 12))
  )), [])
  const eventsByDate = useMemo(() => {
    const grouped = new Map()
    subjects.forEach((subject) => {
      if (!parseLocalDate(subject.examDate)) return
      const current = grouped.get(subject.examDate) ?? []
      current.push(subject)
      grouped.set(subject.examDate, current)
    })
    grouped.forEach((events) => events.sort((a, b) => a.name.localeCompare(b.name)))
    return grouped
  }, [subjects])

  const availableTypes = useMemo(() => [...new Set(subjects.map((subject) => subject.examType).filter(Boolean))]
    .sort((left, right) => examTypes.indexOf(left) - examTypes.indexOf(right)), [subjects])
  const normalizedSearch = search.trim().toLocaleLowerCase()
  const matchesFilters = (subject) => (typeFilter === 'all' || subject.examType === typeFilter)
    && (!normalizedSearch
      || subject.name.toLocaleLowerCase().includes(normalizedSearch)
      || (subject.examType ?? '').toLocaleLowerCase().includes(normalizedSearch))
  const filteredSubjects = subjects.filter(matchesFilters)
  const monthEvents = filteredSubjects
    .filter((subject) => parseLocalDate(subject.examDate) && subject.examDate.slice(0, 7) === toLocalKey(visibleMonth).slice(0, 7))
    .sort((a, b) => a.examDate.localeCompare(b.examDate) || a.name.localeCompare(b.name))
  const selectedEvents = (eventsByDate.get(selectedDate) ?? []).filter(matchesFilters)
  const upcomingEvents = filteredSubjects
    .filter((subject) => parseLocalDate(subject.examDate) && subject.examDate >= today)
    .sort((a, b) => a.examDate.localeCompare(b.examDate) || a.name.localeCompare(b.name))
  const nextEvent = upcomingEvents[0]
  const selectedDateObject = parseLocalDate(selectedDate)
  const monthTitle = monthLabel(visibleMonth)
  const emptyCalendar = subjects.length === 0

  function changeMonth(amount) {
    setMonthDirection(amount)
    setVisibleMonth((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1, 12))
  }

  function selectDate(dateKey) {
    setSelectedDate(dateKey)
    const date = parseLocalDate(dateKey)
    if (date && (date.getMonth() !== visibleMonth.getMonth() || date.getFullYear() !== visibleMonth.getFullYear())) {
      setVisibleMonth(new Date(date.getFullYear(), date.getMonth(), 1, 12))
    }
  }

  function showToday() {
    setSelectedDate(today)
    const date = parseLocalDate(today)
    setVisibleMonth(new Date(date.getFullYear(), date.getMonth(), 1, 12))
  }

  function toggleType(type) {
    setTypeFilter((current) => current === type ? 'all' : type)
  }

  function renderAssessment(subject, compact = false) {
    return (
      <motion.article
        aria-label={t('pages.calendar.eventLabel', language).replace('{type}', getTypeLabel(subject.examType, language)).replace('{name}', subject.name).replace('{date}', calendarDateLabel(subject.examDate))}
        className={`calendar-event calendar-event--${typeClass(subject.examType)}`}
        key={subject.id}
        layout={!reduceMotion}
        initial={reduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={reduceMotion ? undefined : { opacity: 0, y: -5 }}
        transition={{ duration: reduceMotion ? 0 : 0.2 }}
      >
        <span className="calendar-event__marker" aria-hidden="true"><CalendarIcon size={19} color="currentColor" /></span>
        <div className="calendar-event__body">
          <span className="calendar-event__type">{getTypeLabel(subject.examType, language)}</span>
          <h3>{subject.name}</h3>
          {!compact ? (
            <p>
              {calendarDateLabel(subject.examDate)}
              {subject.topics ? ` · ${subject.topics} ${t('subject.topics', language).toLocaleLowerCase()}` : ''}
            </p>
          ) : null}
        </div>
        <div className="calendar-event__actions">
          {!compact ? (
            <Button className="calendar-event__action" variant="outline" onClick={() => onEditSubject(subject, 'calendar')}>
              {t('pages.calendar.edit', language)}
            </Button>
          ) : null}
          <Button className="calendar-event__action calendar-event__action--remove" variant="outline" onClick={() => onDeleteSubject(subject)}>
            {t('pages.calendar.delete', language)}
          </Button>
        </div>
      </motion.article>
    )
  }

  return (
    <div className="calendar-page">
      <PageIntro
        eyebrow={t('pages.calendar.eyebrow', language)}
        title={t('pages.calendar.title', language)}
        description={t('pages.calendar.description', language)}
        doodle={CalendarIcon}
        numeral="VI"
      />

      <section className="calendar-workspace" aria-label={t('pages.calendar.calendarLabel', language)}>
        <div className="calendar-toolbar">
          <div className="calendar-toolbar__search">
            <label className="visually-hidden" htmlFor="calendar-search">{t('pages.calendar.searchLabel', language)}</label>
            <Search size={20} color="currentColor" aria-hidden="true" />
            <input id="calendar-search" type="search" value={search} placeholder={t('pages.calendar.searchPlaceholder', language)} onChange={(event) => setSearch(event.target.value)} />
          </div>
          <div className="calendar-toolbar__filter">
            <Filter size={19} color="currentColor" aria-hidden="true" />
            <CustomSelect
              ariaLabel={t('pages.calendar.typeFilter', language)}
              className="calendar-toolbar__type-select"
              id="calendar-type-filter"
              onChange={setTypeFilter}
              options={[
                { value: 'all', label: t('pages.calendar.allTypes', language) },
                ...availableTypes.map((type) => ({ value: type, label: getTypeLabel(type, language) })),
              ]}
              value={typeFilter}
            />
          </div>
          <div className="calendar-view-switch" role="group" aria-label={t('pages.calendar.calendarLabel', language)}>
            <button className={view === 'month' ? 'is-active' : ''} type="button" aria-pressed={view === 'month'} onClick={() => setView('month')}>
              {t('pages.calendar.monthView', language)}
            </button>
            <button className={view === 'agenda' ? 'is-active' : ''} type="button" aria-pressed={view === 'agenda'} onClick={() => setView('agenda')}>
              {t('pages.calendar.agendaView', language)}
            </button>
          </div>
        </div>

        <div className="calendar-summary" aria-live="polite">
          <div className="calendar-summary__stat">
            <span className="calendar-summary__icon"><CalendarIcon size={21} color="currentColor" /></span>
            <span><strong>{monthEvents.length}</strong><small>{t('pages.calendar.monthSummary', language)} · {t('pages.calendar.assessmentCount', language).replace('{count}', String(monthEvents.length))}</small></span>
          </div>
          <div className="calendar-summary__next">
            <span className="calendar-summary__icon"><Clock size={21} color="currentColor" /></span>
            <span>
              <small>{t('pages.calendar.nextAssessment', language)}</small>
              <strong>{nextEvent ? `${nextEvent.name} · ${calendarDateLabel(nextEvent.examDate)}` : t('pages.calendar.noNextAssessment', language)}</strong>
            </span>
          </div>
          <Button className="calendar-summary__today" variant="outline" onClick={showToday}>{t('pages.calendar.today', language)}</Button>
        </div>

        <div className="calendar-layout">
          <div className="calendar-main">
            <div className="calendar-month-heading">
              <div>
                <p className="eyebrow">{t('pages.calendar.monthSummary', language)}</p>
                <h2 aria-live="polite">{monthTitle}</h2>
              </div>
              <div className="calendar-month-heading__nav">
                <Button variant="outline" aria-label={t('pages.calendar.previousMonth', language)} onClick={() => changeMonth(-1)}><ArrowCircleLeft size={22} color="currentColor" /></Button>
                <Button variant="outline" aria-label={t('pages.calendar.nextMonth', language)} onClick={() => changeMonth(1)}><ArrowCircleRight size={22} color="currentColor" /></Button>
              </div>
            </div>

            {view === 'month' ? (
              <div className="calendar-month" role="group" aria-label={`${t('pages.calendar.calendarLabel', language)}: ${monthTitle}`}>
                {weekdayNames.map((weekday, index) => <div className="calendar-month__weekday" aria-hidden="true" key={`${weekday}-${index}`}>{weekday}</div>)}
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    className="calendar-month__days"
                    key={toLocalKey(visibleMonth)}
                    initial={reduceMotion ? false : { opacity: 0, x: monthDirection * 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={reduceMotion ? undefined : { opacity: 0, x: monthDirection * -10 }}
                    transition={{ duration: reduceMotion ? 0 : 0.18 }}
                  >
                    {monthCells.map((cell) => {
                      const dayEvents = (eventsByDate.get(cell.key) ?? []).filter(matchesFilters)
                      const isToday = cell.key === today
                      const isSelected = cell.key === selectedDate
                      const label = dayEvents.length
                        ? t('pages.calendar.dayWithEvents', language).replace('{date}', calendarDateLabel(cell.key)).replace('{count}', String(dayEvents.length))
                        : t('pages.calendar.dayWithoutEvents', language).replace('{date}', calendarDateLabel(cell.key))
                      return (
                        <button
                          aria-label={label}
                          aria-pressed={isSelected}
                          className={`calendar-day${cell.inMonth ? '' : ' is-outside'}${isToday ? ' is-today' : ''}${isSelected ? ' is-selected' : ''}${dayEvents.length ? ' has-events' : ''}`}
                          key={cell.key}
                          onClick={() => selectDate(cell.key)}
                          type="button"
                        >
                          <span className="calendar-day__number">{cell.day}</span>
                          {dayEvents.length ? (
                            <span className="calendar-day__events" aria-hidden="true">
                              {dayEvents.slice(0, 3).map((event) => <i className={`calendar-day__dot calendar-day__dot--${typeClass(event.examType)}`} key={event.id} />)}
                              {dayEvents.length > 3 ? <small>+{dayEvents.length - 3}</small> : null}
                            </span>
                          ) : null}
                        </button>
                      )
                    })}
                  </motion.div>
                </AnimatePresence>
              </div>
            ) : (
              <div className="calendar-agenda" aria-live="polite">
                <h3>{monthTitle} · {monthEvents.length}</h3>
                {monthEvents.length ? monthEvents.map((subject) => renderAssessment(subject)) : (
                  <p className="calendar-empty-inline">{normalizedSearch ? t('pages.calendar.noSearchResults', language) : t('pages.calendar.noUpcoming', language)}</p>
                )}
              </div>
            )}
          </div>

          <aside className="calendar-day-panel" aria-labelledby="calendar-day-title">
            <div className="calendar-day-panel__heading">
              <div>
                <p className="eyebrow">{t('pages.calendar.selectedDay', language)}</p>
                <h2 id="calendar-day-title">{selectedDateObject ? dayLabel(selectedDateObject, { weekday: 'long', day: 'numeric', month: 'long' }) : calendarDateLabel(selectedDate)}</h2>
              </div>
              <Button className="calendar-add-icon" variant="accent" aria-label={t('pages.calendar.addOnDate', language)} disabled={selectedDate < today} onClick={() => onAddSubject(selectedDate, 'calendar')}>
                <span aria-hidden="true">+</span>
              </Button>
            </div>
            {selectedEvents.length ? (
              <div className="calendar-day-panel__events">
                <AnimatePresence initial={false}>{selectedEvents.map((event) => renderAssessment(event))}</AnimatePresence>
              </div>
            ) : (
              <div className="calendar-day-empty">
                <CalendarIcon size={42} color="currentColor" aria-hidden="true" />
                <p>{normalizedSearch || typeFilter !== 'all' ? t('pages.calendar.noSearchResults', language) : t('pages.calendar.noDayAssessments', language)}</p>
                <Button variant="outline" disabled={selectedDate < today} onClick={() => onAddSubject(selectedDate, 'calendar')}>
                  {t('pages.calendar.addOnDate', language)}
                </Button>
              </div>
            )}
          </aside>
        </div>

        <section className="calendar-upcoming" aria-labelledby="calendar-upcoming-title">
          <div className="calendar-upcoming__heading">
            <div>
              <p className="eyebrow">{t('pages.calendar.nextAssessment', language)}</p>
              <h2 id="calendar-upcoming-title">{t('pages.calendar.upcomingTitle', language)}</h2>
            </div>
            <span>{upcomingEvents.length}</span>
          </div>
          {upcomingEvents.length ? (
            <div className="calendar-upcoming__list">
              {upcomingEvents.slice(0, 5).map((event) => (
                <button className="calendar-upcoming__item" key={event.id} type="button" onClick={() => selectDate(event.examDate)}>
                  <span className="calendar-upcoming__date"><strong>{parseLocalDate(event.examDate).getDate()}</strong><small>{dayLabel(parseLocalDate(event.examDate), { month: 'short' })}</small></span>
                  <span className={`calendar-type-legend__dot calendar-type-legend__dot--${typeClass(event.examType)}`} />
                  <span className="calendar-upcoming__copy"><small>{getTypeLabel(event.examType, language)}</small><strong>{event.name}</strong></span>
                  <span className="calendar-upcoming__arrow" aria-hidden="true"><ArrowUpRightIcon /></span>
                </button>
              ))}
            </div>
          ) : (
            <p className="calendar-empty-inline">{t('pages.calendar.noUpcoming', language)}</p>
          )}
        </section>

        {availableTypes.length ? (
          <div className="calendar-type-legend" aria-label={t('pages.calendar.typeFilter', language)}>
            <button className={typeFilter === 'all' ? 'is-active' : ''} type="button" aria-pressed={typeFilter === 'all'} onClick={() => setTypeFilter('all')}>
              <span className="calendar-type-legend__dot calendar-type-legend__dot--all" />{t('pages.calendar.allTypes', language)}
            </button>
            {availableTypes.map((type) => (
              <button className={typeFilter === type ? 'is-active' : ''} type="button" aria-pressed={typeFilter === type} key={type} onClick={() => toggleType(type)}>
                <span className={`calendar-type-legend__dot calendar-type-legend__dot--${typeClass(type)}`} />{getTypeLabel(type, language)}
              </button>
            ))}
          </div>
        ) : null}

        {emptyCalendar ? (
          <motion.div className="calendar-empty" initial={reduceMotion ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
            <CalendarIcon size={42} color="currentColor" aria-hidden="true" />
            <div><h2>{t('pages.calendar.emptyTitle', language)}</h2><p>{t('pages.calendar.emptyDescription', language)}</p></div>
            <Button onClick={() => onAddSubject(selectedDate < today ? today : selectedDate, 'calendar')}>{t('pages.calendar.addFirst', language)}</Button>
          </motion.div>
        ) : null}
      </section>
    </div>
  )
}
