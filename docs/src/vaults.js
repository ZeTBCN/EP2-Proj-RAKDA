import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WORLD_LAYOUT } from './scene.js';
import { createMaterialLibrary } from './materials.js';

function tagPickable(obj, key) {
  obj.userData.subsystemId = key;
  obj.userData.subsystem = key;
  obj.userData.inspectKey = key;
  obj.traverse((child) => {
    if (child.isMesh || child.isGroup || child.isLineSegments) {
      if (!child.userData.inspectKey) {
        child.userData.subsystemId = key;
        child.userData.subsystem = key;
        child.userData.inspectKey = key;
      }
    }
  });
  return obj;
}

const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();

function mergeNormalized(geoms) {
  if (geoms.length === 1) return geoms[0];
  let allIndexed = true;
  for (let i = 0; i < geoms.length; i++) {
    if (!geoms[i].index) {
      allIndexed = false;
      break;
    }
  }
  const prepared = allIndexed
    ? geoms
    : geoms.map((g) => (g.index ? g.toNonIndexed() : g));
  const merged = mergeGeometries(prepared, false);
  for (let i = 0; i < geoms.length; i++) geoms[i].dispose();
  if (!allIndexed) {
    for (let i = 0; i < prepared.length; i++) {
      if (prepared[i] !== geoms[i]) prepared[i].dispose();
    }
  }
  if (!merged) {
    throw new Error('mergeGeometries returned null in vaults.js');
  }
  return merged;
}

function createStaticBatcher() {
  const buckets = new Map();

  function add(sourceGeom, mat, opts = {}) {
    const renderOrder = opts.renderOrder || 0;
    const key = `${mat.uuid}|${renderOrder}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        mat,
        renderOrder,
        castShadow: false,
        receiveShadow: false,
        geoms: [],
      };
      buckets.set(key, bucket);
    }
    if (opts.castShadow) bucket.castShadow = true;
    if (opts.receiveShadow) bucket.receiveShadow = true;

    const g = sourceGeom.clone();
    if (opts.uvRepeat) {
      const uv = g.attributes.uv;
      if (uv) {
        const [rx, ry] = opts.uvRepeat;
        for (let i = 0; i < uv.count; i++) {
          uv.setXY(i, uv.getX(i) * rx, uv.getY(i) * ry);
        }
        uv.needsUpdate = true;
      }
    }

    if (opts.matrix) {
      g.applyMatrix4(opts.matrix);
    } else {
      const p = opts.pos || [0, 0, 0];
      const r = opts.rot || [0, 0, 0];
      const s = opts.scale || [1, 1, 1];
      _pos.set(p[0], p[1], p[2]);
      _euler.set(r[0], r[1], r[2]);
      _quat.setFromEuler(_euler);
      _scale.set(s[0], s[1], s[2]);
      _mat4.compose(_pos, _quat, _scale);
      g.applyMatrix4(_mat4);
    }
    bucket.geoms.push(g);
  }

  function addPipe(p1, p2, radius, mat, radialSegments = 8) {
    _dir.subVectors(p2, p1);
    const len = _dir.length();
    if (len < 1e-4) return;
    _mid.copy(p1).add(p2).multiplyScalar(0.5);
    _quat.setFromUnitVectors(_up, _dir.normalize());
    _scale.set(1, 1, 1);
    _mat4.compose(_mid, _quat, _scale);
    const cyl = new THREE.CylinderGeometry(radius, radius, len, radialSegments);
    add(cyl, mat, { matrix: _mat4 });
    cyl.dispose();
  }

  function buildTemplates() {
    const out = [];
    for (const bucket of buckets.values()) {
      out.push({
        geom: mergeNormalized(bucket.geoms),
        mat: bucket.mat,
        renderOrder: bucket.renderOrder,
        castShadow: bucket.castShadow,
        receiveShadow: bucket.receiveShadow,
      });
    }
    buckets.clear();
    return out;
  }

  return { add, addPipe, buildTemplates };
}

function createServerRackTextures() {
  const w = 256;
  const h = 512;
  const cColor = document.createElement('canvas');
  cColor.width = w;
  cColor.height = h;
  const ctxC = cColor.getContext('2d');

  const cEmissive = document.createElement('canvas');
  cEmissive.width = w;
  cEmissive.height = h;
  const ctxE = cEmissive.getContext('2d');

  ctxC.fillStyle = '#0c1322';
  ctxC.fillRect(0, 0, w, h);
  ctxE.fillStyle = '#000000';
  ctxE.fillRect(0, 0, w, h);

  ctxC.strokeStyle = '#334155';
  ctxC.lineWidth = 6;
  ctxC.strokeRect(5, 5, w - 10, h - 10);

  ctxC.fillStyle = '#152033';
  ctxC.fillRect(14, 14, w - 28, 28);
  ctxE.fillStyle = '#ffffff';
  ctxE.fillRect(26, 24, 90, 6);
  ctxE.fillStyle = '#a5f3fc';
  ctxE.fillRect(w - 64, 24, 34, 6);

  const trays = 10;
  const topOffset = 52;
  const trayH = 44;

  for (let i = 0; i < trays; i++) {
    const y = topOffset + i * trayH;
    ctxC.fillStyle = i % 2 === 0 ? '#111c2f' : '#0f1829';
    ctxC.fillRect(16, y + 2, w - 32, trayH - 6);
    ctxC.fillStyle = '#26354d';
    ctxC.fillRect(14, y, w - 28, 2);

    ctxC.fillStyle = '#050912';
    for (let px = 26; px < w - 74; px += 8) {
      for (let py = y + 8; py < y + trayH - 10; py += 7) {
        ctxC.fillRect(px, py, 4, 4);
      }
    }

    ctxC.fillStyle = '#384b66';
    ctxC.fillRect(18, y + 6, 4, trayH - 14);
    ctxC.fillRect(w - 22, y + 6, 4, trayH - 14);

    const ledY = y + 14;
    ctxC.fillStyle = '#1e293b';
    ctxC.fillRect(w - 66, ledY - 3, 38, 16);

    ctxE.fillStyle = '#ffffff';
    ctxE.fillRect(w - 62, ledY, 6, 4);
    ctxE.fillRect(w - 52, ledY, 6, 4);
    ctxE.fillStyle = i % 3 === 0 ? '#ffffff' : '#94a3b8';
    ctxE.fillRect(w - 42, ledY, 10, 4);

    const barW = 14 + ((i * 7) % 18);
    ctxE.fillStyle = '#d4d4d8';
    ctxE.fillRect(w - 62, ledY + 7, barW, 3);
  }

  const map = new THREE.CanvasTexture(cColor);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  map.needsUpdate = true;

  const emissiveMap = new THREE.CanvasTexture(cEmissive);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = 4;
  emissiveMap.needsUpdate = true;

  return { map, emissiveMap };
}

export function createVaults(scene, mats, layout = WORLD_LAYOUT) {
  let ownedMatLib = null;
  let matMap = null;
  if (mats && mats.materials) {
    matMap = mats.materials;
  } else if (mats && mats.ggbsConcrete) {
    matMap = mats;
  } else {
    ownedMatLib = createMaterialLibrary();
    matMap = ownedMatLib.materials;
  }

  const vaultPositions = layout?.VAULT_POSITIONS || WORLD_LAYOUT.VAULT_POSITIONS;

  const group = new THREE.Group();
  group.name = 'subterranean_vaults_layer';
  scene.add(group);

  const ownedGeoms = [];
  const ownedMats = [];
  const ownedTexs = [];
  const pickables = [];

  const trackGeom = (g) => {
    ownedGeoms.push(g);
    return g;
  };
  const trackMat = (m) => {
    ownedMats.push(m);
    return m;
  };
  const trackTex = (t) => {
    ownedTexs.push(t);
    return t;
  };

  // Shared PBR materials from materials.js (read-only; never mutated)
  const concreteMat = matMap.ggbsConcrete;
  const sandstoneMat = matMap.sandstone;
  const steelMat = matMap.brushedSteel;
  const copperMat = matMap.copper;
  const glazingMat = matMap.glazing;
  const glassTankMat = matMap.glassManifold;
  const rubberMat = matMap.rubberBearing; // Black elastomeric bearings (NOT orange)
  const emfMeshMat = matMap.emfMesh; // Grounded copper Faraday mesh
  const hazardMat = matMap.hazardStripe;
  const ironMat = matMap.ductileIron;
  const coolPipeMat = matMap.pipeReturnBlue;
  const rainPurpleMat = matMap.pipeRainPurple;
  const upwCyanMat = matMap.pipeUpwCyan;

  const rackTex = createServerRackTextures();
  trackTex(rackTex.map);
  trackTex(rackTex.emissiveMap);

  // Module-owned static materials
  const slabMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x475569,
      map: concreteMat.map || null,
      bumpMap: concreteMat.bumpMap || null,
      bumpScale: 0.03,
      roughness: 0.72,
      metalness: 0.16,
    })
  );
  const darkSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.42,
      metalness: 0.78,
    })
  );
  const trenchMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x060b14,
      roughness: 0.96,
      metalness: 0.05,
    })
  );
  const rackBodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.40,
      metalness: 0.72,
    })
  );
  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.30,
      metalness: 0.84,
    })
  );
  const gasketCyanMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.85,
      roughness: 0.25,
    })
  );
  const mistNozzleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0284c7,
      emissiveIntensity: 0.55,
      roughness: 0.22,
      metalness: 0.55,
    })
  );
  const coveLightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x7dd3fc,
      emissiveIntensity: 1.05,
      roughness: 0.2,
    })
  );
  const sumpWaterMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0284c7,
      emissive: 0x0369a1,
      emissiveIntensity: 0.32,
      roughness: 0.12,
      metalness: 0.05,
      transparent: true,
      opacity: 0.74,
      depthWrite: false,
    })
  );
  const upwTankWaterMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
      roughness: 0.10,
      metalness: 0.05,
      transparent: true,
      opacity: 0.74,
      depthWrite: false,
    })
  );

  // =========================================================================
  // SHARED MERGED VAULT GEOMETRY TEMPLATES (built ONCE, instanced across 5 vaults)
  // Axis-aligned inside vaultBounds (14 x 10 -> x: +-7, z: +-5), open +X/+Z cutaway
  // =========================================================================
  const staticBatcher = createStaticBatcher();
  const dynRackDoorsBatcher = createStaticBatcher();
  const dynHotBatcher = createStaticBatcher();
  const dynHvdcBatcher = createStaticBatcher();
  const dynFluidBatcher = createStaticBatcher();
  const dynOpticalBatcher = createStaticBatcher();
  const dummyDynMat = new THREE.MeshBasicMaterial();

  const tempGeoms = [];
  const tGeom = (g) => {
    tempGeoms.push(g);
    return g;
  };

  // -------------------------------------------------------------------------
  // OUTER STRUCTURAL SHELL & BARRIER 6 (1.0 m Trench + Black Rubber Bearings + Floating Slab)
  // -------------------------------------------------------------------------
  // Outer RC base slab (world y = -12.14)
  staticBatcher.add(tGeom(new THREE.BoxGeometry(12.6, 0.28, 9.2)), concreteMat, {
    pos: [0, -2.14, 0],
    receiveShadow: true,
  });

  // Dark 1.0 m perimeter vibration-isolation trench floor
  staticBatcher.add(tGeom(new THREE.BoxGeometry(12.2, 0.08, 8.8)), trenchMat, {
    pos: [0, -1.98, 0],
  });

  // Low outer trench retaining curbs on +Z and +X (notched around x=-4.05..-2.15 to expose Sump Pit!)
  staticBatcher.add(tGeom(new THREE.BoxGeometry(2.25, 0.44, 0.34)), concreteMat, { pos: [-5.17, -1.80, 4.43] });
  staticBatcher.add(tGeom(new THREE.BoxGeometry(8.45, 0.44, 0.34)), concreteMat, { pos: [2.07, -1.80, 4.43] });
  staticBatcher.add(tGeom(new THREE.BoxGeometry(0.34, 0.44, 8.86)), concreteMat, { pos: [6.13, -1.80, 0] });

  // Hazard stripe safety rim along trench lip
  staticBatcher.add(tGeom(new THREE.BoxGeometry(2.27, 0.05, 0.32)), hazardMat, {
    pos: [-5.17, -1.56, 4.43],
    uvRepeat: [2, 1],
  });
  staticBatcher.add(tGeom(new THREE.BoxGeometry(8.47, 0.05, 0.32)), hazardMat, {
    pos: [2.07, -1.56, 4.43],
    uvRepeat: [7, 1],
  });
  staticBatcher.add(tGeom(new THREE.BoxGeometry(0.32, 0.05, 8.86)), hazardMat, {
    pos: [6.13, -1.56, 0],
    uvRepeat: [1, 7],
  });

  // BARRIER 6: 12 Black Elastomeric Rubber Bearings visibly supporting the Floating RC Slab
  const bearingPlateG = tGeom(new THREE.CylinderGeometry(0.24, 0.26, 0.06, 14));
  const bearingCoreG = tGeom(new THREE.CylinderGeometry(0.20, 0.20, 0.32, 14));
  const bearingCoords = [
    [-4.3, 3.05], [-2.15, 3.05], [0.0, 3.05], [2.15, 3.05], [4.3, 3.05],
    [-4.3, -3.05], [-2.15, -3.05], [0.0, -3.05], [2.15, -3.05], [4.3, -3.05],
    [4.3, -1.0], [4.3, 1.0],
  ];
  for (const [bx, bz] of bearingCoords) {
    staticBatcher.add(bearingPlateG, steelMat, { pos: [bx, -1.94, bz] });
    staticBatcher.add(bearingCoreG, rubberMat, { pos: [bx, -1.75, bz] });
    staticBatcher.add(bearingPlateG, steelMat, { pos: [bx, -1.56, bz] });
  }

  // Floating Concrete Slab (9.6 x 6.8 x 0.28, cleanly resting atop bearings, leaving 1.0 m perimeter trench)
  staticBatcher.add(tGeom(new THREE.BoxGeometry(9.6, 0.28, 6.8)), slabMat, {
    pos: [0.0, -1.40, 0.0],
    receiveShadow: true,
    castShadow: true,
  });
  staticBatcher.add(tGeom(new THREE.BoxGeometry(9.64, 0.08, 0.08)), darkSteelMat, { pos: [0, -1.32, 3.41] });
  staticBatcher.add(tGeom(new THREE.BoxGeometry(0.08, 0.08, 6.84)), darkSteelMat, { pos: [4.81, -1.32, 0] });

  // Solid -Z Back Wall & -X Left Wall (with Cutaway Roof on -X/-Z quadrant only)
  staticBatcher.add(tGeom(new THREE.BoxGeometry(12.6, 4.25, 0.34)), concreteMat, {
    pos: [0, 0.0, -4.43],
    castShadow: true,
    receiveShadow: true,
  });
  staticBatcher.add(tGeom(new THREE.BoxGeometry(0.34, 4.25, 9.2)), concreteMat, {
    pos: [-6.13, 0.0, 0],
    castShadow: true,
    receiveShadow: true,
  });

  // Structural pilasters along -Z and -X walls
  const pilasterBackG = tGeom(new THREE.BoxGeometry(0.28, 4.25, 0.24));
  for (const px of [-4.5, -2.2, 0.1, 2.4, 4.7]) {
    staticBatcher.add(pilasterBackG, concreteMat, { pos: [px, 0.0, -4.20] });
  }
  const pilasterSideG = tGeom(new THREE.BoxGeometry(0.24, 4.25, 0.28));
  for (const pz of [-2.4, 0.0, 2.4]) {
    staticBatcher.add(pilasterSideG, concreteMat, { pos: [-5.90, 0.0, pz] });
  }

  // Partial -X/-Z Cutaway Ceiling Slab framed cleanly around stair shaft opening + Steel Perimeter Frame
  staticBatcher.add(tGeom(new THREE.BoxGeometry(5.35, 0.24, 4.2)), slabMat, {
    pos: [-1.72, 2.18, -2.5],
    castShadow: true,
  });
  staticBatcher.add(tGeom(new THREE.BoxGeometry(1.90, 0.24, 2.25)), slabMat, {
    pos: [-5.35, 2.18, -1.52],
    castShadow: true,
  });
  staticBatcher.add(tGeom(new THREE.BoxGeometry(12.65, 0.16, 0.22)), darkSteelMat, { pos: [0, 2.08, -4.43] });
  staticBatcher.add(tGeom(new THREE.BoxGeometry(0.22, 0.16, 9.25)), darkSteelMat, { pos: [-6.13, 2.08, 0] });
  staticBatcher.add(tGeom(new THREE.BoxGeometry(12.65, 0.14, 0.18)), darkSteelMat, { pos: [0, 2.08, 4.43] });
  staticBatcher.add(tGeom(new THREE.BoxGeometry(0.18, 0.14, 9.25)), darkSteelMat, { pos: [6.13, 2.08, 0] });

  // Subtle recessed LED ceiling cove strip along -Z and -X walls
  staticBatcher.add(tGeom(new THREE.BoxGeometry(11.4, 0.06, 0.06)), coveLightMat, { pos: [0, 1.88, -4.18] });
  staticBatcher.add(tGeom(new THREE.BoxGeometry(0.06, 0.06, 8.2)), coveLightMat, { pos: [-5.88, 1.88, 0] });

  // -------------------------------------------------------------------------
  // BARRIER 9: Grounded Copper EMF Shielding Mesh in Walls + Grounding Bus
  // -------------------------------------------------------------------------
  staticBatcher.add(tGeom(new THREE.PlaneGeometry(11.6, 3.65)), emfMeshMat, {
    pos: [0.0, 0.02, -4.16],
    uvRepeat: [4, 2],
    renderOrder: 1,
  });
  staticBatcher.add(tGeom(new THREE.PlaneGeometry(8.2, 3.65)), emfMeshMat, {
    pos: [-5.86, 0.02, 0.0],
    rot: [0, Math.PI / 2, 0],
    uvRepeat: [3, 2],
    renderOrder: 1,
  });
  // Copper Faraday Grounding Bus Strip along base of EMF mesh
  staticBatcher.add(tGeom(new THREE.BoxGeometry(11.6, 0.09, 0.05)), copperMat, { pos: [0.0, -1.72, -4.14] });
  staticBatcher.add(tGeom(new THREE.BoxGeometry(0.05, 0.09, 8.2)), copperMat, { pos: [-5.84, -1.72, 0.0] });

  // -------------------------------------------------------------------------
  // BARRIER 1 & 2: Flood-Safe Surface Kiosk (GROUND_Y=0), Cutaway Stair Shaft & Watertight Flood Door
  // Located at local (-5.35, y, -3.55) -> strictly inside plazaBounds for all 5 vaults
  // -------------------------------------------------------------------------
  const ksX = -5.35;
  const ksZ = -3.55;
  // Surface concrete flood-proof plinth (world y = 0.0..0.38 -> local y = +10.0..+10.38)
  staticBatcher.add(tGeom(new THREE.BoxGeometry(2.2, 0.42, 2.0)), concreteMat, {
    pos: [ksX, 10.18, ksZ],
    castShadow: true,
    receiveShadow: true,
  });
  // Surface Kiosk body (local y = +10.38..+12.22 -> world y = +0.38..+2.22)
  staticBatcher.add(tGeom(new THREE.BoxGeometry(1.9, 1.85, 1.7)), sandstoneMat, {
    pos: [ksX, 11.30, ksZ],
    castShadow: true,
  });
  staticBatcher.add(tGeom(new THREE.BoxGeometry(2.08, 0.16, 1.88)), darkSteelMat, {
    pos: [ksX, 12.28, ksZ],
    castShadow: true,
  });
  staticBatcher.add(tGeom(new THREE.BoxGeometry(0.85, 1.45, 0.08)), glazingMat, {
    pos: [ksX + 0.15, 11.15, ksZ + 0.86],
    renderOrder: 2,
  });

  // Vertical Cutaway Stair Shaft descending from GROUND_Y (local y = +10.0) to vault ceiling (+2.05)
  staticBatcher.add(tGeom(new THREE.BoxGeometry(1.85, 8.1, 0.16)), concreteMat, {
    pos: [ksX, 6.05, ksZ - 0.82],
  });
  staticBatcher.add(tGeom(new THREE.BoxGeometry(0.16, 8.1, 1.68)), concreteMat, {
    pos: [ksX - 0.86, 6.05, ksZ],
  });
  staticBatcher.add(tGeom(new THREE.PlaneGeometry(1.72, 8.0)), glazingMat, {
    pos: [ksX, 6.05, ksZ + 0.82],
    renderOrder: 2,
  });
  staticBatcher.add(tGeom(new THREE.PlaneGeometry(1.64, 8.0)), glazingMat, {
    pos: [ksX + 0.86, 6.05, ksZ],
    rot: [0, Math.PI / 2, 0],
    renderOrder: 2,
  });
  // Stepped steel stair flights inside shaft
  const stairStepG = tGeom(new THREE.BoxGeometry(0.75, 0.08, 0.34));
  for (let s = 0; s < 14; s++) {
    const sy = 2.45 + s * 0.54;
    const sx = ksX + (s % 2 === 0 ? -0.26 : 0.26);
    const sz = ksZ + ((s % 4) - 1.5) * 0.22;
    staticBatcher.add(stairStepG, steelMat, { pos: [sx, sy, sz] });
  }

  // BARRIER 2: Watertight Steel Flood Door + Raised Flood Sill + Cyan Perimeter Seal Gasket
  // Mounted on the +Z face of the stair shaft landing above SST height, facing CAMERA_PRESETS.vault
  staticBatcher.add(tGeom(new THREE.BoxGeometry(1.56, 0.26, 0.34)), concreteMat, {
    pos: [ksX, 0.90, ksZ + 0.88],
  });
  staticBatcher.add(tGeom(new THREE.BoxGeometry(1.58, 0.07, 0.36)), hazardMat, {
    pos: [ksX, 1.06, ksZ + 0.88],
    uvRepeat: [2, 1],
  });
  staticBatcher.add(tGeom(new THREE.BoxGeometry(1.32, 0.86, 0.14)), steelMat, {
    pos: [ksX, 1.52, ksZ + 0.88],
  });
  staticBatcher.add(tGeom(new THREE.TorusGeometry(0.16, 0.035, 8, 16)), brassMat, {
    pos: [ksX, 1.52, ksZ + 0.98],
  });
  // Cyan watertight flood-seal perimeter frame matching image13.png #2
  staticBatcher.add(tGeom(new THREE.BoxGeometry(1.44, 0.075, 0.18)), gasketCyanMat, {
    pos: [ksX, 1.11, ksZ + 0.89],
  });
  staticBatcher.add(tGeom(new THREE.BoxGeometry(1.44, 0.075, 0.18)), gasketCyanMat, {
    pos: [ksX, 1.94, ksZ + 0.89],
  });
  staticBatcher.add(tGeom(new THREE.BoxGeometry(0.075, 0.86, 0.18)), gasketCyanMat, {
    pos: [ksX - 0.68, 1.52, ksZ + 0.89],
  });
  staticBatcher.add(tGeom(new THREE.BoxGeometry(0.075, 0.86, 0.18)), gasketCyanMat, {
    pos: [ksX + 0.68, 1.52, ksZ + 0.89],
  });

  // -------------------------------------------------------------------------
  // BARRIER 3: Overhead Water-Mist Fire Suppression (< 110 dB)
  // -------------------------------------------------------------------------
  staticBatcher.addPipe(new THREE.Vector3(-3.8, 1.74, -1.25), new THREE.Vector3(2.2, 1.74, -1.25), 0.042, steelMat);
  staticBatcher.addPipe(new THREE.Vector3(-3.8, 1.74, 1.15), new THREE.Vector3(2.2, 1.74, 1.15), 0.042, steelMat);
  staticBatcher.addPipe(new THREE.Vector3(-3.8, 1.74, -1.25), new THREE.Vector3(-3.8, 1.74, 1.15), 0.042, steelMat);
  staticBatcher.addPipe(new THREE.Vector3(2.2, 1.74, -1.25), new THREE.Vector3(2.2, 1.74, 1.15), 0.042, steelMat);

  const mistCollarG = tGeom(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 8));
  const mistNozzleG = tGeom(new THREE.CylinderGeometry(0.038, 0.078, 0.16, 8));
  for (const nz of [-1.25, 1.15]) {
    for (const nx of [-2.9, -1.3, 0.3, 1.7]) {
      staticBatcher.add(mistCollarG, brassMat, { pos: [nx, 1.70, nz] });
      staticBatcher.add(mistNozzleG, mistNozzleMat, { pos: [nx, 1.59, nz] });
    }
  }

  // -------------------------------------------------------------------------
  // BARRIER 4: 800 V DC Busway + SST Switchgear Cabinets
  // -------------------------------------------------------------------------
  const sstCabG = tGeom(new THREE.BoxGeometry(0.68, 2.10, 1.32));
  for (const sz of [-1.25, 1.15]) {
    staticBatcher.add(sstCabG, steelMat, { pos: [-4.35, -0.21, sz], castShadow: true });
    dynHvdcBatcher.add(tGeom(new THREE.BoxGeometry(0.06, 0.14, 1.05)), dummyDynMat, { pos: [-3.99, 0.62, sz] });
    dynHvdcBatcher.add(tGeom(new THREE.CylinderGeometry(0.07, 0.07, 0.56, 10)), dummyDynMat, {
      pos: [-4.15, 1.04, sz],
    });
    // Overhead 800 V DC Busway bars
    dynHvdcBatcher.add(tGeom(new THREE.BoxGeometry(5.85, 0.10, 0.16)), dummyDynMat, { pos: [-1.15, 1.24, sz] });
  }
  const busClampG = tGeom(new THREE.BoxGeometry(0.14, 0.18, 0.24));
  const busHangerG = tGeom(new THREE.CylinderGeometry(0.02, 0.02, 0.72, 6));
  for (const sz of [-1.25, 1.15]) {
    for (const bx of [-3.2, -1.2, 0.8]) {
      staticBatcher.add(busClampG, glassTankMat, { pos: [bx, 1.24, sz], renderOrder: 2 });
      staticBatcher.add(busHangerG, steelMat, { pos: [bx, 1.62, sz] });
    }
  }

  // -------------------------------------------------------------------------
  // BARRIER 5: 8 x 250 kW Liquid-Cooled Racks (2x4) + Rear Microfluidic Manifolds + CPO Switch
  // -------------------------------------------------------------------------
  const rackCaseG = tGeom(new THREE.BoxGeometry(0.96, 2.18, 1.04));
  const rackDoorG = tGeom(new THREE.PlaneGeometry(0.86, 2.04));
  const rackTrimG = tGeom(new THREE.BoxGeometry(0.98, 0.06, 1.08));
  const rearManifoldG = tGeom(new THREE.CylinderGeometry(0.036, 0.036, 1.85, 8));
  const rowHeaderG = tGeom(new THREE.CylinderGeometry(0.07, 0.07, 5.2, 10));
  const dropPipeG = tGeom(new THREE.CylinderGeometry(0.03, 0.03, 0.28, 8));

  const rowZs = [-1.25, 1.15];
  const colXs = [-3.0, -1.6, -0.2, 1.2];

  for (const rz of rowZs) {
    dynHotBatcher.add(rowHeaderG, dummyDynMat, { pos: [-0.85, 0.98, rz - 0.18], rot: [0, 0, Math.PI / 2] });
    staticBatcher.add(rowHeaderG, coolPipeMat, { pos: [-0.85, 0.98, rz + 0.18], rot: [0, 0, Math.PI / 2] });

    for (const rx of colXs) {
      staticBatcher.add(rackCaseG, rackBodyMat, { pos: [rx, -0.17, rz], castShadow: true });
      staticBatcher.add(rackTrimG, darkSteelMat, { pos: [rx, 0.94, rz] });
      dynRackDoorsBatcher.add(rackDoorG, dummyDynMat, { pos: [rx, -0.17, rz + 0.525] });

      // Rear copper + stainless microfluidic vertical rack manifolds
      staticBatcher.add(rearManifoldG, copperMat, { pos: [rx - 0.16, -0.18, rz - 0.55] });
      staticBatcher.add(rearManifoldG, steelMat, { pos: [rx + 0.16, -0.18, rz - 0.55] });

      dynHotBatcher.add(dropPipeG, dummyDynMat, { pos: [rx - 0.12, 0.94, rz - 0.18] });
      staticBatcher.add(dropPipeG, coolPipeMat, { pos: [rx + 0.12, 0.94, rz + 0.18] });
    }
  }

  // Dedicated Edge CPO Optical Switch Cabinet + Orthogonal Violet Patch Conduit to Riser
  staticBatcher.add(tGeom(new THREE.BoxGeometry(0.55, 1.82, 0.88)), darkSteelMat, {
    pos: [1.98, -0.35, -1.25],
    castShadow: true,
  });
  dynOpticalBatcher.add(tGeom(new THREE.BoxGeometry(0.06, 1.35, 0.62)), dummyDynMat, {
    pos: [2.26, -0.25, -1.25],
  });
  dynOpticalBatcher.addPipe(new THREE.Vector3(2.26, 0.45, -1.25), new THREE.Vector3(5.45, 0.45, -1.25), 0.032, dummyDynMat);
  dynOpticalBatcher.addPipe(new THREE.Vector3(5.45, 0.45, -1.25), new THREE.Vector3(5.45, 0.45, -2.35), 0.032, dummyDynMat);

  // -------------------------------------------------------------------------
  // BARRIER 7: Brazed-Plate Heat Exchanger (75 °C loop, horizontal copper plates) + 43.0 m3 Buffer Tank
  // -------------------------------------------------------------------------
  // Brazed-Plate Heat Exchanger at (+2.95, -0.25, +1.35) matching image13.png #7
  const hxX = 2.95;
  const hxZ = 1.35;
  staticBatcher.add(tGeom(new THREE.BoxGeometry(0.14, 2.02, 1.08)), steelMat, { pos: [hxX - 0.42, -0.25, hxZ] });
  staticBatcher.add(tGeom(new THREE.BoxGeometry(0.14, 2.02, 1.08)), steelMat, { pos: [hxX + 0.42, -0.25, hxZ] });
  // 14 distinct horizontal copper brazed heat-transfer plates
  const plateG = tGeom(new THREE.BoxGeometry(0.72, 0.055, 0.92));
  for (let p = 0; p < 14; p++) {
    staticBatcher.add(plateG, copperMat, { pos: [hxX, -1.10 + p * 0.13, hxZ] });
  }
  // HX connections: 75 °C hot amber top-left & bottom-left blue return + right-side district loop coupling
  dynHotBatcher.add(tGeom(new THREE.CylinderGeometry(0.075, 0.075, 1.45, 10)), dummyDynMat, {
    pos: [2.1, 0.98, 1.15],
    rot: [0, 0, Math.PI / 2],
  });
  dynHotBatcher.add(tGeom(new THREE.CylinderGeometry(0.075, 0.075, 0.65, 10)), dummyDynMat, {
    pos: [2.75, 0.78, 1.15],
  });
  staticBatcher.addPipe(new THREE.Vector3(1.75, -0.95, 1.33), new THREE.Vector3(2.55, -0.95, 1.35), 0.07, coolPipeMat);

  // 43.0 m3 Vault Buffer Tank at (+3.85, -0.25, -1.20)
  const tkX = 3.85;
  const tkZ = -1.20;
  staticBatcher.add(tGeom(new THREE.CylinderGeometry(0.84, 0.92, 0.24, 18)), darkSteelMat, {
    pos: [tkX, -1.14, tkZ],
  });
  staticBatcher.add(
    tGeom(new THREE.SphereGeometry(0.82, 18, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5)),
    steelMat,
    { pos: [tkX, -0.95, tkZ], scale: [1, 0.4, 1] }
  );
  staticBatcher.add(
    tGeom(new THREE.SphereGeometry(0.82, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)),
    steelMat,
    { pos: [tkX, 0.72, tkZ], scale: [1, 0.4, 1] }
  );
  dynFluidBatcher.add(tGeom(new THREE.CylinderGeometry(0.72, 0.72, 1.56, 18)), dummyDynMat, {
    pos: [tkX, -0.12, tkZ],
  });
  staticBatcher.add(tGeom(new THREE.CylinderGeometry(0.83, 0.83, 1.66, 20)), glassTankMat, {
    pos: [tkX, -0.12, tkZ],
    renderOrder: 2,
  });

  // -------------------------------------------------------------------------
  // BARRIER 8: Vertical EN 253 70/35 °C Risers + Hollow-Core Fibre Trunk (0.8 m Trench)
  // -------------------------------------------------------------------------
  const rX = 5.45;
  const rZ = -2.55;
  staticBatcher.add(tGeom(new THREE.CylinderGeometry(0.45, 0.52, 0.45, 14)), darkSteelMat, {
    pos: [rX, -1.85, rZ],
  });
  // Orthogonal links from HX + Buffer Tank to vertical riser shaft (routed cleanly above dome apex y=1.048)
  dynHotBatcher.addPipe(new THREE.Vector3(2.95, 0.74, 1.35), new THREE.Vector3(2.95, 1.15, 1.35), 0.075, dummyDynMat);
  dynHotBatcher.addPipe(new THREE.Vector3(2.95, 1.15, 1.35), new THREE.Vector3(2.95, 1.15, -1.20), 0.075, dummyDynMat);
  dynHotBatcher.addPipe(new THREE.Vector3(2.95, 1.15, -1.20), new THREE.Vector3(5.27, 1.15, -1.20), 0.075, dummyDynMat);
  dynHotBatcher.addPipe(new THREE.Vector3(tkX, 1.15, tkZ), new THREE.Vector3(tkX, 0.98, tkZ), 0.075, dummyDynMat);
  dynHotBatcher.addPipe(new THREE.Vector3(5.27, 1.15, -1.20), new THREE.Vector3(5.27, 1.15, rZ - 0.12), 0.075, dummyDynMat);
  staticBatcher.addPipe(new THREE.Vector3(3.38, -0.62, 1.35), new THREE.Vector3(5.63, -0.62, 1.35), 0.078, coolPipeMat);
  staticBatcher.addPipe(new THREE.Vector3(5.63, -0.62, 1.35), new THREE.Vector3(5.63, -0.62, rZ - 0.12), 0.078, coolPipeMat);

  // Vertical risers ascending to world y = -0.8 m trench (hot/optical local y = +9.20 m, cool offset to +8.92 m)
  dynHotBatcher.add(tGeom(new THREE.CylinderGeometry(0.095, 0.095, 9.8, 10)), dummyDynMat, {
    pos: [rX - 0.18, 4.3, rZ - 0.12],
  });
  staticBatcher.add(tGeom(new THREE.CylinderGeometry(0.095, 0.095, 9.52, 10)), coolPipeMat, {
    pos: [rX + 0.18, 4.16, rZ - 0.12],
  });
  dynOpticalBatcher.add(tGeom(new THREE.CylinderGeometry(0.055, 0.055, 9.8, 8)), dummyDynMat, {
    pos: [rX, 4.3, rZ + 0.20],
  });

  // 0.8 m surface trench horizontal exit stubs (hot/optical y = +9.20, cool y = +8.92; capped at x <= 6.85 inside vaultBounds)
  dynHotBatcher.add(tGeom(new THREE.CylinderGeometry(0.095, 0.095, 1.58, 10)), dummyDynMat, {
    pos: [6.06, 9.2, rZ - 0.12],
    rot: [0, 0, Math.PI / 2],
  });
  dynHotBatcher.add(tGeom(new THREE.SphereGeometry(0.095, 10, 8)), dummyDynMat, {
    pos: [rX - 0.18, 9.2, rZ - 0.12],
  });
  staticBatcher.add(tGeom(new THREE.CylinderGeometry(0.095, 0.095, 1.22, 10)), coolPipeMat, {
    pos: [6.24, 8.92, rZ - 0.12],
    rot: [0, 0, Math.PI / 2],
  });
  staticBatcher.add(tGeom(new THREE.SphereGeometry(0.095, 10, 8)), coolPipeMat, {
    pos: [rX + 0.18, 8.92, rZ - 0.12],
  });
  dynOpticalBatcher.add(tGeom(new THREE.CylinderGeometry(0.055, 0.055, 1.40, 8)), dummyDynMat, {
    pos: [6.15, 9.2, rZ + 0.20],
    rot: [0, 0, Math.PI / 2],
  });
  dynOpticalBatcher.add(tGeom(new THREE.SphereGeometry(0.055, 8, 8)), dummyDynMat, {
    pos: [rX, 9.2, rZ + 0.20],
  });
  const collarG = tGeom(new THREE.TorusGeometry(0.46, 0.055, 8, 20));
  for (const cy of [1.2, 4.8, 8.6]) {
    staticBatcher.add(collarG, darkSteelMat, { pos: [rX, cy, rZ], rot: [Math.PI / 2, 0, 0] });
  }

  // -------------------------------------------------------------------------
  // BARRIER 10: Grade A UPW EN 1717 Air-Gap Top-Up Tank + Purple Feed Pipe
  // Mounted on left foreground (-4.85, y, +2.55), clear of SST & directly visible to +X/+Z camera
  // -------------------------------------------------------------------------
  const agX = -4.85;
  const agZ = 2.55;
  staticBatcher.add(tGeom(new THREE.BoxGeometry(1.18, 0.16, 0.86)), steelMat, { pos: [agX, -1.18, agZ] });
  staticBatcher.add(tGeom(new THREE.BoxGeometry(0.98, 0.56, 0.68)), upwTankWaterMat, {
    pos: [agX, -0.82, agZ],
    renderOrder: 1,
  });
  staticBatcher.add(tGeom(new THREE.BoxGeometry(1.06, 0.78, 0.76)), glassTankMat, {
    pos: [agX, -0.71, agZ],
    renderOrder: 3,
  });
  // Visible ~0.28 m open physical air-gap above tank rim (-0.32 to -0.04) + purple feed pipe
  staticBatcher.addPipe(new THREE.Vector3(agX, 1.82, agZ), new THREE.Vector3(agX, -0.02, agZ), 0.065, rainPurpleMat);
  staticBatcher.add(tGeom(new THREE.CylinderGeometry(0.085, 0.065, 0.09, 10)), brassMat, {
    pos: [agX, -0.04, agZ],
  });
  staticBatcher.add(tGeom(new THREE.CylinderGeometry(0.022, 0.022, 0.28, 8)), upwTankWaterMat, {
    pos: [agX, -0.22, agZ],
    renderOrder: 2,
  });
  staticBatcher.addPipe(new THREE.Vector3(agX + 0.55, -0.95, agZ), new THREE.Vector3(-3.0, -0.95, 1.33), 0.045, upwCyanMat);

  // -------------------------------------------------------------------------
  // BARRIER 11: Recessed Sump Pit (world y = -12.85) + Twin Duty/Standby Sump Pumps
  // Located in exposed front-left cutaway notch (-3.10, y, +4.05) with glass front
  // -------------------------------------------------------------------------
  const smX = -3.10;
  const smZ = 4.05;
  staticBatcher.add(tGeom(new THREE.BoxGeometry(1.90, 0.20, 1.32)), concreteMat, { pos: [smX, -2.85, smZ] });
  staticBatcher.add(tGeom(new THREE.BoxGeometry(1.90, 0.92, 0.14)), concreteMat, { pos: [smX, -2.40, smZ - 0.58] });
  staticBatcher.add(tGeom(new THREE.BoxGeometry(0.14, 0.92, 1.32)), concreteMat, { pos: [smX - 0.88, -2.40, smZ] });
  staticBatcher.add(tGeom(new THREE.BoxGeometry(0.14, 0.92, 1.32)), concreteMat, { pos: [smX + 0.88, -2.40, smZ] });
  // Cutaway glass front window on sump pit
  staticBatcher.add(tGeom(new THREE.PlaneGeometry(1.62, 0.82)), glassTankMat, {
    pos: [smX, -2.38, smZ + 0.64],
    renderOrder: 3,
  });
  // Standing translucent sump water
  staticBatcher.add(tGeom(new THREE.BoxGeometry(1.58, 0.44, 1.05)), sumpWaterMat, {
    pos: [smX, -2.52, smZ + 0.04],
    renderOrder: 1,
  });
  // Twin Duty + Standby Submersible Sump Pumps + Discharge Risers & Header to -X Wall
  const sumpPumpG = tGeom(new THREE.CylinderGeometry(0.17, 0.19, 0.56, 12));
  const sumpCapG = tGeom(new THREE.CylinderGeometry(0.13, 0.17, 0.14, 12));
  for (const px of [smX - 0.40, smX + 0.40]) {
    staticBatcher.add(sumpPumpG, ironMat, { pos: [px, -2.42, smZ] });
    staticBatcher.add(sumpCapG, steelMat, { pos: [px, -2.08, smZ] });
    staticBatcher.addPipe(new THREE.Vector3(px, -2.04, smZ), new THREE.Vector3(px, -1.12, smZ), 0.048, steelMat);
    staticBatcher.add(tGeom(new THREE.SphereGeometry(0.075, 8, 8)), brassMat, { pos: [px, -1.55, smZ] });
  }
  staticBatcher.addPipe(new THREE.Vector3(smX + 0.42, -1.12, smZ), new THREE.Vector3(-5.95, -1.12, smZ), 0.055, steelMat);

  // Finalize merged templates
  const staticTemplates = staticBatcher.buildTemplates();
  const rackDoorsGeom = dynRackDoorsBatcher.buildTemplates()[0].geom;
  const hotHeaderGeom = dynHotBatcher.buildTemplates()[0].geom;
  const hvdcBusGeom = dynHvdcBatcher.buildTemplates()[0].geom;
  const bufferFluidGeom = dynFluidBatcher.buildTemplates()[0].geom;
  const opticalGeom = dynOpticalBatcher.buildTemplates()[0].geom;

  ownedGeoms.push(rackDoorsGeom, hotHeaderGeom, hvdcBusGeom, bufferFluidGeom, opticalGeom);
  for (let i = 0; i < staticTemplates.length; i++) ownedGeoms.push(staticTemplates[i].geom);

  dummyDynMat.dispose();
  for (let i = 0; i < tempGeoms.length; i++) tempGeoms[i].dispose();
  tempGeoms.length = 0;

  const faultBeaconGeom = trackGeom(new THREE.TorusGeometry(3.75, 0.13, 12, 44));
  const faultHaloGeom = trackGeom(new THREE.RingGeometry(3.85, 4.30, 44));

  // Focus interior accent light (only active / boosted on primary focus Vault 3 or setFocused)
  const focusLight = new THREE.PointLight(0xe0f2fe, 1.05, 22, 1.4);
  focusLight.position.set(1.5, 1.2, 2.5);

  const vaultNodes = vaultPositions.map((vp, idx) => {
    const vGroup = tagPickable(new THREE.Group(), `vault_${idx}`);
    vGroup.name = `vault_${idx}_level4`;
    vGroup.position.set(vp.x, vp.y, vp.z);
    vGroup.rotation.y = 0; // Strictly axis-aligned inside vaultBounds, open +X/+Z cutaway!
    group.add(vGroup);
    pickables.push(vGroup);

    if (idx === 2) {
      vGroup.add(focusLight);
    }

    for (let i = 0; i < staticTemplates.length; i++) {
      const t = staticTemplates[i];
      const mesh = tagPickable(new THREE.Mesh(t.geom, t.mat), `vault_${idx}`);
      if (t.renderOrder) mesh.renderOrder = t.renderOrder;
      if (t.castShadow) mesh.castShadow = true;
      if (t.receiveShadow) mesh.receiveShadow = true;
      vGroup.add(mesh);
    }

    const rackLedMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: rackTex.map,
        emissive: 0x22d3ee,
        emissiveMap: rackTex.emissiveMap,
        emissiveIntensity: 1.4,
        roughness: 0.36,
        metalness: 0.62,
      })
    );
    const hotHeaderMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xea580c,
        emissiveIntensity: 0.78,
        roughness: 0.28,
        metalness: 0.62,
      })
    );
    const hvdcMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 1.15,
        roughness: 0.16,
        metalness: 0.80,
        clearcoat: 1.0,
      })
    );
    const bufferFluidMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xff5a1f,
        emissive: 0xea580c,
        emissiveIntensity: 0.88,
        roughness: 0.22,
        metalness: 0.10,
      })
    );
    const opticalMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xa855f7,
        emissive: 0x9333ea,
        emissiveIntensity: 1.05,
        roughness: 0.24,
        metalness: 0.45,
      })
    );

    vGroup.add(tagPickable(new THREE.Mesh(rackDoorsGeom, rackLedMat), `vault_${idx}`));
    vGroup.add(tagPickable(new THREE.Mesh(hotHeaderGeom, hotHeaderMat), `vault_${idx}`));
    vGroup.add(tagPickable(new THREE.Mesh(hvdcBusGeom, hvdcMat), `vault_${idx}`));
    vGroup.add(tagPickable(new THREE.Mesh(opticalGeom, opticalMat), `vault_${idx}`));

    const fluidMesh = tagPickable(new THREE.Mesh(bufferFluidGeom, bufferFluidMat), `vault_${idx}`);
    fluidMesh.renderOrder = 1;
    vGroup.add(fluidMesh);

    const beaconMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xff2222,
        emissiveIntensity: 2.2,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      })
    );
    const faultBeacon = new THREE.Mesh(faultBeaconGeom, beaconMat);
    faultBeacon.rotation.x = Math.PI / 2;
    faultBeacon.position.y = 1.95;
    faultBeacon.visible = false;
    faultBeacon.raycast = () => {};
    vGroup.add(faultBeacon);

    const faultHaloMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const faultHalo = new THREE.Mesh(faultHaloGeom, faultHaloMat);
    faultHalo.rotation.x = -Math.PI / 2;
    faultHalo.position.y = 1.95;
    faultHalo.visible = false;
    faultHalo.raycast = () => {};
    vGroup.add(faultHalo);

    tagPickable(vGroup, `vault_${idx}`);

    return {
      group: vGroup,
      rackLedMat,
      hotHeaderMat,
      hvdcMat,
      bufferFluidMat,
      opticalMat,
      faultBeacon,
      beaconMat,
      faultHalo,
      faultHaloMat,
      lastFaulted: null,
      lastLoadFactor: -1,
    };
  });

  let internalElapsed = 0;
  let focused = false;
  let focusBlend = 0;
  let firstUpdate = true;

  function setFocused(isFocused) {
    focused = Boolean(isFocused);
  }

  function update(arg1, arg2, arg3) {
    let dt = 0;
    let sim = null;
    if (typeof arg1 === 'number') {
      dt = Math.min(0.05, Math.max(0, arg1 || 0));
      sim = arg2;
      internalElapsed += dt;
    } else {
      sim = arg1;
      dt = Math.min(0.05, Math.max(0, arg2 || 0));
      internalElapsed = typeof arg3 === 'number' ? arg3 : internalElapsed + dt;
    }

    if (!group.visible) return;
    const animate = dt > 0 || firstUpdate;

    const targetFocus = focused ? 1 : 0;
    focusBlend += (targetFocus - focusBlend) * (dt > 0 ? Math.min(1, dt * 8) : 1);
    focusLight.intensity = 1.05 + focusBlend * 1.35;

    const vaults = sim?.vaults || [];
    const sdnActive = sim?.optical?.sdnEnabled ?? true;

    for (let idx = 0; idx < vaultNodes.length; idx++) {
      const node = vaultNodes[idx];
      const v = vaults[idx];
      const faulted = Boolean(v?.faulted);
      const itMw = v ? v.itMw : 2.0;
      const loadFactor = Math.max(0, Math.min(1, itMw * 0.5));
      const stateChanged = faulted !== node.lastFaulted;

      if (faulted) {
        if (stateChanged) {
          node.rackLedMat.emissive.setHex(0xef4444);
          node.hotHeaderMat.emissiveIntensity = 0.12;
          node.hvdcMat.emissiveIntensity = 0.18;
          node.bufferFluidMat.emissiveIntensity = 0.20;
          node.opticalMat.emissiveIntensity = 0.15;
          node.faultBeacon.visible = true;
          node.faultHalo.visible = true;
          node.beaconMat.opacity = 0.85;
          node.faultHaloMat.opacity = 0.35;
          node.faultBeacon.scale.set(1, 1, 1);
          node.faultHalo.scale.set(1, 1, 1);
          node.lastFaulted = true;
          node.lastLoadFactor = -1;
        }
        if (animate) {
          const pulse = Math.abs(Math.sin(internalElapsed * 5.2));
          node.rackLedMat.emissiveIntensity = 0.55 + 1.35 * pulse;
          const sin6 = Math.sin(internalElapsed * 6.0);
          node.beaconMat.opacity = 0.60 + 0.38 * sin6;
          node.faultBeacon.scale.setScalar(1.0 + 0.05 * sin6);
          const haloPhase = (internalElapsed * 0.9) % 1;
          node.faultHalo.scale.setScalar(0.95 + haloPhase * 0.17);
          node.faultHaloMat.opacity = (1.0 - haloPhase) * 0.55;
        }
      } else {
        if (stateChanged) {
          node.rackLedMat.emissive.setHex(0x22d3ee);
          node.faultBeacon.visible = false;
          node.faultHalo.visible = false;
          node.beaconMat.opacity = 0;
          node.faultHaloMat.opacity = 0;
          node.faultBeacon.scale.set(1, 1, 1);
          node.faultHalo.scale.set(1, 1, 1);
          node.lastFaulted = false;
        }
        if (stateChanged || Math.abs(loadFactor - node.lastLoadFactor) > 1e-4) {
          node.rackLedMat.emissiveIntensity = 0.55 + loadFactor * 1.15;
          node.hotHeaderMat.emissiveIntensity = 0.35 + loadFactor * 0.85;
          node.hvdcMat.emissiveIntensity = 0.60 + loadFactor * 0.95;
          node.bufferFluidMat.emissiveIntensity = 0.45 + loadFactor * 0.85;
          node.lastLoadFactor = loadFactor;
        }
        node.opticalMat.emissiveIntensity = sdnActive
          ? 0.95 + 0.35 * Math.sin(internalElapsed * 4.2 + idx)
          : 0.45;
      }
    }

    firstUpdate = false;
  }

  function getPickables() {
    return pickables;
  }

  function dispose() {
    scene.remove(group);
    focusLight.dispose?.();
    for (let i = 0; i < ownedGeoms.length; i++) ownedGeoms[i].dispose();
    for (let i = 0; i < ownedMats.length; i++) ownedMats[i].dispose();
    for (let i = 0; i < ownedTexs.length; i++) ownedTexs[i].dispose();
    ownedGeoms.length = 0;
    ownedMats.length = 0;
    ownedTexs.length = 0;
    if (ownedMatLib) {
      ownedMatLib.dispose();
      ownedMatLib = null;
    }
  }

  return { group, vaultNodes, update, getPickables, setFocused, dispose };
}
