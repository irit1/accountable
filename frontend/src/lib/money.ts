export const maxDealCents = 9223372036854775807n

export function cents(value: string | bigint): bigint {
  if (typeof value === 'string' && !/^\d+$/.test(value)) throw new Error('Invalid cent amount')
  const result = BigInt(value)
  if (result < 0n) throw new Error('Invalid cent amount')
  return result
}

export function parseDollars(value: string): string {
  const trimmed = value.trim()
  const match = /^(\d+)(?:\.(\d{0,2}))?$/.exec(trimmed)
  if (!match) throw new Error('Enter a nonnegative amount with up to two decimal places.')
  const result = BigInt(match[1]) * 100n + BigInt((match[2] ?? '').padEnd(2, '0'))
  if (result > maxDealCents) throw new Error('Amount exceeds the supported deal value.')
  return result.toString()
}

export function dollarsInput(value: string | bigint) {
  const amount = cents(value)
  return `${amount / 100n}.${String(amount % 100n).padStart(2, '0')}`
}

export function money(value: string | bigint) {
  const [whole, fraction] = dollarsInput(value).split('.')
  return `$${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${fraction}`
}

export function weightedCents(value: string | bigint, probability: number) {
  if (!Number.isInteger(probability) || probability < 0 || probability > 100) throw new Error('Invalid probability')
  return (cents(value) * BigInt(probability) + 50n) / 100n
}

export function totals(deals: readonly { value_cents: string; probability: number }[]) {
  return {
    count: deals.length,
    value_cents: deals.reduce((sum, deal) => sum + cents(deal.value_cents), 0n).toString(),
    expected_revenue_cents: deals.reduce((sum, deal) => sum + weightedCents(deal.value_cents, deal.probability), 0n).toString(),
  }
}

export function chartDollars(value: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 }).format(value)
}
