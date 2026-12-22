import type { ReactNode } from 'react'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import { makeQueryClient } from '../src/api/queries'
import type { Activity, Contact, Dashboard, Deal, Metadata, Organization } from '../src/api/types'

export const today = '2026-12-19'
const metadata = { created_at: '2026-12-18T09:00:00.000000Z', updated_at: '2026-12-18T09:00:00.000000Z', deleted_at: null }
export const organization: Organization = { ...metadata, id: 1, name: 'Horizon Works', website: 'https://horizon.example/', industry: 'Logistics', notes: null, contacts_count: 2, deals_count: 1 }
export const otherOrganization: Organization = { ...organization, id: 2, name: 'Maple House' }
export const contact: Contact = { ...metadata, id: 3, name: 'Jane Smith', organization_id: 1, organization: { id: 1, name: organization.name, deleted: false }, email: 'jane@horizon.example', phone: '+44 123', job_title: 'Buyer', status: 'lead', is_relevant: true }
export const formerContact: Contact = { ...contact, id: 4, name: 'Former Contact', email: 'former@horizon.example', is_relevant: false }
export const deal: Deal = { ...metadata, id: 5, name: 'Warehouse renewal', organization_id: 1, organization: contact.organization, main_contact_id: contact.id, main_contact: { id: contact.id, name: contact.name, deleted: false, is_relevant: true }, stage: 'proposal', value_cents: '1250100', probability: 57, expected_close_date: '2027-01-03', actual_close_date: null, position: 0 }
export const activity: Activity = { ...metadata, id: 6, type: 'call', description: 'Ask about delivery', contact_id: contact.id, contact: deal.main_contact, deal_id: deal.id, deal: { id: deal.id, name: deal.name, deleted: false }, occurred_at: '2026-12-18T09:00:00.000000Z', follow_up_date: today, follow_up_done: false, from_stage: null, to_stage: null }
export const meta: Metadata = { today, stages: [{ stage: 'new', label: 'New', default_probability: 10 }, {stage: 'qualified', label: 'Qualified', default_probability: 25}, {stage: 'proposal', label: 'Proposal', default_probability: 50}, {stage: 'negotiation', label: 'Negotiation', default_probability: 75}, {stage: 'won', label: 'Won', default_probability: 100}, {stage: 'lost', label: 'Lost', default_probability: 0}], contact_statuses: ['lead', 'qualified', 'customer'], activity_types: ['note', 'call', 'email'] }


export const dashboard: Dashboard = {
  today,
  open_totals: { count: 12, value_cents: '23330000', expected_revenue_cents: '10800500' },
  months: Array.from({length: 12}, (_,index) => ({
    month: '2026-' + String(index+1).padStart(2,'0'),
    won_count: index === 11 ? 2 : 0,
    won_revenue_cents: index === 11 ? '36880000' : '0',
  })),
  funnel: [
    {stage:'new', count:34, value_cents:'64030000'}, {stage:'qualified', count:30, value_cents:'59620000'},
    {stage:'proposal', count:27, value_cents:'55700000'}, {stage:'negotiation', count:23, value_cents:'46550000'},
    {stage:'won', count:20, value_cents:'38230000'},
  ],
  follow_ups: [{...activity, due_status: 'due_today'}],
  recent_activity: [activity],
}

export function json(value: unknown, status = 200) { return new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } }) }

export function mockApi(write?: (path: string, method: string, body: unknown) => Response | Promise<Response>) {
  const fetcher = vi.fn(async (input: string, options?: RequestInit) => {
    const method = options?.method ?? 'GET'
    if (method !== 'GET' && write) return write(input, method, options?.body ? JSON.parse(String(options.body)) : undefined)
    if (input === '/api/meta') return json(meta)
    if (input === '/api/dashboard') return json(dashboard)
    if (input === '/api/organizations') return json({ today, items: [organization, otherOrganization] })
    if (input === '/api/contacts') return json({ today, items: [contact, formerContact] })
    if (input === '/api/deals') return json({ today, items: [deal] })
    if (input.endsWith('delete-impact')) return json({ id: 1, label: organization.name, contacts_count: 2, deals_count: 1 })
    return json({ error: { code: 'not_found', message: 'Record not found' } }, 404)
  })
  vi.stubGlobal('fetch', fetcher)
  return fetcher
}

export function renderApp(ui: ReactNode, path = '/') {
  const client = makeQueryClient()
  const result = render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter></QueryClientProvider>)
  return { ...result, client }
}
