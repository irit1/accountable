import { useParams } from 'react-router-dom'
import { useContact } from '../../api/queries'
import { BackLink, MissingRecord, PageHeader } from '../../components/PageHeader'
import { QueryContent } from '../../components/QueryState'
import { DetailActions } from '../../components/DetailActions'
import { RecordLink } from '../../components/RecordLink'
import { StatusChip } from '../../components/StatusChip'
import { ContactForm } from './ContactForm'
import { DealSection } from '../deals/DealsPage'
import { ActivityTimeline } from '../activities/ActivityTimeline'

export function ContactDetailPage() {
  const id = Number(useParams().id)
  const query = useContact(id)
  return <><BackLink resource="contacts" label="Back to Contacts" />
    <QueryContent query={query} missing={<MissingRecord resource="contacts" label="Contacts" />}>{data => {
      const row = data.record
      const deleted = !!row.deleted_at
      return <>
        <PageHeader title={row.name}><DetailActions resource="contacts" singular="contact" id={row.id} deleted={deleted}
          renderForm={onClose => <ContactForm record={row} onClose={onClose} />} /></PageHeader>
        <section className="panel record-details">
          <dl><div><dt>Organization</dt><dd><RecordLink resource="organizations" record={row.organization} /></dd></div>
            <div><dt>Job title</dt><dd>{row.job_title ?? '—'}</dd></div><div><dt>Work email</dt><dd>{row.email ?? '—'}</dd></div>
            <div><dt>Phone</dt><dd>{row.phone ?? '—'}</dd></div>
            <div><dt>Status</dt><dd><StatusChip kind={row.status}>{row.status[0].toUpperCase() + row.status.slice(1)}</StatusChip></dd></div>
            <div><dt>Relevance</dt><dd><StatusChip kind="neutral">{row.is_relevant ? 'Relevant' : 'No longer relevant'}</StatusChip></dd></div>
          </dl>
        </section>
        {!deleted && row.organization.deleted && <p className="panel muted">Reassign this contact to an active organization before adding a deal.</p>}
        <DealSection items={data.deals} today={data.today} context={{ organizationId: row.organization_id, contactId: row.is_relevant ? row.id : undefined }}
          readOnly={deleted} canAdd={!row.organization.deleted} />
        <ActivityTimeline timeline={data.timeline} source={{ contact_id: id }} active={!deleted} today={data.today} />
      </>
    }}</QueryContent>
  </>
}
