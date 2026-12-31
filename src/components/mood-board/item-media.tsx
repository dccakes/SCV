import Image from 'next/image'
import { getPinEmbedUrl } from '~/server/domains/mood-board/mood-board.rules'
import type { MoodBoardItem } from '~/server/domains/mood-board/mood-board.types'

/** The item itself: our stored image, or Pinterest's own embed of a pin or board. */
export function ItemMedia({ item }: Readonly<{ item: MoodBoardItem }>) {
  if (item.type === 'PINTEREST_BOARD') {
    const board = new URL(item.url).pathname
    return (
      <iframe
        src={`/embed/pinterest-board.html?board=${encodeURIComponent(board)}`}
        title='Pinterest board'
        loading='lazy'
        // No allow-same-origin: Pinterest's script must not reach the app.
        sandbox='allow-scripts allow-popups allow-popups-to-escape-sandbox'
        className='block h-[440px] w-full bg-white'
      />
    )
  }

  const pinEmbedUrl = item.type === 'PINTEREST_PIN' ? getPinEmbedUrl(item.url) : null
  if (pinEmbedUrl) {
    return (
      <iframe
        src={pinEmbedUrl}
        title='Pinterest pin'
        loading='lazy'
        className='block h-[420px] w-full bg-white'
      />
    )
  }

  return (
    <Image
      src={item.url}
      alt={item.name ?? 'Inspiration image'}
      width={800}
      height={800}
      sizes='(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw'
      className='h-auto w-full'
    />
  )
}
