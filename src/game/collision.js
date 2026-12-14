const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)

// Push a circle (the player) out of all active colliders
export function resolveCollisions(pos, radius, colliders, isActive) {
  for (let iter = 0; iter < 3; iter++) {
    for (const c of colliders) {
      if (c.cond && !isActive(c.cond)) continue
      if (c.type === 'box') {
        const cx = clamp(pos.x, c.minX, c.maxX)
        const cz = clamp(pos.z, c.minZ, c.maxZ)
        const dx = pos.x - cx, dz = pos.z - cz
        const d2 = dx * dx + dz * dz
        if (d2 >= radius * radius) continue
        if (d2 > 1e-9) {
          const d = Math.sqrt(d2)
          pos.x += (dx / d) * (radius - d)
          pos.z += (dz / d) * (radius - d)
        } else {
          const l = pos.x - c.minX, r = c.maxX - pos.x, t = pos.z - c.minZ, b = c.maxZ - pos.z
          const m = Math.min(l, r, t, b)
          if (m === l) pos.x = c.minX - radius
          else if (m === r) pos.x = c.maxX + radius
          else if (m === t) pos.z = c.minZ - radius
          else pos.z = c.maxZ + radius
        }
      } else if (c.type === 'ellipse') {
        // water bodies (the lake); an `except` rect keeps the pier walkable
        const e = c.except
        if (e && pos.x > e.minX && pos.x < e.maxX && pos.z > e.minZ && pos.z < e.maxZ) continue
        const ax = c.rx + radius, az = c.rz + radius
        const nx = (pos.x - c.x) / ax, nz = (pos.z - c.z) / az
        const q = nx * nx + nz * nz
        if (q >= 1) continue
        if (q < 1e-8) { pos.z = c.z + az; continue }
        const k = 1 / Math.sqrt(q)
        pos.x = c.x + nx * k * ax
        pos.z = c.z + nz * k * az
      } else {
        const dx = pos.x - c.x, dz = pos.z - c.z
        const min = c.r + radius
        const d2 = dx * dx + dz * dz
        if (d2 >= min * min) continue
        const d = Math.sqrt(d2) || 1e-4
        pos.x = c.x + (dx / d) * min
        pos.z = c.z + (dz / d) * min
      }
    }
  }
}

// Would a circle of `radius` at (x, z) overlap any active collider? (used to aim the ball, pick dog spots)
export function isBlocked(x, z, radius, colliders, isActive = () => true) {
  for (const c of colliders) {
    if (c.cond && !isActive(c.cond)) continue
    if (c.type === 'box') {
      const cx = clamp(x, c.minX, c.maxX), cz = clamp(z, c.minZ, c.maxZ)
      if ((x - cx) ** 2 + (z - cz) ** 2 < radius * radius) return true
    } else if (c.type === 'ellipse') {
      const e = c.except
      if (e && x > e.minX && x < e.maxX && z > e.minZ && z < e.maxZ) continue
      if (((x - c.x) / (c.rx + radius)) ** 2 + ((z - c.z) / (c.rz + radius)) ** 2 < 1) return true
    } else if ((x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + radius) ** 2) return true
  }
  return false
}

// Is the straight line between two points clear for a circle of `radius`? (sampled)
export function lineClear(ax, az, bx, bz, radius, colliders, isActive) {
  const len = Math.hypot(bx - ax, bz - az)
  const n = Math.max(1, Math.ceil(len / 0.35))
  for (let i = 1; i <= n; i++) {
    const k = i / n
    if (isBlocked(ax + (bx - ax) * k, az + (bz - az) * k, radius, colliders, isActive)) return false
  }
  return true
}

// Ray (origin o, unit dir d) vs axis-aligned boxes. Returns nearest hit distance or Infinity.
export function raycastBoxes(o, d, maxDist, colliders, isActive) {
  let best = maxDist
  for (const c of colliders) {
    // large round obstacles (flower stall, fountain) are approximated by their bounding box;
    // thin ones (trees, lamp posts, NPCs) are ignored so the camera never snaps into Maryam's face
    const isBox = c.type === 'box'
    if (isBox ? c.h < 1.5 : c.h < 1.2 || c.r < 0.9) continue
    if (c.cond && !isActive(c.cond)) continue
    let tmin = 0, tmax = best
    const mins = isBox ? [c.minX, 0, c.minZ] : [c.x - c.r, 0, c.z - c.r]
    const maxs = isBox ? [c.maxX, c.h, c.maxZ] : [c.x + c.r, c.h, c.z + c.r]
    const os = [o.x, o.y, o.z], ds = [d.x, d.y, d.z]
    let hit = true
    for (let i = 0; i < 3; i++) {
      if (Math.abs(ds[i]) < 1e-8) {
        if (os[i] < mins[i] || os[i] > maxs[i]) { hit = false; break }
      } else {
        let t1 = (mins[i] - os[i]) / ds[i], t2 = (maxs[i] - os[i]) / ds[i]
        if (t1 > t2) [t1, t2] = [t2, t1]
        tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2)
        if (tmin > tmax) { hit = false; break }
      }
    }
    if (hit && tmin < best && tmin > 0) best = tmin
  }
  return best
}

// A walker is one circle; a bicycle is a short capsule (front wheel, body, back wheel),
// so its wheels can't poke into trees, lamps or walls either.
const _probe = { x: 0, z: 0 }
export function resolveBody(pos, facing, riding, colliders, isActive = () => true) {
  if (!riding) { resolveCollisions(pos, 0.38, colliders, isActive); return }
  const sx = Math.sin(facing) * 0.5, sz = Math.cos(facing) * 0.5
  for (const k of [1, -1]) {
    _probe.x = pos.x + sx * k; _probe.z = pos.z + sz * k
    const bx = _probe.x, bz = _probe.z
    resolveCollisions(_probe, 0.32, colliders, isActive)
    pos.x += _probe.x - bx; pos.z += _probe.z - bz
  }
  resolveCollisions(pos, 0.42, colliders, isActive)
}
