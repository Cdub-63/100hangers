import { useEffect, useState } from 'react'
import { currentUserId, saveItemPhoto } from './addItem'

// Rapid capture's upload line. Snapping a photo only drops it in the queue, so the
// shutter is free again at once. Up to two photos upload at a time in the background.
// A failed photo stays in the queue with its error until you retry it.
// onSaved fires after each photo lands, so the grid behind can catch up live,
// even if you close the capture screen while the last few are still saving.

export type CaptureStatus = 'waiting' | 'saving' | 'saved' | 'failed'

export type CaptureJob = {
  id: string
  thumbUrl: string // a local blob: URL for the strip, nothing uploaded yet
  status: CaptureStatus
  error?: string
}

const PARALLEL = 2

// A plain class outside React, so a re-render can never start an upload twice.
class CaptureQueue {
  jobs: CaptureJob[] = []
  private onChange?: (jobs: CaptureJob[]) => void
  private onSaved?: () => void
  private photos = new Map<string, Blob>() // the JPEGs, kept until saved
  private userId: Promise<string> | null = null

  add(photo: Blob) {
    const id = crypto.randomUUID()
    this.photos.set(id, photo)
    this.jobs = [...this.jobs, { id, thumbUrl: URL.createObjectURL(photo), status: 'waiting' }]
    this.changed()
    this.pump()
  }

  retryFailed() {
    this.jobs = this.jobs.map((j) => (j.status === 'failed' ? { ...j, status: 'waiting', error: undefined } : j))
    this.changed()
    this.pump()
  }

  listen(onChange?: (jobs: CaptureJob[]) => void, onSaved?: () => void) {
    this.onChange = onChange
    this.onSaved = onSaved
  }

  freeThumbs() {
    this.jobs.forEach((j) => URL.revokeObjectURL(j.thumbUrl))
  }

  // Start waiting photos until PARALLEL are in flight. Each finished upload calls this again.
  private pump() {
    let inFlight = this.jobs.filter((j) => j.status === 'saving').length
    for (const job of this.jobs) {
      if (inFlight >= PARALLEL) break
      if (job.status !== 'waiting') continue
      inFlight += 1
      this.patch(job.id, { status: 'saving' })
      void this.save(job.id).then(() => this.pump())
    }
  }

  private async save(id: string) {
    try {
      const photo = this.photos.get(id)
      if (!photo) throw new Error('Photo went missing. Snap it again.')
      this.userId ??= currentUserId()
      await saveItemPhoto(photo, await this.userId)
      this.photos.delete(id)
      this.patch(id, { status: 'saved', error: undefined })
      this.onSaved?.()
    } catch (err) {
      this.userId = null // ask again next time, in case the sign-in was the problem
      this.patch(id, { status: 'failed', error: (err as { message?: string })?.message ?? String(err) })
    }
  }

  private patch(id: string, change: Partial<CaptureJob>) {
    this.jobs = this.jobs.map((j) => (j.id === id ? { ...j, ...change } : j))
    this.changed()
  }

  private changed() {
    this.onChange?.(this.jobs)
  }
}

export function useCaptureQueue(onSaved?: () => void) {
  const [queue] = useState(() => new CaptureQueue())
  const [jobs, setJobs] = useState<CaptureJob[]>([])

  // On close, stop updating this screen but keep refreshing the grid until the last photo lands.
  useEffect(() => {
    queue.listen(setJobs, onSaved)
    return () => queue.listen(undefined, onSaved)
  }, [queue, onSaved])

  useEffect(() => () => queue.freeThumbs(), [queue])

  const count = (s: CaptureStatus) => jobs.filter((j) => j.status === s).length
  return {
    jobs,
    add: (photo: Blob) => queue.add(photo),
    retryFailed: () => queue.retryFailed(),
    saved: count('saved'),
    pending: count('waiting') + count('saving'),
    failed: count('failed'),
  }
}
