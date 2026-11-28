import { AlarmClockDoodle } from '../components/Doodles'
import { t } from '../i18n'
import { PageIntro } from './PageIntro'

export function ReportPage({ language }) {
  return (
    <PageIntro
      eyebrow={t('pages.report.eyebrow', language)}
      title={t('pages.report.title', language)}
      description={t('pages.report.description', language)}
      doodle={AlarmClockDoodle}
      numeral="IV"
    />
  )
}
