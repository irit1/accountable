import type { Organization } from '../../api/types'
import { useOrganizations } from '../../api/queries'
import { ExternalLink, RecordLink } from '../../components/RecordLink'
import { RecordSection } from '../../components/RecordSection'
import type { TableColumn } from '../../components/RecordTable'
import { PageHeader } from '../../components/PageHeader'
import { OrganizationForm } from './OrganizationForm'

export const organizationColumns: TableColumn<Organization>[] = [
  { id: 'name', label: 'Name', value: row => row.name, cell: row => <RecordLink resource="organizations" record={{ id: row.id, name: row.name, deleted: !!row.deleted_at }} /> },
  { id: 'website', label: 'Website', value: row => row.website, cell: row => <ExternalLink url={row.website} /> },
  { id: 'industry', label: 'Industry', value: row => row.industry },
  { id: 'contacts', label: 'Contacts', value: row => row.contacts_count, numeric: true },
  { id: 'deals', label: 'Deals', value: row => row.deals_count, numeric: true },
]

export function OrganizationsPage() {
  const query = useOrganizations()
  return <>
    <PageHeader title="Organizations" />
    <RecordSection resource="organizations" name="Organizations" singular="organization" primary items={query.data?.items ?? []}
      columns={organizationColumns} pending={query.isPending} error={query.error} retry={() => void query.refetch()}
      renderForm={(record, onClose) => <OrganizationForm record={record} onClose={onClose} />} />
  </>
}
