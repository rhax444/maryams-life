import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useGame } from '../../store/useGame'

// Phones play in landscape, like most mobile 3D games. We never lock or force the
// orientation (that needs the phone's auto-rotate): the player turns the phone and the
// game follows. Where the browser supports it (e.g. Android Chrome) a tap goes fullscreen.
const canFullscreen = () => typeof document !== 'undefined' && !!document.documentElement.requestFullscreen

export function goLandscape() {
  if (!canFullscreen() || document.fullscreenElement) return
  document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => { /* fullscreen is optional */ })
}

const PHONE_PORTRAIT = '(orientation: portrait) and (max-width: 599px)'

export function RotateScreen() {
  const isTouch = useGame((s) => s.isTouch)
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(PHONE_PORTRAIT).matches)
  useEffect(() => {
    const mq = window.matchMedia?.(PHONE_PORTRAIT)
    if (!mq) return
    const on = () => setPortrait(mq.matches)
    on()
    mq.addEventListener?.('change', on)
    window.addEventListener('resize', on)
    return () => { mq.removeEventListener?.('change', on); window.removeEventListener('resize', on) }
  }, [])
  // a phone held (or locked) upright can still carry on; asked once per visit
  const [portraitOk, setPortraitOk] = useState(false)
  const show = isTouch && portrait && !portraitOk
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="rotate"
          className="absolute inset-0 z-[70] grid place-items-center px-8 safe-pad text-center"
          style={{ background: 'radial-gradient(circle at 50% 35%, #fff6e9 0%, #f9c4d9 60%, #c8b6f2 100%)' }}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        >
          <div className="flex flex-col items-center gap-5">
            <motion.div
              className="relative h-[92px] w-[52px] rounded-[14px] border-[5px] border-white bg-[#c8b6f2] shadow-[0_6px_0_rgba(143,116,214,0.35)]"
              animate={{ rotate: [0, 0, -90, -90, 0] }}
              transition={{ duration: 2.6, times: [0, 0.2, 0.5, 0.8, 1], repeat: Infinity, ease: 'easeInOut' }}
            >
              <div className="absolute left-1/2 top-1 h-1 w-4 -translate-x-1/2 rounded-full bg-white/80" />
              <div className="absolute inset-0 grid place-items-center text-2xl">🌸</div>
            </motion.div>
            <div>
              <div className="text-xl font-bold text-[#4a3b5c]">Turn your phone sideways</div>
              <div className="mt-1 text-sm font-medium text-[#8f74d6]">Maryam's little world is best played in landscape.</div>
              <div className="mt-1 text-xs text-[#8f74d6]/80">The game switches over as soon as you turn it.</div>
            </div>
            {canFullscreen() && (
              <button className="game-btn px-6 py-3 text-base" onClick={goLandscape}>Play fullscreen</button>
            )}
            <button className="text-sm font-semibold text-[#8f74d6] underline underline-offset-4" onClick={() => setPortraitOk(true)}>
              Keep playing upright
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
