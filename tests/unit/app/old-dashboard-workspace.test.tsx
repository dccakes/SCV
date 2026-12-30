jest.mock('~/env', () => ({
  env: {
    AWS_S3_BUCKET_NAME: 'assets',
    AWS_S3_REGION: 'us-east-1',
    AWS_S3_ACCESS_KEY_ID: 'test',
    AWS_S3_SECRET_ACCESS_KEY: 'test',
  },
}))
const mockSend = jest.fn()
jest.mock('@aws-sdk/client-s3', () => ({
  S3Client: jest.fn(() => ({ send: () => mockSend() })),
  PutObjectCommand: jest.fn(),
  DeleteObjectCommand: jest.fn(),
}))
jest.mock('next/headers', () => ({ headers: jest.fn() }))
jest.mock('~/components/old_dashboard', () => jest.fn())
const mockCaller = jest.fn()
const mockGetWorkspace = jest.fn()
jest.mock('next/navigation', () => ({
  redirect: (path: string) => {
    throw new Error(`NEXT_REDIRECT:${path}`)
  },
}))
jest.mock('~/trpc/server', () => ({
  api: {
    dashboard: { getForActiveWorkspace: async () => ({}) },
    wedding: { getWorkspace: () => mockGetWorkspace() },
  },
  createWorkspaceCaller: (id: string) => mockCaller(id),
}))

import DashboardPage from '~/app/old_dashboard/page'

beforeEach(() => {
  mockGetWorkspace.mockResolvedValue({ weddingId: 'a', capabilities: { canEditPlanning: true } })
})

it('sends view-only users to the current dashboard', async () => {
  mockGetWorkspace.mockResolvedValue({ weddingId: 'a', capabilities: { canEditPlanning: false } })
  await expect(DashboardPage()).rejects.toThrow('NEXT_REDIRECT:/dashboard')
})

it('rejects stale photo actions before writing to storage', async () => {
  mockCaller.mockResolvedValue(null)
  const page = await DashboardPage()
  const data = new FormData()
  data.set('file', new File(['image'], 'photo.png', { type: 'image/png' }))
  await expect(page.props.uploadImage(data)).resolves.toEqual({ ok: false })
  await expect(page.props.deleteImage('image')).resolves.toEqual({ ok: false })
  expect(mockCaller).toHaveBeenCalledWith('a')
  expect(mockSend).not.toHaveBeenCalled()
})

it('uses the same authenticated caller after storage resolves and checks the current cover', async () => {
  const updateCoverPhoto = jest.fn()
  const otherUpdate = jest.fn()
  const getByUserId = async () => ({
    coverPhotoUrl: 'https://assets.s3.us-east-1.amazonaws.com/a-own',
  })
  mockCaller.mockResolvedValue({ website: { getByUserId, updateCoverPhoto } })
  mockSend.mockImplementationOnce(() =>
    mockCaller.mockResolvedValue({ website: { updateCoverPhoto: otherUpdate } })
  )
  const page = await DashboardPage()
  expect(await page.props.deleteImage('foreign')).toEqual({ ok: false })
  expect(mockSend).not.toHaveBeenCalled()
  expect(await page.props.deleteImage('a-own')).toEqual({ ok: true })
  expect(updateCoverPhoto).toHaveBeenCalledWith({ coverPhotoUrl: null })
  expect(otherUpdate).not.toHaveBeenCalled()
})

it('unlinks a legacy cover without deleting storage objects outside its namespace', async () => {
  const updateCoverPhoto = jest.fn()
  const getByUserId = async () => ({
    coverPhotoUrl: 'https://assets.s3.us-east-1.amazonaws.com/b-cover',
  })
  mockCaller.mockResolvedValue({ website: { getByUserId, updateCoverPhoto } })
  const page = await DashboardPage()
  expect(await page.props.deleteImage('b-cover')).toEqual({ ok: true })
  expect(mockSend).not.toHaveBeenCalled()
  expect(updateCoverPhoto).toHaveBeenCalledWith({ coverPhotoUrl: null })
})
