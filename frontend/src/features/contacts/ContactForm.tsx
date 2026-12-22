import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import type { Contact } from '../../api/types'
import { changedFields } from '../../api/client'
import { useOrganizations, useSave } from '../../api/queries'
import { Field, FormDialog, fieldError, optionalText } from '../../components/FormDialog'
import { SearchPicker } from '../../components/SearchPicker'
import { QueryState } from '../../components/QueryState'

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name.'),
  organization_id: z.number().nullable().refine(value => value !== null, 'Choose an organization.'),
  email: z.string().refine(value => !value.trim() || z.email().safeParse(value.trim()).success, 'Enter a valid work email address.'),
  phone: z.string(), job_title: z.string(),
  status: z.enum(['lead', 'qualified', 'customer']),
  is_relevant: z.enum(['true', 'false']),
})

export function ContactForm({ record, organizationId, onClose }: { record: Contact | null; organizationId?: number; onClose: () => void }) {
  const organizations = useOrganizations()
  const mutation = useSave<Contact>('contacts', record?.id)
  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<z.input<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: record?.name ?? '', organization_id: record?.organization_id ?? organizationId ?? null,
      email: record?.email ?? '', phone: record?.phone ?? '', job_title: record?.job_title ?? '',
      status: record?.status ?? 'lead', is_relevant: record?.is_relevant === false ? 'false' : 'true',
    },
  })
  const submit = handleSubmit(async values => {
    const body = {
      name: values.name.trim(), organization_id: values.organization_id, email: optionalText(values.email),
      phone: optionalText(values.phone), job_title: optionalText(values.job_title), status: values.status,
      is_relevant: values.is_relevant === 'true',
    }
    try { await mutation.mutateAsync(record ? changedFields(record, body) : body); onClose() }
    catch { /* Preserve the form and show the API error. */ }
  })
  const choices = (organizations.data?.items ?? []).map(row => ({ id: row.id, name: row.name, deleted: false }))
  return <FormDialog title={record ? 'Edit contact' : 'Add contact'} onClose={onClose} onSubmit={submit} busy={mutation.isPending} error={mutation.error}>
    <Field label="Name" required error={fieldError(mutation.error, 'name', errors.name?.message)}><input {...register('name')} /></Field>
    <QueryState error={organizations.error} stale={!!organizations.data} retry={() => void organizations.refetch()} />
    <SearchPicker label="Organization" plural="organizations" required value={watch('organization_id')} choices={choices} retained={record?.organization} emptyOrganization
      onChange={value => setValue('organization_id', value, { shouldValidate: true })} error={fieldError(mutation.error, 'organization_id', errors.organization_id?.message)} />
    <div className="form-grid">
      <Field label="Work email" error={fieldError(mutation.error, 'email', errors.email?.message)}><input type="email" {...register('email')} /></Field>
      <Field label="Phone" error={fieldError(mutation.error, 'phone')}><input type="tel" {...register('phone')} /></Field>
    </div>
    <Field label="Job title" error={fieldError(mutation.error, 'job_title')}><input {...register('job_title')} /></Field>
    <div className="form-grid">
      <Field label="Status" required error={fieldError(mutation.error, 'status')}><select {...register('status')}><option value="lead">Lead</option><option value="qualified">Qualified</option><option value="customer">Customer</option></select></Field>
      <Field label="Relevance" required error={fieldError(mutation.error, 'is_relevant')}><select {...register('is_relevant')}><option value="true">Relevant</option><option value="false">No longer relevant</option></select></Field>
    </div>
  </FormDialog>
}
