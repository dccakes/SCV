import { screen } from '@testing-library/react'
import { renderLocalized as render } from 'tests/unit/i18n/render-localized'
import { AureliaInvitation } from '~/templates/aurelia/components/invitation'
import { AureliaSaveTheDate } from '~/templates/aurelia/components/save-the-date'
import { ClassicInvitation } from '~/templates/classic/components/invitation'
import { ClassicSaveTheDate } from '~/templates/classic/components/save-the-date'
import { VoyageInvitation } from '~/templates/voyage/components/invitation'
import { VoyageSaveTheDate } from '~/templates/voyage/components/save-the-date'

// Minimal wedding data; null image urls keep next/image out of the render.
const baseWedding = {
  groomFirstName: 'John',
  groomLastName: 'Doe',
  brideFirstName: 'Jane',
  brideLastName: 'Smith',
  date: { standardFormat: 'May 30, 2027', numberFormat: '5/30/2027' },
  daysRemaining: 100,
  events: [],
  sections: [],
  website: {
    headerImageUrl: null,
    coverPhotoUrl: null,
    isRsvpEnabled: false,
    coupleImageUrls: [],
    introText: '',
  },
}

const datedWedding = {
  ...baseWedding,
  website: { ...baseWedding.website, url: 'https://example.com/w/x', isRsvpEnabled: true },
  events: [
    { name: 'Welcome Dinner', date: new Date('2027-05-29'), venue: 'Terrace' },
    { name: 'Ceremony', date: new Date('2027-05-30'), venue: 'Garden' },
  ],
}

const saveTheDateComponents = [
  ['Classic', ClassicSaveTheDate],
  ['Aurelia', AureliaSaveTheDate],
  ['Voyage', VoyageSaveTheDate],
] as const

describe.each(saveTheDateComponents)('%s Save the Date copy', (_name, Component) => {
  it('should translate the calendar, date and default wording for Spanish guests', () => {
    render(<Component path='/w/x' weddingData={datedWedding as never} />, 'es')
    expect(screen.getByText('Reserva la fecha')).toBeInTheDocument()
    expect(screen.getByText(/30 de mayo de 2027/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Descargar archivo .ics' })).toBeInTheDocument()
    const google = new URL(
      screen.getByRole<HTMLAnchorElement>('link', { name: 'Google Calendar' }).href
    )
    expect(google.searchParams.get('location')).toBe('Garden')
    expect(google.searchParams.get('dates')).toBe('20270529/20270531')
    expect(google.searchParams.get('text')).toBe('Boda de Jane & John')
    expect(google.searchParams.get('details')).toContain('https://example.com/w/x')
    expect(screen.getByRole('link', { name: 'Confirmar asistencia' })).toHaveAttribute(
      'href',
      '/w/x/rsvp'
    )
  })

  it('renders the couple-provided wording when present', () => {
    render(
      <Component
        path='/w/x'
        weddingData={
          {
            ...baseWedding,
            saveTheDate: {
              eyebrow: 'Mark Your Calendar',
              message: 'Come celebrate with us in Puebla.',
              footnote: 'A formal invite will follow soon.',
            },
          } as never
        }
      />
    )

    expect(screen.getByText('Mark Your Calendar')).toBeInTheDocument()
    expect(screen.getByText('Come celebrate with us in Puebla.')).toBeInTheDocument()
    expect(screen.getByText('A formal invite will follow soon.')).toBeInTheDocument()
  })

  it('falls back to the template default wording when no copy is set', () => {
    render(<Component path='/w/x' weddingData={baseWedding as never} />)

    expect(screen.getByText('Save the Date')).toBeInTheDocument()
    expect(screen.getByText('Formal invitation to follow.')).toBeInTheDocument()
  })
})

const invitationComponents = [
  ['Classic', ClassicInvitation],
  ['Aurelia', AureliaInvitation],
  ['Voyage', VoyageInvitation],
] as const

describe.each(invitationComponents)('%s Invitation copy', (_name, Component) => {
  it('should translate the invitation while keeping the couple’s message', () => {
    const weddingData = { ...datedWedding, invitation: { message: 'Black tie optional.' } }
    render(<Component path='/w/x' weddingData={weddingData as never} />, 'es')
    expect(screen.getByText('Junto con sus familias')).toBeInTheDocument()
    expect(screen.getByText('Black tie optional.')).toBeInTheDocument()
    expect(screen.getByText(/30 de mayo de 2027/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Confirmar asistencia' })).toBeInTheDocument()
  })

  it('shows one date and the time and venue of Wedding Day even after an earlier event', () => {
    const weddingData = {
      ...baseWedding,
      events: [
        {
          name: 'Welcome Dinner',
          date: new Date('2027-05-29'),
          startTime: '17:00',
          venue: 'Ballroom',
        },
        {
          name: 'Wedding Day',
          date: new Date('2027-05-30'),
          startTime: '14:00',
          venue: 'Garden',
        },
      ],
    }

    render(<Component path='/w/x' weddingData={weddingData as never} />)

    expect(screen.getByText('May 30, 2027')).toBeInTheDocument()
    expect(screen.getByText(/14:00/)).toBeInTheDocument()
    expect(screen.getByText('Garden')).toBeInTheDocument()
    expect(screen.queryByText(/May 29|17:00|Ballroom/)).not.toBeInTheDocument()
  })

  it('renders the couple-provided wording when present', () => {
    render(
      <Component
        path='/w/x'
        weddingData={
          {
            ...baseWedding,
            invitation: {
              preface: 'With joyful hearts',
              invitationLine: 'invite you to celebrate',
              message: 'Black tie optional.',
            },
          } as never
        }
      />
    )

    expect(screen.getByText('With joyful hearts')).toBeInTheDocument()
    expect(screen.getByText('invite you to celebrate')).toBeInTheDocument()
    expect(screen.getByText('Black tie optional.')).toBeInTheDocument()
  })

  it('falls back to the template default wording when no copy is set', () => {
    render(<Component path='/w/x' weddingData={baseWedding as never} />)

    expect(screen.getByText('Together with their families')).toBeInTheDocument()
    expect(screen.getByText('request the pleasure of your company')).toBeInTheDocument()
  })
})
