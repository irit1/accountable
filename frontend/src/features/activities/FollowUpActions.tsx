import { useState } from 'react'
import { Check } from 'lucide-react'
import type { Activity } from '../../api/types'
import { useSave } from '../../api/queries'
import { DeleteDialog } from '../../components/DeleteDialog'
import { ActivityForm } from './ActivityForm'

export function FollowUpActions({ activity, showDone = true }: { activity: Activity; showDone?: boolean }) {
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const mutation = useSave<Activity>('activities', activity.id)
  if (activity.deleted_at) return null
  return <div className="activity-actions">
    {showDone && activity.follow_up_date && <button className="secondary small-button" type="button" disabled={mutation.isPending} onClick={() => mutation.mutate({ follow_up_done: !activity.follow_up_done })}>
      <Check size={14} aria-hidden /> {activity.follow_up_done ? 'Mark pending' : 'Mark done'}
    </button>}
    {activity.type !== 'stage_change' && <button className="text-button" type="button" onClick={() => setEditing(true)}>Edit</button>}
    <button className="text-button danger" type="button" onClick={() => setDeleting(true)}>Delete</button>
    {mutation.error && <span role="alert" className="field-error">{mutation.error.message}</span>}
    {editing && <ActivityForm activity={activity} onClose={() => setEditing(false)} />}
    {deleting && <DeleteDialog resource="activities" id={activity.id} label="activity" onClose={() => setDeleting(false)} />}
  </div>
}
