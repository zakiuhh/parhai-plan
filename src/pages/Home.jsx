import { t } from '../i18n'
import { BooksDoodle, ChaiCupDoodle, PencilDoodle } from '../components/Doodles'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { CircledNumeral } from '../components/CircledNumeral'
import { ScallopDivider } from '../components/ScallopDivider'

export function HomePage({ language, onAddSubject, onLoadDemo }) {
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
