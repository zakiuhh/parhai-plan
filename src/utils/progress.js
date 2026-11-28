export function getSubjectNeedHours(subject) {
  const explicitHours = Number(subject?.needHours)
  if (Number.isFinite(explicitHours) && explicitHours > 0) return explicitHours

  const topicCount = Number(subject?.topics)
  const baseHours = Number.isInteger(topicCount) && topicCount > 0 ? topicCount * 0.5 : 6
  const difficulty = Number(subject?.difficulty)
  const difficultyFactor = Number.isFinite(difficulty) && difficulty > 0 ? difficulty / 1.5 : 1
  return Math.max(2, baseHours * difficultyFactor)
}

export function getSubjectProgress(subject, logs = []) {
  const loggedMinutes = logs.reduce((total, log) => (
    log.subjectId === subject.id ? total + Math.max(0, Number(log.minutes) || 0) : total
  ), 0)
  const neededMinutes = Math.ceil(getSubjectNeedHours(subject) * 60)
  return {
    loggedMinutes,
    neededMinutes,
    percent: Math.min(100, Math.round((loggedMinutes / neededMinutes) * 100)),
  }
}
