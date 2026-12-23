import type { LucideIcon } from 'lucide-react'
import { type ReactNode, useId } from 'react'

import { cn } from '~/lib/utils'

type EventSectionCardProps = Readonly<{
  title: string
  icon: LucideIcon
  /** The section's one action, pinned to the bottom of the card */
  action?: ReactNode
  className?: string
  children: ReactNode
}>

/** One piece of planning attached to an event, such as guests or seating. */
export function EventSectionCard({
  title,
  icon: Icon,
  action,
  className,
  children,
}: EventSectionCardProps) {
  const headingId = useId()

  return (
    <section
      aria-labelledby={headingId}
      className={cn('flex flex-col rounded-2xl border bg-card p-5 shadow-sm', className)}
    >
      <div className='mb-3 flex items-center gap-2'>
        <Icon className='h-5 w-5 shrink-0 text-primary' aria-hidden='true' />
        <h3 id={headingId} className='font-semibold text-base'>
          {title}
        </h3>
      </div>
      <div className='flex-1 text-sm leading-relaxed'>{children}</div>
      {action ? <div className='mt-4'>{action}</div> : null}
    </section>
  )
}
