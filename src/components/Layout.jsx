import { Footer } from './Footer'
import { FloatingChaiButton } from './FloatingChaiButton'
import { GrainOverlay } from './GrainOverlay'
import { Header } from './Header'

export function Layout({ children, language, onLanguageToggle, theme, onThemeToggle, headerLabels, footerLabels, chaiLabel, account }) {
  return (
    <>
      <GrainOverlay />
      <div className="app-shell">
        <Header
          language={language}
          onLanguageToggle={onLanguageToggle}
          theme={theme}
          onThemeToggle={onThemeToggle}
          labels={headerLabels}
        />
        {account}
        <main className="page-content">{children}</main>
        <Footer labels={footerLabels} />
      </div>
      <FloatingChaiButton label={chaiLabel} language={language} />
    </>
  )
}
