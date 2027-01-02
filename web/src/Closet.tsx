import { useState } from 'react'
import AddItem from './AddItem'
import ItemDetail from './ItemDetail'
import { FULL_MESSAGE, type ClosetMode } from './lib/config'
import { setMode } from './lib/settings'
import { useCloset } from './lib/useCloset'
import { useOpenNag } from './lib/useOpenNag'
import RapidCapture from './RapidCapture'

// The home screen: the hanger counter on top, your active items as a photo grid below.
export default function Closet() {
  const { closet, error, reload } = useCloset()
  const [capturing, setCapturing] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const [picking, setPicking] = useState(false) // "Remove an item": next tap goes to how it left
  const [modeError, setModeError] = useState<string | null>(null)
  const [switching, setSwitching] = useState(false)
  const nag = useOpenNag()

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

  function pickToRemove() {
    nag.dismiss()
    setPicking(true)
  }

  async function switchMode(mode: ClosetMode) {
    if (mode === closet?.mode) return
    setSwitching(true)
    setModeError(null)
    try {
      await setMode(mode)
      reload()
    } catch (err) {
      setModeError((err as { message?: string })?.message ?? String(err))
    } finally {
      setSwitching(false)
    }
  }

  return (
    <section className="closet">
      {over > 0 && (
        <div className="over-banner" role="status">
          <span>
            {closet.used} / {closet.limit}. {over} over.
          </span>
          <button type="button" onClick={pickToRemove}>
            Remove one
          </button>
        </div>
      )}

      <p className="counter" aria-label={`${closet.used} of ${closet.limit} hangers used`}>
        {closet.used} / {closet.limit}
      </p>

      <div className="mode" role="group" aria-label="Mode">
        {(['strict', 'flex'] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={closet.mode === m}
            disabled={switching}
            onClick={() => switchMode(m)}
          >
            {m === 'strict' ? 'Strict' : 'Flex'}
          </button>
        ))}
      </div>
      <p className="hint">
        {closet.mode === 'flex' ? `Up to ${closet.cap}, nagging past ${closet.limit}.` : `Hard stop at ${closet.cap}.`}
      </p>
      {modeError && (
        <p className="error" role="alert">
          {modeError}
        </p>
      )}

      {full ? (
        <div className="full" role="alert">
          <p>{FULL_MESSAGE}</p>
          <button type="button" onClick={pickToRemove}>
            Remove an item
          </button>
        </div>
      ) : (
        <>
          <AddItem full={full} onAdded={reload} />
          <button type="button" className="secondary" onClick={() => setCapturing(true)}>
            Rapid capture
          </button>
        </>
      )}

      {picking && (
        <div className="picking" role="status">
          <span>Tap the item you're trading out.</span>
          <button type="button" className="link" onClick={() => setPicking(false)}>
            Cancel
          </button>
        </div>
      )}

      {over > 0 && nag.open && !picking && !openId && !capturing && (
        <div className="nag-sheet" role="dialog" aria-modal="true" aria-label="Over 100">
          <p className="counter">
            {closet.used} / {closet.limit}
          </p>
          <p>
            You're {over} over {closet.limit}. Trade something out.
          </p>
          <button type="button" onClick={pickToRemove}>
            Pick one to remove
          </button>
          <button type="button" className="link" onClick={nag.dismiss}>
            Not now
          </button>
        </div>
      )}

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
          startRemoving={picking}
          onSaved={reload}
          onClose={() => {
            setOpenId(null)
            setPicking(false)
          }}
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
