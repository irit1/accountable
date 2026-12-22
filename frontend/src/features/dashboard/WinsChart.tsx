import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { DashboardMonth } from '../../api/types'
import { ChartDetails, CurrentMonth, monthLabel } from './ChartDetails'

const axisTick = { fontFamily: 'JetBrains Mono Variable, monospace', fontSize: 11, fill: '#4A6B76' }

export function WinsChart({ months, today }: { months: DashboardMonth[]; today: string }) {
  const current = today.slice(0, 7)
  return <section className="panel wins-panel chart-panel">
    <div className="panel-heading"><div><h2>Deals won</h2><p>Last 12 months</p></div><strong className="chart-total num">{months.reduce((sum, row) => sum + row.won_count, 0)}</strong></div>
    <div className="wins-chart" aria-label="Monthly deal wins">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={months} margin={{top:8,right:1,bottom:0,left:0}} accessibilityLayer>
          <CartesianGrid vertical={false} stroke="#dce5e7" />
          <XAxis dataKey="month" interval={0} tickFormatter={value => monthLabel(value)} tick={axisTick} tickLine={false} axisLine={false} />
          <YAxis allowDecimals={false} domain={[0, 'auto']} tick={axisTick} tickLine={false} axisLine={false} width={24} />
          <Tooltip content={({active,payload}) => {
            const point = payload?.[0]?.payload as DashboardMonth | undefined
            return active && point ? <div className="chart-tooltip"><strong>{monthLabel(point.month,true)}</strong><span className="num">{point.won_count} deals won</span></div> : null
          }} />
          <Bar dataKey="won_count" fill="#073B4C" radius={[3,3,0,0]} maxBarSize={24} isAnimationActive={false}>
            {months.map(month => <Cell key={month.month} stroke={month.month === current ? '#06D6A0' : undefined} strokeWidth={month.month === current ? 2 : 0} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
    <div className="chart-footer"><ChartDetails months={months} revenue={false} /><CurrentMonth month={current} /></div>
  </section>
}
