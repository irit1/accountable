import { act, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { expect, test, vi } from 'vitest'
import type { Deal, Pipeline } from '../../api/types'
import { keys, makeQueryClient } from '../../api/queries'
import { deal, json, mockApi, renderApp, today } from '../../../tests/fixtures'
import { totals } from '../../lib/money'
import { isClosed, stages } from '../../lib/stages'
import { destinationCards, keyboardSlot, moveInput, previewMove } from './move'
import { ReopenDialog } from './ReopenDialog'
import { useMove } from './useMove'

function fixture(): Pipeline {
  const values: Deal[] = [
    { ...deal, id: 1, stage: 'new', probability: 10, value_cents: '5', position: 0 },
    { ...deal, id: 2, stage: 'new', probability: 10, value_cents: '5', position: 1 },
    { ...deal, id: 3, stage: 'qualified', probability: 25, value_cents: '12501', position: 0 },
    { ...deal, id: 4, stage: 'won', probability: 100, actual_close_date: today, position: 0 },
  ]
  return {
    today, open_totals: totals(values.filter(row => !isClosed(row.stage))),
    columns: stages.map(stage => {
      const items = values.filter(row => row.stage === stage)
      const summary = totals(items)
      return { stage, ...summary, expected_revenue_cents: isClosed(stage) ? null : summary.expected_revenue_cents, items }
    }),
  }
}
function ids(board: Pipeline, stage: string) { return board.columns.find(column => column.stage === stage)!.items.map(row => row.id) }

test('source exclusion, every insertion slot, same-stage reorder and empty stages', () => {
  const board = fixture()
  expect(destinationCards(board, 'new', 1).map(row => row.id)).toEqual([2])
  expect(ids(previewMove(board, 1, {source_stage:'new',stage:'new',destination_index:1}), 'new')).toEqual([2,1])
  for (const index of [0,1,2]) {
    const moved = previewMove(board, 3, {source_stage:'qualified',stage:'new',destination_index:index})
    const expected = [1,2]; expected.splice(index,0,3)
    expect(ids(moved,'new')).toEqual(expected)
    expect(ids(moved,'qualified')).toEqual([])
  }
  expect(ids(previewMove(board,1,{source_stage:'new',stage:'proposal',destination_index:0}),'proposal')).toEqual([1])
  expect(() => previewMove(board,1,{source_stage:'new',stage:'new',destination_index:2})).toThrow()
  expect(keyboardSlot(board,1,{stage:'new',index:0},'ArrowDown')).toEqual({stage:'new',index:1})
  expect(keyboardSlot(board,1,{stage:'new',index:1},'ArrowRight')).toEqual({stage:'qualified',index:1})
  expect(keyboardSlot(board,1,{stage:'qualified',index:1},'ArrowRight')).toEqual({stage:'proposal',index:0})
})

test('optimistic dates, probabilities, exact cents and reopening', () => {
  const board = fixture()
  expect(board.open_totals.expected_revenue_cents).toBe('3127')
  const moved = previewMove(board, 3, {source_stage:'qualified',stage:'new',destination_index:0})
  expect(moved.columns[0].items[0].probability).toBe(10)
  expect(moved.open_totals.expected_revenue_cents).toBe('1252')
  const won = previewMove(board,3,{source_stage:'qualified',stage:'won',destination_index:1})
  expect(won.columns[4].items[1]).toMatchObject({stage:'won',probability:100,actual_close_date:today})
  expect(won.open_totals.expected_revenue_cents).toBe('2')
  expect(() => previewMove(won,3,{source_stage:'won',stage:'proposal',destination_index:0})).toThrow('Choose a new')
  const reopened = previewMove(won,3,{source_stage:'won',stage:'proposal',destination_index:0,expected_close_date:'2027-01-01'})
  expect(reopened.columns[2].items[0]).toMatchObject({probability:50,actual_close_date:null,expected_close_date:'2027-01-01'})
  expect(reopened.open_totals.expected_revenue_cents).toBe('6253')
})

test('closed-to-open dialog requires a date and supports cancellation', async () => {
  const user = userEvent.setup()
  const cancel = vi.fn(), confirm = vi.fn()
  renderApp(<ReopenDialog name="Closed deal" today={today} onClose={cancel} onConfirm={confirm} />)
  await user.click(screen.getByRole('button',{name:'Reopen deal'}))
  expect(screen.getByText('Choose a new expected close date.')).toBeVisible()
  expect(confirm).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button',{name:'Cancel'}))
  expect(cancel).toHaveBeenCalled()
})

test('move blocks a competitor, reconciles success and refetches on failure', async () => {
  const board = fixture(), client = makeQueryClient()
  client.setQueryData(keys.pipeline,board)
  const authoritative = previewMove(board,1,{source_stage:'new',stage:'qualified',destination_index:0})
  let resolve!: (response: Response) => void
  const deferred = new Promise<Response>(done => { resolve = done })
  const write = vi.fn().mockReturnValueOnce(deferred).mockResolvedValueOnce(json({error:{code:'stale_stage',message:'Refresh the pipeline'}},409))
  mockApi(write)
  const invalidate = vi.spyOn(client,'invalidateQueries')
  const wrapper = ({children}:{children:ReactNode}) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
  const {result} = renderHook(() => useMove(),{wrapper})
  let first!: Promise<boolean>
  act(() => { first = result.current.move(1,{source_stage:'new',stage:'qualified',destination_index:0}) })
  await waitFor(() => expect(ids(client.getQueryData<Pipeline>(keys.pipeline)!,'qualified')).toEqual([1,3]))
  expect(await result.current.move(2,{source_stage:'new',stage:'proposal',destination_index:0})).toBe(false)
  expect(write).toHaveBeenCalledTimes(1)
  await act(async () => { resolve(json({deal:authoritative.columns[1].items[0],pipeline:authoritative,stage_change_activity_id:1})); expect(await first).toBe(true) })
  expect(client.getQueryData(keys.pipeline)).toEqual(authoritative)
  await act(async () => { expect(await result.current.move(2,moveInput(authoritative.columns[0].items[0],{stage:'proposal',index:0}))).toBe(false) })
  expect(client.getQueryData(keys.pipeline)).toEqual(authoritative)
  expect(invalidate).toHaveBeenCalledWith({queryKey:keys.pipeline})
})
