import { expect, test } from 'vitest'
import fixture from '../../../shared/expected-revenue-cases.json'
import { chartDollars, dollarsInput, money, parseDollars, totals, weightedCents } from './money'

test('exact money parsing and formatting', () => {
  expect(parseDollars('0.00')).toBe('0')
  expect(parseDollars('12500.00')).toBe('1250000')
  expect(money('1250000')).toBe('$12,500.00')
  expect(money('0')).toBe('$0.00')
  expect(parseDollars('92233720368547758.07')).toBe('9223372036854775807')
  expect(money('9223372036854775807')).toBe('$92,233,720,368,547,758.07')
  expect(dollarsInput('5')).toBe('0.05')
  for (const input of ['-1', '1.001', '92233720368547758.08', 'NaN']) expect(() => parseDollars(input)).toThrow()
  expect(chartDollars(12500)).toContain('$')
})

test('per-deal rounding and group sums match the shared independent fixture', () => {
  for (const row of fixture.cases) expect(weightedCents(row.value_cents, row.probability).toString()).toBe(row.expected_revenue_cents)
  for (const group of fixture.groups) expect(totals(group.deals)).toEqual({ count: group.deals.length, value_cents: group.value_cents, expected_revenue_cents: group.expected_revenue_cents })
})
