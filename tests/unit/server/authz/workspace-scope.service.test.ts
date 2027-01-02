import { WorkspaceScopeService } from '~/server/authz/workspace-scope.service'
import type { WorkspaceScopeRow } from '~/server/authz/workspace-scope-resolver'

function makeRepository() {
  return {
    findScopeForOrganization: jest.fn(),
    findCandidateScopes: jest.fn(),
    getLastActiveOrganizationId: jest.fn().mockResolvedValue(null),
    persistSwitch: jest.fn().mockResolvedValue(true),
    findWorkspaceChoices: jest.fn(),
    setActiveOrganizationId: jest.fn(),
    findOrganizationlessWedding: jest.fn().mockResolvedValue(null),
    attachOrganization: jest.fn().mockResolvedValue(true),
  }
}

const ownerScope = {
  organizationId: 'org-new',
  isPrimaryWedding: true,
  role: 'owner',
  weddingId: 'wedding-legacy',
} satisfies WorkspaceScopeRow

const legacyWedding = {
  weddingId: 'wedding-legacy',
  groomFirstName: 'Sam',
  brideFirstName: 'Alex',
  members: [
    { userId: 'user-1', role: 'owner' },
    { userId: 'user-2', role: 'editor' },
  ],
}

describe('WorkspaceScopeService', () => {
  it('uses a valid session without reading or writing the saved choice', async () => {
    const repository = makeRepository()
    repository.findScopeForOrganization.mockResolvedValue({
      organizationId: 'org-1',
      isPrimaryWedding: false,
      role: 'admin',
      weddingId: 'wedding-1',
    } satisfies WorkspaceScopeRow)

    const service = new WorkspaceScopeService(repository)

    const result = await service.resolve({
      userId: 'user-1',
      sessionToken: 'tok-1',
      sessionActiveOrganizationId: 'org-1',
    })

    expect(repository.getLastActiveOrganizationId).not.toHaveBeenCalled()
    expect(repository.findScopeForOrganization).toHaveBeenCalledWith('user-1', 'org-1')
    expect(repository.findCandidateScopes).not.toHaveBeenCalled()
    expect(repository.setActiveOrganizationId).not.toHaveBeenCalled()
    expect(repository.persistSwitch).not.toHaveBeenCalled()
    expect(result).toEqual({
      activeOrganization: { organizationId: 'org-1', role: 'admin' },
      activeWeddingId: 'wedding-1',
    })
  })

  it('keeps this session active when another session has a different saved preference', async () => {
    const repository = makeRepository()
    repository.getLastActiveOrganizationId.mockResolvedValue('org-other-session')
    repository.findScopeForOrganization.mockResolvedValue({
      organizationId: 'org-current-session',
      isPrimaryWedding: false,
      role: 'admin',
      weddingId: 'wedding-current-session',
    } satisfies WorkspaceScopeRow)

    const service = new WorkspaceScopeService(repository)

    const result = await service.resolve({
      userId: 'user-1',
      sessionToken: 'tok-current-session',
      sessionActiveOrganizationId: 'org-current-session',
    })

    expect(repository.setActiveOrganizationId).not.toHaveBeenCalled()
    expect(repository.persistSwitch).not.toHaveBeenCalled()
    expect(result).toEqual({
      activeOrganization: { organizationId: 'org-current-session', role: 'admin' },
      activeWeddingId: 'wedding-current-session',
    })
  })

  it('does not rewrite the saved preference when it already matches the valid session', async () => {
    const repository = makeRepository()
    repository.getLastActiveOrganizationId.mockResolvedValue('org-1')
    repository.findScopeForOrganization.mockResolvedValue({
      organizationId: 'org-1',
      isPrimaryWedding: false,
      role: 'admin',
      weddingId: 'wedding-1',
    } satisfies WorkspaceScopeRow)

    const service = new WorkspaceScopeService(repository)

    await service.resolve({
      userId: 'user-1',
      sessionToken: 'tok-1',
      sessionActiveOrganizationId: 'org-1',
    })

    expect(repository.persistSwitch).not.toHaveBeenCalled()
    expect(repository.setActiveOrganizationId).not.toHaveBeenCalled()
  })

  it('clears stale session org and persists the saved preference when available', async () => {
    const repository = makeRepository()
    repository.getLastActiveOrganizationId.mockResolvedValue('org-preferred')
    repository.findScopeForOrganization.mockResolvedValue(undefined)
    repository.findCandidateScopes.mockResolvedValue([
      {
        organizationId: 'org-primary',
        isPrimaryWedding: true,
        role: 'owner',
        weddingId: 'wedding-primary',
      } satisfies WorkspaceScopeRow,
      {
        organizationId: 'org-preferred',
        isPrimaryWedding: false,
        role: 'admin',
        weddingId: 'wedding-preferred',
      } satisfies WorkspaceScopeRow,
    ])

    const service = new WorkspaceScopeService(repository)

    const result = await service.resolve({
      userId: 'user-1',
      sessionToken: 'tok-1',
      sessionActiveOrganizationId: 'org-stale',
    })

    expect(repository.setActiveOrganizationId).toHaveBeenCalledWith(
      'tok-1',
      'org-preferred',
      'org-stale'
    )
    expect(repository.persistSwitch).not.toHaveBeenCalled()
    expect(result).toEqual({
      activeOrganization: { organizationId: 'org-preferred', role: 'admin' },
      activeWeddingId: 'wedding-preferred',
    })
  })

  it('clears stale session org and persists primary fallback when no saved preference is available', async () => {
    const repository = makeRepository()
    repository.findScopeForOrganization.mockResolvedValue(undefined)
    repository.findCandidateScopes.mockResolvedValue([
      {
        organizationId: 'org-primary',
        isPrimaryWedding: true,
        role: 'owner',
        weddingId: 'wedding-primary',
      } satisfies WorkspaceScopeRow,
    ])

    const service = new WorkspaceScopeService(repository)

    const result = await service.resolve({
      userId: 'user-1',
      sessionToken: 'tok-1',
      sessionActiveOrganizationId: 'org-stale',
    })

    expect(repository.setActiveOrganizationId).toHaveBeenCalledWith(
      'tok-1',
      'org-primary',
      'org-stale'
    )
    expect(repository.persistSwitch).not.toHaveBeenCalled()
    expect(result).toEqual({
      activeOrganization: { organizationId: 'org-primary', role: 'owner' },
      activeWeddingId: 'wedding-primary',
    })
  })

  it('uses saved preference and persists it when there is no active session organization', async () => {
    const repository = makeRepository()
    repository.getLastActiveOrganizationId.mockResolvedValue('org-preferred')
    repository.findCandidateScopes.mockResolvedValue([
      {
        organizationId: 'org-primary',
        isPrimaryWedding: true,
        role: 'owner',
        weddingId: 'wedding-primary',
      } satisfies WorkspaceScopeRow,
      {
        organizationId: 'org-preferred',
        isPrimaryWedding: false,
        role: 'admin',
        weddingId: 'wedding-preferred',
      } satisfies WorkspaceScopeRow,
    ])

    const service = new WorkspaceScopeService(repository)

    const result = await service.resolve({
      userId: 'user-1',
      sessionToken: 'tok-1',
      sessionActiveOrganizationId: null,
    })

    expect(repository.setActiveOrganizationId).toHaveBeenCalledWith('tok-1', 'org-preferred', null)
    expect(repository.persistSwitch).not.toHaveBeenCalled()
    expect(result).toEqual({
      activeOrganization: { organizationId: 'org-preferred', role: 'admin' },
      activeWeddingId: 'wedding-preferred',
    })
  })

  it('picks first candidate and persists it when multiple non-primary candidates exist', async () => {
    const repository = makeRepository()
    repository.findCandidateScopes.mockResolvedValue([
      {
        organizationId: 'org-1',
        isPrimaryWedding: false,
        role: 'owner',
        weddingId: 'wedding-1',
      } satisfies WorkspaceScopeRow,
      {
        organizationId: 'org-2',
        isPrimaryWedding: false,
        role: 'admin',
        weddingId: 'wedding-2',
      } satisfies WorkspaceScopeRow,
    ])

    const service = new WorkspaceScopeService(repository)

    const result = await service.resolve({
      userId: 'user-1',
      sessionToken: 'tok-1',
      sessionActiveOrganizationId: null,
    })

    expect(repository.setActiveOrganizationId).toHaveBeenCalledWith('tok-1', 'org-1', null)
    expect(repository.persistSwitch).not.toHaveBeenCalled()
    expect(result).toEqual({
      activeOrganization: { organizationId: 'org-1', role: 'owner' },
      activeWeddingId: 'wedding-1',
    })
  })
  describe('with a view-only wedding alongside an editable one', () => {
    const viewerScope = {
      ...ownerScope,
      role: 'viewer',
      isPrimaryWedding: false,
      organizationId: 'org-view',
      weddingId: 'wedding-view',
    }
    const editableScope = { ...ownerScope, isPrimaryWedding: false }

    const setup = (
      lastActiveOrganizationId: string | null,
      candidates: WorkspaceScopeRow[] = [viewerScope, editableScope]
    ) => {
      const repository = makeRepository()
      repository.findScopeForOrganization.mockResolvedValue(viewerScope)
      repository.getLastActiveOrganizationId.mockResolvedValue(lastActiveOrganizationId)
      // Oldest membership first, as the repository returns them.
      repository.findCandidateScopes.mockResolvedValue(candidates)
      repository.findWorkspaceChoices.mockResolvedValue([viewerScope, editableScope])
      return new WorkspaceScopeService(repository)
    }
    const resolve = (service: WorkspaceScopeService, sessionActiveOrganizationId: string | null) =>
      service.resolve({ userId: 'user-1', sessionToken: 'tok', sessionActiveOrganizationId })

    it('lists both weddings in the switcher', async () => {
      expect(await setup(null).listMyWorkspaces('user-1')).toEqual([viewerScope, editableScope])
    })

    it('keeps the view-only wedding when the user chose it', async () => {
      expect((await resolve(setup(null), 'org-view')).activeWeddingId).toBe('wedding-view')
      expect((await resolve(setup('org-view'), null)).activeWeddingId).toBe('wedding-view')
    })

    it('defaults to the editable wedding even when the view-only one is marked primary', async () => {
      const candidates = [{ ...viewerScope, isPrimaryWedding: true }, editableScope]

      expect((await resolve(setup(null, candidates), null)).activeWeddingId).toBe(
        editableScope.weddingId
      )
      expect((await resolve(setup('org-view', candidates), null)).activeWeddingId).toBe(
        'wedding-view'
      )
    })

    it('defaults to the editable wedding when the user has made no choice', async () => {
      expect((await resolve(setup(null), null)).activeWeddingId).toBe(editableScope.weddingId)
    })
  })

  it('never lands on or lists a wedding whose role cannot view planning', async () => {
    const repository = makeRepository()
    const unknown = {
      ...ownerScope,
      role: 'legacy-editor',
      organizationId: 'restricted',
      weddingId: 'other',
    }
    repository.findScopeForOrganization.mockResolvedValue(unknown)
    repository.getLastActiveOrganizationId.mockResolvedValue('restricted')
    repository.findCandidateScopes.mockResolvedValue([unknown, ownerScope])
    repository.findWorkspaceChoices.mockResolvedValue([unknown, ownerScope])
    const service = new WorkspaceScopeService(repository)
    expect(await service.listMyWorkspaces('user-1')).toEqual([ownerScope])
    for (const sessionActiveOrganizationId of ['restricted', null]) {
      const resolved = await service.resolve({
        userId: 'user-1',
        sessionToken: 'tok',
        sessionActiveOrganizationId,
      })
      expect(resolved.activeWeddingId).toBe(ownerScope.weddingId)
    }
  })

  describe('switchWorkspace', () => {
    it.each([
      ['legacy-editor', 'tok'],
      ['owner', null],
    ])('rejects role %s with token %s', async (role, sessionToken) => {
      const repo = makeRepository()
      repo.findScopeForOrganization.mockResolvedValue({ ...ownerScope, role })
      expect(
        await new WorkspaceScopeService(repo).switchWorkspace({
          expectedOrganizationId: 'org-1',
          userId: 'u',
          sessionToken,
          organizationId: 'org-new',
        })
      ).toBeNull()
      expect(repo.persistSwitch).not.toHaveBeenCalled()
    })
    it('reports a conflict when the active session changed before the write', async () => {
      const repo = makeRepository()
      repo.findScopeForOrganization.mockResolvedValue(ownerScope)
      repo.persistSwitch.mockResolvedValue(false)
      await expect(
        new WorkspaceScopeService(repo).switchWorkspace({
          expectedOrganizationId: 'org-1',
          userId: 'u',
          sessionToken: 'tok',
          organizationId: 'org-new',
        })
      ).rejects.toMatchObject({ kind: 'CONFLICT' })
    })
    it('switches to a workspace the user belongs to and persists the preference', async () => {
      const repository = makeRepository()
      repository.findScopeForOrganization.mockResolvedValue({
        organizationId: 'org-2',
        isPrimaryWedding: false,
        role: 'admin',
        weddingId: 'wedding-2',
      } satisfies WorkspaceScopeRow)

      const service = new WorkspaceScopeService(repository)

      const result = await service.switchWorkspace({
        expectedOrganizationId: 'org-1',
        userId: 'user-1',
        sessionToken: 'tok-1',
        organizationId: 'org-2',
      })

      expect(repository.findScopeForOrganization).toHaveBeenCalledWith('user-1', 'org-2')
      expect(repository.persistSwitch).toHaveBeenCalledWith('user-1', 'tok-1', 'org-2', 'org-1')
      expect(result).toEqual({
        activeOrganization: { organizationId: 'org-2', role: 'admin' },
        activeWeddingId: 'wedding-2',
      })
    })

    it('lets a viewer switch to a wedding shared with them', async () => {
      const repository = makeRepository()
      repository.findScopeForOrganization.mockResolvedValue({ ...ownerScope, role: 'viewer' })

      const result = await new WorkspaceScopeService(repository).switchWorkspace({
        expectedOrganizationId: 'org-1',
        userId: 'user-1',
        sessionToken: 'tok-1',
        organizationId: ownerScope.organizationId,
      })

      expect(result?.activeWeddingId).toBe(ownerScope.weddingId)
      expect(result?.activeOrganization?.role).toBe('viewer')
    })

    it('rejects a workspace the user does not belong to', async () => {
      const repository = makeRepository()
      repository.findScopeForOrganization.mockResolvedValue(undefined)

      const service = new WorkspaceScopeService(repository)

      const result = await service.switchWorkspace({
        expectedOrganizationId: 'org-1',
        userId: 'user-1',
        sessionToken: 'tok-1',
        organizationId: 'org-unauthorized',
      })

      expect(result).toBeNull()
      expect(repository.setActiveOrganizationId).not.toHaveBeenCalled()
      expect(repository.persistSwitch).not.toHaveBeenCalled()
    })

    it('rejects a membership whose organization has no linked wedding', async () => {
      const repository = makeRepository()
      repository.findScopeForOrganization.mockResolvedValue({
        organizationId: 'org-no-wedding',
        isPrimaryWedding: false,
        role: 'member',
        weddingId: null,
      } satisfies WorkspaceScopeRow)

      const service = new WorkspaceScopeService(repository)

      const result = await service.switchWorkspace({
        expectedOrganizationId: 'org-1',
        userId: 'user-1',
        sessionToken: 'tok-1',
        organizationId: 'org-no-wedding',
      })

      expect(result).toBeNull()
      expect(repository.setActiveOrganizationId).not.toHaveBeenCalled()
      expect(repository.persistSwitch).not.toHaveBeenCalled()
    })
  })

  describe('weddings created without a workspace (before organizations existed)', () => {
    it('uses the cleared session value when attaching a legacy wedding after a stale membership', async () => {
      const repo = makeRepository()
      repo.findCandidateScopes.mockResolvedValueOnce([]).mockResolvedValueOnce([ownerScope])
      repo.findOrganizationlessWedding.mockResolvedValue(legacyWedding)
      const result = await new WorkspaceScopeService(repo).resolve({
        userId: 'u',
        sessionToken: 'tok',
        sessionActiveOrganizationId: 'removed',
      })
      expect(result.activeWeddingId).toBe(ownerScope.weddingId)
      expect(repo.setActiveOrganizationId.mock.calls).toEqual([
        ['tok', null, 'removed'],
        ['tok', ownerScope.organizationId, null],
      ])
    })

    it('gives the wedding its workspace, with legacy roles mapped, then resolves into it', async () => {
      const repository = makeRepository()
      repository.findCandidateScopes.mockResolvedValueOnce([]).mockResolvedValueOnce([ownerScope])
      repository.findOrganizationlessWedding.mockResolvedValue(legacyWedding)

      const result = await new WorkspaceScopeService(repository).resolve({
        userId: 'user-1',
        sessionToken: 'tok-1',
        sessionActiveOrganizationId: null,
      })

      expect(repository.findOrganizationlessWedding).toHaveBeenCalledWith('user-1')
      expect(repository.attachOrganization).toHaveBeenCalledWith({
        weddingId: 'wedding-legacy',
        name: 'Sam & Alex',
        slug: 'wedding-wedding-legacy',
        members: [
          { userId: 'user-1', role: 'owner' },
          { userId: 'user-2', role: 'member' },
        ],
      })
      expect(result).toEqual({
        activeOrganization: { organizationId: 'org-new', role: 'owner' },
        activeWeddingId: 'wedding-legacy',
      })
    })

    it('still resolves into the workspace when a concurrent request attached it first', async () => {
      const repository = makeRepository()
      repository.findCandidateScopes.mockResolvedValueOnce([]).mockResolvedValueOnce([ownerScope])
      repository.findOrganizationlessWedding.mockResolvedValue(legacyWedding)
      repository.attachOrganization.mockResolvedValue(false)

      const result = await new WorkspaceScopeService(repository).resolve({
        userId: 'user-1',
        sessionToken: 'tok-1',
        sessionActiveOrganizationId: null,
      })

      expect(result.activeWeddingId).toBe('wedding-legacy')
    })

    it('leaves brand-new users without a wedding alone (they get onboarding)', async () => {
      const repository = makeRepository()
      repository.findCandidateScopes.mockResolvedValue([])

      const result = await new WorkspaceScopeService(repository).resolve({
        userId: 'user-new',
        sessionToken: 'tok-1',
        sessionActiveOrganizationId: null,
      })

      expect(repository.attachOrganization).not.toHaveBeenCalled()
      expect(repository.findCandidateScopes).toHaveBeenCalledTimes(1)
      expect(result).toEqual({ activeOrganization: null, activeWeddingId: null })
    })

    it('never looks for legacy weddings when the user already has a workspace', async () => {
      const repository = makeRepository()
      repository.findCandidateScopes.mockResolvedValue([ownerScope])

      await new WorkspaceScopeService(repository).resolve({
        userId: 'user-1',
        sessionToken: 'tok-1',
        sessionActiveOrganizationId: null,
      })

      expect(repository.findOrganizationlessWedding).not.toHaveBeenCalled()
    })
  })
})
