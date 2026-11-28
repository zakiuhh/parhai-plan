import { useCallback, useEffect, useState } from 'react'
import { Route, Routes } from 'react-router-dom'
import { useAppState } from './AppStateContext'
import { ConfirmDialog } from './components/ConfirmDialog'
import { Layout } from './components/Layout'
import { SubjectFormDialog } from './components/SubjectFormDialog'
import { useTheme } from './hooks/useTheme'
import { t } from './i18n'
import { createId } from './utils/ids'
import { createDemoData } from './data/demo'
import { AboutPage } from './pages/About'
import { HomePage } from './pages/Home'
import { NotFoundPage } from './pages/NotFound'
import { PlanPage } from './pages/Plan'
import { ReportPage } from './pages/Report'
import { TimerPage } from './pages/Timer'

const supportedLanguages = new Set(['en', 'roman-urdu'])

function App() {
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
    replaceStudyData,
  } = useAppState()
  const [subjectDialogOpen, setSubjectDialogOpen] = useState(false)
  const [editingSubject, setEditingSubject] = useState(null)
  const [subjectToDelete, setSubjectToDelete] = useState(null)
  const [demoConfirmationOpen, setDemoConfirmationOpen] = useState(false)
  const language = supportedLanguages.has(prefs.language) ? prefs.language : 'en'
  const updateTheme = useCallback((theme) => setPrefs({ theme }), [setPrefs])
  const { theme, toggleTheme } = useTheme({ theme: prefs.theme, onThemeChange: updateTheme })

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
    nav: {
      home: t('nav.home', language),
      plan: t('nav.plan', language),
      timer: t('nav.timer', language),
      report: t('nav.report', language),
      about: t('nav.about', language),
    },
    switchLanguage: t('header.switchLanguage', language),
    languageTarget: t(language === 'en' ? 'language.romanUrdu' : 'language.english', language),
    themeMode: t('header.themeMode', language),
  }
  const footerLabels = {
    brand: t('brand', language),
    tagline: t('tagline', language),
    footerNote: t('footer.note', language),
  }

  const toggleLanguage = useCallback(() => {
    setPrefs({ language: language === 'en' ? 'roman-urdu' : 'en' })
  }, [language, setPrefs])

  const openAddSubject = useCallback(() => {
    setEditingSubject(null)
    setSubjectDialogOpen(true)
  }, [])

  const openEditSubject = useCallback((subject) => {
    setEditingSubject(subject)
    setSubjectDialogOpen(true)
  }, [])

  const closeSubjectDialog = useCallback(() => {
    setSubjectDialogOpen(false)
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

  return (
    <>
      <Layout
        language={language}
        onLanguageToggle={toggleLanguage}
        theme={theme}
        onThemeToggle={toggleTheme}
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
                onLoadDemo={requestLoadDemo}
                onAddSubject={openAddSubject}
                onEditSubject={openEditSubject}
                onDeleteSubject={setSubjectToDelete}
              />
            )}
          />
          <Route path="/plan" element={<PlanPage language={language} />} />
          <Route path="/timer" element={<TimerPage language={language} />} />
          <Route path="/report" element={<ReportPage language={language} />} />
          <Route path="/about" element={<AboutPage language={language} />} />
          <Route path="*" element={<NotFoundPage language={language} />} />
        </Routes>
      </Layout>
      <SubjectFormDialog
        open={subjectDialogOpen}
        subject={editingSubject}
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
