import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import type { Deal, Stage } from '../../api/types'
import { changedFields } from '../../api/client'
import { useContacts, useMeta, useOrganizations, useSave } from '../../api/queries'
import { Field, FormDialog, fieldError } from '../../components/FormDialog'
import { QueryState } from '../../components/QueryState'
import { SearchPicker } from '../../components/SearchPicker'
import { dollarsInput, parseDollars } from '../../lib/money'
import { isCloseDateAllowed, localDate } from '../../lib/dates'
import { isClosed, stageLabel, stageProbability, stages } from '../../lib/stages'

export interface DealContext { organizationId?: number; contactId?: number; stage?: Stage }

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name.'),
  organization_id: z.number().nullable().refine(value => value !== null, 'Choose an organization.'),
  main_contact_id: z.number().nullable(),
  stage: z.enum(['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']),
  amount: z.string().refine(value => { try { parseDollars(value); return true } catch { return false } }, 'Enter a nonnegative amount with up to two decimal places.'),
  probability: z.string().refine(value => /^\d+$/.test(value) && Number(value) <= 100, 'Enter a whole number from 0 to 100.'),
  expected_close_date: z.string(), actual_close_date: z.string(),
})

export function DealForm({ record: initialRecord, context, onClose }: { record: Deal | null; context?: DealContext; onClose: () => void }) {
  // Keep the comparison baseline aligned with the form's initial field values
  // if the detail query refreshes while the dialog is open.
  const [record] = useState(initialRecord)
  const orgs = useOrganizations()
  const contacts = useContacts()
  const meta = useMeta()
  const today = meta.data?.today ?? localDate()
  const mutation = useSave<Deal>('deals', record?.id)
  const initialStage = record?.stage ?? context?.stage ?? 'new'
  const { register, handleSubmit, watch, setValue, setError, clearErrors, formState: { errors } } = useForm<z.input<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: record?.name ?? '', organization_id: record?.organization_id ?? context?.organizationId ?? null,
      main_contact_id: record ? record.main_contact_id : context?.contactId ?? null, stage: initialStage,
      amount: record ? dollarsInput(record.value_cents) : '', probability: String(record?.probability ?? stageProbability[initialStage]),
      expected_close_date: record?.expected_close_date ?? '', actual_close_date: record?.actual_close_date ?? '',
    },
  })
  const stage = watch('stage')
  const selectedOrg = watch('organization_id')
  const selectedContact = watch('main_contact_id')
  const stageChanged = record?.stage !== stage
  const probabilityLocked = !record || stageChanged || isClosed(stage)
  const closing = isClosed(stage)
  const reopening = !!record && isClosed(record.stage) && !closing
  const orgChoices = (orgs.data?.items ?? []).map(row => ({ id: row.id, name: row.name, deleted: false }))
  const contactChoices = (contacts.data?.items ?? []).filter(row => row.organization_id === selectedOrg && row.is_relevant && !row.organization.deleted)
    .map(row => ({ id: row.id, name: row.name, deleted: false, is_relevant: row.is_relevant, email: row.email }))
  const retained = record?.main_contact ?? (contacts.data?.items ?? []).find(row => row.id === selectedContact)
  const retainedChoice = retained && ('deleted_at' in retained
    ? { id: retained.id, name: retained.name, deleted: !!retained.deleted_at, is_relevant: retained.is_relevant, email: retained.email }
    : retained)
  const mismatch = selectedContact !== null && selectedOrg !== record?.organization_id && !contactChoices.some(row => row.id === selectedContact)
  function changeStage(next: Stage) {
    setValue('stage', next)
    setValue('probability', String(record?.stage === next ? record.probability : stageProbability[next]))
    if (!isClosed(next)) {
      if (record && isClosed(record.stage) && isClosed(stage)) setValue('expected_close_date', '')
    } else {
      setValue('actual_close_date', next === record?.stage ? record.actual_close_date ?? today : today)
    }
    clearErrors(['expected_close_date', 'actual_close_date', 'probability'])
  }
  const submit = handleSubmit(async values => {
    if (mismatch) { setError('main_contact_id', { message: 'Clear or replace the contact for this organization.' }); return }
    const body: Record<string, unknown> = {
      name: values.name.trim(), organization_id: values.organization_id, main_contact_id: values.main_contact_id,
      stage: values.stage, value_cents: parseDollars(values.amount),
    }
    if (!isClosed(values.stage)) {
      if (!isCloseDateAllowed(values.expected_close_date, today, false)) {
        setError('expected_close_date', { message: reopening ? 'Choose a new expected close date.' : 'Choose an expected close date.' }); return
      }
      body.expected_close_date = values.expected_close_date
      if (record && !stageChanged) body.probability = Number(values.probability)
    } else if (record && !stageChanged) {
      if (!isCloseDateAllowed(values.actual_close_date, today, true)) {
        setError('actual_close_date', { message: 'Choose an actual close date on or before today.' }); return
      }
      body.actual_close_date = values.actual_close_date
    }
    let payload = record ? changedFields(record, body) : body
    if (record && reopening) payload = { ...payload, expected_close_date: values.expected_close_date }
    try { await mutation.mutateAsync(payload); onClose() } catch { /* Preserve entered values. */ }
  })
  const stageRegister = register('stage')
  return <FormDialog title={record ? 'Edit deal' : 'Add deal'} onClose={onClose} onSubmit={submit} busy={mutation.isPending} error={mutation.error}>
    <Field label="Name" required error={fieldError(mutation.error, 'name', errors.name?.message)}><input {...register('name')} /></Field>
    <QueryState error={orgs.error ?? contacts.error} stale={!!orgs.data && !!contacts.data} retry={() => { void orgs.refetch(); void contacts.refetch() }} />
    <SearchPicker label="Organization" plural="organizations" required value={selectedOrg} choices={orgChoices} retained={record?.organization} emptyOrganization
      onChange={value => setValue('organization_id', value, { shouldValidate: true })} error={fieldError(mutation.error, 'organization_id', errors.organization_id?.message)} />
    <SearchPicker label="Main contact" plural="contacts" disabled={!selectedOrg} value={selectedContact} choices={contactChoices} retained={retainedChoice}
      onChange={value => setValue('main_contact_id', value, { shouldValidate: true })} error={fieldError(mutation.error, 'main_contact_id', errors.main_contact_id?.message)} />
    {mismatch && <p className="field-error">Clear or replace the main contact for the new organization.</p>}
    <Field label="Stage" required error={fieldError(mutation.error, 'stage')}>
      <select {...stageRegister} onChange={event => changeStage(event.target.value as Stage)}>{stages.map(value => <option key={value} value={value}>{stageLabel(value)}</option>)}</select>
    </Field>
    <div className="form-grid">
      <Field label="Value" required error={fieldError(mutation.error, 'value_cents', errors.amount?.message)}><span className="money-input"><span>$</span><input inputMode="decimal" {...register('amount')} /></span></Field>
      <Field label="Probability" required error={fieldError(mutation.error, 'probability', errors.probability?.message)}><span className="money-input"><input inputMode="numeric" readOnly={probabilityLocked} {...register('probability')} /><span>%</span></span></Field>
    </div>
    {!closing && <Field label="Expected close date" required error={fieldError(mutation.error, 'expected_close_date', errors.expected_close_date?.message)}><input type="date" {...register('expected_close_date')} /></Field>}
    {closing && <Field label="Actual close date" required error={fieldError(mutation.error, 'actual_close_date', errors.actual_close_date?.message)}>
      {record && !stageChanged ? <input type="date" max={today} {...register('actual_close_date')} /> : <input type="date" value={today} readOnly />}
    </Field>}
  </FormDialog>
}
