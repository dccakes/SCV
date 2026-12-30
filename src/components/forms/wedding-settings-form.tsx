'use client'

import { CalendarIcon, MapPin } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { getDirtyValues } from '~/app/utils/form-helpers'
import { useCanEdit } from '~/components/contexts/workspace-capabilities-context'
import { LoadingSpinner } from '~/components/loaders'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { zodFormResolver } from '~/lib/forms/zod-form-resolver'
import {
  type UpdateWeddingDetailsInput,
  updateWeddingDetailsSchema,
} from '~/server/domains/wedding/wedding.validator'
import { api } from '~/trpc/react'

type WeddingSettingsFormProps = {
  initialData: UpdateWeddingDetailsInput & {
    weddingDate?: string
    weddingLocation?: string
    primaryEventId?: string
  }
}

export default function WeddingSettingsForm({ initialData }: WeddingSettingsFormProps) {
  const router = useRouter()
  const canEdit = useCanEdit()
  const utils = api.useUtils()

  const form = useForm<UpdateWeddingDetailsInput>({
    resolver: zodFormResolver(updateWeddingDetailsSchema),
    resetOptions: { keepDirtyValues: true },
    values: {
      groomFirstName: initialData.groomFirstName,
      groomLastName: initialData.groomLastName,
      brideFirstName: initialData.brideFirstName,
      brideLastName: initialData.brideLastName,
      nameOrder: initialData.nameOrder ?? 'BRIDE_FIRST',
      timeFormat: initialData.timeFormat ?? 'TWENTY_FOUR_HOUR',
    },
  })

  const { register, handleSubmit, formState } = form
  const { dirtyFields, errors, isSubmitting, isDirty } = formState

  const updateDetails = api.wedding.updateDetails.useMutation({
    onSuccess: () => {
      toast.success('Wedding settings updated successfully.')
      form.reset(form.getValues())
      void utils.dashboard.getForActiveWorkspace.invalidate()
      void utils.wedding.getDetails.invalidate()
      void utils.wedding.listMyWorkspaces.invalidate()
      router.refresh()
    },
    onError: () => {
      toast.error('Failed to update wedding settings. Please try again.')
    },
  })

  const parsedCeremonyDate = initialData.weddingDate ? new Date(initialData.weddingDate) : null
  const ceremonyDateLabel =
    parsedCeremonyDate && !Number.isNaN(parsedCeremonyDate.valueOf())
      ? parsedCeremonyDate.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        })
      : 'No date set'

  const ceremonyHref = initialData.primaryEventId
    ? `/events?eventId=${initialData.primaryEventId}`
    : '/events'

  return (
    <form
      onSubmit={handleSubmit((data) => {
        if (!canEdit) return
        if (isDirty) updateDetails.mutate(getDirtyValues(dirtyFields, data))
      })}
      className='flex flex-col gap-6'
    >
      {/* Couple Names */}
      <div className='grid gap-6 md:grid-cols-2'>
        {/* Groom */}
        <div className='space-y-4 rounded-lg border border-border/90 bg-card/85 p-5'>
          <h3 className='font-mono text-[0.62rem] text-foreground/55 uppercase tracking-widest'>
            Groom
          </h3>
          <div className='space-y-2'>
            <Label htmlFor='groomFirstName'>First Name</Label>
            <Input
              id='groomFirstName'
              placeholder={canEdit ? 'Enter first name' : undefined}
              {...register('groomFirstName')}
              disabled={isSubmitting || updateDetails.isPending || !canEdit}
            />
            {errors.groomFirstName && (
              <p className='text-destructive text-sm'>{errors.groomFirstName.message}</p>
            )}
          </div>
          <div className='space-y-2'>
            <Label htmlFor='groomLastName'>Last Name</Label>
            <Input
              id='groomLastName'
              placeholder={canEdit ? 'Enter last name' : undefined}
              {...register('groomLastName')}
              disabled={isSubmitting || updateDetails.isPending || !canEdit}
            />
            {errors.groomLastName && (
              <p className='text-destructive text-sm'>{errors.groomLastName.message}</p>
            )}
          </div>
        </div>

        {/* Bride */}
        <div className='space-y-4 rounded-lg border border-border/90 bg-card/85 p-5'>
          <h3 className='font-mono text-[0.62rem] text-foreground/55 uppercase tracking-widest'>
            Bride
          </h3>
          <div className='space-y-2'>
            <Label htmlFor='brideFirstName'>First Name</Label>
            <Input
              id='brideFirstName'
              placeholder={canEdit ? 'Enter first name' : undefined}
              {...register('brideFirstName')}
              disabled={isSubmitting || updateDetails.isPending || !canEdit}
            />
            {errors.brideFirstName && (
              <p className='text-destructive text-sm'>{errors.brideFirstName.message}</p>
            )}
          </div>
          <div className='space-y-2'>
            <Label htmlFor='brideLastName'>Last Name</Label>
            <Input
              id='brideLastName'
              placeholder={canEdit ? 'Enter last name' : undefined}
              {...register('brideLastName')}
              disabled={isSubmitting || updateDetails.isPending || !canEdit}
            />
            {errors.brideLastName && (
              <p className='text-destructive text-sm'>{errors.brideLastName.message}</p>
            )}
          </div>
        </div>
      </div>

      {/* Display Preferences */}
      <div className='rounded-lg border border-border/90 bg-card/85 p-5'>
        <div className='mb-4'>
          <h3 className='font-mono text-[0.62rem] text-foreground/55 uppercase tracking-widest'>
            Display Preferences
          </h3>
          <p className='mt-2 text-foreground/65 text-sm'>
            {canEdit
              ? 'Choose the name order on your dashboard and the time format on event cards.'
              : 'The name order on your dashboard and the time format on event cards.'}
          </p>
        </div>
        <div className='grid gap-4 sm:grid-cols-2'>
          <div className='space-y-2'>
            <Label htmlFor='nameOrder'>Couple name order</Label>
            <select
              id='nameOrder'
              {...register('nameOrder')}
              disabled={isSubmitting || updateDetails.isPending || !canEdit}
              className='flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2'
            >
              <option value='BRIDE_FIRST'>Bride first</option>
              <option value='GROOM_FIRST'>Groom first</option>
            </select>
          </div>
          <div className='space-y-2'>
            <Label htmlFor='timeFormat'>Time format</Label>
            <select
              id='timeFormat'
              {...register('timeFormat')}
              disabled={isSubmitting || updateDetails.isPending || !canEdit}
              className='flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2'
            >
              <option value='TWENTY_FOUR_HOUR'>24-hour (14:30)</option>
              <option value='TWELVE_HOUR'>12-hour (2:30 PM)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Ceremony Event Summary */}
      <div className='rounded-lg border border-border/90 bg-card/85 p-5'>
        <h3 className='mb-4 font-mono text-[0.62rem] text-foreground/55 uppercase tracking-widest'>
          Ceremony Event
        </h3>
        <div className='space-y-4'>
          <div className='grid gap-3 sm:grid-cols-2'>
            <div className='rounded-md border border-border/70 bg-muted/20 p-3'>
              <p className='mb-1 font-mono text-[0.62rem] text-foreground/55 uppercase tracking-widest'>
                Date
              </p>
              <p className='flex items-center gap-2 text-sm'>
                <CalendarIcon className='h-4 w-4 text-foreground/60' />
                {ceremonyDateLabel}
              </p>
            </div>
            <div className='rounded-md border border-border/70 bg-muted/20 p-3'>
              <p className='mb-1 font-mono text-[0.62rem] text-foreground/55 uppercase tracking-widest'>
                Location
              </p>
              <p className='flex items-center gap-2 text-sm'>
                <MapPin className='h-4 w-4 text-foreground/60' />
                {initialData.weddingLocation || 'No location set'}
              </p>
            </div>
          </div>
          <p className='text-foreground/65 text-sm'>
            Ceremony details are managed from the Events page.
          </p>
          <Button asChild variant='outline' className='w-full sm:w-auto'>
            <Link href={ceremonyHref}>
              {canEdit ? 'Edit Ceremony in Events' : 'View Ceremony in Events'}
            </Link>
          </Button>
        </div>
      </div>

      {canEdit ? (
        <Button
          type='submit'
          disabled={!isDirty || isSubmitting || updateDetails.isPending}
          className='w-full'
        >
          {updateDetails.isPending ? (
            <span className='flex items-center gap-2'>
              <LoadingSpinner size={16} /> Saving...
            </span>
          ) : (
            'Save Changes'
          )}
        </Button>
      ) : null}
    </form>
  )
}
