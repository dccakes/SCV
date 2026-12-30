import { render, screen } from '@testing-library/react'
import { useState } from 'react'
import SettingsPage from '~/app/(authenicated)/settings/page'
import { WorkspaceBoundary } from '~/components/layout/workspace-boundary'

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
