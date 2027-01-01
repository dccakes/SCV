import Link from 'next/link'
import { formatCoupleNames } from '~/app/utils/helpers'
import { SaveTheDateCalendar } from '~/components/website/save-the-date-calendar'
import { CoupleNames } from '~/templates/shared/couple-names'
import type { TemplateSurfaceProps } from '~/templates/types'
import { useInvitationLabels } from '~/templates/use-invitation-labels'
import { HeroBackground } from '~/templates/voyage/components/media'
import {
  bodyFont,
  Eyebrow,
  GhostButtonOnDark,
  GoldRule,
  headingFont,
  labelFont,
} from '~/templates/voyage/components/primitives'

export function VoyageSaveTheDate({ weddingData, path }: Readonly<TemplateSurfaceProps>) {
  const { t, weddingEvent, dateLabel, rsvpLabel } = useInvitationLabels(weddingData)
  const { website } = weddingData
  const heroUrl = website.headerImageUrl ?? website.coverPhotoUrl ?? null
  const venue = weddingEvent?.venue ?? null
  const copy = weddingData.saveTheDate
  const coupleNames = formatCoupleNames(weddingData)

  return (
    <main className='w-full'>
      <HeroBackground url={heroUrl}>
        <div className='mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center gap-8 px-6 py-24 text-center text-[#F7F3EC]'>
          <Eyebrow className='text-[#D3BD8A]'>{copy?.eyebrow ?? t('templateTitle')}</Eyebrow>
          <h1 className={`${headingFont} font-light text-5xl italic sm:text-7xl`}>
            <CoupleNames
              weddingData={weddingData}
              separatorClassName='mx-3 text-[#D1B879] not-italic'
            />
          </h1>
          <GoldRule className='bg-[#D3BD8A]/70' />
          <p
            className={`${labelFont} text-[#F7F3EC]/90 text-[0.72rem] uppercase tracking-[0.32em]`}
          >
            {dateLabel}
          </p>
          {venue ? (
            <p
              className={`${labelFont} text-[#F7F3EC]/70 text-[0.66rem] uppercase tracking-[0.26em]`}
            >
              {venue}
            </p>
          ) : null}
          {weddingData.daysRemaining > 0 ? (
            <p className={`${bodyFont} text-[#F7F3EC]/70`}>
              {t('countdown', { days: weddingData.daysRemaining })}
            </p>
          ) : null}
          {copy?.message ? (
            <p className={`${bodyFont} max-w-xl whitespace-pre-line text-[#F7F3EC]/85 leading-8`}>
              {copy.message}
            </p>
          ) : null}
          <p className={`${bodyFont} text-[#F7F3EC]/70 italic`}>
            {copy?.footnote ?? t('footnote')}
          </p>
          <SaveTheDateCalendar
            coupleNames={coupleNames}
            events={weddingData.events}
            venue={venue}
            websiteUrl={weddingData.website.url}
          />
          <div className='pt-2'>
            <GhostButtonOnDark href={path}>{t('visitWebsite')}</GhostButtonOnDark>
          </div>
          {website.isRsvpEnabled ? (
            <Link
              href={`${path}/rsvp`}
              className={`${labelFont} text-[#D3BD8A] text-[0.66rem] uppercase tracking-[0.28em] underline-offset-4 hover:underline`}
            >
              {rsvpLabel}
            </Link>
          ) : null}
        </div>
      </HeroBackground>
    </main>
  )
}
