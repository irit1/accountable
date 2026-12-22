import type { Stage } from '../api/types'

export const stages: readonly Stage[] = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']
export const stageProbability: Record<Stage, number> = { new: 10, qualified: 25, proposal: 50, negotiation: 75, won: 100, lost: 0 }
export const stageColor: Record<Stage, string> = { new: '#06D6A0', qualified: '#FFC145', proposal: '#F78C6B', negotiation: '#0B7195', won: '#073B4C', lost: '#BC3155' }
export const stageLabel = (stage: Stage) => stage[0].toUpperCase() + stage.slice(1)
export const isClosed = (stage: Stage) => stage === 'won' || stage === 'lost'
