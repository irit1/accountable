const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const occurrenceFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' })

export function calendarDate(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) throw new Error('Enter a valid calendar date.')
  const result = new Date(0)
  result.setHours(0, 0, 0, 0)
  result.setFullYear(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  if (localDate(result) !== value) throw new Error('Enter a valid calendar date.')
  return result
}

export function localDate(value = new Date()): string {
  return `${String(value.getFullYear()).padStart(4, '0')}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
}

export function formatDate(value: string | null | undefined) {
  return value ? dateFormat.format(calendarDate(value)) : '—'
}

export function localInput(value: Date | string = new Date()) {
  const date = typeof value === 'string' ? new Date(value) : value
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${localDate(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

export function utcTimestamp(value: string) {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value)
  if (!match) throw new Error('Enter a valid occurrence date and time.')
  const date = calendarDate(match[1])
  date.setHours(Number(match[2]), Number(match[3]), Number(match[4] ?? 0), 0)
  const expected = `${match[1]}T${match[2]}:${match[3]}:${match[4] ?? '00'}`
  if (localInput(date) !== expected) throw new Error('Enter a valid occurrence date and time.')
  return date.toISOString()
}

export function formatOccurrence(value: string) { return occurrenceFormat.format(new Date(value)) }

export function dueStatus(value: string, today: string) {
  return value < today ? 'overdue' : value === today ? 'due_today' : 'upcoming'
}

export function isCloseDateAllowed(value: string, today: string, closed: boolean) {
  try {
    calendarDate(value)
    return !closed || value <= today
  } catch { return false }
}
