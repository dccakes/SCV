/**
 * Tests for Dashboard Application Service
 *
 * This service aggregates data from multiple domains for the dashboard overview.
 * Tests verify correct data aggregation and transformation using mocked repositories.
 */

import { DashboardService } from '~/server/application/dashboard/dashboard.service'

// Mock all repositories
jest.mock('~/server/domains/household/household.repository')
jest.mock('~/server/domains/invitation/invitation.repository')
jest.mock('~/server/domains/milestone/milestone.repository')
jest.mock('~/server/domains/event/event.repository')
jest.mock('~/server/domains/user/user.repository')
jest.mock('~/server/domains/website/website.repository')
jest.mock('~/server/domains/guest/guest.repository')
jest.mock('~/server/domains/question/question.repository')
jest.mock('~/server/domains/task/task.repository')
jest.mock('~/server/domains/wedding/wedding.repository')

// @ts-expect-error - Importing mock functions from mocked module
// @ts-expect-error - Importing mock functions from mocked module
import {
  EventRepository,
  mockFindByWeddingIdWithQuestions,
  resetMocks as resetEventMocks,
} from '~/server/domains/event/event.repository'
// @ts-expect-error - Importing mock functions from mocked module
import {
  GuestRepository,
  mockCountByWeddingId,
  resetMocks as resetGuestMocks,
} from '~/server/domains/guest/guest.repository'
import {
  HouseholdRepository,
  mockFindByWeddingIdWithGuestsAndGifts,
  resetMocks as resetHouseholdMocks,
} from '~/server/domains/household/household.repository'
// @ts-expect-error - Importing mock functions from mocked module
import {
  InvitationRepository,
  mockFindByWeddingIdWithGuestTagAlong as mockInvitationFindByWeddingIdWithGuestTagAlong,
  resetMocks as resetInvitationMocks,
} from '~/server/domains/invitation/invitation.repository'
// @ts-expect-error - Importing mock functions from mocked module
import {
  MilestoneRepository,
  mockFindByWeddingIdWithEffectiveStatus,
  mockMilestoneWithEffectiveStatus,
  resetMocks as resetMilestoneMocks,
} from '~/server/domains/milestone/milestone.repository'
// @ts-expect-error - Importing mock functions from mocked module
import {
  mockFindMostRecentAnswerByQuestionId,
  QuestionRepository,
  resetMocks as resetQuestionMocks,
} from '~/server/domains/question/question.repository'
// @ts-expect-error - Importing mock functions from mocked module
import {
  mockFindPriorityQueueCandidates,
  mockTask,
  resetMocks as resetTaskMocks,
  TaskRepository,
} from '~/server/domains/task/task.repository'
// @ts-expect-error - Importing mock functions from mocked module
import {
  mockFindById as mockUserFindById,
  resetMocks as resetUserMocks,
  UserRepository,
} from '~/server/domains/user/user.repository'
// @ts-expect-error - Importing mock functions from mocked module
import {
  mockFindByWeddingIdWithQuestions as mockWebsiteFindByWeddingIdWithQuestions,
  resetMocks as resetWebsiteMocks,
  WebsiteRepository,
} from '~/server/domains/website/website.repository'
// @ts-expect-error - Importing mock functions from mocked module
import {
  mockFindById as mockWeddingFindById,
  resetMocks as resetWeddingMocks,
  WeddingRepository,
} from '~/server/domains/wedding/wedding.repository'

// Cast to jest.Mock for type safety
const mockHouseholdFindByWeddingIdWithGuestsAndGifts =
  mockFindByWeddingIdWithGuestsAndGifts as jest.Mock
const mockInvitationFindByWeddingIdFn = mockInvitationFindByWeddingIdWithGuestTagAlong as jest.Mock
const mockMilestoneFindByWeddingIdWithEffectiveStatusFn =
  mockFindByWeddingIdWithEffectiveStatus as jest.Mock
const mockEventFindByWeddingIdWithQuestionsFn = mockFindByWeddingIdWithQuestions as jest.Mock
const mockUserFindByIdFn = mockUserFindById as jest.Mock
const mockWebsiteFindByWeddingIdWithQuestionsFn =
  mockWebsiteFindByWeddingIdWithQuestions as jest.Mock
const mockGuestCountByWeddingIdFn = mockCountByWeddingId as jest.Mock
const mockQuestionFindMostRecentAnswerFn = mockFindMostRecentAnswerByQuestionId as jest.Mock
const mockTaskFindPriorityQueueCandidatesFn = mockFindPriorityQueueCandidates as jest.Mock
const mockWeddingFindByIdFn = mockWeddingFindById as jest.Mock

// Mock data
const mockUser = {
  id: 'user-123',
  email: 'test@example.com',
  groomFirstName: 'John',
  groomLastName: 'Smith',
  brideFirstName: 'Jane',
  brideLastName: 'Doe',
  name: 'John Smith',
  emailVerified: true,
  image: null,
  websiteUrl: null,
  createdAt: new Date(),
  updatedAt: new Date(),
}

const mockWebsite = {
  id: 'website-123',
  weddingId: 'wedding-123',
  url: 'https://example.com',
  subUrl: 'john-jane',
  isPasswordEnabled: false,
  password: null,
  coverPhotoUrl: null,
  isRsvpEnabled: true,
  createdAt: new Date(),
  updatedAt: new Date(),
  generalQuestions: [
    {
      id: 'question-gen-1',
      eventId: null,
      websiteId: 'website-123',
      text: 'Any dietary restrictions?',
      type: 'Text',
      isRequired: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      options: [],
      _count: { answers: 3 },
    },
  ],
}

const mockEvents = [
  {
    id: 'event-wedding',
    name: 'Wedding Day',
    date: new Date('2025-06-15'),
    startTime: '4:00 PM',
    endTime: '11:00 PM',
    venue: 'The Grand Ballroom',
    attire: 'Black Tie',
    description: 'Main wedding ceremony and reception',
    weddingId: 'wedding-123',
    collectRsvp: true,
    allowTagAlongs: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    questions: [
      {
        id: 'question-event-1',
        eventId: 'event-wedding',
        websiteId: null,
        text: 'Meal preference?',
        type: 'Option',
        isRequired: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        options: [
          {
            id: 'opt-1',
            questionId: 'question-event-1',
            text: 'Chicken',
            description: null,
            responseCount: 10,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
          {
            id: 'opt-2',
            questionId: 'question-event-1',
            text: 'Fish',
            description: null,
            responseCount: 5,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ],
        _count: { answers: 15 },
      },
    ],
  },
  {
    id: 'event-rehearsal',
    name: 'Rehearsal Dinner',
    date: new Date('2025-06-14'),
    startTime: '6:00 PM',
    endTime: '9:00 PM',
    venue: 'Italian Restaurant',
    attire: 'Cocktail',
    description: null,
    weddingId: 'wedding-123',
    collectRsvp: true,
    allowTagAlongs: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    questions: [],
  },
]

const mockHouseholds = [
  {
    id: 'household-1',
    weddingId: 'wedding-123',
    address1: '123 Main St',
    address2: null,
    city: 'New York',
    state: 'NY',
    zipCode: '10001',
    country: 'USA',
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    guests: [
      {
        id: 1,
        firstName: 'Bob',
        lastName: 'Smith',
        email: 'bob@example.com',
        phone: null,
        isPrimaryContact: true,
        householdId: 'household-1',
        weddingId: 'wedding-123',
        ageGroup: 'ADULT',
        createdAt: new Date(),
        updatedAt: new Date(),
        guestTagAssignments: [],
        invitations: [],
      },
      {
        id: 2,
        firstName: 'Alice',
        lastName: 'Smith',
        email: null,
        phone: null,
        isPrimaryContact: false,
        householdId: 'household-1',
        weddingId: 'wedding-123',
        ageGroup: 'ADULT',
        createdAt: new Date(),
        updatedAt: new Date(),
        guestTagAssignments: [],
        invitations: [],
      },
    ],
    gifts: [
      {
        householdId: 'household-1',
        eventId: 'event-wedding',
        description: 'Toaster',
        thankyou: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        event: { name: 'Wedding Day' },
      },
    ],
  },
  {
    id: 'household-2',
    weddingId: 'wedding-123',
    address1: '456 Oak Ave',
    address2: 'Suite 100',
    city: 'Los Angeles',
    state: 'CA',
    zipCode: '90001',
    country: 'USA',
    notes: 'Family friends',
    createdAt: new Date(),
    updatedAt: new Date(),
    guests: [
      {
        id: 3,
        firstName: 'Charlie',
        lastName: 'Brown',
        email: 'charlie@example.com',
        phone: null,
        isPrimaryContact: true,
        householdId: 'household-2',
        weddingId: 'wedding-123',
        ageGroup: 'ADULT',
        createdAt: new Date(),
        updatedAt: new Date(),
        guestTagAssignments: [],
        invitations: [],
      },
    ],
    gifts: [],
  },
]

const mockInvitations = [
  {
    id: 'inv-1',
    guestId: 1,
    eventId: 'event-wedding',
    weddingId: 'wedding-123',
    rsvp: 'Attending',
    dietaryRestrictions: null,
    submittedBy: null,
    submittedAt: null,
    invitedAt: new Date(),
    sentAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    guest: { isTagAlong: false },
  },
  {
    id: 'inv-2',
    guestId: 2,
    eventId: 'event-wedding',
    weddingId: 'wedding-123',
    rsvp: 'Attending',
    dietaryRestrictions: null,
    submittedBy: null,
    submittedAt: null,
    invitedAt: new Date(),
    sentAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    guest: { isTagAlong: false },
  },
  {
    id: 'inv-3',
    guestId: 3,
    eventId: 'event-wedding',
    weddingId: 'wedding-123',
    rsvp: 'Declined',
    dietaryRestrictions: null,
    submittedBy: null,
    submittedAt: null,
    invitedAt: new Date(),
    sentAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    guest: { isTagAlong: false },
  },
  {
    id: 'inv-4',
    guestId: 1,
    eventId: 'event-rehearsal',
    weddingId: 'wedding-123',
    rsvp: 'Invited',
    dietaryRestrictions: null,
    submittedBy: null,
    submittedAt: null,
    invitedAt: null,
    sentAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    guest: { isTagAlong: false },
  },
  {
    id: 'inv-5',
    guestId: 2,
    eventId: 'event-rehearsal',
    weddingId: 'wedding-123',
    rsvp: 'Not Invited',
    dietaryRestrictions: null,
    submittedBy: null,
    submittedAt: null,
    invitedAt: null,
    sentAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    guest: { isTagAlong: false },
  },
]

const mockAnswer = {
  questionId: 'question-gen-1',
  guestId: 1,
  guestFirstName: 'Bob',
  guestLastName: 'Smith',
  householdId: 'household-1',
  response: 'Vegetarian',
  createdAt: new Date(),
  updatedAt: new Date(),
}

const mockWedding = {
  id: 'wedding-123',
  groomFirstName: 'John',
  groomLastName: 'Smith',
  brideFirstName: 'Jane',
  brideLastName: 'Doe',
  nameOrder: 'BRIDE_FIRST',
  timeFormat: 'TWENTY_FOUR_HOUR',
  eventDate: new Date('2025-06-15'),
  createdAt: new Date(),
  updatedAt: new Date(),
}

describe('DashboardService', () => {
  let service: DashboardService

  beforeEach(() => {
    // Reset all mocks
    resetHouseholdMocks()
    resetInvitationMocks()
    resetEventMocks()
    resetUserMocks()
    resetWebsiteMocks()
    resetGuestMocks()
    resetQuestionMocks()
    resetTaskMocks()
    resetMilestoneMocks()
    resetWeddingMocks()

    // Create repository instances
    const householdRepo = new HouseholdRepository({} as never)
    const invitationRepo = new InvitationRepository({} as never)
    const eventRepo = new EventRepository({} as never)
    const userRepo = new UserRepository({} as never)
    const websiteRepo = new WebsiteRepository({} as never)
    const guestRepo = new GuestRepository({} as never)
    const questionRepo = new QuestionRepository({} as never)
    const weddingRepo = new WeddingRepository({} as never)
    const taskRepo = new TaskRepository({} as never)
    const milestoneRepo = new MilestoneRepository({} as never)

    // Setup default mock return values
    mockWeddingFindByIdFn.mockResolvedValue(mockWedding)
    mockHouseholdFindByWeddingIdWithGuestsAndGifts.mockResolvedValue(mockHouseholds)
    mockInvitationFindByWeddingIdFn.mockResolvedValue(mockInvitations)
    mockEventFindByWeddingIdWithQuestionsFn.mockResolvedValue(mockEvents)
    mockUserFindByIdFn.mockResolvedValue(mockUser)
    mockWebsiteFindByWeddingIdWithQuestionsFn.mockResolvedValue(mockWebsite)
    mockGuestCountByWeddingIdFn.mockResolvedValue(3)
    mockQuestionFindMostRecentAnswerFn.mockResolvedValue(mockAnswer)
    mockTaskFindPriorityQueueCandidatesFn.mockResolvedValue([
      {
        ...mockTask,
        id: 'task-overdue',
        title: 'Follow up with venue',
        dueDate: new Date('2025-06-10T00:00:00.000Z'),
        monthsBeforeWedding: 6,
      },
      {
        ...mockTask,
        id: 'task-upcoming',
        title: 'Order flowers',
        dueDate: null,
        monthsBeforeWedding: 0,
      },
    ])
    mockMilestoneFindByWeddingIdWithEffectiveStatusFn.mockResolvedValue([
      mockMilestoneWithEffectiveStatus,
    ])

    // Create service with injected repositories
    service = new DashboardService(
      householdRepo,
      invitationRepo,
      eventRepo,
      userRepo,
      websiteRepo,
      guestRepo,
      questionRepo,
      weddingRepo,
      taskRepo,
      milestoneRepo
    )
  })

  it('uses the provided active wedding scope instead of resolving by user id again', async () => {
    mockWeddingFindByIdFn.mockResolvedValue({
      id: 'wedding-scoped',
      organizationId: 'org-123',
      groomFirstName: 'John',
      groomLastName: 'Smith',
      brideFirstName: 'Jane',
      brideLastName: 'Doe',
      nameOrder: 'BRIDE_FIRST',
      timeFormat: 'TWENTY_FOUR_HOUR',
      enabledAddOns: [],
      selfFillToken: null,
      selfFillTokenGeneratedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    mockHouseholdFindByWeddingIdWithGuestsAndGifts.mockResolvedValue(mockHouseholds)
    mockInvitationFindByWeddingIdFn.mockResolvedValue([])
    mockEventFindByWeddingIdWithQuestionsFn.mockResolvedValue(mockEvents)
    mockUserFindByIdFn.mockResolvedValue(mockUser)
    mockWebsiteFindByWeddingIdWithQuestionsFn.mockResolvedValue(mockWebsite)
    mockGuestCountByWeddingIdFn.mockResolvedValue(2)
    mockQuestionFindMostRecentAnswerFn.mockResolvedValue(null)

    const householdRepo = new HouseholdRepository({})
    const invitationRepo = new InvitationRepository({})
    const eventRepo = new EventRepository({})
    const userRepo = new UserRepository({})
    const websiteRepo = new WebsiteRepository({})
    const guestRepo = new GuestRepository({})
    const questionRepo = new QuestionRepository({})
    const weddingRepo = new WeddingRepository({})
    const taskRepo = new TaskRepository({})
    const milestoneRepo = new MilestoneRepository({})
    const service = new DashboardService(
      householdRepo,
      invitationRepo,
      eventRepo,
      userRepo,
      websiteRepo,
      guestRepo,
      questionRepo,
      weddingRepo,
      taskRepo,
      milestoneRepo
    )

    const overview = await service.getOverviewForScopedWedding('user-123', 'wedding-scoped')
    expect(overview?.weddingId).toBe('wedding-scoped')

    expect(mockHouseholdFindByWeddingIdWithGuestsAndGifts).toHaveBeenCalledWith('wedding-scoped')
  })

  describe('getOverviewForScopedWedding', () => {
    const getOverview = () => service.getOverviewForScopedWedding('user-123', 'wedding-123')

    it('should return null when wedding not found', async () => {
      mockWeddingFindByIdFn.mockResolvedValue(null)

      const result = await getOverview()

      expect(result).toBeNull()
    })

    it('should return null when user not found', async () => {
      mockUserFindByIdFn.mockResolvedValue(null)

      const result = await getOverview()

      expect(result).toBeNull()
    })

    it('should return data even when website not found', async () => {
      mockWebsiteFindByWeddingIdWithQuestionsFn.mockResolvedValue(null)

      const result = await getOverview()

      // Should not be null - website is optional
      expect(result).not.toBeNull()
      expect(result?.weddingData).toBeDefined()
      expect(result?.weddingData.website).toBeUndefined()
    })

    it('should return complete dashboard data', async () => {
      const result = await getOverview()

      expect(result).not.toBeNull()
      expect(result?.weddingData).toBeDefined()
      expect(result?.totalGuests).toBe(3)
      expect(result?.totalEvents).toBe(2)
      expect(result?.tasksDueThisMonth).toBe(1)
      expect(result?.taskPriorityQueue.tasks).toHaveLength(2)
      expect(result?.milestones).toHaveLength(1)
      expect(result?.households).toHaveLength(2)
      expect(result?.events).toHaveLength(2)
    })

    it('should include wedding data with names', async () => {
      const result = await getOverview()

      expect(result?.weddingData.groomFirstName).toBe('John')
      expect(result?.weddingData.groomLastName).toBe('Smith')
      expect(result?.weddingData.brideFirstName).toBe('Jane')
      expect(result?.weddingData.brideLastName).toBe('Doe')
      expect(result?.weddingData.nameOrder).toBe('BRIDE_FIRST')
      expect(result?.weddingData.timeFormat).toBe('TWENTY_FOUR_HOUR')
    })

    it('should include formatted wedding date', async () => {
      const result = await getOverview()

      expect(result?.weddingData.date).toBeDefined()
      expect(result?.weddingData.date.standardFormat).toContain('Jun 15, 2025')
    })

    it('should calculate days remaining', async () => {
      const result = await getOverview()

      // Days remaining should be calculated (will vary based on current date)
      expect(result?.weddingData.daysRemaining).toBeDefined()
    })

    it('should not include the website password', async () => {
      const result = await getOverview()

      expect(result?.weddingData.website).toBeDefined()
      expect(result?.weddingData.website).not.toHaveProperty('password')
    })

    it('should include website with general questions', async () => {
      const result = await getOverview()

      expect(result?.weddingData.website).toBeDefined()
      expect(result?.weddingData.website.generalQuestions).toHaveLength(1)
      expect(result?.weddingData.website.generalQuestions[0]?.text).toBe(
        'Any dietary restrictions?'
      )
    })

    it('should include recent answers for questions', async () => {
      const result = await getOverview()

      const question = result?.weddingData.website.generalQuestions[0]
      expect(question?.recentAnswer).toBeDefined()
      expect(question?.recentAnswer?.response).toBe('Vegetarian')
    })

    it('should merge guest invitations into households', async () => {
      const result = await getOverview()

      const household1 = result?.households.find((h) => h.id === 'household-1')
      expect(household1?.guests[0]?.invitations).toBeDefined()
      expect(household1?.guests[0]?.invitations).toHaveLength(2) // 2 events
    })

    it('should calculate RSVP statistics for each event', async () => {
      const result = await getOverview()

      const weddingEvent = result?.events.find((e) => e.id === 'event-wedding')
      expect(weddingEvent?.guestResponses).toBeDefined()
      expect(weddingEvent?.guestResponses.attending).toBe(2)
      expect(weddingEvent?.guestResponses.declined).toBe(1)
    })

    it('should count invited guests correctly', async () => {
      const result = await getOverview()

      const rehearsalEvent = result?.events.find((e) => e.id === 'event-rehearsal')
      expect(rehearsalEvent?.guestResponses.invited).toBe(1)
      expect(rehearsalEvent?.guestResponses.notInvited).toBe(1)
    })

    it('should include event questions with recent answers', async () => {
      const result = await getOverview()

      const weddingEvent = result?.events.find((e) => e.id === 'event-wedding')
      expect(weddingEvent?.questions).toHaveLength(1)
      expect(weddingEvent?.questions[0]?.text).toBe('Meal preference?')
    })

    it('should call repositories with correct weddingId', async () => {
      await getOverview()

      expect(mockHouseholdFindByWeddingIdWithGuestsAndGifts).toHaveBeenCalledWith('wedding-123')
      expect(mockInvitationFindByWeddingIdFn).toHaveBeenCalledWith('wedding-123') // findByWeddingIdWithGuestTagAlong
      expect(mockEventFindByWeddingIdWithQuestionsFn).toHaveBeenCalledWith('wedding-123')
      expect(mockGuestCountByWeddingIdFn).toHaveBeenCalledWith('wedding-123', {
        excludeTagAlongs: true,
      })
      expect(mockTaskFindPriorityQueueCandidatesFn).toHaveBeenCalledWith('wedding-123')
      expect(mockMilestoneFindByWeddingIdWithEffectiveStatusFn).toHaveBeenCalledWith('wedding-123')
      expect(mockWebsiteFindByWeddingIdWithQuestionsFn).toHaveBeenCalledWith('wedding-123')
    })

    it('should handle missing wedding date gracefully', async () => {
      mockEventFindByWeddingIdWithQuestionsFn.mockResolvedValue([]) // No events at all

      const result = await getOverview()

      expect(result?.weddingData.date.standardFormat).toBeUndefined()
      expect(result?.weddingData.daysRemaining).toBe(-1)
    })

    it('should include wedding location from primary event', async () => {
      const result = await getOverview()

      expect(result?.weddingData.location).toBe('The Grand Ballroom')
    })

    it('should return null location when primary event has no venue', async () => {
      const eventsWithNoVenue = [{ ...mockEvents[0], venue: null }]
      mockEventFindByWeddingIdWithQuestionsFn.mockResolvedValue(eventsWithNoVenue)

      const result = await getOverview()

      expect(result?.weddingData.location).toBeNull()
    })

    it('should use the ceremony date and location even if dinner was created first', async () => {
      const customEvents = [
        { ...mockEvents[0], name: 'Dinner', date: new Date('2025-06-14') },
        { ...mockEvents[0], name: 'Ceremony', venue: 'Beach Resort' },
      ]
      mockEventFindByWeddingIdWithQuestionsFn.mockResolvedValue(customEvents)

      const result = await getOverview()

      expect(result?.weddingData.location).toBe('Beach Resort')
      expect(result?.weddingData.date.numberFormat).toBe('06.15.2025')
      expect(result?.weddingData.date.standardFormat).toContain('Jun 15, 2025')
    })

    it('should handle empty households', async () => {
      mockHouseholdFindByWeddingIdWithGuestsAndGifts.mockResolvedValue([])
      mockGuestCountByWeddingIdFn.mockResolvedValue(0)

      const result = await getOverview()

      expect(result?.households).toEqual([])
      expect(result?.totalGuests).toBe(0)
    })

    it('should handle empty events', async () => {
      mockEventFindByWeddingIdWithQuestionsFn.mockResolvedValue([])

      const result = await getOverview()

      expect(result?.events).toEqual([])
      expect(result?.totalEvents).toBe(0)
    })

    it('should map guestTagAssignments to guestTags for each guest', async () => {
      const tagId = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'
      mockHouseholdFindByWeddingIdWithGuestsAndGifts.mockResolvedValue([
        {
          ...mockHouseholds[0],
          guests: [
            {
              ...mockHouseholds[0].guests[0],
              guestTagAssignments: [{ guestTagId: tagId }],
            },
          ],
        },
      ])

      const result = await getOverview()

      expect(result?.households[0]?.guests[0]?.guestTags).toEqual([{ tagId }])
    })

    it('should return empty guestTags array when guest has no tag assignments', async () => {
      // Default mock has guestTagAssignments: []
      const result = await getOverview()

      expect(result?.households[0]?.guests[0]?.guestTags).toEqual([])
    })

    it('should map multiple tag assignments to guestTags', async () => {
      const tagId1 = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'
      const tagId2 = 'b2c3d4e5-f6a7-8901-bcde-f12345678901'
      mockHouseholdFindByWeddingIdWithGuestsAndGifts.mockResolvedValue([
        {
          ...mockHouseholds[0],
          guests: [
            {
              ...mockHouseholds[0].guests[0],
              guestTagAssignments: [{ guestTagId: tagId1 }, { guestTagId: tagId2 }],
            },
          ],
        },
      ])

      const result = await getOverview()

      expect(result?.households[0]?.guests[0]?.guestTags).toEqual([
        { tagId: tagId1 },
        { tagId: tagId2 },
      ])
    })

    it('should map guestTagAssignments independently per guest', async () => {
      const tagId = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'
      mockHouseholdFindByWeddingIdWithGuestsAndGifts.mockResolvedValue([
        {
          ...mockHouseholds[0],
          guests: [
            {
              ...mockHouseholds[0].guests[0],
              guestTagAssignments: [{ guestTagId: tagId }],
            },
            {
              ...mockHouseholds[0].guests[1],
              guestTagAssignments: [],
            },
          ],
        },
      ])

      const result = await getOverview()

      expect(result?.households[0]?.guests[0]?.guestTags).toEqual([{ tagId }])
      expect(result?.households[0]?.guests[1]?.guestTags).toEqual([])
    })
  })
})
