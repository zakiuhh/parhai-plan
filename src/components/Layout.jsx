import { Button } from './Button'
import { Footer } from './Footer'
import { FloatingChaiButton } from './FloatingChaiButton'
import { GrainOverlay } from './GrainOverlay'
import { Header } from './Header'
import { t } from '../i18n'

export function Layout({ children, language, onLanguageToggle, theme, onThemeToggle, headerLabels, footerLabels, chaiLabel, isDemoMode, isGuestDemo, onExitDemo }) {
  return (
    <>
      <GrainOverlay />
      <div className={`app-shell${isDemoMode ? ' app-shell--demo' : ''}`}>
        {isDemoMode ? (
          <aside className="demo-banner" role="status" aria-label={t('demo.bannerTitle', language)}>
            <div className="demo-banner__message">
              <span className="demo-banner__indicator" aria-hidden="true" />
              <div>
                <p className="demo-banner__title">{t('demo.bannerTitle', language)}</p>
                <p className="demo-banner__description">{t('demo.bannerDescription', language)}</p>
              </div>
            </div>
            <Button className="demo-banner__exit" onClick={onExitDemo} variant="outline">
              {t(isGuestDemo ? 'demo.exitGuestDemo' : 'demo.exitDemo', language)}
            </Button>
          </aside>
        ) : null}
        <Header labels={headerLabels} />
        <main className="page-content">{children}</main>
        <Footer
          labels={footerLabels}
          theme={theme}
          onLanguageToggle={onLanguageToggle}
          onThemeToggle={onThemeToggle}
        />
      </div>
      <FloatingChaiButton label={chaiLabel} language={language} />
    </>
  )
}
