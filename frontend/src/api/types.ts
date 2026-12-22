export type Stage = 'new' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost'
export type ContactStatus = 'lead' | 'qualified' | 'customer'
export type UserActivityType = 'note' | 'call' | 'email'
export type Resource = 'organizations' | 'contacts' | 'deals' | 'activities'
export type RecordResource = Exclude<Resource, 'activities'>

export interface RecordMeta {
  id: number
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export interface RecordSummary {
  id: number
  name: string
  deleted: boolean
}

export interface ContactSummary extends RecordSummary {
  is_relevant: boolean
}

export interface Organization extends RecordMeta {
  name: string
  website: string | null
  industry: string | null
  notes: string | null
  contacts_count: number
  deals_count: number
}

export interface Contact extends RecordMeta {
  name: string
  organization_id: number
  organization: RecordSummary
  email: string | null
  phone: string | null
  job_title: string | null
  status: ContactStatus
  is_relevant: boolean
}

export interface Deal extends RecordMeta {
  name: string
  organization_id: number
  organization: RecordSummary
  main_contact_id: number | null
  main_contact: ContactSummary | null
  stage: Stage
  value_cents: string
  probability: number
  expected_close_date: string | null
  actual_close_date: string | null
  position: number
}

export interface Activity extends RecordMeta {
  type: UserActivityType | 'stage_change'
  contact_id: number | null
  contact: ContactSummary | null
  deal_id: number | null
  deal: RecordSummary | null
  description: string
  occurred_at: string
  follow_up_date: string | null
  follow_up_done: boolean
  from_stage: Stage | null
  to_stage: Stage | null
}

export interface Metadata {
  stages: { stage: Stage; label: string; default_probability: number }[]
  contact_statuses: ContactStatus[]
  activity_types: UserActivityType[]
  today: string
}

export interface Collection<T> {
  items: T[]
  today: string
}

export interface OrganizationDetail {
  record: Organization
  contacts: Contact[]
  deals: Deal[]
  today: string
}
export interface ContactDetail {
  record: Contact
  deals: Deal[]
  timeline: Activity[]
  today: string
}
export interface DealDetail {
  record: Deal
  timeline: Activity[]
  today: string
}
export interface OpenTotals {
  count: number
  value_cents: string
  expected_revenue_cents: string
}
export interface PipelineColumn {
  stage: Stage
  count: number
  value_cents: string
  expected_revenue_cents: string | null
  items: Deal[]
}
export interface Pipeline {
  open_totals: OpenTotals
  columns: PipelineColumn[]
  today: string
}
export interface MoveInput {
  source_stage: Stage
  stage: Stage
  destination_index: number
  expected_close_date?: string
}
export interface MoveResult {
  deal: Deal
  pipeline: Pipeline
  stage_change_activity_id: number | null
}
export interface DashboardMonth {
  month: string
  won_count: number
  won_revenue_cents: string
}
export interface FunnelEntry {
  stage: Stage
  count: number
  value_cents: string
}
export type DueStatus = 'overdue' | 'due_today' | 'upcoming'
export interface FollowUp extends Activity { due_status: DueStatus }
export interface Dashboard {
  open_totals: OpenTotals
  months: DashboardMonth[]
  funnel: FunnelEntry[]
  follow_ups: FollowUp[]
  recent_activity: Activity[]
  today: string
}
export interface DeleteImpact {
  id: number
  label: string
  contacts_count?: number
  deals_count?: number
  activities_count?: number
  outstanding_tasks_count?: number
  outstanding?: boolean
  type?: string
}
export interface DeletionResult { id: number; deleted_at: string; deleted: true }
export interface ApiErrorBody {
  code: string
  message: string
  fields?: Record<string, string>
  conflicts?: { id: number; name: string }[]
}
