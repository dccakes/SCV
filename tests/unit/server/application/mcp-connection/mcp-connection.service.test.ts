import { McpConnectionService } from '~/server/application/mcp-connection/mcp-connection.service'

const repository = { findClient: jest.fn() }
const scopes = { findScopeForOrganization: jest.fn(), findWorkspaceChoices: jest.fn() }
const service = new McpConnectionService(repository as never, scopes)

describe('McpConnectionService', () => {
  it('offers the weddings a person can plan, named in the order the couple chose', async () => {
    const wedding = { brideFirstName: 'Fiona', groomFirstName: 'Shrek', weddingId: 'w' }
    scopes.findWorkspaceChoices.mockResolvedValue([
      { ...wedding, organizationId: 'a', role: 'owner', nameOrder: 'BRIDE_FIRST' },
      { ...wedding, organizationId: 'b', role: 'admin', nameOrder: 'GROOM_FIRST' },
      { ...wedding, organizationId: 'c', role: 'viewer', nameOrder: 'BRIDE_FIRST' },
    ])
    expect(await service.listWeddings('u')).toEqual([
      { organizationId: 'a', name: 'Fiona & Shrek' },
      { organizationId: 'b', name: 'Shrek & Fiona' },
    ])
  })

  it("uses the member's current role", async () => {
    scopes.findScopeForOrganization.mockResolvedValue({ weddingId: 'w', role: 'admin' })
    expect(await service.resolveAccess('u', 'o')).toEqual({
      authz: { userId: 'u', activeOrganization: { organizationId: 'o', role: 'admin' } },
      weddingId: 'w',
    })
  })

  it.each([
    undefined,
    { weddingId: null, role: 'owner' },
    { weddingId: 'w', role: 'viewer' },
  ])('refuses people who cannot plan the wedding (%p)', async (scope) => {
    scopes.findScopeForOrganization.mockResolvedValue(scope)
    expect(await service.resolveAccess('u', 'o')).toBeNull()
  })
})
