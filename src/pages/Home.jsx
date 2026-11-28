import { Link } from 'react-router-dom'
import { t } from '../i18n'
import { BooksDoodle, ChaiCupDoodle, PencilDoodle } from '../components/Doodles'
import { Card } from '../components/Card'
import { CircledNumeral } from '../components/CircledNumeral'
import { ScallopDivider } from '../components/ScallopDivider'
import { StatPill } from '../components/StatPill'
import { ArrowUpRightIcon, StarIcon, TeaIcon } from '../components/Icons'

export function HomePage({ language }) {
  return (
    <>
      <section className="home-hero">
        <div className="home-hero__copy">
          <p className="eyebrow"><CircledNumeral>I</CircledNumeral> {t('home.eyebrow', language)}</p>
          <h1>{t('home.titleFirst', language)}<br /><em>{t('home.titleSecond', language)}</em></h1>
          <p className="home-hero__lead">{t('home.description', language)}</p>
          <Link className="button button--dark" to="/plan">{t('home.makePlan', language)} <ArrowUpRightIcon /></Link>
          <div className="home-hero__stats">
            <StatPill icon={<StarIcon />}>{t('home.oneDay', language)}</StatPill>
            <StatPill icon={<TeaIcon />}>{t('home.breaks', language)}</StatPill>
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
