import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useGame } from '../../store/useGame'
import Character from './Character'
import { House, Mat, Sign } from './Props'
import { groundHeight } from '../../game/layout'
import { audio } from '../../audio/sound'
import {
  mission, missionTick, photoTaken, sceneObjs, nextFlower, HAMNA_HOUSE, TIPU_HOUSE, KIOSK, FLOWER_SPOTS, BIKE_COLORS, FRIEND_LOOKS, FLAVOURS, MISSION_TITLE,
} from '../../game/mission'

const BASE_LOOK = { skin: '#f6d2bd', hairStyle: 'bob', hairAccessory: 'none', hat: 'none', bag: 'none' }

// ---------- a cute pastel bicycle (forward = +z) ----------
function Tube({ a, b, r = 0.028, color }) {
  const { pos, quat, len } = useMemo(() => {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b)
    const dir = vb.clone().sub(va)
    return { pos: va.clone().add(vb).multiplyScalar(0.5), len: dir.length(), quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()) }
  }, [a, b])
  return (
    <mesh position={pos} quaternion={quat} castShadow>
      <cylinderGeometry args={[r, r, len, 8]} />
      <Mat color={color} rough={0.5} metal={0.2} />
    </mesh>
  )
}
const P = { rear: [0, 0.33, -0.52], crank: [0, 0.36, 0], seat: [0, 0.78, -0.14], head: [0, 0.86, 0.4], front: [0, 0.33, 0.52] }

function Wheel({ z, spin }) {
  return (
    <group position={[0, 0.33, z]}>
      <group ref={spin}>
        <mesh rotation={[0, Math.PI / 2, 0]} castShadow>
          <torusGeometry args={[0.31, 0.045, 8, 22]} />
          <Mat color="#4a3b5c" rough={0.9} />
        </mesh>
        <mesh rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.26, 0.012, 6, 20]} />
          <Mat color="#fff6e9" />
        </mesh>
        {[0, 1, 2].map((i) => (
          <mesh key={i} rotation={[(i * Math.PI) / 3, 0, 0]}>
            <boxGeometry args={[0.012, 0.52, 0.012]} />
            <Mat color="#fff6e9" />
          </mesh>
        ))}
      </group>
    </group>
  )
}

export function Bicycle({ color, basket = false, bike }) {
  const fw = useRef(), rw = useRef(), crank = useRef()
  useFrame((_, dt) => {
    const v = bike?.speed || 0
    const a = (v * dt) / 0.33
    if (fw.current) fw.current.rotation.x += a
    if (rw.current) rw.current.rotation.x += a
    if (crank.current) crank.current.rotation.x += a * 0.45
  })
  return (
    <group>
      <Wheel z={P.front[2]} spin={fw} />
      <Wheel z={P.rear[2]} spin={rw} />
      <Tube a={P.rear} b={P.crank} color={color} />
      <Tube a={P.crank} b={P.seat} color={color} r={0.032} />
      <Tube a={P.seat} b={P.head} color={color} r={0.032} />
      <Tube a={P.crank} b={P.head} color={color} r={0.034} />
      <Tube a={P.head} b={P.front} color={color} />
      <Tube a={P.rear} b={P.seat} color={color} r={0.022} />
      {/* seat, handlebar, bell */}
      <mesh position={[0, 0.83, -0.16]} castShadow><boxGeometry args={[0.16, 0.06, 0.28]} /><Mat color="#fff6e9" /></mesh>
      <Tube a={[0, 0.86, 0.4]} b={[0, 0.99, 0.36]} color={color} r={0.022} />
      <mesh position={[0, 0.99, 0.36]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.02, 0.02, 0.56, 8]} /><Mat color="#e8e0f2" metal={0.4} rough={0.4} /></mesh>
      {[-0.27, 0.27].map((x) => (
        <mesh key={x} position={[x, 0.99, 0.36]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.03, 0.03, 0.1, 8]} /><Mat color="#ff9cc2" /></mesh>
      ))}
      <mesh position={[0.17, 1.03, 0.36]}><sphereGeometry args={[0.035, 10, 8]} /><Mat color="#ffd54a" metal={0.6} rough={0.3} /></mesh>
      {/* crank + pedals */}
      <group ref={crank} position={P.crank}>
        {[1, -1].map((s) => (
          <group key={s} rotation={[s === 1 ? 0 : Math.PI, 0, 0]}>
            <mesh position={[s * 0.07, -0.08, 0]}><boxGeometry args={[0.02, 0.16, 0.03]} /><Mat color="#8a7b9a" /></mesh>
            <mesh position={[s * 0.12, -0.16, 0]}><boxGeometry args={[0.09, 0.025, 0.06]} /><Mat color="#4a3b5c" /></mesh>
          </group>
        ))}
      </group>
      {basket && (
        // the puppy seat: a woven basket with a pink cushion on a rear rack
        <group position={[0, 0.66, -0.62]}>
          <mesh castShadow><boxGeometry args={[0.38, 0.03, 0.38]} /><Mat color="#8a7b9a" /></mesh>
          {[[0, 0.11, 0.19, 0.38, 0.2, 0.03], [0, 0.11, -0.19, 0.38, 0.2, 0.03], [0.19, 0.11, 0, 0.03, 0.2, 0.38], [-0.19, 0.11, 0, 0.03, 0.2, 0.38]].map(([x, y, z, w, h, d], i) => (
            <mesh key={i} position={[x, y, z]} castShadow><boxGeometry args={[w, h, d]} /><Mat color="#e8c99a" rough={0.95} /></mesh>
          ))}
          <mesh position={[0, 0.045, 0]}><boxGeometry args={[0.33, 0.05, 0.33]} /><Mat color="#ffc4da" /></mesh>
          <mesh position={[0, 0.21, 0.2]}><sphereGeometry args={[0.04, 10, 8]} /><Mat color="#ff7eb3" /></mesh>
          <Tube a={[0, 0, 0]} b={[0, 0.12, 0.48]} color={color} r={0.018} />
        </group>
      )}
    </group>
  )
}

// ---------- the people ----------
function Friend({ f, who, cone }) {
  const g = useRef()
  const { look, extras } = FRIEND_LOOKS[who]
  const full = useMemo(() => ({ ...BASE_LOOK, ...look }), [look])
  // transform is applied by syncRide() after Maryam moves (same frame, no lag)
  useEffect(() => { sceneObjs[who] = g.current; return () => { sceneObjs[who] = null } }, [who])
  return (
    <group ref={g} visible={false} userData={{ dynamic: true }}>
      <group scale={0.9}>
        <Character look={full} anim={f} extras={extras} drinkColor={cone} />
      </group>
    </group>
  )
}

function Bike({ i }) {
  const g = useRef()
  const b = mission.bikes[i]
  useEffect(() => { sceneObjs.bikes[i] = g.current; return () => { sceneObjs.bikes[i] = null } }, [i])
  return (
    <group ref={g} visible={false} userData={{ dynamic: true }}>
      <Bicycle color={BIKE_COLORS[i]} basket={i === 0} bike={b} />
    </group>
  )
}

// ---------- flowers to pick up on the ride ----------
function RideFlower({ i }) {
  const g = useRef()
  const p = FLOWER_SPOTS[i]
  const col = ['#ff9cc2', '#ffd36b', '#c8b6f2', '#9fd8ff', '#ffb98a'][i]
  const arrow = useRef()
  useFrame(({ clock }) => {
    if (!g.current) return
    // only the next flower exists; the others stay a surprise
    g.current.visible = nextFlower() === i
    if (!g.current.visible) return
    const t = clock.elapsedTime
    g.current.rotation.y = t * 1.4
    g.current.position.y = groundHeight(p.x, p.z) + 0.1 + Math.sin(t * 2.5 + i) * 0.08
    if (arrow.current) arrow.current.position.y = 2.5 + Math.sin(t * 3) * 0.18
  })
  return (
    <group ref={g} position={[p.x, 0, p.z]} visible={false} userData={{ dynamic: true }}>
      {/* soft guide beacon: a pale light column and a bobbing arrow, visible from down the street */}
      <mesh position={[0, 3, 0]}>
        <cylinderGeometry args={[0.16, 0.3, 6, 12, 1, true]} />
        <meshBasicMaterial color="#fff2a8" transparent opacity={0.22} depthWrite={false} side={2} />
      </mesh>
      <mesh ref={arrow} position={[0, 2.5, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.22, 0.42, 4]} />
        <meshBasicMaterial color="#ffb3cf" />
      </mesh>
      <mesh position={[0, 0.3, 0]}><cylinderGeometry args={[0.025, 0.03, 0.6, 6]} /><Mat color="#7cc98f" /></mesh>
      {[0, 1, 2, 3, 4].map((k) => (
        <mesh key={k} position={[Math.sin((k / 5) * Math.PI * 2) * 0.13, 0.66, Math.cos((k / 5) * Math.PI * 2) * 0.13]}>
          <sphereGeometry args={[0.1, 10, 8]} /><Mat color={col} />
        </mesh>
      ))}
      <mesh position={[0, 0.66, 0]}><sphereGeometry args={[0.08, 10, 8]} /><Mat color="#fff3b0" emissive="#ffe27a" ei={0.4} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[0.45, 0.6, 24]} /><meshBasicMaterial color="#fff6c4" transparent opacity={0.55} depthWrite={false} />
      </mesh>
    </group>
  )
}

// ---------- Hamna's House ----------
// A hinged front door that swings open when Hamna answers the bell
function FrontDoor({ d, doorKey }) {
  const leaf = useRef()
  useFrame((_, dt) => {
    if (!leaf.current) return
    const target = mission[doorKey] ? -1.75 : 0
    leaf.current.rotation.y += (target - leaf.current.rotation.y) * Math.min(1, dt * 4.5)
  })
  return (
    <group userData={{ dynamic: true }}>
      {/* dark doorway behind the leaf */}
      <mesh position={[0, 0.85, d / 2 + 0.06]}><boxGeometry args={[0.9, 1.6, 0.01]} /><meshBasicMaterial color="#5b4a5f" /></mesh>
      <group ref={leaf} position={[-0.46, 0, d / 2 + 0.1]}>
        <mesh position={[0.46, 0.85, 0]} castShadow><boxGeometry args={[0.92, 1.62, 0.06]} /><Mat color="#c98f6e" /></mesh>
        <mesh position={[0.78, 0.85, 0.05]}><sphereGeometry args={[0.05, 8, 6]} /><Mat color="#ffd54a" metal={0.6} rough={0.3} /></mesh>
        <mesh position={[0.46, 1.25, 0.035]}><boxGeometry args={[0.5, 0.36, 0.01]} /><Mat color="#ffe0ec" /></mesh>
      </group>
    </group>
  )
}

// A friend's home (Hamna's and Tipu's): house, opening front door, doorbell, pots, mailbox and sign
function FriendHouse({ house, wall, roof, matColor, flower, mailColor, mailbox = [2.2, 1.6], sign, emoji, border, doorKey }) {
  const { x, z, w, d, rot } = house
  return (
    <group>
      <House x={x} z={z} w={w} d={d} wall={wall} roof={roof} rot={rot} />
      <group position={[x, 0, z]} rotation={[0, rot, 0]}>
        <FrontDoor d={d} doorKey={doorKey} />
        {/* doorbell */}
        <mesh position={[0.68, 1.15, d / 2 + 0.04]}><boxGeometry args={[0.14, 0.2, 0.05]} /><Mat color="#fff6e9" /></mesh>
        <mesh position={[0.68, 1.15, d / 2 + 0.075]}><sphereGeometry args={[0.04, 10, 8]} /><Mat color="#ffd54a" emissive="#ffcf6b" ei={0.5} /></mesh>
        {/* door mat, flower pots and a mailbox */}
        <mesh position={[0, 0.02, d / 2 + 0.6]}><boxGeometry args={[1.1, 0.04, 0.7]} /><Mat color={matColor} /></mesh>
        {[-1.3, 1.3].map((px) => (
          <group key={px} position={[px, 0, d / 2 + 0.5]}>
            <mesh position={[0, 0.2, 0]} castShadow><cylinderGeometry args={[0.2, 0.15, 0.4, 10]} /><Mat color="#e7a77f" /></mesh>
            <mesh position={[0, 0.5, 0]} castShadow><icosahedronGeometry args={[0.26, 1]} /><Mat color="#a7dcb5" flat /></mesh>
            <mesh position={[0.08, 0.72, 0.1]}><sphereGeometry args={[0.07, 8, 6]} /><Mat color={flower} /></mesh>
          </group>
        ))}
        <group position={[mailbox[0], 0, d / 2 + mailbox[1]]}>
          <mesh position={[0, 0.5, 0]} castShadow><cylinderGeometry args={[0.04, 0.04, 1, 6]} /><Mat color="#b88a6a" /></mesh>
          <mesh position={[0, 1.08, 0]} castShadow><boxGeometry args={[0.28, 0.22, 0.4]} /><Mat color={mailColor} /></mesh>
        </group>
        <Sign position={[-2.1, 0, d / 2 + 1.5]} text={sign} emoji={emoji} post={0.9} width={1.9} height={0.5} border={border} />
      </group>
    </group>
  )
}

// ---------- "Scoops" ice cream kiosk ----------
function Kiosk() {
  const stripes = useMemo(() => Array.from({ length: 8 }, (_, i) => i), [])
  return (
    <group position={[KIOSK.x, 0, KIOSK.z]} rotation={[0, -Math.PI / 2, 0]}>
      {/* counter (faces local +z = west) */}
      <mesh position={[0, 0.5, 0]} castShadow receiveShadow><boxGeometry args={[3.2, 1, 1.4]} /><Mat color="#b8f0d6" /></mesh>
      <mesh position={[0, 1.04, 0.05]} castShadow><boxGeometry args={[3.4, 0.08, 1.6]} /><Mat color="#fff6e9" /></mesh>
      {FLAVOURS.map((f, i) => (
        <mesh key={f.id} position={[-1.25 + i * 0.5, 1.14, 0.3]}><sphereGeometry args={[0.15, 12, 10]} /><Mat color={f.color} /></mesh>
      ))}
      {/* striped awning on posts */}
      {[-1.5, 1.5].map((px) => <mesh key={px} position={[px, 1.6, -0.55]} castShadow><cylinderGeometry args={[0.05, 0.05, 3.2, 8]} /><Mat color="#fff6e9" /></mesh>)}
      {stripes.map((i) => (
        <mesh key={i} position={[-1.575 + i * 0.45, 2.9, 0.15]} rotation={[0.35, 0, 0]} castShadow>
          <boxGeometry args={[0.45, 0.06, 1.8]} /><Mat color={i % 2 ? '#fff6e9' : '#ff9cc2'} />
        </mesh>
      ))}
      {/* giant cone on top */}
      <group position={[0, 3.3, -0.4]}>
        <mesh rotation={[Math.PI, 0, 0]} position={[0, 0.35, 0]} castShadow><coneGeometry args={[0.3, 0.8, 12]} /><Mat color="#e8b07a" /></mesh>
        <mesh position={[0, 0.85, 0]} castShadow><sphereGeometry args={[0.36, 16, 12]} /><Mat color="#ffb3c8" /></mesh>
        <mesh position={[0, 1.2, 0]}><sphereGeometry args={[0.1, 10, 8]} /><Mat color="#ff5d8f" /></mesh>
      </group>
      <Sign position={[1.9, 0, 1.4]} text="Scoops Ice Cream" emoji="🍦" post={1.1} width={2.2} height={0.55} border="#ff9cc2" />
    </group>
  )
}

// ---------- photo capture ----------
function PhotoTaker() {
  const { gl, scene, camera } = useThree()
  useFrame((_, dt) => {
    const sh = mission.shot
    if (!sh || sh.done) return
    sh.t -= dt
    if (sh.t > 0) return
    sh.done = true
    gl.render(scene, camera)
    const src = gl.domElement
    const w = 640, h = Math.round((w * src.height) / src.width)
    const c = document.createElement('canvas')
    c.width = w; c.height = h
    c.getContext('2d').drawImage(src, 0, 0, w, h)
    const title = sh.kind === 'bridge' ? 'Bridge selfie with the gang' : MISSION_TITLE
    useGame.getState().addPhoto(c.toDataURL('image/jpeg', 0.82), title)
    audio.play('pop', { rate: 1.6 })
    const kind = sh.kind
    setTimeout(() => { mission.shot = null; photoTaken(kind) }, 900)
  })
  return null
}

export default function Mission() {
  const cones = useGame((s) => s.mission.cones)
  const step = useGame((s) => s.mission.step)
  useFrame((_, dt) => missionTick(Math.min(dt, 0.05)))
  const holding = step === 'eating' || step === 'finalPhoto' || step === 'finalShot'
  return (
    <group>
      <FriendHouse house={HAMNA_HOUSE} wall="#ffe0ec" roof="#f07aa8" matColor="#ffb3cf" flower="#ff9cc2" mailColor="#c8b6f2" sign="Hamna's House" emoji="🌸" border="#c8b6f2" doorKey="doorOpen" />
      <FriendHouse house={TIPU_HOUSE} wall="#dcecff" roof="#6f9be0" matColor="#a9d6f5" flower="#ffd36b" mailColor="#9fdcbc" mailbox={[2.6, 0.9]} sign="Tipu's House" emoji="🎮" border="#9fc7f0" doorKey="tipuDoorOpen" />
      <Kiosk />
      {FLOWER_SPOTS.map((_, i) => <RideFlower key={i} i={i} />)}
      {[0, 1, 2].map((i) => <Bike key={i} i={i} />)}
      <Friend f={mission.hamna} who="hamna" cone={holding ? cones?.hamna : null} />
      <Friend f={mission.tipu} who="tipu" cone={holding ? cones?.tipu : null} />
      <PhotoTaker />
    </group>
  )
}
