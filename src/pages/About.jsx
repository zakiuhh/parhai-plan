import { PencilDoodle } from '../components/Doodles'
import { t } from '../i18n'
import { PageIntro } from './PageIntro'

export function AboutPage({ language }) {
  return (
    <PageIntro
      eyebrow={t('pages.about.eyebrow', language)}
      title={t('pages.about.title', language)}
      description={t('pages.about.description', language)}
      doodle={PencilDoodle}
      numeral="V"
    />
  )
}
