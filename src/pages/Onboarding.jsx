import { useCallback, useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { Button } from '../components/Button'
import { t } from '../i18n'
import { supabase } from '../lib/supabase'
import './account.css'

export function OnboardingPage({ language, onComplete }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [displayName, setDisplayName] = useState('')
  const [personalEmail, setPersonalEmail] = useState(user?.email ?? '')
  const [studentEmail, setStudentEmail] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  const loadProfile = useCallback(async () => {
    if (!user || !supabase) return
    setLoading(true)
    setErrorMessage('')
    const { data, error } = await supabase.from('profiles')
      .select('display_name, personal_email, student_email, onboarding_completed_at')
      .eq('id', user.id)
      .maybeSingle()
    if (error || !data) {
      console.error('Could not load the onboarding profile:', error)
      setErrorMessage(t('profile.loadError', language))
      setLoading(false)
      return
    }
    if (data.onboarding_completed_at) {
      navigate('/dashboard', { replace: true })
      return
    }
    setDisplayName(data.display_name ?? user.user_metadata?.display_name ?? '')
    setPersonalEmail(data.personal_email ?? user.email ?? '')
    setStudentEmail(data.student_email ?? '')
    setLoading(false)
  }, [language, navigate, user])

  useEffect(() => { loadProfile() }, [loadProfile])

  if (!user) return <Navigate to="/login" replace />

  const submit = async (event) => {
    event.preventDefault()
    setSaving(true)
    setErrorMessage('')
    try {
      const { error } = await supabase.rpc('complete_profile_onboarding', {
        p_display_name: displayName.trim(),
        p_personal_email: personalEmail.trim(),
        p_student_email: studentEmail.trim() || null,
      })
      if (error) throw error
      onComplete?.()
      navigate('/dashboard', { replace: true })
    } catch (error) {
      console.error('Could not complete profile onboarding:', error)
      setErrorMessage(error instanceof Error ? error.message : t('profile.saveError', language))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <section className="account-page" aria-live="polite"><p role="status">{t('profile.loading', language)}</p></section>

  return (
    <section className="account-page account-page--onboarding" aria-labelledby="onboarding-title">
      <div className="account-page__intro">
        <p className="eyebrow">{t('profile.onboardingEyebrow', language)}</p>
        <h1 id="onboarding-title">{t('profile.onboardingTitle', language)}</h1>
        <p>{t('profile.onboardingDescription', language)}</p>
      </div>
      {errorMessage ? <p className="campus-message campus-message--error" role="alert">{errorMessage}</p> : null}
      <form className="account-card account-form" onSubmit={submit}>
        <label className="campus-field">
          <span>{t('profile.nameLabel', language)}</span>
          <input autoComplete="name" maxLength={100} minLength={2} onChange={(event) => setDisplayName(event.target.value)} required value={displayName} />
        </label>
        <label className="campus-field">
          <span>{t('profile.personalEmailLabel', language)}</span>
          <input autoComplete="email" maxLength={254} onChange={(event) => setPersonalEmail(event.target.value)} required type="email" value={personalEmail} />
        </label>
        <label className="campus-field">
          <span>{t('profile.studentEmailLabel', language)}</span>
          <input autoComplete="off" maxLength={254} onChange={(event) => setStudentEmail(event.target.value)} placeholder={t('profile.studentEmailPlaceholder', language)} type="email" value={studentEmail} />
        </label>
        <p className="account-form__note">{t('profile.studentEmailHelp', language)}</p>
        <Button disabled={saving} type="submit">{saving ? t('profile.saving', language) : t('profile.finishOnboarding', language)}</Button>
      </form>
    </section>
  )
}
