import type { Deal } from '../../api/types'
import { useDeals } from '../../api/queries'
import { PageHeader } from '../../components/PageHeader'
import { RecordLink, summaryLabel } from '../../components/RecordLink'
import { StageChip, StatusChip } from '../../components/StatusChip'
import { RecordSection } from '../../components/RecordSection'
import type { TableColumn } from '../../components/RecordTable'
import { cents, money } from '../../lib/money'
import { formatDate, localDate } from '../../lib/dates'
import { isClosed, stageLabel } from '../../lib/stages'
import { DealForm } from './DealForm'
import type { DealContext } from './DealForm'

export function closeDate(row: Deal) { return isClosed(row.stage) ? row.actual_close_date : row.expected_close_date }
export function isOverdue(row: Deal, today: string) { return !isClosed(row.stage) && !!row.expected_close_date && row.expected_close_date < today }

export function dealColumns(today: string): TableColumn<Deal>[] {
  return [
    { id: 'name', label: 'Name', value: row => row.name, cell: row => <RecordLink resource="deals" record={{ id: row.id, name: row.name, deleted: !!row.deleted_at }} /> },
    { id: 'organization', label: 'Organization', value: row => row.organization.name, search: row => summaryLabel(row.organization), cell: row => <RecordLink resource="organizations" record={row.organization} /> },
    { id: 'main_contact', label: 'Main contact', value: row => row.main_contact?.name, search: row => row.main_contact ? summaryLabel(row.main_contact) : '', cell: row => <RecordLink resource="contacts" record={row.main_contact} /> },
    { id: 'stage', label: 'Stage', value: row => stageLabel(row.stage), cell: row => <StageChip stage={row.stage} /> },
    { id: 'value', label: 'Value', value: row => cents(row.value_cents), search: row => money(row.value_cents), numeric: true, cell: row => money(row.value_cents) },
    { id: 'probability', label: 'Probability', value: row => row.probability, search: row => `${row.probability}%`, numeric: true, cell: row => `${row.probability}%` },
    { id: 'close_date', label: 'Close date', value: closeDate, search: row => formatDate(closeDate(row)) + (isOverdue(row, today) ? ' Overdue' : ''), numeric: true,
      cell: row => <><time>{formatDate(closeDate(row))}</time>{isOverdue(row, today) && <StatusChip kind="overdue">Overdue</StatusChip>}</> },
  ]
}

export function DealSection({ items, context, today, primary, readOnly, canAdd = true, pending, error, retry }: {
  items: Deal[]; context?: DealContext; today: string; primary?: boolean; readOnly?: boolean; canAdd?: boolean
  pending?: boolean; error?: Error | null; retry?: () => void
}) {
  return <RecordSection resource="deals" name="Deals" singular="deal" primary={primary} items={items} columns={dealColumns(today)}
    readOnly={readOnly} canAdd={canAdd} pending={pending} error={error} retry={retry}
    defaultSort={{ id: 'created_at', desc: true }} extraSort={{ created_at: row => row.created_at }}
    renderForm={(record, onClose) => <DealForm record={record} context={context} onClose={onClose} />} />
}

export function DealsPage() {
  const query = useDeals()
  return <><PageHeader title="Deals" /><DealSection items={query.data?.items ?? []} today={query.data?.today ?? localDate()} primary pending={query.isPending} error={query.error} retry={() => void query.refetch()} /></>
}
