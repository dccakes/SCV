import { fireEvent, render, screen, waitFor } from '@testing-library/react'

import WeddingSettingsForm from '~/components/forms/wedding-settings-form'

const mockMutate = jest.fn()

jest.mock('~/trpc/react', () => ({
  api: {
    useUtils: () => ({}),
    wedding: {
      updateDetails: {
        useMutation: () => ({ mutate: mockMutate, isPending: false }),
      },
    },
  },
}))

const names = {
  brideFirstName: 'Alex',
  brideLastName: 'Chen',
  groomFirstName: 'Sam',
  groomLastName: 'Rivera',
}

describe('WeddingSettingsForm', () => {
  it('defaults to bride first and 24-hour time and submits both changes', async () => {
    render(<WeddingSettingsForm initialData={names} />)
    const order = screen.getByLabelText('Couple name order')
    const time = screen.getByLabelText('Time format')
    expect(order).toHaveValue('BRIDE_FIRST')
    expect(time).toHaveValue('TWENTY_FOUR_HOUR')

    fireEvent.change(order, { target: { value: 'GROOM_FIRST' } })
    fireEvent.change(time, { target: { value: 'TWELVE_HOUR' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }))

    await waitFor(() =>
      expect(mockMutate).toHaveBeenCalledWith({
        nameOrder: 'GROOM_FIRST',
        timeFormat: 'TWELVE_HOUR',
      })
    )
  })

  it('omits stale names and order when only the time format was edited', async () => {
    render(<WeddingSettingsForm initialData={names} />)
    fireEvent.change(screen.getByLabelText('Time format'), { target: { value: 'TWELVE_HOUR' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }))

    await waitFor(() => expect(mockMutate).toHaveBeenCalledWith({ timeFormat: 'TWELVE_HOUR' }))
  })

  it('loads saved preferences and shows validation errors without saving', async () => {
    render(
      <WeddingSettingsForm
        initialData={{ ...names, nameOrder: 'GROOM_FIRST', timeFormat: 'TWELVE_HOUR' }}
      />
    )
    expect(screen.getByLabelText('Couple name order')).toHaveValue('GROOM_FIRST')
    expect(screen.getByLabelText('Time format')).toHaveValue('TWELVE_HOUR')

    fireEvent.change(screen.getByDisplayValue('Sam'), { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }))
    expect(await screen.findByText('Groom first name is required')).toBeInTheDocument()
    expect(mockMutate).not.toHaveBeenCalled()
  })
})
