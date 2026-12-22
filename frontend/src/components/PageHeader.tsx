import type { ReactNode } from 'react'
import { ArrowLeft, CalendarDays } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { formatDate } from '../lib/dates'

export function PageHeader({ title, today, children }: { title: string; today?: string; children?: ReactNode }) {
  return <header className="page-header">
    <div><h1>{title}</h1>{today && <time className="asof" dateTime={today}><CalendarDays size={14} aria-hidden /> {formatDate(today)}</time>}</div>
    {children && <div className="header-actions">{children}</div>}
  </header>
}

export function BackLink({ resource, label }: { resource: string; label: string }) {
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from
  const destination = from && from.startsWith('/') && !from.startsWith('//') && from !== location.pathname
    ? from : `/${resource}${sessionStorage.getItem(`accountable-list-${resource}`) ?? ''}`
  const parent = destination.split('?')[0] === `/${resource}`
  return <Link className="back-link" to={destination}><ArrowLeft size={16} aria-hidden /> {parent ? label : 'Back'}</Link>
}

export function MissingRecord({ resource, label }: { resource: string; label: string }) {
  return <section className="panel"><h2>Record not found</h2><p>This record could not be found.</p><BackLink resource={resource} label={label} /></section>
}
