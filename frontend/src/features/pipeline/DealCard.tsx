import { memo } from 'react'
import { useDraggable } from '@dnd-kit/core'
import { GripVertical } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import type { Deal } from '../../api/types'
import { StatusChip } from '../../components/StatusChip'
import { formatDate } from '../../lib/dates'
import { money } from '../../lib/money'
import { isClosed } from '../../lib/stages'
import { closeDate, isOverdue } from '../deals/DealsPage'

type CardProps = { deal: Deal; today: string }

function sameCard(first: CardProps, second: CardProps) {
  const a = first.deal, b = second.deal
  return first.today === second.today &&
    a.id === b.id && a.name === b.name && a.stage === b.stage &&
    a.value_cents === b.value_cents && a.probability === b.probability &&
    a.expected_close_date === b.expected_close_date && a.actual_close_date === b.actual_close_date &&
    a.organization.name === b.organization.name && a.organization.deleted === b.organization.deleted
}

const CardContent = memo(function CardContent({ deal, today }: CardProps) {
  return <>
    <strong className="card-amount num">{money(deal.value_cents)}</strong>
    <h3>{deal.name}</h3>
    <p className="card-organization">{deal.organization.name}{deal.organization.deleted && ' (Deleted)'}</p>
    <div className="card-meta">
      <span className="num probability">{deal.probability}%</span>
      <span className="date-caption">{isClosed(deal.stage) ? 'Actual close' : 'Expected close'}</span>
      <time>{formatDate(closeDate(deal))}</time>
    </div>
    {isOverdue(deal, today) && <StatusChip kind="overdue">Overdue</StatusChip>}
  </>
}, sameCard)

const CardLink = memo(function CardLink({ deal, today }: CardProps) {
  const location = useLocation()
  return <Link to={`/deals/${deal.id}`} state={{ from: location.pathname }} className="card-detail" aria-label={deal.name}
    draggable={false} onDragStart={event => event.preventDefault()}>
    <CardContent deal={deal} today={today} />
  </Link>
}, sameCard)

export const DealCard = memo(function DealCard({ deal, today, disabled }: { deal: Deal; today: string; disabled?: boolean }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useDraggable({
    id: `deal-${deal.id}`, data: { deal }, disabled,
  })
  return <article ref={setNodeRef} className={`deal-card${isOverdue(deal, today) ? ' late' : ''}${isDragging ? ' dragging-source' : ''}`} data-testid={`deal-card-${deal.id}`}>
    <CardLink deal={deal} today={today} />
    <button ref={setActivatorNodeRef} type="button" className="drag-handle icon-button" {...listeners} {...attributes}
      aria-label={`Drag ${deal.name}`} disabled={disabled}><GripVertical size={18} aria-hidden /></button>
  </article>
}, (first, second) => first.disabled === second.disabled && sameCard(first, second))

export function DragCard({ deal, today }: CardProps) {
  return <article className={`deal-card overlay-card${isOverdue(deal, today) ? ' late' : ''}`}><CardContent deal={deal} today={today} /></article>
}
