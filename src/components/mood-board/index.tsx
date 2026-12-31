'use client'

import { useCallback, useEffect, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { toast } from 'sonner'
import { AddBar } from '~/components/mood-board/add-bar'
import { ItemCard } from '~/components/mood-board/item-card'
import { ItemDialog } from '~/components/mood-board/item-dialog'
import { uploadFiles } from '~/lib/blob'
import { MAX_FILE_SIZE, MAX_MOOD_BOARD_BATCH, moodBoardFolder } from '~/lib/upload-config'
import type { MoodBoardItem, MoodBoardView } from '~/server/domains/mood-board/mood-board.types'
import { api } from '~/trpc/react'

type MoodBoardProps = {
  weddingId: string
  initialBoard: MoodBoardView
}

const IMAGE_TYPES: Record<string, string[]> = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
  'image/gif': ['.gif'],
}

export function MoodBoard({ weddingId, initialBoard }: Readonly<MoodBoardProps>) {
  const [openItemId, setOpenItemId] = useState<string | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const utils = api.useUtils()
  const { data: board } = api.moodBoard.get.useQuery(undefined, { initialData: initialBoard })
  const { mutateAsync: addImages } = api.moodBoard.addImages.useMutation()
  const { items, canEdit, currentUserId } = board

  const upload = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return
      setIsUploading(true)
      try {
        const uploaded = await uploadFiles(files, {
          // Phones and clipboards reuse names like image.png, so every file gets its own.
          // The extension stays because storage reads the content type from it.
          toPathname: ({ type }) =>
            `${moodBoardFolder(weddingId)}${crypto.randomUUID()}${IMAGE_TYPES[type]?.[0] ?? ''}`,
        })
        await addImages({ images: uploaded.map(({ url, name }) => ({ url, name })) })
        await utils.moodBoard.get.invalidate()
        toast.success(`Added ${uploaded.length} ${uploaded.length === 1 ? 'image' : 'images'}`)
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Failed to upload images')
      } finally {
        setIsUploading(false)
      }
    },
    [addImages, utils, weddingId]
  )

  const isDisabled = !canEdit || isUploading
  const {
    getRootProps,
    getInputProps,
    open: openFilePicker,
    isDragActive,
  } = useDropzone({
    onDrop: upload,
    onDropRejected: () =>
      toast.error(
        `Use up to ${MAX_MOOD_BOARD_BATCH} JPG, PNG, WebP or GIF images of 8 MB or less at a time`
      ),
    accept: IMAGE_TYPES,
    maxSize: MAX_FILE_SIZE,
    maxFiles: MAX_MOOD_BOARD_BATCH,
    noClick: true,
    noKeyboard: true,
    disabled: isDisabled,
  })

  useEffect(() => {
    if (isDisabled) return
    const handlePaste = (event: ClipboardEvent) => {
      const images = [...(event.clipboardData?.files ?? [])].filter(
        ({ type, size }) => type in IMAGE_TYPES && size <= MAX_FILE_SIZE
      )
      if (images.length === 0) return
      event.preventDefault()
      void upload(images)
    }
    document.addEventListener('paste', handlePaste)
    return () => document.removeEventListener('paste', handlePaste)
  }, [isDisabled, upload])

  const openItem = items.find(({ id }) => id === openItemId)
  const pinterestBoards = items.filter(({ type }) => type === 'PINTEREST_BOARD')
  const images = items.filter(({ type }) => type !== 'PINTEREST_BOARD')
  const renderCard = (item: MoodBoardItem) => (
    <ItemCard item={item} canEdit={canEdit} onOpen={() => setOpenItemId(item.id)} />
  )

  return (
    <div
      {...getRootProps()}
      className={`flex min-h-full flex-col gap-6 rounded-xl outline-none md:gap-8 ${
        isDragActive ? 'ring-2 ring-primary ring-offset-4' : ''
      }`}
    >
      {canEdit && <input {...getInputProps()} aria-label='Upload images' />}
      {canEdit && <AddBar isUploading={isUploading} onUpload={openFilePicker} />}

      {items.length === 0 && (
        <div className='mx-auto max-w-sm py-12 text-center'>
          <p className='font-display text-3xl text-foreground md:text-4xl'>
            What does your day look like?
          </p>
          <p className='mt-3 text-muted-foreground text-sm leading-relaxed'>
            {canEdit
              ? 'Collect the flowers, tables, outfits and colours you love, and say what you like about each one. Your planner will see it all here.'
              : 'Nothing here yet. Inspiration the couple adds will show up on this page.'}
          </p>
        </div>
      )}

      {images.length > 0 && (
        <ul aria-label='Inspiration' className='gap-4 md:columns-2 md:gap-6 lg:columns-3'>
          {images.map((item) => (
            <li key={item.id} className='mb-4 break-inside-avoid md:mb-6'>
              {renderCard(item)}
            </li>
          ))}
        </ul>
      )}

      {pinterestBoards.length > 0 && (
        <section className='flex flex-col gap-4'>
          <h2 className='font-display text-xl md:text-2xl'>Pinterest boards</h2>
          <ul className='grid gap-4 md:gap-6 lg:grid-cols-2'>
            {pinterestBoards.map((item) => (
              <li key={item.id}>{renderCard(item)}</li>
            ))}
          </ul>
        </section>
      )}

      {openItem && (
        <ItemDialog
          key={openItem.id}
          item={openItem}
          currentUserId={currentUserId}
          canEdit={canEdit}
          onClose={() => setOpenItemId(null)}
        />
      )}
    </div>
  )
}
