'use client'

import { ExternalLink, Trash2 } from 'lucide-react'
import { type SubmitHandler, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { FeedbackList } from '~/components/mood-board/item-card'
import { ItemMedia } from '~/components/mood-board/item-media'
import { REACTIONS } from '~/components/mood-board/reactions'
import { Button } from '~/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog'
import { Label } from '~/components/ui/label'
import { Textarea } from '~/components/ui/textarea'
import { zodFormResolver } from '~/lib/forms/zod-form-resolver'
import { cn } from '~/lib/utils'
import {
  MOOD_BOARD_REACTIONS,
  type MoodBoardItem,
} from '~/server/domains/mood-board/mood-board.types'
import {
  type MoodBoardFeedbackFormData,
  moodBoardFeedbackFormSchema,
} from '~/server/domains/mood-board/mood-board.validator'
import { api } from '~/trpc/react'

type ItemDialogProps = {
  item: MoodBoardItem
  currentUserId: string
  canEdit: boolean
  onClose: () => void
}

export function ItemDialog({ item, currentUserId, canEdit, onClose }: Readonly<ItemDialogProps>) {
  const utils = api.useUtils()
  const mine = item.feedback.find(({ userId }) => userId === currentUserId)
  const others = item.feedback.filter(({ userId }) => userId !== currentUserId)
  const link = item.type === 'IMAGE' ? item.sourceUrl : item.url

  const { register, handleSubmit, watch, setValue, formState } = useForm<MoodBoardFeedbackFormData>(
    {
      resolver: zodFormResolver(moodBoardFeedbackFormSchema),
      defaultValues: { reaction: mine?.reaction ?? null, note: mine?.note ?? '' },
    }
  )
  const reaction = watch('reaction')

  const finish = async (message: string) => {
    await utils.moodBoard.get.invalidate()
    toast.success(message)
    onClose()
  }
  const setFeedback = api.moodBoard.setFeedback.useMutation({
    onSuccess: () => finish('Your thoughts are saved'),
    onError: (error) => toast.error(error.message),
  })
  const deleteItem = api.moodBoard.deleteItem.useMutation({
    onSuccess: () => finish('Removed from your mood board'),
    onError: (error) => toast.error(error.message),
  })
  const isPending = setFeedback.isPending || deleteItem.isPending

  const onSubmit: SubmitHandler<MoodBoardFeedbackFormData> = (data) => {
    setFeedback.mutate({ itemId: item.id, ...data })
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-xl'>
        <DialogHeader>
          <DialogTitle>{canEdit ? 'What do you think?' : 'Inspiration'}</DialogTitle>
          <DialogDescription>
            Everyone planning this wedding can see reactions and notes.
          </DialogDescription>
        </DialogHeader>

        <div className='overflow-hidden rounded-lg border border-border'>
          <ItemMedia item={item} />
        </div>
        {link && (
          <a
            href={link}
            target='_blank'
            rel='noopener noreferrer'
            className='flex items-center gap-1.5 text-primary text-sm underline-offset-4 hover:underline'
          >
            <ExternalLink className='h-4 w-4 shrink-0' aria-hidden />
            <span className='truncate'>
              {item.type === 'IMAGE' ? `From ${new URL(link).hostname}` : 'Open on Pinterest'}
            </span>
          </a>
        )}
        <FeedbackList feedback={canEdit ? others : item.feedback} />

        {canEdit && (
          <form onSubmit={handleSubmit(onSubmit)} className='flex flex-col gap-4'>
            <fieldset className='flex flex-wrap gap-2' disabled={isPending}>
              <legend className='mb-2 font-medium text-sm'>Your reaction</legend>
              {MOOD_BOARD_REACTIONS.map((value) => {
                const { label, icon: Icon } = REACTIONS[value]
                const isSelected = reaction === value
                return (
                  <Button
                    key={value}
                    type='button'
                    variant='outline'
                    aria-pressed={isSelected}
                    className={cn('h-11', isSelected && 'border-primary bg-primary/10')}
                    onClick={() =>
                      setValue('reaction', isSelected ? null : value, { shouldDirty: true })
                    }
                  >
                    <Icon aria-hidden />
                    {label}
                  </Button>
                )
              })}
            </fieldset>

            <div className='flex flex-col gap-2'>
              <Label htmlFor='mood-board-note'>Your note</Label>
              <Textarea
                id='mood-board-note'
                placeholder='I love the candles, but in white'
                disabled={isPending}
                aria-invalid={Boolean(formState.errors.note)}
                aria-describedby={formState.errors.note ? 'mood-board-note-error' : undefined}
                {...register('note')}
              />
              {formState.errors.note && (
                <p id='mood-board-note-error' role='alert' className='text-destructive text-sm'>
                  {formState.errors.note.message}
                </p>
              )}
            </div>

            <div className='flex items-center justify-between gap-4'>
              <Button
                type='button'
                variant='ghost'
                className='h-11 text-destructive'
                disabled={isPending}
                onClick={() => {
                  if (window.confirm('Remove this from your mood board, with everyone’s notes?')) {
                    deleteItem.mutate({ itemId: item.id })
                  }
                }}
              >
                <Trash2 aria-hidden />
                Remove
              </Button>
              <Button type='submit' className='h-11' disabled={isPending || !formState.isDirty}>
                {setFeedback.isPending ? 'Saving...' : 'Save'}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
