import { Footer } from './Footer'
import { GrainOverlay } from './GrainOverlay'
import { Header } from './Header'

export function PublicSiteLayout({
  children,
  language,
  onLanguageToggle,
  theme,
  onThemeToggle,
  headerLabels,
  footerLabels,
  landing = false,
}) {
  const shellClassName = `app-shell public-app-shell${landing ? ' public-app-shell--landing' : ''}`

  return (
    <>
      <GrainOverlay />
      <div className={shellClassName}>
        <Header labels={headerLabels} variant="landing" />
        {children}
        <Footer
          labels={footerLabels}
          theme={theme}
          onLanguageToggle={onLanguageToggle}
          onThemeToggle={onThemeToggle}
        />
      </div>
    </>
  )
}
