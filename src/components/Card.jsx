export function Card({ children, className = '', eyebrow, as: Element = 'article', ...props }) {
  return (
    <Element className={`card ${className}`.trim()} {...props}>
      {eyebrow ? <p className="card__eyebrow">{eyebrow}</p> : null}
      <div className="card__content">{children}</div>
    </Element>
  )
}
