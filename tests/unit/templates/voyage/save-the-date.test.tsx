import { screen } from '@testing-library/react'
import { renderLocalized } from 'tests/unit/i18n/render-localized'
import { VoyageSaveTheDate } from '~/templates/voyage/components/save-the-date'

describe('VoyageSaveTheDate', () => {
  it('uses the configured couple-name order in calendar details', () => {
    const weddingData = {
      nameOrder: 'GROOM_FIRST',
      groomFirstName: 'Alex',
      brideFirstName: 'Jordan',
      date: { standardFormat: 'June 12, 2027' },
      daysRemaining: 0,
      events: [{ date: new Date('2027-06-12T00:00:00Z'), venue: 'Garden' }],
      website: {
        headerImageUrl: null,
        coverPhotoUrl: null,
        url: 'https://example.com/w/alex-jordan',
        isRsvpEnabled: false,
      },
    }

    renderLocalized(<VoyageSaveTheDate weddingData={weddingData as never} path='/w/alex-jordan' />)

    const google = new URL(
      screen.getByRole<HTMLAnchorElement>('link', { name: 'Google Calendar' }).href
    )
    expect(google.searchParams.get('text')).toBe('Alex & Jordan Wedding')
    expect(google.searchParams.get('details')).toBe(
      'Save the date for the wedding of Alex & Jordan! Formal invitation to follow. https://example.com/w/alex-jordan'
    )
  })
})
