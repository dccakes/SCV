import { screen } from '@testing-library/react'
import { renderLocalized } from 'tests/unit/i18n/render-localized'
import Loading from '~/app/w/[websiteSubUrl]/loading'
import RsvpPageSkeleton from '~/app/w/[websiteSubUrl]/rsvp/loading'
import EventRsvpForm from '~/components/website/forms/steps/event-rsvp'
import RsvpNotAcceptingMessage from '~/components/website/rsvp-not-accepting-message'

const event = {
  id: 'ceremony',
  weddingId: 'wedding',
  name: 'Garden ceremony',
  date: new Date('2027-07-13T00:00:00Z'),
  startTime: '09:30',
  endTime: null,
  venue: null,
  attire: null,
  description: null,
  questions: [],
}

it('should keep the guest language while the pages load', () => {
  renderLocalized(
    <>
      <Loading />
      <RsvpPageSkeleton />
    </>,
    'es'
  )
  expect(screen.getByText('Cargando…')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Confirmar asistencia' })).toBeInTheDocument()
})

it.each([
  ['en', 'July 13, 2027 at 09:30'],
  ['es', '13 de julio de 2027 a las 09:30'],
] as const)('should display the RSVP date and time in %s', (locale, label) => {
  renderLocalized(<EventRsvpForm event={event} invitedGuests={[]} />, locale)
  expect(screen.getByText(label)).toBeInTheDocument()
  expect(screen.getByText(event.name)).toBeInTheDocument()
})

it('should explain in Spanish that RSVPs are closed', () => {
  renderLocalized(<RsvpNotAcceptingMessage basePath='/w/demo' />, 'es')
  expect(screen.getByText('Aún no puedes confirmar tu asistencia')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Volver al sitio de la boda' })).toHaveAttribute(
    'href',
    '/w/demo'
  )
})
