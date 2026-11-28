import { useEffect, useState } from 'react'
import { CoffeeCup1 } from '@doodle-icons/react'
import { Link } from 'react-router-dom'
import { useAppState } from '../AppStateContext'
import { t } from '../i18n'

const ringCircumference = 2 * Math.PI * 24

function formatCountdown(milliseconds) {
  const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export function FloatingChaiButton({ label, language }) {
  const { timer } = useAppState()
  const [now, setNow] = useState(() => Date.now())
  const isRunning = Number.isFinite(timer?.endTs)
  const hasActiveTimer = Boolean(timer && (isRunning || timer.startedAt !== null))

  useEffect(() => {
    if (!isRunning) return undefined
    const refresh = () => setNow(Date.now())
    refresh()
    document.addEventListener('visibilitychange', refresh)
    const interval = window.setInterval(refresh, 250)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [isRunning, timer?.endTs])

  const remainingMs = isRunning
    ? Math.max(0, timer.endTs - now)
    : Math.max(0, timer?.remainingMs ?? timer?.durationMs ?? 0)
  const durationMs = timer?.durationMs ?? 1
  const progress = hasActiveTimer && durationMs > 0
    ? Math.min(1, Math.max(0, 1 - remainingMs / durationMs))
    : 0
  const countdown = formatCountdown(remainingMs)
  const phaseLabel = timer?.phase ? t(`pages.timer.phases.${timer.phase}`, language) : ''
  const accessibleLabel = hasActiveTimer
    ? `${phaseLabel} ${countdown} · ${label}`
    : label

  return (
    <Link className={`floating-chai${hasActiveTimer ? ' floating-chai--active' : ''}`} to="/timer" aria-label={accessibleLabel}>
      <span className="floating-chai__dial" aria-hidden="true">
        {hasActiveTimer ? (
          <svg className="floating-chai__progress" viewBox="0 0 56 56">
            <circle className="floating-chai__track" cx="28" cy="28" r="24" />
            <circle
              className="floating-chai__arc"
              cx="28"
              cy="28"
              r="24"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringCircumference * (1 - progress)}
            />
          </svg>
        ) : null}
        <CoffeeCup1 className="floating-chai__icon" size={34} color="currentColor" />
      </span>
      <span className="floating-chai__label">{hasActiveTimer ? countdown : label}</span>
    </Link>
  )
}
