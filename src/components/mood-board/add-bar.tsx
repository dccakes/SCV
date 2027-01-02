'use client'

import { Upload } from 'lucide-react'
import { useState } from 'react'
import { type SubmitHandler, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import type { z } from 'zod'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { VendorImagePicker } from '~/components/vendor/vendor-image-picker'
import { zodFormResolver } from '~/lib/forms/zod-form-resolver'
import { MAX_MOOD_BOARD_BATCH } from '~/lib/upload-config'
import { addMoodBoardLinkSchema } from '~/server/domains/mood-board/mood-board.validator'
import { api } from '~/trpc/react'

type AddBarProps = {
  isUploading: boolean
  onUpload: () => void
}

type LinkFormData = z.infer<typeof addMoodBoardLinkSchema>
type FoundImages = { sourceUrl: string; imageUrls: string[] }

export function AddBar({ isUploading, onUpload }: Readonly<AddBarProps>) {
  const [found, setFound] = useState<FoundImages | null>(null)
  const utils = api.useUtils()
  const { register, handleSubmit, reset, formState } = useForm<LinkFormData>({
    resolver: zodFormResolver(addMoodBoardLinkSchema),
    defaultValues: { url: '' },
  })
  const error = formState.errors.url?.message

  const addLink = api.moodBoard.addLink.useMutation({
    onSuccess: async (result) => {
      if (result.kind === 'choose_images') {
        setFound(result)
        return
      }
      reset()
      await utils.moodBoard.get.invalidate()
      toast.success('Added to your mood board')
    },
    onError: (failure) => toast.error(failure.message),
  })
  const addLinkedImages = api.moodBoard.addLinkedImages.useMutation({
    onSuccess: async ({ added, failed }) => {
      reset()
      await utils.moodBoard.get.invalidate()
      toast.success(
        failed > 0
          ? `Added ${added}. ${failed} couldn't be copied from that site.`
          : `Added ${added} ${added === 1 ? 'image' : 'images'}`
      )
    },
    onError: (failure) => toast.error(failure.message),
  })
  const isPending = addLink.isPending || addLinkedImages.isPending

  const onSubmit: SubmitHandler<LinkFormData> = (data) => addLink.mutate(data)

  return (
    <section aria-label='Add inspiration' className='rounded-xl border border-border bg-card p-4'>
      <div className='flex flex-col gap-4 md:flex-row md:items-end'>
        <form
          noValidate
          onSubmit={handleSubmit(onSubmit)}
          className='flex flex-1 flex-col gap-2 md:flex-row md:items-end'
        >
          <div className='flex flex-1 flex-col gap-2'>
            <Label htmlFor='mood-board-link'>Paste a link from Pinterest or any website</Label>
            <Input
              id='mood-board-link'
              type='url'
              inputMode='url'
              placeholder='https://'
              className='h-11'
              disabled={isPending}
              aria-invalid={Boolean(error)}
              aria-describedby='mood-board-link-help'
              {...register('url')}
            />
          </div>
          <Button type='submit' className='h-11' disabled={isPending}>
            {isPending ? 'Adding...' : 'Add link'}
          </Button>
        </form>
        <Button
          type='button'
          variant='outline'
          className='h-11'
          onClick={onUpload}
          disabled={isUploading}
        >
          <Upload aria-hidden />
          {isUploading ? 'Uploading...' : 'Upload images'}
        </Button>
      </div>
      <p
        id='mood-board-link-help'
        role={error ? 'alert' : undefined}
        className={error ? 'mt-2 text-destructive text-sm' : 'mt-2 text-muted-foreground text-sm'}
      >
        {error ??
          'Pinterest boards need to be public. You can also drop or paste images anywhere on this page.'}
      </p>

      {found && (
        <VendorImagePicker
          candidates={found.imageUrls}
          maxSelect={MAX_MOOD_BOARD_BATCH}
          onClose={() => setFound(null)}
          onConfirm={(imageUrls) => {
            setFound(null)
            addLinkedImages.mutate({ sourceUrl: found.sourceUrl, imageUrls })
          }}
        />
      )}
    </section>
  )
}
