import { MoonIcon, SunIcon } from './Icons'

export function Footer({ labels, theme, onLanguageToggle, onThemeToggle }) {
  return (
    <footer className="site-footer">
      <div className="site-footer__identity">
        <p className="site-footer__brand">{labels.brand}</p>
        <p>{labels.tagline}</p>
      </div>
      <p className="site-footer__note">{labels.footerNote}</p>
      <div className="site-footer__controls" aria-label={labels.settingsLabel} role="group">
        <button
          className="footer-tool"
          type="button"
          onClick={(event) => onLanguageToggle(event.currentTarget)}
          aria-label={labels.switchLanguage}
          title={labels.switchLanguage}
        >
          {labels.languageTarget}
        </button>
        <button
          className="footer-tool footer-tool--theme"
          type="button"
          onClick={(event) => onThemeToggle(event.currentTarget)}
          aria-pressed={theme === 'dark'}
          aria-label={labels.themeMode}
          title={labels.themeMode}
        >
          {theme === 'dark' ? <MoonIcon /> : <SunIcon />}
          <span>{labels.themeMode}</span>
        </button>
      </div>
    </footer>
  )
}
