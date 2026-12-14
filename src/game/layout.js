// World layout: positions of every location, collider and interactable.
// Coordinates: x = east/west, z = north/south (-z is "up" on the minimap). Ground is y = 0.
//
// The town was expanded by moving each district outward as a whole (its inner layout is
// unchanged), growing the island and adding a few scenic corners in the new space.
// Second expansion: the central park and Lily Lake stay put; everything around them sits 15%
// further from the centre (positions only, sizes unchanged), and roads + paths are wider.

export const SPREAD = 1.15
const inCore = (x, z) => Math.abs(x) <= 15.5 && z <= 7 // the park + Lily Lake (unchanged)
const spread = (x, z) => (inCore(x, z) ? [x, z] : [+(x * SPREAD).toFixed(2), +(z * SPREAD).toFixed(2)])

export const ISLAND_R = 78 // radius of the grassy island
export const WALK_R = 69 // Maryam (and her dog) can roam this far from the centre
export const BOUNDS = 69

// District offsets: every building, prop, collider and interactable of a district moves together
export const OFFSETS = {
  home: [-7.6, 8.2],
  cafe: [7.6, 8.2],
  hall: [0, 8.2],
  shops: [14, -1.65],
  secret: [-11.25, -8.5],
}

export const SPAWN = { x: -27.6, z: 32.2, facing: Math.PI, yaw: Math.PI }
export const SECRET_SPAWN = { x: 0, z: 3, facing: Math.PI, yaw: 0 }

// --- Location regions (for "current location" + discovery) -------------------
export const REGIONS = [
  { id: 'bedroom', minX: -33.1, maxX: -22.1, minZ: 27.8, maxZ: 36.7 },
  { id: 'cafe', minX: 21.6, maxX: 33.6, minZ: 22.2, maxZ: 36.7 },
  { id: 'shops', minX: 36, maxX: 53, minZ: -27.65, maxZ: 2.35 },
  { id: 'secret', minX: -48.25, maxX: -26.75, minZ: -45.5, maxZ: -23.5 },
  { id: 'park', minX: -12.5, maxX: 15, minZ: -29, maxZ: 7 },
]

// Interior rooms where the camera gently swings to look through the open side
export const INTERIORS = [
  { minX: -32.6, maxX: -22.6, minZ: 28.2, maxZ: 36.2, yaw: Math.PI },
  { minX: 22.6, maxX: 32.6, minZ: 28.2, maxZ: 36.2, yaw: Math.PI },
]

// Minimap markers
export const MAP_MARKERS = [
  { id: 'bedroom', x: -27.6, z: 32.2 },
  { id: 'cafe', x: 27.6, z: 32.2 },
  { id: 'park', x: 1, z: -10 },
  { id: 'shops', x: 46, z: -12.65 },
  { id: 'secret', x: -40.25, z: -34.5 },
]

// --- Water ---------------------------------------------------------------------
export const LAKE = { x: 8, z: -46.5, rx: 8.5, rz: 4.8 }
export const PIER = { x: 8, minZ: -48.3, maxZ: -41.2, w: 2 }

// --- Scenic corners added with the town expansion (round plazas) --------------
export const SCENIC = {
  rose: { x: 0, z: 52.3, r: 5.6, name: 'Rose Garden' },
  sweetpea: { x: 59.8, z: -4.6, r: 5, name: 'Sweetpea Garden' },
  picnic: { x: -55.2, z: -13.8, r: 5, name: 'Picnic Meadow' },
}

// --- Roads & paths (purely visual + used to keep flowers off them) ----------
export const ROADS = [
  { x: 0, z: 13.8, w: 136, d: 6.4, kind: 'road' }, // main east-west road
  { x: -16.6, z: -11.6, w: 5.4, d: 50.8, kind: 'road' }, // west road
  { x: 40.6, z: -9.9, w: 5.4, d: 47.5, kind: 'street' }, // shopping street
  { x: -27.6, z: 22.6, w: 4.2, d: 11.2, kind: 'path' }, // bedroom path
  { x: 27.6, z: 22.6, w: 4.2, d: 11.2, kind: 'path' }, // cafe path
  { x: 1, z: -8, w: 3.8, d: 38, kind: 'path' }, // park north-south
  { x: 11.8, z: -8, w: 51.6, d: 3.8, kind: 'path' }, // park east-west (west road to the shops)
  { x: -24.3, z: -34.5, w: 10, d: 3.8, kind: 'path' }, // to secret gate
  { x: 0, z: 23.1, w: 4, d: 12.2, kind: 'path' }, // town hall
  // scenic paths
  { x: 1, z: -33.5, w: 3.4, d: 8.6, kind: 'path' }, // bridge to the lake
  { x: 7, z: -39.3, w: 30, d: 3.4, kind: 'path' }, // lakeside promenade
  { x: 11.5, z: 30, w: 3.6, d: 26, kind: 'path' }, // lane to the south promenade
  { x: 0, z: 44.4, w: 57.5, d: 3.6, kind: 'path' }, // south promenade
  { x: 59.8, z: 5.5, w: 3.6, d: 10.2, kind: 'path' }, // to Sweetpea Garden
  { x: -55.2, z: 0.9, w: 3.6, d: 19.4, kind: 'path' }, // to Picnic Meadow
]

// --- Colliders --------------------------------------------------------------
const box = (minX, maxX, minZ, maxZ, h = 3, extra = {}) => ({ type: 'box', minX, maxX, minZ, maxZ, h, ...extra })
const circle = (x, z, r, h = 3, extra = {}) => ({ type: 'circle', x, z, r, h, ...extra })
const ellipse = (x, z, rx, rz, h = 0.2, extra = {}) => ({ type: 'ellipse', x, z, rx, rz, h, ...extra })

function shiftCollider(c, [dx, dz]) {
  if (c.type === 'box') return { ...c, minX: c.minX + dx, maxX: c.maxX + dx, minZ: c.minZ + dz, maxZ: c.maxZ + dz }
  return { ...c, x: c.x + dx, z: c.z + dz }
}
const shiftAll = (list, o) => list.map((c) => shiftCollider(c, o))
const at = (o, x, z) => ({ x: x + o[0], z: z + o[1] })

// Open-front room: back wall (south), side walls, low front railing with entrance gap
function roomWalls(minX, maxX, minZ, maxZ, gapMin, gapMax) {
  const t = 0.3
  return [
    box(minX - t, maxX + t, maxZ, maxZ + t, 3.4), // back wall
    box(minX - t, minX, minZ - t, maxZ + t, 3.4), // west
    box(maxX, maxX + t, minZ - t, maxZ + t, 3.4), // east
    box(minX - t, gapMin, minZ - t, minZ, 0.7), // railing left
    box(gapMax, maxX + t, minZ - t, minZ, 0.7), // railing right
  ]
}

const TREES_BASE = [
  // park
  [-10, -12, 'round', '#9be3c4'], [12, -2, 'cherry', '#f6b5cf'], [-11, -23.5, 'round', '#a7dcb5'],
  [13, -20, 'pine', '#86cfa6'], [-3, -23.5, 'cherry', '#f9c4d9'], [8.5, -12, 'round', '#b8e6c9'],
  [-9.5, 2, 'cherry', '#f3a8c8'], [11, 4, 'lav', '#d3c2f5'], [-6, -9, 'lav', '#cbb9f2'], [6, -26.5, 'round', '#9fdcbc'],
  [-11.6, -0.6, 'round', '#a2dfbf'],
  // town (trees that belong to a district moved with it)
  [-28, 8, 'round', '#9fdcbc'], [-3.04, 20.87, 'cherry', '#f6b5cf'], [8, 16, 'cherry', '#f6b5cf'], [31, 17, 'round', '#b0e3c8'],
  [-36, 17, 'pine', '#8fd1ab'], [37, 17, 'pine', '#8fd1ab'], [-20, 4, 'lav', '#d3c2f5'], [-26.96, -16.96, 'round', '#a7dcb5'] /* moved so it no longer hides Hamna's sign */,
  [-6, -33, 'pine', '#86cfa6'], [10, -33, 'round', '#9be3c4'], [21, -31, 'cherry', '#f9c4d9'], [45, -13, 'pine', '#8fd1ab'],
  [-2, 31, 'round', '#a7dcb5'], [13.5, 31, 'lav', '#d3c2f5'], [-10, 31, 'cherry', '#f6b5cf'], [34, 35, 'round', '#9fdcbc'],
  [-36, 35, 'lav', '#cbb9f2'], [-28, -2, 'cherry', '#f3a8c8'], [17, -16, 'round', '#b8e6c9'], [-26, -38, 'pine', '#86cfa6'],
  [44, 4, 'cherry', '#f9c4d9'], [-37, -10, 'round', '#9be3c4'], [22, 2, 'round', '#a7dcb5'], [-6, 26, 'pine', '#8fd1ab'],
  [7, 26, 'round', '#9fdcbc'], [-32, 32.5, 'round', '#b0e3c8'], [32, 32.5, 'cherry', '#f6b5cf'],
  // new: around Lily Lake
  [-4, -44, 'cherry', '#f6b5cf'], [20, -43, 'round', '#9be3c4'], [-2, -50, 'pine', '#8fd1ab'], [18, -50, 'lav', '#d3c2f5'],
  [30, -40, 'pine', '#86cfa6'], [-20, -46, 'round', '#a7dcb5'], [40, -34, 'round', '#b8e6c9'],
  // new: south promenade + Rose Garden
  [-10, 45, 'cherry', '#f9c4d9'], [10, 45, 'cherry', '#f6b5cf'], [-20, 44, 'round', '#9fdcbc'], [20, 44, 'lav', '#cbb9f2'],
  [-30, 41, 'pine', '#8fd1ab'], [30, 41, 'pine', '#86cfa6'],
  // new: east + west meadows
  [56, 5, 'round', '#a7dcb5'], [47.5, -19, 'cherry', '#f3a8c8'], [-54, -8, 'round', '#b0e3c8'], [-44, -18.5, 'cherry', '#f6b5cf'],
  [-52, -19, 'pine', '#86cfa6'], [-48, 21, 'round', '#9be3c4'], [49, 22, 'cherry', '#f9c4d9'], [-50, 30, 'lav', '#d3c2f5'],
]
export const TREES = TREES_BASE.map(([x, z, ...rest]) => [...spread(x, z), ...rest])

// Decorative houses around town: [x, z, w, d, wallColor, roofColor, rotation]
export const HOUSES = [
  [-47.15, 29.9, 6, 6, '#bfe0f7', '#8fa8e8', 0],
  [0, 32.2, 8, 6, '#e3d6fb', '#a48ae6', 0], // Town Hall
  [47.15, 29.9, 6, 6, '#c9f0de', '#7cc9a6', 0],
  [-46, 2.3, 6, 6, '#fff0b8', '#f0a868', Math.PI / 2],
]

export const BENCHES = [
  [-2.6, -4.1, 0], // [x, z, rotationY]
  [6.3, -11.3, Math.PI],
  [-2.6, -11.9, Math.PI],
]

// Benches in the new scenic corners: [x, z, rotationY, color]
export const SCENIC_BENCHES = [
  [-4, -37, Math.PI, '#f7a8c4'], [16, -37, Math.PI, '#a9d6f5'], // lake promenade, facing the water
  [-16.1, 46.8, 0, '#c8b6f2'], [16.1, 46.8, 0, '#f7a8c4'], // south promenade, facing out
  [-51.7, -16.8, -Math.PI / 2 - 0.5, '#b5ead7'], [-58.7, -16.8, Math.PI / 2 + 0.5, '#ffd36b'], // picnic meadow
]

export const LAMPS = [-52, -38, -29, -19, -9, 6, 16, 29, 46].flatMap((x) => [[x * SPREAD, 10.3], [x * SPREAD, 17.3]])
  .concat([[-19.7, -4.6], [-19.7, -20.7], [37.2, -19.65], [37.2, -5.65], [44, -26.15], [4, -1.5], [-2, -14]])
  .concat([[-9, -37.5], [7, -37.5], [23, -37.5], [-28.75, 42.3], [-5.75, 42.3], [5.75, 42.3], [28.75, 42.3], [57.5, 10.3], [-52.9, 10.3]])

const BEDROOM_COLLIDERS = [
  ...roomWalls(-25, -15, 20, 28, -22, -18),
  box(-24.9, -22.6, 24.8, 28, 0.8), // bed
  box(-22.5, -21.7, 27.2, 28, 0.7), // nightstand
  box(-17.4, -15.2, 27.1, 28, 2.4), // wardrobe
  box(-15.4, -15, 24, 25, 2), // mirror
  box(-15.9, -15, 21.2, 22.8, 0.9), // dressing table
  box(-25, -24.3, 21, 23, 2.2), // bookshelf
  circle(-24.4, 20.6, 0.35, 1), // plant
]

const CAFE_COLLIDERS = [
  ...roomWalls(15, 25, 20, 28, 18, 22),
  box(17, 23, 25, 25.9, 1.1), // counter
  box(16, 24, 27.3, 28, 1), // back counter
  circle(16.9, 22.2, 0.7, 1), circle(23.1, 22.2, 0.7, 1),
  circle(16.5, 16.8, 0.75, 1), circle(23.5, 16.8, 0.75, 1), // outdoor tables
]

const SHOP_COLLIDERS = [
  box(31, 37, -22, -16, 5), box(31, 37, -14, -8, 5), box(31, 37, -6, 0, 5),
  circle(23.2, -10, 1, 2.5), // flower stall (full height incl. roof)
  circle(22.6, -20.5, 0.45, 1), // barrel
  ...[-19, -11, -3].flatMap((z) => [circle(29.4, z - 0.9, 0.45, 2), box(29.2, 30.2, z - 0.2, z + 0.8, 1.1)]), // keepers + stalls
]

const SECRET_COLLIDERS = [
  box(-36, -18, -36.2, -35.8, 1.2),
  box(-36, -18, -16.2, -15.8, 1.2),
  box(-36.2, -35.8, -36, -16, 1.2),
  box(-18.2, -17.8, -36, -27, 1.2),
  box(-18.2, -17.8, -25, -16, 1.2),
  box(-18.2, -17.8, -27, -25, 1.2, { cond: 'locked' }), // the gate
  box(-33, -25, -31, -21, 6), // the house
]

// Every water surface: nobody walks, runs or stands on these. Bridges and the pier stay walkable.
export const WATER_COLLIDERS = [
  circle(1, -8, 2.5, 1.2, { water: true }), // fountain basin
  circle(-6, -18, 3.8, 0.2, { water: true }), // pond
  // the park creek, split around the arched bridge (x -0.2 .. 2.2)
  box(-12.5, -0.2, -28.25, -25.75, 0.2, { water: true }),
  box(2.2, 14.5, -28.25, -25.75, 0.2, { water: true }),
  // Lily Lake, with the wooden pier cut out
  ellipse(LAKE.x, LAKE.z, LAKE.rx, LAKE.rz, 0.2, {
    water: true,
    except: { minX: PIER.x - PIER.w / 2, maxX: PIER.x + PIER.w / 2, minZ: PIER.minZ, maxZ: PIER.maxZ + 0.6 },
  }),
]

export const COLLIDERS_TOWN = [
  ...shiftAll(BEDROOM_COLLIDERS, OFFSETS.home),
  ...shiftAll(CAFE_COLLIDERS, OFFSETS.cafe),
  // Decorative houses
  ...HOUSES.map(([x, z, w, d, , , rot]) => {
    const [hw, hd] = rot ? [d / 2, w / 2] : [w / 2, d / 2]
    return box(x - hw, x + hw, z - hd, z + hd, 5)
  }),
  // Hamna's House and the Scoops ice cream kiosk (story mission)
  box(-36.35, -30.35, -15.65, -9.65, 5),
  box(-15, -9, 21, 27, 5), // Tipu's House
  box(24.5, 26.7, -24.8, -21.2, 3),
  // Park
  ...WATER_COLLIDERS,
  box(-0.26, -0.14, -29.2, -24.8, 0.9), box(2.14, 2.26, -29.2, -24.8, 0.9), // bridge railings
  ...BENCHES.map(([x, z]) => box(x - 1, x + 1, z - 0.32, z + 0.32, 0.8)),
  // Lily Lake pier railings
  box(PIER.x - PIER.w / 2 - 0.15, PIER.x - PIER.w / 2, PIER.minZ, PIER.maxZ - 0.4, 0.9),
  box(PIER.x + PIER.w / 2, PIER.x + PIER.w / 2 + 0.15, PIER.minZ, PIER.maxZ - 0.4, 0.9),
  box(PIER.x - PIER.w / 2 - 0.15, PIER.x + PIER.w / 2 + 0.15, PIER.minZ - 0.15, PIER.minZ, 0.9),
  // Shops + Secret House
  ...shiftAll(SHOP_COLLIDERS, OFFSETS.shops),
  ...shiftAll(SECRET_COLLIDERS, OFFSETS.secret),
  // NPCs
  circle(-4.6, 17.9, 0.45, 2), circle(7, -20, 0.45, 2), circle(-9, 7, 0.4, 2),
  // Scenic corners
  ...SCENIC_BENCHES.map(([x, z]) => circle(x, z, 0.9, 0.8)),
  ...Array.from({ length: 6 }).map((_, i) => { // Rose Garden gazebo pillars
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6
    return circle(SCENIC.rose.x + Math.cos(a) * 2.2, SCENIC.rose.z + Math.sin(a) * 2.2, 0.16, 3)
  }),
  circle(SCENIC.rose.x, SCENIC.rose.z, 0.75, 0.6), // gazebo's round seat
  circle(SCENIC.rose.x - 1.4, SCENIC.rose.z - SCENIC.rose.r + 0.2, 0.12, 2.6), circle(SCENIC.rose.x + 1.4, SCENIC.rose.z - SCENIC.rose.r + 0.2, 0.12, 2.6), // rose arch posts
  circle(SCENIC.sweetpea.x, SCENIC.sweetpea.z, 0.55, 1.1), // birdbath
  circle(SCENIC.sweetpea.x - 1.4, SCENIC.sweetpea.z + 5, 0.12, 2.6), circle(SCENIC.sweetpea.x + 1.4, SCENIC.sweetpea.z + 5, 0.12, 2.6), // arbor posts
  ...[[-3, -3], [3, -3], [-3.2, 1.6], [3.2, 1.6]].map(([dx, dz]) => box(SCENIC.sweetpea.x + dx - 0.9, SCENIC.sweetpea.x + dx + 0.9, SCENIC.sweetpea.z + dz - 0.5, SCENIC.sweetpea.z + dz + 0.5, 0.5)), // flower beds
  box(SCENIC.picnic.x - 2.4, SCENIC.picnic.x - 2.2, SCENIC.picnic.z - 4.6, SCENIC.picnic.z - 4.4, 2.6), // swing posts
  box(SCENIC.picnic.x + 2.2, SCENIC.picnic.x + 2.4, SCENIC.picnic.z - 4.6, SCENIC.picnic.z - 4.4, 2.6),
  // Trees
  ...TREES.map(([x, z]) => circle(x, z, 0.6, 4)),
  // Lamps
  ...LAMPS.map(([x, z]) => circle(x, z, 0.22, 3)),
]

export const COLLIDERS_SECRET = [
  box(-7.3, 7.3, -7.3, -7, 4), // back
  box(-7.3, -7, -7.3, 5.3, 4),
  box(7, 7.3, -7.3, 5.3, 4),
  box(-7.3, 7.3, 5, 5.3, 0.8), // front railing (closed)
  circle(0, -2.5, 1.3, 1), // gift table
  circle(-5.6, -5.6, 0.6, 1), circle(5.6, -5.6, 0.6, 1),
]

// --- Interactables -----------------------------------------------------------
// kind: line (inner voice), npc, egg, barista, shop, gate, door
const H = OFFSETS.home, C = OFFSETS.cafe, S = OFFSETS.shops, X = OFFSETS.secret
export const INTERACTABLES_TOWN = [
  // Bedroom
  { id: 'bed', kind: 'line', ...at(H, -22.2, 26), r: 1.7, label: 'Bed' },
  { id: 'phone', kind: 'line', ...at(H, -22.1, 26.9), r: 1.1, label: 'Phone' },
  { id: 'window', kind: 'line', ...at(H, -19.5, 27.1), r: 1.4, label: 'Window' },
  { id: 'wardrobe', kind: 'line', ...at(H, -16.3, 26.4), r: 1.4, label: 'Wardrobe' },
  { id: 'mirror', kind: 'line', ...at(H, -15.9, 24.5), r: 1.3, label: 'Mirror' },
  { id: 'dresser', kind: 'line', ...at(H, -16.4, 22), r: 1.2, label: 'Dressing Table' },
  { id: 'bookshelf', kind: 'line', ...at(H, -23.8, 22), r: 1.3, label: 'Bookshelf' },
  { id: 'plant', kind: 'line', ...at(H, -24.1, 21.1), r: 0.9, label: 'Plant' },
  { id: 'bedroomButton', kind: 'egg', ...at(H, -24.6, 24.1), r: 0.9, label: 'Tiny button?' },
  // Cafe
  { id: 'barista', kind: 'barista', ...at(C, 20, 24.2), r: 1.9, label: 'Order a drink' },
  { id: 'cafeMug', kind: 'egg', ...at(C, 24.4, 23.4), r: 1.2, label: 'A lonely mug' },
  // NPCs
  { id: 'mayor', kind: 'npc', x: -4.6, z: 17.9, r: 1.8, label: 'Talk' },
  { id: 'gardener', kind: 'npc', x: 7, z: -20, r: 1.8, label: 'Talk' },
  { id: 'kid', kind: 'npc', x: -9, z: 7, r: 1.7, label: 'Talk' },
  // Shops (keepers stand outside their stores)
  { id: 'clothing', kind: 'shop', ...at(S, 28.6, -19.6), r: 2.2, label: 'Pastel Threads' },
  { id: 'accessories', kind: 'shop', ...at(S, 28.6, -11.6), r: 2.2, label: 'Bows & Bobs' },
  { id: 'gifts', kind: 'shop', ...at(S, 28.6, -3.6), r: 2.2, label: 'Tiny Treasures' },
  // Easter eggs
  { id: 'treeSign', kind: 'egg', x: -11.2, z: -25, r: 1.2, label: 'A sign?' },
  { id: 'tinyNpc', kind: 'egg', ...at(S, 22.2, -21.6), r: 1.6, label: 'Something rustles…' },
  { id: 'parkSign', kind: 'egg', x: -12, z: 5, r: 1.2, label: 'A suspicious sign' },
  { id: 'duck', kind: 'egg', x: -5, z: -15.2, r: 1.8, label: 'Rubber duck' },
  { id: 'bench', kind: 'egg', x: 6.3, z: -10.4, r: 1.3, label: 'Sit on bench' },
  // Secret house
  { id: 'gate', kind: 'gate', ...at(X, -16.8, -26), r: 2, label: 'Locked gate' },
  { id: 'door', kind: 'door', ...at(X, -24.2, -26), r: 1.6, label: 'Enter the Secret House' },
]

export const INTERACTABLES_SECRET = [
  { id: 'gift', kind: 'gift', x: 0, z: -1, r: 2.4, label: 'Open your gift' },
]

// --- Collectibles ------------------------------------------------------------
export const HEART_SPOTS = [
  { x: 10.5, z: -14.5 }, // between hedges by the round tree
  { x: -10.4, z: -3.2 }, // behind the picnic tree
  { x: 9.2, z: -29.4 }, // by the creek, near the bridge (on the bank now that the water is solid)
]

export const KEY_SPOTS = [
  at(H, -20, 29.6), // behind Maryam's house
  { x: -10.8, z: -20.6 }, // flowers by the pond
  at(S, 34, -15), // alley between shops
]

// Height of the walkable ground (the arched bridge over the creek, the lake pier)
export function groundHeight(x, z) {
  if (Math.abs(x - 1) < 1.25 && Math.abs(z + 27) < 2.2) {
    const k = (z + 27 + 2.2) / 4.4
    return Math.sin(k * Math.PI) * 0.55 + 0.08
  }
  if (Math.abs(x - PIER.x) < PIER.w / 2 + 0.1 && z > PIER.minZ - 0.2 && z < PIER.maxZ) return 0.22
  return 0
}

export function regionAt(x, z) {
  for (const r of REGIONS) if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) return r.id
  return 'town'
}

export function interiorAt(x, z) {
  return INTERIORS.find((r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) || null
}

export function onRoad(x, z, pad = 0) {
  for (const r of ROADS) if (Math.abs(x - r.x) < r.w / 2 + pad && Math.abs(z - r.z) < r.d / 2 + pad) return true
  for (const p of Object.values(SCENIC)) if ((x - p.x) ** 2 + (z - p.z) ** 2 < (p.r + pad) ** 2) return true
  return false
}

// Is a point free for decoration (not on roads, buildings or water)?
export function isFree(x, z, pad = 0.6) {
  if (Math.hypot(x, z) > ISLAND_R - 3) return false
  if (onRoad(x, z, pad)) return false
  for (const c of COLLIDERS_TOWN) {
    if (c.type === 'box' && x > c.minX - pad && x < c.maxX + pad && z > c.minZ - pad && z < c.maxZ + pad) return false
    if (c.type === 'circle' && (x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + pad) ** 2) return false
    if (c.type === 'ellipse' && ((x - c.x) / (c.rx + pad)) ** 2 + ((z - c.z) / (c.rz + pad)) ** 2 < 1) return false
  }
  for (const r of INTERIORS) if (x > r.minX - 0.6 && x < r.maxX + 0.6 && z > r.minZ - 0.6 && z < r.maxZ + 0.6) return false
  for (const s of [...HEART_SPOTS, ...KEY_SPOTS]) if ((x - s.x) ** 2 + (z - s.z) ** 2 < 0.8) return false
  return true
}

// deterministic random
export function rng(seed = 1) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}
