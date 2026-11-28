import { ChaiCupDoodle } from '../components/Doodles'
import { t } from '../i18n'
import { PageIntro } from './PageIntro'

export function TimerPage({ language }) {
  return (
    <PageIntro
      eyebrow={t('pages.timer.eyebrow', language)}
      title={t('pages.timer.title', language)}
      description={t('pages.timer.description', language)}
      doodle={ChaiCupDoodle}
      numeral="III"
    />
  )
}
