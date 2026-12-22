import { Fragment, memo } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { Plus } from 'lucide-react'
import type { PipelineColumn, Stage } from '../../api/types'
import { money } from '../../lib/money'
import { stageColor, stageLabel } from '../../lib/stages'
import { DealCard } from './DealCard'
import { slotId } from './move'
import type { Slot } from './move'

function slotElement(slot: Slot, highlighted: boolean, empty = false) {
  const id = slotId(slot)
  return <div id={id} data-testid={id} data-slot-index={slot.index} className={`drop-slot${highlighted ? ' selected-slot' : ''}${empty ? ' empty-slot' : ''}`} aria-hidden="true">
    {empty && 'Drop a deal here'}
  </div>
}

const ColumnCards = memo(function ColumnCards({ column, today, activeId, selectedIndex, disabled, register }: {
  column: PipelineColumn; today: string; activeId: number | null; selectedIndex: number | null;
  disabled: boolean; register: (node: HTMLElement | null) => void
}) {
  let index = 0
  return <div className="column-cards">
    <div ref={register} className="column-drop-area">
      {column.items.map(deal => {
        const moving = deal.id === activeId
        const slot = { stage: column.stage, index }
        if (!moving) index += 1
        return <Fragment key={deal.id}>
          {!moving && slotElement(slot, selectedIndex === slot.index)}
          <DealCard deal={deal} today={today} disabled={disabled} />
        </Fragment>
      })}
      {slotElement({ stage: column.stage, index }, selectedIndex === index, index === 0)}
    </div>
  </div>
})

export const StageColumn = memo(function StageColumn({ column, today, onAdd, activeId, dragging, selectedIndex, disabled }: {
  column: PipelineColumn; today: string; onAdd: (stage: Stage) => void; activeId: number | null;
  dragging: boolean; selectedIndex: number | null; disabled: boolean
}) {
  const { setNodeRef } = useDroppable({ id: `column-${column.stage}`, data: { stage: column.stage }, disabled: !dragging })
  const label = stageLabel(column.stage)
  return <section className="stage-column" aria-label={label} data-testid={`column-${column.stage}`}>
    <header className="column-header">
      <div className={`stage-banner stage-${column.stage}`} style={{ backgroundColor: stageColor[column.stage] }}>
        <h2>{label}</h2><span className="stage-count num">{column.count}</span>
      </div>
      <div className="column-values">
        <div><span>{column.expected_revenue_cents === null ? 'Closed value' : 'Value'}</span><strong className="num">{money(column.value_cents)}</strong></div>
        {column.expected_revenue_cents !== null ? <div><span>Expected revenue</span><strong className="num">{money(column.expected_revenue_cents)}</strong></div> : <div className="closed-spacer" />}
      </div>
      <button className="add-stage" type="button" aria-label={`Add deal in ${label}`} onClick={() => onAdd(column.stage)} disabled={disabled || dragging}><Plus size={14} /> Add deal</button>
    </header>
    <ColumnCards column={column} today={today} activeId={activeId} selectedIndex={selectedIndex} disabled={disabled} register={setNodeRef} />
  </section>
})
