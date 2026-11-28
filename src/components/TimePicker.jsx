import { CustomSelect } from './CustomSelect'
import { t } from '../i18n'

const hours = Array.from({ length: 24 }, (_, hour) => ({
  label: String(hour).padStart(2, '0'),
  value: String(hour).padStart(2, '0'),
}))

const minutes = Array.from({ length: 60 }, (_, minute) => ({
  label: String(minute).padStart(2, '0'),
  value: String(minute).padStart(2, '0'),
}))

export function TimePicker({ id, value = '09:00', onChange, invalid = false, language = 'en' }) {
  const [hourValue = '09', minuteValue = '00'] = value.split(':')

  function updateTime(nextHour, nextMinute) {
    onChange(`${nextHour}:${nextMinute}`)
  }

  return (
    <div className={`custom-time-picker${invalid ? ' is-invalid' : ''}`}>
      <CustomSelect
        ariaLabel={`${t('calendar.hour', language)} ${hourValue}`}
        className="custom-time-picker__select"
        id={id}
        invalid={invalid}
        onChange={(nextHour) => updateTime(nextHour, minuteValue)}
        options={hours}
        value={hourValue}
      />
      <span aria-hidden="true" className="custom-time-picker__separator">:</span>
      <CustomSelect
        ariaLabel={`${t('calendar.minute', language)} ${minuteValue}`}
        className="custom-time-picker__select"
        id={`${id}-minutes`}
        invalid={invalid}
        onChange={(nextMinute) => updateTime(hourValue, nextMinute)}
        options={minutes}
        value={minuteValue}
      />
      <span className="visually-hidden">{t('calendar.hour', language)} {hourValue}, {t('calendar.minute', language)} {minuteValue}</span>
    </div>
  )
}
