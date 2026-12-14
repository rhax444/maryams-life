import { useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, PawPrint } from 'lucide-react'
import { useGame } from '../../store/useGame'
import { DOG } from '../../config/gameConfig'
import { dog } from '../../game/dogState'

// Pet menu for Biscuit (opened with E / ★ next to the puppy). Keys 1–6 pick an activity.
export default function DogPanel() {
  const open = useGame((s) => s.panel === 'dog')
  const isTouch = useGame((s) => s.isTouch)
  const { dogAction, closePanel } = useGame.getState()

  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      const n = Number(e.key)
      if (n >= 1 && n <= DOG.actions.length) dogAction(DOG.actions[n - 1].id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, dogAction])

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="dog"
          className="safe-pad absolute inset-0 z-30 flex items-end justify-center px-3 pb-4 sm:items-center sm:py-4 bg-[#4a3b5c]/25"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onClick={closePanel}
        >
          <motion.div
            className="game-panel relative max-h-full w-full max-w-md overflow-y-auto scroll-soft p-4 sm:p-6"
            initial={{ scale: 0.8, y: 30, opacity: 0 }} animate={{ scale: 1, y: 0, opacity: 1 }} exit={{ scale: 0.85, y: 20, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 240, damping: 20 }}
            onClick={(e) => e.stopPropagation()}
          >
            <button onClick={closePanel} className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-[#fdf1f6] text-[#e5739d] hover:bg-[#ffe3ef]" aria-label="Close"><X size={18} /></button>
            <div className="flex items-center gap-2 text-[#e5739d]">
              <PawPrint size={22} />
              <h2 className="text-2xl font-bold">{DOG.menuTitle} {DOG.emoji}</h2>
            </div>
            <p className="text-sm text-[#8a7b9a]">{DOG.menuSub}</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {DOG.actions.map((a, i) => {
                const label = a.id === 'walk' && dog.leash ? 'Unclip Leash' : a.label
                return (
                  <motion.button
                    key={a.id}
                    initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
                    whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.96 }}
                    onClick={() => dogAction(a.id)}
                    className="flex min-h-[64px] items-center gap-2.5 rounded-2xl border-2 border-[#f6e8f3] bg-white p-2.5 text-left hover:border-[#ffb3cf]"
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#fff0f6] text-xl">{a.emoji}</span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5 font-bold text-[#4a3b5c]">
                        {!isTouch && <kbd className="grid h-5 w-5 place-items-center rounded-md bg-[#efe7fc] text-[11px] text-[#8f74d6]">{i + 1}</kbd>}
                        {label}
                      </span>
                      <span className="block text-xs leading-snug text-[#7a6a8c]">{a.desc}</span>
                    </span>
                  </motion.button>
                )
              })}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
