function pad(value) {
  return String(value).padStart(2, '0')
}

function formatDateParts(year, month, day) {
  return `${year}-${pad(month)}-${pad(day)}`
}

export function todayLocal(now = new Date()) {
  return formatDateParts(now.getFullYear(), now.getMonth() + 1, now.getDate())
}

export function parseLocalDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day, 12)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null
  return date
}

export function daysBetween(from, to) {
  const start = parseLocalDate(from)
  const end = parseLocalDate(to)
  if (!start || !end) return null

  const startOrdinal = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate())
  const endOrdinal = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate())
  return Math.round((endOrdinal - startOrdinal) / 86_400_000)
}

export function addDays(value, amount) {
  const date = parseLocalDate(value)
  if (!date || !Number.isInteger(amount)) return null
  date.setDate(date.getDate() + amount)
  return formatDateParts(date.getFullYear(), date.getMonth() + 1, date.getDate())
}

export function formatDate(value, locale = 'en-PK') {
  const date = parseLocalDate(value)
  if (!date) return ''
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(date)
}

export function isPast(value, today = todayLocal()) {
  const difference = daysBetween(today, value)
  return difference !== null && difference < 0
}
