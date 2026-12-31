import { parsePinterestUrl } from '~/server/domains/mood-board/mood-board.rules'

describe('parsePinterestUrl', () => {
  it.each([
    'https://www.pinterest.com/pin/99360735500167749/',
    'https://pinterest.com/pin/99360735500167749',
    'https://es.pinterest.com/pin/99360735500167749/?utm_source=x#top',
    'https://www.pinterest.co.uk/pin/99360735500167749/sent/?invite_code=abc',
    'https://www.pinterest.com.mx/pin/boho-table-ideas--99360735500167749/',
  ])('should recognise the pin in %s', (url) => {
    expect(parsePinterestUrl(url)).toEqual({
      type: 'PINTEREST_PIN',
      url: 'https://www.pinterest.com/pin/99360735500167749/',
    })
  })

  it.each([
    'https://www.pinterest.com/jane.doe/our-wedding/',
    'https://mx.pinterest.com/jane.doe/our-wedding?x=1',
    'https://www.pinterest.com/jane.doe/our-wedding/flowers/',
  ])('should recognise the board in %s', (url) => {
    expect(parsePinterestUrl(url)).toEqual({
      type: 'PINTEREST_BOARD',
      url: 'https://www.pinterest.com/jane.doe/our-wedding/',
    })
  })

  it('should recognise the short link the Pinterest app copies', () => {
    expect(parsePinterestUrl('https://pin.it/4AbCdEf')).toEqual({
      type: 'SHORT_LINK',
      url: 'https://pin.it/4AbCdEf',
    })
  })

  it.each([
    'https://www.pinterest.com/',
    'https://www.pinterest.com/jane.doe/',
    'https://www.pinterest.com/jane.doe/_saved/',
    'https://www.pinterest.com/search/pins/?q=wedding',
    'https://www.pinterest.com/ideas/wedding/903733943146/',
  ])('should not treat %s as a pin or board', (url) => {
    expect(parsePinterestUrl(url)).toEqual({ type: 'UNSUPPORTED' })
  })

  it.each([
    'https://example.com/pin/123/',
    'https://pinterest.com.evil.example/pin/123/',
    'https://notpinterest.com/pin/123/',
    'nonsense',
  ])('should ignore %s', (url) => {
    expect(parsePinterestUrl(url)).toBeNull()
  })
})
