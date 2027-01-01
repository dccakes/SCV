import Link from 'next/link'
import { formatCoupleNames } from '~/app/utils/helpers'
import { SaveTheDateCalendar } from '~/components/website/save-the-date-calendar'
import { AureliaHeaderImage } from '~/templates/aurelia/components/media'
import { CoupleNames } from '~/templates/shared/couple-names'
import type { TemplateSurfaceProps } from '~/templates/types'
import { useInvitationLabels } from '~/templates/use-invitation-labels'

const headingFont = 'font-[family-name:var(--tpl-heading-font)]'

export function AureliaSaveTheDate({ weddingData, path }: Readonly<TemplateSurfaceProps>) {
  const { t, weddingEvent, dateLabel, rsvpLabel } = useInvitationLabels(weddingData)
  const venue = weddingEvent?.venue
  const copy = weddingData.saveTheDate
  const coupleNames = formatCoupleNames(weddingData)

  return (
    <main className='flex min-h-screen flex-col items-center justify-center gap-10 px-6 py-24 text-center'>
      <div
        aria-hidden
        className='absolute top-24 left-1/2 -z-10 h-72 w-72 -translate-x-1/2 rounded-full bg-gradient-to-br from-primary/15 to-accent/15 blur-3xl'
      />
      <AureliaHeaderImage url={weddingData.website.headerImageUrl} />
      <p className='text-[0.7rem] text-accent uppercase tracking-[0.45em]'>
        {copy?.eyebrow ?? t('templateTitle')}
      </p>
      <h1 className={`${headingFont} text-6xl text-foreground italic sm:text-7xl`}>
        <CoupleNames
          weddingData={weddingData}
          separatorClassName='mx-3 font-light text-primary not-italic'
        />
      </h1>
      <div className='flex items-center gap-4 text-muted-foreground'>
        <span className='h-px w-12 bg-border' />
        <span className='text-sm uppercase tracking-[0.3em]'>{dateLabel}</span>
        <span className='h-px w-12 bg-border' />
      </div>
      {venue ? <p className='text-foreground text-sm uppercase tracking-[0.3em]'>{venue}</p> : null}
      {weddingData.daysRemaining > 0 && (
        <p className='text-muted-foreground text-sm tracking-[0.2em]'>
          {t('countdown', { days: weddingData.daysRemaining })}
        </p>
      )}
      {copy?.message ? (
        <p className='max-w-xl whitespace-pre-line text-muted-foreground leading-8'>
          {copy.message}
        </p>
      ) : null}
      <p className='text-muted-foreground text-sm'>{copy?.footnote ?? t('footnote')}</p>
      <SaveTheDateCalendar
        coupleNames={coupleNames}
        events={weddingData.events}
        venue={venue}
        websiteUrl={weddingData.website.url}
      />
      <Link
        href={path}
        className='text-[0.72rem] text-primary uppercase tracking-[0.3em] underline-offset-4 hover:underline'
      >
        {t('visitWebsite')}
      </Link>
      {weddingData.website.isRsvpEnabled ? (
        <Link
          href={`${path}/rsvp`}
          className='text-[0.72rem] text-primary uppercase tracking-[0.3em] underline-offset-4 hover:underline'
        >
          {rsvpLabel}
        </Link>
      ) : null}
    </main>
  )
}
