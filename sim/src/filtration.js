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

function createWaterCausticTextures() {
  const size = 128;
  const cColor = document.createElement('canvas');
  cColor.width = size;
  cColor.height = size;
  const ctxC = cColor.getContext('2d');

  const cBump = document.createElement('canvas');
  cBump.width = size;
  cBump.height = size;
  const ctxB = cBump.getContext('2d');

  const imgC = ctxC.createImageData(size, size);
  const imgB = ctxB.createImageData(size, size);
  const tau = Math.PI * 2;

  for (let y = 0; y < size; y++) {
    const ny = (y / size) * tau;
    for (let x = 0; x < size; x++) {
      const nx = (x / size) * tau;
      const w1 = Math.sin(nx * 3 + Math.cos(ny * 2));
      const w2 = Math.cos(ny * 4 - Math.sin(nx * 3));
      const w3 = Math.sin((nx + ny) * 2.0) * 0.6;
      const ridge = 1.0 - Math.min(1.0, Math.abs(w1 + w2 + w3) * 0.48);
      const caustic = Math.pow(Math.max(0, ridge), 2.3);

      const idx = (y * size + x) * 4;
      imgC.data[idx] = Math.min(255, Math.floor(14 + caustic * 155));
      imgC.data[idx + 1] = Math.min(255, Math.floor(150 + caustic * 105));
      imgC.data[idx + 2] = Math.min(255, Math.floor(218 + caustic * 37));
      imgC.data[idx + 3] = 255;

      const bVal = Math.min(255, Math.floor(105 + caustic * 140));
      imgB.data[idx] = bVal;
      imgB.data[idx + 1] = bVal;
      imgB.data[idx + 2] = bVal;
      imgB.data[idx + 3] = 255;
    }
  }
  ctxC.putImageData(imgC, 0, 0);
  ctxB.putImageData(imgB, 0, 0);

  const map = new THREE.CanvasTexture(cColor);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2.5, 2.0);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(cBump);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2.5, 2.0);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = 4;
  bumpMap.needsUpdate = true;

  return { map, bumpMap };
}

function createCisternGaugeTexture() {
  const w = 256;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.75)';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, w - 4, h - 4);

  ctx.fillStyle = '#e0f2fe';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('10,000 m3', 28, 34);

  const marks = [
    { frac: 1.0, label: '100% FULL', col: '#bae6fd' },
    { frac: 0.85, label: '85% NOM', col: '#7dd3fc' },
    { frac: 0.67, label: '6,700 m3 44d', col: '#fbbf24' },
    { frac: 0.40, label: '40%', col: '#7dd3fc' },
    { frac: 0.20, label: '20%', col: '#7dd3fc' },
  ];

  const yTop = 50;
  const yBot = h - 22;
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(22, yTop);
  ctx.lineTo(22, yBot);
  ctx.stroke();

  for (let p = 10; p <= 100; p += 10) {
    const y = yBot - (p / 100) * (yBot - yTop);
    ctx.strokeStyle = p === 70 ? '#fbbf24' : 'rgba(125, 211, 252, 0.65)';
    ctx.lineWidth = p % 20 === 0 ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(22, y);
    ctx.lineTo(p % 20 === 0 ? 44 : 34, y);
    ctx.stroke();
  }

  ctx.font = 'bold 15px monospace';
  for (const m of marks) {
    const y = yBot - m.frac * (yBot - yTop);
    ctx.fillStyle = m.col;
    ctx.fillText(m.label, 52, y + 5);
    if (m.frac === 0.67) {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(14, y);
      ctx.lineTo(w - 10, y);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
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

export function createFiltrationPlant(scene, mats, layout = WORLD_LAYOUT) {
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

  const pos = layout?.FILTRATION_POS || WORLD_LAYOUT.FILTRATION_POS || { x: -36, y: 0, z: 10, width: 18, depth: 12 };
  const group = new THREE.Group();
  group.name = 'filtration_plant_root';
  group.position.set(pos.x, pos.y, pos.z);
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

  // Shared materials (never mutate shared mats.materials.*)
  const concreteMat = matMap.ggbsConcrete;
  const steelMat = matMap.brushedSteel;
  const copperMat = matMap.copper;
  const glassMat = matMap.glassManifold;
  const glazingMat = matMap.glazing;
  const hazardMat = matMap.hazardStripe;
  const ironMat = matMap.ductileIron;
  const rainMat = matMap.pipeRainPurple;
  const upwMat = matMap.pipeUpwCyan;

  // Module-owned cloned/custom materials for dynamic updates
  const darkSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.42,
      metalness: 0.78,
    })
  );
  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.30,
      metalness: 0.85,
    })
  );
  const resinTankMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.36,
      metalness: 0.62,
    })
  );
  const uvcCoreMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7c3aed,
      emissive: 0x6d28d9,
      emissiveIntensity: 1.15,
      roughness: 0.18,
      metalness: 0.20,
    })
  );
  const bddPlateMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x4f46e5,
      emissiveIntensity: 0.92,
      roughness: 0.24,
      metalness: 0.68,
    })
  );
  const waterCausticTex = createWaterCausticTextures();
  trackTex(waterCausticTex.map);
  trackTex(waterCausticTex.bumpMap);

  const cisternWaterMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0284c7,
      emissive: 0x0369a1,
      emissiveIntensity: 0.24,
      roughness: 0.14,
      metalness: 0.05,
      transmission: 0.12,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    })
  );
  const cisternSurfaceMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      map: waterCausticTex.map,
      bumpMap: waterCausticTex.bumpMap,
      bumpScale: 0.04,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.42,
      roughness: 0.12,
      metalness: 0.18,
      transparent: true,
      opacity: 0.84,
      side: THREE.DoubleSide,
    })
  );
  const droughtMarkerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.15,
      roughness: 0.25,
    })
  );
  const upwWaterMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
      roughness: 0.10,
      metalness: 0.06,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    })
  );
  const gaugeTex = trackTex(createCisternGaugeTexture());
  const gaugeMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: gaugeTex,
      transparent: true,
      depthWrite: false,
    })
  );

  // =========================================================================
  // 1. BASE ARCHITECTURAL SHELL & PLINTH (`filtration_plant`)
  // =========================================================================
  const plantGroup = new THREE.Group();
  plantGroup.name = 'filtration_plant_shell';
  group.add(plantGroup);
  pickables.push(plantGroup);

  // Raised concrete apron plinth on East/UPW side (y = 0.02..0.28 avoids Z-fighting with groundDeck at -0.02)
  const upwPlinth = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(9.0, 0.28, 11.4)), concreteMat);
  upwPlinth.position.set(4.05, 0.14, 0.0);
  upwPlinth.castShadow = true;
  upwPlinth.receiveShadow = true;
  plantGroup.add(upwPlinth);

  // Apron trim around cistern rim at GROUND_Y
  const apronFront = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(8.8, 0.18, 0.55)), concreteMat);
  apronFront.position.set(-4.3, 0.09, 5.45);
  apronFront.receiveShadow = true;
  plantGroup.add(apronFront);

  const apronHazard = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(17.0, 0.05, 0.26)), hazardMat);
  apronHazard.position.set(-0.02, 0.295, 5.56);
  plantGroup.add(apronHazard);

  // Back (-Z) and West (-X) architectural walls with cutaway canopy opening toward +X/+Z
  const backWall = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(17.4, 4.15, 0.34)), concreteMat);
  backWall.position.set(0.0, 2.08, -5.55);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  plantGroup.add(backWall);

  const westWall = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(0.34, 4.15, 11.4)), concreteMat);
  westWall.position.set(-8.55, 2.08, 0.0);
  westWall.castShadow = true;
  westWall.receiveShadow = true;
  plantGroup.add(westWall);

  // Structural steel columns & cutaway roof frame (open over +X/+Z so camera sees inside cleanly)
  const pilasterGeom = trackGeom(new THREE.BoxGeometry(0.38, 4.25, 0.38));
  const pilasterCoords = [
    [-8.55, -5.55], [-4.4, -5.55], [-0.2, -5.55], [4.2, -5.55], [8.55, -5.55],
    [-8.55, -1.6], [-8.55, 2.2], [-8.55, 5.55],
  ];
  for (const [px, pz] of pilasterCoords) {
    const pil = new THREE.Mesh(pilasterGeom, darkSteelMat);
    pil.position.set(px, 2.13, pz);
    pil.castShadow = true;
    plantGroup.add(pil);
  }

  // Partial -Z roof overhang canopy (leaves front z > -2.1 completely open)
  const canopyRoof = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(17.5, 0.16, 3.6)), darkSteelMat);
  canopyRoof.position.set(0.0, 4.24, -3.85);
  canopyRoof.castShadow = true;
  plantGroup.add(canopyRoof);

  // Subtle architectural perimeter edge beam framing the cutaway volume
  const eastPerimeterCurb = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(0.22, 0.32, 11.4)), darkSteelMat);
  eastPerimeterCurb.position.set(8.62, 0.16, 0.0);
  plantGroup.add(eastPerimeterCurb);

  const canopyTruss = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(17.5, 0.18, 0.24)), steelMat);
  canopyTruss.position.set(0.0, 4.12, -2.05);
  plantGroup.add(canopyTruss);

  // =========================================================================
  // 2. 10,000 m³ BAFFLED CONCRETE RAINWATER CISTERN (`rainwater_cistern`)
  // Spans y = -3.2 .. +2.2 so both upper viewing window (above groundDeck) & X-Ray depth read clearly
  // =========================================================================
  const cisternGroup = new THREE.Group();
  cisternGroup.name = 'rainwater_cistern_10000m3';
  group.add(cisternGroup);
  pickables.push(cisternGroup);

  const cMinX = -8.25;
  const cMaxX = -0.55;
  const cMinZ = -5.25;
  const cMaxZ = 4.95;
  const cW = cMaxX - cMinX; // 7.70
  const cD = cMaxZ - cMinZ; // 10.20
  const cCx = (cMinX + cMaxX) * 0.5; // -4.40
  const cCz = (cMinZ + cMaxZ) * 0.5; // -0.15
  const cFloorY = -3.20;
  const cTopY = 2.25;
  const cH = cTopY - cFloorY; // 5.45

  // Structural floor & back/west concrete basin walls
  const cFloor = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(cW + 0.3, 0.32, cD + 0.3)), concreteMat);
  cFloor.position.set(cCx, cFloorY - 0.16, cCz);
  cFloor.receiveShadow = true;
  cisternGroup.add(cFloor);

  const cBackWall = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(cW, cH, 0.28)), concreteMat);
  cBackWall.position.set(cCx, cFloorY + cH * 0.5, cMinZ + 0.14);
  cBackWall.castShadow = true;
  cBackWall.receiveShadow = true;
  cisternGroup.add(cBackWall);

  const cWestWall = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(0.28, cH, cD)), concreteMat);
  cWestWall.position.set(cMinX + 0.14, cFloorY + cH * 0.5, cCz);
  cWestWall.castShadow = true;
  cWestWall.receiveShadow = true;
  cisternGroup.add(cWestWall);

  // Lower cutaway concrete curbs on +Z and +X (leaving y = +0.25..+2.15 wide open behind glass!)
  const cFrontLowerCurb = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(cW, 3.45, 0.24)), concreteMat);
  cFrontLowerCurb.position.set(cCx, -1.48, cMaxZ - 0.12);
  cFrontLowerCurb.receiveShadow = true;
  cisternGroup.add(cFrontLowerCurb);

  const cEastLowerCurb = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(0.24, 3.45, cD)), concreteMat);
  cEastLowerCurb.position.set(cMaxX - 0.12, -1.48, cCz);
  cEastLowerCurb.receiveShadow = true;
  cisternGroup.add(cEastLowerCurb);

  // Top coping beam around cutaway glass frame (+Z and +X)
  const cFrontTopBeam = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(cW + 0.1, 0.24, 0.32)), darkSteelMat);
  cFrontTopBeam.position.set(cCx, cTopY, cMaxZ - 0.12);
  cisternGroup.add(cFrontTopBeam);

  const cEastTopBeam = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(0.32, 0.24, cD + 0.1)), darkSteelMat);
  cEastTopBeam.position.set(cMaxX - 0.12, cTopY, cCz);
  cisternGroup.add(cEastTopBeam);

  // Partial -Z roof cap over chamber 1 inlet
  const cRoofCap = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(cW, 0.20, 2.8)), concreteMat);
  cRoofCap.position.set(cCx, cTopY + 0.04, cMinZ + 1.45);
  cRoofCap.castShadow = true;
  cisternGroup.add(cRoofCap);

  // Steel mullions framing the cutaway glass viewing windows
  const mullionGeom = trackGeom(new THREE.BoxGeometry(0.14, 2.02, 0.14));
  for (const mx of [-8.1, -5.6, -3.1, -0.65]) {
    const m = new THREE.Mesh(mullionGeom, darkSteelMat);
    m.position.set(mx, 1.24, cMaxZ - 0.12);
    cisternGroup.add(m);
  }
  for (const mz of [-5.1, -1.7, 1.7]) {
    const m = new THREE.Mesh(mullionGeom, darkSteelMat);
    m.position.set(cMaxX - 0.12, 1.24, mz);
    cisternGroup.add(m);
  }

  // 3 Internal Stepped Concrete Serpentine Baffles (creating 4 hydraulic flow chambers)
  const baffleXs = [-6.35, -4.40, -2.45];
  const baffleH = 4.90;
  const baffleGeom = trackGeom(new THREE.BoxGeometry(0.24, baffleH, cD - 2.35));
  for (let i = 0; i < baffleXs.length; i++) {
    const b = new THREE.Mesh(baffleGeom, concreteMat);
    const shiftZ = i % 2 === 0 ? -0.95 : 0.95; // alternates front/back hydraulic overflow gap
    b.position.set(baffleXs[i], cFloorY + baffleH * 0.5, cCz + shiftZ);
    b.castShadow = true;
    b.receiveShadow = true;
    cisternGroup.add(b);
  }

  // Dynamic Animated Water Column & Caustic Surface inside Cistern
  const waterMinY = cFloorY + 0.10; // -3.10
  const waterMaxTopY = 2.02;
  const maxWaterH = waterMaxTopY - waterMinY; // 5.12 m

  const cisternWaterGeom = trackGeom(new THREE.BoxGeometry(cW - 0.62, maxWaterH, cD - 0.62));
  const cisternWater = new THREE.Mesh(cisternWaterGeom, cisternWaterMat);
  cisternWater.position.set(cCx, waterMinY + maxWaterH * 0.5, cCz);
  cisternWater.renderOrder = 1;
  cisternGroup.add(cisternWater);

  const cisternSurfaceGeom = trackGeom(new THREE.PlaneGeometry(cW - 0.64, cD - 0.64, 16, 16));
  const cisternSurface = new THREE.Mesh(cisternSurfaceGeom, cisternSurfaceMat);
  cisternSurface.rotation.x = -Math.PI / 2;
  cisternSurface.position.set(cCx, 1.25, cCz);
  cisternSurface.renderOrder = 2;
  cisternGroup.add(cisternSurface);

  // 44-Day Drought Reserve Datum Strip (67% = 6,700 m3) across +Z & +X glass windows
  const droughtY = waterMinY + maxWaterH * 0.67; // ~ +0.33 (clearly visible above GROUND_Y = 0!)
  const droughtFrontBar = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(cW - 0.3, 0.05, 0.06)), droughtMarkerMat);
  droughtFrontBar.position.set(cCx, droughtY, cMaxZ - 0.06);
  droughtFrontBar.renderOrder = 4;
  cisternGroup.add(droughtFrontBar);

  const droughtEastBar = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(0.06, 0.05, cD - 0.3)), droughtMarkerMat);
  droughtEastBar.position.set(cMaxX - 0.06, droughtY, cCz);
  droughtEastBar.renderOrder = 4;
  cisternGroup.add(droughtEastBar);

  // Level Gauge Panel mounted on the front-right mullion
  const gaugePanel = new THREE.Mesh(trackGeom(new THREE.PlaneGeometry(1.15, 1.72)), gaugeMat);
  gaugePanel.position.set(-1.35, 1.24, cMaxZ + 0.02);
  gaugePanel.renderOrder = 4;
  cisternGroup.add(gaugePanel);

  // Cutaway Glass Viewing Windows (+Z and +X)
  const frontGlass = new THREE.Mesh(trackGeom(new THREE.PlaneGeometry(cW - 0.28, 1.92)), glassMat);
  frontGlass.position.set(cCx, 1.24, cMaxZ - 0.12);
  frontGlass.renderOrder = 3;
  cisternGroup.add(frontGlass);

  const eastGlass = new THREE.Mesh(trackGeom(new THREE.PlaneGeometry(cD - 0.28, 1.92)), glassMat);
  eastGlass.rotation.y = Math.PI / 2;
  eastGlass.position.set(cMaxX - 0.12, 1.24, cCz);
  eastGlass.renderOrder = 3;
  cisternGroup.add(eastGlass);

  // Inert PV Roof Rainwater Catchment Inflow Header (purple Grade B/C raw rainwater into Chamber 1)
  const rainInPipes = [
    createPipeSegment(new THREE.Vector3(-7.4, 4.15, -5.2), new THREE.Vector3(-7.4, 2.35, -3.9), 0.14, rainMat),
    createPipeSegment(new THREE.Vector3(-7.4, 2.35, -3.9), new THREE.Vector3(-7.4, 1.45, -3.9), 0.12, rainMat),
  ];
  for (const p of rainInPipes) {
    trackGeom(p.geom);
    cisternGroup.add(p.mesh);
  }

  // =========================================================================
  // 3. 3-STAGE GRADE A UPW PLANT (`ultrapure_train`)
  // Stage 1: Dead-End UF (<0.1 kWh/m3) -> Stage 2: MCDI (0.234 kWh/m3)
  // -> Stage 3: Mixed-Bed DI + UV-C LED Quartz Reactors + BDD/Ti4O7 PFAS Cells
  // =========================================================================
  const upwGroup = new THREE.Group();
  upwGroup.name = 'ultrapure_train_3stage';
  group.add(upwGroup);
  pickables.push(upwGroup);

  // Raised stainless equipment skid
  const upwSkid = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(7.8, 0.20, 5.4)), darkSteelMat);
  upwSkid.position.set(4.3, 0.38, -2.1);
  upwSkid.castShadow = true;
  upwSkid.receiveShadow = true;
  upwGroup.add(upwSkid);

  // Feed Pump drawing rainwater from Cistern Chamber 4 -> Stage 1 UF
  const cisternSuctionFlange = new THREE.Mesh(trackGeom(new THREE.TorusGeometry(0.16, 0.045, 8, 16)), steelMat);
  cisternSuctionFlange.rotation.y = Math.PI / 2;
  cisternSuctionFlange.position.set(-0.55, 0.74, -3.5);
  upwGroup.add(cisternSuctionFlange);

  const feedPumpBody = new THREE.Mesh(trackGeom(new THREE.CylinderGeometry(0.28, 0.30, 0.72, 14)), ironMat);
  feedPumpBody.rotation.z = Math.PI / 2;
  feedPumpBody.position.set(0.15, 0.74, -3.5);
  feedPumpBody.castShadow = true;
  upwGroup.add(feedPumpBody);

  const feedPipe1 = createPipeSegment(new THREE.Vector3(-0.7, 0.74, -3.5), new THREE.Vector3(1.4, 0.74, -3.5), 0.10, rainMat);
  trackGeom(feedPipe1.geom);
  upwGroup.add(feedPipe1.mesh);

  // --- STAGE 1: 3 × Vertical Dead-End Ultrafiltration (UF) Vessels (< 0.1 kWh/m3) ---
  const ufVesselGeom = trackGeom(new THREE.CylinderGeometry(0.42, 0.42, 2.35, 18));
  const ufCapGeom = trackGeom(new THREE.SphereGeometry(0.42, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5));
  const ufBaseGeom = trackGeom(new THREE.CylinderGeometry(0.48, 0.52, 0.18, 16));
  const ufFlangeGeom = trackGeom(new THREE.TorusGeometry(0.44, 0.045, 8, 20));
  const ufZs = [-3.6, -2.1, -0.6];
  for (const uz of ufZs) {
    const base = new THREE.Mesh(ufBaseGeom, darkSteelMat);
    base.position.set(1.5, 0.56, uz);
    upwGroup.add(base);

    const body = new THREE.Mesh(ufVesselGeom, steelMat);
    body.position.set(1.5, 1.82, uz);
    body.castShadow = true;
    upwGroup.add(body);

    const cap = new THREE.Mesh(ufCapGeom, steelMat);
    cap.position.set(1.5, 2.98, uz);
    upwGroup.add(cap);

    const fl1 = new THREE.Mesh(ufFlangeGeom, copperMat);
    fl1.rotation.x = Math.PI / 2;
    fl1.position.set(1.5, 2.96, uz);
    upwGroup.add(fl1);
  }
  const ufHeader = createPipeSegment(new THREE.Vector3(1.5, 3.55, -3.8), new THREE.Vector3(1.5, 3.55, -0.4), 0.09, upwMat);
  trackGeom(ufHeader.geom);
  upwGroup.add(ufHeader.mesh);
  for (const uz of ufZs) {
    const drop = createPipeSegment(new THREE.Vector3(1.5, 3.15, uz), new THREE.Vector3(1.5, 3.55, uz), 0.06, upwMat);
    trackGeom(drop.geom);
    upwGroup.add(drop.mesh);
  }

  // --- STAGE 2: Horizontal 3-Module MCDI Stack (0.234 kWh/m3) — Open Frame Rack ---
  const mcdiPostGeom = trackGeom(new THREE.BoxGeometry(0.10, 2.35, 0.10));
  for (const fx of [2.82, 4.58]) {
    for (const fz of [-3.62, -0.58]) {
      const post = new THREE.Mesh(mcdiPostGeom, darkSteelMat);
      post.position.set(fx, 1.65, fz);
      post.castShadow = true;
      upwGroup.add(post);
    }
  }
  const mcdiTopRail = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(1.86, 0.10, 3.16)), darkSteelMat);
  mcdiTopRail.position.set(3.7, 2.82, -2.1);
  upwGroup.add(mcdiTopRail);

  const mcdiPlateGeom = trackGeom(new THREE.BoxGeometry(1.55, 0.44, 0.86));
  const mcdiBusGeom = trackGeom(new THREE.BoxGeometry(1.46, 0.07, 0.14));
  for (let row = 0; row < 3; row++) {
    const my = 0.92 + row * 0.66;
    for (const mz of [-2.85, -1.35]) {
      const mod = new THREE.Mesh(mcdiPlateGeom, steelMat);
      mod.position.set(3.7, my, mz);
      mod.castShadow = true;
      upwGroup.add(mod);

      const bus = new THREE.Mesh(mcdiBusGeom, copperMat);
      bus.position.set(3.7, my + 0.25, mz + 0.34);
      upwGroup.add(bus);
    }
  }
  // Inter-stage pipe UF -> MCDI
  const ufToMcdi = createPipeSegment(new THREE.Vector3(1.5, 3.55, -2.1), new THREE.Vector3(3.7, 2.95, -2.1), 0.09, upwMat);
  trackGeom(ufToMcdi.geom);
  upwGroup.add(ufToMcdi.mesh);

  // --- STAGE 3: Mixed-Bed DI Polish + Twin UV-C LED Quartz Reactors + BDD/Ti4O7 PFAS Cells ---
  const diBodyGeom = trackGeom(new THREE.CylinderGeometry(0.36, 0.36, 2.15, 16));
  const diBandGeom = trackGeom(new THREE.TorusGeometry(0.38, 0.04, 8, 18));
  for (const dz of [-3.3, -1.7]) {
    const di = new THREE.Mesh(diBodyGeom, resinTankMat);
    di.position.set(5.45, 1.56, dz);
    di.castShadow = true;
    upwGroup.add(di);

    const band = new THREE.Mesh(diBandGeom, steelMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(5.45, 2.45, dz);
    upwGroup.add(band);
  }

  // Twin UV-C LED Quartz Reactors (glowing violet-indigo core inside transparent glassManifold sleeve)
  const uvQuartzGeom = trackGeom(new THREE.CylinderGeometry(0.24, 0.24, 1.95, 16));
  const uvCoreGeom = trackGeom(new THREE.CylinderGeometry(0.09, 0.09, 1.82, 12));
  const uvCapGeom = trackGeom(new THREE.CylinderGeometry(0.28, 0.28, 0.14, 16));
  for (const uz of [-3.3, -1.7]) {
    const core = new THREE.Mesh(uvCoreGeom, uvcCoreMat);
    core.position.set(6.95, 2.02, uz);
    core.renderOrder = 1;
    upwGroup.add(core);

    const sleeve = new THREE.Mesh(uvQuartzGeom, glassMat);
    sleeve.position.set(6.95, 2.02, uz);
    sleeve.renderOrder = 3;
    upwGroup.add(sleeve);

    const botCap = new THREE.Mesh(uvCapGeom, steelMat);
    botCap.position.set(6.95, 1.02, uz);
    upwGroup.add(botCap);

    const topCap = new THREE.Mesh(uvCapGeom, steelMat);
    topCap.position.set(6.95, 3.02, uz);
    upwGroup.add(topCap);
  }

  // BDD / Ti4O7 Electrochemical PFAS Oxidation Cell Bank (open cutaway cell showing 6 glowing plates)
  const bddBase = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(2.05, 0.18, 1.25)), darkSteelMat);
  bddBase.position.set(6.45, 0.56, -0.15);
  upwGroup.add(bddBase);

  const bddBack = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(2.05, 1.24, 0.14)), darkSteelMat);
  bddBack.position.set(6.45, 1.22, -0.70);
  bddBack.castShadow = true;
  upwGroup.add(bddBack);

  const bddCap = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(2.05, 0.14, 1.25)), darkSteelMat);
  bddCap.position.set(6.45, 1.84, -0.15);
  upwGroup.add(bddCap);

  const bddWindow = new THREE.Mesh(trackGeom(new THREE.PlaneGeometry(1.88, 1.10)), glassMat);
  bddWindow.position.set(6.45, 1.22, 0.46);
  bddWindow.renderOrder = 3;
  upwGroup.add(bddWindow);

  const bddPlateGeom = trackGeom(new THREE.BoxGeometry(0.08, 0.94, 0.88));
  for (let i = 0; i < 6; i++) {
    const plate = new THREE.Mesh(bddPlateGeom, bddPlateMat);
    plate.position.set(5.76 + i * 0.27, 1.22, -0.14);
    plate.renderOrder = 1;
    upwGroup.add(plate);
  }

  // Interconnect pipes Stage 2 -> Stage 3 -> UV-C -> BDD -> EN 1717 Break Tank (orthogonal elbow above BDD)
  const stagePipes = [
    createPipeSegment(new THREE.Vector3(3.7, 2.85, -2.5), new THREE.Vector3(5.45, 2.85, -2.5), 0.085, upwMat),
    createPipeSegment(new THREE.Vector3(5.45, 2.85, -3.3), new THREE.Vector3(6.95, 2.85, -3.3), 0.075, upwMat),
    createPipeSegment(new THREE.Vector3(5.45, 2.85, -1.7), new THREE.Vector3(6.95, 2.85, -1.7), 0.075, upwMat),
    createPipeSegment(new THREE.Vector3(6.95, 1.15, -3.3), new THREE.Vector3(6.95, 1.15, -0.15), 0.08, upwMat),
    createPipeSegment(new THREE.Vector3(6.45, 1.84, -0.15), new THREE.Vector3(6.45, 2.58, -0.15), 0.085, upwMat),
    createPipeSegment(new THREE.Vector3(6.45, 2.58, -0.15), new THREE.Vector3(6.45, 2.58, 2.35), 0.085, upwMat),
    createPipeSegment(new THREE.Vector3(6.45, 2.58, 2.35), new THREE.Vector3(2.15, 2.58, 2.35), 0.085, upwMat),
  ];
  for (const p of stagePipes) {
    trackGeom(p.geom);
    upwGroup.add(p.mesh);
  }
  const elbowGeom = trackGeom(new THREE.SphereGeometry(0.088, 10, 10));
  for (const [ex, ey, ez] of [[6.45, 2.58, -0.15], [6.45, 2.58, 2.35], [2.15, 2.58, 2.35]]) {
    const elbow = new THREE.Mesh(elbowGeom, upwMat);
    elbow.position.set(ex, ey, ez);
    upwGroup.add(elbow);
  }

  // =========================================================================
  // 4. FOREGROUND EN 1717 TYPE AA/AB PHYSICAL AIR-GAP BREAK TANK & GRADE B/C MANIFOLD
  // Positioned cleanly in +X/+Z foreground facing CAMERA_PRESETS.filtration (zero pipe collision!)
  // =========================================================================
  const btX = 2.15;
  const btZ = 2.35;
  const breakTankBase = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(2.20, 0.22, 1.48)), steelMat);
  breakTankBase.position.set(btX, 0.38, btZ);
  breakTankBase.castShadow = true;
  upwGroup.add(breakTankBase);

  // Break Tank UPW water body (leaves open vertical air-gap above y = 1.44 up to spout at y = 1.90!)
  const breakWater = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(1.92, 0.92, 1.20)), upwWaterMat);
  breakWater.position.set(btX, 0.96, btZ);
  breakWater.renderOrder = 1;
  upwGroup.add(breakWater);

  // Transparent glassManifold break-tank walls (rim at y = 1.56, physical ~0.34 m air-gap to y = 1.90!)
  const breakGlass = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(2.04, 1.06, 1.32)), glassMat);
  breakGlass.position.set(btX, 1.03, btZ);
  breakGlass.renderOrder = 3;
  upwGroup.add(breakGlass);

  // Corner steel posts on break tank
  const postGeom = trackGeom(new THREE.BoxGeometry(0.08, 1.12, 0.08));
  for (const ox of [-1.01, 1.01]) {
    for (const oz of [-0.65, 0.65]) {
      const post = new THREE.Mesh(postGeom, darkSteelMat);
      post.position.set(btX + ox, 1.06, btZ + oz);
      upwGroup.add(post);
    }
  }

  // Overhead EN 1717 Gooseneck Discharge Spout suspended cleanly ABOVE the tank rim (0.34 m air gap!)
  const airGapSpoutPipes = [
    createPipeSegment(new THREE.Vector3(btX, 2.58, btZ), new THREE.Vector3(btX, 1.94, btZ), 0.085, upwMat),
  ];
  for (const p of airGapSpoutPipes) {
    trackGeom(p.geom);
    upwGroup.add(p.mesh);
  }
  const spoutNozzle = new THREE.Mesh(trackGeom(new THREE.CylinderGeometry(0.11, 0.085, 0.12, 12)), brassMat);
  spoutNozzle.position.set(btX, 1.90, btZ);
  upwGroup.add(spoutNozzle);

  // Grade A UPW Export Header exiting south (+Z) & Grade B/C Purple Distribution Manifold (clear at z = 4.35!)
  const cisternRainFlange = new THREE.Mesh(trackGeom(new THREE.TorusGeometry(0.16, 0.045, 8, 16)), steelMat);
  cisternRainFlange.rotation.y = Math.PI / 2;
  cisternRainFlange.position.set(-0.55, 0.88, 4.35);
  upwGroup.add(cisternRainFlange);

  const exportPipes = [
    createPipeSegment(new THREE.Vector3(btX, 0.54, btZ + 0.66), new THREE.Vector3(btX, 0.54, 5.75), 0.105, upwMat),
    createPipeSegment(new THREE.Vector3(-0.55, 0.88, 4.35), new THREE.Vector3(7.95, 0.88, 4.35), 0.12, rainMat),
    createPipeSegment(new THREE.Vector3(6.25, 0.88, 4.35), new THREE.Vector3(6.25, 0.88, 5.75), 0.12, rainMat),
  ];
  for (const p of exportPipes) {
    trackGeom(p.geom);
    upwGroup.add(p.mesh);
  }

  // Twin Grade B/C Booster Pumps + Brass Valves on foreground purple manifold
  const boosterGeom = trackGeom(new THREE.CylinderGeometry(0.24, 0.24, 0.62, 14));
  const valveGeom = trackGeom(new THREE.TorusGeometry(0.16, 0.045, 8, 16));
  for (const bx of [5.15, 7.05]) {
    const pump = new THREE.Mesh(boosterGeom, steelMat);
    pump.rotation.z = Math.PI / 2;
    pump.position.set(bx, 0.88, 3.25);
    pump.castShadow = true;
    upwGroup.add(pump);

    const tee = createPipeSegment(new THREE.Vector3(bx, 0.88, 3.25), new THREE.Vector3(bx, 0.88, 4.35), 0.09, rainMat);
    trackGeom(tee.geom);
    upwGroup.add(tee.mesh);

    const valve = new THREE.Mesh(valveGeom, brassMat);
    valve.position.set(bx, 1.08, 3.82);
    upwGroup.add(valve);
  }

  // =========================================================================
  // 5. ANIMATED FLOW CAPSULES & EN 1717 AIR-GAP DROPLETS
  // =========================================================================
  const capsuleGeom = trackGeom(new THREE.SphereGeometry(0.072, 8, 8));
  const rainPulseMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0xa855f7,
      emissiveIntensity: 1.35,
      roughness: 0.2,
    })
  );
  const upwPulseMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.45,
      roughness: 0.18,
    })
  );

  // Serpentine cistern + UPW flow capsules
  const rainCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-7.4, 4.10, -5.1),
    new THREE.Vector3(-7.4, 2.30, -3.9),
    new THREE.Vector3(-7.4, 1.20, -3.9),
    new THREE.Vector3(-7.3, 0.45, 3.6),
    new THREE.Vector3(-5.4, 0.45, 3.6),
    new THREE.Vector3(-5.4, 0.45, -3.6),
    new THREE.Vector3(-3.4, 0.45, -3.6),
    new THREE.Vector3(-3.4, 0.45, 3.6),
    new THREE.Vector3(-1.4, 0.45, 3.6),
    new THREE.Vector3(-1.4, 0.65, -3.5),
    new THREE.Vector3(1.4, 0.74, -3.5),
  ]);
  const upwCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.5, 3.55, -2.1),
    new THREE.Vector3(3.7, 2.85, -2.5),
    new THREE.Vector3(5.45, 2.85, -2.5),
    new THREE.Vector3(6.95, 2.85, -1.7),
    new THREE.Vector3(6.95, 1.15, -0.15),
    new THREE.Vector3(6.45, 1.84, -0.15),
    new THREE.Vector3(6.45, 2.58, -0.15),
    new THREE.Vector3(6.45, 2.58, 2.35),
    new THREE.Vector3(2.15, 2.58, 2.35),
    new THREE.Vector3(2.15, 1.85, 2.35),
    new THREE.Vector3(2.15, 0.56, 3.02),
    new THREE.Vector3(2.15, 0.54, 5.75),
  ]);

  const RAIN_COUNT = 22;
  const UPW_COUNT = 22;
  const rainPulses = new THREE.InstancedMesh(capsuleGeom, rainPulseMat, RAIN_COUNT);
  const upwPulses = new THREE.InstancedMesh(capsuleGeom, upwPulseMat, UPW_COUNT);
  rainPulses.frustumCulled = false;
  upwPulses.frustumCulled = false;
  cisternGroup.add(rainPulses);
  upwGroup.add(upwPulses);

  // Tag all child meshes after full hierarchy assembly
  tagPickable(plantGroup, 'filtration_plant');
  tagPickable(cisternGroup, 'rainwater_cistern');
  tagPickable(upwGroup, 'ultrapure_train');

  // Subtle focus interior lighting (boosted when setFocused(true))
  const interiorLight = new THREE.PointLight(0x7dd3fc, 0.85, 26, 1.4);
  interiorLight.position.set(1.5, 3.6, 2.5);
  group.add(interiorLight);

  const cisternLight = new THREE.PointLight(0x38bdf8, 0.75, 18, 1.5);
  cisternLight.position.set(-4.3, 2.4, 1.5);
  group.add(cisternLight);

  const scratchDummy = new THREE.Object3D();
  const scratchPt = new THREE.Vector3();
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
    interiorLight.intensity = 0.85 + focusBlend * 1.15;
    cisternLight.intensity = 0.75 + focusBlend * 0.95;

    const hydro = sim?.hydrology || {};
    const thermal = sim?.thermal || {};

    // Cistern SOC drives water height cleanly above GROUND_Y = 0
    const soc = Math.max(0.05, Math.min(1.0, hydro.cisternSoc ?? 0.85));
    const currentTopY = waterMinY + maxWaterH * soc;
    cisternWater.scale.y = soc;
    cisternWater.position.y = waterMinY + (maxWaterH * soc) * 0.5;
    cisternSurface.position.y = currentTopY + 0.015 * Math.sin(internalElapsed * 2.2);

    const cisternVol = hydro.cisternVolumeM3 ?? soc * 10000;
    const isLowReserve = cisternVol <= (hydro.minReserveM3 ?? 6700);
    cisternWaterMat.color.setHex(isLowReserve ? 0x0ea5e9 : 0x0284c7);
    droughtMarkerMat.emissiveIntensity = isLowReserve
      ? 1.45 + 0.45 * Math.sin(internalElapsed * 4.5)
      : 0.95;

    // Caustic texture scroll
    waterCausticTex.map.offset.x = (internalElapsed * 0.042) % 1;
    waterCausticTex.map.offset.y = (internalElapsed * 0.030) % 1;
    waterCausticTex.bumpMap.offset.x = (-internalElapsed * 0.036) % 1;
    waterCausticTex.bumpMap.offset.y = (internalElapsed * 0.024) % 1;

    // UPW UV-C LED & BDD PFAS cell activity driven by primary flow
    const primaryFlow = Math.max(0, Math.min(1, (thermal.primaryGrossFlowLs ?? 76.5) / 76.5));
    uvcCoreMat.emissiveIntensity = 0.55 + primaryFlow * (1.15 + 0.22 * Math.sin(internalElapsed * 5.2));
    bddPlateMat.emissiveIntensity = 0.35 + primaryFlow * (0.75 + 0.15 * Math.sin(internalElapsed * 3.8));

    // Rainwater inflow & UPW pulse beads (keep submerged serpentine waypoints beneath currentTopY - 0.30)
    const rainMult = Math.max(0, Math.min(2.5, hydro.rainfallMultiplier ?? 1.0));
    rainPulseMat.emissiveIntensity = rainMult > 0.02 ? 0.85 + rainMult * 0.45 : 0.15;
    const rainSpeed = 0.05 + rainMult * 0.14;
    const submergedMaxY = Math.max(waterMinY + 0.12, Math.min(0.45, currentTopY - 0.30));
    const smoothstep = (e0, e1, x) => {
      const u = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
      return u * u * (3 - 2 * u);
    };
    for (let i = 0; i < RAIN_COUNT; i++) {
      const t = (i / RAIN_COUNT + internalElapsed * rainSpeed) % 1;
      rainCurve.getPointAt(t, scratchPt);
      const cisternBlend = smoothstep(0.10, 0.20, t) * (1 - smoothstep(0.84, 0.94, t));
      const clampedY = Math.min(scratchPt.y, submergedMaxY);
      scratchPt.y = scratchPt.y + (clampedY - scratchPt.y) * cisternBlend;
      scratchDummy.position.copy(scratchPt);
      scratchDummy.scale.setScalar(rainMult > 0.02 ? 1.0 : 0.45);
      scratchDummy.updateMatrix();
      rainPulses.setMatrixAt(i, scratchDummy.matrix);
    }
    rainPulses.instanceMatrix.needsUpdate = true;

    const upwSpeed = 0.04 + primaryFlow * 0.18;
    for (let i = 0; i < UPW_COUNT; i++) {
      const t = (i / UPW_COUNT + internalElapsed * upwSpeed) % 1;
      upwCurve.getPointAt(t, scratchPt);
      scratchDummy.position.copy(scratchPt);
      scratchDummy.scale.setScalar(0.85 + primaryFlow * 0.35);
      scratchDummy.updateMatrix();
      upwPulses.setMatrixAt(i, scratchDummy.matrix);
    }
    upwPulses.instanceMatrix.needsUpdate = true;
  }

  function getPickables() {
    return pickables;
  }

  function dispose() {
    scene.remove(group);
    interiorLight.dispose?.();
    cisternLight.dispose?.();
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

  return { group, update, getPickables, setFocused, dispose };
}

export const createFiltration = createFiltrationPlant;
