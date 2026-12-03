import { useState } from 'react'
import { AnimatePresence, m as motion, useReducedMotion } from 'framer-motion'
import { ArrowCircleDown, ArrowCircleRight, Bookmark, Calendar, Checklist, Clock, Lock, Star } from '@doodle-icons/react'
import { Link } from 'react-router-dom'
import { t } from '../i18n'
import { ChaiCupDoodle } from '../components/Doodles'
import { LandingReviews } from '../components/LandingReviews'
import './landing.css'

const previewModes = [
  { id: 'plan', Icon: Checklist },
  { id: 'calendar', Icon: Calendar },
  { id: 'focus', Icon: Clock },
]

const featureCards = [
  { id: 'plan', Icon: Checklist, tone: 'mint' },
  { id: 'calendar', Icon: Calendar, tone: 'peach' },
  { id: 'focus', Icon: Clock, tone: 'sky' },
  { id: 'community', Icon: Bookmark, tone: 'butter', to: '/login' },
]

const steps = [
  { id: 'dates', Icon: Calendar },
  { id: 'plan', Icon: Checklist },
  { id: 'focus', Icon: Clock },
]

const faqItems = ['why', 'prayer', 'privacy']

function PlannerPreview({ language, reduceMotion, activePreview, onPreviewChange }) {
  const activeMode = previewModes.find((mode) => mode.id === activePreview) ?? previewModes[0]
  const ActiveIcon = activeMode.Icon
  const preview = t(`landing.preview.${activePreview}`, language)

  return (
    <motion.section
      className="landing-preview"
      id="landing-preview"
      aria-label={t('landing.previewLabel', language)}
      initial={reduceMotion ? false : { opacity: 0, y: 28, rotate: 1.5 }}
      animate={{ opacity: 1, y: 0, rotate: 0 }}
      transition={{ duration: 0.65, delay: reduceMotion ? 0 : 0.12, ease: [0.2, 0.7, 0.2, 1] }}
    >
      <div className="landing-preview__topline">
        <span className="landing-preview__overline">{t('landing.previewLabel', language)}</span>
        <span className="landing-preview__spark" aria-hidden="true"><Star /></span>
      </div>

      <div className="landing-preview__tabs" role="group" aria-label={t('landing.previewTabLabel', language)}>
        {previewModes.map(({ id, Icon }) => (
          <motion.button
            aria-pressed={activePreview === id}
            className={`landing-preview__tab${activePreview === id ? ' is-active' : ''}`}
            key={id}
            onClick={() => onPreviewChange(id)}
            type="button"
            whileHover={reduceMotion ? undefined : { y: -2 }}
            whileTap={reduceMotion ? undefined : { scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
          >
            <Icon aria-hidden="true" className="landing-icon" />
            <span>{t(`nav.${id === 'focus' ? 'timer' : id}`, language)}</span>
          </motion.button>
        ))}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          aria-live="polite"
          aria-atomic="true"
          className={`landing-preview__content landing-preview__content--${activePreview}`}
          key={activePreview}
          initial={reduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
          transition={{ duration: reduceMotion ? 0 : 0.22, ease: 'easeOut' }}
        >
          <div className="landing-preview__heading">
            <span className={`landing-preview__icon landing-preview__icon--${activePreview}`}>
              <ActiveIcon aria-hidden="true" />
            </span>
            <div>
              <p className="eyebrow">{preview.label}</p>
              <h2>{preview.title}</h2>
              <p className="landing-preview__description">{preview.description}</p>
            </div>
          </div>

          {activePreview === 'plan' ? (
            <div className="landing-plan-list">
              {preview.items.map((item, index) => (
                <motion.div
                  className={`landing-plan-item landing-plan-item--${index + 1}`}
                  key={item.title}
                  initial={reduceMotion ? false : { opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.22, delay: reduceMotion ? 0 : index * 0.07 }}
                >
                  <span className="landing-plan-item__marker" aria-hidden="true">
                    {index === 1 ? <Clock /> : <Checklist />}
                  </span>
                  <span className="landing-plan-item__copy">
                    <strong>{item.title}</strong>
                    <small>{item.meta}</small>
                  </span>
                  <span className="landing-plan-item__check" aria-hidden="true" />
                </motion.div>
              ))}
            </div>
          ) : null}

          {activePreview === 'calendar' ? (
            <div className="landing-calendar-list">
              {preview.items.map((item, index) => (
                <div className="landing-calendar-item" key={item.title}>
                  <span className={`landing-calendar-item__date landing-calendar-item__date--${index + 1}`} aria-hidden="true">
                    {item.day}
                  </span>
                  <span className="landing-calendar-item__copy">
                    <strong>{item.title}</strong>
                    <small>{item.meta}</small>
                  </span>
                  <Calendar aria-hidden="true" className="landing-icon landing-calendar-item__icon" />
                </div>
              ))}
            </div>
          ) : null}

          {activePreview === 'focus' ? (
            <div className="landing-focus-preview">
              <div className="landing-focus-preview__dial" aria-label={preview.time}>
                <svg aria-hidden="true" viewBox="0 0 120 120">
                  <circle className="landing-focus-preview__track" cx="60" cy="60" r="51" />
                  <circle className="landing-focus-preview__progress" cx="60" cy="60" r="51" />
                </svg>
                <span className="landing-focus-preview__time">{preview.time}</span>
              </div>
              <div className="landing-focus-preview__copy">
                <span className="landing-focus-preview__label"><Clock aria-hidden="true" /> {preview.timerLabel}</span>
                <p>{preview.timerNote}</p>
              </div>
            </div>
          ) : null}
        </motion.div>
      </AnimatePresence>

      <div className="landing-preview__privacy">
        <Lock aria-hidden="true" className="landing-icon" />
        <span>{t('landing.privacy', language)}</span>
      </div>
    </motion.section>
  )
}

export function LandingPage({ language }) {
  const reduceMotion = useReducedMotion()
  const [activePreview, setActivePreview] = useState('plan')

  const selectFeaturePreview = (id) => {
    setActivePreview(id)
    document.getElementById('landing-preview')?.scrollIntoView({
      behavior: reduceMotion ? 'auto' : 'smooth',
      block: 'center',
    })
  }

  return (
    <div className="landing-page">
      <a className="landing-skip-link" href="#landing-main">{t('landing.skipToContent', language)}</a>

      <main className="landing-main" id="landing-main">
        <section className="landing-hero" aria-labelledby="landing-title">
          <motion.div
            className="landing-hero__copy"
            initial={reduceMotion ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: 'easeOut' }}
          >
            <p className="landing-eyebrow">{t('landing.eyebrow', language)}</p>
            <h1 id="landing-title">
              <span>{t('landing.titleFirst', language)}</span>
              <span className="landing-hero__title-accent">{t('landing.titleSecond', language)}</span>
            </h1>
            <p className="landing-hero__description">{t('landing.description', language)}</p>
            <div className="landing-hero__actions">
              <Link className="button button--dark landing-primary-cta" to="/login">
                <span>{t('landing.getStarted', language)}</span>
                <ArrowCircleRight aria-hidden="true" className="landing-icon" />
              </Link>
              <Link className="button button--outline landing-demo-cta" to="/demo">
                <span>{t('landing.tryDemo', language)}</span>
                <ArrowCircleRight aria-hidden="true" className="landing-icon" />
              </Link>
              <a className="landing-secondary-cta" href="#features">
                {t('landing.explore', language)}
              </a>
            </div>
            <p className="landing-hero__demo-note">{t('landing.demoNote', language)}</p>
            <p className="landing-hero__privacy">
              <Lock aria-hidden="true" className="landing-icon" />
              <span>{t('landing.privacy', language)}</span>
            </p>
          </motion.div>

          <div className="landing-hero__visual">
            <motion.span
              aria-hidden="true"
              className="landing-orbit landing-orbit--one"
              animate={reduceMotion ? undefined : { rotate: 360 }}
              transition={reduceMotion ? undefined : { duration: 42, repeat: Infinity, ease: 'linear' }}
            />

            <PlannerPreview
              language={language}
              reduceMotion={reduceMotion}
              activePreview={activePreview}
              onPreviewChange={setActivePreview}
            />
          </div>
        </section>

        <section className="landing-features" id="features" aria-labelledby="landing-features-title">
          <motion.div
            className="landing-section-heading"
            initial={reduceMotion ? false : { opacity: 0, y: 16 }}
            whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
          >
            <p className="eyebrow">{t('landing.featuresEyebrow', language)}</p>
            <h2 id="landing-features-title">{t('landing.featuresTitle', language)}</h2>
            <p>{t('landing.featuresDescription', language)}</p>
          </motion.div>
          <div className="landing-feature-grid">
            {featureCards.map(({ id, Icon, tone, to }, index) => (
              <motion.article
                className="landing-feature-card"
                key={id}
                initial={reduceMotion ? false : { opacity: 0, y: 20 }}
                whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.4, delay: reduceMotion ? 0 : index * 0.08, ease: 'easeOut' }}
                whileHover={reduceMotion ? undefined : { y: -5, rotate: index === 1 ? 0.4 : -0.4 }}
              >
                <span className={`landing-feature-card__icon landing-feature-card__icon--${tone}`}>
                  <Icon aria-hidden="true" />
                </span>
                <span className="landing-feature-card__number">0{index + 1}</span>
                <h3>{t(`landing.features.${id}.title`, language)}</h3>
                <p>{t(`landing.features.${id}.description`, language)}</p>
                {id === 'community' ? (
                  <Link className="landing-feature-card__action" to={to}>
                    <span>{t(`landing.features.${id}.action`, language)}</span>
                    <ArrowCircleRight aria-hidden="true" className="landing-icon" />
                  </Link>
                ) : (
                  <button
                    aria-label={`${t('landing.explore', language)}: ${t(`landing.features.${id}.title`, language)}`}
                    className="landing-feature-card__action"
                    onClick={() => selectFeaturePreview(id)}
                    type="button"
                  >
                    <span>{t('landing.explore', language)}</span>
                    <ArrowCircleRight aria-hidden="true" className="landing-icon" />
                  </button>
                )}
              </motion.article>
            ))}
          </div>
        </section>

        <section className="landing-how" id="how-it-works" aria-labelledby="landing-how-title">
          <div className="landing-how__intro">
            <p className="eyebrow">{t('landing.stepsEyebrow', language)}</p>
            <h2 id="landing-how-title">{t('landing.stepsTitle', language)}</h2>
            <p>{t('landing.stepsDescription', language)}</p>
          </div>
          <div className="landing-steps">
            {steps.map(({ id, Icon }, index) => (
              <motion.article
                className="landing-step"
                key={id}
                initial={reduceMotion ? false : { opacity: 0, x: -14 }}
                whileInView={reduceMotion ? undefined : { opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.35 }}
                transition={{ duration: 0.4, delay: reduceMotion ? 0 : index * 0.08, ease: 'easeOut' }}
              >
                <span className="landing-step__number">0{index + 1}</span>
                <span className="landing-step__icon"><Icon aria-hidden="true" /></span>
                <div>
                  <h3>{t(`landing.steps.${id}.title`, language)}</h3>
                  <p>{t(`landing.steps.${id}.description`, language)}</p>
                </div>
              </motion.article>
            ))}
          </div>
        </section>

        <LandingReviews language={language} reduceMotion={reduceMotion} />

        <motion.section
          className="landing-about"
          id="about"
          aria-labelledby="landing-about-title"
          initial={reduceMotion ? false : { opacity: 0, y: 18 }}
          whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
        >
          <div className="landing-about__copy">
            <p className="eyebrow">{t('pages.about.missionLabel', language)}</p>
            <h2 id="landing-about-title">{t('pages.about.missionTitle', language)}</h2>
            <p>{t('pages.about.missionDescription', language)}</p>
          </div>
          <motion.aside
            className="landing-about__note"
            initial={reduceMotion ? false : { opacity: 0, rotate: 2, scale: 0.96 }}
            whileInView={reduceMotion ? undefined : { opacity: 1, rotate: 0, scale: 1 }}
            viewport={{ once: true, amount: 0.25 }}
            whileHover={reduceMotion ? undefined : { y: -4, rotate: -1 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
          >
            <ChaiCupDoodle />
            <p className="eyebrow">{t('pages.about.noteEyebrow', language)}</p>
            <p>{t('pages.about.note', language)}</p>
          </motion.aside>
        </motion.section>

        <section className="landing-faq about-faq" id="faq" aria-labelledby="landing-faq-title">
          <motion.div
            className="about-section__heading"
            initial={reduceMotion ? false : { opacity: 0, y: 16 }}
            whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
          >
            <p className="about-section-label">
              <Bookmark aria-hidden="true" className="about-icon" />
              {t('pages.about.faqLabel', language)}
            </p>
            <h2 id="landing-faq-title">{t('pages.about.faqTitle', language)}</h2>
          </motion.div>
          <div className="about-faq__list">
            {faqItems.map((question, index) => (
              <motion.details
                className="about-faq__item"
                key={question}
                initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.35, delay: reduceMotion ? 0 : index * 0.06, ease: 'easeOut' }}
              >
                <summary>
                  <span>{t(`pages.about.faq.${question}.question`, language)}</span>
                  <span className="about-faq__toggle" aria-hidden="true">
                    <ArrowCircleDown />
                  </span>
                </summary>
                <p>{t(`pages.about.faq.${question}.answer`, language)}</p>
              </motion.details>
            ))}
          </div>
        </section>

        <motion.section
          className="landing-closing"
          initial={reduceMotion ? false : { opacity: 0, scale: 0.98 }}
          whileInView={reduceMotion ? undefined : { opacity: 1, scale: 1 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
        >
          <div>
            <p className="eyebrow">{t('landing.closingEyebrow', language)}</p>
            <h2>{t('landing.closingTitle', language)}</h2>
            <p>{t('landing.closingDescription', language)}</p>
          </div>
          <Link className="button button--dark landing-primary-cta" to="/login">
            <span>{t('landing.getStarted', language)}</span>
            <ArrowCircleRight aria-hidden="true" className="landing-icon" />
          </Link>
        </motion.section>
      </main>

    </div>
  )
}
