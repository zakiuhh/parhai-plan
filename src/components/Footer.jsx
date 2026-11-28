export function Footer({ labels }) {
  return (
    <footer className="site-footer">
      <p className="site-footer__brand">{labels.brand}</p>
      <p>{labels.tagline}</p>
      <p className="site-footer__note">{labels.footerNote}</p>
    </footer>
  )
}
