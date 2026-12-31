import { useEffect, useState, type FormEvent } from 'react'
import { fetchItemDetails, ITEM_FIELDS, saveItemDetails, type ItemDetails } from './lib/item'

type Props = {
  id: string
  photoUrl: string | null
  onClose: () => void
  onSaved: () => void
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

// Tap a hanger in the grid: its photo up top, the details below, Save to keep them.
export default function ItemDetail({ id, photoUrl, onClose, onSaved }: Props) {
  const [saved, setSaved] = useState<Form | null>(null)
  const [form, setForm] = useState<Form | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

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
            <input placeholder="White waffle knit" {...field('name')} />
          </label>
          <div className="pair">
            <label>
              Brand
              <input placeholder="Uniqlo" {...field('brand')} />
            </label>
            <label>
              Color
              <input placeholder="White" {...field('color')} />
            </label>
          </div>
          <div className="pair">
            <label>
              Tag size
              <input placeholder="As printed: 50, M, 16.5" {...field('tag_size')} />
            </label>
            <label>
              US size
              <input list="us-sizes" placeholder="L" {...field('us_size')} />
            </label>
          </div>
          <datalist id="us-sizes">
            {US_SIZES.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
          <div className="pair">
            <label>
              Where from
              <input placeholder="Store, gift, thrift" {...field('source')} />
            </label>
            <label>
              Got it around
              <input type="month" {...field('acquired_on')} />
            </label>
          </div>
          <label>
            Modifications
            <textarea rows={2} placeholder="Hemmed, taken in" {...field('modifications')} />
          </label>
          <label>
            Notes
            <textarea rows={3} {...field('notes')} />
          </label>
        </form>
      )}
    </div>
  )
}
