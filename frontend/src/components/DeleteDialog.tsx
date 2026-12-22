import * as AlertDialog from '@radix-ui/react-alert-dialog'
import { useRef } from 'react'
import { useDelete, useDeleteImpact } from '../api/queries'
import type { Resource } from '../api/types'
import { QueryState } from './QueryState'

function counted(count: number | undefined, singular: string, plural = singular + 's') {
  return `${count ?? 0} ${count === 1 ? singular : plural}`
}

export function DeleteDialog({ resource, id, label, onClose, onDeleted }: {
  resource: Resource; id: number; label: string; onClose: () => void; onDeleted?: () => void
}) {
  const priorFocus = useRef<HTMLElement | null>(null)
  const confirming = useRef(false)
  const query = useDeleteImpact(resource, id)
  const mutation = useDelete(resource, id)
  function close() {
    if (mutation.isPending || confirming.current) return
    const element = priorFocus.current
    onClose()
    requestAnimationFrame(() => element?.isConnected && element.focus())
  }
  async function confirm() {
    if (confirming.current) return
    confirming.current = true
    try {
      await mutation.mutateAsync()
      onClose()
      onDeleted?.()
    } catch { /* The mutation error remains visible. */ }
    finally { confirming.current = false }
  }
  const impact = query.data
  return <AlertDialog.Root open onOpenChange={open => { if (!open) close() }}>
    <AlertDialog.Portal>
      <AlertDialog.Overlay className="dialog-overlay" />
      <AlertDialog.Content className="dialog delete-dialog" onOpenAutoFocus={() => { priorFocus.current = document.activeElement as HTMLElement }} onCloseAutoFocus={event => { event.preventDefault(); priorFocus.current?.focus() }}>
        <AlertDialog.Title>Delete {label}?</AlertDialog.Title>
        <AlertDialog.Description className="muted">The record will leave active views. Its saved details and history will be retained.</AlertDialog.Description>
        <QueryState pending={query.isPending} error={query.error} retry={() => void query.refetch()} />
        {impact && <div className="impact">
          <strong>{impact.label}</strong>
          {resource === 'organizations' && <p>{counted(impact.contacts_count, 'active contact')} and {counted(impact.deals_count, 'active deal')} will remain available with a Deleted organization link.</p>}
          {resource === 'contacts' && <p>{counted(impact.deals_count, 'active deal')} and {counted(impact.activities_count, 'active activity', 'active activities')} will keep their links. Outstanding follow-ups remain available.</p>}
          {resource === 'deals' && <p>{counted(impact.activities_count, 'active activity', 'active activities')} and {counted(impact.outstanding_tasks_count, 'outstanding task')} will remain. This deal leaves the Pipeline and Dashboard totals.</p>}
          {resource === 'activities' && <p>This {impact.type?.replace('_', ' ')} remains in linked timelines marked Deleted. It leaves recent activity{impact.outstanding ? ' and outstanding follow-ups' : ''}.</p>}
        </div>}
        {mutation.error && <p role="alert" className="field-error">{mutation.error.message}</p>}
        <div className="dialog-actions">
          <AlertDialog.Cancel asChild><button type="button" className="secondary" disabled={mutation.isPending}>Cancel</button></AlertDialog.Cancel>
          <button type="button" className="danger-button" onClick={() => void confirm()} disabled={!impact || mutation.isPending || !!query.error}>{mutation.isPending ? 'Deleting…' : 'Delete'}</button>
        </div>
      </AlertDialog.Content>
    </AlertDialog.Portal>
  </AlertDialog.Root>
}
