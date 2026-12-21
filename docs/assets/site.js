// Keep folder URLs on the web and support opening the preview from Finder.
if (location.protocol === 'file:') {
  for (const a of document.links) {
    if (a.protocol === 'file:' && a.pathname.endsWith('/')) a.pathname += 'index.html'
  }
}
for (const video of document.querySelectorAll('video')) {
  video.addEventListener('play', () => {
    for (const other of document.querySelectorAll('video')) {
      if (other !== video) other.pause()
    }
  })
}
for (const movie of document.querySelectorAll('.movie')) {
  const video = movie.querySelector('video')
  const play = movie.querySelector('button')
  video.controls = false
  play.hidden = false
  function showControls() {
    video.controls = true
    play.hidden = true
  }
  play.onclick = () => {
    showControls()
    video.play().catch(showControls)
    video.focus({preventScroll:true})
  }
  video.addEventListener('play', showControls)
  video.addEventListener('ended', () => {
    video.controls = false
    play.hidden = false
  })
}
