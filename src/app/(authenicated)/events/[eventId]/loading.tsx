import { Skeleton } from '~/components/ui/skeleton'

export default function EventDetailLoading() {
  return (
    <>
      <div className='flex h-14 flex-shrink-0 items-center justify-between border-border/80 border-b bg-card/70 px-4 lg:px-6'>
        <div className='flex items-center gap-3'>
          <Skeleton className='h-8 w-8 lg:hidden' />
          <Skeleton className='h-5 w-32' />
        </div>
        <Skeleton className='h-8 w-8' />
      </div>

      <main className='min-h-0 flex-1 overflow-y-auto px-4 py-5 lg:px-6 lg:py-6'>
        <div className='flex flex-col gap-5 md:gap-6'>
          <div className='grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3 lg:grid-cols-4'>
            {['a', 'b', 'c'].map((itemId) => (
              <Skeleton key={`event-tab-${itemId}`} className='h-[62px] rounded-xl' />
            ))}
          </div>
          <div className='flex flex-wrap items-center justify-between gap-3'>
            <Skeleton className='h-5 w-72 max-w-full' />
            <Skeleton className='h-10 w-40' />
          </div>
          <Skeleton className='h-8 w-64' />
          <div className='grid gap-4 md:grid-cols-2 md:gap-6 lg:grid-cols-3'>
            <Skeleton className='h-56 rounded-2xl lg:col-span-2' />
            {['a', 'b', 'c', 'd'].map((itemId) => (
              <Skeleton key={`event-section-${itemId}`} className='h-56 rounded-2xl' />
            ))}
          </div>
        </div>
      </main>
    </>
  )
}
