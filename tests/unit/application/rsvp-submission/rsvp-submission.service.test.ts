/**
 * Tests for RSVP Submission Application Service
 */

import { TRPCError } from '@trpc/server'

jest.mock('~/server/authz/permission-checker', () => ({
  requirePermission: jest.fn(),
}))

jest.mock('~/server/domains/invitation/invitation.repository')
jest.mock('~/server/domains/question/question.repository')
jest.mock('~/server/domains/guest/guest.repository')
jest.mock('~/server/domains/household/household.repository')
jest.mock('~/server/domains/website/website.repository')
jest.mock('~/server/domains/wedding/wedding.repository')

import { RsvpSubmissionService } from '~/server/application/rsvp-submission/rsvp-submission.service'
import type { SubmitRsvpSchemaInput } from '~/server/application/rsvp-submission/rsvp-submission.validator'
import { requirePermission } from '~/server/authz/permission-checker'
import {
  GuestRepository,
  mockCountByIdsInWedding as mockGuestCountByIdsInWedding,
  resetMocks as resetGuestMocks,
} from '~/server/domains/guest/guest.repository'
import {
  HouseholdRepository,
  mockCountByIdsInWedding as mockHouseholdCountByIdsInWedding,
  resetMocks as resetHouseholdMocks,
} from '~/server/domains/household/household.repository'
import {
  InvitationRepository,
  mockCountByWeddingAndGuestEventPairs,
  mockUpdate,
  resetMocks as resetInvitationMocks,
} from '~/server/domains/invitation/invitation.repository'
import {
  mockAdjustOptionResponseCount,
  mockDeleteAnswer,
  mockDeleteOptionResponse,
  mockFindForRsvpSubmission,
  mockFindOptionResponse,
  mockUpsertAnswer,
  mockUpsertOptionResponse,
  QuestionRepository,
  resetMocks as resetQuestionMocks,
} from '~/server/domains/question/question.repository'
import {
  mockFindBySubUrl,
  mockWebsite,
  resetMocks as resetWebsiteMocks,
  WebsiteRepository,
} from '~/server/domains/website/website.repository'
import {
  mockFindWeddingIdByValidTokenAndSubUrl,
  resetMocks as resetWeddingMocks,
  WeddingRepository,
} from '~/server/domains/wedding/wedding.repository'

const mockRequirePermission = requirePermission as jest.Mock

const tx = { __tx: true }
const mockRunInTransaction = jest.fn()

describe('RsvpSubmissionService', () => {
  let service: RsvpSubmissionService

  const actorContext = {
    userId: 'actor-1',
    activeOrganization: {
      organizationId: 'org-1',
      role: 'owner',
    },
  }

  const optionQuestion = {
    id: 'question-123',
    type: 'Option',
    allowOther: false,
    options: [{ id: 'option-456' }],
  }
  const textQuestion = { id: 'question-text', type: 'Text', allowOther: false, options: [] }

  beforeEach(() => {
    resetInvitationMocks()
    resetQuestionMocks()
    resetGuestMocks()
    resetHouseholdMocks()
    resetWeddingMocks()

    resetWebsiteMocks()

    mockRunInTransaction.mockImplementation((work: (handle: unknown) => unknown) => work(tx))
    mockFindBySubUrl.mockResolvedValue(mockWebsite)
    mockRequirePermission.mockReset()
    mockRequirePermission.mockReturnValue({ organizationId: 'org-1', role: 'admin' })

    mockCountByWeddingAndGuestEventPairs.mockResolvedValue(1)
    mockGuestCountByIdsInWedding.mockResolvedValue(1)
    mockHouseholdCountByIdsInWedding.mockResolvedValue(1)
    mockFindWeddingIdByValidTokenAndSubUrl.mockResolvedValue('wedding-123')
    mockFindOptionResponse.mockResolvedValue(null)
    mockFindForRsvpSubmission.mockResolvedValue([optionQuestion])

    const invitationRepo = new InvitationRepository({} as never)
    const questionRepo = new QuestionRepository({} as never)
    const guestRepo = new GuestRepository({} as never)
    const householdRepo = new HouseholdRepository({} as never)
    const weddingRepo = new WeddingRepository({} as never)
    const websiteRepo = new WebsiteRepository({} as never)

    service = new RsvpSubmissionService(
      invitationRepo,
      questionRepo,
      guestRepo,
      householdRepo,
      weddingRepo,
      websiteRepo,
      mockRunInTransaction
    )
  })

  it('requires rsvp edit permission for managed submissions', async () => {
    await service.submitManagedRsvp(actorContext, 'wedding-123', {
      rsvpResponses: [{ eventId: 'event-123', guestId: 1, rsvp: 'Attending' }],
      answersToQuestions: [],
    })

    expect(mockFindForRsvpSubmission).not.toHaveBeenCalled()
    expect(mockRequirePermission).toHaveBeenCalledWith(actorContext, { rsvp: ['edit_response'] })
  })

  it('rejects when rsvp permission is missing', async () => {
    mockRequirePermission.mockImplementation(() => {
      throw new Error('forbidden')
    })

    await expect(
      service.submitManagedRsvp(actorContext, 'wedding-123', {
        rsvpResponses: [],
        answersToQuestions: [],
      })
    ).rejects.toThrow('forbidden')

    expect(mockRunInTransaction).not.toHaveBeenCalled()
  })

  it('updates invitations and question answers via repositories inside transaction', async () => {
    mockFindForRsvpSubmission.mockResolvedValue([
      textQuestion,
      { ...optionQuestion, id: 'question-option' },
    ])
    const result = await service.submitManagedRsvp(actorContext, 'wedding-123', {
      rsvpResponses: [{ eventId: 'event-123', guestId: 1, rsvp: 'Attending' }],
      answersToQuestions: [
        {
          questionId: 'question-text',
          questionType: 'Text',
          response: 'Vegetarian',
          guestId: 1,
          householdId: 'household-123',
        },
        {
          questionId: 'question-option',
          questionType: 'Option',
          response: 'option-456',
          guestId: 1,
          householdId: 'household-123',
        },
      ],
    })

    expect(result).toEqual({ success: true })
    expect(mockRunInTransaction).toHaveBeenCalledTimes(1)
    expect(InvitationRepository).toHaveBeenLastCalledWith(tx)
    expect(QuestionRepository).toHaveBeenLastCalledWith(tx)
    expect(mockUpdate).toHaveBeenCalledWith(1, 'event-123', {
      rsvp: 'Attending',
      submittedAt: expect.any(Date),
    })
    expect(mockUpsertAnswer).toHaveBeenCalledWith({
      questionId: 'question-text',
      guestId: 1,
      householdId: 'household-123',
      response: 'Vegetarian',
      guestFirstName: undefined,
      guestLastName: undefined,
    })
    expect(mockUpsertOptionResponse).toHaveBeenCalledWith({
      questionId: 'question-option',
      optionId: 'option-456',
      guestId: 1,
      householdId: 'household-123',
      guestFirstName: undefined,
      guestLastName: undefined,
    })
    expect(mockDeleteAnswer).toHaveBeenCalledWith('question-option', 1, 'household-123')
    expect(mockAdjustOptionResponseCount).toHaveBeenCalledWith('option-456', 1)
  })

  it('updates option response and adjusts counts when selection changed', async () => {
    mockFindForRsvpSubmission.mockResolvedValue([
      { ...optionQuestion, options: [{ id: 'new-option' }] },
    ])
    mockFindOptionResponse.mockResolvedValue({
      questionId: 'question-123',
      guestId: 1,
      householdId: 'household-123',
      optionId: 'old-option',
      guestFirstName: null,
      guestLastName: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    })

    await service.submitManagedRsvp(actorContext, 'wedding-123', {
      rsvpResponses: [],
      answersToQuestions: [
        {
          questionId: 'question-123',
          questionType: 'Option',
          response: 'new-option',
          guestId: 1,
          householdId: 'household-123',
        },
      ],
    })

    expect(mockUpsertOptionResponse).toHaveBeenCalledWith(
      expect.objectContaining({ optionId: 'new-option' })
    )
    expect(mockAdjustOptionResponseCount).toHaveBeenCalledWith('old-option', -1)
    expect(mockAdjustOptionResponseCount).toHaveBeenCalledWith('new-option', 1)
  })

  it('does not rewrite option response when selection is unchanged', async () => {
    mockFindForRsvpSubmission.mockResolvedValue([
      { ...optionQuestion, options: [{ id: 'same-option' }] },
    ])
    mockFindOptionResponse.mockResolvedValue({
      questionId: 'question-123',
      guestId: 1,
      householdId: 'household-123',
      optionId: 'same-option',
      guestFirstName: null,
      guestLastName: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    })

    await service.submitManagedRsvp(actorContext, 'wedding-123', {
      rsvpResponses: [],
      answersToQuestions: [
        {
          questionId: 'question-123',
          questionType: 'Option',
          response: 'same-option',
          guestId: 1,
          householdId: 'household-123',
        },
      ],
    })

    expect(mockUpsertOptionResponse).not.toHaveBeenCalled()
    expect(mockAdjustOptionResponseCount).not.toHaveBeenCalled()
  })

  it('uses default identifiers for null guest/household IDs', async () => {
    await service.submitManagedRsvp(actorContext, 'wedding-123', {
      rsvpResponses: [],
      answersToQuestions: [
        {
          questionId: 'question-123',
          questionType: 'Option',
          response: 'option-456',
          guestId: null,
          householdId: null,
        },
      ],
    })

    expect(mockFindOptionResponse).toHaveBeenCalledWith('question-123', -1, '-1')
    expect(mockUpsertOptionResponse).toHaveBeenCalledWith(
      expect.objectContaining({ guestId: -1, householdId: '-1' })
    )
  })

  it('clears prior option response when saving a text answer for an option question', async () => {
    mockFindForRsvpSubmission.mockResolvedValue([{ ...optionQuestion, allowOther: true }])
    mockFindOptionResponse.mockResolvedValue({
      optionId: 'option-123',
    })

    await service.submitManagedRsvp(actorContext, 'wedding-123', {
      rsvpResponses: [],
      answersToQuestions: [
        {
          questionId: 'question-123',
          questionType: 'Text',
          response: 'Other: pescatarian',
          guestId: 1,
          householdId: 'household-123',
        },
      ],
    })

    expect(mockDeleteOptionResponse).toHaveBeenCalledWith('question-123', 1, 'household-123')
    expect(mockAdjustOptionResponseCount).toHaveBeenCalledWith('option-123', -1)
    expect(mockUpsertAnswer).toHaveBeenCalledWith(
      expect.objectContaining({
        questionId: 'question-123',
        response: 'Other: pescatarian',
      })
    )
  })

  it('resolves the wedding from the subUrl and submits (no token needed)', async () => {
    const result = await service.submitPublicRsvp({
      subUrl: 'ash-and-jamie',
      rsvpResponses: [{ eventId: 'event-123', guestId: 1, rsvp: 'Attending' }],
      answersToQuestions: [],
    })

    expect(result).toEqual({ success: true })
    expect(mockFindBySubUrl).toHaveBeenCalledWith('ash-and-jamie')
    // subUrl resolution succeeded, so the token path is not used.
    expect(mockFindWeddingIdByValidTokenAndSubUrl).not.toHaveBeenCalled()
  })

  it('falls back to a valid token when the site has RSVP disabled', async () => {
    mockFindBySubUrl.mockResolvedValue({ ...mockWebsite, isRsvpEnabled: false })

    const result = await service.submitPublicRsvp({
      subUrl: 'ash-and-jamie',
      token: 'a'.repeat(32),
      rsvpResponses: [{ eventId: 'event-123', guestId: 1, rsvp: 'Attending' }],
      answersToQuestions: [],
    })

    expect(result).toEqual({ success: true })
    expect(mockFindWeddingIdByValidTokenAndSubUrl).toHaveBeenCalledWith(
      'ash-and-jamie',
      'a'.repeat(32)
    )
  })

  it('rejects when the site is unknown or RSVP is disabled and no token is supplied', async () => {
    mockFindBySubUrl.mockResolvedValue(null)

    await expect(
      service.submitPublicRsvp({
        subUrl: 'ash-and-jamie',
        rsvpResponses: [],
        answersToQuestions: [],
      })
    ).rejects.toMatchObject({
      code: 'FORBIDDEN',
      message: 'RSVP is not available for this wedding',
    })
  })

  it('rejects a fallback token that is invalid or expired', async () => {
    mockFindBySubUrl.mockResolvedValue({ ...mockWebsite, isRsvpEnabled: false })
    mockFindWeddingIdByValidTokenAndSubUrl.mockResolvedValue(null)

    await expect(
      service.submitPublicRsvp({
        subUrl: 'ash-and-jamie',
        token: 'a'.repeat(32),
        rsvpResponses: [],
        answersToQuestions: [],
      })
    ).rejects.toMatchObject({
      code: 'FORBIDDEN',
      message: 'Invalid or expired RSVP token',
    })
  })

  it('rejects when submission scope does not belong to wedding', async () => {
    mockCountByWeddingAndGuestEventPairs.mockResolvedValue(0)

    await expect(
      service.submitManagedRsvp(actorContext, 'wedding-123', {
        rsvpResponses: [{ eventId: 'event-123', guestId: 1, rsvp: 'Attending' }],
        answersToQuestions: [],
      })
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })

    expect(mockRunInTransaction).not.toHaveBeenCalled()
  })

  describe.each(['public', 'managed'])('%s RSVP answer validation', (route) => {
    const submit = (answersToQuestions: SubmitRsvpSchemaInput['answersToQuestions']) => {
      const data = { rsvpResponses: [], answersToQuestions }
      return route === 'public'
        ? service.submitPublicRsvp({ ...data, subUrl: 'ash-and-jamie' })
        : service.submitManagedRsvp(actorContext, 'wedding-123', data)
    }

    it('rejects a question outside the wedding', async () => {
      mockFindForRsvpSubmission.mockResolvedValue([])
      await expect(
        submit([{ questionId: 'foreign', questionType: 'Text', response: 'Answer', guestId: 1 }])
      ).rejects.toMatchObject({ code: 'FORBIDDEN' })
      expect(mockFindForRsvpSubmission).toHaveBeenCalledWith('wedding-123', ['foreign'], [])
      expect(mockRunInTransaction).not.toHaveBeenCalled()
    })

    it('rejects an option belonging to a different question in the same batch', async () => {
      mockFindForRsvpSubmission.mockResolvedValue([
        optionQuestion,
        { ...optionQuestion, id: 'other', options: [] },
      ])
      await expect(
        submit([
          {
            questionId: 'question-123',
            questionType: 'Option',
            response: 'option-456',
            guestId: 1,
          },
          { questionId: 'other', questionType: 'Option', response: 'option-456', guestId: 1 },
        ])
      ).rejects.toMatchObject({ code: 'FORBIDDEN' })
      expect(mockFindForRsvpSubmission).toHaveBeenCalledWith(
        'wedding-123',
        ['question-123', 'other'],
        ['option-456']
      )
      expect(mockRunInTransaction).not.toHaveBeenCalled()
    })

    it('rejects text when Other is disabled', async () => {
      await expect(
        submit([
          { questionId: 'question-123', questionType: 'Text', response: 'Custom', guestId: 1 },
        ])
      ).rejects.toMatchObject({ code: 'FORBIDDEN' })
      expect(mockRunInTransaction).not.toHaveBeenCalled()
    })

    it('rejects blank Other answers', async () => {
      mockFindForRsvpSubmission.mockResolvedValue([{ ...optionQuestion, allowOther: true }])
      await expect(
        submit([{ questionId: 'question-123', questionType: 'Text', response: '  ', guestId: 1 }])
      ).rejects.toMatchObject({ code: 'FORBIDDEN' })
      expect(mockRunInTransaction).not.toHaveBeenCalled()
    })

    it('rejects an option for a text question even if an old option still exists', async () => {
      mockFindForRsvpSubmission.mockResolvedValue([{ ...optionQuestion, type: 'Text' }])
      await expect(
        submit([
          {
            questionId: 'question-123',
            questionType: 'Option',
            response: 'option-456',
            guestId: 1,
          },
        ])
      ).rejects.toMatchObject({ code: 'FORBIDDEN' })
      expect(mockRunInTransaction).not.toHaveBeenCalled()
    })

    it('validates repeated selections and Other answers with one deduplicated lookup', async () => {
      mockGuestCountByIdsInWedding.mockResolvedValue(3)
      mockFindForRsvpSubmission.mockResolvedValue([{ ...optionQuestion, allowOther: true }])
      await submit([
        { questionId: 'question-123', questionType: 'Option', response: 'option-456', guestId: 1 },
        { questionId: 'question-123', questionType: 'Option', response: 'option-456', guestId: 2 },
        { questionId: 'question-123', questionType: 'Text', response: 'Custom', guestId: 3 },
      ])
      expect(mockFindForRsvpSubmission).toHaveBeenCalledTimes(1)
      expect(mockFindForRsvpSubmission).toHaveBeenCalledWith(
        'wedding-123',
        ['question-123'],
        ['option-456']
      )
      expect(mockUpsertOptionResponse).toHaveBeenCalledTimes(2)
      expect(mockUpsertAnswer).toHaveBeenCalledWith(
        expect.objectContaining({ guestId: 3, response: 'Custom' })
      )
    })
  })

  it('rejects when guest or household ids are outside wedding scope', async () => {
    mockCountByWeddingAndGuestEventPairs.mockResolvedValue(1)
    mockGuestCountByIdsInWedding.mockResolvedValue(0)

    await expect(
      service.submitManagedRsvp(actorContext, 'wedding-123', {
        rsvpResponses: [{ eventId: 'event-123', guestId: 1, rsvp: 'Attending' }],
        answersToQuestions: [
          { questionId: 'q', questionType: 'Text', response: 'x', householdId: 'h-1' },
        ],
      })
    ).rejects.toBeInstanceOf(TRPCError)
  })
})
