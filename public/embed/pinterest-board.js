// Turns ?board=/person/board/ into the link Pinterest's widget script replaces with the board.
;(() => {
  const board = new URLSearchParams(window.location.search).get('board') ?? ''
  const path = /^\/([^/?#\\]+\/[^/?#\\]+\/)$/.exec(board)?.[1]
  if (!path) return

  const link = document.createElement('a')
  link.href = `https://www.pinterest.com/${path}`
  link.textContent = 'Open this board on Pinterest'
  link.dataset.pinDo = 'embedBoard'
  // The widget draws its own margin outside the width it is given.
  link.dataset.pinBoardWidth = String(Math.max(window.innerWidth - 24, 130))
  link.dataset.pinScaleHeight = '320'
  link.dataset.pinScaleWidth = '110'
  document.body.prepend(link)
})()
