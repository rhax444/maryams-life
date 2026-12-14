// Biscuit: Maryam's fluffy puppy companion.
// Built from primitives in the same pastel style as the characters. A small "brain" runs every
// frame: it follows Maryam along her own footsteps (so it never gets stuck behind buildings),
// respects every collider including water, and plays the pet-menu activities.
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useGame, isBusy } from '../../store/useGame'
import { player, playAction } from '../../game/playerState'
import { dog } from '../../game/dogState'
import { resolveCollisions, isBlocked, lineClear } from '../../game/collision'
import { COLLIDERS_TOWN, COLLIDERS_SECRET, WALK_R, groundHeight, onRoad, interiorAt } from '../../game/layout'
import { DOG } from '../../config/gameConfig'
import { audio } from '../../audio/sound'
import { useTextTexture } from './Props'
import { useHeartGeometry } from './Collectibles'

const R = 0.3 // collision radius
const FUR = '#f5dfc4', CARAMEL = '#e3b487', CREAM = '#fff8ef', COLLAR = '#ffb3cf', GOLD = '#ffd54a'
const pick = (a) => a[Math.floor(Math.random() * a.length)]
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
function angleDiff(a, b) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI
  if (d < -Math.PI) d += Math.PI * 2
  return d
}
const angleLerp = (a, b, k) => a + angleDiff(a, b) * k
// local (x right-left, z forward) -> world offset for a body facing `f`
const rot = (lx, lz, f) => [lx * Math.cos(f) + lz * Math.sin(f), -lx * Math.sin(f) + lz * Math.cos(f)]

// ------------------------------------------------------------------ brain
const nav = {
  wp: null, direct: false, replanT: 0, stuckT: 0, idleT: 0, diceT: 0, prevDist: 0, approach: 0,
  settleT: 0, bestDist: 0, noProgT: 0, flowerCd: 25, chaseCd: 10, rollCd: 14, barkCd: 0, anim: 0,
  bf: { on: false, x: 0, y: 1, z: 0, cx: 0, cz: 0, t: 0, away: 0 },
}

function ctx() {
  const s = useGame.getState()
  const town = s.scene === 'town'
  return { s, town, colliders: town ? COLLIDERS_TOWN : COLLIDERS_SECRET, active: (c) => (c === 'locked' ? !s.unlocked : true) }
}

function walkable(x, z, c, pad = 0) {
  if (c.town && Math.hypot(x, z) > WALK_R - 0.5) return false
  return !isBlocked(x, z, R + pad, c.colliders, c.active)
}

// a free spot around Maryam, preferring the given local direction
function spotNearPlayer(c, lx, lz) {
  const base = Math.atan2(lx, lz), dist = Math.hypot(lx, lz)
  for (const off of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI]) {
    for (const d of [dist, dist * 0.75]) {
      const [ox, oz] = rot(Math.sin(base + off) * d, Math.cos(base + off) * d, player.facing)
      const x = player.x + ox, z = player.z + oz
      if (walkable(x, z, c, 0.02) && lineClear(player.x, player.z, x, z, R * 0.8, c.colliders, c.active)) return { x, z }
    }
  }
  return { x: player.x, z: player.z }
}

function teleportNearPlayer(c) {
  const p = spotNearPlayer(c, 0.9, -1.1)
  dog.x = p.x; dog.z = p.z; dog.speed = 0
  dog.facing = player.facing
  dog.poofT = 0.7
  nav.wp = null; nav.stuckT = 0
}

// Step towards a point with collisions; returns distance actually moved
function stepTo(tx, tz, maxSpeed, dt, c, stop = 0.12) {
  const dx = tx - dog.x, dz = tz - dog.z
  const d = Math.hypot(dx, dz)
  const want = d > stop ? Math.min(maxSpeed, (d - stop) * 4 + 0.8) : 0
  dog.speed += (want - dog.speed) * Math.min(1, dt * 7)
  if (d < 1e-3 || dog.speed < 0.02) return 0
  const step = Math.min(dog.speed * dt, d)
  const p = { x: dog.x + (dx / d) * step, z: dog.z + (dz / d) * step }
  resolveCollisions(p, R, c.colliders, c.active)
  if (c.town) {
    const r = Math.hypot(p.x, p.z)
    if (r > WALK_R) { p.x *= WALK_R / r; p.z *= WALK_R / r }
  }
  const moved = Math.hypot(p.x - dog.x, p.z - dog.z)
  if (moved > 0.002 || want > 0.5) dog.facing = angleLerp(dog.facing, Math.atan2(dx, dz), Math.min(1, dt * 9))
  dog.x = p.x; dog.z = p.z
  // stuck detection: wants to move but doesn't
  if (want > 1 && moved < want * dt * 0.25) nav.stuckT += dt
  else nav.stuckT = Math.max(0, nav.stuckT - dt * 2)
  return moved
}

// Walk to `goal`, going straight if the way is clear, otherwise along Maryam's footsteps
function navigate(goal, maxSpeed, dt, c, stop = 0.12) {
  nav.replanT -= dt
  if (nav.replanT <= 0 || !nav.wp) {
    nav.replanT = 0.22
    if (lineClear(dog.x, dog.z, goal.x, goal.z, R * 0.85, c.colliders, c.active)) { nav.direct = true; nav.wp = null }
    else {
      nav.direct = false
      const tr = dog.trail
      let found = null
      for (let i = tr.length - 1; i >= 0; i -= i > 6 ? 2 : 1) {
        if (lineClear(dog.x, dog.z, tr[i].x, tr[i].z, R * 0.85, c.colliders, c.active)) { found = tr[i]; break }
      }
      if (!found && tr.length) { // closest footstep as a last resort
        let best = Infinity
        for (const p of tr) { const d = (p.x - dog.x) ** 2 + (p.z - dog.z) ** 2; if (d < best) { best = d; found = p } }
      }
      nav.wp = found
    }
  }
  if (nav.direct || !nav.wp) return stepTo(goal.x, goal.z, maxSpeed, dt, c, stop)
  // reached a footstep: move on to the next one right away
  if (Math.hypot(nav.wp.x - dog.x, nav.wp.z - dog.z) < 0.3) {
    const i = dog.trail.indexOf(nav.wp)
    const next = i >= 0 ? dog.trail[i + 1] : null
    if (next && lineClear(dog.x, dog.z, next.x, next.z, R * 0.85, c.colliders, c.active)) { nav.wp = next; nav.replanT = 0.3 }
  }
  return stepTo(nav.wp.x, nav.wp.z, maxSpeed, dt, c, 0.05)
}

function setMode(mode, phase = '') { dog.mode = mode; dog.phase = phase; dog.modeT = 0 }
function setPhase(phase) { dog.phase = phase; dog.modeT = 0 }
function faceMaryam(k = 1) { dog.facing = angleLerp(dog.facing, Math.atan2(player.x - dog.x, player.z - dog.z), k) }
function maryamFacesDog(k = 1) { player.facing = angleLerp(player.facing, Math.atan2(dog.x - player.x, dog.z - player.z), k) }
function bark(volume = 0.55) {
  if (nav.barkCd > 0) return
  nav.barkCd = 1.2
  const d = Math.hypot(player.x - dog.x, player.z - dog.z)
  if (d < 14) audio.play('woof', { rate: 1.05 + Math.random() * 0.3, volume: volume * (1 - d / 16) })
}

// Where the thrown ball lands: as far as possible (≤ 9 m) along a clear, dry line
function throwTarget(c) {
  const maxD = c.town ? 9 : 4.5
  for (const off of [0, 0.5, -0.5, 1.1, -1.1, Math.PI / 2, -Math.PI / 2, Math.PI]) {
    const a = player.facing + off
    let last = null
    for (let d = 1.5; d <= maxD; d += 0.5) {
      const x = player.x + Math.sin(a) * d, z = player.z + Math.cos(a) * d
      if (!walkable(x, z, c, 0.1)) break
      last = { x, z, d }
    }
    if (last && last.d >= 3) return last
  }
  return null
}

function startActivity(id, c) {
  const s = c.s
  if (id === 'chase') { startChase(c); return }
  if (id === 'fetch') {
    const target = throwTarget(c)
    if (!target) { s.notify(DOG.name, 'Not enough room to throw here. Try somewhere more open!', '🎾'); return }
    setMode('fetch', 'throw')
    dog.ball.state = 'hand'; dog.ball.tx = target.x; dog.ball.tz = target.z
    dog.own.length = 0
    playAction('throw', 0.75)
    dog.lockT = 0.75
    dog.hopT = 0.6
    return
  }
  if (id === 'cuddle') {
    setMode('cuddle', 'approach')
    playAction('sit', 1e6)
    dog.hopT = 0.4
    return
  }
  // pet / feed / tug: puppy comes to the front of Maryam first
  setMode(id, 'approach')
  dog.lockT = 9
  dog.hopT = 0.7
  if (id === 'feed') dog.treat = pick(DOG.treats)
  const sp = spotNearPlayer(c, 0, id === 'tug' ? 1.15 : 0.82)
  dog.spot = sp
}

function endActivity(note, emoji = '🐶') {
  dog.lockT = 0
  dog.hopT = 0.9
  dog.heartsT = Math.max(dog.heartsT, 1.6)
  bark(0.6)
  if (note) useGame.getState().notify(DOG.name, note, emoji)
  setMode('sit')
}

function think(dt, t) {
  const c = ctx()
  const { s } = c
  nav.barkCd -= dt
  if (dog.hopT > 0) dog.hopT -= dt
  if (dog.heartsT > 0) dog.heartsT -= dt
  if (dog.poofT > 0) dog.poofT -= dt
  if (dog.lockT > 0) dog.lockT -= dt
  dog.modeT += dt

  // new scene (Secret House, restart): appear right next to Maryam
  if (dog.scene !== s.scene) {
    dog.scene = s.scene
    dog.trail.length = 0
    dog.ball.state = 'none'; dog.mouth = null; dog.lockT = 0
    if (dog.mode !== 'cuddle') setMode('sit')
    teleportNearPlayer(c)
    dog.poofT = 0
  }

  // breadcrumbs of Maryam's walk
  const tr = dog.trail, last = tr[tr.length - 1]
  if (!last || Math.hypot(player.x - last.x, player.z - last.z) > 0.55) {
    tr.push({ x: player.x, z: player.z })
    if (tr.length > 140) tr.shift()
  }

  const dist = Math.hypot(player.x - dog.x, player.z - dog.z)
  nav.approach = (nav.prevDist - dist) / Math.max(dt, 1e-3)
  nav.prevDist = dist
  const maryamMoving = player.speed > 0.6
  nav.idleT = maryamMoving ? 0 : nav.idleT + dt
  const playing = s.phase === 'playing'
  const free = playing && !isBusy(s)

  // following, standing still and not getting any closer for a while? (lost the trail)
  if (dog.mode === 'follow' && dist > 3 && player.speed < 3) {
    if (dist < nav.bestDist - 0.3) { nav.bestDist = dist; nav.noProgT = 0 } else nav.noProgT += dt
  } else { nav.bestDist = dist; nav.noProgT = 0 }

  // never lost: too far away or stuck for a while -> pop up next to Maryam
  // on the bike ride: never "lost" (if the run to the bike gets stuck, she just hops in)
  if (dog.mode === 'toBasket' && (dist > 24 || nav.stuckT > 1.4 || nav.noProgT > 3)) { nav.noProgT = 0; nav.stuckT = 0; setMode('basket') }
  if (dog.mode !== 'basket' && dog.mode !== 'hopOut' && (dist > 24 || nav.stuckT > 1.4 || nav.noProgT > 3)) {
    nav.noProgT = 0; nav.bestDist = 0
    if (dog.mode === 'fetch') { dog.ball.state = 'none'; dog.mouth = null; dog.lockT = 0 }
    if (!['cuddle'].includes(dog.mode)) setMode('follow')
    teleportNearPlayer(c)
  }

  if (dog.cmd) { const id = dog.cmd; dog.cmd = null; startActivity(id, c) }

  let wag = 0.35
  switch (dog.mode) {
    // ---------------- following ----------------
    case 'follow':
    case 'sit': {
      // where to be: at heel on the leash, a little behind while walking, at her side when she stops
      const running = player.speed > 5
      const [lx, lz] = dog.leash ? [-0.85, 0.15] : maryamMoving ? [0.75, -1.5] : [0.95, 0.55]
      const [ox, oz] = rot(lx, lz, player.facing)
      let goal = { x: player.x + ox, z: player.z + oz }, stop = 0.15
      if (!walkable(goal.x, goal.z, c)) { goal = { x: player.x, z: player.z }; stop = 1.1 }
      const gd = Math.hypot(goal.x - dog.x, goal.z - dog.z)
      if (dog.mode === 'sit') {
        // stay sitting until Maryam walks off
        if (gd > (dog.leash ? 1.2 : 2.2) || dist > 2.8) setMode('follow')
        else { faceMaryam(Math.min(1, dt * 3)); dog.speed *= 0.8 }
      }
      if (dog.mode === 'follow') {
        const far = dist > 5
        const max = far ? 9 : running ? 8.4 : maryamMoving ? 4.8 : 3.6
        navigate(goal, max, dt, c, stop)
        if (gd < stop + 0.25 && !maryamMoving) nav.settleT += dt
        else nav.settleT = 0
        if (nav.settleT > 0.7) { nav.settleT = 0; setMode('sit') }
        wag = far ? 0.6 : 0.45
      }
      // tail goes wild when Maryam comes towards the puppy
      if (nav.approach > 1 && dist < 5) wag = 1
      // idle personality
      if (dog.mode === 'sit' && free) {
        nav.flowerCd -= dt; nav.chaseCd -= dt; nav.rollCd -= dt
        if (nav.idleT > 26 && !dog.leash) { setMode('sleep'); break }
        nav.diceT -= dt
        if (nav.idleT > 5 && nav.diceT <= 0) {
          nav.diceT = 1
          const onGrass = c.town && !onRoad(dog.x, dog.z, 0.2) && !interiorAt(dog.x, dog.z)
          const r = Math.random()
          if (c.town && nav.chaseCd <= 0 && r < 0.07) startChase(c)
          else if (onGrass && nav.rollCd <= 0 && r < 0.12) { nav.rollCd = 18; setMode('roll'); bark(0.3) }
          else if (c.town && nav.flowerCd <= 0 && r < 0.16) startFlower(c)
        }
      }
      break
    }
    case 'sleep':
      wag = 0
      if (maryamMoving || dist > 3.5) setMode('wake')
      break
    case 'wake':
      wag = 0.5
      if (dog.modeT > 0.9) setMode('follow')
      break
    case 'roll':
      wag = 0.8
      if (dog.modeT > 1.7) { setMode('sit'); dog.hopT = 0.4 }
      if (maryamMoving && dog.modeT > 0.6) setMode('follow')
      break

    // ---------------- butterfly chase ----------------
    case 'chase': {
      const bf = nav.bf
      bf.t += dt
      wag = 0.9
      const k = bf.t
      bf.x = bf.cx + Math.sin(k * 1.7) * 2.2 + Math.sin(k * 3.1) * 0.6
      bf.z = bf.cz + Math.cos(k * 1.3) * 2.0 + Math.cos(k * 2.7) * 0.5
      bf.y = 0.7 + Math.abs(Math.sin(k * 2.3)) * 0.6
      stepTo(bf.x, bf.z, 4.6, dt, c, 0.25)
      nav.stuckT = 0 // the butterfly may flutter over a hedge; that's fine, no catch-up teleport
      if (Math.hypot(bf.x - dog.x, bf.z - dog.z) < 0.9 && dog.hopT <= 0) { dog.hopT = 0.45; if (Math.random() < 0.3) bark(0.35) }
      if (bf.t > 6 || maryamMoving || !free) { bf.away = 1; bf.on = false; setMode(maryamMoving ? 'follow' : 'sit') }
      break
    }

    // ---------------- little flower surprise ----------------
    case 'flower': {
      wag = 0.7
      if (dist > 8 || !free) { dog.mouth = null; setMode('follow'); break }
      if (dog.phase === 'go') {
        const moved = stepTo(dog.spot.x, dog.spot.z, 3.4, dt, c, 0.1)
        if (Math.hypot(dog.spot.x - dog.x, dog.spot.z - dog.z) < 0.2 || (moved < 0.001 && dog.modeT > 0.5) || dog.modeT > 4) setPhase('pick')
      } else if (dog.phase === 'pick') {
        if (dog.modeT > 0.5) dog.mouth = 'flower'
        if (dog.modeT > 1.0) setPhase('return')
      } else if (dog.phase === 'return') {
        const sp = spotNearPlayer(c, 0, 0.8)
        navigate(sp, 3.8, dt, c, 0.1)
        if (Math.hypot(sp.x - dog.x, sp.z - dog.z) < 0.25 || dog.modeT > 6) { setPhase('give'); faceMaryam() }
      } else if (dog.phase === 'give') {
        faceMaryam(Math.min(1, dt * 6))
        if (dog.modeT > 0.4 && dog.mouth) {
          dog.mouth = null
          const [fx, fz] = rot(0, 0.42, dog.facing)
          dog.flower.state = 'ground'; dog.flower.x = dog.x + fx; dog.flower.z = dog.z + fz; dog.flower.t = 0
          audio.play('pop', { rate: 1.4, volume: 0.5 })
          s.notify(DOG.name, DOG.notes.flower, '🌼')
          dog.heartsT = 2
        }
        if (dog.modeT > 1.1) { dog.hopT = 0.6; setMode('sit') }
      }
      break
    }

    // ---------------- pet menu activities ----------------
    case 'pet':
    case 'feed':
    case 'tug': {
      wag = 0.8
      if (dog.phase === 'approach') {
        maryamFacesDog(Math.min(1, dt * 5))
        navigate(dog.spot, 4.5, dt, c, 0.06)
        const d = Math.hypot(dog.spot.x - dog.x, dog.spot.z - dog.z)
        if (d < 0.14 || dog.modeT > 3) {
          if (d > 0.5) { dog.x = dog.spot.x; dog.z = dog.spot.z; dog.poofT = 0.5 }
          dog.speed = 0
          faceMaryam()
          player.facing = Math.atan2(dog.x - player.x, dog.z - player.z)
          setPhase('do')
          if (dog.mode === 'pet') { playAction('pet', 2.6); dog.lockT = 2.6 }
          if (dog.mode === 'feed') { playAction('feed', 2.7); dog.lockT = 2.7 }
          if (dog.mode === 'tug') { playAction('tug', 3.2); dog.lockT = 3.2; dog.mouth = 'rope'; audio.play('squeak') }
        }
      } else if (dog.phase === 'do') {
        faceMaryam(Math.min(1, dt * 8))
        if (dog.mode === 'pet') {
          wag = 1; dog.heartsT = Math.max(dog.heartsT, 0.5)
          if (dog.modeT > 2.6) { setPhase('happy') }
        } else if (dog.mode === 'feed') {
          wag = 1
          if (dog.modeT > 1.0 && !dog.crunched) { dog.crunched = true; audio.play('crunch', { volume: 0.7 }) }
          if (dog.modeT > 2.7) { dog.crunched = false; setPhase('happy') }
        } else {
          wag = 1
          if (Math.random() < dt * 1.2) audio.play('squeak', { rate: 0.9 + Math.random() * 0.4, volume: 0.6 })
          if (dog.modeT > 3.2) { setPhase('happy'); dog.ropeT = 1.8 }
        }
      } else if (dog.phase === 'happy') {
        wag = 1
        if (dog.modeT < 0.05) { dog.hopT = 0.9; bark(0.6) }
        if (dog.modeT > 0.9) {
          const note = dog.mode === 'pet' ? pick(DOG.notes.pet) : dog.mode === 'feed' ? `${DOG.name} loved the ${dog.treat}! 💗` : pick(DOG.notes.tug)
          endActivity(note, dog.mode === 'feed' ? '🍪' : dog.mode === 'tug' ? '🪢' : '💗')
        }
      }
      break
    }

    case 'fetch': {
      wag = 1
      const b = dog.ball
      if (dog.modeT > 16 && dog.phase !== 'throw') { b.state = 'fade'; b.t = 0; dog.mouth = null; setMode('follow'); break }
      if (dog.phase === 'throw') {
        faceMaryam(Math.min(1, dt * 5))
        if (dog.modeT > 0.38 && b.state === 'hand') {
          const [hx, hz] = rot(-0.2, 0.3, player.facing)
          b.fx = player.x + hx; b.fz = player.z + hz
          b.state = 'fly'; b.t = 0; b.dur = 0.45 + Math.hypot(b.tx - b.fx, b.tz - b.fz) * 0.06
          audio.play('jump', { rate: 1.4, volume: 0.5 })
          setPhase('chase'); bark(0.55)
        }
      } else if (dog.phase === 'chase') {
        dog.own.push({ x: dog.x, z: dog.z })
        stepTo(b.tx, b.tz, 8.6, dt, c, 0.3)
        if (b.state === 'ground' && Math.hypot(b.tx - dog.x, b.tz - dog.z) < 0.55) setPhase('grab')
        if (dog.modeT > 6) setPhase('grab')
      } else if (dog.phase === 'grab') {
        dog.speed *= 0.8
        if (dog.modeT > 0.35) { dog.mouth = 'ball'; b.state = 'mouth'; setPhase('return'); audio.play('pop', { rate: 1.6, volume: 0.4 }) }
      } else if (dog.phase === 'return') {
        const sp = spotNearPlayer(c, 0, 0.8)
        // straight back if possible, otherwise the way it came
        if (lineClear(dog.x, dog.z, sp.x, sp.z, R * 0.85, c.colliders, c.active) || !dog.own.length) stepTo(sp.x, sp.z, 6.5, dt, c, 0.1)
        else {
          const p = dog.own[dog.own.length - 1]
          stepTo(p.x, p.z, 6.5, dt, c, 0.05)
          if (Math.hypot(p.x - dog.x, p.z - dog.z) < 0.25) dog.own.pop()
        }
        if (Math.hypot(sp.x - dog.x, sp.z - dog.z) < 0.25) { setPhase('drop'); faceMaryam() }
        if (dog.modeT > 9) { dog.x = sp.x; dog.z = sp.z; dog.poofT = 0.5; setPhase('drop') }
      } else if (dog.phase === 'drop') {
        faceMaryam(Math.min(1, dt * 6))
        if (dog.modeT > 0.35 && dog.mouth) {
          dog.mouth = null
          const [fx, fz] = rot(0, 0.45, dog.facing)
          b.state = 'ground'; b.tx = dog.x + fx; b.tz = dog.z + fz; b.t = 10
        }
        if (dog.modeT > 1.2) { b.state = 'fade'; b.t = 0; endActivity(pick(DOG.notes.fetch), '🎾') }
      }
      break
    }

    case 'cuddle': {
      wag = 0.55
      const sp = spotNearPlayer(c, 0.62, 0.05)
      if (dog.phase === 'approach') {
        navigate(sp, 4, dt, c, 0.05)
        if (Math.hypot(sp.x - dog.x, sp.z - dog.z) < 0.12 || dog.modeT > 3) {
          dog.x = sp.x; dog.z = sp.z; dog.speed = 0
          setPhase('snug')
          s.notify(DOG.name, DOG.notes.cuddle, '💞')
          dog.heartsT = 2.5
        }
      } else {
        dog.facing = angleLerp(dog.facing, player.facing - 0.5, Math.min(1, dt * 4))
        if (Math.random() < dt * 0.15) dog.heartsT = 1.6
      }
      if (!(player.action === 'sit' && player.actionT > 0)) setMode('follow')
      break
    }
    // ---------------- bike ride with the friends ----------------
    case 'toBasket': {
      const b = dog.basket
      if (!b) { setMode('follow'); break }
      wag = 1
      nav.stuckT = 0
      if (dog.phase !== 'jump') {
        stepTo(b.x, b.z, 6, dt, c, 0.05)
        if (Math.hypot(b.x - dog.x, b.z - dog.z) < 0.8 || dog.modeT > 4) { dog.phase = 'jump'; dog.modeT = 0; dog.jx = dog.x; dog.jz = dog.z; bark(0.5) }
      } else {
        // a happy little leap up into the basket
        const k = Math.min(1, dog.modeT / 0.45)
        dog.x = dog.jx + (b.x - dog.jx) * k; dog.z = dog.jz + (b.z - dog.jz) * k
        dog.yOverride = b.y * k + Math.sin(k * Math.PI) * 0.55
        dog.facing = angleLerp(dog.facing, b.facing, Math.min(1, dt * 8))
        if (k >= 1) { setMode('basket'); dog.heartsT = 1.4 }
      }
      break
    }
    case 'basket': {
      const b = dog.basket
      dog.x = b.x; dog.z = b.z; dog.yOverride = b.y; dog.facing = b.facing
      wag = 1
      nav.stuckT = 0
      break
    }
    case 'hopOut': {
      const b = dog.basket
      const side = b.facing + Math.PI / 2
      const k = Math.min(1, dog.modeT / 0.45)
      dog.x = b.x + Math.sin(side) * 0.9 * k; dog.z = b.z + Math.cos(side) * 0.9 * k
      dog.yOverride = b.y * (1 - k) + Math.sin(k * Math.PI) * 0.45 + (c.town ? groundHeight(dog.x, dog.z) * k : 0)
      nav.stuckT = 0
      if (k >= 1) { dog.hopT = 0.5; setMode('sit') }
      break
    }
    default:
      setMode('follow')
  }

  dog.wag += (wag - dog.wag) * Math.min(1, dt * 4)
  dog.y = c.town ? groundHeight(dog.x, dog.z) : 0
  if (dog.yOverride != null) { dog.y = dog.yOverride; dog.yOverride = null }
}

function startChase(c) {
  for (let i = 0; i < 6; i++) {
    const a = Math.random() * Math.PI * 2
    const cx = dog.x + Math.sin(a) * 2.2, cz = dog.z + Math.cos(a) * 2.2
    if (walkable(cx, cz, c, 1.6)) {
      nav.chaseCd = 22
      const bf = nav.bf
      bf.on = true; bf.t = 0; bf.cx = cx; bf.cz = cz; bf.away = 0
      setMode('chase')
      bark(0.4)
      return
    }
  }
  nav.chaseCd = 6
}

function startFlower(c) {
  for (let i = 0; i < 10; i++) {
    const a = Math.random() * Math.PI * 2, d = 3 + Math.random() * 1.6
    const x = player.x + Math.sin(a) * d, z = player.z + Math.cos(a) * d
    if (walkable(x, z, c, 0.2) && !onRoad(x, z, 0.3) && !interiorAt(x, z) && lineClear(dog.x, dog.z, x, z, R, c.colliders, c.active)) {
      nav.flowerCd = 45
      dog.spot = { x, z }
      setMode('flower', 'go')
      return
    }
  }
  nav.flowerCd = 8
}

// ------------------------------------------------------------------ model
const Std = ({ color, rough = 0.85, metal = 0, emissive, ei = 0 }) => (
  <meshStandardMaterial color={color} roughness={rough} metalness={metal} emissive={emissive || '#000'} emissiveIntensity={ei} />
)

function Leg({ legRef, x, z, front }) {
  return (
    <group ref={legRef} position={[x, 0.23, z]}>
      <mesh castShadow position={[0, -0.09, 0]}>
        <capsuleGeometry args={[0.052, 0.1, 6, 10]} />
        <Std color={front ? FUR : CARAMEL} />
      </mesh>
      <mesh castShadow position={[0, -0.19, 0.025]} scale={[1, 0.75, 1.25]}>
        <sphereGeometry args={[0.058, 12, 10]} />
        <Std color={CREAM} />
      </mesh>
    </group>
  )
}

function Ball() {
  return (
    <group>
      <mesh castShadow><sphereGeometry args={[0.09, 16, 12]} /><Std color="#ff9cc2" rough={0.5} /></mesh>
      <mesh rotation={[0.4, 0, 0.3]}><torusGeometry args={[0.09, 0.012, 6, 24]} /><Std color="#fff6e9" /></mesh>
    </group>
  )
}

function Flower({ scale = 1 }) {
  return (
    <group scale={scale}>
      <mesh position={[0, -0.08, 0]}><cylinderGeometry args={[0.008, 0.01, 0.18, 5]} /><Std color="#7cc98f" /></mesh>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} position={[Math.cos((i / 5) * Math.PI * 2) * 0.04, 0.02, Math.sin((i / 5) * Math.PI * 2) * 0.04]}>
          <sphereGeometry args={[0.032, 8, 6]} />
          <Std color="#ffffff" />
        </mesh>
      ))}
      <mesh position={[0, 0.03, 0]}><sphereGeometry args={[0.028, 8, 6]} /><Std color="#ffd23f" /></mesh>
    </group>
  )
}

const UP = new THREE.Vector3(0, 1, 0)
const va = new THREE.Vector3(), vb = new THREE.Vector3(), vm = new THREE.Vector3(), vdir = new THREE.Vector3()
function placeSegment(mesh, a, b) {
  vdir.subVectors(b, a)
  const len = vdir.length()
  mesh.position.copy(a).addScaledVector(vdir, 0.5)
  mesh.scale.set(1, Math.max(len, 0.001), 1)
  if (len > 1e-4) mesh.quaternion.setFromUnitVectors(UP, vdir.multiplyScalar(1 / len))
}

export default function Dog() {
  const root = useRef(), pose = useRef(), head = useRef(), tail = useRef()
  const earL = useRef(), earR = useRef(), eyes = useRef(), happyEyes = useRef(), tongue = useRef()
  const fl = useRef(), fr = useRef(), bl = useRef(), br = useRef()
  const mBall = useRef(), mRope = useRef(), mFlower = useRef()
  const wBall = useRef(), wFlower = useRef(), treat = useRef(), rope = useRef(), ropeEnd = useRef()
  const leashA = useRef(), leashB = useRef(), leashClip = useRef()
  const zzz = useRef(), hearts = useRef(), butterfly = useRef(), poof = useRef(), marker = useRef()
  const shadow = useRef()
  const gait = useRef(0), blink = useRef({ t: 0, next: 3 })
  const heartGeo = useHeartGeometry(0.2)
  const zTex = useTextTexture('z', { w: 128, h: 128, size: 92, bg: 'rgba(0,0,0,0)', border: null, color: '#8f74d6' })
  const eTex = useTextTexture('E', { w: 128, h: 128, size: 76, bg: '#ffffff', border: '#8f74d6', color: '#8f74d6' })
  const heartMats = useMemo(() => [0, 1, 2].map(() => new THREE.MeshStandardMaterial({ color: '#ff6fa3', emissive: '#ff3d86', emissiveIntensity: 0.5, transparent: true })), [])
  const zMats = useMemo(() => [0, 1, 2].map(() => new THREE.SpriteMaterial({ map: zTex, transparent: true, depthWrite: false })), [zTex])

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const t = state.clock.elapsedTime
    const s = useGame.getState()
    const before = { x: dog.x, z: dog.z }
    think(dt, t)
    const spd = Math.hypot(dog.x - before.x, dog.z - before.z) / Math.max(dt, 1e-3)
    nav.anim += (spd - nav.anim) * Math.min(1, dt * 10)
    const v = nav.anim
    const L = (ref, axis, val, k = 10) => { if (ref.current) ref.current.rotation[axis] = THREE.MathUtils.lerp(ref.current.rotation[axis], val, Math.min(1, dt * k)) }

    if (root.current) {
      root.current.position.set(dog.x, dog.y, dog.z)
      root.current.rotation.y = dog.facing
    }

    // ---- pose ----
    const m = dog.mode, ph = dog.phase
    const inBasket = m === 'basket'
    const moving = v > 0.3 && !inBasket
    if (moving) gait.current += dt * (7 + v * 2.1)
    const g = gait.current
    const amp = Math.min(v / 4, 1) * 0.75
    const running = v > 5.2
    let py = 0, prx = 0, prz = 0, pz = 0, hx = 0, hy = 0, hz = 0
    let a = 0, b = 0, c2 = 0, d = 0 // FL FR BL BR
    let tailUp = 0.75, sleepy = false, happy = false
    const sitting = inBasket || (m === 'sit' && !moving) || ((m === 'pet' || m === 'feed') && ph !== 'approach') || (m === 'fetch' && ph === 'drop') || (m === 'flower' && ph === 'give')
    const lying = m === 'sleep' || (m === 'cuddle' && ph === 'snug')
    const toMaryam = angleDiff(dog.facing, Math.atan2(player.x - dog.x, player.z - dog.z))
    if (moving && !lying) {
      if (running) {
        const sw = Math.sin(g) * amp * 1.25
        a = b = sw; c2 = d = -sw; prx = Math.sin(g) * 0.09; py = Math.abs(Math.sin(g)) * 0.07
      } else {
        const sw = Math.sin(g) * amp
        a = d = sw; b = c2 = -sw; py = Math.abs(Math.sin(g * 2)) * 0.02
      }
      tailUp = 0.9
      hy = 0
    } else if (sitting) {
      prx = -0.5; py = -0.045; a = b = 0.5; c2 = d = -1.0; tailUp = 0.2
      hy = clamp(toMaryam, -0.7, 0.7) * 0.6; hz = Math.sin(t * 0.7) * 0.12; hx = -0.05
    } else if (lying) {
      py = -0.15; a = b = -1.45; c2 = d = 1.4; tailUp = 0.1
      hx = m === 'sleep' ? 0.28 : 0.05; hy = m === 'cuddle' ? -0.3 : 0.15
      sleepy = m === 'sleep'
    }
    if (m === 'roll') {
      const k = clamp(dog.modeT / 1.6, 0, 1)
      prz = k * Math.PI * 2; py = 0.12 + Math.sin(k * Math.PI) * 0.08
      a = b = Math.sin(t * 16) * 0.6 - 0.6; c2 = d = Math.cos(t * 16) * 0.6 + 0.4; happy = true
    }
    if (m === 'wake') { prx = 0.35; py = -0.03; a = b = -1.1; c2 = d = 0.1; tailUp = 1.1; hx = -0.25 }
    const eating = (m === 'feed' && ph === 'do' && dog.modeT > 0.9 && dog.modeT < 2.2) || (m === 'fetch' && ph === 'grab') || (m === 'flower' && ph === 'pick')
    if (eating) { hx = 0.75 + Math.sin(t * 13) * 0.08; prx = sitting ? prx : 0.15 }
    if (m === 'tug' && ph === 'do') {
      prx = 0.12; pz = -0.06 + Math.sin(t * 7) * 0.06; hy = Math.sin(t * 14) * 0.35; a = b = -0.45; c2 = d = 0.35; hx = 0.15
    }
    if ((m === 'pet' && ph === 'do') || ph === 'happy') happy = true
    if (dog.hopT > 0) py += Math.abs(Math.sin(t * 13)) * 0.17
    if (m === 'chase' && moving) py += Math.abs(Math.sin(g * 0.5)) * 0.1

    if (pose.current) {
      pose.current.position.y = THREE.MathUtils.lerp(pose.current.position.y, py, Math.min(1, dt * 12))
      pose.current.position.z = THREE.MathUtils.lerp(pose.current.position.z, pz, Math.min(1, dt * 12))
      if (m === 'roll') pose.current.rotation.z = prz
      else pose.current.rotation.z = THREE.MathUtils.lerp(pose.current.rotation.z % (Math.PI * 2), 0, Math.min(1, dt * 8))
    }
    L(pose, 'x', prx, 8)
    L(fl, 'x', a, 14); L(fr, 'x', b, 14); L(bl, 'x', c2, 14); L(br, 'x', d, 14)
    L(head, 'x', hx, 8); L(head, 'y', hy, 8); L(head, 'z', hz, 6)
    if (tail.current) {
      const w = dog.wag
      tail.current.rotation.y = Math.sin(t * (9 + w * 13)) * (0.12 + w * 0.7)
      tail.current.rotation.x = THREE.MathUtils.lerp(tail.current.rotation.x, -tailUp, Math.min(1, dt * 6))
    }
    // in the bike basket the ears bounce and flap with the ride
    const ride = inBasket ? Math.min((player.rideSpd || 0) / 9, 1) : 0
    const flop = inBasket ? Math.sin(t * 11) * (0.06 + 0.2 * ride) + ride * 0.45 : moving ? Math.sin(g * 2) * 0.18 * amp : Math.sin(t * 1.3) * 0.04
    if (inBasket && ride > 0.2) happy = true
    if (earL.current) earL.current.rotation.z = 0.35 + flop + (running ? 0.35 : 0)
    if (earR.current) earR.current.rotation.z = -0.35 - flop - (running ? 0.35 : 0)
    // eyes: blink, sleep, happy squint
    const bk = blink.current
    bk.t += dt
    let open = 1
    if (bk.t > bk.next) { open = 0.1; if (bk.t > bk.next + 0.12) { bk.t = 0; bk.next = 2 + Math.random() * 3 } }
    if (sleepy) open = 0.08
    if (eyes.current) { eyes.current.visible = !happy; eyes.current.scale.y = open }
    if (happyEyes.current) happyEyes.current.visible = happy
    if (tongue.current) tongue.current.visible = (running || happy || m === 'chase') && !dog.mouth && !sleepy

    // mouth items
    if (mBall.current) mBall.current.visible = dog.mouth === 'ball'
    if (mFlower.current) mFlower.current.visible = dog.mouth === 'flower'
    if (dog.ropeT > 0) { dog.ropeT -= dt; if (dog.ropeT <= 0 && dog.mouth === 'rope') dog.mouth = null }
    const tugging = m === 'tug' && ph === 'do'
    if (mRope.current) mRope.current.visible = dog.mouth === 'rope' && !tugging

    // ---- world props: ball, treat, rope, flower, leash ----
    const f = player.facing
    const crouch = player.action === 'pet' || player.action === 'feed'
    const ball = dog.ball
    if (wBall.current) {
      const wb = wBall.current
      wb.visible = ['hand', 'fly', 'ground', 'fade'].includes(ball.state)
      if (ball.state === 'hand') {
        const back = player.actionT > 0.38
        const [hx2, hz2] = rot(-0.22, back ? -0.25 : 0.3, f)
        wb.position.set(player.x + hx2, player.y + (back ? 1.15 : 0.95), player.z + hz2)
      } else if (ball.state === 'fly') {
        ball.t += dt
        const k = clamp(ball.t / ball.dur, 0, 1)
        const h = 1.0 + Math.hypot(ball.tx - ball.fx, ball.tz - ball.fz) * 0.16
        wb.position.set(ball.fx + (ball.tx - ball.fx) * k, 0.95 * (1 - k) + 0.09 + Math.sin(k * Math.PI) * h, ball.fz + (ball.tz - ball.fz) * k)
        wb.rotation.x += dt * 14
        if (k >= 1) { ball.state = 'ground'; ball.t = 0; audio.play('step', { rate: 1.6, volume: 0.6 }) }
      } else if (ball.state === 'ground') {
        ball.t += dt
        const bounce = Math.abs(Math.sin(ball.t * 9)) * Math.max(0, 0.35 - ball.t * 0.45)
        const gy = groundHeight(ball.tx, ball.tz)
        wb.position.set(ball.tx, gy + 0.09 + bounce, ball.tz)
        wb.scale.setScalar(1)
      } else if (ball.state === 'fade') {
        ball.t += dt
        wb.scale.setScalar(Math.max(0.001, 1 - ball.t * 2.5))
        wb.position.y += dt * 0.6
        if (ball.t > 0.4) { ball.state = 'none'; wb.scale.setScalar(1) }
      }
    }
    if (treat.current) {
      const show = m === 'feed' && (ph === 'approach' || (ph === 'do' && dog.modeT < 2.1))
      treat.current.visible = show
      if (show) {
        const k = ph === 'do' ? clamp((dog.modeT - 1.0) / 1.1, 0, 1) : 0
        const [tx2, tz2] = rot(-0.12, crouch ? 0.5 : 0.32, f)
        treat.current.position.set(player.x + tx2, player.y + (crouch ? 0.42 : 0.8), player.z + tz2)
        treat.current.scale.setScalar(Math.max(0.001, 1 - k))
        treat.current.rotation.y = f
      }
    }
    if (rope.current && ropeEnd.current) {
      rope.current.visible = tugging
      ropeEnd.current.visible = tugging
      if (tugging) {
        const [hx3, hz3] = rot(0, 0.48, f)
        va.set(player.x + hx3, player.y + 0.62, player.z + hz3)
        const [mx, mz] = rot(0, 0.5 + (pose.current?.position.z || 0), dog.facing)
        vb.set(dog.x + mx, dog.y + 0.42, dog.z + mz)
        placeSegment(rope.current, va, vb)
        ropeEnd.current.position.copy(va)
      }
    }
    const fw = dog.flower
    if (wFlower.current) {
      wFlower.current.visible = fw.state === 'ground'
      if (fw.state === 'ground') {
        fw.t += dt
        const sc = fw.t > 38 ? Math.max(0.001, 1 - (fw.t - 38) / 2) : Math.min(1, fw.t * 4)
        wFlower.current.position.set(fw.x, groundHeight(fw.x, fw.z) + 0.05, fw.z)
        wFlower.current.scale.setScalar(sc * 1.6)
        if (fw.t > 40 || s.scene !== dog.scene) fw.state = 'none'
      }
    }
    if (leashA.current && leashB.current) {
      const on = dog.leash && s.phase !== 'intro'
      leashA.current.visible = leashB.current.visible = on
      if (leashClip.current) leashClip.current.visible = dog.leash
      if (on) {
        const [hx4, hz4] = rot(-0.23, 0.08, f)
        va.set(player.x + hx4, player.y + (player.action === 'sit' && player.actionT > 0 ? 0.3 : 0.6), player.z + hz4)
        const [cx, cz] = rot(0, 0.2, dog.facing)
        vb.set(dog.x + cx, dog.y + 0.4 + (pose.current?.position.y || 0), dog.z + cz)
        const mid = vm.addVectors(va, vb).multiplyScalar(0.5)
        mid.y -= Math.max(0, 0.45 - va.distanceTo(vb) * 0.25)
        placeSegment(leashA.current, va, mid)
        placeSegment(leashB.current, mid, vb)
      }
    }

    // ---- effects ----
    if (zzz.current) {
      zzz.current.visible = m === 'sleep'
      if (m === 'sleep') zzz.current.children.forEach((sp, i) => {
        const k = (t * 0.45 + i / 3) % 1
        sp.position.set(0.15 + k * 0.25, 0.75 + k * 0.7, 0.25)
        sp.scale.setScalar(0.12 + k * 0.16)
        zMats[i].opacity = Math.sin(k * Math.PI)
      })
    }
    if (hearts.current) {
      const on = dog.heartsT > 0
      hearts.current.visible = on
      if (on) hearts.current.children.forEach((h, i) => {
        const k = (t * 0.7 + i / 3) % 1
        h.position.set(Math.sin(i * 2.1 + t) * 0.18, 0.8 + k * 0.6, 0.15)
        h.rotation.y = t * 2
        heartMats[i].opacity = Math.sin(k * Math.PI) * Math.min(1, dog.heartsT)
      })
    }
    if (butterfly.current) {
      const bf = nav.bf
      if (bf.on || bf.away > 0) {
        butterfly.current.visible = true
        if (!bf.on) { bf.away -= dt * 0.5; bf.y += dt * 2.2; bf.x += dt * 1.2 }
        butterfly.current.position.set(bf.x, bf.y, bf.z)
        butterfly.current.rotation.y = t * 1.5
        const flap = Math.sin(t * 22) * 0.9
        butterfly.current.children[0].rotation.z = flap
        butterfly.current.children[1].rotation.z = -flap
        if (bf.away <= 0 && !bf.on) butterfly.current.visible = false
      } else butterfly.current.visible = false
    }
    if (poof.current) {
      poof.current.visible = dog.poofT > 0
      if (dog.poofT > 0) {
        const k = 1 - dog.poofT / 0.7
        poof.current.children.forEach((p, i) => {
          const ang = (i / 8) * Math.PI * 2
          p.position.set(Math.cos(ang) * k * 0.7, 0.3 + k * 0.4, Math.sin(ang) * k * 0.7)
          p.scale.setScalar(Math.max(0.001, 1 - k))
        })
      }
    }
    if (marker.current) {
      const show = s.nearby === 'dog' && !s.dialog && !s.panel && s.phase === 'playing'
      marker.current.visible = show
      marker.current.position.y = 1.25 + Math.sin(t * 4) * 0.08
    }
    if (shadow.current) shadow.current.scale.setScalar(lying ? 1.2 : 1)
  })

  return (
    <group>
      <group ref={root} position={[dog.x, 0, dog.z]}>
        {/* soft contact shadow (helps on low quality where real shadows are off) */}
        <mesh ref={shadow} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <circleGeometry args={[0.3, 20]} />
          <meshBasicMaterial color="#6b4a7a" transparent opacity={0.16} depthWrite={false} />
        </mesh>
        <group ref={pose}>
          {/* body */}
          <mesh castShadow position={[0, 0.3, -0.01]} rotation={[Math.PI / 2, 0, 0]}>
            <capsuleGeometry args={[0.165, 0.24, 8, 16]} />
            <Std color={FUR} />
          </mesh>
          {/* caramel back patch + fluffy bum */}
          <mesh position={[0, 0.39, -0.07]} scale={[0.9, 0.55, 1.1]}><sphereGeometry args={[0.16, 14, 12]} /><Std color={CARAMEL} /></mesh>
          <mesh castShadow position={[0, 0.31, -0.2]}><sphereGeometry args={[0.15, 14, 12]} /><Std color={FUR} /></mesh>
          {/* fluffy chest */}
          <mesh castShadow position={[0, 0.33, 0.16]}><sphereGeometry args={[0.15, 16, 12]} /><Std color={CREAM} /></mesh>
          {[-1, 1].map((sx) => <mesh key={sx} position={[sx * 0.08, 0.28, 0.2]}><sphereGeometry args={[0.075, 10, 8]} /><Std color={CREAM} /></mesh>)}
          {/* legs */}
          <Leg legRef={fl} x={0.09} z={0.13} front />
          <Leg legRef={fr} x={-0.09} z={0.13} front />
          <Leg legRef={bl} x={0.1} z={-0.15} />
          <Leg legRef={br} x={-0.1} z={-0.15} />
          {/* tail */}
          <group ref={tail} position={[0, 0.37, -0.27]}>
            <mesh position={[0, 0.06, -0.05]}><sphereGeometry args={[0.065, 12, 10]} /><Std color={FUR} /></mesh>
            <mesh position={[0, 0.13, -0.07]}><sphereGeometry args={[0.07, 12, 10]} /><Std color={FUR} /></mesh>
            <mesh position={[0, 0.2, -0.04]}><sphereGeometry args={[0.058, 12, 10]} /><Std color={CREAM} /></mesh>
          </group>
          {/* collar + bell */}
          <mesh position={[0, 0.43, 0.17]} rotation={[Math.PI / 2 - 0.5, 0, 0]}>
            <torusGeometry args={[0.105, 0.026, 8, 24]} />
            <Std color={COLLAR} rough={0.5} />
          </mesh>
          <group position={[0, 0.35, 0.26]}>
            <mesh><sphereGeometry args={[0.034, 12, 10]} /><Std color={GOLD} metal={0.7} rough={0.25} emissive="#ffb300" ei={0.15} /></mesh>
            <mesh position={[0, -0.012, 0.028]}><boxGeometry args={[0.03, 0.006, 0.01]} /><meshBasicMaterial color="#9a7a20" /></mesh>
          </group>
          <mesh ref={leashClip} userData={{ dynamic: true }} position={[0, 0.41, 0.06]} visible={false}><torusGeometry args={[0.025, 0.008, 6, 12]} /><Std color={GOLD} metal={0.6} /></mesh>
          {/* head */}
          <group ref={head} position={[0, 0.53, 0.24]}>
            <mesh castShadow><sphereGeometry args={[0.19, 24, 18]} /><Std color={FUR} /></mesh>
            {/* fluffy cheeks + head tuft */}
            {[-1, 1].map((sx) => <mesh key={sx} position={[sx * 0.11, -0.06, 0.06]}><sphereGeometry args={[0.09, 12, 10]} /><Std color={FUR} /></mesh>)}
            {[[0, 0.17, 0.02, 0.06], [0.05, 0.15, -0.01, 0.05], [-0.05, 0.155, 0.0, 0.05]].map(([x, y, z, r], i) => (
              <mesh key={i} position={[x, y, z]}><sphereGeometry args={[r, 10, 8]} /><Std color={i ? CARAMEL : FUR} /></mesh>
            ))}
            {/* muzzle + nose + mouth */}
            <mesh position={[0, -0.05, 0.15]} scale={[1.15, 0.82, 1]}><sphereGeometry args={[0.085, 16, 12]} /><Std color={CREAM} /></mesh>
            <mesh position={[0, -0.02, 0.235]} scale={[1.25, 0.9, 0.9]}><sphereGeometry args={[0.03, 12, 10]} /><Std color="#3b2a3f" rough={0.25} /></mesh>
            <mesh position={[0.008, -0.01, 0.258]}><sphereGeometry args={[0.008, 6, 5]} /><meshBasicMaterial color="#ffffff" /></mesh>
            <mesh position={[0, -0.075, 0.222]} rotation={[0.3, 0, Math.PI]}><torusGeometry args={[0.022, 0.006, 6, 12, Math.PI]} /><meshBasicMaterial color="#7a4a5c" /></mesh>
            <mesh ref={tongue} userData={{ dynamic: true }} position={[0, -0.1, 0.21]} rotation={[0.5, 0, 0]} scale={[1, 0.4, 1.3]} visible={false}><sphereGeometry args={[0.03, 10, 8]} /><Std color="#ff8fb1" /></mesh>
            {/* big shiny eyes */}
            <group ref={eyes} position={[0, 0.03, 0.15]}>
              {[-1, 1].map((sx) => (
                <group key={sx} position={[sx * 0.075, 0, 0]}>
                  <mesh scale={[1, 1.12, 0.7]}><sphereGeometry args={[0.042, 16, 12]} /><meshStandardMaterial color="#2e2032" roughness={0.15} /></mesh>
                  <mesh position={[-0.012, 0.016, 0.03]}><sphereGeometry args={[0.014, 8, 6]} /><meshBasicMaterial color="#ffffff" /></mesh>
                  <mesh position={[0.012, -0.012, 0.032]}><sphereGeometry args={[0.006, 6, 5]} /><meshBasicMaterial color="#ffffff" /></mesh>
                </group>
              ))}
            </group>
            <group ref={happyEyes} position={[0, 0.03, 0.175]} visible={false}>
              {[-1, 1].map((sx) => (
                <mesh key={sx} position={[sx * 0.075, 0, 0]}><torusGeometry args={[0.028, 0.008, 6, 12, Math.PI]} /><meshBasicMaterial color="#2e2032" /></mesh>
              ))}
            </group>
            {/* blush */}
            {[-1, 1].map((sx) => (
              <mesh key={sx} position={[sx * 0.125, -0.04, 0.13]} scale={[1.3, 0.7, 0.4]}><sphereGeometry args={[0.03, 10, 8]} /><meshBasicMaterial color="#ffa3c2" transparent opacity={0.7} /></mesh>
            ))}
            {/* floppy ears */}
            {[[earL, 1], [earR, -1]].map(([ref, sx]) => (
              <group key={sx} ref={ref} position={[sx * 0.14, 0.09, -0.01]} rotation={[0, 0, sx * 0.35]}>
                <mesh castShadow position={[sx * 0.03, -0.1, 0]} rotation={[0.1, 0, 0]} scale={[0.55, 1, 0.85]}>
                  <capsuleGeometry args={[0.07, 0.11, 6, 12]} />
                  <Std color={CARAMEL} />
                </mesh>
              </group>
            ))}
            {/* things in the mouth */}
            <group ref={mBall} position={[0, -0.09, 0.23]} visible={false}><Ball /></group>
            <group ref={mFlower} position={[0.03, -0.08, 0.24]} rotation={[0, 0, 1.3]} visible={false}><Flower scale={1.3} /></group>
            <group ref={mRope} position={[0, -0.09, 0.24]} rotation={[0, 0, Math.PI / 2]} visible={false}>
              <mesh><cylinderGeometry args={[0.025, 0.025, 0.42, 8]} /><Std color="#c8b6f2" /></mesh>
              {[-1, 1].map((e) => <mesh key={e} position={[0, e * 0.22, 0]}><sphereGeometry args={[0.045, 10, 8]} /><Std color="#ff9cc2" /></mesh>)}
            </group>
          </group>
          {/* Zzz + hearts above the head */}
          <group ref={zzz} visible={false}>
            {zMats.map((mat, i) => <sprite key={i} material={mat} />)}
          </group>
          <group ref={hearts} visible={false}>
            {heartMats.map((mat, i) => <mesh key={i} geometry={heartGeo} material={mat} scale={0.13} />)}
          </group>
        </group>
        <group ref={poof} visible={false}>
          {Array.from({ length: 8 }).map((_, i) => (
            <mesh key={i}><octahedronGeometry args={[0.07]} /><meshStandardMaterial color="#fff6d6" emissive="#ffe27a" emissiveIntensity={1} /></mesh>
          ))}
        </group>
        <sprite ref={marker} scale={[0.45, 0.45, 0.45]} position={[0, 1.25, 0]} visible={false}>
          <spriteMaterial map={eTex} transparent depthTest={false} />
        </sprite>
      </group>

      {/* world-space props */}
      <group ref={wBall} visible={false}><Ball /></group>
      <group ref={wFlower} visible={false}><Flower /></group>
      <group ref={treat} visible={false}>
        <mesh rotation={[0, 0, Math.PI / 2]}><capsuleGeometry args={[0.03, 0.12, 4, 8]} /><Std color="#e8b07a" /></mesh>
        {[-1, 1].flatMap((e) => [-1, 1].map((s2) => <mesh key={`${e}${s2}`} position={[e * 0.09, s2 * 0.025, 0]}><sphereGeometry args={[0.032, 8, 6]} /><Std color="#e8b07a" /></mesh>))}
        <mesh position={[0, 0.02, 0.02]}><sphereGeometry args={[0.018, 6, 5]} /><Std color="#ff9cc2" /></mesh>
      </group>
      <mesh ref={rope} userData={{ dynamic: true }} visible={false}>
        <cylinderGeometry args={[0.025, 0.025, 1, 8]} />
        <Std color="#c8b6f2" />
      </mesh>
      <mesh ref={ropeEnd} userData={{ dynamic: true }} visible={false}><sphereGeometry args={[0.05, 10, 8]} /><Std color="#ff9cc2" /></mesh>
      <mesh ref={leashA} userData={{ dynamic: true }} visible={false}><cylinderGeometry args={[0.014, 0.014, 1, 6]} /><Std color="#c8b6f2" /></mesh>
      <mesh ref={leashB} userData={{ dynamic: true }} visible={false}><cylinderGeometry args={[0.014, 0.014, 1, 6]} /><Std color="#c8b6f2" /></mesh>
      {/* the butterfly Biscuit likes to chase */}
      <group ref={butterfly} visible={false} scale={1.1}>
        {[1, -1].map((sx) => (
          <group key={sx}>
            <mesh position={[sx * 0.11, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.12, 8]} />
              <meshStandardMaterial color="#ffd36b" side={THREE.DoubleSide} emissive="#ffd36b" emissiveIntensity={0.3} />
            </mesh>
          </group>
        ))}
        <mesh rotation={[Math.PI / 2, 0, 0]}><capsuleGeometry args={[0.02, 0.12, 3, 6]} /><meshStandardMaterial color="#4a3b5c" /></mesh>
      </group>
    </group>
  )
}
