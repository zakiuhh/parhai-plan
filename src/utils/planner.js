import { addDays, daysBetween, parseLocalDate } from './dates.js'
import { getSubjectNeedHours } from './progress.js'

const SLOT_MINUTES = 30
const DAY_MINUTES = 24 * 60

function toMinutes(value) {
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return null
  const [hours, minutes] = value.split(':').map(Number)
  return hours * 60 + minutes
}

function toTime(minutes) {
  const hours = Math.floor(minutes / 60)
  const remainder = minutes % 60
  return `${String(hours).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`
}

function sortedSubjects(subjects) {
  return [...subjects].sort((left, right) => (
    left.examDate.localeCompare(right.examDate)
      || String(left.name ?? '').localeCompare(String(right.name ?? ''))
      || String(left.id).localeCompare(String(right.id))
  ))
}

function getBlockedIntervals(settings) {
  const intervals = (Array.isArray(settings.blockedSlots) ? settings.blockedSlots : [])
    .filter((slot) => slot.enabled !== false)
    .map((slot) => {
      const start = toMinutes(slot.start)
      const duration = Number(slot.duration)
      if (start === null || !Number.isFinite(duration) || duration <= 0) return null
      return { start, end: Math.min(DAY_MINUTES, start + duration) }
    })
    .filter(Boolean)
    .sort((left, right) => left.start - right.start)

  return intervals.reduce((merged, interval) => {
    const previous = merged.at(-1)
    if (previous && interval.start <= previous.end) previous.end = Math.max(previous.end, interval.end)
    else merged.push({ ...interval })
    return merged
  }, [])
}

function blockInterval(block) {
  const start = toMinutes(block.start)
  const end = toMinutes(block.end)
  return start === null || end === null || end <= start ? null : { start, end }
}

function overlaps(left, right) {
  return left.start < right.end && right.start < left.end
}

function makeFreeSlots(date, settings, doneBlocks) {
  const start = toMinutes(settings.dayStart)
  const end = toMinutes(settings.dayEnd)
  if (start === null || end === null || end <= start) return []

  const blockedIntervals = getBlockedIntervals(settings)
  const doneIntervals = doneBlocks.map(blockInterval).filter(Boolean)
  const slots = []
  for (let minute = start; minute + SLOT_MINUTES <= end; minute += SLOT_MINUTES) {
    const candidate = { date, start: minute, end: minute + SLOT_MINUTES }
    if (blockedIntervals.some((interval) => overlaps(candidate, interval))) continue
    if (doneIntervals.some((interval) => overlaps(candidate, interval))) continue
    slots.push(candidate)
  }
  return slots
}

function equalAllocation(subjects, requestedSlots, remaining) {
  const result = new Map(subjects.map((subject) => [subject.id, 0]))
  let slotsLeft = requestedSlots
  const eligible = subjects.filter((subject) => (remaining.get(subject.id) ?? 0) > 0)
  let cursor = 0

  while (slotsLeft > 0 && eligible.some((subject) => result.get(subject.id) < remaining.get(subject.id))) {
    const subject = eligible[cursor % eligible.length]
    cursor += 1
    if (result.get(subject.id) >= remaining.get(subject.id)) continue
    result.set(subject.id, result.get(subject.id) + 1)
    slotsLeft -= 1
  }
  return result
}

function weightedAllocation(subjects, requestedSlots, remaining, date) {
  const result = new Map(subjects.map((subject) => [subject.id, 0]))
  let slotsLeft = requestedSlots

  while (slotsLeft > 0) {
    const eligible = subjects.filter((subject) => result.get(subject.id) < (remaining.get(subject.id) ?? 0))
    if (eligible.length === 0) break

    const weighted = eligible.map((subject) => {
      const daysUntilExam = Math.max(1, daysBetween(date, subject.examDate))
      const difficulty = Number(subject.difficulty)
      const weight = (Number.isFinite(difficulty) && difficulty > 0 ? difficulty : 1)
        * (1 + 5 / daysUntilExam)
      return { subject, weight }
    })
    const totalWeight = weighted.reduce((sum, item) => sum + item.weight, 0)
    const before = slotsLeft
    const fractions = []

    for (const item of weighted) {
      const share = before * item.weight / totalWeight
      const whole = Math.min(
        Math.floor(share),
        (remaining.get(item.subject.id) ?? 0) - result.get(item.subject.id),
      )
      if (whole > 0) {
        result.set(item.subject.id, result.get(item.subject.id) + whole)
        slotsLeft -= whole
      }
      fractions.push({ subject: item.subject, fraction: share - Math.floor(share), weight: item.weight })
    }

    fractions.sort((left, right) => (
      right.fraction - left.fraction
        || right.weight - left.weight
        || String(left.subject.id).localeCompare(String(right.subject.id))
    ))
    for (const item of fractions) {
      if (slotsLeft === 0) break
      if (result.get(item.subject.id) >= (remaining.get(item.subject.id) ?? 0)) continue
      result.set(item.subject.id, result.get(item.subject.id) + 1)
      slotsLeft -= 1
    }
    if (slotsLeft === before) break
  }
  return result
}

function makeRoundRobinQueue(subjects, allocations, kinds) {
  const queue = []
  for (const subject of subjects) {
    const count = allocations.get(subject.id) ?? 0
    const kind = kinds.get(subject.id) ?? 'study'
    for (let index = 0; index < count; index += 1) queue.push({ subject, kind })
  }
  return queue
}

function roundRobin(queue) {
  const pending = [...queue]
  const ordered = []
  let recentIds = []
  let cursor = 0

  while (pending.length > 0) {
    let selectedIndex = -1
    for (let offset = 0; offset < pending.length; offset += 1) {
      const index = (cursor + offset) % pending.length
      const subjectId = pending[index].subject.id
      if (recentIds.length < 2 || recentIds.some((id) => id !== subjectId)) {
        selectedIndex = index
        break
      }
    }
    if (selectedIndex < 0) selectedIndex = 0

    const [next] = pending.splice(selectedIndex, 1)
    ordered.push(next)
    recentIds = [...recentIds, next.subject.id].slice(-2)
    cursor = pending.length === 0 ? 0 : selectedIndex % pending.length
  }
  return ordered
}

function countDoneBySubject(doneBlocks) {
  const counts = new Map()
  for (const block of doneBlocks) counts.set(block.subjectId, (counts.get(block.subjectId) ?? 0) + 1)
  return counts
}

function makeDayBlocks({ date, subjects, settings, doneBlocks, remainingNeeded }) {
  const parsed = parseLocalDate(date)
  const isFree = Array.isArray(settings.freeWeekdays) && settings.freeWeekdays.includes(parsed.getDay())
  const exams = subjects.filter((subject) => subject.examDate === date)
  const dayDoneBlocks = doneBlocks.filter((block) => block.date === date)

  if (isFree || exams.length > 0) {
    return { day: { date, isFree, exams, blocks: dayDoneBlocks }, generated: [] }
  }

  const freeSlots = makeFreeSlots(date, settings, dayDoneBlocks)
  const dailyHours = Number(settings.dailyHours)
  const maxSlots = Number.isFinite(dailyHours) && dailyHours >= 1 && dailyHours <= 12
    ? Math.floor(dailyHours * 2)
    : 0
  const capacity = Math.max(0, Math.min(maxSlots, freeSlots.length) - dayDoneBlocks.length)
  if (capacity === 0 || freeSlots.length === 0) {
    return { day: { date, isFree: false, exams, blocks: dayDoneBlocks }, generated: [] }
  }

  const active = sortedSubjects(subjects.filter((subject) => (
    subject.examDate > date && (remainingNeeded.get(subject.id) ?? 0) > 0
  )))
  const tomorrow = addDays(date, 1)
  const revisionSubjects = active.filter((subject) => subject.examDate === tomorrow)
  const otherSubjects = active.filter((subject) => subject.examDate !== tomorrow)
  const revisionReserve = Math.round(capacity * 0.6)
  const revisionAllocation = equalAllocation(revisionSubjects, revisionReserve, remainingNeeded)
  let revisionUsed = 0
  const allocations = new Map()
  const kinds = new Map()

  for (const subject of revisionSubjects) {
    const count = revisionAllocation.get(subject.id) ?? 0
    if (count > 0) {
      allocations.set(subject.id, count)
      kinds.set(subject.id, 'revision')
      remainingNeeded.set(subject.id, remainingNeeded.get(subject.id) - count)
      revisionUsed += count
    }
  }

  const studyCapacity = capacity - revisionUsed
  const studyAllocation = weightedAllocation(otherSubjects, studyCapacity, remainingNeeded, date)
  for (const subject of otherSubjects) {
    const count = studyAllocation.get(subject.id) ?? 0
    if (count > 0) {
      allocations.set(subject.id, count)
      kinds.set(subject.id, 'study')
      remainingNeeded.set(subject.id, remainingNeeded.get(subject.id) - count)
    }
  }

  const ordered = roundRobin(makeRoundRobinQueue(active, allocations, kinds))
  const generated = ordered.map(({ subject, kind }, index) => {
    const slot = freeSlots[index]
    const id = `block-${date}-${subject.id}-${kind}-${slot.start}`
    const block = {
      id,
      date,
      start: toTime(slot.start),
      end: toTime(slot.end),
      subjectId: subject.id,
      kind,
      done: false,
    }
    remainingNeeded.set(subject.id, Math.max(0, remainingNeeded.get(subject.id) ?? 0))
    return block
  })
  return {
    day: { date, isFree: false, exams, blocks: [...dayDoneBlocks, ...generated] },
    generated,
  }
}

export function generatePlan({ subjects = [], settings = {}, today, blocks = [] }) {
  const validSubjects = sortedSubjects(subjects.filter((subject) => (
    subject && typeof subject.id === 'string' && parseLocalDate(subject.examDate)
  )))
  const validToday = parseLocalDate(today)
  const doneBlocks = blocks.filter((block) => block?.done === true).map((block) => ({ ...block }))

  const generatedBlocks = []
  const days = []
  const allBlocks = [...doneBlocks]

  if (!validToday || validSubjects.length === 0) {
    return { blocks: allBlocks, days, warning: null }
  }

  const lastExamDate = validSubjects.reduce((latest, subject) => (
    subject.examDate > latest ? subject.examDate : latest
  ), validSubjects[0].examDate)
  const neededSlots = new Map(validSubjects.map((subject) => (
    [subject.id, Math.max(0, Math.ceil(getSubjectNeedHours(subject) * 2))]
  )))
  const doneBySubject = countDoneBySubject(doneBlocks)
  for (const subject of validSubjects) {
    neededSlots.set(subject.id, Math.max(0, neededSlots.get(subject.id) - (doneBySubject.get(subject.id) ?? 0)))
  }

  let date = today
  while (date <= lastExamDate) {
    const { day, generated } = makeDayBlocks({
      date,
      subjects: validSubjects,
      settings: { ...settings, blockedSlots: Array.isArray(settings.blockedSlots) ? settings.blockedSlots : [] },
      doneBlocks,
      remainingNeeded: neededSlots,
    })
    days.push(day)
    generatedBlocks.push(...generated)
    date = addDays(date, 1)
  }

  const remainingSlots = [...neededSlots.values()].reduce((total, count) => total + count, 0)
  const warning = remainingSlots > 0
    ? { type: 'notEnoughTime', hoursShort: Number((remainingSlots * SLOT_MINUTES / 60).toFixed(1)) }
    : null
  allBlocks.push(...generatedBlocks)
  allBlocks.sort((left, right) => (
    left.date.localeCompare(right.date)
      || left.start.localeCompare(right.start)
      || left.id.localeCompare(right.id)
  ))
  return { blocks: allBlocks, days, warning }
}
