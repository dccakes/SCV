import { render, screen } from '@testing-library/react'
import { AuthenticatedLayoutFrame } from '~/components/layout/authenticated-layout-frame'

jest.mock('next/headers', () => ({ headers: async () => new Headers() }))
jest.mock('next/navigation', () => ({
  redirect: (path: string) => {
    throw new Error(path)
  },
}))
jest.mock('~/lib/auth', () => ({
  auth: { api: { getSession: async () => ({ user: { id: 'user', name: 'Alex' } }) } },
}))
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
jest.mock(
  '~/components/layout/authenticated-app-shell',
  () =>
    ({ children, weddingDate }: { children: React.ReactNode; weddingDate?: string }) => (
      <div>
        <span>{weddingDate}</span>
        {children}
      </div>
    )
)

const { api } = jest.requireMock('~/trpc/server')
it('requires planning access even if a viewer has a linked wedding', async () => {
  api.wedding.getWorkspace.mockResolvedValue({
    weddingId: 'viewer',
    capabilities: { canViewPlanning: false },
  })
  await expect(AuthenticatedLayoutFrame({ children: 'Should not render' })).rejects.toThrow('/')
})
it('mounts a scoped client for the same wedding as the server content', async () => {
  api.wedding.getWorkspace.mockResolvedValue({
    weddingId: 'a',
    capabilities: { canViewPlanning: true },
  })
  const frame = await AuthenticatedLayoutFrame({ children: 'Wedding A' })
  expect(frame.props.weddingId).toBe('a')
  render(frame)
  expect(screen.getByText('Saturday, Jun 12, 2027')).toBeVisible()
  expect(screen.getByText('Wedding A')).toBeVisible()
})
