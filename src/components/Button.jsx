export function Button({ children, variant = 'dark', className = '', type = 'button', ...props }) {
  return (
    <button className={`button button--${variant} ${className}`.trim()} type={type} {...props}>
      {children}
    </button>
  )
}
