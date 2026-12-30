// Shrinks photos in the browser before upload.
// A raw iPhone photo is 3 to 5 MB; a 1600px JPEG is about 300 KB and plenty for a grid
// and a later close-up. Less to upload on cell data, less storage on the free tier.

const MAX_EDGE = 1600
const QUALITY = 0.82

// One photo from the camera app or the photo library.
export async function shrinkPhoto(file: File): Promise<Blob> {
  // Respect the EXIF rotation so a portrait shot doesn't land sideways.
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  try {
    return await toJpeg(bitmap, bitmap.width, bitmap.height)
  } finally {
    bitmap.close()
  }
}

// One frame from the live camera (rapid capture). Same size and quality as a photo.
export function grabFrame(video: HTMLVideoElement): Promise<Blob> {
  if (!video.videoWidth || !video.videoHeight) {
    return Promise.reject(new Error('The camera is still starting'))
  }
  return toJpeg(video, video.videoWidth, video.videoHeight)
}

async function toJpeg(source: CanvasImageSource, srcWidth: number, srcHeight: number): Promise<Blob> {
  const scale = Math.min(1, MAX_EDGE / Math.max(srcWidth, srcHeight))
  const width = Math.round(srcWidth * scale)
  const height = Math.round(srcHeight * scale)

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error("This browser can't resize photos")
  ctx.drawImage(source, 0, 0, width, height)

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', QUALITY))
  if (!blob) throw new Error("Couldn't read that photo")
  return blob
}
