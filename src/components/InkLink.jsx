import { ArrowUpRightIcon } from './Icons'

export function InkLink({ children, href, className = '', ...props }) {
  return (
    <a className={`ink-link ${className}`.trim()} href={href} {...props}>
      {children}<ArrowUpRightIcon />
    </a>
  )
}
