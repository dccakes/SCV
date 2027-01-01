import { toDraft } from '@/lib/share'

describe('sharing into Etta', () => {
  it('should turn a shared link into a draft the couple can add to', () => {
    expect(toDraft([{ shareType: 'url', value: 'https://venue.example/barn' }])).toEqual({
      text: 'https://venue.example/barn',
      imageUris: [],
    })
  })

  it('should keep the caption together with the photos', () => {
    expect(
      toDraft([
        { shareType: 'text', value: 'Love these flowers' },
        { shareType: 'image', value: 'content://1', contentUri: 'file:///1.jpg' },
        { shareType: 'image', value: 'file:///2.jpg', contentUri: null },
      ])
    ).toEqual({ text: 'Love these flowers', imageUris: ['file:///1.jpg', 'file:///2.jpg'] })
  })

  it('should not attach more photos than Etta can be sent at once', () => {
    const photos = Array.from({ length: 9 }, (_, i) => ({
      shareType: 'image' as const,
      value: `file:///${i}.jpg`,
    }))
    expect(toDraft(photos)?.imageUris).toHaveLength(4)
  })

  it('should ignore an empty share', () => {
    expect(toDraft([{ shareType: 'text', value: '  ' }])).toBeNull()
  })
})
