import type { OpenTotals as Totals } from '../../api/types'
import { money } from '../../lib/money'

export function OpenTotals({ totals }: { totals: Totals }) {
  return <div className="summary-cards">
    <section className="metric metric-open">
      <h2>Open pipeline</h2>
      <strong className="metric-number num" data-testid="dashboard-value">{money(totals.value_cents)}</strong>
      <p>{totals.count} open deals</p>
    </section>
    <section className="metric">
      <h2>Expected revenue</h2>
      <strong className="metric-number num" data-testid="dashboard-expected">{money(totals.expected_revenue_cents)}</strong>
      <p>Weighted by deal probability</p>
    </section>
  </div>
}
