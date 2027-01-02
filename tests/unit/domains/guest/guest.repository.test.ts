import { GuestRepository } from '~/server/domains/guest/guest.repository'

describe('GuestRepository.tagsBelongToWedding', () => {
  const tags = [
    { id: 'family', weddingId: 'wedding-1' },
    { id: 'friends', weddingId: 'wedding-1' },
    { id: 'theirs', weddingId: 'wedding-2' },
  ]
  const count = jest.fn(
    async ({ where }: { where: { weddingId: string; id: { in: string[] } } }) =>
      tags.filter((tag) => tag.weddingId === where.weddingId && where.id.in.includes(tag.id)).length
  )
  const repository = new GuestRepository({ guestTag: { count } } as never)

  it.each([
    ['all tags are in the wedding', ['family', 'friends'], true],
    ['a tag is listed twice', ['family', 'family'], true],
    ['there are no tags', [], true],
    ['one tag is from another wedding', ['family', 'theirs'], false],
    ['a tag does not exist', ['missing'], false],
  ])('should handle the case where %s', async (_case, tagIds, expected) => {
    await expect(repository.tagsBelongToWedding(tagIds, 'wedding-1')).resolves.toBe(expected)
  })
})

describe('GuestRepository.updateTags', () => {
  it('should keep the current tags when the new ones cannot be saved', async () => {
    const deleteMany = jest.fn()
    const createMany = jest.fn().mockRejectedValue(new Error('Tag was deleted'))
    const repository = new GuestRepository({
      guestTagAssignment: { deleteMany, createMany },
    } as never)

    await expect(repository.updateTags(1, ['tag-1'])).rejects.toThrow('Tag was deleted')

    expect(deleteMany).not.toHaveBeenCalled()
  })
})
