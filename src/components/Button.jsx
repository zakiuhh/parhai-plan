import { m as motion, useReducedMotion } from 'framer-motion'

export function Button({ children, variant = 'dark', className = '', type = 'button', disabled, ...props }) {
  const reduceMotion = useReducedMotion()

  return (
    <motion.button
      className={`button button--${variant} ${className}`.trim()}
      type={type}
      disabled={disabled}
      whileHover={!reduceMotion && !disabled ? { y: -2 } : undefined}
      whileTap={!reduceMotion && !disabled ? { scale: 0.97 } : undefined}
      transition={{ type: 'spring', stiffness: 420, damping: 26 }}
      {...props}
    >
      {children}
    </motion.button>
  )
}
