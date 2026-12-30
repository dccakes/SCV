'use client'

import {
  Armchair,
  CalendarDays,
  Globe,
  LayoutDashboard,
  ListChecks,
  Settings,
  Store,
  Users,
  Wallet,
} from 'lucide-react'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { useConfirmWorkspaceSwitch } from '~/components/layout/workspace-boundary'
import SidebarNavContent, { type SidebarSection } from '~/components/nav/sidebar-nav-content'
import SidebarUserAvatarButton from '~/components/nav/sidebar-user-avatar-button'
import WeddingChipCard from '~/components/nav/wedding-chip-card'
import { useWorkspace } from '~/hooks/use-workspace'
import { signOut } from '~/lib/auth-client'

const SIDEBAR_SECTIONS: readonly SidebarSection[] = [
  {
    title: 'Planning',
    items: [
      { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
      { label: 'Events', href: '/events', icon: CalendarDays },
      { label: 'Checklist', href: '/checklist', icon: ListChecks },
      { label: 'Wedding Website', href: '/website', icon: Globe },
      { label: 'Vendors', href: '/vendors', icon: Store },
      { label: 'Budget', href: '/budget', icon: Wallet },
    ],
  },
  {
    title: 'Guests',
    items: [
      { label: 'Guest List', href: '/guest-list', icon: Users },
      { label: 'Seating Chart', href: '/seating', icon: Armchair },
    ],
  },
  {
    title: 'Settings',
    items: [{ label: 'Settings', href: '/settings', icon: Settings }],
  },
]

type WorkspaceSnapshot = {
  role: string | null
  capabilities: {
    canViewPlanning: boolean
  }
  enabledAddOns: string[]
}

function getSidebarSections(workspace: WorkspaceSnapshot): readonly SidebarSection[] {
  if (!workspace.role) {
    return SIDEBAR_SECTIONS
  }

  if (!workspace.capabilities.canViewPlanning) {
    return SIDEBAR_SECTIONS.filter((section) => section.title === 'Settings')
  }

  if (!workspace.enabledAddOns.includes('website_builder')) {
    return SIDEBAR_SECTIONS.map((section) => ({
      ...section,
      items: section.items.filter((item) => item.href !== '/website'),
    }))
  }

  return SIDEBAR_SECTIONS
}

export type SidebarNavFrameProps = Readonly<{
  ettaPanelOpen?: boolean
  isOpen: boolean
  onToggleEttaPanel?: () => void
  setIsOpen: (open: boolean) => void
  coupleName?: string
  userFirstName?: string
  userInitials?: string
  weddingDate?: string
  weddingLocation?: string
}>

type SidebarNavProps = Readonly<{
  isCollapsed: boolean
  onToggleCollapse: () => void
  isActive: (href: string) => boolean
  coupleName?: string
  ettaPanelOpen?: boolean
  weddingDate?: string
  weddingLocation?: string
  workspaces?: { organizationId: string; displayName: string; isActive: boolean }[]
  role?: string | null
  activeOrganizationId?: string | null
  onSwitchWorkspace?: (organizationId: string) => void
  isSwitchingWorkspace?: boolean
  onSignOut: () => void
  onToggleEttaPanel?: () => void
  onNavClick?: () => void
  showCollapseToggle?: boolean
  sections: readonly SidebarSection[]
  userFirstName?: string
  userInitials?: string
}>

function SidebarNav({
  isCollapsed,
  onToggleCollapse,
  isActive,
  coupleName,
  ettaPanelOpen = false,
  weddingDate,
  weddingLocation,
  workspaces,
  role,
  activeOrganizationId,
  onSwitchWorkspace,
  isSwitchingWorkspace,
  onSignOut,
  onToggleEttaPanel,
  onNavClick,
  showCollapseToggle = true,
  sections,
  userFirstName,
  userInitials,
}: SidebarNavProps) {
  return (
    <div className='flex h-full min-h-0 flex-col overflow-hidden border-sidebar-border border-r bg-sidebar'>
      {/* Header: logo + collapse toggle */}
      <div
        className={`flex items-center border-sidebar-border border-b py-4 ${
          isCollapsed
            ? 'justify-center px-2'
            : showCollapseToggle
              ? 'justify-between px-4'
              : 'justify-between px-4 pr-14'
        }`}
      >
        {!isCollapsed && (
          <div className='flex items-center gap-1.5'>
            <span className='font-display text-[1.45rem] text-sidebar-foreground leading-none'>
              OSWP
            </span>
            <span className='mt-[-10px] h-1.5 w-1.5 rounded-full bg-gold' />
          </div>
        )}

        <div className='flex items-center gap-1'>
          {onToggleEttaPanel ? (
            <button
              type='button'
              aria-label={ettaPanelOpen ? 'Hide Etta panel' : 'Show Etta panel'}
              aria-pressed={ettaPanelOpen}
              onClick={() => {
                onToggleEttaPanel?.()
                onNavClick?.()
              }}
              className={`flex h-11 items-center justify-center rounded-md text-sidebar-foreground/70 transition-colors hover:bg-sidebar-foreground/[0.06] hover:text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-offset-1 focus-visible:ring-offset-sidebar ${
                isCollapsed ? 'w-11' : 'gap-1.5 px-2.5'
              }`}
              title={ettaPanelOpen ? 'Hide Etta panel' : 'Show Etta panel'}
            >
              <span aria-hidden='true' className='text-[0.82rem]'>
                ✦
              </span>
              {!isCollapsed && <span className='font-semibold text-xs'>Etta</span>}
            </button>
          ) : null}

          {showCollapseToggle && (
            <button
              type='button'
              aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-expanded={!isCollapsed}
              onClick={onToggleCollapse}
              className='flex h-11 w-11 items-center justify-center rounded-md text-sidebar-foreground/70 transition-colors hover:bg-sidebar-foreground/[0.06] hover:text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-offset-1 focus-visible:ring-offset-sidebar'
            >
              <svg
                aria-hidden='true'
                className='h-4 w-4'
                fill='none'
                stroke='currentColor'
                viewBox='0 0 24 24'
                strokeWidth={1.5}
              >
                {isCollapsed ? (
                  <path
                    strokeLinecap='round'
                    strokeLinejoin='round'
                    d='M8.25 4.5l7.5 7.5-7.5 7.5'
                  />
                ) : (
                  <path
                    strokeLinecap='round'
                    strokeLinejoin='round'
                    d='M15.75 19.5L8.25 12l7.5-7.5'
                  />
                )}
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Wedding chip — hidden when collapsed */}
      {!isCollapsed &&
        (coupleName || weddingDate || weddingLocation || (workspaces?.length ?? 0) > 1) && (
          <WeddingChipCard
            coupleName={coupleName}
            weddingDate={weddingDate}
            weddingLocation={weddingLocation}
            workspaces={workspaces}
            activeOrganizationId={activeOrganizationId}
            onSwitchWorkspace={onSwitchWorkspace}
            isSwitchingWorkspace={isSwitchingWorkspace}
          />
        )}

      <SidebarNavContent
        sections={sections}
        isCollapsed={isCollapsed}
        isActive={isActive}
        onNavClick={onNavClick}
      />

      <SidebarUserAvatarButton
        workspaceRole={role}
        firstName={userFirstName}
        initials={userInitials}
        isCollapsed={isCollapsed}
        onSignOut={onSignOut}
      />
    </div>
  )
}

export default function SidebarNavFrame(props: SidebarNavFrameProps) {
  const {
    ettaPanelOpen,
    isOpen,
    onToggleEttaPanel,
    setIsOpen,
    coupleName,
    userFirstName,
    userInitials,
    weddingDate,
    weddingLocation,
  } = props
  const pathname = usePathname()
  const { workspace, workspaces, switchWorkspace, isSwitchingWorkspace } = useWorkspace()
  const sidebarSections = getSidebarSections({
    role: workspace.role,
    capabilities: {
      canViewPlanning: workspace.capabilities.canViewPlanning,
    },
    enabledAddOns: workspace.enabledAddOns,
  })
  // Start collapsed=false for SSR safety; sync from localStorage on client after mount
  const [isCollapsed, setIsCollapsed] = useState(false)
  const drawerRef = useRef<HTMLDivElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)

  const resolvedCoupleName = coupleName
  const resolvedWeddingDate = weddingDate
  const resolvedWeddingLocation = weddingLocation

  const confirmSwitch = useConfirmWorkspaceSwitch()
  const handleSwitchWorkspace = (organizationId: string) => {
    if (!organizationId || organizationId === workspace.organizationId) {
      return
    }

    if (confirmSwitch()) switchWorkspace({ organizationId })
  }

  useEffect(() => {
    const saved = localStorage.getItem('sidebar-collapsed') === 'true'
    setIsCollapsed(saved)
  }, [])

  // Focus trap + Escape key handler when mobile drawer is open
  useEffect(() => {
    if (!isOpen) return

    closeButtonRef.current?.focus()

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false)
        return
      }
      if (e.key !== 'Tab') return

      const drawer = drawerRef.current
      if (!drawer) return

      const focusable = drawer.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])'
      )
      const first = focusable[0]
      const last = focusable[focusable.length - 1]

      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault()
          last?.focus()
        }
      } else {
        if (document.activeElement === last) {
          e.preventDefault()
          first?.focus()
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, setIsOpen])

  const isActive = (href: string) => {
    if (href.includes('#')) return pathname === href.split('#')[0]
    return pathname.startsWith(href)
  }

  const toggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev
      localStorage.setItem('sidebar-collapsed', String(next))
      return next
    })
  }

  const handleSignOut = () => {
    signOut({
      fetchOptions: {
        onSuccess: () => {
          window.location.href = '/'
        },
      },
    })
  }

  return (
    <>
      {/* Desktop sidebar — collapses between w-14 and w-56 */}
      <aside
        className={`hidden h-full flex-shrink-0 flex-col overflow-hidden motion-safe:transition-[width] motion-safe:duration-200 lg:flex ${
          isCollapsed ? 'w-14' : 'w-56'
        }`}
      >
        <SidebarNav
          isCollapsed={isCollapsed}
          onToggleCollapse={toggleCollapse}
          isActive={isActive}
          coupleName={resolvedCoupleName}
          ettaPanelOpen={ettaPanelOpen}
          weddingDate={resolvedWeddingDate}
          weddingLocation={resolvedWeddingLocation}
          workspaces={workspaces}
          role={workspace.role}
          activeOrganizationId={workspace.organizationId}
          onSwitchWorkspace={handleSwitchWorkspace}
          isSwitchingWorkspace={isSwitchingWorkspace}
          onSignOut={handleSignOut}
          onToggleEttaPanel={onToggleEttaPanel}
          sections={sidebarSections}
          userFirstName={userFirstName}
          userInitials={userInitials}
        />
      </aside>

      {/* Mobile drawer — full-width overlay, never collapsed */}
      {isOpen && (
        <div
          ref={drawerRef}
          role='dialog'
          aria-modal='true'
          aria-label='Navigation menu'
          className='fixed inset-0 z-50 lg:hidden'
        >
          <div
            className='absolute inset-0 bg-foreground/40'
            onClick={() => setIsOpen(false)}
            aria-hidden='true'
          />
          <aside className='relative flex h-full w-full flex-col overflow-y-auto overscroll-contain'>
            <SidebarNav
              isCollapsed={false}
              onToggleCollapse={() => {}}
              isActive={isActive}
              coupleName={resolvedCoupleName}
              ettaPanelOpen={ettaPanelOpen}
              weddingDate={resolvedWeddingDate}
              weddingLocation={resolvedWeddingLocation}
              workspaces={workspaces}
              role={workspace.role}
              activeOrganizationId={workspace.organizationId}
              onSwitchWorkspace={handleSwitchWorkspace}
              isSwitchingWorkspace={isSwitchingWorkspace}
              onSignOut={handleSignOut}
              onToggleEttaPanel={onToggleEttaPanel}
              onNavClick={() => setIsOpen(false)}
              showCollapseToggle={false}
              sections={sidebarSections}
              userFirstName={userFirstName}
              userInitials={userInitials}
            />
            <button
              ref={closeButtonRef}
              type='button'
              aria-label='Close menu'
              onClick={() => setIsOpen(false)}
              className='absolute top-2 right-3 z-10 flex h-9 w-9 items-center justify-center rounded-md text-sidebar-foreground/70 transition-colors hover:bg-sidebar-foreground/[0.06] hover:text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-offset-1 focus-visible:ring-offset-sidebar'
            >
              <svg
                aria-hidden='true'
                className='h-4 w-4'
                fill='none'
                stroke='currentColor'
                viewBox='0 0 24 24'
                strokeWidth={1.5}
              >
                <path strokeLinecap='round' strokeLinejoin='round' d='M6 18L18 6M6 6l12 12' />
              </svg>
            </button>
          </aside>
        </div>
      )}
    </>
  )
}
