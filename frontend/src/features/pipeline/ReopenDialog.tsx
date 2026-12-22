import { useState } from 'react'
import { Field, FormDialog } from '../../components/FormDialog'
import { isCloseDateAllowed } from '../../lib/dates'

export function ReopenDialog({ name, today, onClose, onConfirm }: { name: string; today: string; onClose: () => void; onConfirm: (date: string) => void }) {
  const [date, setDate] = useState('')
  const [error, setError] = useState('')
  return <FormDialog title="Reopen deal" description={`Choose a new expected close date for ${name}.`} onClose={onClose} submitLabel="Reopen deal"
    onSubmit={event => {
      event.preventDefault()
      if (!isCloseDateAllowed(date, today, false)) { setError('Choose a new expected close date.'); return }
      onConfirm(date)
    }}>
    <Field label="Expected close date" required error={error}><input type="date" value={date} onChange={event => setDate(event.target.value)} /></Field>
  </FormDialog>
}
