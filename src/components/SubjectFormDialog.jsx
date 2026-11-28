import { useEffect, useRef, useState } from 'react'
import { t } from '../i18n'
import { isPast, parseLocalDate, todayLocal } from '../utils/dates'
import { Button } from './Button'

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

const examTypes = ['Quiz', 'Mid', 'Final', 'Assignment/Viva']
const difficultyOptions = [
  { value: '1', key: 'asaan' },
  { value: '1.5', key: 'darmiyana' },
  { value: '2', key: 'mushkil' },
]

function toFormValues(subject) {
  if (!subject) return emptyValues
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

export function SubjectFormDialog({ open, subject, language, onSave, onClose }) {
  const dialogRef = useRef(null)
  const [values, setValues] = useState(emptyValues)
  const [errors, setErrors] = useState({})
  const today = todayLocal()
  const editing = Boolean(subject)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (open) {
      setValues(toFormValues(subject))
      setErrors({})
      if (!dialog.open) dialog.showModal()
    } else if (dialog.open) {
      dialog.close()
    }
  }, [open, subject])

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
          <p className="eyebrow">{t('subject.formEyebrow', language)}</p>
          <h2 id="subject-dialog-title">
            {t(editing ? 'subject.editTitle' : 'subject.addTitle', language)}
          </h2>
        </div>

        <div className="subject-form__field">
          <label htmlFor="subject-name">{t('subject.name', language)}</label>
          <input
            autoComplete="off"
            autoFocus
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? 'subject-name-error' : undefined}
            id="subject-name"
            list="subject-name-presets"
            onChange={(event) => updateField('name', event.target.value)}
            placeholder={t('subject.namePlaceholder', language)}
            required
            value={values.name}
          />
          <datalist id="subject-name-presets">
            {subjectPresetKeys.map((key) => (
              <option key={key} value={t(`subject.presets.${key}`, language)} />
            ))}
          </datalist>
          {errors.name ? <p className="form-error" id="subject-name-error">{t(errors.name, language)}</p> : null}
        </div>

        <div className="subject-form__grid">
          <div className="subject-form__field">
            <label htmlFor="subject-exam-type">{t('subject.examType', language)}</label>
            <select
              aria-invalid={Boolean(errors.examType)}
              aria-describedby={errors.examType ? 'subject-exam-type-error' : undefined}
              id="subject-exam-type"
              onChange={(event) => updateField('examType', event.target.value)}
              required
              value={values.examType}
            >
              <option value="">{t('subject.chooseExamType', language)}</option>
              {examTypes.map((type, index) => (
                <option key={type} value={type}>{t(`subject.examTypes.${index}`, language)}</option>
              ))}
            </select>
            {errors.examType ? <p className="form-error" id="subject-exam-type-error">{t(errors.examType, language)}</p> : null}
          </div>

          <div className="subject-form__field">
            <label htmlFor="subject-exam-date">{t('subject.examDate', language)}</label>
            <input
              aria-invalid={Boolean(errors.examDate)}
              aria-describedby={errors.examDate ? 'subject-exam-date-error' : undefined}
              id="subject-exam-date"
              min={today}
              onChange={(event) => updateField('examDate', event.target.value)}
              required
              type="date"
              value={values.examDate}
            />
            {errors.examDate ? <p className="form-error" id="subject-exam-date-error">{t(errors.examDate, language)}</p> : null}
          </div>
        </div>

        <div className="subject-form__grid">
          <div className="subject-form__field">
            <label htmlFor="subject-difficulty">{t('subject.difficulty', language)}</label>
            <select
              aria-invalid={Boolean(errors.difficulty)}
              aria-describedby={errors.difficulty ? 'subject-difficulty-error' : undefined}
              id="subject-difficulty"
              onChange={(event) => updateField('difficulty', event.target.value)}
              required
              value={values.difficulty}
            >
              {difficultyOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {t(`subject.difficulties.${option.key}`, language)}
                </option>
              ))}
            </select>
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
          <Button type="submit">{t(editing ? 'subject.saveChanges' : 'subject.addButton', language)}</Button>
        </div>
      </form>
    </dialog>
  )
}
