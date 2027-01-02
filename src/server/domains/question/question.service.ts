/**
 * Question Domain - Service
 *
 * Business logic for the Question domain.
 * Handles question creation, updates, deletion, and retrieval.
 *
 * Business Rules:
 * - A question must belong to either an Event OR a Website (not both, not neither)
 */

import { TRPCError } from '@trpc/server'

import type { AuthzContext } from '~/server/authz/authorization.types'
import { requirePermission } from '~/server/authz/permission-checker'
import type { QuestionRepository } from '~/server/domains/question/question.repository'
import type {
  DeleteQuestionInput,
  HouseholdAnswerGroup,
  HouseholdAnswerResponse,
  Question,
  QuestionWithOptions,
  UpsertQuestionInput,
  WebsiteQuestions,
  WeddingAnswerGroup,
} from '~/server/domains/question/question.types'

const buildGuestName = (firstName: string | null, lastName: string | null): string | null => {
  const name = [firstName, lastName].filter((part) => part && part.trim().length > 0).join(' ')
  return name.length > 0 ? name : null
}

export class QuestionService {
  constructor(private questionRepository: QuestionRepository) {}

  /**
   * Validate that a question belongs to Event OR Website (not both, not neither)
   */
  private validateContext(eventId?: string | null, websiteId?: string | null): void {
    const hasEvent = !!eventId
    const hasWebsite = !!websiteId

    if (!hasEvent && !hasWebsite) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'Question must belong to either Event or Website',
      })
    }

    if (hasEvent && hasWebsite) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'Question cannot belong to both Event and Website',
      })
    }
  }

  /**
   * Upsert a question (create or update)
   *
   * Business rules:
   * - Question must belong to Event OR Website (not both)
   * - Option-type questions must have at least 2 options
   * - Deleted options are removed before upsert
   */
  async upsertQuestion(input: {
    ctx: AuthzContext
    weddingId: string
    organizationId: string | null
    data: UpsertQuestionInput
  }): Promise<Question> {
    const { ctx, weddingId, organizationId, data } = input

    if (!organizationId) {
      throw new TRPCError({
        code: 'PRECONDITION_FAILED',
        message: 'Wedding must be linked to an organization before question updates are allowed',
      })
    }

    let permissionScope: 'event' | 'website'
    let existingQuestion: Question | null = null

    if (data.questionId) {
      existingQuestion = await this.getScopedQuestionOrDeny(data.questionId, weddingId)
      permissionScope = existingQuestion.eventId ? 'event' : 'website'

      if (permissionScope === 'event' && data.websiteId) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Question update context must match existing event question scope',
        })
      }

      if (permissionScope === 'website' && data.eventId) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Question update context must match existing website question scope',
        })
      }

      if (data.eventId && existingQuestion.eventId && data.eventId !== existingQuestion.eventId) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Question event context does not match existing question scope',
        })
      }

      if (
        data.websiteId &&
        existingQuestion.websiteId &&
        data.websiteId !== existingQuestion.websiteId
      ) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Question website context does not match existing question scope',
        })
      }
    } else {
      // Validate context - must have Event OR Website
      this.validateContext(data.eventId, data.websiteId)
      permissionScope = data.eventId ? 'event' : 'website'
    }

    this.requireQuestionPermission(ctx, permissionScope)

    if (permissionScope === 'event' && data.eventId) {
      await this.assertEventInWeddingScope(data.eventId, weddingId)
    }

    if (permissionScope === 'website' && data.websiteId) {
      await this.assertWebsiteInWeddingScope(data.websiteId, weddingId)
    }

    const resolvedEventId = data.eventId ?? existingQuestion?.eventId
    const resolvedWebsiteId = data.websiteId ?? existingQuestion?.websiteId

    // Delete removed options first
    if (data.deletedOptions && data.deletedOptions.length > 0) {
      if (!data.questionId) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Question ID is required when deleting options',
        })
      }

      await this.questionRepository.deleteOptionsForQuestion(data.questionId, data.deletedOptions)
    }

    return this.questionRepository.upsert({
      questionId: data.questionId,
      eventId: resolvedEventId,
      websiteId: resolvedWebsiteId,
      text: data.text,
      type: data.type,
      isRequired: data.isRequired,
      allowOther: data.allowOther,
      options: data.options,
    })
  }

  /**
   * Delete a question
   */
  async deleteQuestion(input: {
    ctx: AuthzContext
    weddingId: string
    organizationId: string | null
    data: DeleteQuestionInput
  }): Promise<Question> {
    const { ctx, weddingId, organizationId, data } = input

    if (!organizationId) {
      throw new TRPCError({
        code: 'PRECONDITION_FAILED',
        message: 'Wedding must be linked to an organization before question updates are allowed',
      })
    }

    const question = await this.getScopedQuestionOrDeny(data.questionId, weddingId)
    this.requireQuestionPermission(ctx, question.eventId ? 'event' : 'website')
    return this.questionRepository.delete(data.questionId)
  }

  /**
   * Get a question by ID
   */
  async getById(questionId: string): Promise<Question | null> {
    return this.questionRepository.findById(questionId)
  }

  /**
   * Get a question by ID with options
   */
  async getByIdWithOptions(questionId: string): Promise<QuestionWithOptions | null> {
    return this.questionRepository.findByIdWithOptions(questionId)
  }

  /**
   * Get all questions for an event
   */
  async getByEventId(eventId: string): Promise<QuestionWithOptions[]> {
    return this.questionRepository.findByEventId(eventId)
  }

  /**
   * Get all questions for a website
   */
  async getByWebsiteId(websiteId: string): Promise<QuestionWithOptions[]> {
    return this.questionRepository.findByWebsiteId(websiteId)
  }

  /**
   * Get the website-level general questions for a wedding, plus the website id
   * and RSVP-enabled gate, for the authoring UI. Returns null when the wedding
   * has no website yet.
   */
  async getWebsiteQuestions(weddingId: string): Promise<WebsiteQuestions | null> {
    const website = await this.questionRepository.findWebsiteByWeddingId(weddingId)
    if (!website) return null

    const questions = await this.questionRepository.findByWebsiteId(website.id)

    return {
      websiteId: website.id,
      isRsvpEnabled: website.isRsvpEnabled,
      questions,
    }
  }

  /**
   * Get every RSVP answer submitted by a household, grouped by question.
   *
   * Merges free-text answers and multiple-choice responses (which live in
   * separate tables) into one per-question shape for display.
   */
  async getAnswersByHousehold(input: {
    weddingId: string
    householdId: string
  }): Promise<HouseholdAnswerGroup[]> {
    const { weddingId, householdId } = input

    const inScope = await this.questionRepository.householdBelongsToWedding(householdId, weddingId)
    if (!inScope) {
      throw new TRPCError({ code: 'FORBIDDEN' })
    }

    const { answers, optionResponses } =
      await this.questionRepository.findAnswersByHouseholdId(householdId)

    const groups = new Map<string, HouseholdAnswerGroup>()

    const ensureGroup = (question: {
      id: string
      text: string
      type: string
      eventId: string | null
    }): HouseholdAnswerGroup => {
      const existing = groups.get(question.id)
      if (existing) return existing

      const group: HouseholdAnswerGroup = {
        questionId: question.id,
        questionText: question.text,
        type: question.type,
        scope: question.eventId ? 'event' : 'website',
        responses: [],
      }
      groups.set(question.id, group)
      return group
    }

    const pushResponse = (group: HouseholdAnswerGroup, response: HouseholdAnswerResponse): void => {
      if (response.answer.trim().length === 0) return
      group.responses.push(response)
    }

    for (const answer of answers) {
      const group = ensureGroup(answer.question)
      pushResponse(group, {
        key: `${answer.questionId}:${answer.guestId}:${answer.householdId}`,
        guestName: buildGuestName(answer.guestFirstName, answer.guestLastName),
        answer: answer.response,
      })
    }

    for (const optionResponse of optionResponses) {
      const group = ensureGroup(optionResponse.option.question)
      pushResponse(group, {
        key: `${optionResponse.questionId}:${optionResponse.guestId}:${optionResponse.householdId}`,
        guestName: buildGuestName(optionResponse.guestFirstName, optionResponse.guestLastName),
        answer: optionResponse.option.text,
      })
    }

    return Array.from(groups.values()).filter((group) => group.responses.length > 0)
  }

  /** Every answer to a wedding's RSVP questions, grouped by question. */
  async getAnswersByWedding(input: {
    weddingId: string
    eventId?: string
  }): Promise<WeddingAnswerGroup[]> {
    const { weddingId, eventId } = input
    if (eventId && !(await this.questionRepository.eventBelongsToWedding(eventId, weddingId))) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'Event not found' })
    }

    const questions = await this.questionRepository.findAnswersByWeddingId(weddingId, eventId)

    return questions.map((question) => ({
      question: question.text,
      eventId: question.event?.id ?? null,
      eventName: question.event?.name ?? null,
      answers: [
        ...question.answers.map(({ response, ...guest }) => ({ ...guest, answer: response })),
        ...question.options.flatMap((option) =>
          option.optionResponses.map((guest) => ({ ...guest, answer: option.text }))
        ),
      ]
        .filter(({ answer }) => answer.trim().length > 0)
        .map(({ guestId, guestFirstName, guestLastName, answer }) => ({
          guestId,
          guestName: buildGuestName(guestFirstName, guestLastName),
          answer,
        })),
    }))
  }

  private requireQuestionPermission(ctx: AuthzContext, scope: 'event' | 'website'): void {
    if (scope === 'event') {
      requirePermission(ctx, { event: ['update'] })
      return
    }

    requirePermission(ctx, { website: ['update'] })
  }

  private async getScopedQuestionOrDeny(questionId: string, weddingId: string): Promise<Question> {
    const question = await this.questionRepository.findById(questionId)
    if (!question) {
      throw new TRPCError({ code: 'FORBIDDEN' })
    }

    const inScope = await this.questionRepository.belongsToWedding(questionId, weddingId)
    if (!inScope) {
      throw new TRPCError({ code: 'FORBIDDEN' })
    }

    return question
  }

  private async assertEventInWeddingScope(eventId: string, weddingId: string): Promise<void> {
    const inScope = await this.questionRepository.eventBelongsToWedding(eventId, weddingId)
    if (!inScope) {
      throw new TRPCError({ code: 'FORBIDDEN' })
    }
  }

  private async assertWebsiteInWeddingScope(websiteId: string, weddingId: string): Promise<void> {
    const inScope = await this.questionRepository.websiteBelongsToWedding(websiteId, weddingId)
    if (!inScope) {
      throw new TRPCError({ code: 'FORBIDDEN' })
    }
  }
}
