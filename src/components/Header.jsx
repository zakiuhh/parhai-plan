import { Link, NavLink } from 'react-router-dom'
import { MoonIcon, SunIcon } from './Icons'

const navItems = ['home', 'plan', 'timer', 'report', 'about']
const paths = { home: '/', plan: '/plan', timer: '/timer', report: '/report', about: '/about' }

export function Header({ language, onLanguageToggle, theme, onThemeToggle, labels }) {
  return (
    <header className="site-header">
      <Link className="site-brand" to="/" aria-label={`${labels.brand} — ${labels.tagline}`}>
        <span className="site-brand__name">{labels.brand}</span>
        <span className="site-brand__tagline">{labels.tagline}</span>
      </Link>
      <nav className="pill-nav" aria-label={labels.primaryNavigation}>
        {navItems.map((item) => (
          <NavLink
            className={({ isActive }) => `pill-nav__link${isActive ? ' is-active' : ''}`}
            end={item === 'home'}
            key={item}
            to={paths[item]}
          >
            {labels.nav[item]}
          </NavLink>
        ))}
      </nav>
      <div className="site-header__tools">
        <button className="header-tool" type="button" onClick={onLanguageToggle} aria-label={labels.switchLanguage}>
          {labels.languageTarget}
        </button>
        <button
          className="header-tool header-tool--theme"
          type="button"
          onClick={onThemeToggle}
          aria-pressed={theme === 'dark'}
          aria-label={labels.themeMode}
          title={labels.themeMode}
        >
          {theme === 'dark' ? <MoonIcon /> : <SunIcon />}
          <span>{labels.themeMode}</span>
        </button>
      </div>
    </header>
  )
}
