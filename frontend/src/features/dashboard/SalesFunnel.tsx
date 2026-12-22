import type { CSSProperties } from 'react'
import type { FunnelEntry } from '../../api/types'
import { cents, money } from '../../lib/money'
import { stageColor, stageLabel } from '../../lib/stages'

export function funnelRatios(rows: FunnelEntry[]) {
  const maximum = rows.reduce((max, row) => cents(row.value_cents) > max ? cents(row.value_cents) : max, 0n)
  return rows.map(row => maximum === 0n ? 0 : Number(cents(row.value_cents) * 10000n / maximum) / 100)
}

export function SalesFunnel({ rows }: { rows: FunnelEntry[] }) {
  const ratios = funnelRatios(rows)
  return <section className="panel funnel-panel">
    <div className="panel-heading"><div><h2>Sales funnel</h2><p>Value reaching each stage</p></div></div>
    <ol className="funnel-shape" aria-label="Historical cumulative deal value">
      {rows.map((entry, index) => {
        const top = ratios[index]
        const bottom = ratios[index+1] ?? top * .83
        const left = (100 - top)/2, right = (100 - bottom)/2
        const inside = (top+bottom)/2 >= (entry.stage === "negotiation" ? 38 : 28)
        const white = entry.stage === 'negotiation' || entry.stage === 'won'
        const style = {
          '--funnel-color': stageColor[entry.stage],
          '--top-left': `${left}%`, '--top-right': `${100-left}%`,
          '--bottom-left': `${right}%`, '--bottom-right': `${100-right}%`,
          '--leader-start': `${100-(left+right)/2}%`,
          '--funnel-ink': inside && white ? '#fff' : 'var(--ink)',
        } as CSSProperties
        const label = `${stageLabel(entry.stage)}, ${entry.count} ${entry.count === 1 ? "deal" : "deals"}, ${money(entry.value_cents)}`
        return <li key={entry.stage} className="funnel-step" style={style} aria-label={label} title={label} data-testid={`funnel-${entry.stage}`}>
          <div className={`funnel-segment${inside ? '' : ' narrow-segment'}`}><span>{stageLabel(entry.stage)}</span></div>
          <strong className="funnel-amount num">{money(entry.value_cents)}</strong>
        </li>
      })}
    </ol>
    {rows.every(row => row.count === 0) && <p className="muted funnel-empty">No deals have reached a stage yet.</p>}
  </section>
}
