import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Clock } from '@doodle-icons/react'

import { Card } from '../components/Card'
import { StatPill } from '../components/StatPill'
import { t } from '../i18n'
import { addDays, daysBetween, formatDate, parseLocalDate, todayLocal } from '../utils/dates'
import { getStudyStreak, sumStudyMinutes } from '../utils/report'
import { PageIntro } from './PageIntro'
import { useAppState } from '../AppStateContext'

const subjectColors = ['mint', 'peach', 'sky', 'butter']
const unassignedSubjectId = '__unassigned__'
const rangeOptions = ['7', '30', '90', 'all']

function formatHours(minutes) {
  return (minutes / 60).toFixed(1)
}

function getLocale(language) {
  return language === 'en' ? 'en-PK' : 'ur-PK'
}

function formatKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function normalizeLogs(logs, today) {
  return logs
    .filter((log) => log && typeof log === 'object' && parseLocalDate(log.date) && log.date <= today && Number.isFinite(Number(log.minutes)) && Number(log.minutes) > 0)
    .map((log) => ({ ...log, minutes: Number(log.minutes) }))
    .sort((left, right) => left.date.localeCompare(right.date) || (left.createdAt ?? 0) - (right.createdAt ?? 0))
}

function getStartDate(logs, range, today) {
  if (range === 'all') return logs[0]?.date ?? today
  return addDays(today, 1 - Number(range)) ?? today
}

function createBucket({ key, start, end, label, title, logs }) {
  const matchingLogs = logs.filter((log) => log.date >= start && log.date <= end)
  return {
    key,
    start,
    end,
    label,
    title,
    logs: matchingLogs,
    minutes: sumStudyMinutes(matchingLogs),
  }
}

function buildTrendBuckets(logs, range, startDate, today, locale) {
  const dateOptions = (value, options) => {
    const date = parseLocalDate(value)
    return date ? new Intl.DateTimeFormat(locale, options).format(date) : ''
  }

  if (range === 'all') {
    const todayDate = parseLocalDate(today)
    if (!todayDate || !logs.length) return []

    const earliestMonth = parseLocalDate(`${startDate.slice(0, 7)}-01`)
    const recentStart = new Date(todayDate.getFullYear(), todayDate.getMonth() - 59, 1, 12)
    let cursor = earliestMonth && earliestMonth > recentStart ? earliestMonth : recentStart
    const lastMonth = new Date(todayDate.getFullYear(), todayDate.getMonth(), 1, 12)
    const buckets = []

    while (cursor <= lastMonth && buckets.length < 60) {
      const start = formatKey(cursor)
      const nextMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1, 12)
      const end = addDays(formatKey(nextMonth), -1) ?? today
      const boundedEnd = end > today ? today : end
      buckets.push(createBucket({
        key: `month-${start.slice(0, 7)}`,
        start,
        end: boundedEnd,
        label: dateOptions(start, { month: 'short' }),
        title: dateOptions(start, { month: 'long', year: 'numeric' }),
        logs,
      }))
      cursor = nextMonth
    }
    return buckets
  }

  if (range === '90') {
    const buckets = []
    for (let offset = 0; offset < 90; offset += 7) {
      const start = addDays(startDate, offset)
      if (!start || start > today) break
      const endCandidate = addDays(start, 6) ?? start
      const end = endCandidate > today ? today : endCandidate
      const startLabel = dateOptions(start, { month: 'short', day: 'numeric' })
      const endLabel = dateOptions(end, { month: 'short', day: 'numeric' })
      buckets.push(createBucket({
        key: `week-${start}`,
        start,
        end,
        label: startLabel,
        title: start === end ? startLabel : `${startLabel} – ${endLabel}`,
        logs,
      }))
    }
    return buckets
  }

  const count = Number(range)
  return Array.from({ length: count }, (_, index) => {
    const date = addDays(startDate, index) ?? startDate
    const labelOptions = range === '7'
      ? { weekday: 'short' }
      : { day: 'numeric' }
    return createBucket({
      key: date,
      start: date,
      end: date,
      label: dateOptions(date, labelOptions),
      title: dateOptions(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
      logs,
    })
  })
}

function subjectKeyFor(log, subjectById) {
  return subjectById.has(log.subjectId) ? log.subjectId : unassignedSubjectId
}

export function ReportPage({ language }) {
  const { subjects, logs } = useAppState()
  const today = todayLocal()
  const locale = getLocale(language)
  const [range, setRange] = useState('30')
  const [selectedSubjectId, setSelectedSubjectId] = useState(null)
  const [selectedBucketKey, setSelectedBucketKey] = useState(null)
  const subjectById = useMemo(() => new Map(subjects.map((subject) => [subject.id, subject])), [subjects])
  const validLogs = useMemo(() => normalizeLogs(logs, today), [logs, today])
  const rangeStart = getStartDate(validLogs, range, today)
  const rangeLogs = validLogs.filter((log) => log.date >= rangeStart && log.date <= today)
  const matchesSubject = (log) => {
    if (!selectedSubjectId) return true
    if (selectedSubjectId === unassignedSubjectId) return !subjectById.has(log.subjectId)
    return log.subjectId === selectedSubjectId
  }
  const filteredLogs = rangeLogs.filter(matchesSubject)
  const allFilteredLogs = validLogs.filter(matchesSubject)
  const todayMinutes = sumStudyMinutes(filteredLogs, today)
  const periodMinutes = sumStudyMinutes(filteredLogs)
  const sessionCount = filteredLogs.length
  const activeDays = new Set(filteredLogs.map((log) => log.date)).size
  const averageSessionMinutes = sessionCount ? Math.round(periodMinutes / sessionCount) : 0
  const streak = getStudyStreak(allFilteredLogs, today)
  const trendBuckets = buildTrendBuckets(filteredLogs, range, rangeStart, today, locale)
  const selectedBucket = trendBuckets.find((bucket) => bucket.key === selectedBucketKey) ?? trendBuckets.at(-1)
  const largestBucketMinutes = Math.max(1, ...trendBuckets.map((bucket) => bucket.minutes))
  const selectedSubject = selectedSubjectId === unassignedSubjectId
    ? t('pages.report.unassigned', language)
    : subjectById.get(selectedSubjectId)?.name

  const subjectTotals = new Map()
  rangeLogs.forEach((log) => {
    const id = subjectKeyFor(log, subjectById)
    const current = subjectTotals.get(id) ?? { id, name: id === unassignedSubjectId ? t('pages.report.unassigned', language) : subjectById.get(id)?.name, minutes: 0, sessions: 0 }
    current.minutes += log.minutes
    current.sessions += 1
    subjectTotals.set(id, current)
  })
  const subjectStats = [...subjectTotals.values()]
    .sort((left, right) => right.minutes - left.minutes || left.name.localeCompare(right.name))
  const largestSubjectMinutes = Math.max(1, ...subjectStats.map((subject) => subject.minutes))
  const leadingSubject = subjectStats[0]?.minutes > 0 ? subjectStats[0] : null
  const leadingShare = leadingSubject && periodMinutes > 0
    ? Math.round((leadingSubject.minutes / sumStudyMinutes(rangeLogs)) * 100)
    : 0

  const weekdayTotals = Array.from({ length: 7 }, () => 0)
  const dailyTotals = new Map()
  filteredLogs.forEach((log) => {
    const date = parseLocalDate(log.date)
    if (!date) return
    weekdayTotals[date.getDay()] += log.minutes
    dailyTotals.set(log.date, (dailyTotals.get(log.date) ?? 0) + log.minutes)
  })
  const bestWeekday = weekdayTotals.reduce((best, minutes, weekday) => (
    minutes > best.minutes ? { weekday, minutes } : best
  ), { weekday: null, minutes: 0 })
  const bestDayEntry = [...dailyTotals.entries()].sort((left, right) => right[1] - left[1])[0]
  const bestDay = bestDayEntry
    ? { date: bestDayEntry[0], minutes: bestDayEntry[1] }
    : null

  const lastExamDate = subjects
    .map((subject) => subject.examDate)
    .filter((date) => parseLocalDate(date))
    .sort()
    .at(-1)
  const daysUntilLastPaper = lastExamDate
    ? Math.max(0, daysBetween(today, lastExamDate) ?? 0)
    : null
  const selectedBucketSessions = selectedBucket?.logs ?? []
  const visibleBucketSessions = selectedBucketSessions.slice(0, 6)
  const selectedRangeLabel = t(`pages.report.ranges.${range}`, language)

  function changeRange(nextRange) {
    setRange(nextRange)
    setSelectedBucketKey(null)
  }

  function toggleSubject(subjectId) {
    setSelectedSubjectId((current) => current === subjectId ? null : subjectId)
    setSelectedBucketKey(null)
  }

  return (
    <>
      <PageIntro
        eyebrow={t('pages.report.eyebrow', language)}
        title={t('pages.report.title', language)}
        description={t('pages.report.description', language)}
        doodle={Clock}
        numeral="IV"
      />

      <section className="report-page" aria-label={t('pages.report.title', language)}>
        <div className="report-toolbar">
          <div>
            <p className="eyebrow">{t('pages.report.rangeLabel', language)}</p>
            <div className="report-range-switch" role="group" aria-label={t('pages.report.rangeLabel', language)}>
              {rangeOptions.map((option) => (
                <button
                  aria-pressed={range === option}
                  className={range === option ? 'is-active' : ''}
                  key={option}
                  onClick={() => changeRange(option)}
                  type="button"
                >
                  {t(`pages.report.ranges.${option}`, language)}
                </button>
              ))}
            </div>
          </div>
          {selectedSubject ? (
            <button className="report-clear-filter" type="button" onClick={() => toggleSubject(selectedSubjectId)}>
              {t('pages.report.clearSubjectFilter', language)} · {selectedSubject}
            </button>
          ) : null}
        </div>

        <div className="report-stats">
          <StatPill className="report-stat report-stat--mint">
            <strong className="report-stat__value">{formatHours(periodMinutes)}<small>{t('pages.report.hourUnit', language)}</small></strong>
            <span>{t('pages.report.focusTime', language)}</span>
          </StatPill>
          <StatPill className="report-stat report-stat--peach">
            <strong className="report-stat__value">{formatHours(todayMinutes)}<small>{t('pages.report.hourUnit', language)}</small></strong>
            <span>{t('pages.report.todayHours', language)}</span>
          </StatPill>
          <StatPill className="report-stat report-stat--butter">
            <strong className="report-stat__value">{sessionCount}</strong>
            <span>{t('pages.report.sessionCount', language)}</span>
          </StatPill>
          <StatPill className="report-stat report-stat--sky">
            <strong className="report-stat__value">{activeDays}</strong>
            <span>{t('pages.report.activeDays', language)}</span>
          </StatPill>
          <StatPill className="report-stat report-stat--mint report-stat--streak">
            <strong className="report-stat__value">{streak}</strong>
            <span>{t('pages.report.streak', language)}</span>
          </StatPill>
        </div>

        {validLogs.length === 0 ? (
          <Card className="report-empty">
            <h2>{t('pages.report.emptyTitle', language)}</h2>
            <p>{t('pages.report.emptyDescription', language)}</p>
            <Link className="button button--dark" to="/timer">{t('pages.report.startTimer', language)}</Link>
          </Card>
        ) : (
          <>
            <section className="report-patterns" aria-labelledby="report-patterns-title">
              <div className="report-section-heading">
                <div>
                  <p className="eyebrow">{selectedRangeLabel}</p>
                  <h2 id="report-patterns-title">{t('pages.report.patternsTitle', language)}</h2>
                </div>
                {selectedSubject ? <span className="report-filter-chip">{selectedSubject}</span> : null}
              </div>
              <div className="report-patterns__grid">
                <article className="report-pattern report-pattern--mint">
                  <small>{t('pages.report.leadingSubject', language)}</small>
                  <strong>{leadingSubject?.name ?? t('pages.report.noPatternData', language)}</strong>
                  <span>{leadingSubject ? t('pages.report.subjectShare', language).replace('{percent}', String(leadingShare)) : t('pages.report.noPatternData', language)}</span>
                </article>
                <article className="report-pattern report-pattern--peach">
                  <small>{t('pages.report.strongestWeekday', language)}</small>
                  <strong>{bestWeekday.weekday === null || bestWeekday.minutes === 0 ? t('pages.report.noPatternData', language) : t(`pages.report.weekdays.${bestWeekday.weekday}`, language)}</strong>
                  <span>{bestWeekday.minutes ? `${formatHours(bestWeekday.minutes)} ${t('pages.report.hourUnit', language)}` : t('pages.report.noPatternData', language)}</span>
                </article>
                <article className="report-pattern report-pattern--butter">
                  <small>{t('pages.report.bestDay', language)}</small>
                  <strong>{bestDay ? formatDate(bestDay.date, locale) : t('pages.report.noPatternData', language)}</strong>
                  <span>{bestDay ? `${formatHours(bestDay.minutes)} ${t('pages.report.hourUnit', language)}` : t('pages.report.noPatternData', language)}</span>
                </article>
                <article className="report-pattern report-pattern--sky">
                  <small>{t('pages.report.averageSession', language)}</small>
                  <strong>{averageSessionMinutes} {t('pages.timer.minutesShort', language)}</strong>
                  <span>{t('pages.report.averageSessionDetail', language).replace('{count}', String(sessionCount))}</span>
                </article>
                <article className="report-pattern report-pattern--sky">
                  <small>{t('pages.report.daysUntilLastPaper', language)}</small>
                  <strong>{daysUntilLastPaper ?? '—'}</strong>
                  <span>{lastExamDate ? formatDate(lastExamDate, locale) : t('pages.report.noExamDate', language)}</span>
                </article>
              </div>
            </section>

            <div className="report-dashboard">
              <Card className="report-chart-card report-trend-card">
                <div className="report-chart-heading">
                  <div>
                    <p className="eyebrow">{selectedRangeLabel}</p>
                    <h2>{t('pages.report.trendTitle', language)}</h2>
                  </div>
                  <span className="report-chart-heading__total">{formatHours(periodMinutes)} {t('pages.report.hourUnit', language)}</span>
                </div>
                <p className="report-chart-description">
                  {t(range === 'all' ? 'pages.report.trendAllDescription' : 'pages.report.trendDescription', language)}
                </p>
                {trendBuckets.length ? (
                  <div className="report-trend-scroll">
                    <div className={`report-trend report-trend--${range}`} style={{ minWidth: `${Math.max(100, trendBuckets.length * (range === 'all' ? 38 : range === '30' ? 24 : 34))}px` }}>
                      {trendBuckets.map((bucket) => {
                        const height = bucket.minutes > 0 ? Math.max(4, (bucket.minutes / largestBucketMinutes) * 100) : 0
                        const label = t('pages.report.trendBarLabel', language)
                          .replace('{label}', bucket.title)
                          .replace('{hours}', formatHours(bucket.minutes))
                          .replace('{count}', String(bucket.logs.length))
                        return (
                          <button
                            aria-label={label}
                            aria-pressed={selectedBucket?.key === bucket.key}
                            className={`report-trend__bar${selectedBucket?.key === bucket.key ? ' is-selected' : ''}${bucket.minutes ? '' : ' is-empty'}`}
                            key={bucket.key}
                            onClick={() => setSelectedBucketKey(bucket.key)}
                            title={label}
                            type="button"
                          >
                            <span className="report-trend__value">{bucket.minutes ? formatHours(bucket.minutes) : ''}</span>
                            <span className="report-trend__track" aria-hidden="true">
                              <i style={{ height: `${height}%` }} />
                            </span>
                            <span className="report-trend__label">{bucket.label}</span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ) : (
                  <p className="report-chart-empty">{t('pages.report.noRangeData', language)}</p>
                )}
              </Card>

              <Card className="report-chart-card report-subject-card">
                <div className="report-chart-heading">
                  <div>
                    <p className="eyebrow">{selectedRangeLabel}</p>
                    <h2>{t('pages.report.subjectHoursTitle', language)}</h2>
                  </div>
                </div>
                <p className="report-chart-description">{t('pages.report.subjectHoursDescription', language)}</p>
                <div className="report-subject-chart">
                  {subjectStats.length ? subjectStats.map((subject, index) => (
                    <button
                      aria-pressed={selectedSubjectId === subject.id}
                      className={`report-subject-row${selectedSubjectId === subject.id ? ' is-selected' : ''}`}
                      key={subject.id}
                      onClick={() => toggleSubject(subject.id)}
                      type="button"
                    >
                      <span className="report-subject-row__head">
                        <strong>{subject.name}</strong>
                        <small>{subject.sessions} {t('pages.report.sessionCount', language)}</small>
                      </span>
                      <span className="report-subject-row__track" aria-hidden="true">
                        <i className={`report-subject-row__fill report-subject-row__fill--${subjectColors[index % subjectColors.length]}`} style={{ width: `${(subject.minutes / largestSubjectMinutes) * 100}%` }} />
                      </span>
                      <span className="report-subject-row__hours">{formatHours(subject.minutes)} {t('pages.report.hourUnit', language)}</span>
                    </button>
                  )) : (
                    <p className="report-chart-empty">{t('pages.report.noRangeData', language)}</p>
                  )}
                </div>
                {selectedSubject ? (
                  <button className="report-subject-clear" type="button" onClick={() => toggleSubject(selectedSubjectId)}>
                    {t('pages.report.clearSubjectFilter', language)}
                  </button>
                ) : null}
              </Card>
            </div>

            <Card className="report-period-card">
              <div className="report-period-card__heading">
                <div>
                  <p className="eyebrow">{t('pages.report.selectedPeriod', language)}</p>
                  <h2>{selectedBucket?.title ?? t('pages.report.noRangeData', language)}</h2>
                </div>
                <div className="report-period-card__total">
                  <strong>{formatHours(selectedBucket?.minutes ?? 0)}</strong>
                  <span>{t('pages.report.hourUnit', language)}</span>
                  <small>{selectedBucketSessions.length} {t('pages.report.sessionCount', language)}</small>
                </div>
              </div>
              {visibleBucketSessions.length ? (
                <>
                  <ul className="report-session-list">
                    {visibleBucketSessions.map((session, index) => {
                      const subject = subjectById.get(session.subjectId)
                      const sessionKey = session.id ?? `${session.date}-${session.subjectId ?? 'unassigned'}-${index}`
                      return (
                        <li className="report-session" key={sessionKey}>
                          <span className="report-session__date">{formatDate(session.date, locale)}</span>
                          <span className="report-session__subject">{subject?.name ?? t('pages.report.unassigned', language)}</span>
                          <span className="report-session__source">{t(session.source === 'timer' ? 'pages.report.timerSource' : 'pages.report.planSource', language)}</span>
                          <strong>{session.minutes} {t('pages.timer.minutesShort', language)}</strong>
                        </li>
                      )
                    })}
                  </ul>
                  {selectedBucketSessions.length > visibleBucketSessions.length ? (
                    <p className="report-session-list__note">{t('pages.report.showingSessions', language)
                      .replace('{shown}', String(visibleBucketSessions.length))
                      .replace('{total}', String(selectedBucketSessions.length))}</p>
                  ) : null}
                </>
              ) : (
                <p className="report-chart-empty">{t('pages.report.noPeriodSessions', language)}</p>
              )}
            </Card>
          </>
        )}

        <p className="report-streak-rule">{t('pages.report.streakRule', language)}</p>
      </section>
    </>
  )
}
