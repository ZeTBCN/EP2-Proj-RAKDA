import * as THREE from 'three';
import { CONSTANTS } from './physics.js';
import { createMaterialLibrary } from './materials.js';
import { WORLD_LAYOUT } from './scene.js';

// Module-level reusable scratch objects (ZERO per-frame heap allocations in update())
const SCRATCH_DUMMY = new THREE.Object3D();
const SCRATCH_COLOR = new THREE.Color();
const HEAT_LOW = new THREE.Color(0x0ea5e9);
const HEAT_MID = new THREE.Color(0xf59e0b);
const HEAT_HIGH = new THREE.Color(0xff3b14);
const SCRATCH_HEAT = new THREE.Color();
const SCRATCH_ZONE_HEAT = new THREE.Color();

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function tagPickable(obj, key) {
  obj.userData.subsystem = key;
  obj.userData.inspectKey = key;
  return obj;
}

// Merge multiple static local-space primitives into a single BufferGeometry to minimize draw calls
function mergeStaticGeometries(entries) {
  const parts = [];
  let totalVerts = 0;
  let hasUV = true;
  const mat = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();

  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const g = e.geom.index ? e.geom.toNonIndexed() : e.geom.clone();
    if (e.pos || e.rot || e.scale) {
      pos.set(e.pos ? e.pos[0] : 0, e.pos ? e.pos[1] : 0, e.pos ? e.pos[2] : 0);
      if (e.rot) {
        euler.set(e.rot[0], e.rot[1], e.rot[2]);
        quat.setFromEuler(euler);
      } else {
        quat.identity();
      }
      scl.set(e.scale ? e.scale[0] : 1, e.scale ? e.scale[1] : 1, e.scale ? e.scale[2] : 1);
      mat.compose(pos, quat, scl);
      g.applyMatrix4(mat);
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) hasUV = false;
    totalVerts += g.attributes.position.count;
    parts.push(g);
    if (e.disposeSource !== false) e.geom.dispose();
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = hasUV ? new Float32Array(totalVerts * 2) : null;

  let offset = 0;
  for (let i = 0; i < parts.length; i++) {
    const g = parts[i];
    const count = g.attributes.position.count;
    positions.set(g.attributes.position.array, offset * 3);
    normals.set(g.attributes.normal.array, offset * 3);
    if (uvs) uvs.set(g.attributes.uv.array, offset * 2);
    offset += count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  if (uvs) merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

function createGabledRoofGeometry(w, d, ridgeH) {
  const halfW = w * 0.54;
  const shape = new THREE.Shape();
  shape.moveTo(-halfW, 0);
  shape.lineTo(halfW, 0);
  shape.lineTo(0, ridgeH);
  shape.closePath();

  const extrudeLen = d * 1.08;
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeLen,
    bevelEnabled: false,
    steps: 1,
  });
  geom.translate(0, 0, -extrudeLen / 2);
  geom.computeVertexNormals();
  return geom;
}

function createCanvasTexture(canvas, { srgb = true, repeatX = 1, repeatY = 1, anisotropy = 4 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeCanvas(w, h) {
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  return null;
}

function createFacadeTextureSet({
  cols = 6,
  rows = 6,
  wallBase = '#d6cfc4',
  spandrel = '#8b6f54',
  finColor = '#6b513a',
  glassTop = '#2a4365',
  glassBot = '#15263d',
  litChance = 0.60,
  seed = 101,
  groundRetail = true,
  balconyLines = true,
} = {}, trackTex) {
  const w = 256;
  const h = 256;
  const albedoCanvas = makeCanvas(w, h);
  const emissiveCanvas = makeCanvas(w, h);
  const roughCanvas = makeCanvas(w, h);
  if (!albedoCanvas || !emissiveCanvas || !roughCanvas) {
    return { map: null, emissiveMap: null, roughnessMap: null };
  }

  const rng = seededRand(seed);
  const actx = albedoCanvas.getContext('2d');
  const ectx = emissiveCanvas.getContext('2d');
  const rctx = roughCanvas.getContext('2d');
  if (!actx || !ectx || !rctx) {
    return { map: null, emissiveMap: null, roughnessMap: null };
  }

  actx.fillStyle = wallBase;
  actx.fillRect(0, 0, w, h);

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  rctx.fillStyle = '#d0d0d0';
  rctx.fillRect(0, 0, w, h);

  // Subtle architectural masonry / plaster micro-grain
  for (let i = 0; i < 96; i++) {
    const gx = Math.floor(rng() * w);
    const gy = Math.floor(rng() * h);
    actx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.045)';
    actx.fillRect(gx, gy, 3, 10);
  }

  const cellW = w / cols;
  const cellH = h / rows;
  const warmPalette = ['#ffcf86', '#ffb75e', '#ffe4b5', '#ffd180', '#ffaa55'];

  for (let r = 0; r < rows; r++) {
    const y0 = r * cellH;
    actx.fillStyle = spandrel;
    actx.fillRect(0, y0, w, Math.max(3, cellH * 0.22));
    if (balconyLines) {
      actx.fillStyle = 'rgba(255,255,255,0.22)';
      actx.fillRect(0, y0 + cellH * 0.2, w, 1.5);
    }

    const isGround = groundRetail && r === rows - 1;
    for (let c = 0; c < cols; c++) {
      const x0 = c * cellW;
      const padX = cellW * (isGround ? 0.12 : 0.16);
      const padTop = cellH * (isGround ? 0.18 : 0.26);
      const padBot = cellH * (isGround ? 0.06 : 0.14);
      const winX = x0 + padX;
      const winY = y0 + padTop;
      const winW = cellW - padX * 2;
      const winH = cellH - padTop - padBot;

      actx.fillStyle = '#1e293b';
      actx.fillRect(winX - 1.5, winY - 1.5, winW + 3, winH + 3);

      const gGrad = actx.createLinearGradient(0, winY, 0, winY + winH);
      gGrad.addColorStop(0, glassTop);
      gGrad.addColorStop(0.55, glassBot);
      gGrad.addColorStop(1, '#1e3a5f');
      actx.fillStyle = gGrad;
      actx.fillRect(winX, winY, winW, winH);

      rctx.fillStyle = '#1e1e1e';
      rctx.fillRect(winX, winY, winW, winH);

      actx.fillStyle = '#1f2937';
      actx.fillRect(winX + winW * 0.5 - 0.75, winY, 1.5, winH);

      actx.fillStyle = finColor;
      actx.fillRect(x0, y0 + cellH * 0.22, Math.max(2, cellW * 0.08), cellH * 0.78);

      const litRoll = rng();
      if (litRoll < litChance || (isGround && litRoll < 0.78)) {
        const tone = warmPalette[Math.floor(rng() * warmPalette.length)];
        const wGrad = ectx.createLinearGradient(0, winY, 0, winY + winH);
        wGrad.addColorStop(0, tone);
        wGrad.addColorStop(1, '#c97a34');
        ectx.fillStyle = wGrad;
        ectx.fillRect(winX + 1, winY + 1, winW - 2, winH - 2);

        ectx.fillStyle = '#1a120b';
        ectx.fillRect(winX + winW * 0.5 - 0.8, winY, 1.6, winH);
      }
    }
  }

  return {
    map: trackTex(createCanvasTexture(albedoCanvas, { srgb: true })),
    emissiveMap: trackTex(createCanvasTexture(emissiveCanvas, { srgb: true })),
    roughnessMap: trackTex(createCanvasTexture(roughCanvas, { srgb: false })),
  };
}

function createBessContainerTexture(trackTex) {
  const w = 256;
  const h = 128;
  const c = makeCanvas(w, h);
  if (!c) return null;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#253347';
  ctx.fillRect(0, 0, w, h);

  for (let x = 0; x < w; x += 8) {
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(x, 12, 3, h - 24);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x + 3, 12, 2, h - 24);
  }

  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, w, 14);
  ctx.fillRect(0, h - 14, w, 14);

  for (const gx of [24, 176]) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(gx, 26, 56, 62);
    ctx.fillStyle = '#64748b';
    for (let ly = 30; ly < 84; ly += 6) {
      ctx.fillRect(gx + 3, ly, 50, 2.5);
    }
  }

  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, h - 16, w, 3);

  return trackTex(createCanvasTexture(c, { srgb: true }));
}

function aabbIntersects(ax0, ax1, az0, az1, bx0, bx1, bz0, bz1) {
  return ax0 < bx1 && ax1 > bx0 && az0 < bz1 && az1 > bz0;
}

export function createDistrict(scene, mats = null, layout = WORLD_LAYOUT) {
  let disposed = false;

  const localGeometries = [];
  const localMaterials = [];
  const localTextures = [];

  const trackGeom = (g) => {
    if (g) localGeometries.push(g);
    return g;
  };
  const trackMat = (m) => {
    if (m) localMaterials.push(m);
    return m;
  };
  const trackTex = (t) => {
    if (t) localTextures.push(t);
    return t;
  };

  let ownsMatLib = false;
  let matLib = mats;
  if (!matLib || !matLib.materials) {
    matLib = createMaterialLibrary();
    ownsMatLib = true;
  }
  const M = matLib.materials;
  const T = matLib.textures || {};

  const group = new THREE.Group();
  group.name = 'surface_layer';
  scene.add(group);

  const pickables = [];
  const registerPickable = (obj, key) => {
    tagPickable(obj, key);
    pickables.push(obj);
    return obj;
  };

  let heatmapVisible = false;
  let internalElapsed = 0;

  const vaults = layout.VAULT_POSITIONS;
  const vaultCount = vaults.length;
  const superblocks = layout.SUPERBLOCKS;
  const blockMap = new Map();
  for (let i = 0; i < superblocks.length; i++) {
    blockMap.set(superblocks[i].id, superblocks[i]);
  }

  // Shared lightweight materials for markings, cycle tracks, water & animated indicators
  const laneMarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.72,
      metalness: 0.04,
    })
  );
  const cycleLaneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f766e,
      roughness: 0.68,
      metalness: 0.06,
    })
  );
  const swaleVegMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2b6e47,
      map: T.sedumRoofMap || null,
      bumpMap: T.sedumRoofBump || null,
      bumpScale: 0.04,
      roughness: 0.90,
      metalness: 0.02,
    })
  );
  const waterReflectMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0e7490,
      emissive: 0x083344,
      emissiveIntensity: 0.16,
      roughness: 0.06,
      metalness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      transparent: true,
      opacity: 0.88,
    })
  );
  const sportsCourtMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      roughness: 0.76,
      metalness: 0.05,
    })
  );
  const darkMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.48,
      metalness: 0.68,
    })
  );
  const bollardGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffedd5,
      emissive: 0xffb347,
      emissiveIntensity: 0.85,
      roughness: 0.22,
    })
  );

  // =========================================================================
  // 1. 3x3 TRANSPORT NETWORK, GREENWAYS, CYCLE LANES & BIORETENTION SWALES
  // =========================================================================
  const halfX = layout.GRID_HALF_X; // 75
  const halfZ = layout.GRID_HALF_Z; // 60
  const perimW = layout.PERIMETER_WIDTH; // 5
  const innerX = halfX - perimW; // 70
  const innerZ = halfZ - perimW; // 55

  // Perimeter arterial roadways (asphalt)
  const asphaltEntries = [
    // Perimeter ring: North, South, West, East
    { geom: new THREE.BoxGeometry(layout.WORLD_WIDTH, 0.05, perimW), pos: [0, 0.025, -(innerZ + perimW * 0.5)] },
    { geom: new THREE.BoxGeometry(layout.WORLD_WIDTH, 0.05, perimW), pos: [0, 0.025, innerZ + perimW * 0.5] },
    { geom: new THREE.BoxGeometry(perimW, 0.05, innerZ * 2), pos: [-(innerX + perimW * 0.5), 0.025, 0] },
    { geom: new THREE.BoxGeometry(perimW, 0.05, innerZ * 2), pos: [innerX + perimW * 0.5, 0.025, 0] },
    // Interior avenue central car-free transit/emergency spine (width 1.4 at x = +-24, z = +-19)
    { geom: new THREE.BoxGeometry(1.4, 0.052, innerZ * 2), pos: [-24, 0.026, 0] },
    { geom: new THREE.BoxGeometry(1.4, 0.052, innerZ * 2), pos: [24, 0.026, 0] },
    { geom: new THREE.BoxGeometry(innerX * 2, 0.052, 1.4), pos: [0, 0.026, -19] },
    { geom: new THREE.BoxGeometry(innerX * 2, 0.052, 1.4), pos: [0, 0.026, 19] },
  ];
  const roadAsphaltMesh = new THREE.Mesh(trackGeom(mergeStaticGeometries(asphaltEntries)), M.asphalt);
  roadAsphaltMesh.receiveShadow = true;
  group.add(roadAsphaltMesh);

  // Permeable plazaPaver pedestrian promenades flanking the 4 interior car-free avenues
  const avenueWalkEntries = [];
  for (const ax of [-24, 24]) {
    for (const side of [-1, 1]) {
      avenueWalkEntries.push({
        geom: new THREE.BoxGeometry(0.90, 0.056, innerZ * 2),
        pos: [ax + side * 1.55, 0.028, 0],
      });
    }
  }
  for (const az of [-19, 19]) {
    for (const side of [-1, 1]) {
      for (const segX of [-48, 0, 48]) {
        avenueWalkEntries.push({
          geom: new THREE.BoxGeometry(44.0, 0.056, 0.90),
          pos: [segX, 0.028, az + side * 1.55],
        });
      }
    }
  }
  const avenueWalkMesh = new THREE.Mesh(trackGeom(mergeStaticGeometries(avenueWalkEntries)), M.plazaPaver);
  avenueWalkMesh.receiveShadow = true;
  group.add(avenueWalkMesh);

  // Segregated Cycle Tracks (inner edge of perimeter boulevard + flanking interior transit spine)
  const cycleEntries = [
    // Perimeter inner edge 2-way cycle ring
    { geom: new THREE.BoxGeometry(innerX * 2 + 1.2, 0.058, 0.65), pos: [0, 0.029, -(innerZ + 0.55)] },
    { geom: new THREE.BoxGeometry(innerX * 2 + 1.2, 0.058, 0.65), pos: [0, 0.029, innerZ + 0.55] },
    { geom: new THREE.BoxGeometry(0.65, 0.058, innerZ * 2 + 0.6), pos: [-(innerX + 0.55), 0.029, 0] },
    { geom: new THREE.BoxGeometry(0.65, 0.058, innerZ * 2 + 0.6), pos: [innerX + 0.55, 0.029, 0] },
    // Interior avenue cycle lanes
    { geom: new THREE.BoxGeometry(0.42, 0.058, innerZ * 2), pos: [-24 - 0.92, 0.029, 0] },
    { geom: new THREE.BoxGeometry(0.42, 0.058, innerZ * 2), pos: [-24 + 0.92, 0.029, 0] },
    { geom: new THREE.BoxGeometry(0.42, 0.058, innerZ * 2), pos: [24 - 0.92, 0.029, 0] },
    { geom: new THREE.BoxGeometry(0.42, 0.058, innerZ * 2), pos: [24 + 0.92, 0.029, 0] },
  ];
  for (const az of [-19, 19]) {
    for (const segX of [-48, 0, 48]) {
      cycleEntries.push(
        { geom: new THREE.BoxGeometry(44.0, 0.058, 0.42), pos: [segX, 0.029, az - 0.92] },
        { geom: new THREE.BoxGeometry(44.0, 0.058, 0.42), pos: [segX, 0.029, az + 0.92] }
      );
    }
  }
  const cycleMesh = new THREE.Mesh(trackGeom(mergeStaticGeometries(cycleEntries)), cycleLaneMat);
  cycleMesh.receiveShadow = true;
  group.add(cycleMesh);

  // Perimeter Planted Medians + Bioretention Swales along interior avenues
  const medianSwaleEntries = [];
  for (const xSeg of [-48, 0, 48]) {
    medianSwaleEntries.push(
      { geom: new THREE.BoxGeometry(36, 0.075, 0.72), pos: [xSeg, 0.038, -57.5] },
      { geom: new THREE.BoxGeometry(36, 0.075, 0.72), pos: [xSeg, 0.038, 57.5] }
    );
  }
  for (const zSeg of [-38, 0, 38]) {
    medianSwaleEntries.push(
      { geom: new THREE.BoxGeometry(0.72, 0.075, 26), pos: [-72.5, 0.038, zSeg] },
      { geom: new THREE.BoxGeometry(0.72, 0.075, 26), pos: [72.5, 0.038, zSeg] }
    );
  }
  // Vegetated bioretention swales flanking interior greenways (between cycle lanes & footpaths, clear of intersections)
  for (const ax of [-24, 24]) {
    for (const zBand of [
      [-53, -23],
      [-15, 15],
      [23, 53],
    ]) {
      const len = zBand[1] - zBand[0];
      const cz = (zBand[0] + zBand[1]) * 0.5;
      medianSwaleEntries.push(
        { geom: new THREE.BoxGeometry(0.38, 0.065, len), pos: [ax - 1.32, 0.032, cz] },
        { geom: new THREE.BoxGeometry(0.38, 0.065, len), pos: [ax + 1.32, 0.032, cz] }
      );
    }
  }
  for (const az of [-19, 19]) {
    for (const xBand of [
      [-68, -28],
      [-20, 20],
      [28, 68],
    ]) {
      const len = xBand[1] - xBand[0];
      const cx = (xBand[0] + xBand[1]) * 0.5;
      medianSwaleEntries.push(
        { geom: new THREE.BoxGeometry(len, 0.065, 0.38), pos: [cx, 0.032, az - 1.32] },
        { geom: new THREE.BoxGeometry(len, 0.065, 0.38), pos: [cx, 0.032, az + 1.32] }
      );
    }
  }
  const swaleMesh = new THREE.Mesh(trackGeom(mergeStaticGeometries(medianSwaleEntries)), swaleVegMat);
  swaleMesh.receiveShadow = true;
  group.add(swaleMesh);

  // Dashed lane markings on perimeter arterial boulevards & crosswalks at avenue junctions
  const markingEntries = [];
  for (let x = -71; x <= 71; x += 4.5) {
    markingEntries.push(
      { geom: new THREE.BoxGeometry(1.8, 0.012, 0.14), pos: [x, 0.056, -56.4] },
      { geom: new THREE.BoxGeometry(1.8, 0.012, 0.14), pos: [x, 0.056, -58.6] },
      { geom: new THREE.BoxGeometry(1.8, 0.012, 0.14), pos: [x, 0.056, 56.4] },
      { geom: new THREE.BoxGeometry(1.8, 0.012, 0.14), pos: [x, 0.056, 58.6] }
    );
  }
  for (let z = -53; z <= 53; z += 4.5) {
    markingEntries.push(
      { geom: new THREE.BoxGeometry(0.14, 0.012, 1.8), pos: [-71.4, 0.056, z] },
      { geom: new THREE.BoxGeometry(0.14, 0.012, 1.8), pos: [-73.6, 0.056, z] },
      { geom: new THREE.BoxGeometry(0.14, 0.012, 1.8), pos: [71.4, 0.056, z] },
      { geom: new THREE.BoxGeometry(0.14, 0.012, 1.8), pos: [73.6, 0.056, z] }
    );
  }
  for (const jx of [-24, 24]) {
    for (const jz of [-19, 19]) {
      for (let s = -1.2; s <= 1.2; s += 0.6) {
        markingEntries.push(
          { geom: new THREE.BoxGeometry(0.24, 0.014, 0.75), pos: [jx + s, 0.058, jz - 2.3] },
          { geom: new THREE.BoxGeometry(0.24, 0.014, 0.75), pos: [jx + s, 0.058, jz + 2.3] },
          { geom: new THREE.BoxGeometry(0.75, 0.014, 0.24), pos: [jx - 2.3, 0.058, jz + s] },
          { geom: new THREE.BoxGeometry(0.75, 0.014, 0.24), pos: [jx + 2.3, 0.058, jz + s] }
        );
      }
    }
  }
  group.add(new THREE.Mesh(trackGeom(mergeStaticGeometries(markingEntries)), laneMarkMat));

  // Avenue Streetlights (2 InstancedMeshes)
  const streetLampPts = [];
  for (const ax of [-24, 24]) {
    for (let z = -50; z <= 50; z += 12.5) {
      if (Math.abs(Math.abs(z) - 19) < 3.5) continue;
      streetLampPts.push({ x: ax - 1.85, z }, { x: ax + 1.85, z });
    }
  }
  for (const az of [-19, 19]) {
    for (let x = -64; x <= 64; x += 12.8) {
      if (Math.abs(Math.abs(x) - 24) < 3.5) continue;
      streetLampPts.push({ x, z: az - 1.85 }, { x, z: az + 1.85 });
    }
  }
  if (streetLampPts.length > 0) {
    const poleGeom = trackGeom(new THREE.CylinderGeometry(0.04, 0.055, 1.35, 6));
    const headGeom = trackGeom(new THREE.BoxGeometry(0.22, 0.08, 0.14));
    const poleInst = new THREE.InstancedMesh(poleGeom, darkMetalMat, streetLampPts.length);
    const headInst = new THREE.InstancedMesh(headGeom, bollardGlowMat, streetLampPts.length);
    for (let i = 0; i < streetLampPts.length; i++) {
      const lp = streetLampPts[i];
      SCRATCH_DUMMY.rotation.set(0, 0, 0);
      SCRATCH_DUMMY.scale.set(1, 1, 1);
      SCRATCH_DUMMY.position.set(lp.x, 0.72, lp.z);
      SCRATCH_DUMMY.updateMatrix();
      poleInst.setMatrixAt(i, SCRATCH_DUMMY.matrix);

      SCRATCH_DUMMY.position.set(lp.x, 1.42, lp.z);
      SCRATCH_DUMMY.updateMatrix();
      headInst.setMatrixAt(i, SCRATCH_DUMMY.matrix);
    }
    poleInst.instanceMatrix.needsUpdate = true;
    headInst.instanceMatrix.needsUpdate = true;
    group.add(poleInst, headInst);
  }

  // =========================================================================
  // 2. FIVE CAR-FREE PUBLIC CIVIC PLAZAS OVER VAULT_POSITIONS (M5-SAFE OCULUS)
  // =========================================================================
  const plazasGroup = new THREE.Group();
  plazasGroup.name = 'civic_plazas';
  group.add(plazasGroup);

  // Clone glazing with opacity 0.20 so M5 Level -4 vaults remain clearly visible beneath plazas
  const plazaOculusMat = trackMat(M.glazing.clone());
  plazaOculusMat.opacity = 0.20;
  plazaOculusMat.depthWrite = false;
  plazaOculusMat.transparent = true;

  const baseStatusRingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.95,
      roughness: 0.25,
      metalness: 0.35,
    })
  );

  // Outer 20x16 plazaPaver apron split into 4 frame strips around central 14.4x10.4 skylight cutout
  const apronGeom = trackGeom(
    mergeStaticGeometries([
      { geom: new THREE.BoxGeometry(20.0, 0.12, 2.8), pos: [0, 0.08, -6.6] },
      { geom: new THREE.BoxGeometry(20.0, 0.12, 2.8), pos: [0, 0.08, 6.6] },
      { geom: new THREE.BoxGeometry(2.8, 0.12, 10.4), pos: [-8.6, 0.08, 0] },
      { geom: new THREE.BoxGeometry(2.8, 0.12, 10.4), pos: [8.6, 0.08, 0] },
    ])
  );
  const apronInst = registerPickable(new THREE.InstancedMesh(apronGeom, M.plazaPaver, vaultCount), 'civic_plaza');
  apronInst.receiveShadow = true;

  // Central 14.4x10.4 GGBS concrete structural curb framing the skylight oculus
  const curbGeom = trackGeom(
    mergeStaticGeometries([
      { geom: new THREE.BoxGeometry(14.8, 0.18, 0.42), pos: [0, 0.15, -5.2] },
      { geom: new THREE.BoxGeometry(14.8, 0.18, 0.42), pos: [0, 0.15, 5.2] },
      { geom: new THREE.BoxGeometry(0.42, 0.18, 10.0), pos: [-7.2, 0.15, 0] },
      { geom: new THREE.BoxGeometry(0.42, 0.18, 10.0), pos: [7.2, 0.15, 0] },
    ])
  );
  const curbInst = registerPickable(new THREE.InstancedMesh(curbGeom, M.ggbsConcrete, vaultCount), 'civic_plaza');
  curbInst.castShadow = true;
  curbInst.receiveShadow = true;

  // Laminated structural skylight / oculus over vaultBounds (14.0 x 10.0)
  const oculusGeom = trackGeom(new THREE.PlaneGeometry(14.0, 10.0));
  oculusGeom.rotateX(-Math.PI / 2);
  oculusGeom.translate(0, 0.17, 0);
  const oculusInst = registerPickable(new THREE.InstancedMesh(oculusGeom, plazaOculusMat, vaultCount), 'civic_plaza');

  // Timber pergolas on East (dx=+8.4) and South (dz=+6.7) plaza aprons (leaving NW [-8.2, -6.0] clear for M5 kiosk)
  const pergolaPostEntries = [];
  const pergolaSlatEntries = [];
  // East pergola
  for (const bz of [-2.4, 0, 2.4]) {
    pergolaPostEntries.push(
      { geom: new THREE.BoxGeometry(0.14, 1.55, 0.14), pos: [7.9, 0.90, bz] },
      { geom: new THREE.BoxGeometry(0.14, 1.55, 0.14), pos: [9.3, 0.90, bz] }
    );
  }
  for (let s = -2.8; s <= 2.8; s += 0.48) {
    pergolaSlatEntries.push({ geom: new THREE.BoxGeometry(1.75, 0.08, 0.14), pos: [8.6, 1.70, s] });
  }
  // South pergola
  for (const bx of [-2.4, 0, 2.4]) {
    pergolaPostEntries.push(
      { geom: new THREE.BoxGeometry(0.14, 1.55, 0.14), pos: [bx, 0.90, 5.9] },
      { geom: new THREE.BoxGeometry(0.14, 1.55, 0.14), pos: [bx, 0.90, 7.3] }
    );
  }
  for (let s = -2.8; s <= 2.8; s += 0.48) {
    pergolaSlatEntries.push({ geom: new THREE.BoxGeometry(0.14, 0.08, 1.75), pos: [s, 1.70, 6.6] });
  }
  const pergolaPostsInst = registerPickable(
    new THREE.InstancedMesh(trackGeom(mergeStaticGeometries(pergolaPostEntries)), M.brushedSteel, vaultCount),
    'civic_plaza'
  );
  pergolaPostsInst.castShadow = true;
  const pergolaSlatsInst = registerPickable(
    new THREE.InstancedMesh(trackGeom(mergeStaticGeometries(pergolaSlatEntries)), M.timber, vaultCount),
    'civic_plaza'
  );
  pergolaSlatsInst.castShadow = true;

  // Seating benches + shallow rainwater rill + warm-LED bollards (NW corner [-8.2, -6.0] kept clear!)
  const benchEntries = [
    { geom: new THREE.BoxGeometry(1.9, 0.24, 0.52), pos: [2.5, 0.28, -6.6] },
    { geom: new THREE.BoxGeometry(1.9, 0.24, 0.52), pos: [6.2, 0.28, -6.6] },
    { geom: new THREE.BoxGeometry(0.52, 0.24, 1.9), pos: [-8.6, 0.28, 2.4] },
    { geom: new THREE.BoxGeometry(1.9, 0.24, 0.52), pos: [5.5, 0.28, 6.6] },
  ];
  const benchesInst = registerPickable(
    new THREE.InstancedMesh(trackGeom(mergeStaticGeometries(benchEntries)), M.timber, vaultCount),
    'civic_plaza'
  );

  const rillGeom = trackGeom(new THREE.BoxGeometry(4.8, 0.06, 0.78));
  rillGeom.translate(-6.3, 0.172, 6.35);
  const rillInst = registerPickable(new THREE.InstancedMesh(rillGeom, waterReflectMat, vaultCount), 'civic_plaza');

  const bollardCoords = [
    [-2.5, -7.2],
    [2.5, -7.2],
    [7.8, -7.2],
    [9.2, -3.4],
    [9.2, 3.4],
    [7.8, 7.2],
    [-3.35, 7.2],
    [-9.2, 2.5],
  ];
  const bPostEntries = [];
  const bLampEntries = [];
  for (let i = 0; i < bollardCoords.length; i++) {
    const [bx, bz] = bollardCoords[i];
    bPostEntries.push({ geom: new THREE.CylinderGeometry(0.06, 0.075, 0.58, 8), pos: [bx, 0.42, bz] });
    bLampEntries.push({ geom: new THREE.CylinderGeometry(0.068, 0.068, 0.15, 8), pos: [bx, 0.76, bz] });
  }
  const plazaBollardPostInst = registerPickable(
    new THREE.InstancedMesh(trackGeom(mergeStaticGeometries(bPostEntries)), darkMetalMat, vaultCount),
    'civic_plaza'
  );
  const plazaBollardLampInst = registerPickable(
    new THREE.InstancedMesh(trackGeom(mergeStaticGeometries(bLampEntries)), bollardGlowMat, vaultCount),
    'civic_plaza'
  );

  // Per-vault animated status ring framing the 14.4x10.4 curb
  const statusRingGeom = trackGeom(
    mergeStaticGeometries([
      { geom: new THREE.BoxGeometry(15.0, 0.06, 0.14), pos: [0, 0.25, -5.45] },
      { geom: new THREE.BoxGeometry(15.0, 0.06, 0.14), pos: [0, 0.25, 5.45] },
      { geom: new THREE.BoxGeometry(0.14, 0.06, 10.9), pos: [-7.45, 0.25, 0] },
      { geom: new THREE.BoxGeometry(0.14, 0.06, 10.9), pos: [7.45, 0.25, 0] },
    ])
  );
  const plazaVaultRingMats = [];

  for (let i = 0; i < vaultCount; i++) {
    const vp = vaults[i];
    SCRATCH_DUMMY.position.set(vp.x, 0, vp.z);
    SCRATCH_DUMMY.rotation.set(0, 0, 0);
    SCRATCH_DUMMY.scale.set(1, 1, 1);
    SCRATCH_DUMMY.updateMatrix();

    apronInst.setMatrixAt(i, SCRATCH_DUMMY.matrix);
    curbInst.setMatrixAt(i, SCRATCH_DUMMY.matrix);
    oculusInst.setMatrixAt(i, SCRATCH_DUMMY.matrix);
    pergolaPostsInst.setMatrixAt(i, SCRATCH_DUMMY.matrix);
    pergolaSlatsInst.setMatrixAt(i, SCRATCH_DUMMY.matrix);
    benchesInst.setMatrixAt(i, SCRATCH_DUMMY.matrix);
    rillInst.setMatrixAt(i, SCRATCH_DUMMY.matrix);
    plazaBollardPostInst.setMatrixAt(i, SCRATCH_DUMMY.matrix);
    plazaBollardLampInst.setMatrixAt(i, SCRATCH_DUMMY.matrix);

    const rMat = trackMat(baseStatusRingMat.clone());
    const rMesh = registerPickable(new THREE.Mesh(statusRingGeom, rMat), 'civic_plaza');
    rMesh.position.set(vp.x, 0, vp.z);
    plazasGroup.add(rMesh);
    plazaVaultRingMats.push(rMat);
  }
  apronInst.instanceMatrix.needsUpdate = true;
  curbInst.instanceMatrix.needsUpdate = true;
  oculusInst.instanceMatrix.needsUpdate = true;
  pergolaPostsInst.instanceMatrix.needsUpdate = true;
  pergolaSlatsInst.instanceMatrix.needsUpdate = true;
  benchesInst.instanceMatrix.needsUpdate = true;
  rillInst.instanceMatrix.needsUpdate = true;
  plazaBollardPostInst.instanceMatrix.needsUpdate = true;
  plazaBollardLampInst.instanceMatrix.needsUpdate = true;

  plazasGroup.add(
    apronInst,
    curbInst,
    oculusInst,
    pergolaPostsInst,
    pergolaSlatsInst,
    benchesInst,
    rillInst,
    plazaBollardPostInst,
    plazaBollardLampInst
  );

  // =========================================================================
  // 3. CIVIC ENERGY CENTRE SUPERBLOCK B10 (ENERGY_CENTRE_POS + BESS_YARD_POS)
  //    Strictly leaves FILTRATION_POS [-45..-27, 4..16] completely open for M5
  // =========================================================================
  const ecPos = layout.ENERGY_CENTRE_POS; // (-36, 0, -7), 18x16
  const ecGroup = new THREE.Group();
  ecGroup.name = 'civic_energy_centre';
  group.add(ecGroup);

  const pvRecords = []; // Collected across Energy Centre, Schools, Civic Hub, and Residential roofs
  const FLAT_PV_TILT = 0.24;
  const FLAT_PV_CLEARANCE = 0.04;
  const FLAT_PV_FRAME_OFFSET = 0.052; // 0.03 panel half-thickness + 0.0192 frame half-thickness + 0.0028 clearance
  function pushFlatPv({ x, roofTopY, z, rotY = 0, w, d, tilt = FLAT_PV_TILT }) {
    const halfDrop = d * 0.5 * Math.sin(tilt) + 0.03 * Math.cos(tilt);
    const py = roofTopY + FLAT_PV_CLEARANCE + halfDrop;
    const localZ = -FLAT_PV_FRAME_OFFSET * Math.sin(tilt);
    const sinR = Math.sin(rotY);
    const cosR = Math.cos(rotY);
    pvRecords.push({
      x,
      y: py,
      z,
      rotX: tilt,
      rotY,
      rotZ: 0,
      w,
      d,
      frameX: x + localZ * sinR,
      frameY: py - FLAT_PV_FRAME_OFFSET * Math.cos(tilt),
      frameZ: z + localZ * cosR,
      frameRotX: tilt,
      frameRotZ: 0,
      frameScaleY: 0.32,
    });
  }

  // 3a. Energy Centre Compound Pad, Pipe-Rack Stub & Control/HX Hall -> 'energy_centre'
  const ecPadGeom = trackGeom(
    mergeStaticGeometries([
      // Compound pad (18x16)
      { geom: new THREE.BoxGeometry(ecPos.width, 0.14, ecPos.depth), pos: [ecPos.x, 0.07, ecPos.z] },
      // Control & HX Hall lower concrete plinth & structural columns
      { geom: new THREE.BoxGeometry(6.8, 1.4, 4.4), pos: [-32.2, 0.84, -7.2] },
      { geom: new THREE.BoxGeometry(7.1, 0.24, 4.7), pos: [-32.2, 3.65, -7.2] },
      // Pipe-rack portal bridging south edge (z = +1.0) toward Filtration Plant (z = +4.0)
      { geom: new THREE.BoxGeometry(0.22, 1.8, 0.22), pos: [-34.2, 1.0, 0.6] },
      { geom: new THREE.BoxGeometry(0.22, 1.8, 0.22), pos: [-31.8, 1.0, 0.6] },
      { geom: new THREE.BoxGeometry(2.8, 0.18, 0.24), pos: [-33.0, 1.9, 0.6] },
    ])
  );
  const ecConcreteMesh = registerPickable(new THREE.Mesh(ecPadGeom, M.ggbsConcrete), 'energy_centre');
  ecConcreteMesh.castShadow = true;
  ecConcreteMesh.receiveShadow = true;
  ecGroup.add(ecConcreteMesh);

  const ecGlazeGeom = trackGeom(new THREE.BoxGeometry(6.5, 2.0, 4.1));
  ecGlazeGeom.translate(-32.2, 2.54, -7.2);
  const ecGlazeMesh = registerPickable(new THREE.Mesh(ecGlazeGeom, M.glazing), 'energy_centre');
  ecGroup.add(ecGlazeMesh);

  const ecHallFinsEntries = [];
  for (let fx = -35.2; fx <= -29.2; fx += 1.2) {
    ecHallFinsEntries.push(
      { geom: new THREE.BoxGeometry(0.10, 2.1, 0.22), pos: [fx, 2.54, -5.05] },
      { geom: new THREE.BoxGeometry(0.10, 2.1, 0.22), pos: [fx, 2.54, -9.35] }
    );
  }
  const ecFinsMesh = registerPickable(
    new THREE.Mesh(trackGeom(mergeStaticGeometries(ecHallFinsEntries)), M.timber),
    'energy_centre'
  );
  ecFinsMesh.castShadow = true;
  ecGroup.add(ecFinsMesh);

  const ecHallRoofGeom = trackGeom(new THREE.BoxGeometry(6.7, 0.14, 4.3));
  ecHallRoofGeom.translate(-32.2, 3.84, -7.2);
  ecGroup.add(registerPickable(new THREE.Mesh(ecHallRoofGeom, M.slatePv), 'energy_centre'));

  pushFlatPv({ x: -33.7, roofTopY: 3.91, z: -7.2, rotY: 0, w: 2.6, d: 3.4 });
  pushFlatPv({ x: -30.7, roofTopY: 3.91, z: -7.2, rotY: 0, w: 2.6, d: 3.4 });

  // 3b. 2,500 m³ Pressurised Stratified Thermal Store (91.4 MWh usable, ΔT=35 K) -> 'thermal_store'
  const tsX = -41.0;
  const tsZ = -10.5;
  const tsShellEntries = [
    // Stepped concrete foundation ring
    { geom: new THREE.CylinderGeometry(2.25, 2.40, 0.28, 28), pos: [tsX, 0.28, tsZ] },
    // Main pressurised tank cylinder (left slightly open in front arc for sight glass)
    { geom: new THREE.CylinderGeometry(1.85, 1.85, 5.20, 28), pos: [tsX, 3.02, tsZ] },
    // Domed top cap & pressure relief manifold
    { geom: new THREE.SphereGeometry(1.85, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), pos: [tsX, 5.62, tsZ], scale: [1, 0.45, 1] },
    { geom: new THREE.CylinderGeometry(0.24, 0.28, 0.55, 12), pos: [tsX, 6.55, tsZ] },
    // Structural circumferential bands
    { geom: new THREE.TorusGeometry(1.89, 0.055, 8, 28), pos: [tsX, 1.8, tsZ], rot: [Math.PI / 2, 0, 0] },
    { geom: new THREE.TorusGeometry(1.89, 0.055, 8, 28), pos: [tsX, 3.5, tsZ], rot: [Math.PI / 2, 0, 0] },
    { geom: new THREE.TorusGeometry(1.89, 0.055, 8, 28), pos: [tsX, 5.2, tsZ], rot: [Math.PI / 2, 0, 0] },
  ];
  const tsShellMesh = registerPickable(
    new THREE.Mesh(trackGeom(mergeStaticGeometries(tsShellEntries)), M.brushedSteel),
    'thermal_store'
  );
  tsShellMesh.castShadow = true;
  tsShellMesh.receiveShadow = true;
  ecGroup.add(tsShellMesh);

  // Sight-glass column facing +X/+Z toward Energy Centre camera
  const sightGlassGeom = trackGeom(new THREE.BoxGeometry(0.55, 4.6, 0.35));
  const sightGlassMesh = registerPickable(new THREE.Mesh(sightGlassGeom, M.glassManifold), 'thermal_store');
  sightGlassMesh.position.set(tsX + 1.38, 3.0, tsZ + 1.25);
  sightGlassMesh.rotation.y = Math.PI * 0.25;
  ecGroup.add(sightGlassMesh);

  const tsHotMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xea580c,
      emissiveIntensity: 0.95,
      roughness: 0.22,
    })
  );
  const tsColdMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      emissive: 0x0369a1,
      emissiveIntensity: 0.45,
      roughness: 0.28,
    })
  );
  const tsColGeom = trackGeom(new THREE.BoxGeometry(0.40, 1.0, 0.22));
  const tsColdCol = registerPickable(new THREE.Mesh(tsColGeom, tsColdMat), 'thermal_store');
  tsColdCol.rotation.y = Math.PI * 0.25;
  const tsHotCol = registerPickable(new THREE.Mesh(tsColGeom, tsHotMat), 'thermal_store');
  tsHotCol.rotation.y = Math.PI * 0.25;

  const tsMeniscusMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.4,
      roughness: 0.18,
    })
  );
  const tsMeniscus = registerPickable(
    new THREE.Mesh(trackGeom(new THREE.TorusGeometry(1.91, 0.065, 8, 28)), tsMeniscusMat),
    'thermal_store'
  );
  tsMeniscus.rotation.x = Math.PI / 2;
  tsMeniscus.position.set(tsX, 3.0, tsZ);
  ecGroup.add(tsColdCol, tsHotCol, tsMeniscus);

  // 3c. 8.0 MW Backup Air-Source HTHP Bank (4 skids x 2 fans = 8 fans) -> 'hthp_bank'
  const hthpBodyEntries = [];
  const hthpHeaderEntries = [];
  const hthpFanPositions = [];
  const hthpFanAngles = new Float32Array(8);
  for (let s = 0; s < 4; s++) {
    const sx = -43.2 + s * 1.95;
    const sz = -2.2;
    hthpBodyEntries.push(
      { geom: new THREE.BoxGeometry(1.55, 1.85, 2.75), pos: [sx, 1.06, sz] },
      { geom: new THREE.CylinderGeometry(0.55, 0.60, 0.28, 14), pos: [sx, 2.08, sz - 0.68] },
      { geom: new THREE.CylinderGeometry(0.55, 0.60, 0.28, 14), pos: [sx, 2.08, sz + 0.68] }
    );
    hthpHeaderEntries.push({ geom: new THREE.CylinderGeometry(0.14, 0.14, 1.8, 10), pos: [sx, 0.85, sz + 1.55], rot: [0, 0, Math.PI / 2] });
    hthpFanPositions.push({ x: sx, y: 2.15, z: sz - 0.68 }, { x: sx, y: 2.15, z: sz + 0.68 });
  }
  const hthpSkidsMesh = registerPickable(
    new THREE.Mesh(trackGeom(mergeStaticGeometries(hthpBodyEntries)), M.brushedSteel),
    'hthp_bank'
  );
  hthpSkidsMesh.castShadow = true;
  hthpSkidsMesh.receiveShadow = true;
  ecGroup.add(hthpSkidsMesh);

  const hthpCopperMesh = registerPickable(
    new THREE.Mesh(trackGeom(mergeStaticGeometries(hthpHeaderEntries)), M.copper),
    'hthp_bank'
  );
  ecGroup.add(hthpCopperMesh);

  const fanBladeGeom = trackGeom(
    mergeStaticGeometries([
      { geom: new THREE.BoxGeometry(0.92, 0.04, 0.16), pos: [0, 0, 0] },
      { geom: new THREE.BoxGeometry(0.16, 0.04, 0.92), pos: [0, 0, 0] },
      { geom: new THREE.CylinderGeometry(0.14, 0.14, 0.08, 10), pos: [0, 0, 0] },
    ])
  );
  const hthpFansInst = registerPickable(new THREE.InstancedMesh(fanBladeGeom, darkMetalMat, 8), 'hthp_bank');
  ecGroup.add(hthpFansInst);

  const hthpBeaconMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    })
  );
  const hthpBeacon = registerPickable(
    new THREE.Mesh(trackGeom(new THREE.CylinderGeometry(0.16, 0.16, 0.45, 12)), hthpBeaconMat),
    'hthp_bank'
  );
  hthpBeacon.position.set(-37.35, 2.20, -2.2);
  ecGroup.add(hthpBeacon);

  // 3d. 0.4 MW PFAS-Free Micro-ORC Skid -> 'micro_orc'
  const orcX = -32.2;
  const orcZ = -2.0;
  const orcBodyGeom = trackGeom(
    mergeStaticGeometries([
      { geom: new THREE.BoxGeometry(4.2, 0.22, 2.1), pos: [orcX, 0.25, orcZ] },
      { geom: new THREE.CylinderGeometry(0.56, 0.56, 2.8, 16), pos: [orcX - 0.5, 1.05, orcZ - 0.45], rot: [0, 0, Math.PI / 2] },
      { geom: new THREE.BoxGeometry(1.5, 1.3, 1.6), pos: [orcX + 1.1, 1.01, orcZ + 0.1] },
    ])
  );
  const orcBodyMesh = registerPickable(new THREE.Mesh(orcBodyGeom, M.brushedSteel), 'micro_orc');
  orcBodyMesh.castShadow = true;
  ecGroup.add(orcBodyMesh);

  const orcCopperGeom = trackGeom(new THREE.BoxGeometry(1.4, 0.85, 0.9));
  orcCopperGeom.translate(orcX - 0.6, 0.8, orcZ + 0.48);
  ecGroup.add(registerPickable(new THREE.Mesh(orcCopperGeom, M.copper), 'micro_orc'));

  const orcRotorGeom = trackGeom(
    mergeStaticGeometries([
      { geom: new THREE.CylinderGeometry(0.38, 0.38, 0.14, 14), pos: [0, 0, 0], rot: [Math.PI / 2, 0, 0] },
      { geom: new THREE.BoxGeometry(0.95, 0.10, 0.08), pos: [0, 0, 0.08] },
      { geom: new THREE.BoxGeometry(0.10, 0.95, 0.08), pos: [0, 0, 0.08] },
    ])
  );
  const orcRotor = registerPickable(new THREE.Mesh(orcRotorGeom, M.brushedSteel), 'micro_orc');
  orcRotor.position.set(orcX + 1.88, 1.15, orcZ + 0.1);
  orcRotor.rotation.y = Math.PI * 0.5;
  ecGroup.add(orcRotor);

  const orcRingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 1.0,
      roughness: 0.22,
    })
  );
  const orcRing = registerPickable(
    new THREE.Mesh(trackGeom(new THREE.TorusGeometry(0.50, 0.06, 8, 24)), orcRingMat),
    'micro_orc'
  );
  orcRing.position.set(orcX + 1.86, 1.15, orcZ + 0.1);
  orcRing.rotation.y = Math.PI * 0.5;
  ecGroup.add(orcRing);

  // 3e. N+1 Low-Noise Dry Coolers (5 V-bank bays x 2 fans = 10 fans, zero evaporative rejection) -> 'dry_coolers'
  const dcEntries = [];
  const dcFanPositions = [];
  const dcFanAngles = new Float32Array(10);
  for (let b = 0; b < 5; b++) {
    const bx = -36.5 + b * 2.1;
    const bz = -12.6;
    dcEntries.push(
      { geom: new THREE.BoxGeometry(1.85, 1.55, 2.7), pos: [bx, 0.91, bz] },
      { geom: new THREE.CylinderGeometry(0.52, 0.58, 0.25, 14), pos: [bx, 1.80, bz - 0.65] },
      { geom: new THREE.CylinderGeometry(0.52, 0.58, 0.25, 14), pos: [bx, 1.80, bz + 0.65] }
    );
    dcFanPositions.push({ x: bx, y: 1.86, z: bz - 0.65, bay: b }, { x: bx, y: 1.86, z: bz + 0.65, bay: b });
  }
  const dcMesh = registerPickable(new THREE.Mesh(trackGeom(mergeStaticGeometries(dcEntries)), M.brushedSteel), 'dry_coolers');
  dcMesh.castShadow = true;
  dcMesh.receiveShadow = true;
  ecGroup.add(dcMesh);

  const dcFansInst = registerPickable(new THREE.InstancedMesh(fanBladeGeom, darkMetalMat, 10), 'dry_coolers');
  ecGroup.add(dcFansInst);

  // 3f. 8 MW / 32 MWh LFP BESS Yard at BESS_YARD_POS (-58, 0, 0, 16x24) -> 'bess_yard'
  const bessPos = layout.BESS_YARD_POS;
  const bessGroup = new THREE.Group();
  bessGroup.position.set(bessPos.x, 0, bessPos.z);
  ecGroup.add(bessGroup);

  const bessPadGeom = trackGeom(new THREE.BoxGeometry(14.4, 0.18, 22.0));
  bessPadGeom.translate(0, 0.09, 0);
  const bessPad = registerPickable(new THREE.Mesh(bessPadGeom, M.plazaPaver), 'bess_yard');
  bessPad.receiveShadow = true;
  bessGroup.add(bessPad);

  const curbW = 14.0;
  const curbD = 21.6;
  const bessCurbGeom = trackGeom(
    mergeStaticGeometries([
      { geom: new THREE.BoxGeometry(curbW, 0.22, 0.35), pos: [0, 0.13, -curbD * 0.5] },
      { geom: new THREE.BoxGeometry(curbW, 0.22, 0.35), pos: [0, 0.13, curbD * 0.5] },
      { geom: new THREE.BoxGeometry(0.35, 0.22, curbD), pos: [-curbW * 0.5, 0.13, 0] },
      { geom: new THREE.BoxGeometry(0.35, 0.22, curbD), pos: [curbW * 0.5, 0.13, 0] },
    ])
  );
  bessGroup.add(registerPickable(new THREE.Mesh(bessCurbGeom, M.hazardStripe), 'bess_yard'));

  // Perimeter railing
  const railBarEntries = [];
  const railPostEntries = [];
  const railSegs = [
    { x: 0, z: -10.5, len: 13.6, rotY: 0 },
    { x: 0, z: 10.5, len: 13.6, rotY: 0 },
    { x: -6.8, z: 0, len: 21.0, rotY: Math.PI / 2 },
    { x: 6.8, z: 0, len: 21.0, rotY: Math.PI / 2 },
  ];
  for (let i = 0; i < railSegs.length; i++) {
    const rs = railSegs[i];
    railBarEntries.push(
      { geom: new THREE.BoxGeometry(rs.len, 0.06, 0.06), pos: [rs.x, 0.62, rs.z], rot: [0, rs.rotY, 0] },
      { geom: new THREE.BoxGeometry(rs.len, 0.06, 0.06), pos: [rs.x, 0.96, rs.z], rot: [0, rs.rotY, 0] }
    );
    const posts = Math.max(4, Math.floor(rs.len / 2.4));
    for (let p = 0; p <= posts; p++) {
      const f = -0.5 + p / posts;
      railPostEntries.push({
        geom: new THREE.BoxGeometry(0.08, 0.88, 0.08),
        pos: rs.rotY === 0 ? [rs.x + f * rs.len, 0.62, rs.z] : [rs.x, 0.62, rs.z + f * rs.len],
      });
    }
  }
  bessGroup.add(
    registerPickable(new THREE.Mesh(trackGeom(mergeStaticGeometries(railBarEntries)), M.brushedSteel), 'bess_yard'),
    registerPickable(new THREE.Mesh(trackGeom(mergeStaticGeometries(railPostEntries)), darkMetalMat), 'bess_yard')
  );

  // 8 Containerized LFP Battery Units (2 columns x 4 rows) + MV Switchgear
  const bessTex = createBessContainerTexture(trackTex);
  const bessContainerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: bessTex,
      roughness: 0.44,
      metalness: 0.56,
    })
  );
  const bessContainersInst = registerPickable(
    new THREE.InstancedMesh(trackGeom(new THREE.BoxGeometry(3.4, 1.55, 2.15)), bessContainerMat, 9),
    'bess_yard'
  );
  bessContainersInst.castShadow = true;
  bessContainersInst.receiveShadow = true;

  const bessMetalEntries = [
    // HV Step-Up Transformer
    { geom: new THREE.BoxGeometry(2.8, 1.85, 2.6), pos: [0, 1.10, 7.6] },
  ];
  for (let f = 0; f < 5; f++) {
    bessMetalEntries.push({ geom: new THREE.BoxGeometry(0.10, 1.35, 2.8), pos: [-1.1 + f * 0.55, 1.05, 7.6] });
  }

  const ledGeom = trackGeom(new THREE.BoxGeometry(0.08, 0.11, 1.28));
  const bessBarMats = [];
  const bessBarInsts = [];
  for (let tier = 0; tier < 5; tier++) {
    const bMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x10b981,
        emissiveIntensity: 1.1,
        roughness: 0.22,
      })
    );
    bessBarMats.push(bMat);
    const bi = registerPickable(new THREE.InstancedMesh(ledGeom, bMat, 8), 'bess_yard');
    bessBarInsts.push(bi);
    bessGroup.add(bi);
  }

  let bIdx = 0;
  for (let col = 0; col < 2; col++) {
    for (let row = 0; row < 4; row++) {
      const cx = col === 0 ? -3.1 : 3.1;
      const cz = -7.2 + row * 3.45;
      SCRATCH_DUMMY.rotation.set(0, 0, 0);
      SCRATCH_DUMMY.scale.set(1, 1, 1);
      SCRATCH_DUMMY.position.set(cx, 0.96, cz);
      SCRATCH_DUMMY.updateMatrix();
      bessContainersInst.setMatrixAt(bIdx, SCRATCH_DUMMY.matrix);

      bessMetalEntries.push({
        geom: new THREE.BoxGeometry(2.1, 0.24, 1.3),
        pos: [cx, 1.85, cz],
      });

      const faceX = col === 0 ? cx + 1.74 : cx - 1.74;
      for (let tier = 0; tier < 5; tier++) {
        SCRATCH_DUMMY.position.set(faceX, 0.50 + tier * 0.21, cz);
        SCRATCH_DUMMY.updateMatrix();
        bessBarInsts[tier].setMatrixAt(bIdx, SCRATCH_DUMMY.matrix);
      }
      bIdx++;
    }
  }
  // 9th instance: MV Switchgear cabin
  SCRATCH_DUMMY.position.set(-3.4, 0.92, 7.6);
  SCRATCH_DUMMY.scale.set(0.76, 0.92, 1.1);
  SCRATCH_DUMMY.updateMatrix();
  bessContainersInst.setMatrixAt(8, SCRATCH_DUMMY.matrix);
  bessContainersInst.instanceMatrix.needsUpdate = true;
  bessGroup.add(bessContainersInst);

  for (let tier = 0; tier < 5; tier++) {
    bessBarInsts[tier].instanceMatrix.needsUpdate = true;
  }
  const bessMetalMesh = registerPickable(
    new THREE.Mesh(trackGeom(mergeStaticGeometries(bessMetalEntries)), M.brushedSteel),
    'bess_yard'
  );
  bessMetalMesh.castShadow = true;
  bessGroup.add(bessMetalMesh);

  const bushingEntries = [];
  for (let i = 0; i < 3; i++) {
    bushingEntries.push({ geom: new THREE.CylinderGeometry(0.11, 0.16, 0.62, 10), pos: [-0.7 + i * 0.7, 2.34, 7.6] });
  }
  bessGroup.add(registerPickable(new THREE.Mesh(trackGeom(mergeStaticGeometries(bushingEntries)), laneMarkMat), 'bess_yard'));

  // =========================================================================
  // 4. DIRECT HEAT BUYERS (B11) & CIVIC HUB / NORTH & SOUTH SCHOOLS
  // =========================================================================
  // 4a. B11 East Commercial & Civic Hub Zone (x in [8.5..20.5], outside Vault 3 exclusion [-15..7, -7..11])
  const dhbPos = { x: 14.5, z: 8.5 }; // Footprint [9.2..19.8, 4.2..12.8]
  const dhbConcreteGeom = trackGeom(
    mergeStaticGeometries([
      { geom: new THREE.BoxGeometry(10.2, 0.16, 8.2), pos: [dhbPos.x, 0.08, dhbPos.z] },
      { geom: new THREE.BoxGeometry(5.6, 2.4, 4.2), pos: [dhbPos.x + 1.6, 1.36, dhbPos.z - 1.4] },
      // EN 253 Offtake Metering Skid facing Vault 3
      { geom: new THREE.BoxGeometry(1.8, 1.1, 2.4), pos: [dhbPos.x - 3.6, 0.71, dhbPos.z] },
    ])
  );
  const dhbConcreteMesh = registerPickable(new THREE.Mesh(dhbConcreteGeom, M.ggbsConcrete), 'direct_heat_buyers');
  dhbConcreteMesh.castShadow = true;
  dhbConcreteMesh.receiveShadow = true;
  group.add(dhbConcreteMesh);

  // Commercial Glass Greenhouse + Leisure Pool Hall (strictly disjoint footprints)
  const dhbGlassGeom = trackGeom(
    mergeStaticGeometries([
      { geom: new THREE.BoxGeometry(4.4, 1.9, 2.8), pos: [dhbPos.x + 2.2, 1.12, dhbPos.z + 2.3] },
      { geom: new THREE.BoxGeometry(4.0, 0.45, 2.4), pos: [dhbPos.x - 2.4, 0.39, dhbPos.z + 2.5] },
    ])
  );
  group.add(registerPickable(new THREE.Mesh(dhbGlassGeom, M.glazing), 'direct_heat_buyers'));

  const dhbPipeGeom = trackGeom(
    mergeStaticGeometries([
      { geom: new THREE.CylinderGeometry(0.14, 0.14, 2.6, 10), pos: [dhbPos.x - 2.3, 0.85, dhbPos.z - 0.5], rot: [0, 0, Math.PI / 2] },
      { geom: new THREE.CylinderGeometry(0.14, 0.14, 2.6, 10), pos: [dhbPos.x - 2.3, 0.85, dhbPos.z + 0.5], rot: [0, 0, Math.PI / 2] },
    ])
  );
  group.add(registerPickable(new THREE.Mesh(dhbPipeGeom, M.pipeSupplyAmber), 'direct_heat_buyers'));

  const dhbPulseMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.0,
      roughness: 0.25,
    })
  );
  const dhbPulseRing = registerPickable(
    new THREE.Mesh(trackGeom(new THREE.TorusGeometry(0.85, 0.08, 8, 24)), dhbPulseMat),
    'direct_heat_buyers'
  );
  dhbPulseRing.rotation.x = Math.PI / 2;
  dhbPulseRing.position.set(dhbPos.x - 3.6, 1.35, dhbPos.z);
  group.add(dhbPulseRing);

  // 4b. Civic Hub Health Centre (B11) + North School (B02) + South School (B21) -> 'civic_hub'
  const civicFacadeTex = createFacadeTextureSet(
    {
      cols: 6,
      rows: 3,
      wallBase: '#cbd5e1',
      spandrel: '#785a40',
      finColor: '#475569',
      glassTop: '#38bdf8',
      glassBot: '#1e3a5f',
      litChance: 0.68,
      seed: 55,
      groundRetail: true,
      balconyLines: true,
    },
    trackTex
  );
  const civicFacadeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: civicFacadeTex.map,
      emissive: new THREE.Color(0xffcf88),
      emissiveMap: civicFacadeTex.emissiveMap,
      emissiveIntensity: 0.08,
      roughnessMap: civicFacadeTex.roughnessMap,
      roughness: 0.86,
      metalness: 0.16,
    })
  );

  const chPaverEntries = [];
  const chWallEntries = [];
  const chTimberEntries = [];
  const chRoofEntries = [];
  const chSedumEntries = [];
  const chCourtEntries = [];

  // B11 Health & Community Innovation Centre at (14.5, -2.5)
  chPaverEntries.push({ geom: new THREE.BoxGeometry(10.0, 0.14, 7.6), pos: [14.5, 0.07, -2.5] });
  chWallEntries.push(
    { geom: new THREE.BoxGeometry(8.2, 3.0, 3.2), pos: [14.5, 1.64, -4.0] },
    { geom: new THREE.BoxGeometry(3.4, 2.2, 3.6), pos: [16.9, 1.24, -0.8] }
  );
  chTimberEntries.push({ geom: new THREE.BoxGeometry(4.2, 2.4, 0.25), pos: [14.5, 1.4, -2.3] });
  chRoofEntries.push(
    { geom: new THREE.BoxGeometry(8.4, 0.16, 3.4), pos: [14.5, 3.22, -4.0] },
    { geom: new THREE.BoxGeometry(3.6, 0.16, 3.8), pos: [16.9, 2.42, -0.8] }
  );
  chSedumEntries.push({ geom: new THREE.BoxGeometry(3.2, 0.12, 3.4), pos: [16.9, 2.54, -0.8] });
  pushFlatPv({ x: 12.6, roofTopY: 3.30, z: -4.0, rotY: 0, w: 3.2, d: 2.5 });
  pushFlatPv({ x: 16.4, roofTopY: 3.30, z: -4.0, rotY: 0, w: 3.2, d: 2.5 });

  // North & South Schools at layout.SCHOOL_POSITIONS
  for (let si = 0; si < layout.SCHOOL_POSITIONS.length; si++) {
    const sc = layout.SCHOOL_POSITIONS[si];
    chPaverEntries.push({ geom: new THREE.BoxGeometry(sc.width - 0.8, 0.14, sc.depth - 0.8), pos: [sc.x, 0.07, sc.z] });
    // L-shaped 3-storey Passive House school wings
    const wingW = sc.width * 0.62;
    const wingD = 4.2;
    chWallEntries.push(
      { geom: new THREE.BoxGeometry(wingW, 3.1, wingD), pos: [sc.x - sc.width * 0.14, 1.69, sc.z - sc.depth * 0.24] },
      { geom: new THREE.BoxGeometry(4.4, 2.7, sc.depth * 0.45), pos: [sc.x - sc.width * 0.30, 1.49, sc.z + sc.depth * 0.16] }
    );
    chTimberEntries.push(
      { geom: new THREE.BoxGeometry(wingW * 0.85, 0.28, 0.35), pos: [sc.x - sc.width * 0.14, 2.2, sc.z - sc.depth * 0.24 + wingD * 0.5 + 0.15] }
    );
    chRoofEntries.push(
      { geom: new THREE.BoxGeometry(wingW + 0.3, 0.18, wingD + 0.3), pos: [sc.x - sc.width * 0.14, 3.32, sc.z - sc.depth * 0.24] },
      { geom: new THREE.BoxGeometry(4.7, 0.18, sc.depth * 0.45 + 0.3), pos: [sc.x - sc.width * 0.30, 2.92, sc.z + sc.depth * 0.16] }
    );
    chSedumEntries.push({
      geom: new THREE.BoxGeometry(4.1, 0.12, sc.depth * 0.40),
      pos: [sc.x - sc.width * 0.30, 3.05, sc.z + sc.depth * 0.16],
    });
    // Sports pitch in east/south courtyard
    chCourtEntries.push({
      geom: new THREE.BoxGeometry(sc.width * 0.36, 0.06, sc.depth * 0.52),
      pos: [sc.x + sc.width * 0.24, 0.16, sc.z + sc.depth * 0.12],
    });
    // Inert Rooftop PV on main school wing
    pushFlatPv({ x: sc.x - sc.width * 0.27, roofTopY: 3.41, z: sc.z - sc.depth * 0.24, rotY: 0, w: wingW * 0.38, d: wingD * 0.72 });
    pushFlatPv({ x: sc.x - sc.width * 0.01, roofTopY: 3.41, z: sc.z - sc.depth * 0.24, rotY: 0, w: wingW * 0.38, d: wingD * 0.72 });
  }

  // Park Pavilion in B12 District Park (tagged civic_hub)
  const pk = layout.PARK_BOUNDS;
  chPaverEntries.push({ geom: new THREE.BoxGeometry(5.6, 0.16, 4.4), pos: [pk.x - 6.0, 0.08, pk.z - 2.0] });
  chTimberEntries.push(
    { geom: new THREE.BoxGeometry(4.2, 2.2, 3.0), pos: [pk.x - 6.0, 1.26, pk.z - 2.0] }
  );
  chRoofEntries.push({ geom: new THREE.BoxGeometry(5.2, 0.20, 4.0), pos: [pk.x - 6.0, 2.46, pk.z - 2.0] });
  pushFlatPv({ x: pk.x - 6.0, roofTopY: 2.56, z: pk.z - 2.0, rotY: 0, w: 3.8, d: 2.8 });

  const chPaverMesh = registerPickable(new THREE.Mesh(trackGeom(mergeStaticGeometries(chPaverEntries)), M.plazaPaver), 'civic_hub');
  chPaverMesh.receiveShadow = true;
  const chWallMesh = registerPickable(new THREE.Mesh(trackGeom(mergeStaticGeometries(chWallEntries)), civicFacadeMat), 'civic_hub');
  chWallMesh.castShadow = true;
  chWallMesh.receiveShadow = true;
  const chTimberMesh = registerPickable(new THREE.Mesh(trackGeom(mergeStaticGeometries(chTimberEntries)), M.timber), 'civic_hub');
  chTimberMesh.castShadow = true;
  const chRoofMesh = registerPickable(new THREE.Mesh(trackGeom(mergeStaticGeometries(chRoofEntries)), M.slatePv), 'civic_hub');
  const chSedumMesh = registerPickable(new THREE.Mesh(trackGeom(mergeStaticGeometries(chSedumEntries)), M.sedumRoof), 'civic_hub');
  const chCourtMesh = registerPickable(new THREE.Mesh(trackGeom(mergeStaticGeometries(chCourtEntries)), sportsCourtMat), 'civic_hub');
  group.add(chPaverMesh, chWallMesh, chTimberMesh, chRoofMesh, chSedumMesh, chCourtMesh);

  // =========================================================================
  // 5. DISTRICT PARK (B12), POCKET PARKS, RETENTION PONDS & MULTI-TIER TREES
  // =========================================================================
  const lawnEntries = [{ geom: new THREE.BoxGeometry(pk.width, 0.08, pk.depth), pos: [pk.x, 0.04, pk.z] }];
  const parkPathEntries = [
    { geom: new THREE.BoxGeometry(40.0, 0.09, 1.4), pos: [pk.x, 0.052, pk.z] },
    { geom: new THREE.BoxGeometry(1.4, 0.09, 30.0), pos: [pk.x - 6.0, 0.052, pk.z] },
    { geom: new THREE.BoxGeometry(22.0, 0.09, 1.1), pos: [pk.x + 6.0, 0.052, pk.z + 6.5], rot: [0, 0.24, 0] },
    { geom: new THREE.BoxGeometry(22.0, 0.09, 1.1), pos: [pk.x + 6.0, 0.052, pk.z - 6.5], rot: [0, -0.22, 0] },
  ];

  // Sculpted earth berms (reused vault excavation soil) along East & South edges of B12 (away from Hero camera corridors!)
  const bermEntries = [
    { geom: new THREE.CylinderGeometry(3.2, 5.2, 1.1, 16), pos: [pk.x + 14.5, 0.55, pk.z - 2.0], scale: [1.0, 1.0, 1.9] },
    { geom: new THREE.CylinderGeometry(2.8, 4.6, 0.9, 16), pos: [pk.x - 14.0, 0.45, pk.z + 10.0], scale: [1.5, 1.0, 1.0] },
  ];

  // 6 Pocket Parks inside residential superblocks (reserved before building placement)
  const pocketParks = [
    { id: 'pp_b00', x: -63.0, z: -38.0, w: 4.2, d: 4.0 },
    { id: 'pp_b01', x: -15.5, z: -38.0, w: 4.2, d: 4.0 },
    { id: 'pp_b02', x: 35.0, z: -42.0, w: 4.2, d: 4.0 },
    { id: 'pp_b20', x: -63.0, z: 38.0, w: 4.2, d: 4.0 },
    { id: 'pp_b21', x: -18.0, z: 38.0, w: 3.4, d: 4.0 },
    { id: 'pp_b22', x: 30.5, z: 38.0, w: 3.6, d: 4.0 },
  ];
  const ppBenchEntries = [];
  const ppBenchAABBs = [];
  for (let i = 0; i < pocketParks.length; i++) {
    const pp = pocketParks[i];
    lawnEntries.push({ geom: new THREE.BoxGeometry(pp.w, 0.08, pp.d), pos: [pp.x, 0.04, pp.z] });
    parkPathEntries.push({ geom: new THREE.BoxGeometry(pp.w * 0.88, 0.09, 0.75), pos: [pp.x, 0.052, pp.z] });
    const b0x = pp.x - 0.8;
    const b0z = pp.z - 0.75;
    const b1x = pp.x + 0.8;
    const b1z = pp.z + 0.75;
    ppBenchEntries.push(
      { geom: new THREE.BoxGeometry(1.1, 0.22, 0.34), pos: [b0x, 0.20, b0z] },
      { geom: new THREE.BoxGeometry(1.1, 0.22, 0.34), pos: [b1x, 0.20, b1z] }
    );
    ppBenchAABBs.push(
      { minX: b0x - 0.55, maxX: b0x + 0.55, minZ: b0z - 0.17, maxZ: b0z + 0.17 },
      { minX: b1x - 0.55, maxX: b1x + 0.55, minZ: b1z - 0.17, maxZ: b1z + 0.17 }
    );
  }

  const lawnMesh = new THREE.Mesh(trackGeom(mergeStaticGeometries(lawnEntries)), M.parkGrass);
  lawnMesh.receiveShadow = true;
  const parkPathMesh = new THREE.Mesh(trackGeom(mergeStaticGeometries(parkPathEntries)), M.plazaPaver);
  parkPathMesh.receiveShadow = true;
  const bermMesh = new THREE.Mesh(trackGeom(mergeStaticGeometries(bermEntries)), M.parkGrass);
  bermMesh.receiveShadow = true;
  bermMesh.castShadow = true;
  const ppBenchesMesh = new THREE.Mesh(trackGeom(mergeStaticGeometries(ppBenchEntries)), M.timber);
  group.add(lawnMesh, parkPathMesh, bermMesh, ppBenchesMesh);

  // 3 Stormwater Retention Ponds in B12 District Park
  const pondSpecs = [
    { x: pk.x + 2.5, z: pk.z - 6.5, rx: 4.6, rz: 2.6, rot: 0.18 },
    { x: pk.x + 6.0, z: pk.z + 0.5, rx: 5.4, rz: 3.1, rot: -0.14 },
    { x: pk.x - 1.5, z: pk.z + 7.5, rx: 4.2, rz: 2.5, rot: 0.22 },
  ];
  const pondBankInst = new THREE.InstancedMesh(trackGeom(new THREE.CylinderGeometry(1, 1.08, 0.07, 20)), M.ggbsConcrete, pondSpecs.length);
  const pondWaterInst = new THREE.InstancedMesh(trackGeom(new THREE.CylinderGeometry(1, 1, 0.07, 20)), waterReflectMat, pondSpecs.length);
  for (let i = 0; i < pondSpecs.length; i++) {
    const ps = pondSpecs[i];
    SCRATCH_DUMMY.rotation.set(0, ps.rot, 0);
    SCRATCH_DUMMY.position.set(ps.x, 0.055, ps.z);
    SCRATCH_DUMMY.scale.set(ps.rx + 0.4, 1, ps.rz + 0.4);
    SCRATCH_DUMMY.updateMatrix();
    pondBankInst.setMatrixAt(i, SCRATCH_DUMMY.matrix);

    SCRATCH_DUMMY.position.set(ps.x, 0.072, ps.z);
    SCRATCH_DUMMY.scale.set(ps.rx, 1, ps.rz);
    SCRATCH_DUMMY.updateMatrix();
    pondWaterInst.setMatrixAt(i, SCRATCH_DUMMY.matrix);
  }
  pondBankInst.instanceMatrix.needsUpdate = true;
  pondWaterInst.instanceMatrix.needsUpdate = true;
  group.add(pondBankInst, pondWaterInst);

  function isInParkPondOrPavilion(x, z) {
    if (Math.abs(x - (pk.x - 6.0)) < 3.6 && Math.abs(z - (pk.z - 2.0)) < 3.0) return true;
    for (let i = 0; i < pondSpecs.length; i++) {
      const ps = pondSpecs[i];
      if (((x - ps.x) / (ps.rx + 1.0)) ** 2 + ((z - ps.z) / (ps.rz + 1.0)) ** 2 < 1.0) return true;
    }
    return false;
  }

  function isInHeroCameraCorridor(x, z) {
    // Keep Hero Apartment (+Z) camera corridor [31..44, -22..-8] clear of tall trees/buildings
    if (x >= 30.5 && x <= 44.0 && z >= -22.5 && z <= -7.5) return true;
    // Keep Hero House (-Z) camera corridor [53..65, 11..22.5] clear of tall trees/buildings
    if (x >= 53.0 && x <= 65.5 && z >= 11.0 && z <= 22.5) return true;
    return false;
  }

  // =========================================================================
  // 6. DETERMINISTIC 3,093 RESIDENTIAL BUILDINGS (3,095 WITH 2 M4 HEROES)
  // =========================================================================
  // Reserved non-residential footprints inside residential superblocks
  const reservedRects = [
    // B11 commercial & civic hub
    { minX: 9.0, maxX: 20.5, minZ: 3.8, maxZ: 13.2 }, // Direct Heat Buyers
    { minX: 9.2, maxX: 20.2, minZ: -7.0, maxZ: 1.8 }, // Civic Hub Health Centre
    // Pocket parks
    ...pocketParks.map((pp) => ({
      minX: pp.x - pp.w * 0.5 - 0.35,
      maxX: pp.x + pp.w * 0.5 + 0.35,
      minZ: pp.z - pp.d * 0.5 - 0.35,
      maxZ: pp.z + pp.d * 0.5 + 0.35,
    })),
  ];

  // All 13 exclusion zones padded by 0.40 for guaranteed full-AABB clearance
  const paddedExclusions = layout.EXCLUSION_ZONES.map((ez) => ({
    minX: ez.minX - 0.40,
    maxX: ez.maxX + 0.40,
    minZ: ez.minZ - 0.40,
    maxZ: ez.maxZ + 0.40,
  }));

  const placedAABBs = []; // { minX, maxX, minZ, maxZ }

  function canPlaceBuilding(cx, cz, w, d, rotY, blockBounds, gap = 0.28) {
    const cosR = Math.abs(Math.cos(rotY));
    const sinR = Math.abs(Math.sin(rotY));
    const hx = w * 0.5 * cosR + d * 0.5 * sinR;
    const hz = w * 0.5 * sinR + d * 0.5 * cosR;

    const minX = cx - hx;
    const maxX = cx + hx;
    const minZ = cz - hz;
    const maxZ = cz + hz;

    // 1. Inside assigned superblock with >= 0.65 setback from avenues/perimeter
    const inset = 0.65;
    if (
      minX < blockBounds.minX + inset ||
      maxX > blockBounds.maxX - inset ||
      minZ < blockBounds.minZ + inset ||
      maxZ > blockBounds.maxZ - inset
    ) {
      return false;
    }

    // 2. Explicit 5-point layout.isPointExcluded(px, pz, 0.35) check (center + 4 rotated corners)
    if (layout.isPointExcluded(cx, cz, 0.35)) return false;
    const cR = Math.cos(rotY);
    const sR = Math.sin(rotY);
    const hw = w * 0.5;
    const hd = d * 0.5;
    for (let sx = -1; sx <= 1; sx += 2) {
      for (let sz = -1; sz <= 1; sz += 2) {
        const lx = sx * hw;
        const lz = sz * hd;
        const px = cx + lx * cR + lz * sR;
        const pz = cz - lx * sR + lz * cR;
        if (layout.isPointExcluded(px, pz, 0.35)) return false;
      }
    }

    // 3. Full AABB check against all 13 EXCLUSION_ZONES
    for (let i = 0; i < paddedExclusions.length; i++) {
      const ez = paddedExclusions[i];
      if (aabbIntersects(minX, maxX, minZ, maxZ, ez.minX, ez.maxX, ez.minZ, ez.maxZ)) {
        return false;
      }
    }

    // 4. Reserved pocket parks & B11 civic/commercial footprints
    for (let i = 0; i < reservedRects.length; i++) {
      const rr = reservedRects[i];
      if (aabbIntersects(minX, maxX, minZ, maxZ, rr.minX, rr.maxX, rr.minZ, rr.maxZ)) {
        return false;
      }
    }

    // 5. Disjointness against already placed residential buildings
    for (let i = 0; i < placedAABBs.length; i++) {
      const pb = placedAABBs[i];
      if (aabbIntersects(minX - gap, maxX + gap, minZ - gap, maxZ + gap, pb.minX, pb.maxX, pb.minZ, pb.maxZ)) {
        return false;
      }
    }

    return true;
  }

  function commitBuilding(list, cx, cz, w, d, rotY, blockId) {
    const cosR = Math.abs(Math.cos(rotY));
    const sinR = Math.abs(Math.sin(rotY));
    const hx = w * 0.5 * cosR + d * 0.5 * sinR;
    const hz = w * 0.5 * sinR + d * 0.5 * cosR;
    placedAABBs.push({ minX: cx - hx, maxX: cx + hx, minZ: cz - hz, maxZ: cz + hz });
    list.push({ x: cx, z: cz, rotY, blockId });
  }

  // Exact building targets (M3 = 3,093; +2 M4 Heroes = 3,095 total / 7,500 dwellings / 20,000 residents)
  const TARGET_MID = 54;
  const TARGET_LOW = 40;
  const TARGET_TOWN = 2100;
  const TARGET_DETACHED = 899;

  const midRisePts = [];
  const lowRisePts = [];
  const townhousePts = [];
  const detachedPts = [];

  // Helper to scan a superblock strip with given grid step & rotation
  function fillTypologyInBlock(list, targetCount, blockId, w, d, stepX, stepZ, rotY, gap, zoneFilter = null) {
    const blk = blockMap.get(blockId);
    if (!blk || list.length >= targetCount) return;
    const b = blk.bounds;
    for (let x = b.minX + 1.0 + w * 0.5; x <= b.maxX - 1.0 - w * 0.5; x += stepX) {
      for (let z = b.minZ + 1.0 + d * 0.5; z <= b.maxZ - 1.0 - d * 0.5; z += stepZ) {
        if (list.length >= targetCount) return;
        if (zoneFilter && !zoneFilter(x, z)) continue;
        if (canPlaceBuilding(x, z, w, d, rotY, b, gap)) {
          commitBuilding(list, x, z, w, d, rotY, blockId);
        }
      }
    }
  }

  // 6a. Mid-Rise Apartments (54 blocks, 5-7 fl., w=2.5, d=1.35): perimeter & plaza-framing bands
  const midQuotas = [
    ['B00', 10],
    ['B01', 10],
    ['B02', 7],
    ['B11', 6],
    ['B20', 10],
    ['B21', 6],
    ['B22', 5],
  ];
  let midGoal = 0;
  for (let q = 0; q < midQuotas.length; q++) {
    const [bId, cnt] = midQuotas[q];
    midGoal += cnt;
    const blk = blockMap.get(bId);
    const b = blk.bounds;
    // Try along North/South/West/East edges of the block first
    for (let x = b.minX + 2.2; x <= b.maxX - 2.2 && midRisePts.length < midGoal; x += 3.4) {
      for (const z of [b.minZ + 1.6, b.maxZ - 1.6]) {
        if (midRisePts.length >= midGoal) break;
        if (canPlaceBuilding(x, z, 2.5, 1.35, 0, b, 0.45)) {
          commitBuilding(midRisePts, x, z, 2.5, 1.35, 0, bId);
        }
      }
    }
    for (let z = b.minZ + 3.2; z <= b.maxZ - 3.2 && midRisePts.length < midGoal; z += 3.4) {
      for (const x of [b.minX + 1.6, b.maxX - 1.6]) {
        if (midRisePts.length >= midGoal) break;
        if (canPlaceBuilding(x, z, 2.5, 1.35, Math.PI / 2, b, 0.45)) {
          commitBuilding(midRisePts, x, z, 2.5, 1.35, Math.PI / 2, bId);
        }
      }
    }
  }
  for (let q = 0; q < midQuotas.length && midRisePts.length < TARGET_MID; q++) {
    fillTypologyInBlock(midRisePts, TARGET_MID, midQuotas[q][0], 2.5, 1.35, 3.2, 2.4, 0, 0.40);
  }

  // 6b. Low-Rise Apartments (40 blocks, 3-4 fl., w=1.95, d=1.15)
  const lowQuotas = [
    ['B00', 8],
    ['B01', 8],
    ['B02', 6],
    ['B20', 8],
    ['B21', 5],
    ['B22', 5],
  ];
  let lowGoal = 0;
  for (let q = 0; q < lowQuotas.length; q++) {
    const [bId, cnt] = lowQuotas[q];
    lowGoal += cnt;
    fillTypologyInBlock(lowRisePts, lowGoal, bId, 1.95, 1.15, 2.8, 2.4, 0, 0.35);
  }
  for (let q = 0; q < lowQuotas.length && lowRisePts.length < TARGET_LOW; q++) {
    fillTypologyInBlock(lowRisePts, TARGET_LOW, lowQuotas[q][0], 1.95, 1.15, 2.4, 2.0, 0, 0.30);
  }

  // 6c. Townhouses (2,100 terraced units, 2-3 fl., w=0.52, d=0.86, pitchX=0.54, rowPitchZ=1.62)
  // Terrace rows run E-W (rotY = 0) with 0.02 party-wall shadow gap and 0.76 pedestrian mews/garden gap between opposing rows.
  const townBlocks = ['B00', 'B01', 'B02', 'B20', 'B21', 'B22', 'B11'];
  const townTargets = [380, 380, 290, 380, 310, 320, 40];
  let townCum = 0;
  for (let tb = 0; tb < townBlocks.length; tb++) {
    const bId = townBlocks[tb];
    townCum = Math.min(TARGET_TOWN, townCum + townTargets[tb]);
    const blk = blockMap.get(bId);
    const b = blk.bounds;
    // Place in left half & interior strips of each residential block, leaving space for detached homes
    for (let z = b.minZ + 1.15; z <= b.maxZ - 1.15 && townhousePts.length < townCum; z += 1.62) {
      for (let x = b.minX + 0.95; x <= b.maxX - 0.95 && townhousePts.length < townCum; x += 0.54) {
        // Leave East/South portion of B00, B01, B20, B22, B02, B21 partly open for detached houses on first pass
        if (bId !== 'B11' && x > b.maxX - 10.5 && z > b.minZ + 9.0) continue;
        if (canPlaceBuilding(x, z, 0.52, 0.86, 0, b, 0.015)) {
          commitBuilding(townhousePts, x, z, 0.52, 0.86, 0, bId);
        }
      }
    }
  }
  // Pass 2: Fill any remaining townhouse quota across all residential blocks
  for (let tb = 0; tb < townBlocks.length && townhousePts.length < TARGET_TOWN; tb++) {
    const bId = townBlocks[tb];
    const blk = blockMap.get(bId);
    const b = blk.bounds;
    for (let z = b.minZ + 1.10; z <= b.maxZ - 1.10 && townhousePts.length < TARGET_TOWN; z += 1.56) {
      for (let x = b.minX + 0.92; x <= b.maxX - 0.92 && townhousePts.length < TARGET_TOWN; x += 0.54) {
        if (canPlaceBuilding(x, z, 0.52, 0.86, 0, b, 0.015)) {
          commitBuilding(townhousePts, x, z, 0.52, 0.86, 0, bId);
        }
      }
    }
  }

  // 6d. Detached Houses (899 homes, 2-3 fl., w=0.72, d=0.72, plot pitch=1.02x1.02)
  const detBlocks = ['B22', 'B02', 'B21', 'B00', 'B01', 'B20', 'B11'];
  for (let db = 0; db < detBlocks.length && detachedPts.length < TARGET_DETACHED; db++) {
    fillTypologyInBlock(detachedPts, TARGET_DETACHED, detBlocks[db], 0.72, 0.72, 1.02, 1.02, 0, 0.18);
  }
  // Finer pass if needed
  for (let db = 0; db < detBlocks.length && detachedPts.length < TARGET_DETACHED; db++) {
    fillTypologyInBlock(detachedPts, TARGET_DETACHED, detBlocks[db], 0.70, 0.70, 0.92, 0.92, 0, 0.14);
  }

  // --- Build Facade Materials & InstancedMeshes for the 4 Residential Typologies ---
  const midRiseTex = createFacadeTextureSet(
    { cols: 6, rows: 7, wallBase: '#dfd6c9', spandrel: '#8b6c4e', finColor: '#6d5239', glassTop: '#2c4a70', glassBot: '#14243b', litChance: 0.62, seed: 11 },
    trackTex
  );
  const lowRiseTex = createFacadeTextureSet(
    { cols: 5, rows: 4, wallBase: '#d4dbe0', spandrel: '#7d6552', finColor: '#5c4a3a', glassTop: '#284566', glassBot: '#15253a', litChance: 0.58, seed: 22 },
    trackTex
  );
  const townTex = createFacadeTextureSet(
    { cols: 3, rows: 3, wallBase: '#ccb8a6', spandrel: '#7d5a47', finColor: '#5e4437', glassTop: '#2a405c', glassBot: '#162538', litChance: 0.56, seed: 33, groundRetail: false, balconyLines: false },
    trackTex
  );
  const detachedTex = createFacadeTextureSet(
    { cols: 3, rows: 2, wallBase: '#e4dfd6', spandrel: '#96775a', finColor: '#755c44', glassTop: '#2d4b6e', glassBot: '#182b42', litChance: 0.54, seed: 44, groundRetail: false, balconyLines: false },
    trackTex
  );

  const facadeMaterials = [civicFacadeMat];
  function makeFacadeMaterial(texSet, bumpTex = null) {
    const mat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: texSet.map,
        bumpMap: bumpTex,
        bumpScale: bumpTex ? 0.018 : 0,
        emissive: new THREE.Color(0xffc978),
        emissiveMap: texSet.emissiveMap,
        emissiveIntensity: 0.06,
        roughnessMap: texSet.roughnessMap,
        roughness: 0.90,
        metalness: 0.12,
      })
    );
    facadeMaterials.push(mat);
    return mat;
  }

  const buildingRecords = [];
  const sedumPadRecords = [];
  const roofPalette = [0x64748b, 0x526277, 0x717d8c, 0x4b5563];
  const zoneWeights = CONSTANTS.DC.VAULT_ZONE_WEIGHTS;

  function buildTypology({
    pts,
    w,
    hMin,
    hVar,
    d,
    texSet,
    bumpTex = null,
    paletteHexes,
    addPv = false,
    pvEvery = 1,
    roofStyle = 'parapet',
    addSedum = false,
  }) {
    if (pts.length === 0) return;

    const facadeMat = makeFacadeMaterial(texSet, bumpTex);
    const bodyGeom = trackGeom(new THREE.BoxGeometry(w, 1, d));
    let boxMatOrMats = facadeMat;
    if (roofStyle === 'parapet') {
      // Collapse BoxGeometry's 6 per-face groups into 2 material slots: sides/bottom (0) + flat roof (1)
      const gList = bodyGeom.groups;
      for (let gi = 0; gi < gList.length; gi++) {
        gList[gi].materialIndex = gi === 2 ? 1 : 0;
      }
      boxMatOrMats = [facadeMat, M.ggbsConcrete];
    }
    const mesh = registerPickable(new THREE.InstancedMesh(bodyGeom, boxMatOrMats, pts.length), 'residential_district');
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const baseColors = new Array(pts.length);
    const zoneIndices = new Uint8Array(pts.length);

    let roofDetailMesh = null;
    let roofBaseColors = null;
    if (roofStyle === 'parapet') {
      const parapetGeom = trackGeom(
        mergeStaticGeometries([
          { geom: new THREE.BoxGeometry(w + 0.14, 0.20, d + 0.14), pos: [0, 0.08, 0] },
          { geom: new THREE.BoxGeometry(w * 0.30, 0.52, d * 0.38), pos: [w * 0.24, 0.34, 0] },
        ])
      );
      roofDetailMesh = registerPickable(
        new THREE.InstancedMesh(parapetGeom, M.ggbsConcrete, pts.length),
        'residential_district'
      );
      roofDetailMesh.castShadow = true;
      roofBaseColors = new Array(pts.length);
    } else if (roofStyle === 'pitched') {
      const gableGeom = trackGeom(createGabledRoofGeometry(w, d, 0.56));
      roofDetailMesh = registerPickable(new THREE.InstancedMesh(gableGeom, M.slate, pts.length), 'residential_district');
      roofDetailMesh.castShadow = true;
      roofDetailMesh.receiveShadow = true;
      roofBaseColors = new Array(pts.length);
    }

    for (let idx = 0; idx < pts.length; idx++) {
      const pt = pts[idx];
      const h = hMin + (((idx * 37 + 13) % 100) / 100) * hVar;

      SCRATCH_DUMMY.position.set(pt.x, h * 0.5 + 0.04, pt.z);
      SCRATCH_DUMMY.rotation.set(0, pt.rotY, 0);
      SCRATCH_DUMMY.scale.set(1, h, 1);
      SCRATCH_DUMMY.updateMatrix();
      mesh.setMatrixAt(idx, SCRATCH_DUMMY.matrix);

      const baseCol = new THREE.Color(paletteHexes[idx % paletteHexes.length]);
      mesh.setColorAt(idx, baseCol);
      baseColors[idx] = baseCol;

      let bestZone = 0;
      let bestDist = Infinity;
      for (let v = 0; v < vaultCount; v++) {
        const vp = vaults[v];
        const distSq = (pt.x - vp.x) ** 2 + (pt.z - vp.z) ** 2;
        if (distSq < bestDist) {
          bestDist = distSq;
          bestZone = v;
        }
      }
      zoneIndices[idx] = bestZone;

      const flip = idx % 2 === 0 ? 0 : Math.PI;
      const penthouseDir = flip === 0 ? 1 : -1;

      if (roofStyle === 'parapet') {
        SCRATCH_DUMMY.position.set(pt.x, h + 0.04, pt.z);
        SCRATCH_DUMMY.rotation.set(0, pt.rotY + flip, 0);
        SCRATCH_DUMMY.scale.set(1, 1, 1);
        SCRATCH_DUMMY.updateMatrix();
        roofDetailMesh.setMatrixAt(idx, SCRATCH_DUMMY.matrix);
        const pCol = new THREE.Color(0xcbd5e1);
        roofDetailMesh.setColorAt(idx, pCol);
        roofBaseColors[idx] = pCol;
      } else if (roofStyle === 'pitched') {
        SCRATCH_DUMMY.position.set(pt.x, h + 0.04, pt.z);
        SCRATCH_DUMMY.rotation.set(0, pt.rotY, 0);
        SCRATCH_DUMMY.scale.set(1, 1, 1);
        SCRATCH_DUMMY.updateMatrix();
        roofDetailMesh.setMatrixAt(idx, SCRATCH_DUMMY.matrix);
        const rCol = new THREE.Color(roofPalette[idx % roofPalette.length]);
        roofDetailMesh.setColorAt(idx, rCol);
        roofBaseColors[idx] = rCol;
      }

      // Strict separation: odd parapet blocks get blue-green sedum opposite penthouse; even parapet blocks stay inert PV
      const isSedumBlock = roofStyle === 'parapet' && addSedum && idx % 2 === 1;
      if (isSedumBlock) {
        const cosR = Math.cos(pt.rotY);
        const sinR = Math.sin(pt.rotY);
        const sOff = -penthouseDir * w * 0.20;
        sedumPadRecords.push({
          x: pt.x + sOff * cosR,
          y: h + 0.275,
          z: pt.z - sOff * sinR,
          rotY: pt.rotY,
          w: w * 0.46,
          d: d * 0.72,
        });
      }

      const isPvBlock = addPv && (roofStyle === 'parapet' ? (!addSedum || idx % 2 === 0) && idx % pvEvery === 0 : idx % pvEvery === 0);
      if (isPvBlock) {
        const cosR = Math.cos(pt.rotY);
        const sinR = Math.sin(pt.rotY);
        if (roofStyle === 'parapet') {
          const pvOff = -penthouseDir * w * 0.20;
          pushFlatPv({
            x: pt.x + pvOff * cosR,
            roofTopY: h + 0.22,
            z: pt.z - pvOff * sinR,
            rotY: pt.rotY,
            w: w * 0.46,
            d: d * 0.64,
          });
        } else {
          // Mount pitched-roof PV coplanar onto the +X gable slope (ridge at x=0, eaves at x=+-0.54*w)
          const gableRidgeH = 0.56;
          const halfRun = w * 0.54;
          const slopeLen = Math.hypot(halfRun, gableRidgeH);
          const pitchAngle = Math.atan2(gableRidgeH, halfRun);
          const nx = gableRidgeH / slopeLen;
          const ny = halfRun / slopeLen;
          const midLocalX = halfRun * 0.5;
          const midLocalY = gableRidgeH * 0.5;
          const fLocalX = midLocalX + nx * 0.025;
          const fLocalY = midLocalY + ny * 0.025;
          const pLocalX = midLocalX + nx * 0.068;
          const pLocalY = midLocalY + ny * 0.068;
          const pw = slopeLen * 0.68;
          const pd = d * 0.72;
          pvRecords.push({
            x: pt.x + pLocalX * cosR,
            y: h + 0.04 + pLocalY,
            z: pt.z - pLocalX * sinR,
            rotX: 0,
            rotY: pt.rotY,
            rotZ: -pitchAngle,
            w: pw,
            d: pd,
            frameX: pt.x + fLocalX * cosR,
            frameY: h + 0.04 + fLocalY,
            frameZ: pt.z - fLocalX * sinR,
            frameRotX: 0,
            frameRotZ: -pitchAngle,
            frameScaleY: 0.32,
          });
        }
      }
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    group.add(mesh);
    buildingRecords.push({ mesh, count: pts.length, baseColors, zoneIndices });

    if (roofDetailMesh) {
      roofDetailMesh.instanceMatrix.needsUpdate = true;
      if (roofDetailMesh.instanceColor) roofDetailMesh.instanceColor.needsUpdate = true;
      group.add(roofDetailMesh);
      buildingRecords.push({ mesh: roofDetailMesh, count: pts.length, baseColors: roofBaseColors, zoneIndices });
    }
  }

  buildTypology({
    pts: midRisePts,
    w: 2.5,
    hMin: 4.8,
    hVar: 2.0,
    d: 1.35,
    texSet: midRiseTex,
    bumpTex: T.brickBump || null,
    paletteHexes: [0xf5ede2, 0xeae2d5, 0xe5ebf2, 0xdcd2c4],
    addPv: true,
    pvEvery: 1,
    roofStyle: 'parapet',
    addSedum: true,
  });
  buildTypology({
    pts: lowRisePts,
    w: 1.95,
    hMin: 2.8,
    hVar: 1.15,
    d: 1.15,
    texSet: lowRiseTex,
    bumpTex: T.sandstoneBump || null,
    paletteHexes: [0xeae5dc, 0xe2e8f0, 0xdfd8cc, 0xdce5ee],
    addPv: true,
    pvEvery: 2,
    roofStyle: 'parapet',
    addSedum: true,
  });
  buildTypology({
    pts: townhousePts,
    w: 0.52,
    hMin: 1.95,
    hVar: 0.58,
    d: 0.86,
    texSet: townTex,
    bumpTex: T.brickBump || null,
    paletteHexes: [0xd99e82, 0xc78b70, 0xe6d8c9, 0xd8cbb8, 0xc8d2dc],
    addPv: true,
    pvEvery: 3,
    roofStyle: 'pitched',
    addSedum: false,
  });
  buildTypology({
    pts: detachedPts,
    w: 0.72,
    hMin: 1.60,
    hVar: 0.52,
    d: 0.72,
    texSet: detachedTex,
    bumpTex: T.sandstoneBump || null,
    paletteHexes: [0xf2ece1, 0xe8e2d8, 0xe2e8ee, 0xeee6da],
    addPv: true,
    pvEvery: 3,
    roofStyle: 'pitched',
    addSedum: false,
  });

  // Blue-green planted sedum roof terraces on apartment roofs
  if (sedumPadRecords.length > 0) {
    const sedumInst = registerPickable(
      new THREE.InstancedMesh(trackGeom(new THREE.BoxGeometry(1, 0.12, 1)), M.sedumRoof, sedumPadRecords.length),
      'residential_district'
    );
    for (let i = 0; i < sedumPadRecords.length; i++) {
      const sr = sedumPadRecords[i];
      SCRATCH_DUMMY.position.set(sr.x, sr.y, sr.z);
      SCRATCH_DUMMY.rotation.set(0, sr.rotY, 0);
      SCRATCH_DUMMY.scale.set(sr.w, 1, sr.d);
      SCRATCH_DUMMY.updateMatrix();
      sedumInst.setMatrixAt(i, SCRATCH_DUMMY.matrix);
    }
    sedumInst.instanceMatrix.needsUpdate = true;
    group.add(sedumInst);
  }

  // 12 MWp Rooftop Solar PV Arrays (using slatePv base + emissive solar shimmer)
  const pvMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: T.slatePvMap || null,
      bumpMap: T.slatePvBump || null,
      bumpScale: 0.015,
      roughnessMap: T.slatePvRoughness || null,
      emissive: new THREE.Color(0x1d4ed8),
      emissiveIntensity: 0.16,
      roughness: 0.18,
      metalness: 0.65,
    })
  );
  if (pvRecords.length > 0) {
    const pvMesh = registerPickable(
      new THREE.InstancedMesh(trackGeom(new THREE.BoxGeometry(1, 0.06, 1)), pvMat, pvRecords.length),
      'rooftop_pv'
    );
    const pvFrames = registerPickable(
      new THREE.InstancedMesh(trackGeom(new THREE.BoxGeometry(0.92, 0.12, 0.65)), M.brushedSteel, pvRecords.length),
      'rooftop_pv'
    );
    for (let idx = 0; idx < pvRecords.length; idx++) {
      const p = pvRecords[idx];
      SCRATCH_DUMMY.rotation.order = 'YXZ';
      SCRATCH_DUMMY.position.set(p.frameX ?? p.x, p.frameY ?? p.y - 0.08, p.frameZ ?? p.z);
      SCRATCH_DUMMY.rotation.set(p.frameRotX ?? 0, p.rotY, p.frameRotZ ?? 0);
      SCRATCH_DUMMY.scale.set(p.w, p.frameScaleY ?? 1, p.d);
      SCRATCH_DUMMY.updateMatrix();
      pvFrames.setMatrixAt(idx, SCRATCH_DUMMY.matrix);

      SCRATCH_DUMMY.rotation.order = 'YXZ';
      SCRATCH_DUMMY.position.set(p.x, p.y, p.z);
      SCRATCH_DUMMY.rotation.set(p.rotX ?? 0.24, p.rotY, p.rotZ ?? 0);
      SCRATCH_DUMMY.scale.set(p.w, 1, p.d);
      SCRATCH_DUMMY.updateMatrix();
      pvMesh.setMatrixAt(idx, SCRATCH_DUMMY.matrix);
    }
    SCRATCH_DUMMY.rotation.order = 'XYZ';
    pvMesh.instanceMatrix.needsUpdate = true;
    pvFrames.instanceMatrix.needsUpdate = true;
    group.add(pvFrames, pvMesh);
  }

  // =========================================================================
  // 7. INSTANCED MULTI-TIER TREES (PARK, POCKET PARKS, PLAZA PERIMETERS & AVENUES)
  // =========================================================================
  const treeRng = seededRand(808);
  const deciduousTrees = [];
  const coniferTrees = [];
  const streetPlazaTreeCoords = [];

  // 7a. District Park (B12) trees — strictly outside ponds, pavilion, and Hero camera corridors
  for (let i = 0; i < 290; i++) {
    const tx = pk.minX + 1.8 + ((i * 17.31) % (pk.width - 3.6));
    const tz = pk.minZ + 1.8 + ((i * 11.73) % (pk.depth - 3.6));
    if (isInParkPondOrPavilion(tx, tz)) continue;
    if (isInHeroCameraCorridor(tx, tz)) continue;
    if (Math.abs(tz - pk.z) < 1.2 || Math.abs(tx - (pk.x - 6.0)) < 1.2) continue;
    const rec = { x: tx, z: tz, yBase: 0.06, scale: 0.80 + treeRng() * 0.45, tint: treeRng() };
    if (i % 3 === 0) coniferTrees.push(rec);
    else deciduousTrees.push(rec);
  }

  // 7b. Plaza Perimeter Trees (outside vaultBounds AND outside exclusionBounds via isPointExcluded(x, z, 0.35) === false)
  function tryAddStreetPlazaTree(tx, tz, isConifer = false, scaleBase = 0.72) {
    if (layout.isPointExcluded(tx, tz, 0.35)) return false;
    if (isInHeroCameraCorridor(tx, tz)) return false;
    for (let i = 0; i < placedAABBs.length; i++) {
      const pb = placedAABBs[i];
      if (tx >= pb.minX - 0.35 && tx <= pb.maxX + 0.35 && tz >= pb.minZ - 0.35 && tz <= pb.maxZ + 0.35) {
        return false;
      }
    }
    for (let i = 0; i < ppBenchAABBs.length; i++) {
      const bb = ppBenchAABBs[i];
      if (tx >= bb.minX - 0.30 && tx <= bb.maxX + 0.30 && tz >= bb.minZ - 0.30 && tz <= bb.maxZ + 0.30) {
        return false;
      }
    }
    const rec = { x: tx, z: tz, yBase: 0.05, scale: scaleBase + treeRng() * 0.25, tint: treeRng() };
    if (isConifer) coniferTrees.push(rec);
    else deciduousTrees.push(rec);
    streetPlazaTreeCoords.push({ x: tx, z: tz });
    return true;
  }

  for (let v = 0; v < vaultCount; v++) {
    const vp = vaults[v];
    // Candidate ring just outside exclusionBounds (|dx|=11.45 or |dz|=9.45) and outside vaultBounds
    const offsets = [
      [-11.45, -4.5],
      [-11.45, 4.5],
      [11.45, -4.5],
      [11.45, 4.5],
      [-5.5, -9.45],
      [5.5, -9.45],
      [-5.5, 9.45],
      [5.5, 9.45],
    ];
    for (let k = 0; k < offsets.length; k++) {
      tryAddStreetPlazaTree(vp.x + offsets[k][0], vp.z + offsets[k][1], (v + k) % 4 === 0, 0.68);
    }
  }

  // 7c. Pocket Park trees (inside each pocket park, outside exclusions, buildings & benches)
  for (let i = 0; i < pocketParks.length; i++) {
    const pp = pocketParks[i];
    tryAddStreetPlazaTree(pp.x - 1.25, pp.z - 1.55, false, 0.72);
    tryAddStreetPlazaTree(pp.x + 1.15, pp.z - 1.35, i % 2 === 0, 0.70);
    tryAddStreetPlazaTree(pp.x - 1.15, pp.z + 1.35, true, 0.66);
  }

  // 7d. Perimeter & Interior Avenue Boulevard Trees (strictly outside exclusions & roadways)
  for (let x = -66; x <= 66; x += 9.5) {
    if (Math.abs(Math.abs(x) - 24) < 3.0) continue;
    tryAddStreetPlazaTree(x, -57.5, Math.abs(x) % 2 < 1, 0.76);
    tryAddStreetPlazaTree(x, 57.5, Math.abs(x) % 2 >= 1, 0.76);
  }
  for (let z = -50; z <= 50; z += 9.5) {
    if (Math.abs(Math.abs(z) - 19) < 3.0) continue;
    tryAddStreetPlazaTree(-72.5, z, false, 0.75);
    tryAddStreetPlazaTree(72.5, z, true, 0.75);
  }

  const foliageMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84, metalness: 0.02 }));
  const totalTrees = deciduousTrees.length + coniferTrees.length;
  if (totalTrees > 0) {
    const allTrunks = new THREE.InstancedMesh(
      trackGeom(new THREE.CylinderGeometry(0.10, 0.16, 1.05, 6)),
      M.timber,
      totalTrees
    );
    let tIdx = 0;

    if (deciduousTrees.length > 0) {
      const decCrownGeom = trackGeom(
        mergeStaticGeometries([
          { geom: new THREE.IcosahedronGeometry(0.85, 1), pos: [0, 1.45, 0], scale: [1.05, 0.85, 1.0] },
          { geom: new THREE.IcosahedronGeometry(0.60, 1), pos: [0.18, 2.02, 0.10], scale: [0.92, 0.82, 0.92] },
        ])
      );
      const decCrowns = new THREE.InstancedMesh(decCrownGeom, foliageMat, deciduousTrees.length);
      decCrowns.castShadow = true;
      decCrowns.receiveShadow = true;
      const decPalette = [0x1f7a3e, 0x2d8a4e, 0x3f8f45, 0x256d42, 0x4b9452];
      for (let i = 0; i < deciduousTrees.length; i++) {
        const t = deciduousTrees[i];
        SCRATCH_DUMMY.rotation.set(0, t.tint * Math.PI * 2, 0);
        SCRATCH_DUMMY.scale.setScalar(t.scale);
        SCRATCH_DUMMY.position.set(t.x, t.yBase + 0.50 * t.scale, t.z);
        SCRATCH_DUMMY.updateMatrix();
        allTrunks.setMatrixAt(tIdx, SCRATCH_DUMMY.matrix);
        allTrunks.setColorAt(tIdx, SCRATCH_COLOR.setHex(0x6b4c3b));
        tIdx++;

        SCRATCH_DUMMY.position.set(t.x, t.yBase, t.z);
        SCRATCH_DUMMY.updateMatrix();
        decCrowns.setMatrixAt(i, SCRATCH_DUMMY.matrix);
        decCrowns.setColorAt(i, SCRATCH_COLOR.setHex(decPalette[i % decPalette.length]));
      }
      decCrowns.instanceMatrix.needsUpdate = true;
      if (decCrowns.instanceColor) decCrowns.instanceColor.needsUpdate = true;
      group.add(decCrowns);
    }

    if (coniferTrees.length > 0) {
      const conCrownGeom = trackGeom(
        mergeStaticGeometries([
          { geom: new THREE.ConeGeometry(0.78, 1.60, 7), pos: [0, 1.38, 0] },
          { geom: new THREE.ConeGeometry(0.55, 1.40, 7), pos: [0, 2.18, 0] },
        ])
      );
      const conCrowns = new THREE.InstancedMesh(conCrownGeom, foliageMat, coniferTrees.length);
      conCrowns.castShadow = true;
      const conPalette = [0x14532d, 0x166534, 0x1b5e3a, 0x11492b];
      for (let i = 0; i < coniferTrees.length; i++) {
        const t = coniferTrees[i];
        SCRATCH_DUMMY.rotation.set(0, t.tint * Math.PI * 2, 0);
        SCRATCH_DUMMY.scale.setScalar(t.scale);
        SCRATCH_DUMMY.position.set(t.x, t.yBase + 0.48 * t.scale, t.z);
        SCRATCH_DUMMY.updateMatrix();
        allTrunks.setMatrixAt(tIdx, SCRATCH_DUMMY.matrix);
        allTrunks.setColorAt(tIdx, SCRATCH_COLOR.setHex(0x523a2c));
        tIdx++;

        SCRATCH_DUMMY.position.set(t.x, t.yBase, t.z);
        SCRATCH_DUMMY.updateMatrix();
        conCrowns.setMatrixAt(i, SCRATCH_DUMMY.matrix);
        conCrowns.setColorAt(i, SCRATCH_COLOR.setHex(conPalette[i % conPalette.length]));
      }
      conCrowns.instanceMatrix.needsUpdate = true;
      if (conCrowns.instanceColor) conCrowns.instanceColor.needsUpdate = true;
      group.add(conCrowns);
    }

    allTrunks.instanceMatrix.needsUpdate = true;
    if (allTrunks.instanceColor) allTrunks.instanceColor.needsUpdate = true;
    group.add(allTrunks);
  }

  // Expose verified building statistics & street/plaza tree metadata for auditing
  group.userData.buildingStats = {
    midRise: midRisePts.length,
    lowRise: lowRisePts.length,
    townhouses: townhousePts.length,
    detached: detachedPts.length,
    m3Total: midRisePts.length + lowRisePts.length + townhousePts.length + detachedPts.length,
    districtTotalWithHeroes: midRisePts.length + lowRisePts.length + townhousePts.length + detachedPts.length + 2,
    dwellings: CONSTANTS.DISTRICT.HOMES,
    residents: CONSTANTS.DISTRICT.RESIDENTS,
  };
  group.userData.placementAudit = {
    midRise: midRisePts,
    lowRise: lowRisePts,
    townhouses: townhousePts,
    detached: detachedPts,
    streetPlazaTrees: streetPlazaTreeCoords,
  };

  // =========================================================================
  // 8. HEATMAP TOGGLE, LIVE UPDATE LOOP (DUAL V2/V3 SIGNATURE) & CLEAN DISPOSE
  // =========================================================================
  let lastHeatmapVisible = null;
  let lastDemandBucket = -1;

  function setHeatmapVisible(visible) {
    heatmapVisible = Boolean(visible);
    lastHeatmapVisible = null;
  }

  function getPickables() {
    return pickables.slice();
  }

  const dhwFloorMw = CONSTANTS.THERMAL.DHW_BASELOAD_MW; // 3.01 MW
  const peakDemandMw = CONSTANTS.THERMAL.COLD_SNAP_PEAK_MW; // 9.52 MW

  function update(arg0, arg1, arg2) {
    if (disposed || !group.visible) return;

    // Accept both V3 (dt, sim, state) and legacy V2 (sim, dt, elapsed)
    let dt = 0;
    let sim = null;
    let state = null;
    let elapsed = 0;
    if (typeof arg0 === 'number') {
      dt = Number.isFinite(arg0) ? arg0 : 0;
      sim = arg1;
      state = arg2;
      internalElapsed += dt;
      elapsed = internalElapsed;
    } else {
      sim = arg0;
      dt = typeof arg1 === 'number' && Number.isFinite(arg1) ? arg1 : 0;
      if (typeof arg2 === 'number' && Number.isFinite(arg2)) {
        elapsed = arg2;
        internalElapsed = arg2;
      } else {
        internalElapsed += dt;
        elapsed = internalElapsed;
      }
      state = sim?.inputs || null;
    }
    if (!sim) return;

    const tod = state?.timeOfDay ?? sim.inputs?.timeOfDay ?? 13.5;
    const daylight = Math.max(0, Math.sin(clamp01((tod - 6) / 12) * Math.PI));
    const nightFactor = clamp01(1 - daylight * 1.35);

    // Architectural window glow (suppressed in thermal heatmap mode)
    const windowGlow = heatmapVisible ? 0.0 : 0.05 + nightFactor * 1.20;
    for (let i = 0; i < facadeMaterials.length; i++) {
      facadeMaterials[i].emissiveIntensity = windowGlow;
    }
    bollardGlowMat.emissiveIntensity = 0.50 + nightFactor * 1.35;

    // Thermal demand heatmap (normalized against 3.01 MW DHW floor .. 9.52 MW cold-snap peak)
    const demandMw = sim.thermal?.districtDemandMw ?? dhwFloorMw;
    const demandNorm = clamp01((demandMw - dhwFloorMw) / Math.max(0.01, peakDemandMw - dhwFloorMw));
    const demandBucket = heatmapVisible ? Math.round(demandNorm * 100) : -1;
    if (heatmapVisible !== lastHeatmapVisible || demandBucket !== lastDemandBucket) {
      lastHeatmapVisible = heatmapVisible;
      lastDemandBucket = demandBucket;

      if (heatmapVisible) {
        if (demandNorm < 0.5) {
          SCRATCH_HEAT.lerpColors(HEAT_LOW, HEAT_MID, demandNorm * 2);
        } else {
          SCRATCH_HEAT.lerpColors(HEAT_MID, HEAT_HIGH, (demandNorm - 0.5) * 2);
        }
        for (let r = 0; r < buildingRecords.length; r++) {
          const rec = buildingRecords[r];
          const zones = rec.zoneIndices;
          for (let i = 0; i < rec.count; i++) {
            const zw = zoneWeights[zones[i]] ?? 0.2;
            const zoneShift = (zw - 0.2) * 1.4;
            SCRATCH_ZONE_HEAT.copy(SCRATCH_HEAT).offsetHSL(-zoneShift * 0.06, 0.05, zoneShift * 0.12);
            rec.mesh.setColorAt(i, SCRATCH_ZONE_HEAT);
          }
          if (rec.mesh.instanceColor) rec.mesh.instanceColor.needsUpdate = true;
        }
      } else {
        for (let r = 0; r < buildingRecords.length; r++) {
          const rec = buildingRecords[r];
          const cols = rec.baseColors;
          for (let i = 0; i < rec.count; i++) {
            rec.mesh.setColorAt(i, cols[i]);
          }
          if (rec.mesh.instanceColor) rec.mesh.instanceColor.needsUpdate = true;
        }
      }
    }

    // 5 Civic Plaza vault perimeter status rings (driven by sim.vaults[i].itMw & .faulted)
    const faultSin = Math.abs(Math.sin(elapsed * 5.0));
    for (let idx = 0; idx < plazaVaultRingMats.length; idx++) {
      const rMat = plazaVaultRingMats[idx];
      const v = sim.vaults?.[idx];
      if (v?.faulted) {
        rMat.color.setHex(0xef4444);
        rMat.emissive.setHex(0xef4444);
        rMat.emissiveIntensity = 0.75 + 1.05 * faultSin;
      } else {
        const loadFrac = clamp01((v?.itMw ?? 2.0) / 2.0);
        rMat.color.setHex(0x22d3ee);
        rMat.emissive.setHex(0x06b6d4);
        rMat.emissiveIntensity = 0.45 + loadFrac * 0.65 + nightFactor * 0.35;
      }
    }

    // 12 MWp Rooftop PV sheen
    const pvFrac = clamp01((sim.electrical?.pvOutputMw ?? 0) / CONSTANTS.DC.PV_PEAK_MW);
    pvMat.emissiveIntensity = 0.04 + pvFrac * 0.72;

    // 2,500 m³ Stratified Thermal Store sight-glass animation
    const tsSoc = Math.min(0.96, Math.max(0.06, sim.thermal?.thermalStoreSoc ?? 0.65));
    const totalColH = 4.4;
    const hotH = totalColH * tsSoc;
    const coldH = totalColH * (1 - tsSoc);
    tsColdCol.scale.set(1, Math.max(0.05, coldH), 1);
    tsColdCol.position.set(tsX + 1.38, 0.80 + coldH * 0.5, tsZ + 1.25);
    tsHotCol.scale.set(1, Math.max(0.05, hotH), 1);
    tsHotCol.position.set(tsX + 1.38, 0.80 + coldH + hotH * 0.5, tsZ + 1.25);
    tsMeniscus.position.y = 0.80 + coldH;
    const tsActive = (sim.thermal?.thermalStoreChargeMw ?? 0) > 0.05 || (sim.thermal?.thermalStoreDischargeMw ?? 0) > 0.05;
    tsHotMat.emissiveIntensity = tsActive ? 1.15 + 0.25 * Math.sin(elapsed * 3.5) : 0.75;
    tsMeniscusMat.emissiveIntensity = tsActive ? 1.55 : 0.95;

    // 8.0 MW Backup HTHP Bank fans & Scenario B beacon
    const hthpMw = sim.thermal?.hthpThermalOutputMw ?? 0;
    const hthpSpinRate = hthpMw > 0.05 ? 2.5 + (hthpMw / 8.0) * 11.5 : 0.25;
    for (let i = 0; i < 8; i++) {
      hthpFanAngles[i] = (hthpFanAngles[i] + dt * hthpSpinRate) % (Math.PI * 2);
      const fp = hthpFanPositions[i];
      SCRATCH_DUMMY.position.set(fp.x, fp.y, fp.z);
      SCRATCH_DUMMY.rotation.set(0, hthpFanAngles[i], 0);
      SCRATCH_DUMMY.scale.set(1, 1, 1);
      SCRATCH_DUMMY.updateMatrix();
      hthpFansInst.setMatrixAt(i, SCRATCH_DUMMY.matrix);
    }
    hthpFansInst.instanceMatrix.needsUpdate = true;
    if (sim.thermal?.scenarioBActive || hthpMw > 0.05) {
      hthpBeaconMat.color.setHex(0xf59e0b);
      hthpBeaconMat.emissive.setHex(0xf59e0b);
      hthpBeaconMat.emissiveIntensity = 1.1 + 0.5 * Math.sin(elapsed * 4.0);
    } else {
      hthpBeaconMat.color.setHex(0x38bdf8);
      hthpBeaconMat.emissive.setHex(0x0284c7);
      hthpBeaconMat.emissiveIntensity = 0.65;
    }

    // 0.4 MW PFAS-Free Micro-ORC rotor & emerald indicator
    const orcFrac = clamp01((sim.thermal?.orcOutputKw ?? 0) / CONSTANTS.THERMAL.ORC_MAX_KW_E);
    orcRotor.rotation.z += dt * (orcFrac > 0.01 ? 1.5 + orcFrac * 12.0 : 0.0);
    orcRingMat.emissiveIntensity = 0.25 + orcFrac * 1.45;

    // N+1 Dry Coolers (4 duty bays + 1 standby bay = 10 fans)
    const dcMw = sim.thermal?.dryCoolerRejectionMw ?? 0;
    const dcSpinRate = dcMw > 0.05 ? 2.0 + clamp01(dcMw / 8.0) * 10.5 : 0.0;
    for (let i = 0; i < 10; i++) {
      const fp = dcFanPositions[i];
      const bayActive = fp.bay < 4 ? dcMw > 0.05 : dcMw > 5.5;
      if (bayActive) {
        dcFanAngles[i] = (dcFanAngles[i] + dt * dcSpinRate) % (Math.PI * 2);
      }
      SCRATCH_DUMMY.position.set(fp.x, fp.y, fp.z);
      SCRATCH_DUMMY.rotation.set(0, dcFanAngles[i], 0);
      SCRATCH_DUMMY.scale.set(1, 1, 1);
      SCRATCH_DUMMY.updateMatrix();
      dcFansInst.setMatrixAt(i, SCRATCH_DUMMY.matrix);
    }
    dcFansInst.instanceMatrix.needsUpdate = true;

    // Direct Heat Buyers pulse
    const dhbMw = sim.thermal?.directHeatBuyersMw ?? 0;
    dhbPulseMat.emissiveIntensity = dhbMw > 0.05 ? 0.85 + 0.65 * Math.abs(Math.sin(elapsed * 3.0)) : 0.25;

    // 8 MW / 32 MWh LFP BESS Yard 5-tier animated LED bars
    const isDischarging = (sim.electrical?.bessDischargeMw ?? 0) > 0.05;
    const isCharging = (sim.electrical?.bessChargeMw ?? 0) > 0.05;
    const activeBars = isDischarging ? 4 : isCharging ? 5 : 3;
    const pulseBar = Math.floor(elapsed * 2.5) % activeBars;
    for (let tier = 0; tier < 5; tier++) {
      const bMat = bessBarMats[tier];
      if (tier >= activeBars) {
        bMat.color.setHex(0x334155);
        bMat.emissive.setHex(0x1e293b);
        bMat.emissiveIntensity = 0.25;
      } else if (isDischarging) {
        bMat.color.setHex(0x10b981);
        bMat.emissive.setHex(0x10b981);
        bMat.emissiveIntensity = tier === activeBars - 1 - (pulseBar % activeBars) ? 1.80 : 1.05;
      } else if (isCharging) {
        bMat.color.setHex(0x22d3ee);
        bMat.emissive.setHex(0x06b6d4);
        bMat.emissiveIntensity = tier === pulseBar ? 1.85 : 1.05;
      } else {
        bMat.color.setHex(0x64748b);
        bMat.emissive.setHex(0x38bdf8);
        bMat.emissiveIntensity = 0.35;
      }
    }

    // Subtle rainwater pond shimmer
    const rainMul = clamp01((sim.hydrology?.rainfallMultiplier ?? 1.0) / 2.0);
    waterReflectMat.emissiveIntensity = 0.12 + rainMul * 0.14 + 0.04 * Math.sin(elapsed * 1.6);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;

    for (let i = 0; i < localGeometries.length; i++) {
      localGeometries[i].dispose();
    }
    localGeometries.length = 0;

    for (let i = 0; i < localMaterials.length; i++) {
      localMaterials[i].dispose();
    }
    localMaterials.length = 0;

    for (let i = 0; i < localTextures.length; i++) {
      localTextures[i].dispose();
    }
    localTextures.length = 0;

    if (ownsMatLib && matLib && typeof matLib.dispose === 'function') {
      matLib.dispose();
    }

    pickables.length = 0;
    buildingRecords.length = 0;
    plazaVaultRingMats.length = 0;
    group.removeFromParent();
  }

  return {
    group,
    update,
    getPickables,
    setHeatmapVisible,
    dispose,
  };
}
