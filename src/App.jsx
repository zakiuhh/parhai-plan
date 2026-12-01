import { useCallback, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAppState } from './AppStateContext'
import { useAuth } from './auth/AuthContext'
import {
  AuthLoadingScreen,
  AuthScreen,
  ImportLegacyDataScreen,
  StateLoadErrorScreen,
} from './auth/AuthScreen'
import { ConfirmDialog } from './components/ConfirmDialog'
import { Layout } from './components/Layout'
import { PublicSiteLayout } from './components/PublicSiteLayout'
import { SubjectFormDialog } from './components/SubjectFormDialog'
import { useTheme } from './hooks/useTheme'
import { supabase } from './lib/supabase'
import { t } from './i18n'
import { createId } from './utils/ids'
import { createDemoData } from './data/demo'
import { AboutPage } from './pages/About'
import { CalendarPage } from './pages/Calendar'

import { CampusReviewPage } from './pages/CampusReview'
import { ClassroomPage } from './pages/Classroom'
import { HomePage } from './pages/Home'
import { NotFoundPage } from './pages/NotFound'
import { OnboardingPage } from './pages/Onboarding'
import { ProfilePage } from './pages/Profile'
import { AdminUsersPage } from './pages/AdminUsers'
import { PlanPage } from './pages/Plan'
import { ReportPage } from './pages/Report'
import { TimerPage } from './pages/Timer'
import { LandingPage } from './pages/Landing'

const supportedLanguages = new Set(['en', 'roman-urdu'])

function runMorphTransition(origin, update) {
  const root = document.documentElement
  const bounds = origin?.getBoundingClientRect()
  if (bounds) {
    root.style.setProperty('--morph-x', `${bounds.left + bounds.width / 2}px`)
    root.style.setProperty('--morph-y', `${bounds.top + bounds.height / 2}px`)
  } else {
    root.style.setProperty('--morph-x', '50vw')
    root.style.setProperty('--morph-y', '50vh')
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (document.startViewTransition && !reducedMotion) {
    const transition = document.startViewTransition(() => flushSync(update))
    const clearOrigin = () => {
      root.style.removeProperty('--morph-x')
      root.style.removeProperty('--morph-y')
    }
    transition.finished.then(clearOrigin, clearOrigin)
  } else {
    update()
    root.style.removeProperty('--morph-x')
    root.style.removeProperty('--morph-y')
  }
}

function App() {
  const auth = useAuth()
  const location = useLocation()
  const {
    prefs,
    setPrefs,
    subjects,
    addSubject,
    updateSubject,
    deleteSubject,
    logs,
    settings,
    blocks,
    timer,
    replaceStudyData,
    loadStatus,
    ownerId,
    migrationData,
    loadError,
    syncStatus,
    completeMigration,
    retryLoad,
    retrySync,
    pauseTimerForInterruption,
  } = useAppState()
  const [subjectDialogOpen, setSubjectDialogOpen] = useState(false)
  const [subjectDialogDate, setSubjectDialogDate] = useState('')
  const [subjectDialogContext, setSubjectDialogContext] = useState('paper')
  const [editingSubject, setEditingSubject] = useState(null)
  const [subjectToDelete, setSubjectToDelete] = useState(null)
  const [demoConfirmationOpen, setDemoConfirmationOpen] = useState(false)
  const [onboardingCompleted, setOnboardingCompleted] = useState(null)
  const preferredLanguage = migrationData?.prefs?.language ?? prefs.language
  const language = supportedLanguages.has(preferredLanguage) ? preferredLanguage : 'en'
  const updateTheme = useCallback((theme) => setPrefs({ theme }), [setPrefs])
  const { theme, toggleTheme } = useTheme({ theme: prefs.theme, onThemeChange: updateTheme })
  const themeModeLabel = t(theme === 'dark' ? 'header.themeModeLight' : 'header.themeModeDark', language)
  const signOut = useCallback(async () => {
    await pauseTimerForInterruption({ syncCloud: true })
    return auth.signOut()
  }, [auth.signOut, pauseTimerForInterruption])

  useEffect(() => {
    if (!auth.user || !supabase) {
      setOnboardingCompleted(null)
      return undefined
    }
    let active = true
    setOnboardingCompleted(null)
    supabase.from('profiles').select('onboarding_completed_at').eq('id', auth.user.id).maybeSingle()
      .then((profileResult) => {
        if (!active) return
        if (profileResult.error) {
          console.error('Could not check profile onboarding status:', profileResult.error)
          setOnboardingCompleted(false)
        } else {
          setOnboardingCompleted(Boolean(profileResult.data?.onboarding_completed_at))
        }
      })
      .catch((error) => {
        if (!active) return
        console.error('Could not load profile onboarding status:', error)
        setOnboardingCompleted(false)
      })
    return () => { active = false }
  }, [auth.user?.id])

  useEffect(() => {
    document.documentElement.lang = language === 'en' ? 'en' : 'ur-Latn'
    const languageIsValid = supportedLanguages.has(prefs.language)
    const themeIsValid = prefs.theme === 'light' || prefs.theme === 'dark'
    if (!languageIsValid || !themeIsValid) {
      setPrefs({
        language: languageIsValid ? prefs.language : 'en',
        theme: themeIsValid ? prefs.theme : theme,
      })
    }
  }, [language, prefs.language, prefs.theme, setPrefs, theme])

  const headerLabels = {
    brand: t('brand', language),
    tagline: t('tagline', language),
    primaryNavigation: t('header.primaryNavigation', language),
    openNavigation: t('header.openNavigation', language),
    closeNavigation: t('header.closeNavigation', language),
    nav: {
      home: t('nav.home', language),
      plan: t('nav.plan', language),
      calendar: t('nav.calendar', language),
      timer: t('nav.timer', language),
      report: t('nav.report', language),
      about: t('nav.about', language),
      profile: t('nav.profile', language),

      features: t('landing.featuresLink', language),
      steps: t('landing.stepsLink', language),
      reviews: t('landing.reviewsLink', language),
      faq: t('pages.about.jumpFaq', language),
      signIn: t('landing.signIn', language),
    },
    switchLanguage: t('header.switchLanguage', language),
    languageTarget: t(language === 'en' ? 'language.romanUrdu' : 'language.english', language),
    themeMode: themeModeLabel,
  }
  const footerLabels = {
    brand: t('brand', language),
    tagline: t('tagline', language),
    footerNote: t('footer.note', language),
    settingsLabel: t('footer.settings', language),
    switchLanguage: t('header.switchLanguage', language),
    languageTarget: t(language === 'en' ? 'language.romanUrdu' : 'language.english', language),
    themeMode: themeModeLabel,
  }

  const toggleLanguage = useCallback((origin) => {
    runMorphTransition(origin, () => setPrefs({ language: language === 'en' ? 'roman-urdu' : 'en' }))
  }, [language, setPrefs])
  const handleThemeToggle = useCallback((origin) => {
    runMorphTransition(origin, toggleTheme)
  }, [toggleTheme])

  const openAddSubject = useCallback((defaultDate = '', context = 'paper') => {
    setEditingSubject(null)
    setSubjectDialogDate(defaultDate)
    setSubjectDialogContext(context)
    setSubjectDialogOpen(true)
  }, [])

  const openEditSubject = useCallback((subject, context = 'paper') => {
    setSubjectDialogDate('')
    setSubjectDialogContext(context)
    setEditingSubject(subject)
    setSubjectDialogOpen(true)
  }, [])

  const closeSubjectDialog = useCallback(() => {
    setSubjectDialogOpen(false)
    setSubjectDialogDate('')
    setSubjectDialogContext('paper')
    setEditingSubject(null)
  }, [])

  const saveSubject = useCallback((subjectData) => {
    if (editingSubject) updateSubject(editingSubject.id, subjectData)
    else addSubject({ ...subjectData, id: createId('subject') })
    closeSubjectDialog()
  }, [addSubject, closeSubjectDialog, editingSubject, updateSubject])

  const confirmDeleteSubject = useCallback(() => {
    if (subjectToDelete) deleteSubject(subjectToDelete.id)
    setSubjectToDelete(null)
  }, [deleteSubject, subjectToDelete])

  const loadDemoData = useCallback(() => {
    replaceStudyData(createDemoData(language))
    setDemoConfirmationOpen(false)
  }, [language, replaceStudyData])

  const requestLoadDemo = useCallback(() => {
    const hasExistingData = subjects.length > 0
      || blocks.length > 0
      || logs.length > 0
      || Object.keys(settings).length > 0
    if (hasExistingData) setDemoConfirmationOpen(true)
    else loadDemoData()
  }, [blocks.length, loadDemoData, logs.length, settings, subjects.length])

  if (auth.loading) return <AuthLoadingScreen language={language} />
  if (!auth.user || (auth.passwordRecovery && location.pathname === '/login')) {
    const publicLayoutProps = {
      language,
      onLanguageToggle: toggleLanguage,
      theme,
      onThemeToggle: handleThemeToggle,
      headerLabels,
      footerLabels,
    }

    return (
      <Routes>
        <Route
          path="/"
          element={(
            <PublicSiteLayout {...publicLayoutProps} landing>
              <LandingPage language={language} />
            </PublicSiteLayout>
          )}
        />
        <Route
          path="/about"
          element={(
            <PublicSiteLayout {...publicLayoutProps}>
              <main className="page-content">
                <AboutPage language={language} />
              </main>
            </PublicSiteLayout>
          )}
        />
        <Route path="/login" element={<AuthScreen language={language} auth={auth} />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    )
  }
  if (location.pathname === '/login' && !auth.passwordRecovery) return <Navigate to="/dashboard" replace />
  if (loadStatus === 'error') {
    return (
      <StateLoadErrorScreen
        language={language}
        error={loadError}
        onRetry={retryLoad}
        onSignOut={signOut}
      />
    )
  }
  if (ownerId !== auth.user.id || loadStatus === 'loading' || onboardingCompleted === null) return <AuthLoadingScreen language={language} />
  if (!onboardingCompleted && location.pathname !== '/onboarding') return <Navigate to="/onboarding" replace />
  if (onboardingCompleted && location.pathname === '/onboarding') return <Navigate to="/dashboard" replace />
  if (loadStatus === 'migration') {
    return (
      <ImportLegacyDataScreen
        language={language}
        onImport={() => completeMigration(true)}
        onStartFresh={() => completeMigration(false)}
      />
    )
  }

  return (
    <>
      <Layout
        language={language}
        onLanguageToggle={toggleLanguage}
        theme={theme}
        onThemeToggle={handleThemeToggle}
        headerLabels={headerLabels}
        footerLabels={footerLabels}
        chaiLabel={t('chai.break', language)}
      >
        <Routes>
          <Route
            path="/"
            element={(
              <HomePage
                language={language}
                subjects={subjects}
                logs={logs}
                blocks={blocks}
                timer={timer}
                prefs={prefs}
                setPrefs={setPrefs}
                onLoadDemo={requestLoadDemo}
                onAddSubject={openAddSubject}
                onEditSubject={openEditSubject}
                onDeleteSubject={setSubjectToDelete}
              />
            )}
          />
          <Route
            path="/dashboard"
            element={(
              <HomePage
                language={language}
                subjects={subjects}
                logs={logs}
                blocks={blocks}
                timer={timer}
                prefs={prefs}
                setPrefs={setPrefs}
                onLoadDemo={requestLoadDemo}
                onAddSubject={openAddSubject}
                onEditSubject={openEditSubject}
                onDeleteSubject={setSubjectToDelete}
              />
            )}
          />
          <Route path="/plan" element={<PlanPage language={language} />} />
          <Route path="/campus" element={<Navigate to="/profile#campus-settings" replace />} />
          <Route path="/campus/classes/:classId" element={<ClassroomPage language={language} />} />
          <Route path="/campus/review" element={<CampusReviewPage language={language} />} />
          <Route path="/profile" element={<ProfilePage language={language} syncStatus={syncStatus} onRetrySync={retrySync} onSignOut={signOut} />} />
          <Route path="/admin/users" element={<AdminUsersPage language={language} />} />
          <Route path="/onboarding" element={<OnboardingPage language={language} onComplete={() => setOnboardingCompleted(true)} />} />
          <Route
            path="/calendar"
            element={(
              <CalendarPage
                language={language}
                subjects={subjects}
                onAddSubject={openAddSubject}
                onEditSubject={openEditSubject}
                onDeleteSubject={setSubjectToDelete}
              />
            )}
          />
          <Route path="/timer" element={<TimerPage language={language} />} />
          <Route path="/report" element={<ReportPage language={language} />} />
          <Route path="/about" element={<AboutPage language={language} />} />
          <Route path="*" element={<NotFoundPage language={language} />} />
        </Routes>
      </Layout>
      <SubjectFormDialog
        open={subjectDialogOpen}
        subject={editingSubject}
        context={subjectDialogContext}
        defaultDate={subjectDialogDate}
        language={language}
        onSave={saveSubject}
        onClose={closeSubjectDialog}
      />
      <ConfirmDialog
        open={demoConfirmationOpen}
        title={t('demo.confirmTitle', language)}
        message={t('demo.confirmMessage', language)}
        confirmLabel={t('demo.confirmAction', language)}
        cancelLabel={t('dialog.cancel', language)}
        onConfirm={loadDemoData}
        onCancel={() => setDemoConfirmationOpen(false)}
      />
      <ConfirmDialog
        open={Boolean(subjectToDelete)}
        title={t('subject.deleteTitle', language)}
        message={t('subject.deleteWarning', language)}
        confirmLabel={t('subject.deleteAction', language)}
        cancelLabel={t('dialog.cancel', language)}
        onConfirm={confirmDeleteSubject}
        onCancel={() => setSubjectToDelete(null)}
      />
    </>
  )
}

export default App
