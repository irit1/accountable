import { Columns3 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useDashboard } from '../../api/queries'
import { PageHeader } from '../../components/PageHeader'
import { QueryContent } from '../../components/QueryState'
import { OpenTotals } from './OpenTotals'
import { RevenueChart } from './RevenueChart'
import { WinsChart } from './WinsChart'
import { SalesFunnel } from './SalesFunnel'
import { FollowUps } from './FollowUps'
import { RecentActivity } from './RecentActivity'

export function DashboardPage() {
  const query = useDashboard()
  return <>
    <PageHeader title="Dashboard" today={query.data?.today}>
      <Link to="/pipeline" className="primary"><Columns3 size={17} aria-hidden /> View pipeline</Link>
    </PageHeader>
    <QueryContent query={query}>{dashboard => <div className="dashboard-grid">
      <OpenTotals totals={dashboard.open_totals} />
      <RevenueChart months={dashboard.months} today={dashboard.today} />
      <WinsChart months={dashboard.months} today={dashboard.today} />
      <SalesFunnel rows={dashboard.funnel} />
      <FollowUps tasks={dashboard.follow_ups} />
      <RecentActivity activities={dashboard.recent_activity} />
    </div>}</QueryContent>
  </>
}
