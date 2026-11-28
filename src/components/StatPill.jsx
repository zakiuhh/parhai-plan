export function StatPill({ icon, children, className = '' }) {
  return (
    <span className={`stat-pill ${className}`.trim()}>
      {icon ? <span className="stat-pill__icon" aria-hidden="true">{icon}</span> : null}
      <span>{children}</span>
    </span>
  )
}
