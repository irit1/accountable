import { useEffect, useRef } from 'react'
import { QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from './client'
import type { Collection, Contact, ContactDetail, Dashboard, Deal, DealDetail, DeleteImpact, DeletionResult, Metadata, Organization, OrganizationDetail, Pipeline, Resource } from './types'

export const crmKey = ['crm'] as const
export const dealMoveKey = ['deal-move'] as const
export const keys = {
  meta: [...crmKey, 'meta'] as const,
  list: (resource: Resource) => [...crmKey, resource] as const,
  detail: (resource: Resource, id: number) => [...crmKey, resource, id] as const,
  impact: (resource: Resource, id: number) => [...crmKey, resource, id, 'delete-impact'] as const,
  pipeline: [...crmKey, 'pipeline'] as const,
  dashboard: [...crmKey, 'dashboard'] as const,
}

export const makeQueryClient = () => new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 5_000, refetchOnWindowFocus: 'always' } },
})

export const useMeta = () => useQuery({ queryKey: keys.meta, queryFn: () => api<Metadata>('/meta'), refetchInterval: 60_000 })
export const useOrganizations = () => useQuery({ queryKey: keys.list('organizations'), queryFn: () => api<Collection<Organization>>('/organizations') })
export const useContacts = () => useQuery({ queryKey: keys.list('contacts'), queryFn: () => api<Collection<Contact>>('/contacts') })
export const useDeals = () => useQuery({ queryKey: keys.list('deals'), queryFn: () => api<Collection<Deal>>('/deals') })
export const useOrganization = (id: number) => useQuery({ queryKey: keys.detail('organizations', id), queryFn: () => api<OrganizationDetail>(`/organizations/${id}`) })
export const useContact = (id: number) => useQuery({ queryKey: keys.detail('contacts', id), queryFn: () => api<ContactDetail>(`/contacts/${id}`) })
export const useDeal = (id: number) => useQuery({ queryKey: keys.detail('deals', id), queryFn: () => api<DealDetail>(`/deals/${id}`) })
export const usePipeline = () => useQuery({ queryKey: keys.pipeline, queryFn: () => api<Pipeline>('/pipeline') })
export const useDashboard = () => useQuery({ queryKey: keys.dashboard, queryFn: () => api<Dashboard>('/dashboard') })
export const useDeleteImpact = (resource: Resource, id: number) => useQuery({
  queryKey: keys.impact(resource, id), queryFn: () => api<DeleteImpact>(`/${resource}/${id}/delete-impact`), staleTime: 0,
})

export function useDateRefresh() {
  const client = useQueryClient()
  const { data } = useMeta()
  const previous = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (data && previous.current && previous.current !== data.today) {
      void client.invalidateQueries({ queryKey: crmKey })
    }
    if (data) previous.current = data.today
  }, [data, client])
}

export function useSave<T>(resource: Resource, id?: number) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: object) => api<T>(`/${resource}${id === undefined ? '' : `/${id}`}`, id === undefined ? 'POST' : 'PATCH', body),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: crmKey })
      toast.success('Saved')
    },
  })
}

export function useDelete(resource: Resource, id: number) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => api<DeletionResult>(`/${resource}/${id}`, 'DELETE'),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: crmKey })
      toast.success('Deleted')
    },
  })
}
