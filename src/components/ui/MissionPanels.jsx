import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, BookHeart, IceCreamCone } from 'lucide-react'
import { useGame } from '../../store/useGame'
import { FLAVOURS, chooseFlavour, MISSION_END, MISSION_TITLE } from '../../game/mission'

function Sheet({ id, children, wide }) {
  const { closePanel } = useGame.getState()
  return (
    <motion.div
      key={id}
      className="safe-pad absolute inset-0 z-30 flex items-end justify-center bg-[#4a3b5c]/25 px-3 pb-4 sm:items-center sm:py-4"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      onClick={closePanel}
    >
      <motion.div
        className={`game-panel relative max-h-full w-full ${wide ? 'max-w-2xl' : 'max-w-md'} overflow-y-auto scroll-soft p-4 sm:p-6`}
        initial={{ scale: 0.8, y: 30, opacity: 0 }} animate={{ scale: 1, y: 0, opacity: 1 }} exit={{ scale: 0.85, y: 20, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 240, damping: 20 }}
        onClick={(e) => e.stopPropagation()}
      >
        <button onClick={closePanel} className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-[#fdf1f6] text-[#e5739d] hover:bg-[#ffe3ef]" aria-label="Close"><X size={18} /></button>
        {children}
      </motion.div>
    </motion.div>
  )
}

function IceCreamPanel() {
  const isTouch = useGame((s) => s.isTouch)
  useEffect(() => {
    const onKey = (e) => { const n = Number(e.key); if (n >= 1 && n <= FLAVOURS.length) chooseFlavour(FLAVOURS[n - 1].id) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return (
    <Sheet id="icecream">
      <div className="flex items-center gap-2 text-[#e5739d]"><IceCreamCone size={22} /><h2 className="text-2xl font-bold">Scoops Ice Cream 🍦</h2></div>
      <p className="text-sm text-[#8a7b9a]">Pick your flavour. Hamna and Tipu will choose something different, and Biscuit gets a pet-safe pup cup.</p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        {FLAVOURS.map((f, i) => (
          <motion.button
            key={f.id}
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
            whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.96 }}
            onClick={() => chooseFlavour(f.id)}
            className="flex min-h-[60px] items-center gap-2.5 rounded-2xl border-2 border-[#f6e8f3] bg-white p-2.5 text-left hover:border-[#ffb3cf]"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-xl" style={{ background: f.color }}>{f.emoji}</span>
            <span className="flex items-center gap-1.5 font-bold text-[#4a3b5c]">
              {!isTouch && <kbd className="grid h-5 w-5 place-items-center rounded-md bg-[#efe7fc] text-[11px] text-[#8f74d6]">{i + 1}</kbd>}
              {f.name}
            </span>
          </motion.button>
        ))}
      </div>
    </Sheet>
  )
}

function ScrapbookPanel() {
  const book = useGame((s) => s.scrapbook)
  const ending = useGame((s) => s.missionEnding)
  const [big, setBig] = useState(null)
  return (
    <Sheet id="scrapbook" wide>
      <div className="flex items-center gap-2 text-[#e5739d]"><BookHeart size={22} /><h2 className="text-2xl font-bold">Friendship Scrapbook</h2></div>
      {ending ? (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="mt-3 rounded-2xl bg-gradient-to-br from-[#fff0f6] to-[#f3edff] p-4 text-center">
          <div className="text-xs font-bold uppercase tracking-widest text-[#f07aa8]">Mission complete · {MISSION_TITLE}</div>
          <p className="mt-1 text-lg font-semibold leading-snug text-[#4a3b5c]">{MISSION_END}</p>
        </motion.div>
      ) : (
        <p className="text-sm text-[#8a7b9a]">Little moments with your favourite people.</p>
      )}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {book.map((p, i) => (
          <motion.button
            key={p.date + i + p.title}
            initial={{ opacity: 0, rotate: i % 2 ? 2 : -2, y: 12 }} animate={{ opacity: 1, rotate: i % 2 ? 1.5 : -1.5, y: 0 }} transition={{ delay: 0.1 + i * 0.05 }}
            onClick={() => setBig(big === i ? null : i)}
            className={`rounded-xl bg-white p-2 pb-1 text-left shadow-md ${big === i ? 'sm:col-span-2' : ''}`}
          >
            <img src={p.img} alt={p.title} className="w-full rounded-lg" />
            <div className="px-1 py-1 text-sm font-semibold text-[#4a3b5c]">{p.title}</div>
            <div className="px-1 pb-1 text-[11px] text-[#8a7b9a]">{p.date}</div>
          </motion.button>
        ))}
      </div>
    </Sheet>
  )
}

// camera flash when a photo is taken
function Flash() {
  const flash = useGame((s) => s.flash)
  return (
    <AnimatePresence>
      {flash > 0 && (
        <motion.div key={flash} className="pointer-events-none absolute inset-0 z-40 bg-white" initial={{ opacity: 0.95 }} animate={{ opacity: 0 }} transition={{ duration: 0.7 }} />
      )}
    </AnimatePresence>
  )
}

export default function MissionPanels() {
  const panel = useGame((s) => s.panel)
  return (
    <>
      <AnimatePresence>
        {panel === 'icecream' && <IceCreamPanel key="ic" />}
        {panel === 'scrapbook' && <ScrapbookPanel key="sb" />}
      </AnimatePresence>
      <Flash />
    </>
  )
}
