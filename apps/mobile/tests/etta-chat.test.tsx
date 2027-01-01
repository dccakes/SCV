import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { FlatList } from 'react-native'

import { EttaChat } from '@/components/etta-chat'
import { ShareReceiver } from '@/components/share-receiver'
import type { Dashboard } from '@/lib/api'
import { DraftProvider } from '@/lib/draft-context'

const mockNavigate = jest.fn()
const mockRouter = { navigate: mockNavigate }
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }))
jest.mock('@/lib/auth-client', () => ({
  authHeaders: async () => ({ Cookie: 'better-auth.session_token=abc' }),
}))

const mockClear = jest.fn()
let mockPayloads: Array<{ shareType: string; value: string }> = []
jest.mock('expo-sharing', () => ({
  useIncomingShare: () => ({ sharedPayloads: mockPayloads, clearSharedPayloads: mockClear }),
}))

const dashboard = {
  weddingId: 'wedding-1',
  weddingData: { brideFirstName: 'Fiona', groomFirstName: 'Shrek', daysRemaining: 30 },
  taskPriorityQueue: { tasks: [{ title: 'Book the florist' }] },
  households: [],
  events: [],
} as unknown as Dashboard

// Like `expo/fetch`, the reply body is a web stream, which React Native's own Response lacks.
const reply = (chunks: object[]) => ({
  ok: true,
  status: 200,
  headers: new Headers({ 'content-type': 'text/event-stream' }),
  body: new ReadableStream({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify(chunk)}\n\n`))
      }
      controller.close()
    },
  }),
})

const mockFetch = jest.fn()

const renderApp = (children: ReactNode) => {
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Number.POSITIVE_INFINITY } },
  })
  return render(
    <QueryClientProvider client={client}>
      <DraftProvider>{children}</DraftProvider>
    </QueryClientProvider>
  )
}

describe('talking to Etta', () => {
  beforeEach(() => {
    mockPayloads = []
    mockClear.mockReset()
    mockNavigate.mockReset()
    mockFetch.mockReset()
    globalThis.fetch = mockFetch
  })

  it('should show the key facts before anything is asked', async () => {
    await renderApp(<EttaChat dashboard={dashboard} />)
    expect(screen.getByText('Fiona & Shrek')).toBeTruthy()
    expect(screen.getByLabelText('30 days to go')).toBeTruthy()
    expect(screen.getByText('Book the florist')).toBeTruthy()
  })

  it('should send a message for the wedding on screen and show her answer', async () => {
    mockFetch.mockResolvedValue(
      reply([
        { type: 'start' },
        { type: 'text-start', id: 't' },
        { type: 'text-delta', id: 't', delta: 'Noted, **peonies** it is.' },
        { type: 'text-end', id: 't' },
        { type: 'finish' },
      ])
    )
    await renderApp(<EttaChat dashboard={dashboard} />)

    await fireEvent.changeText(screen.getByLabelText('Message Etta'), 'We want peonies')
    await fireEvent.press(screen.getByLabelText('Send'))

    await waitFor(() => expect(screen.getByText('peonies')).toBeTruthy())
    const [url, request] = mockFetch.mock.calls[0]
    expect(url).toMatch(/\/api\/etta$/)
    expect(JSON.parse(request.body)).toMatchObject({
      weddingId: 'wedding-1',
      messages: [{ role: 'user', parts: [{ type: 'text', text: 'We want peonies' }] }],
    })
    expect(new Headers(request.headers).get('cookie')).toBe('better-auth.session_token=abc')
  })

  it('should keep the newest message in view when the keyboard opens', async () => {
    mockFetch.mockResolvedValue(reply([{ type: 'start' }, { type: 'finish' }]))
    await renderApp(<EttaChat dashboard={dashboard} />)
    await fireEvent.press(screen.getByText("Who hasn't replied yet?"))
    await waitFor(() => expect(mockFetch).toHaveBeenCalled())
    const scrollToEnd = jest.spyOn(FlatList.prototype, 'scrollToEnd').mockImplementation()

    // The keyboard and attached photos both shrink the conversation without changing its content.
    await fireEvent(screen.getByTestId('conversation'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 350 } },
    })

    expect(scrollToEnd).toHaveBeenCalled()
    scrollToEnd.mockRestore()
  })

  it('should offer a retry when Etta cannot answer', async () => {
    mockFetch.mockResolvedValue(new Response('{"error":"down"}', { status: 500 }))
    await renderApp(<EttaChat dashboard={dashboard} />)

    await fireEvent.press(screen.getByText("Who hasn't replied yet?"))

    await waitFor(() => expect(screen.getByText(/Tap to retry/)).toBeTruthy())
  })

  it('should put a link shared from another app in the message box without sending it', async () => {
    mockPayloads = [{ shareType: 'url', value: 'https://venue.example/barn' }]
    await renderApp(
      <>
        <ShareReceiver />
        <EttaChat dashboard={dashboard} />
      </>
    )

    await waitFor(() =>
      expect(screen.getByLabelText('Message Etta').props.value).toBe('https://venue.example/barn')
    )
    expect(mockNavigate).toHaveBeenCalledWith('/')
    expect(mockClear).toHaveBeenCalled()
    expect(mockFetch).not.toHaveBeenCalled()
  })
})
