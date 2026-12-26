/**
 * Household Repository - Jest Manual Mock
 *
 * This mock is automatically used when jest.mock('~/server/domains/household/household.repository') is called.
 */

import type {
  Household,
  HouseholdSearchResult,
  HouseholdWithGuestsAndGifts,
} from '~/server/domains/household/household.types'

export const mockHousehold: Household = {
  id: 'household-123',
  weddingId: 'wedding-123',
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
  address1: '123 Main St',
  address2: 'Apt 4B',
  city: 'New York',
  state: 'NY',
  zipCode: '10001',
  country: 'USA',
  likelihoodOfAttending: null,
  notes: 'Family of the groom',
}

export const mockHouseholdWithGuestsAndGifts: HouseholdWithGuestsAndGifts = {
  ...mockHousehold,
  guests: [
    {
      id: 1,
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@example.com',
      phone: '+1234567890',
      householdId: 'household-123',
      weddingId: 'wedding-123',
      isPrimaryContact: true,
      isTagAlong: false,
      ageGroup: 'ADULT',
      createdAt: new Date('2024-01-01'),
      updatedAt: new Date('2024-01-01'),
      invitations: [
        {
          id: 'inv-123',
          guestId: 1,
          eventId: 'event-123',
          weddingId: 'wedding-123',
          rsvp: 'Attending',
          dietaryRestrictions: null,
          submittedBy: null,
          submittedAt: null,
          invitedAt: new Date('2024-01-01'),
          sentAt: null,
          createdAt: new Date('2024-01-01'),
          updatedAt: new Date('2024-01-01'),
        },
      ],
    },
    {
      id: 2,
      firstName: 'Jane',
      lastName: 'Doe',
      email: 'jane@example.com',
      phone: null,
      householdId: 'household-123',
      weddingId: 'wedding-123',
      isPrimaryContact: false,
      isTagAlong: false,
      ageGroup: 'ADULT',
      createdAt: new Date('2024-01-01'),
      updatedAt: new Date('2024-01-01'),
      invitations: [
        {
          id: 'inv-124',
          guestId: 2,
          eventId: 'event-123',
          weddingId: 'wedding-123',
          rsvp: 'Attending',
          dietaryRestrictions: null,
          submittedBy: null,
          submittedAt: null,
          invitedAt: new Date('2024-01-01'),
          sentAt: null,
          createdAt: new Date('2024-01-01'),
          updatedAt: new Date('2024-01-01'),
        },
      ],
    },
  ],
  gifts: [
    {
      householdId: 'household-123',
      eventId: 'event-123',
      description: 'Kitchen set',
      thankyou: false,
      thankYouSentAt: null,
      createdAt: new Date('2024-01-01'),
      updatedAt: new Date('2024-01-01'),
      event: { name: 'Wedding Day' },
    },
  ],
}

export const mockSearchResult: HouseholdSearchResult = {
  id: 'household-123',
  guests: mockHouseholdWithGuestsAndGifts.guests,
}

export const mockFindById = jest.fn()
export const mockFindByIdWithGuestsAndGifts = jest.fn()
export const mockFindByWeddingId = jest.fn()
export const mockFindByWeddingIdWithGuestsAndGifts = jest.fn()
export const mockCreate = jest.fn()
export const mockCreateWithGifts = jest.fn()
export const mockUpdate = jest.fn()
export const mockReplaceAddressInWedding = jest.fn()
export const mockFindForInviteCode = jest.fn()
export const mockSetInviteCode = jest.fn()
export const mockFindByInviteCode = jest.fn()
export const mockFindForRsvp = jest.fn()
export const mockFindInviteDetails = jest.fn()
export const mockDelete = jest.fn()
export const mockSearch = jest.fn()
export const mockExists = jest.fn()
export const mockBelongsToWedding = jest.fn()
export const mockCountByIdsInWedding = jest.fn()

export const HouseholdRepository = jest.fn().mockImplementation(() => ({
  findById: mockFindById,
  findByIdWithGuestsAndGifts: mockFindByIdWithGuestsAndGifts,
  findByWeddingId: mockFindByWeddingId,
  findByWeddingIdWithGuestsAndGifts: mockFindByWeddingIdWithGuestsAndGifts,
  create: mockCreate,
  createWithGifts: mockCreateWithGifts,
  update: mockUpdate,
  replaceAddressInWedding: mockReplaceAddressInWedding,
  findForInviteCode: mockFindForInviteCode,
  setInviteCode: mockSetInviteCode,
  findByInviteCode: mockFindByInviteCode,
  findForRsvp: mockFindForRsvp,
  findInviteDetails: mockFindInviteDetails,
  delete: mockDelete,
  search: mockSearch,
  exists: mockExists,
  belongsToWedding: mockBelongsToWedding,
  countByIdsInWedding: mockCountByIdsInWedding,
}))

// Helper to reset all mocks
export const resetMocks = (): void => {
  mockFindById.mockReset()
  mockFindByIdWithGuestsAndGifts.mockReset()
  mockFindByWeddingId.mockReset()
  mockFindByWeddingIdWithGuestsAndGifts.mockReset()
  mockCreate.mockReset()
  mockCreateWithGifts.mockReset()
  mockUpdate.mockReset()
  mockReplaceAddressInWedding.mockReset()
  mockFindForInviteCode.mockReset()
  mockSetInviteCode.mockReset()
  mockFindByInviteCode.mockReset()
  mockFindForRsvp.mockReset()
  mockFindInviteDetails.mockReset()
  mockDelete.mockReset()
  mockSearch.mockReset()
  mockExists.mockReset()
  mockBelongsToWedding.mockReset()
  mockCountByIdsInWedding.mockReset()
  HouseholdRepository.mockClear()
}
