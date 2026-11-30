import { useEffect, useState } from 'react'
import { AnimatePresence, m as motion, useReducedMotion } from 'framer-motion'
import { ArrowCircleLeft, ArrowCircleRight, Lock, Star } from '@doodle-icons/react'
import { Link, useNavigate } from 'react-router-dom'
import { t } from '../i18n'
import { Button } from '../components/Button'
import './auth.css'

const modes = ['login', 'signup', 'magic']
const RESEND_COOLDOWN_SECONDS = 60

function isExistingAccountError(error, result) {
  const message = typeof error?.message === 'string' ? error.message.toLowerCase() : ''
  return /already registered|already exists|user exists|email already/.test(message)
    || (!error && result?.data?.user?.identities?.length === 0)
}

export function AuthScreen({ language, auth }) {
  const [mode, setMode] = useState('login')
  const [flow, setFlow] = useState(() => (auth.passwordRecovery ? 'reset' : 'auth'))
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordResetReady, setPasswordResetReady] = useState(() => Boolean(auth.passwordRecovery))
  const [existingAccount, setExistingAccount] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [pendingVerification, setPendingVerification] = useState(null)
  const [verificationCode, setVerificationCode] = useState('')
  const [resending, setResending] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)
  const navigate = useNavigate()
  const reduceMotion = useReducedMotion()

  useEffect(() => {
    if (!pendingVerification || resendCooldown <= 0) return undefined
    const timer = window.setTimeout(() => {
      setResendCooldown((seconds) => Math.max(0, seconds - 1))
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [pendingVerification, resendCooldown])

  const selectMode = (nextMode) => {
    setMode(nextMode)
    setFlow('auth')
    setPassword('')
    setConfirmPassword('')
    setPasswordResetReady(false)
    setExistingAccount(false)
    setShowPassword(false)
    setPendingVerification(null)
    setVerificationCode('')
    setResendCooldown(0)
    setErrorMessage('')
    setSuccessMessage('')
  }

  const beginVerification = (type) => {
    setPendingVerification(type)
    setVerificationCode('')
    setResendCooldown(RESEND_COOLDOWN_SECONDS)
    setErrorMessage('')
    const messageKey = type === 'signup'
      ? 'auth.signupCodeSent'
      : type === 'recovery'
        ? 'auth.recoveryCodeSent'
        : 'auth.emailCodeSent'
    setSuccessMessage(t(messageKey, language).replace('{email}', email.trim()))
  }

  const verifyCode = async (event) => {
    event.preventDefault()
    setErrorMessage('')
    setSuccessMessage('')
    setSubmitting(true)

    try {
      if (pendingVerification === 'recovery') {
        const { error } = await auth.verifyPasswordRecoveryCode(email.trim(), verificationCode)
        if (error) {
          setErrorMessage(error.message)
        } else {
          setPendingVerification(null)
          setPasswordResetReady(true)
          setSuccessMessage(t('auth.recoveryVerified', language))
        }
      } else {
        const { error } = await auth.verifyEmailCode(email.trim(), verificationCode, pendingVerification)
        if (error) setErrorMessage(error.message)
        else if (pendingVerification === 'signup') navigate('/onboarding', { replace: true })
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : t('auth.requestFailed', language))
    } finally {
      setSubmitting(false)
    }
  }

  const resendCode = async () => {
    if (!pendingVerification || resendCooldown > 0 || resending) return
    setResending(true)
    setErrorMessage('')
    setSuccessMessage('')

    try {
      const result = pendingVerification === 'signup'
        ? await auth.resendSignupCode(email.trim())
        : pendingVerification === 'recovery'
          ? await auth.sendPasswordRecoveryCode(email.trim())
          : await auth.sendEmailCode(email.trim())
      if (result.error) {
        setErrorMessage(result.error.message)
      } else {
        setResendCooldown(RESEND_COOLDOWN_SECONDS)
        setSuccessMessage(t('auth.codeResent', language).replace('{email}', email.trim()))
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : t('auth.requestFailed', language))
    } finally {
      setResending(false)
    }
  }

  const changeVerificationEmail = () => {
    if (pendingVerification === 'recovery') {
      setPendingVerification(null)
      setVerificationCode('')
      setEmail('')
      setResendCooldown(0)
      setErrorMessage('')
      setSuccessMessage('')
      return
    }
    selectMode(pendingVerification === 'signup' ? 'signup' : 'magic')
    setEmail('')
  }

  const startPasswordReset = () => {
    setFlow('reset')
    setMode('login')
    setPendingVerification(null)
    setPasswordResetReady(false)
    setPassword('')
    setConfirmPassword('')
    setErrorMessage('')
    setSuccessMessage('')
  }

  const requestPasswordReset = async (event) => {
    event.preventDefault()
    setErrorMessage('')
    setSuccessMessage('')
    setSubmitting(true)
    try {
      const { error } = await auth.sendPasswordRecoveryCode(email.trim())
      if (error) setErrorMessage(error.message)
      else beginVerification('recovery')
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : t('auth.requestFailed', language))
    } finally {
      setSubmitting(false)
    }
  }

  const saveNewPassword = async (event) => {
    event.preventDefault()
    setErrorMessage('')
    setSuccessMessage('')
    if (password !== confirmPassword) {
      setErrorMessage(t('auth.passwordMismatch', language))
      return
    }
    setSubmitting(true)
    try {
      const { error } = await auth.updatePassword(password)
      if (error) setErrorMessage(error.message)
      else setSuccessMessage(t('auth.passwordUpdated', language))
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : t('auth.requestFailed', language))
    } finally {
      setSubmitting(false)
    }
  }

  const submit = async (event) => {
    event.preventDefault()
    setErrorMessage('')
    setSuccessMessage('')
    setSubmitting(true)

    try {
      const result = mode === 'signup'
        ? await auth.signUp(email.trim(), password)
        : mode === 'magic'
          ? await auth.sendEmailCode(email.trim())
          : await auth.signIn(email.trim(), password)

      if (mode === 'signup' && isExistingAccountError(result.error, result)) {
        setExistingAccount(true)
        setErrorMessage(t('auth.accountExists', language))
      } else if (result.error) {
        setErrorMessage(result.error.message)
      } else if (mode === 'signup' && !result.data.session) {
        beginVerification('signup')
      } else if (mode === 'signup') {
        navigate('/onboarding', { replace: true })
      } else if (mode === 'magic') {
        beginVerification('email')
      }
    } catch (error) {
      if (mode === 'signup' && isExistingAccountError(error)) {
        setExistingAccount(true)
        setErrorMessage(t('auth.accountExists', language))
      } else {
        setErrorMessage(error instanceof Error ? error.message : t('auth.requestFailed', language))
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (!auth.configured) {
    return (
      <main className="auth-screen">
        <section className="card auth-card" aria-labelledby="auth-title">
          <p className="eyebrow">{t('brand', language)}</p>
          <h1 id="auth-title">{t('auth.configurationTitle', language)}</h1>
          <p>{t('auth.configurationHelp', language)}</p>
          <pre className="auth-env-example">VITE_SUPABASE_URL=...<br />VITE_SUPABASE_PUBLISHABLE_KEY=...</pre>
        </section>
      </main>
    )
  }

  return (
    <main className="auth-screen auth-screen--login">
      <motion.div
        className="auth-layout"
        initial={reduceMotion ? false : { opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.42, ease: 'easeOut' }}
      >
        <aside className="auth-showcase" aria-label={t('brand', language)}>
          <div className="auth-brand">
            <img alt="" src="/assets/icon.svg" />
            <span>{t('brand', language)}</span>
          </div>
          <div className="auth-showcase__copy">
            <p className="auth-showcase__tagline">{t('tagline', language)}</p>
            <h2>{t('auth.title', language)}</h2>
            <p>{t('auth.description', language)}</p>
          </div>
          <div className="auth-illustration" aria-hidden="true">
            <div className="auth-illustration__sun" />
            <div className="auth-illustration__paper">
              <div className="auth-illustration__paper-top">
                <span />
                <span />
                <span />
              </div>
              <div className="auth-illustration__title-lines">
                <span />
                <span />
              </div>
              <div className="auth-illustration__week">
                <span><i /><b /></span>
                <span><i /><b /></span>
                <span><i /><b /></span>
                <span><i /><b /></span>
                <span><i /><b /></span>
              </div>
              <div className="auth-illustration__task">
                <i />
                <span><b /><b /></span>
                <em />
              </div>
              <div className="auth-illustration__task auth-illustration__task--second">
                <i />
                <span><b /><b /></span>
                <em />
              </div>
            </div>
            <span className="auth-illustration__spark auth-illustration__spark--one"><Star aria-hidden="true" /></span>
            <span className="auth-illustration__spark auth-illustration__spark--two"><Star aria-hidden="true" /></span>
          </div>
          <p className="auth-showcase__footer">{t('footer.note', language)}</p>
        </aside>

        <section className="auth-form-panel" aria-labelledby="auth-title">
          <div className="auth-form-panel__top">
            <div className="auth-mobile-brand">
              <img alt="" src="/assets/icon.svg" />
              <span>{t('brand', language)}</span>
            </div>
            <Link className="auth-back-link" to="/">
              <ArrowCircleLeft aria-hidden="true" />
              <span>{t('landing.backHome', language)}</span>
            </Link>
          </div>
          <div className="auth-card auth-card--form">
            <p className="auth-form__eyebrow">{t('brand', language)}</p>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                className="auth-flow-step"
                key={`${flow}-${pendingVerification ?? mode}-${passwordResetReady ? 'new-password' : ''}`}
                initial={reduceMotion ? false : { opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, x: -10 }}
                transition={{ duration: reduceMotion ? 0 : 0.22, ease: 'easeOut' }}
              >
                <h1 id="auth-title">
                  {t(
                    passwordResetReady
                      ? 'auth.newPasswordTitle'
                      : pendingVerification
                        ? 'auth.verifyCodeTitle'
                        : `auth.formTitle.${flow === 'reset' ? 'recovery' : mode}`,
                    language,
                  )}
                </h1>
                <p className="auth-form__description">
                  {t(
                    passwordResetReady
                      ? 'auth.newPasswordDescription'
                      : pendingVerification
                        ? `auth.verifyCodeDescription.${pendingVerification}`
                        : `auth.formDescription.${flow === 'reset' ? 'recovery' : mode}`,
                    language,
                  ).replace('{email}', email.trim())}
                </p>

                {passwordResetReady ? (
                  <form className="auth-form" onSubmit={saveNewPassword}>
                    <div className="auth-field">
                      <label className="auth-field__label" htmlFor="auth-new-password">{t('auth.newPassword', language)}</label>
                      <input
                        autoComplete="new-password"
                        autoFocus
                        disabled={submitting}
                        id="auth-new-password"
                        minLength={6}
                        onChange={(event) => setPassword(event.target.value)}
                        required
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                      />
                    </div>
                    <div className="auth-field">
                      <label className="auth-field__label" htmlFor="auth-confirm-password">{t('auth.confirmPassword', language)}</label>
                      <input
                        autoComplete="new-password"
                        disabled={submitting}
                        id="auth-confirm-password"
                        minLength={6}
                        onChange={(event) => setConfirmPassword(event.target.value)}
                        required
                        type={showPassword ? 'text' : 'password'}
                        value={confirmPassword}
                      />
                    </div>
                    <label className="auth-show-password">
                      <input
                        checked={showPassword}
                        disabled={submitting}
                        onChange={(event) => setShowPassword(event.target.checked)}
                        type="checkbox"
                      />
                      {t(showPassword ? 'auth.hidePassword' : 'auth.showPassword', language)}
                    </label>
                    {successMessage ? <p className="auth-message auth-message--success" role="status">{successMessage}</p> : null}
                    {errorMessage ? <p className="auth-message auth-message--error" role="alert">{errorMessage}</p> : null}
                    <Button className="auth-submit" disabled={submitting} type="submit">
                      {submitting ? t('auth.pleaseWait', language) : t('auth.updatePassword', language)}
                      {!submitting ? <span aria-hidden="true" className="auth-submit__arrow"><ArrowCircleRight /></span> : null}
                    </Button>
                  </form>
                ) : pendingVerification ? (
                  <form className="auth-form auth-code-form" onSubmit={verifyCode}>
                    <div className="auth-field">
                      <label className="auth-field__label" htmlFor="auth-verification-code">
                        {t('auth.verificationCode', language)}
                      </label>
                      <input
                        autoComplete="one-time-code"
                        autoFocus
                        disabled={submitting}
                        id="auth-verification-code"
                        inputMode="numeric"
                        maxLength={6}
                        onChange={(event) => setVerificationCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                        pattern="[0-9]{6}"
                        required
                        type="text"
                        value={verificationCode}
                      />
                    </div>
                    {successMessage ? <p className="auth-message auth-message--success" role="status">{successMessage}</p> : null}
                    {errorMessage ? <p className="auth-message auth-message--error" role="alert">{errorMessage}</p> : null}
                    <Button className="auth-submit" disabled={submitting || verificationCode.length !== 6} type="submit">
                      {submitting ? t('auth.pleaseWait', language) : t('auth.verifyCodeAction', language)}
                      {!submitting ? (
                        <span aria-hidden="true" className="auth-submit__arrow"><ArrowCircleRight /></span>
                      ) : null}
                    </Button>
                    <div className="auth-code-actions">
                      <motion.button
                        className="auth-code-actions__resend"
                        disabled={resending || resendCooldown > 0}
                        onClick={resendCode}
                        type="button"
                        whileHover={reduceMotion || resending || resendCooldown > 0 ? undefined : { y: -1 }}
                        whileTap={reduceMotion || resending || resendCooldown > 0 ? undefined : { scale: 0.98 }}
                      >
                        {resending
                          ? t('auth.pleaseWait', language)
                          : resendCooldown > 0
                            ? t('auth.resendCodeCountdown', language).replace('{seconds}', String(resendCooldown))
                            : t('auth.resendCode', language)}
                      </motion.button>
                      <button
                        className="auth-code-actions__change"
                        disabled={submitting || resending}
                        onClick={changeVerificationEmail}
                        type="button"
                      >
                        {t('auth.changeEmail', language)}
                      </button>
                    </div>
                  </form>
                ) : flow === 'reset' ? (
                  <form className="auth-form" onSubmit={requestPasswordReset}>
                    <div className="auth-field">
                      <label className="auth-field__label" htmlFor="auth-email">{t('auth.email', language)}</label>
                      <input
                        autoComplete="email"
                        autoFocus
                        disabled={submitting}
                        id="auth-email"
                        onChange={(event) => setEmail(event.target.value)}
                        required
                        type="email"
                        value={email}
                      />
                    </div>
                    {errorMessage ? <p className="auth-message auth-message--error" role="alert">{errorMessage}</p> : null}
                    <Button className="auth-submit" disabled={submitting} type="submit">
                      {submitting ? t('auth.pleaseWait', language) : t('auth.sendRecoveryCode', language)}
                      {!submitting ? <span aria-hidden="true" className="auth-submit__arrow"><ArrowCircleRight /></span> : null}
                    </Button>
                    <button className="auth-inline-link" onClick={() => selectMode('login')} type="button">
                      {t('auth.backToLogin', language)}
                    </button>
                  </form>
                ) : (
                  <>
                    <div className="auth-tabs" role="group" aria-label={t('auth.methods', language)}>
                      {modes.map((item) => (
                        <motion.button
                          aria-pressed={mode === item}
                          className={`auth-tabs__button${mode === item ? ' is-active' : ''}`}
                          disabled={submitting}
                          key={item}
                          onClick={() => selectMode(item)}
                          type="button"
                          whileHover={reduceMotion || submitting ? undefined : { y: -1 }}
                          whileTap={reduceMotion || submitting ? undefined : { scale: 0.97 }}
                          transition={{ type: 'spring', stiffness: 440, damping: 30 }}
                        >
                          {mode === item ? (
                            <motion.span
                              className="auth-tabs__indicator"
                              layoutId="auth-method-indicator"
                              transition={reduceMotion
                                ? { duration: 0 }
                                : { type: 'spring', stiffness: 440, damping: 34 }}
                            />
                          ) : null}
                          <span className="auth-tabs__label">{t(`auth.${item}`, language)}</span>
                        </motion.button>
                      ))}
                    </div>

                    <form className="auth-form" onSubmit={submit}>
                      <div className="auth-field">
                        <label className="auth-field__label" htmlFor="auth-email">{t('auth.email', language)}</label>
                        <input
                          autoComplete="email"
                          disabled={submitting}
                          id="auth-email"
                          onChange={(event) => setEmail(event.target.value)}
                          required
                          type="email"
                          value={email}
                        />
                      </div>
                      {mode !== 'magic' ? (
                        <div className="auth-field">
                          <label className="auth-field__label" htmlFor="auth-password">{t('auth.password', language)}</label>
                          <span className="auth-password-wrap">
                            <input
                              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                              disabled={submitting}
                              id="auth-password"
                              minLength={mode === 'signup' ? 6 : undefined}
                              onChange={(event) => setPassword(event.target.value)}
                              required
                              type={showPassword ? 'text' : 'password'}
                              value={password}
                            />
                            <button
                              aria-label={t(showPassword ? 'auth.hidePassword' : 'auth.showPassword', language)}
                              aria-controls="auth-password"
                              className="auth-password-toggle"
                              disabled={submitting}
                              onClick={() => setShowPassword((visible) => !visible)}
                              type="button"
                            >
                              {showPassword ? (
                                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
                                  <path d="M3 3l18 18M10.6 10.7a2 2 0 002.7 2.7" />
                                  <path d="M9.9 5.2A10.8 10.8 0 0112 5c5.4 0 9 5 9 7s-1.4 3.1-3.4 4.8M6.2 6.2C3.5 7.8 2 10.5 2 12c0 2 3.6 7 10 7 1.2 0 2.3-.2 3.3-.6" />
                                </svg>
                              ) : (
                                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
                                  <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
                                  <circle cx="12" cy="12" r="2.5" />
                                </svg>
                              )}
                            </button>
                          </span>
                        </div>
                      ) : null}
                      {errorMessage ? <p className="auth-message auth-message--error" role="alert">{errorMessage}</p> : null}
                      {existingAccount ? (
                        <button className="auth-inline-link" onClick={() => selectMode('login')} type="button">
                          {t('auth.goToLogin', language)}
                        </button>
                      ) : null}
                      {!existingAccount ? (
                        <Button className="auth-submit" disabled={submitting} type="submit">
                          {submitting ? t('auth.pleaseWait', language) : t(`auth.submit.${mode}`, language)}
                          {!submitting ? (
                            <span aria-hidden="true" className="auth-submit__arrow"><ArrowCircleRight /></span>
                          ) : null}
                        </Button>
                      ) : null}
                      {mode === 'login' ? (
                        <button className="auth-inline-link" onClick={startPasswordReset} type="button">
                          {t('auth.forgotPassword', language)}
                        </button>
                      ) : null}
                    </form>
                  </>
                )}
              </motion.div>
            </AnimatePresence>
            <p className="auth-private-note">
              <Lock aria-hidden="true" />
              <span>{t('auth.privacyNote', language)}</span>
            </p>
          </div>
        </section>
      </motion.div>
    </main>
  )
}

export function AuthLoadingScreen({ language, message }) {
  return (
    <main className="auth-screen" aria-live="polite">
      <section className="card auth-card">
        <p className="eyebrow">{t('brand', language)}</p>
        <h1>{message ?? t('auth.loading', language)}</h1>
      </section>
    </main>
  )
}

export function ImportLegacyDataScreen({ language, onImport, onStartFresh, busy = false }) {
  return (
    <main className="auth-screen">
      <section className="card auth-card" aria-labelledby="import-title">
        <p className="eyebrow">{t('brand', language)}</p>
        <h1 id="import-title">{t('auth.importTitle', language)}</h1>
        <p>{t('auth.importDescription', language)}</p>
        <div className="auth-actions">
          <Button disabled={busy} onClick={onImport} type="button">
            {t('auth.importAction', language)}
          </Button>
          <Button disabled={busy} onClick={onStartFresh} type="button" variant="outline">
            {t('auth.startFresh', language)}
          </Button>
        </div>
      </section>
    </main>
  )
}

export function AccountBar({ email, language, syncStatus, onSignOut, onRetrySync }) {
  const [signingOut, setSigningOut] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const statusKey = syncStatus === 'saving'
    ? 'auth.syncSaving'
    : syncStatus === 'error'
      ? 'auth.syncError'
      : 'auth.syncSaved'

  const handleSignOut = async () => {
    setSigningOut(true)
    setErrorMessage('')
    try {
      const { error } = await onSignOut()
      if (error) setErrorMessage(error.message)
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : String(error))
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <div className="account-bar">
      <div className="account-bar__identity">
        <span className="account-bar__email">{email}</span>
        <span className={`account-bar__status${syncStatus === 'error' ? ' is-error' : ''}`} role="status">
          {t(statusKey, language)}
          {syncStatus === 'error' ? (
            <button className="account-bar__retry" onClick={onRetrySync} type="button">
              {t('auth.retry', language)}
            </button>
          ) : null}
        </span>
        {errorMessage ? <span className="account-bar__error" role="alert">{errorMessage}</span> : null}
      </div>
      <div className="account-bar__actions">
        <button
          className="account-bar__signout"
          disabled={signingOut || syncStatus === 'saving'}
        onClick={handleSignOut}
        type="button"
      >
          {signingOut || syncStatus === 'saving'
            ? t('auth.pleaseWait', language)
            : t('auth.signOut', language)}
        </button>
      </div>
    </div>
  )
}

export function StateLoadErrorScreen({ language, error, onRetry, onSignOut }) {
  return (
    <main className="auth-screen">
      <section className="card auth-card" aria-labelledby="sync-error-title">
        <p className="eyebrow">{t('brand', language)}</p>
        <h1 id="sync-error-title">{t('auth.loadErrorTitle', language)}</h1>
        <p>{t('auth.loadErrorDescription', language)}</p>
        {error ? <p className="auth-message auth-message--error" role="alert">{error}</p> : null}
        <div className="auth-actions">
          <Button onClick={onRetry} type="button">{t('auth.retry', language)}</Button>
          <Button onClick={onSignOut} type="button" variant="outline">{t('auth.signOut', language)}</Button>
        </div>
      </section>
    </main>
  )
}
