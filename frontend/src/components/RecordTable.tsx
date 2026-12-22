import type { ReactNode } from 'react'
import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowDown, ArrowUp, ArrowUpDown, Plus, Search } from 'lucide-react'
import { flexRender, getCoreRowModel, useReactTable } from '@tanstack/react-table'
import type { ColumnDef } from '@tanstack/react-table'
import { compareValues } from '../lib/sort'
import type { SortValue } from '../lib/sort'
import { QueryState } from './QueryState'

export interface TableRecord { id: number }
const noFilters: TableFilter<never>[] = []
export interface TableColumn<T> {
  id: string
  label: string
  value: (record: T) => SortValue
  cell?: (record: T) => ReactNode
  search?: (record: T) => string
  numeric?: boolean
}
export interface TableFilter<T> {
  key: string
  label: string
  options: { value: string; label: string }[]
  match: (row: T, value: string) => boolean
}
interface Props<T extends TableRecord> {
  items: T[]
  columns: TableColumn<T>[]
  name: string
  singular: string
  scope: string
  primary?: boolean
  defaultSort?: { id: string; desc: boolean }
  extraSort?: Record<string, (record: T) => SortValue>
  filters?: TableFilter<T>[]
  pending?: boolean
  error?: Error | null
  retry?: () => void
  onAdd?: () => void
  onEdit?: (row: T) => void
  onDelete?: (row: T) => void
}

export function RecordTable<T extends TableRecord>({
  items, columns, name, singular, scope, primary = false, defaultSort = { id: 'name', desc: false },
  extraSort, filters = noFilters as TableFilter<T>[], pending, error, retry, onAdd, onEdit, onDelete,
}: Props<T>) {
  const [params, setParams] = useSearchParams()
  const key = (name: string) => primary ? name : `${scope}-${name}`
  const query = params.get(key('q')) ?? ''
  const selectedSort = params.get(key('sort')) ?? defaultSort.id
  const desc = (params.get(key('direction')) ?? (defaultSort.desc ? 'desc' : 'asc')) === 'desc'
  const valueForSort = columns.find(column => column.id === selectedSort)?.value ?? extraSort?.[selectedSort] ?? columns[0].value
  const change = (updates: Record<string, string>) => {
    const next = new URLSearchParams(params)
    for (const [name, value] of Object.entries(updates)) {
      if (value) next.set(key(name), value); else next.delete(key(name))
    }
    if (primary) sessionStorage.setItem(`accountable-list-${scope}`, next.size ? `?${next.toString()}` : '')
    setParams(next, { replace: true })
  }
  const normalized = query.trim().toLocaleLowerCase()
  const rows = useMemo(() => items.filter(row =>
    filters.every(filter => filter.match(row, params.get(primary ? filter.key : scope + '-' + filter.key) ?? '')) &&
    (!normalized || columns.some(column => String(column.search ? column.search(row) : column.value(row) ?? '').toLocaleLowerCase().includes(normalized))),
  ).sort((a, b) => compareValues(valueForSort(a), valueForSort(b), desc, a.id, b.id)),
  [items, filters, params, primary, scope, normalized, columns, valueForSort, desc])
  const tableColumns = useMemo<ColumnDef<T>[]>(() => [
    ...columns.map(column => ({
      id: column.id,
      header: column.label,
      cell: ({ row }: { row: { original: T } }) => column.cell ? column.cell(row.original) : String(column.value(row.original) ?? '—'),
      meta: { numeric: column.numeric },
    })),
    ...(onEdit || onDelete ? [{
      id: 'actions', header: 'Actions',
      cell: ({ row }: { row: { original: T } }) => <div className="row-actions">
        {onEdit && <button className="text-button" type="button" onClick={() => onEdit(row.original)} aria-label={`Edit ${String(columns[0].value(row.original))}`}>Edit</button>}
        {onDelete && <button className="text-button danger" type="button" onClick={() => onDelete(row.original)} aria-label={`Delete ${String(columns[0].value(row.original))}`}>Delete</button>}
      </div>,
    }] : []),
  ], [columns, onEdit, onDelete])
  const table = useReactTable({ data: rows, columns: tableColumns, getCoreRowModel: getCoreRowModel(), getRowId: row => String(row.id), manualSorting: true, autoResetAll: false })
  return <section className="panel table-panel" aria-label={name}>
    {!primary && <h2>{name}</h2>}
    <div className="table-toolbar">
      <label className="search-field"><Search size={16} aria-hidden /><input aria-label={`Search ${name.toLowerCase()}`} placeholder={`Search ${name.toLowerCase()}`} value={query} onChange={event => change({ q: event.target.value })} /></label>
      {filters.map(filter => <label className="filter-field" key={filter.key}>{filter.label}<select aria-label={filter.label} value={params.get(key(filter.key)) ?? ''} onChange={event => change({ [filter.key]: event.target.value })}>{filter.options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>)}
      {onAdd && <button className="primary add-record" type="button" onClick={onAdd}><Plus size={17} aria-hidden /> Add {singular}</button>}
    </div>
    <QueryState pending={pending} error={error} stale={items.length > 0} retry={retry} />
    <div className="table-scroll">
      <table>
        <thead>{table.getHeaderGroups().map(group => <tr key={group.id}>{group.headers.map(header => {
          const action = header.column.id === 'actions'
          const active = selectedSort === header.column.id
          const Icon = active ? desc ? ArrowDown : ArrowUp : ArrowUpDown
          return <th key={header.id} scope="col" aria-sort={action ? undefined : active ? desc ? 'descending' : 'ascending' : 'none'} className={action ? 'action-cell' : (header.column.columnDef.meta as { numeric?: boolean } | undefined)?.numeric ? 'numeric' : undefined}>
            {action ? 'Actions' : <button type="button" className="sort-heading" onClick={() => change({ sort: header.column.id, direction: active && !desc ? 'desc' : 'asc' })}>
              {flexRender(header.column.columnDef.header, header.getContext())} <Icon size={13} aria-hidden />
            </button>}
          </th>
        })}</tr>)}</thead>
        <tbody>{table.getRowModel().rows.map(row => <tr key={row.id}>{row.getVisibleCells().map(cell => <td key={cell.id} className={cell.column.id === 'actions' ? 'action-cell' : (cell.column.columnDef.meta as { numeric?: boolean } | undefined)?.numeric ? 'numeric' : undefined}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>)}</tr>)}</tbody>
      </table>
    </div>
    {!pending && !error && rows.length === 0 && <div className="empty-state">
      <p>{items.length === 0 ? `No ${name.toLowerCase()} yet.` : 'No records match your search or filters.'}</p>
      {items.length > 0 && <button className="secondary" onClick={() => change({ q: '', ...Object.fromEntries(filters.map(filter => [filter.key, ''])) })}>Reset search and filters</button>}
    </div>}
  </section>
}
