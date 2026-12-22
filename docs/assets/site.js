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

const themeButton = document.querySelector('.theme')
const systemDark = matchMedia('(prefers-color-scheme: dark)')
const html = document.documentElement
let manualTheme = false
try { manualTheme = Boolean(localStorage.getItem("seiya.theme")) } catch {}
function themeLabel() {
  const dark = html.dataset.theme ? html.dataset.theme === 'dark' : systemDark.matches
  const label = html.lang === 'ja' ? (dark ? 'ライトモードに切り替え' : 'ダークモードに切り替え')
    : (dark ? 'Switch to light mode' : 'Switch to dark mode')
  themeButton.setAttribute('aria-label', label)
  themeButton.title = label
  return dark
}
themeButton.hidden = false
themeLabel()
themeButton.addEventListener('click', () => {
  manualTheme = true
  html.dataset.theme = themeLabel() ? 'light' : 'dark'
  try { localStorage.setItem('seiya.theme', html.dataset.theme) } catch {}
  themeLabel()
})
systemDark.addEventListener('change', () => {
  if (!manualTheme) html.dataset.theme = systemDark.matches ? 'dark' : 'light'
  themeLabel()
})
for (const a of document.querySelectorAll('.language a')) {
  a.addEventListener('click', e => {
    if (window !== window.top || location.protocol === 'file:') return
    try { localStorage.setItem('seiya.lang', a.lang) }
    catch { a.search = '?lang=' + a.lang }
    if (location.hash) a.hash = location.hash
  })
}
