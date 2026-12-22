import { act, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { DashboardPage } from './DashboardPage'
import { SalesFunnel, funnelRatios } from './SalesFunnel'
import { dashboard, json, renderApp } from '../../../tests/fixtures'
import { keys } from '../../api/queries'

test('exact open totals, 12 months and five historical funnel values are accessible', async () => {
  const request = vi.fn(async () => json(dashboard))
  vi.stubGlobal('fetch',request)
  const user = userEvent.setup()
  renderApp(<DashboardPage />)
  expect(await screen.findByTestId('dashboard-value')).toHaveTextContent('$233,300.00')
  expect(screen.getByTestId('dashboard-expected')).toHaveTextContent('$108,005.00')
  expect(screen.getByLabelText('Revenue won over the last 12 months').querySelector('svg.recharts-surface')).toHaveAttribute('width','640')
  expect(screen.getByLabelText('Monthly deal wins').querySelector('svg.recharts-surface')).toHaveAttribute('height','300')
  expect(screen.getByTestId('funnel-new')).toHaveAccessibleName('New, 34 deals, $640,300.00')
  expect(screen.getByTestId('funnel-won')).toHaveAccessibleName('Won, 20 deals, $382,300.00')
  expect(screen.getByRole('list',{name:'Historical cumulative deal value'}).children).toHaveLength(5)
  await user.click(screen.getByText('Monthly revenue values'))
  const revenue = screen.getByRole('table',{name:'Monthly revenue values'})
  expect(within(revenue).getAllByRole('row')).toHaveLength(13)
  expect(within(revenue).getByText('December 2026')).toBeVisible()
  expect(within(revenue).getByText('$368,800.00')).toBeVisible()
  await user.click(screen.getByText('Monthly win counts'))
  expect(within(screen.getByRole('table',{name:'Monthly win counts'})).getAllByRole('row')).toHaveLength(13)
  expect(screen.getAllByText('Dec in progress')).toHaveLength(2)
  expect(screen.getByTestId('task-6')).toHaveTextContent('Due today')
  expect(screen.getByTestId('feed-6')).toHaveTextContent('Ask about delivery')
})
test('all-zero funnel presents five readable values and avoids invalid geometry', () => {
  const rows = dashboard.funnel.map(row => ({...row,count:0,value_cents:'0'}))
  expect(funnelRatios(rows)).toEqual([0,0,0,0,0])
  renderApp(<SalesFunnel rows={rows} />)
  expect(screen.getAllByText('$0.00')).toHaveLength(5)
  expect(screen.getByText('No deals have reached a stage yet.')).toBeVisible()
})
test('a follow-up stays linked to a deleted parent and completion refreshes the dashboard', async () => {
  let completed = false
  const request = vi.fn(async (path:string, options?:RequestInit) => {
    if (options?.method === 'PATCH') { completed=true; return json({...dashboard.follow_ups[0],follow_up_done:true}) }
    return json({...dashboard, follow_ups:completed ? [] : [{...dashboard.follow_ups[0], deal:{id:5,name:'Warehouse renewal',deleted:true}}]})
  })
  vi.stubGlobal('fetch',request)
  const user = userEvent.setup()
  renderApp(<DashboardPage />)
  const task = await screen.findByTestId('task-6')
  expect(within(task).getByRole('link',{name:/Warehouse renewal.*Deleted/})).toHaveAttribute('href','/deals/5')
  await user.click(within(task).getByRole('button',{name:'Mark done'}))
  expect(await screen.findByText('No outstanding follow-ups.')).toBeVisible()
  expect(screen.getByTestId('feed-6')).toBeVisible()
})
test('failed refresh retains last successful dashboard and offers retry', async () => {
  let fail = false
  vi.stubGlobal('fetch',vi.fn(async () => fail ? json({error:{code:'unavailable',message:'Try again'}},503) : json(dashboard)))
  const user = userEvent.setup()
  const {client} = renderApp(<DashboardPage />)
  expect(await screen.findByTestId('dashboard-value')).toHaveTextContent('$233,300.00')
  fail = true
  await act(async () => { await client.invalidateQueries({queryKey:keys.dashboard}) })
  expect(await screen.findByRole('alert')).toHaveTextContent('Displayed data may be out of date.')
  expect(screen.getByTestId('dashboard-value')).toBeVisible()
  fail = false
  await user.click(screen.getByRole('button',{name:'Retry'}))
  await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
})
