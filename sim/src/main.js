import {
  SCENARIO_PRESETS,
  createDefaultState,
  computeSimulation,
} from './physics.js';
import { createUI } from './ui.js';
import { createDiagram2D } from './diagram2d.js';

const state = createDefaultState();
let sim = computeSimulation(state);

const layers = {
  surface: true,
  heatmap: false,
  loop1: true,
  loop2: true,
  loop3: true,
  optical: true,
  vaults: true,
};

const runtime = {
  playing: true,
  speed: 1.0,
  autoDay: false,
  groundOpacity: 0.78,
  theme: 'dark',
  exposeApartment: false,
  exposeHouse: false,
  highlightPipes: false,
  activePreset: 'overview',
};

let sceneApi = null;
let districtApi = null;
let interiorsApi = null;
let flowsApi = null;
let filtrationApi = null;
let vaultsApi = null;
let microchipApi = null;
let diagram2dApi = null;

function refreshPhysics() {
  sim = computeSimulation(state);
  ui.syncControlsFromState(state, runtime);
  ui.renderTelemetry(sim, runtime);
  if (sceneApi) {
    sceneApi.setSunFromState(state);
  }
  if (diagram2dApi && diagram2dApi.isOpen()) {
    diagram2dApi.update(sim, state);
  }
}

function applyFocusPreset(presetKey) {
  runtime.activePreset = presetKey;
  ui.setActiveCameraPreset(presetKey);
  if (sceneApi) {
    sceneApi.flyToPreset(presetKey);
  }
  filtrationApi?.setFocused?.(presetKey === 'filtration');
  vaultsApi?.setFocused?.(presetKey === 'vault');
  microchipApi?.setFocused?.(presetKey === 'microchip');
}

const ui = createUI({
  onPresetSelect(presetId) {
    const preset = SCENARIO_PRESETS[presetId];
    if (!preset) return;
    Object.assign(state, {
      ...preset.params,
      vaultFaults: [...preset.params.vaultFaults],
      scenarioId: preset.id,
    });
    refreshPhysics();
  },

  onStatePatch(patch) {
    Object.assign(state, patch);
    refreshPhysics();
  },

  onToggleVaultFault(idx) {
    state.vaultFaults[idx] = !state.vaultFaults[idx];
    state.scenarioId = 'custom';
    refreshPhysics();
  },

  onThemeChange(theme) {
    runtime.theme = theme === 'light' ? 'light' : 'dark';
    sceneApi?.setTheme?.(runtime.theme);
    diagram2dApi?.setTheme?.(runtime.theme);
  },

  onExposeApartment(exposed) {
    runtime.exposeApartment = Boolean(exposed);
    interiorsApi?.setExposeApartment?.(runtime.exposeApartment);
    ui.syncControlsFromState(state, runtime);
  },

  onExposeHouse(exposed) {
    runtime.exposeHouse = Boolean(exposed);
    interiorsApi?.setExposeHouse?.(runtime.exposeHouse);
    ui.syncControlsFromState(state, runtime);
  },

  onPipeColours(highlighted) {
    runtime.highlightPipes = Boolean(highlighted);
    flowsApi?.setHighlightMode?.(runtime.highlightPipes);
    ui.syncControlsFromState(state, runtime);
  },

  onGroundOpacity(opacity01) {
    runtime.groundOpacity = opacity01;
    sceneApi?.setGroundOpacity?.(opacity01);
    ui.syncControlsFromState(state, runtime);
  },

  onLayerToggle(layerKey, visible) {
    layers[layerKey] = visible;
    if (layerKey === 'surface') {
      if (districtApi) districtApi.group.visible = visible;
      if (interiorsApi) interiorsApi.group.visible = visible;
      sceneApi?.markShadowsDirty?.();
    }
    if (layerKey === 'heatmap' && districtApi) {
      districtApi.setHeatmapVisible(visible);
    }
    if (layerKey === 'vaults') {
      if (vaultsApi) vaultsApi.group.visible = visible;
      if (filtrationApi) filtrationApi.group.visible = visible;
      sceneApi?.markShadowsDirty?.();
    }
    flowsApi?.setLayerVisibility?.(layers);
  },

  onCameraPreset(presetKey) {
    applyFocusPreset(presetKey);
  },

  onAction(action) {
    if (action === 'togglePlay') {
      runtime.playing = !runtime.playing;
    } else if (action === 'cycleSpeed') {
      runtime.speed = runtime.speed === 1.0 ? 2.0 : runtime.speed === 2.0 ? 0.5 : 1.0;
    } else if (action === 'toggleDayCycle') {
      runtime.autoDay = !runtime.autoDay;
    } else if (action === 'toggleXray') {
      runtime.groundOpacity = runtime.groundOpacity > 0.45 ? 0.18 : 0.88;
      sceneApi?.setGroundOpacity?.(runtime.groundOpacity);
      ui.syncControlsFromState(state, runtime);
    } else if (action === 'togglePresent') {
      document.body.classList.toggle('presentation-mode');
    } else if (action === 'toggleDiagram2d') {
      if (diagram2dApi) {
        if (diagram2dApi.isOpen()) {
          diagram2dApi.hide();
        } else {
          diagram2dApi.show(sim);
        }
      }
    }
    ui.renderTelemetry(sim, runtime);
  },
});

const overlayEl = document.getElementById('diagram-2d-overlay');
diagram2dApi = createDiagram2D(overlayEl, {
  onSelectNode(nodeKey) {
    diagram2dApi.hide();
    if (nodeKey === 'apartment') {
      runtime.exposeApartment = true;
      interiorsApi?.setExposeApartment?.(true);
    } else if (nodeKey === 'house') {
      runtime.exposeHouse = true;
      interiorsApi?.setExposeHouse?.(true);
    }
    ui.syncControlsFromState(state, runtime);
    applyFocusPreset(nodeKey);
  },
  onClose() {
    diagram2dApi.hide();
  },
});

// Populate HUD immediately before/regardless of WebGL availability
ui.applyThemeDOM(runtime.theme);
refreshPhysics();

async function init3D() {
  const viewport = document.getElementById('viewport');
  const offlineBanner = document.getElementById('offline-banner');
  const offlineMsg = document.getElementById('offline-msg');

  try {
    const [
      THREE,
      sceneMod,
      districtMod,
      interiorsMod,
      flowsMod,
      filtrationMod,
      vaultsMod,
      microchipMod,
    ] = await Promise.all([
      import('three'),
      import('./scene.js'),
      import('./district.js'),
      import('./interiors.js'),
      import('./flows.js'),
      import('./filtration.js'),
      import('./vaults.js'),
      import('./microchip.js'),
    ]);

    sceneApi = sceneMod.createScene(viewport, { theme: runtime.theme });
    const mats = sceneApi.materials;
    const layout = sceneMod.WORLD_LAYOUT;

    districtApi = districtMod.createDistrict(sceneApi.scene, mats, layout);
    interiorsApi = interiorsMod.createInteriors(sceneApi.scene, mats, layout);
    flowsApi = flowsMod.createFlows(sceneApi.scene, mats, layout);
    filtrationApi = filtrationMod.createFiltrationPlant(sceneApi.scene, mats, layout);
    vaultsApi = vaultsMod.createVaults(sceneApi.scene, mats, layout);
    microchipApi = microchipMod.createMicrochip(sceneApi.scene, mats, layout);

    sceneApi.setGroundOpacity(runtime.groundOpacity);
    sceneApi.setSunFromState(state);
    flowsApi.setHighlightMode(runtime.highlightPipes);
    interiorsApi.setExposeApartment(runtime.exposeApartment);
    interiorsApi.setExposeHouse(runtime.exposeHouse);
    sceneApi.markShadowsDirty?.();

    // Expose read-only performance metrics getter for benchmarking & E2E verification
    Object.defineProperty(window, '__RAKDA_PERF__', {
      configurable: true,
      enumerable: true,
      get() {
        const info = sceneApi?.renderer?.info;
        return {
          calls: info?.render?.calls ?? 0,
          triangles: info?.render?.triangles ?? 0,
          geometries: info?.memory?.geometries ?? 0,
          textures: info?.memory?.textures ?? 0,
        };
      },
    });

    const dom = sceneApi.renderer.domElement;
    dom.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      if (offlineBanner && offlineMsg) {
        offlineMsg.textContent =
          'WebGL rendering context was lost. All physics controls and live telemetry remain active.';
        offlineBanner.classList.remove('hidden');
      }
    });
    dom.addEventListener('webglcontextrestored', () => {
      if (offlineBanner) offlineBanner.classList.add('hidden');
      sceneApi.markShadowsDirty?.();
    });

    // Click-to-inspect 3D raycasting
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const downPos = { active: false, x: 0, y: 0 };

    dom.addEventListener('pointerdown', (e) => {
      downPos.active = true;
      downPos.x = e.clientX;
      downPos.y = e.clientY;
    });

    dom.addEventListener('pointerup', (e) => {
      if (!downPos.active) return;
      const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      downPos.active = false;
      if (dist > 5) return;

      const rect = dom.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, sceneApi.camera);

      const candidates = [
        ...(vaultsApi?.getPickables?.() || []),
        ...(filtrationApi?.getPickables?.() || []),
        ...(microchipApi?.getPickables?.() || []),
        ...(interiorsApi?.getPickables?.() || []),
        ...(flowsApi?.getPickables?.() || []),
        ...(districtApi?.getPickables?.() || []),
      ];

      const hits = raycaster.intersectObjects(candidates, true);
      for (const hit of hits) {
        let obj = hit.object;
        while (obj) {
          if (obj.userData?.inspectKey) {
            ui.setInspectedKey(obj.userData.inspectKey, sim);
            return;
          }
          obj = obj.parent;
        }
      }
    });

    // Animation loop
    let lastTime = performance.now();
    let uiTimer = 0;

    function tick(now) {
      requestAnimationFrame(tick);
      const wallDt = Math.max(0, (now - lastTime) / 1000);
      const rawDt = Math.min(0.05, wallDt);
      const camDt = Math.min(0.35, wallDt);
      lastTime = now;

      const simDt = runtime.playing ? rawDt * runtime.speed : 0;

      if (runtime.playing && runtime.autoDay) {
        state.timeOfDay = (state.timeOfDay + simDt * 0.45) % 24;
        sim = computeSimulation(state);
        sceneApi.setSunFromState(state);
        uiTimer += rawDt;
        if (uiTimer >= 0.15) {
          uiTimer = 0;
          ui.syncControlsFromState(state, runtime);
          ui.renderTelemetry(sim, runtime);
          if (diagram2dApi?.isOpen()) diagram2dApi.update(sim, state);
        }
      }

      districtApi.update(simDt, sim, state);
      interiorsApi.update(simDt, sim, state);
      flowsApi.update(simDt, sim, state);
      filtrationApi.update(simDt, sim, state);
      vaultsApi.update(simDt, sim, state);
      microchipApi.update(simDt, sim, state);

      sceneApi.updateCamera(camDt);
      sceneApi.render();
    }

    requestAnimationFrame(tick);
  } catch (err) {
    if (offlineBanner && offlineMsg) {
      offlineMsg.textContent = `Three.js 0.170.0 / WebGL failed to initialize (${err?.message || 'network or WebGL unavailable'}). All physics controls and live telemetry remain active.`;
      offlineBanner.classList.remove('hidden');
    }
  }
}

init3D();
