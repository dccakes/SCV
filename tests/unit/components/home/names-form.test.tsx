import { fireEvent, render, screen, waitFor } from '@testing-library/react'

import NamesForm from '~/components/home/names-form'

const mockMutate = jest.fn()

jest.mock('~/trpc/react', () => ({
  api: {
    wedding: {
      create: {
        useMutation: () => ({ mutate: mockMutate, isPending: false, isError: false, error: null }),
      },
    },
  },
}))

jest.mock('~/lib/auth-client', () => ({
  useSession: () => ({ data: { user: { id: 'user-1' } }, isPending: false }),
}))

jest.mock('~/components/auth-buttons', () => ({ SignOutButton: () => null }))
jest.mock('~/components/theme-toggle', () => ({ ThemeToggle: () => null }))
jest.mock('~/components/ui/calendar', () => ({
  Calendar: ({ onSelect }: { onSelect: (date: Date) => void }) => (
    <button type='button' onClick={() => onSelect(new Date(2027, 5, 13))}>
      Pick June 13
    </button>
  ),
}))

// The two sections share labels, so look fields up by id.
const field = (id: string) => screen.getByLabelText(/Name$/, { selector: `#${id}` })
const fill = (id: string, value: string) => fireEvent.change(field(id), { target: { value } })
const fillNames = () => {
  fill('groomFirstName', 'Alex')
  fill('groomLastName', 'Kim')
  fill('brideFirstName', 'Sam')
  fill('brideLastName', 'Lee')
}
const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Get Started' }))

describe('NamesForm', () => {
  it('shows what is missing, keeps the entered values, and lets the user finish', async () => {
    render(<NamesForm />)
    fillNames()
    fill('brideLastName', '')
    submit()

    expect(await screen.findByText('Bride last name is required')).toBeInTheDocument()
    expect(mockMutate).not.toHaveBeenCalled()
    expect(field('brideLastName')).toBeEnabled()
    expect(field('groomFirstName')).toHaveValue('Alex')

    fill('brideLastName', 'Lee')
    submit()
    await waitFor(() => expect(mockMutate).toHaveBeenCalledTimes(1))
  })

  it('sends the picked wedding day as a plain date', async () => {
    render(<NamesForm />)
    fillNames()
    fireEvent.click(screen.getByRole('switch'))
    fireEvent.click(screen.getByRole('button', { name: /Pick a date/ }))
    fireEvent.click(await screen.findByText('Pick June 13'))
    fireEvent.click(screen.getByText('Get Started'))

    await waitFor(() =>
      expect(mockMutate).toHaveBeenCalledWith(
        expect.objectContaining({ weddingDate: '2027-06-13' })
      )
    )
  })
})
