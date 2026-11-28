import { useEffect, useRef, useState } from 'react'
import { t } from '../i18n'
import { isPast, parseLocalDate, todayLocal } from '../utils/dates'
import { Button } from './Button'
import { CustomDatePicker } from './CustomDatePicker'
import { CustomSelect } from './CustomSelect'
import { PresetInput } from './PresetInput'

const emptyValues = {
  name: '',
  examType: '',
  examDate: '',
  difficulty: '1.5',
  topics: '',
}

const subjectPresetKeys = [
  'programmingFundamentals',
  'calculus',
  'islamiat',
  'pakistanStudies',
  'physics',
  'dataStructures',
  'englishComp',
  'discreteMath',
]

const examTypes = ['Exam', 'Quiz', 'Mid', 'Final', 'Viva', 'Assignment', 'Assignment/Viva']
const difficultyOptions = [
  { value: '1', key: 'asaan' },
  { value: '1.5', key: 'darmiyana' },
  { value: '2', key: 'mushkil' },
]

function toFormValues(subject, defaultDate = '') {
  if (!subject) return { ...emptyValues, examDate: defaultDate }
  return {
    name: subject.name ?? '',
    examType: subject.examType ?? '',
    examDate: subject.examDate ?? '',
    difficulty: String(subject.difficulty ?? '1.5'),
    topics: subject.topics == null ? '' : String(subject.topics),
  }
}

function validate(values) {
  const errors = {}
  const today = todayLocal()
  if (!values.name.trim()) errors.name = 'subject.errors.name'
  if (!values.examType) errors.examType = 'subject.errors.examType'
  if (!values.examDate) errors.examDate = 'subject.errors.examDateRequired'
  else if (!parseLocalDate(values.examDate)) errors.examDate = 'subject.errors.examDateInvalid'
  else if (isPast(values.examDate, today)) errors.examDate = 'subject.errors.examDatePast'
  if (!difficultyOptions.some((option) => option.value === values.difficulty)) {
    errors.difficulty = 'subject.errors.difficulty'
  }

  if (values.topics !== '') {
    const topics = Number(values.topics)
    if (!Number.isInteger(topics) || topics < 1 || topics > 50) errors.topics = 'subject.errors.topics'
  }
  return errors
}

export function SubjectFormDialog({ open, subject, context = 'paper', language, defaultDate, onSave, onClose }) {
  const dialogRef = useRef(null)
  const [values, setValues] = useState(emptyValues)
  const [errors, setErrors] = useState({})
  const today = todayLocal()
  const editing = Boolean(subject)
  const calendarContext = context === 'calendar'
  const titleKey = calendarContext
    ? (editing ? 'pages.calendar.editAssessment' : 'pages.calendar.newAssessment')
    : (editing ? 'subject.editTitle' : 'subject.addTitle')
  const nameKey = calendarContext ? 'pages.calendar.assessmentName' : 'subject.name'
  const placeholderKey = calendarContext ? 'pages.calendar.assessmentPlaceholder' : 'subject.namePlaceholder'
  const actionKey = calendarContext && !editing ? 'pages.calendar.addAssessment' : (editing ? 'subject.saveChanges' : 'subject.addButton')

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (open) {
      setValues(toFormValues(subject, defaultDate))
      setErrors({})
      if (!dialog.open) dialog.showModal()
    } else if (dialog.open) {
      dialog.close()
    }
  }, [defaultDate, open, subject])

  function updateField(field, value) {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  function handleSubmit(event) {
    event.preventDefault()
    const nextErrors = validate(values)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    const result = {
      name: values.name.trim(),
      examType: values.examType,
      examDate: values.examDate,
      difficulty: Number(values.difficulty),
    }
    if (values.topics !== '') result.topics = Number(values.topics)
    onSave(result)
    dialogRef.current?.close()
  }

  return (
    <dialog
      className="subject-dialog"
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="subject-dialog-title"
    >
      <form className="subject-form" onSubmit={handleSubmit} noValidate>
        <div className="subject-form__heading">
          <p className="eyebrow">{t(calendarContext ? 'pages.calendar.formEyebrow' : 'subject.formEyebrow', language)}</p>
          <h2 id="subject-dialog-title">{t(titleKey, language)}</h2>
        </div>

        <div className="subject-form__field">
          <label htmlFor="subject-name">{t(nameKey, language)}</label>
          <PresetInput
            autoFocus
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? 'subject-name-error' : undefined}
            id="subject-name"
            onChange={(value) => updateField('name', value)}
            options={subjectPresetKeys.map((key) => t(`subject.presets.${key}`, language))}
            placeholder={t(placeholderKey, language)}
            required
            value={values.name}
          />
          {errors.name ? <p className="form-error" id="subject-name-error">{t(errors.name, language)}</p> : null}
        </div>

        <div className="subject-form__grid">
          <div className="subject-form__field">
            <label htmlFor="subject-exam-type">{t('subject.examType', language)}</label>
            <CustomSelect
              ariaLabel={t('subject.examType', language)}
              describedBy={errors.examType ? 'subject-exam-type-error' : undefined}
              id="subject-exam-type"
              invalid={Boolean(errors.examType)}
              onChange={(value) => updateField('examType', value)}
              options={[
                { value: '', label: t('subject.chooseExamType', language) },
                ...examTypes.map((type, index) => ({ value: type, label: t(`subject.examTypes.${index}`, language) })),
              ]}
              required
              value={values.examType}
            />
            {errors.examType ? <p className="form-error" id="subject-exam-type-error">{t(errors.examType, language)}</p> : null}
          </div>

          <div className="subject-form__field">
            <label htmlFor="subject-exam-date">{t('subject.examDate', language)}</label>
            <CustomDatePicker
              describedBy={errors.examDate ? 'subject-exam-date-error' : undefined}
              id="subject-exam-date"
              invalid={Boolean(errors.examDate)}
              language={language}
              min={today}
              onChange={(value) => updateField('examDate', value)}
              required
              value={values.examDate}
            />
            {errors.examDate ? <p className="form-error" id="subject-exam-date-error">{t(errors.examDate, language)}</p> : null}
          </div>
        </div>

        <div className="subject-form__grid">
          <div className="subject-form__field">
            <label htmlFor="subject-difficulty">{t('subject.difficulty', language)}</label>
            <CustomSelect
              ariaLabel={t('subject.difficulty', language)}
              describedBy={errors.difficulty ? 'subject-difficulty-error' : undefined}
              id="subject-difficulty"
              invalid={Boolean(errors.difficulty)}
              onChange={(value) => updateField('difficulty', value)}
              options={difficultyOptions.map((option) => ({
                value: option.value,
                label: t(`subject.difficulties.${option.key}`, language),
              }))}
              required
              value={values.difficulty}
            />
            {errors.difficulty ? <p className="form-error" id="subject-difficulty-error">{t(errors.difficulty, language)}</p> : null}
          </div>

          <div className="subject-form__field">
            <label htmlFor="subject-topics">
              {t('subject.topics', language)} <span>{t('subject.optional', language)}</span>
            </label>
            <input
              aria-invalid={Boolean(errors.topics)}
              aria-describedby={errors.topics ? 'subject-topics-error' : 'subject-topics-hint'}
              id="subject-topics"
              max="50"
              min="1"
              onChange={(event) => updateField('topics', event.target.value)}
              placeholder="1–50"
              step="1"
              type="number"
              value={values.topics}
            />
            <p className={errors.topics ? 'form-error' : 'form-hint'} id={errors.topics ? 'subject-topics-error' : 'subject-topics-hint'}>
              {t(errors.topics ?? 'subject.topicsHint', language)}
            </p>
          </div>
        </div>

        <div className="subject-form__actions">
          <Button variant="outline" onClick={() => dialogRef.current?.close()}>
            {t('dialog.cancel', language)}
          </Button>
          <Button type="submit">{t(actionKey, language)}</Button>
        </div>
      </form>
    </dialog>
  )
}
