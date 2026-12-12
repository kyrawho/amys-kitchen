const menuToggle = document.querySelector('.masthead-toggle')
const primaryNav = document.getElementById(menuToggle.getAttribute('aria-controls'))
const menuOpen = () => menuToggle.getAttribute('aria-expanded') === 'true'
const setMenuOpen = open => menuToggle.setAttribute('aria-expanded', String(open))

menuToggle.hidden = false
menuToggle.addEventListener('click', () => setMenuOpen(!menuOpen()))
primaryNav.addEventListener('click', event => {
  if (event.target.closest('a')) setMenuOpen(false)
})
document.addEventListener('click', event => {
  if (!menuToggle.contains(event.target) && !primaryNav.contains(event.target)) setMenuOpen(false)
})
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menuOpen() && menuToggle.getClientRects().length) {
    setMenuOpen(false)
    menuToggle.focus()
  }
})
