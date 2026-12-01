/**
 * RAKDA Ltd. (Group A-10) — 2045 Circular Urban Digital Twin
 * Interactive 2D SVG Engineering Flow Diagram (Fig. 3.1 Three-Loop Architecture)
 * Synchronized in real time with physics.js telemetry.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl(tag, attrs = {}, text = null) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  if (text !== null) el.textContent = text;
  return el;
}

const NODE_SPECS = [
  // Tier 1: Urban District (y = 70..205)
  {
    key: 'overview',
    x: 40,
    y: 72,
    w: 320,
    h: 132,
    tier: 'GRID & SOLAR',
    title: 'Grid, 12 MWp PV & BESS',
    accent: '#22d3ee',
    lines: [
      { id: 'n-ov-1', text: '≥80% Renewable CPPA + 12 MWp PV' },
      { id: 'n-ov-2', text: 'PV: 7.12 MW · Net Grid: 8.89 MW' },
      { id: 'n-ov-3', text: '8 MW / 32 MWh LFP BESS · PUE 1.015' },
    ],
  },
  {
    key: 'apartment',
    x: 440,
    y: 72,
    w: 320,
    h: 132,
    tier: 'URBAN DISTRICT (4,500 APTS)',
    title: 'Hero Mid-Rise Passive House',
    accent: '#f59e0b',
    lines: [
      { id: 'n-apt-1', text: 'Instant HIUs: ≥60 °C DHW (no tank)' },
      { id: 'n-apt-2', text: 'Grade B Purple: Toilets & Laundry' },
      { id: 'n-apt-3', text: 'EN 1717 Potable Air-Gap · FTTR' },
    ],
  },
  {
    key: 'house',
    x: 840,
    y: 72,
    w: 320,
    h: 132,
    tier: '7,500 HOMES · 20,000 RESIDENTS',
    title: 'Hero Passive House & District',
    accent: '#10b981',
    lines: [
      { id: 'n-hs-1', text: 'Demand: 4.29 MW (37,612 MWh/yr)' },
      { id: 'n-hs-2', text: 'Bill: €536/yr (vs €1,001 gas)' },
      { id: 'n-hs-3', text: 'Grade C Garden + 10 ha Inert Roofs' },
    ],
  },

  // Tier 2: Thermal & Water Exchange (y = 285..425)
  {
    key: 'filtration',
    x: 40,
    y: 288,
    w: 340,
    h: 138,
    tier: 'LOOP 3 · HYDROLOGY & UPW',
    title: '10,000 m³ Cistern & 3-Stage UPW',
    accent: '#0ea5e9',
    lines: [
      { id: 'n-flt-1', text: 'Cistern: 8,500 m³ (53.1 d reserve)' },
      { id: 'n-flt-2', text: 'UF → MCDI → DI + UV-C + BDD PFAS' },
      { id: 'n-flt-3', text: 'Grade A ≤1.0 μS/cm · 166.5k m³/yr saved' },
    ],
  },
  {
    key: 'energy_centre',
    x: 470,
    y: 288,
    w: 690,
    h: 138,
    tier: 'LOOP 2 · EN 253 70/35 °C & EXERGY CASCADE',
    title: 'Civic Energy Centre (30 km Pre-Insulated Network)',
    accent: '#ff6b2c',
    lines: [
      { id: 'n-ec-1', text: 'Coverage: 209.2% net (85,848 MWh/yr) · 9.1% pipe loss' },
      { id: 'n-ec-2', text: '2,500 m³ Store (91.4 MWh) + 8.0 MW Backup HTHPs' },
      { id: 'n-ec-3', text: 'Surplus: Direct Buyers (€95) → 0.4 MW ORC → Dry Coolers' },
    ],
  },

  // Tier 3: Level -4 Subterranean Compute (y = 505..645)
  {
    key: 'vault',
    x: 40,
    y: 508,
    w: 520,
    h: 138,
    tier: 'LEVEL −4 PLAZA VAULTS (11 BARRIERS)',
    title: '5 × 2.0 MW Subterranean Compute Vaults',
    accent: '#22d3ee',
    lines: [
      { id: 'n-vt-1', text: 'IT Load: 10.00 MW · 5 / 5 Vaults Online' },
      { id: 'n-vt-2', text: 'Floating Slab + 1.0 m Trench · 800 V DC · Mist <110 dB' },
      { id: 'n-vt-3', text: '3.0 km HCF Ring: 143.2 μs E2E · 70.1× SDN Shifting' },
    ],
  },
  {
    key: 'microchip',
    x: 640,
    y: 508,
    w: 520,
    h: 138,
    tier: 'LOOP 1 · IN-SILICON MICROFLUIDICS',
    title: '3D Silicon Microfluidic Die Stack (880 μm)',
    accent: '#f97316',
    lines: [
      { id: 'n-mc-1', text: '80% Primary @ 75–80 °C (76.5 L/s) · 20% @ 45 °C' },
      { id: 'n-mc-2', text: '50–100 μm Etched Microchannels + Pin-Fin Array' },
      { id: 'n-mc-3', text: 'Co-Packaged Optics (CPO) + c-BAs Substrate' },
    ],
  },
];

const FLOW_PATHS = [
  // Grid/PV -> Vaults (Cyan electrical)
  {
    id: 'f-grid-vault',
    d: 'M 140 204 L 140 250 L 20 250 L 20 577 L 40 577',
    color: '#22d3ee',
    label: '10.0 MW / 800 V DC',
    lx: 26,
    ly: 465,
  },
  // Roof Rain -> Filtration Plant (Purple rainwater)
  {
    id: 'f-rain-filt',
    d: 'M 1000 204 L 1000 242 L 260 242 L 260 288',
    color: '#a855f7',
    label: '55,620 m³/yr Rain',
    lx: 615,
    ly: 235,
  },
  // Filtration -> Apartment & House Grade B/C (Purple)
  {
    id: 'f-filt-homes',
    d: 'M 210 288 L 210 258 L 580 258 L 580 204',
    color: '#a855f7',
    label: 'Grade B / C Purple Loop',
    lx: 375,
    ly: 252,
  },
  // Filtration -> Vaults Grade A UPW Makeup (Ice Cyan)
  {
    id: 'f-upw-vault',
    d: 'M 210 426 L 210 508',
    color: '#38bdf8',
    label: 'Grade A UPW (≤1.0 μS/cm)',
    lx: 220,
    ly: 472,
  },
  // Vaults <-> Microchip CPO / Primary Loop (Amber)
  {
    id: 'f-vault-chip',
    d: 'M 560 558 L 640 558',
    color: '#ff6b2c',
    label: '75–80 °C',
    lx: 576,
    ly: 548,
  },
  // Microchip <-> Vaults Optical Ring (Violet)
  {
    id: 'f-chip-opt',
    d: 'M 640 604 L 560 604',
    color: '#c084fc',
    label: '3.17 μs HCF',
    lx: 570,
    ly: 622,
  },
  // Microchip / Vaults 75-80C Heat -> Energy Centre (Amber)
  {
    id: 'f-chip-ec',
    d: 'M 900 508 L 900 426',
    color: '#ff6b2c',
    label: '9.80 MW_th @ 75–80 °C',
    lx: 912,
    ly: 472,
  },
  // Energy Centre 35C Return -> Vaults/Microchip (Blue)
  {
    id: 'f-ec-return',
    d: 'M 730 426 L 730 468 L 430 468 L 430 508',
    color: '#3b82f6',
    label: '35 °C Return → 45 °C Preheat',
    lx: 485,
    ly: 462,
  },
  // Energy Centre -> Apartment & House 70C EN 253 Supply (Amber)
  {
    id: 'f-ec-apt',
    d: 'M 650 288 L 650 204',
    color: '#ff6b2c',
    label: '70 °C EN 253',
    lx: 660,
    ly: 266,
  },
  {
    id: 'f-ec-house',
    d: 'M 1010 288 L 1010 204',
    color: '#ff6b2c',
    label: '70 °C / 35 °C',
    lx: 1020,
    ly: 266,
  },
];

export function createDiagram2D(overlayEl, { onSelectNode, onClose } = {}) {
  if (!overlayEl) {
    return {
      show() {},
      hide() {},
      isOpen: () => false,
      setTheme() {},
      update() {},
      dispose() {},
    };
  }

  overlayEl.innerHTML = '';

  const shell = document.createElement('div');
  shell.className = 'diagram2d-shell';

  const header = document.createElement('div');
  header.className = 'diagram2d-header';

  const titleWrap = document.createElement('div');
  titleWrap.className = 'diagram2d-title-wrap';
  const titleEl = document.createElement('h2');
  titleEl.textContent = 'USCI 10.0 MW Three-Loop Subterranean Architecture — Live Flow Diagram';
  const subtitleEl = document.createElement('p');
  subtitleEl.textContent = 'Click any subsystem node to return to 3D and fly directly to that view · Live telemetry synced from physics.js';
  titleWrap.append(titleEl, subtitleEl);

  const actionsWrap = document.createElement('div');
  actionsWrap.className = 'diagram2d-actions';

  const liveBadge = document.createElement('span');
  liveBadge.className = 'tag cyan-tag';
  liveBadge.textContent = 'LIVE SYNC';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.id = 'btn-close-diagram-2d';
  closeBtn.className = 'icon-btn primary-btn';
  closeBtn.textContent = 'Return to 3D (D)';
  closeBtn.addEventListener('click', () => onClose?.());

  actionsWrap.append(liveBadge, closeBtn);
  header.append(titleWrap, actionsWrap);

  const stage = document.createElement('div');
  stage.className = 'diagram2d-stage';

  const svg = svgEl('svg', {
    viewBox: '0 0 1200 680',
    preserveAspectRatio: 'xMidYMid meet',
    class: 'diagram2d-svg',
    role: 'img',
    'aria-label': 'USCI 3-Loop Subterranean Engineering Flow Diagram',
  });

  // Tier background bands
  const bands = [
    { y: 24, h: 200, label: 'TIER 1 · URBAN SUPERBLOCK DISTRICT (180 ha · 7,500 HOMES · 20,000 RESIDENTS)' },
    { y: 246, h: 198, label: 'TIER 2 · THERMAL & ULTRA-PURE WATER EXCHANGE' },
    { y: 466, h: 196, label: 'TIER 3 · LEVEL −4 BEDROCK COMPUTE VAULTS & IN-SILICON MICROFLUIDICS' },
  ];
  for (const b of bands) {
    const bandGroup = svgEl('g', { class: 'd2d-band' });
    bandGroup.appendChild(
      svgEl('rect', {
        x: 16,
        y: b.y,
        width: 1168,
        height: b.h,
        rx: 12,
        class: 'd2d-band-rect',
      })
    );
    bandGroup.appendChild(
      svgEl(
        'text',
        {
          x: 32,
          y: b.y + 24,
          class: 'd2d-band-label',
        },
        b.label
      )
    );
    svg.appendChild(bandGroup);
  }

  // Animated flow paths
  const flowLayer = svgEl('g', { class: 'd2d-flows' });
  const flowPathMap = new Map();
  for (const fp of FLOW_PATHS) {
    const bgPath = svgEl('path', {
      d: fp.d,
      fill: 'none',
      stroke: fp.color,
      'stroke-width': 4,
      'stroke-opacity': 0.2,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    });
    const animPath = svgEl('path', {
      d: fp.d,
      fill: 'none',
      stroke: fp.color,
      'stroke-width': 2.8,
      'stroke-dasharray': '10 8',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      class: 'flow-anim d2d-flow-path',
    });
    const labelText = svgEl(
      'text',
      {
        x: fp.lx,
        y: fp.ly,
        fill: fp.color,
        class: 'd2d-flow-label',
      },
      fp.label
    );
    flowLayer.append(bgPath, animPath, labelText);
    flowPathMap.set(fp.id, { animPath, labelText });
  }
  svg.appendChild(flowLayer);

  // Interactive [data-node] cards
  const textEls = new Map();
  const nodeLayer = svgEl('g', { class: 'd2d-nodes' });

  for (const spec of NODE_SPECS) {
    const g = svgEl('g', {
      class: 'd2d-node',
      'data-node': spec.key,
      tabindex: '0',
      role: 'button',
      'aria-label': `Focus 3D ${spec.title}`,
    });

    g.appendChild(
      svgEl('rect', {
        x: spec.x,
        y: spec.y,
        width: spec.w,
        height: spec.h,
        rx: 10,
        class: 'd2d-card-bg',
        stroke: spec.accent,
      })
    );

    g.appendChild(
      svgEl('rect', {
        x: spec.x,
        y: spec.y,
        width: spec.w,
        height: 4,
        rx: 2,
        fill: spec.accent,
      })
    );

    g.appendChild(
      svgEl(
        'text',
        {
          x: spec.x + 14,
          y: spec.y + 24,
          fill: spec.accent,
          class: 'd2d-node-tier',
        },
        spec.tier
      )
    );

    g.appendChild(
      svgEl(
        'text',
        {
          x: spec.x + 14,
          y: spec.y + 46,
          class: 'd2d-node-title',
        },
        spec.title
      )
    );

    g.appendChild(
      svgEl(
        'text',
        {
          x: spec.x + spec.w - 14,
          y: spec.y + 24,
          'text-anchor': 'end',
          fill: spec.accent,
          class: 'd2d-node-cta',
        },
        '3D ↗'
      )
    );

    spec.lines.forEach((line, idx) => {
      const t = svgEl(
        'text',
        {
          x: spec.x + 14,
          y: spec.y + 72 + idx * 21,
          class: 'd2d-node-line',
        },
        line.text
      );
      g.appendChild(t);
      textEls.set(line.id, t);
    });

    g.addEventListener('click', () => onSelectNode?.(spec.key));
    g.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onSelectNode?.(spec.key);
      }
    });

    nodeLayer.appendChild(g);
  }
  svg.appendChild(nodeLayer);

  // Legend footer inside stage
  const legend = document.createElement('div');
  legend.className = 'diagram2d-legend';
  legend.innerHTML = `
    <span class="d2d-leg-item"><i style="background:#ff6b2c"></i> 75–80 °C Primary / 70 °C EN 253 Supply</span>
    <span class="d2d-leg-item"><i style="background:#3b82f6"></i> 35 °C Return / 45 °C Preheat</span>
    <span class="d2d-leg-item"><i style="background:#a855f7"></i> Non-Potable Rainwater (Grade B/C)</span>
    <span class="d2d-leg-item"><i style="background:#38bdf8"></i> Grade A Semiconductor UPW</span>
    <span class="d2d-leg-item"><i style="background:#c084fc"></i> 3.0 km Hollow-Core Optical Ring</span>
  `;

  stage.append(svg, legend);
  shell.append(header, stage);
  overlayEl.appendChild(shell);

  let open = !overlayEl.classList.contains('hidden');

  function setText(id, val) {
    const el = textEls.get(id);
    if (el && el.textContent !== val) el.textContent = val;
  }

  function update(sim) {
    if (!sim) return;
    const e = sim.electrical;
    const t = sim.thermal;
    const h = sim.hydrology;
    const o = sim.optical;

    setText('n-ov-2', `PV: ${e.pvOutputMw.toFixed(2)} MW · Net Grid: ${e.netGridDrawMw.toFixed(2)} MW`);
    setText('n-ov-3', `BESS: ${e.bessMode} · PUE ${e.pue.toFixed(3)}`);

    setText('n-apt-1', `Instant HIUs: ≥60 °C DHW · Primary ${t.primaryNetFlowLmin.toFixed(0)} L/min`);
    setText('n-hs-1', `Demand: ${t.districtDemandMw.toFixed(2)} MW (+${t.pipeLossMw.toFixed(2)} loss)`);

    setText('n-flt-1', `Cistern: ${h.cisternVolumeM3.toFixed(0)} m³ (${h.droughtAutonomyDays.toFixed(1)} d reserve)`);
    setText('n-flt-2', `Rain Yield: ${Math.round(h.annualRainHarvestM3).toLocaleString()} m³/yr · 3-Stage UPW`);

    setText(
      'n-ec-1',
      `Captured: ${t.capturedHeatMw.toFixed(2)} MW · Coverage: ${t.annualCoveragePct.toFixed(1)}% net`
    );
    setText(
      'n-ec-2',
      `Store: ${(t.thermalStoreSoc * 100).toFixed(0)}% (${t.thermalStoreEnergyMWh.toFixed(1)} MWh) · HTHP: ${t.hthpThermalOutputMw.toFixed(2)} MW`
    );
    setText(
      'n-ec-3',
      `Surplus: ${t.surplusMw.toFixed(2)} MW · Direct ${t.directHeatBuyersMw.toFixed(2)} MW · ORC ${t.orcOutputKw.toFixed(0)} kW_e`
    );

    setText(
      'n-vt-1',
      `IT Load: ${e.totalItMw.toFixed(2)} MW · ${e.activeVaultCount} / 5 Vaults Online`
    );
    setText(
      'n-vt-3',
      `3.0 km HCF Ring: ${o.activeLocalE2eRttUs.toFixed(1)} μs E2E · ${o.sdnEfficiencyFactor}× SDN`
    );

    setText(
      'n-mc-1',
      `80% @ 75–80 °C (${t.primaryGrossFlowLs.toFixed(1)} L/s) · 20% @ 45 °C (${t.secondaryGrossFlowLs.toFixed(1)} L/s)`
    );

    const gridFlow = flowPathMap.get('f-grid-vault');
    if (gridFlow) gridFlow.labelText.textContent = `${e.totalItMw.toFixed(2)} MW / 800 V DC`;
    const chipEcFlow = flowPathMap.get('f-chip-ec');
    if (chipEcFlow) chipEcFlow.labelText.textContent = `${t.capturedHeatMw.toFixed(2)} MW_th @ 75–80 °C`;
  }

  function show(sim) {
    open = true;
    overlayEl.classList.remove('hidden');
    overlayEl.setAttribute('aria-hidden', 'false');
    if (sim) update(sim);
  }

  function hide() {
    open = false;
    overlayEl.classList.add('hidden');
    overlayEl.setAttribute('aria-hidden', 'true');
  }

  function setTheme(theme) {
    overlayEl.setAttribute('data-theme', theme === 'light' ? 'light' : 'dark');
  }

  function dispose() {
    overlayEl.innerHTML = '';
  }

  return {
    show,
    hide,
    isOpen: () => open,
    setTheme,
    update,
    dispose,
  };
}
