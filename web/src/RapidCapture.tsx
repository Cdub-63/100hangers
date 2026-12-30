import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { grabFrame, shrinkPhoto } from './lib/photo'
import { useCaptureQueue } from './lib/useCaptureQueue'

// Rapid capture: a live camera inside the app, so each hanger is one tap.
// Snap, and the photo joins a background upload queue while you move to the next hanger.
// If the live camera can't start, you can still pick a batch from the photo library.
// Done closes the screen right away; anything still saving finishes in the background.
type Props = {
  room: number // hangers left before the hard cap when this screen opened
  onSaved: () => void // one photo saved: refresh the grid
  onDone: () => void
}

export default function RapidCapture({ room, onSaved, onDone }: Props) {
  const video = useRef<HTMLVideoElement>(null)
  const library = useRef<HTMLInputElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null) // a one-off problem, not a dead camera
  const [flash, setFlash] = useState(false)
  const { jobs, add, retryFailed, saved, pending, failed } = useCaptureQueue(onSaved)

  const liveCamera = Boolean(navigator.mediaDevices?.getUserMedia)
  const cameraProblem = liveCamera ? cameraError : "This browser can't show a live camera. Pick photos instead."
  const used = saved + pending // photos that count against the cap so far
  const full = used >= room

  // Start the camera on open, stop it on close, and restart it when iOS hands the
  // app back after a trip to another app (iOS ends the camera stream in between).
  useEffect(() => {
    if (!liveCamera) return
    let open = true // false once this screen closes, so a late camera gets shut off

    async function start() {
      if (stream.current?.getVideoTracks().some((t) => t.readyState === 'live')) return
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1920 } },
        })
        if (!open) {
          s.getTracks().forEach((t) => t.stop())
          return
        }
        stream.current?.getTracks().forEach((t) => t.stop())
        stream.current = s
        setCameraError(null)
        if (video.current) {
          video.current.srcObject = s
          await video.current.play().catch(() => {})
        }
      } catch (err) {
        if (!open) return
        const name = (err as { name?: string })?.name
        setCameraError(
          name === 'NotAllowedError'
            ? 'Camera access is off. Allow it for this app, or pick photos instead.'
            : "The camera didn't start. Pick photos instead.",
        )
      }
    }

    void start()
    const onVisible = () => {
      if (document.visibilityState === 'visible') void start()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      open = false
      document.removeEventListener('visibilitychange', onVisible)
      stream.current?.getTracks().forEach((t) => t.stop())
      stream.current = null
    }
  }, [liveCamera])

  async function snap() {
    if (!video.current || full) return
    try {
      add(await grabFrame(video.current))
      setNote(null)
      setFlash(true)
      window.setTimeout(() => setFlash(false), 120)
    } catch (err) {
      setNote((err as { message?: string })?.message ?? String(err))
    }
  }

  async function onPick(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).slice(0, Math.max(0, room - used))
    e.target.value = ''
    for (const file of files) {
      try {
        add(await shrinkPhoto(file))
      } catch (err) {
        setNote((err as { message?: string })?.message ?? String(err))
      }
    }
  }

  return (
    <div className="rapid" role="dialog" aria-label="Rapid capture">
      <div className={flash ? 'viewfinder flash' : 'viewfinder'}>
        <video ref={video} playsInline muted autoPlay />
        {cameraProblem && <p className="camera-error">{cameraProblem}</p>}
      </div>

      <p className="tally" role="status" aria-live="polite">
        {saved} saved
        {pending > 0 && ` · ${pending} saving`}
        {failed > 0 && ` · ${failed} failed`}
        {full && ' · closet is full'}
      </p>

      {note && <p className="error">{note}</p>}

      {jobs.length > 0 && (
        <ul className="strip">
          {jobs.map((j) => (
            <li key={j.id} className={j.status} title={j.error}>
              <img src={j.thumbUrl} alt="" />
            </li>
          ))}
        </ul>
      )}

      {failed > 0 && (
        <div className="failures">
          <p className="error">{jobs.find((j) => j.status === 'failed')?.error}</p>
          <button type="button" onClick={retryFailed}>
            Retry {failed} failed
          </button>
        </div>
      )}

      <div className="controls">
        <button type="button" className="link" onClick={() => library.current?.click()} disabled={full}>
          Pick photos
        </button>
        <button
          type="button"
          className="shutter"
          aria-label="Snap"
          onClick={snap}
          disabled={full || cameraProblem !== null}
        />
        <button type="button" className="link done" onClick={onDone}>
          Done
        </button>
      </div>

      <input ref={library} type="file" accept="image/*" multiple hidden onChange={onPick} />
    </div>
  )
}
