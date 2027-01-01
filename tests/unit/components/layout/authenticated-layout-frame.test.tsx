jest.mock('~/lib/auth-permissions', () => require('~/lib/__mocks__/auth-permissions'))

import { render, screen } from '@testing-library/react'
import { AuthenticatedLayoutFrame } from '~/components/layout/authenticated-layout-frame'
import { readWorkspaceCapabilities } from '~/server/authz/workspace-capabilities'

const mockGetSession = jest.fn()
const mockShellProps = jest.fn()

jest.mock('next/headers', () => ({ headers: async () => new Headers() }))
jest.mock('next/navigation', () => ({
  redirect: (path: string) => {
    throw new Error(`NEXT_REDIRECT:${path}`)
  },
}))
jest.mock('~/lib/auth', () => ({ auth: { api: { getSession: () => mockGetSession() } } }))
jest.mock('~/trpc/server', () => ({
  api: {
    wedding: {
      getWorkspace: jest.fn(),
      getDetails: async () => ({
        brideFirstName: 'A',
        groomFirstName: 'B',
        weddingDate: new Date('2027-06-12'),
      }),
    },
  },
}))
jest.mock('~/components/layout/authenticated-app-shell', () => ({
  __esModule: true,
  default: (props: { children: React.ReactNode; weddingDate?: string }) => {
    mockShellProps(props)
    return (
      <div>
        <span>{props.weddingDate}</span>
        {props.children}
      </div>
    )
  },
}))

const { api } = jest.requireMock('~/trpc/server')

const withRole = (role: string | null, weddingId: string | null = 'wedding-1') =>
  api.wedding.getWorkspace.mockResolvedValue({
    weddingId,
    capabilities: readWorkspaceCapabilities(role),
  })

const renderFrame = async () =>
  render(await AuthenticatedLayoutFrame({ children: 'Page content', showEttaPanel: true }))

describe('AuthenticatedLayoutFrame access', () => {
  beforeEach(() => {
    mockShellProps.mockClear()
    mockGetSession.mockResolvedValue({ user: { id: 'user', name: 'Alex' } })
  })

  it('redirects signed-out users to sign in', async () => {
    mockGetSession.mockResolvedValue(null)
    await expect(renderFrame()).rejects.toThrow('NEXT_REDIRECT:/auth/sign-in')
  })

  it.each(['owner', 'admin', 'member'])('lets %s in with edit access and Etta', async (role) => {
    withRole(role)
    await renderFrame()
    expect(screen.getByText('Page content')).toBeVisible()
    expect(mockShellProps).toHaveBeenCalledWith(
      expect.objectContaining({ canEditPlanning: true, showEttaPanel: true })
    )
  })

  it('lets a viewer into the app (including Settings) read-only, without Etta', async () => {
    withRole('viewer')
    await renderFrame()
    expect(screen.getByText('Page content')).toBeVisible()
    expect(mockShellProps).toHaveBeenCalledWith(
      expect.objectContaining({ canEditPlanning: false, showEttaPanel: false })
    )
  })

  it.each([
    ['an unrecognised role', 'legacy-editor', 'wedding-1'],
    ['no active organization', null, null],
    ['a viewer with no wedding', 'viewer', null],
  ])('sends %s to the homepage', async (_label, role, weddingId) => {
    withRole(role, weddingId)
    await expect(renderFrame()).rejects.toThrow('NEXT_REDIRECT:/')
  })

  it('mounts a scoped client for the same wedding as the server content', async () => {
    withRole('owner', 'a')
    const frame = await AuthenticatedLayoutFrame({ children: 'Wedding A' })
    expect(frame.props.weddingId).toBe('a')
    render(frame)
    expect(screen.getByText('Saturday, Jun 12, 2027')).toBeVisible()
    expect(screen.getByText('Wedding A')).toBeVisible()
  })
})
