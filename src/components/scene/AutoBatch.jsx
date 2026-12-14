import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/*
  AutoBatch: draws what never changes under it as a few merged meshes.

  The world and the characters are built from thousands of small meshes. Drawing each one
  separately, twice a frame (camera + sun shadow), is what made the game stutter. This
  component:
    1. watches its subtree for a moment after it appears;
    2. merges meshes that did not change at all into world "cells" (grouped by map area and
       material settings), and meshes that only moved together with their parent (a leg,
       a head, a waving NPC) into one mesh attached to that same parent, so they still move
       and animate exactly as before. Anything that changed on its own is left alone.
       Each mesh's colour is stored per vertex, so the merged meshes look identical;
    3. keeps checking the merged originals, a slice per frame. If one ever changes (a door
       opens, something is collected or removed, a quality switch rebuilds part of the
       town), it is taken back out and drawn on its own again, so behaviour never changes.
  The originals stay in the scene (React still owns them); they are only moved to a
  layer that the camera and the shadows do not draw.
*/

const HIDDEN_LAYER = 30
const HIDDEN_MASK = (1 << HIDDEN_LAYER) >>> 0
const SETTLE_FRAMES = 3 // let mount-time effects run before watching
const WATCH_SECONDS = 1.6 // how long to watch before the first merge
const CELL = 30 // metres per world cell, keeps frustum culling useful
const CHECK_SLICE = 4 // the watchdog checks 1/4 of the originals each frame
const BUDGET_MS = 4 // time per frame for building / swapping in batches

const MAT_TYPES = new Set(['MeshStandardMaterial', 'MeshPhysicalMaterial', 'MeshLambertMaterial', 'MeshPhongMaterial', 'MeshToonMaterial', 'MeshBasicMaterial'])
const baseBeforeCompile = THREE.Material.prototype.onBeforeCompile
const baseBeforeRender = THREE.Object3D.prototype.onBeforeRender

const num = (v) => (typeof v === 'number' ? v : 0)
const col = (c) => (c ? `${c.r},${c.g},${c.b}` : '-')

function hasExtraMaps(m) {
  for (const k in m) if (k !== 'map' && /map$/i.test(k) && m[k]) return true
  return false
}

function materialKey(m) {
  return [
    m.type, m.roughness, m.metalness, m.flatShading, col(m.emissive), m.emissiveIntensity, m.side, m.shadowSide,
    m.map ? m.map.uuid : '-', m.toneMapped, m.fog, m.wireframe, m.depthWrite, m.depthTest, m.alphaTest,
    m.polygonOffset, m.polygonOffsetFactor, m.polygonOffsetUnits, m.colorWrite, m.blending, m.dithering,
    m.shininess, col(m.specular), m.reflectivity, m.ior, m.clearcoat, m.sheen, m.transmission,
  ].join('|')
}

function eligible(mesh) {
  if (!mesh.isMesh || mesh.isInstancedMesh || mesh.isSkinnedMesh || mesh.isBatchedMesh || mesh.userData.autoBatch) return false
  const m = mesh.material, g = mesh.geometry
  if (!m || Array.isArray(m) || !MAT_TYPES.has(m.type)) return false
  if (m.transparent || m.opacity !== 1 || m.vertexColors || !m.visible || hasExtraMaps(m)) return false
  if (m.onBeforeCompile !== baseBeforeCompile || m.userData.noBatch) return false
  if (mesh.customDepthMaterial || mesh.customDistanceMaterial || mesh.renderOrder !== 0) return false
  if (mesh.onBeforeRender !== baseBeforeRender || mesh.morphTargetInfluences) return false
  if (mesh.layers.mask !== 1 || !mesh.parent) return false
  if (!g || !g.attributes.position || !g.attributes.normal || g.attributes.position.itemSize !== 3) return false
  if (g.attributes.position.isInterleavedBufferAttribute || g.attributes.normal.isInterleavedBufferAttribute) return false
  // face groups only matter for multi-material meshes, which are skipped above
  if (Object.keys(g.morphAttributes).length) return false
  if (g.drawRange.start !== 0 || g.drawRange.count !== Infinity) return false
  if (m.map && !g.attributes.uv) return false
  return true
}

// Is the object still under the batch root (and not under a group marked dynamic)?
function attached(o, root) {
  while (o) {
    if (o === root) return true
    if (o.userData.dynamic) return false
    o = o.parent
  }
  return false
}
// Under a group that can move at any time (userData.moves)? Then only merge onto parents.
function movesWith(o, root) {
  while (o && o !== root) {
    if (o.userData.moves) return true
    o = o.parent
  }
  return false
}
// ...and is every ancestor visible?
function shown(o, root) {
  while (o && o !== root) {
    if (!o.visible) return false
    o = o.parent
  }
  return true
}

// What the mesh looks like relative to its parent (transform, material, own visibility)
const LSIG = 25
function localSig(mesh, out) {
  const p = mesh.position, q = mesh.quaternion, s = mesh.scale, m = mesh.material
  out[0] = p.x; out[1] = p.y; out[2] = p.z
  out[3] = q.x; out[4] = q.y; out[5] = q.z; out[6] = q.w
  out[7] = s.x; out[8] = s.y; out[9] = s.z
  out[10] = m.color ? m.color.r : 0; out[11] = m.color ? m.color.g : 0; out[12] = m.color ? m.color.b : 0
  out[13] = m.emissive ? m.emissive.r : 0; out[14] = m.emissive ? m.emissive.g : 0; out[15] = m.emissive ? m.emissive.b : 0
  out[16] = num(m.emissiveIntensity); out[17] = m.opacity; out[18] = m.transparent ? 1 : 0; out[19] = m.visible ? 1 : 0
  out[20] = num(m.roughness); out[21] = num(m.metalness)
  out[22] = (mesh.castShadow ? 1 : 0) + (mesh.receiveShadow ? 2 : 0); out[23] = m.side
  out[24] = mesh.visible ? 1 : 0
  return out
}
// Where the parent is in the world
const PSIG = 17
function parentSig(mesh, root, out) {
  const e = mesh.parent.matrixWorld.elements
  for (let i = 0; i < 16; i++) out[i] = e[i]
  out[16] = shown(mesh.parent, root) ? 1 : 0
  return out
}
function same(a, b, n) {
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) return false
  return true
}

// A mirrored transform turns triangles inside out; swap two corners of each to fix that
function flipWinding(g) {
  const idx = g.index.array
  for (let i = 0; i + 2 < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t }
}

const _toSpace = new THREE.Matrix4()
const _m = new THREE.Matrix4()
const _c = new THREE.Vector3()
const _lsig = new Float64Array(LSIG)
const _psig = new Float64Array(PSIG)

export default function AutoBatch({ children }) {
  const root = useRef()
  const holder = useRef()
  const st = useRef(null)

  useEffect(() => {
    const s = (st.current = {
      frame: 0, t0: 0, phase: 'settle',
      watch: new Map(), // mesh -> { parent, l, p, moved }
      dynamic: new WeakSet(),
      entries: [], // merged originals
      batches: new Map(), // key -> { mesh, entries:Set, dirty, local, parent, ... }
      mats: new Map(),
      freed: new WeakSet(),
      cursor: 0,
    })
    if (import.meta.env.DEV) {
      // dev only: flip between merged and original drawing to compare frames
      s.showOriginals = (on) => {
        s.paused = on
        for (const b of s.batches.values()) if (b.mesh) b.mesh.visible = !on
        for (const e of s.entries) {
          if (e.released) continue
          e.mesh.layers.mask = on ? e.layers : HIDDEN_MASK
          e.mesh.matrixWorldAutoUpdate = on || !!e.mesh.children.length
          if (on) e.mesh.updateMatrixWorld(true)
        }
      }
      window.__batches = window.__batches || []
      window.__batches.push(s)
    }
    return () => {
      // give every original back and free the merged copies
      for (const e of s.entries) if (!e.released) restore(e)
      for (const b of s.batches.values()) dropMesh(b)
      for (const m of s.mats.values()) m.dispose()
      s.batches.clear()
      if (import.meta.env.DEV) window.__batches = (window.__batches || []).filter((x) => x !== s)
    }
  }, [])

  function restore(e) {
    e.mesh.layers.mask = e.layers
    e.mesh.matrixWorldAutoUpdate = true
    e.released = true
  }
  function dropMesh(b) {
    if (!b.mesh) return
    b.mesh.removeFromParent()
    b.mesh.geometry.dispose()
    b.mesh = null
  }
  function release(e, s) {
    restore(e)
    s.dynamic.add(e.mesh)
    const b = s.batches.get(e.key)
    if (b) { b.entries.delete(e); b.dirty = true }
  }

  function buildBatch(s, key, b, activate = true) {
    dropMesh(b)
    if (b.entries.size < (b.local ? 2 : 1)) {
      for (const e of [...b.entries]) { restore(e); b.entries.delete(e) }
      s.batches.delete(key)
      return
    }
    const first = b.entries.values().next().value.mesh
    const useUv = !!first.material.map
    const space = b.local ? b.parent : holder.current
    space.updateWorldMatrix(true, false)
    if (!b.local) _toSpace.copy(space.matrixWorld).invert()
    const geos = []
    for (const e of b.entries) {
      const src = e.mesh.geometry
      // keep shared corners (indexed) so the merged copy stays small; give the few
      // unindexed shapes a plain index so everything can be merged together
      const g = src.clone()
      if (!g.index) {
        const n = g.attributes.position.count
        const ix = n > 65535 ? new Uint32Array(n) : new Uint16Array(n)
        for (let i = 0; i < n; i++) ix[i] = i
        g.setIndex(new THREE.BufferAttribute(ix, 1))
      }
      for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal' && !(useUv && name === 'uv')) g.deleteAttribute(name)
      g.morphAttributes = {}
      g.clearGroups()
      if (b.local) {
        e.mesh.updateMatrix()
        _m.copy(e.mesh.matrix)
      } else {
        e.mesh.updateWorldMatrix(true, false)
        _m.multiplyMatrices(_toSpace, e.mesh.matrixWorld)
      }
      g.applyMatrix4(_m)
      if (_m.determinant() < 0) flipWinding(g)
      const n = g.attributes.position.count, c = e.mesh.material.color
      const arr = new Float32Array(n * 3)
      for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b }
      g.setAttribute('color', new THREE.BufferAttribute(arr, 3))
      geos.push(g)
    }
    const merged = mergeGeometries(geos, false)
    geos.forEach((g) => g.dispose())
    if (!merged) {
      for (const e of [...b.entries]) release(e, s)
      s.batches.delete(key)
      return
    }
    merged.computeBoundingSphere()
    merged.computeBoundingBox()
    let mat = s.mats.get(b.matKey)
    if (!mat) {
      mat = first.material.clone()
      mat.color.setRGB(1, 1, 1)
      mat.vertexColors = true
      s.mats.set(b.matKey, mat)
    }
    const mesh = new THREE.Mesh(merged, mat)
    mesh.castShadow = b.cast
    mesh.receiveShadow = b.receive
    mesh.matrixAutoUpdate = false
    mesh.userData.autoBatch = true
    space.add(mesh)
    b.mesh = mesh
    b.dirty = false
    if (activate) activateBatch(s, b)
    else mesh.layers.set(HIDDEN_LAYER) // built ahead; shown once its shaders are ready
  }

  // show the merged mesh and hide the originals it replaces
  function activateBatch(s, b) {
    b.mesh.layers.set(0)
    for (const e of b.entries) {
      e.mesh.layers.set(HIDDEN_LAYER)
      if (!e.mesh.children.length) e.mesh.matrixWorldAutoUpdate = false
      // the hidden original is never drawn: free its GPU buffers (three re-uploads them
      // automatically if it is ever shown again)
      const g = e.mesh.geometry
      if (!s.freed.has(g)) { s.freed.add(g); g.dispose() }
    }
  }

  function mergeAll(s, state) {
    const r = root.current
    r.updateWorldMatrix(true, true)
    const groups = new Map()
    for (const [o, w] of s.watch) {
      if (s.dynamic.has(o) || !eligible(o) || o.parent !== w.parent || !attached(o, r)) continue
      const matKey = materialKey(o.material)
      const cast = o.castShadow, receive = o.receiveShadow
      // still in the world and visible -> world cell; moved only with its parent (or lives
      // under a group marked as moving, like the characters) -> merge onto the parent
      const local = w.moved || !shown(o, r) || movesWith(o, r)
      let key
      if (local) key = `L${o.parent.id}|${cast}|${receive}|${matKey}`
      else {
        if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere()
        _c.copy(o.geometry.boundingSphere.center).applyMatrix4(o.matrixWorld)
        key = `W${Math.floor(_c.x / CELL)},${Math.floor(_c.z / CELL)}|${cast}|${receive}|${matKey}`
      }
      let gr = groups.get(key)
      if (!gr) groups.set(key, (gr = { matKey, cast, receive, local, parent: o.parent, list: [] }))
      gr.list.push(o)
    }
    s.watch.clear()
    s.queue = [...groups].filter(([, gr]) => gr.list.length >= 2 || (!gr.local && gr.cast)) // else nothing to gain
  }

  // Build one queued batch (hidden until its shaders are ready)
  function buildNext(s) {
    const r = root.current
    const [key, gr] = s.queue.pop()
    const b = { matKey: gr.matKey, cast: gr.cast, receive: gr.receive, local: gr.local, parent: gr.parent, entries: new Set(), mesh: null, dirty: true }
    for (const mesh of gr.list) {
      // skip anything that changed or went away since it was grouped
      if ((gr.local && mesh.parent !== gr.parent) || !mesh.parent || !attached(mesh, r) || s.dynamic.has(mesh)) continue
      const e = {
        mesh, key, local: gr.local, parent: mesh.parent, layers: mesh.layers.mask, released: false,
        l: localSig(mesh, new Float64Array(LSIG)),
        p: gr.local ? null : parentSig(mesh, r, new Float64Array(PSIG)),
      }
      b.entries.add(e)
      s.entries.push(e)
    }
    s.batches.set(key, b)
    buildBatch(s, key, b, false)
  }

  // Ask the GPU to prepare shaders without blocking the game (falls back to a normal compile)
  function compileThen(s, { gl, camera, scene }, objects, done) {
    Promise.all(objects.map((o) => (gl.compileAsync ? gl.compileAsync(o, camera, scene) : gl.compile(o, camera, scene))))
      .catch(() => {})
      .then(() => { if (st.current === s) done() })
  }

  useFrame((state) => {
    const s = st.current, r = root.current
    if (!s || !r || !holder.current) return
    s.frame++
    if (s.phase === 'settle') {
      if (s.frame >= SETTLE_FRAMES) {
        s.phase = 'watch'
        s.t0 = state.clock.elapsedTime
        // warm up every shader in this part of the world now, so nothing hitches the first
        // time it comes into view
        compileThen(s, state, [r], () => {})
      }
      return
    }
    if (s.phase === 'watch') {
      // note every candidate; whatever changes on its own while we watch stays separate
      r.traverse((o) => {
        if (!o.isMesh || s.dynamic.has(o)) return
        const w = s.watch.get(o)
        if (!w) {
          if (eligible(o) && attached(o, r)) s.watch.set(o, { parent: o.parent, l: localSig(o, new Float64Array(LSIG)), p: parentSig(o, r, new Float64Array(PSIG)), moved: false })
          return
        }
        if (o.parent !== w.parent || !attached(o, r) || !same(w.l, localSig(o, _lsig), LSIG)) { s.dynamic.add(o); s.watch.delete(o); return }
        if (!w.moved && !same(w.p, parentSig(o, r, _psig), PSIG)) w.moved = true
      })
      if (state.clock.elapsedTime - s.t0 >= WATCH_SECONDS) { mergeAll(s, state); s.phase = 'building' }
      return
    }
    const t = performance.now()
    if (s.phase === 'building') {
      // a few batches per frame, so building never causes a hitch
      while (s.queue.length && performance.now() - t < BUDGET_MS) buildNext(s)
      if (!s.queue.length) {
        s.entries = s.entries.filter((e) => !e.released)
        s.phase = 'compiling'
        // compile the merged meshes' shaders in the background, then swap them in
        compileThen(s, state, [r, holder.current], () => (s.ready = true))
      }
      return
    }
    if (s.phase === 'compiling') {
      if (s.ready) { s.toActivate = [...s.batches.keys()]; s.phase = 'activating' }
      return
    }
    if (s.phase === 'activating') {
      // swap in a few batches per frame (spreads the GPU uploads too)
      while (s.toActivate.length && performance.now() - t < BUDGET_MS) {
        const key = s.toActivate.pop(), b = s.batches.get(key)
        if (!b) continue
        // anything that changed while we were getting ready stays separate
        for (const e of [...b.entries]) {
          const m = e.mesh
          if (m.parent !== e.parent || !m.visible || !attached(m, r) || !same(e.l, localSig(m, _lsig), LSIG) || (!e.local && !same(e.p, parentSig(m, r, _psig), PSIG))) release(e, s)
        }
        if (b.dirty) buildBatch(s, key, b, true)
        else if (b.mesh) activateBatch(s, b)
      }
      if (!s.toActivate.length) {
        s.entries = s.entries.filter((e) => !e.released)
        s.phase = 'live'
      }
      return
    }
    // live: check a slice of the merged originals; take back anything that changed
    const list = s.entries
    if (!list.length || s.paused) return
    let changed = false
    const take = (e) => {
      release(e, s)
      changed = true
      if (import.meta.env.DEV) console.debug('[AutoBatch] took back a mesh that changed', e.mesh)
    }
    // every frame: removed, hidden or re-parented originals (cheap checks)
    for (let i = 0; i < list.length; i++) {
      const e = list[i], m = e.mesh
      if (e.released) continue
      if (m.parent !== e.parent || !m.visible || m.layers.mask !== HIDDEN_MASK || (!e.local && !attached(m, r))) take(e)
    }
    // a slice per frame: full comparison (transform, material, parent placement)
    const n = Math.ceil(list.length / CHECK_SLICE)
    for (let i = 0; i < n; i++) {
      if (s.cursor >= list.length) s.cursor = 0
      const e = list[s.cursor++]
      if (e.released) continue
      const m = e.mesh
      if (!same(e.l, localSig(m, _lsig), LSIG) || (!e.local && (!attached(m, r) || !same(e.p, parentSig(m, r, _psig), PSIG)))) take(e)
    }
    if (changed) {
      for (const [key, b] of s.batches) if (b.dirty) buildBatch(s, key, b)
      s.entries = list.filter((e) => !e.released)
      s.cursor = 0
    }
  })

  return (
    <>
      <group ref={root}>{children}</group>
      <group ref={holder} />
    </>
  )
}
