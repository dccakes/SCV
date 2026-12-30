import { screen } from '@testing-library/react'
import { createTranslator } from 'next-intl'
import { messages, renderLocalized as render } from 'tests/unit/i18n/render-localized'
import {
  Headers as UndiciHeaders,
  Request as UndiciRequest,
  Response as UndiciResponse,
} from 'undici'

Object.assign(globalThis, {
  Headers: UndiciHeaders,
  Request: UndiciRequest,
  Response: UndiciResponse,
})

const mockCookieGet = jest.fn()
const mockRedirect = jest.fn()
const mockGetInviteData = jest.fn()
const mockUpdateHouseholdDetails = jest.fn()
const mockGetPublicWeddingSummary = jest.fn()

jest.mock('next/headers', () => ({
  cookies: () =>
    Promise.resolve({
      get: mockCookieGet,
    }),
}))

jest.mock('next/navigation', () => ({
  redirect: (url: string) => mockRedirect(url),
}))

jest.mock('~/server/application/household-invite', () => ({
  householdInviteService: {
    getInviteData: (...args: unknown[]) => mockGetInviteData(...args),
    updateHouseholdDetails: (...args: unknown[]) => mockUpdateHouseholdDetails(...args),
    getPublicWeddingSummary: (...args: unknown[]) => mockGetPublicWeddingSummary(...args),
  },
}))

let mockLocale: 'en' | 'es' = 'en'
jest.mock('next-intl/server', () => ({
  getLocale: async () => mockLocale,
  getTranslations: async (namespace: keyof typeof messages.en) =>
    createTranslator({ locale: mockLocale, messages: messages[mockLocale], namespace }),
}))

jest.mock('~/components/website/household-invite/invalid-household-invite', () => ({
  InvalidHouseholdInvite: jest.fn().mockReturnValue(
    <div>
      <p>We could not open this invitation.</p>
      <p>
        This invite link may be expired, mistyped, or opened without the original household link.
        Please use the save-the-date link you received, or ask the couple for a new one.
      </p>
    </div>
  ),
}))

const inviteData = {
  weddingId: 'wedding-123',
  isRsvpEnabled: true,
  expiresAt: new Date('2027-06-18T12:00:00.000Z'),
  wedding: {
    groomFirstName: 'Harry',
    groomLastName: 'Potter',
    brideFirstName: 'Hermione',
    brideLastName: 'Granger',
    date: new Date('2027-05-30T12:00:00.000Z'),
    venue: 'Hogsmeade, Scotland',
  },
  events: [
    { name: 'Ceremony', date: new Date('2027-05-30T00:00:00.000Z'), venue: 'Hacienda' },
    { name: 'Brunch', date: new Date('2027-05-31T00:00:00.000Z'), venue: null },
  ],
  household: {
    id: 'household-123',
    address1: '123 Main St',
    address2: null,
    city: 'Puebla',
    state: 'Puebla',
    zipCode: '72000',
    country: 'Mexico',
  },
  guests: [
    {
      id: 1,
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'ada@example.com',
      phone: null,
      isTagAlong: false,
    },
  ],
}

describe('household invite pages', () => {
  beforeEach(() => {
    mockLocale = 'en'
    mockCookieGet.mockReset()
    mockRedirect.mockReset()
    mockGetInviteData.mockReset()
    mockUpdateHouseholdDetails.mockReset()
    mockGetPublicWeddingSummary.mockReset()
    jest.useFakeTimers().setSystemTime(new Date('2026-06-18T12:00:00.000Z'))

    // Skip the EnvelopeReveal intro so these tests assert the underlying page
    // content deterministically (the intro is covered by envelope-reveal.test).
    // A reduced-motion guest sees the card immediately without the animated
    // envelope, which otherwise renders the couple names a second time.
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: jest.fn().mockImplementation((query: string) => ({
        matches: query === '(prefers-reduced-motion: reduce)',
        media: query,
        onchange: null,
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        addListener: jest.fn(),
        removeListener: jest.fn(),
        dispatchEvent: jest.fn(),
      })),
    })
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it('validates the code route, sets a code-matched household invite cookie, and redirects', async () => {
    mockGetInviteData.mockResolvedValue(inviteData)
    const { GET } = await import('~/app/w/[websiteSubUrl]/save-the-date/[code]/route')

    const response = await GET(
      new Request('https://example.com/w/harry-and-hermione/save-the-date/code'),
      {
        params: Promise.resolve({
          websiteSubUrl: 'harry-and-hermione',
          code: 'ab-4f9k2c',
        }),
      }
    )

    expect(mockGetInviteData).toHaveBeenCalledWith('harry-and-hermione', 'ab-4f9k2c')
    expect(response.status).toBe(307)
    expect(response.headers.get('location')).toBe(
      'https://example.com/w/harry-and-hermione/save-the-date'
    )
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow')
    expect(response.headers.get('set-cookie')).toEqual(
      expect.stringContaining('household_invite_harry-and-hermione=ab-4f9k2c')
    )
    expect(response.headers.get('set-cookie')).toEqual(expect.stringContaining('Max-Age=31536000'))
    // Scoped to `/w/<slug>` so the same cookie is sent on the website routes,
    // letting recognised guests skip the password prompt.
    expect(response.headers.get('set-cookie')).toEqual(
      expect.stringContaining('Path=/w/harry-and-hermione;')
    )
  })

  it('renders the authenticated save-the-date page with household names and wedding details', async () => {
    mockCookieGet.mockReturnValue({ value: 'cookie-code' })
    mockGetInviteData.mockResolvedValue(inviteData)
    const InvitePage = (await import('~/app/w/[websiteSubUrl]/save-the-date/page')).default

    render(
      await InvitePage({
        params: Promise.resolve({ websiteSubUrl: 'harry-and-hermione' }),
        searchParams: Promise.resolve({ updated: '1' }),
      })
    )

    expect(screen.getByText('Save the date')).toBeInTheDocument()
    // Date and location are inherited from the wedding's events, not hardcoded:
    // the two events span May 30–31, and the first event's venue is the location.
    expect(screen.getByText('May 30, 2027 – May 31, 2027')).toBeInTheDocument()
    expect(screen.getByText('Hacienda')).toBeInTheDocument()
    expect(screen.getByText('Hermione & Harry')).toBeInTheDocument()
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument()
    // No tag-along guests in this household, so the "joining the trip" callout is absent.
    expect(screen.queryByText(/joining the trip/i)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /update our details/i })).toHaveAttribute(
      'href',
      '/w/harry-and-hermione/save-the-date/update'
    )
    expect(screen.getByRole('link', { name: /send rsvp/i })).toHaveAttribute(
      'href',
      '/w/harry-and-hermione/rsvp'
    )
    expect(screen.getByRole('link', { name: /view our website/i })).toHaveAttribute(
      'href',
      '/w/harry-and-hermione'
    )
    expect(screen.getByText('Your details were updated.')).toBeInTheDocument()

    // Calendar buttons span the day of the first event through the day of the
    // last (the all-day end is exclusive, so May 30 → Jun 01).
    const googleLink = screen.getByRole('link', { name: /google calendar/i })
    expect(googleLink).toHaveAttribute('href', expect.stringContaining('dates=20270530%2F20270601'))
    expect(screen.getByRole('link', { name: /outlook/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /download \.ics file/i })).toBeInTheDocument()
  })

  it.each([
    ['BRIDE_FIRST', 'Boda de Hermione & Harry'],
    ['GROOM_FIRST', 'Boda de Harry & Hermione'],
  ] as const)('should preserve the venue and %s order in Spanish calendar entries', async (nameOrder, title) => {
    mockLocale = 'es'
    mockCookieGet.mockReturnValue({ value: 'cookie-code' })
    mockGetInviteData.mockResolvedValue({
      ...inviteData,
      wedding: { ...inviteData.wedding, nameOrder },
    })
    const InvitePage = (await import('~/app/w/[websiteSubUrl]/save-the-date/page')).default
    render(
      await InvitePage({ params: Promise.resolve({ websiteSubUrl: 'harry-and-hermione' }) }),
      mockLocale
    )

    expect(screen.getByRole('button', { name: 'Descargar archivo .ics' })).toBeInTheDocument()
    expect(screen.getByText(/Descarga el archivo .ics.*Calendario de Apple/)).toBeInTheDocument()
    const google = new URL(
      screen.getByRole<HTMLAnchorElement>('link', { name: 'Google Calendar' }).href
    )
    expect(google.searchParams.get('text')).toBe(title)
    expect(google.searchParams.get('details')).toContain('Reserva la fecha')
    expect(google.searchParams.get('location')).toBe('Hacienda')
    const outlook = new URL(screen.getByRole<HTMLAnchorElement>('link', { name: 'Outlook' }).href)
    expect(outlook.searchParams.get('subject')).toBe(google.searchParams.get('text'))
    expect(outlook.searchParams.get('body')).toBe(google.searchParams.get('details'))
  })

  it('should show the Spanish invitation preview and household update form', async () => {
    mockLocale = 'es'
    mockCookieGet.mockReturnValue({ value: 'cookie-code' })
    mockGetInviteData.mockResolvedValue(inviteData)
    mockGetPublicWeddingSummary.mockResolvedValue(inviteData.wedding)
    const params = Promise.resolve({ websiteSubUrl: 'harry-and-hermione' })
    const { generateMetadata } = await import('~/app/w/[websiteSubUrl]/save-the-date/page')
    const metadata = await generateMetadata({ params })
    expect(metadata.title).toContain('Reserva la fecha')
    expect(metadata.description).toContain('30 de mayo de 2027')
    const UpdatePage = (await import('~/app/w/[websiteSubUrl]/save-the-date/update/page')).default
    render(
      await UpdatePage({ params, searchParams: Promise.resolve({ error: 'save' }) }),
      mockLocale
    )
    expect(screen.getByRole('heading', { name: 'Actualizar nuestros datos' })).toBeInTheDocument()
    expect(screen.getByText(/No pudimos guardar/)).toBeInTheDocument()
  })

  it('does not render the RSVP link when RSVP is disabled', async () => {
    mockCookieGet.mockReturnValue({ value: 'cookie-code' })
    mockGetInviteData.mockResolvedValue({ ...inviteData, isRsvpEnabled: false })
    const InvitePage = (await import('~/app/w/[websiteSubUrl]/save-the-date/page')).default

    render(
      await InvitePage({
        params: Promise.resolve({ websiteSubUrl: 'harry-and-hermione' }),
        searchParams: Promise.resolve({}),
      })
    )

    expect(screen.queryByRole('link', { name: /send rsvp/i })).not.toBeInTheDocument()
  })

  it('themes the invite card with the chosen template and the couple’s Save the Date copy', async () => {
    mockCookieGet.mockReturnValue({ value: 'cookie-token' })
    mockGetInviteData.mockResolvedValue({
      ...inviteData,
      templateId: 'aurelia',
      saveTheDate: {
        eyebrow: "You're Invited",
        message: 'Join us in Puebla for the celebration.',
      },
    })
    const InvitePage = (await import('~/app/w/[websiteSubUrl]/save-the-date/page')).default

    const { container } = render(
      await InvitePage({
        params: Promise.resolve({ websiteSubUrl: 'harry-and-hermione' }),
        searchParams: Promise.resolve({}),
      })
    )

    // The card is wrapped in the couple's selected template theme so its colours
    // and fonts track the public website surfaces.
    expect(container.querySelector('[data-wedding-template="aurelia"]')).toBeInTheDocument()
    // The customisable Save the Date copy flows into the invite instead of the defaults.
    expect(screen.getByText("You're Invited")).toBeInTheDocument()
    expect(screen.getByText('Join us in Puebla for the celebration.')).toBeInTheDocument()
    expect(screen.queryByText('Save the date')).not.toBeInTheDocument()
  })

  it('falls back to the default template and copy when none are customised', async () => {
    mockCookieGet.mockReturnValue({ value: 'cookie-token' })
    mockGetInviteData.mockResolvedValue({ ...inviteData, templateId: null })
    const InvitePage = (await import('~/app/w/[websiteSubUrl]/save-the-date/page')).default

    const { container } = render(
      await InvitePage({
        params: Promise.resolve({ websiteSubUrl: 'harry-and-hermione' }),
        searchParams: Promise.resolve({}),
      })
    )

    // Unknown/null template resolves to the default (classic) theme.
    expect(container.querySelector('[data-wedding-template="classic"]')).toBeInTheDocument()
    expect(screen.getByText('Save the date')).toBeInTheDocument()
  })

  it('builds save-the-date open graph metadata from the wedding date and venue', async () => {
    mockGetPublicWeddingSummary.mockResolvedValue({
      groomFirstName: 'Ronald',
      brideFirstName: 'Ginny',
      date: new Date('2027-05-30T12:00:00.000Z'),
      venue: 'Hogsmeade, Scotland',
    })
    const { generateMetadata } = await import('~/app/w/[websiteSubUrl]/save-the-date/page')

    const metadata = await generateMetadata({
      params: Promise.resolve({ websiteSubUrl: 'ronald-and-ginny' }),
    })

    expect(mockGetPublicWeddingSummary).toHaveBeenCalledWith('ronald-and-ginny')
    const expectedTitle = "Save the Date — Ginny & Ronald's Wedding"
    expect(metadata.title).toBe(expectedTitle)
    expect(metadata.openGraph?.title).toBe(expectedTitle)
    expect(metadata.twitter?.title).toBe(expectedTitle)
    expect(metadata.openGraph?.description).toContain('May 30, 2027')
    expect(metadata.openGraph?.description).toContain('Hogsmeade, Scotland')
    expect(metadata.robots).toEqual({ index: false, follow: false })
  })

  it('omits the date and venue from metadata when the wedding has neither yet', async () => {
    mockGetPublicWeddingSummary.mockResolvedValue({
      groomFirstName: 'Ronald',
      brideFirstName: 'Ginny',
      date: null,
      venue: null,
    })
    const { generateMetadata } = await import('~/app/w/[websiteSubUrl]/save-the-date/page')

    const metadata = await generateMetadata({
      params: Promise.resolve({ websiteSubUrl: 'ronald-and-ginny' }),
    })

    expect(metadata.title).toBe("Save the Date — Ginny & Ronald's Wedding")
    expect(metadata.openGraph?.description).toBe(
      'Ginny & Ronald are getting married. Open your household save the date to confirm your details.'
    )
  })

  it('falls back to noindex-only metadata when the slug has no wedding', async () => {
    mockGetPublicWeddingSummary.mockResolvedValue(null)
    const { generateMetadata } = await import('~/app/w/[websiteSubUrl]/save-the-date/page')

    const metadata = await generateMetadata({
      params: Promise.resolve({ websiteSubUrl: 'unknown-slug' }),
    })

    expect(metadata.title).toBeUndefined()
    expect(metadata.openGraph).toBeUndefined()
    expect(metadata.robots).toEqual({ index: false, follow: false })
  })

  it('renders a guest-friendly invalid invite page without a valid household cookie', async () => {
    mockCookieGet.mockReturnValue(undefined)
    mockGetInviteData.mockResolvedValue(null)
    const InvitePage = (await import('~/app/w/[websiteSubUrl]/save-the-date/page')).default

    render(
      await InvitePage({
        params: Promise.resolve({ websiteSubUrl: 'harry-and-hermione' }),
        searchParams: Promise.resolve({ invalid: '1' }),
      })
    )

    expect(screen.getByText('We could not open this invitation.')).toBeInTheDocument()
    expect(screen.getByText(/ask the couple for a new one/i)).toBeInTheDocument()
  })
})
