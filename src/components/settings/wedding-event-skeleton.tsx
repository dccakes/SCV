import { Skeleton } from '~/components/ui/skeleton'

export function WeddingEventSkeleton() {
  return (
    <div role='status' className='space-y-4 rounded-lg border border-border/90 bg-card/85 p-5'>
      <span className='sr-only'>Loading wedding event…</span>
      <div className='flex items-center justify-between gap-2'>
        <Skeleton className='h-4 w-24' />
        <Skeleton className='h-5 w-28' />
      </div>
      <Skeleton className='h-10 w-full' />
      <Skeleton className='h-10 w-full' />
      <div className='grid gap-3 sm:grid-cols-2'>
        {['date', 'venue'].map((field) => (
          <div key={field} className='rounded-md border border-border/70 bg-muted/20 p-3'>
            <Skeleton className='mb-1 h-3 w-12' />
            <Skeleton className='h-5 w-32 max-w-full' />
          </div>
        ))}
      </div>
    </div>
  )
}
