import { authzStatement, organizationRoles, type PermissionRequest } from '~/lib/auth-permissions'

describe('Better Auth organization role permissions', () => {
  it('grants owners the complete wedding workspace permission matrix', () => {
    const result = organizationRoles.owner.authorize({
      organization: ['update', 'delete'],
      member: ['create', 'update', 'delete'],
      invitation: ['create', 'cancel'],
      guest_invitation: ['read', 'create', 'send', 'resend', 'cancel'],
      guest_event: ['read', 'add_guest_to_event', 'remove_guest_from_event'],
      rsvp: ['read_responses', 'edit_response', 'export', 'reopen_submission'],
      event: ['read', 'create', 'update', 'delete', 'rsvp_policy_update'],
      guest: ['read', 'create', 'update', 'delete', 'import'],
      vendor: ['read', 'create', 'update', 'delete'],
      vendor_quote: ['read', 'create', 'update', 'delete'],
      budget: ['read', 'create', 'update', 'delete'],
      website: ['read', 'update', 'publish', 'password_update'],
      wedding: ['read', 'update'],
    })

    expect(result.success).toBe(true)
  })

  it('lets admins manage the workspace but not delete it', () => {
    expect(
      organizationRoles.admin.authorize({
        organization: ['update'],
        member: ['create', 'update', 'delete'],
        invitation: ['create', 'cancel'],
      }).success
    ).toBe(true)

    expect(organizationRoles.admin.authorize({ organization: ['delete'] }).success).toBe(false)
  })

  it('lets members manage wedding planning data', () => {
    expect(
      organizationRoles.member.authorize({
        wedding: ['read', 'update'],
        event: ['read', 'create', 'update', 'delete'],
        guest: ['read', 'create', 'update', 'delete'],
        vendor: ['read', 'create', 'update', 'delete'],
        budget: ['read', 'create', 'update', 'delete'],
      }).success
    ).toBe(true)
  })

  it.each<PermissionRequest>([
    { organization: ['update'] },
    { organization: ['delete'] },
    { member: ['create'] },
    { member: ['update'] },
    { member: ['delete'] },
    { invitation: ['create'] },
    { invitation: ['cancel'] },
    { guest_invitation: ['send'] },
    { guest_invitation: ['resend'] },
  ])('denies members %j', (permission) => {
    expect(organizationRoles.member.authorize(permission).success).toBe(false)
  })

  const workspacePermissions = Object.entries(authzStatement).flatMap(([resource, actions]) =>
    actions.map((action) => ({ resource, action }))
  )

  const viewerReads = new Set(['read', 'read_responses'])

  it.each(workspacePermissions)('gives viewers read access only: $resource:$action', ({
    resource,
    action,
  }) => {
    expect(organizationRoles.viewer.authorize({ [resource]: [action] }).success).toBe(
      viewerReads.has(action)
    )
  })
})
