import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { ContactForm } from './ContactForm'
import { contact, json, mockApi, renderApp } from '../../../tests/fixtures'

test('contact creation defaults, required organization and trimmed optional fields', async () => {
  const user = userEvent.setup()
  const write = vi.fn(() => json(contact))
  mockApi(write)
  const close = vi.fn()
  renderApp(<ContactForm record={null} onClose={close} />)
  expect(screen.getByLabelText(/^Status/)).toHaveValue('lead')
  expect(screen.getByLabelText(/^Relevance/)).toHaveValue('true')
  await user.type(screen.getByLabelText(/^Name/), '  New person  ')
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  expect(await screen.findByText('Choose an organization.')).toBeVisible()
  expect(write).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', {name: /Organization: Choose/}))
  await user.click(await screen.findByRole('option', {name:'Horizon Works'}))
  await user.type(screen.getByLabelText('Phone'), ' +44 555 ')
  await user.selectOptions(screen.getByLabelText(/^Relevance/), 'false')
  await user.click(screen.getByRole('button', {name:'Save changes'}))
  await waitFor(() => expect(close).toHaveBeenCalled())
  expect(write).toHaveBeenCalledWith('/api/contacts', 'POST', expect.objectContaining({ name:'New person', organization_id: 1, phone:'+44 555', email:null, status:'lead', is_relevant:false }))
})
test('conflicting organization correction retains input and links affected deals', async () => {
  const user = userEvent.setup()
  mockApi(() => json({error: {code: 'relationship_conflict', message: 'Clear or replace the affected deals.', fields: {organization_id:'Conflicting deal'}, conflicts:[{id:5,name:'Warehouse renewal'}]}}, 409))
  renderApp(<ContactForm record={contact} onClose={() => {}} />)
  await user.click(screen.getByRole('button', {name:/Organization: Horizon Works/}))
  await user.click(await screen.findByRole('option', {name:'Maple House'}))
  await user.click(screen.getByRole('button', {name:'Save changes'}))
  expect(await screen.findByRole('link',{name:'Warehouse renewal'})).toHaveAttribute('href','/deals/5')
  expect(screen.getByRole('button',{name:/Organization: Maple House/})).toBeVisible()
})
