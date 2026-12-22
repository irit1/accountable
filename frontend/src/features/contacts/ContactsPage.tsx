import type { Contact } from '../../api/types'
import { useContacts } from '../../api/queries'
import { PageHeader } from '../../components/PageHeader'
import { RecordLink, summaryLabel } from '../../components/RecordLink'
import { StatusChip } from '../../components/StatusChip'
import { RecordSection } from '../../components/RecordSection'
import type { TableColumn, TableFilter } from '../../components/RecordTable'
import { ContactForm } from './ContactForm'

const statusLabels = { lead: 'Lead', qualified: 'Qualified', customer: 'Customer' }
export const contactColumns: TableColumn<Contact>[] = [
  { id: 'name', label: 'Name', value: row => row.name, cell: row => <RecordLink resource="contacts" record={{ id: row.id, name: row.name, deleted: !!row.deleted_at, is_relevant: true }} /> },
  { id: 'organization', label: 'Organization', value: row => row.organization.name, search: row => summaryLabel(row.organization), cell: row => <RecordLink resource="organizations" record={row.organization} /> },
  { id: 'job_title', label: 'Job title', value: row => row.job_title },
  { id: 'email', label: 'Work email', value: row => row.email },
  { id: 'phone', label: 'Phone', value: row => row.phone },
  { id: 'status', label: 'Status', value: row => statusLabels[row.status], cell: row => <StatusChip kind={row.status}>{statusLabels[row.status]}</StatusChip> },
  { id: 'is_relevant', label: 'Relevance', value: row => row.is_relevant ? 'Relevant' : 'No longer relevant', cell: row => <StatusChip kind="neutral">{row.is_relevant ? 'Relevant' : 'No longer relevant'}</StatusChip> },
]
export const contactFilters: TableFilter<Contact>[] = [
  { key: 'status', label: 'Status', options: [{value: '', label: 'All'}, ...Object.entries(statusLabels).map(([value, label]) => ({value, label}))], match: (row, value) => !value || row.status === value },
  { key: 'relevance', label: 'Relevance', options: [{value: '', label: 'All'}, {value: 'true', label: 'Relevant'}, {value: 'false', label: 'No longer relevant'}], match: (row, value) => !value || String(row.is_relevant) === value },
]

export function ContactSection({ items, organizationId, primary, readOnly, pending, error, retry }: {
  items: Contact[]; organizationId?: number; primary?: boolean; readOnly?: boolean; pending?: boolean; error?: Error | null; retry?: () => void
}) {
  return <RecordSection resource="contacts" name="Contacts" singular="contact" primary={primary} items={items}
    columns={contactColumns} filters={contactFilters} readOnly={readOnly} pending={pending} error={error} retry={retry}
    renderForm={(record, onClose) => <ContactForm record={record} organizationId={organizationId} onClose={onClose} />} />
}

export function ContactsPage() {
  const query = useContacts()
  return <><PageHeader title="Contacts" /><ContactSection items={query.data?.items ?? []} primary pending={query.isPending} error={query.error} retry={() => void query.refetch()} /></>
}
