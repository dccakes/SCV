/**
 * @jest-environment node
 *
 * Runs the shared tools against a real Postgres, through a real MCP client and through
 * the AI SDK adapter Etta uses. Skipped unless AGENT_TOOLS_TEST_DATABASE_URL points at a
 * migrated database. Mocks cannot prove wedding isolation or partial updates.
 *
 *   AGENT_TOOLS_TEST_DATABASE_URL=postgresql://... npx jest agent-tools.integration
 */

import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { createMcpHandler } from '@modelcontextprotocol/server'
import type { PrismaClient } from '@prisma/client'
import type { AgentToolContext } from '~/server/agent-tools/define-tool'

// Pulled in by the tRPC routers in the domain barrels; the tools never use it.
jest.mock('~/lib/auth', () => ({ auth: {} }))

const url = process.env.AGENT_TOOLS_TEST_DATABASE_URL
const describeDb = url ? describe : describe.skip

type Json = Record<string, unknown>
type Seeded = {
  ctx: AgentToolContext
  weddingId: string
  householdId: string
  guestId: number
  ceremony: string
  reception: string
}

describeDb('shared agent tools against Postgres', () => {
  const runId = `at-${Date.now()}-${Math.random().toString(36).slice(2)}`
  let db: PrismaClient
  let createMcpServer: typeof import('~/server/agent-tools/adapters/mcp').createMcpServer
  let toAiSdkTools: typeof import('~/server/agent-tools/adapters/ai-sdk').toAiSdkTools
  let ours: Seeded
  let theirs: Seeded
  let client: Client

  const seed = async (name: string): Promise<Seeded> => {
    const key = `${runId}-${name}`
    await db.user.create({ data: { id: key, email: `${key}@example.com` } })
    await db.organization.create({
      data: {
        id: key,
        name: key,
        slug: key,
        members: { create: { id: key, userId: key, role: 'owner' } },
      },
    })
    const wedding = await db.wedding.create({
      data: {
        organizationId: key,
        groomFirstName: 'Shrek',
        groomLastName: 'Ogre',
        brideFirstName: 'Fiona',
        brideLastName: 'Far',
      },
    })
    const weddingId = wedding.id
    const ceremony = await db.event.create({
      data: { weddingId, name: 'Ceremony', date: new Date('2099-06-12') },
    })
    const reception = await db.event.create({
      data: {
        weddingId,
        name: 'Reception',
        venue: 'Swamp',
        attire: 'Formal',
        createdAt: new Date(ceremony.createdAt.getTime() + 1000),
      },
    })
    const household = await db.household.create({
      data: {
        weddingId,
        address1: '1 Old Road',
        city: 'Duloc',
        notes: `${name} notes`,
        inviteCode: `secret-${key}`,
      },
    })
    const guest = await db.guest.create({
      data: {
        weddingId,
        householdId: household.id,
        firstName: 'Donkey',
        lastName: name,
        phone: '+14155550123',
        isPrimaryContact: true,
        invitations: { create: { weddingId, eventId: ceremony.id, rsvp: 'Invited' } },
      },
    })
    return {
      weddingId,
      householdId: household.id,
      guestId: guest.id,
      ceremony: ceremony.id,
      reception: reception.id,
      ctx: {
        authz: { userId: key, activeOrganization: { organizationId: key, role: 'owner' } },
        weddingId,
        actor: { type: 'mcp', id: key },
      },
    }
  }

  const connect = async (ctx: AgentToolContext): Promise<Client> => {
    const handler = createMcpHandler(() => createMcpServer(ctx))
    const mcpClient = new Client({ name: 'test', version: '1.0.0' })
    await mcpClient.connect(
      new StreamableHTTPClientTransport(new URL('http://localhost/api/mcp'), {
        fetch: (input, init) => handler.fetch(new Request(input, init)),
      })
    )
    return mcpClient
  }

  const callRaw = async (name: string, args: Json = {}, using = client) => {
    const result = await using.callTool({ name, arguments: args })
    const [content] = result.content as Array<{ type: string; text: string }>
    return { isError: Boolean(result.isError), text: content?.text ?? '' }
  }
  const call = async <T = Json>(name: string, args: Json = {}): Promise<T> => {
    const { isError, text } = await callRaw(name, args)
    if (isError) throw new Error(text)
    return JSON.parse(text) as T
  }

  beforeAll(async () => {
    process.env.DATABASE_URL = url
    ;({ db } = await import('~/server/db'))
    ;({ createMcpServer } = await import('~/server/agent-tools/adapters/mcp'))
    ;({ toAiSdkTools } = await import('~/server/agent-tools/adapters/ai-sdk'))
  }, 60_000)

  beforeEach(async () => {
    const suffix = Math.random().toString(36).slice(2, 8)
    ours = await seed(`Ours${suffix}`)
    theirs = await seed(`Theirs${suffix}`)
    client = await connect(ours.ctx)
  })

  afterEach(() => client?.close())

  afterAll(async () => {
    await db?.wedding.deleteMany({ where: { organizationId: { startsWith: runId } } })
    await db?.organization.deleteMany({ where: { id: { startsWith: runId } } })
    await db?.user.deleteMany({ where: { id: { startsWith: runId } } })
    await db?.$disconnect()
  })

  it('offers Etta and MCP exactly the same tools and schemas', async () => {
    const { tools } = await client.listTools()
    const etta = toAiSdkTools(ours.ctx)

    expect(tools.map(({ name }) => name).sort()).toEqual(Object.keys(etta).sort())
    expect(tools.map(({ name }) => name).sort()).toMatchSnapshot()
    for (const { name, description, inputSchema } of tools) {
      expect(description).toBe(etta[name]?.description)
      expect(inputSchema.type).toBe('object')
    }
  })

  it('gives Etta the same result as MCP', async () => {
    const etta = toAiSdkTools({ ...ours.ctx, actor: { type: 'etta', id: 'etta-1' } })
    const result = await etta.find_guests?.execute?.(
      { query: 'donkey' },
      { toolCallId: '1', messages: [], context: undefined as never }
    )
    expect(result).toEqual(await call('find_guests', { query: 'donkey' }))
  })

  it.each([
    ['get_household', () => ({ householdId: theirs.householdId })],
    ['update_guest', () => ({ guestId: theirs.guestId, firstName: 'Hacked' })],
    ['update_household', () => ({ householdId: theirs.householdId, city: 'Hacked' })],
    ['add_household_note', () => ({ householdId: theirs.householdId, message: 'planted' })],
    [
      'mark_invitations_sent',
      () => ({ eventId: ours.ceremony, householdIds: [theirs.householdId] }),
    ],
    ['update_event', () => ({ eventId: theirs.ceremony, venue: 'Hacked' })],
    ['find_guests', () => ({ eventId: theirs.ceremony })],
    ['create_task', () => ({ title: 'x', category: 'OTHER', eventId: theirs.ceremony })],
    [
      'add_guest_to_household',
      () => ({
        householdId: theirs.householdId,
        guest: { firstName: 'Puss' },
        inviteToEventIds: [],
      }),
    ],
    [
      'set_rsvps',
      () => ({
        updates: [{ eventId: ours.ceremony, status: 'Attending', guestIds: [theirs.guestId] }],
      }),
    ],
    [
      'set_rsvps',
      () => ({
        updates: [{ eventId: theirs.ceremony, status: 'Attending', guestIds: [ours.guestId] }],
      }),
    ],
  ])('%s refuses IDs from another wedding and changes nothing', async (name, args) => {
    const snapshot = () =>
      db.wedding.findUnique({
        where: { id: theirs.weddingId },
        include: {
          events: { include: { invitations: true } },
          households: { include: { guests: true, householdNotes: true } },
        },
      })
    const before = await snapshot()

    const { isError, text } = await callRaw(name, args())
    expect(isError).toBe(true)
    expect(text).toMatch(/not found|does not belong/i)
    expect(await snapshot()).toEqual(before)
  })

  it('never returns invite codes or website passwords', async () => {
    await db.website.create({
      data: { weddingId: ours.weddingId, subUrl: runId, password: 'site-password' },
    })
    const outputs = await Promise.all([
      call('get_wedding_overview'),
      call('get_household', { householdId: ours.householdId }),
      call('update_household', { householdId: ours.householdId, city: 'Far Far Away' }),
    ])
    expect(JSON.stringify(outputs)).not.toMatch(/secret-|site-password/)
  })

  it('refuses a viewer, who can see and change nothing', async () => {
    const viewer = await connect({
      ...ours.ctx,
      authz: { userId: 'v', activeOrganization: { organizationId: 'o', role: 'viewer' } },
    })
    expect((await callRaw('find_guests', {}, viewer)).text).toContain('role')
    expect((await callRaw('create_event', { name: 'Brunch' }, viewer)).isError).toBe(true)
    await viewer.close()
  })

  it('changes only the guest fields given, and adds and removes tags by name', async () => {
    await db.guestTag.create({ data: { weddingId: ours.weddingId, name: 'Family' } })

    const updated = await call('update_guest', {
      guestId: ours.guestId,
      email: ' Donkey@Example.com ',
      addTags: ['family', 'Cousins'],
      createMissingTags: true,
    })
    expect(updated).toMatchObject({ email: 'donkey@example.com', phone: '+14155550123' })
    expect(updated.tags).toEqual(expect.arrayContaining(['Family', 'Cousins']))

    const after = await call('update_guest', { guestId: ours.guestId, removeTags: ['Family'] })
    expect(after.tags).toEqual(['Cousins'])

    const unknown = await callRaw('update_guest', { guestId: ours.guestId, addTags: ['Nope'] })
    expect(unknown.text).toContain('Existing tags: Cousins, Family')
  })

  it('clears a household field with null and keeps the rest', async () => {
    const household = await call('update_household', {
      householdId: ours.householdId,
      address1: null,
    })
    expect(household.address).toMatchObject({ address1: null, city: 'Duloc' })
    expect(household.notes).toContain('notes')
  })

  it('adds a household with a row for every event, and refuses a repeat', async () => {
    const args = {
      guests: [{ firstName: 'Lord', lastName: 'Farquaad' }, { firstName: 'Mirror' }],
      inviteToEventIds: [ours.ceremony],
    }
    const household = await call<{ guests: Array<{ guestId: number; rsvps: Json[] }> }>(
      'add_household',
      args
    )
    expect(household.guests).toHaveLength(2)
    for (const guest of household.guests) {
      expect(guest.rsvps.map(({ status }) => status)).toEqual(['Invited', 'Not Invited'])
    }

    expect((await callRaw('add_household', args)).text).toContain('Already on the guest list')
    expect(await db.household.count({ where: { weddingId: ours.weddingId } })).toBe(2)
  })

  it('invites guests with no invitation row and keeps replies unless told otherwise', async () => {
    const replied = { eventId: ours.ceremony, guestId: ours.guestId }
    await db.invitation.update({
      where: { guestId_eventId: replied },
      data: { rsvp: 'Declined', submittedAt: new Date() },
    })
    const updates = [ours.ceremony, ours.reception].map((eventId) => ({
      eventId,
      status: 'Attending',
      guestIds: [ours.guestId],
    }))

    const first = await call('set_rsvps', { updates })
    expect(first).toMatchObject({
      changed: [{ eventId: ours.reception, from: null, to: 'Attending' }],
      keptReplies: [{ eventId: ours.ceremony, currentStatus: 'Declined' }],
    })

    const second = await call('set_rsvps', { updates, overwriteReplies: true })
    expect(second).toMatchObject({
      changed: [{ eventId: ours.ceremony, from: 'Declined', to: 'Attending' }],
      unchangedCount: 1,
    })
    const saved = await db.invitation.findUnique({ where: { guestId_eventId: replied } })
    expect(saved).toMatchObject({ rsvp: 'Attending', submittedAt: null })
  })

  it('records sent invitations once and explains what it skipped', async () => {
    const args = { eventId: ours.ceremony, householdIds: [ours.householdId] }
    expect(await call('mark_invitations_sent', { ...args, sentOn: '2026-12-01' })).toMatchObject({
      recordedGuestCount: 1,
      skippedHouseholds: [],
    })
    expect(await call('mark_invitations_sent', args)).toMatchObject({
      recordedGuestCount: 0,
      skippedHouseholds: [{ reason: 'already recorded' }],
    })
    expect(await call('mark_invitations_sent', { ...args, eventId: ours.reception })).toMatchObject(
      { skippedHouseholds: [{ reason: 'nobody invited' }] }
    )
  })

  it('edits one event field without the name, clears with null, and rejects a past date', async () => {
    const event = await call('update_event', {
      eventId: ours.reception,
      startTime: '18:00',
      attire: null,
    })
    expect(event).toMatchObject({
      name: 'Reception',
      venue: 'Swamp',
      startTime: '18:00',
      attire: null,
    })

    const past = await callRaw('update_event', { eventId: ours.reception, date: '2020-01-01' })
    expect(past.text).toContain('past')
  })

  it('creates an event with everyone Not Invited', async () => {
    const event = await call('create_event', { name: 'Brunch', date: '2099-06-13' })
    const invitation = await db.invitation.findUnique({
      where: { guestId_eventId: { guestId: ours.guestId, eventId: event.eventId as string } },
    })
    expect(invitation?.rsvp).toBe('Not Invited')
    expect((await callRaw('create_event', { name: 'brunch', date: '2099-06-13' })).isError).toBe(
      true
    )
  })

  it('creates, finds, completes and reopens a task', async () => {
    const task = await call('create_task', {
      title: 'Call the florist',
      category: 'VENDORS',
      dueDate: '2099-03-12',
    })
    expect(task).toMatchObject({ eventName: 'Ceremony', monthsBeforeWedding: 3 })

    const found = await call('list_tasks', { query: 'florist', dueBefore: '2099-03-13' })
    expect(found.total).toBe(1)
    expect(await call('list_tasks', { query: 'florist', dueBefore: '2099-03-12' })).toMatchObject({
      total: 0,
    })

    const { taskId } = task
    const done = await call('update_task', { taskId, completed: true, notes: 'Booked' })
    expect(done).toMatchObject({ completed: true, notes: 'Booked', title: 'Call the florist' })
    expect(await call('update_task', { taskId, completed: false })).toMatchObject({
      completed: false,
      completedOn: null,
    })
  })

  it('updates a vendor, logs a note and saves a quote, and refuses another wedding', async () => {
    const make = (weddingId: string) =>
      db.vendor.create({
        data: {
          weddingId,
          name: 'Bloom',
          category: 'FLOWERS',
          notes: 'old pad',
          customFields: { a: '1' },
        },
      })
    const [vendor, foreign] = await Promise.all([make(ours.weddingId), make(theirs.weddingId)])
    const vendorId = vendor.id

    const updated = await call('update_vendor', {
      vendorId,
      status: 'SELECTED',
      customFields: { b: '2' },
      scratchpad: 'new pad',
    })
    expect(updated).toMatchObject({
      name: 'Bloom',
      status: 'SELECTED',
      customFields: { a: '1', b: '2' },
      previousScratchpad: 'old pad',
    })
    await call('add_vendor_note', { vendorId, message: 'Called them' })
    const quote = await call('add_vendor_quote', { vendorId, price: 2400 })
    expect((await callRaw('add_vendor_quote', { vendorId, price: 2400 })).text).toContain(
      'already saved'
    )
    await call('update_vendor_quote', { vendorId, quoteId: quote.quoteId, price: 2500 })

    expect(await call('get_vendor', { vendorId })).toMatchObject({
      quotes: [{ price: 2500 }],
      notes: [{ message: 'Called them' }],
    })
    expect(await call('list_vendors', { query: 'bloom', status: 'SELECTED' })).toMatchObject({
      vendors: [{ vendorId, latestQuote: { price: 2500 } }],
    })
    for (const name of ['get_vendor', 'update_vendor', 'add_vendor_note', 'add_vendor_quote']) {
      const args = {
        get_vendor: {},
        update_vendor: { status: 'SELECTED' },
        add_vendor_note: { message: 'x' },
        add_vendor_quote: { price: 1 },
      }[name]
      expect((await callRaw(name, { vendorId: foreign.id, ...args })).isError).toBe(true)
    }
  })

  it('adds a vendor directly and refuses a repeat', async () => {
    const args = { name: 'Swamp Catering', category: 'CATERING', contactEmail: 'chef@example.com' }
    const vendor = await call('add_vendor', args)
    expect(vendor).toMatchObject({ name: 'Swamp Catering', contactEmail: 'chef@example.com' })
    expect((await callRaw('add_vendor', { ...args, name: 'swamp catering' })).text).toContain(
      'already'
    )
  })

  it('runs the budget end to end and refuses another wedding', async () => {
    expect(await call('update_budget', { targetTotal: 30000 })).toMatchObject({
      targetTotal: 30000,
      previous: { targetTotal: 0 },
    })
    const { categoryId } = await call('add_budget_category', { name: 'Music', plannedAmount: 2000 })
    expect((await callRaw('add_budget_category', { name: 'music' })).text).toContain('already')

    const { expenseId } = await call('add_budget_expense', {
      categoryId,
      description: 'Band',
      estimatedAmount: 1800,
      dueOn: '2099-05-01',
      notes: 'Four hours',
    })
    expect(
      await call('update_budget_expense', { expenseId, paidAmount: 500, paidOn: '2026-12-01' })
    ).toMatchObject({
      estimatedAmount: 1800,
      paidAmount: 500,
      dueOn: '2099-05-01',
      paidOn: '2026-12-01',
      notes: 'Four hours',
    })
    expect(await call('update_budget_expense', { expenseId, dueOn: null })).toMatchObject({
      dueOn: null,
      paidOn: '2026-12-01',
    })
    expect(await call('update_budget_category', { categoryId, plannedAmount: 2500 })).toMatchObject(
      {
        name: 'Music',
        totals: { plannedAmount: 2500, actualSpend: 500 },
      }
    )

    const other = await connect(theirs.ctx)
    for (const [name, args] of [
      ['update_budget_category', { categoryId, name: 'Hacked' }],
      ['add_budget_expense', { categoryId, description: 'Hacked' }],
      ['update_budget_expense', { expenseId, paidAmount: 1 }],
    ] as const) {
      expect((await callRaw(name, args, other)).isError).toBe(true)
    }
    await other.close()
    expect(await call('get_budget')).toMatchObject({
      targetTotal: 30000,
      categories: [{ name: 'Music', expenses: [{ description: 'Band', paidAmount: 500 }] }],
    })
  })

  it('returns typed and multiple choice RSVP answers from this wedding only', async () => {
    const answerIn = async (seeded: Seeded, response: string) => {
      const who = {
        guestId: seeded.guestId,
        householdId: seeded.householdId,
        guestFirstName: 'Donkey',
      }
      await db.question.create({
        data: {
          eventId: seeded.ceremony,
          text: 'Allergies?',
          type: 'Text',
          answers: { create: { ...who, response } },
        },
      })
      const meal = await db.question.create({
        data: {
          eventId: seeded.reception,
          text: 'Meal?',
          type: 'Option',
          options: { create: { text: `Waffles ${response}`, description: '' } },
        },
        include: { options: true },
      })
      await db.optionResponse.create({
        data: { ...who, questionId: meal.id, optionId: meal.options[0]?.id ?? '' },
      })
    }
    await answerIn(ours, 'Nuts')
    await answerIn(theirs, 'Private')

    const all = await call('get_rsvp_answers')
    expect(all).toMatchObject({
      questions: [
        { question: 'Allergies?', eventName: 'Ceremony', answers: [{ answer: 'Nuts' }] },
        { question: 'Meal?', answers: [{ guestId: ours.guestId, answer: 'Waffles Nuts' }] },
      ],
    })
    expect(JSON.stringify(all)).not.toContain('Private')
    expect(await call('get_rsvp_answers', { eventId: ours.ceremony })).toMatchObject({
      questions: [{ question: 'Allergies?' }],
    })
    expect((await callRaw('get_rsvp_answers', { eventId: theirs.ceremony })).isError).toBe(true)
  })

  it('completes and undoes a milestone, but leaves a dismissed one alone', async () => {
    const milestone = await db.milestone.create({
      data: {
        weddingId: ours.weddingId,
        key: 'officiant_chosen',
        title: 'Legal',
        category: 'LEGAL',
        position: 1,
      },
    })
    const args = { milestoneId: milestone.id }
    expect(await call('set_milestone_complete', { ...args, completed: true })).toMatchObject({
      status: 'done',
    })
    expect(await call('set_milestone_complete', { ...args, completed: false })).toMatchObject({
      status: 'pending',
    })

    await db.milestone.update({
      where: { id: milestone.id },
      data: { userOverrideStatus: 'dismissed', dismissedAt: new Date() },
    })
    expect((await callRaw('set_milestone_complete', { ...args, completed: true })).text).toContain(
      'dismissed'
    )
  })

  it('answers the overview, events and budget reads', async () => {
    expect(await call('get_wedding_overview')).toMatchObject({
      couple: ['Fiona Far', 'Shrek Ogre'],
      events: [
        { name: 'Ceremony', isMainEvent: true, rsvpCounts: { invited: 1 } },
        { name: 'Reception', isMainEvent: false },
      ],
    })
    await db.wedding.update({ where: { id: ours.weddingId }, data: { nameOrder: 'GROOM_FIRST' } })
    expect(await call('get_wedding_overview')).toMatchObject({
      couple: ['Shrek Ogre', 'Fiona Far'],
    })
    expect(await call('list_events')).toMatchObject({
      events: [
        { date: '2099-06-12', isMainEvent: true },
        { venue: 'Swamp', isMainEvent: false },
      ],
    })
    expect(await call('get_budget')).toMatchObject({ categories: [] })
  })

  it('uses the event the couple chose for the wedding date', async () => {
    await db.event.update({
      where: { id: ours.reception },
      data: { isWeddingEvent: true, date: new Date('2099-12-12') },
    })
    const chosen = {
      events: [
        { name: 'Ceremony', isMainEvent: false },
        { name: 'Reception', isMainEvent: true },
      ],
    }
    expect(await call('list_events')).toMatchObject(chosen)
    expect(await call('get_wedding_overview')).toMatchObject(chosen)
    expect(
      await call('create_task', { title: 'Cake', category: 'OTHER', dueDate: '2099-06-12' })
    ).toMatchObject({ monthsBeforeWedding: 6 })
  })

  it('filters guests by missing details and by RSVP', async () => {
    expect(await call('find_guests', { missing: 'email' })).toMatchObject({ total: 1 })
    expect(await call('find_guests', { missing: 'address' })).toMatchObject({ total: 0 })
    expect(
      await call('find_guests', {
        eventId: ours.ceremony,
        rsvpStatus: 'Invited',
        invitationSent: false,
      })
    ).toMatchObject({ total: 1 })
    expect((await callRaw('find_guests', { rsvpStatus: 'Invited' })).isError).toBe(true)
  })

  it('audits writes under the MCP actor with before and after values', async () => {
    await call('set_rsvps', {
      updates: [{ eventId: ours.ceremony, status: 'Attending', guestIds: [ours.guestId] }],
    })
    const entry = await db.auditLog.findFirst({
      where: { weddingId: ours.weddingId, action: 'set_rsvps' },
    })
    expect(entry).toMatchObject({
      actorType: 'mcp',
      payloadSnapshot: { outcome: 'ok', changes: [{ from: 'Invited', to: 'Attending' }] },
    })
  })
})
