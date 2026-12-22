import { useParams } from 'react-router-dom'
import { useIsMutating } from '@tanstack/react-query'
import { dealMoveKey, useDeal } from '../../api/queries'
import { BackLink, MissingRecord, PageHeader } from '../../components/PageHeader'
import { QueryContent } from '../../components/QueryState'
import { DetailActions } from '../../components/DetailActions'
import { RecordLink } from '../../components/RecordLink'
import { StageChip, StatusChip } from '../../components/StatusChip'
import { DealForm } from './DealForm'
import { ActivityTimeline } from '../activities/ActivityTimeline'
import { formatDate } from '../../lib/dates'
import { money } from '../../lib/money'
import { isClosed } from '../../lib/stages'
import { closeDate, isOverdue } from './DealsPage'

export function DealDetailPage() {
  const id = Number(useParams().id)
  const query = useDeal(id)
  const moving = useIsMutating({ mutationKey: dealMoveKey }) > 0
  return <><BackLink resource="deals" label="Back to Deals" />
    <QueryContent query={query} missing={<MissingRecord resource="deals" label="Deals" />}>{data => {
      const row = data.record
      const deleted = !!row.deleted_at
      return <>
        <PageHeader title={row.name}><DetailActions resource="deals" singular="deal" id={row.id} deleted={deleted} disabled={moving || query.isFetching}
          renderForm={onClose => <DealForm record={row} onClose={onClose} />} /></PageHeader>
        <section className="panel record-details">
          <dl><div><dt>Organization</dt><dd><RecordLink resource="organizations" record={row.organization} /></dd></div>
            <div><dt>Main contact</dt><dd><RecordLink resource="contacts" record={row.main_contact} /></dd></div>
            <div><dt>Stage</dt><dd><StageChip stage={row.stage} /></dd></div>
            <div><dt>Value</dt><dd className="num deal-detail-value">{money(row.value_cents)}</dd></div>
            <div><dt>Probability</dt><dd className="num">{row.probability}%</dd></div>
            <div><dt>{isClosed(row.stage) ? 'Actual close date' : 'Expected close date'}</dt><dd><time>{formatDate(closeDate(row))}</time> {isOverdue(row, data.today) && <StatusChip kind="overdue">Overdue</StatusChip>}</dd></div>
          </dl>
        </section>
        <ActivityTimeline timeline={data.timeline} source={{ deal_id: id }} active={!deleted} today={data.today} />
      </>
    }}</QueryContent>
  </>
}
