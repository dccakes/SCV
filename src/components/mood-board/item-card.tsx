import { MessageSquarePlus } from 'lucide-react'
import { ItemMedia } from '~/components/mood-board/item-media'
import { REACTIONS } from '~/components/mood-board/reactions'
import { Button } from '~/components/ui/button'
import type { MoodBoardFeedback, MoodBoardItem } from '~/server/domains/mood-board/mood-board.types'

type ItemCardProps = {
  item: MoodBoardItem
  canEdit: boolean
  onOpen: () => void
}

export function ItemCard({ item, canEdit, onOpen }: Readonly<ItemCardProps>) {
  const media = <ItemMedia item={item} />

  return (
    <article className='overflow-hidden rounded-xl border border-border bg-card'>
      {item.type === 'IMAGE' ? (
        <button
          type='button'
          onClick={onOpen}
          aria-label={`Open ${item.name ?? 'image'}`}
          className='block w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset'
        >
          {media}
        </button>
      ) : (
        media
      )}

      <div className='flex flex-col gap-3 p-3'>
        <FeedbackList feedback={item.feedback} />
        <Button type='button' variant='ghost' className='h-11 self-start px-3' onClick={onOpen}>
          <MessageSquarePlus aria-hidden />
          {canEdit ? 'React or add a note' : 'View details'}
        </Button>
      </div>
    </article>
  )
}

export function FeedbackList({ feedback }: Readonly<{ feedback: MoodBoardFeedback[] }>) {
  if (feedback.length === 0) return null

  return (
    <ul className='flex flex-col gap-2'>
      {feedback.map(({ userId, authorName, reaction, note }) => {
        const details = reaction && REACTIONS[reaction]
        return (
          <li key={userId} className='text-sm'>
            <span className='flex items-center gap-1.5 text-muted-foreground'>
              {details && <details.icon className='h-4 w-4 shrink-0' aria-hidden />}
              <span className='truncate'>
                {authorName}
                {details && `: ${details.label}`}
              </span>
            </span>
            {note && <p className='mt-0.5 whitespace-pre-line break-words'>{note}</p>}
          </li>
        )
      })}
    </ul>
  )
}
