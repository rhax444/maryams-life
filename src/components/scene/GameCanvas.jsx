import { Suspense, useEffect, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useGame } from '../../store/useGame'
import { Sky, Lighting } from './Environment'
import Town from './Town'
import SecretRoom from './SecretRoom'
import Player from './Player'
import Dog from './Dog'
import CameraRig from './CameraRig'
import AutoBatch from './AutoBatch'

const TOUCH_RESIZE = { offsetSize: true, scroll: true, debounce: { scroll: 50, resize: 0 } }

export default function GameCanvas({ onReady }) {
  const quality = useGame((s) => s.quality)
  const scene = useGame((s) => s.scene)
  const high = quality === 'high'
  // touch devices may show the game turned sideways (game/viewport.js): measure the layout box,
  // not the on-screen (rotated) box. Fixed for the session so the measuring never switches mid-game.
  const touch = useGame((s) => s.isTouch)
  const secret = scene === 'secret'

  return (
    <Canvas
      resize={touch ? TOUCH_RESIZE : undefined}
      shadows={high}
      dpr={high ? [1, 1.75] : [0.75, 1]}
      camera={{ fov: 50, near: 0.1, far: 900, position: [50, 36, 50] }}
      gl={{ antialias: high, powerPreference: 'high-performance', toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1.0 }}
      onCreated={(st) => { if (import.meta.env.DEV) window.__three = st; onReady?.() }}
      style={{ position: 'absolute', inset: 0, touchAction: 'none' }}
    >
      <AdaptiveResolution range={high ? [1, 1.75] : [0.75, 1]} scene={scene} />
      {secret ? <fog attach="fog" args={['#3a2a4f', 14, 60]} /> : <fog attach="fog" args={['#fbe3ee', 95, 230]} />}
      {secret ? <Sky top="#2b2148" mid="#4a3366" bottom="#6b4a7a" /> : <Sky />}
      <Lighting interior={secret} />
      <Suspense fallback={null}>{secret ? <AutoBatch key="secret"><SecretRoom /></AutoBatch> : <AutoBatch key="town"><Town /></AutoBatch>}</Suspense>
      <AutoBatch key="actors">
        {/* characters move all the time: their parts are only merged onto their own joints */}
        <group userData={{ moves: true }}>
          <Player />
          <Dog />
        </group>
      </AutoBatch>
      <CameraRig />
    </Canvas>
  )
}

/*
  Keeps the frame rate smooth on weaker GPUs and phones without touching the graphics:
  when frames are slow it eases the render resolution down in small steps, within the same
  range the game already used, and raises it again when there is headroom (waiting longer
  each time, so it never flickers back and forth). Only if it is already at the lowest
  resolution and still slow does it switch to the existing lighter "Performance mode".
  Paused or throttled frames (background tab, loading) are ignored.
*/
function AdaptiveResolution({ range: [lo, hi], scene }) {
  const setDpr = useThree((s) => s.setDpr)
  const st = useRef(null)

  useEffect(() => {
    const top = Math.min(Math.max(lo, window.devicePixelRatio || 1), hi)
    st.current = { lo, top, dpr: top, t: 0, frames: 0, slow: 0, fast: 0, need: 6, raisedAt: -1e9, clock: 0, warm: 3, strikes: 0 }
    setDpr(top)
  }, [lo, hi, scene, setDpr])

  useFrame((_, dt) => {
    const s = st.current
    if (!s || dt > 0.25 || document.visibilityState !== 'visible') return
    s.clock += dt
    if (s.warm > 0) { s.warm -= dt; return }
    s.t += dt
    s.frames++
    if (s.t < 1) return
    const fps = s.frames / s.t
    s.t = 0
    s.frames = 0
    if (fps < 50) { s.slow++; s.fast = 0 } else if (fps > 57) { s.fast++; s.slow = 0 } else { s.slow = 0; s.fast = 0 }

    if (s.slow >= 2) {
      s.slow = 0
      if (s.clock - s.raisedAt < 10) s.need = Math.min(s.need * 2, 120) // the last raise was too much
      if (s.dpr > s.lo + 0.01) {
        s.dpr = Math.max(s.lo, +(s.dpr - 0.15).toFixed(2))
        setDpr(s.dpr)
      } else if (useGame.getState().quality === 'high' && ++s.strikes >= 3) {
        useGame.getState().setQuality('low')
        useGame.getState().notify('Performance mode on', 'Switched to lighter graphics for smoother play', '⚡')
      }
    } else if (s.fast >= s.need && s.dpr < s.top - 0.01) {
      s.fast = 0
      s.dpr = Math.min(s.top, +(s.dpr + 0.1).toFixed(2))
      s.raisedAt = s.clock
      setDpr(s.dpr)
    }
  })
  return null
}
