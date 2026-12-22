import { useId, useState } from 'react'
import { ChevronDown, Search, X } from 'lucide-react'
import * as Popover from '@radix-ui/react-popover'
import { Link } from 'react-router-dom'
import { summaryLabel } from './RecordLink'
import type { ContactSummary, RecordSummary } from '../api/types'

export type Choice = (RecordSummary | ContactSummary) & { email?: string | null }

export function SearchPicker({ label, plural, value, choices, retained, onChange, required, error, disabled, emptyOrganization }: {
  label: string; plural: string; value: number | null; choices: Choice[]; retained?: Choice | null
  onChange: (id: number | null) => void; required?: boolean; error?: string; disabled?: boolean; emptyOrganization?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const id = useId()
  const selected = choices.find(item => item.id === value) ?? (retained?.id === value ? retained : null)
  const normalized = search.trim().toLocaleLowerCase()
  const matches = choices.filter(item => `${item.name} ${item.email ?? ''}`.toLocaleLowerCase().includes(normalized))
  return <div className="form-field">
    <span id={id}>{label}{required && <span className="required"> *</span>}</span>
    <div className="picker-row">
      <Popover.Root open={open} onOpenChange={next => { setOpen(next); setSearch('') }}>
        <Popover.Trigger asChild>
          <button type="button" className="picker-trigger" aria-label={`${label}: ${selected ? summaryLabel(selected) : 'Choose'}`} disabled={disabled}>
            <span>{selected ? summaryLabel(selected) : `Choose ${label.toLowerCase()}`}</span><ChevronDown size={16} aria-hidden />
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content className="picker-popover" align="start" sideOffset={4}>
            <label className="search-field"><Search size={16} aria-hidden /><input autoFocus aria-label={`Search ${plural}`} placeholder={`Search ${plural}`} value={search} onChange={event => setSearch(event.target.value)} /></label>
            <div className="picker-options" role="listbox" aria-label={plural}>
              {matches.map(item => <button key={item.id} className="picker-option" type="button" role="option" aria-selected={value === item.id} onClick={() => { onChange(item.id); setOpen(false) }}>
                <span>{item.name}</span>{item.email && <small>{item.email}</small>}
              </button>)}
              {!matches.length && <p className="muted">{choices.length ? 'No matching records.' : `No eligible ${plural}.`}</p>}
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {!required && value !== null && <button className="icon-button" type="button" onClick={() => onChange(null)} aria-label={`Clear ${label.toLowerCase()}`}><X size={16} /></button>}
    </div>
    {emptyOrganization && !choices.length && <p className="muted">An active organization is required. <Link className="record-link" to="/organizations">Open Organizations</Link></p>}
    {error && <span className="field-error" role="alert">{error}</span>}
  </div>
}
