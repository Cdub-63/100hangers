import { useState } from 'react'
import AddItem from './AddItem'
import ItemDetail from './ItemDetail'
import { useCloset } from './lib/useCloset'
import RapidCapture from './RapidCapture'

// The home screen: the hanger counter on top, your active items as a photo grid below.
export default function Closet() {
  const { closet, error, reload } = useCloset()
  const [capturing, setCapturing] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)

  if (error) {
    return (
      <section className="closet">
        <p className="error">Couldn't load your closet: {error}</p>
        <button type="button" onClick={reload}>
          Try again
        </button>
      </section>
    )
  }

  if (!closet) return <p className="hint">Loading your closet…</p>

  const over = closet.used - closet.limit
  const full = closet.used >= closet.cap

  return (
    <section className="closet">
      <p className="counter" aria-label={`${closet.used} of ${closet.limit} hangers used`}>
        {closet.used} / {closet.limit}
      </p>
      <p className="hint">
        {closet.mode === 'flex' ? `Flex mode. Hard stop at ${closet.cap}.` : `Strict mode. Hard stop at ${closet.cap}.`}
      </p>
      {over > 0 && (
        <p className="nag" role="status">
          {over} over 100. Trade something out.
        </p>
      )}

      <AddItem full={full} onAdded={reload} />
      <button type="button" className="secondary" disabled={full} onClick={() => setCapturing(true)}>
        Rapid capture
      </button>

      {capturing && (
        <RapidCapture
          room={closet.cap - closet.used}
          onSaved={reload}
          onDone={() => {
            setCapturing(false)
            reload()
          }}
        />
      )}

      {openId && (
        <ItemDetail
          id={openId}
          photoUrl={closet.items.find((i) => i.id === openId)?.photoUrl ?? null}
          onSaved={reload}
          onClose={() => setOpenId(null)}
        />
      )}

      {closet.items.length === 0 ? (
        <p className="hint empty">Your closet is empty. Snap your first item.</p>
      ) : (
        <ul className="grid">
          {closet.items.map((item) => (
            <li key={item.id}>
              <button type="button" className="tile" onClick={() => setOpenId(item.id)}>
                {item.photoUrl ? (
                  <img src={item.photoUrl} alt={item.name ?? 'Closet item'} loading="lazy" decoding="async" />
                ) : (
                  <div className="missing">No photo</div>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
