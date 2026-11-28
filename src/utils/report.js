import { addDays, parseLocalDate } from './dates.js'

export function sumStudyMinutes(logs = [], date) {
  return logs.reduce((total, log) => {
    if (date && log.date !== date) return total
    const minutes = Number(log.minutes)
    return Number.isFinite(minutes) && minutes > 0 ? total + minutes : total
  }, 0)
}

export function getStudyStreak(logs = [], today) {
  const studiedDates = new Set(logs
    .filter((log) => Number(log.minutes) > 0 && parseLocalDate(log.date))
    .map((log) => log.date))

  let date = studiedDates.has(today) ? today : addDays(today, -1)
  if (!date || !studiedDates.has(date)) return 0

  let streak = 0
  while (date && studiedDates.has(date)) {
    streak += 1
    date = addDays(date, -1)
  }
  return streak
}
