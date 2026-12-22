import { useState } from 'react'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { DeleteDialog } from './DeleteDialog'
import { SearchPicker } from './SearchPicker'
import { RecordLink } from './RecordLink'
import { OrganizationForm } from '../features/organizations/OrganizationForm'
import { json, mockApi, organization, renderApp } from '../../tests/fixtures'

test('search picker searches name and email and permits explicitly clearing a retained value', async () => {
  const user = userEvent.setup()
  function Picker() {
    const [value, setValue] = useState<number | null>(8)
    return <SearchPicker label="Main contact" plural="contacts" value={value} onChange={setValue}
      retained={{ id: 8, name: 'Former', deleted: true, is_relevant: false }}
      choices={[{ id: 2, name: 'Jane Smith', deleted: false, email: 'js@horizon.example' }]} />
  }
  renderApp(<Picker />)
  expect(screen.getByRole('button', { name: /Former.*Deleted.*No longer relevant/ })).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Clear main contact' }))
  await user.click(screen.getByRole('button', {name: /Main contact: Choose/}))
  await user.type(screen.getByRole('textbox', {name: 'Search contacts'}), 'js@')
  await user.click(screen.getByRole('option', {name: /Jane Smith/}))
  expect(screen.getByRole('button', {name: /Jane Smith/})).toBeVisible()
})

test('empty organization and retained record references remain navigable', () => {
  renderApp(<><SearchPicker label="Organization" plural="organizations" required value={null} choices={[]} onChange={() => {}} emptyOrganization />
    <RecordLink resource="organizations" record={{ id: 2, name: 'Deleted company', deleted: true }} /></>)
  expect(screen.getByRole('link', {name: 'Open Organizations'})).toHaveAttribute('href', '/organizations')
  expect(screen.getByRole('link', {name: /Deleted company.*Deleted/})).toHaveAttribute('href', '/organizations/2')
})

test('delete impact is visible and cancellation never sends a write', async () => {
  const user = userEvent.setup()
  const close = vi.fn()
  const fetcher = mockApi()
  renderApp(<DeleteDialog resource="organizations" id={1} label="organization" onClose={close} />)
  expect(await screen.findByText(/2 active contacts and 1 active deal/)).toBeVisible()
  await user.click(screen.getByRole('button', {name: 'Cancel'}))
  expect(close).toHaveBeenCalled()
  expect(fetcher.mock.calls.every(([, options]) => options?.method === 'GET')).toBe(true)
})

test('confirmed deletion sends one request', async () => {
  const user = userEvent.setup()
  const write = vi.fn(() => json({id: 1, deleted: true, deleted_at: '2026-12-19T09:00:00Z'}))
  mockApi(write)
  const close = vi.fn()
  renderApp(<DeleteDialog resource="organizations" id={1} label="organization" onClose={close} />)
  await screen.findByText(/2 active contacts and 1 active deal/)
  await user.click(screen.getByRole('button', {name: 'Delete'}))
  await waitFor(() => expect(close).toHaveBeenCalled())
  expect(write).toHaveBeenCalledTimes(1)
})

test('failed save preserves entered values and successful retry closes the dialog', async () => {
  const user = userEvent.setup()
  const write = vi.fn().mockResolvedValueOnce(json({error: {code: 'invalid_input', message: 'Save rejected', fields: {name: 'Check the name'}}}, 422))
    .mockResolvedValueOnce(json(organization))
  mockApi(write)
  const close = vi.fn()
  renderApp(<OrganizationForm record={null} onClose={close} />)
  await user.type(screen.getByLabelText(/^Name/), 'New organization')
  await user.click(screen.getByRole('button', {name:'Save changes'}))
  expect(await screen.findByText('Save rejected')).toBeVisible()
  expect(screen.getByLabelText(/^Name/)).toHaveValue('New organization')
  await user.click(screen.getByRole('button', {name:'Save changes'}))
  await waitFor(() => expect(close).toHaveBeenCalled())
  expect(write).toHaveBeenCalledTimes(2)
})

test('dialog traps and restores focus and prevents duplicate submission while saving', async () => {
  const user = userEvent.setup()
  let resolve!: (response: Response) => void
  const result = new Promise<Response>(done => { resolve = done })
  const write = vi.fn(() => result)
  mockApi(write)
  function Harness() {
    const [open,setOpen]=useState(false)
    return <><button type="button" onClick={()=>setOpen(true)}>Open organization form</button>
      {open && <OrganizationForm record={null} onClose={()=>setOpen(false)} />}</>
  }
  renderApp(<Harness />)
  const trigger = screen.getByRole('button',{name:'Open organization form'})
  await user.click(trigger)
  const dialog = screen.getByRole('dialog')
  for (let index=0;index<10;index++) {
    await user.tab()
    expect(dialog.contains(document.activeElement)).toBe(true)
  }
  await user.click(screen.getByRole('button',{name:'Cancel'}))
  await waitFor(()=>expect(trigger).toHaveFocus())
  await user.click(trigger)
  await user.type(screen.getByLabelText(/^Name/),'Only once')
  await user.click(screen.getByRole('button',{name:'Save changes'}))
  const pending = await screen.findByRole('button',{name:'Saving…'})
  expect(pending).toBeDisabled()
  fireEvent.submit(pending.closest('form')!)
  expect(write).toHaveBeenCalledTimes(1)
  resolve(json(organization))
  await waitFor(()=>expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  await waitFor(()=>expect(trigger).toHaveFocus())
})
