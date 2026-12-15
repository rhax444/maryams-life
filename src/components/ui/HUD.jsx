import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Music, Music2, Volume2, VolumeX, Pause, Map as MapIcon, ChevronDown, CheckCircle2, Circle, Heart, KeyRound, MapPin, BookHeart, Bike, Sparkles, X } from 'lucide-react'
import { useGame, getQuests } from '../../store/useGame'
import { gameSize } from '../../game/viewport'
import { FRIEND_NAME, LOCATIONS, MISC } from '../../config/gameConfig'
import { MAP_MARKERS, ROADS, INTERACTABLES_TOWN, INTERACTABLES_SECRET, LAKE, SCENIC } from '../../game/layout'
import { player } from '../../game/playerState'
import { dog } from '../../game/dogState'
import { DOG } from '../../config/gameConfig'
import { OBJECTIVES, objectiveIndex, missionTarget, missionInteractables, MISSION_TITLE, FLOWER_SPOTS, nextFlower } from '../../game/mission'
import { cam } from '../../game/playerState'

// Re-render on resize / rotation so phone layouts adapt immediately
function useScreen() {
  const get = () => (typeof window !== 'undefined' ? gameSize() : { w: 1024, h: 768 })
  const [size, setSize] = useState(get)
  useEffect(() => {
    const on = () => setSize(get())
    window.addEventListener('resize', on)
    window.addEventListener('orientationchange', on)
    return () => { window.removeEventListener('resize', on); window.removeEventListener('orientationchange', on) }
  }, [])
  return size
}

function Stat({ icon, value, color, label }) {
  return (
    <div className="flex items-center gap-1.5 rounded-2xl bg-white/90 px-2.5 py-1.5 shadow-[0_3px_0_rgba(143,116,214,0.2)]" title={label}>
      {icon}
      <span className="text-sm font-bold" style={{ color }}>{value}</span>
    </div>
  )
}

function QuestTracker() {
  const s = useGame()
  const { list, current } = getQuests(s)
  const [open, setOpen] = useState(typeof window !== 'undefined' && window.innerWidth > 640 && !s.isTouch)
  return (
    <motion.div layout className={`game-panel mt-2 overflow-hidden px-3 py-2 !rounded-2xl ${s.isTouch ? 'w-[min(240px,calc(var(--app-w)-150px))] sm:w-[260px]' : 'w-[230px] sm:w-[260px]'}`}>
      <button className="flex w-full items-center justify-between text-left" onClick={() => setOpen(!open)}>
        <div>
          <div className="text-[10px] font-bold uppercase tracking-widest text-[#b9a7e6]">Current goal</div>
          <AnimatePresence mode="wait">
            <motion.div key={current.text} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="text-sm font-semibold text-[#4a3b5c]">
              {current.text}
            </motion.div>
          </AnimatePresence>
        </div>
        <ChevronDown size={18} className={`text-[#b9a7e6] transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="mt-2 space-y-1 border-t border-[#f1e8fb] pt-2">
            {list.map((q) => (
              <li key={q.id} className={`flex items-center gap-2 text-xs ${q.done ? 'text-[#9ac9b0] line-through' : q.id === current.id ? 'font-semibold text-[#e5739d]' : 'text-[#8a7b9a]'}`}>
                {q.done ? <CheckCircle2 size={14} /> : <Circle size={14} />}
                {q.text}
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

// Story mission: only the current objective is shown; later steps stay secret until unlocked
function MissionTracker() {
  const m = useGame((s) => s.mission)
  const isTouch = useGame((s) => s.isTouch)
  const [open, setOpen] = useState(typeof window !== 'undefined' && window.innerWidth > 640 && !isTouch)
  const total = OBJECTIVES.length
  const done = m.step === 'done'
  const idx = done ? total : Math.max(0, objectiveIndex(m.step))
  const cur = OBJECTIVES[Math.min(idx, total - 1)]
  // once the meadow break has started (and the dialogue has said so), the step can name it
  const label = (o) => (o.count ? `${o.text} (${m.flowers}/5)` : o.id === 'play' && m.step === 'play' ? 'Play with Biscuit' : o.text)
  return (
    <div className={`game-panel mt-2 overflow-hidden px-3 py-2 !rounded-2xl ${isTouch ? 'w-[min(240px,calc(var(--app-w)-150px))] sm:w-[260px]' : 'w-[230px] sm:w-[260px]'}`}>
      <button className="flex w-full items-center justify-between text-left" onClick={() => setOpen(!open)}>
        <AnimatePresence mode="wait">
          <motion.div key={done ? 'done' : cur.id} className="min-w-0" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
            <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-[#f07aa8]">
              <Bike size={12} /> {done ? 'Mission complete' : `Mission ${idx + 1} of ${total}`}
            </div>
            <div className="text-sm font-semibold text-[#4a3b5c]">{done ? `${MISSION_TITLE} ❤️` : label(cur)}</div>
          </motion.div>
        </AnimatePresence>
        <ChevronDown size={18} className={`shrink-0 text-[#f0a8c6] transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {/* progress: filled dots only, no names of upcoming steps */}
      <div className="mt-1.5 flex gap-1" aria-label={`Step ${Math.min(idx + 1, total)} of ${total}`}>
        {OBJECTIVES.map((o, i) => (
          <span key={o.id} className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${i < idx ? 'bg-[#9ac9b0]' : i === idx ? 'bg-[#ff9cc2]' : 'bg-[#efe7f3]'}`} />
        ))}
      </div>
      <FlowerGuide />
      {open && (
        <div className="mt-2 border-t border-[#fbe3ee] pt-2">
          <div className="text-[11px] font-bold text-[#8f74d6]">{MISSION_TITLE}</div>
          {done ? (
            <div className="pt-1 text-[11px] text-[#8a7b9a]">Ring Hamna's doorbell to play it again.</div>
          ) : (
            <>
              {idx > 0 && (
                <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#9ac9b0]">
                  <CheckCircle2 size={12} /> {label(OBJECTIVES[idx - 1])}
                </div>
              )}
              <div className="mt-1 flex items-start gap-1.5 text-xs font-semibold text-[#e5739d]">
                <Circle size={13} className="mt-0.5 shrink-0" />
                <span>{label(cur)}<span className="block text-[11px] font-normal text-[#8a7b9a]">{cur.hint}</span></span>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}

// Touch devices: one small pill with only the current task. Tap to read the hint, tap again to close.
// A new task collapses it and gives it a little bounce. Upcoming steps are never shown.
function TaskPill() {
  const s = useGame()
  const m = s.mission
  const total = OBJECTIVES.length
  const inMission = m.step !== 'done'
  const idx = Math.max(0, objectiveIndex(m.step))
  const cur = OBJECTIVES[Math.min(idx, total - 1)]
  const quest = getQuests(s).current
  const text = inMission
    ? (cur.count ? `${cur.text} (${m.flowers}/5)` : cur.id === 'play' && m.step === 'play' ? 'Play with Biscuit' : cur.text)
    : quest.text
  const key = inMission ? cur.id : `q-${quest.id}`
  const [open, setOpen] = useState(false)
  useEffect(() => setOpen(false), [key])
  return (
    <motion.div
      key={key}
      initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 320, damping: 18 }}
      className={`game-panel mt-2 origin-top-left px-3 py-1.5 ${open ? '!rounded-2xl w-[min(240px,calc(var(--app-w)-160px))]' : '!rounded-full w-fit max-w-[min(240px,calc(var(--app-w)-160px))]'}`}
    >
      <button className="flex w-full min-w-0 items-center gap-2 text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#ffe3ef] text-[#e5739d]">
          {inMission ? <Bike size={13} /> : <Sparkles size={13} />}
        </span>
        <span className={`min-w-0 text-[13px] font-semibold leading-tight text-[#4a3b5c] ${open ? '' : 'truncate'}`}>{text}</span>
        {open ? <X size={15} className="shrink-0 text-[#b9a7e6]" /> : null}
      </button>
      {open && (
        <div className="mt-1.5 border-t border-[#fbe3ee] pt-1.5 text-[11px] text-[#8a7b9a]">
          {inMission ? (
            <>
              <div className="font-bold text-[#f07aa8]">{MISSION_TITLE} · {idx + 1} of {total}</div>
              <div className="mt-0.5">{cur.hint}</div>
            </>
          ) : (
            <div>Your current goal. Explore at your own pace!</div>
          )}
        </div>
      )}
      <FlowerGuide />
    </motion.div>
  )
}

// Compass arrow to the next flower only (screen-up = the way the camera faces)
function FlowerGuide() {
  const on = useGame((s) => s.mission.step === 'flowers' && !s.dialog)
  const arrow = useRef(), dist = useRef()
  useEffect(() => {
    if (!on) return
    let raf
    const loop = () => {
      const i = nextFlower()
      if (i >= 0 && arrow.current && dist.current) {
        const p = FLOWER_SPOTS[i]
        const dx = p.x - player.x, dz = p.z - player.z
        const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw)
        const deg = (Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz) * 180) / Math.PI
        arrow.current.style.transform = `rotate(${deg.toFixed(1)}deg)`
        const m = `${Math.round(Math.hypot(dx, dz))} m`
        if (dist.current.textContent !== m) dist.current.textContent = m
      }
      raf = requestAnimationFrame(loop)
    }
    loop()
    return () => cancelAnimationFrame(raf)
  }, [on])
  if (!on) return null
  return (
    <div className="mt-1.5 flex items-center gap-2 rounded-xl bg-[#fff4f8] px-2 py-1">
      <span ref={arrow} className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#ffd6e6] text-[13px] font-black text-[#e5739d]">↑</span>
      <span className="text-[11px] font-bold text-[#4a3b5c]">🌼 Next flower · <span ref={dist}>…</span></span>
    </div>
  )
}

function ScrapbookButton() {
  const n = useGame((s) => s.scrapbook.length)
  if (!n) return null
  return <button className="icon-btn" onClick={() => useGame.getState().openPanel('scrapbook')} title="Friendship scrapbook"><BookHeart size={20} /></button>
}

const WORLD = 156
function Minimap({ size = 168 }) {
  const MAP = size
  const mx = (x) => ((x + WORLD / 2) / WORLD) * MAP
  const discovered = useGame((s) => s.discovered)
  const unlocked = useGame((s) => s.unlocked)
  const arrow = useRef()
  const dogDot = useRef()
  const star = useRef()
  useEffect(() => {
    let raf, lastArrow = '', lastDog = ''
    const loop = () => {
      // only touch the SVG when a marker actually moved (saves a style/paint pass every frame)
      const a = `translate(${mx(player.x).toFixed(1)} ${mx(player.z).toFixed(1)}) rotate(${(180 - (player.facing * 180) / Math.PI).toFixed(1)})`
      if (arrow.current && a !== lastArrow) { arrow.current.setAttribute('transform', a); lastArrow = a }
      const dx = mx(dog.x).toFixed(1), dz = mx(dog.z).toFixed(1)
      if (dogDot.current && dx + dz !== lastDog) { dogDot.current.setAttribute('cx', dx); dogDot.current.setAttribute('cy', dz); lastDog = dx + dz }
      const mt = missionTarget()
      if (star.current) {
        const st = mt ? `translate(${mx(mt.x).toFixed(1)} ${mx(mt.z).toFixed(1)})` : 'hidden'
        if (st !== star.current.dataset.t) { star.current.dataset.t = st; star.current.style.display = mt ? '' : 'none'; if (mt) star.current.setAttribute('transform', st) }
      }
      raf = requestAnimationFrame(loop)
    }
    loop()
    return () => cancelAnimationFrame(raf)
  }, [MAP])
  return (
    <motion.div initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0, opacity: 0 }} className="rounded-full border-4 border-white bg-[#cfeec0] shadow-[0_6px_0_rgba(143,116,214,0.25),0_12px_30px_rgba(74,59,92,0.2)] overflow-hidden" style={{ width: MAP, height: MAP }}>
      <svg width={MAP} height={MAP}>
        <circle cx={MAP / 2} cy={MAP / 2} r={MAP / 2} fill="#cfeec0" />
        {ROADS.map((r, i) => (
          <rect key={i} x={mx(r.x - r.w / 2)} y={mx(r.z - r.d / 2)} width={(r.w / WORLD) * MAP} height={(r.d / WORLD) * MAP} fill={r.kind === 'path' ? '#f3dcc1' : '#fff4e6'} rx={1} />
        ))}
        <circle cx={mx(1)} cy={mx(-8)} r={4} fill="#9fd8ff" />
        <circle cx={mx(-6)} cy={mx(-18)} r={6.5} fill="#9fd8ff" />
        <rect x={mx(-12.5)} y={mx(-28.2)} width={(27 / WORLD) * MAP} height={(2.5 / WORLD) * MAP} fill="#9fd8ff" />
        <ellipse cx={mx(LAKE.x)} cy={mx(LAKE.z)} rx={(LAKE.rx / WORLD) * MAP} ry={(LAKE.rz / WORLD) * MAP} fill="#9fd8ff" />
        {Object.values(SCENIC).map((p) => <circle key={p.name} cx={mx(p.x)} cy={mx(p.z)} r={(p.r / WORLD) * MAP} fill="#f3dcc1" />)}
        <circle ref={dogDot} r={2.6} fill="#e8b07a" stroke="#fff" strokeWidth={1} />
        <g ref={star} style={{ display: 'none' }}>
          <circle r={7} fill="#ffd54a" opacity={0.35} />
          <text textAnchor="middle" dominantBaseline="central" fontSize={10}>⭐</text>
        </g>
        {MAP_MARKERS.map((m) => {
          const known = discovered[m.id]
          const emoji = m.id === 'secret' ? (unlocked ? '🔓' : '🔒') : LOCATIONS[m.id].emoji
          return (
            <g key={m.id} transform={`translate(${mx(m.x)} ${mx(m.z)})`}>
              <circle r={MAP < 130 ? 8.5 : 10} fill={known ? '#ffffff' : '#ffffffaa'} stroke={known ? '#f07aa8' : '#c8b6f2'} strokeWidth={2} />
              <text textAnchor="middle" dominantBaseline="central" fontSize={MAP < 130 ? 9 : known ? 11 : 10} fill="#8f74d6" fontWeight="700">{known ? emoji : '?'}</text>
            </g>
          )
        })}
        <g ref={arrow}>
          <circle r={7} fill="#ff6fa3" opacity={0.25} />
          <path d="M0,-7 L5,5 L0,2.5 L-5,5 Z" fill="#e5739d" stroke="#fff" strokeWidth={1.5} strokeLinejoin="round" />
        </g>
      </svg>
    </motion.div>
  )
}

function InteractPrompt() {
  const nearby = useGame((s) => s.nearby)
  const blocked = useGame((s) => !!s.dialog || !!s.panel || !!s.reveal || s.paused || s.phase !== 'playing')
  const isTouch = useGame((s) => s.isTouch)
  const unlocked = useGame((s) => s.unlocked)
  const it = nearby === 'dog'
    ? { id: 'dog', label: `Play with ${DOG.name}` }
    : nearby ? [...INTERACTABLES_TOWN, ...INTERACTABLES_SECRET, ...missionInteractables()].find((i) => i.id === nearby) : null
  const label = it?.id === 'gate' && unlocked ? 'Open gate' : it?.label
  const show = it && !blocked
  return (
    <div className={`pointer-events-none absolute inset-x-0 bottom-28 sm:bottom-10 flex justify-center px-3 ${isTouch ? 'touch-text-bottom' : ''}`}>
      <AnimatePresence>
        {show && (
          <motion.div key={it.id} initial={{ y: 20, opacity: 0, scale: 0.9 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 10, opacity: 0 }} className="flex items-center gap-2 rounded-full bg-white/95 px-4 py-2 shadow-[0_4px_0_rgba(143,116,214,0.3),0_10px_24px_rgba(74,59,92,0.18)]">
            {!isTouch && <kbd className="grid h-7 w-7 place-items-center rounded-lg bg-[#8f74d6] text-sm font-bold text-white shadow-[0_3px_0_#6a52b0]">E</kbd>}
            <span className="text-sm sm:text-sm font-semibold text-[#4a3b5c] text-center">{isTouch ? `Tap ★ · ${label}` : label}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function Notifications() {
  const allNotes = useGame((s) => s.notifications)
  const isTouch = useGame((s) => s.isTouch)
  // short landscape phones: one toast at a time so it never reaches the HUD
  const screen = useScreen()
  const notes = isTouch && screen.h < 540 ? allNotes.slice(-1) : allNotes
  if (isTouch) {
    // phones: centred between the controls, just above the dialogue line; fades in, no sliding
    return (
      <div className="touch-notes pointer-events-none absolute z-20 flex flex-col items-center gap-1.5">
        <AnimatePresence>
          {notes.map((n) => (
            <motion.div key={n.id} initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ duration: 0.25, ease: 'easeOut' }} className="game-panel flex w-fit max-w-[min(300px,100%)] items-start gap-2 !rounded-2xl px-3 py-1.5">
              <span className="text-xl leading-none">{n.emoji}</span>
              <div className="min-w-0">
                <div className="text-[13px] font-bold leading-tight text-[#e5739d]">{n.title}</div>
                <div className="text-[11px] leading-snug text-[#6b5b7b]">{n.text}</div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    )
  }
  return (
    <div className="pointer-events-none absolute z-20 flex flex-col gap-2 bottom-[190px] left-1/2 -translate-x-1/2 sm:translate-x-0 sm:left-auto sm:bottom-auto sm:right-3 sm:top-[72px] w-[260px] items-end">
      <AnimatePresence>
        {notes.map((n) => (
          <motion.div key={n.id} layout initial={{ x: 120, opacity: 0 }} animate={{ x: 0, y: 0, opacity: 1 }} exit={{ x: 120, opacity: 0 }} transition={{ type: 'spring', stiffness: 200, damping: 20 }} className="game-panel flex w-full items-start gap-2 !rounded-2xl px-3 py-2">
            <span className="text-2xl leading-none">{n.emoji}</span>
            <div>
              <div className="text-sm font-bold text-[#e5739d]">{n.title}</div>
              <div className="text-xs text-[#6b5b7b]">{n.text}</div>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

function Banner() {
  const banner = useGame((s) => s.banner)
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[30%] sm:top-[22%] flex justify-center px-4">
      <AnimatePresence>
        {banner && (
          <motion.div key={banner.id} initial={{ scale: 0.4, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 1.1, opacity: 0, y: -20 }} transition={{ type: 'spring', stiffness: 200, damping: 15 }} className="text-center">
            <div className="text-5xl">{banner.emoji}</div>
            <div className="title-text text-3xl sm:text-5xl font-bold max-w-[calc(var(--app-w)*0.92)] break-words">{banner.title}</div>
            <div className="mt-1 inline-block rounded-full bg-white/85 px-4 py-1 text-sm font-semibold text-[#8f74d6]">{banner.subtitle}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default function HUD() {
  const location = useGame((s) => s.location)
  const scene = useGame((s) => s.scene)
  const hearts = useGame((s) => s.hearts.filter(Boolean).length)
  const keys = useGame((s) => s.keys.filter(Boolean).length)
  const found = useGame((s) => Object.keys(s.discovered).length)
  const musicOn = useGame((s) => s.musicOn)
  const muted = useGame((s) => s.muted)
  const showMap = useGame((s) => s.showMap)
  const look = useGame((s) => s.look)
  const phase = useGame((s) => s.phase)
  const isTouch = useGame((s) => s.isTouch)
  const dressing = useGame((s) => s.panel === 'shop' || s.panel === 'customize')
  const screen = useScreen()
  const shortScreen = screen.h < 540 && screen.w > screen.h
  // phones in landscape: a smaller left column that always stops above the joystick
  const compact = isTouch && shortScreen
  const { toggleMusic, toggleMute, togglePause, toggleMap } = useGame.getState()
  const loc = LOCATIONS[location] || LOCATIONS.town
  if (phase === 'finale') return null
  // phones: the wardrobe sheet + Maryam close-up need the whole screen
  if (isTouch && dressing && screen.w < 640) return null

  return (
    <div className="pointer-events-none absolute inset-0 z-10">
      {/* top-left: profile + location + quest */}
      <div className={`pointer-events-auto absolute left-3 top-3 ${isTouch ? 'safe-top safe-left' : ''} ${compact ? 'touch-compact scroll-soft' : ''}`}>
        <div className="game-panel flex items-center gap-3 !rounded-2xl px-3 py-2">
          <div className="grid h-11 w-11 place-items-center rounded-full text-xl font-bold text-white shadow-inner" style={{ background: `linear-gradient(135deg, ${look.outfitColor}, ${look.hairColor})` }}>
            {FRIEND_NAME[0]}
          </div>
          <div>
            <div className="text-base font-bold leading-tight text-[#4a3b5c]">{FRIEND_NAME}</div>
            <AnimatePresence mode="wait">
              <motion.div key={loc.name} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="flex items-center gap-1 text-xs font-medium text-[#8f74d6]">
                <MapPin size={12} /> {loc.emoji} {loc.name}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
        {isTouch ? <TaskPill /> : (<><QuestTracker /><MissionTracker /></>)}
        <div className={`mt-2 gap-1.5 sm:hidden ${compact ? 'hidden' : 'flex'}`}>
          <Stat label="Hearts" icon={<Heart size={16} className="text-[#ff6fa3]" fill="#ff9cc2" />} value={`${hearts}/3`} color="#e5739d" />
          <Stat label="Golden keys" icon={<KeyRound size={16} className="text-[#e0a800]" />} value={`${keys}/3`} color="#c99400" />
          <Stat label="Locations" icon={<MapPin size={16} className="text-[#8f74d6]" />} value={`${found}/5`} color="#8f74d6" />
        </div>
      </div>

      {/* top-right: stats + buttons */}
      <div className={`pointer-events-auto absolute right-3 top-3 flex flex-col items-end gap-2 ${isTouch ? 'safe-top safe-right' : 'sm:flex-row sm:items-center'}`}>
        <div className={`gap-1.5 ${compact ? 'flex' : 'hidden sm:flex'}`}>
          <Stat label="Hearts" icon={<Heart size={16} className="text-[#ff6fa3]" fill="#ff9cc2" />} value={`${hearts}/3`} color="#e5739d" />
          <Stat label="Golden keys" icon={<KeyRound size={16} className="text-[#e0a800]" />} value={`${keys}/3`} color="#c99400" />
          <Stat label="Locations" icon={<MapPin size={16} className="text-[#8f74d6]" />} value={`${found}/5`} color="#8f74d6" />
        </div>
        <div className={compact ? 'flex flex-row gap-1.5' : isTouch ? 'grid grid-cols-2 gap-1.5 sm:flex sm:flex-row' : 'flex flex-col gap-1.5 sm:flex-row'}>
          <ScrapbookButton />
          <button className="icon-btn" onClick={toggleMusic} title="Music">{musicOn ? <Music size={20} /> : <Music2 size={20} className="opacity-40" />}</button>
          <button className="icon-btn" onClick={toggleMute} title="Sound">{muted ? <VolumeX size={20} /> : <Volume2 size={20} />}</button>
          <button className="icon-btn" onClick={toggleMap} title="Map">{<MapIcon size={20} className={showMap ? '' : 'opacity-40'} />}</button>
          <button className="icon-btn" onClick={togglePause} title="Pause (Esc)"><Pause size={20} /></button>
        </div>
        {/* touch devices: minimap lives under the buttons, away from the action-button corner */}
        {isTouch && !shortScreen && (
          <AnimatePresence>{showMap && scene === 'town' && <Minimap size={screen.w < 640 ? 112 : 140} />}</AnimatePresence>
        )}
      </div>

      {isTouch && shortScreen && (
        <div className="absolute left-1/2 -translate-x-1/2 safe-top">
          <AnimatePresence>{showMap && scene === 'town' && <Minimap size={92} />}</AnimatePresence>
        </div>
      )}

      {/* desktop minimap (bottom-right) */}
      {!isTouch && (
        <>
          <div className="absolute bottom-3 right-3 hidden sm:block">
            <AnimatePresence>{showMap && scene === 'town' && <Minimap />}</AnimatePresence>
          </div>
          <div className="absolute right-3 top-[220px] sm:hidden scale-75 origin-top-right">
            <AnimatePresence>{showMap && scene === 'town' && <Minimap />}</AnimatePresence>
          </div>
        </>
      )}

      <InteractPrompt />
      <Notifications />
      <Banner />
    </div>
  )
}
