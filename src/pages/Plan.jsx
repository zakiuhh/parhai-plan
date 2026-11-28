import { BooksDoodle } from '../components/Doodles'
import { t } from '../i18n'
import { PageIntro } from './PageIntro'

export function PlanPage({ language }) {
  return (
    <PageIntro
      eyebrow={t('pages.plan.eyebrow', language)}
      title={t('pages.plan.title', language)}
      description={t('pages.plan.description', language)}
      doodle={BooksDoodle}
      numeral="II"
    />
  )
}
