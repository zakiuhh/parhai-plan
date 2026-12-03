import { t } from '../i18n'
import { addDays, todayLocal } from '../utils/dates'
import { createId } from '../utils/ids'

export function createDemoData(language = 'en') {
  const today = todayLocal()
  const names = ['programming', 'calculus', 'islamiat', 'dataStructures']
  const examTypes = ['Mid', 'Final', 'Quiz', 'Final']
  const difficulties = [1.5, 2, 1, 2]
  const topics = [8, 10, 6, 12]
  const needHours = [6, 8, 4, 10]

  const subjects = names.map((name, index) => ({
    id: createId('subject'),
    name: t(`demo.subjectNames.${name}`, language),
    examType: examTypes[index],
    examDate: addDays(today, (index + 1) * 3),
    difficulty: difficulties[index],
    topics: topics[index],
    needHours: needHours[index],
  }))

  const sampleTime = t('demo.sampleTime', language)
  const blockedSlots = [
    { label: `Fajr · ${sampleTime}`, start: '05:30', duration: 20 },
    { label: `Khana · ${sampleTime}`, start: '13:00', duration: 45 },
    { label: `Maghrib · ${sampleTime}`, start: '18:15', duration: 20 },
  ].map((slot) => ({ ...slot, id: createId('slot'), enabled: true, isSample: true }))
  const completedBlockId = createId('block')
  const blocks = [{
    id: completedBlockId,
    date: today,
    start: '09:00',
    end: '09:30',
    subjectId: subjects[0].id,
    kind: 'study',
    done: true,
  }]
  const logs = [
    { id: createId('log'), date: addDays(today, -2), minutes: 35, source: 'timer', subjectId: subjects[0].id },
    { id: createId('log'), date: addDays(today, -1), minutes: 25, source: 'timer', subjectId: subjects[1].id },
    { id: createId('log'), date: today, minutes: 30, source: 'timer', subjectId: subjects[0].id },
  ]

  return {
    subjects,
    settings: {
      dailyHours: 4,
      dayStart: '09:00',
      dayEnd: '22:00',
      freeWeekdays: [],
      blockedSlots,
    },
    blocks,
    logs,
  }
}
