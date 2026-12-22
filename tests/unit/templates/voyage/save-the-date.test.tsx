import { render } from '@testing-library/react'
import { buildSaveTheDateCalendarLinks } from '~/lib/website/calendar'
import { VoyageSaveTheDate } from '~/templates/voyage/components/save-the-date'

jest.mock('~/lib/website/calendar', () => ({
  buildSaveTheDateCalendarLinks: jest.fn(() => null),
}))

const mockBuildSaveTheDateCalendarLinks = jest.mocked(buildSaveTheDateCalendarLinks)

describe('VoyageSaveTheDate', () => {
  beforeEach(() => {
    mockBuildSaveTheDateCalendarLinks.mockClear()
  })

  it('uses the configured couple-name order in calendar details', () => {
    const weddingData = {
      nameOrder: 'GROOM_FIRST',
      groomFirstName: 'Alex',
      brideFirstName: 'Jordan',
      date: { standardFormat: 'June 12, 2027' },
      daysRemaining: 0,
      events: [],
      website: {
        headerImageUrl: null,
        coverPhotoUrl: null,
        url: 'https://example.com/w/alex-jordan',
        isRsvpEnabled: false,
      },
    }

    render(<VoyageSaveTheDate weddingData={weddingData as never} path='/w/alex-jordan' />)

    expect(mockBuildSaveTheDateCalendarLinks).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Alex & Jordan Wedding',
        description:
          'Save the date for the wedding of Alex & Jordan! Formal invitation to follow. https://example.com/w/alex-jordan',
      })
    )
  })
})
