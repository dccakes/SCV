export const MAX_PHOTOS = 4

type SharedDraft = { text: string; imageUris: string[] }

type SharedItem = { shareType: string; value: string; contentUri?: string | null }

/** Turns what another app shared into an unsent message, or null when there is nothing usable. */
export const toDraft = (items: readonly SharedItem[]): SharedDraft | null => {
  const text = items
    .filter(({ shareType }) => shareType === 'text' || shareType === 'url')
    .map(({ value }) => value.trim())
    .filter(Boolean)
    .join('\n')
  const imageUris = items
    .filter(({ shareType }) => shareType === 'image')
    .map(({ contentUri, value }) => contentUri ?? value)
    .slice(0, MAX_PHOTOS)
  return text || imageUris.length > 0 ? { text, imageUris } : null
}
