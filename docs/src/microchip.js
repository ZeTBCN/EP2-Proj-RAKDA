import * as THREE from 'three';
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

function createPipeSegment(p1, p2, radius, mat, radialSegs = 10) {
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = dir.length();
  const geom = new THREE.CylinderGeometry(radius, radius, Math.max(0.01, len), radialSegs);
  const mesh = new THREE.Mesh(geom, mat);
  mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { mesh, geom };
}

function buildVertexColoredTube(curve, tubularSegments, radius, radialSegments, colorFn) {
  const geom = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
  const posAttr = geom.attributes.position;
  const count = posAttr.count;
  const colors = new Float32Array(count * 3);
  const c = new THREE.Color();

  // TubeGeometry arranges vertices as (tubularSegments + 1) rings of (radialSegments + 1) vertices
  const ringSize = radialSegments + 1;
  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    colorFn(t, c);
    for (let j = 0; j < ringSize; j++) {
      const idx = (i * ringSize + j) * 3;
      if (idx + 2 < colors.length) {
        colors[idx] = c.r;
        colors[idx + 1] = c.g;
        colors[idx + 2] = c.b;
      }
    }
  }
  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geom;
}

export function createMicrochip(scene, mats, layout = WORLD_LAYOUT) {
  let ownedMatLib = null;
  let matMap = null;
  if (mats && mats.materials) {
    matMap = mats.materials;
  } else if (mats && mats.glassManifold) {
    matMap = mats;
  } else {
    ownedMatLib = createMaterialLibrary();
    matMap = ownedMatLib.materials;
  }

  const pos = layout?.MICROCHIP_POS || WORLD_LAYOUT.MICROCHIP_POS || { x: 88, y: -5, z: 36, width: 6, depth: 6 };

  const group = new THREE.Group();
  group.name = 'microchip_die_stack';
  group.position.set(pos.x, pos.y, pos.z);
  scene.add(group);

  const ownedGeoms = [];
  const ownedMats = [];
  const pickables = [];

  const trackGeom = (g) => {
    ownedGeoms.push(g);
    return g;
  };
  const trackMat = (m) => {
    ownedMats.push(m);
    return m;
  };

  // Shared materials (never mutate)
  const steelMat = matMap.brushedSteel;
  const copperMat = matMap.copper;
  const glassMat = matMap.glassManifold;
  const preheatPipeMat = matMap.pipeReturnBlue;
  const opticalFibreMat = matMap.pipeOpticalViolet;

  // Module-owned materials
  const benchMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0b1220,
      roughness: 0.55,
      metalness: 0.45,
    })
  );
  const benchAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 0.52,
      roughness: 0.35,
    })
  );
  const cBasMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b4252,
      roughness: 0.38,
      metalness: 0.52,
    })
  );
  const siliconTierMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.36,
      metalness: 0.44,
    })
  );
  const dieChipletMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7c8ea6,
      roughness: 0.30,
      metalness: 0.52,
    })
  );
  const pinFinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5e6d80,
      roughness: 0.34,
      metalness: 0.62,
    })
  );
  const hotspotMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfb923c,
      emissive: 0xff4500,
      emissiveIntensity: 1.35,
      roughness: 0.22,
    })
  );
  const etchedRibMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x1e293b,
      roughness: 0.28,
      metalness: 0.25,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    })
  );
  const glassEdgeMat = trackMat(
    new THREE.LineBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.72,
    })
  );
  const glassLidLocalMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      roughness: 0.24,
      metalness: 0.0,
      clearcoat: 0.0,
      ior: 1.44,
      reflectivity: 0.12,
      envMapIntensity: 0.15,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const inletMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 0.48,
      roughness: 0.18,
      metalness: 0.22,
      transparent: true,
      opacity: 0.82,
    })
  );
  const outletMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xff4518,
      emissiveIntensity: 1.35,
      roughness: 0.20,
      metalness: 0.28,
    })
  );
  const cpoSubstrateMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.38,
      metalness: 0.45,
    })
  );
  const cpoWaveguideMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.95,
      roughness: 0.22,
      metalness: 0.65,
    })
  );
  const ferruleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.22,
      metalness: 0.85,
    })
  );
  const streamlineTubeMat = trackMat(
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    })
  );
  const flowCapsuleMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
    })
  );
  const preheatPulseMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.15,
      roughness: 0.2,
    })
  );
  const opticalPulseMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd8b4fe,
      emissive: 0xa855f7,
      emissiveIntensity: 1.55,
      roughness: 0.18,
    })
  );

  // Pickable root stack container
  const stackRoot = new THREE.Group();
  group.add(stackRoot);
  pickables.push(stackRoot);

  // =========================================================================
  // LAYER 0: Optical-Bench Pedestal & 4 Machined Standoffs (inside 6x6 footprint)
  // =========================================================================
  const pedestal = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(5.35, 0.26, 4.55)), benchMat);
  pedestal.position.set(0, -1.16, -0.15);
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  stackRoot.add(pedestal);

  const pedestalBevel = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(5.48, 0.08, 4.68)), steelMat);
  pedestalBevel.position.set(0, -1.26, -0.15);
  pedestalBevel.receiveShadow = true;
  stackRoot.add(pedestalBevel);

  // Subtle perimeter cyan rim rails (never flood the pedestal top with bloom)
  const rimFB = trackGeom(new THREE.BoxGeometry(5.38, 0.035, 0.045));
  const rimLR = trackGeom(new THREE.BoxGeometry(0.045, 0.035, 4.58));
  for (const rz of [-2.42, 2.12]) {
    const r = new THREE.Mesh(rimFB, benchAccentMat);
    r.position.set(0, -1.03, rz);
    stackRoot.add(r);
  }
  for (const rx of [-2.68, 2.68]) {
    const r = new THREE.Mesh(rimLR, benchAccentMat);
    r.position.set(rx, -1.03, -0.15);
    stackRoot.add(r);
  }

  const standoffGeom = trackGeom(new THREE.CylinderGeometry(0.14, 0.16, 0.22, 14));
  for (const [sx, sz] of [[-1.95, -1.32], [1.95, -1.32], [-1.95, 1.32], [1.95, 1.32]]) {
    const st = new THREE.Mesh(standoffGeom, steelMat);
    st.position.set(sx, -0.92, sz);
    st.castShadow = true;
    stackRoot.add(st);
  }

  // =========================================================================
  // LAYER 1: 45 °C Secondary Cold Plate & Coupled 35 -> 42 °C Return Preheat Loop
  // =========================================================================
  const coldPlate = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(4.46, 0.16, 3.26)), copperMat);
  coldPlate.position.set(0, -0.74, 0);
  coldPlate.castShadow = true;
  coldPlate.receiveShadow = true;
  stackRoot.add(coldPlate);

  const coldPlateRim = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(4.50, 0.06, 3.30)), steelMat);
  coldPlateRim.position.set(0, -0.80, 0);
  stackRoot.add(coldPlateRim);

  // Coupled 35 -> 42 °C Secondary Preheat Loop manifolds on front-right / side
  const preheatSegs = [
    createPipeSegment(new THREE.Vector3(-1.4, -0.74, 1.72), new THREE.Vector3(1.4, -0.74, 1.72), 0.062, preheatPipeMat),
    createPipeSegment(new THREE.Vector3(-1.4, -0.74, 1.56), new THREE.Vector3(-1.4, -0.74, 1.72), 0.055, preheatPipeMat),
    createPipeSegment(new THREE.Vector3(1.4, -0.74, 1.56), new THREE.Vector3(1.4, -0.74, 1.72), 0.055, preheatPipeMat),
    createPipeSegment(new THREE.Vector3(-1.4, -0.74, 1.72), new THREE.Vector3(-1.4, -1.03, 1.72), 0.055, preheatPipeMat),
    createPipeSegment(new THREE.Vector3(1.4, -0.74, 1.72), new THREE.Vector3(1.4, -1.03, 1.72), 0.055, preheatPipeMat),
  ];
  for (const s of preheatSegs) {
    trackGeom(s.geom);
    stackRoot.add(s.mesh);
  }

  // =========================================================================
  // LAYER 2: Cubic Boron Arsenide (c-BAs) Substrate Slab
  // =========================================================================
  const cBasSlab = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(4.40, 0.16, 3.20)), cBasMat);
  cBasSlab.position.set(0, -0.58, 0);
  cBasSlab.castShadow = true;
  cBasSlab.receiveShadow = true;
  stackRoot.add(cBasSlab);

  // =========================================================================
  // LAYER 3: 880 μm 3D Logic & Memory Die Stack (+Z Cutaway Pocket + Hotspots)
  // =========================================================================
  const tierYs = [-0.47, -0.29, -0.11];
  const tierSlabGeom = trackGeom(new THREE.BoxGeometry(4.38, 0.055, 2.38)); // leaves z = +0.78..+1.58 cutaway pocket!
  const tierBackWallGeom = trackGeom(new THREE.BoxGeometry(0.18, 0.56, 3.16));
  for (const ty of tierYs) {
    const slab = new THREE.Mesh(tierSlabGeom, siliconTierMat);
    slab.position.set(0, ty, -0.39);
    slab.castShadow = true;
    slab.receiveShadow = true;
    stackRoot.add(slab);
  }
  // Thin cutaway framing pillars at -X and +X corners so stack reads as full 4.40 x 3.20 die silhouette
  const cornerL = new THREE.Mesh(tierBackWallGeom, siliconTierMat);
  cornerL.position.set(-2.11, -0.22, 0);
  stackRoot.add(cornerL);
  const cornerR = new THREE.Mesh(tierBackWallGeom, siliconTierMat);
  cornerR.position.set(2.11, -0.22, 0);
  stackRoot.add(cornerR);

  // Instanced 3D CFET/2D-TMD Logic & 3D RRAM Die Chiplets + Vertical Copper TSVs inside cutaway
  const chipletGeom = trackGeom(new THREE.BoxGeometry(0.32, 0.095, 0.24));
  const tsvGeom = trackGeom(new THREE.CylinderGeometry(0.022, 0.022, 0.16, 6));
  const chipCols = 8;
  const chipRows = 3;
  const chipTiers = 3;
  const totalChiplets = chipCols * chipRows * chipTiers;
  const chipletsInst = new THREE.InstancedMesh(chipletGeom, dieChipletMat, totalChiplets);
  const tsvInst = new THREE.InstancedMesh(tsvGeom, copperMat, totalChiplets);
  chipletsInst.castShadow = true;

  const dummy = new THREE.Object3D();
  let cIdx = 0;
  for (let t = 0; t < chipTiers; t++) {
    const cy = -0.38 + t * 0.18;
    for (let r = 0; r < chipRows; r++) {
      const cz = 0.72 + r * 0.34;
      for (let c = 0; c < chipCols; c++) {
        const cx = -1.62 + c * 0.46;
        dummy.position.set(cx, cy, cz);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        chipletsInst.setMatrixAt(cIdx, dummy.matrix);

        dummy.position.set(cx + 0.12, cy - 0.03, cz + 0.08);
        dummy.updateMatrix();
        tsvInst.setMatrixAt(cIdx, dummy.matrix);
        cIdx++;
      }
    }
  }
  chipletsInst.instanceMatrix.needsUpdate = true;
  tsvInst.instanceMatrix.needsUpdate = true;
  stackRoot.add(chipletsInst);
  stackRoot.add(tsvInst);

  // 4 Load-Responsive Glowing Silicon Hotspots tucked inside the cutaway logic/RRAM tiers
  const hotspotGeom = trackGeom(new THREE.SphereGeometry(0.14, 14, 10));
  const hotspotPositions = [
    [-0.95, -0.18, 1.12],
    [-0.10, -0.18, 1.24],
    [0.75, -0.18, 1.15],
    [0.32, -0.36, 1.28],
  ];
  for (const [hx, hy, hz] of hotspotPositions) {
    const hs = new THREE.Mesh(hotspotGeom, hotspotMat);
    hs.position.set(hx, hy, hz);
    hs.scale.set(1.4, 0.72, 1.1);
    hs.renderOrder = 1;
    stackRoot.add(hs);
  }
  const hotspotLight = new THREE.PointLight(0xff6b2b, 1.1, 4.5, 1.6);
  hotspotLight.position.set(0.1, -0.1, 1.65);
  stackRoot.add(hotspotLight);

  // =========================================================================
  // LAYER 4: Silicon Interposer & Dense Micro-Pin-Fin Array (28 x 16 = 448 fins)
  // =========================================================================
  const interposer = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(4.40, 0.08, 3.20)), siliconTierMat);
  interposer.position.set(0, 0.04, 0);
  interposer.castShadow = true;
  interposer.receiveShadow = true;
  stackRoot.add(interposer);

  const pinCols = 28;
  const pinRows = 16;
  const pinCount = pinCols * pinRows; // 448 micro-pin-fins
  const pinGeom = trackGeom(new THREE.CylinderGeometry(0.024, 0.024, 0.30, 6));
  const pinFins = new THREE.InstancedMesh(pinGeom, pinFinMat, pinCount);
  pinFins.castShadow = true;
  pinFins.receiveShadow = true;

  const pinCoolCol = new THREE.Color(0x2563eb);
  const pinMidCol = new THREE.Color(0x526071);
  const pinWarmCol = new THREE.Color(0xc25918);
  const tmpColor = new THREE.Color();

  let pIdx = 0;
  for (let r = 0; r < pinRows; r++) {
    const pz = -1.25 + (r / (pinRows - 1)) * 2.65; // exposed cleanly up to z = +1.40!
    for (let c = 0; c < pinCols; c++) {
      const u = c / (pinCols - 1);
      const px = -1.82 + u * 3.64;
      dummy.position.set(px, 0.23, pz);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pinFins.setMatrixAt(pIdx, dummy.matrix);

      if (u < 0.5) {
        tmpColor.lerpColors(pinCoolCol, pinMidCol, u * 2);
      } else {
        tmpColor.lerpColors(pinMidCol, pinWarmCol, (u - 0.5) * 2);
      }
      pinFins.setColorAt(pIdx, tmpColor);
      pIdx++;
    }
  }
  pinFins.instanceMatrix.needsUpdate = true;
  if (pinFins.instanceColor) pinFins.instanceColor.needsUpdate = true;
  stackRoot.add(pinFins);

  // =========================================================================
  // LAYER 5: Crystal-Clear Glass Manifold Lid & Etched 50-100 um Branching Microchannels
  // =========================================================================
  // Perimeter silicon seal ledges framing the manifold cavity
  const ledgeFBGeom = trackGeom(new THREE.BoxGeometry(4.42, 0.30, 0.16));
  const ledgeLRGeom = trackGeom(new THREE.BoxGeometry(0.16, 0.30, 2.88));
  const backLedge = new THREE.Mesh(ledgeFBGeom, siliconTierMat);
  backLedge.position.set(0, 0.23, -1.52);
  stackRoot.add(backLedge);
  const leftLedge = new THREE.Mesh(ledgeLRGeom, siliconTierMat);
  leftLedge.position.set(-2.13, 0.23, 0);
  stackRoot.add(leftLedge);
  const rightLedge = new THREE.Mesh(ledgeLRGeom, siliconTierMat);
  rightLedge.position.set(2.13, 0.23, 0);
  stackRoot.add(rightLedge);

  // Etched 1->3->6 distributor & 6->3->1 collector microchannel ribs inside upper lid (clear of tubes y<=0.62)
  const ribZs = [-1.26, -0.84, -0.42, 0.0, 0.42, 0.84, 1.26];
  const ribGeom = trackGeom(new THREE.BoxGeometry(2.35, 0.08, 0.045));
  for (const rz of ribZs) {
    const rib = new THREE.Mesh(ribGeom, etchedRibMat);
    rib.position.set(0, 0.70, rz);
    rib.renderOrder = 1;
    stackRoot.add(rib);
  }
  const branchRibGeom = trackGeom(new THREE.BoxGeometry(0.85, 0.08, 0.045));
  for (const side of [-1, 1]) {
    for (const ang of [-0.36, 0, 0.36]) {
      const br = new THREE.Mesh(branchRibGeom, etchedRibMat);
      br.position.set(side * 1.55, 0.70, ang * 1.6);
      br.rotation.y = side * ang;
      br.renderOrder = 1;
      stackRoot.add(br);
    }
  }

  // Transparent glassManifold top cap (renderOrder = 3) + crisp beveled edge outline
  const lidGeom = trackGeom(new THREE.BoxGeometry(4.46, 0.42, 3.26));
  const manifoldLid = new THREE.Mesh(lidGeom, glassLidLocalMat);
  manifoldLid.position.set(0, 0.59, 0);
  manifoldLid.renderOrder = 3;
  stackRoot.add(manifoldLid);

  const lidEdges = new THREE.LineSegments(trackGeom(new THREE.EdgesGeometry(lidGeom)), glassEdgeMat);
  lidEdges.position.copy(manifoldLid.position);
  lidEdges.renderOrder = 4;
  stackRoot.add(lidEdges);

  // =========================================================================
  // LAYER 6: Coolant Inlet (50 °C, -X) & Glowing Outlet (75-80 °C, +X)
  // =========================================================================
  const portGeom = trackGeom(new THREE.CylinderGeometry(0.24, 0.24, 0.42, 18));
  const collarGeom = trackGeom(new THREE.TorusGeometry(0.26, 0.045, 8, 20));

  // -X Blue 50 °C Inlet Port
  const inletPort = new THREE.Mesh(portGeom, inletMat);
  inletPort.rotation.z = Math.PI / 2;
  inletPort.position.set(-2.38, 0.58, 0);
  inletPort.renderOrder = 2;
  stackRoot.add(inletPort);

  const inletCollar = new THREE.Mesh(collarGeom, steelMat);
  inletCollar.rotation.y = Math.PI / 2;
  inletCollar.position.set(-2.22, 0.58, 0);
  stackRoot.add(inletCollar);

  const inletDrop = createPipeSegment(new THREE.Vector3(-2.55, 0.58, 0), new THREE.Vector3(-2.55, -1.03, 0), 0.11, matMap.pipeUpwCyan);
  trackGeom(inletDrop.geom);
  stackRoot.add(inletDrop.mesh);

  // +X Glowing 75-80 °C Hot Water Outlet Port
  const outletPort = new THREE.Mesh(portGeom, outletMat);
  outletPort.rotation.z = Math.PI / 2;
  outletPort.position.set(2.38, 0.58, 0);
  outletPort.renderOrder = 2;
  stackRoot.add(outletPort);

  const outletCollar = new THREE.Mesh(collarGeom, steelMat);
  outletCollar.rotation.y = Math.PI / 2;
  outletCollar.position.set(2.22, 0.58, 0);
  stackRoot.add(outletCollar);

  const outletDrop = createPipeSegment(new THREE.Vector3(2.55, 0.58, 0), new THREE.Vector3(2.55, -1.03, 0), 0.11, matMap.pipeSupplyAmber);
  trackGeom(outletDrop.geom);
  stackRoot.add(outletDrop.mesh);

  const outletLight = new THREE.PointLight(0xff5a1f, 0.9, 4.0, 1.6);
  outletLight.position.set(2.65, 0.58, 0);
  stackRoot.add(outletLight);

  // =========================================================================
  // LAYER 7: Animated 3D Thermal Streamlines (Blue 50 °C -> Cyan -> Amber -> Red-Orange 75-80 °C)
  // =========================================================================
  const branchOffsetsZ = [-1.05, -0.63, -0.21, 0.21, 0.63, 1.05];
  const streamlineCurves = [];
  const cBlue = new THREE.Color(0x0066ff);
  const cCyan = new THREE.Color(0x06b6d4);
  const cAmber = new THREE.Color(0xf59e0b);
  const cHot = new THREE.Color(0xff2800);
  const cScenarioB = new THREE.Color(0xd97706);

  function sampleThermalColor(t, outColor, scenarioB = false) {
    const endHot = scenarioB ? cScenarioB : cHot;
    if (t < 0.30) {
      outColor.lerpColors(cBlue, cCyan, t / 0.30);
    } else if (t < 0.68) {
      outColor.lerpColors(cCyan, cAmber, (t - 0.30) / 0.38);
    } else {
      outColor.lerpColors(cAmber, endHot, (t - 0.68) / 0.32);
    }
    return outColor;
  }

  for (let i = 0; i < branchOffsetsZ.length; i++) {
    const bz = branchOffsetsZ[i];
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.45, 0.58, 0),
      new THREE.Vector3(-1.75, 0.58, bz * 0.45),
      new THREE.Vector3(-1.10, 0.54, bz),
      new THREE.Vector3(-0.78, 0.25, bz), // drops into micro-pin-fin array
      new THREE.Vector3(0.0, 0.24, bz),
      new THREE.Vector3(0.78, 0.25, bz),  // rises into collector microchannels
      new THREE.Vector3(1.10, 0.54, bz),
      new THREE.Vector3(1.75, 0.58, bz * 0.45),
      new THREE.Vector3(2.45, 0.58, 0),
    ]);
    streamlineCurves.push(curve);

    const tubeGeom = trackGeom(
      buildVertexColoredTube(curve, 36, 0.038, 6, (t, col) => sampleThermalColor(t, col, false))
    );
    const tube = new THREE.Mesh(tubeGeom, streamlineTubeMat);
    tube.renderOrder = 1;
    stackRoot.add(tube);
  }

  // 108 animated thermal flow capsules traveling smoothly along the 6 branching streamlines
  const CAPSULES_PER_BRANCH = 18;
  const TOTAL_CAPSULES = branchOffsetsZ.length * CAPSULES_PER_BRANCH;
  const capsuleGeom = trackGeom(new THREE.CapsuleGeometry(0.048, 0.10, 4, 8));
  const flowCapsules = new THREE.InstancedMesh(capsuleGeom, flowCapsuleMat, TOTAL_CAPSULES);
  flowCapsules.renderOrder = 2;
  flowCapsules.frustumCulled = false;
  stackRoot.add(flowCapsules);

  // =========================================================================
  // LAYER 8: Edge Co-Packaged Optics (CPO) Chiplets & Hollow-Core Optical Fibres
  // =========================================================================
  const cpoCoords = [-1.25, 1.05];
  const cpoBodyGeom = trackGeom(new THREE.BoxGeometry(1.06, 0.18, 0.82));
  const wgTraceGeom = trackGeom(new THREE.BoxGeometry(0.74, 0.035, 0.05));
  const ferruleGeom = trackGeom(new THREE.CylinderGeometry(0.026, 0.026, 0.44, 8));
  const cpoStandGeom = trackGeom(new THREE.BoxGeometry(0.92, 0.52, 0.68));
  const opticalCurves = [];

  for (let i = 0; i < cpoCoords.length; i++) {
    const cx = cpoCoords[i];
    const cz = -2.02;
    const sideSign = i === 0 ? -1 : 1;

    const cpoPed = new THREE.Mesh(cpoStandGeom, siliconTierMat);
    cpoPed.position.set(cx, 0.14, cz);
    stackRoot.add(cpoPed);

    const cpoBase = new THREE.Mesh(cpoBodyGeom, cpoSubstrateMat);
    cpoBase.position.set(cx, 0.44, cz);
    cpoBase.castShadow = true;
    stackRoot.add(cpoBase);

    // Glowing waveguide fan-out traces on top of CPO module
    for (const ang of [-0.32, 0, 0.32]) {
      const wg = new THREE.Mesh(wgTraceGeom, cpoWaveguideMat);
      wg.position.set(cx + ang * 0.35, 0.54, cz);
      wg.rotation.y = Math.PI / 2 + ang;
      stackRoot.add(wg);
    }

    // 5 parallel optical bridge ferrules feeding into die package edge
    for (let f = -2; f <= 2; f++) {
      const fer = new THREE.Mesh(ferruleGeom, ferruleMat);
      fer.rotation.x = Math.PI / 2;
      fer.position.set(cx + f * 0.16, 0.46, cz + 0.48);
      stackRoot.add(fer);
    }

    // Curved NANF hollow-core optical fibre sweeping visibly around outer pedestal edge (clear of inlet/outlet drops at z=0)
    const fibCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx, 0.44, cz - 0.40),
      new THREE.Vector3(cx + sideSign * 0.85, 0.20, cz - 0.35),
      new THREE.Vector3(sideSign * 2.48, -0.58, -1.45),
      new THREE.Vector3(sideSign * 2.48, -1.01, -0.45),
    ]);
    opticalCurves.push(fibCurve);
    const fibGeom = trackGeom(new THREE.TubeGeometry(fibCurve, 28, 0.044, 8, false));
    const fibMesh = new THREE.Mesh(fibGeom, opticalFibreMat);
    fibMesh.castShadow = true;
    stackRoot.add(fibMesh);
  }

  // Animated photon & secondary preheat pulse beads
  const pulseSphereGeom = trackGeom(new THREE.SphereGeometry(0.055, 8, 8));
  const OPT_PULSE_COUNT = 12;
  const PREHEAT_PULSE_COUNT = 10;
  const opticalPulses = new THREE.InstancedMesh(pulseSphereGeom, opticalPulseMat, OPT_PULSE_COUNT);
  const preheatPulses = new THREE.InstancedMesh(pulseSphereGeom, preheatPulseMat, PREHEAT_PULSE_COUNT);
  opticalPulses.frustumCulled = false;
  preheatPulses.frustumCulled = false;
  stackRoot.add(opticalPulses);
  stackRoot.add(preheatPulses);

  // Tag all child meshes after full hierarchy assembly
  tagPickable(stackRoot, 'microchip_die');

  const preheatCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.4, -1.03, 1.72),
    new THREE.Vector3(-1.4, -0.74, 1.72),
    new THREE.Vector3(0.0, -0.74, 1.72),
    new THREE.Vector3(1.4, -0.74, 1.72),
    new THREE.Vector3(1.4, -1.03, 1.72),
  ]);

  // Dedicated focus accent light (offset softly to avoid glass specular hotspot)
  const chipFocusLight = new THREE.PointLight(0xe0f2fe, 0.35, 11, 1.5);
  chipFocusLight.position.set(-2.8, 3.2, 3.6);
  group.add(chipFocusLight);

  const scratchDummy = new THREE.Object3D();
  const scratchPt = new THREE.Vector3();
  const scratchNext = new THREE.Vector3();
  const scratchDir = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);

  let internalElapsed = 0;
  let focused = false;
  let focusBlend = 0;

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

    const targetFocus = focused ? 1 : 0;
    focusBlend += (targetFocus - focusBlend) * (dt > 0 ? Math.min(1, dt * 8) : 1);
    chipFocusLight.intensity = 0.35 + focusBlend * 0.45;

    const thermal = sim?.thermal || {};
    const electrical = sim?.electrical || {};
    const optical = sim?.optical || {};

    const totalItMw = electrical.totalItMw ?? 10.0;
    const loadNorm = Math.max(0, Math.min(1, totalItMw / 10.0));
    const flowNorm = Math.max(0.06, Math.min(1, (thermal.primaryGrossFlowLs ?? 76.5) / 76.5));
    const secNorm = Math.max(0.06, Math.min(1, (thermal.secondaryGrossFlowLs ?? 32.0) / 32.0));
    const scenarioB = Boolean(thermal.scenarioBActive);
    const activeVaults = electrical.activeVaultCount ?? 5;
    const sdnEnabled = optical.sdnEnabled ?? true;

    // 1. Load-responsive silicon hotspots & 75-80 °C outlet glow
    const hotspotPulse = 1.0 + 0.12 * Math.sin(internalElapsed * 4.0);
    hotspotMat.emissiveIntensity = (0.25 + loadNorm * 1.55) * hotspotPulse;
    hotspotLight.intensity = 0.25 + loadNorm * 1.25;

    outletMat.color.setHex(scenarioB ? 0xeab308 : 0xf97316);
    outletMat.emissive.setHex(scenarioB ? 0xd97706 : 0xff4518);
    outletMat.emissiveIntensity = (scenarioB ? 0.50 : 0.80) + loadNorm * (scenarioB ? 0.40 : 1.00);
    outletLight.color.setHex(scenarioB ? 0xf59e0b : 0xff5a1f);
    outletLight.intensity = (scenarioB ? 0.30 : 0.55) + loadNorm * 0.85;
    streamlineTubeMat.color.setHex(scenarioB ? 0xdbeafe : 0xffffff);

    // 2. Animated thermal streamlines inside branching 50-100 um microchannels & pin-fins
    const streamSpeed = 0.14 + flowNorm * 0.36;
    let idx = 0;
    for (let b = 0; b < streamlineCurves.length; b++) {
      const curve = streamlineCurves[b];
      for (let k = 0; k < CAPSULES_PER_BRANCH; k++) {
        const t = (k / CAPSULES_PER_BRANCH + internalElapsed * streamSpeed + b * 0.09) % 1;
        const tNext = Math.min(0.999, t + 0.015);
        curve.getPointAt(t, scratchPt);
        curve.getPointAt(tNext, scratchNext);
        scratchDir.subVectors(scratchNext, scratchPt);
        if (scratchDir.lengthSq() > 1e-6) {
          scratchDir.normalize();
          scratchDummy.quaternion.setFromUnitVectors(upVec, scratchDir);
        }
        scratchDummy.position.copy(scratchPt);
        scratchDummy.scale.setScalar(0.85 + 0.25 * loadNorm);
        scratchDummy.updateMatrix();
        flowCapsules.setMatrixAt(idx, scratchDummy.matrix);

        sampleThermalColor(t, tmpColor, scenarioB);
        // Slightly boost bloom luminance at hot outlet end when loadNorm is high
        const bloomBoost = 1.0 + Math.max(0, t - 0.6) * loadNorm * 1.1;
        tmpColor.multiplyScalar(bloomBoost);
        flowCapsules.setColorAt(idx, tmpColor);
        idx++;
      }
    }
    flowCapsules.instanceMatrix.needsUpdate = true;
    if (flowCapsules.instanceColor) flowCapsules.instanceColor.needsUpdate = true;

    // 3. Secondary 45 °C cold-plate preheat loop pulses
    const secSpeed = 0.12 + secNorm * 0.28;
    for (let i = 0; i < PREHEAT_PULSE_COUNT; i++) {
      const t = (i / PREHEAT_PULSE_COUNT + internalElapsed * secSpeed) % 1;
      preheatCurve.getPointAt(t, scratchPt);
      scratchDummy.quaternion.identity();
      scratchDummy.position.copy(scratchPt);
      scratchDummy.scale.setScalar(0.85);
      scratchDummy.updateMatrix();
      preheatPulses.setMatrixAt(i, scratchDummy.matrix);
    }
    preheatPulses.instanceMatrix.needsUpdate = true;

    // 4. Edge CPO chiplets & hollow-core optical fibre pulses
    const optActive = activeVaults > 0;
    const optSpeed = optActive ? (sdnEnabled ? 0.55 : 0.28) : 0;
    cpoWaveguideMat.emissiveIntensity = optActive ? (sdnEnabled ? 1.15 : 0.65) : 0.18;
    opticalPulseMat.emissiveIntensity = optActive ? (sdnEnabled ? 1.65 : 0.95) : 0.10;

    for (let i = 0; i < OPT_PULSE_COUNT; i++) {
      const fibCurve = opticalCurves[i % opticalCurves.length];
      const t = optActive ? (i / OPT_PULSE_COUNT + internalElapsed * optSpeed) % 1 : 0.1;
      fibCurve.getPointAt(t, scratchPt);
      scratchDummy.quaternion.identity();
      scratchDummy.position.copy(scratchPt);
      scratchDummy.scale.setScalar(optActive ? 0.78 : 0.01);
      scratchDummy.updateMatrix();
      opticalPulses.setMatrixAt(i, scratchDummy.matrix);
    }
    opticalPulses.instanceMatrix.needsUpdate = true;
  }

  function getPickables() {
    return pickables;
  }

  function dispose() {
    scene.remove(group);
    hotspotLight.dispose?.();
    outletLight.dispose?.();
    chipFocusLight.dispose?.();
    for (let i = 0; i < ownedGeoms.length; i++) ownedGeoms[i].dispose();
    for (let i = 0; i < ownedMats.length; i++) ownedMats[i].dispose();
    ownedGeoms.length = 0;
    ownedMats.length = 0;
    if (ownedMatLib) {
      ownedMatLib.dispose();
      ownedMatLib = null;
    }
  }

  return { group, update, getPickables, setFocused, dispose };
}
