import type { ReactNode } from 'react'
import type { Stage } from '../api/types'
import { stageLabel } from '../lib/stages'

export function StatusChip({ kind, children }: { kind: string; children: ReactNode }) {
  return <span className={`status-chip chip-${kind}`}>{children}</span>
}
export function StageChip({ stage }: { stage: Stage }) {
  return <StatusChip kind={stage}>{stageLabel(stage)}</StatusChip>
}
