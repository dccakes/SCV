import {
  eventGridClassName,
  eventsMainClassName,
} from '~/app/(authenicated)/events/_components/events-layout'
import { Skeleton } from '~/components/ui/skeleton'

export default function EventsLoading() {
  return (
    <>
      <div className='flex h-14 flex-shrink-0 items-center justify-between border-border/80 border-b bg-card/70 px-4 lg:px-6'>
        <div className='flex items-center gap-3'>
          <Skeleton className='h-8 w-8 lg:hidden' />
          <Skeleton className='h-5 w-16' />
        </div>
        <Skeleton className='h-8 w-8' />
      </div>

      <main className={eventsMainClassName}>
        <div className='mb-4 flex flex-wrap items-center justify-between gap-2 md:mb-6'>
          <Skeleton className='h-4 w-16' />
          <div className='flex flex-wrap items-center gap-2'>
            <Skeleton className='h-9 w-44' />
            <Skeleton className='h-9 w-36' />
          </div>
        </div>

        <div className={eventGridClassName}>
          {['a', 'b', 'c'].map((itemId) => (
            <div key={`event-loading-${itemId}`} className='rounded-2xl border bg-card p-6'>
              <div className='flex flex-wrap items-start justify-between gap-2'>
                <div className='flex-1'>
                  <Skeleton className='h-6 w-40' />
                  <Skeleton className='mt-1.5 h-4 w-28' />
                </div>
                <div className='flex shrink-0 items-center gap-2'>
                  <Skeleton className='h-4 w-24' />
                  <Skeleton className='h-5 w-9 rounded-full' />
                </div>
              </div>
              <Skeleton className='mt-4 h-4 w-36' />
              <Skeleton className='mt-2.5 h-4 w-24' />
              <Skeleton className='mt-2.5 h-24 w-full rounded-md' />
              <div className='mt-4 flex items-center justify-between pt-2'>
                <Skeleton className='h-8 w-24' />
                <Skeleton className='h-8 w-8' />
              </div>
            </div>
          ))}
        </div>
      </main>
    </>
  )
}
