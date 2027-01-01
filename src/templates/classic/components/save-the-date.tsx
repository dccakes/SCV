import Link from 'next/link'
import { formatCoupleNames } from '~/app/utils/helpers'
import { SaveTheDateCalendar } from '~/components/website/save-the-date-calendar'
import { ClassicHeaderImage } from '~/templates/classic/components/media'
import type { TemplateSurfaceProps } from '~/templates/types'
import { useInvitationLabels } from '~/templates/use-invitation-labels'

export function ClassicSaveTheDate({ weddingData, path }: Readonly<TemplateSurfaceProps>) {
  const { t, weddingEvent, dateLabel, rsvpLabel } = useInvitationLabels(weddingData)
  const venue = weddingEvent?.venue
  const copy = weddingData.saveTheDate
  const coupleNames = formatCoupleNames(weddingData)

  return (
    <main className='flex min-h-screen w-full items-center justify-center bg-background px-4 py-12 sm:py-20'>
      <article className='w-full max-w-2xl overflow-hidden rounded-md border border-border bg-card shadow-2xl shadow-zinc-900/10'>
        <ClassicHeaderImage url={weddingData.website.headerImageUrl} />
        <div className='px-6 py-12 sm:px-12 sm:py-16'>
          <div className='flex flex-col items-center gap-8 border border-border/70 px-5 py-12 text-center text-muted-foreground tracking-widest sm:px-10 sm:py-14'>
            <p className='text-primary text-sm uppercase tracking-[0.4em]'>
              {copy?.eyebrow ?? t('templateTitle')}
            </p>
            <h1 className='font-medium text-5xl text-card-foreground tracking-widest sm:text-6xl'>
              {coupleNames}
            </h1>
            <div className='h-px w-24 bg-border' />
            <p className='text-2xl text-card-foreground'>{dateLabel}</p>
            {venue ? <p className='text-lg uppercase tracking-[0.3em]'>{venue}</p> : null}
            {weddingData.daysRemaining > 0 && (
              <p className='text-lg'>{t('countdown', { days: weddingData.daysRemaining })}</p>
            )}
            {copy?.message ? (
              <p className='max-w-xl whitespace-pre-line text-base leading-8 tracking-normal'>
                {copy.message}
              </p>
            ) : null}
            <p className='mt-2 text-sm tracking-normal'>{copy?.footnote ?? t('footnote')}</p>
            <SaveTheDateCalendar
              coupleNames={coupleNames}
              events={weddingData.events}
              venue={venue}
              websiteUrl={weddingData.website.url}
            />
            <Link
              href={path}
              className='text-sm tracking-normal underline underline-offset-4 hover:text-primary'
            >
              {t('visitWebsite')}
            </Link>
            {weddingData.website.isRsvpEnabled ? (
              <Link
                href={`${path}/rsvp`}
                className='text-sm tracking-normal underline underline-offset-4 hover:text-primary'
              >
                {rsvpLabel}
              </Link>
            ) : null}
          </div>
        </div>
      </article>
    </main>
  )
}
