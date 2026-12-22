import { expect, test, vi } from 'vitest'
import { api, ApiError, changedFields } from './client'
import { makeQueryClient, keys, useDateRefresh, useSave } from './queries'
import { renderHook, waitFor, act } from '@testing-library/react'
import { QueryClientProvider, focusManager } from '@tanstack/react-query'
import { createElement, type ReactNode } from 'react'
import { deal, json, meta, mockApi } from '../../tests/fixtures'

test('API preserves exact cents/date strings and decodes safe errors', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(json({...deal,value_cents:'9223372036854775807'})).mockResolvedValueOnce(json({error:{code:'not_found',message:'Record not found',fields:{name:'Check name'}}},404)))
  const result = await api<typeof deal>('/deals/5')
  expect(result.value_cents).toBe('9223372036854775807')
  expect(result.expected_close_date).toBe('2027-01-03')
  await expect(api('/deals/999')).rejects.toMatchObject({status:404, code:'not_found', fields:{name:'Check name'}})
  expect(changedFields(deal,{main_contact_id:deal.main_contact_id,value_cents:'5'})).toEqual({value_cents:'5'})
})
test('successful writes invalidate dependent CRM queries; failed writes keep cached data', async () => {
  const write = vi.fn().mockResolvedValueOnce(json(deal)).mockResolvedValueOnce(json({error:{code:'conflict',message:'Try again'}},409))
  mockApi(write)
  const client = makeQueryClient()
  client.setQueryData(keys.dashboard,{cached:true})
  const invalidate = vi.spyOn(client,'invalidateQueries')
  const wrapper = ({children}:{children:ReactNode}) => createElement(QueryClientProvider,{client},children)
  const {result} = renderHook(() => useSave('deals',5),{wrapper})
  await act(async () => { await result.current.mutateAsync({name:'Changed'}) })
  expect(invalidate).toHaveBeenCalledWith({queryKey:['crm']})
  await act(async () => { await expect(result.current.mutateAsync({name:'Rejected'})).rejects.toBeInstanceOf(ApiError) })
  await waitFor(() => expect(result.current.isError).toBe(true))
  expect(client.getQueryData(keys.dashboard)).toEqual({cached:true})
  expect(invalidate).toHaveBeenCalledTimes(1)
})

test('refocusing after server-local midnight refreshes date-sensitive data', async () => {
  const client=makeQueryClient()
  let today=meta.today
  const fetcher=vi.fn(async()=>json({...meta,today}))
  vi.stubGlobal('fetch',fetcher)
  const invalidate=vi.spyOn(client,'invalidateQueries')
  const wrapper=({children}:{children:ReactNode})=>createElement(QueryClientProvider,{client},children)
  renderHook(()=>useDateRefresh(),{wrapper})
  await waitFor(()=>expect(client.getQueryData(keys.meta)).toMatchObject({today:meta.today}))
  today='2026-12-20'
  act(()=>{focusManager.setFocused(false);focusManager.setFocused(true)})
  await waitFor(()=>expect(client.getQueryData(keys.meta)).toMatchObject({today}))
  await waitFor(()=>expect(invalidate).toHaveBeenCalledWith({queryKey:['crm']}))
  focusManager.setFocused(undefined)
})
