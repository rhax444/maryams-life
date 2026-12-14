import { player, cam } from './playerState'
import { dog, dogCommand } from './dogState'
import { FRIEND_NAME, DOG } from '../config/gameConfig'
import { audio } from '../audio/sound'
import { groundHeight, COLLIDERS_TOWN } from './layout'
import { resolveBody } from './collision'

// ---------------------------------------------------------------------------
// Story mission: "A Day Out With Friends" (Maryam, Hamna, Tipu and Biscuit)
// Mutable per-frame state lives here (like player/dog); the store only keeps a
// small snapshot for the UI (step, flowers, cones...).
// ---------------------------------------------------------------------------

export const MISSION_TITLE = 'A Day Out With Friends'
export const MISSION_END = 'Some of the best days are spent with your favourite people, making the simplest moments unforgettable. ❤️'

// Places (all on open ground, checked against the town colliders)
export const HAMNA_HOUSE = { x: -33.35, z: -12.65, w: 6, d: 6, rot: Math.PI / 2 } // door faces east, towards the west road
export const HAMNA_DOOR = { x: -29.95, z: -12.65 }
export const TIPU_HOUSE = { x: -12, z: 24, w: 6, d: 6, rot: Math.PI } // on the main road, door facing north
export const TIPU_DOOR = { x: -12, z: 20.6 }
// Roads home from the kiosk (checked clear of trees, benches and the fountain)
const HAMNA_ROUTE = [[21, -8], [5, -8], [4.2, -5], [1.8, -3.5], [1, 11.5], [-16.6, 11.5], [-16.6, -12.65], [-28.35, -12.65]]
const TIPU_ROUTE = [[21, -8], [5, -8], [4.2, -5], [1.8, -3.5], [1, 13.8], [-12, 13.8], [-12, 19]]
export const MEET = { x: -13.2, z: 15.7 } // by the signpost junction
export const KIOSK = { x: 25.3, z: -23 } // "Scoops" ice cream kiosk, counter faces west
export const BRIDGE_SPOT = { x: 1, z: -23.6 }
export const MEADOW = { x: -54.2, z: -9.8 }
// Spread around town along the ride: main road by the café, the lane south, the Rose Garden,
// the shopping street and the park path. Only the next one appears (with a guide arrow).
export const FLOWER_SPOTS = [
  { x: 24, z: 13.2 }, { x: 11.5, z: 32 }, { x: -3.6, z: 49.6 }, { x: 40.6, z: -6 }, { x: 21, z: -8 },
]
export const nextFlower = () => (mission.step === 'flowers' ? mission.flowers.findIndex((f) => !f) : -1)
const BIKE_PARK = [
  { x: -13.3, z: 15.1, facing: Math.PI / 2 }, // Maryam (pink, puppy basket)
  { x: -11.7, z: 14.3, facing: Math.PI / 2 }, // Hamna
  { x: -10.1, z: 15.1, facing: Math.PI / 2 }, // Tipu
]
export const BIKE_COLORS = ['#ff9cc2', '#c8b6f2', '#9fdcbc']

export const FRIEND_LOOKS = {
  hamna: { look: { hairColor: '#3b2622', outfitColor: '#c8b6f2', hairStyle: 'long', hairAccessory: 'flower', skin: '#f2c9a8' }, extras: { top: '#fff6e9' } },
  // Tipu is a boy: short spiky hair, eyebrows, t-shirt, jeans and trainers
  tipu: { look: { hairColor: '#2b2030', outfitColor: '#7fb0e8', hairStyle: 'short', hairAccessory: 'none', hat: 'none', skin: '#e9b896' }, extras: { boy: true, lashes: false, trousers: '#6f8fc8', top: '#9fdcbc', shoes: '#ffffff' } },
}

export const FLAVOURS = [
  { id: 'strawberry', name: 'Strawberry Swirl', emoji: '🍓', color: '#ffb3c8' },
  { id: 'vanilla', name: 'Vanilla Cloud', emoji: '🍦', color: '#fff3d6' },
  { id: 'chocolate', name: 'Chocolate Fudge', emoji: '🍫', color: '#a8745a' },
  { id: 'mint', name: 'Mint Chip', emoji: '🌿', color: '#b8f0d6' },
  { id: 'mango', name: 'Mango Sunshine', emoji: '🥭', color: '#ffd36b' },
  { id: 'blueberry', name: 'Blueberry Dream', emoji: '🫐', color: '#b9c4ff' },
]

// Objectives shown in the tracker; `at` = first step that belongs to each line
export const OBJECTIVES = [
  { id: 'ring', text: "Visit Hamna's House", hint: 'Ring the doorbell and say hi.', at: ['idle', 'hamna'] },
  { id: 'meet', text: 'Meet at the signpost', hint: 'Walk there together with Hamna.', at: ['toMeet'] },
  { id: 'wait', text: 'Wait at the signpost', hint: 'Any minute now...', at: ['waiting'] },
  { id: 'bikes', text: 'Hop on your bike', hint: 'The pink one is yours.', at: ['bikes', 'boarding'] },
  { id: 'flowers', text: 'Collect flowers along the ride', hint: 'Follow the arrow to the next flower.', at: ['flowers'], count: true },
  { id: 'bridge', text: 'Ride to the park bridge', hint: 'Take the path south through the park.', at: ['toBridge', 'bridgePhoto'] },
  { id: 'play', text: 'Head to Picnic Meadow', hint: 'Follow the ⭐ on the map.', at: ['toMeadow', 'play'] },
  { id: 'icecream', text: 'Order at the kiosk', hint: 'Ride over and walk up to the counter.', at: ['toKiosk', 'kiosk', 'eating'] },
  { id: 'photo', text: 'Gather everyone together', hint: 'One last moment to remember.', at: ['finalPhoto', 'finalShot'] },
  { id: 'bye', text: 'Say goodbye to your friends', hint: 'Hamna and Tipu are heading home.', at: ['goodbye'] },
]
const ORDER = OBJECTIVES.flatMap((o) => o.at)
export const objectiveIndex = (step) => (step === 'done' ? OBJECTIVES.length : OBJECTIVES.findIndex((o) => o.at.includes(step)))

// ---------- mutable state ----------
const friend = (name) => ({ name, x: 0, z: 0, y: 0, facing: 0, speed: 0, grounded: true, action: null, actionT: 0, walkPhase: 0, riding: false, mode: 'hidden', tx: 0, tz: 0, sp: 0, gap: 1.6, onArrive: null, look: null })
export const mission = {
  step: 'idle',
  runs: 0, // completed runs (varies the dialogue on replays)
  t: 0, stepT: 0,
  lock: false, // Maryam can't walk during little cut-scenes
  riding: false,
  flowers: [false, false, false, false, false],
  hamna: friend('hamna'),
  tipu: friend('tipu'),
  bikes: BIKE_PARK.map((b) => ({ ...b, shown: false, rider: null, speed: 0 })),
  trail: [],
  shot: null, // { label, t, done } photo request handled by the scene
  basket: { x: 0, y: 0, z: 0, facing: 0 },
}

let store = null // the zustand store's getState/setState, injected to avoid an import cycle
export function bindMissionStore(api) { store = api }
const S = () => store.getState()

// ---------- helpers ----------
function sync(extra = {}) {
  store.setState({ mission: { step: mission.step, flowers: mission.flowers.filter(Boolean).length, runs: mission.runs, cones: mission.cones, ...extra } })
}
function go(step) {
  mission.step = step
  mission.stepT = 0
  sync()
}
// Play a conversation: lines = [[speaker, emoji, text], ...]; consecutive lines by the same speaker are grouped
function talk(lines, done) {
  const groups = []
  for (const [who, emoji, text] of lines) {
    const last = groups[groups.length - 1]
    if (last && last.who === who) last.lines.push(text)
    else groups.push({ who, emoji, lines: [text] })
  }
  const next = (i) => {
    if (i >= groups.length) { done?.(); return }
    const g = groups[i]
    S().say(g.who, g.lines, g.emoji, () => setTimeout(() => next(i + 1), 120))
  }
  next(0)
}
const M = (t) => [FRIEND_NAME, '💖', t]
const H = (t) => ['Hamna', '🌸', t]
const T = (t) => ['Tipu', '😅', t]
const alt = (a, b) => (mission.runs % 2 === 0 ? a : b)
function act(f, action, time = 1.2) { f.action = action; f.actionT = time }
function place(f, x, z, facing) { f.x = x; f.z = z; f.facing = facing; f.speed = 0 }
const faceTo = (f, x, z) => Math.atan2(x - f.x, z - f.z)
const near = (a, x, z, r) => Math.hypot(a.x - x, a.z - z) < r

// ---------- interactables offered by the mission (merged into the player's list) ----------
export function missionInteractables() {
  const st = mission.step, out = []
  if (st === 'done') out.push({ id: 'm-tipu', kind: 'mission', x: TIPU_DOOR.x, z: TIPU_DOOR.z - 0.6, r: 2, label: "Knock on Tipu's door" })
  if (st === 'idle' || st === 'done') out.push({ id: 'm-bell', kind: 'mission', x: HAMNA_DOOR.x + 0.6, z: HAMNA_DOOR.z, r: 2, label: st === 'done' ? 'Ring the doorbell (play again)' : "Ring Hamna's doorbell" })
  if (st === 'bikes') out.push({ id: 'm-bike', kind: 'mission', x: mission.bikes[0].x, z: mission.bikes[0].z, r: 2, label: 'Hop on your bike' })
  if (st === 'toBridge' && near(player, BRIDGE_SPOT.x, BRIDGE_SPOT.z, 4)) out.push({ id: 'm-bridge', kind: 'mission', x: BRIDGE_SPOT.x, z: BRIDGE_SPOT.z, r: 4, label: 'Take a group photo' })
  if (st === 'play') out.push({ id: 'm-fetch', kind: 'mission', x: player.x, z: player.z, r: 1, label: `Play fetch with ${DOG.name}` })
  if (st === 'kiosk') out.push({ id: 'm-kiosk', kind: 'mission', x: KIOSK.x - 2.2, z: KIOSK.z, r: 2.4, label: 'Order ice cream' })
  if (st === 'finalPhoto') out.push({ id: 'm-photo', kind: 'mission', x: player.x, z: player.z, r: 1, label: 'Take a group picture' })
  return out
}

// Where the minimap star points
export function missionTarget() {
  switch (mission.step) {
    case 'idle': return HAMNA_DOOR
    case 'toMeet': case 'waiting': return MEET
    case 'bikes': return mission.bikes[0]
    case 'flowers': { const i = mission.flowers.findIndex((f) => !f); return i >= 0 ? FLOWER_SPOTS[i] : null }
    case 'toBridge': return BRIDGE_SPOT
    case 'toMeadow': return MEADOW
    case 'toKiosk': case 'kiosk': return { x: KIOSK.x - 2.2, z: KIOSK.z }
    default: return null
  }
}

// ---------- start / reset ----------
function resetMission() {
  const { hamna, tipu } = mission
  Object.assign(mission, { lock: false, riding: false, shot: null, cones: null, doorOpen: false, tipuDoorOpen: false, comeOut: null, homeT: null })
  mission.flowers = mission.flowers.map(() => false)
  mission.trail.length = 0
  for (const f of [hamna, tipu]) { f.mode = 'hidden'; f.riding = false; f.solid = false; f.path = null; f.action = null; f.actionT = 0; f.onArrive = null }
  mission.bikes.forEach((b, i) => Object.assign(b, BIKE_PARK[i], { shown: false, rider: null, speed: 0 }))
  player.riding = false
  if (['basket', 'toBasket', 'hopOut'].includes(dog.mode)) { dog.mode = 'follow'; dog.phase = ''; dog.modeT = 0 }
  S().setTreat(null)
}

// ---------- interactions ----------
export function missionInteract(id) {
  const s = S()
  const { hamna, tipu } = mission
  if (id === 'm-bell') {
    resetMission()
    audio.play('ding')
    go('hamna')
    mission.lock = true
    mission.doorOpen = false
    player.facing = faceTo(player, HAMNA_DOOR.x - 0.6, HAMNA_DOOR.z)
    // a moment later (see missionTick): footsteps inside, the door swings open and Hamna steps out
    mission.comeOut = () => {
    place(hamna, HAMNA_DOOR.x - 0.7, HAMNA_DOOR.z, Math.PI / 2)
    hamna.mode = 'script'; hamna.tx = HAMNA_DOOR.x + 1.3; hamna.tz = HAMNA_DOOR.z + 0.4; hamna.sp = 1.8
    hamna.onArrive = () => {
      mission.doorOpen = false // she pulls the door shut behind her
      hamna.facing = faceTo(hamna, player.x, player.z)
      act(hamna, 'wave', 1.4)
      talk(alt([
        M('Heyyy! Finally!'),
        H("Hey! Come on, let's go!"),
        M(`Tipu's meeting us at the signpost, and ${DOG.name} is coming too!`),
        H(`A day out with you AND ${DOG.name}? Best plan ever.`),
        H('Wait... did Tipu say what time?'),
        M("He said 'right on time'. Which means nothing."),
      ], [
        M("Heyyy, it's me again!"),
        H("Another day out? You don't have to ask me twice."),
        H('Is Tipu coming too? Should I bring snacks for the waiting part?'),
        M('Pack a chair. Maybe a book.'),
      ]), () => {
        mission.lock = false
        hamna.mode = 'follow'; hamna.gap = 1.6
        go('toMeet')
        s.notify(MISSION_TITLE, 'Hamna joined you! Head to the signpost to meet Tipu.', '🌸')
      })
    }
    }
    return
  }
  if (id === 'm-tipu') {
    audio.play('ding')
    const lines = ["(from inside) Five more minutes!", "(from inside) I'm not late, I'm resting!", "(from inside) See you tomorrow, Maryam!"]
    setTimeout(() => S().say('Tipu', [lines[(mission.knocks = (mission.knocks || 0) + 1) % lines.length]], '😴'), 700)
    return
  }
  if (id === 'm-bike') {
    // everyone gets on; the puppy runs over and jumps into the basket
    mission.bikes[0].rider = 'maryam'; mission.bikes[1].rider = 'hamna'; mission.bikes[2].rider = 'tipu'
    player.x = mission.bikes[0].x; player.z = mission.bikes[0].z; player.facing = mission.bikes[0].facing
    place(hamna, mission.bikes[1].x, mission.bikes[1].z, mission.bikes[1].facing)
    place(tipu, mission.bikes[2].x, mission.bikes[2].z, mission.bikes[2].facing)
    mission.riding = player.riding = hamna.riding = tipu.riding = true
    hamna.mode = tipu.mode = 'idle'
    mission.lock = true
    dog.mode = 'toBasket'; dog.phase = ''; dog.modeT = 0
    go('boarding')
    audio.play('bell')
    return
  }
  if (id === 'm-bridge') { groupShot('bridge'); return }
  if (id === 'm-fetch') { dogCommand('fetch'); mission.playCount = (mission.playCount || 0) + 1; return }
  if (id === 'm-kiosk') { s.openPanel('icecream'); return }
  if (id === 'm-photo') { groupShot('final'); return }
}

// Everyone lines up, the camera swings round, flash, saved to the scrapbook
function groupShot(kind) {
  const { hamna, tipu } = mission
  dismountAll()
  mission.bikes.forEach((b) => (b.shown = false)) // keep the bikes out of the picture
  mission.lock = true
  let cx, cz, dir // centre of the group and the direction the camera looks from
  if (kind === 'bridge') { cx = BRIDGE_SPOT.x; cz = BRIDGE_SPOT.z - 0.4; dir = 0 } // bridge behind them, camera to the north
  else { cx = KIOSK.x - 3.6; cz = KIOSK.z; dir = (-2 * Math.PI) / 3 } // kiosk behind them, camera to the south-west (clear of trees)
  const fx = Math.sin(dir), fz = Math.cos(dir) // towards the camera
  const rx = Math.cos(dir), rz = -Math.sin(dir) // sideways
  player.x = cx; player.z = cz; player.facing = dir
  place(hamna, cx - rx * 1.05, cz - rz * 1.05, dir); hamna.mode = 'pose'
  place(tipu, cx + rx * 1.05, cz + rz * 1.05, dir); tipu.mode = 'pose'
  dog.mode = 'sit'; dog.phase = ''; dog.x = cx + fx * 0.9 + rx * 0.3; dog.z = cz + fz * 0.9 + rz * 0.3; dog.facing = dir
  cam.shot = { pos: [cx + fx * 6.2, 2.1, cz + fz * 6.2], look: [cx, 1.05, cz] }
  go(kind === 'bridge' ? 'bridgePhoto' : 'finalShot')
  const lines = kind === 'bridge'
    ? [T("Everyone squeeze in! Say 'cheese'!"), M(`${DOG.name}, look at the camera... yes! Good boy!`)]
    : [H('One last picture, all four of us.'), T('Wait, is my hair okay?'), M('Your hair is always okay, Tipu. Smile!')]
  talk(lines, () => {
    act(hamna, 'cheer', 2.2); act(tipu, 'cheer', 2.2); player.action = 'cheer'; player.actionT = 2.2; dog.hopT = 0.5
    mission.shot = { kind, t: 0.9 } // the scene captures the frame
  })
}

// called by the scene once the photo has been taken
export function photoTaken(kind) {
  const s = S()
  const { hamna, tipu } = mission
  cam.shot = null
  if (kind === 'bridge') {
    talk([H("Aww, this one's going straight into the scrapbook."), T(`Break time next? ${DOG.name} has been sooo patient.`)], () => {
      mountAll()
      go('toMeadow')
      s.notify(MISSION_TITLE, 'Ride to Picnic Meadow for a puppy play break!', '🐾')
    })
  } else {
    hamna.mode = tipu.mode = 'idle'
    hamna.facing = faceTo(hamna, player.x, player.z); tipu.facing = faceTo(tipu, player.x, player.z)
    s.setTreat(null) // all the ice cream is gone
    mission.cones = null
    go('goodbye')
    talk(alt([
      H('That was the best day ever. Thank you, Maryam!'),
      T("Same! Even if my legs are already complaining about the cycling."),
      M("Thank you both. Let's do this again soon!"),
      H(`Bye, ${DOG.name}! Be a good boy.`),
      T("See you tomorrow! I'll be on time. Probably. Maybe."),
      M('Haha, bye! Get home safe!'),
    ], [
      H('Another perfect day. Same time next week?'),
      T("Count me in. I'll even set an alarm this time."),
      M('Bye, you two! Get home safe!'),
    ]), () => {
      mission.lock = false
      player.action = 'wave'; player.actionT = 1.6
      act(hamna, 'wave', 1.2); act(tipu, 'wave', 1.2)
      setTimeout(() => {
        rideHome(hamna, 1, HAMNA_ROUTE, () => enterHouse(hamna, HAMNA_DOOR.x - 0.7, HAMNA_DOOR.z, 'doorOpen'))
        rideHome(tipu, 2, TIPU_ROUTE, () => enterHouse(tipu, TIPU_DOOR.x, TIPU_DOOR.z + 0.7, 'tipuDoorOpen'))
        mission.homeT = 0
      }, 1300)
    })
  }
}

// A friend hops on their bike and rides the road home
function rideHome(f, bikeIdx, route, arrive) {
  const b = mission.bikes[bikeIdx]
  b.shown = true; b.rider = f.name
  place(f, f.x, f.z, f.facing)
  f.riding = true; f.solid = true
  f.path = route.map((p) => [...p])
  const [x0, z0] = f.path.shift()
  f.mode = 'script'; f.tx = x0; f.tz = z0; f.sp = 6.5
  f.onArrive = arrive
}
// ...parks the bike by the front door, the door opens, and in they go
function enterHouse(f, ix, iz, doorKey) {
  const b = mission.bikes[f === mission.hamna ? 1 : 2]
  b.rider = null; b.speed = 0
  b.x = f.x + Math.cos(f.facing) * 1.1; b.z = f.z - Math.sin(f.facing) * 1.1; b.facing = f.facing
  f.riding = false; f.solid = false
  mission[doorKey] = true
  audio.play('click')
  setTimeout(() => {
    f.mode = 'script'; f.tx = ix; f.tz = iz; f.sp = 1.8; f.path = null
    f.onArrive = () => {
      f.mode = 'hidden'
      setTimeout(() => { mission[doorKey] = false }, 400)
      if (mission.hamna.mode === 'hidden' && mission.tipu.mode === 'hidden') friendsHome()
    }
  }, 450)
}
// Both friends are home: the adventure is complete and the town is Maryam's to explore
function friendsHome() {
  if (mission.step !== 'goodbye') return
  const s = S()
  mission.runs++
  mission.lock = false
  go('done')
  s.unlockAchievement('dayOut')
  store.setState({ missionComplete: true, missionEnding: true, panel: 'scrapbook' })
  audio.play('reward')
  setTimeout(() => S().notify('Free time!', `Explore the town with ${DOG.name}: shops, parks and gardens are all yours.`, '🐾'), 1500)
}

function dismountAll() {
  const { hamna, tipu } = mission
  const ride = [['maryam', player], ['hamna', hamna], ['tipu', tipu]]
  ride.forEach(([who, c], i) => {
    const b = mission.bikes[i]
    if (b.rider !== who) return
    b.rider = null
    // park the bike just beside the rider
    b.x = c.x + Math.cos(c.facing) * 0.75; b.z = c.z - Math.sin(c.facing) * 0.75; b.facing = c.facing
  })
  mission.riding = player.riding = hamna.riding = tipu.riding = false
  if (dog.mode === 'basket') { dog.mode = 'hopOut'; dog.phase = ''; dog.modeT = 0 }
}
function mountAll() {
  const { hamna, tipu } = mission
  mission.bikes[0].rider = 'maryam'; mission.bikes[1].rider = 'hamna'; mission.bikes[2].rider = 'tipu'
  mission.bikes.forEach((b) => (b.shown = true))
  mission.riding = player.riding = hamna.riding = tipu.riding = true
  hamna.mode = tipu.mode = 'follow'
  // friends hop on beside Maryam
  place(hamna, player.x - Math.sin(player.facing) * 2, player.z - Math.cos(player.facing) * 2, player.facing)
  place(tipu, player.x - Math.sin(player.facing) * 3.6, player.z - Math.cos(player.facing) * 3.6, player.facing)
  mission.lock = false
  mission.trail.length = 0
  dog.mode = 'toBasket'; dog.phase = ''; dog.modeT = 0
}

// Ice cream panel: Maryam picks, the friends pick something different, Biscuit gets a pup cup
export function chooseFlavour(id) {
  const s = S()
  const mine = FLAVOURS.find((f) => f.id === id)
  const others = FLAVOURS.filter((f) => f.id !== id)
  const hamnaF = others[(mission.runs + 1) % others.length]
  const tipuF = others.filter((f) => f !== hamnaF)[(mission.runs + 3) % (others.length - 1)]
  s.closePanel()
  s.setTreat(mine.color)
  mission.cones = { hamna: hamnaF.color, tipu: tipuF.color }
  sync({ cones: mission.cones })
  audio.play('pop')
  go('eating')
  mission.lock = true
  talk([
    H(`${hamnaF.name} for me! ${hamnaF.emoji} My favourite.`),
    T(`${tipuF.name}, obviously. ${tipuF.emoji} Double scoop. Cycling is hungry work.`),
    M(`${mine.name} ${mine.emoji}... and a pup cup for ${DOG.name}!`),
  ], () => {
    dogCommand('feed')
    s.notify(`${DOG.name}'s pup cup`, 'Plain yogurt & banana: pet-safe, no chocolate, no sugar. 🐶', '🍨')
    player.action = 'drink'; player.actionT = 1.6
    act(mission.hamna, 'drink', 1.6); act(mission.tipu, 'drink', 1.6)
    setTimeout(() => talk([
      T(`Look at ${DOG.name}. Eating healthier than me, as usual.`),
      H('Brain freeze! Brain freeze!'),
      M('Okay, before anyone melts... group picture!'),
    ], () => { mission.lock = false; go('finalPhoto') }), 2600)
  })
}

// ---------- per-frame director (called from the scene) ----------
export function missionTick(dt) {
  if (!store) return
  const s = S()
  mission.t += dt
  mission.stepT += dt
  const { hamna, tipu } = mission
  const busy = !!s.dialog || !!s.panel || s.paused

  // Maryam's footsteps for the friends to follow
  const tr = mission.trail, last = tr[tr.length - 1]
  if (!last || Math.hypot(player.x - last.x, player.z - last.z) > 0.4) { tr.push({ x: player.x, z: player.z }); if (tr.length > 160) tr.shift() }

  for (const f of [hamna, tipu]) updateFriend(f, dt, busy)

  if (mission.step === 'goodbye' && mission.homeT != null) {
    mission.homeT += dt
    if (mission.homeT > 50) for (const f of [hamna, tipu]) if (f.mode !== 'hidden') { f.mode = 'hidden'; f.riding = false; f.onArrive = null; friendsHome() }
  }
  if (busy) return
  switch (mission.step) {
    case 'hamna': {
      // ring... footsteps inside... the door opens... Hamna steps out (about 2.5 s)
      const t = mission.stepT
      for (const at of [1.2, 1.55, 1.9]) if (t >= at && t - dt < at) audio.play('step', { volume: 0.5 })
      if (t >= 2.3 && !mission.doorOpen && mission.comeOut) { mission.doorOpen = true; audio.play('click') }
      if (t >= 2.75 && mission.comeOut) { const go2 = mission.comeOut; mission.comeOut = null; go2() }
      break
    }
    case 'toMeet':
      if (near(player, MEET.x, MEET.z, 3) && near(hamna, MEET.x, MEET.z, 5)) {
        go('waiting')
        mission.lock = true
        // Hamna steps up beside Maryam to wait
        hamna.mode = 'script'; hamna.tx = player.x - 1.2; hamna.tz = player.z - 0.5; hamna.sp = 3
        hamna.onArrive = () => { hamna.facing = faceTo(hamna, player.x, player.z) }
        talk(alt([
          H("Where is Tipu? He said he'd be here!"),
          M("I knew we shouldn't have trusted his timing. 😂"),
        ], [
          H('Tipu, Tipu, Tipu... should we start a search party?'),
          M("Give him a minute. Or ten. It's Tipu."),
        ]), () => { mission.waitT = 0 })
      }
      break
    case 'waiting': {
      // a funny little wait: Hamna looks around, taps her foot, Maryam checks the time
      mission.waitT = (mission.waitT || 0) + dt
      const w = mission.waitT
      hamna.facing += Math.sin(w * 2.2) * dt * 1.6
      if (w > 1.2 && w < 1.3) act(hamna, 'wave', 0.8)
      if (w > 2.4 && w < 2.5) { player.action = 'drink'; player.actionT = 0.9 } // checks her "watch"
      if (w > 3.2 && tipu.mode === 'hidden') {
        // here he comes, sprinting down the main road
        place(tipu, MEET.x + 22, MEET.z - 1, -Math.PI / 2)
        mission.bikes.forEach((b) => (b.shown = true)) // he parked them just round the corner
        tipu.mode = 'script'; tipu.tx = MEET.x + 1.6; tipu.tz = MEET.z - 0.9; tipu.sp = 7.4
        tipu.onArrive = () => {
          tipu.facing = faceTo(tipu, player.x, player.z)
          hamna.facing = faceTo(hamna, tipu.x, tipu.z)
          act(tipu, 'cheer', 1.5)
          dog.hopT = 0.6
          talk(alt([
            T("I'm here! I'm here!"),
            H("Wow! You're actually late again. What a surprise!"),
            M('We should celebrate. You almost arrived on time today! 😂'),
            T('In my defence... there was a really interesting cloud.'),
            H('Of course there was.'),
            T('BUT to make up for it... I brought BIKES!'),
            M(`Three bikes? And a little basket seat for ${DOG.name}?!`),
            T('Only the best seat for the best pup.'),
          ], [
            T('Made it! Traffic was terrible!'),
            H('Tipu. You walk everywhere.'),
            M('New personal best though: only a little bit late! 😂'),
            T("Bikes are parked right here. Let's ride before I'm late for that too."),
          ]), () => {
            mission.lock = false
            tipu.mode = 'follow'; tipu.gap = 3
            hamna.mode = 'follow'
            mission.bikes.forEach((b) => (b.shown = true))
            go('bikes')
          })
        }
      }
      break
    }
    case 'boarding':
      if (dog.mode === 'basket') {
        mission.lock = false
        hamna.mode = tipu.mode = 'follow'
        hamna.gap = 2.2; tipu.gap = 2.6
        go('flowers')
        s.notify(MISSION_TITLE, `${DOG.name} hopped into the basket! Collect 5 flowers along the ride.`, '🧺')
        talk([H(`Aww, look at ${DOG.name} in his little basket!`)])
      }
      break
    case 'flowers': {
      FLOWER_SPOTS.forEach((p, i) => {
        if (i === nextFlower() && near(player, p.x, p.z, 1.8)) {
          mission.flowers[i] = true
          audio.play('pop', { rate: 1.1 + i * 0.08 })
          const n = mission.flowers.filter(Boolean).length
          sync()
          s.notify('Flower picked', `${n}/5 for the bouquet`, '🌼')
        }
      })
      if (mission.flowers.every(Boolean)) {
        go('toBridge')
        talk([H(`That's five! ${DOG.name}, please don't eat them.`), T('Bouquet secured. Next stop: the bridge for a photo!')])
      }
      break
    }
    case 'toMeadow':
      if (near(player, MEADOW.x, MEADOW.z, 6)) {
        dismountAll()
        go('play')
        mission.playCount = 0
        hamna.mode = tipu.mode = 'idle'
        place(hamna, MEADOW.x - 1.4, MEADOW.z - 1.6, 0.6); act(hamna, 'sit', 999)
        place(tipu, MEADOW.x + 1.2, MEADOW.z - 1.8, -0.5)
        mission.fetchSeen = false
        talk([T(`Here we are! Stretch those little legs, ${DOG.name}.`), H('Go on, play with him. We\'ll guard the bikes.')], () => {
          dogCommand('chase') // straight off after the butterflies
          s.notify(DOG.name, 'Spotted a butterfly! Then throw the ball for a game of fetch.', '🦋')
        })
      }
      break
    case 'play':
      if (dog.mode === 'fetch') mission.fetchSeen = true
      if (mission.fetchSeen && dog.mode !== 'fetch' && mission.stepT > 4) {
        hamna.actionT = 0
        go('toKiosk')
        mission.lock = true
        talk([
          T('All this playing made me hungry. Ice cream, anyone?'),
          H('Yes! The Scoops kiosk is just past the park.'),
          M(`Hop in, ${DOG.name}! Ice cream time!`),
        ], () => {
          mountAll()
          hamna.gap = 2.2; tipu.gap = 2.6
          s.notify(MISSION_TITLE, 'Ride to the Scoops ice cream kiosk!', '🍦')
        })
      }
      break
    case 'toKiosk':
      if (near(player, KIOSK.x - 2.2, KIOSK.z, 3)) {
        dismountAll()
        hamna.mode = tipu.mode = 'idle'
        place(hamna, KIOSK.x - 3.4, KIOSK.z + 1.4, Math.PI / 2); place(tipu, KIOSK.x - 3.2, KIOSK.z - 1.5, Math.PI / 2)
        go('kiosk')
        act(hamna, 'cheer', 1.4)
        talk([
          T('That cycling was harder than I expected!'),
          H('You were the one who wanted to take the long way! 😂'),
          M('At least we earned this ice cream.'),
        ])
      }
      break
    default:
  }
}

// Friends: follow Maryam's footsteps, walk scripted paths, or stand for a photo
function updateFriend(f, dt, busy) {
  if (f.actionT > 0) f.actionT -= dt
  if (f.mode === 'hidden' || f.mode === 'pose') { f.speed = 0; return }
  if (f.mode === 'idle') {
    f.speed = 0
    if (!f.riding && f.action !== 'sit' && near(f, player.x, player.z, 5)) f.facing = turn(f.facing, faceTo(f, player.x, player.z), dt * 3)
    return
  }
  let tx, tz, maxSp
  if (f.mode === 'script') { tx = f.tx; tz = f.tz; maxSp = f.sp }
  else {
    // a point on Maryam's trail, `gap` metres behind her
    const tr = mission.trail
    let acc = 0, px = player.x, pz = player.z
    tx = px; tz = pz
    for (let i = tr.length - 1; i >= 0; i--) {
      const seg = Math.hypot(tr[i].x - px, tr[i].z - pz)
      if (acc + seg >= f.gap && seg > 1e-6) {
        const k = (f.gap - acc) / seg
        tx = px + (tr[i].x - px) * k; tz = pz + (tr[i].z - pz) * k
        break
      }
      acc += seg
      px = tr[i].x; pz = tr[i].z
      tx = px; tz = pz
    }
    // riding: fan out diagonally behind Maryam (Hamna left, Tipu right) so nobody blocks the view
    if (f.riding) {
      const ddx = player.x - tx, ddz = player.z - tz, dl = Math.hypot(ddx, ddz)
      if (dl > 0.2) { const side = f === mission.hamna ? -1.15 : 1.15; tx += (ddz / dl) * side; tz -= (ddx / dl) * side }
    }
    maxSp = (f.riding ? 12.5 : 8.2) * (busy ? 0 : 1)
  }
  const dx = tx - f.x, dz = tz - f.z, d = Math.hypot(dx, dz)
  if (f.mode === 'follow') {
    // cruise at Maryam's (eased) speed and close the gap gently: no stop-start surging
    const lead = player.riding ? player.rideSpd || 0 : player.speed
    const want = Math.min(maxSp, Math.max(0, lead + (d - 0.3) * 2.5))
    f.sp2 = (f.sp2 || 0) + (want - (f.sp2 || 0)) * Math.min(1, dt * 5)
    if (d > 0.01) {
      const step = Math.min(d, f.sp2 * dt)
      f.x += (dx / d) * step; f.z += (dz / d) * step
    }
    f.speed = f.sp2
    if (d > 0.3 && f.sp2 > 0.3) f.facing = turn(f.facing, Math.atan2(dx, dz), dt * (f.riding ? 5 : 9))
    else if (!f.riding && f.sp2 < 0.3) f.facing = turn(f.facing, faceTo(f, player.x, player.z), dt * 4)
  } else if (d > (f.path && f.path.length ? (f.riding ? 1.2 : 0.5) : 0.15)) {
    f.sp2 = (f.sp2 || 0) + (maxSp - (f.sp2 || 0)) * Math.min(1, dt * (f.riding ? 2 : 6))
    const step = Math.min(d, f.sp2 * dt)
    f.x += (dx / d) * step; f.z += (dz / d) * step
    f.speed = f.sp2
    f.facing = turn(f.facing, Math.atan2(dx, dz), dt * (f.riding ? 4 : 9))
    if (f.solid) { _pos.x = f.x; _pos.z = f.z; resolveBody(_pos, f.facing, f.riding, COLLIDERS_TOWN); f.x = _pos.x; f.z = _pos.z }
  } else if (f.path && f.path.length) {
    const [nx, nz] = f.path.shift() // on to the next corner, without stopping
    f.tx = nx; f.tz = nz
  } else {
    f.speed = f.sp2 = 0
    if (f.onArrive) { const cb = f.onArrive; f.onArrive = null; f.mode = 'idle'; cb() }
    else if (!f.riding) f.facing = turn(f.facing, faceTo(f, player.x, player.z), dt * 4)
  }
  // far behind (e.g. after a long sprint)? catch up quietly
  if (f.mode === 'follow' && d > 22) { f.x = tx; f.z = tz }
  if (f.mode === 'follow') {
    // walk around trees, lamps, benches and walls instead of through them
    _pos.x = f.x; _pos.z = f.z
    resolveBody(_pos, f.facing, f.riding, COLLIDERS_TOWN)
    // ...and keep a little personal space from Maryam and the other friend (friends give way)
    const other = f === mission.hamna ? mission.tipu : mission.hamna
    keepApart(_pos, player, f.riding ? 1.05 : 0.8)
    if (other.mode !== 'hidden') keepApart(_pos, other, f.riding ? 1.05 : 0.75)
    f.x = _pos.x; f.z = _pos.z
  }
}
const _pos = { x: 0, z: 0 }
function keepApart(p, o, min) {
  const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz)
  if (d >= min || d < 1e-4) return
  p.x = o.x + (dx / d) * min; p.z = o.z + (dz / d) * min
}

// Hamna and Tipu as solid circles for Maryam's collisions (reused objects, no per-frame garbage)
const _friendCircles = [{ type: 'circle', x: 0, z: 0, r: 0.36, h: 2 }, { type: 'circle', x: 0, z: 0, r: 0.36, h: 2 }]
const _withFriends = []
export function friendColliders(base) {
  const fs = [mission.hamna, mission.tipu].filter((f) => f.mode !== 'hidden' && f.mode !== 'script')
  if (!fs.length) return base
  _withFriends.length = 0
  for (const c of base) _withFriends.push(c)
  fs.forEach((f, i) => { const c = _friendCircles[i]; c.x = f.x; c.z = f.z; c.r = f.riding ? 0.5 : 0.36; _withFriends.push(c) })
  return _withFriends
}
const turn = (a, b, k) => { let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI; if (d < -Math.PI) d += Math.PI * 2; return a + d * Math.min(1, k) }

// Runs at the end of Player's frame, after Maryam has moved and before the puppy and the camera:
// bikes, friends and the basket all use this frame's positions, so nothing lags a frame behind.
export const sceneObjs = { hamna: null, tipu: null, bikes: [] }
export function syncRide() {
  const riders = { maryam: player, hamna: mission.hamna, tipu: mission.tipu }
  mission.bikes.forEach((b, i) => {
    const r = b.rider && riders[b.rider]
    if (r) { b.x = r.x; b.z = r.z; b.facing = r.facing; b.speed = r === player ? player.rideSpd || 0 : r.speed || 0 } else b.speed = 0
    const o = sceneObjs.bikes[i]
    if (o) {
      o.visible = b.shown || !!b.rider
      o.position.set(b.x, r === player ? player.y : groundHeight(b.x, b.z), b.z)
      o.rotation.set(0, b.facing, b.rider ? 0 : 0.12) // parked bikes lean on their stand
    }
  })
  for (const k of ['hamna', 'tipu']) {
    const f = mission[k], o = sceneObjs[k]
    if (!o) continue
    o.visible = f.mode !== 'hidden'
    o.position.set(f.x, groundHeight(f.x, f.z), f.z)
    o.rotation.y = f.facing
  }
  // basket spot on the back of Maryam's bike (the puppy reads this right after)
  const b0 = mission.bikes[0], bf = b0.facing
  mission.basket.x = b0.x - Math.sin(bf) * 0.62; mission.basket.z = b0.z - Math.cos(bf) * 0.62
  mission.basket.y = (b0.rider ? player.y : groundHeight(b0.x, b0.z)) + 0.74; mission.basket.facing = bf
  dog.basket = mission.basket
}

export const missionStepOrder = ORDER
if (import.meta.env.DEV) window.__mission = { mission, missionInteractables, chooseFlavour, sceneObjs }
