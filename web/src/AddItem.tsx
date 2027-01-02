import { useRef, useState, type ChangeEvent } from 'react'
import { addItemFromPhoto } from './lib/addItem'

// The one-tap add: opens the iPhone camera (or the photo library on a computer).
// The button disables at the hard cap, but the database is what really says no.
export default function AddItem({ full, onAdded }: { full: boolean; onAdded: () => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onPick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // let the same photo be picked again after an error
    if (!file) return
    setBusy(true)
    setError(null)
    try {
      await addItemFromPhoto(file)
      onAdded()
    } catch (err) {
      setError((err as { message?: string })?.message ?? String(err))
      // The cap said no: reload so the closet shows it's full and offers Remove.
      if ((err as { code?: string })?.code === 'P0001') onAdded()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="add">
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={onPick}
      />
      <button type="button" disabled={busy || full} onClick={() => input.current?.click()}>
        {busy ? 'Adding…' : full ? 'Closet is full' : 'Add an item'}
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
