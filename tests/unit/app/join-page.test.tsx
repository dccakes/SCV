import { QueryClient, type UseMutationOptions, useMutation } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'

import { createTranslator } from 'next-intl'
import JoinPage from '~/app/join/[token]/page'
import es from '~/i18n/messages/es.json'

type QueryOptions = {
  enabled?: boolean
  retry?: (failureCount: number, error: { data?: { code?: string } }) => boolean
}

const mockRefetch = jest.fn()
const mockUseQuery = jest.fn()
const mockTranslate = jest.fn()
const mockRegister = jest.fn()
let mockClient: QueryClient
function useMockRegister(
  options: UseMutationOptions<{ message: string }, Error, { firstName: string }>
) {
  return useMutation({ ...options, mutationFn: mockRegister }, mockClient)
}

jest.mock('next/navigation', () => ({ useParams: () => ({ token: 'tok_123' }) }))
jest.mock('next-intl', () => ({
  ...jest.requireActual('next-intl'),
  useTranslations: () => mockTranslate,
}))
jest.mock('~/trpc/react', () => ({
  api: {
    selfFill: {
      getByToken: { useQuery: (...args: unknown[]) => mockUseQuery(...args) },
      registerGuest: { useMutation: useMockRegister },
    },
  },
}))

const queryState = (overrides: Record<string, unknown>) => ({
  data: undefined,
  isLoading: false,
  error: null,
  refetch: mockRefetch,
  ...overrides,
})

beforeEach(() => {
  mockClient = new QueryClient()
  mockRegister.mockReset()
  mockTranslate.mockImplementation(
    (key: string, values?: { coupleNames?: string }) => values?.coupleNames ?? key
  )
})

function submitSpanishRegistration(email = 'ana@example.test', notes = '') {
  mockTranslate.mockImplementation(
    createTranslator({ locale: 'es', messages: es, namespace: 'join' })
  )
  mockUseQuery.mockReturnValue(
    queryState({ data: { groomFirstName: 'John', brideFirstName: 'Jane' } })
  )
  render(<JoinPage />)

  fireEvent.change(screen.getByLabelText(/^Nombre/), { target: { value: 'Ana' } })
  fireEvent.change(screen.getByLabelText(/^Apellido/), { target: { value: 'Luna' } })
  fireEvent.change(screen.getByLabelText(/^Correo electrónico/), {
    target: { value: email },
  })
  fireEvent.change(screen.getByLabelText(/^Otros miembros del hogar/), {
    target: { value: notes },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Agrégame a la lista' }))
}

it('should show a Spanish validation error for oversized household notes', async () => {
  submitSpanishRegistration('ana@example.test', 'a'.repeat(1001))
  expect(await screen.findByText(es.join.notesTooLong)).toBeInTheDocument()
  expect(mockRegister).not.toHaveBeenCalled()
})

it('shows a translated field error for an incomplete email address', async () => {
  submitSpanishRegistration('ana@example')
  expect(
    await screen.findByText('Por favor ingresa un correo electrónico válido')
  ).toBeInTheDocument()
  expect(mockRegister).not.toHaveBeenCalled()
})

it('keeps the form usable when the email is already registered', async () => {
  mockRegister.mockRejectedValueOnce({ data: { code: 'CONFLICT' } })
  submitSpanishRegistration()
  expect(await screen.findByText('Ya estás registrado para esta boda.')).toBeInTheDocument()
  expect(screen.getByDisplayValue('ana@example.test')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Agrégame a la lista' })).toBeEnabled()
})

it('confirms registration in the guest’s language with their submitted first name', async () => {
  mockRegister.mockResolvedValueOnce({
    message: 'Thank you, Ana! You have been added to the guest list.',
  })
  submitSpanishRegistration()
  expect(
    await screen.findByText('¡Gracias, Ana! Te agregamos a la lista de invitados.')
  ).toBeInTheDocument()
  expect(screen.queryByText(/Thank you/)).not.toBeInTheDocument()
})

it.each([
  ['BRIDE_FIRST', 'Jane & John'],
  ['GROOM_FIRST', 'John & Jane'],
])('shows the registration title in %s order', (nameOrder, names) => {
  mockUseQuery.mockReturnValue(
    queryState({ data: { nameOrder, groomFirstName: 'John', brideFirstName: 'Jane' } })
  )
  render(<JoinPage />)
  expect(screen.getByText(names)).toBeInTheDocument()
})

describe('JoinPage when the wedding lookup fails', () => {
  beforeEach(() => {
    mockRefetch.mockClear()
    mockUseQuery.mockReset()
  })

  it('says the page is busy, not that the link is bad, when the lookup was rate limited', () => {
    mockUseQuery.mockReturnValue(queryState({ error: { data: { code: 'TOO_MANY_REQUESTS' } } }))

    render(<JoinPage />)

    expect(screen.getByText('busyTitle')).toBeInTheDocument()
    expect(screen.getByText('busyDescription')).toBeInTheDocument()
    expect(screen.queryByText('linkNotFound')).not.toBeInTheDocument()
  })

  it('lets the guest retry from the busy screen', () => {
    mockUseQuery.mockReturnValue(queryState({ error: { data: { code: 'TOO_MANY_REQUESTS' } } }))
    render(<JoinPage />)

    fireEvent.click(screen.getByRole('button', { name: 'tryAgain' }))

    expect(mockRefetch).toHaveBeenCalledTimes(1)
  })

  it('still says link not found for a genuinely missing link', () => {
    mockUseQuery.mockReturnValue(queryState({ error: { data: { code: 'NOT_FOUND' } } }))

    render(<JoinPage />)

    expect(screen.getByText('linkNotFound')).toBeInTheDocument()
    expect(screen.queryByText('busyTitle')).not.toBeInTheDocument()
  })

  it('does not retry a rate limited lookup (retries would spend the shared budget)', () => {
    mockUseQuery.mockReturnValue(queryState({}))
    render(<JoinPage />)

    const options = mockUseQuery.mock.calls[0]?.[1] as QueryOptions
    const rateLimited = { data: { code: 'TOO_MANY_REQUESTS' } }

    expect(options.retry?.(0, rateLimited)).toBe(false)
    expect(options.retry?.(0, { data: { code: 'INTERNAL_SERVER_ERROR' } })).toBe(true)
    expect(options.retry?.(3, { data: { code: 'INTERNAL_SERVER_ERROR' } })).toBe(false)
  })
})
