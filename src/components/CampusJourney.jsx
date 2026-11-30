import { t } from '../i18n'

const journeySteps = ['campus', 'class', 'classroom']

export function CampusJourney({ step, language }) {
  return (
    <ol className="campus-journey" aria-label={t('campus.onboarding.label', language)}>
      {journeySteps.map((item, index) => {
        const number = index + 1
        const state = number < step ? 'done' : number === step ? 'current' : 'upcoming'
        return (
          <li className={`campus-journey__step campus-journey__step--${state}`} key={item} aria-current={state === 'current' ? 'step' : undefined}>
            <span className="campus-journey__number" aria-hidden="true">{number < step ? '✓' : number}</span>
            <span className="campus-journey__text">
              <span className="campus-journey__caption">{t(`campus.onboarding.step${number}`, language)}</span>
              <strong>{t(`campus.onboarding.${item}`, language)}</strong>
            </span>
          </li>
        )
      })}
    </ol>
  )
}
