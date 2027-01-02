jest.mock('~/lib/auth-permissions', () => require('~/lib/__mocks__/auth-permissions'))
jest.mock('server-only', () => ({}), { virtual: true })
jest.mock('next/headers', () => ({ headers: async () => new Headers() }))
jest.mock('react', () => ({ ...jest.requireActual('react'), cache: (fn: unknown) => fn }))

const mockContext = jest.fn()
jest.mock('~/server/api/root', () => ({ appRouter: {} }))
jest.mock('~/server/api/trpc', () => ({
  createTRPCContext: () => mockContext(),
  createCallerFactory: () => (ctx: { auth?: { activeOrganization: { role: string } } }) => ({
    wedding: {
      getWorkspace: async () => ({
        capabilities: readWorkspaceCapabilities(ctx.auth?.activeOrganization.role),
      }),
    },
  }),
}))

import { readWorkspaceCapabilities } from '~/server/authz/workspace-capabilities'
import { createWorkspaceCaller } from '~/trpc/server'

const signedInAs = (role: string) =>
  mockContext.mockResolvedValue({
    auth: {
      userId: 'user-1',
      activeWeddingId: 'wedding-1',
      activeOrganization: { organizationId: 'org-1', role },
    },
  })

// Server actions touch storage before their tRPC write, so the caller itself must be edit-only.
describe('createWorkspaceCaller', () => {
  it.each([
    'owner',
    'admin',
    'member',
  ])('gives %s a caller for the active wedding', async (role) => {
    signedInAs(role)
    expect(await createWorkspaceCaller('wedding-1')).not.toBeNull()
  })

  it.each(['viewer', 'legacy-editor'])('gives %s no caller', async (role) => {
    signedInAs(role)
    expect(await createWorkspaceCaller('wedding-1')).toBeNull()
  })

  it('gives no caller when the active wedding changed', async () => {
    signedInAs('owner')
    expect(await createWorkspaceCaller('wedding-2')).toBeNull()
  })
})
