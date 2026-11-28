export function InkLink({ children, href, className = '', ...props }) {
  return (
    <a className={`ink-link ${className}`.trim()} href={href} {...props}>
      {children}<span aria-hidden="true"> ↗</span>
    </a>
  )
}
