import { useOrganization } from '../../api/queries'
import { useParams } from 'react-router-dom'
import { BackLink, MissingRecord, PageHeader } from '../../components/PageHeader'
import { QueryContent } from '../../components/QueryState'
import { DetailActions } from '../../components/DetailActions'
import { ExternalLink } from '../../components/RecordLink'
import { OrganizationForm } from './OrganizationForm'
import { ContactSection } from '../contacts/ContactsPage'
import { DealSection } from '../deals/DealsPage'

export function OrganizationDetailPage() {
  const id = Number(useParams().id)
  const query = useOrganization(id)
  return <><BackLink resource="organizations" label="Back to Organizations" />
    <QueryContent query={query} missing={<MissingRecord resource="organizations" label="Organizations" />}>{data => {
      const row = data.record
      const deleted = !!row.deleted_at
      return <>
        <PageHeader title={row.name}><DetailActions resource="organizations" singular="organization" id={row.id} deleted={deleted}
          renderForm={onClose => <OrganizationForm record={row} onClose={onClose} />} /></PageHeader>
        <section className="panel record-details">
          <dl><div><dt>Website</dt><dd><ExternalLink url={row.website} /></dd></div><div><dt>Industry</dt><dd>{row.industry ?? '—'}</dd></div>
            <div className="full-field"><dt>Notes</dt><dd className="preserve-text">{row.notes ?? '—'}</dd></div></dl>
        </section>
        <ContactSection items={data.contacts} organizationId={id} readOnly={deleted} />
        <DealSection items={data.deals} context={{ organizationId: id }} today={data.today} readOnly={deleted} />
      </>
    }}</QueryContent>
  </>
}
