import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createMaterialLibrary } from './materials.js';

export const SCALE_METERS_PER_UNIT = 10; // Horizontal: 1 unit = 10 m (150x120 = 180 ha); Vertical: 1 unit = 1 m

const GRID_SIZE = 3;
const WORLD_WIDTH = 150;
const WORLD_DEPTH = 120;
const GRID_HALF_X = 75;
const GRID_HALF_Z = 60;
const GRID_HALF = Object.freeze({ x: GRID_HALF_X, z: GRID_HALF_Z });
const BLOCK_WIDTH = 44;
const BLOCK_DEPTH = 34;
const BLOCK_SIZE = Object.freeze({ width: BLOCK_WIDTH, depth: BLOCK_DEPTH });
const AVENUE_WIDTH = 4;
const PERIMETER_WIDTH = 5;

const GROUND_Y = 0;
const VAULT_Y = -10; // Level -4 center (-8 m roof slab, -12 m floor/trench, -12.8 m sump)
const STRATA_DEPTH = 16; // 0 m GL down to -16 m bedrock

const COL_CENTERS_X = Object.freeze([-48, 0, 48]);
const ROW_CENTERS_Z = Object.freeze([-38, 0, 38]);

const SUPERBLOCK_DEFS = [
  { row: 0, col: 0, id: 'B00', role: 'plaza_residential_nw', hasPlaza: true, hasVault: true, vaultIndex: 0 },
  { row: 0, col: 1, id: 'B01', role: 'plaza_residential_n', hasPlaza: true, hasVault: true, vaultIndex: 1 },
  { row: 0, col: 2, id: 'B02', role: 'school_north_residential', hasPlaza: false, hasVault: false, vaultIndex: -1 },
  { row: 1, col: 0, id: 'B10', role: 'energy_centre_utility', hasPlaza: false, hasVault: false, vaultIndex: -1 },
  { row: 1, col: 1, id: 'B11', role: 'civic_hub_plaza_center', hasPlaza: true, hasVault: true, vaultIndex: 2 },
  { row: 1, col: 2, id: 'B12', role: 'district_park', hasPlaza: false, hasVault: false, vaultIndex: -1 },
  { row: 2, col: 0, id: 'B20', role: 'plaza_residential_sw', hasPlaza: true, hasVault: true, vaultIndex: 3 },
  { row: 2, col: 1, id: 'B21', role: 'school_south_residential', hasPlaza: false, hasVault: false, vaultIndex: -1 },
  { row: 2, col: 2, id: 'B22', role: 'plaza_residential_se', hasPlaza: true, hasVault: true, vaultIndex: 4 },
];

const SUPERBLOCKS = Object.freeze(
  SUPERBLOCK_DEFS.map((def) => {
    const x = COL_CENTERS_X[def.col];
    const z = ROW_CENTERS_Z[def.row];
    const hw = BLOCK_WIDTH * 0.5;
    const hd = BLOCK_DEPTH * 0.5;
    return Object.freeze({
      ...def,
      x,
      z,
      bounds: Object.freeze({
        minX: x - hw,
        maxX: x + hw,
        minZ: z - hd,
        maxZ: z + hd,
      }),
    });
  })
);

const BLOCK_CENTERS = Object.freeze(
  ROW_CENTERS_Z.map((z, r) =>
    COL_CENTERS_X.map((x, c) =>
      Object.freeze({
        row: r,
        col: c,
        id: SUPERBLOCKS[r * 3 + c].id,
        x,
        z,
      })
    )
  )
);

function makeBounds(cx, cz, halfW, halfD) {
  return Object.freeze({
    minX: cx - halfW,
    maxX: cx + halfW,
    minZ: cz - halfD,
    maxZ: cz + halfD,
  });
}

// 5 x 2.0 MW Level -4 Plaza Vaults strictly beneath car-free civic plazas
const VAULT_POSITIONS = Object.freeze([
  { id: 0, label: 'Vault 1', plazaName: 'NW Civic Plaza', blockId: 'B00', x: -46, y: VAULT_Y, z: -38 },
  { id: 1, label: 'Vault 2', plazaName: 'North Civic Plaza', blockId: 'B01', x: 2, y: VAULT_Y, z: -40 },
  { id: 2, label: 'Vault 3', plazaName: 'Central Civic Plaza', blockId: 'B11', x: -4, y: VAULT_Y, z: 2 },
  { id: 3, label: 'Vault 4', plazaName: 'SW Civic Plaza', blockId: 'B20', x: -46, y: VAULT_Y, z: 38 },
  { id: 4, label: 'Vault 5', plazaName: 'SE Civic Plaza', blockId: 'B22', x: 46, y: VAULT_Y, z: 38 },
].map((v) =>
  Object.freeze({
    ...v,
    angle: Math.atan2(v.z, v.x),
    vaultBounds: makeBounds(v.x, v.z, 7, 5),
    plazaBounds: makeBounds(v.x, v.z, 10, 8),
    exclusionBounds: makeBounds(v.x, v.z, 11, 9),
  })
));

const ENERGY_CENTRE_POS = Object.freeze({
  x: -36,
  y: GROUND_Y,
  z: -7,
  width: 18,
  depth: 16,
  bounds: makeBounds(-36, -7, 9, 8),
});

const FILTRATION_POS = Object.freeze({
  x: -36,
  y: GROUND_Y,
  z: 10,
  width: 18,
  depth: 12,
  bounds: makeBounds(-36, 10, 9, 6),
});

const BESS_YARD_POS = Object.freeze({
  x: -58,
  y: GROUND_Y,
  z: 0,
  width: 16,
  depth: 24,
  bounds: makeBounds(-58, 0, 8, 12),
});

const HERO_APARTMENT_POS = Object.freeze({
  x: 34,
  y: GROUND_Y,
  z: -26,
  width: 12,
  depth: 8,
  cutawayFace: '+Z',
  bounds: makeBounds(34, -26, 6, 4),
});

const HERO_HOUSE_POS = Object.freeze({
  x: 62,
  y: GROUND_Y,
  z: 25,
  width: 8,
  depth: 7,
  cutawayFace: '-Z',
  bounds: makeBounds(62, 25, 4, 3.5),
});

const MICROCHIP_POS = Object.freeze({
  x: 88,
  y: -5,
  z: 36,
  width: 6,
  depth: 6,
  bounds: makeBounds(88, 36, 3, 3),
});

const SCHOOL_POSITIONS = Object.freeze([
  Object.freeze({
    id: 'north_school',
    x: 56,
    y: GROUND_Y,
    z: -42,
    width: 24,
    depth: 20,
    bounds: makeBounds(56, -42, 12, 10),
  }),
  Object.freeze({
    id: 'south_school',
    x: 0,
    y: GROUND_Y,
    z: 42,
    width: 28,
    depth: 20,
    bounds: makeBounds(0, 42, 14, 10),
  }),
]);

const PARK_BOUNDS = Object.freeze({
  x: 48,
  y: GROUND_Y,
  z: 0,
  width: 44,
  depth: 34,
  minX: 26,
  maxX: 70,
  minZ: -17,
  maxZ: 17,
});

const EXCLUSION_ZONES = Object.freeze([
  ...VAULT_POSITIONS.map((v) => Object.freeze({ id: `plaza_vault_${v.id}`, ...v.exclusionBounds })),
  Object.freeze({ id: 'energy_centre', ...ENERGY_CENTRE_POS.bounds }),
  Object.freeze({ id: 'filtration_plant', ...FILTRATION_POS.bounds }),
  Object.freeze({ id: 'bess_yard', ...BESS_YARD_POS.bounds }),
  Object.freeze({ id: 'hero_apartment', ...HERO_APARTMENT_POS.bounds }),
  Object.freeze({ id: 'hero_house', ...HERO_HOUSE_POS.bounds }),
  Object.freeze({ id: 'north_school', ...SCHOOL_POSITIONS[0].bounds }),
  Object.freeze({ id: 'south_school', ...SCHOOL_POSITIONS[1].bounds }),
  Object.freeze({
    id: 'district_park',
    minX: PARK_BOUNDS.minX,
    maxX: PARK_BOUNDS.maxX,
    minZ: PARK_BOUNDS.minZ,
    maxZ: PARK_BOUNDS.maxZ,
  }),
]);

function isPointExcluded(x, z, pad = 0) {
  for (let i = 0; i < EXCLUSION_ZONES.length; i++) {
    const b = EXCLUSION_ZONES[i];
    if (x >= b.minX - pad && x <= b.maxX + pad && z >= b.minZ - pad && z <= b.maxZ + pad) {
      return true;
    }
  }
  return false;
}

export const CAMERA_PRESETS = Object.freeze({
  overview: Object.freeze({
    id: 'overview',
    key: '1',
    label: '1 · District Overview',
    pos: Object.freeze([105, 84, 118]),
    target: Object.freeze([0, -2, 0]),
    minDistance: 12,
    maxDistance: 320,
    near: 0.5,
    far: 1400,
    maxPolarAngle: Math.PI * 0.58,
  }),
  subsurface: Object.freeze({
    id: 'subsurface',
    key: '2',
    label: '2 · Subsurface Network',
    pos: Object.freeze([68, -2, 66]),
    target: Object.freeze([-6, -10, 0]),
    minDistance: 8,
    maxDistance: 240,
    near: 0.3,
    far: 1200,
    maxPolarAngle: Math.PI * 0.66,
  }),
  energy_centre: Object.freeze({
    id: 'energy_centre',
    key: '3',
    label: '3 · Focus: Energy Centre',
    pos: Object.freeze([-18, 12, 8]),
    target: Object.freeze([-36, 2.5, -7]),
    minDistance: 3,
    maxDistance: 75,
    near: 0.15,
    far: 1000,
    maxPolarAngle: Math.PI * 0.62,
  }),
  vault: Object.freeze({
    id: 'vault',
    key: '4',
    label: '4 · Focus: Data Centre Vault',
    pos: Object.freeze([8.5, -3.5, 14.5]),
    target: Object.freeze([-4, -10, 2]),
    minDistance: 1.5,
    maxDistance: 50,
    near: 0.08,
    far: 900,
    maxPolarAngle: Math.PI * 0.66,
  }),
  apartment: Object.freeze({
    id: 'apartment',
    key: '5',
    label: '5 · Focus: Apartment',
    pos: Object.freeze([42, 6.2, -10]),
    target: Object.freeze([34, 3.2, -26]),
    minDistance: 2.5,
    maxDistance: 60,
    near: 0.1,
    far: 900,
    maxPolarAngle: Math.PI * 0.62,
  }),
  topdown: Object.freeze({
    id: 'topdown',
    key: '6',
    label: '6 · Top-Down Masterplan',
    pos: Object.freeze([0, 175, 18]),
    target: Object.freeze([0, 0, 0]),
    minDistance: 20,
    maxDistance: 340,
    near: 0.5,
    far: 1400,
    maxPolarAngle: Math.PI * 0.58,
  }),
  house: Object.freeze({
    id: 'house',
    key: '7',
    label: '7 · Focus: House',
    pos: Object.freeze([56, 4.2, 14]),
    target: Object.freeze([62, 1.8, 25]),
    minDistance: 1.5,
    maxDistance: 45,
    near: 0.08,
    far: 900,
    maxPolarAngle: Math.PI * 0.62,
  }),
  filtration: Object.freeze({
    id: 'filtration',
    key: '8',
    label: '8 · Focus: Water Filtration',
    pos: Object.freeze([-22, 5.5, 22]),
    target: Object.freeze([-36, -1.5, 10]),
    minDistance: 2.0,
    maxDistance: 55,
    near: 0.1,
    far: 900,
    maxPolarAngle: Math.PI * 0.64,
  }),
  microchip: Object.freeze({
    id: 'microchip',
    key: '9',
    label: '9 · Focus: Silicon Microchip',
    pos: Object.freeze([92.2, -2.2, 40.6]),
    target: Object.freeze([88, -5.0, 36]),
    minDistance: 0.5,
    maxDistance: 24,
    near: 0.02,
    far: 600,
    maxPolarAngle: Math.PI * 0.68,
  }),
});

export const CAMERA_PRESET_LIST = Object.freeze([
  CAMERA_PRESETS.overview,
  CAMERA_PRESETS.subsurface,
  CAMERA_PRESETS.energy_centre,
  CAMERA_PRESETS.vault,
  CAMERA_PRESETS.apartment,
  CAMERA_PRESETS.topdown,
  CAMERA_PRESETS.house,
  CAMERA_PRESETS.filtration,
  CAMERA_PRESETS.microchip,
]);

export const CAMERA_PRESET_ALIASES = Object.freeze({
  subterranean: 'subsurface',
  hub: 'energy_centre',
  vault3: 'vault',
  pods: 'house',
  cutaway: 'subsurface',
  plaza: 'vault',
  thermal: 'energy_centre',
  optical: 'subsurface',
});

export const WORLD_LAYOUT = Object.freeze({
  SCALE_METERS_PER_UNIT,
  GRID_SIZE,
  WORLD_WIDTH,
  WORLD_DEPTH,
  GRID_HALF,
  GRID_HALF_X,
  GRID_HALF_Z,
  BLOCK_WIDTH,
  BLOCK_DEPTH,
  BLOCK_SIZE,
  AVENUE_WIDTH,
  PERIMETER_WIDTH,
  COL_CENTERS_X,
  ROW_CENTERS_Z,
  GROUND_Y,
  VAULT_Y,
  STRATA_DEPTH,
  DISTRICT_RADIUS: 75,
  VAULT_RING_RADIUS: 42,
  SUPERBLOCKS,
  BLOCK_CENTERS,
  VAULT_POSITIONS,
  ENERGY_CENTRE_POS,
  FILTRATION_POS,
  BESS_YARD_POS,
  HERO_APARTMENT_POS,
  HERO_HOUSE_POS,
  MICROCHIP_POS,
  SCHOOL_POSITIONS,
  PARK_BOUNDS,
  EXCLUSION_ZONES,
  isPointExcluded,
  CAMERA_PRESETS: CAMERA_PRESET_LIST,
});

function createSeededRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Creates a rounded-rectangle THREE.Shape centered at (0,0) in XY.
 */
function createRoundedRectShape(width, depth, radius) {
  const hw = width * 0.5;
  const hd = depth * 0.5;
  const r = Math.min(radius, hw - 0.1, hd - 0.1);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
  return shape;
}

/**
 * Samples ordered CCW points around a rounded-rectangle perimeter in XZ with outward normals.
 */
function sampleRoundedRectPerimeter(width, depth, radius, cornerSegs = 14) {
  const hw = width * 0.5;
  const hd = depth * 0.5;
  const r = Math.min(radius, hw - 0.1, hd - 0.1);
  const rawPts = [];

  // Walk counter-clockwise in top-down XZ (+X -> -Z -> -X -> +Z):
  // 1. South edge: (-hw+r, +hd) -> (+hw-r, +hd)
  rawPts.push({ x: -hw + r, z: hd, nx: 0, nz: 1 });
  rawPts.push({ x: hw - r, z: hd, nx: 0, nz: 1 });

  // 2. SE corner arc: angle +PI/2 down to 0
  for (let i = 1; i <= cornerSegs; i++) {
    const a = Math.PI * 0.5 * (1 - i / cornerSegs);
    const nx = Math.cos(a);
    const nz = Math.sin(a);
    rawPts.push({ x: hw - r + nx * r, z: hd - r + nz * r, nx, nz });
  }

  // 3. East edge: (+hw, +hd-r) -> (+hw, -hd+r)
  rawPts.push({ x: hw, z: -hd + r, nx: 1, nz: 0 });

  // 4. NE corner arc: angle 0 down to -PI/2
  for (let i = 1; i <= cornerSegs; i++) {
    const a = -Math.PI * 0.5 * (i / cornerSegs);
    const nx = Math.cos(a);
    const nz = Math.sin(a);
    rawPts.push({ x: hw - r + nx * r, z: -hd + r + nz * r, nx, nz });
  }

  // 5. North edge: (+hw-r, -hd) -> (-hw+r, -hd)
  rawPts.push({ x: -hw + r, z: -hd, nx: 0, nz: -1 });

  // 6. NW corner arc: angle -PI/2 down to -PI
  for (let i = 1; i <= cornerSegs; i++) {
    const a = -Math.PI * 0.5 - Math.PI * 0.5 * (i / cornerSegs);
    const nx = Math.cos(a);
    const nz = Math.sin(a);
    rawPts.push({ x: -hw + r + nx * r, z: -hd + r + nz * r, nx, nz });
  }

  // 7. West edge: (-hw, -hd+r) -> (-hw, +hd-r)
  rawPts.push({ x: -hw, z: hd - r, nx: -1, nz: 0 });

  // 8. SW corner arc: angle PI down to PI/2
  for (let i = 1; i <= cornerSegs; i++) {
    const a = Math.PI - Math.PI * 0.5 * (i / cornerSegs);
    const nx = Math.cos(a);
    const nz = Math.sin(a);
    rawPts.push({ x: -hw + r + nx * r, z: hd - r + nz * r, nx, nz });
  }

  // Compute cumulative arc length
  let totalLen = 0;
  for (let i = 0; i < rawPts.length; i++) {
    const cur = rawPts[i];
    if (i > 0) {
      const prev = rawPts[i - 1];
      totalLen += Math.hypot(cur.x - prev.x, cur.z - prev.z);
    }
    cur.arc = totalLen;
  }
  return { pts: rawPts, totalLen };
}

/**
 * Builds an open vertical strata curtain around a rounded-rectangle perimeter.
 */
function createRoundedPerimeterWallGeometry(width, depth, radius, yTop, yBottom) {
  const { pts, totalLen } = sampleRoundedRectPerimeter(width, depth, radius, 16);
  const n = pts.length;
  const positions = new Float32Array(n * 2 * 3);
  const normals = new Float32Array(n * 2 * 3);
  const uvs = new Float32Array(n * 2 * 2);
  const indices = [];

  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const u = totalLen > 0 ? p.arc / totalLen : 0;

    const topIdx = i * 2;
    const botIdx = i * 2 + 1;

    positions[topIdx * 3] = p.x;
    positions[topIdx * 3 + 1] = yTop;
    positions[topIdx * 3 + 2] = p.z;
    normals[topIdx * 3] = p.nx;
    normals[topIdx * 3 + 1] = 0;
    normals[topIdx * 3 + 2] = p.nz;
    uvs[topIdx * 2] = u;
    uvs[topIdx * 2 + 1] = 1;

    positions[botIdx * 3] = p.x;
    positions[botIdx * 3 + 1] = yBottom;
    positions[botIdx * 3 + 2] = p.z;
    normals[botIdx * 3] = p.nx;
    normals[botIdx * 3 + 1] = 0;
    normals[botIdx * 3 + 2] = p.nz;
    uvs[botIdx * 2] = u;
    uvs[botIdx * 2 + 1] = 0;
  }

  for (let i = 0; i < n - 1; i++) {
    const a = i * 2;
    const b = i * 2 + 1;
    const c = (i + 1) * 2;
    const d = (i + 1) * 2 + 1;
    indices.push(a, b, d, a, d, c);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  return geom;
}

/**
 * Sweeps a 2D profile [(outwardOffset, y), ...] around a rounded-rectangle perimeter.
 */
function createRoundedPerimeterSweepGeometry(width, depth, radius, profile) {
  const { pts } = sampleRoundedRectPerimeter(width, depth, radius, 14);
  const n = pts.length;
  const m = profile.length;
  const positions = new Float32Array(n * m * 3);
  const indices = [];

  for (let i = 0; i < n; i++) {
    const p = pts[i];
    for (let j = 0; j < m; j++) {
      const idx = (i * m + j) * 3;
      positions[idx] = p.x + p.nx * profile[j][0];
      positions[idx + 1] = profile[j][1];
      positions[idx + 2] = p.z + p.nz * profile[j][0];
    }
  }

  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < m - 1; j++) {
      const a = i * m + j;
      const b = (i + 1) * m + j;
      const c = (i + 1) * m + (j + 1);
      const d = i * m + (j + 1);
      indices.push(a, b, c, a, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

function createExtrudedRoundedSlab(width, depth, radius, thickness, yTop) {
  const shape = createRoundedRectShape(width, depth, radius);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 16,
  });
  geom.rotateX(-Math.PI / 2);
  geom.translate(0, yTop - thickness, 0);

  // Normalize planar UVs across [-width/2..+width/2, -depth/2..+depth/2]
  const posAttr = geom.attributes.position;
  const uvAttr = geom.attributes.uv;
  if (posAttr && uvAttr) {
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      uvAttr.setXY(i, (x + width * 0.5) / width, 1 - (z + depth * 0.5) / depth);
    }
    uvAttr.needsUpdate = true;
  }
  return geom;
}

function createRoundedTubeRing(width, depth, radius, tubeRadius, yLevel, radialSegs = 8) {
  const profile = [];
  for (let j = 0; j <= radialSegs; j++) {
    const a = (j / radialSegs) * Math.PI * 2;
    profile.push([Math.cos(a) * tubeRadius, yLevel + Math.sin(a) * tubeRadius]);
  }
  return createRoundedPerimeterSweepGeometry(width, depth, radius, profile);
}

/**
 * Generates crisp neutral site-model ground texture suitable for both Dark & Light themes.
 */
function createGroundSurfaceTexture(maxAnisotropy) {
  if (typeof document === 'undefined') return null;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = createSeededRng(88213);

  ctx.fillStyle = '#dde5ee';
  ctx.fillRect(0, 0, size, size);

  // Subtle architectural surface micro-grain
  for (let i = 0; i < 4200; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const s = 1 + rng() * 2;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(60,78,98,0.12)';
    ctx.fillRect(x, y, s, s);
  }

  // Superblock 3x3 survey grid overlay
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
  ctx.lineWidth = 1.2;
  for (const frac of [1 / 3, 2 / 3]) {
    const px = size * frac;
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px, size);
    ctx.moveTo(0, px);
    ctx.lineTo(size, px);
    ctx.stroke();
  }

  // Fine minor 100m engineering ticks
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.14)';
  ctx.lineWidth = 1;
  const step = size / 15;
  for (let i = 1; i < 15; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates architectural elevation ruler texture spanning 0m GL to -16m Bedrock with Level -4 (-8..-12m).
 */
function createDepthScaleTexture(maxAnisotropy) {
  if (typeof document === 'undefined') return null;

  const w = 160;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, w, h);

  // Highlighted Level -4 band (-8m to -12m of 16m total)
  const y8 = 12 + (8 / 16) * (h - 24);
  const y12 = 12 + (12 / 16) * (h - 24);
  ctx.fillStyle = 'rgba(34, 211, 238, 0.14)';
  ctx.fillRect(16, y8, w - 20, y12 - y8);

  // Vertical ruler spine
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(22, 8);
  ctx.lineTo(22, h - 8);
  ctx.stroke();

  // Minor ticks every 1m (16m total depth)
  for (let m = 0; m <= 16; m++) {
    const y = 12 + (m / 16) * (h - 24);
    const major = m === 0 || m === 2 || m === 6 || m === 8 || m === 10 || m === 12 || m === 16;
    const isL4 = m >= 8 && m <= 12;
    ctx.strokeStyle = isL4
      ? 'rgba(34, 211, 238, 0.95)'
      : major
        ? 'rgba(56, 189, 248, 0.80)'
        : 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(22, y);
    ctx.lineTo(major ? 44 : 33, y);
    ctx.stroke();
  }

  ctx.font = '600 17px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.textBaseline = 'middle';
  const labels = [
    { m: 0, text: '0m GL', col: '#bae6fd' },
    { m: 2, text: '−2m TILL', col: '#cbd5e1' },
    { m: 6, text: '−6m CALP', col: '#94a3b8' },
    { m: 8, text: '−8m', col: '#67e8f9' },
    { m: 10, text: '−10m L−4', col: '#22d3ee' },
    { m: 12, text: '−12m', col: '#67e8f9' },
    { m: 16, text: '−16m ROCK', col: '#94a3b8' },
  ];
  for (const item of labels) {
    const y = 12 + (item.m / 16) * (h - 24);
    ctx.fillStyle = item.col;
    ctx.fillText(item.text, 48, y);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Custom GLSL procedural Dublin Sky Dome synchronized to timeOfDay, ambientTempC, rainfallMultiplier & theme.
 */
function createSkyDome() {
  const uniforms = {
    uSunDir: { value: new THREE.Vector3(0.4, 0.8, 0.4).normalize() },
    uZenithColor: { value: new THREE.Color(0x0d2140) },
    uMidSkyColor: { value: new THREE.Color(0x1d406b) },
    uHorizonColor: { value: new THREE.Color(0x496f96) },
    uNadirColor: { value: new THREE.Color(0x1c3552) },
    uSunGlowColor: { value: new THREE.Color(0xffdfa8) },
    uSunIntensity: { value: 0.75 },
    uHorizonGlow: { value: 0.25 },
    uStarVisibility: { value: 0.0 },
    uCloudCover: { value: 0.35 },
    uTime: { value: 0.0 },
    uApplyOutputEncoding: { value: 0.0 },
  };

  const vertexShader = /* glsl */ `
    varying vec3 vDir;
    void main() {
      vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;

  const fragmentShader = /* glsl */ `
    uniform vec3 uSunDir;
    uniform vec3 uZenithColor;
    uniform vec3 uMidSkyColor;
    uniform vec3 uHorizonColor;
    uniform vec3 uNadirColor;
    uniform vec3 uSunGlowColor;
    uniform float uSunIntensity;
    uniform float uHorizonGlow;
    uniform float uStarVisibility;
    uniform float uCloudCover;
    uniform float uTime;
    uniform float uApplyOutputEncoding;

    varying vec3 vDir;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float hash31(vec3 p) {
      p = fract(p * vec3(443.897, 441.423, 437.195));
      p += dot(p, p.yzx + 19.19);
      return fract((p.x + p.y) * p.z);
    }

    float valueNoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    float fbm(vec2 p) {
      float sum = 0.0;
      float amp = 0.5;
      mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
      for (int i = 0; i < 4; i++) {
        sum += amp * valueNoise(p);
        p = rot * p * 2.04 + vec2(13.1, 7.7);
        amp *= 0.5;
      }
      return sum;
    }

    float starLayer(vec3 dir, float scale, float threshold) {
      vec3 cell = floor(dir * scale);
      vec3 local = fract(dir * scale) - 0.5;
      float rnd = hash31(cell);
      if (rnd < threshold) return 0.0;
      vec3 jitter = vec3(
        hash31(cell + 11.7) - 0.5,
        hash31(cell + 27.3) - 0.5,
        hash31(cell + 43.1) - 0.5
      ) * 0.58;
      float d = length(local - jitter);
      float star = smoothstep(0.16, 0.015, d);
      float twinkle = 0.72 + 0.28 * sin(uTime * (1.2 + rnd * 2.4) + rnd * 62.83);
      return star * twinkle * smoothstep(threshold, 1.0, rnd);
    }

    void main() {
      vec3 dir = normalize(vDir);
      float y = dir.y;

      vec3 col;
      if (y >= 0.0) {
        float tMid = smoothstep(0.0, 0.26, y);
        float tZenith = smoothstep(0.16, 0.86, y);
        col = mix(uHorizonColor, uMidSkyColor, tMid);
        col = mix(col, uZenithColor, tZenith);
      } else {
        float tDown = smoothstep(0.0, -0.55, y);
        col = mix(uHorizonColor * 0.84, uNadirColor, tDown);
      }

      float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
      float horizonBand = exp(-abs(y) * 7.5);
      float clearSky = 1.0 - uCloudCover * 0.72;

      float sunAzimuthGlow = pow(sunDot, 3.0) * horizonBand * uHorizonGlow * (0.45 + 0.55 * clearSky);
      col += uSunGlowColor * sunAzimuthGlow * 0.58;

      if (y > -0.05 && uSunIntensity > 0.01) {
        float halo = pow(sunDot, 22.0) * 0.28 * uSunIntensity * clearSky;
        float disc = smoothstep(0.9985, 0.9996, sunDot) * 0.62 * uSunIntensity * clearSky;
        col += uSunGlowColor * (halo + disc);
      }

      if (y > 0.01 && uCloudCover > 0.02) {
        vec2 skyUv = dir.xz / (y + 0.22);
        vec2 drift = vec2(uTime * 0.0085, uTime * 0.0032);
        float n = fbm(skyUv * 1.15 + drift);
        float density = smoothstep(0.66 - uCloudCover * 0.42, 0.92 - uCloudCover * 0.22, n);
        float horizonFade = smoothstep(0.01, 0.22, y);
        vec3 cloudLit = mix(uMidSkyColor * 1.16, uSunGlowColor * 0.70 + uHorizonColor * 0.45, pow(sunDot, 2.5) * 0.45 + uHorizonGlow * 0.25);
        vec3 cloudShade = mix(uZenithColor * 0.95, uHorizonColor * 0.65, 0.45);
        vec3 cloudCol = mix(cloudShade, cloudLit, smoothstep(0.25, 0.85, n) * (0.35 + 0.65 * uSunIntensity));
        col = mix(col, cloudCol, density * horizonFade * clamp(uCloudCover * 0.82, 0.0, 0.78));
      }

      if (y > 0.02 && uStarVisibility > 0.01) {
        float starMask = smoothstep(0.03, 0.28, y) * uStarVisibility * (1.0 - uCloudCover * 0.85);
        float s1 = starLayer(dir, 145.0, 0.968);
        float s2 = starLayer(dir + vec3(0.17, 0.31, 0.09), 235.0, 0.982) * 0.72;
        vec3 starTint = mix(vec3(0.75, 0.86, 1.0), vec3(1.0, 0.92, 0.80), hash31(floor(dir * 145.0) + 5.1));
        col += starTint * (s1 + s2) * starMask * 0.85;
      }

      gl_FragColor = vec4(col, 1.0);
      if (uApplyOutputEncoding > 0.5) {
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    }
  `;

  const geom = new THREE.SphereGeometry(600, 48, 32);
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });

  const mesh = new THREE.Mesh(geom, mat);
  mesh.name = 'atmospheric_sky_dome';
  mesh.frustumCulled = false;
  mesh.renderOrder = -100;

  return { mesh, uniforms, geometry: geom, material: mat };
}

/**
 * Create the WebGL scene, lighting, geology strata plinth, and camera controller.
 * Note: if callers pass an external `options.materials` library, invoke
 * `materials.dispose()` before calling `scene.dispose()` (or `renderer.dispose()`)
 * so shared GPU textures are released prior to tearing down renderer tracking.
 *
 * @param {HTMLElement} container
 * @param {{ materials?: ReturnType<typeof createMaterialLibrary> }} [options]
 */
export function createScene(container, options = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1220);
  scene.fog = new THREE.FogExp2(0x16263c, 0.0021);

  const width = Math.max(container.clientWidth || window.innerWidth, 1);
  const height = Math.max(container.clientHeight || window.innerHeight, 1);

  const initPreset = CAMERA_PRESETS.overview;
  const camera = new THREE.PerspectiveCamera(46, width / height, initPreset.near, initPreset.far);
  camera.position.set(...initPreset.pos);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.info.autoReset = false;
  container.appendChild(renderer.domElement);

  const maxAnisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy?.() || 1);
  const ownsMatLib = !options.materials;
  const matLib = options.materials || createMaterialLibrary({ maxAnisotropy });

  function markShadowsDirty() {
    renderer.shadowMap.needsUpdate = true;
  }

  // 1. Image-Based Lighting (PMREMGenerator + RoomEnvironment)
  let envRT = null;
  try {
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    if ('environmentIntensity' in scene) {
      scene.environmentIntensity = 0.72;
    }
    roomEnv.dispose();
    pmremGenerator.dispose();
  } catch (_) {
    envRT = null;
  }

  // 2. HDR Post-Processing Pipeline (EffectComposer + RenderPass + half-res UnrealBloomPass + OutputPass)
  let composer = null;
  let renderPass = null;
  let bloomPass = null;
  let outputPass = null;
  let composerRT = null;
  try {
    const gl = renderer.getContext();
    const supportsHalfFloat = Boolean(
      gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')
    );
    const maxSamples = renderer.capabilities.maxSamples || 0;
    const targetSamples = pixelRatio > 1.25 ? 2 : 4;
    const rtOptions = {
      samples: Math.min(targetSamples, maxSamples),
    };
    if (supportsHalfFloat) {
      rtOptions.type = THREE.HalfFloatType;
    }

    composerRT = new THREE.WebGLRenderTarget(width, height, rtOptions);
    composer = new EffectComposer(renderer, composerRT);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(width, height);

    renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    const bloomW = Math.max(1, Math.floor(width * 0.5));
    const bloomH = Math.max(1, Math.floor(height * 0.5));
    bloomPass = new UnrealBloomPass(new THREE.Vector2(bloomW, bloomH), 0.28, 0.42, 0.96);
    composer.addPass(bloomPass);

    outputPass = new OutputPass();
    composer.addPass(outputPass);
    bloomPass.setSize(bloomW, bloomH);
  } catch (_) {
    if (composerRT) composerRT.dispose();
    composerRT = null;
    composer = null;
    renderPass = null;
    bloomPass = null;
    outputPass = null;
  }

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.minDistance = initPreset.minDistance;
  controls.maxDistance = initPreset.maxDistance;
  controls.maxPolarAngle = initPreset.maxPolarAngle;
  controls.target.set(...initPreset.target);
  controls.update();

  // 3. Procedural Atmospheric Sky Dome
  const skyDome = createSkyDome();
  skyDome.uniforms.uApplyOutputEncoding.value = composer ? 0.0 : 1.0;
  skyDome.mesh.position.copy(camera.position);
  scene.add(skyDome.mesh);

  // Lighting Rig (calibrated for 150x120 3x3 superblock grid + microchip pedestal)
  const hemiLight = new THREE.HemisphereLight(0x9ec5ff, 0x162238, 0.72);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff4e0, 1.9);
  sunLight.position.set(60, 95, 45);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 320;
  sunLight.shadow.camera.left = -110;
  sunLight.shadow.camera.right = 110;
  sunLight.shadow.camera.top = 96;
  sunLight.shadow.camera.bottom = -96;
  sunLight.shadow.camera.updateProjectionMatrix();
  sunLight.shadow.bias = -0.00035;
  sunLight.shadow.normalBias = 0.045;
  sunLight.shadow.radius = 2.2;
  scene.add(sunLight);

  const fillLight = new THREE.DirectionalLight(0x60a5fa, 0.44);
  fillLight.position.set(-70, 38, -65);
  scene.add(fillLight);

  // Subterranean Level -4 Accent Lighting
  const cavernLight = new THREE.PointLight(0x22d3ee, 7.0, 128, 1.35);
  cavernLight.position.set(-4, -9.5, 2);
  scene.add(cavernLight);

  const cavernWarmLight = new THREE.PointLight(0xff8a4c, 3.8, 96, 1.45);
  cavernWarmLight.position.set(-36, -10.5, -4);
  scene.add(cavernWarmLight);

  const cavernRimA = new THREE.PointLight(0x38bdf8, 5.2, 86, 1.5);
  cavernRimA.position.set(46, -9.8, 38);
  scene.add(cavernRimA);

  const cavernRimB = new THREE.PointLight(0x2dd4bf, 4.8, 86, 1.5);
  cavernRimB.position.set(-46, -9.8, -38);
  scene.add(cavernRimB);

  // 4. Rounded-Rectangle Dublin Geological Cutaway Plinth (154 x 124, corner radius 9, 0..-16 m)
  const disposableTextures = [];
  const disposableGeometries = [skyDome.geometry];
  const disposableMaterials = [skyDome.material];

  const plinthGroup = new THREE.Group();
  plinthGroup.name = 'geological_plinth';
  scene.add(plinthGroup);

  const PLINTH_W = 154;
  const PLINTH_D = 124;
  const PLINTH_R = 9;

  // Bedrock base slab (y = -16.0 down to -17.6)
  const bedrockGeom = createExtrudedRoundedSlab(156, 126, 10, 1.6, -STRATA_DEPTH);
  disposableGeometries.push(bedrockGeom);
  const bedrockFloor = new THREE.Mesh(bedrockGeom, matLib.materials.bedrock);
  bedrockFloor.name = 'bedrock_base';
  bedrockFloor.receiveShadow = true;
  plinthGroup.add(bedrockFloor);

  // Lower machined steel base flange around bedrock plinth
  const baseFlangeGeom = createRoundedTubeRing(156.4, 126.4, 10.2, 0.32, -STRATA_DEPTH - 0.08, 10);
  const metalTrimMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.28,
    metalness: 0.84,
  });
  disposableGeometries.push(baseFlangeGeom);
  disposableMaterials.push(metalTrimMat);
  const baseFlange = new THREE.Mesh(baseFlangeGeom, metalTrimMat);
  plinthGroup.add(baseFlange);

  // Rectangular engineering cavern grid at bedrock surface (y = -15.95)
  const gridVerts = [];
  const gw = 72;
  const gd = 57;
  for (let x = -gw; x <= gw; x += 6) {
    gridVerts.push(x, -STRATA_DEPTH + 0.05, -gd, x, -STRATA_DEPTH + 0.05, gd);
  }
  for (let z = -gd; z <= gd; z += 6) {
    gridVerts.push(-gw, -STRATA_DEPTH + 0.05, z, gw, -STRATA_DEPTH + 0.05, z);
  }
  const cavernGridGeom = new THREE.BufferGeometry();
  cavernGridGeom.setAttribute('position', new THREE.Float32BufferAttribute(gridVerts, 3));
  const cavernGridMat = new THREE.LineBasicMaterial({
    color: 0x1e3a5f,
    transparent: true,
    opacity: 0.55,
  });
  disposableGeometries.push(cavernGridGeom);
  disposableMaterials.push(cavernGridMat);
  const cavernGrid = new THREE.LineSegments(cavernGridGeom, cavernGridMat);
  cavernGrid.name = 'cavern_grid';
  plinthGroup.add(cavernGrid);

  // Level -4 vault datum rings beneath each of the 5 plaza vaults
  const datumRingMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  disposableMaterials.push(datumRingMat);
  const vaultPadRingGeom = new THREE.RingGeometry(8.6, 8.9, 48);
  disposableGeometries.push(vaultPadRingGeom);
  for (const vp of VAULT_POSITIONS) {
    const padRing = new THREE.Mesh(vaultPadRingGeom, datumRingMat);
    padRing.rotation.x = -Math.PI / 2;
    padRing.position.set(vp.x, -STRATA_DEPTH + 0.08, vp.z);
    plinthGroup.add(padRing);
  }

  // Dublin Geological Strata Perimeter Wall (0 m to -16 m)
  const strataGeom = createRoundedPerimeterWallGeometry(PLINTH_W, PLINTH_D, PLINTH_R, GROUND_Y - 0.15, -STRATA_DEPTH);
  disposableGeometries.push(strataGeom);
  const strataMat = matLib.materials.strata;
  const strataSkirt = new THREE.Mesh(strataGeom, strataMat);
  strataSkirt.name = 'geological_strata_wall';
  strataSkirt.renderOrder = 4;
  plinthGroup.add(strataSkirt);

  // Level -4 perimeter datum band at y = VAULT_Y (-10 m)
  const l4BandGeom = createRoundedTubeRing(PLINTH_W + 0.35, PLINTH_D + 0.35, PLINTH_R + 0.18, 0.11, VAULT_Y, 8);
  const l4BandMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.72,
    roughness: 0.3,
    metalness: 0.5,
    transparent: true,
    opacity: 0.68,
  });
  disposableGeometries.push(l4BandGeom);
  disposableMaterials.push(l4BandMat);
  const l4Band = new THREE.Mesh(l4BandGeom, l4BandMat);
  l4Band.name = 'level_4_datum_band';
  plinthGroup.add(l4Band);

  // Crisp Metallic Bevelled Rim Collar framing the 150 x 120 superblock deck (CCW in (outwardOffset, y))
  const bevelGeom = createRoundedPerimeterSweepGeometry(150.4, 120.4, 7.6, [
    [0.95, -0.58],
    [2.1, -0.50],
    [2.1, -0.06],
    [1.65, 0.15],
    [0.65, 0.15],
    [0.2, 0.02],
    [0.0, -0.42],
  ]);
  disposableGeometries.push(bevelGeom);
  const bevelRim = new THREE.Mesh(bevelGeom, metalTrimMat);
  bevelRim.receiveShadow = true;
  plinthGroup.add(bevelRim);

  // Flush Glowing Cyan Telemetry Inlay Ribbon on Bevel Collar
  const inlayGeom = createRoundedTubeRing(152.7, 122.7, 8.75, 0.085, 0.15, 8);
  const inlayMat = new THREE.MeshStandardMaterial({
    color: 0x67e8f9,
    emissive: 0x06b6d4,
    emissiveIntensity: 0.95,
    roughness: 0.2,
    metalness: 0.3,
  });
  disposableGeometries.push(inlayGeom);
  disposableMaterials.push(inlayMat);
  const rimInlay = new THREE.Mesh(inlayGeom, inlayMat);
  plinthGroup.add(rimInlay);

  // Architectural perimeter tick marks along the North/South/East/West bevel rim
  const tickGeom = new THREE.BoxGeometry(0.16, 0.04, 0.72);
  const tickMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.32,
    roughness: 0.32,
    metalness: 0.75,
  });
  disposableGeometries.push(tickGeom);
  disposableMaterials.push(tickMat);

  const tickCoords = [];
  for (let x = -66; x <= 66; x += 6) {
    tickCoords.push({ x, z: -61.8, rotY: 0, major: x % 24 === 0 });
    tickCoords.push({ x, z: 61.8, rotY: 0, major: x % 24 === 0 });
  }
  for (let z = -54; z <= 54; z += 6) {
    tickCoords.push({ x: -76.8, z, rotY: Math.PI / 2, major: z % 18 === 0 });
    tickCoords.push({ x: 76.8, z, rotY: Math.PI / 2, major: z % 18 === 0 });
  }
  const rimTicks = new THREE.InstancedMesh(tickGeom, tickMat, tickCoords.length);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < tickCoords.length; i++) {
    const tc = tickCoords[i];
    dummy.position.set(tc.x, 0.165, tc.z);
    dummy.rotation.set(0, tc.rotY, 0);
    dummy.scale.set(tc.major ? 1.8 : 1.0, 1.0, tc.major ? 1.35 : 0.8);
    dummy.updateMatrix();
    rimTicks.setMatrixAt(i, dummy.matrix);
  }
  rimTicks.instanceMatrix.needsUpdate = true;
  plinthGroup.add(rimTicks);

  // 4-Sided Geological Depth Elevation Scales (0 m to -16 m, Level -4 at -8..-12 m)
  const depthScaleTex = createDepthScaleTexture(maxAnisotropy);
  if (depthScaleTex) {
    disposableTextures.push(depthScaleTex);
    const scaleGeom = new THREE.PlaneGeometry(5.6, STRATA_DEPTH - 0.3);
    const scaleMat = new THREE.MeshBasicMaterial({
      map: depthScaleTex,
      transparent: true,
      opacity: 0.85,
      side: THREE.FrontSide,
      depthWrite: false,
    });
    disposableGeometries.push(scaleGeom);
    disposableMaterials.push(scaleMat);

    const sideRulers = [
      { x: 0, z: PLINTH_D * 0.5 + 0.36, rotY: 0 },
      { x: 0, z: -(PLINTH_D * 0.5 + 0.36), rotY: Math.PI },
      { x: PLINTH_W * 0.5 + 0.36, z: 0, rotY: Math.PI * 0.5 },
      { x: -(PLINTH_W * 0.5 + 0.36), z: 0, rotY: -Math.PI * 0.5 },
    ];
    const scaleInst = new THREE.InstancedMesh(scaleGeom, scaleMat, sideRulers.length);
    scaleInst.renderOrder = 5;
    for (let i = 0; i < sideRulers.length; i++) {
      const sr = sideRulers[i];
      dummy.position.set(sr.x, -STRATA_DEPTH * 0.5, sr.z);
      dummy.rotation.set(0, sr.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      scaleInst.setMatrixAt(i, dummy.matrix);
    }
    scaleInst.instanceMatrix.needsUpdate = true;
    plinthGroup.add(scaleInst);
  }

  // Main Ground Surface Deck (controllable smooth X-Ray cutaway opacity)
  const groundTex = createGroundSurfaceTexture(maxAnisotropy);
  if (groundTex) disposableTextures.push(groundTex);

  const groundGeom = createExtrudedRoundedSlab(151.0, 121.0, 7.8, 0.30, GROUND_Y - 0.02);
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x1b2b3f,
    map: groundTex || null,
    roughness: 0.86,
    metalness: 0.08,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  disposableGeometries.push(groundGeom);
  disposableMaterials.push(groundMat);

  const groundDeck = new THREE.Mesh(groundGeom, groundMat);
  groundDeck.name = 'ground_deck';
  groundDeck.castShadow = false;
  groundDeck.receiveShadow = true;
  groundDeck.renderOrder = 6;
  plinthGroup.add(groundDeck);

  // Smooth X-Ray Ground & Geological Strata Transparency Controller
  let hasInitGroundOpacity = false;
  let currentGroundOpacity = 0.78;
  let targetGroundOpacity = 0.78;

  function applyGroundOpacityImmediate(opacity01) {
    const clamped = Math.min(1, Math.max(0.02, opacity01));
    const isOpaque = clamped >= 0.98;
    const nextTransparent = !isOpaque;
    const nextDepthWrite = isOpaque;
    const nextRenderOrder = isOpaque ? 0 : 6;

    groundMat.opacity = isOpaque ? 1.0 : clamped;
    groundDeck.renderOrder = nextRenderOrder;

    if (groundMat.transparent !== nextTransparent || groundMat.depthWrite !== nextDepthWrite) {
      groundMat.transparent = nextTransparent;
      groundMat.depthWrite = nextDepthWrite;
      groundMat.needsUpdate = true;
      markShadowsDirty();
    }

    strataMat.opacity = 0.18 + clamped * 0.68;
    l4BandMat.opacity = 0.34 + (1 - clamped) * 0.54;
  }

  function setGroundOpacity(opacity01) {
    const clamped = Math.min(1, Math.max(0.02, opacity01));
    if (Math.abs(targetGroundOpacity - clamped) > 0.005) {
      markShadowsDirty();
    }
    targetGroundOpacity = clamped;
    if (!hasInitGroundOpacity) {
      hasInitGroundOpacity = true;
      currentGroundOpacity = clamped;
      applyGroundOpacityImmediate(clamped);
    }
  }

  // Theme & Atmospheric Sky Palettes
  let currentTheme = 'dark';
  let lastSimInputs = { timeOfDay: 13.5, ambientTempC: 10.0, rainfallMultiplier: 1.0 };

  const DARK_PALETTE = {
    zenithNight: new THREE.Color(0x040914),
    zenithTwilight: new THREE.Color(0x0d1b38),
    zenithDay: new THREE.Color(0x0e2545),
    zenithCold: new THREE.Color(0x0b1f3d),
    zenithWarm: new THREE.Color(0x123059),
    midNight: new THREE.Color(0x081326),
    midTwilight: new THREE.Color(0x233052),
    midDay: new THREE.Color(0x1f4875),
    horizNight: new THREE.Color(0x0f1e36),
    horizGolden: new THREE.Color(0xd97b43),
    horizDay: new THREE.Color(0x527da6),
    nadirNight: new THREE.Color(0x050a14),
    nadirTwilight: new THREE.Color(0x101f36),
    nadirDay: new THREE.Color(0x1c3552),
    overcastZenith: new THREE.Color(0x182332),
    overcastMid: new THREE.Color(0x29374a),
    overcastHoriz: new THREE.Color(0x3e4f63),
    overcastNadir: new THREE.Color(0x1c2838),
    hemiSkyDay: new THREE.Color(0x9ec5ff),
    hemiSkyGolden: new THREE.Color(0xf4b686),
    hemiSkyNight: new THREE.Color(0x3a588a),
    hemiGroundDay: new THREE.Color(0x1b2940),
    hemiGroundNight: new THREE.Color(0x0c1526),
    fogBase: 0.0018,
  };

  const LIGHT_PALETTE = {
    zenithNight: new THREE.Color(0x162642),
    zenithTwilight: new THREE.Color(0x254878),
    zenithDay: new THREE.Color(0x2b6cb0),
    zenithCold: new THREE.Color(0x265f9e),
    zenithWarm: new THREE.Color(0x3176bf),
    midNight: new THREE.Color(0x274066),
    midTwilight: new THREE.Color(0x4b74a8),
    midDay: new THREE.Color(0x6cb4e8),
    horizNight: new THREE.Color(0x49668c),
    horizGolden: new THREE.Color(0xf59e6c),
    horizDay: new THREE.Color(0xc8def0),
    nadirNight: new THREE.Color(0x24364e),
    nadirTwilight: new THREE.Color(0x567294),
    nadirDay: new THREE.Color(0x9bb7d0),
    overcastZenith: new THREE.Color(0x647a91),
    overcastMid: new THREE.Color(0x7c92a8),
    overcastHoriz: new THREE.Color(0x8ea4ba),
    overcastNadir: new THREE.Color(0x6d8196),
    hemiSkyDay: new THREE.Color(0xe0f0ff),
    hemiSkyGolden: new THREE.Color(0xfcd5b0),
    hemiSkyNight: new THREE.Color(0x6485b5),
    hemiGroundDay: new THREE.Color(0x64748b),
    hemiGroundNight: new THREE.Color(0x334155),
    fogBase: 0.0014,
  };

  const sunWarm = new THREE.Color(0xff9f5a);
  const sunMid = new THREE.Color(0xfff5e6);
  const moonCool = new THREE.Color(0x88b4f0);

  const tmpSunDir = new THREE.Vector3();
  const lastShadowSunPos = new THREE.Vector3(Infinity, Infinity, Infinity);
  const tmpZenith = new THREE.Color();
  const tmpMid = new THREE.Color();
  const tmpHoriz = new THREE.Color();
  const tmpFog = new THREE.Color();
  const tmpNadir = new THREE.Color();
  const skyZenithTarget = new THREE.Color();
  const skyMidTarget = new THREE.Color();
  const skyHorizTarget = new THREE.Color();
  const skyNadirTarget = new THREE.Color();
  const horizDayMuted = new THREE.Color();

  function setSunFromState(simInputs = {}) {
    lastSimInputs = { ...lastSimInputs, ...simInputs };
    const tod = Number.isFinite(simInputs.timeOfDay) ? simInputs.timeOfDay : lastSimInputs.timeOfDay;
    const rain = Math.max(
      0,
      Math.min(
        2.5,
        Number.isFinite(simInputs.rainfallMultiplier) ? simInputs.rainfallMultiplier : lastSimInputs.rainfallMultiplier
      )
    );
    const tempC = Number.isFinite(simInputs.ambientTempC) ? simInputs.ambientTempC : lastSimInputs.ambientTempC;

    const pal = currentTheme === 'light' ? LIGHT_PALETTE : DARK_PALETTE;
    const isLight = currentTheme === 'light';

    const dayPhase = Math.max(0, Math.min(1, (tod - 5.5) / 13.0));
    const rawElev = tod >= 5.5 && tod <= 18.5 ? Math.sin(dayPhase * Math.PI) : 0;
    const daylight = Math.pow(rawElev, 0.85);

    const sunrisePeak = Math.exp(-Math.pow((tod - 6.6) / 1.35, 2));
    const sunsetPeak = Math.exp(-Math.pow((tod - 17.4) / 1.45, 2));
    const goldenHour = Math.min(1, Math.max(sunrisePeak, sunsetPeak));

    const sunAngle = ((tod - 6.0) / 12.0) * Math.PI;
    const sx = Math.cos(sunAngle) * 105;
    const sy = Math.sin(sunAngle) * 116;
    const sz = 52;

    if (rawElev > 0.02) {
      sunLight.position.set(sx, Math.max(12, sy), sz);
      tmpSunDir.set(sx, Math.max(3, sy), sz).normalize();
    } else {
      sunLight.position.set(-56, 82, -44);
      tmpSunDir.set(sx, Math.max(-14, sy), sz).normalize();
    }

    if (sunLight.position.distanceToSquared(lastShadowSunPos) > 0.25) {
      lastShadowSunPos.copy(sunLight.position);
      markShadowsDirty();
    }

    const cloudCover = Math.min(1.0, Math.max(0.05, rain * 0.46 + (tempC < 2 ? 0.14 : 0)));
    const rainDim = Math.max(0.54, 1.0 - rain * 0.20);
    const tempWarmth = Math.min(1, Math.max(0, (tempC + 5) / 30));

    if (daylight > 0.06) {
      sunLight.intensity = (isLight ? 0.65 + daylight * 1.65 : 0.48 + daylight * 1.72) * rainDim;
      if (daylight > 0.55) {
        sunLight.color.copy(sunMid);
      } else {
        sunLight.color.lerpColors(sunWarm, sunMid, Math.min(1, daylight / 0.55));
      }
    } else {
      sunLight.intensity = (isLight ? 0.62 : 0.44) * (0.75 + 0.25 * rainDim);
      sunLight.color.copy(moonCool);
    }

    hemiLight.intensity = ((isLight ? 0.58 : 0.40) + daylight * 0.52) * (0.76 + 0.24 * rainDim);
    hemiLight.color.copy(pal.hemiSkyNight).lerp(pal.hemiSkyDay, daylight);
    if (goldenHour > 0.05) {
      hemiLight.color.lerp(pal.hemiSkyGolden, goldenHour * 0.42 * (1 - cloudCover * 0.5));
    }
    hemiLight.groundColor.copy(pal.hemiGroundNight).lerp(pal.hemiGroundDay, daylight);
    fillLight.intensity = ((isLight ? 0.36 : 0.28) + daylight * 0.26) * (0.8 + 0.2 * rainDim);

    if ('environmentIntensity' in scene) {
      scene.environmentIntensity = ((isLight ? 0.62 : 0.50) + daylight * 0.34) * (0.84 + 0.16 * rainDim);
    }

    tmpZenith.copy(pal.zenithCold).lerp(pal.zenithWarm, tempWarmth);
    tmpZenith.lerp(pal.zenithDay, 0.35);

    skyZenithTarget.copy(pal.zenithNight);
    skyMidTarget.copy(pal.midNight);
    skyHorizTarget.copy(pal.horizNight);
    skyNadirTarget.copy(pal.nadirNight);

    if (daylight > 0.02) {
      if (daylight < 0.35) {
        const k = daylight / 0.35;
        skyZenithTarget.lerpColors(pal.zenithNight, pal.zenithTwilight, k);
        skyMidTarget.lerpColors(pal.midNight, pal.midTwilight, k);
        skyHorizTarget.lerpColors(pal.horizNight, pal.horizDay, k * 0.65);
        skyNadirTarget.lerpColors(pal.nadirNight, pal.nadirTwilight, k);
      } else {
        const k = (daylight - 0.35) / 0.65;
        skyZenithTarget.lerpColors(pal.zenithTwilight, tmpZenith, k);
        skyMidTarget.lerpColors(pal.midTwilight, pal.midDay, k);
        horizDayMuted.copy(pal.horizDay).multiplyScalar(0.78);
        skyHorizTarget.lerpColors(horizDayMuted, pal.horizDay, k);
        skyNadirTarget.lerpColors(pal.nadirTwilight, pal.nadirDay, k);
      }
    }

    if (goldenHour > 0.02) {
      const gWeight = goldenHour * (1 - cloudCover * 0.55);
      skyHorizTarget.lerp(pal.horizGolden, Math.min(0.82, gWeight * 0.85));
      skyMidTarget.lerp(sunWarm, Math.min(0.28, gWeight * 0.30));
      skyNadirTarget.lerp(pal.nadirTwilight, Math.min(0.35, gWeight * 0.35));
    }

    const overcastBlend = Math.min(0.78, Math.max(0, (rain - 0.45) * 0.48));
    if (overcastBlend > 0.01) {
      const darkScale = (isLight ? 0.62 : 0.38) + daylight * (isLight ? 0.38 : 0.62);
      skyZenithTarget.lerp(tmpMid.copy(pal.overcastZenith).multiplyScalar(darkScale), overcastBlend);
      skyMidTarget.lerp(tmpHoriz.copy(pal.overcastMid).multiplyScalar(darkScale), overcastBlend);
      skyHorizTarget.lerp(tmpFog.copy(pal.overcastHoriz).multiplyScalar(darkScale), overcastBlend);
      skyNadirTarget.lerp(tmpNadir.copy(pal.overcastNadir).multiplyScalar(darkScale), overcastBlend * 0.7);
    }

    skyDome.uniforms.uSunDir.value.copy(tmpSunDir);
    skyDome.uniforms.uZenithColor.value.copy(skyZenithTarget);
    skyDome.uniforms.uMidSkyColor.value.copy(skyMidTarget);
    skyDome.uniforms.uHorizonColor.value.copy(skyHorizTarget);
    skyDome.uniforms.uNadirColor.value.copy(skyNadirTarget);
    skyDome.uniforms.uSunGlowColor.value
      .copy(sunMid)
      .lerp(sunWarm, Math.min(1, goldenHour * 0.9 + (1 - daylight) * 0.4));
    skyDome.uniforms.uSunIntensity.value = daylight;
    skyDome.uniforms.uHorizonGlow.value = Math.min(1, goldenHour * 0.95 + daylight * 0.25);
    skyDome.uniforms.uStarVisibility.value = isLight ? 0.0 : Math.max(0, 1.0 - daylight * 3.2);
    skyDome.uniforms.uCloudCover.value = cloudCover;

    scene.background.copy(skyMidTarget).lerp(skyZenithTarget, 0.35);
    scene.fog.color.copy(skyHorizTarget).lerp(skyMidTarget, 0.45);
    scene.fog.density = pal.fogBase + cloudCover * 0.0010;
  }

  function setTheme(theme) {
    currentTheme = theme === 'light' ? 'light' : 'dark';
    const isLight = currentTheme === 'light';

    matLib.updateTheme(currentTheme);

    if (bloomPass) {
      bloomPass.strength = isLight ? 0.14 : 0.28;
      bloomPass.radius = isLight ? 0.35 : 0.42;
      bloomPass.threshold = isLight ? 1.12 : 0.96;
    }
    renderer.toneMappingExposure = isLight ? 1.0 : 1.06;

    groundMat.color.setHex(isLight ? 0xdbe6f0 : 0x1b2b3f);
    metalTrimMat.color.setHex(isLight ? 0x64748b : 0x475569);
    cavernGridMat.color.setHex(isLight ? 0x475569 : 0x1e3a5f);
    cavernGridMat.opacity = isLight ? 0.35 : 0.55;

    setSunFromState(lastSimInputs);
    markShadowsDirty();
  }

  // Smooth Dynamic Camera Flight Controller (macro 180 ha <-> mm silicon microchip)
  const flyAnim = {
    active: false,
    startPos: new THREE.Vector3(),
    endPos: new THREE.Vector3(),
    startTarget: new THREE.Vector3(),
    endTarget: new THREE.Vector3(),
    startMinDist: initPreset.minDistance,
    endMinDist: initPreset.minDistance,
    startMaxDist: initPreset.maxDistance,
    endMaxDist: initPreset.maxDistance,
    startNear: initPreset.near,
    endNear: initPreset.near,
    startFar: initPreset.far,
    endFar: initPreset.far,
    startMaxPolar: initPreset.maxPolarAngle,
    endMaxPolar: initPreset.maxPolarAngle,
    elapsed: 0,
    duration: 0.9,
  };

  let manualOverrideNear = false;

  function syncManualCameraBounds() {
    const dist = Math.max(0.05, camera.position.distanceTo(controls.target));
    const nextNear = THREE.MathUtils.clamp(dist * 0.003, 0.02, 0.5);
    const nextFar = THREE.MathUtils.clamp(Math.max(600, dist * 8), 600, 1400);
    if (Math.abs(camera.near - nextNear) > 1e-4 || Math.abs(camera.far - nextFar) > 0.5) {
      camera.near = nextNear;
      camera.far = nextFar;
      camera.updateProjectionMatrix();
    }
  }

  controls.addEventListener('start', () => {
    if (flyAnim.active) {
      flyAnim.active = false;
      manualOverrideNear = true;
      controls.minDistance = Math.min(0.5, flyAnim.startMinDist, flyAnim.endMinDist);
      controls.maxDistance = Math.max(320, flyAnim.startMaxDist, flyAnim.endMaxDist);
      controls.maxPolarAngle = Math.max(flyAnim.startMaxPolar, flyAnim.endMaxPolar);
      syncManualCameraBounds();
    } else if (manualOverrideNear) {
      syncManualCameraBounds();
    }
  });

  controls.addEventListener('change', () => {
    if (!flyAnim.active && manualOverrideNear) {
      syncManualCameraBounds();
    }
  });

  function flyToPoint(posArr, targetArr, opts = {}) {
    const optionsObj = typeof opts === 'number' ? { duration: opts } : opts || {};
    const duration = Number.isFinite(optionsObj.duration) ? Math.max(0.05, optionsObj.duration) : 0.9;

    manualOverrideNear = false;
    flyAnim.startPos.copy(camera.position);
    flyAnim.endPos.set(posArr[0], posArr[1], posArr[2]);
    flyAnim.startTarget.copy(controls.target);
    flyAnim.endTarget.set(targetArr[0], targetArr[1], targetArr[2]);

    flyAnim.startMinDist = controls.minDistance;
    flyAnim.endMinDist = Number.isFinite(optionsObj.minDistance) ? optionsObj.minDistance : controls.minDistance;
    flyAnim.startMaxDist = controls.maxDistance;
    flyAnim.endMaxDist = Number.isFinite(optionsObj.maxDistance) ? optionsObj.maxDistance : controls.maxDistance;
    flyAnim.startNear = camera.near;
    flyAnim.endNear = Number.isFinite(optionsObj.near) ? optionsObj.near : camera.near;
    flyAnim.startFar = camera.far;
    flyAnim.endFar = Number.isFinite(optionsObj.far) ? optionsObj.far : camera.far;
    flyAnim.startMaxPolar = controls.maxPolarAngle;
    flyAnim.endMaxPolar = Number.isFinite(optionsObj.maxPolarAngle)
      ? optionsObj.maxPolarAngle
      : controls.maxPolarAngle;

    // Immediately relax distance bounds during flight so OrbitControls.update() never clamps mid-flight
    controls.minDistance = Math.min(flyAnim.startMinDist, flyAnim.endMinDist);
    controls.maxDistance = Math.max(flyAnim.startMaxDist, flyAnim.endMaxDist);

    flyAnim.elapsed = 0;
    flyAnim.startTimeMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    flyAnim.duration = Math.min(duration, 0.75);
    flyAnim.active = true;
  }

  function flyToPreset(keyOrIndex) {
    let preset = null;
    if (typeof keyOrIndex === 'number') {
      preset = CAMERA_PRESET_LIST[keyOrIndex] || null;
    } else if (typeof keyOrIndex === 'string') {
      const trimmed = keyOrIndex.trim();
      const aliased = CAMERA_PRESET_ALIASES[trimmed] || trimmed;
      preset = CAMERA_PRESETS[aliased] || null;
      if (!preset && /^\d+$/.test(trimmed)) {
        preset = CAMERA_PRESET_LIST[Number(trimmed)] || null;
      }
    }
    if (!preset) return false;
    flyToPoint(preset.pos, preset.target, preset);
    return true;
  }

  function updateCamera(dt) {
    const safeDt = Math.min(0.1, Math.max(0, dt || 0));

    if (flyAnim.active) {
      const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const wallElapsedSec = flyAnim.startTimeMs ? (nowMs - flyAnim.startTimeMs) / 1000 : flyAnim.elapsed + safeDt;
      flyAnim.elapsed = Math.max(flyAnim.elapsed + safeDt, wallElapsedSec);
      const t = Math.min(1, flyAnim.elapsed / flyAnim.duration);
      const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

      camera.position.lerpVectors(flyAnim.startPos, flyAnim.endPos, ease);
      controls.target.lerpVectors(flyAnim.startTarget, flyAnim.endTarget, ease);

      const prevNear = camera.near;
      const prevFar = camera.far;
      camera.near = THREE.MathUtils.lerp(flyAnim.startNear, flyAnim.endNear, ease);
      camera.far = THREE.MathUtils.lerp(flyAnim.startFar, flyAnim.endFar, ease);
      controls.maxPolarAngle = THREE.MathUtils.lerp(flyAnim.startMaxPolar, flyAnim.endMaxPolar, ease);

      if (Math.abs(camera.near - prevNear) > 1e-4 || Math.abs(camera.far - prevFar) > 0.1) {
        camera.updateProjectionMatrix();
      }

      if (t >= 1) {
        controls.minDistance = flyAnim.endMinDist;
        controls.maxDistance = flyAnim.endMaxDist;
        controls.maxPolarAngle = flyAnim.endMaxPolar;
        camera.near = flyAnim.endNear;
        camera.far = flyAnim.endFar;
        camera.updateProjectionMatrix();
        flyAnim.active = false;
        manualOverrideNear = false;
      }
    } else if (manualOverrideNear) {
      syncManualCameraBounds();
    }

    if (Math.abs(targetGroundOpacity - currentGroundOpacity) > 0.0008) {
      const alpha = 1 - Math.exp(-10.5 * safeDt);
      currentGroundOpacity += (targetGroundOpacity - currentGroundOpacity) * alpha;
      applyGroundOpacityImmediate(currentGroundOpacity);
    } else if (currentGroundOpacity !== targetGroundOpacity) {
      currentGroundOpacity = targetGroundOpacity;
      applyGroundOpacityImmediate(currentGroundOpacity);
    }

    skyDome.uniforms.uTime.value += safeDt;
    controls.update();
    skyDome.mesh.position.copy(camera.position);
  }

  function onResize() {
    const w = Math.max(container.clientWidth || window.innerWidth, 1);
    const h = Math.max(container.clientHeight || window.innerHeight, 1);
    const pr = Math.min(window.devicePixelRatio || 1, 1.5);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h);
    if (composer) {
      composer.setPixelRatio(pr);
      composer.setSize(w, h);
      if (bloomPass) {
        const bw = Math.max(1, Math.floor(w * 0.5));
        const bh = Math.max(1, Math.floor(h * 0.5));
        bloomPass.setSize(bw, bh);
      }
    }
  }

  window.addEventListener('resize', onResize);
  const resizeObserver = new ResizeObserver(onResize);
  resizeObserver.observe(container);

  let isDisposed = false;

  function render() {
    if (isDisposed) return;
    renderer.info.reset();
    if (composer) {
      const prevAutoClear = renderer.autoClear;
      try {
        composer.render();
        return;
      } catch (_) {
        try { renderPass?.dispose?.(); } catch (_) {}
        try { bloomPass?.dispose?.(); } catch (_) {}
        try { outputPass?.dispose?.(); } catch (_) {}
        try { composer?.dispose?.(); } catch (_) {}
        try { composerRT?.dispose?.(); } catch (_) {}
        composer = null;
        renderPass = null;
        bloomPass = null;
        outputPass = null;
        composerRT = null;
        renderer.autoClear = prevAutoClear;
        renderer.setRenderTarget(null);
        skyDome.uniforms.uApplyOutputEncoding.value = 1.0;
      }
    }
    renderer.render(scene, camera);
  }

  function dispose() {
    if (isDisposed) return;
    isDisposed = true;
    window.removeEventListener('resize', onResize);
    resizeObserver.disconnect();
    controls.dispose();
    renderPass?.dispose?.();
    bloomPass?.dispose?.();
    outputPass?.dispose?.();
    composer?.dispose?.();
    if (composerRT) composerRT.dispose();
    if (envRT) envRT.dispose();
    sunLight.dispose?.();
    fillLight.dispose?.();
    hemiLight.dispose?.();
    cavernLight.dispose?.();
    cavernWarmLight.dispose?.();
    cavernRimA.dispose?.();
    cavernRimB.dispose?.();
    for (const tex of disposableTextures) tex.dispose();
    for (const geom of disposableGeometries) geom.dispose();
    for (const mat of disposableMaterials) mat.dispose();
    if (ownsMatLib) matLib.dispose();
    renderer.dispose();
  }

  return {
    scene,
    camera,
    renderer,
    controls,
    materials: matLib,
    setTheme,
    setGroundOpacity,
    setSunFromState,
    markShadowsDirty,
    flyToPreset,
    flyToPoint,
    updateCamera,
    render,
    dispose,
  };
}
