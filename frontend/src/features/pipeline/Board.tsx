import { useRef, useState } from 'react'
import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import type { CollisionDetection, DragEndEvent, DragStartEvent, KeyboardCoordinateGetter } from '@dnd-kit/core'
import type { Deal, Pipeline, Stage } from '../../api/types'
import { stageLabel } from '../../lib/stages'
import { DragCard } from './DealCard'
import { StageColumn } from './StageColumn'
import { keyboardSlot, slotId } from './move'
import type { Slot } from './move'

/** One drop target per scrollable column. Its visible insertion slots are ordinary
 * DOM elements, so moving a pointer doesn't register or remeasure every card. */
function nearestSlot(area: HTMLElement, stage: Stage, y: number): Slot | null {
  const body = area.parentElement!
  const bodyRect = body.getBoundingClientRect()
  const origin = area.getBoundingClientRect().top
  let nearest: Slot | null = null
  let distance = Number.POSITIVE_INFINITY
  for (const element of area.querySelectorAll<HTMLElement>('[data-slot-index]')) {
    const top = origin + element.offsetTop
    const height = element.offsetHeight
    if (top + height < bodyRect.top || top > bodyRect.bottom) continue
    const nextDistance = Math.abs(y - (top + height / 2))
    if (nextDistance < distance) {
      nearest = { stage, index: Number(element.dataset.slotIndex) }
      distance = nextDistance
    }
  }
  return nearest
}

export function Board({ board, disabled, onAdd, onDrop }: {
  board: Pipeline; disabled: boolean; onAdd: (stage: Stage) => void; onDrop: (deal: Deal, slot: Slot) => void
}) {
  const [active, setActive] = useState<Deal | null>(null)
  const [selected, setSelected] = useState<Slot | null>(null)
  const selectedRef = useRef<Slot | null>(null)
  const candidate = useRef<Slot | null>(null)
  const keyboard = useRef(false)
  const moving = useRef<Deal | null>(null)
  function choose(slot: Slot | null) {
    if (selectedRef.current?.stage === slot?.stage && selectedRef.current?.index === slot?.index) return
    selectedRef.current = slot
    setSelected(slot)
  }

  const coordinates: KeyboardCoordinateGetter = (event, { context, currentCoordinates }) => {
    if (!moving.current || !selectedRef.current || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) return
    const slot = keyboardSlot(board, moving.current.id, selectedRef.current, event.code)
    choose(slot)
    const element = document.getElementById(slotId(slot))
    element?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    const rect = element?.getBoundingClientRect()
    const collision = context.collisionRect
    if (!rect || !collision) return currentCoordinates
    return {
      x: currentCoordinates.x + rect.left + rect.width / 2 - collision.left - collision.width / 2,
      y: currentCoordinates.y + rect.top + rect.height / 2 - collision.top - collision.height / 2,
    }
  }
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: coordinates }))

  const collisionDetection: CollisionDetection = ({ pointerCoordinates, droppableContainers }) => {
    if (keyboard.current && selectedRef.current) return [{ id: `column-${selectedRef.current.stage}` }]
    candidate.current = null
    if (!pointerCoordinates) return []
    const { x, y } = pointerCoordinates
    for (const container of droppableContainers) {
      const area = container.node.current
      const stage = container.data.current?.stage as Stage | undefined
      const rect = area?.closest('.stage-column')?.getBoundingClientRect()
      if (!area || !stage || !rect || x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) continue
      candidate.current = nearestSlot(area, stage, y)
      return candidate.current ? [{ id: container.id }] : []
    }
    return []
  }
  function start(event: DragStartEvent) {
    const deal = event.active.data.current?.deal as Deal | undefined
    if (!deal) return
    moving.current = deal
    keyboard.current = event.activatorEvent instanceof KeyboardEvent
    setActive(deal)
    const index = board.columns.find(column => column.stage === deal.stage)?.items.findIndex(row => row.id === deal.id) ?? 0
    choose({ stage: deal.stage, index: Math.max(0, index) })
  }
  function updatePointerSlot() { if (!keyboard.current) choose(candidate.current) }
  function clear() { setActive(null); moving.current = null; candidate.current = null; choose(null); keyboard.current = false }
  function end(event: DragEndEvent) {
    const deal = moving.current
    const slot = keyboard.current ? selectedRef.current : event.over ? candidate.current : null
    clear()
    if (deal && slot && !disabled) onDrop(deal, slot)
  }
  const description = selected ? `${stageLabel(selected.stage)}, position ${selected.index + 1}` : 'No destination selected'
  return <DndContext sensors={sensors} collisionDetection={collisionDetection}
    onDragStart={start} onDragMove={updatePointerSlot} onDragOver={updatePointerSlot} onDragEnd={end} onDragCancel={clear}
    accessibility={{
      screenReaderInstructions: { draggable: 'Press Space to pick up a deal. Use arrow keys to select its stage and position. Press Space to drop or Escape to cancel.' },
      announcements: {
        onDragStart: ({ active }) => `Picked up ${(active.data.current?.deal as Deal | undefined)?.name ?? 'deal'}.`,
        onDragOver: () => selectedRef.current ? `${stageLabel(selectedRef.current.stage)}, position ${selectedRef.current.index + 1}.` : 'No destination selected.',
        onDragEnd: () => 'Deal dropped.',
        onDragCancel: () => 'Move cancelled.',
      },
    }}>
    <div className="board" aria-label="Sales pipeline">
      {board.columns.map(column => <StageColumn key={column.stage} column={column} today={board.today}
        activeId={active?.stage === column.stage ? active.id : null} dragging={active !== null} selectedIndex={selected?.stage === column.stage ? selected.index : null} disabled={disabled} onAdd={onAdd} />)}
    </div>
    <div className="sr-only" aria-live="polite">{active && description}</div>
    <DragOverlay dropAnimation={null}>{active && <DragCard deal={active} today={board.today} />}</DragOverlay>
  </DndContext>
}
