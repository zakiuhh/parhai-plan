import { Link } from 'react-router-dom'
import { Clock } from '@doodle-icons/react'
import { Card } from '../components/Card'
import { StatPill } from '../components/StatPill'
import { t } from '../i18n'
import { addDays, daysBetween, parseLocalDate, todayLocal } from '../utils/dates'
import { getStudyStreak, sumStudyMinutes } from '../utils/report'
import { PageIntro } from './PageIntro'
import { useAppState } from '../AppStateContext'

const subjectColors = ['mint', 'peach', 'sky', 'butter']

function formatHours(minutes) {
  return (minutes / 60).toFixed(1)
}

function getWeek(logs, today) {
  return Array.from({ length: 7 }, (_, index) => {
    const date = addDays(today, index - 6)
    const parsed = parseLocalDate(date)
    return {
      date,
      weekday: parsed ? parsed.getDay() : 0,
      dayOfMonth: parsed?.getDate() ?? '',
      minutes: sumStudyMinutes(logs, date),
    }
  })
}

export function ReportPage({ language }) {
  const { subjects, logs } = useAppState()
  const today = todayLocal()
  const totalMinutes = sumStudyMinutes(logs)
  const todayMinutes = sumStudyMinutes(logs, today)
  const streak = getStudyStreak(logs, today)
  const lastExamDate = subjects
    .map((subject) => subject.examDate)
    .filter((date) => parseLocalDate(date))
    .sort()
    .at(-1)
  const daysUntilLastPaper = lastExamDate
    ? Math.max(0, daysBetween(today, lastExamDate) ?? 0)
    : null

  const subjectTotals = subjects.map((subject) => ({
    id: subject.id,
    name: subject.name,
    minutes: sumStudyMinutes(logs.filter((log) => log.subjectId === subject.id)),
  }))
  const unassignedMinutes = sumStudyMinutes(logs.filter((log) => !log.subjectId))
  if (unassignedMinutes > 0) {
    subjectTotals.push({ id: 'unassigned', name: t('pages.report.unassigned', language), minutes: unassignedMinutes })
  }
  subjectTotals.sort((left, right) => right.minutes - left.minutes || left.name.localeCompare(right.name))
  const largestSubjectMinutes = Math.max(1, ...subjectTotals.map((subject) => subject.minutes))
  const week = getWeek(logs, today)
  const largestDayMinutes = Math.max(60, ...week.map((day) => day.minutes))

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
        <div className="report-stats">
          <StatPill className="report-stat">
            <strong className="report-stat__value">{formatHours(totalMinutes)}</strong>
            <span>{t('pages.report.totalHours', language)}</span>
          </StatPill>
          <StatPill className="report-stat">
            <strong className="report-stat__value">{formatHours(todayMinutes)}</strong>
            <span>{t('pages.report.todayHours', language)}</span>
          </StatPill>
          <StatPill className="report-stat">
            <strong className="report-stat__value">{streak}</strong>
            <span>{t('pages.report.streak', language)}</span>
          </StatPill>
          <StatPill className="report-stat">
            <strong className="report-stat__value">{daysUntilLastPaper ?? '—'}</strong>
            <span>{t('pages.report.daysUntilLastPaper', language)}</span>
          </StatPill>
        </div>

        {totalMinutes > 0 ? (
          <div className="report-charts">
            <Card className="report-chart-card">
              <div className="report-chart-heading">
                <h2>{t('pages.report.subjectHoursTitle', language)}</h2>
                <p>{t('pages.report.subjectHoursDescription', language)}</p>
              </div>
              {subjectTotals.length > 0 ? (
                <div className="report-subject-chart">
                  {subjectTotals.map((subject, index) => (
                    <div className="report-subject-row" key={subject.id}>
                      <span className="report-subject-row__name">{subject.name}</span>
                      <div
                        className="report-subject-row__track"
                        role="progressbar"
                        aria-label={t('pages.report.subjectBarLabel', language).replace('{name}', subject.name)}
                        aria-valuemin="0"
                        aria-valuemax={largestSubjectMinutes}
                        aria-valuenow={subject.minutes}
                      >
                        <span
                          className={`report-subject-row__fill report-subject-row__fill--${subjectColors[index % subjectColors.length]}`}
                          style={{ width: `${(subject.minutes / largestSubjectMinutes) * 100}%` }}
                        />
                      </div>
                      <span className="report-subject-row__hours">{formatHours(subject.minutes)} {t('pages.report.hourUnit', language)}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="report-chart-empty">{t('pages.report.noSubjectHours', language)}</p>
              )}
            </Card>

            <Card className="report-chart-card">
              <div className="report-chart-heading">
                <h2>{t('pages.report.weekTitle', language)}</h2>
                <p>{t('pages.report.weekDescription', language)}</p>
              </div>
              <ol className="report-week-chart" aria-label={t('pages.report.weekTitle', language)}>
                {week.map((day) => {
                  const weekday = t(`pages.report.weekdays.${day.weekday}`, language)
                  const hours = formatHours(day.minutes)
                  const height = day.minutes > 0 ? Math.max(6, (day.minutes / largestDayMinutes) * 100) : 0
                  return (
                    <li
                      className="report-week-day"
                      key={day.date}
                      aria-label={t('pages.report.weekBarLabel', language)
                        .replace('{weekday}', weekday)
                        .replace('{hours}', hours)}
                    >
                      <span className="report-week-day__hours">{hours}</span>
                      <div className="report-week-day__track" aria-hidden="true">
                        <span style={{ height: `${height}%` }} />
                      </div>
                      <span className="report-week-day__date">{day.dayOfMonth}</span>
                      <span className="report-week-day__label">{weekday}</span>
                    </li>
                  )
                })}
              </ol>
            </Card>
          </div>
        ) : (
          <Card className="report-empty">
            <h2>{t('pages.report.emptyTitle', language)}</h2>
            <p>{t('pages.report.emptyDescription', language)}</p>
            <Link className="button button--dark" to="/timer">{t('pages.report.startTimer', language)}</Link>
          </Card>
        )}

        <p className="report-streak-rule">{t('pages.report.streakRule', language)}</p>
      </section>
    </>
  )
}
