import { useFormatter, useLocale, useTranslations } from 'next-intl'
import type { WeddingPageData } from '~/server/domains/website/website.types'
import { selectWeddingEvent } from '~/server/domains/wedding/wedding.rules'

export function useInvitationLabels(wedding: WeddingPageData) {
  const t = useTranslations('invite')
  const rsvp = useTranslations('rsvp')
  const locale = useLocale()
  const format = useFormatter()
  const weddingEvent = selectWeddingEvent(wedding.events)
  const date = weddingEvent?.date
  // The website's preformatted label is English. Format the date-only column
  // in UTC so Spanish guests see the same day as the calendar export.
  const dateLabel =
    locale === 'es' && date
      ? format.dateTime(date, { dateStyle: 'full', timeZone: 'UTC' })
      : (wedding.date?.standardFormat ?? t('datePending'))
  return { t, weddingEvent, dateLabel, rsvpLabel: rsvp('title') }
}
