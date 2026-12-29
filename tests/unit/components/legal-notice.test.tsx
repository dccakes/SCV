import { render, screen } from '@testing-library/react'

import Footer from '~/components/footer'
import LegalNotice from '~/components/legal-notice'
import { OSWP_REPOSITORY_URL, SOURCE_CODE_URL } from '~/lib/constants'

describe('LegalNotice', () => {
  it('credits OSWP and links to the original project', () => {
    const { container } = render(<LegalNotice />)

    expect(container).toHaveTextContent('Based on OSWP by Diego Carvallo')
    expect(screen.getByRole('link', { name: 'OSWP' })).toHaveAttribute('href', OSWP_REPOSITORY_URL)
  })

  it('shows the copyright, warranty, and sharing notices the AGPL asks for', () => {
    const { container } = render(<LegalNotice />)

    expect(container).toHaveTextContent('Copyright © 2025-present Diego Carvallo and contributors')
    expect(container).toHaveTextContent('no warranty')
    expect(container).toHaveTextContent('share it under the AGPL-3.0')
  })

  it('links to the running source code and its license', () => {
    render(<LegalNotice />)

    expect(screen.getByRole('link', { name: 'Source code' })).toHaveAttribute(
      'href',
      SOURCE_CODE_URL
    )
    expect(screen.getByRole('link', { name: 'AGPL-3.0' })).toHaveAttribute(
      'href',
      `${SOURCE_CODE_URL}/blob/main/LICENSE`
    )
  })

  it('appears in the shared footer', () => {
    render(<Footer />)

    expect(screen.getByRole('link', { name: 'Source code' })).toBeInTheDocument()
  })
})
