import { m as motion } from 'framer-motion'
import { ArrowCircleRight } from '@doodle-icons/react'
import { t } from '../i18n'

const contactEmail = 'zakiulhassan105@gmail.com'

const studentReviews = [
  {
    quote: 'Main zyada tar apni exam dates WhatsApp ya Notes waghera mein rakhta hoon, and Now, Parhai plan has solved this Problem.',
    name: 'Ahmed Ali',
    context: 'University of Sialkot - BBA',
  },
  {
    quote: "Lovedthe Study plan generator ideaaaa. Aur It's so cool too. And yeh meray paas available time kay according chalta hae.",
    name: 'Ms Hifza',
    context: 'Preparing for LAT',
  },
  {
    quote: 'Focus timer is damn simple and Useful. Ismain aur bhi Extra Customization kay option hon to, it would be more better.',
    name: 'Taqi Haider',
    context: 'CUI - Abbotabad Campus',
  },
]

export function LandingReviews({ language, reduceMotion }) {
  return (
    <motion.section
      className="landing-reviews"
      id="student-reviews"
      aria-labelledby="landing-reviews-title"
      initial={reduceMotion ? false : { opacity: 0, y: 18 }}
      whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.45, ease: 'easeOut' }}
    >
      <div className="landing-section-heading">
        <p className="eyebrow">{t('landing.reviewsEyebrow', language)}</p>
        <h2 id="landing-reviews-title">{t('landing.reviewsTitle', language)}</h2>
        <p>{t('landing.reviewsDescription', language)}</p>
      </div>
      <div className="landing-reviews__grid">
        {studentReviews.map((review, index) => (
          <motion.article
            className="landing-review-card"
            key={review.name}
            initial={reduceMotion ? false : { opacity: 0, y: 16 }}
            whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
            whileHover={reduceMotion ? undefined : { y: -4, rotate: index === 1 ? 0.3 : -0.3 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.38, delay: reduceMotion ? 0 : index * 0.07, ease: 'easeOut' }}
          >
            <span className="landing-review-card__quote-mark" aria-hidden="true">“</span>
            <blockquote>{review.quote}</blockquote>
            <footer className="landing-review-card__byline">
              <strong>{review.name}</strong>
              <span>{review.context}</span>
            </footer>
          </motion.article>
        ))}
        <motion.article
          className="landing-review-card landing-review-card--submit"
          initial={reduceMotion ? false : { opacity: 0, y: 16 }}
          whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
          whileHover={reduceMotion ? undefined : { y: -4, rotate: 0.3 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.38, delay: reduceMotion ? 0 : studentReviews.length * 0.07, ease: 'easeOut' }}
        >
          <p className="eyebrow">{t('landing.reviewsInviteEyebrow', language)}</p>
          <h3>{t('landing.reviewsInviteTitle', language)}</h3>
          <p className="landing-review-card__description">{t('landing.reviewsInviteDescription', language)}</p>
          <a className="landing-review-card__action" href={`mailto:${contactEmail}?subject=Parhai%20Plan%20feedback`}>
            <span>{t('landing.reviewsInviteAction', language)}</span>
            <ArrowCircleRight aria-hidden="true" className="landing-icon" />
          </a>
          <a className="landing-review-card__email" href={`mailto:${contactEmail}`}>{contactEmail}</a>
        </motion.article>
      </div>
    </motion.section>
  )
}
