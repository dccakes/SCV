import { render, screen } from '@testing-library/react'

import { AllocationBar } from '~/components/budget/allocation-bar'
import { WorkspaceCapabilitiesProvider } from '~/components/contexts/workspace-capabilities-context'

describe('AllocationBar with no planned budget', () => {
  it.each([
    [true, 'Add a planned budget to a section to see how your budget is split.'],
    [false, 'No budget has been planned yet.'],
  ])('should fit the message to whether the person can edit (%s)', (canEdit, message) => {
    render(
      <WorkspaceCapabilitiesProvider canEditPlanning={canEdit}>
        <AllocationBar categories={[]} currency='USD' />
      </WorkspaceCapabilitiesProvider>
    )
    expect(screen.getByText(message)).toBeVisible()
  })
})
