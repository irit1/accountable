import type { FollowUp } from '../../api/types'
import { StatusChip } from '../../components/StatusChip'
import { formatDate } from '../../lib/dates'
import { ActivityLinks } from '../activities/ActivityTimeline'
import { FollowUpActions } from '../activities/FollowUpActions'

const labels = { overdue: 'Overdue', due_today: 'Due today', upcoming: 'Upcoming' }

export function FollowUps({ tasks }: { tasks: FollowUp[] }) {
  const count = (status: FollowUp['due_status']) => tasks.filter(task => task.due_status === status).length
  return <section className="panel followups-panel">
    <div className="panel-heading">
      <div><h2>Follow-ups</h2><p><strong className={count('overdue') ? 'danger' : undefined}>{count('overdue')} overdue</strong> / {count('due_today')} due today / {count('upcoming')} upcoming</p></div>
      <span className="dashboard-count num">{tasks.length}</span>
    </div>
    {!tasks.length && <div className="empty-state">No outstanding follow-ups.</div>}
    <div className="followup-list">
      {tasks.map(task => <article key={task.id} className={`task-card task-${task.due_status}`} data-testid={`task-${task.id}`}>
        <div className="task-content">
          <h3>{task.description}</h3>
          <ActivityLinks activity={task} />
        </div>
        <div className="task-meta"><StatusChip kind={task.due_status}>{labels[task.due_status]}</StatusChip><time>{formatDate(task.follow_up_date)}</time></div>
        <FollowUpActions activity={task} />
      </article>)}
    </div>
  </section>
}
