import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import type { Activity, UserActivityType } from '../../api/types'
import { changedFields } from '../../api/client'
import { useSave } from '../../api/queries'
import { Field, FormDialog, fieldError } from '../../components/FormDialog'
import { isCloseDateAllowed, localInput, utcTimestamp } from '../../lib/dates'

export type ActivitySource = { contact_id: number } | { deal_id: number }

const schema = z.object({
  type: z.enum(['note', 'call', 'email']),
  description: z.string().trim().min(1, 'Enter a description.'),
  occurred: z.string().refine(value => { try { utcTimestamp(value); return true } catch { return false } }, 'Choose a valid date and time.'),
  follow_up_date: z.string().refine(value => !value || isCloseDateAllowed(value, '', false), 'Choose a valid follow-up date.'),
  follow_up_done: z.boolean(),
})

export function ActivityForm({ activity, source, onClose }: { activity: Activity | null; source?: ActivitySource; onClose: () => void }) {
  const mutation = useSave<Activity>('activities', activity?.id)
  const initialOccurred = activity ? localInput(activity.occurred_at) : localInput()
  const { handleSubmit, register, watch, setValue, formState: { errors } } = useForm<z.input<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      type: (activity?.type ?? 'note') as UserActivityType, description: activity?.description ?? '',
      occurred: initialOccurred, follow_up_date: activity?.follow_up_date ?? '', follow_up_done: activity?.follow_up_done ?? false,
    },
  })
  const submit = handleSubmit(async values => {
    const body = {
      type: values.type, description: values.description.trim(),
      occurred_at: activity && values.occurred === initialOccurred ? activity.occurred_at : utcTimestamp(values.occurred),
      follow_up_date: values.follow_up_date || null,
    }
    const payload = activity
      ? changedFields(activity, { ...body, follow_up_done: values.follow_up_date ? values.follow_up_done : false })
      : { ...body, ...source }
    try { await mutation.mutateAsync(payload); onClose() } catch { /* Leave entered values available. */ }
  })
  if (activity?.deleted_at || activity?.type === 'stage_change') return null
  return <FormDialog title={activity ? 'Edit activity' : 'Log activity'} onClose={onClose} onSubmit={submit} busy={mutation.isPending} error={mutation.error}>
    <Field label="Type" required error={fieldError(mutation.error, 'type')}><select {...register('type')}><option value="note">Note</option><option value="call">Call</option><option value="email">Email</option></select></Field>
    <Field label="Description" required error={fieldError(mutation.error, 'description', errors.description?.message)}><textarea rows={4} {...register('description')} /></Field>
    <Field label="Occurrence time" required error={fieldError(mutation.error, 'occurred_at', errors.occurred?.message)}><input type="datetime-local" step="1" {...register('occurred')} /></Field>
    <Field label="Follow-up date" error={fieldError(mutation.error, 'follow_up_date', errors.follow_up_date?.message)}><input type="date" {...register('follow_up_date')} onChange={event => {
      setValue('follow_up_date', event.target.value, { shouldValidate: true })
      if (!event.target.value) setValue('follow_up_done', false)
    }} /></Field>
    {activity && watch('follow_up_date') && <label className="check-field"><input type="checkbox" {...register('follow_up_done')} /> Follow-up done</label>}
  </FormDialog>
}
