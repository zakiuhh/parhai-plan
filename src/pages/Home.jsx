import { Link } from 'react-router-dom'
import { m as motion, useReducedMotion } from 'framer-motion'
import { t } from '../i18n'
import { formatDate, daysBetween, todayLocal } from '../utils/dates'
import { getSubjectProgress } from '../utils/progress'
import { ChaiCupDoodle, PencilDoodle } from '../components/Doodles'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { CircledNumeral } from '../components/CircledNumeral'
import { ScallopDivider } from '../components/ScallopDivider'
import { Badge } from '../components/Badge'
import { ArrowUpRightIcon } from '../components/Icons'
import { PersonalNotificationCenter } from './PersonalNotificationCenter'

const romanNumerals = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']
const communityFeatures = [
  { key: 'campus', to: '/profile#profile-campus' },
  { key: 'classroom', to: '/profile#profile-campus' },
  { key: 'profile', to: '/profile#profile-account' },
]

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

function HomeCommunity({ language }) {
  return (
    <section className="home-community" aria-labelledby="home-community-title">
      <div className="home-community__heading">
        <p className="eyebrow">{t('home.communityEyebrow', language)}</p>
        <h2 id="home-community-title">{t('home.communityTitle', language)}</h2>
        <p>{t('home.communityDescription', language)}</p>
      </div>
      <div className="home-community__grid">
        {communityFeatures.map(({ key, to }, index) => (
          <Card as="article" className="home-community__card" key={key} motionDelay={index * 0.06}>
            <h3>{t(`home.communityFeatures.${key}.title`, language)}</h3>
            <p>{t(`home.communityFeatures.${key}.description`, language)}</p>
            <Link className="home-community__link" to={to}>
              {t(`home.communityFeatures.${key}.action`, language)} <ArrowUpRightIcon />
            </Link>
          </Card>
        ))}
      </div>
    </section>
  )
}

export function HomePage({
  language,
  subjects = [],
  logs = [],
  blocks = [],
  timer,
  prefs = {},
  setPrefs,
  isDemoMode = false,
  onAddSubject,
  onStartDemo,
  onEditSubject,
  onDeleteSubject,
}) {
  const reduceMotion = useReducedMotion()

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
        <PersonalNotificationCenter language={language} subjects={subjects} blocks={blocks} logs={logs} timer={timer} prefs={prefs} setPrefs={setPrefs} />
        <section className="subject-overview">
          <div className="subject-overview__heading">
            <div>
              <p className="eyebrow">{t('home.eyebrow', language)}</p>
              <h1>{t('home.subjectsTitle', language)}</h1>
            </div>
            <div className="subject-overview__heading-actions">
              {!isDemoMode ? (
                <Button onClick={onStartDemo} variant="outline">{t('demo.enterDemo', language)}</Button>
              ) : null}
              <Button onClick={onAddSubject}>{t('home.addAnother', language)}</Button>
            </div>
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
        <HomeCommunity language={language} />
        <ScallopDivider />
      </>
    )
  }

  return (
    <>
      <PersonalNotificationCenter language={language} subjects={subjects} blocks={blocks} logs={logs} timer={timer} prefs={prefs} setPrefs={setPrefs} />
      <section className="empty-dashboard" aria-labelledby="empty-dashboard-title">
        <motion.div
          className="empty-dashboard__hero"
          initial={reduceMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.55, ease: 'easeOut' }}
        >
          <motion.div
            className="empty-dashboard__copy"
            initial={reduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.45, delay: reduceMotion ? 0 : 0.12, ease: 'easeOut' }}
          >
            <p className="eyebrow"><CircledNumeral>I</CircledNumeral> {t('home.eyebrow', language)}</p>
            <h1 id="empty-dashboard-title">{t('home.emptyTitle', language)}</h1>
            <p className="empty-dashboard__description">{t('home.emptyDescription', language)}</p>
            <div className="empty-dashboard__actions">
              <Button onClick={onAddSubject}>{t('home.addFirstPaper', language)}</Button>
              {!isDemoMode ? (
                <Button variant="outline" onClick={onStartDemo}>{t('demo.enterDemo', language)}</Button>
              ) : null}
            </div>
          </motion.div>
          <motion.div
            className="empty-dashboard__art"
            aria-hidden="true"
            initial={reduceMotion ? false : { opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.6, delay: reduceMotion ? 0 : 0.18, ease: 'easeOut' }}
          >
            <motion.div
              className="empty-preview"
              initial={reduceMotion ? false : { rotate: 0, scale: 0.96 }}
              animate={{ rotate: 2, scale: 1 }}
              transition={{ duration: reduceMotion ? 0 : 0.7, delay: reduceMotion ? 0 : 0.22, ease: 'easeOut' }}
            >
              <div className="empty-preview__topline">
                <span />
                <span />
                <span />
              </div>
              <div className="empty-preview__title" />
              <div className="empty-preview__week">
                {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => (
                  <motion.div
                    className="empty-preview__day"
                    key={`${day}-${index}`}
                    initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: reduceMotion ? 0 : 0.3, delay: reduceMotion ? 0 : 0.38 + index * 0.055, ease: 'easeOut' }}
                  >
                    <span>{day}</span>
                    <motion.i
                      className={index === 1 || index === 4 ? 'is-filled' : ''}
                      initial={reduceMotion ? false : { scaleY: 0.2, opacity: 0.5 }}
                      animate={{ scaleY: 1, opacity: 1 }}
                      transition={{ duration: reduceMotion ? 0 : 0.3, delay: reduceMotion ? 0 : 0.48 + index * 0.055 }}
                    />
                    <motion.i
                      className={index === 2 || index === 5 ? 'is-short' : ''}
                      initial={reduceMotion ? false : { scaleY: 0.2, opacity: 0.5 }}
                      animate={{ scaleY: 1, opacity: 1 }}
                      transition={{ duration: reduceMotion ? 0 : 0.3, delay: reduceMotion ? 0 : 0.55 + index * 0.055 }}
                    />
                  </motion.div>
                ))}
              </div>
              <div className="empty-preview__footer">
                <span />
                <span />
              </div>
            </motion.div>
            <motion.div
              className="empty-dashboard__pencil"
              animate={reduceMotion ? undefined : { y: [0, -5, 0], rotate: [18, 21, 18] }}
              transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
            >
              <PencilDoodle />
            </motion.div>
            <motion.div
              className="empty-dashboard__chai"
              animate={reduceMotion ? undefined : { y: [0, -4, 0], rotate: [-8, -5, -8] }}
              transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut', delay: 0.6 }}
            >
              <ChaiCupDoodle />
            </motion.div>
          </motion.div>
        </motion.div>

        <motion.section
          className="empty-dashboard__steps"
          aria-labelledby="empty-steps-title"
          initial={reduceMotion ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.18 }}
          transition={{ duration: reduceMotion ? 0 : 0.45, ease: 'easeOut' }}
        >
          <div className="empty-dashboard__steps-heading">
            <p className="eyebrow">{t('home.stepsEyebrow', language)}</p>
            <h2 id="empty-steps-title">{t('home.stepsTitle', language)}</h2>
          </div>
          <div className="empty-steps">
            <motion.article
              className="empty-step empty-step--current"
              initial={reduceMotion ? false : { opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: reduceMotion ? 0 : 0.35, delay: reduceMotion ? 0 : 0.05 }}
            >
              <CircledNumeral>I</CircledNumeral>
              <div>
                <h3>{t('home.steps.add.title', language)}</h3>
                <p>{t('home.steps.add.description', language)}</p>
              </div>
            </motion.article>
            <motion.div
              className="empty-step-motion"
              initial={reduceMotion ? false : { opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: reduceMotion ? 0 : 0.35, delay: reduceMotion ? 0 : 0.12 }}
            >
              <Link className="empty-step empty-step--link" to="/plan">
                <CircledNumeral>II</CircledNumeral>
                <div>
                  <h3>{t('home.steps.availability.title', language)}</h3>
                  <p>{t('home.steps.availability.description', language)}</p>
                  <span className="empty-step__action">
                    {t('home.steps.availability.action', language)}
                    <ArrowUpRightIcon className="empty-step__arrow" />
                  </span>
                </div>
              </Link>
            </motion.div>
            <motion.article
              className="empty-step"
              initial={reduceMotion ? false : { opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: reduceMotion ? 0 : 0.35, delay: reduceMotion ? 0 : 0.19 }}
            >
              <CircledNumeral>III</CircledNumeral>
              <div>
                <h3>{t('home.steps.plan.title', language)}</h3>
                <p>{t('home.steps.plan.description', language)}</p>
              </div>
            </motion.article>
          </div>
        </motion.section>
      </section>
      <HomeCommunity language={language} />
      <ScallopDivider />
    </>
  )
}
