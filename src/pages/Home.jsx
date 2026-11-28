import { t } from '../i18n'
import { formatDate } from '../utils/dates'
import { BooksDoodle, ChaiCupDoodle, PencilDoodle } from '../components/Doodles'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { CircledNumeral } from '../components/CircledNumeral'
import { ScallopDivider } from '../components/ScallopDivider'

const romanNumerals = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']

export function HomePage({
  language,
  subjects = [],
  onAddSubject,
  onLoadDemo,
  onEditSubject,
  onDeleteSubject,
}) {
  if (subjects.length > 0) {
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
          <div className="subject-overview__list">
            {subjects.map((subject, index) => (
              <Card className="subject-overview__card" key={subject.id}>
                <div className="subject-overview__title">
                  <CircledNumeral>{romanNumerals[index] ?? String(index + 1)}</CircledNumeral>
                  <div>
                    <h2>{subject.name}</h2>
                    <p>{subject.examType}</p>
                  </div>
                </div>
                <p className="subject-overview__date">
                  <span>{t('subject.examDate', language)}</span>
                  <time dateTime={subject.examDate}>{formatDate(subject.examDate)}</time>
                </p>
                <div className="subject-overview__actions">
                  <Button variant="outline" onClick={() => onEditSubject(subject)}>
                    {t('subject.editAction', language)}
                  </Button>
                  <Button variant="outline" onClick={() => onDeleteSubject(subject)}>
                    {t('subject.deleteAction', language)}
                  </Button>
                </div>
              </Card>
            ))}
          </div>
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
