import * as THREE from 'three';
import { WORLD_LAYOUT } from './scene.js';
import { createMaterialLibrary } from './materials.js';

const UP_AXIS = new THREE.Vector3(0, 1, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const SCRATCH_POS = new THREE.Vector3();
const SCRATCH_TAN = new THREE.Vector3();
const SCRATCH_QUAT = new THREE.Quaternion();
const SCRATCH_SCALE = new THREE.Vector3();
const SCRATCH_MAT4 = new THREE.Matrix4();
const ZERO_MAT4 = new THREE.Matrix4().makeScale(0, 0, 0);
const SCRATCH_COLOR = new THREE.Color();
const SCRATCH_LERP_A = new THREE.Color();
const SCRATCH_LERP_B = new THREE.Color();

function tagPickable(obj, key) {
  obj.userData.subsystem = key;
  obj.userData.inspectKey = key;
  return obj;
}

function createGlowSpriteTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.28, 'rgba(255,255,255,0.88)');
  grad.addColorStop(0.62, 'rgba(255,255,255,0.28)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Build and merge TubeGeometries while preserving position, normal, and arc-length scaled UV.x.
 */
function mergeTubeGeometries(curves, radius, tubularSegments = 28, radialSegments = 8, closed = false) {
  const list = Array.isArray(curves) ? curves : [curves];
  const parts = [];
  let totalVerts = 0;

  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    const segs = Math.max(8, Math.round(tubularSegments));
    const raw = new THREE.TubeGeometry(c, segs, radius, radialSegments, closed);
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    raw.dispose();
    if (!g.attributes.normal) g.computeVertexNormals();

    const len = Math.max(0.5, c.getLength());
    const uvAttr = g.attributes.uv;
    if (uvAttr) {
      const arr = uvAttr.array;
      const scaleX = len * 0.45;
      for (let u = 0; u < arr.length; u += 2) {
        arr[u] *= scaleX;
      }
    }

    totalVerts += g.attributes.position.count;
    parts.push(g);
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  let offset = 0;

  for (let i = 0; i < parts.length; i++) {
    const g = parts[i];
    const count = g.attributes.position.count;
    positions.set(g.attributes.position.array, offset * 3);
    normals.set(g.attributes.normal.array, offset * 3);
    if (g.attributes.uv) {
      uvs.set(g.attributes.uv.array, offset * 2);
    }
    offset += count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.computeBoundingSphere();
  return merged;
}

function offsetCurveXZ(points, lateralOffset, yOverride = null, closed = false) {
  const n = points.length;
  const out = [];
  const dirA = new THREE.Vector3();
  const dirB = new THREE.Vector3();
  const norm = new THREE.Vector3();

  for (let i = 0; i < n; i++) {
    const p = points[i];
    const prev = closed ? points[(i - 1 + n) % n] : points[Math.max(0, i - 1)];
    const next = closed ? points[(i + 1) % n] : points[Math.min(n - 1, i + 1)];

    dirA.set(p.x - prev.x, 0, p.z - prev.z);
    dirB.set(next.x - p.x, 0, next.z - p.z);
    if (dirA.lengthSq() > 1e-6) dirA.normalize();
    if (dirB.lengthSq() > 1e-6) dirB.normalize();

    const tx = dirA.x + dirB.x;
    const tz = dirA.z + dirB.z;
    const tLen = Math.hypot(tx, tz) || 1;
    // Right-hand XZ perpendicular
    norm.set(tz / tLen, 0, -tx / tLen);

    out.push(
      new THREE.Vector3(
        p.x + norm.x * lateralOffset,
        yOverride !== null ? yOverride : p.y,
        p.z + norm.z * lateralOffset
      )
    );
  }
  return new THREE.CatmullRomCurve3(out, closed, 'catmullrom', 0.25);
}

function closestPointOnCurve(curve, target, samples = 320) {
  const best = new THREE.Vector3();
  let bestDistSq = Infinity;
  const tmp = new THREE.Vector3();
  for (let i = 0; i <= samples; i++) {
    curve.getPointAt(i / samples, tmp);
    const dSq = tmp.distanceToSquared(target);
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      best.copy(tmp);
    }
  }
  return best;
}

function bakeCurveLUT(curve, samples = 96) {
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
  return { pos, tan, samples, length: curve.getLength() };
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

const FLOW_VERT_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FLOW_FRAG_SHADER = /* glsl */ `
  uniform float uPhase;
  uniform float uOpacity;
  uniform float uReverse;
  uniform vec3 uColor;
  varying vec2 vUv;
  void main() {
    if (uOpacity <= 0.01) discard;
    float dir = mix(1.0, -1.0, uReverse);
    float coord = vUv.x * 1.8 - uPhase * 6.0 * dir + abs(vUv.y - 0.5) * 0.45;
    float band = fract(coord);
    float pulse = smoothstep(0.0, 0.25, band) * (1.0 - smoothstep(0.35, 0.85, band));
    float rim = 0.22 + 0.78 * pulse;
    gl_FragColor = vec4(uColor * (0.65 + 0.95 * pulse), uOpacity * rim * 0.72);
  }
`;

function createPacketPool(parentGroup, streamSpecs, spriteTex, packetGeom, haloSize, ownedGeoms, ownedMats) {
  let totalCount = 0;
  for (let i = 0; i < streamSpecs.length; i++) totalCount += streamSpecs[i].count;

  const packetMat = new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: true });
  ownedMats.push(packetMat);
  const mesh = new THREE.InstancedMesh(packetGeom, packetMat, totalCount);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  parentGroup.add(mesh);

  const haloPositions = new Float32Array(totalCount * 3);
  const haloColors = new Float32Array(totalCount * 3);
  const haloGeom = new THREE.BufferGeometry();
  haloGeom.setAttribute('position', new THREE.BufferAttribute(haloPositions, 3));
  haloGeom.setAttribute('color', new THREE.BufferAttribute(haloColors, 3));
  ownedGeoms.push(haloGeom);

  const haloMat = new THREE.PointsMaterial({
    color: 0xffffff,
    vertexColors: true,
    size: haloSize,
    map: spriteTex,
    transparent: true,
    opacity: 0.84,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
  });
  ownedMats.push(haloMat);
  const halos = new THREE.Points(haloGeom, haloMat);
  halos.frustumCulled = false;
  halos.renderOrder = 3;
  parentGroup.add(halos);

  const handles = [];
  let cursor = 0;
  for (let s = 0; s < streamSpecs.length; s++) {
    const spec = streamSpecs[s];
    const startIdx = cursor;
    const count = spec.count;
    cursor += count;

    const offsets = new Float32Array(count);
    const sizeFactors = new Float32Array(count);
    const hdrGain = spec.hdrGain ?? 1.38;
    SCRATCH_COLOR.setHex(spec.colorHex);
    const hr = SCRATCH_COLOR.r;
    const hg = SCRATCH_COLOR.g;
    const hb = SCRATCH_COLOR.b;
    SCRATCH_COLOR.multiplyScalar(hdrGain);

    for (let i = 0; i < count; i++) {
      offsets[i] = i / count;
      sizeFactors[i] = i % 3 === 0 ? 1.28 : i % 3 === 1 ? 0.96 : 0.72;
      mesh.setMatrixAt(startIdx + i, ZERO_MAT4);
      mesh.setColorAt(startIdx + i, SCRATCH_COLOR);
      const co = (startIdx + i) * 3;
      haloColors[co] = hr;
      haloColors[co + 1] = hg;
      haloColors[co + 2] = hb;
      haloPositions[co + 1] = -9999;
    }

    handles.push({
      lut: spec.lut,
      startIdx,
      count,
      offsets,
      sizeFactors,
      packetScale: spec.packetScale ?? 1.0,
      reverse: Boolean(spec.reverse),
      hdrGain,
      currentHex: spec.colorHex,
      phase: 0,
      wasActive: true,
    });
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  haloGeom.attributes.position.needsUpdate = true;
  haloGeom.attributes.color.needsUpdate = true;

  let colorDirty = false;

  function setVisible(vis, opacityScale = 1.0) {
    mesh.visible = vis;
    halos.visible = vis;
    haloMat.opacity = 0.84 * opacityScale;
  }

  function setStreamColor(handle, hex) {
    if (handle.currentHex === hex) return;
    handle.currentHex = hex;
    SCRATCH_COLOR.setHex(hex);
    const hr = SCRATCH_COLOR.r;
    const hg = SCRATCH_COLOR.g;
    const hb = SCRATCH_COLOR.b;
    SCRATCH_COLOR.multiplyScalar(handle.hdrGain);
    const end = handle.startIdx + handle.count;
    for (let idx = handle.startIdx; idx < end; idx++) {
      mesh.setColorAt(idx, SCRATCH_COLOR);
      const co = idx * 3;
      haloColors[co] = hr;
      haloColors[co + 1] = hg;
      haloColors[co + 2] = hb;
    }
    colorDirty = true;
  }

  function updateStream(handle, phase, active, scaleMult = 1.0) {
    const start = handle.startIdx;
    const count = handle.count;
    if (!active) {
      if (handle.wasActive) {
        for (let i = 0; i < count; i++) {
          const idx = start + i;
          mesh.setMatrixAt(idx, ZERO_MAT4);
          haloPositions[idx * 3 + 1] = -9999;
        }
        handle.wasActive = false;
      }
      return;
    }

    handle.wasActive = true;
    const lut = handle.lut;
    const offsets = handle.offsets;
    const sizeFactors = handle.sizeFactors;
    const baseScale = handle.packetScale * scaleMult;
    const rev = handle.reverse;

    for (let i = 0; i < count; i++) {
      let t = (offsets[i] + (rev ? -phase : phase)) % 1;
      if (t < 0) t += 1;

      sampleLUT(lut, t, SCRATCH_POS, SCRATCH_TAN);
      if (rev) SCRATCH_TAN.negate();

      SCRATCH_QUAT.setFromUnitVectors(UP_AXIS, SCRATCH_TAN);
      const s = baseScale * sizeFactors[i];
      SCRATCH_SCALE.set(s, s * 1.15, s);
      SCRATCH_MAT4.compose(SCRATCH_POS, SCRATCH_QUAT, SCRATCH_SCALE);

      const idx = start + i;
      mesh.setMatrixAt(idx, SCRATCH_MAT4);
      const po = idx * 3;
      haloPositions[po] = SCRATCH_POS.x;
      haloPositions[po + 1] = SCRATCH_POS.y;
      haloPositions[po + 2] = SCRATCH_POS.z;
    }
  }

  function flush() {
    mesh.instanceMatrix.needsUpdate = true;
    haloGeom.attributes.position.needsUpdate = true;
    if (colorDirty) {
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      haloGeom.attributes.color.needsUpdate = true;
      colorDirty = false;
    }
  }

  return { handles, setVisible, setStreamColor, updateStream, flush };
}

function createRingPool(parentGroup, ringSpecs, ringGeom, ownedMats) {
  let totalCount = 0;
  for (let i = 0; i < ringSpecs.length; i++) totalCount += ringSpecs[i].count;

  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.88,
    depthTest: true,
  });
  ownedMats.push(mat);
  const mesh = new THREE.InstancedMesh(ringGeom, mat, totalCount);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  parentGroup.add(mesh);

  const handles = [];
  let cursor = 0;
  for (let s = 0; s < ringSpecs.length; s++) {
    const spec = ringSpecs[s];
    const startIdx = cursor;
    const count = spec.count;
    cursor += count;

    const offsets = new Float32Array(count);
    SCRATCH_COLOR.setHex(spec.colorHex).multiplyScalar(1.32);
    for (let i = 0; i < count; i++) {
      offsets[i] = i / count;
      mesh.setMatrixAt(startIdx + i, ZERO_MAT4);
      mesh.setColorAt(startIdx + i, SCRATCH_COLOR);
    }

    handles.push({
      lut: spec.lut,
      startIdx,
      count,
      offsets,
      ringScale: spec.ringScale ?? 1.0,
      reverse: Boolean(spec.reverse),
      phase: 0,
      wasActive: true,
    });
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  function setVisible(vis, opacityScale = 1.0) {
    mesh.visible = vis;
    mat.opacity = 0.88 * opacityScale;
  }

  function updateRing(handle, phase, active) {
    const start = handle.startIdx;
    const count = handle.count;
    if (!active) {
      if (handle.wasActive) {
        for (let i = 0; i < count; i++) mesh.setMatrixAt(start + i, ZERO_MAT4);
        handle.wasActive = false;
      }
      return;
    }

    handle.wasActive = true;
    const lut = handle.lut;
    const offsets = handle.offsets;
    const rev = handle.reverse;
    const sc = handle.ringScale;

    for (let i = 0; i < count; i++) {
      let t = (offsets[i] + (rev ? -phase : phase)) % 1;
      if (t < 0) t += 1;

      sampleLUT(lut, t, SCRATCH_POS, SCRATCH_TAN);
      if (rev) SCRATCH_TAN.negate();

      SCRATCH_QUAT.setFromUnitVectors(Z_AXIS, SCRATCH_TAN);
      SCRATCH_SCALE.set(sc, sc, sc);
      SCRATCH_MAT4.compose(SCRATCH_POS, SCRATCH_QUAT, SCRATCH_SCALE);
      mesh.setMatrixAt(start + i, SCRATCH_MAT4);
    }
  }

  function flush() {
    mesh.instanceMatrix.needsUpdate = true;
  }

  return { handles, setVisible, updateRing, flush };
}

/**
 * Subsurface & Building-Connection Pipework (R4).
 * Defaults to Realistic Mode (black HDPE EN 253, ductile iron, armoured fibre, steel flanges/chambers).
 * Toggles smoothly to 5-colour RAKDA-USCI highlighting with animated flow shaders & X-Ray Ground compatibility.
 */
export function createFlows(scene, mats = null, layout = WORLD_LAYOUT) {
  let fallbackMatLib = null;
  let matLib = mats;
  if (!matLib || !matLib.materials) {
    fallbackMatLib = createMaterialLibrary({ maxAnisotropy: 2 });
    matLib = fallbackMatLib;
  }
  const texLib = matLib.textures || {};
  const sharedMats = matLib.materials || {};

  const ownedGeometries = [];
  const ownedMaterials = [];
  const ownedTextures = [];
  const pickables = [];

  const trackGeom = (g) => {
    ownedGeometries.push(g);
    return g;
  };
  const trackMat = (m) => {
    ownedMaterials.push(m);
    return m;
  };

  const spriteTex = createGlowSpriteTexture();
  ownedTextures.push(spriteTex);

  const packetGeom = trackGeom(new THREE.CapsuleGeometry(0.14, 0.56, 4, 8));
  const ringGeom = trackGeom(new THREE.TorusGeometry(0.28, 0.055, 6, 16));
  const flangeGeom = trackGeom(new THREE.CylinderGeometry(1.0, 1.0, 0.14, 14));
  const collarGeom = trackGeom(new THREE.CylinderGeometry(1.0, 1.0, 0.26, 12));
  const sleeveGeom = trackGeom(new THREE.CylinderGeometry(0.16, 0.16, 0.65, 14));
  const chamberBoxGeom = trackGeom(new THREE.BoxGeometry(1.6, 1.3, 1.6));
  const chamberHatchGeom = trackGeom(new THREE.BoxGeometry(0.86, 0.08, 0.86));
  const valveWheelGeom = trackGeom(new THREE.TorusGeometry(0.22, 0.045, 8, 16));

  // Local materials cloned/built from shared textures (never mutating mats.materials.*)
  const NETWORK_SPECS = {
    supply: {
      realHex: 0x161b22,
      realRough: 0.62,
      realMetal: 0.08,
      hlHex: 0xf59e0b,
      hlEmissiveHex: 0xea580c,
      hlEmissiveInt: 0.52,
      hlRough: 0.34,
      hlMetal: 0.48,
      bumpMap: texLib.hdpeBlackBump || null,
      roughnessMap: texLib.hdpeBlackRoughness || null,
      bumpScale: 0.01,
    },
    return: {
      realHex: 0x161b22,
      realRough: 0.62,
      realMetal: 0.08,
      hlHex: 0x0284c7,
      hlEmissiveHex: 0x0ea5e9,
      hlEmissiveInt: 0.46,
      hlRough: 0.34,
      hlMetal: 0.48,
      bumpMap: texLib.hdpeBlackBump || null,
      roughnessMap: texLib.hdpeBlackRoughness || null,
      bumpScale: 0.01,
    },
    rain: {
      realHex: 0x2c3540,
      realRough: 0.56,
      realMetal: 0.68,
      hlHex: 0x9333ea,
      hlEmissiveHex: 0x7e22ce,
      hlEmissiveInt: 0.42,
      hlRough: 0.38,
      hlMetal: 0.35,
      bumpMap: texLib.ductileIronBump || null,
      roughnessMap: texLib.ductileIronRoughness || null,
      bumpScale: 0.018,
    },
    upw: {
      realHex: 0x475569,
      realRough: 0.38,
      realMetal: 0.65,
      hlHex: 0x38bdf8,
      hlEmissiveHex: 0x06b6d4,
      hlEmissiveInt: 0.55,
      hlRough: 0.28,
      hlMetal: 0.45,
      bumpMap: texLib.brushedSteelBump || null,
      roughnessMap: texLib.brushedSteelRoughness || null,
      bumpScale: 0.012,
    },
    optical: {
      realHex: 0x1e293b,
      realRough: 0.48,
      realMetal: 0.45,
      hlHex: 0xc084fc,
      hlEmissiveHex: 0xa855f7,
      hlEmissiveInt: 0.95,
      hlRough: 0.24,
      hlMetal: 0.48,
      bumpMap: texLib.hdpeBlackBump || null,
      roughnessMap: texLib.hdpeBlackRoughness || null,
      bumpScale: 0.01,
    },
  };

  function makeNetworkMat(spec) {
    return trackMat(
      new THREE.MeshStandardMaterial({
        color: spec.realHex,
        emissive: 0x000000,
        emissiveIntensity: 0,
        roughness: spec.realRough,
        metalness: spec.realMetal,
        bumpMap: spec.bumpMap,
        bumpScale: spec.bumpMap ? spec.bumpScale : 0,
        roughnessMap: spec.roughnessMap,
        depthTest: true,
        depthWrite: true,
      })
    );
  }

  const netMaterials = {
    supply: makeNetworkMat(NETWORK_SPECS.supply),
    return: makeNetworkMat(NETWORK_SPECS.return),
    rain: makeNetworkMat(NETWORK_SPECS.rain),
    upw: makeNetworkMat(NETWORK_SPECS.upw),
    optical: makeNetworkMat(NETWORK_SPECS.optical),
  };

  // Clone hardware materials locally so shared mats are never mutated/disposed
  const matSteelLocal = sharedMats.brushedSteel
    ? trackMat(sharedMats.brushedSteel.clone())
    : trackMat(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.30, metalness: 0.88 }));
  const matIronLocal = sharedMats.ductileIron
    ? trackMat(sharedMats.ductileIron.clone())
    : trackMat(new THREE.MeshStandardMaterial({ color: 0x2c3540, roughness: 0.56, metalness: 0.68 }));
  const matConcreteLocal = sharedMats.ggbsConcrete
    ? trackMat(sharedMats.ggbsConcrete.clone())
    : trackMat(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.84, metalness: 0.08 }));
  const matValveWheel = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.40, metalness: 0.55 })
  );

  function createFlowShaderMat(colorHex, reverse = false) {
    const col = new THREE.Color(colorHex);
    return trackMat(
      new THREE.ShaderMaterial({
        uniforms: {
          uPhase: { value: 0 },
          uOpacity: { value: 0 },
          uReverse: { value: reverse ? 1.0 : 0.0 },
          uColor: { value: col },
        },
        vertexShader: FLOW_VERT_SHADER,
        fragmentShader: FLOW_FRAG_SHADER,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,
      })
    );
  }

  const root = new THREE.Group();
  root.name = 'subsurface_flows';
  scene.add(root);

  const loop1Group = new THREE.Group();
  loop1Group.name = 'loop1_primary_75c';
  const loop2Group = new THREE.Group();
  loop2Group.name = 'loop2_en253_district';
  const loop3Group = new THREE.Group();
  loop3Group.name = 'loop3_water_rain';
  const opticalGroup = new THREE.Group();
  opticalGroup.name = 'optical_hcf_ring';

  root.add(loop1Group, loop2Group, loop3Group, opticalGroup);

  const flowOverlays = [];
  const flangeInstances = [];
  const elbowInstances = [];

  function recordHardwareAlongCurves(curves, radius, includeInteriorFlanges = true) {
    const list = Array.isArray(curves) ? curves : [curves];
    const tmpP = new THREE.Vector3();
    const tmpT = new THREE.Vector3();
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      const ts = includeInteriorFlanges ? [0.03, 0.25, 0.5, 0.75, 0.97] : [0.05, 0.95];
      for (const t of ts) {
        c.getPointAt(t, tmpP);
        c.getTangentAt(t, tmpT).normalize();
        flangeInstances.push({ pos: tmpP.clone(), tan: tmpT.clone(), r: radius * 1.48 });
      }
      const pts = c.points || [];
      for (let k = 1; k < pts.length - 1; k++) {
        const prev = pts[k - 1];
        const curr = pts[k];
        const next = pts[k + 1];
        const d1 = tmpP.copy(curr).sub(prev).normalize();
        const d2 = tmpT.copy(next).sub(curr).normalize();
        if (d1.dot(d2) < 0.96) {
          const avg = d1.add(d2).normalize();
          elbowInstances.push({ pos: curr.clone(), tan: avg.clone(), r: radius * 1.32 });
        }
      }
    }
  }

  function addPipeAssembly(parentGroup, curves, radius, netKey, subsystemKey, {
    tubularSegments = 28,
    closed = false,
    reverseFlow = false,
    includeFlanges = true,
    customMat = null,
    overlayColor = null,
  } = {}) {
    const geom = trackGeom(mergeTubeGeometries(curves, radius, tubularSegments, 8, closed));
    const mat = customMat || netMaterials[netKey];
    const mesh = new THREE.Mesh(geom, mat);
    mesh.renderOrder = 1;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    tagPickable(mesh, subsystemKey);
    parentGroup.add(mesh);
    pickables.push(mesh);

    const sleeveGeomPipe = trackGeom(mergeTubeGeometries(curves, radius * 1.12, tubularSegments, 8, closed));
    const shaderMat = createFlowShaderMat(overlayColor ?? NETWORK_SPECS[netKey].hlHex, reverseFlow);
    const sleeveMesh = new THREE.Mesh(sleeveGeomPipe, shaderMat);
    sleeveMesh.renderOrder = 2;
    sleeveMesh.visible = false;
    parentGroup.add(sleeveMesh);

    const entry = { mesh: sleeveMesh, mat: shaderMat, activity: 1.0, netKey, phase: 0 };
    flowOverlays.push(entry);

    if (includeFlanges) {
      recordHardwareAlongCurves(curves, radius, !closed);
    }

    return { mesh, sleeveMesh, shaderMat, entry };
  }

  const vaults = layout.VAULT_POSITIONS;
  const EC = layout.ENERGY_CENTRE_POS;
  const FP = layout.FILTRATION_POS;
  const APT = layout.HERO_APARTMENT_POS;
  const HSE = layout.HERO_HOUSE_POS;
  const SCH = layout.SCHOOL_POSITIONS;

  // Aligned building entry stubs matching interiors.js getConnectionAnchors()
  const APT_SUPPLY_STUB = new THREE.Vector3(APT.x - 0.7, 0.06, APT.z - 2.9); // (33.3, 0.06, -28.9)
  const APT_RETURN_STUB = new THREE.Vector3(APT.x + 0.0, 0.06, APT.z - 2.9); // (34.0, 0.06, -28.9)
  const APT_RAIN_STUB = new THREE.Vector3(APT.x + 0.7, 0.06, APT.z - 2.9);   // (34.7, 0.06, -28.9)
  const APT_FTTP_STUB = new THREE.Vector3(APT.x + 1.3, 0.06, APT.z - 2.9);   // (35.3, 0.06, -28.9)

  const HSE_SUPPLY_STUB = new THREE.Vector3(HSE.x + 1.2, 0.06, HSE.z + 2.3); // (63.2, 0.06, 27.3)
  const HSE_RETURN_STUB = new THREE.Vector3(HSE.x + 1.7, 0.06, HSE.z + 2.3); // (63.7, 0.06, 27.3)
  const HSE_RAIN_STUB = new THREE.Vector3(HSE.x + 2.2, 0.06, HSE.z + 2.3);   // (64.2, 0.06, 27.3)
  const HSE_FTTP_STUB = new THREE.Vector3(HSE.x + 2.7, 0.06, HSE.z + 2.3);   // (64.7, 0.06, 27.3)

  // Pre-compute Fig. 3.7A Loop 2 EN 253 ring curves so all vault risers & branch trunks anchor directly to exact ring coordinates
  const ringWaypoints = [
    new THREE.Vector3(EC.x + 4, -1.65, EC.z),               // 0: (-32, -7) Energy Centre
    new THREE.Vector3(vaults[0].x, -1.65, vaults[0].z + 2), // 1: (-46, -36) V0 NW
    new THREE.Vector3(vaults[1].x, -1.65, vaults[1].z + 2), // 2: (2, -38) V1 North
    new THREE.Vector3(68, -1.65, -30),                      // 3: East arterial North
    new THREE.Vector3(68, -1.65, 22),                       // 4: East arterial South
    new THREE.Vector3(vaults[4].x, -1.65, vaults[4].z - 2), // 5: (46, 36) V4 SE
    new THREE.Vector3(vaults[3].x, -1.65, vaults[3].z - 2), // 6: (-46, 36) V3 SW
    new THREE.Vector3(vaults[2].x, -1.65, vaults[2].z),     // 7: (-4, 2) V2 Central
  ];
  const VAULT_RING_WP_IDX = [1, 2, 7, 6, 5];
  const ringSupplyCurve = offsetCurveXZ(ringWaypoints, -0.42, -1.65, true);
  const ringReturnCurve = offsetCurveXZ(ringWaypoints, 0.42, -2.25, true);
  const ringSupplyLUT = bakeCurveLUT(ringSupplyCurve, 180);
  const ringReturnLUT = bakeCurveLUT(ringReturnCurve, 180);

  // ==========================================================================
  // LOOP 1: Vault 75°C Primary / 50°C Return Risers + Energy Centre Ties & Cascade
  // ==========================================================================
  const loop1PacketSpecs = [];
  const loop1RingSpecs = [];
  const loop1VaultPipes = vaults.map((vp, idx) => {
    const wpIdx = VAULT_RING_WP_IDX[idx];
    const ringSupplyPt = ringSupplyCurve.points[wpIdx].clone();
    const ringReturnPt = ringReturnCurve.points[wpIdx].clone();

    const supplyCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(vp.x + 4.4, -9.5, vp.z - 1.2),
      new THREE.Vector3(vp.x + 4.4, -2.0, vp.z - 1.2),
      ringSupplyPt,
    ]);
    const supplyLUT = bakeCurveLUT(supplyCurve, 64);
    const supplyPipe = addPipeAssembly(loop1Group, supplyCurve, 0.22, 'supply', `vault_${idx}`, {
      tubularSegments: 24,
    });

    const returnCurve = new THREE.CatmullRomCurve3([
      ringReturnPt,
      new THREE.Vector3(vp.x + 4.9, -2.25, vp.z - 0.6),
      new THREE.Vector3(vp.x + 4.9, -9.8, vp.z - 0.6),
    ]);
    const returnLUT = bakeCurveLUT(returnCurve, 64);
    const returnPipe = addPipeAssembly(loop1Group, returnCurve, 0.17, 'return', `vault_${idx}`, {
      tubularSegments: 24,
      reverseFlow: true,
    });

    const supplyPktIdx = loop1PacketSpecs.length;
    loop1PacketSpecs.push({ lut: supplyLUT, count: 8, colorHex: 0xff7733, packetScale: 0.95, hdrGain: 1.40 });
    const returnPktIdx = loop1PacketSpecs.length;
    loop1PacketSpecs.push({ lut: returnLUT, count: 6, colorHex: 0x38bdf8, packetScale: 0.72, hdrGain: 1.28 });

    const supplyRingIdx = loop1RingSpecs.length;
    loop1RingSpecs.push({ lut: supplyLUT, count: 3, colorHex: 0xfbbf24, ringScale: 1.0 });

    return { idx, supplyPipe, returnPipe, supplyPktIdx, returnPktIdx, supplyRingIdx };
  });

  // Energy Centre Thermal Store, 8.0 MW HTHP Winter Boost, and 3-Tier Summer Surplus Cascade
  const ecCenter = new THREE.Vector3(EC.x + 4.0, -1.65, EC.z);
  const thermalStoreCurve = new THREE.CatmullRomCurve3([
    ecCenter.clone(),
    new THREE.Vector3(EC.x - 1.0, -1.2, EC.z - 1.5),
    new THREE.Vector3(EC.x - 3.0, 0.35, EC.z - 2.0),
  ]);
  const thermalStoreLUT = bakeCurveLUT(thermalStoreCurve, 48);
  const thermalStorePipe = addPipeAssembly(loop1Group, thermalStoreCurve, 0.21, 'supply', 'thermal_store', {
    tubularSegments: 18,
  });

  const hthpBoostCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(EC.x + 3.0, 0.35, EC.z + 4.0),
    new THREE.Vector3(EC.x + 3.5, -1.35, EC.z + 2.5),
    ecCenter.clone(),
  ]);
  const hthpBoostLUT = bakeCurveLUT(hthpBoostCurve, 48);
  const hthpBoostPipe = addPipeAssembly(loop1Group, hthpBoostCurve, 0.20, 'supply', 'hthp_bank', {
    tubularSegments: 18,
    overlayColor: 0xff5a1f,
  });

  // Tier 1: Direct Heat Buyers east stub (anchored at ecCenter)
  const tier1BuyersCurve = new THREE.CatmullRomCurve3([
    ecCenter.clone(),
    new THREE.Vector3(EC.x + 11.0, -1.65, EC.z - 5.0),
    new THREE.Vector3(EC.x + 18.0, -1.65, EC.z - 11.0),
  ]);
  const tier1LUT = bakeCurveLUT(tier1BuyersCurve, 48);
  const tier1Pipe = addPipeAssembly(loop1Group, tier1BuyersCurve, 0.16, 'supply', 'direct_heat_buyers', {
    tubularSegments: 18,
  });

  // Tier 2: 0.4 MW PFAS-free Micro-ORC loop (anchored at ecCenter)
  const tier2OrcCurve = new THREE.CatmullRomCurve3([
    ecCenter.clone(),
    new THREE.Vector3(EC.x + 2.5, -1.5, EC.z - 4.0),
    new THREE.Vector3(EC.x + 6.0, 0.30, EC.z - 5.0),
  ]);
  const tier2LUT = bakeCurveLUT(tier2OrcCurve, 40);
  const tier2Pipe = addPipeAssembly(loop1Group, tier2OrcCurve, 0.14, 'supply', 'micro_orc', {
    tubularSegments: 16,
    overlayColor: 0x10b981,
  });

  // Tier 3: N+1 Dry Coolers loop (anchored at ecCenter)
  const tier3DryCurve = new THREE.CatmullRomCurve3([
    ecCenter.clone(),
    new THREE.Vector3(EC.x - 4.0, -1.6, EC.z - 4.0),
    new THREE.Vector3(EC.x - 6.0, 0.30, EC.z - 5.0),
  ]);
  const tier3LUT = bakeCurveLUT(tier3DryCurve, 40);
  const tier3Pipe = addPipeAssembly(loop1Group, tier3DryCurve, 0.14, 'supply', 'dry_coolers', {
    tubularSegments: 16,
    overlayColor: 0xf43f5e,
  });

  const L1_TS = loop1PacketSpecs.length;
  loop1PacketSpecs.push({ lut: thermalStoreLUT, count: 6, colorHex: 0xfbbf24, packetScale: 0.9, hdrGain: 1.38 });
  const L1_HTHP = loop1PacketSpecs.length;
  loop1PacketSpecs.push({ lut: hthpBoostLUT, count: 7, colorHex: 0xff7849, packetScale: 0.95, hdrGain: 1.44 });
  const L1_TIER1 = loop1PacketSpecs.length;
  loop1PacketSpecs.push({ lut: tier1LUT, count: 6, colorHex: 0xfbbf24, packetScale: 0.80, hdrGain: 1.38 });
  const L1_TIER2 = loop1PacketSpecs.length;
  loop1PacketSpecs.push({ lut: tier2LUT, count: 5, colorHex: 0x34d399, packetScale: 0.72, hdrGain: 1.36 });
  const L1_TIER3 = loop1PacketSpecs.length;
  loop1PacketSpecs.push({ lut: tier3LUT, count: 5, colorHex: 0xfb7185, packetScale: 0.72, hdrGain: 1.36 });

  const loop1Packets = createPacketPool(
    loop1Group,
    loop1PacketSpecs,
    spriteTex,
    packetGeom,
    1.45,
    ownedGeometries,
    ownedMaterials
  );
  const loop1Rings = createRingPool(loop1Group, loop1RingSpecs, ringGeom, ownedMaterials);

  // ==========================================================================
  // LOOP 2: 30 km EN 253 70°C Supply & 35°C Return Ring + Arterial + Hero Connections
  // ==========================================================================
  const ringSupplyPipe = addPipeAssembly(loop2Group, ringSupplyCurve, 0.25, 'supply', 'energy_centre', {
    tubularSegments: 560,
    closed: true,
  });
  const ringReturnPipe = addPipeAssembly(loop2Group, ringReturnCurve, 0.24, 'return', 'energy_centre', {
    tubularSegments: 560,
    closed: true,
    reverseFlow: true,
  });

  // Fig. 3.7A Chord tie V1 <-> V2 (snapped to exact V1 & V2 ring points)
  const chordPts = [
    new THREE.Vector3(vaults[1].x, -1.65, vaults[1].z + 2),
    new THREE.Vector3(-1.0, -1.65, -18.0),
    new THREE.Vector3(vaults[2].x, -1.65, vaults[2].z),
  ];
  const chordSupplyCurve = offsetCurveXZ(chordPts, -0.42, -1.65, false);
  chordSupplyCurve.points[0].copy(ringSupplyCurve.points[VAULT_RING_WP_IDX[1]]);
  chordSupplyCurve.points[2].copy(ringSupplyCurve.points[VAULT_RING_WP_IDX[2]]);
  const chordReturnCurve = offsetCurveXZ(chordPts, 0.42, -2.25, false);
  chordReturnCurve.points[0].copy(ringReturnCurve.points[VAULT_RING_WP_IDX[1]]);
  chordReturnCurve.points[2].copy(ringReturnCurve.points[VAULT_RING_WP_IDX[2]]);
  const chordSupplyLUT = bakeCurveLUT(chordSupplyCurve, 64);
  const chordReturnLUT = bakeCurveLUT(chordReturnCurve, 64);

  addPipeAssembly(loop2Group, chordSupplyCurve, 0.18, 'supply', 'civic_plaza', { tubularSegments: 32 });
  addPipeAssembly(loop2Group, chordReturnCurve, 0.17, 'return', 'civic_plaza', {
    tubularSegments: 32,
    reverseFlow: true,
  });

  // 3 Arterial stubs (Fig. 3.7A) + 2 Schools (start snapped to exact ring waypoints)
  const arterialStubVaultIdx = [0, 3, 4, 1, 2];
  const arterialStubsPts = [
    [new THREE.Vector3(vaults[0].x, -1.65, vaults[0].z + 2), new THREE.Vector3(-68, -1.65, -54)],
    [new THREE.Vector3(vaults[3].x, -1.65, vaults[3].z - 2), new THREE.Vector3(-66, -1.65, 54)],
    [new THREE.Vector3(vaults[4].x, -1.65, vaults[4].z - 2), new THREE.Vector3(68, -1.65, 54)],
    [
      new THREE.Vector3(vaults[1].x, -1.65, vaults[1].z + 2),
      new THREE.Vector3(SCH[0].x - 2, -1.65, SCH[0].z + 2),
      new THREE.Vector3(SCH[0].x - 2, 0.06, SCH[0].z + 2),
    ],
    [
      new THREE.Vector3(vaults[2].x, -1.65, vaults[2].z),
      new THREE.Vector3(SCH[1].x, -1.65, SCH[1].z - 8),
      new THREE.Vector3(SCH[1].x, 0.06, SCH[1].z - 6),
    ],
  ];
  const stubSupplyCurves = arterialStubsPts.map((pts, i) => {
    const c = offsetCurveXZ(pts, -0.42, null, false);
    c.points[0].copy(ringSupplyCurve.points[VAULT_RING_WP_IDX[arterialStubVaultIdx[i]]]);
    return c;
  });
  const stubReturnCurves = arterialStubsPts.map((pts, i) => {
    const c = offsetCurveXZ(pts, 0.42, null, false);
    c.points[0].copy(ringReturnCurve.points[VAULT_RING_WP_IDX[arterialStubVaultIdx[i]]]);
    return c;
  });
  for (let i = 0; i < stubReturnCurves.length; i++) {
    const pts = stubReturnCurves[i].points;
    for (let k = 1; k < pts.length; k++) {
      if (pts[k].y < 0) pts[k].y = -2.25;
    }
  }
  const stubSupplyLUTs = stubSupplyCurves.map((c) => bakeCurveLUT(c, 48));
  addPipeAssembly(loop2Group, stubSupplyCurves, 0.16, 'supply', 'residential_district', { tubularSegments: 20 });
  addPipeAssembly(loop2Group, stubReturnCurves, 0.15, 'return', 'residential_district', {
    tubularSegments: 20,
    reverseFlow: true,
  });

  // Hero Apartment EN 253 Twin Connection -> snapped to ring & exact stubs (33.3, 0.06, -28.9) & (34.0, 0.06, -28.9)
  const aptSupplyRingPt = closestPointOnCurve(ringSupplyCurve, new THREE.Vector3(28.0, -1.65, -35.8), 560);
  const aptReturnRingPt = closestPointOnCurve(ringReturnCurve, new THREE.Vector3(28.5, -2.25, -36.5), 560);
  const aptSupplyCurve = new THREE.CatmullRomCurve3([
    aptSupplyRingPt.clone(),
    new THREE.Vector3(APT_SUPPLY_STUB.x, -1.65, -33.2),
    new THREE.Vector3(APT_SUPPLY_STUB.x, -1.65, APT_SUPPLY_STUB.z),
    APT_SUPPLY_STUB.clone(),
  ]);
  const aptReturnCurve = new THREE.CatmullRomCurve3([
    APT_RETURN_STUB.clone(),
    new THREE.Vector3(APT_RETURN_STUB.x, -2.25, APT_RETURN_STUB.z),
    new THREE.Vector3(APT_RETURN_STUB.x, -2.25, -33.9),
    aptReturnRingPt.clone(),
  ]);
  const aptSupplyLUT = bakeCurveLUT(aptSupplyCurve, 48);
  const aptReturnLUT = bakeCurveLUT(aptReturnCurve, 48);
  addPipeAssembly(loop2Group, aptSupplyCurve, 0.12, 'supply', 'hero_apartment', { tubularSegments: 20 });
  addPipeAssembly(loop2Group, aptReturnCurve, 0.12, 'return', 'hero_apartment', {
    tubularSegments: 20,
    reverseFlow: true,
  });

  // Hero House EN 253 Twin Connection -> snapped to ring & exact stubs (63.2, 0.06, 27.3) & (63.7, 0.06, 27.3)
  const hseSupplyRingPt = closestPointOnCurve(ringSupplyCurve, new THREE.Vector3(67.6, -1.65, 22.4), 560);
  const hseReturnRingPt = closestPointOnCurve(ringReturnCurve, new THREE.Vector3(68.4, -2.25, 22.0), 560);
  const hseSupplyCurve = new THREE.CatmullRomCurve3([
    hseSupplyRingPt.clone(),
    new THREE.Vector3(67.2, -1.65, HSE_SUPPLY_STUB.z),
    new THREE.Vector3(HSE_SUPPLY_STUB.x, -1.65, HSE_SUPPLY_STUB.z),
    HSE_SUPPLY_STUB.clone(),
  ]);
  const hseReturnCurve = new THREE.CatmullRomCurve3([
    HSE_RETURN_STUB.clone(),
    new THREE.Vector3(HSE_RETURN_STUB.x, -2.25, HSE_RETURN_STUB.z),
    new THREE.Vector3(68.2, -2.25, HSE_RETURN_STUB.z + 0.5),
    hseReturnRingPt.clone(),
  ]);
  const hseSupplyLUT = bakeCurveLUT(hseSupplyCurve, 48);
  const hseReturnLUT = bakeCurveLUT(hseReturnCurve, 48);
  addPipeAssembly(loop2Group, hseSupplyCurve, 0.11, 'supply', 'hero_house', { tubularSegments: 20 });
  addPipeAssembly(loop2Group, hseReturnCurve, 0.11, 'return', 'hero_house', {
    tubularSegments: 20,
    reverseFlow: true,
  });

  const loop2PacketSpecs = [
    { lut: ringSupplyLUT, count: 28, colorHex: 0xfbbf24, packetScale: 1.05, hdrGain: 1.38 },
    { lut: ringReturnLUT, count: 26, colorHex: 0x38bdf8, packetScale: 0.94, hdrGain: 1.32 },
    { lut: chordSupplyLUT, count: 8, colorHex: 0xfbbf24, packetScale: 0.82, hdrGain: 1.32 },
    { lut: chordReturnLUT, count: 8, colorHex: 0x38bdf8, packetScale: 0.78, hdrGain: 1.28 },
    ...stubSupplyLUTs.map((lut) => ({ lut, count: 6, colorHex: 0xf59e0b, packetScale: 0.72, hdrGain: 1.26 })),
    { lut: aptSupplyLUT, count: 5, colorHex: 0xfbbf24, packetScale: 0.68, hdrGain: 1.32 },
    { lut: aptReturnLUT, count: 5, colorHex: 0x38bdf8, packetScale: 0.64, hdrGain: 1.28 },
    { lut: hseSupplyLUT, count: 5, colorHex: 0xfbbf24, packetScale: 0.65, hdrGain: 1.32 },
    { lut: hseReturnLUT, count: 5, colorHex: 0x38bdf8, packetScale: 0.62, hdrGain: 1.28 },
  ];
  const loop2Packets = createPacketPool(
    loop2Group,
    loop2PacketSpecs,
    spriteTex,
    packetGeom,
    1.45,
    ownedGeometries,
    ownedMaterials
  );
  const loop2Rings = createRingPool(
    loop2Group,
    [{ lut: ringSupplyLUT, count: 10, colorHex: 0xfde047, ringScale: 1.08 }],
    ringGeom,
    ownedMaterials
  );

  // ==========================================================================
  // LOOP 3: Raw Rainwater Catchment -> Cistern -> Grade B/C Purple + Grade A UPW
  // ==========================================================================
  const cisternInlet = new THREE.Vector3(FP.x + 2.0, -3.40, FP.z - 0.5);
  const catchmentCurves = [
    // North School & Hero Apartment inert roofs (anchored directly to APT_RAIN_STUB)
    new THREE.CatmullRomCurve3([
      APT_RAIN_STUB.clone(),
      new THREE.Vector3(APT_RAIN_STUB.x, -1.45, APT_RAIN_STUB.z - 0.6),
      new THREE.Vector3(10.0, -3.40, -22.0),
      cisternInlet.clone(),
    ]),
    // NW residential roofs
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-48.0, -0.35, -26.0),
      new THREE.Vector3(-40.0, -3.40, -4.0),
      cisternInlet.clone(),
    ]),
    // South School & Hero House inert roofs (anchored directly to HSE_RAIN_STUB)
    new THREE.CatmullRomCurve3([
      HSE_RAIN_STUB.clone(),
      new THREE.Vector3(HSE_RAIN_STUB.x, -1.45, HSE_RAIN_STUB.z + 0.6),
      new THREE.Vector3(16.0, -3.40, 24.0),
      new THREE.Vector3(-4.0, -3.40, 22.0),
      cisternInlet.clone(),
    ]),
    // SW residential roofs
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-48.0, -0.35, 28.0),
      new THREE.Vector3(-41.0, -3.40, 16.0),
      cisternInlet.clone(),
    ]),
  ];
  const catchmentLUTs = catchmentCurves.map((c) => bakeCurveLUT(c, 64));
  const catchmentPipe = addPipeAssembly(loop3Group, catchmentCurves, 0.16, 'rain', 'rainwater_cistern', {
    tubularSegments: 24,
  });

  // Grade B/C Treated Purple Rainwater Distribution (offset y = -3.75 to clear raw trunks)
  const purpleOrigin = new THREE.Vector3(FP.x + 5.0, -3.75, FP.z + 1.5);
  const gradeBToAptCurve = new THREE.CatmullRomCurve3([
    purpleOrigin.clone(),
    new THREE.Vector3(-12.0, -3.75, -6.0),
    new THREE.Vector3(14.0, -3.75, -24.0),
    new THREE.Vector3(APT_RAIN_STUB.x, -3.75, APT_RAIN_STUB.z),
    APT_RAIN_STUB.clone(),
  ]);
  const gradeBToHseCurve = new THREE.CatmullRomCurve3([
    purpleOrigin.clone(),
    new THREE.Vector3(-2.0, -3.75, 16.0),
    new THREE.Vector3(34.0, -3.75, 26.0),
    new THREE.Vector3(HSE_RAIN_STUB.x, -3.75, HSE_RAIN_STUB.z),
    HSE_RAIN_STUB.clone(),
  ]);
  const gradeCToParkCurve = new THREE.CatmullRomCurve3([
    purpleOrigin.clone(),
    new THREE.Vector3(4.0, -3.75, 6.0),
    new THREE.Vector3(38.0, -1.60, 4.0),
    new THREE.Vector3(44.0, -0.35, 4.0),
  ]);
  const gradeBToAptLUT = bakeCurveLUT(gradeBToAptCurve, 72);
  const gradeBToHseLUT = bakeCurveLUT(gradeBToHseCurve, 72);
  const gradeCToParkLUT = bakeCurveLUT(gradeCToParkCurve, 56);

  const gradeBCPipeApt = addPipeAssembly(loop3Group, gradeBToAptCurve, 0.12, 'rain', 'hero_apartment', {
    tubularSegments: 32,
  });
  const gradeBCPipeHse = addPipeAssembly(loop3Group, gradeBToHseCurve, 0.12, 'rain', 'hero_house', {
    tubularSegments: 32,
  });
  const gradeBCPipePark = addPipeAssembly(loop3Group, gradeCToParkCurve, 0.13, 'rain', 'filtration_plant', {
    tubularSegments: 26,
  });

  // Grade A UPW Makeup (Filtration UPW skid -> y = -5.40 -> 5 Vault Barrier 10 air-gap tanks at -9.4)
  const upwHeader = new THREE.Vector3(FP.x + 8.0, -5.40, FP.z - 2.0);
  const upwStemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(FP.x - 2.0, -1.80, FP.z + 2.0),
    new THREE.Vector3(FP.x + 2.0, -5.40, FP.z + 0.5),
    upwHeader.clone(),
  ]);
  const upwStemLUT = bakeCurveLUT(upwStemCurve, 32);
  const upwStemPipe = addPipeAssembly(loop3Group, upwStemCurve, 0.15, 'upw', 'ultrapure_train', {
    tubularSegments: 16,
  });

  const upwVaultLinks = vaults.map((vp, idx) => {
    const c = new THREE.CatmullRomCurve3([
      upwHeader.clone(),
      new THREE.Vector3((upwHeader.x + vp.x - 4.0) * 0.5, -5.40, (upwHeader.z + vp.z + 1.5) * 0.5),
      new THREE.Vector3(vp.x - 4.0, -5.40, vp.z + 1.5),
      new THREE.Vector3(vp.x - 4.0, -9.40, vp.z + 1.5),
    ]);
    const lut = bakeCurveLUT(c, 64);
    const pipe = addPipeAssembly(loop3Group, c, 0.11, 'upw', `vault_${idx}`, { tubularSegments: 24 });
    return { idx, lut, pipe };
  });

  const loop3PacketSpecs = [
    ...catchmentLUTs.map((lut) => ({ lut, count: 7, colorHex: 0xa855f7, packetScale: 0.72, hdrGain: 1.32 })),
    { lut: gradeBToAptLUT, count: 7, colorHex: 0xc084fc, packetScale: 0.66, hdrGain: 1.34 },
    { lut: gradeBToHseLUT, count: 7, colorHex: 0xc084fc, packetScale: 0.66, hdrGain: 1.34 },
    { lut: gradeCToParkLUT, count: 6, colorHex: 0x9333ea, packetScale: 0.66, hdrGain: 1.32 },
    { lut: upwStemLUT, count: 4, colorHex: 0x38bdf8, packetScale: 0.72, hdrGain: 1.38 },
    ...upwVaultLinks.map((u) => ({ lut: u.lut, count: 7, colorHex: 0x7dd3fc, packetScale: 0.62, hdrGain: 1.32 })),
  ];
  const loop3Packets = createPacketPool(
    loop3Group,
    loop3PacketSpecs,
    spriteTex,
    packetGeom,
    1.25,
    ownedGeometries,
    ownedMaterials
  );
  const L3_GRADE_B_APT = 4;
  const L3_GRADE_B_HSE = 5;
  const L3_GRADE_C_PARK = 6;
  const L3_UPW_STEM = 7;
  const L3_UPW_VAULT0 = 8;

  // Subtle falling rain streaks (renderOrder = 4, depthTest = true, no ground splashes)
  const rainCount = 480;
  const rainPositions = new Float32Array(rainCount * 2 * 3);
  const rainSeeds = Array.from({ length: rainCount }, (_, i) => {
    const rx = (((i * 73856093) % 1000) / 1000 - 0.5) * 140;
    const rz = (((i * 19349663) % 1000) / 1000 - 0.5) * 110;
    return {
      x: rx,
      y: (i * 7.13) % 52,
      z: rz,
      speed: 28 + (i % 7) * 2.5,
      len: 0.85 + (i % 4) * 0.2,
    };
  });
  const rainGeom = trackGeom(new THREE.BufferGeometry());
  rainGeom.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = trackMat(
    new THREE.LineBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      depthTest: true,
    })
  );
  const rainLines = new THREE.LineSegments(rainGeom, rainMat);
  rainLines.frustumCulled = false;
  rainLines.renderOrder = 4;
  loop3Group.add(rainLines);

  // ==========================================================================
  // OPTICAL RING: 3.0 km Hollow-Core Fibre Ring (y = -9.75) + FTTP + SDN Bypass
  // ==========================================================================
  const optVaultOrder = [0, 1, 4, 3, 2]; // Perimeter ring order around district
  const optPacketSpecs = [];
  const optRingSpecs = [];

  const ringHops = optVaultOrder.map((fromVaultIdx, step) => {
    const toVaultIdx = optVaultOrder[(step + 1) % optVaultOrder.length];
    const vFrom = vaults[fromVaultIdx];
    const vTo = vaults[toVaultIdx];
    const midX = (vFrom.x + vTo.x) * 0.52;
    const midZ = (vFrom.z + vTo.z) * 0.52;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(vFrom.x, -9.75, vFrom.z),
      new THREE.Vector3(midX, -9.55, midZ),
      new THREE.Vector3(vTo.x, -9.75, vTo.z),
    ]);
    const lut = bakeCurveLUT(curve, 72);
    // Individual hop shader material so faulted links can pulse red when highlighted
    const hopMat = trackMat(netMaterials.optical.clone());
    const pipe = addPipeAssembly(opticalGroup, curve, 0.24, 'optical', 'civic_hub', {
      tubularSegments: 26,
      customMat: hopMat,
      overlayColor: 0xd946ef,
    });

    const fwdIdx = optPacketSpecs.length;
    optPacketSpecs.push({ lut, count: 8, colorHex: 0x22d3ee, packetScale: 0.78, hdrGain: 1.42 });
    const revIdx = optPacketSpecs.length;
    optPacketSpecs.push({ lut, count: 6, colorHex: 0xe879f9, packetScale: 0.68, reverse: true, hdrGain: 1.38 });

    return { fromIdx: fromVaultIdx, toIdx: toVaultIdx, hopMat, pipe, fwdIdx, revIdx };
  });

  // EC & Hero Building FTTP optical spurs
  const ecOptCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(vaults[2].x, -9.75, vaults[2].z),
    new THREE.Vector3(-20.0, -6.2, -3.0),
    new THREE.Vector3(EC.x + 2.0, -2.5, EC.z),
  ]);
  const aptOptCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(vaults[1].x, -9.75, vaults[1].z),
    new THREE.Vector3(24.0, -9.75, -34.0),
    new THREE.Vector3(APT_FTTP_STUB.x, -9.75, APT_FTTP_STUB.z),
    APT_FTTP_STUB.clone(),
  ]);
  const hseOptCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(vaults[4].x, -9.75, vaults[4].z),
    new THREE.Vector3(56.0, -9.75, 34.0),
    new THREE.Vector3(HSE_FTTP_STUB.x, -9.75, HSE_FTTP_STUB.z),
    HSE_FTTP_STUB.clone(),
  ]);

  const ecOptLUT = bakeCurveLUT(ecOptCurve, 48);
  const aptOptLUT = bakeCurveLUT(aptOptCurve, 56);
  const hseOptLUT = bakeCurveLUT(hseOptCurve, 56);

  addPipeAssembly(opticalGroup, ecOptCurve, 0.13, 'optical', 'civic_hub', { tubularSegments: 20, overlayColor: 0xd946ef });
  addPipeAssembly(opticalGroup, aptOptCurve, 0.11, 'optical', 'hero_apartment', { tubularSegments: 22, overlayColor: 0xd946ef });
  addPipeAssembly(opticalGroup, hseOptCurve, 0.11, 'optical', 'hero_house', { tubularSegments: 22, overlayColor: 0xd946ef });

  const OPT_EC = optPacketSpecs.length;
  optPacketSpecs.push({ lut: ecOptLUT, count: 5, colorHex: 0xc084fc, packetScale: 0.65, hdrGain: 1.35 });
  const OPT_APT = optPacketSpecs.length;
  optPacketSpecs.push({ lut: aptOptLUT, count: 5, colorHex: 0xc084fc, packetScale: 0.58, hdrGain: 1.35 });
  const OPT_HSE = optPacketSpecs.length;
  optPacketSpecs.push({ lut: hseOptLUT, count: 5, colorHex: 0xc084fc, packetScale: 0.58, hdrGain: 1.35 });

  // SDN fault bypass arcs over faulted vaults
  const bypassLinks = optVaultOrder.map((faultVaultIdx, step) => {
    const prevVaultIdx = optVaultOrder[(step - 1 + optVaultOrder.length) % optVaultOrder.length];
    const nextVaultIdx = optVaultOrder[(step + 1) % optVaultOrder.length];
    const pPrev = vaults[prevVaultIdx];
    const pNext = vaults[nextVaultIdx];
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(pPrev.x, -9.4, pPrev.z),
      new THREE.Vector3((pPrev.x + pNext.x) * 0.48, -8.1, (pPrev.z + pNext.z) * 0.48),
      new THREE.Vector3(pNext.x, -9.4, pNext.z),
    ]);
    const lut = bakeCurveLUT(curve, 72);
    const pipe = addPipeAssembly(opticalGroup, curve, 0.13, 'optical', 'civic_hub', {
      tubularSegments: 24,
      overlayColor: 0x22d3ee,
    });
    pipe.mesh.visible = false;
    pipe.sleeveMesh.visible = false;

    const pktIdx = optPacketSpecs.length;
    optPacketSpecs.push({ lut, count: 10, colorHex: 0x67e8f9, packetScale: 0.88, hdrGain: 1.48 });
    const ringIdx = optRingSpecs.length;
    optRingSpecs.push({ lut, count: 3, colorHex: 0x22d3ee, ringScale: 0.9 });

    return { faultIdx: faultVaultIdx, prevIdx: prevVaultIdx, nextIdx: nextVaultIdx, pipe, pktIdx, ringIdx };
  });

  const optPackets = createPacketPool(
    opticalGroup,
    optPacketSpecs,
    spriteTex,
    packetGeom,
    1.35,
    ownedGeometries,
    ownedMaterials
  );
  const optRings = createRingPool(opticalGroup, optRingSpecs, ringGeom, ownedMaterials);

  // ==========================================================================
  // REALISTIC HARDWARE INSTANCING (Flanges, Bolted Elbows, Collars, Valve Chambers)
  // ==========================================================================
  function buildHardwareInstancedMeshes() {
    // 1. Brushed Steel Pipe Flanges (loop2 group so visible with district network)
    if (flangeInstances.length > 0) {
      const flangeInst = new THREE.InstancedMesh(flangeGeom, matSteelLocal, flangeInstances.length);
      flangeInst.name = 'pipe_flanges';
      flangeInst.renderOrder = 1;
      for (let i = 0; i < flangeInstances.length; i++) {
        const f = flangeInstances[i];
        SCRATCH_QUAT.setFromUnitVectors(UP_AXIS, f.tan);
        SCRATCH_SCALE.set(f.r, 1.0, f.r);
        SCRATCH_MAT4.compose(f.pos, SCRATCH_QUAT, SCRATCH_SCALE);
        flangeInst.setMatrixAt(i, SCRATCH_MAT4);
      }
      flangeInst.instanceMatrix.needsUpdate = true;
      loop2Group.add(flangeInst);
    }

    // 2. Ductile Iron Bolted Elbow Collars
    if (elbowInstances.length > 0) {
      const elbowInst = new THREE.InstancedMesh(collarGeom, matIronLocal, elbowInstances.length);
      elbowInst.name = 'pipe_elbow_collars';
      elbowInst.renderOrder = 1;
      for (let i = 0; i < elbowInstances.length; i++) {
        const e = elbowInstances[i];
        SCRATCH_QUAT.setFromUnitVectors(UP_AXIS, e.tan);
        SCRATCH_SCALE.set(e.r, 1.0, e.r);
        SCRATCH_MAT4.compose(e.pos, SCRATCH_QUAT, SCRATCH_SCALE);
        elbowInst.setMatrixAt(i, SCRATCH_MAT4);
      }
      elbowInst.instanceMatrix.needsUpdate = true;
      loop2Group.add(elbowInst);
    }

    // 3. Brushed Steel Foundation Entry Sleeves at y = -0.35..+0.30 (center y = -0.025)
    const entryStubs = [
      APT_SUPPLY_STUB,
      APT_RETURN_STUB,
      APT_RAIN_STUB,
      APT_FTTP_STUB,
      HSE_SUPPLY_STUB,
      HSE_RETURN_STUB,
      HSE_RAIN_STUB,
      HSE_FTTP_STUB,
    ];
    const sleeveInst = new THREE.InstancedMesh(sleeveGeom, matSteelLocal, entryStubs.length);
    sleeveInst.name = 'building_foundation_collars';
    sleeveInst.renderOrder = 1;
    SCRATCH_QUAT.identity();
    SCRATCH_SCALE.set(1, 1, 1);
    for (let i = 0; i < entryStubs.length; i++) {
      const s = entryStubs[i];
      SCRATCH_POS.set(s.x, -0.025, s.z);
      SCRATCH_MAT4.compose(SCRATCH_POS, SCRATCH_QUAT, SCRATCH_SCALE);
      sleeveInst.setMatrixAt(i, SCRATCH_MAT4);
    }
    sleeveInst.instanceMatrix.needsUpdate = true;
    loop2Group.add(sleeveInst);

    // 4. Subterranean GGBS Concrete Valve Chambers + Steel Hatches + Valve Wheels
    const chamberCoords = [
      { pos: [EC.x + 4, -1.9, EC.z], key: 'energy_centre' },
      { pos: [FP.x + 3.5, -3.55, FP.z + 0.5], key: 'filtration_plant' },
      { pos: [vaults[0].x, -1.9, vaults[0].z + 2], key: 'vault_0' },
      { pos: [vaults[1].x, -1.9, vaults[1].z + 2], key: 'vault_1' },
      { pos: [vaults[2].x, -1.9, vaults[2].z], key: 'vault_2' },
      { pos: [vaults[3].x, -1.9, vaults[3].z - 2], key: 'vault_3' },
      { pos: [vaults[4].x, -1.9, vaults[4].z - 2], key: 'vault_4' },
      { pos: [(aptSupplyRingPt.x + aptReturnRingPt.x) * 0.5, -1.9, (aptSupplyRingPt.z + aptReturnRingPt.z) * 0.5], key: 'hero_apartment' },
      { pos: [(hseSupplyRingPt.x + hseReturnRingPt.x) * 0.5, -1.9, (hseSupplyRingPt.z + hseReturnRingPt.z) * 0.5], key: 'hero_house' },
    ];
    const chBoxInst = new THREE.InstancedMesh(chamberBoxGeom, matConcreteLocal, chamberCoords.length);
    chBoxInst.name = 'subterranean_valve_chambers';
    chBoxInst.renderOrder = 1;
    tagPickable(chBoxInst, 'energy_centre');
    pickables.push(chBoxInst);

    const chHatchInst = new THREE.InstancedMesh(chamberHatchGeom, matSteelLocal, chamberCoords.length);
    chHatchInst.name = 'valve_chamber_hatches';
    chHatchInst.renderOrder = 1;

    const wheelInst = new THREE.InstancedMesh(valveWheelGeom, matValveWheel, chamberCoords.length);
    wheelInst.name = 'valve_chamber_wheels';
    wheelInst.renderOrder = 1;

    const wheelQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI * 0.5, 0, 0));
    for (let i = 0; i < chamberCoords.length; i++) {
      const [cx, cy, cz] = chamberCoords[i].pos;
      SCRATCH_POS.set(cx, cy, cz);
      SCRATCH_QUAT.identity();
      SCRATCH_SCALE.set(1, 1, 1);
      SCRATCH_MAT4.compose(SCRATCH_POS, SCRATCH_QUAT, SCRATCH_SCALE);
      chBoxInst.setMatrixAt(i, SCRATCH_MAT4);

      SCRATCH_POS.set(cx, cy + 0.69, cz);
      SCRATCH_MAT4.compose(SCRATCH_POS, SCRATCH_QUAT, SCRATCH_SCALE);
      chHatchInst.setMatrixAt(i, SCRATCH_MAT4);

      SCRATCH_POS.set(cx + 0.35, cy + 0.78, cz);
      SCRATCH_MAT4.compose(SCRATCH_POS, wheelQuat, SCRATCH_SCALE);
      wheelInst.setMatrixAt(i, SCRATCH_MAT4);
    }
    chBoxInst.instanceMatrix.needsUpdate = true;
    chHatchInst.instanceMatrix.needsUpdate = true;
    wheelInst.instanceMatrix.needsUpdate = true;
    loop2Group.add(chBoxInst, chHatchInst, wheelInst);
  }

  buildHardwareInstancedMeshes();

  // ==========================================================================
  // STATE, HIGHLIGHT TRANSITION & UPDATE LOOP
  // ==========================================================================
  let highlightTarget = 0; // Default Realistic Mode (false)
  let highlightBlend = 0;
  let internalElapsed = 0;
  let isDisposed = false;

  function applyHighlightBlend(blend) {
    const keys = Object.keys(netMaterials);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      const spec = NETWORK_SPECS[k];
      const mat = netMaterials[k];
      SCRATCH_LERP_A.setHex(spec.realHex);
      SCRATCH_LERP_B.setHex(spec.hlHex);
      mat.color.lerpColors(SCRATCH_LERP_A, SCRATCH_LERP_B, blend);

      SCRATCH_LERP_A.setHex(0x000000);
      SCRATCH_LERP_B.setHex(spec.hlEmissiveHex);
      mat.emissive.lerpColors(SCRATCH_LERP_A, SCRATCH_LERP_B, blend);
      mat.emissiveIntensity = spec.hlEmissiveInt * blend;
      mat.roughness = spec.realRough + (spec.hlRough - spec.realRough) * blend;
      mat.metalness = spec.realMetal + (spec.hlMetal - spec.realMetal) * blend;
    }

    // Sync cloned optical ringHops materials even when opticalGroup is hidden
    const optSpec = NETWORK_SPECS.optical;
    for (let i = 0; i < ringHops.length; i++) {
      const hm = ringHops[i].hopMat;
      SCRATCH_LERP_A.setHex(optSpec.realHex);
      SCRATCH_LERP_B.setHex(optSpec.hlHex);
      hm.color.lerpColors(SCRATCH_LERP_A, SCRATCH_LERP_B, blend);
      SCRATCH_LERP_A.setHex(0x000000);
      SCRATCH_LERP_B.setHex(optSpec.hlEmissiveHex);
      hm.emissive.lerpColors(SCRATCH_LERP_A, SCRATCH_LERP_B, blend);
      hm.emissiveIntensity = optSpec.hlEmissiveInt * blend;
      hm.roughness = optSpec.realRough + (optSpec.hlRough - optSpec.realRough) * blend;
      hm.metalness = optSpec.realMetal + (optSpec.hlMetal - optSpec.realMetal) * blend;
    }

    const showEffects = blend > 0.01;
    loop1Packets.setVisible(showEffects, blend);
    loop1Rings.setVisible(showEffects, blend);
    loop2Packets.setVisible(showEffects, blend);
    loop2Rings.setVisible(showEffects, blend);
    loop3Packets.setVisible(showEffects, blend);
    optPackets.setVisible(showEffects, blend);
    optRings.setVisible(showEffects, blend);

    for (let i = 0; i < flowOverlays.length; i++) {
      const ov = flowOverlays[i];
      ov.mesh.visible = showEffects && ov.activity > 0.01;
      ov.mat.uniforms.uOpacity.value = blend * ov.activity;
    }
  }

  applyHighlightBlend(0);

  function setHighlightMode(enabled) {
    highlightTarget = enabled ? 1 : 0;
  }

  function setLayerVisibility(layers) {
    if (!layers || typeof layers !== 'object') return;
    if (typeof layers.pipes === 'boolean') root.visible = layers.pipes;
    if (typeof layers.loop1 === 'boolean') loop1Group.visible = layers.loop1;
    else if (typeof layers.primary === 'boolean') loop1Group.visible = layers.primary;

    if (typeof layers.loop2 === 'boolean') loop2Group.visible = layers.loop2;
    else if (typeof layers.district === 'boolean') loop2Group.visible = layers.district;
    else if (typeof layers.thermal === 'boolean') loop2Group.visible = layers.thermal;

    if (typeof layers.loop3 === 'boolean') loop3Group.visible = layers.loop3;
    else if (typeof layers.water === 'boolean') loop3Group.visible = layers.water;
    else if (typeof layers.rainwater === 'boolean') loop3Group.visible = layers.rainwater;
    else if (typeof layers.upw === 'boolean') loop3Group.visible = layers.upw;

    if (typeof layers.optical === 'boolean') opticalGroup.visible = layers.optical;
  }

  function update(arg0, arg1, arg2) {
    if (isDisposed) return;

    // Defensive support for canonical (dt, sim, state) AND V2 (sim, dt, elapsed)
    let dt = 0;
    let sim = null;
    if (typeof arg0 === 'number') {
      dt = arg0;
      sim = arg1;
      internalElapsed += Math.max(0, dt);
    } else {
      sim = arg0;
      dt = typeof arg1 === 'number' ? arg1 : 0;
      internalElapsed = typeof arg2 === 'number' ? arg2 : internalElapsed + Math.max(0, dt);
    }
    const safeDt = Math.max(0, Math.min(0.1, dt));

    // Smooth Realistic <-> 5-Colour Highlight transition (k = 9.0 -> ~36% in 3 rAFs, ~99.8% in 700ms)
    if (Math.abs(highlightBlend - highlightTarget) > 0.0005) {
      const alpha = safeDt > 0 ? 1 - Math.exp(-9.0 * safeDt) : 0;
      highlightBlend += (highlightTarget - highlightBlend) * alpha;
      if (Math.abs(highlightBlend - highlightTarget) <= 0.0005) highlightBlend = highlightTarget;
      applyHighlightBlend(highlightBlend);
    }

    const flowLmin = sim?.thermal?.primaryGrossFlowLmin ?? 4590;
    const flowNorm = Math.min(1.25, flowLmin / 4635.3);
    const dPhase1 = safeDt * (0.24 + flowNorm * 0.52);

    const demandMw = sim?.thermal?.districtDemandMw ?? 5.5;
    const demandNorm = Math.min(1.25, demandMw / 9.52);
    const dPhase2 = safeDt * (0.14 + demandNorm * 0.34);

    const rainMult = sim?.hydrology?.rainfallMultiplier ?? sim?.inputs?.rainfallMultiplier ?? 1.0;
    const dPhase3 = safeDt * (0.26 + Math.min(0.45, rainMult * 0.22));

    const sdnOn = Boolean(sim?.optical?.sdnEnabled ?? true);
    const dPhaseOpt = safeDt * (sdnOn ? 0.62 : 0.26);

    const vaultsData = sim?.vaults || [];
    const showFlow = highlightBlend > 0.01;
    const pulse = 0.88 + 0.16 * Math.sin(internalElapsed * 3.4);
    const maxStepDist = safeDt * 24.0; // Cap per-frame packet travel <= 1.2 m at dt=0.05
    const advanceHandle = (h, dPhase) => {
      const maxD = maxStepDist / Math.max(1, h.lut.length || 1);
      h.phase = (h.phase + Math.min(dPhase, maxD)) % 1;
    };

    // Advance per-shader phase independently (no post-%-1 multiplication -> continuous uPhase * 6.0)
    for (let i = 0; i < flowOverlays.length; i++) {
      const ov = flowOverlays[i];
      if (ov.netKey === 'supply') {
        ov.phase = (ov.phase + dPhase2) % 1;
      } else if (ov.netKey === 'return') {
        ov.phase = (ov.phase + dPhase2 * 0.92) % 1;
      } else if (ov.netKey === 'rain' || ov.netKey === 'upw') {
        ov.phase = (ov.phase + dPhase3) % 1;
      } else {
        ov.phase = (ov.phase + dPhaseOpt) % 1;
      }
      ov.mat.uniforms.uPhase.value = ov.phase;
    }

    // --- LOOP 1 ---
    for (let i = 0; i < loop1VaultPipes.length; i++) {
      const vp = loop1VaultPipes[i];
      const supShader = vp.supplyPipe.entry;
      const retShader = vp.returnPipe.entry;
      supShader.phase = (supShader.phase + dPhase1) % 1;
      retShader.phase = (retShader.phase + dPhase1 * 0.9) % 1;
      supShader.mat.uniforms.uPhase.value = supShader.phase;
      retShader.mat.uniforms.uPhase.value = retShader.phase;

      const supH = loop1Packets.handles[vp.supplyPktIdx];
      const supRingH = loop1Rings.handles[vp.supplyRingIdx];
      const retH = loop1Packets.handles[vp.returnPktIdx];
      advanceHandle(supH, dPhase1);
      advanceHandle(supRingH, dPhase1);
      advanceHandle(retH, dPhase1 * 0.88);

      if (loop1Group.visible) {
        const vState = vaultsData[vp.idx];
        const active = vState ? !vState.faulted && vState.itMw > 0.05 : true;
        const vLoad = vState ? Math.min(1, vState.itMw / 2.0) : 1.0;

        supShader.activity = active ? (0.65 + vLoad * 0.45) * pulse : 0.0;
        retShader.activity = active ? (0.55 + vLoad * 0.40) * pulse : 0.0;
        vp.supplyPipe.mesh.visible = true;
        vp.returnPipe.mesh.visible = true;

        if (showFlow) {
          const pShift = (supH.phase + vp.idx * 0.17) % 1;
          const rShift = (retH.phase + vp.idx * 0.21) % 1;
          loop1Packets.updateStream(supH, pShift, active, (0.75 + vLoad * 0.35) * highlightBlend);
          loop1Rings.updateRing(supRingH, (supRingH.phase + vp.idx * 0.17) % 1, active);
          loop1Packets.updateStream(retH, rShift, active, (0.70 + vLoad * 0.28) * highlightBlend);
        }
      }
    }

    const hTs = loop1Packets.handles[L1_TS];
    const hHthp = loop1Packets.handles[L1_HTHP];
    const hT1 = loop1Packets.handles[L1_TIER1];
    const hT2 = loop1Packets.handles[L1_TIER2];
    const hT3 = loop1Packets.handles[L1_TIER3];
    advanceHandle(hTs, dPhase1);
    advanceHandle(hHthp, dPhase1 * 1.4);
    advanceHandle(hT1, dPhase1 * 1.2);
    advanceHandle(hT2, dPhase1 * 1.5);
    advanceHandle(hT3, dPhase1 * 1.3);

    if (loop1Group.visible) {
      const thermalDeficit =
        (sim?.thermal?.deficitMw ?? 0) > 0.08 ||
        (sim?.thermal?.hthpThermalOutputMw ?? 0) > 0.05 ||
        (sim?.thermal?.thermalStoreDischargeMw ?? 0) > 0.05;
      const storeActive =
        thermalDeficit || (sim?.thermal?.thermalStoreChargeMw ?? 0) > 0.05 || (sim?.thermal?.capturedHeatMw ?? 1) > 0.5;
      const hthpActive = thermalDeficit;
      const tier1Active = (sim?.thermal?.directHeatBuyersMw ?? 0) > 0.05;
      const tier2Active = (sim?.thermal?.orcOutputKw ?? 0) > 10;
      const tier3Active = (sim?.thermal?.dryCoolerRejectionMw ?? 0) > 0.05;

      thermalStorePipe.entry.activity = storeActive ? 1.0 : 0.18;
      hthpBoostPipe.entry.activity = hthpActive ? 1.15 * pulse : 0.08;
      tier1Pipe.entry.activity = tier1Active ? 1.05 * pulse : 0.08;
      tier2Pipe.entry.activity = tier2Active ? 1.05 * pulse : 0.08;
      tier3Pipe.entry.activity = tier3Active ? 1.05 * pulse : 0.08;

      if (showFlow) {
        loop1Packets.updateStream(hTs, hTs.phase, storeActive, highlightBlend);
        loop1Packets.updateStream(hHthp, hHthp.phase, hthpActive, 1.1 * highlightBlend);
        loop1Packets.updateStream(hT1, hT1.phase, tier1Active, highlightBlend);
        loop1Packets.updateStream(hT2, hT2.phase, tier2Active, highlightBlend);
        loop1Packets.updateStream(hT3, hT3.phase, tier3Active, highlightBlend);
        loop1Packets.flush();
        loop1Rings.flush();
      }
    }

    // --- LOOP 2 ---
    for (let i = 0; i < loop2Packets.handles.length; i++) {
      advanceHandle(loop2Packets.handles[i], dPhase2);
    }
    advanceHandle(loop2Rings.handles[0], dPhase2);

    if (loop2Group.visible) {
      ringSupplyPipe.entry.activity = (0.7 + demandNorm * 0.4) * pulse;
      ringReturnPipe.entry.activity = (0.6 + demandNorm * 0.4) * pulse;
      if (showFlow) {
        for (let i = 0; i < loop2Packets.handles.length; i++) {
          const h = loop2Packets.handles[i];
          const shift = (h.phase + i * 0.13) % 1;
          loop2Packets.updateStream(h, shift, true, (0.8 + demandNorm * 0.25) * highlightBlend);
        }
        loop2Rings.updateRing(loop2Rings.handles[0], loop2Rings.handles[0].phase, true);
        loop2Packets.flush();
        loop2Rings.flush();
      }
    }

    // --- LOOP 3 ---
    for (let i = 0; i < loop3Packets.handles.length; i++) {
      const h = loop3Packets.handles[i];
      const mult = i === L3_UPW_STEM ? 1.2 : 1.0;
      advanceHandle(h, dPhase3 * mult);
    }

    if (loop3Group.visible) {
      const isRaining = rainMult > 0.02;
      catchmentPipe.entry.activity = isRaining ? Math.min(1.2, 0.55 + rainMult * 0.45) : 0.0;
      gradeBCPipeApt.entry.activity = 0.85 * pulse;
      gradeBCPipeHse.entry.activity = 0.85 * pulse;
      gradeBCPipePark.entry.activity = 0.78 * pulse;

      const upwActive = (sim?.electrical?.activeVaultCount ?? 5) > 0;
      upwStemPipe.entry.activity = upwActive ? 1.0 : 0.1;

      if (showFlow) {
        const rainScale = (0.75 + Math.min(0.4, rainMult * 0.25)) * highlightBlend;
        for (let i = 0; i < 4; i++) {
          const h = loop3Packets.handles[i];
          loop3Packets.updateStream(h, (h.phase + i * 0.23) % 1, isRaining, rainScale);
        }
        loop3Packets.updateStream(loop3Packets.handles[L3_GRADE_B_APT], loop3Packets.handles[L3_GRADE_B_APT].phase, true, highlightBlend);
        loop3Packets.updateStream(loop3Packets.handles[L3_GRADE_B_HSE], (loop3Packets.handles[L3_GRADE_B_HSE].phase + 0.35) % 1, true, highlightBlend);
        loop3Packets.updateStream(loop3Packets.handles[L3_GRADE_C_PARK], (loop3Packets.handles[L3_GRADE_C_PARK].phase + 0.65) % 1, true, highlightBlend);
        loop3Packets.updateStream(loop3Packets.handles[L3_UPW_STEM], loop3Packets.handles[L3_UPW_STEM].phase, upwActive, highlightBlend);
      }

      for (let i = 0; i < upwVaultLinks.length; i++) {
        const u = upwVaultLinks[i];
        const active = !vaultsData[u.idx]?.faulted;
        u.pipe.entry.activity = active ? 0.9 * pulse : 0.0;
        if (showFlow) {
          const h = loop3Packets.handles[L3_UPW_VAULT0 + i];
          loop3Packets.updateStream(h, (h.phase + i * 0.19) % 1, active, highlightBlend);
        }
      }
      if (showFlow) loop3Packets.flush();

      if (rainMult <= 0.01) {
        rainLines.visible = false;
      } else {
        rainLines.visible = true;
        rainMat.opacity = Math.min(0.24, 0.04 + rainMult * 0.10);
        const activeDrops = Math.min(rainCount, Math.floor(rainCount * Math.min(1, 0.14 + rainMult * 0.45)));
        rainGeom.setDrawRange(0, activeDrops * 2);
        const windX = 0.26 + rainMult * 0.14;
        const windZ = 0.12;
        const fallMult = safeDt * (0.75 + rainMult * 0.3);
        for (let i = 0; i < activeDrops; i++) {
          const drop = rainSeeds[i];
          drop.y -= fallMult * drop.speed;
          if (drop.y < 0) drop.y += 52;
          const idx = i * 6;
          rainPositions[idx] = drop.x;
          rainPositions[idx + 1] = drop.y;
          rainPositions[idx + 2] = drop.z;
          rainPositions[idx + 3] = drop.x + windX * drop.len;
          rainPositions[idx + 4] = drop.y - drop.len;
          rainPositions[idx + 5] = drop.z + windZ * drop.len;
        }
        rainGeom.attributes.position.needsUpdate = true;
      }
    }

    // --- OPTICAL RING ---
    const optFwdMult = sdnOn ? 1.15 : 0.85;
    const optRevMult = sdnOn ? 1.05 : 0.80;
    for (let i = 0; i < ringHops.length; i++) {
      const hop = ringHops[i];
      advanceHandle(optPackets.handles[hop.fwdIdx], dPhaseOpt * optFwdMult);
      advanceHandle(optPackets.handles[hop.revIdx], dPhaseOpt * optRevMult);
    }
    advanceHandle(optPackets.handles[OPT_EC], dPhaseOpt);
    advanceHandle(optPackets.handles[OPT_APT], dPhaseOpt);
    advanceHandle(optPackets.handles[OPT_HSE], dPhaseOpt);
    for (let i = 0; i < bypassLinks.length; i++) {
      const bp = bypassLinks[i];
      advanceHandle(optPackets.handles[bp.pktIdx], dPhaseOpt * 1.45);
      advanceHandle(optRings.handles[bp.ringIdx], dPhaseOpt * 1.45);
    }

    if (opticalGroup.visible) {
      const faultPulse = 0.65 + 0.85 * Math.abs(Math.sin(internalElapsed * 6.5));
      const fwdColor = sdnOn ? 0x22d3ee : 0x60a5fa;
      const revColor = sdnOn ? 0xe879f9 : 0xa855f7;
      const optSpec = NETWORK_SPECS.optical;

      for (let i = 0; i < ringHops.length; i++) {
        const hop = ringHops[i];
        const vFrom = vaultsData[hop.fromIdx];
        const vTo = vaultsData[hop.toIdx];
        const linkFaulted = Boolean(vFrom?.faulted || vTo?.faulted);
        const fwdH = optPackets.handles[hop.fwdIdx];
        const revH = optPackets.handles[hop.revIdx];

        if (linkFaulted && showFlow) {
          hop.hopMat.color.setHex(0xef4444);
          hop.hopMat.emissive.setHex(0xdc2626);
          hop.hopMat.emissiveIntensity = faultPulse * highlightBlend;
          hop.pipe.entry.activity = 0.0;
          optPackets.updateStream(fwdH, fwdH.phase, false);
          optPackets.updateStream(revH, revH.phase, false);
        } else {
          SCRATCH_LERP_A.setHex(optSpec.realHex);
          SCRATCH_LERP_B.setHex(optSpec.hlHex);
          hop.hopMat.color.lerpColors(SCRATCH_LERP_A, SCRATCH_LERP_B, highlightBlend);
          SCRATCH_LERP_A.setHex(0x000000);
          SCRATCH_LERP_B.setHex(optSpec.hlEmissiveHex);
          hop.hopMat.emissive.lerpColors(SCRATCH_LERP_A, SCRATCH_LERP_B, highlightBlend);
          hop.hopMat.emissiveIntensity = optSpec.hlEmissiveInt * highlightBlend;
          hop.hopMat.roughness = optSpec.realRough + (optSpec.hlRough - optSpec.realRough) * highlightBlend;
          hop.hopMat.metalness = optSpec.realMetal + (optSpec.hlMetal - optSpec.realMetal) * highlightBlend;
          hop.pipe.entry.activity = sdnOn ? 1.0 * pulse : 0.65;

          if (showFlow) {
            const loadDiff = sdnOn && vTo && vFrom ? vTo.itMw - vFrom.itMw : 0;
            const fwdBias = sdnOn ? Math.max(0.65, 1.0 + loadDiff * 0.8) : 0.9;
            const revBias = sdnOn ? Math.max(0.65, 1.0 - loadDiff * 0.8) : 0.85;
            optPackets.setStreamColor(fwdH, fwdColor);
            optPackets.setStreamColor(revH, revColor);
            optPackets.updateStream(
              fwdH,
              (fwdH.phase + hop.fromIdx * 0.13) % 1,
              true,
              fwdBias * highlightBlend
            );
            optPackets.updateStream(
              revH,
              (revH.phase + hop.toIdx * 0.17) % 1,
              true,
              revBias * highlightBlend
            );
          }
        }
      }

      if (showFlow) {
        optPackets.updateStream(optPackets.handles[OPT_EC], optPackets.handles[OPT_EC].phase, true, highlightBlend);
        optPackets.updateStream(optPackets.handles[OPT_APT], (optPackets.handles[OPT_APT].phase + 0.3) % 1, true, highlightBlend);
        optPackets.updateStream(optPackets.handles[OPT_HSE], (optPackets.handles[OPT_HSE].phase + 0.6) % 1, true, highlightBlend);
      }

      for (let i = 0; i < bypassLinks.length; i++) {
        const bp = bypassLinks[i];
        const showBypass =
          showFlow &&
          Boolean(vaultsData[bp.faultIdx]?.faulted) &&
          !vaultsData[bp.prevIdx]?.faulted &&
          !vaultsData[bp.nextIdx]?.faulted;
        bp.pipe.mesh.visible = showBypass;
        bp.pipe.entry.activity = showBypass ? 1.25 * pulse : 0.0;
        bp.pipe.sleeveMesh.visible = showBypass;
        if (showFlow) {
          const bpPktH = optPackets.handles[bp.pktIdx];
          const bpRingH = optRings.handles[bp.ringIdx];
          optPackets.updateStream(bpPktH, bpPktH.phase, showBypass, 1.05 * highlightBlend);
          optRings.updateRing(bpRingH, bpRingH.phase, showBypass);
        }
      }
      if (showFlow) {
        optPackets.flush();
        optRings.flush();
      }
    }

    // Synchronize sleeve visibility with latest activities
    if (showFlow) {
      for (let i = 0; i < flowOverlays.length; i++) {
        const ov = flowOverlays[i];
        ov.mesh.visible = ov.activity > 0.01;
        ov.mat.uniforms.uOpacity.value = highlightBlend * ov.activity;
      }
    }
  }

  function getPickables() {
    return pickables.slice();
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

    for (let i = 0; i < ownedTextures.length; i++) {
      ownedTextures[i].dispose();
    }
    ownedTextures.length = 0;

    if (fallbackMatLib) {
      fallbackMatLib.dispose();
      fallbackMatLib = null;
    }
  }

  return {
    group: root,
    groups: {
      loop1: loop1Group,
      loop2: loop2Group,
      loop3: loop3Group,
      optical: opticalGroup,
    },
    setHighlightMode,
    setLayerVisibility,
    update,
    getPickables,
    dispose,
  };
}
