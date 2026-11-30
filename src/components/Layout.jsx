import { Footer } from './Footer'
import { FloatingChaiButton } from './FloatingChaiButton'
import { GrainOverlay } from './GrainOverlay'
import { Header } from './Header'

export function Layout({ children, language, onLanguageToggle, theme, onThemeToggle, headerLabels, footerLabels, chaiLabel }) {
  return (
    <>
      <GrainOverlay />
      <div className="app-shell">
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
