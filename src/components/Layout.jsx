import { AnimatePresence, m as motion, useReducedMotion } from 'framer-motion'
import { useLocation } from 'react-router-dom'
import { Footer } from './Footer'
import { FloatingChaiButton } from './FloatingChaiButton'
import { GrainOverlay } from './GrainOverlay'
import { Header } from './Header'

export function Layout({ children, language, onLanguageToggle, theme, onThemeToggle, headerLabels, footerLabels, chaiLabel }) {
  const location = useLocation()
  const reduceMotion = useReducedMotion()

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
        <AnimatePresence initial={false} mode="wait">
          <motion.main
            animate={{ opacity: 1, y: 0 }}
            className="page-content"
            exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
            initial={reduceMotion ? false : { opacity: 0, y: 12 }}
            key={location.pathname}
            transition={{ duration: reduceMotion ? 0 : 0.26, ease: [0.22, 0.7, 0.25, 1] }}
          >
            {children}
          </motion.main>
        </AnimatePresence>
        <Footer labels={footerLabels} />
      </div>
      <FloatingChaiButton label={chaiLabel} language={language} />
    </>
  )
}
