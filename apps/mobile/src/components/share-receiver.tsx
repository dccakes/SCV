import { useRouter } from 'expo-router'
import { useIncomingShare } from 'expo-sharing'
import { useEffect } from 'react'
import { Alert } from 'react-native'

import { useDraft } from '@/lib/draft-context'
import { toPhotoPart } from '@/lib/photos'
import { toDraft } from '@/lib/share'

/** Puts whatever another app shared into the message box, ready for the couple to add to. */
export function ShareReceiver() {
  const router = useRouter()
  const { setDraft } = useDraft()
  const { sharedPayloads, clearSharedPayloads } = useIncomingShare()

  useEffect(() => {
    const shared = toDraft(sharedPayloads)
    if (!shared) return

    const receive = async () => {
      router.navigate('/')
      try {
        const photos = await Promise.all(shared.imageUris.map(toPhotoPart))
        setDraft(() => ({ text: shared.text, photos }))
      } catch {
        Alert.alert("That photo couldn't be opened", 'Try sharing it again.')
      } finally {
        // Also deletes the shared files, so it has to wait until the photos are read.
        clearSharedPayloads()
      }
    }
    receive()
  }, [sharedPayloads, clearSharedPayloads, setDraft, router])

  return null
}
