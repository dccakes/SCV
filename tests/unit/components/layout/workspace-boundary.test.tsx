import { act, render, screen } from '@testing-library/react'
import { useState } from 'react'
import {
  completeWorkspaceSwitch,
  useWorkspaceDraft,
  WorkspaceBoundary,
} from '~/components/layout/workspace-boundary'

jest.mock('~/trpc/react', () => ({
  TRPCReactProvider: ({
    children,
    weddingId,
  }: {
    children: React.ReactNode
    weddingId: string
  }) => <div data-testid={weddingId}>{children}</div>,
}))

function Draft({ value }: { value: string }) {
  const [draft] = useState(value)
  return <p>{draft}</p>
}
const tree = (id: string) => (
  <WorkspaceBoundary weddingId={id}>
    <Draft value={`${id} draft`} />
  </WorkspaceBoundary>
)

it('resets editor state and binds the new client to the rendered wedding', () => {
  const view = render(tree('a'))
  view.rerender(tree('b'))
  expect(screen.getByTestId('b')).toHaveTextContent('b draft')
  expect(screen.queryByText('a draft')).toBeNull()
})

it('retires the previous workspace and starts a fresh navigation without refetching its queries', () => {
  const navigate = jest.fn()
  render(tree('a'))
  act(() => completeWorkspaceSwitch('b', navigate))
  expect(navigate).toHaveBeenCalledWith('/dashboard')
  expect(screen.queryByText('a draft')).toBeNull()
  expect(localStorage.getItem('active-wedding')).toBeNull()
})

it('disables stale screens when another tab switches, but ignores the current wedding', () => {
  render(tree('a'))
  const notify = (id: string) =>
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'active-wedding', newValue: id }))
    })
  notify('a')
  expect(screen.getByText('a draft')).toBeVisible()
  notify('b')
  expect(screen.queryByText('a draft')).toBeNull()
  expect(screen.getByRole('link')).toHaveAttribute('href', '/dashboard')
})

it('retains unsaved text for copying after another tab switches', () => {
  function DirtyEditor() {
    useWorkspaceDraft('Unsaved headline')
    return <button type='button'>Save</button>
  }
  render(
    <WorkspaceBoundary weddingId='a'>
      <DirtyEditor />
    </WorkspaceBoundary>
  )
  act(() => {
    window.dispatchEvent(new StorageEvent('storage', { key: 'active-wedding', newValue: 'b' }))
  })
  expect(screen.getByText('Unsaved headline')).toBeVisible()
  expect(screen.queryByRole('button')).toBeNull()
})
