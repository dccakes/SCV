import { fireEvent, render, screen, waitFor } from '@testing-library/react'

const mockGetSession = jest.fn()
jest.mock('~/lib/auth', () => ({
  auth: { api: { getSession: (...args: unknown[]) => mockGetSession(...args) } },
}))
jest.mock('next/headers', () => ({ headers: async () => new Map() }))
jest.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`)
  },
}))
jest.mock('~/lib/app-base-url', () => ({ appBaseUrl: 'https://example.com' }))

const mockListWeddings = jest.fn()
const mockGetClientName = jest.fn()
jest.mock('~/server/application/mcp-connection', () => ({
  mcpConnectionService: {
    listWeddings: (...args: unknown[]) => mockListWeddings(...args),
    getClientName: (...args: unknown[]) => mockGetClientName(...args),
  },
}))
const mockRespond = jest.fn()
jest.mock('~/app/auth/connect/actions', () => ({
  respondToConnection: (...args: unknown[]) => mockRespond(...args),
}))

import ConnectPage from '~/app/auth/connect/page'

const params = {
  client_id: 'https://claude.ai/client',
  redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
  sig: 's',
  exp: String(Math.floor(Date.now() / 1000) + 600),
}
const open = async (extra: Record<string, string> = {}) =>
  render(await ConnectPage({ searchParams: Promise.resolve({ ...params, ...extra }) }))

const weddings = [
  { organizationId: 'a', name: 'Fiona & Shrek' },
  { organizationId: 'b', name: 'Alex & Sam' },
]

describe('connect page', () => {
  beforeEach(() => {
    mockGetSession.mockResolvedValue({ user: { id: 'u', email: 'me@example.com' } })
    mockGetClientName.mockResolvedValue('Claude')
    mockListWeddings.mockResolvedValue(weddings)
  })

  it('stops at an expired request', async () => {
    await open({ exp: '1' })
    expect(screen.getByRole('heading')).toHaveTextContent('expired')
    expect(mockGetSession).not.toHaveBeenCalled()
  })

  it('sends signed-out visitors to sign in and back again', async () => {
    mockGetSession.mockResolvedValue(null)
    await expect(open()).rejects.toThrow(
      /redirect:\/auth\/sign-in\?redirectTo=%2Fauth%2Fconnect%3Fclient_id/
    )
  })

  it('restarts a request that demands a fresh sign-in', async () => {
    await expect(open({ prompt: 'login' })).rejects.toThrow(/redirect:.*oauth2\/authorize/)
  })

  it('explains when there is no wedding to connect', async () => {
    mockListWeddings.mockResolvedValue([])
    await open()
    expect(screen.getByRole('heading')).toHaveTextContent('No wedding')
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('names the app, the account and where access goes', async () => {
    await open()
    expect(screen.getByRole('heading')).toHaveTextContent('Connect Claude')
    expect(screen.getByText(/Signed in as me@example.com.*sent to claude.ai/)).toBeInTheDocument()
  })

  it('makes someone with several weddings choose one', async () => {
    mockRespond.mockResolvedValue({ error: 'Try again' })
    await open()
    const connect = screen.getByRole('button', { name: 'Connect Claude' })
    expect(connect).toBeDisabled()

    fireEvent.click(screen.getByLabelText('Alex & Sam'))
    fireEvent.click(connect)
    expect(await screen.findByRole('alert')).toHaveTextContent('Try again')
    expect(mockRespond).toHaveBeenCalledWith(expect.objectContaining({ organizationId: 'b' }))
  })

  it('preselects the only wedding, and can be cancelled', async () => {
    mockListWeddings.mockResolvedValue(weddings.slice(0, 1))
    mockRespond.mockRejectedValue(new Error('offline'))
    await open()
    expect(screen.getByLabelText('Fiona & Shrek')).toBeChecked()

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() =>
      expect(mockRespond).toHaveBeenCalledWith(expect.objectContaining({ organizationId: null }))
    )
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server')
  })
})
