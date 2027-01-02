/**
 * @jest-environment jsdom
 */
const openEmbed = (board: string): HTMLAnchorElement | null => {
  document.body.innerHTML = ''
  window.history.replaceState(null, '', `/?board=${encodeURIComponent(board)}`)
  jest.isolateModules(() => {
    require('../../../public/embed/pinterest-board.js')
  })
  return document.querySelector('a')
}

describe('Pinterest board embed page', () => {
  it('should link to the board on Pinterest', () => {
    expect(openEmbed('/jane/wedding-ideas/')?.href).toBe(
      'https://www.pinterest.com/jane/wedding-ideas/'
    )
  })

  it.each([
    '.evil.com/a/',
    '@evil.com/a/',
    '//evil.com/',
    'https://evil.com/a/',
    '/\\evil.com/a/',
    '',
  ])('should not create a link for %p', (board) => {
    expect(openEmbed(board)).toBeNull()
  })
})
