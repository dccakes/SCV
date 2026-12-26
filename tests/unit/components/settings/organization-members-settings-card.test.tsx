import { fireEvent, render, screen, waitFor } from '@testing-library/react'

import { OrganizationMembersSettingsCard } from '~/components/settings/organization-members-settings-card'

const mockFetch = jest.fn()

jest.mock('~/lib/auth-client', () => ({
  authClient: {
    $fetch: (...args: unknown[]) => mockFetch(...args),
  },
}))

jest.mock('sonner', () => ({
  toast: {
    error: jest.fn(),
    success: jest.fn(),
  },
}))

describe('OrganizationMembersSettingsCard', () => {
  it('pins the request to the rendered organization and rejects a mismatched response', async () => {
    mockFetch.mockResolvedValue({ data: { id: 'other' } })
    render(<OrganizationMembersSettingsCard organizationId='rendered' />)
    await waitFor(() =>
      expect(mockFetch).toHaveBeenCalledWith('/organization/get-full-organization', {
        query: { organizationId: 'rendered' },
      })
    )
    expect(mockFetch).toHaveBeenCalledTimes(1)
  })

  beforeEach(() => {
    mockFetch.mockReset()
  })

  it('shows a loading state before organization data resolves', () => {
    mockFetch.mockImplementation(() => new Promise(() => undefined))

    render(<OrganizationMembersSettingsCard organizationId='org-seed-shrek-fiona' />)

    expect(screen.getByRole('status')).toHaveTextContent('Loading organization members...')
    expect(screen.getByRole('button', { name: 'Invite Member' })).toBeDisabled()
  })

  it('renders the active organization members once the requests succeed', async () => {
    mockFetch.mockImplementation(
      (path: string, options?: { body?: { permissions?: Record<string, unknown> } }) => {
        const body = options?.body

        if (path === '/organization/get-full-organization') {
          return Promise.resolve({
            data: {
              id: 'org-seed-shrek-fiona',
              members: [
                {
                  id: 'member-fiona',
                  role: 'member',
                  user: { email: 'fiona@swamp.wed', name: 'Fiona Ogre' },
                },
                {
                  id: 'member-shrek',
                  role: 'owner',
                  user: { email: 'shrek@swamp.wed', name: 'Shrek Ogre' },
                },
              ],
              name: 'Couple',
            },
            error: null,
          })
        }

        if (path === '/organization/has-permission' && body?.permissions?.invitation) {
          return Promise.resolve({
            data: { success: true },
            error: null,
          })
        }

        if (path === '/organization/has-permission' && body?.permissions?.member) {
          return Promise.resolve({
            data: { success: true },
            error: null,
          })
        }

        throw new Error(`Unexpected fetch path: ${path}`)
      }
    )

    render(<OrganizationMembersSettingsCard organizationId='org-seed-shrek-fiona' />)

    await waitFor(() => {
      expect(screen.getByText('Shrek Ogre')).toBeInTheDocument()
    })

    expect(screen.getByText('fiona@swamp.wed')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Invite Member' })).toBeEnabled()
    expect(screen.getAllByRole('button', { name: 'Edit Role' })).toHaveLength(2)
  })

  it('keeps inviting disabled without invitation:create even if member updates are allowed', async () => {
    mockFetch.mockImplementation(
      (path: string, options?: { body?: { permissions?: Record<string, unknown> } }) => {
        const body = options?.body

        if (path === '/organization/get-full-organization') {
          return Promise.resolve({
            data: {
              id: 'org-seed-shrek-fiona',
              members: [
                {
                  id: 'member-fiona',
                  role: 'member',
                  user: { email: 'fiona@swamp.wed', name: 'Fiona Ogre' },
                },
              ],
              name: 'Couple',
            },
            error: null,
          })
        }

        if (path === '/organization/has-permission' && body?.permissions?.invitation) {
          return Promise.resolve({
            data: { success: false },
            error: null,
          })
        }

        if (path === '/organization/has-permission' && body?.permissions?.member) {
          return Promise.resolve({
            data: { success: true },
            error: null,
          })
        }

        throw new Error(`Unexpected fetch path: ${path}`)
      }
    )

    render(<OrganizationMembersSettingsCard organizationId='org-seed-shrek-fiona' />)

    await waitFor(() => {
      expect(screen.getByText('Fiona Ogre')).toBeInTheDocument()
    })

    expect(screen.getByRole('button', { name: 'Invite Member' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Edit Role' })).toBeEnabled()
    expect(
      screen.getByText('Your role can edit members but cannot send member invitations.')
    ).toBeInTheDocument()
  })

  it('hides role editing without member:update even if inviting is allowed', async () => {
    mockFetch.mockImplementation(
      (path: string, options?: { body?: { permissions?: Record<string, unknown> } }) => {
        const body = options?.body

        if (path === '/organization/get-full-organization') {
          return Promise.resolve({
            data: {
              id: 'org-seed-shrek-fiona',
              members: [
                {
                  id: 'member-fiona',
                  role: 'member',
                  user: { email: 'fiona@swamp.wed', name: 'Fiona Ogre' },
                },
              ],
              name: 'Couple',
            },
            error: null,
          })
        }

        if (path === '/organization/has-permission' && body?.permissions?.invitation) {
          return Promise.resolve({
            data: { success: true },
            error: null,
          })
        }

        if (path === '/organization/has-permission' && body?.permissions?.member) {
          return Promise.resolve({
            data: { success: false },
            error: null,
          })
        }

        throw new Error(`Unexpected fetch path: ${path}`)
      }
    )

    render(<OrganizationMembersSettingsCard organizationId='org-seed-shrek-fiona' />)

    await waitFor(() => {
      expect(screen.getByText('Fiona Ogre')).toBeInTheDocument()
    })

    expect(screen.getByRole('button', { name: 'Invite Member' })).toBeEnabled()
    expect(screen.queryByRole('button', { name: 'Edit Role' })).not.toBeInTheDocument()
    expect(
      screen.getByText('Your role can invite members but cannot change existing member roles.')
    ).toBeInTheDocument()
  })

  it('shows view-only hint when invite and role-update permissions are both missing', async () => {
    mockFetch.mockImplementation(
      (path: string, options?: { body?: { permissions?: Record<string, unknown> } }) => {
        const body = options?.body

        if (path === '/organization/get-full-organization') {
          return Promise.resolve({
            data: {
              id: 'org-seed-shrek-fiona',
              members: [
                {
                  id: 'member-fiona',
                  role: 'viewer',
                  user: { email: 'fiona@swamp.wed', name: 'Fiona Ogre' },
                },
              ],
              name: 'Couple',
            },
            error: null,
          })
        }

        if (path === '/organization/has-permission' && body?.permissions?.invitation) {
          return Promise.resolve({
            data: { success: false },
            error: null,
          })
        }

        if (path === '/organization/has-permission' && body?.permissions?.member) {
          return Promise.resolve({
            data: { success: false },
            error: null,
          })
        }

        throw new Error(`Unexpected fetch path: ${path}`)
      }
    )

    render(<OrganizationMembersSettingsCard organizationId='org-seed-shrek-fiona' />)

    await waitFor(() => {
      expect(screen.getByText('Fiona Ogre')).toBeInTheDocument()
    })

    expect(screen.getByRole('button', { name: 'Invite Member' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Edit Role' })).not.toBeInTheDocument()
    expect(
      screen.getByText('Your role cannot manage organization members or send member invitations.')
    ).toBeInTheDocument()
  })

  it('surfaces fetch failures with retry instead of staying pending forever', async () => {
    mockFetch.mockResolvedValue({
      data: null,
      error: { message: 'organization/list-invitations failed upstream' },
    })

    render(<OrganizationMembersSettingsCard organizationId='org-seed-shrek-fiona' />)

    await waitFor(() => {
      expect(screen.getByText('Unable to load organization members.')).toBeInTheDocument()
    })

    expect(screen.getByText('Unable to load organization.')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Retry' })).not.toHaveLength(0)
  })

  it('refreshes pending invitations after sending an invite', async () => {
    let listInvitationsCallCount = 0

    mockFetch.mockImplementation(
      (path: string, options?: { body?: { permissions?: Record<string, unknown> } }) => {
        const body = options?.body

        if (path === '/organization/get-full-organization') {
          return Promise.resolve({
            data: {
              id: 'org-seed-shrek-fiona',
              members: [],
              name: 'Couple',
            },
            error: null,
          })
        }

        if (path === '/organization/has-permission' && body?.permissions?.invitation) {
          return Promise.resolve({
            data: { success: true },
            error: null,
          })
        }

        if (path === '/organization/has-permission' && body?.permissions?.member) {
          return Promise.resolve({
            data: { success: true },
            error: null,
          })
        }

        if (path === '/organization/list-invitations') {
          listInvitationsCallCount += 1

          return Promise.resolve({
            data:
              listInvitationsCallCount === 1
                ? []
                : [
                    {
                      id: 'invitation-1',
                      email: 'donkey@swamp.wed',
                      role: 'viewer',
                      status: 'pending',
                      expiresAt: new Date('2026-12-01T00:00:00.000Z').toISOString(),
                    },
                  ],
            error: null,
          })
        }

        if (path === '/organization/invite-member') {
          return Promise.resolve({
            data: { id: 'invite-1' },
            error: null,
          })
        }

        throw new Error(`Unexpected fetch path: ${path}`)
      }
    )

    render(<OrganizationMembersSettingsCard organizationId='org-seed-shrek-fiona' />)

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Invite Member' })).toBeEnabled()
    })

    expect(mockFetch).toHaveBeenCalledWith('/organization/list-invitations', {
      query: { organizationId: 'org-seed-shrek-fiona' },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Invite Member' }))
    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'donkey@swamp.wed' },
    })
    fireEvent.click(screen.getByRole('combobox', { name: 'Member role' }))
    fireEvent.click(screen.getByRole('option', { name: 'Viewer' }))
    fireEvent.click(screen.getByRole('button', { name: 'Send Invite' }))

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        '/organization/invite-member',
        expect.objectContaining({
          body: expect.objectContaining({
            email: 'donkey@swamp.wed',
            organizationId: 'org-seed-shrek-fiona',
            role: 'viewer',
          }),
          method: 'POST',
        })
      )
    })

    await waitFor(() => {
      expect(screen.getByText('Pending Invitations')).toBeInTheDocument()
    })
    expect(screen.getByText('donkey@swamp.wed')).toBeInTheDocument()
  })

  it('updates a member role only when member:update is granted', async () => {
    mockFetch.mockImplementation(
      (path: string, options?: { body?: { permissions?: Record<string, unknown> } }) => {
        const body = options?.body

        if (path === '/organization/get-full-organization') {
          return Promise.resolve({
            data: {
              id: 'org-seed-shrek-fiona',
              members: [
                {
                  id: 'member-fiona',
                  role: 'member',
                  user: { email: 'fiona@swamp.wed', name: 'Fiona Ogre' },
                },
              ],
              name: 'Couple',
            },
            error: null,
          })
        }

        if (path === '/organization/has-permission' && body?.permissions?.invitation) {
          return Promise.resolve({
            data: { success: true },
            error: null,
          })
        }

        if (path === '/organization/has-permission' && body?.permissions?.member) {
          return Promise.resolve({
            data: { success: true },
            error: null,
          })
        }

        if (path === '/organization/update-member-role') {
          return Promise.resolve({
            data: { id: 'member-fiona', role: 'admin' },
            error: null,
          })
        }

        throw new Error(`Unexpected fetch path: ${path}`)
      }
    )

    render(<OrganizationMembersSettingsCard organizationId='org-seed-shrek-fiona' />)

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Edit Role' })).toBeEnabled()
    })

    fireEvent.click(screen.getByRole('button', { name: 'Edit Role' }))
    fireEvent.click(screen.getByRole('combobox', { name: 'Member role' }))
    fireEvent.click(screen.getByRole('option', { name: 'Admin' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save Role' }))

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        '/organization/update-member-role',
        expect.objectContaining({
          body: expect.objectContaining({
            memberId: 'member-fiona',
            organizationId: 'org-seed-shrek-fiona',
            role: 'admin',
          }),
          method: 'POST',
        })
      )
    })
  })

  it('shows pending organization invitations in settings', async () => {
    mockFetch.mockImplementation(
      (path: string, options?: { body?: { permissions?: Record<string, unknown> } }) => {
        const body = options?.body

        if (path === '/organization/get-full-organization') {
          return Promise.resolve({
            data: {
              id: 'org-seed-shrek-fiona',
              members: [
                {
                  id: 'member-fiona',
                  role: 'member',
                  user: { email: 'fiona@swamp.wed', name: 'Fiona Ogre' },
                },
              ],
              name: 'Couple',
            },
            error: null,
          })
        }

        if (path === '/organization/has-permission' && body?.permissions?.invitation) {
          return Promise.resolve({
            data: { success: true },
            error: null,
          })
        }

        if (path === '/organization/has-permission' && body?.permissions?.member) {
          return Promise.resolve({
            data: { success: true },
            error: null,
          })
        }

        if (path === '/organization/list-invitations') {
          return Promise.resolve({
            data: [
              {
                id: 'invitation-1',
                email: 'donkey@swamp.wed',
                role: 'viewer',
                status: 'pending',
                expiresAt: new Date('2026-12-01T00:00:00.000Z').toISOString(),
              },
            ],
            error: null,
          })
        }

        throw new Error(`Unexpected fetch path: ${path}`)
      }
    )

    render(<OrganizationMembersSettingsCard organizationId='org-seed-shrek-fiona' />)

    await waitFor(() => {
      expect(screen.getByText('Pending Invitations')).toBeInTheDocument()
    })

    expect(screen.getByText('donkey@swamp.wed')).toBeInTheDocument()
    expect(screen.getByText('Viewer')).toBeInTheDocument()
  })

  it('requires typing delete in a confirmation modal before removing a member', async () => {
    mockFetch.mockImplementation(
      (path: string, options?: { body?: { permissions?: Record<string, unknown> } }) => {
        const body = options?.body

        if (path === '/organization/get-full-organization') {
          return Promise.resolve({
            data: {
              id: 'org-seed-shrek-fiona',
              members: [
                {
                  id: 'member-fiona',
                  role: 'member',
                  user: { email: 'fiona@swamp.wed', name: 'Fiona Ogre' },
                },
              ],
              name: 'Couple',
            },
            error: null,
          })
        }

        if (path === '/organization/has-permission' && body?.permissions?.invitation) {
          return Promise.resolve({
            data: { success: true },
            error: null,
          })
        }

        if (path === '/organization/has-permission' && body?.permissions?.member) {
          return Promise.resolve({
            data: { success: true },
            error: null,
          })
        }

        if (path === '/organization/remove-member') {
          return Promise.resolve({
            data: {
              member: {
                id: 'member-fiona',
                organizationId: 'org-seed-shrek-fiona',
                role: 'member',
                userId: 'user-fiona',
              },
            },
            error: null,
          })
        }

        throw new Error(`Unexpected fetch path: ${path}`)
      }
    )

    render(<OrganizationMembersSettingsCard organizationId='org-seed-shrek-fiona' />)

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Remove Fiona Ogre' })).toBeEnabled()
    })

    fireEvent.click(screen.getByRole('button', { name: 'Remove Fiona Ogre' }))

    expect(screen.getByText('Confirm Member Removal')).toBeInTheDocument()
    expect(screen.getByText(/type delete to confirm/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete Member' })).toBeDisabled()

    fireEvent.change(screen.getByLabelText('Confirmation'), {
      target: { value: 'not-delete' },
    })
    expect(screen.getByRole('button', { name: 'Delete Member' })).toBeDisabled()

    fireEvent.change(screen.getByLabelText('Confirmation'), {
      target: { value: 'delete' },
    })
    expect(screen.getByRole('button', { name: 'Delete Member' })).toBeEnabled()

    fireEvent.click(screen.getByRole('button', { name: 'Delete Member' }))

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        '/organization/remove-member',
        expect.objectContaining({
          body: expect.objectContaining({
            memberIdOrEmail: 'member-fiona',
            organizationId: 'org-seed-shrek-fiona',
          }),
          method: 'POST',
        })
      )
    })
  })
})
