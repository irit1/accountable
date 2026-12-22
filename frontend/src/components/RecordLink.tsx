import { Link, useLocation } from 'react-router-dom'
import type { ContactSummary, RecordResource, RecordSummary } from '../api/types'

export function summaryLabel(record: RecordSummary | ContactSummary) {
  return `${record.name}${record.deleted ? ' (Deleted)' : ''}${'is_relevant' in record && !record.is_relevant ? ' (No longer relevant)' : ''}`
}

export function RecordLink({ resource, record }: { resource: RecordResource; record: RecordSummary | ContactSummary | null }) {
  const location = useLocation()
  if (!record) return <span className="muted">—</span>
  return (
    <Link className="record-link" to={`/${resource}/${record.id}`} state={{ from: location.pathname + location.search }}>
      {record.name}
      {record.deleted && <span className="neutral-label"> (Deleted)</span>}
      {'is_relevant' in record && !record.is_relevant && <span className="neutral-label"> (No longer relevant)</span>}
    </Link>
  )
}

export function ExternalLink({ url }: { url: string | null }) {
  if (!url) return <span className="muted">—</span>
  try {
    const parsed = new URL(url)
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return <a className="record-link" href={url} target="_blank" rel="noreferrer">{url}</a>
    }
  } catch { /* Display an invalid retained URL as text. */ }
  return <span>{url}</span>
}
