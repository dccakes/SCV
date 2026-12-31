import { fireEvent, render, screen } from '@testing-library/react'

import { WorkspaceCapabilitiesProvider } from '~/components/contexts/workspace-capabilities-context'
import { VendorImageGallery } from '~/components/vendor/vendor-image-gallery'
import type { VendorImage } from '~/server/domains/vendor/vendor.types'

const mockDeleteImage = jest.fn()
const mockSetCoverImage = jest.fn()
const mockInvalidate = jest.fn()

jest.mock('react-dropzone', () => ({
  useDropzone: () => ({
    getRootProps: () => ({}),
    getInputProps: () => ({ 'data-testid': 'photo-upload' }),
    open: jest.fn(),
  }),
}))

jest.mock('sonner', () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
  },
}))

jest.mock('~/lib/blob', () => ({ uploadFiles: jest.fn() }))

jest.mock('~/trpc/react', () => ({
  api: {
    useUtils: () => ({
      vendor: { getById: { invalidate: (...args: unknown[]) => mockInvalidate(...args) } },
    }),
    vendor: {
      saveImages: { useMutation: () => ({ mutateAsync: jest.fn(), isPending: false }) },
      deleteImage: {
        useMutation: () => ({
          mutate: (...args: unknown[]) => mockDeleteImage(...args),
          isPending: false,
        }),
      },
      setCoverImage: {
        useMutation: () => ({
          mutate: (...args: unknown[]) => mockSetCoverImage(...args),
          isPending: false,
        }),
      },
      fetchWebsiteImages: {
        useMutation: () => ({ mutateAsync: jest.fn(), data: [], isPending: false }),
      },
    },
  },
}))

const images: VendorImage[] = [
  {
    id: 'image-cover',
    vendorId: 'vendor-42',
    url: 'https://example.com/cover.jpg',
    key: 'cover.jpg',
    size: 100,
    name: 'Cover.jpg',
    isPrimary: true,
    order: 0,
    source: 'manual',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  },
  {
    id: 'image-detail',
    vendorId: 'vendor-42',
    url: 'https://example.com/detail.jpg',
    key: 'detail.jpg',
    size: 100,
    name: 'Detail.jpg',
    isPrimary: false,
    order: 1,
    source: 'manual',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  },
]

describe('VendorImageGallery', () => {
  beforeEach(() => {
    mockDeleteImage.mockReset()
    mockSetCoverImage.mockReset()
    mockInvalidate.mockReset()
  })

  it('targets cover and delete actions to the displayed vendor and image', () => {
    render(<VendorImageGallery images={images} vendorId='vendor-42' hasWebsite={false} />)

    fireEvent.click(screen.getByRole('button', { name: 'Set as cover image' }))
    expect(mockSetCoverImage).toHaveBeenCalledWith({
      vendorId: 'vendor-42',
      imageId: 'image-detail',
    })

    fireEvent.click(screen.getByRole('button', { name: 'Remove Detail.jpg' }))
    expect(mockDeleteImage).toHaveBeenCalledWith({
      vendorId: 'vendor-42',
      imageId: 'image-detail',
    })
  })

  it('should not give viewers a file input', () => {
    render(
      <WorkspaceCapabilitiesProvider canEditPlanning={false}>
        <VendorImageGallery vendorId='vendor-42' images={images} />
      </WorkspaceCapabilitiesProvider>
    )

    expect(screen.queryByTestId('photo-upload')).not.toBeInTheDocument()
  })
})
