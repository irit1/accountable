import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import type { Organization } from '../../api/types'
import { changedFields } from '../../api/client'
import { useSave } from '../../api/queries'
import { Field, FormDialog, fieldError, optionalText } from '../../components/FormDialog'

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name.'),
  website: z.string().refine(value => {
    if (!value.trim()) return true
    try {
      const url = new URL(value.includes('://') ? value.trim() : `https://${value.trim()}`)
      return (url.protocol === 'https:' || url.protocol === 'http:') && !!url.hostname && !url.username
    } catch { return false }
  }, 'Enter a valid HTTP or HTTPS website.'),
  industry: z.string(), notes: z.string(),
})

export function OrganizationForm({ record, onClose }: { record: Organization | null; onClose: () => void }) {
  const mutation = useSave<Organization>('organizations', record?.id)
  const { register, handleSubmit, formState: { errors } } = useForm<z.input<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { name: record?.name ?? '', website: record?.website ?? '', industry: record?.industry ?? '', notes: record?.notes ?? '' },
  })
  const submit = handleSubmit(async values => {
    const body = { name: values.name.trim(), website: optionalText(values.website), industry: optionalText(values.industry), notes: optionalText(values.notes) }
    try { await mutation.mutateAsync(record ? changedFields(record, body) : body); onClose() }
    catch { /* Leave entered values available. */ }
  })
  return <FormDialog title={record ? 'Edit organization' : 'Add organization'} onClose={onClose} onSubmit={submit} busy={mutation.isPending} error={mutation.error}>
    <Field label="Name" required error={fieldError(mutation.error, 'name', errors.name?.message)}><input {...register('name')} /></Field>
    <Field label="Website" error={fieldError(mutation.error, 'website', errors.website?.message)}><input {...register('website')} placeholder="company.example" /></Field>
    <Field label="Industry" error={fieldError(mutation.error, 'industry', errors.industry?.message)}><input {...register('industry')} /></Field>
    <Field label="Notes" error={fieldError(mutation.error, 'notes', errors.notes?.message)}><textarea {...register('notes')} rows={4} /></Field>
  </FormDialog>
}
