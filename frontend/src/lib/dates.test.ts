import { expect, test } from 'vitest'
import { calendarDate, dueStatus, formatDate, isCloseDateAllowed, localDate, localInput, utcTimestamp } from './dates'

test('calendar dates retain their local day across month and year boundaries', () => {
  expect(formatDate('2026-12-31')).toBe('Dec 31, 2026')
  expect(formatDate('2027-01-01')).toBe('Jan 1, 2027')
  expect(localDate(calendarDate('2026-02-28'))).toBe('2026-02-28')
  expect(() => calendarDate('2026-02-29')).toThrow()
})

test('local occurrence converts to UTC and round trips', () => {
  const date = '2026-12-19T13:14:15'
  expect(localInput(utcTimestamp(date))).toBe(date)
  expect(utcTimestamp(date)).toMatch(/Z$/)
  expect(() => utcTimestamp('2026-02-31T12:00')).toThrow()
  expect(() => utcTimestamp('2026-12-19T25:00')).toThrow()
})

test('overdue, due today and close-date constraints', () => {
  expect(dueStatus('2026-12-31', '2027-01-01')).toBe('overdue')
  expect(dueStatus('2027-01-01', '2027-01-01')).toBe('due_today')
  expect(dueStatus('2027-01-02', '2027-01-01')).toBe('upcoming')
  expect(isCloseDateAllowed('2027-01-02', '2027-01-01', true)).toBe(false)
  expect(isCloseDateAllowed('2027-01-02', '2027-01-01', false)).toBe(true)
  expect(isCloseDateAllowed('', '2027-01-01', false)).toBe(false)
})
