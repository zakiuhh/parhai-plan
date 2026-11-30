import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, m as motion, useReducedMotion } from 'framer-motion'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { MoonIcon, SunIcon } from './Icons'

const appNavItems = [
  { id: 'home', to: '/', end: true },
  { id: 'plan', to: '/plan' },
  { id: 'calendar', to: '/calendar' },
  { id: 'timer', to: '/timer' },
  { id: 'report', to: '/report' },
  { id: 'about', to: '/about' },
]

const landingNavItems = [
  { id: 'home', href: '/#landing-main' },
  { id: 'features', href: '/#features' },
  { id: 'steps', href: '/#how-it-works' },
  { id: 'about', href: '/#about' },
  { id: 'faq', href: '/#faq' },
  { id: 'signIn', to: '/login' },
]

const landingSections = [
  { id: 'home', sectionId: 'landing-main' },
  { id: 'features', sectionId: 'features' },
  { id: 'steps', sectionId: 'how-it-works' },
  { id: 'about', sectionId: 'about' },
  { id: 'faq', sectionId: 'faq' },
]

function isLandingItemActive(id, pathname, hash) {
  if (id === 'home') return pathname === '/' && (!hash || hash === '#landing-main')
  if (id === 'features') return pathname === '/' && hash === '#features'
  if (id === 'steps') return pathname === '/' && hash === '#how-it-works'
  if (id === 'about') return (pathname === '/about' && hash !== '#about-faq') || (pathname === '/' && hash === '#about')
  if (id === 'faq') return (pathname === '/about' && hash === '#about-faq') || (pathname === '/' && hash === '#faq')
  return false
}

export function Header({ language, onLanguageToggle, theme, onThemeToggle, labels, variant = 'app' }) {
  const reduceMotion = useReducedMotion()
  const { pathname, hash } = useLocation()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [activeLandingSection, setActiveLandingSection] = useState('home')
  const programmaticScrollTarget = useRef(null)
  const scrollEndTimer = useRef(null)
  const popTransition = { type: 'spring', stiffness: 420, damping: 28 }

  const activateScrollTarget = (sectionId) => {
    programmaticScrollTarget.current = sectionId
    setActiveLandingSection(sectionId)
    if (scrollEndTimer.current !== null) window.clearTimeout(scrollEndTimer.current)
    scrollEndTimer.current = window.setTimeout(() => {
      programmaticScrollTarget.current = null
      scrollEndTimer.current = null
    }, 180)
  }
  const navItems = variant === 'landing' ? landingNavItems : appNavItems

  useEffect(() => {
    if (variant !== 'landing' || !hash) return undefined
    const section = pathname === '/'
      ? landingSections.find((item) => item.sectionId === hash.slice(1))
      : null
    if (section) activateScrollTarget(section.id)
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(hash.slice(1))?.scrollIntoView({
        behavior: reduceMotion ? 'auto' : 'smooth',
        block: 'start',
      })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [hash, pathname, reduceMotion, variant])

  useEffect(() => {
    if (variant !== 'landing' || pathname !== '/') return undefined

    let frame = null
    const updateActiveSection = () => {
      frame = null
      if (programmaticScrollTarget.current) {
        setActiveLandingSection(programmaticScrollTarget.current)
        return
      }
      const headerHeight = document.querySelector('.site-header')?.getBoundingClientRect().height ?? 80
      const activationLine = Math.max(headerHeight + 48, 144)
      let nextSection = 'home'

      for (const section of landingSections) {
        const element = document.getElementById(section.sectionId)
        if (element && element.getBoundingClientRect().top <= activationLine) {
          nextSection = section.id
        }
      }

      const atPageEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4
      if (atPageEnd && window.scrollY > 0) nextSection = 'faq'
      setActiveLandingSection(nextSection)
    }

    const scheduleUpdate = () => {
      if (programmaticScrollTarget.current) {
        if (scrollEndTimer.current !== null) window.clearTimeout(scrollEndTimer.current)
        scrollEndTimer.current = window.setTimeout(() => {
          programmaticScrollTarget.current = null
          scrollEndTimer.current = null
          updateActiveSection()
        }, 180)
      }
      if (frame !== null) return
      frame = window.requestAnimationFrame(updateActiveSection)
    }

    updateActiveSection()
    window.addEventListener('scroll', scheduleUpdate, { passive: true })
    window.addEventListener('resize', scheduleUpdate)

    return () => {
      window.removeEventListener('scroll', scheduleUpdate)
      window.removeEventListener('resize', scheduleUpdate)
      if (frame !== null) window.cancelAnimationFrame(frame)
      if (scrollEndTimer.current !== null) window.clearTimeout(scrollEndTimer.current)
      scrollEndTimer.current = null
      programmaticScrollTarget.current = null
    }
  }, [pathname, variant])

  const navContent = (item, index, active) => (
    <>
      <span className="pill-nav__index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
      {active && item.id !== 'signIn' ? (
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
        {labels.nav[item.id]}
      </motion.span>
    </>
  )

  return (
    <header className="site-header">
      <Link className="site-brand" to="/" aria-label={labels.brand} onClick={() => setMobileMenuOpen(false)}>
        <img alt="" className="site-brand__logo" src="/assets/icon.svg" />
        <span className="site-brand__name">{labels.brand}</span>
      </Link>
      <nav
        className={`pill-nav${mobileMenuOpen ? ' is-open' : ''}`}
        id="primary-navigation"
        aria-label={labels.primaryNavigation}
      >
        {navItems.map((item, index) => {
          if (variant === 'landing' && item.href) {
            const active = pathname === '/'
              ? activeLandingSection === item.id
              : isLandingItemActive(item.id, pathname, hash)
            return (
              <Link
                aria-current={active ? 'page' : undefined}
                className={`pill-nav__link${active ? ' is-active' : ''}${item.id === 'signIn' ? ' pill-nav__link--cta' : ''}`}
                to={item.href}
                key={item.id}
                onClick={() => {
                  setMobileMenuOpen(false)
                  if (item.href.startsWith('/#')) {
                    const section = landingSections.find((candidate) => candidate.id === item.id)
                    if (section) activateScrollTarget(section.id)
                    if (pathname === '/' && hash === `#${item.href.slice(2)}`) {
                      document.getElementById(item.href.slice(2))?.scrollIntoView({
                        behavior: reduceMotion ? 'auto' : 'smooth',
                        block: 'start',
                      })
                    }
                  }
                }}
              >
                {navContent(item, index, active)}
              </Link>
            )
          }

          const active = variant === 'landing'
            ? pathname === '/' ? activeLandingSection === item.id : isLandingItemActive(item.id, pathname, hash)
            : undefined
          return (
            <NavLink
              aria-current={active ? 'page' : undefined}
              className={({ isActive }) => {
                const isCurrent = active ?? isActive
                return `pill-nav__link${isCurrent ? ' is-active' : ''}${item.id === 'signIn' ? ' pill-nav__link--cta' : ''}`
              }}
              end={item.end}
              key={item.id}
              to={item.to}
              onClick={() => setMobileMenuOpen(false)}
            >
              {({ isActive }) => navContent(item, index, active ?? isActive)}
            </NavLink>
          )
        })}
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
