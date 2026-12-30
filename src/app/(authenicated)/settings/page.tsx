import type { Metadata } from 'next'

import { PluginsSettingsCard } from '~/app/_components/settings/plugins-settings-card'
import DashboardTopbar from '~/components/dashboard/dashboard-topbar'
import WeddingSettingsForm from '~/components/forms/wedding-settings-form'
import { WorkspacePage } from '~/components/layout/workspace-boundary'
import LegalNotice from '~/components/legal-notice'
import { OrganizationMembersSettingsCard } from '~/components/settings/organization-members-settings-card'
import { OrganizationOutstandingInvitesCard } from '~/components/settings/organization-outstanding-invites-card'
import { TelegramConnectCard } from '~/components/settings/telegram-connect-card'
import { getRequiredWedding } from '~/server/application/authenticated-route/authenticated-route-data'
import { api } from '~/trpc/server'

export const metadata: Metadata = {
  title: 'Settings',
  description: 'Manage your wedding details, plugins, members, and connected apps',
}

export const dynamic = 'force-dynamic'

export default async function SettingsPage() {
  const wedding = await getRequiredWedding()

  let canEdit = false
  try {
    canEdit = (await api.wedding.getWorkspace()).capabilities.canEditPlanning
  } catch {
    canEdit = false
  }

  let details: Awaited<ReturnType<typeof api.wedding.getDetails>> | null = null
  let weddingDetailsLoadFailed = false

  try {
    details = await api.wedding.getDetails()
  } catch {
    weddingDetailsLoadFailed = true
  }

  return (
    <WorkspacePage weddingId={wedding.id}>
      <DashboardTopbar title='Settings' showManagementActions={false} />
      <div className='min-h-0 flex-1 overflow-y-auto px-4 py-5 lg:px-6 lg:py-6'>
        <div className='mx-auto max-w-2xl'>
          <div className='mb-6'>
            <h2 className='font-serif text-foreground text-xl'>Wedding Details</h2>
            <p className='mt-1 font-mono text-[0.62rem] text-foreground/55 tracking-wider'>
              {canEdit
                ? 'Update your names. Ceremony date and location are managed from Events.'
                : 'Wedding details for this workspace. You have view-only access.'}
            </p>
          </div>
          <div className='space-y-6'>
            {details ? (
              <WeddingSettingsForm
                key={wedding.id}
                initialData={{
                  groomFirstName: details.groomFirstName,
                  groomLastName: details.groomLastName,
                  brideFirstName: details.brideFirstName,
                  brideLastName: details.brideLastName,
                  nameOrder: details.nameOrder,
                  timeFormat: details.timeFormat,
                  weddingDate: details.weddingDate,
                  weddingLocation: details.weddingLocation,
                  primaryEventId: details.primaryEventId,
                }}
              />
            ) : weddingDetailsLoadFailed ? (
              <p className='text-foreground/60'>
                Unable to load wedding details for the active workspace.
              </p>
            ) : (
              <p className='text-foreground/60'>
                No wedding found. Please complete onboarding first.
              </p>
            )}
            <div className='space-y-3'>
              <div>
                <h3 className='font-serif text-foreground text-lg'>Plugins</h3>
                <p className='mt-1 font-mono text-[0.62rem] text-foreground/55 tracking-wider'>
                  {canEdit
                    ? 'Turn optional workspace features on and off for your wedding.'
                    : 'Optional workspace features and whether they are enabled.'}
                </p>
              </div>
              <PluginsSettingsCard enabledAddOns={wedding.enabledAddOns} />
            </div>
            <div className='space-y-3'>
              <div>
                <h3 className='font-serif text-foreground text-lg'>Organization Members</h3>
                <p className='mt-1 font-mono text-[0.62rem] text-foreground/55 tracking-wider'>
                  {canEdit
                    ? 'Invite collaborators and manage access to this workspace.'
                    : 'People with access to this workspace and their roles.'}
                </p>
              </div>
              {wedding.organizationId && (
                <>
                  <OrganizationMembersSettingsCard
                    key={wedding.organizationId}
                    organizationId={wedding.organizationId}
                  />
                  <OrganizationOutstandingInvitesCard organizationId={wedding.organizationId} />
                </>
              )}
            </div>
            {canEdit ? (
              <div className='space-y-3'>
                <div>
                  <h3 className='font-serif text-foreground text-lg'>Connected Apps</h3>
                  <p className='mt-1 font-mono text-[0.62rem] text-foreground/55 tracking-wider'>
                    Chat with Etta from other apps.
                  </p>
                </div>
                <TelegramConnectCard />
              </div>
            ) : null}
            <LegalNotice className='border-border border-t pt-4' />
          </div>
        </div>
      </div>
    </WorkspacePage>
  )
}
