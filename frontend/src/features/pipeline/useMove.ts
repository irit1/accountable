import { useRef } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from '../../api/client'
import { crmKey, dealMoveKey, keys } from '../../api/queries'
import type { MoveInput, MoveResult, Pipeline } from '../../api/types'
import { previewMove } from './move'

export function useMove() {
  const client = useQueryClient()
  const pending = useRef(false)
  const mutation = useMutation({
    mutationKey: dealMoveKey,
    mutationFn: ({ id, input }: { id: number; input: MoveInput }) => api<MoveResult>(`/deals/${id}/move`, 'POST', input),
    onMutate: async ({ id, input }) => {
      await client.cancelQueries({ queryKey: keys.pipeline })
      const snapshot = client.getQueryData<Pipeline>(keys.pipeline)
      if (!snapshot) throw new Error('Pipeline is unavailable.')
      client.setQueryData(keys.pipeline, previewMove(snapshot, id, input))
      return snapshot
    },
    onSuccess: async result => {
      client.setQueryData(keys.pipeline, result.pipeline)
      await client.invalidateQueries({ queryKey: crmKey, predicate: query => query.queryKey[1] !== "pipeline" })
      toast.success('Deal moved')
    },
    onError: async (error, _, snapshot) => {
      if (snapshot) client.setQueryData(keys.pipeline, snapshot)
      toast.error(error.message)
      await client.invalidateQueries({ queryKey: keys.pipeline })
    },
  })
  async function move(id: number, input: MoveInput) {
    if (pending.current) return false
    pending.current = true
    try { await mutation.mutateAsync({ id, input }); return true }
    catch { return false }
    finally { pending.current = false }
  }
  return { move, isPending: mutation.isPending, error: mutation.error }
}
