import { Card } from '../components/Card'
import { CircledNumeral } from '../components/CircledNumeral'

export function PageIntro({ eyebrow, title, description, doodle: Doodle, numeral = 'II', children }) {
  return (
    <section className="page-intro">
      <p className="eyebrow"><CircledNumeral>{numeral}</CircledNumeral> {eyebrow}</p>
      <Card className="page-intro__card">
        <div className="page-intro__copy">
          <h1>{title}</h1>
          <p>{description}</p>
          {children}
        </div>
        {Doodle ? <Doodle className="page-intro__doodle" /> : null}
      </Card>
    </section>
  )
}
