import { useState } from 'react'
import { AnimatePresence, m as motion, useReducedMotion } from 'framer-motion'
import { Link, NavLink } from 'react-router-dom'
import { MoonIcon, SunIcon } from './Icons'

const navItems = ['home', 'plan', 'calendar', 'timer', 'report', 'about']
const paths = { home: '/', plan: '/plan', calendar: '/calendar', timer: '/timer', report: '/report', about: '/about' }

export function Header({ language, onLanguageToggle, theme, onThemeToggle, labels }) {
  const reduceMotion = useReducedMotion()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const popTransition = { type: 'spring', stiffness: 420, damping: 28 }

  return (
    <header className="site-header">
      <Link className="site-brand" to="/" aria-label={`${labels.brand}, ${labels.tagline}`} onClick={() => setMobileMenuOpen(false)}>
        <span className="site-brand__name">{labels.brand}</span>
        <span className="site-brand__tagline">{labels.tagline}</span>
      </Link>
      <nav
        className={`pill-nav${mobileMenuOpen ? ' is-open' : ''}`}
        id="primary-navigation"
        aria-label={labels.primaryNavigation}
      >
        {navItems.map((item, index) => (
          <NavLink
            className={({ isActive }) => `pill-nav__link${isActive ? ' is-active' : ''}`}
            end={item === 'home'}
            key={item}
            to={paths[item]}
            onClick={() => setMobileMenuOpen(false)}
          >
            {({ isActive }) => (
              <>
                <span className="pill-nav__index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                {isActive ? (
                  <motion.span
                    aria-hidden="true"
                    className="pill-nav__indicator"
                    layoutId="topbar-active-pill"
                    transition={reduceMotion ? { duration: 0 } : popTransition}
                  />
                ) : null}
                <motion.span
                  className="pill-nav__label"
                  whileHover={reduceMotion ? undefined : { y: -1 }}
                  transition={popTransition}
                >
                  {labels.nav[item]}
                </motion.span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="site-header__tools">
        <motion.button
          className="header-tool"
          type="button"
          onClick={(event) => onLanguageToggle(event.currentTarget)}
          aria-label={labels.switchLanguage}
          whileHover={reduceMotion ? undefined : { y: -1 }}
          whileTap={reduceMotion ? undefined : { scale: 0.96 }}
          transition={popTransition}
        >
          <AnimatePresence initial={false} mode="wait">
            <motion.span
              key={labels.languageTarget}
              initial={reduceMotion ? false : { opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -5 }}
              transition={{ duration: 0.16 }}
            >
              {labels.languageTarget}
            </motion.span>
          </AnimatePresence>
        </motion.button>
        <motion.button
          className="header-tool header-tool--theme"
          type="button"
          onClick={(event) => onThemeToggle(event.currentTarget)}
          aria-pressed={theme === 'dark'}
          aria-label={labels.themeMode}
          title={labels.themeMode}
          whileHover={reduceMotion ? undefined : { y: -1 }}
          whileTap={reduceMotion ? undefined : { scale: 0.96 }}
          transition={popTransition}
        >
          <AnimatePresence initial={false} mode="wait">
            <motion.span
              className="header-tool__icon-frame"
              key={theme}
              initial={reduceMotion ? false : { opacity: 0, rotate: -35, scale: 0.72 }}
              animate={{ opacity: 1, rotate: 0, scale: 1 }}
              exit={reduceMotion ? undefined : { opacity: 0, rotate: 35, scale: 0.72 }}
              transition={popTransition}
            >
              {theme === 'dark' ? <MoonIcon /> : <SunIcon />}
            </motion.span>
          </AnimatePresence>
          <span>{labels.themeMode}</span>
        </motion.button>
      </div>
      <motion.button
        className={`mobile-nav-toggle${mobileMenuOpen ? ' is-open' : ''}`}
        type="button"
        aria-label={mobileMenuOpen ? labels.closeNavigation : labels.openNavigation}
        aria-expanded={mobileMenuOpen}
        aria-controls="primary-navigation"
        onClick={() => setMobileMenuOpen((open) => !open)}
        whileTap={reduceMotion ? undefined : { scale: 0.95 }}
      >
        <span className="mobile-nav-toggle__icon" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </motion.button>
    </header>
  )
}
