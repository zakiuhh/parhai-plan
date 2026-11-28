import { CoffeeCup1 } from '@doodle-icons/react'
import { Link } from 'react-router-dom'

export function FloatingChaiButton({ label }) {
  return (
    <Link className="floating-chai" to="/timer" aria-label={label}>
      <CoffeeCup1 className="floating-chai__icon" size={44} color="currentColor" />
      <span>{label}</span>
    </Link>
  )
}
