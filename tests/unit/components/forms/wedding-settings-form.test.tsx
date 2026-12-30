import { fireEvent, render, screen, waitFor } from '@testing-library/react'

import WeddingSettingsForm from '~/components/forms/wedding-settings-form'

const mockMutate = jest.fn()
const mockRefresh = jest.fn()
const mockInvalidateChoices = jest.fn()

jest.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mockRefresh }) }))

jest.mock('~/trpc/react', () => ({
  api: {
    useUtils: () => ({
      dashboard: { getForActiveWorkspace: { invalidate: jest.fn() } },
      wedding: {
        listMyWorkspaces: { invalidate: mockInvalidateChoices },
        getDetails: { invalidate: jest.fn() },
      },
    }),
    wedding: {
      updateDetails: {
        useMutation: ({ onSuccess }: { onSuccess: () => void }) => ({
          mutate: (patch: unknown) => {
            mockMutate(patch)
            onSuccess()
          },
          isPending: false,
        }),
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
    expect(mockInvalidateChoices).toHaveBeenCalledTimes(1)
  })

  it('omits stale names and order when only the time format was edited', async () => {
    render(<WeddingSettingsForm initialData={names} />)
    fireEvent.change(screen.getByLabelText('Time format'), { target: { value: 'TWELVE_HOUR' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }))

    await waitFor(() => expect(mockMutate).toHaveBeenCalledWith({ timeFormat: 'TWELVE_HOUR' }))
  })

  it('keeps a new unsaved edit when the previous save refreshes the page', async () => {
    const { rerender } = render(<WeddingSettingsForm initialData={names} />)
    const save = screen.getByRole('button', { name: 'Save Changes' })
    fireEvent.change(screen.getByLabelText('Time format'), { target: { value: 'TWELVE_HOUR' } })
    fireEvent.click(save)
    await waitFor(() => expect(mockRefresh).toHaveBeenCalled())
    expect(save).toBeDisabled()

    const order = screen.getByLabelText('Couple name order')
    fireEvent.change(order, { target: { value: 'GROOM_FIRST' } })
    rerender(
      <WeddingSettingsForm
        initialData={{ ...names, groomFirstName: 'Samuel', timeFormat: 'TWELVE_HOUR' }}
      />
    )
    expect(screen.getByDisplayValue('Samuel')).toBeInTheDocument()
    expect(order).toHaveValue('GROOM_FIRST')
    await waitFor(() => expect(save).toBeEnabled())
    fireEvent.click(save)
    await waitFor(() => expect(mockMutate).toHaveBeenLastCalledWith({ nameOrder: 'GROOM_FIRST' }))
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
