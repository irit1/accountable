import { useState } from 'react'
import { Plus } from 'lucide-react'
import type { Deal, Stage } from '../../api/types'
import { usePipeline } from '../../api/queries'
import { PageHeader } from '../../components/PageHeader'
import { QueryContent, QueryState } from '../../components/QueryState'
import { DealForm } from '../deals/DealForm'
import { money } from '../../lib/money'
import { isClosed } from '../../lib/stages'
import { Board } from './Board'
import { moveInput } from './move'
import type { Slot } from './move'
import { useMove } from './useMove'
import { ReopenDialog } from './ReopenDialog'

export function PipelinePage() {
  const query = usePipeline()
  const mutation = useMove()
  const [adding, setAdding] = useState<Stage | null>(null)
  const [reopening, setReopening] = useState<{ deal: Deal; slot: Slot } | null>(null)
  function drop(deal: Deal, slot: Slot) {
    if (mutation.isPending || reopening) return
    if (deal.stage === slot.stage) {
      const index = query.data?.columns.find(column => column.stage === slot.stage)?.items.findIndex(row => row.id === deal.id)
      if (index === slot.index) return
    }
    if (isClosed(deal.stage) && !isClosed(slot.stage)) setReopening({ deal, slot })
    else void mutation.move(deal.id, moveInput(deal, slot))
  }
  return <>
    <PageHeader title="Pipeline" today={query.data?.today}>
      <button className="primary" type="button" onClick={() => setAdding('new')} disabled={mutation.isPending}><Plus size={17} /> Add deal</button>
    </PageHeader>
    {mutation.error && <QueryState error={mutation.error} retry={() => void query.refetch()} />}
    <QueryContent query={query}>{board => <>
      <section className="board-summary" aria-label="Open pipeline totals">
        <div className="board-stat"><span>Open pipeline</span><strong className="num" data-testid="pipeline-value">{money(board.open_totals.value_cents)}</strong></div>
        <div className="board-stat"><span>Expected revenue</span><strong className="num" data-testid="pipeline-expected">{money(board.open_totals.expected_revenue_cents)}</strong></div>
        <span className="open-count">{board.open_totals.count} open deals</span>
      </section>
      <Board board={board} disabled={mutation.isPending || !!reopening || !!adding} onAdd={setAdding} onDrop={drop} />
    </>}</QueryContent>
    {adding && <DealForm context={{ stage: adding }} record={null} onClose={() => setAdding(null)} />}
    {reopening && <ReopenDialog name={reopening.deal.name} today={query.data!.today} onClose={() => setReopening(null)}
      onConfirm={date => { void mutation.move(reopening.deal.id, moveInput(reopening.deal, reopening.slot, date)); setReopening(null) }} />}
  </>
}
