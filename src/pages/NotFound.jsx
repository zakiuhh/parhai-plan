import { Link } from 'react-router-dom'
import { t } from '../i18n'
import { PageIntro } from './PageIntro'

export function NotFoundPage({ language }) {
  return (
    <PageIntro
      eyebrow={t('notFound.eyebrow', language)}
      title={t('notFound.message', language)}
      description={t('notFound.description', language)}
      numeral="?"
    >
      <Link className="button button--dark" to="/">{t('notFound.home', language)}</Link>
    </PageIntro>
  )
}
