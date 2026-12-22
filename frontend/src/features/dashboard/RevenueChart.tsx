import { Area, AreaChart, CartesianGrid, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { DashboardMonth } from '../../api/types'
import { cents, chartDollars, money } from '../../lib/money'
import { ChartDetails, CurrentMonth, monthLabel } from './ChartDetails'

const axisTick = { fontFamily: 'JetBrains Mono Variable, monospace', fontSize: 12, fill: '#4A6B76' }

export function RevenueChart({ months, today }: { months: DashboardMonth[]; today: string }) {
  const current = today.slice(0, 7)
  const values = months.map(month => ({ ...month, amount: Number(cents(month.won_revenue_cents)) / 100 }))
  const total = months.reduce((sum, month) => sum + cents(month.won_revenue_cents), 0n)
  const currentValue = values.find(month => month.month === current)
  return <section className="panel revenue-panel chart-panel">
    <div className="panel-heading"><div><h2>Revenue won</h2><p>Last 12 months</p></div><strong className="chart-total num">{money(total)}</strong></div>
    <div className="revenue-chart" aria-label="Revenue won over the last 12 months">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={values} margin={{ top: 10, right: 12, bottom: 1, left: 3 }} accessibilityLayer>
          <CartesianGrid vertical={false} stroke="#dce5e7" />
          <XAxis dataKey="month" interval={0} tickFormatter={value => monthLabel(value)} tick={axisTick} tickLine={false} axisLine={false} />
          <YAxis domain={[0, 'auto']} tickFormatter={chartDollars} tick={axisTick} tickLine={false} axisLine={false} width={57} />
          <Tooltip content={({ active, payload }) => {
            const point = payload?.[0]?.payload as DashboardMonth | undefined
            return active && point ? <div className="chart-tooltip"><strong>{monthLabel(point.month, true)}</strong><span className="num">{money(point.won_revenue_cents)}</span></div> : null
          }} />
          <Area type="linear" dataKey="amount" stroke="#073B4C" strokeWidth={2.5} fill="#06D6A0" fillOpacity={.18} dot={{fill:'#073B4C',strokeWidth:0,r:3.5}} activeDot={{r:5}} isAnimationActive={false} />
          {currentValue && <ReferenceDot x={current} y={currentValue.amount} r={5} fill="#06D6A0" stroke="#073B4C" />}
        </AreaChart>
      </ResponsiveContainer>
    </div>
    <div className="chart-footer"><ChartDetails months={months} revenue /><CurrentMonth month={current} /></div>
  </section>
}
