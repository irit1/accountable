import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import type { ReactNode } from 'react'
import { expect, test, vi } from 'vitest'
import { makeQueryClient } from '../../api/queries'
import { DealForm } from './DealForm'
import { deal, json, mockApi, renderApp, today } from '../../../tests/fixtures'

test('contextual add defaults stage and organization, optional contact and exact cents', async () => {
  const user = userEvent.setup()
  const write = vi.fn(() => json(deal))
  mockApi(write)
  renderApp(<DealForm record={null} context={{organizationId:1, stage:'proposal'}} onClose={() => {}} />)
  await screen.findByRole('button',{name:/Organization: Horizon Works/})
  expect(screen.getByLabelText(/^Stage/)).toHaveValue('proposal')
  expect(screen.getByLabelText(/^Probability/)).toHaveValue('50')
  expect(screen.getByLabelText(/^Probability/)).toHaveAttribute('readonly')
  await user.type(screen.getByLabelText(/^Name/),'Deal')
  await user.type(screen.getByLabelText(/^Value/),'125.01')
  await user.type(screen.getByLabelText(/^Expected close date/),'2027-01-03')
  await user.click(screen.getByRole('button',{name:'Save changes'}))
  await waitFor(() => expect(write).toHaveBeenCalledWith('/api/deals','POST', expect.objectContaining({ organization_id:1, main_contact_id:null, stage:'proposal', value_cents:'12501' })))
})

test('eligible contact choices and organization replacement require deliberate clearing', async () => {
  const user = userEvent.setup()
  const write = vi.fn(() => json(deal))
  mockApi(write)
  renderApp(<DealForm record={deal} onClose={() => {}} />)
  expect(screen.getByLabelText(/^Probability/)).toHaveValue('57')
  await user.click(screen.getByRole('button',{name:/Main contact: Jane Smith/}))
  expect(await screen.findByRole('option',{name:/Jane Smith/})).toBeVisible()
  expect(screen.queryByRole('option',{name:/Former Contact/})).not.toBeInTheDocument()
  await user.keyboard('{Escape}')
  await user.click(screen.getByRole('button',{name:/Organization: Horizon Works/}))
  await user.click(await screen.findByRole('option',{name:'Maple House'}))
  expect(screen.getByText('Clear or replace the main contact for the new organization.')).toBeVisible()
  await user.click(screen.getByRole('button',{name:'Clear main contact'}))
  await user.click(screen.getByRole('button',{name:'Save changes'}))
  await waitFor(() => expect(write).toHaveBeenCalledWith('/api/deals/5','PATCH', expect.objectContaining({ organization_id:2, main_contact_id:null })))
})

test('closed fields and explicit reopening date, cancel sends no mutation', async () => {
  const user = userEvent.setup()
  const write = vi.fn(() => json(deal))
  mockApi(write)
  const close = vi.fn()
  renderApp(<DealForm record={{...deal, stage:'won', probability:100, actual_close_date:today}} onClose={close} />)
  expect(screen.getByLabelText(/^Probability/)).toHaveValue('100')
  expect(screen.getByLabelText(/^Actual close date/)).toHaveValue(today)
  await user.selectOptions(screen.getByLabelText(/^Stage/),'qualified')
  expect(screen.getByLabelText(/^Probability/)).toHaveValue('25')
  expect(screen.getByLabelText(/^Expected close date/)).toHaveValue('')
  await user.click(screen.getByRole('button',{name:'Save changes'}))
  expect(await screen.findByText('Choose a new expected close date.')).toBeVisible()
  expect(write).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button',{name:'Cancel'}))
  expect(close).toHaveBeenCalled()
})

test('a detail refresh while editing cannot turn a value change into a stage change', async () => {
  const user = userEvent.setup()
  const write = vi.fn(() => json(deal))
  mockApi(write)
  const client = makeQueryClient()
  const wrapper = ({children}: {children: ReactNode}) => <QueryClientProvider client={client}><MemoryRouter>{children}</MemoryRouter></QueryClientProvider>
  const closed = {...deal, stage:'won' as const, probability:100, actual_close_date:today}
  const {rerender} = render(<DealForm record={closed} onClose={() => {}} />, {wrapper})
  const value = screen.getByLabelText(/^Value/)
  await user.clear(value)
  await user.type(value,'300.00')
  rerender(<DealForm record={deal} onClose={() => {}} />)
  expect(screen.getByLabelText(/^Stage/)).toHaveValue('won')
  await user.click(screen.getByRole('button',{name:'Save changes'}))
  await waitFor(() => expect(write).toHaveBeenCalledWith('/api/deals/5','PATCH',{value_cents:'30000'}))
})
