import { ChaiCupDoodle } from './Doodles'

export function FloatingChaiButton({ label }) {
  return (
    <a className="floating-chai" href="/timer" aria-label={label}>
      <ChaiCupDoodle />
      <span>{label}</span>
    </a>
  )
}
