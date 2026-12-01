import { SCENARIO_LIST, SCENARIO_PRESETS, SUBSYSTEM_INFO } from './physics.js';

const CAMERA_PRESET_BUTTONS = [
  { key: '1', id: 'overview', label: '1 · Overview' },
  { key: '2', id: 'subsurface', label: '2 · Subsurface' },
  { key: '3', id: 'energy_centre', label: '3 · Energy Centre' },
  { key: '4', id: 'vault', label: '4 · DC Vault' },
  { key: '5', id: 'apartment', label: '5 · Apartment' },
  { key: '6', id: 'topdown', label: '6 · Top-Down' },
  { key: '7', id: 'house', label: '7 · House' },
  { key: '8', id: 'filtration', label: '8 · Filtration' },
  { key: '9', id: 'microchip', label: '9 · Microchip' },
];

function formatClock(hoursFloat) {
  const wrapped = ((hoursFloat % 24) + 24) % 24;
  const hh = Math.floor(wrapped);
  const mm = Math.round((wrapped - hh) * 60) % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function barRow(label, valueText, pct, color) {
  const clamped = Math.min(100, Math.max(0, pct));
  return `
    <div class="bar-block">
      <div class="bar-head">
        <span>${label}</span>
        <span class="mono">${valueText}</span>
      </div>
      <div class="bar-track">
        <div class="bar-fill" style="width:${clamped.toFixed(1)}%; background:${color};"></div>
      </div>
    </div>
  `;
}

export function createUI(callbacks) {
  const els = {
    app: document.getElementById('app'),
    leftPanel: document.getElementById('left-panel'),
    rightPanel: document.getElementById('right-panel'),
    scenarioBtns: document.getElementById('scenario-buttons'),
    scenarioDesc: document.getElementById('scenario-desc'),
    vaultFaultBtns: document.getElementById('vault-fault-btns'),
    cameraPresets: document.getElementById('camera-presets'),

    toggleExposeApt: document.getElementById('toggle-expose-apt'),
    toggleExposeHouse: document.getElementById('toggle-expose-house'),
    togglePipeColours: document.getElementById('toggle-pipe-colours'),
    toggleXray: document.getElementById('toggle-xray'),

    sliderUtil: document.getElementById('slider-util'),
    sliderFcap: document.getElementById('slider-fcap'),
    sliderTemp: document.getElementById('slider-temp'),
    sliderRain: document.getElementById('slider-rain'),
    sliderTime: document.getElementById('slider-time'),
    sliderXray: document.getElementById('slider-xray'),

    valUtil: document.getElementById('val-util'),
    valFcap: document.getElementById('val-fcap'),
    valTemp: document.getElementById('val-temp'),
    valRain: document.getElementById('val-rain'),
    valTime: document.getElementById('val-time'),
    valXray: document.getElementById('val-xray'),

    toggleSdn: document.getElementById('toggle-sdn'),
    toggleScenarioB: document.getElementById('toggle-scenariob'),

    layerSurface: document.getElementById('layer-surface'),
    layerHeatmap: document.getElementById('layer-heatmap'),
    layerLoop1: document.getElementById('layer-loop1'),
    layerLoop2: document.getElementById('layer-loop2'),
    layerLoop3: document.getElementById('layer-loop3'),
    layerOptical: document.getElementById('layer-optical'),
    layerVaults: document.getElementById('layer-vaults'),

    kpiIt: document.getElementById('kpi-it'),
    kpiPue: document.getElementById('kpi-pue'),
    kpiCov: document.getElementById('kpi-cov'),
    kpiRtt: document.getElementById('kpi-rtt'),
    kpiCo2: document.getElementById('kpi-co2'),
    kpiNpv: document.getElementById('kpi-npv'),

    telThermal: document.getElementById('telemetry-thermal'),
    telGridWater: document.getElementById('telemetry-grid-water'),
    telFinance: document.getElementById('telemetry-finance'),

    inspBadge: document.getElementById('inspector-badge'),
    inspTitle: document.getElementById('inspector-title'),
    inspDesc: document.getElementById('inspector-desc'),
    inspSpecs: document.getElementById('inspector-specs'),
    inspMetrics: document.getElementById('inspector-metrics'),

    btnTheme: document.getElementById('btn-theme'),
    btnDiagram2d: document.getElementById('btn-diagram-2d'),
    btnPlay: document.getElementById('btn-play'),
    btnSpeed: document.getElementById('btn-speed'),
    btnDaycycle: document.getElementById('btn-daycycle'),
    btnXray: document.getElementById('btn-xray'),
    btnReset: document.getElementById('btn-reset'),
    btnPresent: document.getElementById('btn-present'),
    btnPresentTop: document.getElementById('btn-present-top'),
    btnToggleLeft: document.getElementById('btn-toggle-left'),
    btnToggleRight: document.getElementById('btn-toggle-right'),
  };

  let inspectedKey = null;

  // Auto-collapse side drawers on narrow mobile viewports so they don't overlap
  if (typeof window !== 'undefined' && window.innerWidth <= 768) {
    els.leftPanel?.classList.add('collapsed');
    els.rightPanel?.classList.add('collapsed');
  }

  // Build 7 scenario buttons
  const presetBtnMap = new Map();
  for (const preset of SCENARIO_LIST) {
    const btn = document.createElement('button');
    btn.className = 'preset-btn';
    btn.innerHTML = `<span class="p-title">${preset.shortLabel}</span><span class="p-badge">${preset.badge}</span>`;
    btn.addEventListener('click', () => callbacks.onPresetSelect(preset.id));
    els.scenarioBtns.appendChild(btn);
    presetBtnMap.set(preset.id, btn);
  }

  // Build 5 Vault fault buttons
  const faultBtnList = [];
  for (let i = 0; i < 5; i++) {
    const btn = document.createElement('button');
    btn.className = 'vault-btn';
    btn.textContent = `V${i + 1} OK`;
    btn.addEventListener('click', () => callbacks.onToggleVaultFault(i));
    els.vaultFaultBtns.appendChild(btn);
    faultBtnList.push(btn);
  }

  // Build 9 camera/focus preset buttons with explicit data-preset attributes
  const camBtnMap = new Map();
  CAMERA_PRESET_BUTTONS.forEach((cp, idx) => {
    const btn = document.createElement('button');
    btn.className = 'cam-btn' + (idx === 0 ? ' active' : '');
    btn.setAttribute('data-preset', cp.id);
    btn.textContent = cp.label;
    btn.addEventListener('click', () => {
      setActiveCameraPreset(cp.id);
      callbacks.onCameraPreset(cp.id);
    });
    els.cameraPresets.appendChild(btn);
    camBtnMap.set(cp.id, btn);
  });

  function setActiveCameraPreset(presetId) {
    for (const [id, btn] of camBtnMap.entries()) {
      btn.classList.toggle('active', id === presetId);
    }
  }

  // Cutaway & Pipework bindings
  els.toggleExposeApt?.addEventListener('change', () =>
    callbacks.onExposeApartment?.(els.toggleExposeApt.checked)
  );
  els.toggleExposeHouse?.addEventListener('change', () =>
    callbacks.onExposeHouse?.(els.toggleExposeHouse.checked)
  );
  els.togglePipeColours?.addEventListener('change', () =>
    callbacks.onPipeColours?.(els.togglePipeColours.checked)
  );
  els.toggleXray?.addEventListener('change', () =>
    callbacks.onGroundOpacity?.(els.toggleXray.checked ? 0.18 : 0.88)
  );

  // Slider bindings
  els.sliderUtil.addEventListener('input', () =>
    callbacks.onStatePatch({ utilization: Number(els.sliderUtil.value) / 100, scenarioId: 'custom' })
  );
  els.sliderFcap.addEventListener('input', () =>
    callbacks.onStatePatch({ heatCaptureEff: Number(els.sliderFcap.value) / 100, scenarioId: 'custom' })
  );
  els.sliderTemp.addEventListener('input', () =>
    callbacks.onStatePatch({ ambientTempC: Number(els.sliderTemp.value), scenarioId: 'custom' })
  );
  els.sliderRain.addEventListener('input', () =>
    callbacks.onStatePatch({ rainfallMultiplier: Number(els.sliderRain.value), scenarioId: 'custom' })
  );
  els.sliderTime.addEventListener('input', () =>
    callbacks.onStatePatch({ timeOfDay: Number(els.sliderTime.value) })
  );
  els.sliderXray.addEventListener('input', () =>
    callbacks.onGroundOpacity(Number(els.sliderXray.value) / 100)
  );

  els.toggleSdn.addEventListener('change', () =>
    callbacks.onStatePatch({ sdnEnabled: els.toggleSdn.checked, scenarioId: 'custom' })
  );
  els.toggleScenarioB.addEventListener('change', () =>
    callbacks.onStatePatch({ hthpScenarioB: els.toggleScenarioB.checked, scenarioId: 'custom' })
  );

  // Layer toggles
  const layerBindings = [
    ['surface', els.layerSurface],
    ['heatmap', els.layerHeatmap],
    ['loop1', els.layerLoop1],
    ['loop2', els.layerLoop2],
    ['loop3', els.layerLoop3],
    ['optical', els.layerOptical],
    ['vaults', els.layerVaults],
  ];
  for (const [key, input] of layerBindings) {
    input.addEventListener('change', () => callbacks.onLayerToggle(key, input.checked));
  }

  // Theme toggle
  function applyThemeDOM(theme) {
    const t = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', t);
    document.body.setAttribute('data-theme', t);
    els.app?.setAttribute('data-theme', t);
    if (els.btnTheme) {
      els.btnTheme.setAttribute('data-theme', t);
      els.btnTheme.textContent = t === 'light' ? '☾ Dark' : '☀ Light';
    }
  }

  els.btnTheme?.addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
    const next = cur === 'dark' ? 'light' : 'dark';
    applyThemeDOM(next);
    callbacks.onThemeChange?.(next);
  });

  // Dock & header buttons
  els.btnDiagram2d?.addEventListener('click', () => callbacks.onAction('toggleDiagram2d'));
  els.btnPlay.addEventListener('click', () => callbacks.onAction('togglePlay'));
  els.btnSpeed.addEventListener('click', () => callbacks.onAction('cycleSpeed'));
  els.btnDaycycle.addEventListener('click', () => callbacks.onAction('toggleDayCycle'));
  els.btnXray.addEventListener('click', () => callbacks.onAction('toggleXray'));
  els.btnReset.addEventListener('click', () => {
    setActiveCameraPreset('overview');
    callbacks.onCameraPreset('overview');
  });
  els.btnPresent.addEventListener('click', () => callbacks.onAction('togglePresent'));
  els.btnPresentTop.addEventListener('click', () => callbacks.onAction('togglePresent'));

  els.btnToggleLeft.addEventListener('click', () => {
    const opening = els.leftPanel.classList.contains('collapsed');
    els.leftPanel.classList.toggle('collapsed');
    if (opening && window.innerWidth <= 768) {
      els.rightPanel.classList.add('collapsed');
    }
  });
  els.btnToggleRight.addEventListener('click', () => {
    const opening = els.rightPanel.classList.contains('collapsed');
    els.rightPanel.classList.toggle('collapsed');
    if (opening && window.innerWidth <= 768) {
      els.leftPanel.classList.add('collapsed');
    }
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    const tag = e.target?.tagName?.toLowerCase();
    const inputType = e.target?.type?.toLowerCase();
    if (tag === 'textarea' || tag === 'select') return;
    if (tag === 'input' && inputType !== 'range' && inputType !== 'checkbox') return;
    if (e.key >= '1' && e.key <= '9') {
      const cp = CAMERA_PRESET_BUTTONS[Number(e.key) - 1];
      if (cp) {
        setActiveCameraPreset(cp.id);
        callbacks.onCameraPreset(cp.id);
      }
    } else if (e.key === 'd' || e.key === 'D') {
      callbacks.onAction('toggleDiagram2d');
    } else if (e.key === 'x' || e.key === 'X') {
      callbacks.onAction('toggleXray');
    } else if (e.key === ' ') {
      e.preventDefault();
      callbacks.onAction('togglePlay');
    } else if (e.key === 'h' || e.key === 'H') {
      callbacks.onAction('togglePresent');
    } else if (e.key === 'r' || e.key === 'R') {
      setActiveCameraPreset('overview');
      callbacks.onCameraPreset('overview');
    }
  });

  function syncControlsFromState(state, runtime) {
    const groundOpacity = typeof runtime === 'number' ? runtime : runtime.groundOpacity;

    for (const [id, btn] of presetBtnMap.entries()) {
      btn.classList.toggle('active', id === state.scenarioId);
    }
    const preset = SCENARIO_PRESETS[state.scenarioId];
    els.scenarioDesc.textContent = preset
      ? preset.description
      : 'Custom interactive engineering configuration (Final Report 27 Nov 2026 equations).';

    els.sliderUtil.value = Math.round(state.utilization * 100);
    els.valUtil.textContent = `${Math.round(state.utilization * 100)}% (${(state.utilization * 10).toFixed(1)} MW)`;

    els.sliderFcap.value = Math.round(state.heatCaptureEff * 100);
    els.valFcap.textContent = `${Math.round(state.heatCaptureEff * 100)}%`;

    els.sliderTemp.value = state.ambientTempC;
    els.valTemp.textContent = `${state.ambientTempC.toFixed(1)} °C`;

    els.sliderRain.value = state.rainfallMultiplier;
    els.valRain.textContent = `${state.rainfallMultiplier.toFixed(2)}× (${(772.5 * state.rainfallMultiplier).toFixed(0)} mm/yr)`;

    els.sliderTime.value = state.timeOfDay;
    els.valTime.textContent = formatClock(state.timeOfDay);

    const xrayPct = Math.round(groundOpacity * 100);
    els.sliderXray.value = xrayPct;
    els.valXray.textContent = `${xrayPct}%`;
    const isXray = groundOpacity <= 0.45;
    if (els.toggleXray) els.toggleXray.checked = isXray;
    if (els.btnXray) {
      els.btnXray.classList.toggle('active', isXray);
      els.btnXray.setAttribute('aria-pressed', isXray ? 'true' : 'false');
    }

    if (typeof runtime === 'object' && runtime !== null) {
      if (els.toggleExposeApt && typeof runtime.exposeApartment === 'boolean') {
        els.toggleExposeApt.checked = runtime.exposeApartment;
      }
      if (els.toggleExposeHouse && typeof runtime.exposeHouse === 'boolean') {
        els.toggleExposeHouse.checked = runtime.exposeHouse;
      }
      if (els.togglePipeColours && typeof runtime.highlightPipes === 'boolean') {
        els.togglePipeColours.checked = runtime.highlightPipes;
      }
    }

    els.toggleSdn.checked = Boolean(state.sdnEnabled);
    els.toggleScenarioB.checked = Boolean(state.hthpScenarioB);

    faultBtnList.forEach((btn, i) => {
      const faulted = Boolean(state.vaultFaults[i]);
      btn.classList.toggle('faulted', faulted);
      btn.textContent = faulted ? `V${i + 1} FLT` : `V${i + 1} OK`;
    });
  }

  function updateInspector(sim) {
    if (!inspectedKey || !SUBSYSTEM_INFO[inspectedKey]) return;
    const info = SUBSYSTEM_INFO[inspectedKey];
    els.inspBadge.textContent = info.category;
    els.inspTitle.textContent = info.title;
    els.inspDesc.textContent = info.description;
    els.inspSpecs.innerHTML = info.specs.map((s) => `<li>${s}</li>`).join('');
    els.inspMetrics.innerHTML = info
      .getLiveMetrics(sim)
      .map(([k, v]) => `<span class="kv-k">${k}</span><span class="kv-v">${v}</span>`)
      .join('');
  }

  function setInspectedKey(key, sim) {
    if (!SUBSYSTEM_INFO[key]) return;
    inspectedKey = key;
    updateInspector(sim);
  }

  function renderTelemetry(sim, runtimeFlags) {
    els.kpiIt.textContent = `${sim.electrical.totalItMw.toFixed(2)} MW`;
    els.kpiPue.textContent = `${sim.electrical.pue.toFixed(3)}`;
    els.kpiCov.textContent = `${sim.thermal.annualCoveragePct.toFixed(1)}%`;
    els.kpiRtt.textContent = `${sim.optical.activeLocalE2eRttUs.toFixed(1)} μs`;
    els.kpiCo2.textContent = `${Math.round(sim.financial.totalAvoidedCo2TonYr).toLocaleString()} t/yr`;
    els.kpiNpv.textContent = `+€${sim.financial.NPV_4PCT_M.toFixed(2)}M`;

    els.btnPlay.textContent = runtimeFlags.playing ? '⏸ Pause' : '▶ Play';
    els.btnSpeed.textContent = `${runtimeFlags.speed.toFixed(1)}× Speed`;
    els.btnDaycycle.textContent = runtimeFlags.autoDay ? '☀ Day Cycle: On' : '☀ Day Cycle: Off';

    const t = sim.thermal;
    const isSurplus = t.netThermalBalanceMw >= 0;
    const balSign = isSurplus ? '+' : '−';
    const balClass = isSurplus ? 'accent-emerald' : 'accent-amber';

    let modeDetails = '';
    if (isSurplus) {
      modeDetails = `
        <div class="kv-grid" style="margin-top:6px;">
          <span class="kv-k">2,500 m³ Store Charge</span><span class="kv-v">${t.thermalStoreChargeMw.toFixed(2)} MW_th</span>
          <span class="kv-k">Tier 1: Direct Heat Buyers</span><span class="kv-v">${t.directHeatBuyersMw.toFixed(2)} MW_th</span>
          <span class="kv-k">Tier 2: 0.4 MW Micro-ORC</span><span class="kv-v accent-emerald">${t.orcOutputKw.toFixed(1)} kW_e</span>
          <span class="kv-k">Tier 3: N+1 Dry Coolers</span><span class="kv-v">${t.dryCoolerRejectionMw.toFixed(2)} MW_th</span>
        </div>
      `;
    } else {
      modeDetails = `
        <div class="kv-grid" style="margin-top:6px;">
          <span class="kv-k">Thermal Store Discharge</span><span class="kv-v accent-orange">${t.thermalStoreDischargeMw.toFixed(2)} MW_th</span>
          <span class="kv-k">8.0 MW Backup HTHPs</span><span class="kv-v accent-amber">${t.hthpThermalOutputMw.toFixed(2)} MW_th (COP ${t.hthpCop.toFixed(2)})</span>
          <span class="kv-k">HTHP Electric Draw</span><span class="kv-v">${t.hthpElectricalMw.toFixed(2)} MW_e</span>
          <span class="kv-k">Unmet Deficit</span><span class="kv-v accent-emerald">${t.unmetThermalDeficitMw.toFixed(2)} MW_th</span>
        </div>
      `;
    }

    els.telThermal.innerHTML = `
      ${barRow('Captured Heat (98% nom.)', `${t.capturedHeatMw.toFixed(2)} MW_th`, (t.capturedHeatMw / 10) * 100, '#ff6b2c')}
      ${barRow('District + EN 253 Loss', `${t.grossDemandWithLossMw.toFixed(2)} MW_th`, (t.grossDemandWithLossMw / 10) * 100, '#22d3ee')}
      <div class="kv-grid" style="margin-top:4px;">
        <span class="kv-k">Net Thermal Balance</span><span class="kv-v ${balClass}">${balSign}${Math.abs(t.netThermalBalanceMw).toFixed(2)} MW_th</span>
        <span class="kv-k">Net Coverage (w/ 9.1% loss)</span><span class="kv-v">${Math.round(t.annualCapturedHeatMWh).toLocaleString()} MWh (${t.annualCoveragePct.toFixed(1)}%)</span>
        <span class="kv-k">Primary 75–80°C Flow</span><span class="kv-v">${t.primaryGrossFlowLs.toFixed(1)} L/s (${t.primaryGrossFlowLmin.toFixed(0)} L/m)</span>
        <span class="kv-k">Secondary 45°C Flow</span><span class="kv-v">${t.secondaryGrossFlowLs.toFixed(1)} L/s (${t.secondaryGrossFlowLmin.toFixed(0)} L/m)</span>
        <span class="kv-k">2,500 m³ Store (91.4 MWh)</span><span class="kv-v">${(t.thermalStoreSoc * 100).toFixed(0)}% (${t.thermalStoreEnergyMWh.toFixed(1)} MWh)</span>
      </div>
      ${modeDetails}
    `;

    const e = sim.electrical;
    const h = sim.hydrology;
    const o = sim.optical;
    els.telGridWater.innerHTML = `
      ${barRow('10,000 m³ Drought Cistern', `${h.cisternVolumeM3.toFixed(0)} m³ (${h.droughtAutonomyDays.toFixed(1)} d)`, h.cisternSoc * 100, '#0ea5e9')}
      <div class="kv-grid" style="margin-top:4px;">
        <span class="kv-k">Gross / Net Grid Annual</span><span class="kv-v">${Math.round(e.annualGrossMWh).toLocaleString()} / ${Math.round(e.annualNetGridMWh).toLocaleString()} MWh</span>
        <span class="kv-k">12 MWp PV / Net Import</span><span class="kv-v">${e.pvOutputMw.toFixed(2)} MW / ${e.netGridDrawMw.toFixed(2)} MW</span>
        <span class="kv-k">8 MW / 32 MWh BESS</span><span class="kv-v">${e.bessMode}</span>
        <span class="kv-k">Rain Yield (10 ha Inert)</span><span class="kv-v">${Math.round(h.annualRainHarvestM3).toLocaleString()} m³/yr</span>
        <span class="kv-k">Grade A UPW Makeup</span><span class="kv-v accent-cyan">≤ ${h.upwMakeupMaxM3Yr.toLocaleString()} m³/yr</span>
        <span class="kv-k">Avoided Cooling Water</span><span class="kv-v accent-cyan">${h.avoidedPotableWaterM3Yr.toLocaleString()} m³/yr</span>
        <span class="kv-k">HCF Net / Wireless E2E</span><span class="kv-v accent-violet">${o.localNetRttUs} μs / ${o.activeLocalE2eRttUs.toFixed(1)} μs</span>
        <span class="kv-k">Local Breakout / SDN</span><span class="kv-v">${o.localBreakoutPct}% / ${o.sdnEfficiencyFactor}×</span>
      </div>
    `;

    const f = sim.financial;
    const sv = sim.survey;
    els.telFinance.innerHTML = `
      <div class="kv-grid">
        <span class="kv-k">Case 2 CapEx (Util + DC)</span><span class="kv-v">€${f.CAPEX_TOTAL_M}M (€${f.CAPEX_DISTRICT_M}M + €${f.CAPEX_DC_OPERATOR_M}M)</span>
        <span class="kv-k">EBITDA / IRR / Payback</span><span class="kv-v accent-emerald">€${f.EBITDA_ANNUAL_M.toFixed(1)}M/yr · ${f.IRR_PCT}% · ${f.SIMPLE_PAYBACK_YR} yr</span>
        <span class="kv-k">Public Utility LCOH / IRR</span><span class="kv-v">€${f.UTILITY_NET_LCOH_EUR_MWH}/MWh · ${f.UTILITY_IRR_PCT}%</span>
        <span class="kv-k">Household Bill (vs Gas)</span><span class="kv-v accent-emerald">€${f.HOUSEHOLD_BILL_EUR_YR}/yr (vs €${f.GAS_BILL_EUR_YR})</span>
        <span class="kv-k">Avoided Heat / Grid CO₂</span><span class="kv-v">${Math.round(f.avoidedHeatingCo2TonYr).toLocaleString()} t/yr (${Math.round(f.residualDcCo2MinTonYr).toLocaleString()}–${Math.round(f.residualDcCo2MaxTonYr).toLocaleString()} residual)</span>
        <span class="kv-k">Survey (N=${sv.cleanedSampleSize} / ${sv.rawSampleSize})</span><span class="kv-v">DC ${sv.dcComfortScore}/5 · H₂O ${sv.recycledWaterScore}/5</span>
      </div>
    `;

    updateInspector(sim);
  }

  return {
    applyThemeDOM,
    setActiveCameraPreset,
    syncControlsFromState,
    renderTelemetry,
    setInspectedKey,
  };
}
