import { useEffect, useState, type FormEvent } from 'react'
import {
  EXIT_REASONS,
  fetchItemDetails,
  ITEM_FIELDS,
  removeItem,
  saveItemDetails,
  type ExitReason,
  type ItemDetails,
} from './lib/item'

type Props = {
  id: string
  photoUrl: string | null
  onClose: () => void
  onSaved: () => void
  startRemoving?: boolean // opened from "Remove an item": jump straight to how it left
}

// Text in the form is always a string; blank in the form is null in the database.
type Form = Record<keyof ItemDetails, string>

function toForm(d: ItemDetails): Form {
  const f = {} as Form
  for (const k of ITEM_FIELDS) f[k] = d[k] ?? ''
  // A rough date is fine: the form edits month and year, stored as the 1st of the month.
  f.acquired_on = f.acquired_on.slice(0, 7)
  return f
}

function changedFields(before: Form, after: Form): Partial<ItemDetails> {
  const out: Partial<ItemDetails> = {}
  for (const k of ITEM_FIELDS) {
    const value = after[k].trim()
    if (value === before[k].trim()) continue
    out[k] = value === '' ? null : k === 'acquired_on' ? `${value}-01` : value
  }
  return out
}

const US_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL']
const COLORS = [
  'Black',
  'White',
  'Cream',
  'Gray',
  'Charcoal',
  'Navy',
  'Blue',
  'Light blue',
  'Green',
  'Olive',
  'Brown',
  'Tan',
  'Beige',
  'Burgundy',
  'Red',
  'Pink',
  'Purple',
  'Yellow',
  'Orange',
  'Multi',
]
const OTHER = '__other'

// Stored as short keys so the labels can change without touching the data.
const CONDITIONS = [
  ['new', 'New'],
  ['good', 'Used but good'],
  ['falling_apart', 'Falling apart'],
] as const

// A dropdown for the common answers, with "Other…" for anything off the list
// (pants like 33x34, a suit like 44XL, a color like "Sage"). A saved value that isn't
// on the list opens straight into the typed box, so nothing you saved disappears.
function PickField({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: string[]
  value: string
  onChange: (v: string) => void
}) {
  const [custom, setCustom] = useState(value !== '' && !options.includes(value))
  return (
    <label>
      {label}
      <select
        value={custom ? OTHER : value}
        onChange={(e) => {
          const v = e.target.value
          if (v === OTHER) {
            setCustom(true)
            onChange('')
          } else {
            setCustom(false)
            onChange(v)
          }
        }}
      >
        <option value="" />
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
        <option value={OTHER}>Other…</option>
      </select>
      {custom && <input aria-label={`${label}, typed`} autoFocus value={value} onChange={(e) => onChange(e.target.value)} />}
    </label>
  )
}

// Tap a hanger in the grid: its photo up top, the details below, Save to keep them.
export default function ItemDetail({ id, photoUrl, onClose, onSaved, startRemoving = false }: Props) {
  const [saved, setSaved] = useState<Form | null>(null)
  const [form, setForm] = useState<Form | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [removing, setRemoving] = useState(startRemoving)

  useEffect(() => {
    let current = true
    fetchItemDetails(id).then(
      (d) => {
        if (!current) return
        setSaved(toForm(d))
        setForm(toForm(d))
      },
      (e: unknown) => current && setError((e as { message?: string })?.message ?? String(e)),
    )
    return () => {
      current = false
    }
  }, [id])

  const changes = saved && form ? changedFields(saved, form) : {}
  const dirty = Object.keys(changes).length > 0

  function close() {
    if (dirty && !window.confirm('Discard your changes?')) return
    onClose()
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!dirty) return onClose()
    setBusy(true)
    setError(null)
    try {
      await saveItemDetails(id, changes)
      onSaved()
      onClose()
    } catch (err) {
      setError((err as { message?: string })?.message ?? String(err))
      setBusy(false)
    }
  }

  // Picking how it left is the confirmation: one tap removes it and frees the hanger.
  async function onRemove(reason: ExitReason) {
    setBusy(true)
    setError(null)
    try {
      await removeItem(id, reason)
      onSaved()
      onClose()
    } catch (err) {
      setError((err as { message?: string })?.message ?? String(err))
      setBusy(false)
    }
  }

  const set = (key: keyof Form) => (v: string) => setForm((f) => (f ? { ...f, [key]: v } : f))

  const field = (key: keyof Form) => ({
    value: form?.[key] ?? '',
    onChange: (e: { target: { value: string } }) => setForm((f) => (f ? { ...f, [key]: e.target.value } : f)),
  })

  return (
    <div className="detail" role="dialog" aria-modal="true" aria-label="Item details">
      <div className="detail-bar">
        <button type="button" className="link" onClick={close}>
          Close
        </button>
        <button type="submit" form="item-form" disabled={!form || busy}>
          {busy ? 'Saving…' : 'Save'}
        </button>
      </div>

      {photoUrl ? <img className="detail-photo" src={photoUrl} alt={form?.name || 'Closet item'} /> : null}

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {!form ? (
        !error && <p className="hint">Loading…</p>
      ) : (
        <form id="item-form" className="detail-form" onSubmit={onSubmit}>
          <label>
            Name
            <input {...field('name')} />
          </label>
          <div className="pair">
            <label>
              Brand
              <input {...field('brand')} />
            </label>
            <PickField label="Color" options={COLORS} value={form.color} onChange={set('color')} />
          </div>
          <div className="pair">
            <PickField label="US size" options={US_SIZES} value={form.us_size} onChange={set('us_size')} />
            <label>
              Condition
              <select {...field('condition')}>
                <option value="" />
                {CONDITIONS.map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Got it around
            <input type="month" {...field('acquired_on')} />
          </label>
          <label>
            Notes
            <textarea rows={3} {...field('notes')} />
          </label>
        </form>
      )}

      {form && (
        <div className="remove">
          {!removing ? (
            <button type="button" className="danger" disabled={busy} onClick={() => setRemoving(true)}>
              Remove from closet
            </button>
          ) : (
            <>
              <p>How did it leave?</p>
              <div className="reasons">
                {EXIT_REASONS.map(([key, label]) => (
                  <button key={key} type="button" disabled={busy} onClick={() => onRemove(key)}>
                    {label}
                  </button>
                ))}
              </div>
              <button type="button" className="link" disabled={busy} onClick={() => setRemoving(false)}>
                Cancel
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
