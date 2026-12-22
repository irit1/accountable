import type { Deal, MoveInput, Pipeline, Stage } from '../../api/types'
import { totals } from '../../lib/money'
import { isClosed, stageProbability, stages } from '../../lib/stages'

export interface Slot { stage: Stage; index: number }
export const slotId = ({ stage, index }: Slot) => `slot-${stage}-${index}`

export function findDeal(board: Pipeline, id: number) {
  return board.columns.flatMap(column => column.items).find(deal => deal.id === id)
}

export function destinationCards(board: Pipeline, stage: Stage, movingId: number) {
  return (board.columns.find(column => column.stage === stage)?.items ?? []).filter(deal => deal.id !== movingId)
}

export function clampSlot(board: Pipeline, movingId: number, position: Slot): Slot {
  return { stage: position.stage, index: Math.max(0, Math.min(destinationCards(board, position.stage, movingId).length, position.index)) }
}

export function keyboardSlot(board: Pipeline, movingId: number, current: Slot, direction: string): Slot {
  let stage = current.stage
  let index = current.index
  const stageIndex = stages.indexOf(stage)
  if (direction === 'ArrowLeft') stage = stages[Math.max(0, stageIndex - 1)]
  if (direction === 'ArrowRight') stage = stages[Math.min(stages.length - 1, stageIndex + 1)]
  if (direction === 'ArrowUp') index -= 1
  if (direction === 'ArrowDown') index += 1
  return clampSlot(board, movingId, { stage, index })
}

export function moveInput(deal: Deal, slot: Slot, expected?: string): MoveInput {
  return { source_stage: deal.stage, stage: slot.stage, destination_index: slot.index, ...(expected ? { expected_close_date: expected } : {}) }
}

export function previewMove(board: Pipeline, id: number, input: MoveInput): Pipeline {
  const moving = findDeal(board, id)
  if (!moving || moving.stage !== input.source_stage) throw new Error('This deal has moved. Refresh the pipeline.')
  const changed = moving.stage !== input.stage
  const isReopening = changed && isClosed(moving.stage) && !isClosed(input.stage)
  if (isReopening && !input.expected_close_date) throw new Error('Choose a new expected close date.')
  const candidate: Deal = changed ? {
    ...moving, stage: input.stage, probability: stageProbability[input.stage],
    expected_close_date: isReopening ? input.expected_close_date! : moving.expected_close_date,
    actual_close_date: isClosed(input.stage) ? board.today : null,
  } : moving
  const destination = destinationCards(board, input.stage, id)
  if (!Number.isInteger(input.destination_index) || input.destination_index < 0 || input.destination_index > destination.length) {
    throw new Error('Choose an available position.')
  }
  const columns = board.columns.map(column => {
    if (column.stage !== moving.stage && column.stage !== input.stage) return column
    const items = column.items.filter(deal => deal.id !== id)
    if (column.stage === input.stage) items.splice(input.destination_index, 0, candidate)
    const ordered = items.map((deal, position) => deal.position === position ? deal : { ...deal, position })
    const summary = totals(ordered)
    return { stage: column.stage, ...summary, expected_revenue_cents: isClosed(column.stage) ? null : summary.expected_revenue_cents, items: ordered }
  })
  return { ...board, columns, open_totals: totals(columns.filter(column => !isClosed(column.stage)).flatMap(column => column.items)) }
}
