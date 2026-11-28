import { Link } from 'react-router-dom'
import { ChaiCupDoodle } from './Doodles'

export function FloatingChaiButton({ label }) {
  return (
    <Link className="floating-chai" to="/timer" aria-label={label}>
      <ChaiCupDoodle />
      <span>{label}</span>
    </Link>
  )
}
