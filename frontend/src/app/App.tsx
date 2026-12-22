import { useState } from 'react'
import { BrowserRouter, Link, Route, Routes, useParams } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import type { ReactNode } from 'react'
import { makeQueryClient } from '../api/queries'
import { Shell } from './Shell'
import { OrganizationsPage } from '../features/organizations/OrganizationsPage'
import { OrganizationDetailPage } from '../features/organizations/OrganizationDetail'
import { ContactsPage } from '../features/contacts/ContactsPage'
import { ContactDetailPage } from '../features/contacts/ContactDetail'
import { DealsPage } from '../features/deals/DealsPage'
import { DealDetailPage } from '../features/deals/DealDetail'
import { PipelinePage } from '../features/pipeline/PipelinePage'
import { MissingRecord } from '../components/PageHeader'
import { DashboardPage } from '../features/dashboard/DashboardPage'

function DetailRoute({ resource, label, children }: { resource: string; label: string; children: ReactNode }) {
  const { id } = useParams()
  if (!id || !/^\d+$/.test(id) || !Number.isSafeInteger(Number(id)) || Number(id) <= 0) return <MissingRecord resource={resource} label={label} />
  return children
}

export function AppRoutes() {
  return <Routes>
    <Route element={<Shell />}>
      <Route index element={<DashboardPage />} />
      <Route path="organizations" element={<OrganizationsPage />} />
      <Route path="organizations/:id" element={<DetailRoute resource="organizations" label="Organizations"><OrganizationDetailPage /></DetailRoute>} />
      <Route path="contacts" element={<ContactsPage />} />
      <Route path="contacts/:id" element={<DetailRoute resource="contacts" label="Contacts"><ContactDetailPage /></DetailRoute>} />
      <Route path="deals" element={<DealsPage />} />
      <Route path="deals/:id" element={<DetailRoute resource="deals" label="Deals"><DealDetailPage /></DetailRoute>} />
      <Route path="pipeline" element={<PipelinePage />} />
      <Route path="*" element={<section className="panel"><h1>Page not found</h1><p>Choose a section from the navigation.</p><Link className="record-link" to="/">Dashboard</Link></section>} />
    </Route>
  </Routes>
}

export function App() {
  const [queryClient] = useState(makeQueryClient)
  return <QueryClientProvider client={queryClient}><BrowserRouter><AppRoutes /></BrowserRouter><Toaster position="bottom-right" richColors /></QueryClientProvider>
}
