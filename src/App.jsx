import { useState } from 'react'
import { BooksDoodle, ChaiCupDoodle, PencilDoodle } from './components/Doodles'
import { Card } from './components/Card'
import { CircledNumeral } from './components/CircledNumeral'
import { Layout } from './components/Layout'
import { ScallopDivider } from './components/ScallopDivider'
import { StatPill } from './components/StatPill'
import { useTheme } from './hooks/useTheme'

const labels = {
  brand: 'Parhai Plan',
  tagline: 'Paper aa raha hai, plan bana lo.',
  primaryNavigation: 'Main navigation',
  nav: { home: 'Home', plan: 'Plan', timer: 'Timer', report: 'Report', about: 'About' },
  switchLanguage: 'Switch language',
  themeMode: 'Raat ka mode',
  footerNote: 'Made for the study days ahead.',
}

function App() {
  const [language, setLanguage] = useState('en')
  const { theme, toggleTheme } = useTheme()

  return (
    <Layout
      language={language}
      onLanguageToggle={() => setLanguage((current) => current === 'en' ? 'roman-urdu' : 'en')}
      theme={theme}
      onThemeToggle={toggleTheme}
      headerLabels={labels}
      footerLabels={labels}
      chaiLabel="Chai Break"
    >
      <section className="home-hero">
        <div className="home-hero__copy">
          <p className="eyebrow"><CircledNumeral>I</CircledNumeral> A calmer way to exam day</p>
          <h1>Your datesheet,<br /><em>made doable.</em></h1>
          <p className="home-hero__lead">Turn your datesheet into a realistic day-by-day study plan in 30 seconds — built around your prayers and your hardest papers.</p>
          <a className="button button--dark" href="/plan">Make my plan <span aria-hidden="true">↗</span></a>
          <div className="home-hero__stats">
            <StatPill icon="✦">One day at a time</StatPill>
            <StatPill icon="☕">Breaks belong in the plan</StatPill>
          </div>
        </div>
        <div className="home-hero__art" aria-hidden="true">
          <Card className="home-note" eyebrow="A little room to breathe">
            <BooksDoodle />
            <p>Big papers. Smaller steps.</p>
          </Card>
          <PencilDoodle className="home-pencil" />
          <ChaiCupDoodle className="home-chai" />
        </div>
      </section>
      <ScallopDivider />
      <section className="home-note-line" aria-label="A gentle reminder">
        <p>Start where you are. The plan can meet you there.</p>
      </section>
    </Layout>
  )
}

export default App
