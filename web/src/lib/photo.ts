// Shrinks a camera photo in the browser before upload.
// A raw iPhone photo is 3 to 5 MB; a 1600px JPEG is about 300 KB and plenty for a grid
// and a later close-up. Less to upload on cell data, less storage on the free tier.

const MAX_EDGE = 1600
const QUALITY = 0.82

export async function shrinkPhoto(file: File): Promise<Blob> {
  // Respect the EXIF rotation so a portrait shot doesn't land sideways.
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  try {
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height))
    const width = Math.round(bitmap.width * scale)
    const height = Math.round(bitmap.height * scale)

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error("This browser can't resize photos")
    ctx.drawImage(bitmap, 0, 0, width, height)

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', QUALITY))
    if (!blob) throw new Error("Couldn't read that photo")
    return blob
  } finally {
    bitmap.close()
  }
}
