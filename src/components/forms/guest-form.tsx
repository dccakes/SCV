'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { type Resolver, type SubmitHandler, useFieldArray, useForm } from 'react-hook-form'
import { IoMdClose } from 'react-icons/io'
import { toast } from 'sonner'
import { getDirtyValues } from '~/app/utils/form-helpers'
import type { Event, FormInvites } from '~/app/utils/shared-types'
import { useToggleGuestForm } from '~/components/contexts/guest-form-context'
import { useCanEdit } from '~/components/contexts/workspace-capabilities-context'
import AddFormButtons from '~/components/forms/guest/add-buttons'
import ContactForm from '~/components/forms/guest/contact-form'
import EditFormButtons from '~/components/forms/guest/edit-buttons'
import GiftSection from '~/components/forms/guest/gift-section'
import { GuestNameForm } from '~/components/forms/guest/guest-names'
import {
  getDefaultHouseholdFormData,
  type HouseholdFormData,
  HouseholdFormSchema,
} from '~/components/forms/guest-form.schema'
import { shouldShowUnsavedCloseConfirm } from '~/components/forms/guest-form.utils'
import SidePaneWrapper from '~/components/forms/wrapper'
import { SelfInviteLinkManager } from '~/components/guest-list/self-invite-link-manager'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '~/components/ui/accordion'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '~/components/ui/alert-dialog'
import { Label } from '~/components/ui/label'
import { api } from '~/trpc/react'

type GuestFormProps = {
  events: Event[]
  prefillFormData: HouseholdFormData | undefined
}

// The form only creates, edits and deletes households, so viewers never get it.
export default function GuestForm(props: GuestFormProps) {
  const canEdit = useCanEdit()
  if (!canEdit) return null
  return <EditableGuestForm {...props} />
}

function EditableGuestForm({ events, prefillFormData }: GuestFormProps) {
  const isEditMode = !!prefillFormData
  const router = useRouter()
  const toggleGuestForm = useToggleGuestForm()
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState<boolean>(false)
  const [showCloseConfirmation, setShowCloseConfirmation] = useState<boolean>(false)
  const [shouldCloseAfterSave, setShouldCloseAfterSave] = useState<boolean>(true)

  // Initialize react-hook-form
  // Use zodResolver with explicit Resolver type for schemas with .refine()
  // This ensures type compatibility between input and output types
  const form = useForm<HouseholdFormData>({
    resolver: zodResolver(HouseholdFormSchema) as Resolver<HouseholdFormData>,
    defaultValues: prefillFormData ?? getDefaultHouseholdFormData(events),
    mode: 'onChange', // Real-time validation for better UX
  })

  const {
    control,
    handleSubmit,
    register,
    formState: { errors, isSubmitting, isDirty, dirtyFields },
    reset,
    watch,
    getValues,
    setValue,
    setError,
    trigger,
  } = form

  // Use field array for managing guest party
  const { fields, append, remove } = useFieldArray({
    control,
    name: 'guestParty',
  })

  // Field arrays keep their own errors under `root`; setError writes to the field itself.
  const guestPartyError = errors.guestParty?.root?.message ?? errors.guestParty?.message
  // Changing one switch only revalidates that switch, so clear a corrected party-wide error here.
  const revalidatePartyError = () => {
    if (guestPartyError) void trigger('guestParty')
  }

  // Fetch tags for the current wedding
  const { data: tags = [] } = api.guestTag.getAll.useQuery()
  const utils = api.useUtils()

  // Mutations directly in component
  const createMutation = api.household.create.useMutation({
    onSuccess: () => {
      toast.success('Party created successfully!')
      reset(getDefaultHouseholdFormData(events))
      if (shouldCloseAfterSave) {
        toggleGuestForm()
      }
      void utils.dashboard.getForActiveWorkspace.invalidate()
      router.refresh()
    },
    onError: (err) => {
      const zodErrors = err.data?.zodError?.fieldErrors
      if (zodErrors) {
        // Map server errors back to form fields
        Object.entries(zodErrors).forEach(([field, messages]) => {
          if (messages?.[0]) {
            setError(field as keyof HouseholdFormData, {
              type: 'server',
              message: messages[0],
            })
          }
        })
        toast.error('Please fix the form errors')
      } else {
        toast.error('Failed to create party. Please try again.')
      }
    },
  })

  const updateMutation = api.household.update.useMutation({
    onSuccess: (data) => {
      toast.success('Party updated successfully!')
      // Reset form with updated data to clear dirty state
      if (data) {
        reset(data as unknown as HouseholdFormData)
      }
      toggleGuestForm()
      void utils.dashboard.getForActiveWorkspace.invalidate()
      router.refresh()
    },
    onError: (err) => {
      const zodErrors = err.data?.zodError?.fieldErrors
      if (zodErrors) {
        Object.entries(zodErrors).forEach(([field, messages]) => {
          if (messages?.[0]) {
            setError(field as keyof HouseholdFormData, {
              type: 'server',
              message: messages[0],
            })
          }
        })
        toast.error('Please fix the form errors')
      } else {
        toast.error('Failed to update party. Please try again.')
      }
    },
  })

  const deleteMutation = api.household.delete.useMutation({
    onSuccess: () => {
      toast.success('Party deleted successfully!')
      toggleGuestForm()
      void utils.dashboard.getForActiveWorkspace.invalidate()
      router.refresh()
    },
    onError: () => {
      toast.error('Failed to delete party. Please try again.')
    },
  })

  const getTitle = () => {
    if (!isEditMode || !prefillFormData) return 'Add Party'
    const primaryContact = prefillFormData.guestParty.find((guest) => guest.isPrimaryContact)
    const numGuests = prefillFormData.guestParty.length
    const primaryContactName = `${primaryContact?.firstName} ${primaryContact?.lastName}`

    return numGuests > 1 ? `${primaryContactName} + ${numGuests - 1}` : primaryContactName
  }

  const handleAddGuestToParty = () => {
    const invites: FormInvites = {}
    events.forEach((event: Event) => {
      invites[event.id] = 'Not Invited'
    })

    append({
      firstName: '',
      lastName: '',
      email: null,
      phone: null,
      isPrimaryContact: false,
      ageGroup: 'ADULT' as const,
      isTagAlong: false,
      tagIds: [],
      invites,
    })
  }

  const handleRemoveGuest = (index: number) => {
    const guest = fields[index]
    if (guest && 'guestId' in guest && typeof guest.guestId === 'number') {
      // Track deleted guest in form state
      const currentDeleted = watch('deletedGuests') ?? []
      setValue('deletedGuests', [...currentDeleted, guest.guestId], {
        shouldDirty: true,
      })
    }
    remove(index)
  }

  const onSubmit: SubmitHandler<HouseholdFormData> = async (data) => {
    // Prevent submission if nothing changed in edit mode
    if (!isDirty && isEditMode) {
      toggleGuestForm()
      return
    }

    if (isEditMode) {
      // Only send changed fields for updates (but always include required fields)
      const changedData = getDirtyValues(dirtyFields, data)
      const deletedGuests = data.deletedGuests ?? []

      // Remove array fields from changedData to avoid conflict with full arrays
      delete changedData.guestParty
      delete changedData.gifts

      // Server expects these fields for update
      updateMutation.mutate({
        householdId: data.householdId, // Required
        guestParty: data.guestParty, // Always send full array
        gifts: data.gifts, // Always send full array
        ...changedData, // Add any other changed fields (address, notes, etc.)
        deletedGuests: deletedGuests.length > 0 ? deletedGuests : undefined,
      } as Parameters<typeof updateMutation.mutate>[0])
    } else {
      // Send all data for create
      createMutation.mutate(data)
    }
  }

  // Watch householdId outside conditional for React Hook rules
  const householdId = watch('householdId')

  // Combined loading state from mutations
  const isLoading = isSubmitting || createMutation.isPending || updateMutation.isPending
  const handleRequestClose = () => {
    if (shouldShowUnsavedCloseConfirm(isDirty, isLoading)) {
      setShowCloseConfirmation(true)
      return
    }
    toggleGuestForm()
  }

  return (
    <SidePaneWrapper>
      <form className='flex h-full flex-col' onSubmit={handleSubmit(onSubmit)}>
        {/* Header */}
        <div className='flex items-center justify-between border-b bg-background p-6'>
          <h1 className='mr-4 truncate font-bold text-2xl'>{getTitle()}</h1>
          <button
            type='button'
            onClick={handleRequestClose}
            aria-label='Close guest form'
            className='text-muted-foreground transition-colors hover:text-foreground'
          >
            <IoMdClose size={24} aria-hidden='true' />
          </button>
        </div>

        {/* Invite link banner — shown only when adding a new party */}
        {!isEditMode && (
          <div className='border-b bg-muted/20 px-6 py-3'>
            <p className='mb-2 font-mono text-[0.58rem] text-foreground/55 uppercase tracking-widest'>
              Or let guests add themselves
            </p>
            <SelfInviteLinkManager />
          </div>
        )}

        {/* Party-wide error, kept outside the scroll area so it is visible wherever the user is */}
        {guestPartyError && (
          <div
            role='alert'
            className='mx-6 my-4 rounded-lg border border-destructive bg-destructive/10 p-4'
          >
            <p className='font-medium text-destructive text-sm'>{guestPartyError}</p>
          </div>
        )}

        {/* Scrollable Content */}
        <div className='flex-1 overflow-y-auto pb-32'>
          <Accordion
            type='multiple'
            defaultValue={['guests', 'contact', 'notes']}
            className='w-full'
          >
            <AccordionItem value='guests' className='border-b-0'>
              <AccordionTrigger className='px-6 py-4 font-semibold text-lg hover:no-underline'>
                Guest Party ({fields.length})
              </AccordionTrigger>
              <AccordionContent className='pb-0'>
                {fields.map((field, index) => (
                  <GuestNameForm
                    key={field.id}
                    events={events}
                    tags={tags}
                    guestIndex={index}
                    control={control}
                    register={register}
                    errors={errors}
                    handleRemoveGuest={handleRemoveGuest}
                    setValue={setValue}
                    getValues={getValues}
                    onContactRoleChange={revalidatePartyError}
                  />
                ))}

                <button
                  type='button'
                  onClick={handleAddGuestToParty}
                  className='w-full border-t py-4 font-medium text-primary text-sm transition-colors hover:bg-muted/50'
                >
                  + Add A Guest To This Party
                </button>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value='contact' className='border-b-0'>
              <AccordionTrigger className='px-6 py-4 font-semibold text-lg hover:no-underline'>
                Mailing Address
              </AccordionTrigger>
              <AccordionContent className='px-6 pb-6'>
                <ContactForm register={register} errors={errors} />
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value='notes' className='border-b-0'>
              <AccordionTrigger className='px-6 py-4 font-semibold text-lg hover:no-underline'>
                Notes
              </AccordionTrigger>
              <AccordionContent className='px-6 pb-6'>
                <div className='space-y-2'>
                  <Label htmlFor='notes'>Additional Information</Label>
                  <textarea
                    id='notes'
                    {...register('notes')}
                    placeholder='Enter notes about your guests, like food allergies or special requests'
                    className='flex min-h-[120px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50'
                  />
                  {errors.notes && (
                    <p className='text-destructive text-sm'>{errors.notes.message}</p>
                  )}
                </div>
              </AccordionContent>
            </AccordionItem>

            {isEditMode && (
              <AccordionItem value='gifts' className='border-b-0'>
                <AccordionTrigger className='px-6 py-4 font-semibold text-lg hover:no-underline'>
                  Gifts
                </AccordionTrigger>
                <AccordionContent className='px-6 pb-6'>
                  <GiftSection
                    control={control}
                    register={register}
                    errors={errors}
                    events={events}
                  />
                </AccordionContent>
              </AccordionItem>
            )}
          </Accordion>
        </div>

        {isEditMode ? (
          <EditFormButtons
            isUpdatingHousehold={isLoading}
            setShowDeleteConfirmation={setShowDeleteConfirmation}
          />
        ) : (
          <AddFormButtons
            isCreatingGuests={isLoading}
            shouldCloseAfterSave={shouldCloseAfterSave}
            onSaveIntentChange={setShouldCloseAfterSave}
          />
        )}
      </form>

      <AlertDialog open={showDeleteConfirmation} onOpenChange={setShowDeleteConfirmation}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Party?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this party and all associated guests. This action cannot
              be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                deleteMutation.mutate({ householdId })
              }}
              disabled={deleteMutation.isPending}
              className='flex items-center gap-2 bg-red-600 hover:bg-red-700'
            >
              {deleteMutation.isPending && <Loader2 className='h-4 w-4 animate-spin' />}
              {deleteMutation.isPending ? 'Deleting...' : 'Delete Party'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={showCloseConfirmation} onOpenChange={setShowCloseConfirmation}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Discard unsaved changes?</AlertDialogTitle>
            <AlertDialogDescription>
              You have unsaved edits in this form. If you close now, your changes will be lost.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isLoading}>Keep editing</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault()
                setShowCloseConfirmation(false)
                toggleGuestForm()
              }}
              disabled={isLoading}
            >
              Discard and close
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SidePaneWrapper>
  )
}
