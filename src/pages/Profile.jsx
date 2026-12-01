import { useCallback, useEffect, useState } from 'react'
import { m as motion, useReducedMotion } from 'framer-motion'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { AccountBar } from '../auth/AuthScreen'
import { Button } from '../components/Button'
import { CampusPage } from './Campus'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { t } from '../i18n'
import { supabase } from '../lib/supabase'
import './account.css'

const profileTabs = ['details', 'campus', 'account']

function profileTabFromHash(hash) {
  if (hash === '#profile-campus' || hash === '#campus-settings') return 'campus'
  if (hash === '#profile-account') return 'account'
  return 'details'
}

export function ProfilePage({ language, syncStatus, onRetrySync, onSignOut }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const reduceMotion = useReducedMotion()
  const [activeTab, setActiveTab] = useState(() => profileTabFromHash(location.hash))
  const [displayName, setDisplayName] = useState('')
  const [personalEmail, setPersonalEmail] = useState('')
  const [studentEmail, setStudentEmail] = useState('')
  const [isWebsiteAdmin, setIsWebsiteAdmin] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [deletePhrase, setDeletePhrase] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [notice, setNotice] = useState('')

  const loadProfile = useCallback(async () => {
    if (!user || !supabase) return
    setLoading(true)
    setErrorMessage('')
    const [profileResult, adminResult] = await Promise.all([
      supabase.from('profiles')
        .select('display_name, personal_email, student_email')
        .eq('id', user.id)
        .maybeSingle(),
      supabase.rpc('is_website_admin'),
    ])
    if (profileResult.error || !profileResult.data) {
      console.error('Could not load the profile settings:', profileResult.error)
      setErrorMessage(t('profile.loadError', language))
    } else {
      setDisplayName(profileResult.data.display_name ?? '')
      setPersonalEmail(profileResult.data.personal_email ?? user.email ?? '')
      setStudentEmail(profileResult.data.student_email ?? '')
    }
    setIsWebsiteAdmin(adminResult.data === true)
    setLoading(false)
  }, [language, user])

  useEffect(() => { loadProfile() }, [loadProfile])

  useEffect(() => {
    if (location.hash && ['#profile-details', '#profile-campus', '#profile-account', '#campus-settings'].includes(location.hash)) {
      setActiveTab(profileTabFromHash(location.hash))
    }
    if (loading || location.hash !== '#campus-settings') return undefined
    const frame = window.requestAnimationFrame(() => {
      document.getElementById('campus-settings')?.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        block: 'start',
      })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [loading, location.hash])

  if (!user) return <Navigate to="/login" replace />

  const saveProfile = async (event) => {
    event.preventDefault()
    setSaving(true)
    setErrorMessage('')
    setNotice('')
    const { error } = await supabase.from('profiles').update({
      display_name: displayName.trim(),
      personal_email: personalEmail.trim().toLowerCase(),
      student_email: studentEmail.trim().toLowerCase() || null,
    }).eq('id', user.id)
    if (error) {
      console.error('Could not save profile settings:', error)
      setErrorMessage(t('profile.saveError', language))
    } else {
      setNotice(t('profile.saved', language))
    }
    setSaving(false)
  }

  const selectTab = (tab) => {
    setActiveTab(tab)
    navigate(`${location.pathname}${location.search}#profile-${tab}`, { replace: true })
  }

  const handleTabKeyDown = (event) => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const currentIndex = profileTabs.indexOf(event.currentTarget.dataset.profileTab)
    const nextIndex = event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? profileTabs.length - 1
        : (currentIndex + (event.key === 'ArrowRight' ? 1 : profileTabs.length - 1)) % profileTabs.length
    const nextTab = profileTabs[nextIndex]
    event.currentTarget.parentElement.querySelector(`[data-profile-tab="${nextTab}"]`)?.focus()
    selectTab(nextTab)
  }

  const deleteAccount = async () => {
    setDeleting(true)
    setErrorMessage('')
    try {
      const { data, error } = await supabase.functions.invoke('manage-users', {
        body: { action: 'delete-own-account', confirmation: 'DELETE' },
      })
      if (error) throw error
      if (data?.error) throw new Error(data.error)
      setDeleteDialogOpen(false)
      await onSignOut()
      navigate('/', { replace: true })
    } catch (error) {
      console.error('Could not delete the account:', error)
      setErrorMessage(error instanceof Error ? error.message : t('profile.deleteError', language))
      setDeleteDialogOpen(false)
    } finally {
      setDeleting(false)
      setDeletePhrase('')
    }
  }

  if (loading) {
    return (
      <section className="account-page profile-page profile-page--loading" aria-live="polite">
        <span className="profile-avatar" aria-hidden="true">{(displayName || user.email || '?').trim().charAt(0).toUpperCase()}</span>
        <p role="status">{t('profile.loading', language)}</p>
      </section>
    )
  }

  const profileInitial = (displayName || user.email || '?').trim().charAt(0).toUpperCase()

  return (
    <main className="account-page profile-page" aria-labelledby="profile-title">
      <header className="profile-heading">
        <span className="profile-avatar" aria-hidden="true">{profileInitial}</span>
        <div className="profile-heading__copy">
          <p className="eyebrow">{t('profile.eyebrow', language)}</p>
          <h1 id="profile-title">{t('profile.title', language)}</h1>
          <p>{t('profile.description', language)}</p>
        </div>
      </header>

      <div className="profile-nav" role="tablist" aria-label={t('profile.sectionNavigation', language)} aria-orientation="horizontal">
        {profileTabs.map((tab) => {
          const label = tab === 'details'
            ? t('profile.personalNavLabel', language)
            : tab === 'campus'
              ? t('profile.campusNavLabel', language)
              : t('profile.accountNavLabel', language)
          return (
            <button
              aria-controls={`profile-${tab}`}
              aria-selected={activeTab === tab}
              className="profile-nav__tab"
              data-profile-tab={tab}
              id={`profile-tab-${tab}`}
              key={tab}
              onClick={() => selectTab(tab)}
              onKeyDown={handleTabKeyDown}
              role="tab"
              tabIndex={activeTab === tab ? 0 : -1}
              type="button"
            >
              {activeTab === tab ? (
                <motion.span
                  aria-hidden="true"
                  className="profile-nav__indicator"
                  layoutId="profile-tabs-active-pill"
                  transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 460, damping: 36 }}
                />
              ) : null}
              <span className="profile-nav__tab-label">{label}</span>
            </button>
          )
        })}
      </div>

      {errorMessage ? (
        <div className="profile-feedback campus-message campus-message--error" role="alert">
          <p>{errorMessage}</p>
          {errorMessage === t('profile.loadError', language) ? (
            <Button onClick={loadProfile} type="button" variant="outline">{t('auth.retry', language)}</Button>
          ) : null}
        </div>
      ) : null}
      {notice ? <p className="campus-message campus-message--success" role="status">{notice}</p> : null}

      <section id="profile-details" className="profile-tabpanel" role="tabpanel" aria-labelledby="profile-tab-details" tabIndex={0} hidden={activeTab !== 'details'}>
        <form className="account-card account-form profile-details" onSubmit={saveProfile}>
          <div className="profile-section-heading">
            <span className="profile-section-heading__number" aria-hidden="true">01</span>
            <div>
              <p className="eyebrow">{t('profile.personalNavLabel', language)}</p>
              <h2>{t('profile.detailsTitle', language)}</h2>
              <p>{t('profile.personalSectionDescription', language)}</p>
            </div>
          </div>
          <div className="profile-fields">
            <label className="campus-field">
              <span>{t('profile.nameLabel', language)}</span>
              <input autoComplete="name" maxLength={100} minLength={2} onChange={(event) => setDisplayName(event.target.value)} required value={displayName} />
            </label>
            <label className="campus-field">
              <span>{t('profile.personalEmailLabel', language)}</span>
              <input autoComplete="email" maxLength={254} onChange={(event) => setPersonalEmail(event.target.value)} required type="email" value={personalEmail} />
            </label>
            <label className="campus-field profile-field--wide">
              <span>{t('profile.studentEmailLabel', language)}</span>
              <input autoComplete="off" maxLength={254} onChange={(event) => setStudentEmail(event.target.value)} placeholder={t('profile.studentEmailPlaceholder', language)} type="email" value={studentEmail} />
              <span className="profile-field__help">{t('profile.studentEmailHelp', language)}</span>
            </label>
          </div>
          <Button disabled={saving} type="submit">{saving ? t('profile.saving', language) : t('profile.save', language)}</Button>
        </form>
      </section>

      <section id="profile-campus" className="profile-tabpanel account-campus-section profile-campus-section" aria-labelledby="profile-tab-campus" role="tabpanel" tabIndex={0} hidden={activeTab !== 'campus'}>
        <div className="profile-section-heading">
          <span className="profile-section-heading__number" aria-hidden="true">02</span>
          <div>
            <p className="eyebrow">{t('profile.campusEyebrow', language)}</p>
            <h2 id="profile-campus-title">{t('profile.campusTitle', language)}</h2>
            <p>{t('profile.campusDescription', language)}</p>
          </div>
        </div>
        <CampusPage embedded language={language} />
      </section>

      <section id="profile-account" className="profile-tabpanel profile-account-section" aria-labelledby="profile-tab-account" role="tabpanel" tabIndex={0} hidden={activeTab !== 'account'}>
        <div className="profile-section-heading">
          <span className="profile-section-heading__number" aria-hidden="true">03</span>
          <div>
            <p className="eyebrow">{t('profile.accountNavLabel', language)}</p>
            <h2 id="profile-account-title">{t('profile.accountAccessTitle', language)}</h2>
            <p>{t('profile.accountAccessDescription', language)}</p>
          </div>
        </div>

        <AccountBar email={user.email} language={language} syncStatus={syncStatus} onSignOut={onSignOut} onRetrySync={onRetrySync} />

        {isWebsiteAdmin ? (
          <section className="account-card account-admin-link">
            <div><h2>{t('profile.adminToolsTitle', language)}</h2><p>{t('profile.adminToolsDescription', language)}</p></div>
            <Link className="button button--outline" to="/admin/users">{t('profile.manageUsers', language)}</Link>
          </section>
        ) : null}

        <details className="account-secondary-options">
          <summary>{t('profile.accountActions', language)}</summary>
          <section className="account-card account-danger-zone" aria-labelledby="delete-account-title">
            <div><p className="eyebrow">{t('profile.dangerEyebrow', language)}</p><h2 id="delete-account-title">{t('profile.deleteTitle', language)}</h2><p>{t('profile.deleteDescription', language)}</p></div>
            <Button onClick={() => setDeleteDialogOpen(true)} type="button" variant="outline">{t('profile.deleteButton', language)}</Button>
          </section>
        </details>
      </section>

      <ConfirmDialog
        cancelLabel={t('profile.cancel', language)}
        closeOnConfirm={false}
        confirmDisabled={deleting || deletePhrase !== t('profile.deletePhrase', language)}
        confirmLabel={deleting ? t('profile.deleting', language) : t('profile.confirmDelete', language)}
        message={t('profile.deleteConfirmMessage', language)}
        onCancel={() => { setDeleteDialogOpen(false); setDeletePhrase('') }}
        onConfirm={deleteAccount}
        open={deleteDialogOpen}
        title={t('profile.deleteConfirmTitle', language)}
      >
        <label className="campus-field account-delete-confirmation">
          <span>{t('profile.typeDeleteLabel', language)}</span>
          <input autoComplete="off" onChange={(event) => setDeletePhrase(event.target.value)} value={deletePhrase} />
        </label>
      </ConfirmDialog>
    </main>
  )
}
