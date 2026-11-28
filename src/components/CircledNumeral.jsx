export function CircledNumeral({ children, className = '' }) {
  return (
    <span className={`circled-numeral ${className}`.trim()} aria-hidden="true">
      {children}
    </span>
  )
}
