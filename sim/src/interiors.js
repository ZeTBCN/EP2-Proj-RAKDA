import * as THREE from 'three';
import { WORLD_LAYOUT } from './scene.js';

// Pre-allocated scratch math objects (zero per-frame allocations inside update())
const SCRATCH_POS = new THREE.Vector3();
const SCRATCH_TAN = new THREE.Vector3();
const SCRATCH_QUAT = new THREE.Quaternion();
const SCRATCH_SCALE = new THREE.Vector3();
const SCRATCH_MAT4 = new THREE.Matrix4();
const SCRATCH_COLOR = new THREE.Color();
const ZERO_MAT4 = new THREE.Matrix4().makeScale(0, 0, 0);
const UP_AXIS = new THREE.Vector3(0, 1, 0);

function bakeCurveLUT(curve, samples = 64) {
  const pos = new Float32Array((samples + 1) * 3);
  const tan = new Float32Array((samples + 1) * 3);
  const tmpP = new THREE.Vector3();
  const tmpT = new THREE.Vector3();
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    curve.getPointAt(t, tmpP);
    curve.getTangentAt(t, tmpT).normalize();
    const o = i * 3;
    pos[o] = tmpP.x;
    pos[o + 1] = tmpP.y;
    pos[o + 2] = tmpP.z;
    tan[o] = tmpT.x;
    tan[o + 1] = tmpT.y;
    tan[o + 2] = tmpT.z;
  }
  return { pos, tan, samples };
}

function sampleLUT(lut, t, outPos, outTan) {
  const f = t * lut.samples;
  const i0 = f | 0;
  const frac = f - i0;
  const i1 = i0 < lut.samples ? i0 + 1 : lut.samples;
  const o0 = i0 * 3;
  const o1 = i1 * 3;
  const p = lut.pos;
  outPos.x = p[o0] + (p[o1] - p[o0]) * frac;
  outPos.y = p[o0 + 1] + (p[o1 + 1] - p[o0 + 1]) * frac;
  outPos.z = p[o0 + 2] + (p[o1 + 2] - p[o0 + 2]) * frac;

  const n = lut.tan;
  const tx = n[o0] + (n[o1] - n[o0]) * frac;
  const ty = n[o0 + 1] + (n[o1 + 1] - n[o0 + 1]) * frac;
  const tz = n[o0 + 2] + (n[o1 + 2] - n[o0 + 2]) * frac;
  const invLen = 1 / (Math.hypot(tx, ty, tz) || 1);
  outTan.x = tx * invLen;
  outTan.y = ty * invLen;
  outTan.z = tz * invLen;
}

function tagInspectable(obj, key) {
  obj.userData.inspectKey = key;
  obj.userData.subsystem = key;
  return obj;
}

function makeSerpentineCurve(x0, x1, z0, z1, y, loops = 4) {
  const pts = [];
  const stepX = (x1 - x0) / (loops * 2);
  for (let i = 0; i <= loops * 2; i++) {
    const x = x0 + stepX * i;
    const goFar = i % 2 === 0;
    if (i === 0) {
      pts.push(new THREE.Vector3(x, y, z0));
    } else if (goFar) {
      pts.push(new THREE.Vector3(x - stepX * 0.5, y, z1));
      pts.push(new THREE.Vector3(x, y, z0));
    } else {
      pts.push(new THREE.Vector3(x, y, z1));
    }
  }
  return new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.25);
}

/**
 * Exposable Hero Mid-Rise Passive House Apartment Block & Hero Passive House Townhouse/Detached House.
 */
export function createInteriors(scene, mats = null, layout = WORLD_LAYOUT, options = {}) {
  const rawMats = mats && mats.materials ? mats.materials : mats || {};
  const ownedGeometries = [];
  const ownedMaterials = [];
  const aptFadeBindings = [];
  const houseFadeBindings = [];

  const trackGeom = (g) => {
    ownedGeometries.push(g);
    return g;
  };

  const trackMat = (m) => {
    ownedMaterials.push(m);
    return m;
  };

  const makeMat = (params) => trackMat(new THREE.MeshStandardMaterial(params));

  const sharedOrFallback = (key, fallbackParams) => {
    if (rawMats[key]) return rawMats[key];
    return makeMat(fallbackParams);
  };

  // Read-only architectural materials (never mutated)
  const matBrick = sharedOrFallback('brick', { color: 0x9c4f3d, roughness: 0.88, metalness: 0.04 });
  const matSandstone = sharedOrFallback('sandstone', { color: 0xcbbba0, roughness: 0.82, metalness: 0.05 });
  const matTimber = sharedOrFallback('timber', { color: 0xa67346, roughness: 0.74, metalness: 0.03 });
  const matConcrete = sharedOrFallback('ggbsConcrete', { color: 0x94a3b8, roughness: 0.84, metalness: 0.08 });
  const matSteel = sharedOrFallback('brushedSteel', { color: 0xcbd5e1, roughness: 0.30, metalness: 0.88 });
  const matCopper = sharedOrFallback('copper', { color: 0xd98254, roughness: 0.26, metalness: 0.92 });
  const matSlatePv = sharedOrFallback('slatePv', { color: 0x1e293b, roughness: 0.24, metalness: 0.38 });
  const matSlate = sharedOrFallback('slate', { color: 0x334155, roughness: 0.64, metalness: 0.08 });
  const matIron = sharedOrFallback('ductileIron', { color: 0x2c3540, roughness: 0.56, metalness: 0.68 });
  const matPaver = sharedOrFallback('plazaPaver', { color: 0x94a3b8, roughness: 0.80, metalness: 0.04 });
  const matGrass = sharedOrFallback('parkGrass', { color: 0x3a6b48, roughness: 0.92, metalness: 0.02 });
  const matGlazingStatic = sharedOrFallback('glazing', {
    color: 0x93c5fd,
    roughness: 0.08,
    metalness: 0.12,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // Cloned materials exclusively for fading cutaway assemblies (shared mats untouched)
  const matDarkTrim = makeMat({ color: 0x1e293b, roughness: 0.45, metalness: 0.35 });
  function cloneForFade(targetList, baseMat, fallbackParams) {
    const m = baseMat ? baseMat.clone() : new THREE.MeshStandardMaterial(fallbackParams);
    trackMat(m);
    targetList.push({
      mat: m,
      baseOpacity: m.opacity ?? 1.0,
      baseTransparent: Boolean(m.transparent),
      baseDepthWrite: m.depthWrite !== undefined ? m.depthWrite : true,
      lastTransparent: Boolean(m.transparent),
    });
    return m;
  }

  const aptFadeBrick = cloneForFade(aptFadeBindings, matBrick, { color: 0x9c4f3d, roughness: 0.88 });
  const aptFadeSandstone = cloneForFade(aptFadeBindings, matSandstone, { color: 0xcbbba0, roughness: 0.82 });
  const aptFadeTimber = cloneForFade(aptFadeBindings, matTimber, { color: 0xa67346, roughness: 0.74 });
  const aptFadeDark = cloneForFade(aptFadeBindings, matDarkTrim, { color: 0x1e293b, roughness: 0.45, metalness: 0.35 });
  const aptFadeGlazing = cloneForFade(aptFadeBindings, matGlazingStatic, {
    color: 0x93c5fd,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });

  const houseFadeBrick = cloneForFade(houseFadeBindings, matBrick, { color: 0x9c4f3d, roughness: 0.88 });
  const houseFadeTimber = cloneForFade(houseFadeBindings, matTimber, { color: 0xa67346, roughness: 0.74 });
  const houseFadeSlate = cloneForFade(houseFadeBindings, matSlate, { color: 0x334155, roughness: 0.64 });
  const houseFadePv = cloneForFade(houseFadeBindings, matSlatePv, { color: 0x1e293b, roughness: 0.24 });
  const houseFadeSteel = cloneForFade(houseFadeBindings, matSteel, { color: 0xcbd5e1, roughness: 0.30, metalness: 0.88 });
  const houseFadeGlazing = cloneForFade(houseFadeBindings, matGlazingStatic, {
    color: 0x93c5fd,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });

  // Module-owned semantic interior & MEP materials
  const matPlaster = makeMat({ color: 0xf1ece3, roughness: 0.90, metalness: 0.02 });
  const matOakFloor = makeMat({ color: 0xb98d5c, roughness: 0.68, metalness: 0.04 });
  const matTileFloor = makeMat({ color: 0xcbd5e1, roughness: 0.55, metalness: 0.06 });
  const matSofa = makeMat({ color: 0x3b526b, roughness: 0.88, metalness: 0.02 });
  const matSofaHouse = makeMat({ color: 0x4b6358, roughness: 0.88, metalness: 0.02 });
  const matCushion = makeMat({ color: 0xd97706, roughness: 0.85, metalness: 0.02 });
  const matBed = makeMat({ color: 0xe2e8f0, roughness: 0.86, metalness: 0.02 });
  const matDarkWood = makeMat({ color: 0x5c3d28, roughness: 0.64, metalness: 0.05 });
  const matCeramic = makeMat({ color: 0xf8fafc, roughness: 0.22, metalness: 0.05 });
  const matAppliance = makeMat({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.25 });
  const matPlanterSoil = makeMat({ color: 0x3f2e21, roughness: 0.95, metalness: 0.0 });
  const matShrub = makeMat({ color: 0x2f6f3e, roughness: 0.88, metalness: 0.02 });
  const matWarmGlow = makeMat({
    color: 0xfef3c7,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.72,
    roughness: 0.35,
  });

  // Colour-coded internal MEP pipe materials
  const matSupplyAmber = makeMat({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.38,
    roughness: 0.32,
    metalness: 0.45,
  });
  const matReturnBlue = makeMat({
    color: 0x0284c7,
    emissive: 0x0369a1,
    emissiveIntensity: 0.30,
    roughness: 0.34,
    metalness: 0.45,
  });
  const matDhwHot = makeMat({
    color: 0xfb7185,
    emissive: 0xe11d48,
    emissiveIntensity: 0.42,
    roughness: 0.30,
    metalness: 0.40,
  });
  const matGradeBPurple = makeMat({
    color: 0x9333ea,
    emissive: 0x7e22ce,
    emissiveIntensity: 0.34,
    roughness: 0.36,
    metalness: 0.35,
  });
  const matPotableCyan = makeMat({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.32,
    roughness: 0.28,
    metalness: 0.48,
  });
  const matRainBlue = makeMat({
    color: 0x60a5fa,
    emissive: 0x2563eb,
    emissiveIntensity: 0.22,
    roughness: 0.35,
    metalness: 0.42,
  });
  const matHiuLed = makeMat({
    color: 0xffedd5,
    emissive: 0xf97316,
    emissiveIntensity: 1.35,
    roughness: 0.2,
  });

  // Shared internal primitive geometries (tracked for disposal)
  const gUnitBox = trackGeom(new THREE.BoxGeometry(1, 1, 1));
  const gUnitCyl = trackGeom(new THREE.CylinderGeometry(1, 1, 1, 12));
  const gHoseCoil = trackGeom(new THREE.TorusGeometry(0.16, 0.025, 8, 20));
  const gParticleSphere = trackGeom(new THREE.SphereGeometry(0.036, 8, 6));

  function addBox(parent, w, h, d, x, y, z, mat, castShadow = true, receiveShadow = true) {
    const mesh = new THREE.Mesh(gUnitBox, mat);
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    parent.add(mesh);
    return mesh;
  }

  function addCyl(parent, r, h, x, y, z, mat, axis = 'y') {
    const mesh = new THREE.Mesh(gUnitCyl, mat);
    mesh.scale.set(r, h, r);
    mesh.position.set(x, y, z);
    if (axis === 'x') mesh.rotation.z = Math.PI * 0.5;
    else if (axis === 'z') mesh.rotation.x = Math.PI * 0.5;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function addTube(parent, pts, radius, mat, segs = 28) {
    const curve = pts instanceof THREE.Curve ? pts : new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.22);
    const geom = trackGeom(new THREE.TubeGeometry(curve, segs, radius, 8, false));
    const mesh = new THREE.Mesh(geom, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return { mesh, curve };
  }

  // Reusable Instant HIU Builder (zero stored tank — plate HX + status strip)
  function buildInstantHIU(parent, x, y, z, facing = '+Z') {
    const hiu = new THREE.Group();
    hiu.position.set(x, y, z);
    if (facing === '-Z') hiu.rotation.y = Math.PI;
    // Brushed steel housing frame (open front cutaway)
    addBox(hiu, 0.54, 0.62, 0.04, 0, 0, -0.09, matSteel);
    addBox(hiu, 0.04, 0.62, 0.20, -0.25, 0, 0, matSteel);
    addBox(hiu, 0.04, 0.62, 0.20, 0.25, 0, 0, matSteel);
    addBox(hiu, 0.54, 0.04, 0.20, 0, 0.29, 0, matSteel);
    addBox(hiu, 0.54, 0.04, 0.20, 0, -0.29, 0, matSteel);
    // Copper brazed-plate heat exchanger core inside (tankless!)
    for (let p = 0; p < 5; p++) {
      addBox(hiu, 0.22, 0.34, 0.018, -0.06, 0.02, -0.04 + p * 0.026, matCopper, false, false);
    }
    // Electronic modulation manifold + >= 60 °C active LED bar
    addBox(hiu, 0.14, 0.26, 0.10, 0.14, 0.04, -0.01, matDarkTrim, false, false);
    addBox(hiu, 0.12, 0.035, 0.02, 0.14, 0.19, 0.05, matHiuLed, false, false);
    // Bottom port stubs (Supply 70°C, Return 35°C, DHW >=60°C, Cold Potable)
    addCyl(hiu, 0.022, 0.14, -0.17, -0.34, 0.02, matSupplyAmber);
    addCyl(hiu, 0.022, 0.14, -0.06, -0.34, 0.02, matReturnBlue);
    addCyl(hiu, 0.020, 0.14, 0.06, -0.34, 0.02, matDhwHot);
    addCyl(hiu, 0.020, 0.14, 0.17, -0.34, 0.02, matPotableCyan);
    parent.add(hiu);
  }

  // Reusable EN 1717 Type AA/AB Physical Air-Gap Break Assembly
  function buildAirGapUnit(parent, x, y, z) {
    const ag = new THREE.Group();
    ag.position.set(x, y, z);
    // Backplate
    addBox(ag, 0.44, 0.66, 0.04, 0, 0, -0.11, matSteel);
    // Upper potable mains feed spout
    addCyl(ag, 0.024, 0.16, -0.08, 0.24, 0.0, matPotableCyan);
    addCyl(ag, 0.038, 0.05, -0.08, 0.15, 0.0, matSteel);
    // Visible 0.12 m physical air-gap void with cyan droplet indicator
    addCyl(ag, 0.012, 0.04, -0.08, 0.08, 0.0, matPotableCyan);
    // Lower receiving break cistern (glass front + steel housing)
    addBox(ag, 0.36, 0.24, 0.18, 0, -0.14, -0.01, matSteel);
    addBox(ag, 0.30, 0.16, 0.02, 0, -0.14, 0.085, matGlazingStatic, false, false);
    addBox(ag, 0.30, 0.10, 0.14, 0, -0.17, -0.01, matPotableCyan, false, false);
    parent.add(ag);
  }

  function buildBathroomSet(parent, xBase, floorY, zBase, flipX = 1) {
    // Toilet (white ceramic bowl + cistern)
    addBox(parent, 0.34, 0.36, 0.16, xBase, floorY + 0.46, zBase + 0.12, matCeramic);
    addBox(parent, 0.30, 0.26, 0.36, xBase, floorY + 0.20, zBase + 0.28, matCeramic);
    // Shower stall (tray + glass screen + grounded riser + wall mixer + showerhead arm)
    addBox(parent, 0.68, 0.05, 0.68, xBase + flipX * 0.62, floorY + 0.025, zBase + 0.34, matTileFloor);
    addBox(parent, 0.02, 0.88, 0.66, xBase + flipX * 0.28, floorY + 0.46, zBase + 0.34, matGlazingStatic, false, false);
    addCyl(parent, 0.016, 0.87, xBase + flipX * 0.62, floorY + 0.485, zBase + 0.06, matSteel);
    addCyl(parent, 0.018, 0.14, xBase + flipX * 0.62, floorY + 0.48, zBase - 0.01, matSteel, 'z');
    addCyl(parent, 0.014, 0.10, xBase + flipX * 0.62, floorY + 0.90, zBase + 0.10, matSteel, 'z');
    addCyl(parent, 0.06, 0.03, xBase + flipX * 0.62, floorY + 0.90, zBase + 0.14, matSteel);
    // Vanity basin
    addBox(parent, 0.46, 0.42, 0.34, xBase - flipX * 0.50, floorY + 0.21, zBase + 0.18, matDarkWood);
    addBox(parent, 0.48, 0.08, 0.36, xBase - flipX * 0.50, floorY + 0.46, zBase + 0.18, matCeramic);
    // Washing machine beside bathroom
    addBox(parent, 0.46, 0.58, 0.46, xBase, floorY + 0.29, zBase + 1.05, matAppliance);
    addCyl(parent, 0.14, 0.04, xBase - flipX * 0.22, floorY + 0.30, zBase + 1.05, matDarkTrim, 'x');
  }

  function buildLivingKitchen(parent, xCenter, floorY, zRear, zFront, flipDir = 1) {
    // Living area rug & sofa
    addBox(parent, 1.55, 0.02, 1.15, xCenter - flipDir * 0.35, floorY + 0.01, zFront - 0.85, matSandstone, false, true);
    addBox(parent, 1.45, 0.24, 0.56, xCenter - flipDir * 0.35, floorY + 0.14, zFront - 0.45, matSofa);
    addBox(parent, 1.45, 0.22, 0.14, xCenter - flipDir * 0.35, floorY + 0.36, zFront - 0.24, matSofa);
    addBox(parent, 0.24, 0.14, 0.18, xCenter - flipDir * 0.75, floorY + 0.32, zFront - 0.42, matCushion);
    // Coffee table
    addBox(parent, 0.68, 0.05, 0.42, xCenter - flipDir * 0.35, floorY + 0.24, zFront - 1.10, matDarkWood);
    addBox(parent, 0.54, 0.20, 0.30, xCenter - flipDir * 0.35, floorY + 0.11, zFront - 1.10, matDarkTrim);
    // Warm ceiling light strip
    addBox(parent, 1.2, 0.03, 0.14, xCenter, floorY + 1.10, (zRear + zFront) * 0.5, matWarmGlow, false, false);
    // Kitchen counter + sink + induction hob along rear wall
    addBox(parent, 1.55, 0.54, 0.52, xCenter + flipDir * 0.85, floorY + 0.27, zRear + 0.30, matDarkWood);
    addBox(parent, 1.58, 0.05, 0.56, xCenter + flipDir * 0.85, floorY + 0.56, zRear + 0.30, matTileFloor);
    addBox(parent, 0.42, 0.02, 0.34, xCenter + flipDir * 0.55, floorY + 0.59, zRear + 0.30, matSteel, false, false);
    addBox(parent, 0.44, 0.02, 0.34, xCenter + flipDir * 1.15, floorY + 0.59, zRear + 0.30, matDarkTrim, false, false);
    // Potable tap over kitchen sink
    addCyl(parent, 0.015, 0.16, xCenter + flipDir * 0.55, floorY + 0.66, zRear + 0.18, matSteel);
  }

  const root = new THREE.Group();
  root.name = 'hero_interiors';
  scene.add(root);

  const particleSpecs = [];

  // ==========================================================================
  // 1. HERO MID-RISE PASSIVE HOUSE APARTMENT BLOCK (34, 0, -26), 12 x 8, +Z
  // ==========================================================================
  const aptOrigin = layout.HERO_APARTMENT_POS || { x: 34, y: 0, z: -26, width: 12, depth: 8 };
  const aptGroup = tagInspectable(new THREE.Group(), 'hero_apartment');
  aptGroup.name = 'hero_apartment';
  aptGroup.position.set(aptOrigin.x, aptOrigin.y, aptOrigin.z);
  root.add(aptGroup);

  // Site plinth (y = -0.02..+0.06, cleanly above groundDeck top -0.02)
  addBox(aptGroup, 11.8, 0.08, 7.8, 0, 0.02, 0, matPaver, false, true);
  // Planter beds along rear/west perimeter
  addBox(aptGroup, 11.4, 0.12, 0.52, 0, 0.12, -3.62, matGrass);
  addBox(aptGroup, 0.52, 0.12, 6.9, -5.58, 0.12, -0.15, matGrass);
  addBox(aptGroup, 2.2, 0.04, 0.85, 0, 0.08, 3.45, matSandstone, false, true);

  // Service Entry Foundation Collars matching WORLD anchor coordinates:
  // (33.3, 0.06, -28.9) -> local (-0.7, 0.06, -2.9)
  // (34.0, 0.06, -28.9) -> local ( 0.0, 0.06, -2.9)
  // (34.7, 0.06, -28.9) -> local (+0.7, 0.06, -2.9)
  const APT_STUB_X = { supply: -0.7, ret: 0.0, rain: 0.7 };
  const APT_STUB_Z = -2.9;
  addCyl(aptGroup, 0.14, 0.16, APT_STUB_X.supply, 0.10, APT_STUB_Z, matSteel);
  addCyl(aptGroup, 0.14, 0.16, APT_STUB_X.ret, 0.10, APT_STUB_Z, matSteel);
  addCyl(aptGroup, 0.14, 0.16, APT_STUB_X.rain, 0.10, APT_STUB_Z, matSteel);

  const floorH = 1.25;
  const numFloors = 5;
  const aptTopY = 0.06 + numFloors * floorH; // 6.31

  // Grounded structural shell (NEVER moves/fades -> zero floating slabs/roof)
  const aptShell = new THREE.Group();
  aptShell.name = 'hero_apartment_shell';
  aptGroup.add(aptShell);

  // Rear -Z load-bearing brick wall + warm interior plaster lining (0.02 inset avoids Z-fighting)
  addBox(aptShell, 10.51, aptTopY - 0.06, 0.22, -0.095, 0.06 + (aptTopY - 0.06) * 0.5, -3.36, matBrick);
  addBox(aptShell, 10.18, aptTopY - 0.16, 0.02, -0.04, 0.06 + (aptTopY - 0.16) * 0.5, -3.24, matPlaster, false, true);

  // West -X load-bearing end wall + plaster lining (clear of rear wall z=-3.25 and front facade z=+2.99)
  addBox(aptShell, 0.22, aptTopY - 0.06, 6.23, -5.24, 0.06 + (aptTopY - 0.06) * 0.5, -0.135, matBrick);
  addBox(aptShell, 0.02, aptTopY - 0.16, 6.12, -5.12, 0.06 + (aptTopY - 0.16) * 0.5, -0.18, matPlaster, false, true);

  // Grounded East structural columns (front + rear) + central stair/MEP core
  addBox(aptShell, 0.18, aptTopY - 0.06, 0.18, 5.04, 0.06 + (aptTopY - 0.06) * 0.5, 2.86, matConcrete);
  addBox(aptShell, 0.18, aptTopY - 0.06, 0.18, 5.04, 0.06 + (aptTopY - 0.06) * 0.5, -3.32, matConcrete);
  addBox(aptShell, 0.10, aptTopY - 0.06, 1.85, -0.92, 0.06 + (aptTopY - 0.06) * 0.5, -2.30, matPlaster);
  addBox(aptShell, 0.10, aptTopY - 0.06, 1.85, 0.92, 0.06 + (aptTopY - 0.06) * 0.5, -2.30, matPlaster);

  // 5 Floor slabs + Roof slab (stopping at x=+5.05, z=+2.90 for 0.02 reveal behind cutaway)
  for (let f = 0; f <= numFloors; f++) {
    const sy = 0.06 + f * floorH;
    const thickness = f === numFloors ? 0.14 : 0.10;
    const matSlab = f === numFloors ? matSlate : matConcrete;
    addBox(aptShell, 10.22, thickness, 6.18, -0.02, sy + thickness * 0.5, -0.18, matSlab, true, true);
    if (f < numFloors) {
      // Interior oak & bathroom tile floor toppings above slab (no coplanar clash)
      addBox(aptShell, 7.6, 0.02, 5.95, -1.25, sy + thickness + 0.01, -0.18, matOakFloor, false, true);
      addBox(aptShell, 2.35, 0.02, 5.95, 3.80, sy + thickness + 0.01, -0.18, matTileFloor, false, true);
    }
  }

  // Roof parapets on grounded rear (-Z) and west (-X) edges (disjoint at corner & clear of cutaway)
  addBox(aptShell, 10.50, 0.22, 0.18, -0.10, aptTopY + 0.20, -3.36, matSandstone);
  addBox(aptShell, 0.18, 0.22, 6.22, -5.24, aptTopY + 0.20, -0.14, matSandstone);

  // Inert PV / Slate Roof Array (4 tilted rows on brushed steel racks)
  for (let r = 0; r < 4; r++) {
    const rz = -2.45 + r * 1.45;
    addBox(aptShell, 8.4, 0.10, 0.08, -0.1, aptTopY + 0.22, rz - 0.22, matSteel);
    const pv = addBox(aptShell, 8.6, 0.05, 0.92, -0.1, aptTopY + 0.34, rz, matSlatePv);
    pv.rotation.x = 0.28;
  }

  // Inert PV Roof Gutters + 2 Vertical Rainwater Downspouts feeding ground rainwater manifold
  addBox(aptShell, 10.4, 0.08, 0.12, -0.05, aptTopY + 0.04, -3.52, matSteel);
  // Visible East-side gutter return, hopper box & downspout along grounded East-Rear corner (+5.10, -3.38)
  addBox(aptShell, 0.12, 0.08, 1.4, 5.10, aptTopY + 0.04, -2.85, matSteel);
  addBox(aptShell, 0.18, 0.14, 0.18, 5.10, aptTopY + 0.01, -3.38, matSteel);
  addCyl(aptShell, 0.055, aptTopY + 0.02, -4.85, (aptTopY + 0.02) * 0.5, -3.52, matIron);
  addCyl(aptShell, 0.055, aptTopY + 0.02, 5.10, (aptTopY + 0.02) * 0.5, -3.38, matIron);
  // Collector header along rear plinth into rainwaterNonPotable stub (+0.7, 0.06, -2.9)
  addTube(
    aptShell,
    [
      new THREE.Vector3(-4.85, 0.14, -3.52),
      new THREE.Vector3(-2.1, 0.14, -3.52),
      new THREE.Vector3(APT_STUB_X.rain, 0.14, APT_STUB_Z),
    ],
    0.045,
    matRainBlue,
    18
  );
  addTube(
    aptShell,
    [
      new THREE.Vector3(5.10, 0.14, -3.38),
      new THREE.Vector3(2.8, 0.14, -3.42),
      new THREE.Vector3(APT_STUB_X.rain, 0.14, APT_STUB_Z),
    ],
    0.045,
    matRainBlue,
    18
  );

  // Vertical MEP Riser Stacks inside Central Core (y = 0.06..5.90)
  const aptPotableX = 0.35;
  const aptPotableZ = -2.55;
  addCyl(aptShell, 0.045, 5.75, APT_STUB_X.supply, 2.94, APT_STUB_Z, matSupplyAmber);
  addCyl(aptShell, 0.045, 5.75, APT_STUB_X.ret, 2.94, APT_STUB_Z, matReturnBlue);
  addCyl(aptShell, 0.042, 5.75, APT_STUB_X.rain, 2.94, APT_STUB_Z, matGradeBPurple);
  addCyl(aptShell, 0.036, 5.15, aptPotableX, 3.24, aptPotableZ, matPotableCyan);

  // Ground-floor EN 1717 Type AA/AB Physical Air-Gap Break Tank + Top-floor visible display unit in Central Core
  buildAirGapUnit(aptShell, -0.15, 0.62, -2.25);
  const topFloorY = 0.06 + (numFloors - 1) * floorH + 0.12;
  buildAirGapUnit(aptShell, -0.15, topFloorY + 0.52, -2.45);
  addTube(
    aptShell,
    [
      new THREE.Vector3(-0.15, 0.48, -2.25),
      new THREE.Vector3(0.20, 0.48, -2.42),
      new THREE.Vector3(aptPotableX, 0.68, aptPotableZ),
    ],
    0.028,
    matPotableCyan,
    12
  );

  // Populate Levels 0..4 Interiors & MEP Loops
  const aptUfhCurves = [];
  const aptDhwCurves = [];
  const aptPurpleCurves = [];
  const aptPotableCurves = [];

  for (let f = 0; f < numFloors; f++) {
    const floorTop = 0.06 + f * floorH + 0.12;

    // Stair flight in central core
    if (f < numFloors - 1) {
      for (let s = 0; s < 5; s++) {
        addBox(
          aptShell,
          0.76,
          0.06,
          0.24,
          0,
          floorTop + 0.14 + s * 0.22,
          -1.45 + s * 0.24,
          matTimber
        );
      }
    }

    // Left Wing Living + Kitchen + Potable tap + front dining set
    buildLivingKitchen(aptShell, -3.1, floorTop, -3.15, 2.55, 1);
    addBox(aptShell, 0.85, 0.04, 0.55, -2.10, floorTop + 0.36, 0.95, matDarkWood);
    addBox(aptShell, 0.66, 0.34, 0.38, -2.10, floorTop + 0.17, 0.95, matDarkTrim);

    // Right Wing Instant HIU (zero stored tank!) + Bathroom/WC/Laundry
    buildInstantHIU(aptShell, 1.45, floorTop + 0.60, -3.02, '+Z');
    buildBathroomSet(aptShell, 3.95, floorTop, -2.15, 1);

    // 70°C Supply & 35°C Return branches from central risers to Instant HIU
    addTube(
      aptShell,
      [
        new THREE.Vector3(APT_STUB_X.supply, floorTop + 0.26, APT_STUB_Z),
        new THREE.Vector3(0.45, floorTop + 0.26, -2.98),
        new THREE.Vector3(1.28, floorTop + 0.26, -3.00),
      ],
      0.022,
      matSupplyAmber,
      10
    );
    addTube(
      aptShell,
      [
        new THREE.Vector3(1.39, floorTop + 0.20, -3.00),
        new THREE.Vector3(0.75, floorTop + 0.20, -2.92),
        new THREE.Vector3(APT_STUB_X.ret, floorTop + 0.20, APT_STUB_Z),
      ],
      0.022,
      matReturnBlue,
      10
    );

    // Radiant UFH Serpentine Loops (floorTop + 0.032) in Left & Right living rooms
    const ufhLeft = makeSerpentineCurve(-4.55, -1.45, -0.25, 2.15, floorTop + 0.032, 3);
    addTube(aptShell, ufhLeft, 0.020, matSupplyAmber, 32);
    const ufhRight = makeSerpentineCurve(1.40, 3.25, -0.25, 2.15, floorTop + 0.032, 2);
    addTube(aptShell, ufhRight, 0.020, matSupplyAmber, 24);
    if (f === 1 || f === 3) {
      aptUfhCurves.push(ufhLeft, ufhRight);
    }

    // Instant >=60°C DHW pipe from HIU to shower/basin
    const dhwBranch = addTube(
      aptShell,
      [
        new THREE.Vector3(1.51, floorTop + 0.30, -3.00),
        new THREE.Vector3(2.45, floorTop + 0.65, -2.55),
        new THREE.Vector3(4.55, floorTop + 0.85, -2.01),
      ],
      0.018,
      matDhwHot,
      14
    );
    if (f === 2 || f === 4) aptDhwCurves.push(dhwBranch.curve);

    // Grade B Purple Non-Potable branch to WC cistern & Washing Machine
    const purpleBranch = addTube(
      aptShell,
      [
        new THREE.Vector3(APT_STUB_X.rain, floorTop + 0.38, APT_STUB_Z),
        new THREE.Vector3(2.40, floorTop + 0.38, -2.55),
        new THREE.Vector3(3.95, floorTop + 0.44, -2.03),
        new THREE.Vector3(3.95, floorTop + 0.44, -1.10),
      ],
      0.020,
      matGradeBPurple,
      16
    );
    if (f === 1 || f === 3) aptPurpleCurves.push(purpleBranch.curve);

    // Segregated Potable Cold Main (downstream of EN 1717 Air-Gap) to Kitchen tap
    const potBranch = addTube(
      aptShell,
      [
        new THREE.Vector3(aptPotableX, floorTop + 0.44, aptPotableZ),
        new THREE.Vector3(-0.95, floorTop + 0.48, -2.85),
        new THREE.Vector3(-1.70, floorTop + 0.56, -2.94),
      ],
      0.018,
      matPotableCyan,
      12
    );
    if (f === 2 || f === 4) aptPotableCurves.push(potBranch.curve);
  }

  // Sliding/Fading Cutaway Assembly for Hero Apartment (+Z Front Facade & +X East Edge Slab/Wall)
  const aptCutawayGroup = new THREE.Group();
  aptCutawayGroup.name = 'hero_apartment_cutaway';
  aptGroup.add(aptCutawayGroup);

  const aptFrontFacade = new THREE.Group();
  aptCutawayGroup.add(aptFrontFacade);
  // Front +Z piers & floor band spandrels (at z = +3.07, clear of aptShell z<=2.98 and aptEastWall z<=2.98)
  for (let f = 0; f < numFloors; f++) {
    const fy = 0.06 + f * floorH;
    // Sandstone slab-edge spandrel (x in [-5.35, +5.31], y in [fy, fy+0.24], z in [2.99, 3.15])
    addBox(aptFrontFacade, 10.66, 0.24, 0.16, -0.02, fy + 0.12, 3.07, aptFadeSandstone);
    // Brick piers (left [-5.35,-4.64], center-left [-1.36,-0.74], center-right [0.64,1.26], right [4.51,5.31])
    addBox(aptFrontFacade, 0.71, floorH - 0.24, 0.16, -4.995, fy + 0.745, 3.07, aptFadeBrick);
    addBox(aptFrontFacade, 0.62, floorH - 0.24, 0.16, -1.05, fy + 0.745, 3.07, aptFadeBrick);
    addBox(aptFrontFacade, 0.62, floorH - 0.24, 0.16, 0.95, fy + 0.745, 3.07, aptFadeBrick);
    addBox(aptFrontFacade, 0.80, floorH - 0.24, 0.16, 4.91, fy + 0.745, 3.07, aptFadeBrick);

    // Triple-glazed windows (y in [fy+0.25, fy+1.15], z in [3.05, 3.08] -> clear of mullions/transoms/lobby door)
    addBox(aptFrontFacade, 3.24, 0.90, 0.03, -3.00, fy + 0.70, 3.065, aptFadeGlazing, false, false);
    addBox(aptFrontFacade, 3.21, 0.90, 0.03, 2.885, fy + 0.70, 3.065, aptFadeGlazing, false, false);
    // Dark window mullions strictly in front of glazing (z in [3.0925, 3.1175]) & below transoms
    addBox(aptFrontFacade, 0.05, 0.89, 0.025, -3.00, fy + 0.695, 3.105, aptFadeDark, false, false);
    addBox(aptFrontFacade, 0.05, 0.89, 0.025, 2.885, fy + 0.695, 3.105, aptFadeDark, false, false);
    // Horizontal transoms (y in [fy+1.155, fy+1.205], z in [3.03, 3.11])
    addBox(aptFrontFacade, 3.24, 0.05, 0.08, -3.00, fy + 1.18, 3.07, aptFadeDark, false, false);
    addBox(aptFrontFacade, 1.34, 0.05, 0.08, -0.05, fy + 1.18, 3.07, aptFadeDark, false, false);
    addBox(aptFrontFacade, 3.21, 0.05, 0.08, 2.885, fy + 1.18, 3.07, aptFadeDark, false, false);

    if (f === 0) {
      // Ground-floor timber lobby door + left/right sidelight glazing (disjoint X intervals)
      addBox(aptFrontFacade, 0.88, 0.90, 0.08, -0.05, fy + 0.70, 3.07, aptFadeTimber);
      addBox(aptFrontFacade, 0.22, 0.90, 0.03, -0.615, fy + 0.70, 3.065, aptFadeGlazing, false, false);
      addBox(aptFrontFacade, 0.22, 0.90, 0.03, 0.515, fy + 0.70, 3.065, aptFadeGlazing, false, false);
    } else {
      addBox(aptFrontFacade, 1.34, 0.90, 0.03, -0.05, fy + 0.70, 3.065, aptFadeGlazing, false, false);
      addBox(aptFrontFacade, 0.05, 0.89, 0.025, -0.05, fy + 0.695, 3.105, aptFadeDark, false, false);
    }

    // Timber Juliet balcony spandrel accents strictly outboard of facade (z in [3.155, 3.195])
    addBox(aptFrontFacade, 1.35, 0.32, 0.04, -3.00, fy + 0.41, 3.175, aptFadeTimber);
    addBox(aptFrontFacade, 1.35, 0.32, 0.04, 2.885, fy + 0.41, 3.175, aptFadeTimber);
  }
  // Upper +Z parapet trim
  addBox(aptFrontFacade, 10.66, 0.28, 0.16, -0.02, aptTopY + 0.14, 3.07, aptFadeSandstone);

  const aptEastWall = new THREE.Group();
  aptCutawayGroup.add(aptEastWall);
  // East +X edge slab & end-wall (at x in [5.17, 5.31], z in [-3.47, +2.98] -> strictly clear of aptFrontFacade z>=2.99 & aptShell)
  for (let f = 0; f < numFloors; f++) {
    const fy = 0.06 + f * floorH;
    addBox(aptEastWall, 0.14, 0.24, 6.45, 5.24, fy + 0.12, -0.245, aptFadeSandstone);
    addBox(aptEastWall, 0.14, floorH - 0.24, 1.36, 5.24, fy + 0.745, -2.75, aptFadeBrick);
    addBox(aptEastWall, 0.14, floorH - 0.24, 1.25, 5.24, fy + 0.745, 2.355, aptFadeBrick);
    addBox(aptEastWall, 0.05, floorH - 0.34, 3.78, 5.24, fy + 0.74, -0.17, aptFadeGlazing, false, false);
  }
  addBox(aptEastWall, 0.14, 0.28, 6.45, 5.24, aptTopY + 0.14, -0.245, aptFadeSandstone);

  // ==========================================================================
  // 2. HERO PASSIVE HOUSE TOWNHOUSE / DETACHED HOUSE (62, 0, 25), 8 x 7, -Z
  // ==========================================================================
  const houseOrigin = layout.HERO_HOUSE_POS || { x: 62, y: 0, z: 25, width: 8, depth: 7 };
  const houseGroup = tagInspectable(new THREE.Group(), 'hero_house');
  houseGroup.name = 'hero_house';
  houseGroup.position.set(houseOrigin.x, houseOrigin.y, houseOrigin.z);
  root.add(houseGroup);

  // Site lawn plinth (y = -0.02..+0.06) + front garden path + irrigated planter bed
  addBox(houseGroup, 7.8, 0.08, 6.8, 0, 0.02, 0, matGrass, false, true);
  addBox(houseGroup, 1.15, 0.04, 1.9, -0.35, 0.08, -2.45, matPaver, false, true);
  // Raised garden planter bed facing camera (-X, -Z)
  addBox(houseGroup, 2.1, 0.28, 1.35, -2.55, 0.20, -2.15, matBrick);
  addBox(houseGroup, 1.9, 0.04, 1.15, -2.55, 0.35, -2.15, matPlanterSoil, false, true);
  addBox(houseGroup, 0.55, 0.26, 0.55, -2.95, 0.48, -2.15, matShrub);
  addBox(houseGroup, 0.48, 0.22, 0.48, -2.20, 0.46, -2.05, matShrub);

  // Service Entry Foundation Collars matching exact WORLD anchor coordinates:
  // (63.2, 0.06, 27.3) -> local (+1.2, 0.06, +2.3)
  // (63.7, 0.06, 27.3) -> local (+1.7, 0.06, +2.3)
  // (64.2, 0.06, 27.3) -> local (+2.2, 0.06, +2.3)
  const HSE_STUB_X = { supply: 1.2, ret: 1.7, rain: 2.2 };
  const HSE_STUB_Z = 2.3;
  addCyl(houseGroup, 0.12, 0.16, HSE_STUB_X.supply, 0.10, HSE_STUB_Z, matSteel);
  addCyl(houseGroup, 0.12, 0.16, HSE_STUB_X.ret, 0.10, HSE_STUB_Z, matSteel);
  addCyl(houseGroup, 0.12, 0.16, HSE_STUB_X.rain, 0.10, HSE_STUB_Z, matSteel);

  // Grounded structural shell for Hero House (shifted +0.6 X, +0.55 Z -> front/west garden apron visible)
  const houseShell = new THREE.Group();
  houseShell.name = 'hero_house_shell';
  houseGroup.add(houseShell);

  // Rear +Z wall & East +X wall + interior plaster lining (disjoint at corners & clear of West columns)
  addBox(houseShell, 5.44, 3.50, 0.18, 0.68, 1.81, 2.76, matBrick);
  addBox(houseShell, 5.26, 3.40, 0.02, 0.60, 1.80, 2.66, matPlaster, false, true);
  addBox(houseShell, 0.18, 3.50, 4.41, 3.31, 1.81, 0.455, matBrick);
  addBox(houseShell, 0.02, 3.40, 4.30, 3.21, 1.80, 0.50, matPlaster, false, true);

  // Grounded West-North corner columns + West tie-beam + king-post & rear-slope rafter + central partition -> ZERO floating roof!
  addBox(houseShell, 0.15, 3.50, 0.15, -2.12, 1.81, -1.67, matDarkTrim);
  addBox(houseShell, 0.15, 3.50, 0.15, -2.12, 1.81, 2.76, matDarkTrim);
  addBox(houseShell, 0.13, 0.13, 4.50, -2.12, 3.56, 0.55, matDarkTrim);
  addBox(houseShell, 0.13, 1.24, 0.13, -2.12, 4.18, 0.55, matDarkTrim);
  const westRafter = addBox(houseShell, 0.12, 0.11, 2.54, -2.12, 4.16, 1.68, matDarkTrim);
  westRafter.rotation.x = 0.48;
  addBox(houseShell, 0.08, 3.40, 2.25, 0.20, 1.80, 1.54, matPlaster);

  // Triangular gable end geometry (z = -1.70..+2.76, y = 3.56..4.82 -> extruded along X)
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-2.23, 0);
  gableShape.lineTo(2.23, 0);
  gableShape.lineTo(0, 1.26);
  gableShape.closePath();
  const gableGeom = trackGeom(new THREE.ExtrudeGeometry(gableShape, { depth: 0.05, bevelEnabled: false }));
  gableGeom.rotateY(Math.PI * 0.5);
  // East (+X = 3.28) grounded gable wall
  const eastGable = new THREE.Mesh(gableGeom, matTimber);
  eastGable.scale.set(1.6, 1, 1);
  eastGable.position.set(3.28, 3.56, 0.53);
  eastGable.castShadow = true;
  eastGable.receiveShadow = true;
  houseShell.add(eastGable);

  // Ground Floor Slab (y = 0.06..0.16) + First Floor Slab (y = 1.92..2.02) + Ceiling tie beam
  addBox(houseShell, 5.36, 0.10, 4.28, 0.58, 0.11, 0.54, matConcrete, false, true);
  addBox(houseShell, 4.20, 0.02, 4.18, 0.02, 0.17, 0.54, matOakFloor, false, true);
  addBox(houseShell, 1.15, 0.02, 4.18, 2.62, 0.17, 0.54, matTileFloor, false, true);

  addBox(houseShell, 5.36, 0.10, 4.28, 0.58, 1.97, 0.54, matConcrete, true, true);
  addBox(houseShell, 3.20, 0.02, 4.18, -0.45, 2.03, 0.54, matOakFloor, false, true);
  addBox(houseShell, 2.15, 0.02, 4.18, 2.12, 2.03, 0.54, matTileFloor, false, true);

  // Rear (+Z) Pitched Roof Slope + Ridge Beam + Inert PV Array + Gutter + Downspout (GROUNDED)
  addBox(houseShell, 5.76, 0.14, 0.14, 0.60, 4.82, 0.55, matTimber);
  const rearRoof = addBox(houseShell, 5.76, 0.10, 2.62, 0.60, 4.20, 1.72, matSlate);
  rearRoof.rotation.x = 0.48;
  const rearPv = addBox(houseShell, 4.75, 0.06, 1.75, 0.60, 4.30, 1.72, matSlatePv);
  rearPv.rotation.x = 0.48;
  // Inert PV roof gutter along rear eaves + downspout on visible West-Rear grounded corner
  addBox(houseShell, 5.84, 0.08, 0.12, 0.60, 3.54, 2.92, matSteel);
  addCyl(houseShell, 0.050, 3.46, -2.24, 1.81, 2.78, matIron);
  addTube(
    houseShell,
    [
      new THREE.Vector3(-2.24, 0.14, 2.78),
      new THREE.Vector3(0.45, 0.14, 2.90),
      new THREE.Vector3(HSE_STUB_X.rain, 0.14, HSE_STUB_Z),
    ],
    0.038,
    matRainBlue,
    14
  );

  // House Ground Floor Interiors (y = 0.18..1.92)
  // Living/Dining (-X)
  addBox(houseShell, 1.50, 0.012, 1.15, -1.05, 0.186, 0.15, matSandstone, false, true);
  addBox(houseShell, 1.40, 0.26, 0.56, -1.05, 0.32, 1.15, matSofaHouse);
  addBox(houseShell, 1.40, 0.24, 0.14, -1.05, 0.52, 1.38, matSofaHouse);
  addBox(houseShell, 0.72, 0.05, 0.44, -1.05, 0.42, 0.40, matDarkWood);
  // Dining table & chairs
  addBox(houseShell, 0.90, 0.05, 0.60, -1.10, 0.56, -0.78, matDarkWood);
  addBox(houseShell, 0.72, 0.50, 0.42, -1.10, 0.28, -0.78, matDarkTrim);
  // Timber stair flight up to First Floor (shifted left so air-gap & HIU are completely unobstructed)
  for (let s = 0; s < 6; s++) {
    addBox(houseShell, 0.68, 0.07, 0.26, -0.45, 0.30 + s * 0.28, 0.65 + s * 0.28, matTimber);
  }
  // Kitchen (+X front)
  addBox(houseShell, 1.85, 0.56, 0.52, 1.95, 0.46, -0.80, matDarkWood);
  addBox(houseShell, 1.88, 0.05, 0.56, 1.95, 0.76, -0.80, matTileFloor);
  addBox(houseShell, 0.44, 0.02, 0.34, 1.45, 0.79, -0.80, matSteel, false, false);
  addCyl(houseShell, 0.015, 0.16, 1.45, 0.87, -0.70, matSteel);
  // Utility Alcove (+X rear): Instant HIU + EN 1717 Air-Gap + Washing Machine
  buildInstantHIU(houseShell, 1.65, 1.04, 2.48, '-Z');
  buildAirGapUnit(houseShell, 0.85, 1.02, 2.48);
  addBox(houseShell, 0.52, 0.62, 0.50, 2.65, 0.49, 2.15, matAppliance);
  addCyl(houseShell, 0.16, 0.04, 2.65, 0.50, 1.88, matDarkTrim, 'z');

  // House First Floor Interiors (y = 2.04..3.56)
  // Bedroom (-X)
  addBox(houseShell, 1.35, 0.26, 1.65, -1.05, 2.17, 1.35, matBed);
  addBox(houseShell, 1.42, 0.52, 0.10, -1.05, 2.34, 2.18, matDarkWood);
  addBox(houseShell, 0.48, 0.14, 0.32, -1.38, 2.36, 1.95, matCushion);
  addBox(houseShell, 0.48, 0.14, 0.32, -0.72, 2.36, 1.95, matCushion);
  addBox(houseShell, 0.85, 0.02, 0.95, -1.05, 2.05, -0.35, matSandstone, false, true);
  // Bathroom (+X)
  buildBathroomSet(houseShell, 1.85, 2.04, 1.55, 1);

  // House Vertical MEP Risers from exact WORLD stubs (+1.2, +1.7, +2.2, z=+2.3)
  addTube(
    houseShell,
    [
      new THREE.Vector3(HSE_STUB_X.supply, 0.06, HSE_STUB_Z),
      new THREE.Vector3(HSE_STUB_X.supply, 0.55, 2.44),
      new THREE.Vector3(1.48, 0.72, 2.48),
    ],
    0.026,
    matSupplyAmber,
    10
  );
  addTube(
    houseShell,
    [
      new THREE.Vector3(1.59, 0.72, 2.48),
      new THREE.Vector3(HSE_STUB_X.ret, 0.50, 2.42),
      new THREE.Vector3(HSE_STUB_X.ret, 0.06, HSE_STUB_Z),
    ],
    0.026,
    matReturnBlue,
    10
  );
  // Purple Grade B riser to Ground Laundry + First-Floor WC
  const housePurpleRiser = addTube(
    houseShell,
    [
      new THREE.Vector3(HSE_STUB_X.rain, 0.06, HSE_STUB_Z),
      new THREE.Vector3(HSE_STUB_X.rain, 0.52, 2.38),
      new THREE.Vector3(2.65, 0.56, 2.38),
      new THREE.Vector3(2.20, 1.45, 2.44),
      new THREE.Vector3(1.85, 2.44, 2.44),
      new THREE.Vector3(1.85, 2.44, 1.75),
    ],
    0.022,
    matGradeBPurple,
    22
  );
  // Grade C Exterior Garden Irrigation Pipe -> Exterior Tap on West-Front Plinth
  // Tap at local (-2.24, 0.62, -1.15) -> world (59.76, 0.62, 23.85) facing camera!
  const houseGradeCExt = addTube(
    houseShell,
    [
      new THREE.Vector3(HSE_STUB_X.rain, 0.24, HSE_STUB_Z),
      new THREE.Vector3(-1.85, 0.24, 2.20),
      new THREE.Vector3(-1.95, 0.24, -1.15),
      new THREE.Vector3(-2.28, 0.62, -1.15),
    ],
    0.022,
    matGradeBPurple,
    18
  );
  // Exterior brass/steel hose bib tap + coiled irrigation hose facing planter bed
  addCyl(houseShell, 0.032, 0.14, -2.30, 0.62, -1.15, matCopper, 'x');
  addCyl(houseShell, 0.022, 0.10, -2.36, 0.56, -1.15, matSteel);
  const coil = new THREE.Mesh(gHoseCoil, matGradeBPurple);
  coil.position.set(-2.26, 0.36, -1.15);
  coil.rotation.y = Math.PI * 0.5;
  coil.castShadow = true;
  houseShell.add(coil);

  // House Radiant UFH Serpentine Loops (Ground y = 0.18+0.032, First y = 2.04+0.032)
  const houseUfhGround = makeSerpentineCurve(-1.85, -0.35, -1.25, 0.85, 0.212, 3);
  addTube(houseShell, houseUfhGround, 0.020, matSupplyAmber, 28);
  const houseUfhFirst = makeSerpentineCurve(-1.85, 0.10, -1.25, 0.95, 2.072, 3);
  addTube(houseShell, houseUfhFirst, 0.020, matSupplyAmber, 28);

  // Instant >=60°C DHW & Segregated Potable Cold Lines inside House
  const houseDhwCurve = addTube(
    houseShell,
    [
      new THREE.Vector3(1.71, 0.72, 2.48),
      new THREE.Vector3(1.71, 1.35, 2.48),
      new THREE.Vector3(2.45, 2.48, 2.48),
      new THREE.Vector3(2.45, 2.84, 1.95),
    ],
    0.018,
    matDhwHot,
    16
  );
  const housePotableCurve = addTube(
    houseShell,
    [
      new THREE.Vector3(0.85, 0.88, 2.48),
      new THREE.Vector3(1.05, 0.88, 0.75),
      new THREE.Vector3(1.45, 0.76, -0.70),
    ],
    0.018,
    matPotableCyan,
    14
  );

  // House Sliding/Fading Cutaway Assembly (-Z front facade, -Z roof slope skirt, -X upper wall panel)
  const houseCutawayGroup = new THREE.Group();
  houseCutawayGroup.name = 'hero_house_cutaway';
  houseGroup.add(houseCutawayGroup);

  const houseFrontFacade = new THREE.Group();
  houseCutawayGroup.add(houseFrontFacade);
  // Lower brick piers + front door + ground windows (x in [-2.043, +3.215] closes West-North corner sliver with zero overlap)
  addBox(houseFrontFacade, 1.343, 1.86, 0.14, -1.3715, 0.99, -1.70, houseFadeBrick);
  addBox(houseFrontFacade, 1.435, 1.86, 0.14, 2.4975, 0.99, -1.70, houseFadeBrick);
  addBox(houseFrontFacade, 0.90, 1.56, 0.12, -0.25, 0.84, -1.70, houseFadeTimber);
  addBox(houseFrontFacade, 0.90, 0.30, 0.14, -0.25, 1.77, -1.70, houseFadeBrick);
  addBox(houseFrontFacade, 1.58, 1.04, 0.05, 0.99, 1.00, -1.70, houseFadeGlazing, false, false);
  addBox(houseFrontFacade, 1.58, 0.42, 0.14, 0.99, 0.27, -1.70, houseFadeBrick);
  addBox(houseFrontFacade, 1.58, 0.40, 0.14, 0.99, 1.72, -1.70, houseFadeBrick);
  // Upper timber-clad storey + first-floor windows with sills & headers (disjoint X & Y partitions)
  addBox(houseFrontFacade, 1.123, 1.64, 0.14, -1.4815, 2.74, -1.70, houseFadeTimber);
  addBox(houseFrontFacade, 1.12, 1.64, 0.14, 0.59, 2.74, -1.70, houseFadeTimber);
  addBox(houseFrontFacade, 1.115, 1.64, 0.14, 2.6575, 2.74, -1.70, houseFadeTimber);
  addBox(houseFrontFacade, 0.95, 1.03, 0.05, -0.445, 2.735, -1.70, houseFadeGlazing, false, false);
  addBox(houseFrontFacade, 0.95, 0.30, 0.14, -0.445, 2.07, -1.70, houseFadeTimber);
  addBox(houseFrontFacade, 0.95, 0.31, 0.14, -0.445, 3.405, -1.70, houseFadeTimber);
  addBox(houseFrontFacade, 0.95, 1.03, 0.05, 1.625, 2.735, -1.70, houseFadeGlazing, false, false);
  addBox(houseFrontFacade, 0.95, 0.30, 0.14, 1.625, 2.07, -1.70, houseFadeTimber);
  addBox(houseFrontFacade, 0.95, 0.31, 0.14, 1.625, 3.405, -1.70, houseFadeTimber);

  const houseFrontRoof = new THREE.Group();
  houseCutawayGroup.add(houseFrontRoof);
  const frontRoofSlab = addBox(houseFrontRoof, 5.76, 0.10, 2.46, 0.60, 4.19, -0.68, houseFadeSlate);
  frontRoofSlab.rotation.x = -0.48;
  const frontPv = addBox(houseFrontRoof, 4.4, 0.05, 1.45, 0.60, 4.30, -0.72, houseFadePv);
  frontPv.rotation.x = -0.48;
  // Front eaves gutter along cutaway roof skirt
  addBox(houseFrontRoof, 5.84, 0.08, 0.12, 0.60, 3.54, -1.82, houseFadeSteel);

  const houseWestWall = new THREE.Group();
  houseCutawayGroup.add(houseWestWall);
  // West -X cutaway panel outboard of columns/slabs/tie-beam (x in [-2.26, -2.20], z in [-1.593, +2.683])
  addBox(houseWestWall, 0.06, 1.86, 4.276, -2.23, 0.99, 0.545, houseFadeBrick);
  addBox(houseWestWall, 0.06, 1.64, 1.393, -2.23, 2.74, 1.9865, houseFadeTimber);
  addBox(houseWestWall, 0.06, 1.64, 1.343, -2.23, 2.74, -0.9215, houseFadeTimber);
  addBox(houseWestWall, 0.03, 1.04, 1.54, -2.23, 2.74, 0.52, houseFadeGlazing, false, false);
  addBox(houseWestWall, 0.06, 0.30, 1.54, -2.23, 2.07, 0.52, houseFadeTimber);
  addBox(houseWestWall, 0.06, 0.30, 1.54, -2.23, 3.41, 0.52, houseFadeTimber);
  // West -X triangular gable infill (x in [-2.25, -2.20], y in [3.565, 4.775] -> strictly non-coplanar with roof slabs & ridge)
  const westGable = new THREE.Mesh(gableGeom, houseFadeTimber);
  westGable.scale.set(1, 0.96, 1);
  westGable.position.set(-2.25, 3.565, 0.53);
  westGable.castShadow = true;
  westGable.receiveShadow = true;
  houseWestWall.add(westGable);

  // ==========================================================================
  // 3. LIVE ANIMATED WATER & HEAT FLOW PARTICLES (InstancedMesh + Baked LUTs)
  // ==========================================================================
  function addParticleStream(parentOrigin, curve, count, colorHex, speedMult, kind) {
    const worldCurve = new THREE.CatmullRomCurve3(
      curve.getPoints(16).map((p) => new THREE.Vector3(p.x + parentOrigin.x, p.y + parentOrigin.y, p.z + parentOrigin.z))
    );
    const lut = bakeCurveLUT(worldCurve, 48);
    particleSpecs.push({ lut, count, colorHex, speedMult, kind });
  }

  for (const c of aptUfhCurves) addParticleStream(aptOrigin, c, 6, 0xf59e0b, 0.35, 'thermal');
  for (const c of aptDhwCurves) addParticleStream(aptOrigin, c, 4, 0xfb7185, 0.52, 'thermal');
  for (const c of aptPurpleCurves) addParticleStream(aptOrigin, c, 5, 0xa855f7, 0.42, 'purple');
  for (const c of aptPotableCurves) addParticleStream(aptOrigin, c, 4, 0x38bdf8, 0.46, 'potable');
  addParticleStream(
    aptOrigin,
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-4.85, 6.2, -3.52),
      new THREE.Vector3(-4.85, 0.14, -3.52),
      new THREE.Vector3(APT_STUB_X.rain, 0.14, APT_STUB_Z),
    ]),
    6,
    0x60a5fa,
    0.55,
    'rain'
  );

  addParticleStream(houseOrigin, houseUfhGround, 6, 0xf59e0b, 0.38, 'thermal');
  addParticleStream(houseOrigin, houseUfhFirst, 6, 0xf59e0b, 0.38, 'thermal');
  addParticleStream(houseOrigin, houseDhwCurve.curve, 4, 0xfb7185, 0.52, 'thermal');
  addParticleStream(houseOrigin, housePurpleRiser.curve, 6, 0xa855f7, 0.42, 'purple');
  addParticleStream(houseOrigin, houseGradeCExt.curve, 6, 0xa855f7, 0.45, 'purple');
  addParticleStream(houseOrigin, housePotableCurve.curve, 4, 0x38bdf8, 0.48, 'potable');
  addParticleStream(
    houseOrigin,
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.24, 3.54, 2.78),
      new THREE.Vector3(-2.24, 0.14, 2.78),
      new THREE.Vector3(0.45, 0.14, 2.90),
      new THREE.Vector3(HSE_STUB_X.rain, 0.14, HSE_STUB_Z),
    ]),
    5,
    0x60a5fa,
    0.55,
    'rain'
  );

  let totalParticles = 0;
  for (let i = 0; i < particleSpecs.length; i++) totalParticles += particleSpecs[i].count;
  const particleMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const particleMesh = new THREE.InstancedMesh(gParticleSphere, particleMat, totalParticles);
  particleMesh.name = 'hero_interior_flow_particles';
  particleMesh.frustumCulled = false;
  root.add(particleMesh);

  const streamHandles = [];
  let cursor = 0;
  for (let s = 0; s < particleSpecs.length; s++) {
    const spec = particleSpecs[s];
    const startIdx = cursor;
    cursor += spec.count;
    const offsets = new Float32Array(spec.count);
    SCRATCH_COLOR.setHex(spec.colorHex).multiplyScalar(1.35);
    for (let i = 0; i < spec.count; i++) {
      offsets[i] = i / spec.count;
      particleMesh.setMatrixAt(startIdx + i, ZERO_MAT4);
      particleMesh.setColorAt(startIdx + i, SCRATCH_COLOR);
    }
    streamHandles.push({
      lut: spec.lut,
      startIdx,
      count: spec.count,
      offsets,
      speedMult: spec.speedMult,
      kind: spec.kind,
      phase: 0,
      wasActive: true,
    });
  }
  particleMesh.instanceMatrix.needsUpdate = true;
  if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;

  // ==========================================================================
  // 4. EXPOSE ANIMATION STATE & LIFECYCLE
  // ==========================================================================
  let aptTarget = 0;
  let aptProgress = 0;
  let houseTarget = 0;
  let houseProgress = 0;
  let isDisposed = false;

  function applyCutawayTransforms() {
    // Apartment (+Z front facade + +X east end-wall)
    const ae = aptProgress;
    aptFrontFacade.position.z = 2.8 * ae;
    aptEastWall.position.x = 2.4 * ae;
    const aptOpacityFactor = Math.max(0, 1 - Math.pow(ae, 0.75));
    aptCutawayGroup.visible = aptOpacityFactor > 0.01;
    const aptClosed = ae <= 0.005;

    for (let i = 0; i < aptFadeBindings.length; i++) {
      const fb = aptFadeBindings[i];
      fb.mat.opacity = aptClosed ? fb.baseOpacity : fb.baseOpacity * aptOpacityFactor;
      const wantTrans = aptClosed ? fb.baseTransparent : true;
      const wantDepth = aptClosed ? fb.baseDepthWrite : false;
      if (fb.mat.transparent !== wantTrans || fb.mat.depthWrite !== wantDepth) {
        fb.mat.transparent = wantTrans;
        fb.mat.depthWrite = wantDepth;
        fb.mat.needsUpdate = true;
      }
    }

    // House (-Z front facade + -Z front roof skirt + -X west upper wall)
    const he = houseProgress;
    houseFrontFacade.position.z = -2.2 * he;
    houseFrontRoof.position.set(0, 0.7 * he, -1.8 * he);
    houseWestWall.position.x = -1.8 * he;
    const houseOpacityFactor = Math.max(0, 1 - Math.pow(he, 0.75));
    houseCutawayGroup.visible = houseOpacityFactor > 0.01;
    const houseClosed = he <= 0.005;

    for (let i = 0; i < houseFadeBindings.length; i++) {
      const fb = houseFadeBindings[i];
      fb.mat.opacity = houseClosed ? fb.baseOpacity : fb.baseOpacity * houseOpacityFactor;
      const wantTrans = houseClosed ? fb.baseTransparent : true;
      const wantDepth = houseClosed ? fb.baseDepthWrite : false;
      if (fb.mat.transparent !== wantTrans || fb.mat.depthWrite !== wantDepth) {
        fb.mat.transparent = wantTrans;
        fb.mat.depthWrite = wantDepth;
        fb.mat.needsUpdate = true;
      }
    }
  }

  applyCutawayTransforms();

  function setExposeApartment(exposed) {
    const next = exposed ? 1 : 0;
    if (next !== aptTarget) {
      aptTarget = next;
      options.onShadowsDirty?.();
    }
  }

  function setExposeHouse(exposed) {
    const next = exposed ? 1 : 0;
    if (next !== houseTarget) {
      houseTarget = next;
      options.onShadowsDirty?.();
    }
  }

  function getExposeState() {
    return {
      apartment: Boolean(aptTarget),
      house: Boolean(houseTarget),
    };
  }

  function update(arg0, arg1, arg2) {
    if (isDisposed) return;

    // Support canonical (dt, sim, state) AND V2 (sim, dt, elapsed)
    let dt = 0;
    let sim = null;
    if (typeof arg0 === 'number') {
      dt = arg0;
      sim = arg1;
    } else {
      sim = arg0;
      dt = typeof arg1 === 'number' ? arg1 : 0;
    }

    const safeDt = Math.max(0, Math.min(0.1, dt));
    const damp = safeDt > 0 ? 1 - Math.exp(-7.0 * safeDt) : 0;
    let changed = false;
    if (Math.abs(aptProgress - aptTarget) > 0.0005) {
      aptProgress += (aptTarget - aptProgress) * damp;
      if (Math.abs(aptProgress - aptTarget) <= 0.0005) aptProgress = aptTarget;
      changed = true;
    }
    if (Math.abs(houseProgress - houseTarget) > 0.0005) {
      houseProgress += (houseTarget - houseProgress) * damp;
      if (Math.abs(houseProgress - houseTarget) <= 0.0005) houseProgress = houseTarget;
      changed = true;
    }
    if (changed) {
      applyCutawayTransforms();
    }

    const demandNorm = Math.min(1.4, (sim?.thermal?.districtDemandMw ?? 5.5) / 9.52);
    const rainMult = sim?.hydrology?.rainfallMultiplier ?? sim?.inputs?.rainfallMultiplier ?? 1.0;
    const baseRate = 0.28 + demandNorm * 0.42;

    let anyUpdated = false;
    for (let s = 0; s < streamHandles.length; s++) {
      const h = streamHandles[s];
      const active = h.kind === 'rain' ? rainMult > 0.01 : true;
      if (!active) {
        if (h.wasActive) {
          for (let i = 0; i < h.count; i++) particleMesh.setMatrixAt(h.startIdx + i, ZERO_MAT4);
          h.wasActive = false;
          anyUpdated = true;
        }
        continue;
      }
      h.wasActive = true;
      const spd = h.kind === 'rain' ? h.speedMult * Math.max(0.3, Math.min(2.0, rainMult)) : h.speedMult * (0.55 + demandNorm * 0.6);
      h.phase = (h.phase + safeDt * baseRate * spd) % 1;
      for (let i = 0; i < h.count; i++) {
        const t = (h.offsets[i] + h.phase) % 1;
        sampleLUT(h.lut, t, SCRATCH_POS, SCRATCH_TAN);
        SCRATCH_QUAT.setFromUnitVectors(UP_AXIS, SCRATCH_TAN);
        SCRATCH_SCALE.set(1.0, 1.35, 1.0);
        SCRATCH_MAT4.compose(SCRATCH_POS, SCRATCH_QUAT, SCRATCH_SCALE);
        particleMesh.setMatrixAt(h.startIdx + i, SCRATCH_MAT4);
      }
      anyUpdated = true;
    }
    if (anyUpdated) {
      particleMesh.instanceMatrix.needsUpdate = true;
    }
  }

  function getPickables() {
    return [aptGroup, houseGroup];
  }

  function getConnectionAnchors() {
    return {
      hero_apartment: {
        thermalSupply: new THREE.Vector3(
          aptOrigin.x + APT_STUB_X.supply,
          aptOrigin.y + 0.06,
          aptOrigin.z + APT_STUB_Z
        ),
        thermalReturn: new THREE.Vector3(
          aptOrigin.x + APT_STUB_X.ret,
          aptOrigin.y + 0.06,
          aptOrigin.z + APT_STUB_Z
        ),
        rainwaterNonPotable: new THREE.Vector3(
          aptOrigin.x + APT_STUB_X.rain,
          aptOrigin.y + 0.06,
          aptOrigin.z + APT_STUB_Z
        ),
      },
      hero_house: {
        thermalSupply: new THREE.Vector3(
          houseOrigin.x + HSE_STUB_X.supply,
          houseOrigin.y + 0.06,
          houseOrigin.z + HSE_STUB_Z
        ),
        thermalReturn: new THREE.Vector3(
          houseOrigin.x + HSE_STUB_X.ret,
          houseOrigin.y + 0.06,
          houseOrigin.z + HSE_STUB_Z
        ),
        rainwaterNonPotable: new THREE.Vector3(
          houseOrigin.x + HSE_STUB_X.rain,
          houseOrigin.y + 0.06,
          houseOrigin.z + HSE_STUB_Z
        ),
      },
    };
  }

  function dispose() {
    if (isDisposed) return;
    isDisposed = true;
    if (root.parent) root.parent.remove(root);
    for (let i = 0; i < ownedGeometries.length; i++) {
      ownedGeometries[i].dispose();
    }
    ownedGeometries.length = 0;
    for (let i = 0; i < ownedMaterials.length; i++) {
      ownedMaterials[i].dispose();
    }
    ownedMaterials.length = 0;
    aptFadeBindings.length = 0;
    houseFadeBindings.length = 0;
  }

  return {
    group: root,
    setExposeApartment,
    setExposeHouse,
    getExposeState,
    update,
    getPickables,
    getConnectionAnchors,
    dispose,
  };
}
