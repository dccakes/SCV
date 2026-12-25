import { McpConnectionService } from '~/server/application/mcp-connection/mcp-connection.service'

const repository = { findWeddingsForUser: jest.fn(), findClient: jest.fn() }
const scopes = { findScopeForOrganization: jest.fn() }
const service = new McpConnectionService(repository as never, scopes)

describe('McpConnectionService', () => {
  it('names weddings in the order the couple chose', async () => {
    const couple = { brideFirstName: 'Fiona', groomFirstName: 'Shrek' }
    repository.findWeddingsForUser.mockResolvedValue([
      { ...couple, organizationId: 'a', nameOrder: 'BRIDE_FIRST' },
      { ...couple, organizationId: 'b', nameOrder: 'GROOM_FIRST' },
      { ...couple, organizationId: null, nameOrder: null },
    ])
    expect(await service.listWeddings('u')).toEqual([
      { organizationId: 'a', name: 'Fiona & Shrek' },
      { organizationId: 'b', name: 'Shrek & Fiona' },
    ])
  })

  it("uses the member's current role", async () => {
    scopes.findScopeForOrganization.mockResolvedValue({ weddingId: 'w', role: 'viewer' })
    expect(await service.resolveAccess('u', 'o')).toEqual({
      authz: { userId: 'u', activeOrganization: { organizationId: 'o', role: 'viewer' } },
      weddingId: 'w',
    })
  })

  it.each([
    undefined,
    { weddingId: null, role: 'owner' },
  ])('refuses people outside the wedding (%p)', async (scope) => {
    scopes.findScopeForOrganization.mockResolvedValue(scope)
    expect(await service.resolveAccess('u', 'o')).toBeNull()
  })
})
