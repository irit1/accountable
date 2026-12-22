import type { Activity } from '../../api/types'
import { formatOccurrence } from '../../lib/dates'
import { ActivityIcon, ActivityLinks, activityLabel } from '../activities/ActivityTimeline'

export function RecentActivity({ activities }: { activities: Activity[] }) {
  return <section className="panel recent-panel">
    <div className="panel-heading"><div><h2>Recent activity</h2><p>Latest 10 activities</p></div></div>
    {!activities.length && <div className="empty-state">No recent activities.</div>}
    <div className="recent-list">
      {activities.map(activity => <article className="feed-entry" key={activity.id} data-testid={`feed-${activity.id}`}>
        <ActivityIcon type={activity.type} />
        <div className="activity-content">
          <div className="activity-heading"><strong>{activityLabel[activity.type]}</strong><time>{formatOccurrence(activity.occurred_at)}</time></div>
          <p className="activity-description">{activity.description}</p>
          <ActivityLinks activity={activity} />
        </div>
      </article>)}
    </div>
  </section>
}
