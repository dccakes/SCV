import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import JoinPage from '~/app/join/[token]/page'
import type { Event } from '~/app/utils/shared-types'
import { ModernEventForm } from '~/components/forms/event/modern-event-form'
import { TagsModal } from '~/components/forms/guest/tags-modal'
import GuestForm from '~/components/forms/guest-form'
import WeddingSettingsForm from '~/components/forms/wedding-settings-form'

const mockUpdateDetails = jest.fn()
const mockCreateHousehold = jest.fn()
const mockCreateTag = jest.fn().mockResolvedValue({ id: 'tag-1' })
const mockRegisterGuest = jest.fn()

jest.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: jest.fn() }),
  useParams: () => ({ token: 'tok_123' }),
}))
jest.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
jest.mock('~/components/guest-list/self-invite-link-manager', () => ({
  SelfInviteLinkManager: () => null,
}))
jest.mock('~/trpc/react', () => {
  const idle = { mutate: jest.fn(), mutateAsync: jest.fn(), isPending: false }
  return {
    api: {
      useUtils: () => ({}),
      wedding: {
        updateDetails: {
          useMutation: () => ({ ...idle, mutate: (data: unknown) => mockUpdateDetails(data) }),
        },
      },
      household: {
        create: {
          useMutation: () => ({ ...idle, mutate: (data: unknown) => mockCreateHousehold(data) }),
        },
        update: { useMutation: () => idle },
        delete: { useMutation: () => idle },
      },
      guestTag: {
        getAll: { useQuery: () => ({ data: [], refetch: jest.fn() }) },
        create: {
          useMutation: () => ({ ...idle, mutateAsync: (data: unknown) => mockCreateTag(data) }),
        },
      },
      selfFill: {
        getByToken: {
          useQuery: () => ({
            data: { groomFirstName: 'Alex', brideFirstName: 'Sam' },
            isLoading: false,
            error: null,
            refetch: jest.fn(),
          }),
        },
        registerGuest: {
          useMutation: () => ({ ...idle, mutate: (data: unknown) => mockRegisterGuest(data) }),
        },
      },
    },
  }
})

const type = (selector: string, value: string) => {
  const input = document.querySelector(selector)
  if (!input) throw new Error(`No field matches ${selector}`)
  fireEvent.change(input, { target: { value } })
}
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))

/** Each form must say what is wrong, stay usable, and submit once it is corrected. */
describe('forms with invalid input', () => {
  beforeEach(() => jest.clearAllMocks())

  it('event form', async () => {
    const onSubmit = jest.fn()
    render(<ModernEventForm mode='create' open onOpenChange={jest.fn()} onSubmit={onSubmit} />)
    type('#venue', 'Lisbon')
    click('Create Event')

    expect(await screen.findByText(/name.*required/i)).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()

    type('#eventName', 'Ceremony')
    click('Create Event')
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
  })

  it('wedding settings form', async () => {
    render(
      <WeddingSettingsForm
        initialData={{
          groomFirstName: 'Alex',
          groomLastName: 'Kim',
          brideFirstName: 'Sam',
          brideLastName: 'Lee',
        }}
      />
    )
    type('#brideLastName', '')
    click('Save Changes')

    expect(await screen.findByText('Bride last name is required')).toBeInTheDocument()
    expect(mockUpdateDetails).not.toHaveBeenCalled()
    expect(document.querySelector('#brideLastName')).toBeEnabled()

    type('#brideLastName', 'Park')
    click('Save Changes')
    await waitFor(() => expect(mockUpdateDetails).toHaveBeenCalledTimes(1))
  })

  it('guest form points at the guest that is wrong', async () => {
    const events = [{ id: 'event-1', name: 'Ceremony' }] as unknown as Event[]
    render(<GuestForm events={events} prefillFormData={undefined} />)
    type('[name="guestParty.0.firstName"]', 'Ana')
    click('+ Add A Guest To This Party')
    click('Save & Close')

    const message = await screen.findByText('First name required')
    const secondGuest = document.querySelector('[name="guestParty.1.firstName"]')
    expect(message.parentElement).toContainElement(secondGuest as HTMLElement)
    expect(mockCreateHousehold).not.toHaveBeenCalled()

    type('[name="guestParty.1.firstName"]', 'Rui')
    click('Save & Close')
    await waitFor(() => expect(mockCreateHousehold).toHaveBeenCalledTimes(1))
  })

  it.each([
    ['primary contact', /primary contact/i],
    ['tag-along', /tag-along/i],
  ])('guest form asks for a primary contact when %s leaves the party without one', async (_, name) => {
    const events = [{ id: 'event-1', name: 'Ceremony' }] as unknown as Event[]
    render(<GuestForm events={events} prefillFormData={undefined} />)
    type('[name="guestParty.0.firstName"]', 'Ana')
    fireEvent.click(screen.getByRole('switch', { name }))
    click('Save & Close')

    expect(await screen.findByRole('alert')).toHaveTextContent(/exactly one guest must be marked/i)
    expect(mockCreateHousehold).not.toHaveBeenCalled()

    const tagAlong = screen.getByRole('switch', { name: /tag-along/i })
    if (tagAlong.getAttribute('aria-checked') === 'true') fireEvent.click(tagAlong)
    const primary = screen.getByRole('switch', { name: /primary contact/i })
    if (primary.getAttribute('aria-checked') === 'false') fireEvent.click(primary)

    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
    click('Save & Close')
    await waitFor(() => expect(mockCreateHousehold).toHaveBeenCalledTimes(1))
  })

  it('new tag form', async () => {
    render(
      <TagsModal
        open
        onOpenChange={jest.fn()}
        selectedTagIds={[]}
        onTagsChange={jest.fn()}
        guestName='Ana'
      />
    )
    click('Create New Tag')
    click('Create Tag')

    expect(await screen.findByText(/name.*required/i)).toBeInTheDocument()
    expect(mockCreateTag).not.toHaveBeenCalled()

    type('#tag-name', 'VIP')
    click('Create Tag')
    await waitFor(() => expect(mockCreateTag).toHaveBeenCalledTimes(1))
  })

  it('public join form', async () => {
    render(<JoinPage />)
    type('[name="firstName"]', 'Ana')
    type('[name="email"]', 'ana@example')
    click('addToList')

    expect(await screen.findByText('lastNameRequired')).toBeInTheDocument()
    expect(screen.getByText('emailInvalid')).toBeInTheDocument()
    expect(mockRegisterGuest).not.toHaveBeenCalled()

    type('[name="lastName"]', 'Silva')
    type('[name="email"]', 'ana@example.com')
    click('addToList')
    await waitFor(() => expect(mockRegisterGuest).toHaveBeenCalledTimes(1))
  })
})
