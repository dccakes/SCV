import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MoodBoard } from '~/components/mood-board'
import type { MoodBoardItem, MoodBoardView } from '~/server/domains/mood-board/mood-board.types'

const mockAddLink = jest.fn()
const mockAddLinkedImages = jest.fn()
const mockSetFeedback = jest.fn()
const mockAddImages = jest.fn()
const mockUploadFiles = jest.fn()

jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }))
jest.mock('~/lib/blob', () => ({ uploadFiles: (...args: unknown[]) => mockUploadFiles(...args) }))
jest.mock('~/trpc/react', () => {
  const mutation = (run: () => jest.Mock) => ({
    useMutation: (options: { onSuccess?: (data: unknown) => void } = {}) => ({
      mutate: async (input: unknown) => options.onSuccess?.(await run()(input)),
      mutateAsync: (input: unknown) => run()(input),
      isPending: false,
    }),
  })
  return {
    api: {
      useUtils: () => ({ moodBoard: { get: { invalidate: jest.fn() } } }),
      moodBoard: {
        get: { useQuery: (_: unknown, o: { initialData: unknown }) => ({ data: o.initialData }) },
        addLink: mutation(() => mockAddLink),
        addLinkedImages: mutation(() => mockAddLinkedImages),
        addImages: mutation(() => mockAddImages),
        setFeedback: mutation(() => mockSetFeedback),
        deleteItem: mutation(() => jest.fn()),
      },
    },
  }
})

const image: MoodBoardItem = {
  id: 'image-1',
  type: 'IMAGE',
  url: 'https://store.public.blob.vercel-storage.com/mood-boards/wedding-1/a',
  name: 'flowers.jpg',
  sourceUrl: 'https://blog.example/post',
  createdAt: new Date('2026-12-30'),
  feedback: [
    { userId: 'partner', authorName: 'Fiona', reaction: 'DISLIKE', note: 'Too much pink' },
  ],
}
const pin: MoodBoardItem = {
  ...image,
  id: 'pin-1',
  type: 'PINTEREST_PIN',
  url: 'https://www.pinterest.com/pin/42/',
  name: null,
  feedback: [],
}
const pinterestBoard: MoodBoardItem = {
  ...pin,
  id: 'board-1',
  type: 'PINTEREST_BOARD',
  url: 'https://www.pinterest.com/jane/wedding/',
}

const renderBoard = (board: Partial<MoodBoardView> = {}) =>
  render(
    <MoodBoard
      weddingId='wedding-1'
      initialBoard={{ items: [], currentUserId: 'me', canEdit: true, ...board }}
    />
  )

const submitLink = (url: string) => {
  fireEvent.change(screen.getByLabelText(/Paste a link/), { target: { value: url } })
  fireEvent.click(screen.getByRole('button', { name: 'Add link' }))
}

describe('MoodBoard', () => {
  beforeAll(() => {
    // jsdom has no crypto.randomUUID
    Object.defineProperty(globalThis.crypto, 'randomUUID', {
      value: () => 'uuid',
      configurable: true,
    })
  })

  beforeEach(() => {
    mockAddLink.mockReset().mockResolvedValue({ kind: 'added' })
    mockAddLinkedImages.mockReset().mockResolvedValue({ added: 1, failed: 0 })
    mockSetFeedback.mockReset().mockResolvedValue(undefined)
    mockAddImages.mockReset().mockResolvedValue(undefined)
    mockUploadFiles.mockReset()
  })

  it('should show images, pins, boards and what each person thinks', () => {
    renderBoard({ items: [image, pin, pinterestBoard] })

    expect(screen.getByRole('img', { name: 'flowers.jpg' })).toBeInTheDocument()
    expect(screen.getByTitle('Pinterest pin')).toHaveAttribute(
      'src',
      'https://assets.pinterest.com/ext/embed.html?id=42'
    )
    expect(screen.getByTitle('Pinterest board').getAttribute('sandbox')).not.toContain(
      'allow-same-origin'
    )
    expect(screen.getByText('Fiona: Not for us')).toBeInTheDocument()
    expect(screen.getByText('Too much pink')).toBeInTheDocument()
  })

  it('should add a pasted link', async () => {
    renderBoard()
    submitLink('https://www.pinterest.com/pin/42/')

    await waitFor(() =>
      expect(mockAddLink).toHaveBeenCalledWith({ url: 'https://www.pinterest.com/pin/42/' })
    )
  })

  it('should explain an invalid link without sending it', async () => {
    renderBoard()
    submitLink('flowers')

    expect(await screen.findByRole('alert')).toHaveTextContent('Paste a full link')
    expect(mockAddLink).not.toHaveBeenCalled()
  })

  it('should let the couple choose images from another website', async () => {
    mockAddLink.mockResolvedValue({
      kind: 'choose_images',
      sourceUrl: 'https://blog.example/post',
      imageUrls: ['https://blog.example/a.jpg'],
    })
    renderBoard()
    submitLink('https://blog.example/post')

    await screen.findByText('Select images from website')
    fireEvent.click(screen.getByRole('button', { pressed: false }))
    fireEvent.click(screen.getByRole('button', { name: /Add selected/ }))

    expect(mockAddLinkedImages).toHaveBeenCalledWith({
      sourceUrl: 'https://blog.example/post',
      imageUrls: ['https://blog.example/a.jpg'],
    })
  })

  it('should save a reaction and a note', async () => {
    renderBoard({ items: [pin] })
    fireEvent.click(screen.getByRole('button', { name: 'React or add a note' }))
    fireEvent.click(screen.getByRole('button', { name: 'Love it' }))
    fireEvent.change(screen.getByLabelText('Your note'), { target: { value: 'The candles' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() =>
      expect(mockSetFeedback).toHaveBeenCalledWith({
        itemId: 'pin-1',
        reaction: 'LOVE',
        note: 'The candles',
      })
    )
  })

  it('should add an image pasted from the clipboard', async () => {
    mockUploadFiles.mockResolvedValue([{ url: 'https://blob/x', name: 'image.png' }])
    renderBoard()
    const file = new File(['x'], 'image.png', { type: 'image/png' })
    fireEvent.paste(document.body, { clipboardData: { files: [file] } })

    await waitFor(() =>
      expect(mockAddImages).toHaveBeenCalledWith({
        images: [{ url: 'https://blob/x', name: 'image.png' }],
      })
    )
    const [, { toPathname }] = mockUploadFiles.mock.calls[0]
    expect(toPathname(file)).toMatch(/^mood-boards\/wedding-1\/.+\.png$/)
  })

  it('should let someone with view access look but not change anything', () => {
    renderBoard({ items: [image], canEdit: false })

    expect(screen.queryByLabelText(/Paste a link/)).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Upload images')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'View details' }))
    expect(screen.queryByLabelText('Your note')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument()
  })
})
