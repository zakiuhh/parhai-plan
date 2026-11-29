import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

const AuthContext = createContext(null)
const PASSWORD_RECOVERY_SESSION_KEY = 'parhai-plan:password-recovery'

function readPasswordRecovery() {
  try {
    return window.sessionStorage.getItem(PASSWORD_RECOVERY_SESSION_KEY) === 'true'
  } catch {
    return false
  }
}

function persistPasswordRecovery(enabled) {
  try {
    if (enabled) window.sessionStorage.setItem(PASSWORD_RECOVERY_SESSION_KEY, 'true')
    else window.sessionStorage.removeItem(PASSWORD_RECOVERY_SESSION_KEY)
  } catch {
    // Recovery can still proceed in memory when session storage is unavailable.
  }
  return enabled
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [passwordRecovery, setPasswordRecovery] = useState(readPasswordRecovery)
  const [loading, setLoading] = useState(isSupabaseConfigured)

  useEffect(() => {
    if (!supabase) return undefined

    let active = true
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return
      if (event === 'PASSWORD_RECOVERY') setPasswordRecovery(persistPasswordRecovery(true))
      if (event === 'SIGNED_OUT') setPasswordRecovery(persistPasswordRecovery(false))
      setUser(session?.user ?? null)
      setLoading(false)
    })

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return
      if (error) console.error('Could not restore the Supabase session:', error.message)
      setUser(data.session?.user ?? null)
      if (!data.session) setPasswordRecovery(persistPasswordRecovery(false))
      setLoading(false)
    }).catch((error) => {
      if (!active) return
      console.error('Could not restore the Supabase session:', error)
      setPasswordRecovery(persistPasswordRecovery(false))
      setLoading(false)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  const signIn = useCallback((email, password) => (
    supabase.auth.signInWithPassword({ email, password })
  ), [])

  const signUp = useCallback((email, password) => (
    supabase.auth.signUp({ email, password })
  ), [])

  const sendEmailCode = useCallback((email) => (
    supabase.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false },
    })
  ), [])

  const verifyEmailCode = useCallback((email, token, type) => (
    supabase.auth.verifyOtp({ email, token, type })
  ), [])

  const resendSignupCode = useCallback((email) => (
    supabase.auth.resend({ type: 'signup', email })
  ), [])

  const sendPasswordRecoveryCode = useCallback((email) => (
    supabase.auth.resetPasswordForEmail(email)
  ), [])

  const verifyPasswordRecoveryCode = useCallback(async (email, token) => {
    setPasswordRecovery(persistPasswordRecovery(true))
    try {
      const result = await supabase.auth.verifyOtp({ email, token, type: 'recovery' })
      if (result.error) setPasswordRecovery(persistPasswordRecovery(false))
      return result
    } catch (error) {
      setPasswordRecovery(persistPasswordRecovery(false))
      throw error
    }
  }, [])

  const updatePassword = useCallback(async (password) => {
    const result = await supabase.auth.updateUser({ password })
    if (!result.error) setPasswordRecovery(persistPasswordRecovery(false))
    return result
  }, [])

  const signOut = useCallback(() => supabase.auth.signOut(), [])

  const value = useMemo(() => ({
    configured: isSupabaseConfigured,
    loading,
    user,
    passwordRecovery,
    signIn,
    signUp,
    sendEmailCode,
    verifyEmailCode,
    resendSignupCode,
    sendPasswordRecoveryCode,
    verifyPasswordRecoveryCode,
    updatePassword,
    signOut,
  }), [
    loading,
    passwordRecovery,
    signIn,
    signOut,
    signUp,
    sendEmailCode,
    verifyEmailCode,
    resendSignupCode,
    sendPasswordRecoveryCode,
    verifyPasswordRecoveryCode,
    updatePassword,
    user,
  ])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}
