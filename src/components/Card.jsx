import { m as motion, useReducedMotion } from 'framer-motion'

export function Card({ children, className = '', eyebrow, as: Element = 'article', motionDelay = 0, animateOnMount = false, ...props }) {
  const reduceMotion = useReducedMotion()
  const MotionElement = motion[Element] ?? Element

  return (
    <MotionElement
      className={`card ${className}`.trim()}
      initial={reduceMotion ? false : { opacity: 0, y: 14 }}
      animate={animateOnMount ? { opacity: 1, y: 0 } : undefined}
      whileInView={reduceMotion || animateOnMount ? undefined : { opacity: 1, y: 0 }}
      whileHover={reduceMotion ? undefined : { y: -2 }}
      layout={reduceMotion ? false : 'position'}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ delay: motionDelay, duration: 0.38, ease: [0.22, 0.75, 0.25, 1] }}
      {...props}
    >
      {eyebrow ? <p className="card__eyebrow">{eyebrow}</p> : null}
      <div className="card__content">{children}</div>
    </MotionElement>
  )
}
