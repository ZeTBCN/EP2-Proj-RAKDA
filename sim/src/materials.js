import * as THREE from 'three';

function createSeededRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(width, height) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function buildTexture(
  canvas,
  {
    colorSpace = THREE.SRGBColorSpace,
    wrapS = THREE.RepeatWrapping,
    wrapT = THREE.RepeatWrapping,
    repeatX = 1,
    repeatY = 1,
    anisotropy = 4,
  } = {},
  registry
) {
  if (!canvas) return null;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = colorSpace;
  tex.wrapS = wrapS;
  tex.wrapT = wrapT;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  if (registry) registry.add(tex);
  return tex;
}

function createBrickMaps(anisotropy, texReg) {
  const size = 256;
  const albedo = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  const rough = makeCanvas(size, size);
  if (!albedo || !bump || !rough) return {};

  const ctx = albedo.getContext('2d');
  const bCtx = bump.getContext('2d');
  const rCtx = rough.getContext('2d');
  const rng = createSeededRng(104729);

  // Lime mortar base
  ctx.fillStyle = '#c5bdb0';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#505050';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#ebebeb';
  rCtx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const rowH = size / rows;
  const colW = size / cols;
  const mortar = 3;

  const tones = [
    [158, 68, 48],
    [142, 58, 42],
    [172, 78, 52],
    [128, 54, 40],
    [164, 84, 58],
  ];

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 1 ? colW * 0.5 : 0;
    for (let c = -1; c <= cols; c++) {
      const bx = c * colW + offset + mortar * 0.5;
      const by = r * rowH + mortar * 0.5;
      const bw = colW - mortar;
      const bh = rowH - mortar;

      const base = tones[Math.floor(rng() * tones.length)];
      const jitter = Math.floor((rng() - 0.5) * 18);
      const R = Math.min(255, Math.max(0, base[0] + jitter));
      const G = Math.min(255, Math.max(0, base[1] + Math.floor(jitter * 0.6)));
      const B = Math.min(255, Math.max(0, base[2] + Math.floor(jitter * 0.5)));

      ctx.fillStyle = `rgb(${R},${G},${B})`;
      ctx.fillRect(bx, by, bw, bh);

      const bVal = 175 + Math.floor(rng() * 50);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.fillRect(bx, by, bw, bh);

      const rVal = 205 + Math.floor(rng() * 35);
      rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      rCtx.fillRect(bx, by, bw, bh);

      // Subtle brick firing fleck
      for (let k = 0; k < 14; k++) {
        const sx = bx + rng() * bw;
        const sy = by + rng() * bh;
        const sw = 1.5 + rng() * 3.5;
        ctx.fillStyle = rng() > 0.5 ? 'rgba(30,16,12,0.16)' : 'rgba(225,180,150,0.12)';
        ctx.fillRect(sx, sy, sw, 1.5);
        bCtx.fillStyle = rng() > 0.5 ? 'rgba(110,110,110,0.35)' : 'rgba(235,235,235,0.28)';
        bCtx.fillRect(sx, sy, sw, 1.5);
      }
    }
  }

  return {
    map: buildTexture(albedo, { colorSpace: THREE.SRGBColorSpace, repeatX: 2, repeatY: 2, anisotropy }, texReg),
    bumpMap: buildTexture(bump, { colorSpace: THREE.NoColorSpace, repeatX: 2, repeatY: 2, anisotropy }, texReg),
    roughnessMap: buildTexture(rough, { colorSpace: THREE.NoColorSpace, repeatX: 2, repeatY: 2, anisotropy }, texReg),
  };
}

function createSandstoneMaps(anisotropy, texReg) {
  const size = 256;
  const albedo = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  const rough = makeCanvas(size, size);
  if (!albedo || !bump || !rough) return {};

  const ctx = albedo.getContext('2d');
  const bCtx = bump.getContext('2d');
  const rCtx = rough.getContext('2d');
  const rng = createSeededRng(208313);

  ctx.fillStyle = '#c8b89a';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#dcdcdc';
  rCtx.fillRect(0, 0, size, size);

  const rows = 4;
  const cols = 2;
  const rowH = size / rows;
  const colW = size / cols;
  const gap = 2.5;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 1 ? colW * 0.5 : 0;
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset + gap * 0.5;
      const y = r * rowH + gap * 0.5;
      const w = colW - gap;
      const h = rowH - gap;

      const warm = Math.floor((rng() - 0.5) * 16);
      ctx.fillStyle = `rgb(${214 + warm},${194 + warm},${158 + Math.floor(warm * 0.8)})`;
      ctx.fillRect(x, y, w, h);

      const bv = 165 + Math.floor(rng() * 35);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x, y, w, h);

      const rv = 195 + Math.floor(rng() * 32);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(x, y, w, h);
    }
  }

  // Sedimentary mineral fleck
  for (let i = 0; i < 3600; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const sz = 1 + rng() * 2;
    const light = rng() > 0.52;
    ctx.fillStyle = light ? 'rgba(246,236,214,0.22)' : 'rgba(122,102,76,0.16)';
    ctx.fillRect(x, y, sz, sz * 0.7);
    bCtx.fillStyle = light ? 'rgba(215,215,215,0.24)' : 'rgba(115,115,115,0.24)';
    bCtx.fillRect(x, y, sz, sz * 0.7);
  }

  return {
    map: buildTexture(albedo, { colorSpace: THREE.SRGBColorSpace, repeatX: 2, repeatY: 2, anisotropy }, texReg),
    bumpMap: buildTexture(bump, { colorSpace: THREE.NoColorSpace, repeatX: 2, repeatY: 2, anisotropy }, texReg),
    roughnessMap: buildTexture(rough, { colorSpace: THREE.NoColorSpace, repeatX: 2, repeatY: 2, anisotropy }, texReg),
  };
}

function createTimberMaps(anisotropy, texReg) {
  const size = 256;
  const albedo = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  const rough = makeCanvas(size, size);
  if (!albedo || !bump || !rough) return {};

  const ctx = albedo.getContext('2d');
  const bCtx = bump.getContext('2d');
  const rCtx = rough.getContext('2d');
  const rng = createSeededRng(319991);

  const slats = 12;
  const slatW = size / slats;

  for (let s = 0; s < slats; s++) {
    const x = s * slatW;
    const v = Math.floor((rng() - 0.5) * 20);
    ctx.fillStyle = `rgb(${168 + v},${118 + Math.floor(v * 0.75)},${74 + Math.floor(v * 0.5)})`;
    ctx.fillRect(x, 0, slatW, size);

    const bv = 160 + Math.floor(rng() * 30);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, 0, slatW, size);

    const rv = 175 + Math.floor(rng() * 35);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(x, 0, slatW, size);

    // Vertical wood grain streaks
    for (let g = 0; g < 14; g++) {
      const gx = x + 1 + rng() * (slatW - 3);
      ctx.fillStyle = rng() > 0.45 ? 'rgba(92,56,28,0.18)' : 'rgba(218,170,120,0.14)';
      ctx.fillRect(gx, 0, 1 + rng() * 1.3, size);
      bCtx.fillStyle = 'rgba(130,130,130,0.28)';
      bCtx.fillRect(gx, 0, 1, size);
    }

    // Tongue-and-groove shadow seam
    ctx.fillStyle = '#4f331d';
    ctx.fillRect(x, 0, 2, size);
    bCtx.fillStyle = '#282828';
    bCtx.fillRect(x, 0, 2, size);
    rCtx.fillStyle = '#f2f2f2';
    rCtx.fillRect(x, 0, 2, size);
  }

  return {
    map: buildTexture(albedo, { colorSpace: THREE.SRGBColorSpace, repeatX: 2, repeatY: 2, anisotropy }, texReg),
    bumpMap: buildTexture(bump, { colorSpace: THREE.NoColorSpace, repeatX: 2, repeatY: 2, anisotropy }, texReg),
    roughnessMap: buildTexture(rough, { colorSpace: THREE.NoColorSpace, repeatX: 2, repeatY: 2, anisotropy }, texReg),
  };
}

function createGgbsConcreteMaps(anisotropy, texReg) {
  const size = 256;
  const albedo = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  const rough = makeCanvas(size, size);
  if (!albedo || !bump || !rough) return {};

  const ctx = albedo.getContext('2d');
  const bCtx = bump.getContext('2d');
  const rCtx = rough.getContext('2d');
  const rng = createSeededRng(425113);

  ctx.fillStyle = '#bfc5cc';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#8e8e8e';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, size, size);

  // Subtle horizontal board-mark formwork striations
  for (let y = 0; y < size; y += 16) {
    const shade = Math.floor((rng() - 0.5) * 10);
    ctx.fillStyle = `rgb(${190 + shade},${196 + shade},${202 + shade})`;
    ctx.fillRect(0, y, size, 15);
    const bv = 140 + shade * 2;
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(0, y, size, 15);
  }

  // Fine mineral aggregate & air-void speckle
  for (let i = 0; i < 4000; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const s = 0.8 + rng() * 1.8;
    const dark = rng() > 0.55;
    ctx.fillStyle = dark ? 'rgba(90,96,105,0.16)' : 'rgba(235,240,245,0.14)';
    ctx.fillRect(x, y, s, s);
    bCtx.fillStyle = dark ? 'rgba(80,80,80,0.22)' : 'rgba(200,200,200,0.20)';
    bCtx.fillRect(x, y, s, s);
    rCtx.fillStyle = dark ? 'rgba(235,235,235,0.20)' : 'rgba(180,180,180,0.20)';
    rCtx.fillRect(x, y, s, s);
  }

  // Formwork panel joints (2x2 panels)
  ctx.strokeStyle = 'rgba(72,78,86,0.62)';
  ctx.lineWidth = 2;
  bCtx.strokeStyle = '#323232';
  bCtx.lineWidth = 2.5;
  for (const p of [0, size / 2]) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(p, 0);
    bCtx.lineTo(p, size);
    bCtx.moveTo(0, p);
    bCtx.lineTo(size, p);
    bCtx.stroke();
  }

  // Tie-rod cone holes
  const holePts = [
    [size * 0.12, size * 0.14],
    [size * 0.38, size * 0.14],
    [size * 0.12, size * 0.36],
    [size * 0.38, size * 0.36],
    [size * 0.62, size * 0.14],
    [size * 0.88, size * 0.14],
    [size * 0.62, size * 0.36],
    [size * 0.88, size * 0.36],
    [size * 0.12, size * 0.64],
    [size * 0.38, size * 0.64],
    [size * 0.12, size * 0.86],
    [size * 0.38, size * 0.86],
    [size * 0.62, size * 0.64],
    [size * 0.88, size * 0.64],
    [size * 0.62, size * 0.86],
    [size * 0.88, size * 0.86],
  ];
  for (const [hx, hy] of holePts) {
    ctx.fillStyle = '#68707a';
    ctx.beginPath();
    ctx.arc(hx, hy, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#363b42';
    ctx.beginPath();
    ctx.arc(hx, hy, 2.0, 0, Math.PI * 2);
    ctx.fill();

    bCtx.fillStyle = '#242424';
    bCtx.beginPath();
    bCtx.arc(hx, hy, 4.2, 0, Math.PI * 2);
    bCtx.fill();
  }

  return {
    map: buildTexture(albedo, { colorSpace: THREE.SRGBColorSpace, repeatX: 2, repeatY: 1, anisotropy }, texReg),
    bumpMap: buildTexture(bump, { colorSpace: THREE.NoColorSpace, repeatX: 2, repeatY: 1, anisotropy }, texReg),
    roughnessMap: buildTexture(rough, { colorSpace: THREE.NoColorSpace, repeatX: 2, repeatY: 1, anisotropy }, texReg),
  };
}

function createBrushedMetalMaps(anisotropy, texReg, opts) {
  const size = 256;
  const albedo = makeCanvas(size, size);
  const bump = opts.withBump ? makeCanvas(size, size) : null;
  const rough = makeCanvas(size, size);
  if (!albedo || !rough) return {};

  const ctx = albedo.getContext('2d');
  const bCtx = bump ? bump.getContext('2d') : null;
  const rCtx = rough.getContext('2d');
  const rng = createSeededRng(opts.seed);

  ctx.fillStyle = opts.baseHex;
  ctx.fillRect(0, 0, size, size);
  if (bCtx) {
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
  }
  rCtx.fillStyle = `rgb(${opts.roughBase},${opts.roughBase},${opts.roughBase})`;
  rCtx.fillRect(0, 0, size, size);

  // Anisotropic brushed grain lines
  for (let i = 0; i < 620; i++) {
    const y = rng() * size;
    const h = 0.7 + rng() * 1.6;
    const light = rng() > 0.5;
    ctx.fillStyle = light ? opts.streakLight : opts.streakDark;
    ctx.fillRect(0, y, size, h);
    if (bCtx) {
      bCtx.fillStyle = light ? 'rgba(165,165,165,0.35)' : 'rgba(95,95,95,0.35)';
      bCtx.fillRect(0, y, size, h);
    }
    const rShift = light ? opts.roughBase - 24 : opts.roughBase + 26;
    const rc = Math.min(255, Math.max(0, rShift));
    rCtx.fillStyle = `rgba(${rc},${rc},${rc},0.45)`;
    rCtx.fillRect(0, y, size, h);
  }

  // Optional bolted seam for 316L stainless steel manifolds/flanges
  if (opts.withSeam) {
    ctx.strokeStyle = 'rgba(40,50,62,0.45)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(1, 1, size - 2, size - 2);
    if (bCtx) {
      bCtx.strokeStyle = '#404040';
      bCtx.lineWidth = 2;
      bCtx.strokeRect(1, 1, size - 2, size - 2);
    }
  }

  return {
    map: buildTexture(albedo, { colorSpace: THREE.SRGBColorSpace, repeatX: 2, repeatY: 1, anisotropy }, texReg),
    bumpMap: bump
      ? buildTexture(bump, { colorSpace: THREE.NoColorSpace, repeatX: 2, repeatY: 1, anisotropy }, texReg)
      : null,
    roughnessMap: buildTexture(rough, { colorSpace: THREE.NoColorSpace, repeatX: 2, repeatY: 1, anisotropy }, texReg),
  };
}

function createPolymerPipeMaps(anisotropy, texReg, seed, baseRough, ribAlpha) {
  const size = 128;
  const bump = makeCanvas(size, size);
  const rough = makeCanvas(size, size);
  if (!bump || !rough) return {};

  const bCtx = bump.getContext('2d');
  const rCtx = rough.getContext('2d');
  const rng = createSeededRng(seed);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = `rgb(${baseRough},${baseRough},${baseRough})`;
  rCtx.fillRect(0, 0, size, size);

  // Longitudinal extrusion micro-lines
  for (let i = 0; i < 180; i++) {
    const y = rng() * size;
    bCtx.fillStyle = rng() > 0.5 ? `rgba(175,175,175,${ribAlpha})` : `rgba(85,85,85,${ribAlpha})`;
    bCtx.fillRect(0, y, size, 1);
    const rv = baseRough + (rng() > 0.5 ? -18 : 18);
    rCtx.fillStyle = `rgba(${rv},${rv},${rv},0.45)`;
    rCtx.fillRect(0, y, size, 1);
  }

  return {
    bumpMap: buildTexture(bump, { colorSpace: THREE.NoColorSpace, repeatX: 4, repeatY: 1, anisotropy }, texReg),
    roughnessMap: buildTexture(rough, { colorSpace: THREE.NoColorSpace, repeatX: 4, repeatY: 1, anisotropy }, texReg),
  };
}

function createSedumRoofMaps(anisotropy, texReg) {
  const size = 256;
  const albedo = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  const rough = makeCanvas(size, size);
  if (!albedo || !bump || !rough) return {};

  const ctx = albedo.getContext('2d');
  const bCtx = bump.getContext('2d');
  const rCtx = rough.getContext('2d');
  const rng = createSeededRng(559011);

  ctx.fillStyle = '#3d6b52';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#787878';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#e8e8e8';
  rCtx.fillRect(0, 0, size, size);

  const palette = ['#2d5a43', '#497d5e', '#3d7465', '#5a8f6a', '#6d9a62', '#335240'];
  for (let i = 0; i < 1600; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rad = 1.6 + rng() * 4.5;
    ctx.fillStyle = palette[Math.floor(rng() * palette.length)];
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();

    const bv = 135 + Math.floor(rng() * 100);
    bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.75)`;
    bCtx.beginPath();
    bCtx.arc(x, y, rad, 0, Math.PI * 2);
    bCtx.fill();

    const rv = 210 + Math.floor(rng() * 38);
    rCtx.fillStyle = `rgba(${rv},${rv},${rv},0.65)`;
    rCtx.beginPath();
    rCtx.arc(x, y, rad, 0, Math.PI * 2);
    rCtx.fill();
  }

  return {
    map: buildTexture(albedo, { colorSpace: THREE.SRGBColorSpace, repeatX: 3, repeatY: 3, anisotropy }, texReg),
    bumpMap: buildTexture(bump, { colorSpace: THREE.NoColorSpace, repeatX: 3, repeatY: 3, anisotropy }, texReg),
    roughnessMap: buildTexture(rough, { colorSpace: THREE.NoColorSpace, repeatX: 3, repeatY: 3, anisotropy }, texReg),
  };
}

function createSlateMaps(anisotropy, texReg, withPvGrid = false) {
  const size = 256;
  const albedo = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  const rough = makeCanvas(size, size);
  if (!albedo || !bump || !rough) return {};

  const ctx = albedo.getContext('2d');
  const bCtx = bump.getContext('2d');
  const rCtx = rough.getContext('2d');
  const rng = createSeededRng(withPvGrid ? 660117 : 660223);

  ctx.fillStyle = withPvGrid ? '#172233' : '#353d47';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = withPvGrid ? '#383838' : '#a8a8a8';
  rCtx.fillRect(0, 0, size, size);

  if (withPvGrid) {
    // Welsh slate border seam + monocrystalline solar PV cell matrix
    const pad = 10;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, size - 4, size - 4);

    const cells = 4;
    const cellW = (size - pad * 2) / cells;
    const cellH = (size - pad * 2) / cells;

    for (let r = 0; r < cells; r++) {
      for (let c = 0; c < cells; c++) {
        const cx = pad + c * cellW;
        const cy = pad + r * cellH;
        const tint = Math.floor((rng() - 0.5) * 8);
        ctx.fillStyle = `rgb(${15 + tint},${28 + tint},${52 + tint})`;
        ctx.fillRect(cx + 2, cy + 2, cellW - 4, cellH - 4);

        bCtx.fillStyle = '#9e9e9e';
        bCtx.fillRect(cx + 2, cy + 2, cellW - 4, cellH - 4);
        rCtx.fillStyle = '#2c2c2c';
        rCtx.fillRect(cx + 2, cy + 2, cellW - 4, cellH - 4);

        // Fine silver busbars
        ctx.fillStyle = 'rgba(186,210,235,0.45)';
        ctx.fillRect(cx + cellW * 0.33, cy + 2, 1, cellH - 4);
        ctx.fillRect(cx + cellW * 0.66, cy + 2, 1, cellH - 4);
      }
    }

    // Aluminum frame grid lines
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad, pad, size - pad * 2, size - pad * 2);
    bCtx.strokeStyle = '#e0e0e0';
    bCtx.lineWidth = 2;
    bCtx.strokeRect(pad, pad, size - pad * 2, size - pad * 2);
    rCtx.strokeStyle = '#888888';
    rCtx.lineWidth = 2;
    rCtx.strokeRect(pad, pad, size - pad * 2, size - pad * 2);
  } else {
    // Welsh/Irish inert overlapping roof slate tiles
    const rows = 6;
    const cols = 4;
    const rh = size / rows;
    const cw = size / cols;
    for (let r = 0; r < rows; r++) {
      const off = r % 2 === 1 ? cw * 0.5 : 0;
      for (let c = -1; c <= cols; c++) {
        const x = c * cw + off;
        const y = r * rh;
        const s = Math.floor((rng() - 0.5) * 14);
        ctx.fillStyle = `rgb(${54 + s},${62 + s},${74 + s})`;
        ctx.fillRect(x + 1, y + 1, cw - 2, rh - 2);
        const bv = 135 + Math.floor(rng() * 32);
        bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
        bCtx.fillRect(x + 1, y + 1, cw - 2, rh - 2);
      }
      // Horizontal course shadow line
      ctx.fillStyle = 'rgba(15,20,28,0.65)';
      ctx.fillRect(0, (r + 1) * rh - 2, size, 2);
      bCtx.fillStyle = '#383838';
      bCtx.fillRect(0, (r + 1) * rh - 2, size, 2);
    }
  }

  const rep = withPvGrid ? 2 : 3;
  return {
    map: buildTexture(albedo, { colorSpace: THREE.SRGBColorSpace, repeatX: rep, repeatY: rep, anisotropy }, texReg),
    bumpMap: buildTexture(bump, { colorSpace: THREE.NoColorSpace, repeatX: rep, repeatY: rep, anisotropy }, texReg),
    roughnessMap: buildTexture(rough, { colorSpace: THREE.NoColorSpace, repeatX: rep, repeatY: rep, anisotropy }, texReg),
  };
}

/**
 * Generates procedural Dublin geological cross-section textures (0m to -16m):
 *  - 0.0m to -1.5m  : Topsoil & urban sub-base
 *  - -1.5m to -5.5m : Glacial boulder clay (till) with cobbles
 *  - -5.5m to -12.5m: Bedded Calp limestone & shale seams + Level -4 (-8..-12m)
 *  - -12.5m to -16m : Deep granite bedrock
 */
function createGeologicalStrataMaps(anisotropy, texReg) {
  const w = 1024;
  const h = 512;
  const albedo = makeCanvas(w, h);
  const bump = makeCanvas(w, h);
  const rough = makeCanvas(w, h);
  if (!albedo || !bump || !rough) return {};

  const ctx = albedo.getContext('2d');
  const bCtx = bump.getContext('2d');
  const rCtx = rough.getContext('2d');
  const rng = createSeededRng(20451010);

  const strataWave = (x, amp, f1, p1, f2, p2) => {
    const u = (x / w) * Math.PI * 2;
    return Math.sin(u * f1 + p1) * amp + Math.cos(u * f2 + p2) * (amp * 0.45);
  };

  // Vertical gradient aligned to 16m depth:
  // 0..-1.5m = 0..9.4%, -1.5..-5.5m = 9.4..34.4%, -5.5..-12.5m = 34.4..78.1%, -12.5..-16m = 78.1..100%
  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0.0, '#3a3026');
  baseGrad.addColorStop(0.09, '#2d241c');
  baseGrad.addColorStop(0.11, '#524539');
  baseGrad.addColorStop(0.33, '#413932');
  baseGrad.addColorStop(0.36, '#2d394b');
  baseGrad.addColorStop(0.58, '#243040');
  baseGrad.addColorStop(0.77, '#1c2635');
  baseGrad.addColorStop(0.80, '#192230');
  baseGrad.addColorStop(1.0, '#0f1622');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#e0e0e0';
  rCtx.fillRect(0, 0, w, h);

  function drawBand(yStart, yEnd, fillCol, bumpVal, roughVal, amp, f1, p1, f2, p2, alpha = 1) {
    const trace = (c, y0, y1) => {
      c.beginPath();
      for (let x = 0; x <= w; x += 8) {
        const y = y0 + strataWave(x, amp, f1, p1, f2, p2);
        if (x === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      for (let x = w; x >= 0; x -= 8) {
        const y = y1 + strataWave(x, amp * 0.9, f1, p1 + 0.35, f2, p2 - 0.25);
        c.lineTo(x, y);
      }
      c.closePath();
      c.fill();
    };

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = fillCol;
    trace(ctx, yStart, yEnd);
    ctx.restore();

    bCtx.save();
    bCtx.globalAlpha = alpha * 0.85;
    bCtx.fillStyle = `rgb(${bumpVal},${bumpVal},${bumpVal})`;
    trace(bCtx, yStart, yEnd);
    bCtx.restore();

    rCtx.save();
    rCtx.globalAlpha = alpha * 0.85;
    rCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
    trace(rCtx, yStart, yEnd);
    rCtx.restore();
  }

  // 1. Topsoil (0 .. -1.5m => y: 0..48)
  drawBand(0, 26, '#40352a', 150, 240, 2.2, 2, 0.3, 5, 1.1, 0.85);
  drawBand(22, 48, '#2f261e', 110, 232, 2.8, 3, 1.4, 6, 0.2, 0.9);
  for (let i = 0; i < 900; i++) {
    const x = rng() * w;
    const y = rng() * 48;
    const r = 0.8 + rng() * 1.8;
    const light = rng() > 0.55;
    ctx.fillStyle = light ? 'rgba(135,118,96,0.35)' : 'rgba(22,17,13,0.45)';
    ctx.fillRect(x, y, r, r * 0.7);
  }

  // 2. Boulder clay + cobbles (-1.5 .. -5.5m => y: 48..176)
  [
    [46, 78, '#55493d', 142, 224],
    [74, 110, '#4b4036', 126, 230],
    [106, 144, '#5c5042', 152, 220],
    [140, 176, '#433b34', 118, 228],
  ].forEach(([y0, y1, col, bv, rv], i) => {
    drawBand(y0, y1, col, bv, rv, 4.0, 2, i * 1.3, 4, i * 0.7, 0.78);
  });

  for (let i = 0; i < 340; i++) {
    const x = rng() * w;
    const y = 54 + rng() * 116;
    const rx = 2.0 + rng() * 7.2;
    const ry = 1.4 + rng() * 4.0;
    const rot = (rng() - 0.5) * 0.5;
    const shade = Math.floor(84 + rng() * 58);

    for (const dx of [0, x < 16 ? w : x > w - 16 ? -w : 9999]) {
      if (dx === 9999) continue;
      ctx.save();
      ctx.translate(x + dx, y);
      ctx.rotate(rot);
      ctx.fillStyle = `rgba(${shade},${shade - 4},${shade - 10},0.68)`;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(24,20,16,0.45)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();

      bCtx.save();
      bCtx.translate(x + dx, y);
      bCtx.rotate(rot);
      bCtx.fillStyle = 'rgba(225,225,225,0.72)';
      bCtx.beginPath();
      bCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      bCtx.fill();
      bCtx.restore();

      rCtx.save();
      rCtx.translate(x + dx, y);
      rCtx.rotate(rot);
      rCtx.fillStyle = 'rgba(170,170,170,0.65)';
      rCtx.beginPath();
      rCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      rCtx.fill();
      rCtx.restore();
    }
  }

  // 3. Bedded Calp Limestone & Fractures (-5.5 .. -12.5m => y: 176..400)
  let curY = 176;
  let bedIdx = 0;
  while (curY < 398) {
    const thick = 8 + rng() * 14;
    const isShale = bedIdx % 3 === 1;
    const col = isShale ? '#1e2735' : bedIdx % 2 === 0 ? '#324053' : '#3b4b60';
    const bv = isShale ? 88 : 164 + Math.floor(rng() * 34);
    const rv = isShale ? 218 : 184;
    drawBand(curY, curY + thick, col, bv, rv, 2.5, 1, bedIdx * 0.4, 3, bedIdx * 0.9, 0.9);

    ctx.strokeStyle = 'rgba(10,15,24,0.68)';
    ctx.lineWidth = isShale ? 1.4 : 1.0;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 8) {
      const y = curY + strataWave(x, 2.5, 1, bedIdx * 0.4, 3, bedIdx * 0.9);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    bCtx.strokeStyle = 'rgba(28,28,28,0.85)';
    bCtx.lineWidth = 1.6;
    bCtx.beginPath();
    for (let x = 0; x <= w; x += 8) {
      const y = curY + strataWave(x, 2.5, 1, bedIdx * 0.4, 3, bedIdx * 0.9);
      if (x === 0) bCtx.moveTo(x, y);
      else bCtx.lineTo(x, y);
    }
    bCtx.stroke();

    if (!isShale) {
      const joints = 6 + Math.floor(rng() * 7);
      for (let j = 0; j < joints; j++) {
        const jx = rng() * w;
        const jTop = curY + strataWave(jx, 2.5, 1, bedIdx * 0.4, 3, bedIdx * 0.9);
        const tilt = (rng() - 0.5) * 4;
        ctx.strokeStyle = rng() > 0.72 ? 'rgba(148,175,205,0.28)' : 'rgba(10,16,26,0.55)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(jx, jTop);
        ctx.lineTo(jx + tilt, jTop + thick);
        ctx.stroke();

        bCtx.strokeStyle = 'rgba(40,40,40,0.7)';
        bCtx.lineWidth = 1.1;
        bCtx.beginPath();
        bCtx.moveTo(jx, jTop);
        bCtx.lineTo(jx + tilt, jTop + thick);
        bCtx.stroke();
      }
    }

    curY += thick;
    bedIdx++;
  }

  // 4. Granite Bedrock (-12.5 .. -16.0m => y: 400..512)
  drawBand(396, 512, '#1a2333', 140, 178, 2.8, 2, 0.8, 5, 2.1, 0.92);
  for (let i = 0; i < 3800; i++) {
    const x = rng() * w;
    const y = 398 + rng() * (h - 398);
    const sz = 0.8 + rng() * 2.2;
    const roll = rng();
    if (roll > 0.76) {
      ctx.fillStyle = 'rgba(118,140,168,0.34)';
      bCtx.fillStyle = 'rgba(220,220,220,0.45)';
      rCtx.fillStyle = 'rgba(145,145,145,0.45)';
    } else if (roll > 0.42) {
      ctx.fillStyle = 'rgba(56,72,94,0.42)';
      bCtx.fillStyle = 'rgba(155,155,155,0.35)';
      rCtx.fillStyle = 'rgba(185,185,185,0.35)';
    } else {
      ctx.fillStyle = 'rgba(11,16,25,0.55)';
      bCtx.fillStyle = 'rgba(55,55,55,0.5)';
      rCtx.fillStyle = 'rgba(220,220,220,0.45)';
    }
    ctx.fillRect(x, y, sz, sz);
    bCtx.fillRect(x, y, sz, sz);
    rCtx.fillRect(x, y, sz, sz);
  }

  // Level -4 Zone Band (-8m to -12m => 50%..75% of 16m height, center at -10m = 62.5%)
  const l4TopY = Math.round(h * 0.50);
  const l4CenterY = Math.round(h * 0.625);
  const l4BotY = Math.round(h * 0.75);

  ctx.fillStyle = 'rgba(34, 211, 238, 0.08)';
  ctx.fillRect(0, l4TopY, w, l4BotY - l4TopY);

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([12, 10]);
  for (const dy of [l4TopY, l4CenterY, l4BotY]) {
    ctx.beginPath();
    ctx.moveTo(0, dy);
    ctx.lineTo(w, dy);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  const texOpts = {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    repeatX: 6,
    repeatY: 1,
    anisotropy,
  };

  return {
    map: buildTexture(albedo, { ...texOpts, colorSpace: THREE.SRGBColorSpace }, texReg),
    bumpMap: buildTexture(bump, { ...texOpts, colorSpace: THREE.NoColorSpace }, texReg),
    roughnessMap: buildTexture(rough, { ...texOpts, colorSpace: THREE.NoColorSpace }, texReg),
  };
}

function createEmfMeshMaps(anisotropy, texReg) {
  const size = 128;
  const albedo = makeCanvas(size, size);
  const rough = makeCanvas(size, size);
  if (!albedo || !rough) return {};

  const ctx = albedo.getContext('2d');
  const rCtx = rough.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  rCtx.fillStyle = '#585858';
  rCtx.fillRect(0, 0, size, size);

  const step = 16;
  ctx.strokeStyle = '#e08952';
  ctx.lineWidth = 3.0;
  for (let i = 0; i <= size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Subtle diagonal copper cross-brace for fine Faraday weave
  ctx.strokeStyle = 'rgba(205, 118, 62, 0.65)';
  ctx.lineWidth = 1.2;
  for (let i = -size; i <= size * 2; i += step * 2) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();
  }

  return {
    map: buildTexture(albedo, { colorSpace: THREE.SRGBColorSpace, repeatX: 6, repeatY: 3, anisotropy }, texReg),
    roughnessMap: buildTexture(rough, { colorSpace: THREE.NoColorSpace, repeatX: 6, repeatY: 3, anisotropy }, texReg),
  };
}

function createBedrockMaps(anisotropy, texReg) {
  const size = 512;
  const albedo = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  const rough = makeCanvas(size, size);
  if (!albedo || !bump || !rough) return {};

  const ctx = albedo.getContext('2d');
  const bCtx = bump.getContext('2d');
  const rCtx = rough.getContext('2d');
  const rng = createSeededRng(44109);

  ctx.fillStyle = '#0e1624';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#787878';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#dcdcdc';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 4800; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const s = 1 + rng() * 2.5;
    const bright = rng() > 0.58;
    ctx.fillStyle = bright ? 'rgba(56,78,106,0.18)' : 'rgba(5,9,16,0.28)';
    ctx.fillRect(x, y, s, s);
    bCtx.fillStyle = bright ? 'rgba(180,180,180,0.25)' : 'rgba(65,65,65,0.25)';
    bCtx.fillRect(x, y, s, s);
  }

  ctx.strokeStyle = 'rgba(34, 211, 238, 0.08)';
  ctx.lineWidth = 1;
  const step = size / 8;
  for (let i = 0; i <= 8; i++) {
    const p = i * step + 0.5;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  return {
    map: buildTexture(albedo, { colorSpace: THREE.SRGBColorSpace, repeatX: 5, repeatY: 5, anisotropy }, texReg),
    bumpMap: buildTexture(bump, { colorSpace: THREE.NoColorSpace, repeatX: 5, repeatY: 5, anisotropy }, texReg),
    roughnessMap: buildTexture(rough, { colorSpace: THREE.NoColorSpace, repeatX: 5, repeatY: 5, anisotropy }, texReg),
  };
}

function createUrbanSurfaceMaps(anisotropy, texReg) {
  const size = 256;

  // Plaza granite pavers
  const pAlb = makeCanvas(size, size);
  const pBmp = makeCanvas(size, size);
  const pRgh = makeCanvas(size, size);
  // Arterial asphalt
  const aAlb = makeCanvas(size, size);
  const aBmp = makeCanvas(size, size);
  const aRgh = makeCanvas(size, size);
  // Park grass
  const gAlb = makeCanvas(size, size);
  const gBmp = makeCanvas(size, size);
  const gRgh = makeCanvas(size, size);
  // Hazard stripe
  const hAlb = makeCanvas(128, 128);
  const hRgh = makeCanvas(128, 128);

  if (!pAlb || !aAlb || !gAlb || !hAlb) return {};

  const rng = createSeededRng(774123);

  // 1. Irish granite pavers
  {
    const ctx = pAlb.getContext('2d');
    const bCtx = pBmp.getContext('2d');
    const rCtx = pRgh.getContext('2d');
    ctx.fillStyle = '#9aa5b4';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#555555';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#cccccc';
    rCtx.fillRect(0, 0, size, size);

    const step = 32;
    for (let r = 0; r < size / step; r++) {
      const off = r % 2 === 1 ? step * 0.5 : 0;
      for (let c = -1; c <= size / step; c++) {
        const s = Math.floor((rng() - 0.5) * 18);
        ctx.fillStyle = `rgb(${176 + s},${184 + s},${194 + s})`;
        ctx.fillRect(c * step + off + 1, r * step + 1, step - 2, step - 2);
        const bv = 155 + Math.floor(rng() * 45);
        bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
        bCtx.fillRect(c * step + off + 1, r * step + 1, step - 2, step - 2);
        const rv = 178 + Math.floor(rng() * 40);
        rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
        rCtx.fillRect(c * step + off + 1, r * step + 1, step - 2, step - 2);
      }
    }
  }

  // 2. Asphalt road surface
  {
    const ctx = aAlb.getContext('2d');
    const bCtx = aBmp.getContext('2d');
    const rCtx = aRgh.getContext('2d');
    ctx.fillStyle = '#2b323c';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#d8d8d8';
    rCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < 4500; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const l = rng() > 0.5;
      ctx.fillStyle = l ? 'rgba(90,98,110,0.22)' : 'rgba(18,22,28,0.26)';
      ctx.fillRect(x, y, 1.6, 1.6);
      bCtx.fillStyle = l ? 'rgba(195,195,195,0.28)' : 'rgba(60,60,60,0.28)';
      bCtx.fillRect(x, y, 1.6, 1.6);
    }
  }

  // 3. Park grass / greenways
  {
    const ctx = gAlb.getContext('2d');
    const bCtx = gBmp.getContext('2d');
    const rCtx = gRgh.getContext('2d');
    ctx.fillStyle = '#336243';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#ececec';
    rCtx.fillRect(0, 0, size, size);
    const blades = ['#2b5439', '#3f7650', '#4c8657', '#356847'];
    for (let i = 0; i < 3200; i++) {
      const x = rng() * size;
      const y = rng() * size;
      ctx.fillStyle = blades[Math.floor(rng() * blades.length)];
      ctx.fillRect(x, y, 1.5 + rng() * 2, 1.5 + rng() * 2);
      const bv = 105 + Math.floor(rng() * 110);
      bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.55)`;
      bCtx.fillRect(x, y, 2, 2);
    }
  }

  // 4. Hazard stripes
  {
    const ctx = hAlb.getContext('2d');
    const rCtx = hRgh.getContext('2d');
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#18181b';
    for (let i = -128; i < 256; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 16, 0);
      ctx.lineTo(i + 144, 128);
      ctx.lineTo(i + 128, 128);
      ctx.closePath();
      ctx.fill();
    }
    rCtx.fillStyle = '#909090';
    rCtx.fillRect(0, 0, 128, 128);
  }

  return {
    plaza: {
      map: buildTexture(pAlb, { colorSpace: THREE.SRGBColorSpace, repeatX: 4, repeatY: 4, anisotropy }, texReg),
      bumpMap: buildTexture(pBmp, { colorSpace: THREE.NoColorSpace, repeatX: 4, repeatY: 4, anisotropy }, texReg),
      roughnessMap: buildTexture(pRgh, { colorSpace: THREE.NoColorSpace, repeatX: 4, repeatY: 4, anisotropy }, texReg),
    },
    asphalt: {
      map: buildTexture(aAlb, { colorSpace: THREE.SRGBColorSpace, repeatX: 6, repeatY: 6, anisotropy }, texReg),
      bumpMap: buildTexture(aBmp, { colorSpace: THREE.NoColorSpace, repeatX: 6, repeatY: 6, anisotropy }, texReg),
      roughnessMap: buildTexture(aRgh, { colorSpace: THREE.NoColorSpace, repeatX: 6, repeatY: 6, anisotropy }, texReg),
    },
    grass: {
      map: buildTexture(gAlb, { colorSpace: THREE.SRGBColorSpace, repeatX: 4, repeatY: 4, anisotropy }, texReg),
      bumpMap: buildTexture(gBmp, { colorSpace: THREE.NoColorSpace, repeatX: 4, repeatY: 4, anisotropy }, texReg),
      roughnessMap: buildTexture(gRgh, { colorSpace: THREE.NoColorSpace, repeatX: 4, repeatY: 4, anisotropy }, texReg),
    },
    hazard: {
      map: buildTexture(hAlb, { colorSpace: THREE.SRGBColorSpace, repeatX: 4, repeatY: 1, anisotropy }, texReg),
      roughnessMap: buildTexture(hRgh, { colorSpace: THREE.NoColorSpace, repeatX: 4, repeatY: 1, anisotropy }, texReg),
    },
  };
}

function createGlazingRoughnessMap(anisotropy, texReg) {
  const size = 128;
  const rough = makeCanvas(size, size);
  if (!rough) return null;
  const rCtx = rough.getContext('2d');
  rCtx.fillStyle = '#141414';
  rCtx.fillRect(0, 0, size, size);
  // Subtle curtain-wall mullion roughness lines
  rCtx.strokeStyle = '#555555';
  rCtx.lineWidth = 2;
  rCtx.strokeRect(1, 1, size - 2, size - 2);
  rCtx.beginPath();
  rCtx.moveTo(size / 2, 0);
  rCtx.lineTo(size / 2, size);
  rCtx.stroke();
  return buildTexture(rough, { colorSpace: THREE.NoColorSpace, repeatX: 2, repeatY: 2, anisotropy }, texReg);
}

/**
 * Shared procedural PBR texture & material library for RAKDA-USCI.
 * Enforces SRGBColorSpace on albedo/emissive maps and NoColorSpace (linear) on bump/roughness maps.
 */
export function createMaterialLibrary(options = {}) {
  const maxAnisotropy = Math.min(4, Math.max(1, options.maxAnisotropy ?? 4));
  const trackedTextures = new Set();
  const trackedMaterials = new Set();

  const regMat = (mat) => {
    trackedMaterials.add(mat);
    return mat;
  };

  const brickMaps = createBrickMaps(maxAnisotropy, trackedTextures);
  const sandstoneMaps = createSandstoneMaps(maxAnisotropy, trackedTextures);
  const timberMaps = createTimberMaps(maxAnisotropy, trackedTextures);
  const ggbsMaps = createGgbsConcreteMaps(maxAnisotropy, trackedTextures);
  const glazingRough = createGlazingRoughnessMap(maxAnisotropy, trackedTextures);
  const steelMaps = createBrushedMetalMaps(maxAnisotropy, trackedTextures, {
    seed: 910201,
    baseHex: '#cbd5e1',
    streakLight: 'rgba(248,250,252,0.22)',
    streakDark: 'rgba(100,116,139,0.22)',
    roughBase: 76,
    withBump: true,
    withSeam: true,
  });
  const copperMaps = createBrushedMetalMaps(maxAnisotropy, trackedTextures, {
    seed: 910307,
    baseHex: '#d98254',
    streakLight: 'rgba(255,214,180,0.24)',
    streakDark: 'rgba(130,62,28,0.24)',
    roughBase: 66,
    withBump: false,
    withSeam: false,
  });
  const hdpeMaps = createPolymerPipeMaps(maxAnisotropy, trackedTextures, 801122, 158, 0.25);
  const ironMaps = createPolymerPipeMaps(maxAnisotropy, trackedTextures, 802233, 142, 0.34);
  const fibreMaps = createPolymerPipeMaps(maxAnisotropy, trackedTextures, 803344, 150, 0.28);
  const sedumMaps = createSedumRoofMaps(maxAnisotropy, trackedTextures);
  const slatePvMaps = createSlateMaps(maxAnisotropy, trackedTextures, true);
  const slateMaps = createSlateMaps(maxAnisotropy, trackedTextures, false);
  const strataMaps = createGeologicalStrataMaps(maxAnisotropy, trackedTextures);
  const rubberMaps = createPolymerPipeMaps(maxAnisotropy, trackedTextures, 804455, 218, 0.40);
  const emfMaps = createEmfMeshMaps(maxAnisotropy, trackedTextures);
  const bedrockMaps = createBedrockMaps(maxAnisotropy, trackedTextures);
  const urbanMaps = createUrbanSurfaceMaps(maxAnisotropy, trackedTextures);

  const textures = {
    brickMap: brickMaps.map || null,
    brickBump: brickMaps.bumpMap || null,
    brickRoughness: brickMaps.roughnessMap || null,
    sandstoneMap: sandstoneMaps.map || null,
    sandstoneBump: sandstoneMaps.bumpMap || null,
    sandstoneRoughness: sandstoneMaps.roughnessMap || null,
    timberMap: timberMaps.map || null,
    timberBump: timberMaps.bumpMap || null,
    timberRoughness: timberMaps.roughnessMap || null,
    ggbsConcreteMap: ggbsMaps.map || null,
    ggbsConcreteBump: ggbsMaps.bumpMap || null,
    ggbsConcreteRoughness: ggbsMaps.roughnessMap || null,
    glazingRoughness: glazingRough || null,
    brushedSteelMap: steelMaps.map || null,
    brushedSteelBump: steelMaps.bumpMap || null,
    brushedSteelRoughness: steelMaps.roughnessMap || null,
    copperMap: copperMaps.map || null,
    copperRoughness: copperMaps.roughnessMap || null,
    hdpeBlackBump: hdpeMaps.bumpMap || null,
    hdpeBlackRoughness: hdpeMaps.roughnessMap || null,
    sedumRoofMap: sedumMaps.map || null,
    sedumRoofBump: sedumMaps.bumpMap || null,
    sedumRoofRoughness: sedumMaps.roughnessMap || null,
    slatePvMap: slatePvMaps.map || null,
    slatePvBump: slatePvMaps.bumpMap || null,
    slatePvRoughness: slatePvMaps.roughnessMap || null,
    slateMap: slateMaps.map || null,
    slateBump: slateMaps.bumpMap || null,
    slateRoughness: slateMaps.roughnessMap || null,
    strataMap: strataMaps.map || null,
    strataBump: strataMaps.bumpMap || null,
    strataRoughness: strataMaps.roughnessMap || null,
    rubberBearingBump: rubberMaps.bumpMap || null,
    rubberBearingRoughness: rubberMaps.roughnessMap || null,
    emfMeshMap: emfMaps.map || null,
    emfMeshRoughness: emfMaps.roughnessMap || null,
    ductileIronBump: ironMaps.bumpMap || null,
    ductileIronRoughness: ironMaps.roughnessMap || null,
    bedrockMap: bedrockMaps.map || null,
    bedrockBump: bedrockMaps.bumpMap || null,
    bedrockRoughness: bedrockMaps.roughnessMap || null,
    plazaPaverMap: urbanMaps.plaza?.map || null,
    plazaPaverBump: urbanMaps.plaza?.bumpMap || null,
    plazaPaverRoughness: urbanMaps.plaza?.roughnessMap || null,
    asphaltMap: urbanMaps.asphalt?.map || null,
    asphaltBump: urbanMaps.asphalt?.bumpMap || null,
    asphaltRoughness: urbanMaps.asphalt?.roughnessMap || null,
    parkGrassMap: urbanMaps.grass?.map || null,
    parkGrassBump: urbanMaps.grass?.bumpMap || null,
    parkGrassRoughness: urbanMaps.grass?.roughnessMap || null,
    hazardStripeMap: urbanMaps.hazard?.map || null,
    hazardStripeRoughness: urbanMaps.hazard?.roughnessMap || null,
  };

  function createPipeMaterial(colorHex, opts = {}) {
    const {
      emissiveIntensity = 0.0,
      roughness = 0.38,
      metalness = 0.42,
      transparent = false,
      opacity = 1.0,
      bumpMap = hdpeMaps.bumpMap || null,
      roughnessMap = hdpeMaps.roughnessMap || null,
      bumpScale = 0.008,
    } = opts;

    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: emissiveIntensity > 0 ? colorHex : 0x000000,
      emissiveIntensity,
      roughness,
      metalness,
      bumpMap,
      bumpScale: bumpMap ? bumpScale : 0,
      roughnessMap,
      transparent,
      opacity,
    });
    return regMat(mat);
  }

  const materials = {
    brick: regMat(
      new THREE.MeshStandardMaterial({
        map: textures.brickMap,
        bumpMap: textures.brickBump,
        bumpScale: 0.035,
        roughnessMap: textures.brickRoughness,
        roughness: 0.88,
        metalness: 0.04,
      })
    ),
    sandstone: regMat(
      new THREE.MeshStandardMaterial({
        map: textures.sandstoneMap,
        bumpMap: textures.sandstoneBump,
        bumpScale: 0.025,
        roughnessMap: textures.sandstoneRoughness,
        roughness: 0.82,
        metalness: 0.05,
      })
    ),
    timber: regMat(
      new THREE.MeshStandardMaterial({
        map: textures.timberMap,
        bumpMap: textures.timberBump,
        bumpScale: 0.022,
        roughnessMap: textures.timberRoughness,
        roughness: 0.74,
        metalness: 0.03,
      })
    ),
    ggbsConcrete: regMat(
      new THREE.MeshStandardMaterial({
        map: textures.ggbsConcreteMap,
        bumpMap: textures.ggbsConcreteBump,
        bumpScale: 0.04,
        roughnessMap: textures.ggbsConcreteRoughness,
        roughness: 0.84,
        metalness: 0.08,
      })
    ),
    glazing: regMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x93c5fd,
        roughness: 0.07,
        roughnessMap: textures.glazingRoughness,
        metalness: 0.12,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        ior: 1.52,
        reflectivity: 0.9,
        envMapIntensity: 1.45,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    ),
    brushedSteel: regMat(
      new THREE.MeshStandardMaterial({
        map: textures.brushedSteelMap,
        bumpMap: textures.brushedSteelBump,
        bumpScale: 0.012,
        roughnessMap: textures.brushedSteelRoughness,
        roughness: 0.30,
        metalness: 0.88,
        envMapIntensity: 1.2,
      })
    ),
    copper: regMat(
      new THREE.MeshStandardMaterial({
        color: 0xd98254,
        map: textures.copperMap,
        roughnessMap: textures.copperRoughness,
        roughness: 0.26,
        metalness: 0.92,
        envMapIntensity: 1.25,
      })
    ),
    hdpeBlack: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x161b22,
        bumpMap: textures.hdpeBlackBump,
        bumpScale: 0.008,
        roughnessMap: textures.hdpeBlackRoughness,
        roughness: 0.62,
        metalness: 0.08,
      })
    ),
    sedumRoof: regMat(
      new THREE.MeshStandardMaterial({
        map: textures.sedumRoofMap,
        bumpMap: textures.sedumRoofBump,
        bumpScale: 0.05,
        roughnessMap: textures.sedumRoofRoughness,
        roughness: 0.92,
        metalness: 0.02,
      })
    ),
    slatePv: regMat(
      new THREE.MeshPhysicalMaterial({
        map: textures.slatePvMap,
        bumpMap: textures.slatePvBump,
        bumpScale: 0.018,
        roughnessMap: textures.slatePvRoughness,
        roughness: 0.22,
        metalness: 0.38,
        clearcoat: 0.85,
        clearcoatRoughness: 0.12,
        envMapIntensity: 1.3,
      })
    ),
    slate: regMat(
      new THREE.MeshStandardMaterial({
        map: textures.slateMap,
        bumpMap: textures.slateBump,
        bumpScale: 0.025,
        roughnessMap: textures.slateRoughness,
        roughness: 0.64,
        metalness: 0.08,
      })
    ),
    strata: regMat(
      new THREE.MeshStandardMaterial({
        color: 0xdbe6f2,
        map: textures.strataMap,
        bumpMap: textures.strataBump,
        bumpScale: 0.45,
        roughnessMap: textures.strataRoughness,
        roughness: 0.88,
        metalness: 0.06,
        transparent: true,
        opacity: 0.64,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    ),
    rubberBearing: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x111418,
        bumpMap: textures.rubberBearingBump,
        bumpScale: 0.025,
        roughnessMap: textures.rubberBearingRoughness,
        roughness: 0.86,
        metalness: 0.04,
      })
    ),
    emfMesh: regMat(
      new THREE.MeshStandardMaterial({
        color: 0xd97742,
        map: textures.emfMeshMap,
        roughnessMap: textures.emfMeshRoughness,
        roughness: 0.32,
        metalness: 0.86,
        transparent: true,
        alphaTest: 0.2,
        side: THREE.DoubleSide,
      })
    ),
    glassManifold: regMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        roughness: 0.04,
        metalness: 0.02,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        ior: 1.48,
        reflectivity: 0.95,
        envMapIntensity: 1.5,
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    ),
    ductileIron: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x2c3540,
        bumpMap: textures.ductileIronBump,
        bumpScale: 0.018,
        roughnessMap: textures.ductileIronRoughness,
        roughness: 0.56,
        metalness: 0.68,
      })
    ),
    bedrock: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x182334,
        map: textures.bedrockMap,
        bumpMap: textures.bedrockBump,
        bumpScale: 0.12,
        roughnessMap: textures.bedrockRoughness,
        roughness: 0.88,
        metalness: 0.14,
      })
    ),
    plazaPaver: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        map: textures.plazaPaverMap,
        bumpMap: textures.plazaPaverBump,
        bumpScale: 0.02,
        roughnessMap: textures.plazaPaverRoughness,
        roughness: 0.80,
        metalness: 0.04,
      })
    ),
    asphalt: regMat(
      new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        map: textures.asphaltMap,
        bumpMap: textures.asphaltBump,
        bumpScale: 0.015,
        roughnessMap: textures.asphaltRoughness,
        roughness: 0.86,
        metalness: 0.04,
      })
    ),
    parkGrass: regMat(
      new THREE.MeshStandardMaterial({
        color: 0xdbe7de,
        map: textures.parkGrassMap,
        bumpMap: textures.parkGrassBump,
        bumpScale: 0.04,
        roughnessMap: textures.parkGrassRoughness,
        roughness: 0.92,
        metalness: 0.02,
      })
    ),
    hazardStripe: regMat(
      new THREE.MeshStandardMaterial({
        map: textures.hazardStripeMap,
        roughnessMap: textures.hazardStripeRoughness,
        roughness: 0.55,
        metalness: 0.12,
      })
    ),
    armouredFibre: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        bumpMap: fibreMaps.bumpMap || null,
        bumpScale: 0.012,
        roughnessMap: fibreMaps.roughnessMap || null,
        roughness: 0.48,
        metalness: 0.45,
      })
    ),
    pipeSupplyAmber: createPipeMaterial(0xf59e0b, { emissiveIntensity: 0.35, roughness: 0.34, metalness: 0.48 }),
    pipeReturnBlue: createPipeMaterial(0x0284c7, { emissiveIntensity: 0.30, roughness: 0.34, metalness: 0.48 }),
    pipeRainPurple: createPipeMaterial(0x9333ea, { emissiveIntensity: 0.28, roughness: 0.38, metalness: 0.35 }),
    pipeUpwCyan: createPipeMaterial(0x38bdf8, { emissiveIntensity: 0.38, roughness: 0.30, metalness: 0.45 }),
    pipeOpticalViolet: createPipeMaterial(0xa855f7, { emissiveIntensity: 0.45, roughness: 0.28, metalness: 0.52 }),
  };

  function updateTheme(theme) {
    const isLight = theme === 'light';
    if (isLight) {
      materials.glazing.opacity = 0.36;
      materials.glazing.color.setHex(0x60a5fa);
      materials.strata.color.setHex(0xf1f5f9);
      materials.bedrock.color.setHex(0x334155);
      materials.plazaPaver.color.setHex(0xe2e8f0);
      materials.asphalt.color.setHex(0xe2e8f0);
      materials.parkGrass.color.setHex(0xeef6f0);
    } else {
      materials.glazing.opacity = 0.44;
      materials.glazing.color.setHex(0x93c5fd);
      materials.strata.color.setHex(0xdbe6f2);
      materials.bedrock.color.setHex(0x182334);
      materials.plazaPaver.color.setHex(0x94a3b8);
      materials.asphalt.color.setHex(0xcbd5e1);
      materials.parkGrass.color.setHex(0xdbe7de);
    }
  }

  function dispose() {
    for (const tex of trackedTextures) {
      tex.dispose();
    }
    trackedTextures.clear();

    for (const mat of trackedMaterials) {
      mat.dispose();
    }
    trackedMaterials.clear();
  }

  return {
    textures,
    materials,
    updateTheme,
    createPipeMaterial,
    dispose,
  };
}
