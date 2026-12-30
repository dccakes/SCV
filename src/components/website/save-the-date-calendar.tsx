import { useTranslations } from 'next-intl'
import { AddToCalendarButtons } from '~/components/website/add-to-calendar-buttons'
import { buildSaveTheDateCalendarLinks } from '~/lib/website/calendar'

type SaveTheDateCalendarProps = {
  coupleNames: string
  events: ReadonlyArray<{ date: Date | null; venue: string | null }>
  websiteUrl?: string
}

export function SaveTheDateCalendar({
  coupleNames,
  events,
  websiteUrl,
}: Readonly<SaveTheDateCalendarProps>) {
  const t = useTranslations('invite')
  const description = t('calendarDescription', { coupleNames })
  const links = buildSaveTheDateCalendarLinks({
    title: t('calendarTitle', { coupleNames }),
    description: websiteUrl ? `${description} ${websiteUrl}` : description,
    location: events[0]?.venue ?? undefined,
    events,
  })

  return links ? <AddToCalendarButtons {...links} /> : null
}
