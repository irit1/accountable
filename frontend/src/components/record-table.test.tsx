import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLocation } from 'react-router-dom'
import { expect, test, vi } from 'vitest'
import { RecordTable } from './RecordTable'
import type { TableColumn } from './RecordTable'
import { renderApp } from '../../tests/fixtures'

const records = [
  { id: 2, name: 'Bravo', amount: 10, date: '2026-12-19', organization: 'Horizon', status: 'lead' },
  { id: 1, name: 'bravo', amount: 10, date: '2026-12-19', organization: 'Maple', status: 'lead' },
  { id: 3, name: 'Alpha', amount: null, date: null, organization: 'Horizon', status: 'customer' },
  { id: 4, name: 'Charlie', amount: 2, date: '2026-12-01', organization: 'Horizon', status: 'lead' },
]
const columns: TableColumn<typeof records[number]>[] = [
  { id: 'name', label: 'Name', value: row => row.name, cell: row => `${row.name} #${row.id}` },
  { id: 'organization', label: 'Organization', value: row => row.organization },
  { id: 'amount', label: 'Value', value: row => row.amount, search: row => row.amount === null ? '' : `$${row.amount}.00` },
  { id: 'date', label: 'Date', value: row => row.date },
]
function Location() { return <output aria-label="URL">{useLocation().search}</output> }
function rowNames(table = screen.getByRole('table')) {
  return within(table).getAllByRole('row').slice(1).map(row => within(row).getAllByRole('cell')[0].textContent)
}
test('table search, filters, default sort and URL state', async () => {
  const user = userEvent.setup()
  const add = vi.fn()
  renderApp(<><RecordTable items={records} columns={columns} name="Deals" singular="deal" scope="deals" primary onAdd={add}
    filters={[{ key: 'status', label: 'Status', options: [{value: '', label: 'All'}, {value: 'lead', label: 'Lead'}], match: (row, value) => !value || row.status === value }]} /><Location /></>)
  expect(rowNames()).toEqual(['Alpha #3', 'bravo #1', 'Bravo #2', 'Charlie #4'])
  await user.type(screen.getByRole('textbox', { name: 'Search deals' }), '  HORIZON  ')
  await user.selectOptions(screen.getByLabelText('Status'), 'lead')
  expect(rowNames()).toEqual(['Bravo #2', 'Charlie #4'])
  expect(screen.getByLabelText('URL')).toHaveTextContent('status=lead')
  await user.clear(screen.getByRole('textbox', { name: 'Search deals' }))
  await user.type(screen.getByRole('textbox', { name: 'Search deals' }), '$10.00')
  expect(rowNames()).toEqual(['bravo #1', 'Bravo #2'])
  await user.clear(screen.getByRole('textbox', { name: 'Search deals' }))
  await user.type(screen.getByRole('textbox', { name: 'Search deals' }), 'nothing')
  expect(screen.getByText('No records match your search or filters.')).toBeVisible()
  expect(screen.getByRole('columnheader', { name: 'Value' })).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Reset search and filters' }))
  await user.click(screen.getByRole('button', { name: 'Add deal' }))
  expect(add).toHaveBeenCalledOnce()
})
test('numeric and date sorts keep nulls last and ties ascending', async () => {
  const user = userEvent.setup()
  renderApp(<RecordTable items={records} columns={columns} name="Deals" singular="deal" scope="deals" primary />)
  await user.click(screen.getByRole('button', { name: 'Value' }))
  expect(rowNames()).toEqual(['Charlie #4', 'bravo #1', 'Bravo #2', 'Alpha #3'])
  await user.click(screen.getByRole('button', { name: 'Value' }))
  expect(rowNames()).toEqual(['bravo #1', 'Bravo #2', 'Charlie #4', 'Alpha #3'])
  await user.click(screen.getByRole('button', { name: 'Date' }))
  expect(rowNames()).toEqual(['Charlie #4', 'bravo #1', 'Bravo #2', 'Alpha #3'])
})
test('empty related tables retain headings and independent URL controls', async () => {
  const user = userEvent.setup()
  renderApp(<><RecordTable items={records} columns={columns} name="Deals" singular="deal" scope="deals" /><RecordTable items={[]} columns={columns} name="Contacts" singular="contact" scope="contacts" onAdd={() => {}} /></>)
  await user.type(screen.getByRole('textbox', { name: 'Search deals' }), 'Alpha')
  expect(screen.getByRole('textbox', {name:'Search contacts'})).toHaveValue('')
  expect(screen.getByText('No contacts yet.')).toBeVisible()
  expect(screen.getByRole('button', { name: 'Add contact' })).toBeVisible()
})
