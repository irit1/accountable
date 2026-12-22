import { useState } from 'react'
import type { ReactNode } from 'react'
import type { RecordResource } from '../api/types'
import { useNavigate } from 'react-router-dom'
import { DeleteDialog } from './DeleteDialog'
import { StatusChip } from './StatusChip'

export function DetailActions({ resource, singular, id, deleted, disabled, renderForm }: {
  resource: RecordResource; singular: string; id: number; deleted: boolean; disabled?: boolean; renderForm: (onClose: () => void) => ReactNode
}) {
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const navigate = useNavigate()
  if (deleted) return <StatusChip kind="neutral">Deleted</StatusChip>
  return <>
    <button className="primary" type="button" disabled={disabled} onClick={() => setEditing(true)}>Edit {singular}</button>
    <button className="secondary danger" type="button" disabled={disabled} onClick={() => setDeleting(true)}>Delete {singular}</button>
    {editing && renderForm(() => setEditing(false))}
    {deleting && <DeleteDialog resource={resource} id={id} label={singular} onClose={() => setDeleting(false)}
      onDeleted={() => navigate(`/${resource}${sessionStorage.getItem(`accountable-list-${resource}`) ?? ''}`)} />}
  </>
}
