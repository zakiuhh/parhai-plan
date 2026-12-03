import { m as motion, useReducedMotion } from 'framer-motion'
import { ArrowCircleDown, Bookmark, Calendar, Checklist, Clock, Heart, Lock, Star } from '@doodle-icons/react'
import { Link } from 'react-router-dom'
import { t } from '../i18n'
import { ArrowUpRightIcon } from '../components/Icons'
import { ChaiCupDoodle, PencilDoodle } from '../components/Doodles'
import { PageIntro } from './PageIntro'

const features = [
  { key: 'datesheet', Icon: Calendar, to: '/calendar' },
  { key: 'realistic', Icon: Checklist, to: '/plan' },
  { key: 'prayer', Icon: Heart, to: '/plan' },
  { key: 'focus', Icon: Clock, to: '/timer' },
  { key: 'community', Icon: Bookmark, to: '/profile#profile-campus' },
]
const steps = [
  { key: 'add', to: '/calendar' },
  { key: 'shape', to: '/plan' },
  { key: 'begin', to: '/timer' },
]
const campusSteps = ['campus', 'class', 'classroom']
const questions = ['why', 'prayer', 'privacy', 'demo']
const enterEase = [0.22, 0.75, 0.25, 1]

function SectionLabel({ children, Icon = Star }) {
  return (
    <p className="about-section-label">
      <Icon className="about-icon" size={24} color="currentColor" />
      {children}
    </p>
  )
}

function reveal(reduceMotion, delay = 0) {
  return reduceMotion
    ? {}
    : {
      initial: { opacity: 0, y: 22 },
      whileInView: { opacity: 1, y: 0 },
      viewport: { once: true, amount: 0.16 },
      transition: { duration: 0.52, delay, ease: enterEase },
    }
}

export function AboutPage({ language }) {
  const reduceMotion = useReducedMotion()

  return (
    <motion.div
      className="about-page"
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reduceMotion ? 0 : 0.35 }}
    >
      <PageIntro
        eyebrow={t('pages.about.eyebrow', language)}
        title={t('pages.about.title', language)}
        description={(
          <>
            <strong className="about-summary__tagline">{t('pages.about.summaryTagline', language)}</strong>
            <span className="about-summary__copy">{t('pages.about.description', language)}</span>
          </>
        )}
        doodle={PencilDoodle}
        numeral="V"
      >
        <motion.div className="about-intro__actions" {...reveal(reduceMotion, 0.12)}>
          <Link className="button button--dark" to="/plan">
            {t('pages.about.primaryCta', language)} <ArrowUpRightIcon />
          </Link>
          <Link className="about-text-link" to="/">
            {t('pages.about.secondaryCta', language)}
          </Link>
        </motion.div>
      </PageIntro>

      <motion.nav className="about-jump-nav" aria-label={t('pages.about.jumpLabel', language)} {...reveal(reduceMotion, 0.08)}>
        <a href="#about-purpose">{t('pages.about.jumpPurpose', language)}</a>
        <a href="#about-tools">{t('pages.about.jumpFeatures', language)}</a>
        <a href="#about-campus-classes">{t('pages.about.jumpCampusClasses', language)}</a>
        <a href="#about-process">{t('pages.about.jumpProcess', language)}</a>
        <a href="#about-privacy">{t('pages.about.jumpPrivacy', language)}</a>
        <a href="#about-good-to-know">{t('pages.about.jumpGoodToKnow', language)}</a>
        <a href="#about-faq">{t('pages.about.jumpFaq', language)}</a>
      </motion.nav>

      <motion.section className="about-story" id="about-purpose" {...reveal(reduceMotion)} aria-labelledby="about-story-title">
        <div className="about-story__copy">
          <SectionLabel Icon={Heart}>{t('pages.about.missionLabel', language)}</SectionLabel>
          <h2 id="about-story-title">{t('pages.about.missionTitle', language)}</h2>
          <p>{t('pages.about.missionDescription', language)}</p>
        </div>
        <motion.aside
          className="about-note"
          initial={reduceMotion ? false : { opacity: 0, rotate: 2, scale: 0.96 }}
          whileInView={reduceMotion ? undefined : { opacity: 1, rotate: 1.5, scale: 1 }}
          whileHover={reduceMotion ? undefined : { y: -5, rotate: 0, scale: 1.01 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.5, ease: enterEase }}
        >
          <ChaiCupDoodle className="about-note__tea" />
          <p className="about-note__eyebrow">{t('pages.about.noteEyebrow', language)}</p>
          <p>{t('pages.about.note', language)}</p>
          <motion.span
            className="about-note__star"
            aria-hidden="true"
            animate={reduceMotion ? undefined : { rotate: [0, 12, 0], scale: [1, 1.08, 1] }}
            transition={reduceMotion ? undefined : { duration: 4, repeat: Infinity, ease: 'easeInOut' }}
          >
            <Star size={38} color="currentColor" />
          </motion.span>
        </motion.aside>
      </motion.section>

      <section className="about-section" id="about-tools" aria-labelledby="about-features-title">
        <motion.div className="about-section__heading" {...reveal(reduceMotion)}>
          <SectionLabel>{t('pages.about.featuresLabel', language)}</SectionLabel>
          <h2 id="about-features-title">{t('pages.about.featuresTitle', language)}</h2>
          <p>{t('pages.about.featuresDescription', language)}</p>
        </motion.div>
        <div className="about-feature-grid">
          {features.map(({ key, Icon, to }, index) => (
            <motion.article
              className={`about-feature about-feature--${key}`}
              key={key}
              {...reveal(reduceMotion, index * 0.075)}
              whileHover={reduceMotion ? undefined : { y: -7, rotate: index % 2 ? -0.6 : 0.6, transition: { duration: 0.22, ease: 'easeOut' } }}
              whileTap={reduceMotion ? undefined : { scale: 0.985, transition: { duration: 0.14 } }}
            >
              <motion.span
                className={`about-feature__icon about-feature__icon--${key}`}
                whileHover={reduceMotion ? undefined : { rotate: -8, scale: 1.08 }}
                transition={{ type: 'spring', stiffness: 360, damping: 18 }}
              >
                <Icon className="about-icon" size={32} color="currentColor" />
              </motion.span>
              <span className="about-feature__number">0{index + 1}</span>
              <h3>{t(`pages.about.features.${key}.title`, language)}</h3>
              <p>{t(`pages.about.features.${key}.description`, language)}</p>
              <Link className="about-card-link" to={to}>{t(`pages.about.features.${key}.action`, language)} <ArrowUpRightIcon /></Link>
            </motion.article>
          ))}
        </div>
      </section>

      <motion.section
        className="about-campus"
        id="about-campus-classes"
        aria-labelledby="about-campus-title"
        {...reveal(reduceMotion)}
      >
        <div className="about-campus__intro">
          <SectionLabel Icon={Bookmark}>{t('pages.about.campusEyebrow', language)}</SectionLabel>
          <h2 id="about-campus-title">{t('pages.about.campusTitle', language)}</h2>
          <p>{t('pages.about.campusDescription', language)}</p>
          <Link className="button button--dark" to="/profile#profile-campus">
            {t('pages.about.campusAction', language)} <ArrowUpRightIcon />
          </Link>
        </div>
        <div className="about-campus__journey">
          <ol className="about-campus__steps">
            {campusSteps.map((step, index) => (
              <li className="about-campus__step" key={step}>
                <span className="about-campus__number" aria-hidden="true">0{index + 1}</span>
                <div>
                  <h3>{t(`pages.about.campusSteps.${step}.title`, language)}</h3>
                  <p>{t(`pages.about.campusSteps.${step}.description`, language)}</p>
                </div>
              </li>
            ))}
          </ol>
          <aside className="about-campus__cr-note">
            <span className="about-campus__cr-mark" aria-hidden="true">CR</span>
            <div>
              <p className="about-section-label">{t('pages.about.campusCrEyebrow', language)}</p>
              <p>{t('pages.about.campusCrDescription', language)}</p>
            </div>
          </aside>
        </div>
      </motion.section>

      <section className="about-section about-process" id="about-process" aria-labelledby="about-process-title">
        <motion.div className="about-section__heading" {...reveal(reduceMotion)}>
          <SectionLabel Icon={Checklist}>{t('pages.about.processLabel', language)}</SectionLabel>
          <h2 id="about-process-title">{t('pages.about.processTitle', language)}</h2>
          <p>{t('pages.about.processDescription', language)}</p>
        </motion.div>
        <ol className="about-steps">
          {steps.map(({ key: step, to }, index) => (
            <motion.li
              className="about-step"
              key={step}
              {...reveal(reduceMotion, index * 0.09)}
              whileHover={reduceMotion ? undefined : { x: 5, transition: { duration: 0.2, ease: 'easeOut' } }}
            >
              <motion.span
                className="about-step__number"
                whileHover={reduceMotion ? undefined : { rotate: 10, scale: 1.08 }}
                transition={{ type: 'spring', stiffness: 380, damping: 20 }}
              >
                {index + 1}
              </motion.span>
              <div>
                <h3>{t(`pages.about.steps.${step}.title`, language)}</h3>
                <p>{t(`pages.about.steps.${step}.description`, language)}</p>
                <Link className="about-card-link" to={to}>{t(`pages.about.steps.${step}.action`, language)} <ArrowUpRightIcon /></Link>
              </div>
            </motion.li>
          ))}
        </ol>
      </section>

      <div className="about-info-grid">
        <motion.article className="about-info-card about-info-card--privacy" id="about-privacy" aria-labelledby="about-privacy-title" {...reveal(reduceMotion)}>
          <SectionLabel Icon={Lock}>{t('pages.about.privacyLabel', language)}</SectionLabel>
          <h2 id="about-privacy-title">{t('pages.about.privacyTitle', language)}</h2>
          <p>{t('pages.about.privacyDescription', language)}</p>
        </motion.article>
        <motion.article className="about-info-card about-info-card--good-to-know" id="about-good-to-know" aria-labelledby="about-good-to-know-title" {...reveal(reduceMotion, 0.08)}>
          <SectionLabel Icon={Bookmark}>{t('pages.about.goodToKnowLabel', language)}</SectionLabel>
          <h2 id="about-good-to-know-title">{t('pages.about.goodToKnowTitle', language)}</h2>
          <p>{t('pages.about.goodToKnowDescription', language)}</p>
          <Link className="about-card-link" to="/plan">{t('pages.about.goodToKnowAction', language)} <ArrowUpRightIcon /></Link>
        </motion.article>
      </div>

      <section className="about-section about-faq" id="about-faq" aria-labelledby="about-faq-title">
        <motion.div className="about-section__heading" {...reveal(reduceMotion)}>
          <SectionLabel Icon={Bookmark}>{t('pages.about.faqLabel', language)}</SectionLabel>
          <h2 id="about-faq-title">{t('pages.about.faqTitle', language)}</h2>
        </motion.div>
        <div className="about-faq__list">
          {questions.map((question, index) => (
            <motion.details
              className="about-faq__item"
              key={question}
              {...reveal(reduceMotion, index * 0.06)}
            >
              <summary>
                <span>{t(`pages.about.faq.${question}.question`, language)}</span>
                <motion.span className="about-faq__toggle" aria-hidden="true">
                  <ArrowCircleDown size={24} color="currentColor" />
                </motion.span>
              </summary>
              <p>{t(`pages.about.faq.${question}.answer`, language)}</p>
            </motion.details>
          ))}
        </div>
      </section>

      <motion.section
        className="about-cta"
        {...reveal(reduceMotion)}
        whileHover={reduceMotion ? undefined : { y: -4, transition: { duration: 0.25, ease: 'easeOut' } }}
        aria-labelledby="about-cta-title"
      >
        <motion.span
          className="about-cta__icon"
          aria-hidden="true"
          animate={reduceMotion ? undefined : { rotate: [0, -7, 0, 7, 0] }}
          transition={reduceMotion ? undefined : { duration: 8, repeat: Infinity, ease: 'easeInOut' }}
        >
          <Star size={58} color="currentColor" />
        </motion.span>
        <div>
          <p className="about-section-label">{t('pages.about.ctaLabel', language)}</p>
          <h2 id="about-cta-title">{t('pages.about.ctaTitle', language)}</h2>
          <p>{t('pages.about.ctaDescription', language)}</p>
        </div>
        <Link className="button button--dark" to="/plan">
          {t('pages.about.primaryCta', language)} <ArrowUpRightIcon />
        </Link>
      </motion.section>

      <motion.section
        className="about-contact"
        {...reveal(reduceMotion)}
        aria-labelledby="about-contact-title"
      >
        <div>
          <p className="about-section-label">{t('pages.about.contactLabel', language)}</p>
          <h2 id="about-contact-title">{t('pages.about.contactTitle', language)}</h2>
        </div>
        <ul className="about-contact__links">
          <li><a href="mailto:zakiulhassan105@gmail.com">zakiulhassan105@gmail.com</a></li>
          <li><a href="https://linkedin.com/in/zakiuh" target="_blank" rel="noreferrer">linkedin.com/in/zakiuh</a></li>
          <li><a href="https://github.com/zakiuhh" target="_blank" rel="noreferrer">github.com/zakiuhh</a></li>
        </ul>
      </motion.section>
    </motion.div>
  )
}
