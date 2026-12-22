import { useState } from 'react'
import type { ReactNode } from 'react'
import type { RecordMeta, RecordResource } from '../api/types'
import { DeleteDialog } from './DeleteDialog'
import { RecordTable } from './RecordTable'
import type { TableColumn, TableFilter } from './RecordTable'
import type { SortValue } from '../lib/sort'

export type NamedRecord = RecordMeta & { name: string }

export function RecordSection<T extends NamedRecord>({ resource, name, singular, items, columns, renderForm, primary, readOnly, canAdd = true, filters, defaultSort, extraSort, pending, error, retry }: {
  resource: RecordResource; name: string; singular: string; items: T[]; columns: TableColumn<T>[]
  renderForm: (record: T | null, onClose: () => void) => ReactNode; primary?: boolean; readOnly?: boolean; canAdd?: boolean
  filters?: TableFilter<T>[]; defaultSort?: { id: string; desc: boolean }; extraSort?: Record<string, (record: T) => SortValue>
  pending?: boolean; error?: Error | null; retry?: () => void
}) {
  const [form, setForm] = useState<{ record: T | null } | null>(null)
  const [deleting, setDeleting] = useState<T | null>(null)
  return <>
    <RecordTable items={items} columns={columns} name={name} singular={singular} scope={resource} primary={primary}
      filters={filters} defaultSort={defaultSort} extraSort={extraSort} pending={pending} error={error} retry={retry}
      onAdd={!readOnly && canAdd ? () => setForm({ record: null }) : undefined}
      onEdit={!readOnly ? row => setForm({ record: row }) : undefined}
      onDelete={!readOnly ? setDeleting : undefined} />
    {form && renderForm(form.record, () => setForm(null))}
    {deleting && <DeleteDialog resource={resource} id={deleting.id} label={singular} onClose={() => setDeleting(null)} />}
  </>
}
