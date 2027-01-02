import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { WorkspaceCapabilitiesProvider } from '~/components/contexts/workspace-capabilities-context'
import GuestsView from '~/components/guest-list/guests-view'
import type { HouseholdWithGuests } from '~/server/application/dashboard/dashboard.types'

const mockToggleGuestForm = jest.fn()
const mockRefresh = jest.fn()
const mockHouseholdUpdateMutate = jest.fn()
const mockDashboardInvalidate = jest.fn()
const mockSetHouseholdSentMutate = jest.fn()
let shouldMutationFail = false
let deferMutationResolution = false
let pendingMutationSuccess: (() => void) | undefined

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    refresh: mockRefresh,
  }),
}))

jest.mock('~/components/contexts/guest-form-context', () => ({
  useToggleGuestForm: () => mockToggleGuestForm,
}))

jest.mock('~/components/contexts/event-form-context', () => ({
  useToggleEventForm: () => jest.fn(),
}))

jest.mock('~/components/guest-list/tag-input', () => ({
  TagInput: ({ ariaLabel }: { ariaLabel: string }) => <div data-testid={ariaLabel} />,
}))

jest.mock('~/components/hooks', () => {
  const React = require('react')
  return {
    useOuterClick: () => React.createRef(),
  }
})

jest.mock('~/components/ui/select', () => {
  const _React = require('react')
  return {
    Select: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    SelectTrigger: ({
      children,
      'aria-label': ariaLabel,
    }: {
      children: React.ReactNode
      'aria-label'?: string
    }) => (
      <button type='button' aria-label={ariaLabel}>
        {children}
      </button>
    ),
    SelectValue: () => <span />,
    SelectContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    SelectItem: ({ children }: { children: React.ReactNode; value: string }) => (
      <div>{children}</div>
    ),
  }
})

let mockTagsData: Array<{ id: string; name: string; color?: string | null }> = []

const mockUpdateMutation = () => ({
  mutate: (
    payload: unknown,
    options?: {
      onSuccess?: () => void
      onError?: () => void
    }
  ) => {
    mockHouseholdUpdateMutate(payload)

    const resolveSuccess = () => options?.onSuccess?.()
    const resolveError = () => options?.onError?.()

    if (deferMutationResolution) {
      pendingMutationSuccess = resolveSuccess
      return
    }

    if (shouldMutationFail) {
      resolveError()
      return
    }

    resolveSuccess()
  },
  isPending: false,
})

jest.mock('~/trpc/react', () => ({
  api: {
    useUtils: () => ({
      dashboard: {
        getForActiveWorkspace: {
          invalidate: (...args: unknown[]) => mockDashboardInvalidate(...args),
        },
      },
      event: {
        getAllByUserIdWithStats: {
          invalidate: jest.fn(),
        },
      },
      communicationLog: {
        getByHouseholdId: {
          invalidate: jest.fn(),
        },
      },
    }),
    guestTag: {
      getAll: {
        useQuery: () => ({ data: mockTagsData, refetch: jest.fn() }),
      },
      create: {
        useMutation: () => ({ mutate: jest.fn() }),
      },
    },
    communicationLog: {
      getByHouseholdId: {
        useQuery: () => ({ data: [] }),
      },
      addNote: {
        useMutation: () => ({ mutate: jest.fn() }),
      },
      deleteNote: {
        useMutation: () => ({ mutate: jest.fn() }),
      },
    },
    household: {
      update: { useMutation: () => mockUpdateMutation() },
      updateDetails: { useMutation: () => mockUpdateMutation() },
      delete: {
        useMutation: () => ({
          mutate: (
            _payload: unknown,
            options?: {
              onSuccess?: () => void
              onError?: () => void
            }
          ) => {
            options?.onSuccess?.()
          },
          isPending: false,
        }),
      },
    },
    invitation: {
      update: {
        useMutation: () => ({ mutate: jest.fn(), isPending: false }),
      },
      setHouseholdSent: {
        useMutation: () => ({
          mutate: (...args: unknown[]) => mockSetHouseholdSentMutate(...args),
          isPending: false,
        }),
      },
    },
    householdInvite: {
      generateLink: {
        useMutation: () => ({
          mutateAsync: jest
            .fn()
            .mockResolvedValue({ url: 'http://localhost:3000/save-the-date/token' }),
          isPending: false,
        }),
      },
    },
    website: {
      getByUserId: {
        useQuery: () => ({ data: { subUrl: 'janeandjohn' } }),
      },
    },
    question: {
      getAnswersByHousehold: {
        useQuery: () => ({ data: [], isLoading: false }),
      },
    },
  },
}))

const events = [
  {
    id: 'event-1',
    name: 'Wedding Day',
    date: new Date('2026-06-01T00:00:00.000Z'),
    startTime: null,
    endTime: null,
    venue: null,
    attire: null,
    description: null,
    weddingId: 'wedding-1',
    questions: [],
  },
  {
    id: 'event-2',
    name: 'Welcome Party',
    date: new Date('2026-05-31T00:00:00.000Z'),
    startTime: null,
    endTime: null,
    venue: null,
    attire: null,
    description: null,
    weddingId: 'wedding-1',
    questions: [],
  },
]

const households: HouseholdWithGuests[] = [
  {
    id: 'household-1',
    weddingId: 'wedding-1',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    address1: '123 Main St',
    address2: null,
    city: 'Austin',
    state: 'TX',
    zipCode: '73301',
    country: 'US',
    notes: 'Vegetarian meals only',
    guests: [
      {
        id: 1,
        firstName: 'Alex',
        lastName: 'Rivera',
        email: 'alex@example.com',
        phone: '+12025550111',
        householdId: 'household-1',
        weddingId: 'wedding-1',
        isPrimaryContact: true,
        ageGroup: 'ADULT',
        guestTags: [{ tagId: 'family' }],
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
        invitations: [
          {
            id: 'inv-1',
            weddingId: 'wedding-1',
            guestId: 1,
            eventId: 'event-1',
            rsvp: 'Attending',
            dietaryRestrictions: null,
            submittedBy: null,
            submittedAt: null,
            invitedAt: new Date('2026-01-01T00:00:00.000Z'),
            sentAt: null,
            createdAt: new Date('2026-01-01T00:00:00.000Z'),
            updatedAt: new Date('2026-01-01T00:00:00.000Z'),
          },
          {
            id: 'inv-2',
            weddingId: 'wedding-1',
            guestId: 1,
            eventId: 'event-2',
            rsvp: 'Invited',
            dietaryRestrictions: null,
            submittedBy: null,
            submittedAt: null,
            invitedAt: new Date('2026-01-01T00:00:00.000Z'),
            sentAt: null,
            createdAt: new Date('2026-01-01T00:00:00.000Z'),
            updatedAt: new Date('2026-01-01T00:00:00.000Z'),
          },
        ],
      },
      {
        id: 2,
        firstName: 'Jamie',
        lastName: 'Rivera',
        email: null,
        phone: null,
        householdId: 'household-1',
        weddingId: 'wedding-1',
        isPrimaryContact: false,
        ageGroup: 'ADULT',
        guestTags: [],
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
        invitations: [
          {
            id: 'inv-3',
            weddingId: 'wedding-1',
            guestId: 2,
            eventId: 'event-1',
            rsvp: 'Declined',
            dietaryRestrictions: null,
            submittedBy: null,
            submittedAt: null,
            invitedAt: new Date('2026-01-01T00:00:00.000Z'),
            sentAt: null,
            createdAt: new Date('2026-01-01T00:00:00.000Z'),
            updatedAt: new Date('2026-01-01T00:00:00.000Z'),
          },
        ],
      },
    ],
    gifts: [
      {
        id: 'gift-1',
        householdId: 'household-1',
        eventId: 'event-1',
        weddingId: 'wedding-1',
        thankyou: false,
        description: 'Toaster',
        event: { name: 'Wedding Day' },
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      },
      {
        id: 'gift-2',
        householdId: 'household-1',
        eventId: 'event-2',
        weddingId: 'wedding-1',
        thankyou: true,
        description: 'Wine',
        event: { name: 'Welcome Party' },
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      },
    ],
  },
]

const householdsWithSecondFamily: HouseholdWithGuests[] = [
  ...households,
  {
    id: 'household-2',
    weddingId: 'wedding-1',
    createdAt: new Date('2026-01-02T00:00:00.000Z'),
    updatedAt: new Date('2026-01-02T00:00:00.000Z'),
    address1: null,
    address2: null,
    city: 'Dallas',
    state: 'TX',
    zipCode: null,
    country: 'US',
    notes: null,
    guests: [
      {
        id: 3,
        firstName: 'Brooke',
        lastName: 'Chen',
        email: 'brooke@example.com',
        phone: null,
        householdId: 'household-2',
        weddingId: 'wedding-1',
        isPrimaryContact: true,
        ageGroup: 'ADULT',
        guestTags: [],
        createdAt: new Date('2026-01-02T00:00:00.000Z'),
        updatedAt: new Date('2026-01-02T00:00:00.000Z'),
        invitations: [
          {
            id: 'inv-4',
            weddingId: 'wedding-1',
            guestId: 3,
            eventId: 'event-1',
            rsvp: 'Invited',
            dietaryRestrictions: null,
            submittedBy: null,
            submittedAt: null,
            invitedAt: new Date('2026-01-02T00:00:00.000Z'),
            sentAt: null,
            createdAt: new Date('2026-01-02T00:00:00.000Z'),
            updatedAt: new Date('2026-01-02T00:00:00.000Z'),
          },
        ],
      },
    ],
    gifts: [],
  },
]

const householdsWithFilteredGuests: {
  displayed: HouseholdWithGuests[]
  canonical: HouseholdWithGuests[]
} = {
  displayed: [
    {
      ...households[0],
      guests: households[0].guests.filter((guest) => guest.id !== 4),
    },
  ],
  canonical: [
    {
      ...households[0],
      guests: [
        ...households[0].guests,
        {
          id: 4,
          firstName: 'Taylor',
          lastName: 'Rivera',
          email: null,
          phone: null,
          householdId: 'household-1',
          weddingId: 'wedding-1',
          isPrimaryContact: false,
          ageGroup: 'ADULT',
          guestTags: [],
          createdAt: new Date('2026-01-03T00:00:00.000Z'),
          updatedAt: new Date('2026-01-03T00:00:00.000Z'),
          invitations: [
            {
              id: 'inv-5',
              weddingId: 'wedding-1',
              guestId: 4,
              eventId: 'event-2',
              rsvp: 'Attending',
              dietaryRestrictions: null,
              submittedBy: null,
              submittedAt: null,
              invitedAt: new Date('2026-01-03T00:00:00.000Z'),
              sentAt: null,
              createdAt: new Date('2026-01-03T00:00:00.000Z'),
              updatedAt: new Date('2026-01-03T00:00:00.000Z'),
            },
          ],
        },
      ],
    },
  ],
}

const _TAG_FAMILY_ID = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'

const _householdsWithCountries: HouseholdWithGuests[] = [
  { ...households[0], country: 'US' },
  {
    ...householdsWithSecondFamily[1],
    country: 'UK',
  },
]

describe('GuestsView', () => {
  beforeEach(() => {
    mockToggleGuestForm.mockReset()
    mockRefresh.mockReset()
    mockHouseholdUpdateMutate.mockReset()
    mockDashboardInvalidate.mockReset()
    shouldMutationFail = false
    deferMutationResolution = false
    pendingMutationSuccess = undefined
    mockTagsData = []
  })

  it('should save canonical household guest party when members modal is saved from a filtered list', async () => {
    render(
      <GuestsView
        events={events}
        households={householdsWithFilteredGuests.displayed}
        allHouseholds={householdsWithFilteredGuests.canonical}
        selectedEventId='event-1'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Manage members' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save members' }))

    await waitFor(() => {
      expect(mockHouseholdUpdateMutate).toHaveBeenCalled()
    })

    const payload = mockHouseholdUpdateMutate.mock.calls[0]?.[0] as {
      guestParty: Array<{ guestId: number }>
    }
    expect(payload).not.toHaveProperty('address1')
    expect(payload).not.toHaveProperty('country')
    expect(payload.guestParty).toHaveLength(3)
    expect(payload.guestParty.map((guest) => guest.guestId)).toEqual([1, 2, 4])
  })

  it('should patch the saved household even if selection changes before mutation resolves', async () => {
    deferMutationResolution = true

    render(
      <GuestsView
        events={events}
        households={householdsWithSecondFamily}
        selectedEventId='all'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Edit Contact & Address' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Email' }), {
      target: { value: 'late-success@example.com' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    fireEvent.click(screen.getByRole('button', { name: 'Close guest details' }))
    fireEvent.click(screen.getByRole('button', { name: 'Discard and close' }))
    fireEvent.click(screen.getByRole('button', { name: /select brooke chen household/i }))

    await act(async () => {
      pendingMutationSuccess?.()
    })

    await waitFor(() => {
      expect(mockDashboardInvalidate).toHaveBeenCalled()
    })

    expect(screen.getByText('brooke@example.com')).toBeInTheDocument()
    expect(screen.queryByText('Unsaved changes')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Close guest details' }))
    expect(screen.queryByRole('button', { name: 'Discard and close' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))
    expect(screen.getByText('late-success@example.com')).toBeInTheDocument()
  }, 10000)

  it('should keep search/filter and add guest while rendering slim cards', () => {
    render(
      <GuestsView
        events={events}
        households={households}
        selectedEventId='all'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    expect(screen.getByPlaceholderText('Find guests')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'RSVP Status' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Guest Tag' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Country' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Households' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Person Audit' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sort by Name' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sort by Party Size' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Card view' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Table view' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add Guest' })).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /select alex rivera household/i })
    ).toBeInTheDocument()
  })

  it('should switch to person audit mode and show table headings', () => {
    render(
      <GuestsView
        events={events}
        households={householdsWithSecondFamily}
        selectedEventId='all'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'Person Audit' }))

    expect(screen.getByRole('columnheader', { name: 'Person' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Household' })).toBeInTheDocument()
  })

  it('should show and clear active search state via the Clear control', () => {
    render(
      <GuestsView
        events={events}
        households={householdsWithSecondFamily}
        selectedEventId='all'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument()

    fireEvent.change(screen.getByPlaceholderText('Find guests'), { target: { value: 'Brooke' } })

    expect(screen.getByRole('button', { name: 'Clear' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))

    expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /select alex rivera household/i })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /select brooke chen household/i })
    ).toBeInTheDocument()
  })

  it('wires Add Guest and Import Guests toolbar buttons with non-submit button semantics', () => {
    const onImportClick = jest.fn()
    const setPrefillHousehold = jest.fn()
    mockToggleGuestForm.mockClear()

    render(
      <GuestsView
        events={events}
        households={households}
        selectedEventId='all'
        setPrefillHousehold={setPrefillHousehold}
        setPrefillEvent={jest.fn()}
        onImportClick={onImportClick}
      />
    )

    const importButton = screen.getByRole('button', { name: 'Import Guests' })
    const addButton = screen.getByRole('button', { name: 'Add Guest' })

    fireEvent.click(importButton)
    fireEvent.click(addButton)

    expect(importButton).toHaveAttribute('type', 'button')
    expect(addButton).toHaveAttribute('type', 'button')
    expect(onImportClick).toHaveBeenCalledTimes(1)
    expect(setPrefillHousehold).toHaveBeenCalledWith(undefined)
    expect(mockToggleGuestForm).toHaveBeenCalledTimes(1)
  })

  it('should show an empty async status when no households match', () => {
    render(
      <GuestsView
        events={events}
        households={[]}
        selectedEventId='all'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    expect(screen.getByRole('status')).toHaveTextContent('No households yet')
  })

  it('should open drawer with section-level edit controls and no full-editor action', () => {
    render(
      <GuestsView
        events={events}
        households={households}
        selectedEventId='event-1'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))

    expect(screen.getByText('alex@example.com')).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'Email' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Edit Contact & Address' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Edit Notes' })).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Continue in Full Editor' })
    ).not.toBeInTheDocument()
  })

  it('should render inline tag input for each member in the modal', () => {
    render(
      <GuestsView
        events={events}
        households={households}
        selectedEventId='event-1'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Manage members' }))

    expect(screen.getByTestId('Tags for Alex Rivera')).toBeInTheDocument()
  })

  it('should open Manage Household Members modal from Party Members section', () => {
    render(
      <GuestsView
        events={events}
        households={households}
        selectedEventId='event-1'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Manage members' }))

    expect(screen.getByRole('dialog', { name: 'Manage Household Members' })).toBeInTheDocument()
  })

  it.each([
    { previous: null, next: 'Ana Ruiz' },
    { previous: 'Ana Ruiz', next: '' },
    { previous: 'Ana Ruiz', next: 'Luis Ruiz' },
  ])('should preserve a note changed from $previous to "$next" when saving members', async ({
    previous,
    next,
  }) => {
    const initial = households.map((household) => ({ ...household, notes: previous }))
    render(
      <GuestsView
        events={events}
        households={initial}
        selectedEventId='event-1'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Edit Notes' }))
    fireEvent.change(screen.getByPlaceholderText('No notes yet'), { target: { value: next } })
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(mockHouseholdUpdateMutate).toHaveBeenCalledTimes(1))
    expect(mockHouseholdUpdateMutate.mock.calls[0][0].notes).toBe(next || null)

    fireEvent.click(screen.getByRole('button', { name: 'Manage members' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save members' }))
    await waitFor(() => expect(mockHouseholdUpdateMutate).toHaveBeenCalledTimes(2))
    expect(mockHouseholdUpdateMutate.mock.calls[1][0]).not.toHaveProperty('notes')
  })

  it.each([
    'rename',
    'remove',
  ])('should save notes after a member %s without resubmitting stale members', async (action) => {
    render(
      <GuestsView
        events={events}
        households={households}
        selectedEventId='all'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )
    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Manage members' }))
    if (action === 'remove') {
      fireEvent.click(screen.getByRole('button', { name: 'Remove Jamie Rivera' }))
    } else {
      fireEvent.change(screen.getByLabelText('First name (member 2)'), { target: { value: 'Sam' } })
    }
    fireEvent.click(screen.getByRole('button', { name: 'Save members' }))
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Save members' })).not.toBeInTheDocument()
    )
    fireEvent.click(screen.getByRole('button', { name: 'Edit Notes' }))
    fireEvent.change(screen.getByPlaceholderText('No notes yet'), { target: { value: 'Ana Ruiz' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(mockHouseholdUpdateMutate).toHaveBeenLastCalledWith({
      householdId: 'household-1',
      notes: 'Ana Ruiz',
    })
  })

  it('should keeps drawer draft intact when members modal is saved', async () => {
    render(
      <GuestsView
        events={events}
        households={households}
        selectedEventId='event-1'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Edit Contact & Address' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Email' }), {
      target: { value: 'draft-only@example.com' },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Manage members' }))
    fireEvent.click(screen.getByRole('button', { name: /add guest/i }))
    fireEvent.change(screen.getByLabelText('First name (member 3)'), {
      target: { value: 'Taylor' },
    })
    fireEvent.change(screen.getByLabelText('Last name (member 3)'), {
      target: { value: 'Rivera' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save members' }))

    await waitFor(() => {
      expect(mockHouseholdUpdateMutate).toHaveBeenCalled()
    })

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Save changes' })).toBeInTheDocument()
    })

    expect(screen.getAllByText('Taylor Rivera').length).toBeGreaterThan(0)
    expect(screen.getByRole('textbox', { name: 'Email' })).toHaveValue('draft-only@example.com')
  }, 10000)

  it('should updates drawer party members after adding member in modal and saving', async () => {
    render(
      <GuestsView
        events={events}
        households={households}
        selectedEventId='event-1'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Manage members' }))

    fireEvent.click(screen.getByRole('button', { name: /add guest/i }))
    fireEvent.change(screen.getByLabelText('First name (member 3)'), {
      target: { value: 'Taylor' },
    })
    fireEvent.change(screen.getByLabelText('Last name (member 3)'), {
      target: { value: 'Rivera' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save members' }))

    await waitFor(() => {
      expect(screen.getAllByText('Taylor Rivera').length).toBeGreaterThan(0)
    })
  })

  it('should initialize newly added household members as not invited to every event', async () => {
    render(
      <GuestsView
        events={events}
        households={households}
        selectedEventId='event-1'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Manage members' }))

    fireEvent.click(screen.getByRole('button', { name: /add guest/i }))
    fireEvent.change(screen.getByLabelText('First name (member 3)'), {
      target: { value: 'Taylor' },
    })
    fireEvent.change(screen.getByLabelText('Last name (member 3)'), {
      target: { value: 'Rivera' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save members' }))

    await waitFor(() => {
      expect(mockHouseholdUpdateMutate).toHaveBeenCalled()
    })

    const payload = mockHouseholdUpdateMutate.mock.calls[0]?.[0] as {
      guestParty: Array<{ guestId?: number; firstName: string; lastName: string; invites: unknown }>
    }
    const newGuest = payload.guestParty.find(
      (guest) => guest.firstName === 'Taylor' && guest.lastName === 'Rivera'
    )

    expect(newGuest).toMatchObject({
      guestId: undefined,
      invites: {
        'event-1': 'Not Invited',
        'event-2': 'Not Invited',
      },
    })
  })

  it('should keep modal open and preserve draft values when member save fails', async () => {
    shouldMutationFail = true

    render(
      <GuestsView
        events={events}
        households={households}
        selectedEventId='event-1'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Manage members' }))

    fireEvent.click(screen.getByRole('button', { name: /add guest/i }))
    fireEvent.change(screen.getByLabelText('First name (member 3)'), {
      target: { value: 'Taylor' },
    })
    fireEvent.change(screen.getByLabelText('Last name (member 3)'), {
      target: { value: 'Rivera' },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Save members' }))

    await waitFor(() => {
      expect(mockHouseholdUpdateMutate).toHaveBeenCalled()
    })

    expect(screen.getByRole('dialog', { name: 'Manage Household Members' })).toBeInTheDocument()
    expect(screen.getByLabelText('First name (member 3)')).toHaveValue('Taylor')
    expect(screen.getByLabelText('Last name (member 3)')).toHaveValue('Rivera')
    await waitFor(() => {
      expect(screen.getByText('Unable to save members. Please try again.')).toBeInTheDocument()
    })
  })

  it('should block member save when required names are missing', () => {
    render(
      <GuestsView
        events={events}
        households={households}
        selectedEventId='event-1'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Manage members' }))
    fireEvent.click(screen.getByRole('button', { name: /add guest/i }))

    expect(
      screen.getByText('Each household member must include a first and last name.')
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Save members' }))

    expect(mockHouseholdUpdateMutate).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog', { name: 'Manage Household Members' })).toBeInTheDocument()
  })

  it('should reset only the contact fields when switching primary with unsaved edits', async () => {
    const family = households.map((household) => ({
      ...household,
      guests: household.guests.map((guest) =>
        guest.id === 2 ? { ...guest, email: 'jamie@example.com' } : guest
      ),
    }))
    render(
      <GuestsView
        events={events}
        households={family}
        selectedEventId='all'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )
    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Edit Contact & Address' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Email' }), {
      target: { value: 'draft-alex@example.com' },
    })
    fireEvent.change(screen.getByRole('textbox', { name: 'Address 1' }), {
      target: { value: 'New Street' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Edit Notes' }))
    fireEvent.change(screen.getByPlaceholderText('No notes yet'), {
      target: { value: 'Household note' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Manage members' }))
    fireEvent.click(screen.getByRole('button', { name: 'Set Jamie Rivera as primary' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save members' }))
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Save members' })).not.toBeInTheDocument()
    )

    expect(screen.getByRole('textbox', { name: 'Email' })).toHaveValue('jamie@example.com')
    expect(document.querySelector('input[name="phone"]')).toHaveValue('')
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(mockHouseholdUpdateMutate).toHaveBeenLastCalledWith({
      householdId: 'household-1',
      notes: 'Household note',
      address1: 'New Street',
    })
  })

  it('should show remove disabled for current primary until another member is primary', () => {
    render(
      <GuestsView
        events={events}
        households={households}
        selectedEventId='event-1'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Manage members' }))

    expect(screen.getByRole('button', { name: 'Remove Alex Rivera' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Set Jamie Rivera as primary' }))
    expect(screen.getByRole('button', { name: 'Remove Alex Rivera' })).toBeEnabled()
  })

  it('should show dirty actions and save updated values in drawer', async () => {
    render(
      <GuestsView
        events={events}
        households={households}
        selectedEventId='event-1'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Edit Contact & Address' }))

    const emailInput = screen.getByRole('textbox', { name: 'Email' })
    fireEvent.change(emailInput, { target: { value: 'updated@example.com' } })

    expect(screen.getByText('Unsaved changes')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Discard changes' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() => {
      expect(mockHouseholdUpdateMutate).toHaveBeenCalled()
      expect(mockDashboardInvalidate).toHaveBeenCalled()
    })

    expect(screen.queryByRole('textbox', { name: 'Email' })).not.toBeInTheDocument()
    expect(screen.getByText('updated@example.com')).toBeInTheDocument()
    expect(screen.queryByText('Unsaved changes')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument()
  })

  it('should preserve household names on separate lines in the drawer', () => {
    render(
      <GuestsView
        events={events}
        households={households.map((household) => ({ ...household, notes: 'Ana Ruiz\nLuis Ruiz' }))}
        selectedEventId='event-1'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )
    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))
    expect(screen.getByText('Ana Ruiz Luis Ruiz')).toHaveClass('whitespace-pre-line')
  })

  it('should discard dirty changes and restore baseline values', () => {
    render(
      <GuestsView
        events={events}
        households={households}
        selectedEventId='event-1'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Edit Notes' }))

    fireEvent.change(screen.getByPlaceholderText('No notes yet'), {
      target: { value: 'Bring high chair' },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }))

    expect(screen.queryByRole('textbox', { name: 'Email' })).not.toBeInTheDocument()
    expect(screen.getByText('Vegetarian meals only')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument()
  })

  it('should preserve dirty draft when save fails', () => {
    shouldMutationFail = true

    render(
      <GuestsView
        events={events}
        households={households}
        selectedEventId='event-1'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Edit Contact & Address' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Email' }), {
      target: { value: 'failed-save@example.com' },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(screen.getByRole('textbox', { name: 'Email' })).toHaveValue('failed-save@example.com')
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeInTheDocument()
  })

  it('should leave unrelated legacy phone values untouched when editing an email', async () => {
    const householdsWithLegacyPhones: HouseholdWithGuests[] = [
      {
        ...households[0],
        guests: households[0].guests.map((guest) => ({
          ...guest,
          phone: guest.isPrimaryContact ? '+1-555-0101' : '+1-555-0102',
        })),
      },
    ]

    render(
      <GuestsView
        events={events}
        households={householdsWithLegacyPhones}
        selectedEventId='event-1'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Edit Contact & Address' }))

    expect(document.querySelector('input[name="phone"]')).toHaveValue('')

    fireEvent.change(screen.getByRole('textbox', { name: 'Email' }), {
      target: { value: 'legacy-fixed@example.com' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() => {
      expect(mockHouseholdUpdateMutate).toHaveBeenCalled()
    })

    expect(mockHouseholdUpdateMutate).toHaveBeenCalledWith({
      householdId: 'household-1',
      email: 'legacy-fixed@example.com',
      primaryContactId: 1,
    })
  })

  it('should guard closing when there are unsaved changes', () => {
    render(
      <GuestsView
        events={events}
        households={households}
        selectedEventId='event-1'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Edit Notes' }))
    fireEvent.change(screen.getByPlaceholderText('No notes yet'), {
      target: { value: 'Unsaved text' },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Close guest details' }))

    expect(screen.getByText('Discard unsaved changes?')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Keep editing' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Discard and close' })).toBeInTheDocument()
  })

  it('should include a link to manage RSVPs in events page', () => {
    render(
      <GuestsView
        events={events}
        households={households}
        selectedEventId='event-1'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))

    const manageLink = screen.getByRole('link', { name: 'Manage in Events' })
    expect(manageLink).toHaveAttribute('href', '/events?eventId=event-1&tab=rsvps')
  })

  it('marks the household invitation to an event as sent', () => {
    mockSetHouseholdSentMutate.mockClear()

    render(
      <GuestsView
        events={events}
        households={households}
        selectedEventId='event-1'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))
    fireEvent.click(screen.getByRole('button', { name: /mark wedding day invitation as sent/i }))

    expect(mockSetHouseholdSentMutate).toHaveBeenCalledWith({
      householdId: 'household-1',
      eventId: 'event-1',
      sent: true,
    })
  })

  it('shows when the invitation was sent and lets the couple undo it', () => {
    mockSetHouseholdSentMutate.mockClear()
    const sentAt = new Date('2026-03-15T12:00:00.000Z')
    const householdsSent: HouseholdWithGuests[] = [
      {
        ...households[0],
        guests: households[0].guests.map((guest) => ({
          ...guest,
          invitations: guest.invitations.map((invitation) =>
            invitation.eventId === 'event-1' ? { ...invitation, sentAt } : invitation
          ),
        })),
      },
    ]

    render(
      <GuestsView
        events={events}
        households={householdsSent}
        selectedEventId='event-1'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))

    // Same formatter the drawer's timeline uses, so this holds in any timezone
    expect(screen.getByText(`Sent ${sentAt.toLocaleDateString()}`)).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /mark wedding day invitation as sent/i })
    ).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /undo wedding day invitation sent/i }))

    expect(mockSetHouseholdSentMutate).toHaveBeenCalledWith({
      householdId: 'household-1',
      eventId: 'event-1',
      sent: false,
    })
  })

  it('shows a partial send and still offers to mark the rest or undo', () => {
    mockSetHouseholdSentMutate.mockClear()
    const sentAt = new Date('2026-03-15T12:00:00.000Z')
    // Only Alex's event-1 invitation is sent; Jamie was invited later
    const householdsPartial: HouseholdWithGuests[] = [
      {
        ...households[0],
        guests: households[0].guests.map((guest) => ({
          ...guest,
          invitations: guest.invitations.map((invitation) =>
            invitation.eventId === 'event-1' && guest.id === 1
              ? { ...invitation, sentAt }
              : invitation
          ),
        })),
      },
    ]

    render(
      <GuestsView
        events={events}
        households={householdsPartial}
        selectedEventId='event-1'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))

    expect(screen.getByText('Sent to 1 of 2')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /mark wedding day invitation as sent/i }))
    expect(mockSetHouseholdSentMutate).toHaveBeenLastCalledWith({
      householdId: 'household-1',
      eventId: 'event-1',
      sent: true,
    })

    fireEvent.click(screen.getByRole('button', { name: /undo wedding day invitation sent/i }))
    expect(mockSetHouseholdSentMutate).toHaveBeenLastCalledWith({
      householdId: 'household-1',
      eventId: 'event-1',
      sent: false,
    })
  })

  it('does not offer to mark sent when nobody in the household is invited to the event', () => {
    const householdsNotInvited: HouseholdWithGuests[] = [
      {
        ...households[0],
        guests: households[0].guests.map((guest) => ({
          ...guest,
          invitations: guest.invitations.map((invitation) =>
            invitation.eventId === 'event-1' ? { ...invitation, rsvp: 'Not Invited' } : invitation
          ),
        })),
      },
    ]

    render(
      <GuestsView
        events={events}
        households={householdsNotInvited}
        selectedEventId='event-1'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))

    expect(
      screen.queryByRole('button', { name: /mark wedding day invitation as sent/i })
    ).not.toBeInTheDocument()
  })

  it('should reset drawer values when drawer is discarded and closed', () => {
    render(
      <GuestsView
        events={events}
        households={households}
        selectedEventId='event-1'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Edit Contact & Address' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Email' }), {
      target: { value: 'temp@example.com' },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Close guest details' }))
    fireEvent.click(screen.getByRole('button', { name: 'Discard and close' }))

    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))
    expect(screen.queryByRole('textbox', { name: 'Email' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Edit Contact & Address' }))
    expect(screen.getByRole('textbox', { name: 'Email' })).toHaveValue('alex@example.com')
  })

  it('should open another household in display mode with fresh values after closing edit', () => {
    render(
      <GuestsView
        events={events}
        households={householdsWithSecondFamily}
        selectedEventId='all'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Edit Contact & Address' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Email' }), {
      target: { value: 'temp@example.com' },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Close guest details' }))
    fireEvent.click(screen.getByRole('button', { name: 'Discard and close' }))
    fireEvent.click(screen.getByRole('button', { name: /select brooke chen household/i }))

    expect(screen.queryByRole('textbox', { name: 'Email' })).not.toBeInTheDocument()
    expect(screen.getByText('brooke@example.com')).toBeInTheDocument()
  })

  it('should show mixed RSVP state in all-events mode for guests with mixed responses', () => {
    const householdsWithMixedRsvp: HouseholdWithGuests[] = [
      {
        ...households[0],
        guests: [
          {
            ...households[0].guests[0],
            invitations: [
              {
                ...households[0].guests[0].invitations[0],
                rsvp: 'Attending',
              },
              {
                ...households[0].guests[0].invitations[1],
                rsvp: 'Declined',
              },
            ],
          },
        ],
      },
    ]

    render(
      <GuestsView
        events={events}
        households={householdsWithMixedRsvp}
        selectedEventId='all'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))

    expect(screen.getByText('Mixed')).toBeInTheDocument()
  })

  it('should show known and missing household details in drawer', () => {
    render(
      <GuestsView
        events={events}
        households={households}
        selectedEventId='event-1'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))

    expect(screen.getByText('Contact & Address')).toBeInTheDocument()
    expect(screen.getByText('alex@example.com')).toBeInTheDocument()
    expect(screen.getByText('+12025550111')).toBeInTheDocument()
    expect(screen.getByText('123 Main St, Austin, TX, 73301, US')).toBeInTheDocument()
  })

  it('should render an accessible event edit button in selected event header', () => {
    const setPrefillEvent = jest.fn()

    render(
      <GuestsView
        events={events}
        households={households}
        selectedEventId='event-1'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={setPrefillEvent}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'Edit event details' }))

    expect(setPrefillEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: 'event-1',
        eventName: 'Wedding Day',
      })
    )
  })

  it('should keep a draft open when a refreshed name no longer matches the search', () => {
    const props = {
      events,
      households,
      selectedEventId: 'all',
      setPrefillHousehold: jest.fn(),
      setPrefillEvent: jest.fn(),
      onImportClick: jest.fn(),
    }
    const { rerender } = render(<GuestsView {...props} />)
    fireEvent.change(screen.getByPlaceholderText('Find guests'), { target: { value: 'Alex' } })
    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Edit Notes' }))
    fireEvent.change(screen.getByPlaceholderText('No notes yet'), {
      target: { value: 'Save this note' },
    })

    const renamed = households.map((household) => ({
      ...household,
      guests: household.guests.map((guest) =>
        guest.id === 1 ? { ...guest, firstName: 'Sasha' } : guest
      ),
    }))
    rerender(<GuestsView {...props} households={renamed} />)

    expect(screen.getByPlaceholderText('No notes yet')).toHaveValue('Save this note')
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(mockHouseholdUpdateMutate).toHaveBeenLastCalledWith({
      householdId: 'household-1',
      notes: 'Save this note',
    })
    fireEvent.click(screen.getByRole('button', { name: 'Close guest details' }))
    expect(screen.getByPlaceholderText('Find guests')).toHaveValue('Alex')
    expect(screen.getByText('No households yet')).toBeVisible()
  })

  it('should reapply a search to refreshed households and reset it when switching events', () => {
    const props = {
      events,
      households: householdsWithSecondFamily,
      selectedEventId: 'all',
      setPrefillHousehold: jest.fn(),
      setPrefillEvent: jest.fn(),
      onImportClick: jest.fn(),
    }
    const { rerender } = render(<GuestsView {...props} />)
    fireEvent.change(screen.getByPlaceholderText('Find guests'), { target: { value: 'Rivera' } })
    const refreshed = householdsWithSecondFamily.map((household) => ({ ...household }))
    rerender(<GuestsView {...props} households={refreshed} />)
    expect(screen.getByPlaceholderText('Find guests')).toHaveValue('Rivera')
    expect(
      screen.queryByRole('button', { name: /select brooke chen household/i })
    ).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /select alex rivera household/i })).toBeVisible()

    rerender(<GuestsView {...props} households={refreshed} selectedEventId='event-1' />)
    expect(screen.getByPlaceholderText('Find guests')).toHaveValue('')
    expect(screen.getByRole('button', { name: /select brooke chen household/i })).toBeVisible()
  })

  it('should filter households by first name', () => {
    render(
      <GuestsView
        events={events}
        households={householdsWithSecondFamily}
        selectedEventId='all'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.change(screen.getByPlaceholderText('Find guests'), { target: { value: 'Brooke' } })

    expect(
      screen.queryByRole('button', { name: /select alex rivera household/i })
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /select brooke chen household/i })
    ).toBeInTheDocument()
  })

  it('should filter households by last name', () => {
    render(
      <GuestsView
        events={events}
        households={householdsWithSecondFamily}
        selectedEventId='all'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.change(screen.getByPlaceholderText('Find guests'), { target: { value: 'Chen' } })

    expect(
      screen.queryByRole('button', { name: /select alex rivera household/i })
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /select brooke chen household/i })
    ).toBeInTheDocument()
  })

  it('should filter households by full name', () => {
    render(
      <GuestsView
        events={events}
        households={householdsWithSecondFamily}
        selectedEventId='all'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.change(screen.getByPlaceholderText('Find guests'), {
      target: { value: 'Alex Rivera' },
    })

    expect(
      screen.getByRole('button', { name: /select alex rivera household/i })
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /select brooke chen household/i })
    ).not.toBeInTheDocument()
  })

  it('should filter guests case-insensitively', () => {
    render(
      <GuestsView
        events={events}
        households={householdsWithSecondFamily}
        selectedEventId='all'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.change(screen.getByPlaceholderText('Find guests'), { target: { value: 'alex' } })

    expect(
      screen.getByRole('button', { name: /select alex rivera household/i })
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /select brooke chen household/i })
    ).not.toBeInTheDocument()
  })

  it('should sort households by name and reset to default order', () => {
    render(
      <GuestsView
        events={events}
        households={householdsWithSecondFamily}
        selectedEventId='all'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    const householdButtons = () =>
      screen
        .getAllByRole('button', { name: /select .* household/i })
        .map((node) => node.textContent)

    expect(householdButtons()[0]).toContain('Alex Rivera')

    fireEvent.click(screen.getByRole('button', { name: 'Sort by Name' }))
    expect(householdButtons()[0]).toContain('Alex Rivera')

    fireEvent.click(screen.getByRole('button', { name: 'Sort by Name' }))
    expect(householdButtons()[0]).toContain('Brooke Chen')

    fireEvent.click(screen.getByRole('button', { name: 'Sort by Name' }))
    expect(householdButtons()[0]).toContain('Alex Rivera')
  })

  it('should display attendance likelihood section in the drawer', () => {
    render(
      <GuestsView
        events={events}
        households={households}
        selectedEventId='all'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))

    expect(screen.getByText('Attendance Likelihood')).toBeInTheDocument()
    expect(screen.getByText('Drag slider to set likelihood')).toBeInTheDocument()
  })

  it('should tell viewers when attendance likelihood was never set', () => {
    render(
      <WorkspaceCapabilitiesProvider canEditPlanning={false}>
        <GuestsView
          events={events}
          households={households}
          selectedEventId='all'
          setPrefillHousehold={jest.fn()}
          setPrefillEvent={jest.fn()}
          onImportClick={jest.fn()}
        />
      </WorkspaceCapabilitiesProvider>
    )

    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))

    expect(screen.getByText('Not set')).toBeInTheDocument()
    expect(screen.queryByRole('slider')).not.toBeInTheDocument()
  })

  it('should include likelihoodOfAttending in save payload when slider is changed', async () => {
    render(
      <GuestsView
        events={events}
        households={households}
        selectedEventId='all'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))

    // Change the slider value — the Radix Slider renders a hidden input
    const slider = screen.getByRole('slider')
    // Simulate changing the slider by setting aria-valuenow via keyboard
    fireEvent.keyDown(slider, { key: 'ArrowRight' })

    // Drawer should now show save/discard buttons (dirty state)
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() => {
      expect(mockHouseholdUpdateMutate).toHaveBeenCalled()
    })

    const payload = mockHouseholdUpdateMutate.mock.calls[0]?.[0] as {
      likelihoodOfAttending: number | null
    }
    expect(payload.likelihoodOfAttending).toEqual(expect.any(Number))
  })

  it('should initialize slider with household likelihoodOfAttending value', () => {
    const householdsWithLikelihood: HouseholdWithGuests[] = [
      { ...households[0], likelihoodOfAttending: 4 },
    ]

    render(
      <GuestsView
        events={events}
        households={householdsWithLikelihood}
        selectedEventId='all'
        setPrefillHousehold={jest.fn()}
        setPrefillEvent={jest.fn()}
        onImportClick={jest.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))

    const slider = screen.getByRole('slider')
    expect(slider).toHaveAttribute('aria-valuenow', '4')
    // "Drag slider to set likelihood" should NOT be shown when value is set
    expect(screen.queryByText('Drag slider to set likelihood')).not.toBeInTheDocument()
  })
})

describe('GuestsView permissions', () => {
  const renderView = (
    canEditPlanning: boolean,
    selectedEventId = 'all',
    shownHouseholds = households
  ) =>
    render(
      <WorkspaceCapabilitiesProvider canEditPlanning={canEditPlanning}>
        <GuestsView
          events={events}
          households={shownHouseholds}
          selectedEventId={selectedEventId}
          setPrefillHousehold={jest.fn()}
          setPrefillEvent={jest.fn()}
          onImportClick={jest.fn()}
        />
      </WorkspaceCapabilitiesProvider>
    )

  it('hides write controls for viewers but still shows household data in the drawer', () => {
    renderView(false)

    expect(screen.queryByRole('button', { name: 'Add Guest' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Import Guests' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))

    expect(screen.getByText('alex@example.com')).toBeInTheDocument()
    expect(screen.getByText('Vegetarian meals only')).toBeInTheDocument()
    expect(screen.getAllByText('Jamie Rivera').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Attending').length).toBeGreaterThan(0)

    expect(screen.queryByRole('button', { name: 'Edit Contact & Address' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit Notes' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Manage members' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Copy link' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete party' })).not.toBeInTheDocument()
    expect(screen.queryByPlaceholderText('Add a note...')).not.toBeInTheDocument()
    expect(screen.queryByText('Drag slider to set likelihood')).not.toBeInTheDocument()
  })

  it('shows viewers when an invitation was sent, without mark-sent or undo buttons', () => {
    const sentAt = new Date('2026-05-02T00:00:00.000Z')
    const markSent = (household: HouseholdWithGuests): HouseholdWithGuests => ({
      ...household,
      guests: household.guests.map((guest) => ({
        ...guest,
        invitations: guest.invitations.map((invitation) => ({ ...invitation, sentAt })),
      })),
    })
    renderView(false, 'all', households.map(markSent))
    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))

    expect(screen.getAllByText(`Sent ${sentAt.toLocaleDateString()}`).length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: /invitation (as )?sent/i })).not.toBeInTheDocument()
  })

  it('offers viewers no mark-sent button for an unsent invitation', () => {
    renderView(false)
    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))
    expect(screen.queryByRole('button', { name: /invitation (as )?sent/i })).not.toBeInTheDocument()
  })

  it('hides the edit-event pencil for viewers when an event tab is selected', () => {
    renderView(false, 'event-1')
    expect(screen.queryByRole('button', { name: 'Edit event details' })).not.toBeInTheDocument()
    expect(screen.getAllByText('Wedding Day').length).toBeGreaterThan(0)
  })

  it('keeps write controls for editors', () => {
    renderView(true, 'event-1')

    expect(screen.getByRole('button', { name: 'Add Guest' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Import Guests' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Edit event details' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /select alex rivera household/i }))

    expect(screen.getByRole('button', { name: 'Edit Contact & Address' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Edit Notes' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Manage members' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete party' })).toBeInTheDocument()
  })
})
