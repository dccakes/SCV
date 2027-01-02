import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import SettingsPage from '~/app/(authenicated)/settings/page'
import { WorkspaceCapabilitiesProvider } from '~/components/contexts/workspace-capabilities-context'
import { WorkspaceBoundary } from '~/components/layout/workspace-boundary'

const mockEvents = jest.fn()
const mockChooseWeddingEvent = jest.fn()

jest.mock('next/navigation', () => ({ useRouter: () => ({ refresh: jest.fn() }) }))
jest.mock('~/trpc/react', () => ({
  ...jest.requireActual('~/trpc/react'),
  api: {
    useUtils: () => ({}),
    event: {
      getAllByUserId: { useQuery: () => mockEvents() },
      chooseWeddingEvent: {
        useMutation: () => ({ mutate: mockChooseWeddingEvent, isPending: false }),
      },
    },
  },
}))

const mockGetDetails = jest.fn()
const mockGetWorkspace = jest.fn()
const mockGetRequiredWedding = jest.fn()
let mockWeddingSettingsFormMountId = 0
const mockDashboardTopbar = jest.fn(
  (_props: { title?: string; showManagementActions?: boolean }) => (
    <header data-testid='dashboard-topbar'>Topbar</header>
  )
)
const mockWeddingSettingsForm = jest.fn((_props: { initialData: Record<string, unknown> }) => {
  const [mountId] = useState(() => ++mockWeddingSettingsFormMountId)
  return (
    <div data-testid='wedding-settings-form' data-mount-id={mountId}>
      Wedding form
    </div>
  )
})
const mockOrganizationMembersSettingsCard = jest.fn(() => (
  <div data-testid='organization-members-settings-card'>Members card</div>
))
const mockOrganizationOutstandingInvitesCard = jest.fn(() => (
  <div data-testid='organization-outstanding-invites-card'>Outstanding invites card</div>
))
const mockPluginsSettingsCard = jest.fn((_props: { enabledAddOns: string[] }) => (
  <div data-testid='plugins-settings-card'>Plugins card</div>
))
const mockTelegramConnectCard = jest.fn(() => (
  <div data-testid='telegram-connect-card'>Telegram card</div>
))

jest.mock('~/trpc/server', () => ({
  api: {
    wedding: {
      getDetails: () => mockGetDetails(),
      getWorkspace: () => mockGetWorkspace(),
      getActive: jest.fn().mockResolvedValue({
        id: 'wedding-123',
        organizationId: 'org-123',
        enabledAddOns: ['website_builder'],
      }),
    },
  },
}))

jest.mock('~/server/application/authenticated-route/authenticated-route-data', () => ({
  getRequiredWedding: () => mockGetRequiredWedding(),
}))

jest.mock('@/components/dashboard/dashboard-topbar', () => ({
  __esModule: true,
  default: (props: { title?: string; showManagementActions?: boolean }) =>
    mockDashboardTopbar(props),
}))

jest.mock('~/components/forms/wedding-settings-form', () => ({
  __esModule: true,
  default: (props: { initialData: Record<string, unknown> }) => mockWeddingSettingsForm(props),
}))

jest.mock('~/components/settings/organization-members-settings-card', () => ({
  __esModule: true,
  OrganizationMembersSettingsCard: () => mockOrganizationMembersSettingsCard(),
}))

jest.mock('~/components/settings/organization-outstanding-invites-card', () => ({
  __esModule: true,
  OrganizationOutstandingInvitesCard: () => mockOrganizationOutstandingInvitesCard(),
}))

jest.mock('~/app/_components/settings/plugins-settings-card', () => ({
  __esModule: true,
  PluginsSettingsCard: (props: { enabledAddOns: string[] }) => mockPluginsSettingsCard(props),
}))

jest.mock('~/components/settings/telegram-connect-card', () => ({
  __esModule: true,
  TelegramConnectCard: () => mockTelegramConnectCard(),
}))

describe('SettingsPage', () => {
  beforeEach(() => {
    mockGetDetails.mockReset()
    mockGetWorkspace.mockReset()
    mockGetWorkspace.mockResolvedValue({ capabilities: { canEditPlanning: true } })
    mockEvents.mockReset().mockReturnValue({ data: [] })
    mockChooseWeddingEvent.mockReset()
    mockGetRequiredWedding.mockReset()
    mockGetRequiredWedding.mockResolvedValue({
      id: 'wedding-123',
      organizationId: 'org-123',
      enabledAddOns: ['website_builder'],
    })
    mockWeddingSettingsFormMountId = 0
    mockDashboardTopbar.mockClear()
    mockWeddingSettingsForm.mockClear()
    mockOrganizationMembersSettingsCard.mockClear()
    mockOrganizationOutstandingInvitesCard.mockClear()
    mockPluginsSettingsCard.mockClear()
    mockTelegramConnectCard.mockClear()
  })

  it('never mounts a different wedding’s member controls inside a retained layout', async () => {
    mockGetDetails.mockResolvedValue(null)
    const view = render(
      <WorkspaceBoundary weddingId='wedding-123'>{await SettingsPage()}</WorkspaceBoundary>
    )
    expect(mockOrganizationMembersSettingsCard).toHaveBeenCalledTimes(1)
    mockGetRequiredWedding.mockResolvedValue({
      id: 'other',
      organizationId: 'other-org',
      enabledAddOns: [],
    })
    view.rerender(
      <WorkspaceBoundary weddingId='wedding-123'>{await SettingsPage()}</WorkspaceBoundary>
    )
    expect(mockOrganizationMembersSettingsCard).toHaveBeenCalledTimes(1)
    expect(mockOrganizationOutstandingInvitesCard).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Your active wedding changed.')).toBeVisible()
  })

  it('renders wedding settings and organization members section when details exist', async () => {
    mockGetDetails.mockResolvedValue({
      groomFirstName: 'John',
      groomLastName: 'Doe',
      brideFirstName: 'Jane',
      brideLastName: 'Smith',
      nameOrder: 'BRIDE_FIRST',
      timeFormat: 'TWENTY_FOUR_HOUR',
      weddingDate: '2026-04-01T00:00:00.000Z',
      weddingLocation: 'Beach Resort',
      primaryEventId: 'event-123',
    })

    const page = await SettingsPage()
    render(page)

    expect(mockDashboardTopbar).toHaveBeenCalledWith({
      title: 'Settings',
      showManagementActions: false,
    })
    expect(screen.getByText('Organization Members')).toBeInTheDocument()
    expect(screen.getByText('Plugins')).toBeInTheDocument()
    expect(screen.getByTestId('wedding-settings-form')).toBeInTheDocument()
    expect(screen.getByTestId('plugins-settings-card')).toBeInTheDocument()
    expect(screen.getByTestId('organization-members-settings-card')).toBeInTheDocument()
    expect(screen.getByTestId('organization-outstanding-invites-card')).toBeInTheDocument()
    expect(screen.getByTestId('telegram-connect-card')).toBeInTheDocument()
  })

  it('should let couples choose an event when the schedule has no match', async () => {
    mockGetDetails.mockResolvedValue({})
    mockEvents.mockReturnValue({
      data: [
        { id: 'dinner', name: 'Welcome Dinner', date: null },
        { id: 'vows', name: 'Garden Vows', date: new Date('2027-06-12') },
      ],
    })
    render(await SettingsPage())
    const picker = screen.getByRole('combobox', { name: 'Wedding event' })
    expect(picker).toHaveDisplayValue('Choose a wedding event')
    fireEvent.change(picker, { target: { value: 'vows' } })
    expect(mockChooseWeddingEvent).toHaveBeenCalledWith({ eventId: 'vows' })
  })

  it('should show viewers the wedding event without a picker', async () => {
    mockGetDetails.mockResolvedValue({})
    mockGetWorkspace.mockResolvedValue({ capabilities: { canEditPlanning: false } })
    const renderAsViewer = async () =>
      render(
        <WorkspaceCapabilitiesProvider canEditPlanning={false}>
          {await SettingsPage()}
        </WorkspaceCapabilitiesProvider>
      )

    mockEvents.mockReturnValue({
      data: [
        { id: 'dinner', name: 'Welcome Dinner', date: null },
        { id: 'vows', name: 'Garden Vows', venue: 'Rose Garden', date: null, isWeddingEvent: true },
      ],
    })
    const chosen = await renderAsViewer()
    expect(screen.getByText('Garden Vows')).toBeVisible()
    expect(screen.getByText('Rose Garden')).toBeVisible()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    expect(screen.queryByText(/changes save/i)).not.toBeInTheDocument()
    chosen.unmount()

    mockEvents.mockReturnValue({ data: [] })
    await renderAsViewer()
    expect(screen.getByText('No events yet.')).toBeVisible()
    expect(screen.queryByText(/create an event/i)).not.toBeInTheDocument()
  })

  it('should show the saved event details and allow a return to automatic selection', async () => {
    mockGetDetails.mockResolvedValue({})
    mockEvents.mockReturnValue({
      data: [
        { id: 'ceremony', name: 'Ceremony', date: null },
        { id: 'day', name: 'Wedding Day', date: null },
        {
          id: 'vows',
          name: 'Garden Vows',
          date: new Date('2027-06-12'),
          venue: 'Rose Garden',
          isWeddingEvent: true,
        },
      ],
    })
    render(await SettingsPage())
    const picker = screen.getByRole('combobox', { name: 'Wedding event' })
    expect(picker).toHaveValue('vows')
    expect(screen.getByText('June 12, 2027')).toBeVisible()
    expect(screen.getByText('Rose Garden')).toBeVisible()
    expect(screen.getByRole('link', { name: 'View in Events' })).toHaveAttribute(
      'href',
      '/events#event-vows'
    )
    expect(screen.getByRole('option', { name: 'Automatic · Wedding Day' })).toBeInTheDocument()
    fireEvent.change(picker, { target: { value: '' } })
    expect(mockChooseWeddingEvent).toHaveBeenCalledWith({ eventId: null })
  })

  it('should keep the last wedding event and show a warning when a refresh fails', async () => {
    mockGetDetails.mockResolvedValue({})
    mockEvents.mockReturnValue({
      data: [{ id: 'day', name: 'Wedding Day', venue: 'Rose Garden', date: null }],
      isError: true,
      isRefetchError: true,
    })
    render(await SettingsPage())
    expect(screen.getByRole('combobox', { name: 'Wedding event' })).toBeEnabled()
    expect(screen.getByText('Rose Garden')).toBeVisible()
    expect(screen.getByRole('link', { name: 'View in Events' })).toHaveAttribute(
      'href',
      '/events#event-day'
    )
    expect(screen.getByRole('status')).toHaveTextContent(/could not refresh/i)
  })

  it('should show the load error without an empty picker when no events were fetched', async () => {
    mockGetDetails.mockResolvedValue({})
    mockEvents.mockReturnValue({ isError: true, isLoadingError: true })
    render(await SettingsPage())
    expect(screen.getByText(/unable to load your events/i)).toBeVisible()
    expect(screen.queryByRole('combobox', { name: 'Wedding event' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Create an event' })).not.toBeInTheDocument()
  })

  it('should point to Events when there is no event to choose', async () => {
    mockGetDetails.mockResolvedValue({})
    render(await SettingsPage())
    expect(screen.queryByRole('combobox', { name: 'Wedding event' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Create an event' })).toHaveAttribute('href', '/events')
  })

  it('still renders organization members when wedding details query fails', async () => {
    mockGetDetails.mockRejectedValue(new Error('No wedding'))

    const page = await SettingsPage()
    render(page)

    expect(
      screen.getByText('Unable to load wedding details for the active workspace.')
    ).toBeInTheDocument()
    expect(mockWeddingSettingsForm).not.toHaveBeenCalled()
    expect(mockOrganizationMembersSettingsCard).toHaveBeenCalledTimes(1)
    expect(mockOrganizationOutstandingInvitesCard).toHaveBeenCalledTimes(1)
    expect(mockTelegramConnectCard).toHaveBeenCalledTimes(1)
  })

  it('hides the Connected Apps section and uses view-only copy for viewers', async () => {
    mockGetWorkspace.mockResolvedValue({ capabilities: { canEditPlanning: false } })
    mockGetDetails.mockResolvedValue({
      groomFirstName: 'John',
      groomLastName: 'Doe',
      brideFirstName: 'Jane',
      brideLastName: 'Smith',
      weddingDate: null,
      weddingLocation: null,
      primaryEventId: null,
    })

    render(await SettingsPage())

    expect(screen.queryByTestId('telegram-connect-card')).not.toBeInTheDocument()
    expect(screen.queryByText('Connected Apps')).not.toBeInTheDocument()
    expect(screen.getByText(/view-only access/i)).toBeInTheDocument()
    expect(screen.getByTestId('organization-members-settings-card')).toBeInTheDocument()
  })

  it('fails closed (hides Connected Apps) when the workspace lookup errors', async () => {
    mockGetWorkspace.mockRejectedValue(new Error('boom'))
    mockGetDetails.mockRejectedValue(new Error('No wedding'))

    render(await SettingsPage())

    expect(mockTelegramConnectCard).not.toHaveBeenCalled()
  })

  it('refreshes wedding settings when the active workspace changes', async () => {
    mockGetDetails.mockResolvedValue({
      groomFirstName: 'John',
      groomLastName: 'Doe',
      brideFirstName: 'Jane',
      brideLastName: 'Smith',
    })

    const firstPage = await SettingsPage()
    const { rerender } = render(firstPage)
    expect(screen.getByTestId('wedding-settings-form')).toHaveAttribute('data-mount-id', '1')

    mockGetRequiredWedding.mockResolvedValue({
      id: 'wedding-456',
      organizationId: 'org-456',
      enabledAddOns: ['website_builder'],
    })
    const switchedPage = await SettingsPage()
    rerender(switchedPage)

    expect(screen.getByTestId('wedding-settings-form')).toHaveAttribute('data-mount-id', '2')
  })
})
