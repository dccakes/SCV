import type { UIMessage } from 'ai'

import { getSuggestion, keepRecentPhotos, parseReply } from '@/lib/chat'

const photo = (id: string, size: number): UIMessage => ({
  id,
  role: 'user',
  parts: [
    { type: 'text', text: id },
    { type: 'file', mediaType: 'image/jpeg', url: `data:image/jpeg;base64,${'a'.repeat(size)}` },
  ],
})

describe('keepRecentPhotos', () => {
  it('should send everything while the conversation is small', () => {
    const messages = [photo('one', 10), photo('two', 10)]
    expect(keepRecentPhotos(messages, 1000)).toEqual(messages)
  })

  it('should replace the oldest photos once the conversation is too big to send', () => {
    const [first, second] = keepRecentPhotos([photo('one', 500), photo('two', 500)], 700)
    expect(first?.parts).toEqual([
      { type: 'text', text: 'one' },
      { type: 'text', text: '[Photo shared earlier]' },
    ])
    expect(second?.parts[1]).toMatchObject({ type: 'file' })
  })
})

describe('getSuggestion', () => {
  const output = { suggestionId: 's1', status: 'pending', message: 'Created' }

  it('should surface a suggestion that needs the couple to decide', () => {
    expect(
      getSuggestion({
        type: 'tool-create_suggestion',
        toolCallId: 't',
        state: 'output-available',
        input: { summary: 'Book the florist' },
        output,
      })
    ).toEqual({ id: 's1', summary: 'Book the florist' })
  })

  it('should fall back to the tool message when there is no summary', () => {
    expect(
      getSuggestion({
        type: 'tool-upsert_budget_item',
        toolCallId: 't',
        state: 'output-available',
        input: {},
        output,
      })
    ).toEqual({ id: 's1', summary: 'Created' })
  })

  it('should ignore tools that did not create a suggestion', () => {
    expect(
      getSuggestion({
        type: 'tool-memory_write',
        toolCallId: 't',
        state: 'output-available',
        input: {},
        output: { memoryId: 'm' },
      })
    ).toBeNull()
    expect(getSuggestion({ type: 'text', text: 'hi' })).toBeNull()
  })
})

describe('parseReply', () => {
  it('should turn the markdown Etta writes into readable blocks', () => {
    const blocks = parseReply(
      '## Next steps\n\nCall **Ana** today\n- Pick a cake\n2. Pay *deposit*'
    )
    expect(
      blocks.map(({ kind, marker, spans }) => [
        kind,
        marker,
        spans.map(({ text }) => text).join(''),
      ])
    ).toEqual([
      ['heading', '', 'Next steps'],
      ['text', '', 'Call Ana today'],
      ['item', '•', 'Pick a cake'],
      ['item', '2.', 'Pay *deposit*'],
    ])
    expect(blocks[1]?.spans.filter(({ bold }) => bold).map(({ text }) => text)).toEqual(['Ana'])
  })
})
