const variants = new Set(['mint', 'orange', 'red', 'sky', 'butter'])

export function Badge({ children, variant = 'mint', className = '' }) {
  const color = variants.has(variant) ? variant : 'mint'
  return <span className={`badge badge--${color} ${className}`.trim()}>{children}</span>
}
