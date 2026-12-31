import { render, screen } from '@testing-library/react'
import { WorkspaceCapabilitiesProvider } from '~/components/contexts/workspace-capabilities-context'
import { SeatingChartBuilder } from '~/components/seating-chart/seating-chart-builder'

const mockChart = {
  tables: [
    {
      id: 'table-1',
      name: 'Table One',
      shape: 'ROUND',
      capacity: 8,
      positionX: 100,
      positionY: 100,
      guestIds: [],
    },
  ],
  households: [],
}

jest.mock('next/navigation', () => ({
  usePathname: () => '/seating',
  useRouter: () => ({ replace: jest.fn() }),
}))

jest.mock('~/trpc/react', () => {
  const mutation = { useMutation: () => ({ mutate: jest.fn(), isPending: false }) }
  return {
    api: {
      useUtils: () => ({ seating: { getChart: { invalidate: jest.fn() } } }),
      seating: {
        getChart: { useQuery: () => ({ data: mockChart, isLoading: false, error: null }) },
        assignGuests: mutation,
        unassignGuests: mutation,
        updateTable: mutation,
        createTable: mutation,
        deleteTable: mutation,
      },
    },
  }
})

const renderBuilder = (canEditPlanning: boolean) =>
  render(
    <WorkspaceCapabilitiesProvider canEditPlanning={canEditPlanning}>
      <SeatingChartBuilder
        events={[{ id: 'event-1', name: 'Ceremony' }]}
        initialEventId='event-1'
      />
    </WorkspaceCapabilitiesProvider>
  )

describe('SeatingChartBuilder', () => {
  it('should let editors export the chart and add tables', () => {
    renderBuilder(true)

    expect(screen.getByRole('button', { name: 'Export CSV' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Add table' })).toBeEnabled()
  })

  it('should show viewers the chart without export or add table', () => {
    renderBuilder(false)

    expect(screen.getByText('Table One')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Export CSV' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add table' })).not.toBeInTheDocument()
  })
})
