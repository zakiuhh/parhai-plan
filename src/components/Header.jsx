const navItems = ['home', 'plan', 'timer', 'report', 'about']
const paths = { home: '/', plan: '/plan', timer: '/timer', report: '/report', about: '/about' }

export function Header({
  language,
  onLanguageToggle,
  theme,
  onThemeToggle,
  labels,
}) {
  const currentPath = window.location.pathname
  return (
    <header className="site-header">
      <a className="site-brand" href="/" aria-label={`${labels.brand} — ${labels.tagline}`}>
        <span className="site-brand__name">{labels.brand}</span>
        <span className="site-brand__tagline">{labels.tagline}</span>
      </a>
      <nav className="pill-nav" aria-label={labels.primaryNavigation}>
        {navItems.map((item) => (
          <a
            className={`pill-nav__link${currentPath === paths[item] ? ' is-active' : ''}`}
            href={paths[item]}
            key={item}
            aria-current={currentPath === paths[item] ? 'page' : undefined}
          >
            {labels.nav[item]}
          </a>
        ))}
      </nav>
      <div className="site-header__tools">
        <button className="header-tool" type="button" onClick={onLanguageToggle} aria-label={labels.switchLanguage}>
          {language === 'en' ? 'Roman Urdu' : 'English'}
        </button>
        <button
          className="header-tool header-tool--theme"
          type="button"
          onClick={onThemeToggle}
          aria-pressed={theme === 'dark'}
          aria-label={labels.themeMode}
          title={labels.themeMode}
        >
          <span aria-hidden="true">{theme === 'dark' ? '☾' : '☼'}</span>
          <span>{labels.themeMode}</span>
        </button>
      </div>
    </header>
  )
}
