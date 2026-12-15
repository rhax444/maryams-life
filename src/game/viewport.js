import { useEffect, useState } from 'react'
// Landscape on phones, even when the phone is held upright with rotation lock on.
// When a touch phone is in portrait, the whole game is turned 90° with CSS (html.rotated),
// so it fills the screen sideways. Touch positions arrive in screen coordinates, so code
// that reads them converts with toLocal()/localRect(). Desktop is never rotated.
const PHONE_PORTRAIT = '(orientation: portrait) and (max-width: 599px)'

// decided once at load, exactly like the store's isTouch, so the two always agree
const IS_TOUCH =
  typeof window !== 'undefined' && (
    window.matchMedia?.('(pointer: coarse)').matches ||
    (navigator.maxTouchPoints > 0 && !window.matchMedia?.('(any-pointer: fine)').matches)
  )

export const view = { rotated: false }
const subs = new Set()
export const onViewChange = (fn) => { subs.add(fn); return () => subs.delete(fn) }

function update() {
  const r = IS_TOUCH && !!window.matchMedia?.(PHONE_PORTRAIT).matches
  if (r === view.rotated) return
  view.rotated = r
  document.documentElement.classList.toggle('rotated', r)
  subs.forEach((fn) => fn(r))
}

if (typeof window !== 'undefined') {
  update()
  window.matchMedia?.(PHONE_PORTRAIT).addEventListener?.('change', update)
  window.addEventListener('resize', update)
  window.addEventListener('orientationchange', update)
}

// game-space size (what the player sees as width × height)
export const gameSize = () =>
  view.rotated ? { w: window.innerHeight, h: window.innerWidth } : { w: window.innerWidth, h: window.innerHeight }

// screen point -> game point (rotated 90° clockwise: game x runs down the screen)
export function toLocal(x, y) {
  return view.rotated ? { x: y, y: window.innerWidth - x } : { x, y }
}
// an element's box in game coordinates
export function localRect(el) {
  const r = el.getBoundingClientRect()
  if (!view.rotated) return r
  return { left: r.top, top: window.innerWidth - r.right, width: r.height, height: r.width }
}

// React hook: the game's size, updated on resize / rotation
export function useGameSize() {
  const [size, setSize] = useState(() => (typeof window !== 'undefined' ? gameSize() : { w: 1024, h: 768 }))
  useEffect(() => {
    const on = () => setSize(gameSize())
    window.addEventListener('resize', on)
    window.addEventListener('orientationchange', on)
    const off = onViewChange(on)
    return () => { window.removeEventListener('resize', on); window.removeEventListener('orientationchange', on); off() }
  }, [])
  return size
}
