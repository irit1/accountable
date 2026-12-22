import type { DashboardMonth } from '../../api/types'
import { money } from '../../lib/money'

export function monthLabel(month: string, full = false) {
  const [year, value] = month.split('-').map(Number)
  const date = new Date(year, value - 1, 1)
  return new Intl.DateTimeFormat('en-US', full ? { month: 'long', year: 'numeric' } : { month: 'short' }).format(date)
}

export function ChartDetails({ months, revenue }: { months: DashboardMonth[]; revenue: boolean }) {
  const title = revenue ? 'Monthly revenue values' : 'Monthly win counts'
  return <details className="chart-details">
    <summary>{title}</summary>
    <table aria-label={title}>
      <thead><tr><th>Month</th><th className="numeric">{revenue ? 'Revenue' : 'Deals won'}</th></tr></thead>
      <tbody>{months.map(month => <tr key={month.month}><td>{monthLabel(month.month, true)}</td>
        <td className="numeric">{revenue ? money(month.won_revenue_cents) : month.won_count}</td></tr>)}</tbody>
    </table>
  </details>
}

export function CurrentMonth({ month }: { month: string }) {
  return <span className="current-month"><span className="period-dot" /> {monthLabel(month)} in progress</span>
}
