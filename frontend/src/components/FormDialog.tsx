import type { FormEvent, ReactNode } from 'react'
import { useRef, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ApiError } from '../api/client'

export function Field({ label, required, error, children }: { label: string; required?: boolean; error?: string; children: ReactNode }) {
  return <label className="form-field"><span>{label}{required && <span className="required"> *</span>}</span>{children}{error && <span role="alert" className="field-error">{error}</span>}</label>
}

export function FormDialog({ title, children, onSubmit, onClose, busy, error, submitLabel = 'Save changes', description }: {
  title: string; children: ReactNode; onSubmit: (event: FormEvent<HTMLFormElement>) => void | Promise<void>
  onClose: () => void; busy?: boolean; error?: Error | null; submitLabel?: string; description?: string
}) {
  const priorFocus = useRef<HTMLElement | null>(null)
  const submitting = useRef(false)
  const [validating, setValidating] = useState(false)
  const locked = busy || validating
  async function submit(event: FormEvent<HTMLFormElement>) {
    if (busy || submitting.current) { event.preventDefault(); return }
    submitting.current = true
    setValidating(true)
    try { await onSubmit(event) }
    finally { submitting.current = false; setValidating(false) }
  }
  function close() {
    if (locked) return
    const target = priorFocus.current
    onClose()
    requestAnimationFrame(() => target?.isConnected && target.focus())
  }
  return <Dialog.Root open onOpenChange={open => { if (!open) close() }}>
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className="dialog" onOpenAutoFocus={() => { priorFocus.current = document.activeElement as HTMLElement }}
        onCloseAutoFocus={event => { event.preventDefault(); priorFocus.current?.focus() }} onEscapeKeyDown={event => { if (locked) event.preventDefault() }} onPointerDownOutside={event => event.preventDefault()}>
        <div className="dialog-heading">
          <Dialog.Title>{title}</Dialog.Title>
          <button type="button" className="icon-button" aria-label="Close dialog" disabled={locked} onClick={close}><X size={20} /></button>
        </div>
        <Dialog.Description className={description ? 'muted' : 'sr-only'}>{description ?? title}</Dialog.Description>
        <form onSubmit={submit} className="form-body" noValidate>
          {children}
          {error && <div role="alert" className="form-error">
            {error.message}
            {error instanceof ApiError && error.conflicts.length > 0 && <ul>{error.conflicts.map(deal => <li key={deal.id}><Link to={`/deals/${deal.id}`} onClick={close}>{deal.name}</Link></li>)}</ul>}
          </div>}
          <div className="dialog-actions">
            <button type="button" className="secondary" onClick={close} disabled={locked}>Cancel</button>
            <button type="submit" className="primary" disabled={locked}>{locked ? 'Saving…' : submitLabel}</button>
          </div>
        </form>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
}

export function fieldError(error: Error | null, field: string, local?: string) {
  return local ?? (error instanceof ApiError ? error.fields[field] : undefined)
}

export const optionalText = (value: string) => value.trim() || null
