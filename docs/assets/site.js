// Keep folder URLs on the web and support opening the preview from Finder.
if (location.protocol === 'file:') {
  for (const a of document.links) {
    if (a.protocol === 'file:' && a.pathname.endsWith('/')) a.pathname += 'index.html'
  }
}

// Keep native controls available for manual playback and autoplay restrictions.
if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
  for (const video of document.querySelectorAll('video[autoplay]')) {
    video.autoplay = false
    video.pause()
  }
}
