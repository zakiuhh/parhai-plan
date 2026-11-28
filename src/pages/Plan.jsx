import { useMemo } from 'react'
import { Button } from '../components/Button'
import { Card } from '../components/Card'

import { useAppState } from '../AppStateContext'
import { t } from '../i18n'
import { createId } from '../utils/ids'
import { BooksDoodle } from '../components/Doodles'
import { PageIntro } from './PageIntro'

const defaultSettings = {
  dailyHours: 4,
  dayStart: '09:00',
  dayEnd: '22:00',
  freeWeekdays: [],
  blockedSlots: [],
}

const weekdays = [0, 1, 2, 3, 4, 5, 6]
const slotPresets = [
  { key: 'fajr', start: '05:30' },
  { key: 'zuhr', start: '13:00' },
  { key: 'asr', start: '16:30' },
  { key: 'maghrib', start: '18:15' },
  { key: 'isha', start: '20:00' },
  { key: 'khana', start: '13:00' },
  { key: 'custom', start: '15:00' },
]

function timeToMinutes(value) {
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return null
  const [hours, minutes] = value.split(':').map(Number)
  return hours * 60 + minutes
}

function getSettingsErrors(settings) {
  const errors = {}
  const start = timeToMinutes(settings.dayStart)
  const end = timeToMinutes(settings.dayEnd)
  if (start === null) errors.dayStart = 'pages.plan.errors.dayStart'
  if (end === null) errors.dayEnd = 'pages.plan.errors.dayEnd'
  else if (start !== null && end <= start) errors.dayEnd = 'pages.plan.errors.dayRange'

  settings.blockedSlots.forEach((slot) => {
    const minutes = timeToMinutes(slot.start)
    const duration = Number(slot.duration)
    if (minutes === null || !Number.isInteger(duration) || duration < 5 || duration > 240 || minutes + duration > 1440) {
      errors[slot.id] = 'pages.plan.errors.blockedTime'
    }
  })
  return errors
}

export function PlanPage({ language }) {
  const { settings, setSettings } = useAppState()
  const values = useMemo(() => ({
    ...defaultSettings,
    ...settings,
    freeWeekdays: Array.isArray(settings.freeWeekdays) ? settings.freeWeekdays : [],
    blockedSlots: Array.isArray(settings.blockedSlots) ? settings.blockedSlots : [],
  }), [settings])
  const errors = getSettingsErrors(values)

  function updateSettings(changes) {
    setSettings((current) => ({ ...defaultSettings, ...current, ...changes }))
  }

  function addBlockedSlot(preset) {
    const key = `pages.plan.slotNames.${preset.key}`
    const slot = {
      id: createId('slot'),
      label: t(key, language),
      start: preset.start,
      duration: 20,
      enabled: true,
    }
    updateSettings({ blockedSlots: [...values.blockedSlots, slot] })
  }

  function updateBlockedSlot(id, changes) {
    updateSettings({
      blockedSlots: values.blockedSlots.map((slot) => (
        slot.id === id ? { ...slot, ...changes } : slot
      )),
    })
  }

  function removeBlockedSlot(id) {
    updateSettings({ blockedSlots: values.blockedSlots.filter((slot) => slot.id !== id) })
  }

  function toggleWeekday(day) {
    const freeWeekdays = values.freeWeekdays.includes(day)
      ? values.freeWeekdays.filter((value) => value !== day)
      : [...values.freeWeekdays, day]
    updateSettings({ freeWeekdays })
  }

  return (
    <>
      <PageIntro
        eyebrow={t('pages.plan.eyebrow', language)}
        title={t('pages.plan.title', language)}
        description={t('pages.plan.description', language)}
        doodle={BooksDoodle}
        numeral="II"
      />
      <section className="planner-settings" aria-labelledby="planner-settings-title">
        <div className="planner-section-heading">
          <div>
            <p className="eyebrow">{t('pages.plan.settingsEyebrow', language)}</p>
            <h2 id="planner-settings-title">{t('pages.plan.settingsTitle', language)}</h2>
          </div>
        </div>
        <Card className="planner-settings__card">
          <div className="planner-settings__grid">
            <div className="planner-field">
              <label htmlFor="daily-hours">{t('pages.plan.dailyHours', language)}</label>
              <div className="planner-field__input-wrap">
                <input
                  id="daily-hours"
                  type="number"
                  min="1"
                  max="12"
                  step="1"
                  value={values.dailyHours}
                  aria-invalid={!Number.isInteger(Number(values.dailyHours)) || Number(values.dailyHours) < 1 || Number(values.dailyHours) > 12}
                  onChange={(event) => updateSettings({ dailyHours: event.target.value === '' ? '' : Number(event.target.value) })}
                />
                <span>{t('pages.plan.hoursPerDay', language)}</span>
              </div>
              {!Number.isInteger(Number(values.dailyHours)) || Number(values.dailyHours) < 1 || Number(values.dailyHours) > 12
                ? <p className="form-error">{t('pages.plan.errors.dailyHours', language)}</p>
                : null}
            </div>
            <div className="planner-field">
              <label htmlFor="day-start">{t('pages.plan.dayStart', language)}</label>
              <input
                id="day-start"
                type="time"
                value={values.dayStart}
                aria-invalid={Boolean(errors.dayStart)}
                onChange={(event) => updateSettings({ dayStart: event.target.value })}
              />
              {errors.dayStart ? <p className="form-error">{t(errors.dayStart, language)}</p> : null}
            </div>
            <div className="planner-field">
              <label htmlFor="day-end">{t('pages.plan.dayEnd', language)}</label>
              <input
                id="day-end"
                type="time"
                value={values.dayEnd}
                aria-invalid={Boolean(errors.dayEnd)}
                onChange={(event) => updateSettings({ dayEnd: event.target.value })}
              />
              {errors.dayEnd ? <p className="form-error">{t(errors.dayEnd, language)}</p> : null}
            </div>
          </div>
          <fieldset className="planner-weekdays">
            <legend>{t('pages.plan.freeDays', language)}</legend>
            <div className="planner-weekdays__list">
              {weekdays.map((day) => (
                <label className="planner-weekday" key={day}>
                  <input
                    type="checkbox"
                    checked={values.freeWeekdays.includes(day)}
                    onChange={() => toggleWeekday(day)}
                  />
                  <span>{t(`pages.plan.weekdays.${day}`, language)}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="planner-slots">
            <div className="planner-slots__heading">
              <div>
                <h3>{t('pages.plan.blockedSlots', language)}</h3>
                <p>{t('pages.plan.blockedSlotsHint', language)}</p>
              </div>
            </div>
            <div className="planner-slots__quick-add" aria-label={t('pages.plan.quickAdd', language)}>
              {slotPresets.map((preset) => (
                <Button
                  className="planner-chip"
                  key={preset.key}
                  variant="outline"
                  onClick={() => addBlockedSlot(preset)}
                >
                  + {t(`pages.plan.slotNames.${preset.key}`, language)}
                </Button>
              ))}
            </div>
            {values.blockedSlots.length > 0 ? (
              <div className="planner-slots__list">
                {values.blockedSlots.map((slot) => (
                  <div className={`planner-slot${slot.enabled ? '' : ' planner-slot--disabled'}`} key={slot.id}>
                    <div className="planner-slot__fields">
                      <label className="planner-field planner-field--slot">
                        <span>{t('pages.plan.slotLabel', language)}</span>
                        <input
                          type="text"
                          value={slot.label}
                          onChange={(event) => updateBlockedSlot(slot.id, { label: event.target.value })}
                        />
                      </label>
                      <label className="planner-field planner-field--slot">
                        <span>{t('pages.plan.slotTime', language)}</span>
                        <input
                          type="time"
                          value={slot.start}
                          aria-invalid={Boolean(errors[slot.id])}
                          onChange={(event) => updateBlockedSlot(slot.id, { start: event.target.value })}
                        />
                      </label>
                      <label className="planner-field planner-field--slot">
                        <span>{t('pages.plan.slotDuration', language)}</span>
                        <span className="planner-field__input-wrap">
                          <input
                            type="number"
                            min="5"
                            max="240"
                            step="5"
                            value={slot.duration}
                            aria-invalid={Boolean(errors[slot.id])}
                            onChange={(event) => updateBlockedSlot(slot.id, { duration: event.target.value === '' ? '' : Number(event.target.value) })}
                          />
                          <span>{t('pages.plan.minutesShort', language)}</span>
                        </span>
                      </label>
                    </div>
                    <div className="planner-slot__actions">
                      <label className="planner-toggle">
                        <input
                          type="checkbox"
                          checked={slot.enabled}
                          onChange={(event) => updateBlockedSlot(slot.id, { enabled: event.target.checked })}
                        />
                        <span>{t(slot.enabled ? 'pages.plan.slotOn' : 'pages.plan.slotOff', language)}</span>
                      </label>
                      <Button variant="outline" onClick={() => removeBlockedSlot(slot.id)}>
                        {t('pages.plan.removeSlot', language)}
                      </Button>
                    </div>
                    {errors[slot.id] ? <p className="form-error">{t(errors[slot.id], language)}</p> : null}
                  </div>
                ))}
              </div>
            ) : (
              <p className="planner-slots__empty">{t('pages.plan.noBlockedSlots', language)}</p>
            )}
          </div>
        </Card>
      </section>
    </>
  )
}
