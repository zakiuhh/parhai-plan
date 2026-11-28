import { Link } from 'react-router-dom'
import { t } from '../i18n'
import { formatDate, daysBetween, todayLocal } from '../utils/dates'
import { getSubjectProgress } from '../utils/progress'
import { BooksDoodle, ChaiCupDoodle, PencilDoodle } from '../components/Doodles'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { CircledNumeral } from '../components/CircledNumeral'
import { ScallopDivider } from '../components/ScallopDivider'
import { Badge } from '../components/Badge'

const romanNumerals = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']

function urgencyFor(days, language) {
  if (days === 0) return { label: t('home.today', language), variant: 'red' }
  if (days <= 3) return { label: t('home.urgent', language), variant: 'orange' }
  if (days <= 7) return { label: t('home.soon', language), variant: 'butter' }
  return { label: t('home.upcoming', language), variant: 'mint' }
}

function SubjectCard({ subject, index, language, logs, passed, onEditSubject, onDeleteSubject }) {
  const today = todayLocal()
  const days = daysBetween(today, subject.examDate)
  const urgency = urgencyFor(days, language)
  const progress = getSubjectProgress(subject, logs)
  const remainingText = days === 0
    ? t('home.daysLeftToday', language)
    : t('home.daysLeft', language).replace('{count}', String(Math.max(0, days)))

  return (
    <Card
      className={`subject-overview__card${passed ? ' subject-overview__card--passed' : ''}`}
      motionDelay={Math.min(index, 5) * 0.055}
    >
      <div className="subject-overview__title">
        <CircledNumeral>{romanNumerals[index] ?? String(index + 1)}</CircledNumeral>
        <div className="subject-overview__name">
          <h2>{subject.name}</h2>
          <p>{subject.examType}</p>
        </div>
        <Badge variant={passed ? 'sky' : urgency.variant} className="subject-overview__urgency">
          {passed ? t('home.passed', language) : urgency.label}
        </Badge>
      </div>
      <div className="subject-overview__meta">
        <p className="subject-overview__date">
          <span>{t('subject.examDate', language)}</span>
          <time dateTime={subject.examDate}>{formatDate(subject.examDate)}</time>
        </p>
        <p className="subject-overview__days">{passed ? t('home.passed', language) : remainingText}</p>
      </div>
      <div className="subject-progress">
        <div className="subject-progress__label">
          <span>{t('home.studyProgress', language)}</span>
          <span>{progress.loggedMinutes} / {progress.neededMinutes} {t('home.minutesShort', language)}</span>
        </div>
        <div
          className="subject-progress__track"
          role="progressbar"
          aria-label={t('home.studyProgressFor', language).replace('{name}', subject.name)}
          aria-valuemin="0"
          aria-valuemax="100"
          aria-valuenow={progress.percent}
        >
          <span style={{ width: `${progress.percent}%` }} />
        </div>
      </div>
      <div className="subject-overview__actions">
        <Button variant="outline" onClick={() => onEditSubject(subject)}>
          {t('subject.editAction', language)}
        </Button>
        <Button variant="outline" onClick={() => onDeleteSubject(subject)}>
          {t('subject.deleteAction', language)}
        </Button>
      </div>
    </Card>
  )
}

export function HomePage({
  language,
  subjects = [],
  logs = [],
  onAddSubject,
  onLoadDemo,
  onEditSubject,
  onDeleteSubject,
}) {
  if (subjects.length > 0) {
    const today = todayLocal()
    const sorted = [...subjects].sort((left, right) => (
      left.examDate.localeCompare(right.examDate) || left.name.localeCompare(right.name)
    ))
    const activeSubjects = sorted.filter((subject) => subject.examDate >= today)
    const passedSubjects = sorted.filter((subject) => subject.examDate < today)
    const nextPaper = activeSubjects[0]
    const nextDays = nextPaper ? daysBetween(today, nextPaper.examDate) : null

    return (
      <>
        <section className="subject-overview">
          <div className="subject-overview__heading">
            <div>
              <p className="eyebrow">{t('home.eyebrow', language)}</p>
              <h1>{t('home.subjectsTitle', language)}</h1>
            </div>
            <Button onClick={onAddSubject}>{t('home.addAnother', language)}</Button>
          </div>
          {nextPaper ? (
            <p className="subject-overview__summary">
              <span>{t('home.nextPaper', language)}</span>
              <strong>{nextPaper.name}</strong>
              <span>{nextDays === 0
                ? t('home.daysLeftToday', language)
                : t('home.daysLeft', language).replace('{count}', String(nextDays))}</span>
            </p>
          ) : null}
          <div className="subject-overview__list">
            {activeSubjects.map((subject) => (
              <SubjectCard
                key={subject.id}
                subject={subject}
                index={sorted.indexOf(subject)}
                language={language}
                logs={logs}
                onEditSubject={onEditSubject}
                onDeleteSubject={onDeleteSubject}
              />
            ))}
          </div>
          {passedSubjects.length > 0 ? (
            <section className="subject-overview__passed" aria-labelledby="passed-subjects-title">
              <h2 id="passed-subjects-title">{t('home.passedHeading', language)}</h2>
              <div className="subject-overview__list">
                {passedSubjects.map((subject) => (
                  <SubjectCard
                    key={subject.id}
                    subject={subject}
                    index={sorted.indexOf(subject)}
                    language={language}
                    logs={logs}
                    passed
                    onEditSubject={onEditSubject}
                    onDeleteSubject={onDeleteSubject}
                  />
                ))}
              </div>
            </section>
          ) : null}
          <Link className="button button--outline subject-overview__plan-link" to="/plan">
            {t('home.openPlan', language)}
          </Link>
        </section>
        <ScallopDivider />
      </>
    )
  }

  return (
    <>
      <section className="home-hero home-hero--empty">
        <div className="home-hero__copy">
          <p className="eyebrow"><CircledNumeral>I</CircledNumeral> {t('home.eyebrow', language)}</p>
          <h1>{t('brand', language)}</h1>
          <p className="home-hero__tagline">{t('tagline', language)}</p>
          <p className="home-hero__lead">{t('home.emptyDescription', language)}</p>
          <div className="home-hero__actions">
            <Button onClick={onAddSubject}>{t('home.addFirstPaper', language)}</Button>
            <Button variant="outline" onClick={onLoadDemo}>{t('home.loadDemo', language)}</Button>
          </div>
        </div>
        <div className="home-hero__art" aria-hidden="true">
          <Card className="home-note" eyebrow={t('home.noteLabel', language)}>
            <BooksDoodle />
            <p>{t('home.note', language)}</p>
          </Card>
          <PencilDoodle className="home-pencil" />
          <ChaiCupDoodle className="home-chai" />
        </div>
      </section>
      <ScallopDivider />
      <section className="home-note-line" aria-label={t('home.reminderLabel', language)}>
        <p>{t('home.reminder', language)}</p>
      </section>
    </>
  )
}
