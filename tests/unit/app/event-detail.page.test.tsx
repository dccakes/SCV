import { render, screen } from '@testing-library/react'

import EventDetailPage, { generateMetadata } from '~/app/(authenicated)/events/[eventId]/page'

const mockGetEvents = jest.fn()
const mockListTasks = jest.fn()
const mockGetChart = jest.fn()
const mockClient = jest.fn((_props: unknown) => <div data-testid='event-detail-client' />)

jest.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NOT_FOUND')
  },
}))

jest.mock('~/server/application/authenticated-route/authenticated-route-data', () => ({
  getRequiredWedding: jest.fn().mockResolvedValue({ id: 'wed-1' }),
}))

jest.mock('~/trpc/server', () => ({
  api: {
    event: { getAllByUserIdWithStats: () => mockGetEvents() },
    task: { list: (input: unknown) => mockListTasks(input) },
    seating: { getChart: (input: unknown) => mockGetChart(input) },
  },
}))

jest.mock('~/app/(authenicated)/events/_components/event-detail-client', () => ({
  EventDetailClient: (props: unknown) => mockClient(props),
}))

jest.mock('~/components/dashboard/dashboard-topbar', () => ({
  __esModule: true,
  default: ({ title }: { title: string }) => <h1>{title}</h1>,
}))

const events = [
  { id: 'evt-1', name: 'Ceremony' },
  { id: 'evt-2', name: 'Reception' },
]

const pageProps = (eventId: string) => ({ params: Promise.resolve({ eventId }) })

describe('EventDetailPage', () => {
  beforeEach(() => {
    mockGetEvents.mockReset().mockResolvedValue(events)
    mockListTasks.mockReset().mockResolvedValue([{ id: 't', title: 'Book band', completed: false }])
    mockGetChart.mockReset().mockResolvedValue({ tables: [], households: [] })
    mockClient.mockClear()
  })

  it('opens the event with its own tasks and seating', async () => {
    render(await EventDetailPage(pageProps('evt-2')))

    expect(screen.getByRole('heading', { name: 'Reception' })).toBeInTheDocument()
    expect(mockListTasks).toHaveBeenCalledWith({ eventId: 'evt-2' })
    expect(mockGetChart).toHaveBeenCalledWith({ eventId: 'evt-2' })
    expect(mockClient).toHaveBeenCalledWith({
      eventId: 'evt-2',
      initialEvents: events,
      tasks: { total: 1, completed: 0, next: [{ id: 't', title: 'Book band' }] },
      seating: { tables: 0, seated: 0, guests: 0 },
    })
  })

  it('shows not found for an event outside the wedding without loading its data', async () => {
    await expect(EventDetailPage(pageProps('someone-elses'))).rejects.toThrow('NOT_FOUND')
    expect(mockListTasks).not.toHaveBeenCalled()
    expect(mockGetChart).not.toHaveBeenCalled()
  })

  it('titles the browser tab with the event name', async () => {
    await expect(generateMetadata(pageProps('evt-1'))).resolves.toEqual({ title: 'Ceremony' })
  })
})
