import { SPAWN } from './layout'

// Mutable per-frame state of Maryam's puppy, shared outside React (like playerState)
export const dog = {
  x: SPAWN.x + 1.2, z: SPAWN.z - 0.8, y: 0,
  facing: Math.PI,
  speed: 0,
  scene: 'town',
  mode: 'sit', // follow | sit | sleep | wake | chase | roll | flower | pet | feed | fetch | tug | cuddle
  phase: '', // sub-step inside a mode
  modeT: 0, // seconds spent in the current mode/phase
  hopT: 0, // excited hopping
  wag: 0.4, // tail wag intensity 0..1
  leash: false, // "Walk Together"
  lockT: 0, // seconds Maryam stays still for an activity
  cmd: null, // activity requested from the pet menu
  heartsT: 0, // floating hearts
  poofT: 0, // sparkle poof after a catch-up teleport
  trail: [], // Maryam's recent footsteps (breadcrumbs the puppy follows)
  own: [], // the puppy's own footsteps during fetch (to walk back the same way)
  ball: { state: 'none', x: 0, y: 0, z: 0, fx: 0, fz: 0, tx: 0, tz: 0, t: 0 },
  flower: { state: 'none', x: 0, z: 0, t: 0 },
  mouth: null, // 'ball' | 'rope' | 'flower' | null
  treat: null, // current treat name while feeding
  ropeT: 0,
}

export function resetDog(spawn = SPAWN) {
  dog.x = spawn.x + 1.2; dog.z = spawn.z - 0.8; dog.y = 0
  dog.facing = spawn.facing; dog.speed = 0
  dog.mode = 'sit'; dog.phase = ''; dog.modeT = 0; dog.hopT = 0
  dog.leash = false; dog.lockT = 0; dog.cmd = null
  dog.trail.length = 0; dog.own.length = 0
  dog.ball.state = 'none'; dog.flower.state = 'none'; dog.mouth = null; dog.treat = null
}

// Called by the pet menu
export function dogCommand(id) {
  dog.cmd = id
}

// Activities that keep the puppy busy (no menu while they run)
export const DOG_BUSY = ['basket', 'toBasket', 'hopOut', 'pet', 'feed', 'fetch', 'tug']
