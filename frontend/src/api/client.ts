import type { ApiErrorBody } from './types'

export class ApiError extends Error {
  readonly code: string
  readonly fields: Record<string, string>
  readonly conflicts: readonly { id: number; name: string }[]
  constructor(readonly status: number, body: ApiErrorBody) {
    super(body.message)
    this.name = 'ApiError'
    this.code = body.code
    this.fields = body.fields ?? {}
    this.conflicts = body.conflicts ?? []
  }
}

export const connectionMessage = 'Check that Accountable is running and try again.'

export async function api<T>(path: string, method = 'GET', body?: object): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    })
  } catch {
    throw new ApiError(0, { code: 'connection_failed', message: connectionMessage })
  }
  let payload: unknown
  try { payload = await response.json() } catch {
    throw new ApiError(response.status, { code: 'invalid_response', message: connectionMessage })
  }
  if (!response.ok) {
    const envelope = payload as { error?: ApiErrorBody } | null
    if (envelope?.error && typeof envelope.error.message === 'string') {
      throw new ApiError(response.status, envelope.error)
    }
    throw new ApiError(response.status, { code: 'request_failed', message: connectionMessage })
  }
  return payload as T
}

export function changedFields(original: object, values: Record<string, unknown>) {
  const previous = original as Record<string, unknown>
  return Object.fromEntries(Object.entries(values).filter(([key, value]) => previous[key] !== value))
}
