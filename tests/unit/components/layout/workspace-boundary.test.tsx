import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { SectionsEditor } from '~/app/_components/website/sections-editor'
import {
  completeWorkspaceSwitch,
  useConfirmWorkspaceSwitch,
  useWorkspaceDraft,
  WorkspaceBoundary,
} from '~/components/layout/workspace-boundary'
import { useWorkspace } from '~/hooks/use-workspace'

const mockGetWorkspace = jest.fn()
jest.mock('~/app/_components/website/image-upload', () => ({ SingleImageUpload: () => null }))

jest.mock('~/trpc/react', () => ({
  api: {
    websiteSection: { upsertSection: { useMutation: () => ({ isPending: false }) } },
    wedding: {
      getWorkspace: { useQuery: (...args: unknown[]) => mockGetWorkspace(...args) },
      listMyWorkspaces: { useQuery: () => ({ data: [] }) },
      switchWorkspace: { useMutation: () => ({}) },
    },
  },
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
  const view = render(
    <WorkspaceBoundary weddingId='a'>
      <DirtyEditor />
    </WorkspaceBoundary>
  )
  act(() => {
    window.dispatchEvent(new StorageEvent('storage', { key: 'active-wedding', newValue: 'b' }))
  })
  expect(screen.getByText('Unsaved headline')).toBeVisible()
  expect(screen.queryByRole('button')).toBeNull()

  // A save that finishes after retirement can still trigger a server layout refresh.
  view.rerender(tree('b'))
  expect(screen.getByText('Unsaved headline')).toBeVisible()
  expect(screen.queryByText('b draft')).toBeNull()
})

it('recovers unsaved drafts when a layout refresh is the first sign of a switch', () => {
  function DirtyEditor() {
    useWorkspaceDraft('Story awaiting recovery')
    return <p>Old editor</p>
  }
  const view = render(
    <WorkspaceBoundary weddingId='a'>
      <DirtyEditor />
    </WorkspaceBoundary>
  )
  view.rerender(tree('b'))
  expect(screen.getByText('Story awaiting recovery')).toBeVisible()
  expect(screen.queryByText('Old editor')).toBeNull()
  expect(screen.queryByText('b draft')).toBeNull()
})

it('retires the layout on a conflict even when a tab missed the storage event', () => {
  function Sidebar() {
    useWorkspace()
    return <p>Old sidebar</p>
  }
  mockGetWorkspace.mockReturnValue({ error: { data: { code: 'CONFLICT' } } })
  render(
    <WorkspaceBoundary weddingId='a'>
      <Sidebar />
    </WorkspaceBoundary>
  )
  expect(screen.queryByText('Old sidebar')).toBeNull()
  expect(screen.getByText('Your active wedding changed.')).toBeVisible()
})

it('confirms a section-only edit and recovers multiple unsaved drafts on a remote switch', () => {
  const confirm = jest.spyOn(window, 'confirm').mockReturnValue(false)
  const changed = jest.fn()
  function Switch() {
    const canSwitch = useConfirmWorkspaceSwitch()
    return (
      <button
        type='button'
        onClick={() => {
          if (canSwitch()) changed()
        }}
      >
        Switch
      </button>
    )
  }
  try {
    render(
      <WorkspaceBoundary weddingId='a'>
        <Switch />
        <SectionsEditor initialSections={[]} />
      </WorkspaceBoundary>
    )
    const story = screen.getAllByPlaceholderText(/Write a few paragraphs/)[0]
    fireEvent.change(story, { target: { value: 'A very long story' } })
    fireEvent.click(screen.getByText('Switch'))
    expect(changed).not.toHaveBeenCalled()
    expect(confirm).toHaveBeenCalled()
    expect(story).toHaveValue('A very long story')
    fireEvent.click(screen.getByText('Add question'))
    fireEvent.change(screen.getByPlaceholderText('Question'), {
      target: { value: 'Where to park?' },
    })
    fireEvent.change(screen.getByPlaceholderText('Answer'), { target: { value: 'Lot four' } })
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'active-wedding', newValue: 'b' }))
    })
    expect(screen.getByText(/A very long story/)).toBeVisible()
    expect(screen.getByText(/Where to park/)).toHaveTextContent('Lot four')
    expect(screen.queryByRole('button')).toBeNull()
  } finally {
    confirm.mockRestore()
  }
})
