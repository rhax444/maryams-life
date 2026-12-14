// Scenic corners added with the town expansion: Lily Lake (with a wooden pier),
// the Rose Garden overlook, Sweetpea Garden and the Picnic Meadow.
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Mat, Sign, Bench, Bush, Glow } from './Props'
import { Water, Ripples } from './Park'
import { LAKE, PIER, SCENIC, SCENIC_BENCHES } from '../../game/layout'

// ------------------------------- Lily Lake -------------------------------
function Duckling({ position, phase = 0 }) {
  const ref = useRef()
  useFrame(({ clock }) => {
    if (!ref.current) return
    const t = clock.elapsedTime * 0.25 + phase
    ref.current.position.set(position[0] + Math.cos(t) * 1.6, 0.1 + Math.sin(clock.elapsedTime * 2 + phase) * 0.02, position[2] + Math.sin(t) * 1.0)
    ref.current.rotation.y = -t
  })
  return (
    <group ref={ref} scale={0.7}>
      <mesh castShadow scale={[1, 0.75, 1.3]}><sphereGeometry args={[0.24, 14, 12]} /><Mat color="#fff6e9" rough={0.5} /></mesh>
      <mesh castShadow position={[0, 0.26, 0.18]}><sphereGeometry args={[0.15, 14, 12]} /><Mat color="#fff6e9" rough={0.5} /></mesh>
      <mesh position={[0, 0.24, 0.33]} scale={[1, 0.4, 1]}><sphereGeometry args={[0.07, 8, 6]} /><Mat color="#ffb98a" /></mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[s * 0.07, 0.3, 0.3]}><sphereGeometry args={[0.022, 6, 5]} /><meshBasicMaterial color="#2b2030" /></mesh>)}
    </group>
  )
}

function Rowboat({ position }) {
  const ref = useRef()
  useFrame(({ clock }) => {
    if (!ref.current) return
    const t = clock.elapsedTime
    ref.current.position.y = 0.08 + Math.sin(t * 1.3) * 0.03
    ref.current.rotation.z = Math.sin(t * 1.1) * 0.04
  })
  return (
    <group ref={ref} position={position} rotation={[0, 0.25, 0]}>
      <mesh castShadow scale={[0.75, 0.32, 1.7]}><sphereGeometry args={[1, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} /><Mat color="#f7a8c4" side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.68, 1.6, 1]}><circleGeometry args={[1, 20]} /><Mat color="#e8c9a8" /></mesh>
      {[-0.5, 0.5].map((z) => <mesh key={z} position={[0, 0.05, z]}><boxGeometry args={[1.3, 0.06, 0.22]} /><Mat color="#dca97d" /></mesh>)}
      <mesh position={[0.65, 0.12, 0.2]} rotation={[0.2, 0, 1.2]}><cylinderGeometry args={[0.03, 0.03, 1.6, 6]} /><Mat color="#b88a6a" /></mesh>
    </group>
  )
}

function Pier() {
  const len = PIER.maxZ - PIER.minZ
  const planks = Math.round(len / 0.45)
  const top = 0.2
  return (
    <group>
      {Array.from({ length: planks }).map((_, i) => (
        <mesh key={i} castShadow receiveShadow position={[PIER.x, top, PIER.maxZ - 0.22 - i * (len / planks)]}>
          <boxGeometry args={[PIER.w + 0.2, 0.08, 0.4]} />
          <Mat color={i % 2 ? '#e8b98f' : '#dca97d'} />
        </mesh>
      ))}
      {/* posts */}
      {[0, 0.33, 0.66, 1].flatMap((k) => [-1, 1].map((s) => (
        <mesh key={`${k}${s}`} castShadow position={[PIER.x + s * (PIER.w / 2 + 0.08), 0.35, PIER.maxZ - 0.5 - k * (len - 0.6)]}>
          <cylinderGeometry args={[0.09, 0.1, 1.0, 8]} />
          <Mat color="#c48f6a" />
        </mesh>
      )))}
      {/* railings (match the colliders) */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh castShadow position={[PIER.x + s * (PIER.w / 2 + 0.08), 0.82, (PIER.minZ + PIER.maxZ - 0.4) / 2]}>
            <boxGeometry args={[0.09, 0.09, len - 0.4]} />
            <Mat color="#fff6e9" />
          </mesh>
        </group>
      ))}
      <mesh castShadow position={[PIER.x, 0.82, PIER.minZ - 0.07]}><boxGeometry args={[PIER.w + 0.3, 0.09, 0.09]} /><Mat color="#fff6e9" /></mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[PIER.x + s * (PIER.w / 2 + 0.08), 0.95, PIER.minZ - 0.07]}><sphereGeometry args={[0.1, 10, 8]} /><Mat color="#f7a8c4" /></mesh>)}
      {/* a little lantern at the end of the pier */}
      <group position={[PIER.x + 0.9, 0, PIER.minZ + 0.2]}>
        <mesh position={[0, 1.2, 0]}><cylinderGeometry args={[0.04, 0.05, 1.2, 6]} /><Mat color="#8f74d6" /></mesh>
        <mesh position={[0, 1.88, 0]}><sphereGeometry args={[0.16, 12, 10]} /><meshStandardMaterial color="#fff6d6" emissive="#ffd98a" emissiveIntensity={0.9} /></mesh>
      </group>
      <Glow position={[PIER.x + 0.9, 1.9, PIER.minZ + 0.2]} color="#ffd98a" size={1.4} opacity={0.4} />
    </group>
  )
}

function LilyLake() {
  const pads = useMemo(() => [[-4.5, 1.6], [-2.8, -2.4], [3.6, 2.2], [5.2, -1.2], [-6.2, -0.4], [1.8, -3.4], [4.4, 3.4]], [])
  const reeds = useMemo(() => Array.from({ length: 16 }).map((_, i) => {
    const a = (i / 16) * Math.PI * 2 + 0.2
    return [Math.cos(a) * (LAKE.rx + 0.35), Math.sin(a) * (LAKE.rz + 0.35), i]
  }).filter(([x, z]) => !(Math.abs(x) < 2.2 && z > 0)), []) // keep the pier's shore end clear
  return (
    <group position={[LAKE.x, 0, LAKE.z]}>
      {/* sandy shore */}
      <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[LAKE.rx + 0.55, LAKE.rz + 0.55, 1]}>
        <circleGeometry args={[1, 64]} />
        <Mat color="#e8d6b8" />
      </mesh>
      <Water radius={1} scale={[LAKE.rx, LAKE.rz, 1]} position={[0, 0.06, 0]} color="#88cdf0" />
      <Ripples position={[-3, 0.08, 0.8]} max={1.4} />
      <Ripples position={[4, 0.08, -1.5]} max={1.1} />
      {pads.map(([x, z], i) => (
        <group key={i} position={[x, 0.08, z]}>
          <mesh rotation={[-Math.PI / 2, 0, i * 1.3]}><circleGeometry args={[0.42, 12, 0, Math.PI * 1.8]} /><Mat color="#7cc98f" side={THREE.DoubleSide} /></mesh>
          {i % 2 === 0 && <mesh position={[0.05, 0.08, 0]}><sphereGeometry args={[0.1, 8, 6]} /><Mat color={i % 4 ? '#ff9cc2' : '#ffffff'} /></mesh>}
        </group>
      ))}
      {reeds.map(([x, z, i]) => (
        <group key={i} position={[x, 0, z]}>
          {[0, 1, 2].map((k) => (
            <mesh key={k} position={[k * 0.12 - 0.12, 0.45, (k % 2) * 0.1]} rotation={[0, 0, (k - 1) * 0.15]}>
              <cylinderGeometry args={[0.025, 0.03, 0.9, 5]} />
              <Mat color="#7cc98f" />
            </mesh>
          ))}
          {i % 3 === 0 && <mesh position={[0, 0.95, 0]}><capsuleGeometry args={[0.05, 0.16, 4, 6]} /><Mat color="#b88a6a" /></mesh>}
        </group>
      ))}
      <Duckling position={[-3.5, 0, 0.6]} />
      <Duckling position={[-2.6, 0, 1.2]} phase={0.7} />
      <Rowboat position={[4.2, 0, 0.5]} />
    </group>
  )
}

// ------------------------------- Rose Garden -------------------------------
function Gazebo({ x, z }) {
  return (
    <group position={[x, 0, z]}>
      <mesh receiveShadow position={[0, 0.06, 0]}><cylinderGeometry args={[2.7, 2.8, 0.12, 6]} /><Mat color="#fff6e9" /></mesh>
      {Array.from({ length: 6 }).map((_, i) => {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6
        return (
          <mesh key={i} castShadow position={[Math.cos(a) * 2.2, 1.4, Math.sin(a) * 2.2]}>
            <cylinderGeometry args={[0.1, 0.12, 2.6, 8]} />
            <Mat color="#fff6e9" />
          </mesh>
        )
      })}
      <mesh castShadow position={[0, 2.75, 0]}><cylinderGeometry args={[2.6, 2.6, 0.18, 6]} /><Mat color="#f7a8c4" /></mesh>
      <mesh castShadow position={[0, 3.5, 0]} rotation={[0, Math.PI / 6, 0]}><coneGeometry args={[3, 1.4, 6]} /><Mat color="#c8b6f2" flat /></mesh>
      <mesh position={[0, 4.3, 0]}><sphereGeometry args={[0.18, 10, 8]} /><Mat color="#ffd54a" metal={0.5} rough={0.3} /></mesh>
      {/* round seat */}
      <mesh castShadow position={[0, 0.32, 0]}><cylinderGeometry args={[0.7, 0.75, 0.4, 16]} /><Mat color="#f7a8c4" /></mesh>
      <mesh position={[0, 0.54, 0]}><cylinderGeometry args={[0.72, 0.72, 0.06, 16]} /><Mat color="#fff6e9" /></mesh>
      {/* hanging flower baskets */}
      {Array.from({ length: 6 }).map((_, i) => {
        const a = (i / 6) * Math.PI * 2
        return (
          <group key={i} position={[Math.cos(a) * 2.2, 2.25, Math.sin(a) * 2.2]}>
            <mesh><sphereGeometry args={[0.2, 10, 8]} /><Mat color={['#ff9cc2', '#ffd36b', '#c8b6f2'][i % 3]} /></mesh>
          </group>
        )
      })}
    </group>
  )
}

function FlowerArch({ position, rotation = 0, color = '#fff6e9', flowers = ['#ff9cc2', '#ffffff', '#ff7eb3'] }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {[-1.4, 1.4].map((x) => <mesh key={x} castShadow position={[x, 1.25, 0]}><cylinderGeometry args={[0.08, 0.1, 2.5, 8]} /><Mat color={color} /></mesh>)}
      <mesh castShadow position={[0, 2.5, 0]}><torusGeometry args={[1.4, 0.08, 8, 24, Math.PI]} /><Mat color={color} /></mesh>
      {Array.from({ length: 13 }).map((_, i) => {
        const a = (i / 12) * Math.PI
        return <mesh key={i} position={[Math.cos(a) * 1.4, 2.5 + Math.sin(a) * 1.4, 0.05]}><sphereGeometry args={[0.15, 8, 6]} /><Mat color={flowers[i % flowers.length]} /></mesh>
      })}
    </group>
  )
}

function RoseGarden() {
  const { x, z, r } = SCENIC.rose
  const roses = useMemo(() => Array.from({ length: 14 }).map((_, i) => {
    const a = (i / 14) * Math.PI * 2
    return [Math.cos(a) * (r - 0.6), Math.sin(a) * (r - 0.6), i]
  }).filter(([, bz]) => bz > -(r - 1.6)), [r]) // gap on the north side: the entrance
  return (
    <group>
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.02, z]}><circleGeometry args={[r, 40]} /><Mat color="#f3dcc1" rough={0.95} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.025, z]}><ringGeometry args={[3.3, 3.55, 40]} /><Mat color="#f7c6d9" /></mesh>
      <Gazebo x={x} z={z} />
      {roses.map(([bx, bz, i]) => (
        <Bush key={i} position={[x + bx, 0, z + bz]} scale={0.75} color={i % 2 ? '#9fdcbc' : '#a7dcb5'} flowers={['#ff6f91', '#ff9cc2', '#ffffff'][i % 3]} />
      ))}
      <FlowerArch position={[x, 0, z - r + 0.2]} />
      <Sign position={[x - 3.2, 0, 41]} rotation={[0, Math.PI, 0]} text={SCENIC.rose.name} sub="smell the roses" width={2.2} height={0.8} border="#f07aa8" />
    </group>
  )
}

// ------------------------------- Sweetpea Garden -------------------------------
function Birdbath({ position }) {
  return (
    <group position={position}>
      <mesh castShadow position={[0, 0.45, 0]}><cylinderGeometry args={[0.14, 0.24, 0.9, 12]} /><Mat color="#fff6e9" /></mesh>
      <mesh castShadow position={[0, 0.95, 0]}><cylinderGeometry args={[0.6, 0.35, 0.18, 20]} /><Mat color="#e6dcff" /></mesh>
      <Water radius={0.5} position={[0, 1.045, 0]} color="#9fd8ff" />
      <mesh position={[0.25, 1.1, 0.1]}><sphereGeometry args={[0.08, 8, 6]} /><Mat color="#9fd8ff" /></mesh>
    </group>
  )
}

function SweetpeaGarden() {
  const { x, z, r } = SCENIC.sweetpea
  const beds = [[-3, -3], [3, -3], [-3.2, 1.6], [3.2, 1.6]]
  const cols = ['#c8b6f2', '#ff9cc2', '#ffd36b', '#9fd8ff', '#ffffff', '#ffb98a']
  return (
    <group>
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.02, z]}><circleGeometry args={[r, 36]} /><Mat color="#f3dcc1" rough={0.95} /></mesh>
      {beds.map(([dx, dz], i) => (
        <group key={i} position={[x + dx, 0, z + dz]}>
          <mesh castShadow position={[0, 0.17, 0]}><boxGeometry args={[1.8, 0.34, 1]} /><Mat color="#fff6e9" /></mesh>
          <mesh position={[0, 0.35, 0]}><boxGeometry args={[1.6, 0.04, 0.8]} /><Mat color="#b48a6a" /></mesh>
          {Array.from({ length: 10 }).map((_, k) => (
            <mesh key={k} position={[-0.65 + (k % 5) * 0.32, 0.5 + (k % 3) * 0.05, k < 5 ? -0.18 : 0.18]}>
              <sphereGeometry args={[0.11, 8, 6]} />
              <Mat color={cols[(k + i) % cols.length]} />
            </mesh>
          ))}
        </group>
      ))}
      <Birdbath position={[x, 0, z]} />
      <FlowerArch position={[x, 0, z + r]} color="#e6dcff" flowers={['#c8b6f2', '#ff9cc2', '#ffffff', '#9fd8ff']} />
      <Sign position={[x + 2.6, 0, 8.4]} rotation={[0, -0.4, 0]} text={SCENIC.sweetpea.name} sub="tiny but mighty" width={2.4} height={0.8} border="#8f74d6" />
    </group>
  )
}

// ------------------------------- Picnic Meadow -------------------------------
function Swing({ x, z }) {
  const seat = useRef()
  useFrame(({ clock }) => { if (seat.current) seat.current.rotation.x = Math.sin(clock.elapsedTime * 1.4) * 0.25 })
  return (
    <group position={[x, 0, z]}>
      {[-2.3, 2.3].map((sx) => <mesh key={sx} castShadow position={[sx, 1.3, 0]}><cylinderGeometry args={[0.09, 0.11, 2.6, 8]} /><Mat color="#b88a6a" /></mesh>)}
      <mesh castShadow position={[0, 2.6, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.08, 0.08, 4.8, 8]} /><Mat color="#c48f6a" /></mesh>
      <group ref={seat} position={[0, 2.55, 0]}>
        {[-0.4, 0.4].map((sx) => <mesh key={sx} position={[sx, -0.95, 0]}><cylinderGeometry args={[0.015, 0.015, 1.9, 4]} /><Mat color="#fff6e9" /></mesh>)}
        <mesh castShadow position={[0, -1.9, 0]}><boxGeometry args={[1.0, 0.07, 0.38]} /><Mat color="#f7a8c4" /></mesh>
      </group>
    </group>
  )
}

function Kite({ from }) {
  const ref = useRef()
  const line = useRef()
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const kx = from[0] + 3 + Math.sin(t * 0.5) * 1.2, ky = 7 + Math.sin(t * 0.8) * 0.6, kz = from[2] - 4 + Math.cos(t * 0.4) * 0.8
    if (ref.current) { ref.current.position.set(kx, ky, kz); ref.current.rotation.z = Math.sin(t * 1.3) * 0.25 }
    if (line.current) {
      const p = line.current.geometry.attributes.position
      p.setXYZ(0, from[0], from[1], from[2]); p.setXYZ(1, kx, ky - 0.5, kz); p.needsUpdate = true
    }
  })
  const geo = useMemo(() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(6), 3)); return g }, [])
  return (
    <group>
      <group ref={ref}>
        <mesh rotation={[0, 0, Math.PI / 4]} scale={[1, 1.4, 1]}><planeGeometry args={[0.9, 0.9]} /><meshStandardMaterial color="#ff9cc2" side={THREE.DoubleSide} /></mesh>
        <mesh position={[0, 0, 0.01]} rotation={[0, 0, Math.PI / 4]} scale={[0.5, 0.7, 1]}><planeGeometry args={[0.9, 0.9]} /><meshStandardMaterial color="#fff6e9" side={THREE.DoubleSide} /></mesh>
        {[0, 1, 2].map((i) => <mesh key={i} position={[0, -0.75 - i * 0.28, 0]} rotation={[0, 0, Math.PI / 4]}><boxGeometry args={[0.12, 0.12, 0.02]} /><meshStandardMaterial color={['#c8b6f2', '#ffd36b', '#9fd8ff'][i]} /></mesh>)}
      </group>
      <line geometry={geo}><lineBasicMaterial color="#ffffff" transparent opacity={0.8} /></line>
    </group>
  )
}

function PicnicMeadow() {
  const { x, z, r } = SCENIC.picnic
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const g = c.getContext('2d')
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 64)
    g.fillStyle = '#9fdcbc'
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) g.fillRect(i * 8, j * 8, 8, 8)
    const t = new THREE.CanvasTexture(c)
    t.magFilter = THREE.NearestFilter
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  return (
    <group>
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.015, z]}><circleGeometry args={[r, 36]} /><Mat color="#d6f4be" rough={1} /></mesh>
      <group position={[x, 0, z + 0.5]} rotation={[0, -0.25, 0]}>
        <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}><planeGeometry args={[2.8, 2.3]} /><meshStandardMaterial map={tex} /></mesh>
        <mesh castShadow position={[0.7, 0.22, -0.4]}><cylinderGeometry args={[0.32, 0.27, 0.4, 12]} /><Mat color="#d9a982" /></mesh>
        <mesh position={[0.7, 0.48, -0.4]}><torusGeometry args={[0.26, 0.03, 6, 16, Math.PI]} /><Mat color="#b88a6a" /></mesh>
        <mesh position={[-0.6, 0.22, 0.3]}><cylinderGeometry args={[0.13, 0.15, 0.4, 12]} /><meshStandardMaterial color="#fff2a8" transparent opacity={0.8} /></mesh>
        {[[-0.2, 0.5, '#ff6b7a'], [0, 0.65, '#ffd36b'], [0.2, 0.5, '#9fdcbc']].map(([bx, bz, c], i) => <mesh key={i} position={[bx, 0.1, bz]}><sphereGeometry args={[0.1, 10, 8]} /><Mat color={c} /></mesh>)}
      </group>
      <Swing x={x} z={z - 4.5} />
      <Kite from={[x + 0.8, 0.3, z + 0.6]} />
      <Sign position={[x + 3.6, 0, z + 5.4]} text={SCENIC.picnic.name} sub="snacks mandatory" width={2.3} height={0.8} border="#7cc9a6" />
    </group>
  )
}

export default function Scenic() {
  return (
    <group>
      <LilyLake />
      <Pier />
      <Sign position={[-1.6, 0, -36.4]} text="Lily Lake" sub="ducks only, no swimming" width={2.2} height={0.8} border="#7cc9ff" />
      <RoseGarden />
      <SweetpeaGarden />
      <PicnicMeadow />
      {SCENIC_BENCHES.map(([bx, bz, rot, color], i) => <Bench key={i} position={[bx, 0, bz]} rotation={rot} color={color} />)}
      {/* little shrubs that soften the new paths */}
      {[[-13, -36.6], [13, -36.6], [-31, 44.4], [31, 44.4], [9.1, 41.4], [13.9, 41.4], [57.3, 6.9], [62.3, 6.9], [-52.8, -4.6], [-57.6, -4.6]].map(([bx, bz], i) => (
        <Bush key={i} position={[bx, 0, bz]} scale={0.8} flowers={['#ffd36b', '#c8b6f2', '#ff9cc2'][i % 3]} />
      ))}
    </group>
  )
}
