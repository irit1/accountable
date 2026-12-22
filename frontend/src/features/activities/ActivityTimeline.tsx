import { useState } from 'react'
import { ArrowRightLeft, Mail, MessageSquare, Phone, Plus } from 'lucide-react'
import type { Activity } from '../../api/types'
import { formatDate, formatOccurrence, dueStatus } from '../../lib/dates'
import { StatusChip } from '../../components/StatusChip'
import { RecordLink } from '../../components/RecordLink'
import { ActivityForm } from './ActivityForm'
import type { ActivitySource } from './ActivityForm'
import { FollowUpActions } from './FollowUpActions'

export const activityLabel = { note: 'Note', call: 'Call', email: 'Email', stage_change: 'Stage change' }
const activityIcons = { note: MessageSquare, call: Phone, email: Mail, stage_change: ArrowRightLeft }

export function ActivityIcon({ type }: { type: Activity['type'] }) {
  const Icon = activityIcons[type]
  return <span className={`activity-icon activity-${type}`}><Icon size={16} aria-hidden /></span>
}

export function ActivityLinks({ activity }: { activity: Activity }) {
  return <div className="activity-links">
    {activity.deal && <RecordLink resource="deals" record={activity.deal} />}
    {activity.deal && activity.contact && <span className="muted"> / </span>}
    {activity.contact && <RecordLink resource="contacts" record={activity.contact} />}
  </div>
}

export function ActivityTimeline({ timeline, source, active, today }: { timeline: Activity[]; source: ActivitySource; active: boolean; today: string }) {
  const [logging, setLogging] = useState(false)
  return <section className="panel timeline">
    <div className="section-heading"><h2>Activity timeline</h2>{active && <button className="primary" type="button" onClick={() => setLogging(true)}><Plus size={16} /> Log activity</button>}</div>
    {!timeline.length && <p className="empty-state">No activities yet.{active && ' Log an activity to start the history.'}</p>}
    <div className="timeline-list">
      {timeline.map(activity => <article key={activity.id} className={`timeline-entry${activity.deleted_at ? ' retained' : ''}`}>
        <ActivityIcon type={activity.type} />
        <div className="activity-content">
          <div className="activity-heading"><strong>{activityLabel[activity.type]}</strong><time>{formatOccurrence(activity.occurred_at)}</time>{activity.deleted_at && <StatusChip kind="neutral">Deleted</StatusChip>}</div>
          <p className="activity-description">{activity.description}</p>
          <ActivityLinks activity={activity} />
          {activity.follow_up_date && <div className="task-meta">
            <span>Follow-up <time>{formatDate(activity.follow_up_date)}</time></span>
            {activity.follow_up_done ? <StatusChip kind="done">Done</StatusChip>
              : <StatusChip kind={dueStatus(activity.follow_up_date, today)}>{({ overdue: 'Overdue', due_today: 'Due today', upcoming: 'Upcoming' })[dueStatus(activity.follow_up_date, today)]}</StatusChip>}
          </div>}
          <FollowUpActions activity={activity} />
        </div>
      </article>)}
    </div>
    {logging && <ActivityForm activity={null} source={source} onClose={() => setLogging(false)} />}
  </section>
}
