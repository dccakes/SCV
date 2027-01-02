import { Skeleton } from '~/components/ui/skeleton'

export default function MoodBoardLoading() {
  return (
    <>
      <div className='flex h-14 flex-shrink-0 items-center border-border/80 border-b bg-card/70 px-4 lg:px-6'>
        <Skeleton className='h-5 w-28' />
      </div>
      <main className='min-h-0 flex-1 overflow-y-auto px-4 py-6 md:py-8 lg:px-6'>
        <Skeleton className='h-28 w-full rounded-xl' />
        <div className='mt-6 grid gap-4 md:mt-8 md:grid-cols-2 md:gap-6 lg:grid-cols-3'>
          {['a', 'b', 'c'].map((id) => (
            <Skeleton key={id} className='h-72 w-full rounded-xl' />
          ))}
        </div>
      </main>
    </>
  )
}
