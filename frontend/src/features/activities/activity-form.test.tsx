import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { ActivityForm } from './ActivityForm'
import { activity, json, mockApi, renderApp } from '../../../tests/fixtures'

test('new activity defaults and submits exactly one source', async () => {
  const user = userEvent.setup()
  const write = vi.fn(() => json(activity))
  mockApi(write)
  renderApp(<ActivityForm activity={null} source={{deal_id:5}} onClose={() => {}} />)
  expect(screen.getByLabelText(/^Type/)).toHaveValue('note')
  expect(screen.getByLabelText(/^Occurrence time/)).not.toHaveValue('')
  expect(screen.getByLabelText('Follow-up date')).toHaveValue('')
  await user.selectOptions(screen.getByLabelText(/^Type/),'email')
  await user.type(screen.getByLabelText(/^Description/),'Sent estimate')
  await user.click(screen.getByRole('button',{name:'Save changes'}))
  await waitFor(() => expect(write).toHaveBeenCalledWith('/api/activities','POST',expect.objectContaining({type:'email',description:'Sent estimate',deal_id:5,follow_up_date:null})))
  expect(write.mock.calls).toHaveLength(1)
})
test('activity editing retains source, clears follow-up and preserves values on error', async () => {
  const user = userEvent.setup()
  const write = vi.fn(() => json({error:{code:'invalid_input',message:'Save rejected',fields:{description:'Check description'}}},422))
  mockApi(write)
  renderApp(<ActivityForm activity={{...activity,follow_up_done:true}} onClose={() => {}} />)
  expect(screen.getByLabelText('Follow-up done')).toBeChecked()
  await user.clear(screen.getByLabelText('Follow-up date'))
  await user.clear(screen.getByLabelText(/^Description/))
  await user.type(screen.getByLabelText(/^Description/),'Retained note')
  await user.click(screen.getByRole('button',{name:'Save changes'}))
  expect(await screen.findByText('Save rejected')).toBeVisible()
  expect(screen.getByLabelText(/^Description/)).toHaveValue('Retained note')
  expect(write).toHaveBeenCalledWith('/api/activities/6','PATCH',{description:'Retained note',follow_up_date:null,follow_up_done:false})
})
test('generated or deleted activities do not expose an edit form', () => {
  const {container} = renderApp(<ActivityForm activity={{...activity,type:'stage_change'}} onClose={() => {}} />)
  expect(container).toBeEmptyDOMElement()
})
