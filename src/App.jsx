import { useCallback, useEffect } from 'react'
import { useAppState } from './AppStateContext'
import { BooksDoodle, ChaiCupDoodle, PencilDoodle } from './components/Doodles'
import { Card } from './components/Card'
import { CircledNumeral } from './components/CircledNumeral'
import { Layout } from './components/Layout'
import { ScallopDivider } from './components/ScallopDivider'
import { StatPill } from './components/StatPill'
import { useTheme } from './hooks/useTheme'
import { t } from './i18n'

const supportedLanguages = new Set(['en', 'roman-urdu'])

function App() {
  const { prefs, setPrefs } = useAppState()
  const language = supportedLanguages.has(prefs.language) ? prefs.language : 'en'
  const updateTheme = useCallback((theme) => setPrefs({ theme }), [setPrefs])
  const { theme, toggleTheme } = useTheme({ theme: prefs.theme, onThemeChange: updateTheme })

  useEffect(() => {
    document.documentElement.lang = language === 'en' ? 'en' : 'ur-Latn'
    const languageIsValid = supportedLanguages.has(prefs.language)
    const themeIsValid = prefs.theme === 'light' || prefs.theme === 'dark'
    if (!languageIsValid || !themeIsValid) {
      setPrefs({
        language: languageIsValid ? prefs.language : 'en',
        theme: themeIsValid ? prefs.theme : theme,
      })
    }
  }, [language, prefs.language, prefs.theme, setPrefs, theme])

  const headerLabels = {
    brand: t('brand', language),
    tagline: t('tagline', language),
    primaryNavigation: t('header.primaryNavigation', language),
    nav: {
      home: t('nav.home', language),
      plan: t('nav.plan', language),
      timer: t('nav.timer', language),
      report: t('nav.report', language),
      about: t('nav.about', language),
    },
    switchLanguage: t('header.switchLanguage', language),
    languageTarget: t(language === 'en' ? 'language.romanUrdu' : 'language.english', language),
    themeMode: t('header.themeMode', language),
  }
  const footerLabels = {
    brand: t('brand', language),
    tagline: t('tagline', language),
    footerNote: t('footer.note', language),
  }

  const toggleLanguage = useCallback(() => {
    setPrefs({ language: language === 'en' ? 'roman-urdu' : 'en' })
  }, [language, setPrefs])

  return (
    <Layout
      language={language}
      onLanguageToggle={toggleLanguage}
      theme={theme}
      onThemeToggle={toggleTheme}
      headerLabels={headerLabels}
      footerLabels={footerLabels}
      chaiLabel={t('chai.break', language)}
    >
      <section className="home-hero">
        <div className="home-hero__copy">
          <p className="eyebrow"><CircledNumeral>I</CircledNumeral> {t('home.eyebrow', language)}</p>
          <h1>{t('home.titleFirst', language)}<br /><em>{t('home.titleSecond', language)}</em></h1>
          <p className="home-hero__lead">{t('home.description', language)}</p>
          <a className="button button--dark" href="/plan">{t('home.makePlan', language)} <span aria-hidden="true">↗</span></a>
          <div className="home-hero__stats">
            <StatPill icon="✦">{t('home.oneDay', language)}</StatPill>
            <StatPill icon="☕">{t('home.breaks', language)}</StatPill>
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
    </Layout>
  )
}

export default App
