import { shrinkPhoto } from './photo'
import { supabase } from './supabase'

// Capture: one photo becomes one hanger.
// 1. Shrink the photo. 2. Upload it to item-photos/<your user id>/<uuid>.jpg.
// 3. Insert an items row with only photo_path. The database fills in user_id,
// checks it's yours (RLS) and checks the cap (trigger).
export async function addItemFromPhoto(file: File): Promise<void> {
  const userId = await currentUserId()
  await saveItemPhoto(await shrinkPhoto(file), userId)
}

// Who's signed in. Rapid capture asks once per batch, not once per photo.
export async function currentUserId(): Promise<string> {
  if (!supabase) throw new Error('No Supabase keys')
  const { data, error } = await supabase.auth.getUser()
  if (error) throw error
  if (!data.user?.id) throw new Error('Sign in again to add items')
  return data.user.id
}

// Steps 2 and 3, for a photo that's already a small JPEG.
export async function saveItemPhoto(photo: Blob, userId: string): Promise<void> {
  if (!supabase) throw new Error('No Supabase keys')

  // The first folder must be your user id: the storage policy checks exactly that.
  const path = `${userId}/${crypto.randomUUID()}.jpg`

  const upload = await supabase.storage
    .from('item-photos')
    .upload(path, photo, { contentType: 'image/jpeg', upsert: false })
  if (upload.error) throw upload.error

  const insert = await supabase.from('items').insert({ photo_path: path })
  if (insert.error) {
    // The row didn't make it (most likely the closet is full), so don't leave an orphan photo.
    await supabase.storage.from('item-photos').remove([path])
    throw insert.error
  }
}
