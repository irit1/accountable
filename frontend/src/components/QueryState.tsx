import type { ReactNode } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import { ApiError } from '../api/client'

export function QueryState({ pending, error, stale = false, retry }: { pending?: boolean; error?: Error | null; stale?: boolean; retry?: () => void }) {
  if (error) return (
    <div role="alert" className="query-error">
      <span>{error.message}{stale && ' Displayed data may be out of date.'}</span>
      {retry && <button className="secondary" type="button" onClick={retry}>Retry</button>}
    </div>
  )
  if (pending) return <p role="status" className="muted loading">Loading…</p>
  return null
}

export function QueryContent<T>({ query, children, missing }: { query: UseQueryResult<T, Error>; children: (data: T) => ReactNode; missing?: ReactNode }) {
  if (!query.data && query.error instanceof ApiError && query.error.status === 404 && missing) return missing
  return <>
    <QueryState pending={query.isPending} error={query.error} stale={!!query.data} retry={() => void query.refetch()} />
    {query.data && children(query.data)}
  </>
}
