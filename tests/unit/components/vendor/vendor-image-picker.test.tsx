import { fireEvent, render, screen } from '@testing-library/react'

import { VendorImagePicker } from '~/components/vendor/vendor-image-picker'

describe('VendorImagePicker', () => {
  it('limits selection and confirms only the selected image URLs', () => {
    const onConfirm = jest.fn()
    const onClose = jest.fn()
    render(
      <VendorImagePicker
        candidates={['https://example.com/one.jpg', 'https://example.com/two.jpg']}
        maxSelect={1}
        onConfirm={onConfirm}
        onClose={onClose}
      />
    )

    const candidates = screen.getAllByRole('button', { name: '' })
    const firstCandidate = candidates[0]
    const secondCandidate = candidates[1]
    if (!firstCandidate || !secondCandidate) throw new Error('Expected two image candidates')

    fireEvent.click(firstCandidate)
    expect(firstCandidate).toHaveAttribute('aria-pressed', 'true')
    expect(secondCandidate).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: 'Add selected (1)' }))
    expect(onConfirm).toHaveBeenCalledWith(['https://example.com/one.jpg'])
    expect(onClose).not.toHaveBeenCalled()
  })

  it('hides an address that does not load as an image', () => {
    render(
      <VendorImagePicker
        candidates={['https://example.com/one.jpg', 'https://example.com/page.jpg']}
        maxSelect={2}
        onConfirm={jest.fn()}
        onClose={jest.fn()}
      />
    )
    const [first, broken] = screen.getAllByRole('button', { name: '' })
    if (!first || !broken) throw new Error('Expected two image candidates')
    const brokenImage = broken.querySelector('img')
    if (!brokenImage) throw new Error('Expected an image')

    fireEvent.click(broken)
    fireEvent.error(brokenImage)

    expect(broken).not.toBeInTheDocument()
    expect(first).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add selected (0)' })).toBeDisabled()
  })
})
